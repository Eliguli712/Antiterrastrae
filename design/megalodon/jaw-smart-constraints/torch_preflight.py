#!/usr/bin/env python3
"""Validate a local SmartConstraints case packet before private Torch staging."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import tarfile

import numpy as np


MIB = 1024 * 1024
SOURCES = {"source.3mf", "source.obj", "source.stl"}
REGIONS = {"upper-contact", "lower-contact", "left-support", "right-support"}
UNITS = {"mm": 0.001, "millimeter": 0.001, "cm": 0.01, "centimeter": 0.01, "m": 1.0,
         "meter": 1.0, "in": 0.0254, "inch": 0.0254, "ft": 0.3048,
         "foot": 0.3048, "µm": 1e-6, "micron": 1e-6}
HEX_SHA = re.compile(r"[a-f0-9]{64}\Z")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_packet(path):
    require(0 < path.stat().st_size <= 68 * MIB, "Case packet exceeds its size limit")
    members = {}
    ceilings = {"case.json": 6 * MIB, "surface.bin": 24 * MIB, **dict.fromkeys(SOURCES, 40 * MIB)}
    with tarfile.open(path, mode="r:") as archive:
        for member in archive:
            name = member.name
            require(member.isfile() and name in ceilings and name not in members, "Unexpected TAR member")
            require(0 < member.size <= ceilings[name], f"Invalid size for {name}")
            with archive.extractfile(member) as payload:
                members[name] = payload.read()
    require(len(members) == 3 and {"case.json", "surface.bin"} <= members.keys(), "Incomplete case packet")
    return members


def decode_surface(data):
    require(len(data) >= 12, "Surface payload is truncated")
    version, vertices, triangles = struct.unpack_from("<4sII", data)
    require(version == b"JAW1", "Invalid indexed surface version")
    require(3 <= vertices <= 1_500_000 and 1 <= triangles <= 500_000, "Invalid mesh dimensions")
    require(len(data) == 12 + 12 * (vertices + triangles), "Declared counts do not match mesh bytes")
    points = np.frombuffer(data, dtype="<f4", count=3 * vertices, offset=12).reshape(-1, 3)
    faces = np.frombuffer(data, dtype="<u4", offset=12 + 12 * vertices).reshape(-1, 3)
    require(np.isfinite(points).all() and faces.max() < vertices, "Non-finite point or invalid vertex index")
    return points, faces


def check_patches(manifest, points, faces):
    patches = manifest["patches"]
    require(set(patches) == REGIONS, "Choose both contacts and both supports")
    used = np.zeros(len(faces), dtype=bool)
    receipt = {}
    terms = points[faces].astype(np.float64)
    centers = terms.mean(axis=1)
    doubled = np.linalg.norm(np.cross(terms[:, 1] - terms[:, 0], terms[:, 2] - terms[:, 0]), axis=1)
    for region in sorted(REGIONS):
        patch = patches[region]
        ids = patch["triangles"]
        require(isinstance(ids, list) and ids and all(type(i) is int and 0 <= i < len(faces) for i in ids),
                f"Invalid selected faces for {region}")
        indices = np.array(ids, dtype=np.intp)
        require(len(np.unique(indices)) == len(indices) and not used[indices].any(), f"Overlapping faces in {region}")
        used[indices] = True
        seed = patch["seed_triangle"]
        require(type(seed) is int and seed in ids, f"Missing clicked seed for {region}")
        xyz = np.asarray(patch["seed_m"], dtype=np.float64)
        require(xyz.shape == (3,) and np.isfinite(xyz).all(), f"Invalid clicked point for {region}")
        radius = patch["radius_m"]
        require(type(radius) in (int, float) and math.isfinite(radius) and 0.00001 <= radius <= 0.25,
                f"Invalid patch radius for {region}")
        require((doubled[indices] > 0).all(), f"Degenerate triangle in {region}")
        seed_points = terms[seed]
        a, b, c = seed_points - xyz
        shape = np.stack((b-a, c-a), axis=1)
        weights, *_ = np.linalg.lstsq(shape, -a, rcond=None)
        tolerance = max(np.linalg.norm(shape) * 1e-5, 1e-8)
        require(np.linalg.norm(shape @ weights + a) <= tolerance and min(*weights, 1-weights.sum()) >= -1e-5,
                f"The clicked seed is off the source triangle in {region}")
        distance = np.linalg.norm(centers[indices] - xyz, axis=1)
        require((distance[indices != seed] <= radius + tolerance).all(), f"Patch exceeds the radius in {region}")
        area = float(doubled[indices].sum() / 2)
        require(math.isclose(area, patch["area_m2"], rel_tol=1e-6, abs_tol=1e-14),
                f"Patch area mismatch in {region}")
        receipt[region] = {"triangles": len(indices), "area_m2": area}
    return receipt, int(np.count_nonzero(doubled == 0))


def verify_packet(path):
    members = read_packet(path)
    manifest = json.loads(members["case.json"])
    require(manifest["schema"] == "liveorca-jaw-preflight/v1" and manifest["purpose"] == "surface_and_constraints_only",
            "Unknown case packet")
    require(manifest["coordinate_frame"] == "centered_cartesian_metres", "Unknown coordinate frame")
    require(manifest["anatomical_regions_confirmed"] is True, "Anatomical region confirmation is required")
    gape = manifest["gape_deg"]
    require(type(gape) in (int, float) and math.isfinite(gape) and 0 <= gape <= 180, "Invalid reference gape")
    source, surface = manifest["source"], manifest["surface"]
    require(source["path"] in SOURCES and source["path"] in members and surface["path"] == "surface.bin",
            "Missing original or indexed jaw surface")
    require(source["unit_source"] in ("selected", "archive"), "Source units must be explicit")
    require(source["unit_source"] == "selected" or source["path"] == "source.3mf",
            "Only 3MF embeds supported source units")
    require(source["input_unit"] in UNITS and source["scale_to_m"] == UNITS[source["input_unit"]],
            "Unit scale does not match the source unit")
    for record in (source, surface):
        require(HEX_SHA.fullmatch(record["sha256"]) and sha256(members[record["path"]]) == record["sha256"],
                f"SHA-256 mismatch in {record['path']}")
    require(surface["encoding"] == "JAW1-f32le-u32le-v1", "Unknown surface encoding")
    points, faces = decode_surface(members["surface.bin"])
    require(len(points) == surface["vertices"] and len(faces) == surface["faces"], "Surface dimensions disagree")
    regions, degenerate = check_patches(manifest, points, faces)
    spans = np.ptp(points.astype(np.float64), axis=0).tolist()
    return {
        "status": "verified_surface_preflight",
        "case_sha256": sha256(path.read_bytes()),
        "surface_sha256": surface["sha256"],
        "source_sha256": source["sha256"],
        "vertices": len(points),
        "triangles": len(faces),
        "reference_gape_deg": gape,
        "dimensions_m": spans,
        "regions": regions,
        "degenerate_triangles": degenerate,
        "solver_ready": False,
        "remaining_inputs": [
            "Certified volume mesh and correspondence of all surface regions",
            "Specimen-specific material, muscle loads and gape boundary conditions",
            "Contact formulation, supports and force readback definitions",
            "Independent bite-force quotient reference and accepted solver profile",
        ],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case_packet", type=Path)
    args = parser.parse_args()
    try:
        record = verify_packet(args.case_packet)
    except (ValueError, TypeError, KeyError, OSError, tarfile.TarError) as error:
        parser.exit(1, f"Rejected: {error}\n")
    print(json.dumps(record, indent=2))


if __name__ == "__main__":
    main()
