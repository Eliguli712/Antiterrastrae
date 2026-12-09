#!/usr/bin/env python3
"""Repack the original 0.1° PALEOMAP 0–55 Ma netCDF snapshots for the atlas.

Requires NumPy and h5py. Pass the full 6-minute ZIP published in Zenodo
5460860, not the separate 1-degree archive.
"""

import argparse
import gzip
from hashlib import md5, sha256
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import h5py
import numpy as np


AGES = tuple(range(0, 56, 5))
DIRECT_DOWNLOAD_AGES = {5, 10, 15, 20}
ARCHIVE_MD5 = "89eb50d8645707ab221b023078535bda"
ARCHIVE_NAME = "Scotese_Wright_2018_Maps_1-88_6minX6min_PaleoDEMS_nc.zip"
RECORD_URL = "https://zenodo.org/records/5460860"
PREVIEW_STRIDE = 5
LON = np.linspace(-180, 180, 3601)
LAT = np.linspace(90, -90, 1801)


def grid_metadata(stride):
    return {
        "width": len(LON[::stride]),
        "height": len(LAT[::stride]),
        "longitudeStart": -180,
        "latitudeStart": 90,
        "longitudeStep": stride / 10,
        "latitudeStep": -stride / 10,
    }


def read_elevation(netcdf):
    with h5py.File(BytesIO(netcdf), "r") as source:
        x = source["longitude"][:]
        y = source["latitude"][:]
        z = source["z"][:]
        units = source["z"].attrs["units"]
    if (z.shape != (LAT.size, LON.size) or units != b"m"
            or not np.allclose(x, LON, rtol=0, atol=1e-10)
            or not np.allclose(y, LAT, rtol=0, atol=1e-10)):
        raise ValueError("Unexpected grid axes or elevation units")
    limits = np.iinfo(np.int16)
    if (not np.isfinite(z).all() or z.min() < limits.min or z.max() > limits.max
            or not np.array_equal(z, np.rint(z))):
        raise ValueError("Encoding would lose information from the source elevations")
    return z.astype("<i2")


def write_raster(path, elevation):
    with path.open("wb") as stream:
        with gzip.GzipFile(filename="", fileobj=stream, mode="wb", compresslevel=6, mtime=0) as packed:
            packed.write(elevation.tobytes(order="C"))
    return sha256(path.read_bytes()).hexdigest()


def write_snapshot(archive, member, output, age):
    original = archive.read(member)
    elevation = read_elevation(original)
    raster = output / f"{age}ma.i16.gz"
    preview = output / f"{age}ma.preview.i16.gz"
    snapshot = {
        "file": raster.name,
        "sha256": write_raster(raster, elevation),
        "previewFile": preview.name,
        "previewSha256": write_raster(preview, elevation[::PREVIEW_STRIDE, ::PREVIEW_STRIDE]),
        "sourceMember": member.filename,
        "sourceSha256": sha256(original).hexdigest(),
        "minimumMetres": int(elevation.min()),
        "maximumMetres": int(elevation.max()),
        "differentAntimeridianRows": int(np.count_nonzero(elevation[:, 0] != elevation[:, -1])),
    }
    if age in DIRECT_DOWNLOAD_AGES:
        source_bundle = output / f"PALEOMAP_{age}Ma_0p1deg.zip"
        with ZipFile(source_bundle, "w") as bundle:
            bundle.writestr(ZipInfo(Path(member.filename).name), original, ZIP_DEFLATED, compresslevel=6)
        snapshot.update({
            "sourceFile": source_bundle.name,
            "sourceArchiveBytes": source_bundle.stat().st_size,
            "sourceArchiveSha256": sha256(source_bundle.read_bytes()).hexdigest(),
        })
    return snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    contents = args.archive.read_bytes()
    if md5(contents).hexdigest() != ARCHIVE_MD5:
        raise ValueError("Expected the original Zenodo 5460860 6-minute archive")

    with ZipFile(args.archive) as archive:
        members = {}
        for member in archive.infolist():
            name = Path(member.filename).name
            match = re.fullmatch(r"Map\d+(?:\.\d+)?_PALEOMAP_6min_.+_(\d+)Ma\.nc", name)
            if match and 0 <= (age := int(match[1])) <= 55:
                if age in members:
                    raise ValueError(f"Unexpected duplicate snapshot at {age} Ma")
                members[age] = member
        if sorted(members) != list(AGES):
            raise ValueError(f"Unexpected source ages in 0–55 Ma: {sorted(members)}")
        args.output.mkdir(parents=True, exist_ok=True)
        slices = {str(age): write_snapshot(archive, members[age], args.output, age) for age in AGES}

    manifest = {
        "schema": 1,
        "agesMa": list(AGES),
        "encoding": "gzip-int16-le",
        "units": "m",
        "grid": grid_metadata(1),
        "previewGrid": grid_metadata(PREVIEW_STRIDE),
        "registration": "node",
        "antimeridian": "Both longitude endpoints are retained; their source values differ.",
        "previewSampling": "Every fifth source row and column, including the endpoints.",
        "slices": slices,
        "source": {
            "title": "PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic",
            "authors": ["Christopher R. Scotese", "Nicky M. Wright"],
            "year": 2018,
            "version": "v2",
            "doi": "10.5281/zenodo.5460860",
            "url": RECORD_URL,
            "archiveUrl": f"{RECORD_URL}/files/{ARCHIVE_NAME}?download=1",
            "archiveBytes": len(contents),
            "archiveMd5": ARCHIVE_MD5,
            "archiveSha256": sha256(contents).hexdigest(),
            "license": "CC BY 4.0",
            "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        },
    }
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
