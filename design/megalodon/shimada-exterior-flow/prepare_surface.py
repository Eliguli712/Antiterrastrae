#!/usr/bin/env python3
"""Repair and verify a private shark-only exterior with no mesh decimation."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import pymeshfix
import trimesh
from scipy.spatial import cKDTree

from inspect_shark import SOURCE_SHA256, SOURCE_URL, audit, shark_surface


def proper_intersections(mesh):
    checker = pymeshfix.PyTMesh()
    checker.set_quiet(True)
    checker.load_array(
        np.ascontiguousarray(mesh.vertices, dtype=np.float64),
        np.ascontiguousarray(mesh.faces, dtype=np.int32),
    )
    return len(checker.select_intersecting_triangles(justproper=True))


def separate_coincident_links(mesh):
    pairs = cKDTree(mesh.vertices).query_pairs(r=1e-8, output_type="ndarray")
    if len(pairs) != 4 or len(np.unique(pairs)) != 8:
        raise ValueError(f"Unexpected coincident links after connectivity repair: {pairs.tolist()}")
    if np.ptp(mesh.vertices[pairs.ravel(), 2]) > 0.02:
        raise ValueError("Coincident links are no longer localized to the recorded caudal seam")
    directions = mesh.vertex_normals[pairs[:, 0]] - mesh.vertex_normals[pairs[:, 1]]
    lengths = np.linalg.norm(directions, axis=1)
    if np.any(lengths < 1e-10):
        raise ValueError("Coincident shell links lack distinct surface normals")
    steps = 5e-5 * directions / lengths[:, None]
    for sign in [1, -1]:
        points = mesh.vertices.copy()
        points[pairs[:, 0]] += sign * steps
        points[pairs[:, 1]] -= sign * steps
        candidate = trimesh.Trimesh(vertices=points, faces=mesh.faces, process=False)
        if proper_intersections(candidate) == 0 and not len(cKDTree(points).query_pairs(r=5e-5)):
            return candidate, pairs
    raise ValueError("A local opening of the coincident caudal seam did not pass intersection checks")


def repair_exterior(source, length, exploratory=False):
    # The broad MeshFix cleanup removed 4555 original faces from the mouth and
    # fins. Only connectivity repair and hole filling are used here.
    repair = pymeshfix.PyTMesh()
    repair.set_quiet(True)
    repair.load_array(
        np.ascontiguousarray(source.vertices, dtype=np.float64),
        np.ascontiguousarray(source.faces, dtype=np.int32),
    )
    repair.remove_smallest_components()
    repair.fix_connectivity()
    shell_faces = repair.n_faces
    repair.fill_small_boundaries()
    if exploratory and not repair.clean():
        raise ValueError("MeshFix did not produce an exploratory shell")
    vertices, faces = repair.return_arrays()
    repaired = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    if exploratory:
        pairs = ()
    else:
        repaired, pairs = separate_coincident_links(repaired)
    checks = audit(repaired)
    intersections = proper_intersections(repaired)
    if not repaired.is_volume or checks["components"] != 1 or checks["degenerate_faces"] or intersections:
        raise ValueError(f"Repaired exterior is not one valid positive-volume shell: {checks}")
    distances, source_ids = cKDTree(source.vertices).query(repaired.vertices)
    matching = np.max(distances[repaired.faces], axis=1) <= 1e-6
    original = set(map(tuple, np.sort(source.faces, axis=1)))
    fixed = set(map(tuple, np.sort(source_ids[repaired.faces[matching]], axis=1)))
    unchanged = len(original & fixed)
    added = len(repaired.faces) - shell_faces
    area_change = abs(checks["surface_area"] / source.area - 1)
    if not exploratory and (unchanged / len(original) < 0.99 or area_change > 0.005):
        raise ValueError(f"Geometry repair exceeded the resolution gate: {unchanged=}, {area_change=}")
    checks.update({
        "proper_intersecting_triangles": intersections,
        "unchanged_source_triangles": unchanged,
        "source_triangles_replaced_or_removed": len(original) - unchanged,
        "net_change_after_connectivity_repair": added,
        "coincident_vertex_pairs_displaced": len(pairs),
        "per_vertex_cauda_displacement_mm": (5e-5 * length / source.extents[2] * 1000) if len(pairs) else 0,
        "relative_surface_area_change": area_change,
        "repair_library": f"pymeshfix {pymeshfix.__version__}",
    })
    body = repaired.vertices[:, [2, 1, 0]] * [-1, 1, 1]
    body -= (body.max(axis=0) + body.min(axis=0)) / 2
    body *= length / np.ptp(body[:, 0])
    physical = trimesh.Trimesh(vertices=body, faces=repaired.faces, process=False)
    checks["scaled_length_m"] = float(physical.extents[0])
    checks["scaled_bounds_m"] = physical.bounds.tolist()
    checks["scaled_exterior_area_m2"] = float(physical.area)
    checks["scaled_excluded_fluid_volume_m3"] = float(physical.volume)
    return physical, checks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="The pristine Notebook OBJ. Omit to stream the pinned public version.")
    parser.add_argument("--length-m", type=float, default=21.4)
    parser.add_argument("--surface", type=Path, required=True)
    parser.add_argument("--audit", type=Path, required=True)
    parser.add_argument("--exploratory-repair", action="store_true",
                        help="Allow altered source triangles for a coarse meshing diagnostic only.")
    args = parser.parse_args()
    if not np.isfinite(args.length_m) or args.length_m <= 0:
        raise ValueError("Physical length must be finite and positive")
    with args.source.open("rb") if args.source else urlopen(SOURCE_URL, timeout=90) as stream:
        source = shark_surface(stream)
    physical, checks = repair_exterior(source, args.length_m, args.exploratory_repair)
    report = {
        "source": SOURCE_URL,
        "source_sha256": SOURCE_SHA256,
        "source_object": "bodymesh",
        "geometry_use": "exploratory_repair" if args.exploratory_repair else "native_resolution",
        "source_asset_license": "unverified",
        "orientation": "x points from snout to tail, y dorsal, z lateral",
        "original": audit(source),
        "repaired": checks,
    }
    args.surface.parent.mkdir(parents=True, exist_ok=True)
    physical.export(args.surface, digits=12)
    report["surface_sha256"] = hashlib.sha256(args.surface.read_bytes()).hexdigest()
    args.audit.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
