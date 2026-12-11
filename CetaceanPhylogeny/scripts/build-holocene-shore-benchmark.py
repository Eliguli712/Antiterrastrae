"""Validate sub-10 m shoreline signs against coeval Dutch stratigraphic constraints.

Run with numpy and openpyxl using the unmodified HOLSEA-NL v2 workbook.
"""
import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from openpyxl import load_workbook
from openpyxl.utils.cell import column_index_from_string


def numeric(value):
    return isinstance(value, (int, float)) and math.isfinite(value)


def correction(row, col):
    return row[col] if numeric(row[col]) else 0


def read_workbook(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    observations = []
    for row in workbook["Long-form"].iter_rows(min_row=4, values_only=True):
        required = (8, 9, 10, 11, 15, 16, 17, 47, 49, 50)
        if row[95] != 0 or not all(numeric(row[i]) for i in required):
            continue
        if not 0 <= row[17] < row[15] < row[16] <= 12000 or row[61] not in (-1, 0, 1, 2, 3):
            continue
        height = row[47] + sum(correction(row, i) for i in (73, 75, 77))
        uncertainty = [correction(row, i) for i in (74, 76, 78)]
        x, y = row[10] / 1000, row[11] / 1000
        values = {
            "id": str(row[0]), "core": row[5], "site": row[7].strip(), "lat": row[8], "lon": row[9],
            "x": x, "y": y, "age": row[15], "older": row[16], "younger": row[17],
            "type": row[61], "facies": row[21], "z": height,
            "zLow": height - math.hypot(row[50], *uncertainty),
            "zHigh": height + math.hypot(row[49], *uncertainty),
            "block": (math.floor(x / 5), math.floor(y / 5)),
        }
        if row[61] == 0 and all(numeric(row[i]) for i in (88, 89, 90)):
            values.update(rsl=row[88], rslLow=row[88] - row[90], rslHigh=row[88] + row[89])
        observations.append(values)
    workbook.close()
    return observations


def is_reference(row):
    return hashlib.sha256(repr(row["block"]).encode()).digest()[0] % 3 == 0


def nearby(target, bank):
    for row in bank:
        dx, dy = row["x"] - target["x"], row["y"] - target["y"]
        d = math.hypot(dx, dy)
        if 2 < d <= 50 and target["core"] != row["core"] and target["block"] != row["block"]:
            yield row, dx, dy, d


def reference_bounds(target, bank):
    older, younger = [], []
    for row, _, _, distance in nearby(target, bank):
        if abs(target["age"] - row["age"]) > 1800:
            continue
        local_allowance = .025 * distance
        if row["younger"] >= target["older"]:
            older.append((row["rslLow"] - local_allowance, row["id"]))
        if row["older"] <= target["younger"]:
            younger.append((row["rslHigh"] + local_allowance, row["id"]))
    if not older or not younger:
        return None
    low, older_id = max(older)
    high, younger_id = min(younger)
    if low >= high:
        return None
    return target["zLow"] - high, target["zHigh"] - low, older_id, younger_id


def fit_region(target, training, window):
    rows, weights, observed = [], [], []
    for row, dx, dy, distance in nearby(target, training):
        dt = (row["age"] - target["age"]) / 1000
        if abs(dt) > window:
            continue
        rows.append([1, dt, dx / 50, dy / 50])
        uncertainty = (row["rslHigh"] - row["rslLow"]) / 2
        weights.append(math.exp(-.5 * ((distance / 25)**2 + (dt / .8)**2)) / (.25 + uncertainty**2))
        observed.append(row["rsl"])
    if len(rows) < 5 or min(row[1] for row in rows) >= 0 or max(row[1] for row in rows) <= 0:
        return None
    design, weight, observed = np.array(rows), np.array(weights), np.array(observed)
    regularizer = np.diag([0, .15, 1, 1])
    fit = np.linalg.solve(design.T @ (weight[:, None] * design) + regularizer, design.T @ (weight * observed))
    estimate = target["z"] - fit[0]
    baseline = target["z"] - np.average(observed, weights=weight)
    return float(estimate), float(baseline), len(rows)


def summarize(rows):
    out = {}
    for label in ("land", "water"):
        matching = [row for row in rows if row["observed"] == label]
        out[label] = {
            "reference": len(matching),
            "scored": sum("predicted" in row for row in matching),
            "correct": sum(row.get("predicted") == label for row in matching),
            "baselineCorrect": sum(row.get("baseline") == label for row in matching),
        }
    return out


def benchmark(path):
    rows = read_workbook(path)
    index = [row for row in rows if "rsl" in row]
    reference = [row for row in index if is_reference(row)]
    training = [row for row in index if not is_reference(row)]
    tested, batches = [], defaultdict(list)
    for row in rows:
        facies = row["facies"].lower()
        if row["type"] == -1 and any(word in facies for word in ("non-terrestrial", "submergence")):
            observed = "water"
        elif row["type"] > 0 and "terrestrial indicator" in facies and "non-terrestrial" not in facies:
            observed = "land"
        else:
            continue
        bounds = reference_bounds(row, reference)
        if not bounds:
            continue
        lower, upper, older_id, younger_id = bounds
        if not (-10 <= lower <= upper < 0 if observed == "water" else 0 < lower <= upper <= 10):
            continue
        test = {
            "id": row["id"], "region": row["site"], "ageCalBP": row["age"],
            "ageIntervalCalBP": [row["younger"], row["older"]], "coordinates": [row["lon"], row["lat"]],
            "facies": row["facies"], "observed": observed,
            "signedHeightBoundsM": [round(lower, 3), round(upper, 3)],
            "referenceIds": [older_id, younger_id],
        }
        window = 2
        estimate = fit_region(row, training, window)
        if estimate is None:
            window = 2.5
            estimate = fit_region(row, training, window)
        if estimate is not None:
            height, baseline, count = estimate
            test.update(predicted="land" if height >= 0 else "water",
                        baseline="land" if baseline >= 0 else "water",
                        estimatedHeightM=round(height, 3), trainingPoints=count, trainingWindowYears=int(window * 1000))
        tested.append(test)
        batches[(row["site"], int(row["age"] // 2000) * 2000)].append(test)
    return {
        "source": {"title": "HOLSEA-NL v2", "url": "https://doi.org/10.5281/zenodo.14062425",
                   "paper": "https://doi.org/10.5194/essd-17-545-2025",
                   "license": "CC BY 4.0", "sha256": hashlib.sha256(path.read_bytes()).hexdigest()},
        "trainingIndexPoints": len(training), "referenceIndexPoints": len(reference),
        "parameters": {"blockKm": 5, "radiusKm": 50, "bufferKm": 2, "datumAllowanceMPerKm": .025,
                       "bracketAgeYears": 1800, "trainingAgeYears": [2000, 2500]},
        "summary": summarize(tested),
        "batches": [{"region": region, "ageCalBP": [age, age + 2000], "counts": summarize(items)}
                    for (region, age), items in sorted(batches.items())],
        "records": tested,
    }


def glacial_shallow_water(path):
    """Import measured, dated in-growth coral and the source depth intervals."""
    workbook = load_workbook(path, read_only=True, data_only=True)
    records = []
    columns = {field: column_index_from_string(col) - 1 for field, col in {
        "id": "A", "sample": "L", "lat": "X", "lon": "Y", "region": "U", "site": "V",
        "accepted": "O", "inSitu": "AT", "inGrowth": "AU", "taxon": "AV",
        "depth": "BB", "shallow": "BC", "deep": "BD", "surveyUncertainty": "AI",
        "depthSource": "BE", "age": "DA", "ageUncertainty": "DB",
    }.items()}
    for row in workbook["RSL from single coral"].iter_rows(min_row=2, values_only=True):
        if all(value is None for value in row[:2]):
            continue
        field = {key: row[col] for key, col in columns.items()}
        if (field["accepted"], field["inSitu"], field["inGrowth"]) != ("Yes", "Yes", "Yes"):
            continue
        candidates = ("lat", "lon", "depth", "shallow", "deep", "surveyUncertainty", "age", "ageUncertainty")
        if not all(numeric(field[key]) for key in candidates):
            continue
        if not -10 <= field["deep"] <= field["depth"] <= field["shallow"] < 0 or not 110 <= field["age"] <= 140:
            continue
        records.append({
            "id": field["id"], "sample": field["sample"], "site": field["site"], "region": field["region"],
            "coordinates": [field["lon"], field["lat"]],
            "ageKa": field["age"], "ageUncertainty2SigmaKa": field["ageUncertainty"],
            "indicativeDepthM": field["depth"], "signedHeightBoundsM": [field["deep"], field["shallow"]],
            "taxon": field["taxon"], "interpretation": field["depthSource"],
        })
    workbook.close()
    return {
        "source": "https://doi.org/10.5281/zenodo.4309796",
        "license": "CC BY 4.0",
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "recordCount": len(records),
        "coordinateCount": len({tuple(row["coordinates"]) for row in records}),
        "records": records,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--walis-coral", type=Path, help="Unmodified WALIS Last Interglacial coral workbook")
    args = parser.parse_args()
    result = benchmark(args.workbook)
    if args.walis_coral:
        result["lastInterglacialReferences"] = glacial_shallow_water(args.walis_coral)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(result["summary"]))
