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


S = {1: samples(1), 2: samples(2), 3: samples(2, 1)}

# Fixed in development before evaluation on the complementary longitude phase.
CORE_TRAINING_SCALE = 120
CORE_WEIGHT = 0.5
COAST_AMPLITUDE = 250
BANDS = (200, 50, 10)
CANDIDATE_MIX = 0.125
BROAD_REPLAY = 0.45
SECTION_AGE_WIDTH = 50 if deep else 10
SECTION_DIMENSIONS = (6, 6)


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


def fit_curriculum(spatial, truth, area, sections, release):
    """Train successively narrower objectives with warm starts and section batches."""
    order = np.argsort(sections, kind="stable")
    spatial, truth, area, sections = (
        item[order] for item in (spatial, truth, area, sections)
    )
    magnitude = abs(truth)
    broad = area * np.exp(-magnitude / 300)
    section_area = np.bincount(sections, weights=broad)
    factor = np.sqrt(
        np.median(section_area[section_area > 0]) / np.maximum(1, section_area)
    )
    stratified = np.clip(factor[sections], 0.4, 2.5)
    boundaries = np.r_[
        0, np.flatnonzero(sections[1:] != sections[:-1]) + 1, len(sections)
    ]
    # Group adjacent geographic/age sections without dividing one section between batches.
    batches = [
        slice(boundaries[first], boundaries[min(first + 12, len(boundaries) - 1)])
        for first in range(0, len(boundaries) - 1, 12)
    ]
    # A zero reference carries the archive's land convention but is not a
    # signed shallow-depth observation. Keep it soft and reduce its narrow weight.
    target = np.where(truth == 0, 0.8, truth > 0)
    trained = release.copy()
    stages = []
    for narrow in BANDS:
        current = area * np.exp(-magnitude / narrow) * stratified
        if narrow < 200:
            current = np.where(truth == 0, current * 0.35, current)
        weights = (
            1 - BROAD_REPLAY
        ) * current / current.sum() + BROAD_REPLAY * broad / broad.sum()

        def objective(coefficient):
            change = coefficient - release
            value = (
                0.007 * (change @ change) / 2 + 0.003 * (coefficient @ coefficient) / 2
            )
            gradient = 0.007 * change + 0.003 * coefficient
            for batch in batches:
                matrix = spatial[batch]
                score = matrix @ coefficient
                label = target[batch]
                mass = weights[batch]
                value += mass @ (np.logaddexp(0, score) - label * score)
                gradient += matrix.T @ ((expit(score) - label) * mass)
            return value, gradient

        trained = minimize(
            objective,
            trained,
            method="L-BFGS-B",
            jac=True,
            options={"maxiter": 65, "ftol": 1e-9},
        ).x
        stages.append((1 - CANDIDATE_MIX) * release + CANDIDATE_MIX * trained)
    return stages


def mixed_section_weights(release, stages):
    # The 50 m and 10 m stages contribute 12.5% and 6.25%, respectively.
    return stages[1] + 0.5 * (stages[2] - release)


def train(hold=None, *, include_broad=False):
    training_ages = [age for age in ages if age != hold]
    targets = training_ages[2:-2] if deep else training_ages[1:-1]
    normal_matrix = np.zeros((28, 28))
    residual_vector = np.zeros(28)
    terrain_mass = 0.0
    features, observed, area_weights, section_blocks = [], [], [], []
    rows, cols, _ = S[1]
    lat_sections, lon_sections = SECTION_DIMENSIONS
    geo = (
        np.minimum(lat_sections - 1, rows * lat_sections // (height - 1)) * lon_sections
    )
    geo += np.minimum(lon_sections - 1, cols * lon_sections // (width - 1))
    for age in targets:
        heights, _, t, relief, _, spatial, truth, area, linear = case(
            training_ages, age, 1
        )
        residual = 4 * t * (1 - t) * relief
        active_area = area * (heights[:, 1] != heights[:, 2])
        normal_matrix += residual.T @ (residual * active_area[:, None])
        residual_vector += residual.T @ (active_area * (truth - linear) / 500)
        terrain_mass += active_area.sum()
        use = band(heights, 350)
        features.append(spatial[use])
        observed.append(truth[use])
        area_weights.append(area[use])
        section_blocks.append(
            geo[use] + lat_sections * lon_sections * (age // SECTION_AGE_WIDTH)
        )
    base_fit = np.linalg.solve(
        normal_matrix + np.eye(28) * 0.003 * terrain_mass, residual_vector
    )
    spatial, truth, area, sections = map(
        np.concatenate, (features, observed, area_weights, section_blocks)
    )

    def fit_band(scale):
        weights = area * np.exp(-abs(truth) / scale)
        return logistic(spatial, truth >= 0, weights, 0.003 * weights.sum())

    broad = fit_band(300)
    release = (1 - CORE_WEIGHT) * broad + CORE_WEIGHT * fit_band(CORE_TRAINING_SCALE)
    curriculum = fit_curriculum(spatial, truth, area, sections, release)
    return (
        (base_fit, release, curriculum, broad)
        if include_broad
        else (base_fit, release, curriculum)
    )


def sample_record(mask, truth, area, predictions):
    return dict(
        weight=float(area[mask].sum()),
        count=int(mask.sum()),
        correct=np.array(
            [
                area[mask] @ ((prediction[mask] >= -1e-6) == (truth[mask] >= 0))
                for prediction in predictions
            ]
        ),
        absolute_error=np.array(
            [
                area[mask] @ abs(prediction[mask] - truth[mask])
                for prediction in predictions
            ]
        ),
        error_within10=np.array(
            [
                area[mask] @ (abs(prediction[mask] - truth[mask]) <= 10)
                for prediction in predictions
            ]
        ),
    )


def compare(hold, phase, fitted):
    base_fit, release_fit, stages = fitted
    heights, gaps, t, relief, _, spatial, truth, area, linear = case(ages, hold, phase)
    a, b = heights[:, 1], heights[:, 2]
    minimum, maximum = np.minimum(a, b), np.maximum(a, b)
    taper = 4 * t * (1 - t)
    supported = not deep or all(gaps)
    relief_prediction = (
        np.clip(linear + 500 * taper * (relief @ base_fit), minimum, maximum)
        if supported
        else linear
    )
    distinct_signs = (a < 0) != (b < 0)
    influence = taper * 500 / (500 + abs(relief_prediction))

    def correction(coefficients):
        if not supported:
            return linear
        target = COAST_AMPLITUDE * np.tanh(spatial @ coefficients)
        adjusted = np.clip(
            relief_prediction + influence * (target - relief_prediction),
            minimum,
            maximum,
        )
        return np.where(distinct_signs, adjusted, relief_prediction)

    baseline = correction(release_fit)
    has_source_zero = (a == 0) | (b == 0)
    predictions = [
        linear,
        baseline,
        *(correction(weights) for weights in stages),
        np.where(
            has_source_zero,
            correction(mixed_section_weights(release_fit, stages)),
            baseline,
        ),
    ]
    masks = {}
    for limit in BANDS:
        selected = abs(truth) <= limit
        masks[limit] = {
            "all": selected,
            "zero": selected & (truth == 0),
            "nonzero": selected & (truth != 0),
            "land": selected & (truth > 0),
            "water": selected & (truth < 0),
        }
    water = truth < 0
    return dict(
        age=hold,
        mass=float(area.sum()),
        water_mass=float(area[water].sum()),
        squared_errors=np.array(
            [area @ (prediction - truth) ** 2 for prediction in predictions]
        ),
        water_depth_error=np.array(
            [
                area[water] @ (np.minimum(prediction[water], 0) - truth[water]) ** 2
                for prediction in predictions
            ]
        ),
        bands={
            limit: {
                name: sample_record(mask, truth, area, predictions)
                for name, mask in groups.items()
            }
            for limit, groups in masks.items()
        },
    )


def band_summary(folds, band_metres, stage):
    release = 1

    def metric(name, key, index):
        records = [fold["bands"][band_metres][name] for fold in folds]
        weight = sum(row["weight"] for row in records)
        return sum(row[key][index] for row in records) / weight if weight else None

    def count(name):
        return sum(fold["bands"][band_metres][name]["count"] for fold in folds)

    def balanced(index):
        land = metric("land", "correct", index)
        water = metric("water", "correct", index)
        return (land + water) / 2 if land is not None and water is not None else None

    return dict(
        bandMetres=band_metres,
        sampleCount=count("all"),
        previousAgreement=metric("all", "correct", release),
        agreement=metric("all", "correct", stage),
        zeroCount=count("zero"),
        previousZeroAgreement=metric("zero", "correct", release),
        zeroAgreement=metric("zero", "correct", stage),
        nonzero=dict(
            sampleCount=count("nonzero"),
            previousAgreement=metric("nonzero", "correct", release),
            agreement=metric("nonzero", "correct", stage),
        ),
        balancedSign=dict(
            previousAgreement=balanced(release), agreement=balanced(stage)
        ),
        elevationError=dict(
            previousMeanAbsoluteMetres=metric("all", "absolute_error", release),
            meanAbsoluteMetres=metric("all", "absolute_error", stage),
            previousWithin10m=metric("all", "error_within10", release),
            within10m=metric("all", "error_within10", stage),
        ),
    )


def errors(folds):
    mse = sum(fold["squared_errors"] for fold in folds) / sum(
        fold["mass"] for fold in folds
    )
    depth = sum(fold["water_depth_error"] for fold in folds) / sum(
        fold["water_mass"] for fold in folds
    )
    return mse, np.sqrt(depth)


def candidate_checks(primary, complementary, stage):
    # Configurations are frozen before evaluation. Require both independent
    # longitude phases to retain real-sign nearshore performance. All-zero 10 m
    # labels document the map's shoreline convention and cannot promote a model.
    for folds in (primary, complementary):
        scores = band_summary(folds, 50, stage)
        nonzero = scores["nonzero"]
        if scores["agreement"] < scores["previousAgreement"]:
            return False
        if (
            nonzero["agreement"] is None
            or nonzero["agreement"] < nonzero["previousAgreement"]
        ):
            return False
        broad = band_summary(folds, 200, stage)
        if broad["agreement"] < broad["previousAgreement"] - 0.0005:
            return False
        mse, depth = errors(folds)
        if mse[stage] > mse[1] * 1.0005 or depth[stage] > depth[1] * 1.0005:
            return False
    return True


def report_folds(folds, stage, prior):
    rows = []
    for fold in folds:
        near10, near50, near200 = (
            band_summary([fold], band, stage) for band in (10, 50, 200)
        )
        mse, _ = errors([fold])
        age = fold["age"]
        rows.append(
            dict(
                **{
                    **prior.get(age, {}),
                    **dict(
                        age=age,
                        linearRMSE=mse[0] ** 0.5,
                        previousLearnedRMSE=mse[1] ** 0.5,
                        learnedRMSE=mse[stage] ** 0.5,
                        previousCoastalAgreement=near200["previousAgreement"],
                        learnedCoastalAgreement=near200["agreement"],
                        previousCoastal50Agreement=near50["previousAgreement"],
                        learnedCoastal50Agreement=near50["agreement"],
                        coastal50Samples=near50["sampleCount"],
                        previousCoastal10Agreement=near10["previousAgreement"],
                        learnedCoastal10Agreement=near10["agreement"],
                        coastal10Samples=near10["sampleCount"],
                        coastal10ZeroSamples=near10["zeroCount"],
                        coastal10Nonzero=near10["nonzero"],
                        coastal10BalancedSign=near10["balancedSign"],
                    ),
                }
            )
        )
    return rows


def main():
    folds = {2: [], 3: []}
    for hold in holdouts:
        fitted = train(hold)
        for phase in folds:
            folds[phase].append(compare(hold, phase, fitted))
    primary, complementary = folds[2], folds[3]
    section_candidate = 5
    stage = (
        section_candidate
        if candidate_checks(primary, complementary, section_candidate)
        else 1
    )
    chosen = 10 if stage == section_candidate else None

    mse, depth = errors(primary)
    complementary_mse, complementary_depth = errors(complementary)
    previous, current = 1, stage
    if args.check:
        primary, complementary = complementary, primary
        mse, complementary_mse = complementary_mse, mse
        depth, complementary_depth = complementary_depth, depth

    def comparative(band):
        result = band_summary(primary, band, current)
        result["complementary"] = band_summary(complementary, band, current)
        return result

    updated50, updated10 = comparative(50), comparative(10)
    retained200 = comparative(200)
    updated50["retained200m"] = dict(
        previousAgreement=retained200["previousAgreement"],
        agreement=retained200["agreement"],
        complementaryPreviousAgreement=retained200["complementary"][
            "previousAgreement"
        ],
        complementaryAgreement=retained200["complementary"]["agreement"],
    )
    result = dict(
        previousLearnedMSE=mse[previous],
        learnedMSE=mse[current],
        learnedRMSE=mse[current] ** 0.5,
        previousCoastalAgreement=retained200["previousAgreement"],
        learnedCoastalAgreement=retained200["agreement"],
        nearshore50=updated50,
        nearshore10=updated10,
        underwaterDepthRMSE=dict(
            previous=depth[previous],
            candidate=depth[current],
            complementaryPrevious=complementary_depth[previous],
            complementaryCandidate=complementary_depth[current],
        ),
    )
    stages = [
        dict(
            bandMetres=band,
            nearshore50=band_summary(primary, 50, index),
            complementary50=band_summary(complementary, 50, index),
            narrow10=band_summary(primary, 10, index),
            complementary10=band_summary(complementary, 10, index),
            eligible=candidate_checks(primary, complementary, index),
        )
        for index, band in enumerate(BANDS, 2)
    ]
    curriculum = dict(
        bandsMetres=BANDS,
        ageBlockMa=SECTION_AGE_WIDTH,
        latitudeBlockDegrees=30,
        longitudeBlockDegrees=60,
        warmStart=True,
        broadReplayFraction=BROAD_REPLAY,
        stageBlend=CANDIDATE_MIX,
        selectedStageMetres=chosen,
        stages=stages,
        deploymentScope="Opposite-sign brackets with an exact zero-elevation source endpoint",
        deploymentBlend={"release": 0.8125, "50m": 0.125, "10m": 0.0625},
        sectionCandidate=dict(
            nearshore50=band_summary(primary, 50, section_candidate),
            complementary50=band_summary(complementary, 50, section_candidate),
            nearshore10=band_summary(primary, 10, section_candidate),
            complementary10=band_summary(complementary, 10, section_candidate),
            accepted=chosen is not None,
        ),
        validationNote="The ±10 m source holdout contains only exactly 0 m reference levels. "
        "Its sign score checks the 0 m land convention. Nonzero and balanced sign results require observed samples.",
    )

    print(
        json.dumps(
            dict(
                **result,
                curriculum=curriculum,
                validation=report_folds(primary, current, {}),
            ),
            indent=2,
            allow_nan=False,
        )
    )
    if args.check:
        return
    name = "deepLearnedFit" if deep else "learnedFit"
    output = SITE / ("paleomap-ml-deep-fit.mjs" if deep else "paleomap-ml-fit.mjs")
    model = json.loads(
        output.read_text().split("export const " + name + "=", 1)[1].strip().rstrip(";")
    )
    # The deep boost consumes this base model's predictions. It is re-fitted by
    # train-paleomap-broad.py after a new coastal curriculum build.
    model.pop("broadCoastalFit", None)
    model.pop("coastalBroadValidation", None)
    model["coastalCurriculum"] = curriculum
    model["validationDesign"] = (
        "Each held age is removed from all training features and reconstruction inputs. "
        "Training uses odd preview-grid rows. Primary and complementary checks share held ages and use offset "
        "even-row longitude samples weighted by cosine latitude. Baseline is the released ±50 m correction."
    )
    model["coastalValidation"] = (
        "Held-out PALEOMAP elevations within ±10, ±50 and ±200 m. The ±10 m reference is entirely zero. "
        "The correction acts where source brackets have opposite signs and cannot exceed either source height."
    )
    if chosen is not None:
        model["method"] = (
            "Supervised ridge relief with spatial nearshore correction and section curriculum"
        )
        _, release, stage_fits = train()
        model["coastalSectionWeights"] = [
            float(f"{coefficient:.10g}")
            for coefficient in mixed_section_weights(release, stage_fits)
        ]
    else:
        model.pop("coastalSectionWeights", None)
    model["summary"].update(result)
    prior = {fold["age"]: fold for fold in model["validation"]}
    model["validation"] = report_folds(primary, current, prior)
    output.write_text(
        "// Generated by scripts/train-paleomap-ml.mjs and scripts/train-paleomap-coast.py.\n"
        + "export const "
        + name
        + "="
        + json.dumps(model, indent=1, allow_nan=False)
        + ";\n"
    )


if __name__ == "__main__":
    main()
