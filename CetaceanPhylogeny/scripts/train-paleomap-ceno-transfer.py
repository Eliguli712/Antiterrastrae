#!/usr/bin/env python3
"""Validate strict-bracket Cenozoic transfer on PALEOMAP preview rasters.

Run without --write to reproduce validation. --search repeats development
selection before checking the three frozen-configuration spatial phases.
Dependencies are NumPy and SciPy. The script samples the common 0.5° grids.
"""

import argparse
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
from runpy import run_path
import sys

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"

import numpy as np
from scipy.optimize import minimize
from scipy.special import expit

SITE = Path(__file__).resolve().parents[1]
FROZEN = ("endpoint-zero", 0.15, 75, 0.25)
BANDS = (10, 50, 200)
PHASES = ("primary", "complementary", "extraLongitudeA", "extraLongitudeB")


def load_sources():
    argv = sys.argv[:]
    try:
        sys.argv = argv[:1]
        coast = run_path(str(SITE / "scripts/train-paleomap-coast.py"))
    finally:
        sys.argv = argv

    archive = coast["arch"]
    older = archive["agesMa"]
    if older != list(range(60, 541, 5)) or set(older) & set(coast["ages"]):
        raise ValueError("Expected 97 nonoverlapping 60–540 Ma source frames")
    manifest = coast["M"]
    for age in coast["ages"]:
        record = manifest["slices"][str(age)] if age else manifest["modernAnchor"]
        verified_preview(coast["ROOT"], record)
    for age in older:
        record = archive["slices"][str(age)]
        contents = gzip.decompress(verified_preview(coast["ROOT"] / "deep", record))
        coast["frames"][age] = np.frombuffer(contents, dtype="<i2").reshape(
            coast["height"], coast["width"]
        )
    coast["S"].update({4: coast["samples"](2, 2), 5: coast["samples"](2, 3)})
    return coast, older


def verified_preview(directory, record):
    path = directory / record["previewFile"]
    data = path.read_bytes()
    if sha256(data).hexdigest() != record["previewSha256"]:
        raise ValueError(f"Preview hash mismatch: {path}")
    return data


def training_rows(coast, ages):
    rows = []
    for age in ages[1:-1]:
        anchors, _, _, _, _, matrix, truth, area, _ = coast["case"](ages, age, 1)
        younger, older = anchors[:, 1:3].T
        eligible = (younger < 0) != (older < 0)
        zero = (younger == 0) | (older == 0)
        rows.append(
            (
                matrix[eligible],
                truth[eligible],
                area[eligible],
                zero[eligible],
                np.full(np.count_nonzero(eligible), age),
            )
        )
    return tuple(map(np.concatenate, zip(*rows)))


def weighted_rows(data, selection, scale, fraction):
    spatial, truth, area, endpoint_zero, age = data
    if selection != "all":
        use = endpoint_zero == (selection == "endpoint-zero")
        spatial, truth, area, age = spatial[use], truth[use], area[use], age[use]
    magnitude = np.abs(truth)
    weight = area * (0.75 * np.exp(-magnitude / scale) + 0.25 * np.exp(-magnitude / 300))
    weight *= np.where(truth == 0, 0.4, 1.0)
    # Attenuate age slices with much larger eligible coastal area.
    slice_mass = np.bincount(age, weights=weight)
    weight /= np.sqrt(slice_mass[age])
    return spatial, truth >= 0, weight * (fraction / weight.sum())


def transfer_weights(older, ceno, release, section, configurations):
    fits = {}
    for selection, fraction, scale, blend in configurations:
        key = selection, fraction, scale
        if key not in fits:
            start = section if selection == "endpoint-zero" else release
            domains = [
                weighted_rows(rows, selection, scale, share)
                for rows, share in ((older, fraction), (ceno, 1 - fraction))
                if share
            ]

            def objective(coefficients):
                change = coefficients - start
                value = 0.005 * (change @ change) / 2
                value += 0.002 * (coefficients @ coefficients) / 2
                gradient = 0.005 * change + 0.002 * coefficients
                for matrix, labels, weight in domains:
                    score = matrix @ coefficients
                    value += weight @ (np.logaddexp(0, score) - labels * score)
                    gradient += matrix.T @ (weight * (expit(score) - labels))
                return value, gradient

            fits[key] = minimize(
                objective,
                start,
                method="L-BFGS-B",
                jac=True,
                options={"maxiter": 60, "ftol": 1e-8},
            ).x
        improved = fits[key]
        nonzero = (
            release if selection == "endpoint-zero" else release + blend * (improved - release)
        )
        endpoint = (
            section if selection == "both-nonzero" else section + blend * (improved - section)
        )
        yield nonzero, endpoint


def terrain(coast, hold, phase, fit):
    base, _, _ = fit
    anchors, _, t, features, _, spatial, truth, area, linear = coast["case"](
        coast["ages"], hold, phase
    )
    younger, older = anchors[:, 1:3].T
    lower, upper = np.minimum(younger, older), np.maximum(younger, older)
    taper = 4 * t * (1 - t)
    relief = np.clip(linear + 500 * taper * (features @ base), lower, upper)
    influence = taper * 500 / (500 + np.abs(relief))
    active = (younger < 0) != (older < 0)
    zero = ((younger == 0) | (older == 0))[active]
    return (
        lower, upper, relief, influence, active, zero, spatial[active], truth, area, linear
    )


def predict(data, model):
    lower, upper, relief, influence, active, zero, spatial, *_ = data
    release, section = model
    logit = np.where(zero, spatial @ section, spatial @ release)
    height = relief.copy()
    height[active] += influence[active] * (250 * np.tanh(logit) - height[active])
    return np.clip(height, lower, upper)


def score(coast, hold, data, release, transfer):
    truth, area, linear = data[-3:]
    predictions = linear, release, transfer
    bands = {}
    for metres in BANDS:
        covered = np.abs(truth) <= metres
        subsets = {
            "all": covered,
            "zero": covered & (truth == 0),
            "nonzero": covered & (truth != 0),
            "land": covered & (truth > 0),
            "water": covered & (truth < 0),
        }
        bands[metres] = {
            key: coast["sample_record"](use, truth, area, predictions)
            for key, use in subsets.items()
        }
    wet = truth < 0
    return dict(
        age=hold,
        bands=bands,
        mass=float(area.sum()),
        water_mass=float(area[wet].sum()),
        squared_errors=np.array([area @ (height - truth) ** 2 for height in predictions]),
        water_depth_error=np.array([
            area[wet] @ (np.minimum(height[wet], 0) - truth[wet]) ** 2
            for height in predictions
        ]),
    )


def summarize(coast, folds):
    mse, depth = coast["errors"](folds)
    report = {f"nearshore{metres}": coast["band_summary"](folds, metres, 2) for metres in BANDS}
    report.update(
        rmse=dict(previous=mse[1] ** 0.5, candidate=mse[2] ** 0.5),
        underwaterDepthRMSE=dict(previous=depth[1], candidate=depth[2]),
    )
    narrow, broad = report["nearshore50"], report["nearshore200"]
    report["passed"] = bool(
        narrow["agreement"] > narrow["previousAgreement"]
        and narrow["nonzero"]["agreement"] >= narrow["nonzero"]["previousAgreement"]
        and narrow["balancedSign"]["agreement"] >= narrow["balancedSign"]["previousAgreement"]
        and broad["agreement"] >= broad["previousAgreement"] - 0.0005
        and mse[2] <= mse[1] * 1.0005
        and depth[2] <= depth[1] * 1.0005
    )
    return report


def evaluate(coast, older_rows, search):
    configurations = [FROZEN]
    if search:
        configurations = [
            (stratum, fraction, scale, blend)
            for stratum in ("all", "both-nonzero", "endpoint-zero")
            for fraction in (0.15, 0.5, 0.85)
            for scale in (75, 180)
            for blend in (0.25, 0.65, 1)
        ]
    development = [[] for _ in configurations]
    training = []
    for hold in coast["holdouts"]:
        training_ages = [age for age in coast["ages"] if age != hold]
        ceno = training_rows(coast, training_ages)
        fit = coast["train"](hold)
        section = coast["mixed_section_weights"](fit[1], fit[2])
        release = fit[1], section
        fits = list(transfer_weights(older_rows, ceno, *release, configurations))
        data = terrain(coast, hold, 2, fit)
        baseline = predict(data, release)
        for rows, candidate in zip(development, fits):
            rows.append(score(coast, hold, data, baseline, predict(data, candidate)))
        training.append((hold, ceno, fit, release, fits))
    summaries = [summarize(coast, rows) for rows in development]
    qualified = [index for index, result in enumerate(summaries) if result["passed"]]
    if not qualified:
        return None, {}, development[0]
    selected = max(qualified, key=lambda index: summaries[index]["nearshore50"]["agreement"])
    configuration = configurations[selected]
    ceno_only = (configuration[0], 0, *configuration[2:])
    finalists = [
        (hold, fit, release, fits[selected],
         next(transfer_weights(older_rows, ceno, *release, [ceno_only])))
        for hold, ceno, fit, release, fits in training
    ]
    reports = {}
    for phase, name in enumerate(PHASES, 2):
        folds, ablation = [], []
        for hold, fit, release, transfer, comparison in finalists:
            data = terrain(coast, hold, phase, fit)
            baseline = predict(data, release)
            folds.append(score(coast, hold, data, baseline, predict(data, transfer)))
            ablation.append(score(coast, hold, data, baseline, predict(data, comparison)))
        reports[name] = summarize(coast, folds)
        reports[name]["cenoOnly50"] = coast["band_summary"](ablation, 50, 2)
    return configuration, reports, development[selected]


def write_fit(coast, older_rows, configuration, report, primary):
    output = SITE / "paleomap-ml-fit.mjs"
    marker = "export const learnedFit="
    model = json.loads(output.read_text().split(marker, 1)[1].strip().rstrip(";"))
    fit = coast["train"]()
    section = coast["mixed_section_weights"](fit[1], fit[2])
    weights, section = next(transfer_weights(
        older_rows, training_rows(coast, coast["ages"]), fit[1], section, [configuration]
    ))
    model["method"] = (
        "Supervised ridge relief with a spatial coast curriculum and older-archive transfer"
    )
    model["coastalSpatialWeights"] = [float(f"{number:.10g}") for number in weights]
    model["coastalSectionWeights"] = [float(f"{number:.10g}") for number in section]
    model["coastalTransferValidation"] = report
    report_by_phase = report["phases"]
    chosen = report_by_phase["primary"]
    complementary = report_by_phase["complementary"]
    for band in (10, 50):
        key = f"nearshore{band}"
        model["summary"][key] = {**chosen[key], "complementary": complementary[key]}
    broad = chosen["nearshore200"]
    broad_check = complementary["nearshore200"]
    model["summary"]["nearshore50"]["retained200m"] = dict(
        previousAgreement=broad["previousAgreement"],
        agreement=broad["agreement"],
        complementaryPreviousAgreement=broad_check["previousAgreement"],
        complementaryAgreement=broad_check["agreement"],
    )
    mse, depth = coast["errors"](primary)
    model["summary"].update(
        previousLearnedMSE=mse[1],
        learnedMSE=mse[2],
        learnedRMSE=mse[2] ** 0.5,
        previousCoastalAgreement=broad["previousAgreement"],
        learnedCoastalAgreement=broad["agreement"],
        underwaterDepthRMSE=dict(
            previous=depth[1],
            candidate=depth[2],
            complementaryPrevious=complementary["underwaterDepthRMSE"]["previous"],
            complementaryCandidate=complementary["underwaterDepthRMSE"]["candidate"],
        ),
    )
    prior = {fold["age"]: fold for fold in model["validation"]}
    model["validation"] = coast["report_folds"](primary, 2, prior)
    output.write_text(
        "// Generated by scripts/train-paleomap-ceno-transfer.py.\n"
        + marker + json.dumps(model, indent=1, allow_nan=False) + ";\n"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--search", action="store_true", help="Repeat development selection")
    parser.add_argument(
        "--write", action="store_true", help="Update the frozen Cenozoic fit after validation"
    )
    args = parser.parse_args()
    if args.search and args.write:
        parser.error("Use --write with the frozen configuration only")
    coast, older = load_sources()
    older_rows = training_rows(coast, older)
    configuration, phases, primary = evaluate(coast, older_rows, args.search)
    if configuration is None:
        raise SystemExit("No transfer variant met the development criteria.")
    selection, fraction, scale, blend = configuration
    scope = "Cenozoic opposite-sign source brackets"
    objective_ages = older_rows[4]
    if selection != "all":
        uses_zero = selection == "endpoint-zero"
        scope += " with a zero-metre endpoint" if uses_zero else " with two nonzero endpoints"
        objective_ages = objective_ages[older_rows[3] == uses_zero]
    report = dict(
        scope=scope,
        order="Archive and Cenozoic joint coastal objective, then retain part of the fitted correction",
        archiveAgeRangeMa=[older[0], older[-1]],
        archiveFrameCount=len(older),
        archiveSupervisedAgeCount=int(np.unique(objective_ages).size),
        archiveCrossSignSampleCount=len(older_rows[0]),
        archiveObjectiveSampleCount=int(objective_ages.size),
        previewGridDegrees=0.5,
        trainingArchives="Cenozoic PALEOMAP, NOAA ETOPO 2022 modern input, and Phanerozoic PALEOMAP",
        validation=(
            "Leave one Cenozoic age out of training inputs and labels. Train on odd grid rows. "
            "Evaluate four disjoint longitude subsets of even rows. "
            "The last three subsets confirm the configuration frozen on the first subset."
        ),
        heldOutAgesMa=coast["holdouts"],
        configuration=dict(
            eligibleEndpoints=selection,
            olderObjectiveFraction=fraction,
            nearshoreScaleM=scale,
            transferBlend=blend,
        ),
        accepted=all(phase["passed"] for phase in phases.values()),
        phases=phases,
    )
    print(json.dumps(report, indent=2, allow_nan=False))
    if args.write and report["accepted"]:
        write_fit(coast, older_rows, configuration, report, primary)
    elif args.write:
        raise SystemExit("Transfer validation did not pass. The Cenozoic fit is unchanged.")


if __name__ == "__main__":
    main()
