#!/usr/bin/env python3
"""Extract FOAM annual near-surface vectors from the published monthly NetCDFs."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.io import netcdf_file


SOURCES = {
    500: "8b075e904fc6cd20664178e91f437ffb",
    520: "dd2acff078ca0a77eef62f743289651b",
    540: "2e195bad1225d514232665f7b0593797",
}
SOURCE = "https://doi.org/10.5281/zenodo.5780097"
PAPER = "https://doi.org/10.1038/s41586-022-05018-z"


def snapshot(path, age, checksum):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "md5").hexdigest() != checksum:
            raise ValueError(f"{path}: checksum differs from the Zenodo record")
    with netcdf_file(path, mmap=False) as dataset:
        fields = dataset.variables
        depth = fields["lev"][:]
        level = int(np.argmin(np.abs(depth)))
        longitude = (fields["lon"][:] + 180) % 360 - 180
        latitude = fields["lat"][:]
        east = fields["U"][:, level].astype(np.float64)
        north = fields["V"][:, level].astype(np.float64)
        wet = (
            (np.abs(east) < fields["U"].missing_value * 0.1)
            & (np.abs(north) < fields["V"].missing_value * 0.1)
            & (np.abs(fields["TEMP"][:, level]) < fields["TEMP"].missing_value * 0.1)
        ).all(axis=0)
        time = fields["time"][:]
        if len(time) != 12 or not np.all(np.diff(time) == 30):
            raise ValueError(f"{path}: expected twelve equal calendar months")
        mean_east = east.mean(axis=0)
        mean_north = north.mean(axis=0)
        vectors = [
            [round(float(longitude[x]), 6), round(float(latitude[y]), 6),
             round(float(mean_east[y, x]), 6), round(float(mean_north[y, x]), 6)]
            for y in range(2, len(latitude), 4)
            for x in range(1, len(longitude), 2)
            if wet[y, x]
        ]
        if not 700 < len(vectors) <= 2048 or max(np.hypot(*v[2:]) for v in vectors) > 3:
            raise ValueError(f"{path}: unexpected surface coverage or speed")
        return {
            "ageMa": age,
            "sourceFile": f"{age}rd_1368W_EccN_ocean_2240ppm.nc",
            "sourceMd5": checksum,
            "depthM": abs(float(depth[level])),
            "vectors": vectors,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("netcdf_directory", type=Path, help="Source files named 500.nc, 520.nc and 540.nc")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = {
        "source": SOURCE,
        "paper": PAPER,
        "license": "CC BY 4.0",
        "units": "m/s",
        "sampling": "Annual mean of twelve 30-day months. Nearest-to-surface U (east) and V (north), decimated to every fourth latitude and second longitude. Dry or missing cells omitted.",
        "snapshots": [snapshot(args.netcdf_directory / f"{age}.nc", age, checksum) for age, checksum in SOURCES.items()],
    }
    args.output.write_text(json.dumps(result, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
