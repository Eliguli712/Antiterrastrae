#!/usr/bin/env python3
"""Build a compact all-angle colour lookup for the unchanged native tooth mesh."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import distance_transform_edt


ARCHIVE_VERTICES = 16_272_624
NATIVE_VERTICES = 37_951_699
ARCHIVE_SHA256 = "94cea43e98f914aef09c56504ff9c16c1b490f24124a6815c2e90a84288abeb7"
Z_REGISTRATION = 18 / 16
STEP_MM = 0.144
BATCH_SIZE = 500_000


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def batches(array):
    for start in range(0, len(array), BATCH_SIZE):
        yield start, array[start:start + BATCH_SIZE]


def bounds(vertices):
    minimum, maximum = np.full(3, np.inf), np.full(3, -np.inf)
    for _, positions in batches(vertices):
        minimum = np.minimum(minimum, positions.min(axis=0))
        maximum = np.maximum(maximum, positions.max(axis=0))
    return minimum, maximum


def registered(positions):
    out = np.asarray(positions).copy()
    out[:, 2] *= Z_REGISTRATION
    return out


def locate(positions, origin, shape_xyz):
    coordinates = (registered(positions) - origin) / STEP_MM
    xyz = np.floor(coordinates).astype(np.int32)
    error2 = np.sum((coordinates - xyz - 0.5) ** 2, axis=1)
    cell = np.ravel_multi_index(tuple(xyz.T[::-1]), tuple(shape_xyz[::-1]))
    return cell, error2


def build(workspace, output):
    cache = workspace / "output/tooth_continuous_surfaces/cache"
    paths = {
        "source_3mf": workspace / "full_3D/Megalodon_FullCT_NaturalColors_PBR.3mf",
        "archived_xyz": cache / "web_original_ct_vertices.npy",
        "archived_rgb": cache / "natural_area_weighted_vertex_rgb.npy",
        "archived_roughness": workspace / "output/paper_native74_5cm_10cm_2026-11-22/cache/paper_source_roughness.f32",
        "native_xyz": workspace / "output/current_native74_stress_2026-11-20/cache/vertices.f32",
    }
    if sha256(paths["source_3mf"]) != ARCHIVE_SHA256:
        raise ValueError("Unexpected archived source model")
    archive_xyz = np.load(paths["archived_xyz"], mmap_mode="r")
    archive_rgb = np.load(paths["archived_rgb"], mmap_mode="r")
    archive_rough = np.memmap(paths["archived_roughness"], dtype="<f4", mode="r")
    native_xyz = np.memmap(paths["native_xyz"], dtype="<f4", mode="r", shape=(NATIVE_VERTICES, 3))
    if archive_xyz.shape != (ARCHIVE_VERTICES, 3) or archive_rgb.shape != archive_xyz.shape:
        raise ValueError("Unexpected archive vertex or colour count")
    if len(archive_rough) != ARCHIVE_VERTICES or archive_rgb.dtype != np.uint8:
        raise ValueError("Unexpected roughness or archive colour encoding")
    archive_bounds = registered(np.array(bounds(archive_xyz)))
    native_bounds = bounds(native_xyz)
    origin = np.floor(np.minimum(archive_bounds[0], native_bounds[0]) / STEP_MM) * STEP_MM - STEP_MM
    far = np.maximum(archive_bounds[1], native_bounds[1]) + 2 * STEP_MM
    shape_xyz = np.ceil((far - origin) / STEP_MM).astype(np.int32)
    shape_zyx = tuple(shape_xyz[::-1])
    voxels = int(np.prod(shape_xyz))
    print("Grid XYZ", shape_xyz.tolist(), "from every archived colour sample", flush=True)
    distance2 = np.full(voxels, np.inf, dtype=np.float64)
    for _, positions in batches(archive_xyz):
        cell, error2 = locate(positions, origin, shape_xyz)
        np.minimum.at(distance2, cell, error2)

    indices = np.full(voxels, ARCHIVE_VERTICES, dtype=np.int32)
    for start, positions in batches(archive_xyz):
        cell, error2 = locate(positions, origin, shape_xyz)
        nearest = error2 == distance2[cell]
        samples = np.flatnonzero(nearest).astype(np.int32) + start
        np.minimum.at(indices, cell[nearest], samples)
    seed_grid = indices.reshape(shape_zyx)
    missing = seed_grid == ARCHIVE_VERTICES
    supplied = voxels - int(np.count_nonzero(missing))
    if not supplied or not np.array_equal(np.isfinite(distance2), ~missing.ravel()):
        raise ValueError("Colour sample indexing failed")
    del distance2
    print("Assigned lattice cells", supplied, flush=True)
    nearest_grid = distance_transform_edt(missing, return_distances=False, return_indices=True)
    output.mkdir(parents=True, exist_ok=True)
    name = "native-fossil-rgb-roughness-r25.bin.gz"
    target = output / name
    roughness = np.clip(np.rint(archive_rough * 255), 0, 255).astype(np.uint8)
    with target.open("wb") as stream, gzip.GzipFile(fileobj=stream, filename="", mode="wb", compresslevel=6, mtime=0) as archive:
        for z in range(shape_zyx[0]):
            index = seed_grid[tuple(nearest_grid[:, z])]
            if np.any(index >= ARCHIVE_VERTICES):
                raise ValueError("A continuation cell lacks a source colour")
            plane = np.empty((*shape_zyx[1:], 4), dtype=np.uint8)
            plane[:, :, :3] = archive_rgb[index]
            plane[:, :, 3] = roughness[index]
            archive.write(plane.tobytes())
    metadata = {
        "file": name,
        "size": shape_xyz.tolist(),
        "origin_mm_xyz": origin.tolist(),
        "extent_mm_xyz": (shape_xyz * STEP_MM).tolist(),
        "spacing_mm": STEP_MM,
        "layout": "x fastest, then y, then z. RGBA8: original area-weighted sRGB bytes and archived roughness from 0 to 255.",
        "bytes": target.stat().st_size,
        "sha256": sha256(target),
        "source_vertices_examined": ARCHIVE_VERTICES,
        "source_triangles": 32_687_264,
        "native_triangles_unchanged": 74_293_846,
        "direct_lattice_seed_count": supplied,
        "registration": "Archive scanner Z coordinates scaled by 18/16 for colour lookup. Native geometry is unchanged.",
        "continuation": "Select the closest original colour sample to each occupied grid-cell centre. Extend other cells from the nearest occupied bin and linearly interpolate at the native surface.",
        "scope": "Display colour and gloss inferred from the archived photograph-referenced 3MF. The reverse is an archived appearance reconstruction. The current Figure 1(b) front override is separate.",
        "inputs": {key: {"path": str(path.relative_to(workspace)), "sha256": sha256(path)} for key, path in paths.items()},
    }
    (output / "manifest.json").write_text(json.dumps(metadata, indent=2) + '\n')
    print("Compressed bytes", metadata["bytes"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.workspace.resolve(), args.output.resolve())
