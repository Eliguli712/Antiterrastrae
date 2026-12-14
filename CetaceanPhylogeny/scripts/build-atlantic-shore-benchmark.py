"""Compute Atlantic Holdout statistics from Engelhart & Horton (2012), Appendix 1.

Usage: python build-atlantic-shore-benchmark.py ATLANTIC.xls OUTPUT.json
Requires numpy, openpyxl and xlrd. Raw workbook rows stay in the original archive.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
from runpy import run_path

import xlrd

SHARED = run_path(str(Path(__file__).with_name("build-holocene-shore-benchmark.py")))
SOURCE = "https://ars.els-cdn.com/content/image/1-s2.0-S0277379111002927-mmc1.xls"
PAPER = "https://doi.org/10.1016/j.quascirev.2011.09.013"

# Southern New England through South Carolina: the source reports Holocene
# relative sea-level rise in these sectors. Maine has more complex early RSL.
AREAS = {
    "Northern Massacusetts": ["Northern Massachusetts", "马萨诸塞州北部"],
    "Southern Massachusetts": ["Southern Massachusetts", "马萨诸塞州南部"],
    "Connecticut": ["Connecticut", "康涅狄格州"],
    "New York": ["New York", "纽约"],
    "Long Island": ["Long Island", "长岛"],
    "New Jersey": ["New Jersey", "新泽西州"],
    "Inner Delaware": ["Inner Delaware", "特拉华湾内侧"],
    "Outer Delaware": ["Outer Delaware", "特拉华湾外侧"],
    "Inner Chesapeake": ["Inner Chesapeake", "切萨皮克湾内侧"],
    "Eastern Shore": ["Eastern Shore", "切萨皮克湾东岸"],
    "Northern North Carolina": ["Northern North Carolina", "北卡罗来纳州北部"],
    "Southern North Carolina": ["Southern North Carolina", "北卡罗来纳州南部"],
    "Northern South Carolina": ["Northern South Carolina", "南卡罗来纳州北部"],
    "Southern South Carolina": ["Southern South Carolina", "南卡罗来纳州南部"],
}


def records(path):
    sheet = xlrd.open_workbook(path, on_demand=True).sheet_by_index(0)
    region, kind = None, None
    result = []
    for row in sheet.get_rows():
        name, lat, west, lab, material, _, _, cal, height, error, _, evidence = (cell.value for cell in row)
        if not name:
            continue
        if lat == "":
            label = name.lower().strip()
            if label == "index points":
                kind = "index"
            elif label.startswith("marine"):
                kind = "water"
            elif label.startswith("terrestrial"):
                kind = "land"
            else:
                region, kind = name.strip(), None
            continue
        matched = re.fullmatch(r"\s*(\d+)\s*[-–]\s*(\d+)\s*", cal)
        if region not in AREAS or not kind or not matched:
            continue
        younger, older = sorted(map(int, matched.groups()))
        if not 0 <= younger < older <= 11000 or error <= 0 or not 32 <= lat <= 45 or not 65 <= west <= 82:
            continue
        site = name.casefold().strip()
        row_id = str(lab).strip()
        if not row_id:
            continue
        # Local equirectangular coordinates; a fixed reference latitude is
        # applied to the entire sector so block assignment is deterministic.
        x, y = -west * 111.195 * math.cos(math.radians(39)), lat * 111.195
        point = dict(id=row_id, core=site, site=region, age=(older + younger) / 2,
                     younger=younger, older=older, z=height, zLow=height-error,
                     zHigh=height+error, x=x, y=y, kind=kind,
                     block=(math.floor(x / 5), math.floor(y / 5)), evidence=evidence)
        if kind == "index":
            point.update(rsl=height, rslLow=height-error, rslHigh=height+error)
        result.append(point)
    return sorted(result, key=lambda row: (row["site"], row["id"], row["age"]))


def benchmark(path):
    data = records(path)
    # Some entries share a Labcode in the supplement. A repeated determination
    # remains excluded from the independent score, even across source sectors.
    lab_counts = Counter(row["id"] for row in data)
    data = [row for row in data if lab_counts[row["id"]] == 1]
    indexed = defaultdict(list)
    for row in data:
        if row["kind"] == "index":
            indexed[row["site"]].append(row)
    tested, batches, ids = [], defaultdict(list), set()
    for row in data:
        label = row["kind"]
        if label == "index":
            continue
        pool = indexed[row["site"]]
        reference = [item for item in pool if SHARED["is_reference"](item)]
        training = [item for item in pool if not SHARED["is_reference"](item)]
        assert not {item["block"] for item in reference} & {item["block"] for item in training}
        bounds = SHARED["reference_bounds"](row, reference)
        if bounds is None:
            continue
        lower, upper, older_id, younger_id = bounds
        if not (-10 <= lower <= upper < 0 if label == "water" else 0 < lower <= upper <= 10):
            continue
        sample = {"observed": label}
        estimate = SHARED["fit_region"](row, training, 2)
        if estimate is None:
            estimate = SHARED["fit_region"](row, training, 2.5)
        if estimate is not None:
            height, baseline, _ = estimate
            sample.update(predicted="land" if height >= 0 else "water",
                          baseline="land" if baseline >= 0 else "water")
        # Published outputs are aggregates. Hash the target labels and bounds
        # for reproducibility without redistributing the source spreadsheet.
        ids.add((row["id"], label, round(lower, 6), round(upper, 6), older_id, younger_id))
        tested.append(sample)
        batches[(row["site"], int(row["age"] // 2000) * 2000)].append(sample)
    summarize = SHARED["summarize"]
    return {
        "source": {"title": "Engelhart & Horton (2012)", "paper": PAPER, "url": SOURCE,
                   "sha256": hashlib.sha256(path.read_bytes()).hexdigest()},
        "title": {"en": "U.S. Atlantic coast", "zh": "美国大西洋沿岸",
                  "de": "US-Atlantikküste", "el": "Ἀτλαντικὴ ἀκτὴ τῶν ΗΠΑ"},
        "summary": summarize(tested),
        "referencesDigest": hashlib.sha256(repr(sorted(ids)).encode()).hexdigest(),
        "auditedSourceRows": len(data), "availableIndexPoints": sum(map(len, indexed.values())),
        "batches": [{"region": AREAS[region][0], "regionZh": AREAS[region][1],
                    "ageCalBP": [age, age+2000], "counts": summarize(rows)}
                   for (region, age), rows in sorted(batches.items())],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = benchmark(args.workbook)
    print(json.dumps(result["summary"]))
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
