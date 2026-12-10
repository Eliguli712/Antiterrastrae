#!/usr/bin/env python3
"""Fit and validate a strict-bracket coastal correction on PALEOMAP previews.

Execute the matching train-paleomap-ml.mjs command first when retraining the
base relief model. Dependencies are NumPy and SciPy.
"""

import os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
from pathlib import Path
import argparse
import gzip
import json
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit

# The preview rasters are the common 0.5° source grid for all supported archives.
SITE = Path(__file__).resolve().parents[1]
ROOT = SITE / "data/paleomap"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--deep", action="store_true", help="Use 60–540 Ma source rasters")
parser.add_argument(
    "--check",
    action="store_true",
    help="Evaluate on complementary sampled longitudes and leave fit artifacts untouched",
)
args = parser.parse_args()
M = json.loads((ROOT / "manifest.json").read_text())
arch = json.loads((ROOT / "deep/manifest.json").read_text())
deep = args.deep
ages = [50, 55, *arch["agesMa"]] if deep else M["agesMa"]
holdouts = (
    [60, 65, 115, 165, 215, 265, 315, 365, 415, 465, 515, 535] if deep else ages[1:-1]
)
width, height = M["previewGrid"]["width"], M["previewGrid"]["height"]
frames = {}
for age in ages:
    info = arch["slices"].get(str(age)) if deep else None
    base = ROOT / "deep" if info else ROOT
    info = info or (M["modernAnchor"] if not age else M["slices"][str(age)])
    frames[age] = np.frombuffer(
        gzip.decompress((base / info["previewFile"]).read_bytes()), dtype="<i2"
    ).reshape(height, width)


def samples(phase, shift=0):
    y, x = np.meshgrid(
        np.arange(phase, height - 1, 2), np.arange(1, width - 1), indexing="ij"
    )
    which = (x % 4) == (np.where(y % 4 == phase, 1, 3) + shift) % 4
    y, x = y[which], x[which]
    return y, x, np.cos(np.deg2rad(90 - y * 0.5))


S = {1: samples(1), 2: samples(2, int(args.check))}


def case(dataset, age, phase):
    i = dataset.index(age)
    y, x, weight = S[phase]
    age0 = dataset[i - 1]
    age1 = dataset[i + 1]
    left = dataset[i - 2] if i > 1 else age0
    right = dataset[i + 2] if i + 2 < len(dataset) else age1
    gaps = np.array([age0 - left, right - age1], dtype=float)
    interval = age1 - age0
    t = (age - age0) / interval
    frameset = [frames[v] for v in (left, age0, age1, right)]
    l, a, b, r = (f[y, x].astype(float) for f in frameset)
    prior = l - a
    after = r - b
    mean = (a + b) / 2
    diff = b - a
    baseline = (1 - t) * a + t * b
    clip = lambda val: np.clip(val, -6, 6)
    normalize = lambda val: np.clip(val, -4, 4)
    change = clip(diff / 500)
    p = (
        clip((-prior * interval / gaps[0] - diff) / 500)
        if gaps[0]
        else np.zeros_like(a)
    )
    n = clip((after * interval / gaps[1] - diff) / 500) if gaps[1] else np.zeros_like(a)
    shallow = 1 / (1 + abs(mean) / 800)
    wet = np.clip(-mean / 1600, -1, 1)
    rise, bend0, bend1 = abs(change), abs(p), abs(n)
    shoulder = np.maximum(bend0, bend1)
    variation = np.maximum(rise, shoulder)
    F = np.column_stack(
        [
            change,
            p,
            n,
            shallow * change,
            shallow * p,
            shallow * n,
            wet * change,
            wet * p,
            wet * n,
            rise,
            bend0,
            bend1,
            wet * rise,
            wet * bend0,
            wet * bend1,
            shallow * variation,
            wet * variation,
            wet * shoulder,
            variation * wet * wet,
            shallow * rise,
            shallow * shoulder,
            abs(p + n),
            abs(p - n),
            bend0 * bend1 / 6,
            clip(prior / 500),
            clip(after / 500),
            clip((prior + after) / 500),
            np.clip(mean / 3000, -1, 1) * variation,
        ]
    )
    coast = np.column_stack(
        [
            np.ones_like(a),
            normalize(baseline / 200),
            baseline / (abs(a) + abs(b) + 1),
            normalize((prior + after) / 400),
            normalize(((1 - t) * l + t * r) / 200),
            np.sign(diff),
        ]
    )
    cold = []
    for f, v in zip(frameset, [l, a, b, r]):
        ns = np.stack([f[y + 1, x], f[y - 1, x], f[y, x - 1], f[y, x + 1]]).astype(
            float
        )
        g = np.abs(ns[0] - ns[1]) + np.abs(ns[2] - ns[3])
        cold.extend(
            [
                (v / (80 + g)).clip(-4, 4),
                (ns >= 0).mean(axis=0),
                np.clip((ns.mean(axis=0) - v) / 200, -4, 4),
            ]
        )
    p = np.column_stack(
        [
            coast,
            normalize(a / 200),
            normalize(b / 200),
            normalize(l / 200),
            normalize(r / 200),
            np.arcsinh(a / 200),
            np.arcsinh(b / 200),
            np.arcsinh(baseline / 200),
            normalize((a + b) / 400),
            normalize((prior - after) / 400),
            normalize((t * prior + (1 - t) * after) / 200),
            *cold,
            normalize(((1 - t) * cold[1] + t * cold[4] - 0.5) * 4),
            np.cos(np.deg2rad(90 - y * 0.5)),
        ]
    )
    vec = frames[age][y, x].astype(float)
    return np.column_stack([l, a, b, r]), gaps, t, F, coast, p, vec, weight, baseline


def band(X, same):
    a, b = X[:, 1], X[:, 2]
    return ((a < 0) != (b < 0)) | (
        (np.minimum(abs(a), abs(b)) <= same) & (abs((a + b) / 2) <= 2 * same)
    )


def logistic(X, Y, W, lam):
    size = X.shape[1]

    def value(b):
        score = X @ b
        return (
            (W * (np.logaddexp(0.0, score) - Y * score)).sum() + lam * (b @ b) / 2,
            X.T @ ((expit(score) - Y) * W) + lam * b,
        )

    return minimize(
        value,
        np.zeros(size),
        method="L-BFGS-B",
        jac=True,
        options={"maxiter": 100, "ftol": 1e-9},
    ).x


def train(hold=None):
    train = [x for x in ages if x != hold]
    c = (case(train, age, 1) for age in (train[2:-2] if deep else train[1:-1]))
    temporal = np.zeros((28, 28))
    target = np.zeros(28)
    mass = 0.0
    coast = []
    y = []
    w = []
    feature = []
    yf = []
    wf = []
    for X, gap, t, F, G, P, Y, W, B in c:
        p = 4 * t * (1 - t) * F
        W1 = W * (X[:, 1] != X[:, 2])
        temporal += p.T @ (p * W1[:, None])
        target += p.T @ (W1 * (Y - B) / 500)
        mass += W1.sum()
        take = (X[:, 1] < 0) != (X[:, 2] < 0)
        coast.append(G[take])
        y.append(Y[take] >= 0)
        w.append((W * np.exp(-abs(Y) / 1000))[take])
        take = band(X, 350)
        W = W * np.exp(-abs(Y) / 300)
        feature.append(P[take])
        yf.append(Y[take])
        wf.append(W[take])
    basefit = np.linalg.solve(temporal + np.eye(28) * 0.003 * mass, target)
    coast, y, w = map(np.concatenate, (coast, y, w))
    coastfit = logistic(coast, y, w, 0.003 * w.sum()) if not deep else None
    spatial, targets, weights = map(np.concatenate, (feature, yf, wf))
    spatial_fit = logistic(spatial, targets >= 0, weights, 0.003 * weights.sum())
    return basefit, coastfit, spatial_fit


def compare(hold):
    basefit, coastfit, spatial_fit = train(hold)
    heights, gaps, t, relief, coast, spatial, truth, area, linear = case(ages, hold, 2)
    a, b = heights[:, 1], heights[:, 2]
    minimum, maximum = np.minimum(a, b), np.maximum(a, b)
    taper = 4 * t * (1 - t)
    supported = not deep or all(gaps)
    relief_prediction = (
        np.clip(linear + 500 * taper * (relief @ basefit), minimum, maximum)
        if supported
        else linear
    )
    distinct_signs = (a < 0) != (b < 0)
    influence = taper * 500 / (500 + abs(relief_prediction))

    def correction(coefficients, features, amplitude):
        predictor = amplitude * np.tanh(features @ coefficients)
        clipping = np.clip(
            relief_prediction + influence * (predictor - relief_prediction),
            minimum,
            maximum,
        )
        return np.where(distinct_signs, clipping, relief_prediction)

    previous = (
        correction(coastfit, coast, 500) if coastfit is not None else relief_prediction
    )
    new = correction(spatial_fit, spatial, 140) if supported else linear
    nearshore = abs(truth) <= 200
    predictions = [linear, previous, new]
    mass = float(area.sum())
    coastal_mass = float(area[nearshore].sum())
    squared_errors = [
        float(area @ (prediction - truth) ** 2) for prediction in predictions
    ]
    sign_agreement = [
        float(
            area[nearshore]
            @ ((prediction[nearshore] >= -1e-6) == (truth[nearshore] >= 0))
        )
        for prediction in predictions
    ]
    result = dict(
        age=hold,
        linearRMSE=(squared_errors[0] / mass) ** 0.5,
        previousLearnedRMSE=(squared_errors[1] / mass) ** 0.5,
        learnedRMSE=(squared_errors[2] / mass) ** 0.5,
        previousCoastalAgreement=sign_agreement[1] / coastal_mass,
        learnedCoastalAgreement=sign_agreement[2] / coastal_mass,
    )
    return (
        result,
        np.array(squared_errors),
        np.array(sign_agreement),
        mass,
        coastal_mass,
    )


def main():
    folds = [compare(hold) for hold in holdouts]
    mass = sum(fold[3] for fold in folds)
    coastal_mass = sum(fold[4] for fold in folds)
    mse = sum(fold[1] for fold in folds) / mass
    agreement = sum(fold[2] for fold in folds) / coastal_mass
    result = dict(
        previousLearnedMSE=mse[1],
        learnedMSE=mse[2],
        learnedRMSE=mse[2] ** 0.5,
        previousCoastalAgreement=agreement[1],
        learnedCoastalAgreement=agreement[2],
    )
    print(json.dumps(dict(**result, validation=[fold[0] for fold in folds]), indent=2))
    if args.check:
        return
    name = "deepLearnedFit" if deep else "learnedFit"
    output = SITE / ("paleomap-ml-deep-fit.mjs" if deep else "paleomap-ml-fit.mjs")
    model = json.loads(
        output.read_text().split("export const " + name + "=", 1)[1].strip().rstrip(";")
    )
    model["method"] = (
        "Supervised ridge relief with a spatially informed nearshore logistic correction"
    )
    model["validationDesign"] = (
        "Each held age is removed from all training features and reconstruction inputs. "
        "Train on odd rows, evaluate on even rows of the 0.5° previews using cosine latitude weights."
    )
    model["coastalValidation"] = (
        "Signs within ±200 m of modeled sea level in independent PALEOMAP frames. "
        "The correction is restricted to cells where the two bracketing values have opposite signs."
    )
    model["coastalSpatialWeights"] = [
        float(f"{coefficient:.10g}") for coefficient in train()[2]
    ]
    model["summary"].update(result)
    prior_validation = {fold["age"]: fold for fold in model["validation"]}
    model["validation"] = [
        {**prior_validation[fold[0]["age"]], **fold[0]} for fold in folds
    ]
    output.write_text(
        "// Generated by scripts/train-paleomap-ml.mjs and scripts/train-paleomap-coast.py.\n"
        + "export const "
        + name
        + "="
        + json.dumps(model, indent=1)
        + ";\n"
    )


if __name__ == "__main__":
    main()
