#!/usr/bin/env python3
"""Refit the deep coastal calibration and verify the frozen longitude splits.

Run with --deep. Add --check for a validation report without writing the fit.
Requires NumPy, SciPy and scikit-learn.
"""

from pathlib import Path
from runpy import run_path
import json

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier

SITE = Path(__file__).resolve().parents[1]
COAST = run_path(str(SITE / "scripts/train-paleomap-coast.py"))
AGES, HELD = COAST["ages"], COAST["holdouts"]
case, train = COAST["case"], COAST["train"]
COAST["S"].update(
    {4: COAST["samples"](2, 2), 5: COAST["samples"](2, 3)}
    | {phase: COAST["samples"](1, phase - 5) for phase in (6, 7, 8)}
)
PHASE_NAMES = {
    2: "primary",
    3: "complementary",
    4: "blindLongitude2",
    5: "blindLongitude3",
    6: "tuningLongitude4",
    7: "tuningLongitude5",
    8: "confirmationLongitude6",
}
REFERENCE_CONFIG = dict(
    gateStart=125,
    gateSpan=250,
    amplitude=350,
    shift=0.2,
    priorAmplitude=300,
    retention=0.84,
    productScale=2500,
)
CONFIG = REFERENCE_CONFIG | dict(
    gateStart=150,
    gateSpan=310,
    amplitude=520,
    shift=0.12,
    shallow=dict(limit=80, gateStart=125, gateSpan=125, amplitude=445, shift=0.31),
)


def prediction(a, b, height, influence, score, amplitude):
    updated = height + influence * (amplitude * np.tanh(score) - height)
    return np.clip(updated, np.minimum(a, b), np.maximum(a, b))


def smooth(ratio):
    clipped = np.clip(ratio, 0, 1)
    return clipped * clipped * (3 - 2 * clipped)


def terrain(dataset, age, phase, fit):
    base, release, stages, broad = fit
    anchors, gaps, t, relief, _, spatial, truth, area, linear = case(
        dataset, age, phase
    )
    left, young, old, right = anchors.T
    opposite = (young < 0) != (old < 0)
    if not all(gaps):
        opposite[:] = False
    taper = 4 * t * (1 - t)
    height = np.clip(
        linear + taper * 500 * (relief @ base),
        np.minimum(young, old),
        np.maximum(young, old),
    )
    height = np.where(bool(all(gaps)), height, linear)
    influence = taper * 500 / (500 + abs(height))
    score = np.where(
        (young == 0) | (old == 0),
        spatial @ COAST["mixed_section_weights"](release, stages),
        spatial @ release,
    )
    released = prediction(young, old, height, influence, score, 250)
    wide = prediction(
        young, old, height, influence, spatial @ broad, CONFIG["priorAmplitude"]
    )
    features = np.column_stack(
        [
            spatial,
            left / 250,
            young / 250,
            old / 250,
            right / 250,
            height / 250,
            influence,
            linear / 250,
            released / 250,
            wide / 250,
            (abs(released) - abs(wide)) / 250,
        ]
    )
    return (
        features,
        young,
        old,
        height,
        influence,
        np.where(opposite, released, height),
        truth,
        area,
        opposite,
    )


def fit_booster(hold, fit):
    dataset = [age for age in AGES if age != hold]
    features, truth, area = [], [], []
    for age in dataset[2:-2]:
        field, _, _, _, _, _, observed, weight, opposite = terrain(dataset, age, 1, fit)
        features.append(field[opposite])
        truth.append(observed[opposite])
        area.append(weight[opposite])
    field, observed, weight = map(np.concatenate, (features, truth, area))
    weight *= np.exp(-abs(observed) / 200) * np.where(observed == 0, 0.7, 1.0)
    # The runtime uses shallow, bounded trees. The reference zeros receive less
    # weight because they encode a shoreline convention rather than signed depth.
    model = HistGradientBoostingClassifier(
        max_iter=72,
        max_leaf_nodes=11,
        max_depth=4,
        learning_rate=0.105,
        l2_regularization=0.3,
        min_samples_leaf=120,
        max_bins=63,
        early_stopping=False,
        random_state=4,
    )
    return model.fit(field.astype(np.float32), observed >= 0, sample_weight=weight)


def packed_fit(booster, weights):
    roots, nodes = [], []
    for iteration in booster._predictors:
        root = len(nodes) // 4
        roots.append(root)
        for node in iteration[0].nodes:
            if node["is_leaf"]:
                nodes.extend([-1, float(np.float32(node["value"])), 0, 0])
            else:
                limit = node["num_threshold"]
                # Move the threshold slightly into the upper interval so the
                # <= split tolerates arithmetic roundoff in GPU-derived features.
                limit += 3e-6 * (1 + abs(limit))
                threshold = np.float32(limit)
                if threshold > limit:
                    threshold = np.nextafter(threshold, np.float32(-np.inf))
                nodes.extend(
                    [
                        int(node["feature_idx"]),
                        float(threshold),
                        root + int(node["left"]),
                        root + int(node["right"]),
                    ]
                )
    return dict(
        **CONFIG,
        roots=roots,
        nodes=nodes,
        intercept=float(np.float32(booster._baseline_prediction.item())),
        weights=[float(f"{weight:.10g}") for weight in weights],
    )


def packed_scores(model, features):
    nodes = np.asarray(model["nodes"], dtype=np.float32).reshape(-1, 4)
    features = features.astype(np.float32)
    score = np.full(len(features), model["intercept"])
    row = np.arange(len(features))
    for root in model["roots"]:
        index = np.full(len(features), root)
        for _ in range(4):
            feature, threshold, left, right = nodes[index].T
            pivot = features[row, np.maximum(feature.astype(int), 0)]
            index = np.where(
                feature < 0, index, np.where(pivot <= threshold, left, right)
            ).astype(int)
        score += nodes[index, 1]
    return score


def calibrated_height(young, old, height, influence, released, opposite, score, config):
    def gate_and_blend(settings):
        wide = prediction(
            young, old, height, influence, score + settings["shift"], settings["amplitude"]
        )
        gate = smooth((abs(young - old) - settings["gateStart"]) / settings["gateSpan"])
        return released + gate * (wide - released)

    mixed = gate_and_blend(config)
    if shallow := config.get("shallow"):
        near_shore = np.minimum(abs(young), abs(old)) <= shallow["limit"]
        mixed = np.where(near_shore, gate_and_blend(shallow), mixed)
    retention = config["retention"] * smooth(released * mixed / config["productScale"])
    return np.where(opposite, mixed + retention * (released - mixed), released)


def evaluate(
    young, old, height, influence, released, truth, area, opposite, score, linear
):
    inputs = young, old, height, influence, released, opposite, score
    previous = calibrated_height(*inputs, REFERENCE_CONFIG)
    candidate = calibrated_height(*inputs, CONFIG)
    assert np.all(candidate >= np.minimum(young, old) - 1e-8)
    assert np.all(candidate <= np.maximum(young, old) + 1e-8)
    predictions = [linear, previous, candidate]
    bands = {}
    for metres in (10, 50, 200):
        select = abs(truth) <= metres
        subsets = dict(
            all=select,
            nonzero=select & (truth != 0),
            zero=select & (truth == 0),
            land=select & (truth > 0),
            water=select & (truth < 0),
        )
        bands[metres] = {
            key: COAST["sample_record"](subset, truth, area, predictions)
            for key, subset in subsets.items()
        }
    water = truth < 0
    return dict(
        bands=bands,
        mass=area.sum(),
        water_mass=area[water].sum(),
        squared_errors=np.array(
            [area @ (series - truth) ** 2 for series in predictions]
        ),
        water_depth_error=np.array(
            [
                area[water] @ (np.minimum(series[water], 0) - truth[water]) ** 2
                for series in predictions
            ]
        ),
    )


def summary(folds):
    mse, depth = COAST["errors"](folds)
    return dict(
        mse=dict(previous=mse[1], candidate=mse[2]),
        underwaterDepthRMSE=dict(previous=depth[1], candidate=depth[2]),
        nearshore10=COAST["band_summary"](folds, 10, 2),
        nearshore50=COAST["band_summary"](folds, 50, 2),
        nearshore200=COAST["band_summary"](folds, 200, 2),
    )


def report_and_write(folds, fitted_model=None):
    report = {
        PHASE_NAMES[phase]: dict(
            role="confirmation" if phase == 8 else "calibration", **summary(by_age)
        )
        for phase, by_age in folds.items()
    }
    report["method"] = (
        "Two depth-bracket gates were calibrated using six spatial phases and frozen before the final "
        "odd-row longitude phase was evaluated. All phases exclude the target age from features and training "
        "and use disjoint target cells. Comparisons use the previous single-gate boosted release."
    )
    assert all(report[key]["nearshore200"]["agreement"] > 0.8756 for key in PHASE_NAMES.values())
    for key in PHASE_NAMES.values():
        row = report[key]
        broad = row["nearshore200"]
        # Keep each calibration score. Accept up to 0.01 percentage points in confirmation.
        tolerance = 0.0001 if row["role"] == "confirmation" else 0
        assert broad["agreement"] >= broad["previousAgreement"] - tolerance
        assert row["mse"]["candidate"] <= row["mse"]["previous"]
        assert row["underwaterDepthRMSE"]["candidate"] <= row["underwaterDepthRMSE"]["previous"]
        for metric in (row["nearshore50"], row["nearshore50"]["nonzero"]):
            assert metric["agreement"] >= metric["previousAgreement"]
    print(json.dumps(report, indent=2, allow_nan=False))
    if fitted_model is None:
        return
    path = SITE / "paleomap-ml-deep-fit.mjs"
    model = json.loads(
        path.read_text().split("export const deepLearnedFit=", 1)[1].strip().rstrip(";")
    )
    primary, complementary = report["primary"], report["complementary"]
    model["broadCoastalFit"] = fitted_model
    model["coastalBroadValidation"] = report
    for band in ("nearshore10", "nearshore50"):
        model["summary"][band] = dict(
            **primary[band], complementary=complementary[band]
        )
    model["summary"]["nearshore50"]["retained200m"] = dict(
        previousAgreement=primary["nearshore200"]["previousAgreement"],
        agreement=primary["nearshore200"]["agreement"],
        complementaryPreviousAgreement=complementary["nearshore200"][
            "previousAgreement"
        ],
        complementaryAgreement=complementary["nearshore200"]["agreement"],
    )
    model["summary"].update(
        previousLearnedMSE=primary["mse"]["previous"],
        learnedMSE=primary["mse"]["candidate"],
        learnedRMSE=primary["mse"]["candidate"] ** 0.5,
        previousCoastalAgreement=primary["nearshore200"]["previousAgreement"],
        learnedCoastalAgreement=primary["nearshore200"]["agreement"],
    )
    model["summary"]["underwaterDepthRMSE"] = dict(
        **primary["underwaterDepthRMSE"],
        complementaryPrevious=complementary["underwaterDepthRMSE"]["previous"],
        complementaryCandidate=complementary["underwaterDepthRMSE"]["candidate"],
    )
    prior = {row["age"]: row for row in model["validation"]}
    model["validation"] = COAST["report_folds"](folds[2], 2, prior)
    model["method"] = (
        "Spatial coastal curriculum with a bracket-constrained deep nearshore boost and shallow-endpoint gate"
    )
    path.write_text(
        "// Generated by scripts/train-paleomap-coast.py and scripts/train-paleomap-broad.py.\n"
        "export const deepLearnedFit="
        + json.dumps(model, indent=1, allow_nan=False)
        + ";\n"
    )


def main():
    if not COAST["deep"]:
        raise SystemExit(
            "This calibration applies to the older archive. Run with --deep."
        )
    folds = {phase: [] for phase in PHASE_NAMES}
    for hold in HELD:
        fit = train(hold, include_broad=True)
        booster = packed_fit(fit_booster(hold, fit), fit[-1])
        for phase in folds:
            field, *data = terrain(AGES, hold, phase, fit)
            folds[phase].append(
                dict(
                    age=hold,
                    **evaluate(
                        *data, packed_scores(booster, field), field[:, 36] * 250
                    ),
                )
            )
    trained = None
    if not COAST["args"].check:
        fit = train(include_broad=True)
        trained = packed_fit(fit_booster(None, fit), fit[-1])
    report_and_write(folds, trained)


if __name__ == "__main__":
    main()
