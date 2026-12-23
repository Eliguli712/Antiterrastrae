#!/usr/bin/env python3
"""Publish one display color index per occupied native HEX8 element.

The scalar field is read directly from the accepted ParOSol HDF5. The browser
encoding quantizes log10 stress to the gallery's 255 material colors while
reserving zero for void. The original floating-point values stay on Torch.
"""

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
from itertools import product
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

import h5py
import numpy as np


BLOCK = 1_048_576
SHAPE = (2886, 1903, 746)
ELEMENTS, NODES = 967_429_317, 982_551_883
PITCH_MM = 0.018
DISPLAY_MPA = (0.5, 500.0)
JOB = 27659146
STATUS = "native_parosol_saved_field_verified"


def chunks(size):
    for start in range(0, size, BLOCK):
        yield slice(start, min(start + BLOCK, size))


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def write_gzip(root, relative, array):
    path = root / relative
    partial = path.with_name(path.name + ".partial")
    with partial.open("xb") as file:
        with gzip.GzipFile(filename="", fileobj=file, mode="wb", compresslevel=5, mtime=0) as archive:
            archive.write(memoryview(np.ascontiguousarray(array)).cast("B"))
    partial.rename(path)
    return {"path": relative, "bytes": path.stat().st_size,
            "raw_bytes": array.nbytes, "sha256": digest(path)}


def check_inputs(hdf, summary, fixture):
    image = hdf["Image_Data/Image"]
    pitch = float(hdf["Image_Data/Voxelsize"][()])
    coordinates = hdf["Mesh/Coordinates"]
    elements = hdf["Mesh/Elements"]
    stress = hdf["Solution/VonMises"]
    if summary["status"] != STATUS:
        raise ValueError("Need an accepted native ParOSol stress summary")
    if not fixture and (image.shape != SHAPE or pitch != PITCH_MM
                        or (summary["elements"], summary["nodes"]) != (ELEMENTS, NODES)):
        raise ValueError("Inputs do not describe the accepted whole-tooth grid")
    if (not math.isfinite(pitch) or pitch <= 0 or len(image.shape) != 3
            or elements.shape != (summary["elements"], 8)
            or coordinates.shape != (summary["nodes"], 3)
            or stress.shape not in ((len(elements),), (len(elements), 1))
            or elements.dtype.kind not in "iu"
            or min(image.shape) < 1):
        raise ValueError("Unexpected native image or saved HEX8 field layout")
    if math.prod(n + 1 for n in image.shape) > 2**32:
        raise ValueError("Native node grid exceeds the packed index range")
    return image, pitch, coordinates, elements, stress


def index_nodes(coordinates, node_shape, pitch):
    keys = np.empty(len(coordinates), dtype=np.uint32)
    for i, window in enumerate(chunks(len(keys))):
        xyz = np.asarray(coordinates[window], dtype=np.float64)
        zyx = np.rint(xyz[:, ::-1] / pitch).astype(np.int64)
        if not np.allclose(xyz[:, ::-1], zyx * pitch, atol=6e-6, rtol=0):
            raise ValueError(f"Node is outside the native pitch lattice in {window}")
        keys[window] = np.ravel_multi_index(zyx.T, node_shape)
        if i % 128 == 0:
            print(f"Indexed solver corners through row {window.stop:,}", flush=True)
    return keys


def color_indices(values):
    lower, upper = DISPLAY_MPA
    clipped = np.clip(values, lower, upper)
    fraction = np.log10(clipped / lower) / math.log10(upper / lower)
    return 1 + np.floor(254 * fraction + 0.5).astype(np.uint8)


def map_solved_field(elements, stress, node_shape, keys, field):
    step_y = node_shape[2]
    step_z = node_shape[1] * step_y
    expected = np.array([z * step_z + y * step_y + x for z, y, x in product(range(2), repeat=3)])
    maximum = 0.
    for i, window in enumerate(chunks(len(elements))):
        connectivity = elements[window]
        if connectivity.min() < 0 or connectivity.max() >= len(keys):
            raise ValueError(f"HEX8 corner index out of range in {window}")
        corners = keys[connectivity]
        lower = corners.min(axis=1)
        z, y, x = np.unravel_index(lower, node_shape)
        if np.any(z >= field.shape[0]) or np.any(y >= field.shape[1]) or np.any(x >= field.shape[2]):
            raise ValueError(f"HEX8 lower corner is outside the native cell grid in {window}")
        corners -= lower[:, None]
        corners.sort(axis=1)
        if not np.all(corners == expected):
            raise ValueError(f"HEX8 cell does not have its native eight-corner connectivity in {window}")
        values = np.asarray(stress[window], dtype=np.float64).ravel()
        if not np.isfinite(values).all() or np.any(values < 0):
            raise ValueError(f"Nonfinite or negative saved von Mises stress in {window}")
        field[z, y, x] = color_indices(values)
        maximum = max(maximum, float(values.max()))
        if i % 64 == 0:
            print(f"Mapped solver stresses through element {window.stop:,}", flush=True)
    field.flush()
    return maximum


def write_slabs(image, field, destination, depth, workers):
    nz = field.shape[0]

    def verify_and_write(first):
        stop = min(first + depth, nz)
        material = np.asarray(image[first:stop]) > 0
        slab = field[first:stop]
        if not np.array_equal(slab != 0, material):
            raise ValueError(f"Stress/occupancy mismatch in native z={first}:{stop}")
        stats = write_gzip(destination, f"slabs/stress-{first:04d}.u8.gz", slab)
        stats.update(z_start=first, z_stop=stop, occupied_voxels=int(material.sum()))
        if first % (depth * 24) == 0:
            print(f"Verified and encoded native stress through z={stop - 1}", flush=True)
        return stats

    (destination / "slabs").mkdir()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        return list(pool.map(verify_and_write, range(0, nz, depth)))


def nearest_material(field, point):
    """Return the nearest material cell center with a distance bound on unseen cells."""
    # The center of voxel i is i+0.5, so shift centers onto the integer grid.
    point = point - 0.5
    pivot = np.floor(point).astype(int)
    shape = np.array(field.shape)
    for radius in (1, 2, 4, 8, 16, 32, 64):
        lo = np.maximum(pivot - radius, 0)
        hi = np.minimum(pivot + radius + 1, shape)
        sample = field[tuple(slice(a, b) for a, b in zip(lo, hi))]
        candidates = np.argwhere(sample != 0)
        if not len(candidates):
            continue
        offset = candidates + lo - point
        distance_squared = np.einsum("ij,ij->i", offset, offset)
        closest = int(distance_squared.argmin())
        distance = math.sqrt(distance_squared[closest])
        # The nearest unseen center must cross at least one window side.
        first_unseen = np.minimum(np.where(lo > 0, point - lo + 1, np.inf),
                                  np.where(hi < shape, hi - point, np.inf)).min()
        if distance <= first_unseen:
            return sample[tuple(candidates[closest])], distance
    raise ValueError(f"No nearby native material found for overview point {point}")


def write_overview(geometry_path, field, pitch, destination):
    geometry = json.loads(geometry_path.read_text())
    if tuple(geometry["cell_shape_zyx"]) != field.shape or geometry["pitch_mm"] != pitch:
        raise ValueError("Overview geometry does not use the native solver frame")
    surface = geometry["surface"]
    vertices = np.frombuffer(base64.b64decode(surface["vertices"]), dtype="<f4").reshape(-1, 3)
    triangles = np.frombuffer(base64.b64decode(surface["indices"]), dtype="<u4").reshape(-1, 3)
    if (len(vertices) != surface["vertex_count"] or len(triangles) != surface["triangle_count"]
            or not len(triangles) or int(triangles.max()) >= len(vertices) or not np.isfinite(vertices).all()):
        raise ValueError("Invalid overview mesh arrays")
    centers = np.mean(vertices[triangles], axis=1, dtype=np.float64)[:, ::-1] / pitch
    colors = np.empty(len(centers), dtype=np.uint8)
    maximum = 0.
    for i, center in enumerate(centers):
        colors[i], distance = nearest_material(field, center)
        maximum = max(maximum, distance)
    entry = write_gzip(destination, "overview-u8.bin.gz", colors)
    return {**entry, "triangles": len(colors), "geometry_sha256": digest(geometry_path),
            "nearest_max_distance_mm": maximum * pitch,
            "sampling": "Solved palette index of the nearest occupied native cell center to each overview triangle centroid."}


def export(args):
    summary = json.loads(args.summary.read_text())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.output.exists():
        raise FileExistsError(args.output)
    with TemporaryDirectory(prefix="voxel-stress-", dir=args.scratch_dir) as scratch, \
            TemporaryDirectory(prefix=".voxel-publish-", dir=args.output.parent) as stage, \
            h5py.File(args.solved, "r") as hdf:
        destination = Path(stage) / "field"
        destination.mkdir()
        image, pitch, coordinates, elements, stress = check_inputs(hdf, summary, args.fixture)
        node_shape = tuple(n + 1 for n in image.shape)
        keys = index_nodes(coordinates, node_shape, pitch)
        field = np.memmap(Path(scratch) / "colors.u8", mode="w+", dtype=np.uint8, shape=image.shape)
        maximum = map_solved_field(elements, stress, node_shape, keys, field)
        del keys
        if not np.isclose(maximum, summary["max_reported_stress_MPa"], atol=1e-8, rtol=1e-10):
            raise ValueError("The saved-field maximum differs from the accepted summary")
        slabs = write_slabs(image, field, destination, args.slab_depth, args.workers)
        occupied = sum(slab["occupied_voxels"] for slab in slabs)
        # Occupancy equality, element count equality, and valid native cells
        # together prove a bijection. A duplicate would leave a target empty.
        if occupied != len(elements):
            raise ValueError("Native occupancy fails the one-element-per-voxel count")
        manifest = {
            "schema": 1, "encoding": "uint8-turbo-log-mpa-zyx-gzip", "shape_zyx": list(image.shape),
            "slab_depth": args.slab_depth, "range_MPa": list(DISPLAY_MPA), "pitch_mm": pitch,
            "occupied_voxels": occupied, "maximum_stress_MPa": maximum,
            "source_job": None if args.fixture else JOB, "slabs": slabs,
        }
        if args.overview is not None:
            manifest["overview_surface"] = write_overview(args.overview, field, pitch, destination)
        del field
        path = destination / "manifest.json"
        path.write_text(json.dumps(manifest, allow_nan=False, separators=(",", ":")) + "\n")
        sha = digest(path)
        destination.rename(args.output)
    print(json.dumps({"status": "verified", "manifest": str(args.output / "manifest.json"),
                      "manifest_sha256": sha, "occupied_voxels": occupied,
                      "slabs": len(slabs), "gzip_bytes": sum(slab["bytes"] for slab in slabs)}),
          flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("solved", type=Path, help="Accepted whole-production/solved.h5")
    parser.add_argument("summary", type=Path, help="Accepted whole-production/result.json")
    parser.add_argument("output", type=Path, help="New directory for verified viewer files")
    parser.add_argument("--overview", "--overview-geometry", type=Path,
                        help="Registered geometry-overview.json mesh for nearest native triangle colors")
    parser.add_argument("--scratch-dir", type=Path, help="Temporary disk directory with 4.2 GB available")
    parser.add_argument("--slab-depth", default=16, type=int)
    parser.add_argument("--workers", default=4, type=int)
    parser.add_argument("--fixture", action="store_true", help="Permit synthetic HDF5 grids")
    args = parser.parse_args()
    if args.slab_depth < 1 or args.workers < 1:
        parser.error("Slab depth and worker count must be positive")
    export(args)


if __name__ == "__main__":
    main()
