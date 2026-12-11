// The natural spline minimizes integrated squared temporal curvature at the source ages.
// Limiting its knot derivatives gives a monotone Hermite segment between each pair of maps.
import {coastalFeatures,learnedHeight} from './paleomap-ml.mjs';
import {coastalNeighborhood,spatialCoastalFeatures} from './paleomap-ml-coast.mjs';
import {learnedFit} from './paleomap-ml-fit.mjs';

function naturalSecondDerivatives(ages, values) {
  const last = ages.length - 1;
  const diagonal = new Float64Array(ages.length);
  const upper = new Float64Array(ages.length);
  const solution = new Float64Array(ages.length);
  diagonal[0] = 1;
  for (let i = 1; i < last; i++) {
    const left = ages[i] - ages[i - 1];
    const right = ages[i + 1] - ages[i];
    const difference = (values[i + 1] - values[i]) / right - (values[i] - values[i - 1]) / left;
    const factor = left / diagonal[i - 1];
    diagonal[i] = 2 * (left + right) - factor * upper[i - 1];
    upper[i] = right;
    solution[i] = 6 * difference - factor * solution[i - 1];
  }
  for (let i = last - 1; i > 0; i--) {
    solution[i] = (solution[i] - upper[i] * solution[i + 1]) / diagonal[i];
  }
  return solution;
}

export function limitTemporalSlope(slope, secant, adjacent) {
  if (slope * secant <= 0 || adjacent * secant <= 0) return 0;
  return Math.sign(secant) * Math.min(Math.abs(slope), 1.5 * Math.min(Math.abs(secant), Math.abs(adjacent)));
}

/** Build a reusable raster sampler. Grids and coefficient vectors follow the original order of ages. */
export function prepareTemporalModel(ages, ageMa, {method = 'variational', blend = 1, fit = learnedFit} = {}) {
  if (ages.length < 2 || [...ages].some(age => !Number.isFinite(age)) || new Set(ages).size !== ages.length) {
    throw new RangeError('At least two distinct, finite source ages are required.');
  }
  if (!['linear', 'variational', 'learned'].includes(method) || !Number.isFinite(blend) || blend < 0 || blend > 1) {
    throw new RangeError('Use a valid interpolation method and a blend from 0 to 1.');
  }
  const order = Array.from(ages, (_, index) => index).sort((a, b) => ages[a] - ages[b]);
  const knots = order.map(index => ages[index]);
  if (!Number.isFinite(ageMa) || ageMa < knots[0] || ageMa > knots.at(-1)) {
    throw new RangeError('Requested age falls outside the source-map interval.');
  }
  const olderKnot = knots.findIndex(age => age >= ageMa);
  const isAnchor = ageMa === knots[olderKnot];
  const youngerKnot = isAnchor ? olderKnot : olderKnot - 1;
  const youngerMa = knots[youngerKnot];
  const olderMa = knots[olderKnot];
  const intervalMa = olderMa - youngerMa;
  const t = isAnchor ? 0 : (ageMa - youngerMa) / intervalMa;
  const neighborIndices = {
    before: order[youngerKnot - 1] ?? -1,
    younger: order[youngerKnot],
    older: order[olderKnot],
    after: order[olderKnot + 1] ?? -1,
  };
  const neighborGaps = {
    before: neighborIndices.before < 0 ? 0 : youngerMa - knots[youngerKnot - 1],
    after: neighborIndices.after < 0 ? 0 : knots[olderKnot + 1] - olderMa,
  };
  const linearWeights = new Float64Array(ages.length);
  const weights = new Float64Array(ages.length);
  const derivativeWeights = {younger: new Float64Array(ages.length), older: new Float64Array(ages.length)};
  const readAnchor = (grids, index) => grids[neighborIndices.younger][index];
  linearWeights[neighborIndices.younger] = 1 - t;
  if (isAnchor) {
    weights.set(linearWeights);
    return {isAnchor, youngerMa, olderMa, intervalMa, t, neighborIndices, neighborGaps, linearWeights,
      weights, derivativeWeights, blend: 0, sample: readAnchor, linearSample: readAnchor};
  }
  linearWeights[neighborIndices.older] = t;
  const t2 = t * t;
  const t3 = t2 * t;
  const baseYoung = 2 * t3 - 3 * t2 + 1;
  const baseOld = -2 * t3 + 3 * t2;
  const tangentYoung = (t3 - 2 * t2 + t) * intervalMa;
  const tangentOld = (t3 - t2) * intervalMa;

  const unitVector = new Float64Array(ages.length);
  for (let k = 0; k < ages.length; k++) {
    unitVector[k] = 1;
    const curvature = naturalSecondDerivatives(knots, unitVector);
    const secant = (unitVector[olderKnot] - unitVector[youngerKnot]) / intervalMa;
    const youngSlope = secant - intervalMa * (2 * curvature[youngerKnot] + curvature[olderKnot]) / 6;
    const oldSlope = secant + intervalMa * (curvature[youngerKnot] + 2 * curvature[olderKnot]) / 6;
    const index = order[k];
    derivativeWeights.younger[index] = youngSlope;
    derivativeWeights.older[index] = oldSlope;
    weights[index] = baseYoung * unitVector[youngerKnot] + baseOld * unitVector[olderKnot]
      + tangentYoung * youngSlope + tangentOld * oldSlope;
    unitVector[k] = 0;
  }

  const {before, younger, older, after} = neighborIndices;
  const linearSample = (grids, index) => (1 - t) * grids[younger][index] + t * grids[older][index];
  const variationalSample = (grids, index) => {
    const low = grids[younger][index];
    const high = grids[older][index];
    const secant = (high - low) / intervalMa;
    if (secant === 0) return low;
    // Subtract a shared baseline before forming the dot products to avoid cancellation.
    let youngSlope = 0;
    let oldSlope = 0;
    for (let k = 0; k < grids.length; k++) {
      const difference = grids[k][index] - low;
      youngSlope += derivativeWeights.younger[k] * difference;
      oldSlope += derivativeWeights.older[k] * difference;
    }
    const prevSecant = before < 0 ? secant : (low - grids[before][index]) / neighborGaps.before;
    const nextSecant = after < 0 ? secant : (grids[after][index] - high) / neighborGaps.after;
    const boundedYoung = limitTemporalSlope(youngSlope, secant, prevSecant);
    const boundedOld = limitTemporalSlope(oldSlope, secant, nextSecant);
    const curve = baseYoung * low + baseOld * high + tangentYoung * boundedYoung + tangentOld * boundedOld;
    const linear = (1 - t) * low + t * high;
    return linear + blend * (curve - linear);
  };
  const missingShoulder=fit.requiresBothShoulders&&(before<0||after<0);
  const learnedWeights=method==='learned'&&!missingShoulder?fit.weights:null;
  const appliedBlend = method === 'linear' || (method==='learned'&&!learnedWeights) ? 0 : blend;
  const coastalWeights=learnedWeights?fit.coastalWeights:null;
  const coastalSpatialWeights=learnedWeights?fit.coastalSpatialWeights:null;
  const coastalSectionWeights=learnedWeights?fit.coastalSectionWeights:null;
  const coastalSpatialAmplitude=fit.coastalSpatialAmplitude??140;
  const broadCoastalFit=learnedWeights?fit.broadCoastalFit:null;
  const learnedSample=(grids,index,spec)=>{
    const left=grids[before<0?younger:before],right=grids[after<0?older:after];
    const a=grids[younger][index],b=grids[older][index],l=left[index],r=right[index];
    let spatial,coefficients=coastalWeights;
    if(coastalSpatialWeights&&spec&&(a<0)!==(b<0)){
      const {indices,latitude}=coastalNeighborhood(spec,index);
      spatial=spatialCoastalFeatures(coastalFeatures(l,a,b,r,t),[l,a,b,r],
        [left,grids[younger],grids[older],right],indices,latitude,t);
      coefficients=coastalSectionWeights&&(a===0||b===0)?coastalSectionWeights:coastalSpatialWeights;
    }
    return learnedHeight(l,a,b,r,t,intervalMa,neighborGaps.before,neighborGaps.after,
      learnedWeights,coefficients,spatial,coastalSpatialAmplitude,broadCoastalFit);
  };
  return {isAnchor, youngerMa, olderMa, intervalMa, t, neighborIndices, neighborGaps, linearWeights,
    weights, derivativeWeights, blend: appliedBlend,learnedWeights,coastalWeights,coastalSpatialWeights,
    coastalSectionWeights,coastalSpatialAmplitude,broadCoastalFit,
    sample: learnedWeights?learnedSample:appliedBlend===0?linearSample:variationalSample, linearSample};
}
