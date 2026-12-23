#!/usr/bin/env python3
"""Export an exact native voxel crop and its registered boundary records."""

import argparse
import base64
from contextlib import nullcontext
from itertools import product
import json
import math
from pathlib import Path
import tempfile

import h5py
import numpy as np


BLOCK = 131_072
MAX_CROP_CELLS = 4_194_304
BC_NAMES = {"fixed": "Fixed_Displacement", "loaded": "Loaded_Nodes"}
ARCHIVED_CAVITY_REGION_ZYX = (1194, 1127, 318)


def box(lower, upper):
    return tuple(slice(int(lo), int(hi)) for lo, hi in zip(lower, upper))


def b64(array, dtype):
    return base64.b64encode(np.ascontiguousarray(array, dtype=dtype)).decode("ascii")


def choose_origin(image, group, size, origin, preset, seed_file):
    shape = np.array(image.shape)
    if np.any(size < 1) or np.any(size > shape) or math.prod(size.tolist()) > MAX_CROP_CELLS:
        raise ValueError(f"Crop must fit the native domain and contain at most {MAX_CROP_CELLS:,} grid cells")
    if origin is not None:
        if np.any(origin < 0) or np.any(origin + size > shape):
            raise ValueError("Native crop bounds exceed the source image")
        return origin, None

    if preset in ("support", "load"):
        kind = "fixed" if preset == "support" else "loaded"
        coord = group[BC_NAMES[kind] + "_Coordinates"]
        if not len(coord):
            raise ValueError(f"No archived {kind} records are available")
        center = np.array(coord[len(coord) // 2, :3], dtype=np.int64)
    else:
        center = np.minimum(np.array(ARCHIVED_CAVITY_REGION_ZYX), shape - 1)
        if seed_file is not None:
            seeds = np.load(seed_file, mmap_mode="r", allow_pickle=False)
            if seeds.ndim != 2 or seeds.shape[1] != 4 or not len(seeds) or seeds.dtype.kind not in "iu":
                raise ValueError("Expected a native cavity-seed matrix with [z, y, x, volume voxels]")
            nearest = None
            for start in range(0, len(seeds), BLOCK):
                part = seeds[start : start + BLOCK]
                distance = np.square(part[:, :3].astype(np.int64) - center).sum(axis=1)
                valid = ((part[:, :3] >= 0) & (part[:, :3] < shape)).all(axis=1) & (part[:, 3] > 0)
                available = np.flatnonzero(valid)
                if not available.size:
                    continue
                i = available[np.argmin(distance[available])]
                candidate = int(distance[i]), -int(part[i, 3]), part[i, :3].tolist()
                if nearest is None or candidate < nearest:
                    nearest = candidate
            if nearest is None:
                raise ValueError("No verified native cavity seed lies within the source image")
            center = np.array(nearest[2])
            if image[tuple(center)] != 0:
                raise ValueError("Archived cavity seed is no longer in native void")
    return np.clip(center - size // 2, 0, shape - size), center.tolist()


def read_geometry(image, lower, upper):
    # The halo establishes nodal activity on both sides of each crop cut.
    halo_lower = np.maximum(lower - 1, 0)
    halo_upper = np.minimum(upper + 1, image.shape)
    source = image[box(halo_lower, halo_upper)]
    if not np.isfinite(source).all() or (source < 0).any():
        raise ValueError("Expected a finite nonnegative native material mask")
    solid = source > 0
    nodes = np.zeros(tuple(n + 1 for n in solid.shape), bool)
    for corner in product(range(2), repeat=3):
        nodes[box(corner, np.asarray(corner) + solid.shape)] |= solid
    start = lower - halo_lower
    stop = upper - halo_lower
    return solid[box(start, stop)], nodes[box(start, stop + 1)]


def first_z(rows, z):
    lo, hi = 0, len(rows)
    while lo < hi:
        mid = (lo + hi) // 2
        if rows[mid, 0] < z:
            lo = mid + 1
        else:
            hi = mid
    return lo


def read_boundary(group, name, origin, end, active):
    coords = group[name + "_Coordinates"]
    values = group[name + "_Values"]
    if coords.shape != (len(values), 4) or values.ndim != 1 or coords.dtype.kind not in "iu":
        raise ValueError(f"{name}: expected archived [z, y, x, component] rows and scalar values")
    start, stop = first_z(coords, origin[0]), first_z(coords, end[0] + 1)
    rows = []
    keys = []
    previous = -1
    for i in range(start, stop, BLOCK):
        slab = slice(i, min(i + BLOCK, stop))
        raw = coords[slab].astype(np.int64)
        take = ((raw[:, :3] >= origin) & (raw[:, :3] <= end)).all(axis=1)
        inside = raw[take]
        if not len(inside):
            continue
        scalar = values[slab][take]
        relative = (inside[:, :3] - origin).T
        if ((inside[:, 3] < 0) | (inside[:, 3] > 2)).any() or not np.isfinite(scalar).all():
            raise ValueError(f"{name}: malformed component index or value")
        if not active[tuple(relative)].all():
            raise ValueError(f"{name}: record is not on an active voxel-lattice corner")
        flat = 3 * np.ravel_multi_index(relative, active.shape) + inside[:, 3]
        if flat[0] <= previous or (np.diff(flat) <= 0).any():
            raise ValueError(f"{name}: duplicate or unsorted native degree-of-freedom rows")
        previous = flat[-1]
        keys.append(flat)
        rows.extend([int(z), int(y), int(x), int(d), float(v)]
                    for (z, y, x, d), v in zip(inside, scalar))
    return rows, np.concatenate(keys) if keys else np.empty(0, dtype=np.int64)


def read_stress(hdf, origin, occupied, pitch, index_file):
    mesh = hdf["Mesh"]
    positions, elements = mesh["Coordinates"], mesh["Elements"]
    stress = hdf["Solution/VonMises"]
    if positions.ndim != 2 or positions.shape[1] != 3 or elements.shape != (len(stress), 8):
        raise ValueError("Expected three-component coordinates and eight-corner Q1 connectivity")
    if elements.dtype.kind not in "iu" or stress.shape not in ((len(elements),), (len(elements), 1)):
        raise ValueError("The saved von Mises dataset does not match the Q1 element rows")

    field = np.full(occupied.shape, np.nan, dtype="<f8")
    if not occupied.any():
        return field
    node_shape = tuple(n + 1 for n in hdf["Image_Data/Image"].shape)
    key_dtype = "<u4" if math.prod(node_shape) <= 2**32 else "<u8"
    # The index is at most one packed integer per verified native node.
    # A caller-provided scratch file avoids this allocation in process heap.
    scratch = nullcontext(None) if index_file is None else tempfile.TemporaryDirectory(dir=index_file)
    with scratch as tmp:
        if index_file is None:
            packed = np.empty(len(positions), dtype=key_dtype)
        else:
            packed = np.memmap(Path(tmp) / "native-nodes.bin", mode="w+", dtype=key_dtype, shape=(len(positions),))
        for start in range(0, len(positions), BLOCK):
            part = slice(start, start + BLOCK)
            points = positions[part][:, ::-1]
            lattice = np.rint(points / pitch).astype(np.int64)
            if not np.allclose(points, lattice * pitch, rtol=0, atol=6e-6):
                raise ValueError("Saved node is outside the native solver lattice")
            packed[part] = np.ravel_multi_index(lattice.T, node_shape)
        if isinstance(packed, np.memmap):
            packed.flush()

        upper = origin + occupied.shape
        first, last = (int(np.ravel_multi_index(corner, node_shape)) for corner in (origin, upper - 1))
        step_y = node_shape[2]
        step_z = node_shape[1] * step_y
        offsets = np.array([z * step_z + y * step_y + x for z, y, x in product(range(2), repeat=3)])
        for start in range(0, len(elements), BLOCK):
            connectivity = elements[start : start + BLOCK]
            if connectivity.min() < 0 or connectivity.max() >= len(packed):
                raise ValueError("Saved cell refers to a nonexistent solver node")
            corners = packed[connectivity]
            lower = corners.min(axis=1)
            coarse = np.flatnonzero((lower >= first) & (lower <= last))
            if not len(coarse):
                continue
            cells = np.column_stack(np.unravel_index(lower[coarse], node_shape))
            inside = ((cells >= origin) & (cells < upper)).all(axis=1)
            rows = coarse[inside]
            if not len(rows):
                continue
            if not np.array_equal(np.sort(corners[rows].astype(np.int64) - lower[rows, None].astype(np.int64), axis=1),
                                  np.broadcast_to(offsets, (len(rows), len(offsets)))):
                raise ValueError("Selected saved element is not a native eight-corner cube")
            pick = tuple((cells[inside] - origin).T)
            keys = np.ravel_multi_index(pick, occupied.shape)
            if len(np.unique(keys)) != len(rows) or np.isfinite(field[pick]).any():
                raise ValueError("Duplicate saved element in the native crop")
            values = stress[start + int(rows[0]) : start + int(rows[-1]) + 1].ravel()[rows - rows[0]]
            if not np.isfinite(values).all() or (values < 0).any() or not occupied[pick].all():
                raise ValueError("Selected stress does not match the occupied crop cells")
            field[pick] = values
        del packed
    if not np.array_equal(np.isfinite(field), occupied):
        raise ValueError("Saved stress does not cover the exact native occupancy of this crop")
    return field


def enclosed_voids(occupied):
    from scipy.ndimage import binary_propagation, generate_binary_structure, label

    void = ~occupied
    seeds = np.zeros_like(void)
    seeds[[0, -1], :, :] = void[[0, -1], :, :]
    seeds[:, [0, -1], :] = void[:, [0, -1], :]
    seeds[:, :, [0, -1]] = void[:, :, [0, -1]]
    face_connected = generate_binary_structure(3, 1)
    closed = void & ~binary_propagation(seeds, structure=face_connected, mask=void)
    _, n = label(closed, structure=face_connected)
    return closed, int(n)


def extract(hdf_path, origin, size, preset=None, seed_file=None, include_stress=False,
            index_file=None, include_cavities=False):
    origin = None if origin is None else np.array(origin, dtype=np.int64)
    size = np.array(size, dtype=np.int64)
    with h5py.File(hdf_path, "r") as hdf:
        image = hdf["Image_Data/Image"]
        if image.ndim != 3:
            raise ValueError("Expected a z-y-x native voxel image")
        pitch = float(hdf["Image_Data/Voxelsize"][()])
        if not math.isfinite(pitch) or pitch <= 0:
            raise ValueError("Invalid native spacing")
        origin, center = choose_origin(image, hdf["Image_Data"], size, origin, preset, seed_file)
        end = origin + size
        occupied, active = read_geometry(image, origin, end)
        fixed, fixed_keys = read_boundary(hdf["Image_Data"], BC_NAMES["fixed"], origin, end, active)
        loaded, loaded_keys = read_boundary(hdf["Image_Data"], BC_NAMES["loaded"], origin, end, active)
        if np.intersect1d(fixed_keys, loaded_keys, assume_unique=True).size:
            raise ValueError("Overlapping fixed and loaded native displacement components")
        nodes = int(active.sum())
        result = {
            "schema": "native-crop-v1",
            "origin_zyx": origin.tolist(),
            "shape_zyx": size.tolist(),
            "full_shape_zyx": list(image.shape),
            "pitch_mm": pitch,
            "occupied_cells": int(occupied.sum()),
            "occupancy_b64": b64(occupied, "u1"),
            "active_nodes_b64": b64(active, "u1"),
            "fixed": fixed,
            "loaded": loaded,
            "node_dofs": {"active_nodes": nodes, "total": 3 * nodes, "fixed": len(fixed),
                          "loaded": len(loaded), "free": 3 * nodes - len(fixed)},
        }
        if center is not None:
            result["preset"] = preset
            result["selected_index_zyx"] = center
        if include_cavities or preset == "cavity":
            closed, n = enclosed_voids(occupied)
            result["cavity_b64"] = b64(closed, "u1")
            result["closed_crop_cavities"] = n
            result["closed_crop_void_cells"] = int(closed.sum())
        if include_stress:
            result["stress_mpa_f64le_b64"] = b64(read_stress(hdf, origin, occupied, pitch, index_file), "<f8")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("solved_h5", type=Path)
    parser.add_argument("output", type=Path)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--origin-zyx", type=int, nargs=3, metavar=("Z", "Y", "X"))
    target.add_argument("--preset", choices=("support", "load", "cavity"))
    parser.add_argument("--shape-zyx", type=int, nargs=3, default=(32, 32, 32), metavar=("Z", "Y", "X"))
    parser.add_argument("--cavity-seeds", type=Path, help="Optional archived [z,y,x,volume] seed matrix for the cavity preset")
    parser.add_argument("--cavities", action="store_true", help="Mark fully enclosed six-connected voids within the crop")
    parser.add_argument("--stress", action="store_true", help="Read and validate exact saved per-voxel von Mises stress")
    parser.add_argument("--scratch-dir", "--index-file", dest="index_file", type=Path,
                        help="Scratch directory for the packed vertex index, preferably a node-local filesystem")
    args = parser.parse_args()
    if args.cavity_seeds is not None and args.preset != "cavity":
        parser.error("--cavity-seeds requires --preset cavity")
    if args.index_file is not None and (not args.stress or not args.index_file.is_dir()):
        parser.error("--scratch-dir requires --stress and an existing scratch directory")
    result = extract(args.solved_h5, args.origin_zyx, args.shape_zyx, args.preset, args.cavity_seeds,
                     args.stress, args.index_file, args.cavities)
    with tempfile.NamedTemporaryFile(dir=args.output.parent, prefix=args.output.name + ".", delete=False, mode="w") as f:
        temporary = Path(f.name)
        try:
            json.dump(result, f, allow_nan=False, separators=(",", ":"))
            f.write("\n")
            f.close()
            temporary.replace(args.output)
        finally:
            temporary.unlink(missing_ok=True)
    print(f"Exported {result['occupied_cells']:,} exact native voxels to {args.output}")


if __name__ == "__main__":
    main()
