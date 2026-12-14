"""Build a held-out regional Baltic shore-sign benchmark from the GFZ workbook.

Run with numpy, scipy and openpyxl on the unmodified Rosentau et al. workbook.
The signed target is sample height minus coeval water level, with the
source's indicative limits and separately bracketed relative water level.
"""

import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from openpyxl import load_workbook
from openpyxl.utils.cell import column_index_from_string
from scipy.optimize import minimize

SOURCE = {
    "title": "Baltic Holocene relative sea-level database",
    "url": "https://doi.org/10.5880/GFZ.1.3.2020.003",
    "paper": "https://doi.org/10.1016/j.quascirev.2021.107071",
    "countryNotes": "https://datapub.gfz.de/download/10.5880.GFZ.1.3.2020.003vEGWF/2020-003_Rosentau-et-al_Supplement_2_country-wise_data_description.pdf",
    "license": "CC BY 4.0",
}
# The country supplement describes the German Littorina transgression to
# 6 ka, the decline after 7.4 ka in Hiiumaa and 7.0–2.7 ka in Pärnu,
# and the approach to the circa 7 ka Blekinge highstand. The slope bounds
# are stated benchmark allowances for spatial mismatch, in metres per km.
REGIONS = {
    "Germany M-V": ("Mecklenburg–Western Pomerania", 6000, 8000, "rise", .05),
    "Estonia; Hiiumaa": ("Hiiumaa", 0, 7400, "fall", .15),
    "Estonia; Pärnu": ("Pärnu", 2700, 7000, "fall", .15),
    "Sweden SE; Blekinge": ("Blekinge", 7000, 8500, "rise", .15),
}
COLUMNS = {key: column_index_from_string(col) - 1 for key, col in {
    "id": "A", "reference": "B", "site": "D", "latitude": "E", "longitude": "F",
    "age": "J", "agePlus": "K", "ageMinus": "L", "facies": "M",
    "datum": "AL", "height": "AM", "normalizedDatum": "AN", "heightPlus": "AP", "heightMinus": "AQ",
    "type": "BB", "meaning": "BF", "compaction": "BN", "compactionUncertainty": "BO",
    "rsl": "BR", "rslPlus": "BS", "rslMinus": "BT",
    "correctedRsl": "BU", "correctedPlus": "BV", "correctedMinus": "BW", "rejected": "BY",
}.items()}
# Each source expression supplies a one-sided physical constraint, in the
# sample's contemporary water frame. Qualitative "above/below MSL" by itself
# supplies no strictly separated numeric limit.
INDICATIVE_LIMITS = {
    "at least below -0.5 m MSL": (-1, -.5),
    "at least 1 m below MSL": (-1, -1.),
    "at least above 0.5 m MSL": (1, .5),
    "at least 2.5 m above MSL ± 0.5 m": (1, 2.),
    "2 to 3 m above MSL": (1, 2.),
}
OBSERVER_RADIUS_KM = 25
FITTING_RADIUS_KM = 55
SAME_LOCALITY_KM = 5
BRACKET_WINDOW_YEARS = 1800
FIT_WINDOW_YEARS = 2500
BLOCK_YEARS = 500


def numeric(value):
    return isinstance(value, (int, float)) and math.isfinite(value)


def read_workbook(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    observations = []
    for cells in workbook["Long-form"].iter_rows(min_row=4, values_only=True):
        row = {key: cells[col] for key, col in COLUMNS.items()}
        if not row["id"] or row["rejected"] != 0 or row["type"] not in (-1, 0, 1):
            continue
        required = ("latitude", "longitude", "age", "agePlus", "ageMinus", "height", "heightPlus", "heightMinus")
        if not all(numeric(row[key]) for key in required) or row["normalizedDatum"] != "MSL":
            continue
        younger = row["age"] - row["ageMinus"]
        older = row["age"] + row["agePlus"]
        if not 0 <= younger < row["age"] < older <= 12000 or not isinstance(row["site"], str):
            continue
        compaction = row["compaction"] if numeric(row["compaction"]) else 0
        compaction_error = row["compactionUncertainty"] if numeric(row["compactionUncertainty"]) else 0
        height = row["height"] + compaction
        height_range = [height - math.hypot(row["heightMinus"], compaction_error),
                        height + math.hypot(row["heightPlus"], compaction_error)]
        item = dict(row, ageLimits=(younger, older), adjustedHeight=height, heightLimits=height_range)
        fields = ("correctedRsl", "correctedPlus", "correctedMinus")
        if not all(numeric(row[key]) for key in fields):
            fields = ("rsl", "rslPlus", "rslMinus")
        if all(numeric(row[key]) for key in fields):
            water, plus, minus = (row[key] for key in fields)
            item.update(water=water, waterLimits=(water-minus, water+plus))
        if row["type"] == 0 and "water" not in item:
            continue
        observations.append(item)
    workbook.close()
    return observations


def displacement(target, reference):
    latitude = math.radians((target["latitude"] + reference["latitude"]) / 2)
    east = (reference["longitude"] - target["longitude"]) * 111.32 * math.cos(latitude)
    north = (reference["latitude"] - target["latitude"]) * 111.32
    return east, north, math.hypot(east, north)


def in_window(row, younger, older):
    return younger <= row["ageLimits"][0] <= row["ageLimits"][1] <= older


def neighbours(target, rows, radius):
    for row in rows:
        east, north, distance = displacement(target, row)
        if row["site"] != target["site"] and SAME_LOCALITY_KM < distance <= radius:
            yield row, east, north, distance


def bracket(target, references, trend, spatial_allowance):
    lower = []
    upper = []
    for row, _, _, distance in neighbours(target, references, OBSERVER_RADIUS_KM):
        if abs(target["age"] - row["age"]) > BRACKET_WINDOW_YEARS:
            continue
        allowance = spatial_allowance * distance
        before = row["ageLimits"][0] >= target["ageLimits"][1]
        after = row["ageLimits"][1] <= target["ageLimits"][0]
        if (trend == "rise" and before) or (trend == "fall" and after):
            lower.append((row["waterLimits"][0] - allowance, row["id"], row))
        if (trend == "rise" and after) or (trend == "fall" and before):
            upper.append((row["waterLimits"][1] + allowance, row["id"], row))
    if not lower or not upper:
        return "no_independent_bracket", None
    minimum = max(lower, key=lambda entry: entry[:2])
    maximum = min(upper, key=lambda entry: entry[:2])
    if minimum[0] >= maximum[0]:
        return "inconsistent_bracket", None
    physical = [target["heightLimits"][0] - maximum[0], target["heightLimits"][1] - minimum[0]]
    indicative = INDICATIVE_LIMITS.get(target["meaning"])
    if indicative and indicative[0] == target["type"]:
        if target["type"] == 1:
            physical[0] = max(physical[0], indicative[1])
        else:
            physical[1] = min(physical[1], indicative[1])
    lo, hi = physical
    within_band = 0 < lo <= hi <= 10 if target["type"] == 1 else -10 <= lo <= hi < 0
    if not within_band:
        return "signed_band_unresolved", None
    return "qualified", (physical, minimum, maximum)


def fit_rows(target, observations, reference_points, age_block):
    excluded_sites = {target["site"], *(row["site"] for row in reference_points)}
    for row, east, north, distance in neighbours(target, observations, FITTING_RADIUS_KM):
        outside_age_block = row["ageLimits"][1] < age_block or row["ageLimits"][0] > age_block + BLOCK_YEARS
        if row["site"] in excluded_sites or not outside_age_block or "water" not in row:
            continue
        if any(displacement(row, reference)[2] <= SAME_LOCALITY_KM for reference in reference_points):
            continue
        years = row["age"] - target["age"]
        if abs(years) > FIT_WINDOW_YEARS:
            continue
        interval = (row["waterLimits"][1] - row["waterLimits"][0]) / 2
        weight = math.exp(-.5 * ((distance / 30)**2 + (years / 1000)**2)) / (.25 + interval**2)
        yield row, [1., years/1000, east/50, north/50], weight


def fit_with_limits(design, weight, levels, ridge, initial, limits):
    if not limits:
        return None
    rows, vectors, confidence = zip(*limits)
    vectors = np.asarray(vectors)
    confidence = np.asarray(confidence)
    direction = np.asarray([row["type"] for row in rows])
    bounds = np.asarray([row["waterLimits"][int(row["type"] == 1)] for row in rows])

    def objective(parameters):
        residual = design @ parameters - levels
        excess = np.maximum(0, direction * (vectors @ parameters - bounds))
        penalty = ridge @ parameters
        score = (weight * residual) @ residual + (confidence * excess) @ excess + parameters @ penalty
        gradient = design.T @ (weight * residual) + vectors.T @ (confidence * direction * excess) + penalty
        return score, 2 * gradient

    solved = minimize(objective, initial, jac=True, method="L-BFGS-B")
    return solved.x if solved.success and np.isfinite(solved.x).all() else None


def fit_region(target, observations, reference_points):
    age_block = math.floor(target["age"] / BLOCK_YEARS) * BLOCK_YEARS
    selected = list(fit_rows(target, observations, reference_points, age_block))
    index = [(row, vector, weight) for row, vector, weight in selected if row["type"] == 0]
    if len(index) < 5:
        return None
    rows, vectors, weights = zip(*index)
    if len({row["site"] for row in rows}) < 3:
        return None
    if min(v[1] for v in vectors) >= 0 or max(v[1] for v in vectors) <= 0:
        return None
    design = np.asarray(vectors)
    weight = np.asarray(weights)
    levels = np.asarray([row["water"] for row in rows])
    ridge = np.diag([0., .15, 1., 1.])
    model = np.linalg.solve(design.T @ (weight[:, None] * design) + ridge, design.T @ (weight * levels))
    prediction = target["adjustedHeight"] - model[0]
    baseline_height = target["adjustedHeight"] - np.average(levels, weights=weight)
    residual = np.sqrt(np.average((levels - design @ model)**2, weights=weight))
    results = {
        "predicted": "land" if prediction >= 0 else "water",
        "estimatedHeightM": round(float(prediction), 3),
        "baseline": "land" if baseline_height >= 0 else "water",
        "trainingPoints": len(rows),
        "trainingSites": len({row["site"] for row in rows}),
        "trainingRmseM": round(float(residual), 3),
        "holdoutAgeCalBP": [age_block, age_block + BLOCK_YEARS],
        "trainingIds": [row["id"] for row in rows],
    }
    limits = [item for item in selected if item[0]["type"] in (-1, 1) and item[0]["facies"] != "nd"]
    alternative = fit_with_limits(design, weight, levels, ridge, model, limits)
    if alternative is not None:
        height = target["adjustedHeight"] - alternative[0]
        results.update(censoredPredicted="land" if height >= 0 else "water",
                       censoredEstimatedHeightM=round(float(height), 3),
                       censoredLimitTrainingIds=[row["id"] for row, _, _ in limits])
    return results


def label(row):
    return "land" if row["type"] == 1 else "water"


def counts(records, exclusions):
    return {
        observed: {
            "eligible": len(rows) + sum(exclusions[observed].values()),
            "reference": len(rows),
            "scored": sum("predicted" in row for row in rows),
            "correct": sum(row.get("predicted") == observed for row in rows),
            "baselineCorrect": sum(row.get("baseline") == observed for row in rows),
            "predictedLand": sum(row.get("predicted") == "land" for row in rows),
            "predictedWater": sum(row.get("predicted") == "water" for row in rows),
            "modelAbstained": sum("predicted" not in row for row in rows),
            "censoredPredictedLand": sum(row.get("censoredPredicted") == "land" for row in rows),
            "censoredPredictedWater": sum(row.get("censoredPredicted") == "water" for row in rows),
            "censoredAbstained": sum("censoredPredicted" not in row for row in rows),
            "referenceAbstained": dict(exclusions[observed]),
            "sampleSites": len({row["site"] for row in rows}),
        }
        for observed in ("land", "water")
        for rows in [[row for row in records if row["observed"] == observed]]
    }


def benchmark(path):
    all_rows = read_workbook(path)
    records, reports = [], []
    totals = defaultdict(Counter)
    for prefix, (name, younger, older, trend, allowance) in REGIONS.items():
        local = [row for row in all_rows if row["site"].startswith(prefix + ";")]
        training_index = [row for row in local if row["type"] == 0]
        references = [row for row in training_index if in_window(row, younger, older)]
        cases = []
        exclusions = defaultdict(Counter)
        for row in local:
            if row["type"] == 0 or not in_window(row, younger, older):
                continue
            status, result = bracket(row, references, trend, allowance)
            observed = label(row)
            if result is None:
                exclusions[observed][status] += 1
                continue
            physical, minimum, maximum = result
            case = {
                "id": row["id"], "region": name, "site": row["site"], "reference": row["reference"],
                "coordinates": [row["longitude"], row["latitude"]], "datum": row["datum"],
                "facies": row["facies"], "indicativeMeaning": row["meaning"],
                "ageCalBP": row["age"], "ageIntervalCalBP": list(row["ageLimits"]),
                "measuredHeightM": row["height"], "observed": observed,
                "coevalWaterLevelBoundsM": [round(minimum[0], 3), round(maximum[0], 3)],
                "signedHeightBoundsM": [round(value, 3) for value in physical],
                "referenceIds": [minimum[1], maximum[1]],
                "referenceSites": [minimum[2]["site"], maximum[2]["site"]],
            }
            fitted = fit_region(row, local, (minimum[2], maximum[2]))
            if fitted is None:
                case["abstention"] = "insufficient_spatiotemporal_training"
            else:
                case.update(fitted)
            cases.append(case)
        records.extend(cases)
        for observed, reasons in exclusions.items():
            totals[observed].update(reasons)
        reports.append({"region": name, "ageCalBP": [younger, older], "waterTrend": trend,
                        "datumAllowanceMPerKm": allowance, "counts": counts(cases, exclusions)})
    return {
        "source": dict(SOURCE, sha256=hashlib.sha256(path.read_bytes()).hexdigest()),
        "scope": "Regional retrospective model of relative water level, independent of the global terrain grid. Signed reference intervals are conditional on the study's indicative bounds, local monotonic trend and stated spatial mismatch allowance.",
        "censoredFit": "Exploratory alternate fit adds one-sided penalties for non-test land and marine limit records with stratigraphic facies. Limits use their conservative vertical uncertainty endpoints. The same exclusion zones and age blocks apply.",
        "parameters": {"referenceRadiusKm": OBSERVER_RADIUS_KM, "trainingRadiusKm": FITTING_RADIUS_KM,
                       "localityHoldoutRadiusKm": SAME_LOCALITY_KM, "referenceWindowYears": BRACKET_WINDOW_YEARS,
                       "fitWindowYears": FIT_WINDOW_YEARS, "ageHoldoutYears": BLOCK_YEARS},
        "summary": counts(records, totals),
        "batches": reports,
        "records": records,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("output", type=Path)
    arguments = parser.parse_args()
    result = benchmark(arguments.workbook)
    arguments.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(result["summary"]))
