import assert from 'node:assert/strict';
import test from 'node:test';
import {BREAKCORE_BAR_SECONDS, BREAKCORE_BPM, breakcorePattern, playBreakcoreBar} from '../breakcore-music.mjs';

test('the 180 BPM arrangement varies with age and branching activity', () => {
  assert.equal(BREAKCORE_BPM, 180);
  const early = breakcorePattern({bar: 0});
  const late = breakcorePattern({bar: 0, progress: 1, intensity: 1});
  const laterBar = breakcorePattern({bar: 1, progress: 1, intensity: 1});
  assert.deepEqual(new Set(early.map(event => event.kind)), new Set(['kick', 'bass', 'click', 'hat', 'snare']));
  assert.ok(late.length > early.length);
  assert.ok(late.find(event => event.kind === 'bass').midi > early.find(event => event.kind === 'bass').midi);
  assert.notDeepEqual(laterBar.filter(event => event.kind === 'kick'), late.filter(event => event.kind === 'kick'));
  for (const events of [early, late, laterBar]) {
    assert.ok(events.every(({at}, index) => at >= (events[index - 1]?.at ?? 0) && at < BREAKCORE_BAR_SECONDS));
  }
});

test('the six-click choice keeps the one-five onset timing across measures', () => {
  for (let bar = 0; bar < 12; bar++) {
    const clicks = breakcorePattern({bar, progress: bar / 12, intensity: 1, rhythm: 'one-five'})
      .filter(event => event.kind === 'click');
    assert.deepEqual(clicks.map(event => Math.round((event.at - clicks[0].at) * 1000)),
      [0, 320, 390, 460, 530, 600]);
  }
});

test('a slower score rescales drum subdivisions and keeps the six-click timing', () => {
  const barSeconds = 240 / 164;
  const events = breakcorePattern({barSeconds, rhythm: 'one-five'});
  const snare = events.find(event => event.kind === 'snare');
  assert.equal(snare.at, barSeconds / 4);
  assert.ok(events.every(event => event.at < barSeconds));
  const clicks = events.filter(event => event.kind === 'click');
  assert.deepEqual(clicks.map(event => Math.round((event.at - clicks[0].at) * 1000)),
    [0, 320, 390, 460, 530, 600]);
});

test('the audio scheduler only starts events in the selected slice and ends their tails at its boundary', () => {
  const starts = [], stops = [];
  const node = () => ({connect(target) {return target;}, disconnect() {}});
  const source = () => ({...node(), frequency: {}, start(at) {starts.push(at);}, stop(at) {stops.push(at);}});
  const context = {
    currentTime: 2,
    sampleRate: 48000,
    createGain: () => ({...node(), gain: {setValueAtTime() {}, linearRampToValueAtTime() {}}}),
    createBufferSource: source,
    createOscillator: source,
    createBuffer(_, size, rate) {
      const signal = new Float32Array(size);
      return {duration: size / rate, getChannelData: () => signal};
    },
  };
  const voices = new Set();
  const controls = {when: 4, from: .28, to: .69, tuning: '47-edo'};
  const count = playBreakcoreBar(context, node(), controls, voices);
  assert.ok(count > 0);
  assert.equal(voices.size, count);
  assert.ok(starts.every(at => at >= 4 && at < 4.41));
  assert.ok(stops.every(at => at <= 4.41));
  for (const voice of voices) voice.onended();
  assert.equal(voices.size, 0);
  assert.equal(playBreakcoreBar(context, node(), {from: 1, to: .5}, voices), 0);
});
