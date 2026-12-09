/** Return the nearest equal-division pitch to a MIDI note, anchored at A4. */
export function tunedFrequency(midi, divisions, stepOffset = 0) {
  if (!Number.isFinite(midi)) throw new RangeError('MIDI pitch must be finite.');
  if (!Number.isSafeInteger(divisions) || divisions < 1) {
    throw new RangeError('Octave divisions must be a positive integer.');
  }
  if (!Number.isSafeInteger(stepOffset)) throw new RangeError('Step offset must be an integer.');
  const step = Math.round((midi - 69) * divisions / 12) + stepOffset;
  return 440 * 2 ** (step / divisions);
}
