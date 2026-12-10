#!/usr/bin/env python3
"""Resample NOAA ETOPO 2022 ice-surface topography onto the atlas's 0.1° node grid."""
import gzip
import json
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

import numpy as np
from scipy.io import netcdf_file

DATASET = "https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s"
OUT = Path(__file__).resolve().parents[1] / "data" / "paleomap"
NORTH_SOUTH = 1800
EAST_WEST = 3600


def pull_sample(phases):
    """Read one of the four adjacent 60-arcsecond cells at each target node."""
    row, col = phases
    constraint = f"z[{row}:6:{10794 + row}][{col}:6:{21594 + col}]"
    url = f"{DATASET}.nc?{quote(constraint, safe='')}"
    request = Request(url, headers={"Accept-Encoding": "gzip", "User-Agent": "CetaceanPhylogeny-ETOPO-build/1.0"})
    with urlopen(request, timeout=95) as reply:
        received = reply.read()
        if reply.headers.get("Content-Encoding") == "gzip":
            received = gzip.decompress(received)
    with netcdf_file(BytesIO(received), mmap=False) as model:
        lat = model.variables["latitude"][:]
        lon = model.variables["longitude"][:]
        wet = model.variables["z"]
        z = np.asarray(wet[:], dtype="<f4")
        if wet.units != b"meters":
            raise ValueError(f"Unexpected height units {wet.units!r}")
    expected_y = -90 + (row + 0.5) / 60 + np.arange(NORTH_SOUTH) / 10
    expected_x = (col + 0.5) / 60 + np.arange(EAST_WEST) / 10
    if (z.shape != (NORTH_SOUTH, EAST_WEST) or not np.isfinite(z).all()
            or not np.allclose(lat, expected_y, rtol=0, atol=1e-8)
            or not np.allclose(lon, expected_x, rtol=0, atol=1e-8)
            or z.min() < -12000 or z.max() > 10000):
        raise ValueError(f"Unexpected geographic registration or topography for {url}")
    source = {"url": url, "elevationSha256": sha256(z.tobytes(order="C")).hexdigest()}
    print(f"Retrieved ETOPO {row},{col}: {z.shape}", flush=True)
    return z, source


def pack(path, array):
    with path.open("wb") as stream:
        with gzip.GzipFile(filename="", fileobj=stream, mode="wb", compresslevel=6, mtime=0) as compressed:
            compressed.write(array.tobytes(order="C"))
    return sha256(path.read_bytes()).hexdigest()


def main():
    manifest = OUT / "manifest.json"
    metadata = json.loads(manifest.read_text())
    if metadata["grid"] != {
        "width": 3601, "height": 1801,
        "longitudeStart": -180, "latitudeStart": 90,
        "longitudeStep": 0.1, "latitudeStep": -0.1,
    } or metadata["previewGrid"]["longitudeStep"] != 0.5:
        raise ValueError("Modern reconstruction requires the standard 0.1° atlas grid and 0.5° preview")

    phases = [(0, 0), (0, 5), (5, 0), (5, 5)]
    accumulator = np.zeros((NORTH_SOUTH + 1, EAST_WEST), dtype=np.float64)
    sources = []
    with ThreadPoolExecutor(max_workers=2) as workers:
        for (row, col), (sample, source) in zip(phases, workers.map(pull_sample, phases)):
            # ERDDAP serves an ascending 0–360°, pixel-centred grid. At a node
            # left cells come from the previous group of six, including the seam.
            offset = int(row == 5)
            if col == 5:
                sample = np.roll(sample, 1, axis=1)
            accumulator[offset:offset + NORTH_SOUTH] += sample
            sources.append(source)
    accumulator[1:-1] /= 4
    # Each pole is one node; use the mean elevation on the nearest latitude ring.
    accumulator[0] = accumulator[0].mean() / 2
    accumulator[-1] = accumulator[-1].mean() / 2
    # Output the atlas's descending latitude and translate 0–360° to -180–180°.
    west_to_east = np.roll(accumulator[::-1], EAST_WEST // 2, axis=1)
    indexed = np.concatenate((west_to_east, west_to_east[:, :1]), axis=1)
    elevations = np.rint(indexed).astype("<i2")

    stem = "etopo2022-modern"
    full_name, preview_name = f"{stem}.i16.gz", f"{stem}.preview.i16.gz"
    metadata["modernAnchor"] = {
        "file": full_name,
        "sha256": pack(OUT / full_name, elevations),
        "previewFile": preview_name,
        "previewSha256": pack(OUT / preview_name, elevations[::5, ::5]),
        "minimumMetres": int(elevations.min()),
        "maximumMetres": int(elevations.max()),
        "differentAntimeridianRows": 0,
        "source": "NOAA NCEI ETOPO 2022 v1, 60 arc-second global ice-surface elevation",
        "sourceURL": "https://www.ncei.noaa.gov/products/etopo-global-relief-model",
        "doi": "10.25921/fd45-gt74",
        "sourceResolutionArcseconds": 60,
        "verticalReference": "EGM2008 geoid",
        "resampling": "Average the four neighbouring 60-arcsecond cells at 0.1° grid nodes. Use a circular mean of the nearest latitude ring at each pole. Round to integer metres. The 0.5° preview retains every fifth node.",
        "subsets": sources,
    }
    manifest.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n")
    print(f"Packed NOAA modern grid {elevations.shape}: {elevations.min()}–{elevations.max()} m", flush=True)


if __name__ == "__main__":
    main()
