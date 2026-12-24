export const LOG_STRESS_TICKS_MPA = Object.freeze([0.5, 5, 50, 500]);
const low = LOG_STRESS_TICKS_MPA[0];
const high = LOG_STRESS_TICKS_MPA.at(-1);
const decades = Math.log10(high / low);
const bins = 254;

export function logStressFraction(mpa) {
  if (!Number.isFinite(mpa)) return NaN;
  return Math.max(0, Math.min(1, Math.log10(Math.max(low, mpa) / low) / decades));
}

export function stressMPaAtBin(bin) {
  return low * 10 ** (decades * (bin - 1) / bins);
}

export function logStressGradient(rgb) {
  // Index zero denotes an unsupported sample. It does not belong on the scale.
  return `linear-gradient(90deg,${rgb.slice(1).map(color => `rgb(${color.join(',')})`).join(',')})`;
}

export function matchesLogStressBounds({min,max,scale}) {
  return scale === 'log' && min === low * 1e6 && max === high * 1e6;
}
