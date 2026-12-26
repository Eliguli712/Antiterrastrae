#!/usr/bin/env python3
"""Extract a single boundary solid from the pinned Shimada body triangle soup."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from urllib.request import urlopen

import numpy as np
import pymeshfix
from scipy.spatial import cKDTree
import trimesh

from inspect_shark import SOURCE_SHA256, SOURCE_URL, audit, shark_surface


def repair_topology(mesh, remove_small=False):
    repair = pymeshfix.PyTMesh()
    repair.set_quiet(True)
    repair.load_array(np.ascontiguousarray(mesh.vertices), np.ascontiguousarray(mesh.faces, dtype=np.int32))
    if remove_small:
        repair.remove_smallest_components()
    repair.fix_connectivity()
    repair.fill_small_boundaries()
    vertices, faces = repair.return_arrays()
    return trimesh.Trimesh(vertices=vertices, faces=faces, process=False)


def intersection_count(mesh):
    checker = pymeshfix.PyTMesh()
    checker.set_quiet(True)
    checker.load_array(np.ascontiguousarray(mesh.vertices), np.ascontiguousarray(mesh.faces, dtype=np.int32))
    return len(checker.select_intersecting_triangles(justproper=False))


def write_off(mesh, filename):
    with filename.open("w") as output:
        print("OFF", file=output)
        print(len(mesh.vertices), len(mesh.faces), 0, file=output)
        np.savetxt(output, mesh.vertices, fmt="%.17g")
        np.savetxt(output, np.column_stack([np.full(len(mesh.faces), 3), mesh.faces]), fmt="%d")


def resolve_shell(source, executable):
    connected = repair_topology(source, remove_small=True)
    if not connected.is_volume:
        raise ValueError("Unable to build the initial orientable closed topology")

    with TemporaryDirectory(prefix="shimada-exact-") as folder:
        before = Path(folder) / "connected.off"
        after = Path(folder) / "outer.off"
        write_off(connected, before)
        subprocess.run([executable, before, after], check=True)
        refined = trimesh.load(after, process=False, force="mesh")
    components = sorted(refined.split(only_watertight=False, repair=False), key=lambda m: len(m.faces), reverse=True)
    if len(components) != 5 or any(not m.is_watertight or m.volume >= 0 for m in components[1:]):
        raise ValueError("The four known smaller components must be closed interior cavities")
    mesh = repair_topology(components[0])
    if not mesh.is_volume or mesh.body_count != 1:
        raise ValueError("The remaining exterior must be a single orientable shell")

    # MeshFix split the caudal pinches topologically. Separate the two
    # coincident links by at most ~9.27 micrometres on the 21.4 m model.
    pairs = cKDTree(mesh.vertices).query_pairs(1e-8, output_type="ndarray")
    if len(pairs) != 4 or len(np.unique(pairs)) != 8 or np.ptp(mesh.vertices[pairs.ravel(), 2]) > .02:
        raise ValueError("Coincident source geometry differs from the audited caudal seam")
    normals = mesh.vertex_normals[pairs[:, 0]] - mesh.vertex_normals[pairs[:, 1]]
    steps = 1e-5 * normals / np.linalg.norm(normals, axis=1)[:, None]
    for direction in [-1, 1]:
        vertices = mesh.vertices.copy()
        vertices[pairs[:, 0]] += direction * steps
        vertices[pairs[:, 1]] -= direction * steps
        shell = trimesh.Trimesh(vertices=vertices, faces=mesh.faces, process=False)
        if shell.is_volume and not intersection_count(shell):
            return shell
    raise ValueError("The caudal opening did not produce an intersection-free exterior")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Use a local copy of the pinned original OBJ")
    parser.add_argument("--executable", type=Path, default=Path("resolve_shark_exterior"))
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--audit", required=True, type=Path)
    args = parser.parse_args()
    with args.source.open("rb") if args.source else urlopen(SOURCE_URL, timeout=90) as data:
        source = shark_surface(data)
    exterior = resolve_shell(source, args.executable.resolve())
    distance, mapped = cKDTree(source.vertices).query(exterior.vertices)
    unchanged_faces = exterior.faces[np.max(distance[exterior.faces], axis=1) <= 1e-6]
    unchanged_keys = set(map(tuple, np.sort(mapped[unchanged_faces], axis=1)))
    source_keys = set(map(tuple, np.sort(source.faces, axis=1)))
    body = exterior.vertices[:, [2, 1, 0]] * [-1, 1, 1]
    body -= (body.max(0) + body.min(0)) / 2
    length_scale = 21.4 / np.ptp(body[:, 0])
    physical = trimesh.Trimesh(vertices=body*length_scale, faces=exterior.faces, process=False)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    physical.export(args.output, digits=16)
    report = {
        "source": SOURCE_URL,
        "source_sha256": SOURCE_SHA256,
        "source_object": "bodymesh",
        "source_triangles": len(source.faces),
        "exterior_triangles": len(exterior.faces),
        "unchanged_original_triangles": len(source_keys & unchanged_keys),
        "isolated_internal_shells_filled": 4,
        "surface_decimation": False,
        "length_m": 21.4,
        "caudal_seam_max_vertex_shift_m": 1e-5*length_scale,
        "source_exterior_bounds_change_source_units": float(np.abs(exterior.bounds-source.bounds).max()),
        "body_volume_m3": physical.volume,
        "surface_area_m2": physical.area,
        "geometry": audit(exterior),
        "surface_sha256": hashlib.sha256(args.output.read_bytes()).hexdigest(),
    }
    args.audit.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
