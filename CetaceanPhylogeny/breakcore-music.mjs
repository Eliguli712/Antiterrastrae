// An original breakcore interpretation. The coda timing vocabulary follows
// Sharma et al. (2024), https://doi.org/10.1038/s41467-024-47221-8.
import {codaPattern} from './coda-music.mjs';
import {tunedFrequency} from './tuning.mjs';

export const BREAKCORE_BPM = 180;
export const BREAKCORE_BAR_SECONDS = 240 / BREAKCORE_BPM;
const breaks = [
  {kick: [0, 6, 11], snare: [4, 9, 12]},
  {kick: [0, 3, 7, 14], snare: [5, 10, 12]},
  {kick: [0, 5, 9, 15], snare: [4, 7, 12]},
  {kick: [0, 6, 10], snare: [3, 8, 12, 13.5]},
];
const bassPhrases = [[0, 7, 3, 0], [0, 2, 7, 10], [0, 7, 9, 3], [0, 11, 3, 7]];
const unit = value => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
const buffers = new WeakMap();

export function breakcorePattern({bar = 0, progress = 0, intensity = 0, rhythm, tuning, barSeconds = BREAKCORE_BAR_SECONDS} = {}) {
  const sixteenth = barSeconds / 16;
  const position = unit(progress);
  const activity = unit(intensity);
  const phase = ((Math.trunc(bar) % breaks.length) + breaks.length) % breaks.length;
  const voice = breaks[phase];
  const energy = activity * .76 + position * .24;
  const events = [];
  const hit = (kind, step, level, extra = {}) => events.push({kind, at: step * sixteenth, level, ...extra});

  voice.kick.forEach((step, index) => hit('kick', step, index === 0 ? .43 : .31));
  voice.snare.forEach((step, index) => hit('snare', step, index === 0 ? .36 : .27, {pan: index % 2 ? .11 : -.11}));
  [1.5, 2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5].forEach((step, index) =>
    hit('hat', step, index % 2 ? .075 : .105, {pan: index % 2 ? -.32 : .35}));
  if (energy > .32 || phase === 3) {
    const divisions = energy > .58 ? [13, 13.5, 14, 14.5, 15, 15.5] : [14.25, 14.75, 15.25];
    divisions.forEach((step, index) => hit(index % 3 === 0 ? 'snare' : 'hat', step, .105 + .009 * index,
      {pan: index % 2 ? .48 : -.48}));
  }

  const base = 32 + position * 11;
  const phrase = bassPhrases[phase];
  [0, 5.5, 9.5, 13].forEach((step, index) => hit('bass', step, .2 + .045 * energy,
    {midi: base + phrase[index], duration: sixteenth * (2.1 + .8 * (1 - energy))}));

  // Paired call and response alternate space and tempo. The exact one-five
  // rhythm uses the same six primary clicks and timing as the standalone coda.
  const gesture = codaPattern({key: 'Physeter macrocephalus', kind: phase === 3 ? 'split' : 'branch',
    physeter: true, depth: Math.floor(position * 5), variation: bar, rhythm});
  const fixed = rhythm === 'one-five';
  const stretch = fixed ? 1 : .82 + .2 * position + .08 * Math.sin(bar * .6);
  const start = .04 + (phase % 2) * .07;
  gesture.times.forEach((time, index) => {
    const band = (gesture.dualBand ? 870 : 1150) + 155 * position;
    events.push({kind: 'click', at: start + time * stretch, level: index === 0 ? .52 : .34 + .12 * energy,
      band, dualBand: gesture.dualBand, pan: phase % 2 ? -.56 : .56, tuning});
  });
  if (!fixed) {
    const echo = Math.max(.74, start + gesture.times.at(-1) * stretch + .1);
    [.0, .073 + position * .027, .147 + position * .069].forEach((delay, index) =>
      events.push({kind: 'click', at: echo + delay, level: .24 - index * .035,
        band: 1430 + position * 130, pan: phase % 2 ? .62 : -.62, tuning}));
  }
  return events.filter(event => event.at < barSeconds).sort((a, b) => a.at - b.at);
}

function voiceBuffer(audio, {kind, band = 0, dualBand, tuning}) {
  if (!buffers.has(audio)) buffers.set(audio, new Map());
  const cache = buffers.get(audio);
  const roundedBand = Math.round(band / 20) * 20;
  const key = [kind, roundedBand, Boolean(dualBand), tuning].join('/');
  if (cache.has(key)) return cache.get(key);
  const {sampleRate} = audio;
  const length = kind === 'click' ? .048 : kind === 'hat' ? .043 : .115;
  const buffer = audio.createBuffer(1, Math.ceil(sampleRate * length), sampleRate);
  const signal = buffer.getChannelData(0);
  const bandPitch = hz => tuning === '47-edo' ? tunedFrequency(69 + 12 * Math.log2(hz / 440), 47) : hz;
  const fundamental = bandPitch(kind === 'click' ? roundedBand : 178);
  const overtone = bandPitch(kind === 'click' ? roundedBand * 2.17 : 284);
  let seed = 76607;
  let previous = 0;
  let oscillatorPhase = 0;
  for (let index = 0; index < signal.length; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const time = index / sampleRate;
    const noise = seed / 2147483648 - 1;
    const brightNoise = noise - .75 * previous;
    const attack = Math.min(1, time / .00065);
    const tail = Math.min(1, (length - time) / .004);
    previous = noise;

    let sample;
    if (kind === 'kick') {
      oscillatorPhase += 2 * Math.PI * (48 + 125 * Math.exp(-time / .016)) / sampleRate;
      sample = .91 * Math.sin(oscillatorPhase) * Math.exp(-time / .038) + .13 * noise * Math.exp(-time / .006);
    } else if (kind === 'snare') {
      sample = .45 * brightNoise * Math.exp(-time / .034) +
        (.37 * Math.sin(2 * Math.PI * fundamental * time) + .12 * Math.sin(2 * Math.PI * overtone * time)) * Math.exp(-time / .019);
    } else if (kind === 'hat') {
      sample = .58 * brightNoise * Math.exp(-time / .013);
    } else {
      const body = Math.sin(2 * Math.PI * fundamental * time);
      const spectralPeak = dualBand ? .4 * Math.sin(2 * Math.PI * overtone * time) : 0;
      const echoTime = Math.max(0, time - .009);
      const echo = time > .009 ? .24 * Math.min(1, echoTime / .002) *
        Math.sin(2 * Math.PI * fundamental * echoTime) * Math.exp(-echoTime / .006) : 0;
      sample = .36 * brightNoise * Math.exp(-time / .0021) + .55 * (body + spectralPeak) * Math.exp(-time / .006) + echo;
    }
    signal[index] = sample * attack * tail;
  }
  cache.set(key, buffer);
  return buffer;
}

export function playBreakcoreBar(audio, destination,
  {bar = 0, progress = 0, intensity = 0, rhythm, tuning, when = audio.currentTime + .025,
    barSeconds = BREAKCORE_BAR_SECONDS, from = 0, to = barSeconds} = {}, voices = new Set()) {
  let count = 0;
  const start = Math.max(0, from);
  const end = Math.min(to, barSeconds);
  const now = Math.max(when, audio.currentTime);
  if (!(end > start)) return 0;

  for (const event of breakcorePattern({bar, progress, intensity, rhythm, tuning, barSeconds})) {
    if (event.at < start || event.at >= end) continue;
    const at = now + event.at - start;
    // Limit selected slices to their actual endpoint. Let full bars ring into
    // the following bar so stitched phrases keep their short acoustic tails.
    const available = to < barSeconds ? end - event.at : Infinity;
    if (available <= .003) continue;
    const gain = audio.createGain();
    const pan = event.pan ? audio.createStereoPanner?.() : null;
    const isBass = event.kind === 'bass';
    const source = isBass ? audio.createOscillator() : audio.createBufferSource();
    const buffer = isBass ? null : voiceBuffer(audio, {...event, tuning});
    const fullLength = buffer?.duration ?? event.duration;
    const length = Math.min(available, fullLength);
    const attack = Math.min(length / 3, isBass ? .004 : .00085);
    const fade = Math.min(length / 3, .005);
    if (isBass) {
      source.type = 'triangle';
      source.frequency.value = tunedFrequency(event.midi, tuning === '47-edo' ? 47 : 12);
    } else source.buffer = buffer;

    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(event.level, at + attack);
    gain.gain.setValueAtTime(event.level, at + length - fade);
    gain.gain.linearRampToValueAtTime(0, at + length);
    if (pan) {
      pan.pan.value = event.pan;
      gain.connect(pan).connect(destination);
    } else gain.connect(destination);
    source.connect(gain);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      gain.disconnect();
      pan?.disconnect();
    };
    source.start(at);
    source.stop(at + length);
    count++;
  }
  return count;
}
