"""Convert three archived glacial-series text files into the paleomap dataset."""
import argparse
import hashlib
import json
from pathlib import Path
import re

LR04 = "https://www.lorraine-lisiecki.com/LR04stack.txt"
MIS = "https://www.lorraine-lisiecki.com/LR04_MISboundaries.txt"
SPRATT = "https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/spratt2016/spratt2016-noaa.txt"


def metadata(source, paper, file):
    return {"data": source, "paper": paper, "sha256": hashlib.sha256(file.read_bytes()).hexdigest()}


def read_lisiecki(path):
    samples = []
    for line in path.read_text().splitlines():
        fields = line.split()
        if fields and re.fullmatch(r"\d+(\.\d+)?", fields[0]):
            assert len(fields) == 3
            samples.append([float(value) for value in fields])
    assert samples[0][0] == 0 and samples[-1][0] == 5320
    assert all(left[0] < right[0] for left, right in zip(samples, samples[1:]))
    return samples


def read_stages(path):
    intervals, peaks = [], []
    younger, expected_stage = 0, "1"
    for line in path.read_text().splitlines():
        pair = re.fullmatch(r"(\w+)/(\w+)\s+(\d+(?:\.\d+)?)", line.strip())
        peak = re.fullmatch(r"5\.(\d)\(peak\)\s+(\d+(?:\.\d+)?)", line.strip())
        if pair:
            name, next_name, older = pair.groups()
            assert name == expected_stage and float(older) > younger
            intervals.append([name, younger, float(older)])
            younger, expected_stage = float(older), next_name
        elif peak:
            substage, age = peak.groups()
            peaks.append(["5" + "abcde"[int(substage)-1], float(age)])
    assert intervals[0] == ["1", 0, 14] and intervals[-1][2] == 5315 and len(peaks) == 5
    # The final stage extends at least to the end of the stack. The boundary
    # table supplies its younger bound only, so it is clipped for display.
    intervals.append([expected_stage, younger, 5320])
    return intervals, peaks


def read_sea_level(path):
    fields = None
    records = []
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if line.startswith("#") or not line.strip():
            continue
        if fields is None:
            fields = line.split("\t")
            continue
        row = dict(zip(fields, line.split("\t"), strict=True))
        records.append([float(row[key]) for key in (
            "age_calkaBP", "SeaLev_longPC1", "SeaLev_longPC1_err_lo", "SeaLev_longPC1_err_up"
        )])
    assert len(records) == 799 and (records[0][0], records[-1][0]) == (0, 798)
    assert all(age == i and lo <= mid <= hi for i, (age, mid, lo, hi) in enumerate(records))
    return records


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ("lr04", "mis", "spratt", "output"):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    intervals, peaks = read_stages(args.mis)
    study = "https://doi.org/10.1029/2004PA001071"
    result = {
        "sources": {
            "lr04": metadata(LR04, study, args.lr04),
            "boundaries": metadata(MIS, study, args.mis),
            "seaLevel": metadata(SPRATT, "https://doi.org/10.5194/cp-12-1079-2016", args.spratt),
        },
        "lr04": read_lisiecki(args.lr04),
        "stages": intervals,
        "peaks": peaks,
        "seaLevel": read_sea_level(args.spratt),
    }
    args.output.write_text(json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n")
    print("LR04 points:", len(result["lr04"]), "MIS intervals:", len(intervals), "sea level points:", len(result["seaLevel"]))
