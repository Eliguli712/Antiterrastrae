import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {endianness} from 'node:os';
import {gunzipSync} from 'node:zlib';
import {prepareTemporalModel} from '../paleomap-model.mjs';
import {selectTemporalWindow} from '../paleomap-window.mjs';

const dataDir = new URL('../data/paleomap/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dataDir)));
const {agesMa, grid: {width, height, longitudeStep}} = manifest;
const heldAges = agesMa.slice(1, -1);
const size = width * height;
const coastalBandM = 200;
const zeroToleranceM = 1e-6;
const ridgeStrength = .03;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const round = value => Number(value.toFixed(6));

function loadGrid(age) {
  const {file, sha256: expected} = manifest.slices[age];
  const archive = readFileSync(new URL(file, dataDir));
  const raw = gunzipSync(archive);
  if (raw.byteLength !== size * 2) throw new RangeError(`Unexpected raster length for ${file}.`);
  const provenance = {ageMa: age, file, gzipSha256: sha256(archive), rasterSha256: sha256(raw)};
  if (provenance.gzipSha256 !== expected) throw new Error(`Checksum mismatch for ${file}.`);
  if (endianness() === 'BE') raw.swap16();
  return {provenance, grid: new Int16Array(raw.buffer, raw.byteOffset, size)};
}

const loaded = new Map(agesMa.map(age => [age, loadGrid(age)]));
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
  const inputAgesMa = selectTemporalWindow(agesMa.filter(age => age !== heldMa), heldMa);
  const inputs = inputAgesMa.map(age => loaded.get(age).grid);
  const truth = loaded.get(heldMa).grid;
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
  const stats = totals.map(stat => ({
    blend: stat.blend,
    rmseM: round(Math.sqrt(stat.square / totalWeight)),
    maeM: round(stat.absolute / totalWeight),
    biasM: round(stat.signed / totalWeight),
    coastalAgreementFraction: round(stat.agreement / coastalWeight),
  }));
  return {coastalNodes, coastalWeight, ...Object.fromEntries(Array.from(variants.keys(), (name, i) => [name, stats[i]]))};
}

const holdouts = heldAges.map(prepareHoldout);
const defaultBlend = fit(holdouts);
const validation = holdouts.map((holdout, index) => {
  const transfer = holdouts.filter((_, i) => i !== index);
  const variants = new Map([['linear', 0], ['variational', 1], ['calibrated', defaultBlend], ['transfer', fit(transfer)]]);
  return {heldMa: holdout.heldMa, inputAgesMa: holdout.inputAgesMa, nodes: size,
    fittedBlendAtThisAge: fit([holdout]), transferFitMa: transfer.map(item => item.heldMa), ...measure(holdout, variants)};
});

const coastalWeight = validation.reduce((sum, row) => sum + row.coastalWeight, 0);
const mean = read => validation.reduce((sum, row) => sum + read(row), 0) / validation.length;
const summary = Object.fromEntries(['linear', 'variational', 'calibrated', 'transfer'].map(variant => [variant, {
  rmseM: round(Math.sqrt(mean(row => row[variant].rmseM ** 2))),
  maeM: round(mean(row => row[variant].maeM)),
  biasM: round(mean(row => row[variant].biasM)),
  coastalAgreementFraction: round(validation.reduce((sum, row) =>
    sum + row.coastalWeight * row[variant].coastalAgreementFraction, 0) / coastalWeight),
}]));

const result = {
  version: 2,
  defaultBlend,
  agesMa,
  method: 'Minimum-curvature natural cubic knot derivatives with a monotone Hermite slope limiter and an area-weighted ridge-calibrated blend with linear interpolation.',
  validationDesign: {
    window: 'Omit each interior source age in turn and take the four closest bracketing and neighbouring anchors, with the same boundary window as the browser.',
    fitting: 'Minimize area-weighted squared error across the omitted-slice predictions plus 0.03 times the squared magnitude of the spline adjustment. Constrain blend to [0, 1].',
    calibrated: 'All held-out ages select this blend. These errors are calibration diagnostics.',
    transfer: 'Fit blend on all other omitted-age reconstruction errors and apply it to the target age. The folds overlap in their source maps, so this is not an independent validation.',
    coast: 'Compare elevation sign in held-out nodes within ±200 m of the model sea level. Zero and positive elevation count as land, with a one-micrometre zero tolerance to prevent roundoff changing the score.',
    weighting: 'Global spherical cell area. Half weight at each ±180° endpoint and exact latitude strip area.',
    ridgeStrength,
    coastalBandM,
    zeroToleranceM,
  },
  raster: {width, height, sourceNodesPerFold: size, encoding: 'Int16 little-endian, metre'},
  summary,
  validation,
  limitations: [
    'The source maps are reconstructions produced by one project. Omitted-slice errors are differences between reconstructions, not measurement errors or independent validation.',
    'The blend learns one scalar. No plate rotation, ice-sheet, current, tectonic or sea-level history is inferred between those input dates.',
    'Display step controls sample the interpolating curve. They do not establish sub-million-year geological resolution or provide a calibrated confidence interval.',
  ],
  provenance: {
    inputGrids: [...loaded.values()].map(item => item.provenance),
    source: 'https://doi.org/10.5281/zenodo.5460860',
    naturalSplineVariationalCharacterization: 'https://personal.math.vt.edu/embree/math5466/nanotes.pdf#page=70',
    command: 'node CetaceanPhylogeny/scripts/validate-paleomap-model.mjs',
    runtime: `Node ${process.version}`,
  },
};
writeFileSync(new URL('model-validation.json', dataDir), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({defaultBlend, summary, validation}, null, 2));
