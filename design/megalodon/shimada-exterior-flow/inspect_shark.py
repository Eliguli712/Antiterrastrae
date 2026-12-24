#!/usr/bin/env python3
"""Inspect the complete Notebook bodymesh without retaining the source OBJ."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import trimesh

SOURCE_URL = "https://raw.githubusercontent.com/Eliguli712/fea_megalodon/8b905d2c0ea21bce1acdc407069a59f367214227/applied_forces/base_megalodon.obj"
SOURCE_SHA256 = "f48921ca832eca8c2b7751c5d6fe16e5f3b2624210ac0cf0120bc01347202134"


def shark_surface(stream):
    vertices = []
    quads = []
    part = b""
    sha = hashlib.sha256()
    for line in stream:
        sha.update(line)
        tokens = line.split()
        if not tokens:
            continue
        if tokens[0] == b"v":
            vertices.append(tuple(map(float, tokens[1:4])))
        elif tokens[0] == b"o":
            part = tokens[1]
        elif part == b"bodymesh" and tokens[0] == b"f":
            if len(tokens) != 5:
                raise ValueError("A bodymesh polygon no longer has four vertices")
            quad = [int(value.split(b"/", 1)[0]) - 1 for value in tokens[1:]]
            if min(quad) < 0:
                raise ValueError("Unexpected nonpositive OBJ index")
            quads.append(quad)
    if sha.hexdigest() != SOURCE_SHA256 or len(quads) != 41164:
        raise ValueError(f"Notebook source changed: sha256={sha.hexdigest()}, body quads={len(quads)}")
    indices, quads = np.unique(quads, return_inverse=True)
    vertices = np.asarray(vertices, dtype=np.float64)[indices]
    quads = quads.reshape(-1, 4)
    points = vertices[quads]
    diagonal_02 = np.sum((points[:, 0] - points[:, 2]) ** 2, axis=1)
    diagonal_13 = np.sum((points[:, 1] - points[:, 3]) ** 2, axis=1)
    split = diagonal_02 <= diagonal_13
    first = np.where(split[:, None], quads[:, [0, 1, 2]], quads[:, [0, 1, 3]])
    second = np.where(split[:, None], quads[:, [0, 2, 3]], quads[:, [1, 2, 3]])
    mesh = trimesh.Trimesh(vertices=vertices, faces=np.vstack((first, second)), process=False)
    return mesh


def audit(mesh):
    counts = np.bincount(mesh.edges_unique_inverse)
    bounds = mesh.bounds.tolist()
    return {
        "vertices": len(mesh.vertices),
        "faces": len(mesh.faces),
        "edges": len(counts),
        "boundary_edges": int((counts == 1).sum()),
        "nonmanifold_edges": int((counts > 2).sum()),
        "degenerate_faces": int((~mesh.nondegenerate_faces()).sum()),
        "duplicate_faces": int((~mesh.unique_faces()).sum()),
        "watertight": bool(mesh.is_watertight),
        "winding_consistent": bool(mesh.is_winding_consistent),
        "components": int(mesh.body_count),
        "surface_area": float(mesh.area),
        "signed_volume": float(mesh.volume),
        "bounds_xyz": bounds,
        "length_source_units": float(mesh.extents[2]),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--details", action="store_true")
    arguments = parser.parse_args()
    with arguments.source.open("rb") if arguments.source else urlopen(SOURCE_URL, timeout=90) as stream:
        mesh = shark_surface(stream)
    results = {"source": SOURCE_URL, "source_sha256": SOURCE_SHA256, "bodymesh": audit(mesh)}
    mesh.merge_vertices(digits_vertex=7)
    results["welded"] = audit(mesh)
    mesh.update_faces(mesh.nondegenerate_faces() & mesh.unique_faces())
    mesh.remove_unreferenced_vertices()
    results["deduplicated"] = audit(mesh)
    if arguments.details:
        incidence = np.bincount(mesh.edges_unique_inverse)
        results["problem_edges"] = [
            {
                "incidence": int(incidence[index]),
                "points": mesh.vertices[mesh.edges_unique[index]].tolist(),
            }
            for index in np.flatnonzero(incidence != 2)
        ]
        results["components"] = sorted(
            [audit(part) for part in mesh.split(only_watertight=False, repair=False)],
            key=lambda component: -component["faces"],
        )
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
