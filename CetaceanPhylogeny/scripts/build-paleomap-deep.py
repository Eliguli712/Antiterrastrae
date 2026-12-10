#!/usr/bin/env python3
"""Build the 60–540 Ma PALEOMAP cache at 0.5° from official 0.1° six-minute netCDFs."""

import argparse
import gzip
from hashlib import file_digest, sha256
import json
from pathlib import Path
import re
from runpy import run_path
from zipfile import ZipFile

import numpy as np


HERE = Path(__file__).resolve().parent
BUILD_CENOZOIC = run_path(str(HERE / "build-paleomap-grids.py"))
ARCHIVE_MD5 = BUILD_CENOZOIC["ARCHIVE_MD5"]
AGES = tuple(range(60, 541, 5))
STRIDE = BUILD_CENOZOIC["PREVIEW_STRIDE"]
GRID = BUILD_CENOZOIC["grid_metadata"](STRIDE)
MEMBER = re.compile(r"Map\d+(?:\.\d+)?_PALEOMAP_6min_.+_(\d+)Ma\.nc")


def cached_slice(archive, member, age, output):
    original = archive.read(member)
    native = BUILD_CENOZOIC["read_elevation"](original)
    sampled = native[::STRIDE, ::STRIDE]
    filename = f"{age}ma.i16.gz"
    path = output / filename
    digest = BUILD_CENOZOIC["write_raster"](path, sampled)
    if gzip.decompress(path.read_bytes()) != sampled.tobytes(order="C"):
        raise ValueError(f"Packed elevation values failed round-trip for {age} Ma")
    return {
        "file": filename,
        "sha256": digest,
        "previewFile": filename,
        "previewSha256": digest,
        "bytes": path.stat().st_size,
        "sourceMember": member.filename,
        "sourceSha256": sha256(original).hexdigest(),
        "minimumMetres": int(sampled.min()),
        "maximumMetres": int(sampled.max()),
        "differentAntimeridianRows": int(np.count_nonzero(sampled[:, 0] != sampled[:, -1])),
    }


def deep_manifest(source, output, younger_manifest):
    with source.open("rb") as stream:
        if file_digest(stream, "md5").hexdigest() != ARCHIVE_MD5:
            raise ValueError("Expected the original Zenodo 5460860 6-minute archive")
        stream.seek(0)
        archive_sha256 = file_digest(stream, "sha256").hexdigest()

    younger = json.loads(younger_manifest.read_text())
    if younger["previewGrid"] != GRID or younger["encoding"] != "gzip-int16-le":
        raise ValueError("The 55 Ma stitching grid does not match")
    seam = younger["slices"]["55"]
    seam_bytes = (younger_manifest.parent / seam["previewFile"]).read_bytes()
    if sha256(seam_bytes).hexdigest() != seam["previewSha256"]:
        raise ValueError("The 55 Ma stitching raster does not match its checksum")

    with ZipFile(source) as archive:
        members = {}
        for member in archive.infolist():
            match = MEMBER.fullmatch(Path(member.filename).name)
            if not match:
                continue
            age = int(match[1])
            if age in members:
                raise ValueError(f"Duplicate 6-minute source at {age} Ma")
            members[age] = member
        if sorted(members) != list(range(0, 541, 5)):
            raise ValueError(f"Unexpected 6-minute archive ages: {sorted(members)}")
        original_seam = archive.read(members[55])
        if sha256(original_seam).hexdigest() != seam["sourceSha256"]:
            raise ValueError("The Cenozoic 55 Ma map uses a different source member")
        seam_grid = BUILD_CENOZOIC["read_elevation"](original_seam)[::STRIDE, ::STRIDE]
        if gzip.decompress(seam_bytes) != seam_grid.tobytes(order="C"):
            raise ValueError("The 55 Ma cache differs from the source's shared preview nodes")
        output.mkdir(parents=True, exist_ok=True)
        slices = {str(age): cached_slice(archive, members[age], age, output) for age in AGES}

    return {
        "schema": 1,
        "agesMa": list(AGES),
        "encoding": "gzip-int16-le",
        "units": "m",
        "grid": GRID,
        "previewGrid": GRID,
        "registration": "node",
        "rowOrder": "north to south; longitude west to east within each row",
        "antimeridian": "Both source longitude endpoints are retained. Some endpoint values differ.",
        "previewSampling": "Every fifth longitude and latitude node of the official six-minute grid.",
        "sourceGridDegrees": 0.1,
        "cacheGridDegrees": 0.5,
        "slices": slices,
        "coverage": {
            "youngestCachedAgeMa": min(AGES),
            "oldestSourceAgeMa": max(AGES),
            "sourceCadenceMa": 5,
            "missingCadenceAgesMa": [],
            "olderTopographicSupport": False,
            "olderSupportNote": "The six-minute PALEOMAP elevation archive ends at 540 Ma. Older atlas illustrations are separate from this elevation archive.",
        },
        "stitch": {
            "youngerAnchorMa": 55,
            "olderAnchorMa": 60,
            "youngerManifest": "../manifest.json",
            "youngerPreviewFile": "../" + seam["previewFile"],
            "youngerPreviewSha256": seam["previewSha256"],
            "note": "Use the Cenozoic 0.5° preview raster for 55 Ma and the matching deep grid at 60 Ma. Intermediate ages are estimated from these compatible source nodes.",
        },
        "source": {
            "title": "PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic",
            "authors": ["Christopher R. Scotese", "Nicky M. Wright"],
            "year": 2018,
            "version": "v2",
            "doi": "10.5281/zenodo.5460860",
            "url": BUILD_CENOZOIC["RECORD_URL"],
            "archiveUrl": f'{BUILD_CENOZOIC["RECORD_URL"]}/files/{BUILD_CENOZOIC["ARCHIVE_NAME"]}?download=1',
            "archiveBytes": source.stat().st_size,
            "archiveMd5": ARCHIVE_MD5,
            "archiveSha256": archive_sha256,
            "license": "CC BY 4.0",
            "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
            "relatedReleaseNote": "The separate 1° archive labels two Devonian maps 385.2 and 390.5 Ma. This cache uses the 6-minute archive’s labels 385 and 390 Ma throughout.",
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=HERE.parent / "data/paleomap/deep")
    parser.add_argument("--younger-manifest", type=Path, default=HERE.parent / "data/paleomap/manifest.json")
    args = parser.parse_args()
    manifest = deep_manifest(args.archive, args.output, args.younger_manifest)
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    print(f'{len(manifest["agesMa"])} source grids and stitching metadata written to {args.output}')


if __name__ == "__main__":
    main()
