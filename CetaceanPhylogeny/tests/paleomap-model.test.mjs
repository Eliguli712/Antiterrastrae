import assert from 'node:assert/strict';
import test from 'node:test';
import {limitTemporalSlope, prepareTemporalModel} from '../paleomap-model.mjs';
import {learnedFit} from '../paleomap-ml-fit.mjs';

test('trained relief uses the NOAA model and converges to its present-day endpoint',()=>{
 const ages=[0,5,10,15],frames=[[-5166],[-3450],[-4195],[-4010]];
 assert.equal(learnedFit.presentAnchor,'etopo2022-modern.i16.gz');
 assert.equal(learnedFit.validation.length,10);
 assert.ok(learnedFit.weights.every(Number.isFinite));
 assert.equal(prepareTemporalModel(ages,0,{method:'learned'}).sample(frames,0),-5166);
 const almost=prepareTemporalModel(ages,.0001,{method:'learned'}).sample(frames,0);
 assert.ok(almost>=-5166&&almost<-5165.75);
 const middle=prepareTemporalModel(ages,2.5,{method:'learned'});
 assert.notEqual(middle.sample(frames,0),middle.linearSample(frames,0));
 assert.ok(middle.sample(frames,0)>=-5166&&middle.sample(frames,0)<=-3450);
});

const near = (actual, expected, epsilon = 1e-10) => {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} differs from ${expected}`);
};

test('temporal reconstruction keeps source ages exact in the order of the supplied rasters', () => {
  const ages = [20, 10, 5, 15];
  const grids = [[950, -5], [-2, -100], [-174, 0], [57, 100]];
  for (const [index, age] of ages.entries()) {
    const model = prepareTemporalModel(ages, age, {blend: .2866});
    assert.equal(model.isAnchor, true);
    assert.equal(model.olderMa, age);
    assert.equal(model.youngerMa, age);
    assert.equal(model.neighborIndices.younger, index);
    assert.equal(model.neighborIndices.older, index);
    assert.equal(model.sample(grids, 0), grids[index][0]);
    assert.equal(model.sample(grids, 1), grids[index][1]);
  }
  assert.throws(() => prepareTemporalModel(ages, 20.0001), /outside/);
  assert.throws(() => prepareTemporalModel(ages, 4.9999), /outside/);
  assert.throws(() => prepareTemporalModel([5, 10, 10], 8), /distinct/);
});

test('natural-spline coefficients are independent of map heights and reproduce a known cubic', () => {
  const model = prepareTemporalModel([0, 1, 2], .5);
  const grid = [[0], [1], [0]];
  near(model.sample(grid, 0), .6875);
  near(model.linearSample(grid, 0), .5);
  assert.deepEqual(model.neighborIndices, {before: -1, younger: 0, older: 1, after: 2});
  assert.deepEqual(model.neighborGaps, {before: 0, after: 1});
  near(model.derivativeWeights.younger[1], 1.5);
  near(model.derivativeWeights.older[1], 0);
  near(model.weights[1], .6875);
  near(Array.from(model.weights).reduce((sum, value) => sum + value, 0), 1);
});

test('slope limiting remains monotone even for sharp relief changes at source knots', () => {
  const ages = [5, 10, 15, 20];
  for (const heights of [[-500, -250, 3500, 3520], [3000, 4, 5, 970], [-1, -1, -10000, 0], [1, -1, 1, -1]]) {
    const rasters = heights.map(height => [height]);
    for (const interval of [0, 1, 2]) {
      const start = heights[interval];
      const end = heights[interval + 1];
      let previous = start;
      for (let step = 1; step <= 100; step++) {
        const age = ages[interval] + step * .05;
        const height = prepareTemporalModel(ages, age, {blend: .2866}).sample(rasters, 0);
        assert.ok(height >= Math.min(start, end) - 1e-9 && height <= Math.max(start, end) + 1e-9);
        assert.ok((height - previous) * Math.sign(end - start) >= -1e-9);
        previous = height;
      }
    }
  }
  assert.equal(limitTemporalSlope(100, 10, 2), 3);
  assert.equal(limitTemporalSlope(-100, 10, 2), 0);
  assert.equal(limitTemporalSlope(-100, -10, 2), 0);
});

test('linear mode and the variational blend support a 0.0001 Ma evaluation interval', () => {
  const ages = [5, 10, 15, 20];
  const rasters = [[1000], [2000], [3000], [4000]];
  for (const age of [13.8201, 13.8202]) {
    const linear = prepareTemporalModel(ages, age, {method: 'linear'});
    const variational = prepareTemporalModel(ages, age, {blend: .2866});
    near(linear.sample(rasters, 0), 200 * age);
    near(variational.sample(rasters, 0), 200 * age);
  }
  assert.throws(() => prepareTemporalModel(ages, 14, {blend: 1.2}), /blend/);
});
