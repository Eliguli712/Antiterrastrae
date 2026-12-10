"""Read the published PhanDA zonal SAT medians over the Ordovician–Paleocene."""
from concurrent.futures import ThreadPoolExecutor
import csv
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

COMMIT = "9f06c0d9764f3da77cb0819e0ac87c01182ba341"
ROOT = f"https://raw.githubusercontent.com/EJJudd/PhanDA/{COMMIT}/5_Outputs/"
GRADIENTS = "PhanDA_LTG_percentiles/PhanDA_SATgradient_percentiles_bystage/"
OUTPUT = Path(__file__).resolve().parent.parent / "paleomap-deep-climate-data.mjs"


def download(path):
    with urlopen(ROOT + path, timeout=15) as response:
        return response.read()


def profile(stage):
    name = stage["Stage"]
    file_stage = name.replace("/", "&").replace(" ", "")
    path = GRADIENTS + quote(f"PhanDA_LTG_{file_stage}.csv", safe="")
    zonal = download(path)
    rows = sorted(csv.DictReader(StringIO(zonal.decode("utf-8-sig"))), key=lambda r: float(r["Latitude"]))
    assert [float(row["Latitude"]) for row in rows] == [-90 + 2.5 * i for i in range(73)]
    return [name, float(stage["UpperAge"]), float(stage["LowerAge"]),
            *(round(float(stage[f"GMST_{percentile}"]), 2) for percentile in ("50", "05", "95")),
            [round(float(row["LTG_50"]) * 10) for row in rows]], sha256(zonal).hexdigest()


def main():
    original = download("PhanDA_GMSTandCO2_percentiles.csv")
    source = csv.DictReader(StringIO(original.decode("utf-8-sig")))
    stages = [row for row in source if float(row["UpperAge"]) >= 55.7]
    with ThreadPoolExecutor(max_workers=10) as executor:
        groups = list(executor.map(profile, stages))
    profiles, hashes = zip(*groups)
    assert profiles[0][1] == 55.7 and profiles[-1][2] == 486.85
    for left, right in zip(profiles, profiles[1:]):
        assert left[2] == right[1]
    rows = ",\n".join(" " + json.dumps(values, separators=(",", ":")) for values in profiles)
    combined = sha256("".join(hashes).encode()).hexdigest()
    OUTPUT.write_text(
        f"// Judd et al. 2024 · 10.1126/science.adk3705 · CC BY 4.0 · {COMMIT}\n"
        f"// Global CSV SHA-256 {sha256(original).hexdigest()}\n"
        f"// Ordered zonal CSV digest chain SHA-256 {combined}\n"
        f"export const deepStageProfiles=[\n{rows},\n];\n",
        encoding="utf-8",
    )
    print(f"Verified {len(profiles)} source profiles from {profiles[0][1]} to {profiles[-1][2]} Ma.")


if __name__ == "__main__":
    main()
