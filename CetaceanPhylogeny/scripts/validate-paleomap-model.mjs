import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {endianness} from 'node:os';
import {gunzipSync} from 'node:zlib';
import {prepareTemporalModel} from '../paleomap-model.mjs';

const agesMa = [5, 10, 15, 20];
const heldAges = [10, 15];
const width = 3601;
const height = 1801;
const size = width * height;
const longitudeStep = .1;
const coastalBandM = 200;
const zeroToleranceM = 1e-6;
const ridgeStrength = .03;
const dataDir = new URL('../data/paleomap/', import.meta.url);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function loadGrid(age) {
  const file = `${age}ma.i16.gz`;
  const archive = readFileSync(new URL(file, dataDir));
  const raw = gunzipSync(archive);
  if (raw.byteLength !== size * 2) throw new RangeError(`Unexpected raster length for ${file}.`);
  const provenance = {ageMa: age, file, gzipSha256: sha256(archive), rasterSha256: sha256(raw)};
  if (endianness() === 'BE') raw.swap16();
  return {provenance, grid: new Int16Array(raw.buffer, raw.byteOffset, size)};
}

const loaded = agesMa.map(loadGrid);
const weights = new Float64Array(height);
const toRadians = Math.PI / 180;
for (let row = 0; row < height; row++) {
  const latitude = 90 - row * longitudeStep;
  const north = Math.min(90, latitude + longitudeStep * .5) * toRadians;
  const south = Math.max(-90, latitude - longitudeStep * .5) * toRadians;
  weights[row] = Math.sin(north) - Math.sin(south);
}

function forEachCell(visit) {
  for (let row = 0; row < height; row++) {
    const weight = weights[row];
    const start = row * width;
    visit(start, weight * .5);
    for (let col = 1; col < width - 1; col++) visit(start + col, weight);
    visit(start + width - 1, weight * .5);
  }
}

function prepareHoldout(heldMa) {
  const heldIndex = agesMa.indexOf(heldMa);
  const inputAgesMa = agesMa.filter(age => age !== heldMa);
  const inputs = loaded.filter((_, index) => index !== heldIndex).map(item => item.grid);
  const truth = loaded[heldIndex].grid;
  const sampler = prepareTemporalModel(inputAgesMa, heldMa);
  let a = 0;
  let b = 0;
  forEachCell((index, weight) => {
    const linear = sampler.linearSample(inputs, index);
    const delta = sampler.sample(inputs, index) - linear;
    a += weight * delta * delta;
    b += weight * (linear - truth[index]) * delta;
  });
  return {heldMa, inputAgesMa, inputs, truth, sampler, a, b};
}

function fit(holdouts) {
  const a = holdouts.reduce((mean, holdout) => mean + holdout.a, 0);
  const b = holdouts.reduce((mean, holdout) => mean + holdout.b, 0);
  return a === 0 ? 0 : Math.max(0, Math.min(1, -b / ((1 + ridgeStrength) * a)));
}

function measure(holdout, variants) {
  const {truth, inputs, sampler} = holdout;
  const totals = Array.from(variants.values(), blend => ({blend, square: 0, absolute: 0, signed: 0, agreement: 0}));
  let totalWeight = 0;
  let coastalWeight = 0;
  let coastalNodes = 0;
  forEachCell((index, weight) => {
    const observed = truth[index];
    const linear = sampler.linearSample(inputs, index);
    const delta = sampler.sample(inputs, index) - linear;
    const coastal = Math.abs(observed) <= coastalBandM;
    if (coastal) {
      coastalNodes++;
      coastalWeight += weight;
    }
    totalWeight += weight;
    for (const stat of totals) {
      const value = linear + stat.blend * delta;
      const error = value - observed;
      stat.square += weight * error * error;
      stat.absolute += weight * Math.abs(error);
      stat.signed += weight * error;
      if (coastal && (observed >= 0) === (value >= -zeroToleranceM)) stat.agreement += weight;
    }
  });
  const round = value => Number(value.toFixed(6));
  const stats = totals.map(stat => ({
    blend: stat.blend,
    rmseM: round(Math.sqrt(stat.square / totalWeight)),
    maeM: round(stat.absolute / totalWeight),
    biasM: round(stat.signed / totalWeight),
    coastalAgreementFraction: round(stat.agreement / coastalWeight),
  }));
  return {coastalNodes, ...Object.fromEntries(Array.from(variants.keys(), (name, i) => [name, stats[i]]))};
}

const holdouts = heldAges.map(prepareHoldout);
const defaultBlend = fit(holdouts);
const validation = holdouts.map((holdout, index) => {
  const transfer = holdouts[1 - index];
  const variants = new Map([['linear', 0], ['variational', 1], ['calibrated', defaultBlend], ['transfer', fit([transfer])]]);
  return {heldMa: holdout.heldMa, inputAgesMa: holdout.inputAgesMa, nodes: size,
    fittedBlendAtThisAge: fit([holdout]), transferFitMa: transfer.heldMa, ...measure(holdout, variants)};
});

const result = {
  version: 1,
  defaultBlend,
  agesMa,
  method: 'Minimum-curvature natural cubic knot derivatives with a monotone Hermite slope limiter and an area-weighted ridge-calibrated blend with linear interpolation.',
  validationDesign: {
    fitting: 'Minimize area-weighted squared error across the two omitted-slice predictions plus 0.03 times the squared magnitude of the spline adjustment. Constrain blend to [0, 1].',
    calibrated: 'The same two held-out ages select this blend. These errors are calibration diagnostics.',
    transfer: 'Fit blend on the reconstruction error at the opposite held-out age and apply it to the target reconstruction. The two folds share source maps.',
    coast: 'Compare elevation sign in held-out nodes within ±200 m of the model sea level. Zero and positive elevation count as land, with a one-micrometre zero tolerance to prevent roundoff changing the score.',
    weighting: 'Global spherical cell area. Half weight at each ±180° endpoint and exact latitude strip area.',
    ridgeStrength,
    coastalBandM,
    zeroToleranceM,
  },
  raster: {width, height, sourceNodesPerFold: size, encoding: 'Int16 little-endian, metre'},
  validation,
  limitations: [
    'The source maps are four reconstructions produced by one project. Omitted-slice errors are differences between reconstructions, and the two available interior dates do not provide independent temporal replication.',
    'The blend learns one scalar. No plate rotation, ice-sheet, current, tectonic or sea-level history is inferred between those input dates.',
    'Display step controls sample the interpolating curve. They do not establish sub-million-year geological resolution or provide a calibrated confidence interval.',
  ],
  provenance: {
    inputGrids: loaded.map(item => item.provenance),
    source: 'https://doi.org/10.5281/zenodo.5460860',
    naturalSplineVariationalCharacterization: 'https://personal.math.vt.edu/embree/math5466/nanotes.pdf#page=70',
    command: 'node CetaceanPhylogeny/scripts/validate-paleomap-model.mjs',
    runtime: `Node ${process.version}`,
  },
};
writeFileSync(new URL('model-validation.json', dataDir), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({defaultBlend, validation}, null, 2));
