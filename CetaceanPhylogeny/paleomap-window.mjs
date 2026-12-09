/** Ascending source ages for the two bracketing snapshots and their nearest neighbours. */
export function selectTemporalWindow(agesMa, ageMa, maxAnchors = 4) {
  const right = agesMa.findIndex(age => age >= ageMa);
  const start = Math.max(0, Math.min(right - 2, agesMa.length - maxAnchors));
  return agesMa.slice(start, start + maxAnchors);
}
