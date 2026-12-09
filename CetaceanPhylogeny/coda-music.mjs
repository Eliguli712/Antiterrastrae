// Timing and spectral dimensions are inspired by Sharma et al. (2024) and Beguš et al. (2026).
// These synthetic patterns are a musical mapping of tree events.
import {tunedFrequency} from './tuning.mjs';

const rhythms = [
  [1, 1, 1], [0.57, 0.6, 1.75], [0.61, 1.6, 0.75], [1.16, 0.63, 0.68, 1.24],
  [0.71, 0.72, 0.72, 1.48], [1.3, 1, 0.7], [0.55, 1.25, 0.51, 1.34],
];
const accents = {branch: 0, split: 2, early: 3, late: 5, living: 1, tone: 4};
export const HARMONIC_RATIO = 7 / 4;
const ratios = [1, HARMONIC_RATIO, 9 / 8];
const codaDivisions = 47;
const temperedSteps = ratios.map(ratio => Math.round(codaDivisions * Math.log2(ratio)));
const isolatedGapSec = 0.32;
const closeGapSec = 0.07;

export function codaPattern({key = '', kind = 'branch', depth = 0, variation = 0, physeter = false, rhythm}) {
  let seed = 0;
  for (const char of key) seed = (31 * seed + char.codePointAt(0)) >>> 0;
  const gesture = accents[kind] ?? accents.branch;
  const dualBand = (seed + gesture + variation) % 3 !== 0;
  if (rhythm === 'one-five') {
    const group = Array.from({length: 5}, (_, i) => isolatedGapSec + i * closeGapSec);
    return {times: [0, ...group], dualBand};
  }
  const gaps = rhythms[(seed + gesture + depth) % rhythms.length];
  const tempo = (physeter ? 0.115 : 0.085) + 0.016 * ((seed >>> 8) % 4);
  const rubato = 1 + 0.16 * Math.sin((variation + depth * 0.23) * 0.81);
  const times = [0];
  for (const gap of gaps) times.push(times.at(-1) + gap * tempo * rubato);
  if (kind === 'split' || (seed + variation) % 5 === 2) times.push(times.at(-1) + 0.52 * tempo);
  return {times, dualBand};
}

const clickBuffers = new WeakMap();
function clickBuffer(context, dualBand, tempered) {
  if (!clickBuffers.has(context)) clickBuffers.set(context, new Map());
  const cache = clickBuffers.get(context);
  const key = (tempered ? 2 : 0) + Number(dualBand);
  if (cache.has(key)) return cache.get(key);
  const sampleRate = context.sampleRate, frames = Math.ceil(sampleRate * 0.036);
  const buffer = context.createBuffer(1, frames, sampleRate);
  const signal = buffer.getChannelData(0);
  const band = frequency => tempered
    ? tunedFrequency(69 + 12 * Math.log2(frequency / 440), codaDivisions) : frequency;
  const lowBand = band(870), highBand = band(1910);
  let seed = 521;
  for (let i = 0; i < frames; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const time = i / sampleRate;
    const noise = seed / 2147483648 - 1;
    const body = Math.sin(2 * Math.PI * lowBand * time) + (dualBand ? 0.64 * Math.sin(2 * Math.PI * highBand * time) : 0);
    signal[i] = Math.min(1, time / 0.0006) * (0.58 * noise * Math.exp(-time / 0.0015) + 0.5 * body * Math.exp(-time / 0.004));
  }
  cache.set(key, buffer);
  return buffer;
}

export function playCoda(context, output, options, active) {
  if (active.size > 29) return;
  const {times, dualBand} = codaPattern(options);
  const {midi = 57, pan = 0, start = context.currentTime + 0.009, level = 1, tuning} = options;
  const tempered = tuning === '47-edo';
  const end = start + times.at(-1) + 0.19;
  const mix = context.createGain();
  const stereo = context.createStereoPanner?.();
  if (stereo) {
    stereo.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    mix.connect(stereo).connect(output);
  } else mix.connect(output);
  const clicks = times.map((delay, i) => {
    const source = context.createBufferSource(), accent = context.createGain();
    accent.gain.value = level * (i === 0 ? 0.83 : i === times.length - 1 ? 0.68 : 0.53);
    source.buffer = clickBuffer(context, dualBand, tempered);
    source.connect(accent).connect(mix);
    source.start(start + delay);
    return source;
  });
  const tones = ratios.map((ratio, i) => {
    const voice = context.createOscillator(), envelope = context.createGain();
    const frequency = tempered
      ? tunedFrequency(midi, codaDivisions, temperedSteps[i])
      : 440 * 2 ** ((midi - 69) / 12) * ratio;
    const at = start + (i === 0 ? 0.028 : times.at(-1) * 0.36);
    voice.type = i === 0 ? 'sine' : 'triangle';
    voice.frequency.setValueAtTime(frequency, at);
    if (!tempered) voice.frequency.exponentialRampToValueAtTime(frequency * (i % 2 ? 0.98 : 1.015), end);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level * (i === 0 ? 0.09 : 0.043), at + 0.024);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    voice.connect(envelope).connect(mix);
    voice.start(at);
    voice.stop(end + 0.004);
    return voice;
  });
  const all = [...clicks, ...tones];
  for (const node of all) active.add(node);
  let remaining = all.length;
  for (const node of all) node.onended = () => {
    active.delete(node);
    node.disconnect();
    if (--remaining === 0) {
      mix.disconnect();
      stereo?.disconnect();
    }
  };
}
