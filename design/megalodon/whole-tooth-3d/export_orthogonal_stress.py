#!/usr/bin/env python3
"""Transpose verified native q8 stress slabs into bounded X and Y cut tiles."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import gzip
import hashlib
from itertools import chain
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import zlib

import numpy as np


SOURCE_ENCODING = "uint8-turbo-log-mpa-zyx-gzip"
CUT_ENCODING = "uint8-turbo-log-mpa-orthogonal-z-index-width-gzip"
MAX_TILE_BYTES = 16 * 1024 * 1024
DISK_RESERVE = 512 * 1024 * 1024


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2) + "\n")


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def source_slabs(source, manifest):
    nz, ny, nx = manifest["shape_zyx"]
    position = occupied = 0
    for item in manifest["slabs"]:
        start, stop = item["z_start"], item["z_stop"]
        if (start != position or not start < stop <= nz
                or item["raw_bytes"] != (stop - start) * ny * nx):
            raise ValueError(f"Invalid source Z range {start}:{stop}")
        expect_path = f"slabs/stress-{start:04d}.u8.gz"
        if item["path"] != expect_path:
            raise ValueError(f"Unexpected source path for Z={start}")
        compressed = (source / expect_path).read_bytes()
        if len(compressed) != item["bytes"] or sha256(compressed) != item["sha256"]:
            raise ValueError(f"Source size or digest changed at Z={start}")
        raw = gzip.decompress(compressed)
        if len(raw) != item["raw_bytes"]:
            raise ValueError(f"Decoded size changed at Z={start}")
        slab = np.frombuffer(raw, dtype=np.uint8).reshape((stop - start, ny, nx))
        voxels = int(np.count_nonzero(slab))
        if voxels != item["occupied_voxels"]:
            raise ValueError(f"Occupied source count changed at Z={start}")
        position = stop
        occupied += voxels
        yield start, slab
    if position != nz or occupied != manifest["occupied_voxels"]:
        raise ValueError("Source Z slabs do not contain the full accepted volume")


class Tile:
    def __init__(self, axis, start, stop, width, height, stage, level, stack):
        self.axis = axis
        self.start = start
        self.stop = stop
        self.path = f"{axis}/stress-{start:04d}.u8.gz"
        self.target = stage / self.path
        self.file = stack.enter_context(self.target.open("xb"))
        self.compressor = zlib.compressobj(level, zlib.DEFLATED, wbits=31)
        self.raw_bytes = (stop - start) * width * height
        self.occupied = 0
        self.digest = hashlib.sha256()
        self.bytes = 0

    def append(self, xyz_slab):
        # Source order is ZYX. The cut tile order is (Z, local cut index, U).
        if self.axis == "x":
            view = xyz_slab[:, :, self.start:self.stop].transpose(0, 2, 1)
        else:
            view = xyz_slab[:, self.start:self.stop, :]
        chunk = np.ascontiguousarray(view)
        self.occupied += int(np.count_nonzero(chunk))
        self.write(self.compressor.compress(memoryview(chunk).cast("B")))

    def write(self, data):
        self.file.write(data)
        self.digest.update(data)
        self.bytes += len(data)

    def finish(self):
        self.write(self.compressor.flush())
        self.file.close()
        return {
            "start": self.start, "stop": self.stop, "path": self.path,
            "bytes": self.bytes, "raw_bytes": self.raw_bytes,
            "sha256": self.digest.hexdigest(), "occupied_voxels": self.occupied,
        }


def rebuild_source_digest(stage, axes, shape, slabs, source_digest, occupied):
    """Read tiles back and independently rebuild the original ZYX byte sequence."""
    nz, ny, nx = shape
    verified = {}
    for axis, config in axes.items():
        tiles = config["tiles"]
        counts = [0] * len(tiles)
        rebuilt_digest = hashlib.sha256()
        rebuilt_voxels = 0
        for tile in tiles:
            with (stage / tile["path"]).open("rb") as asset:
                if hashlib.file_digest(asset, "sha256").hexdigest() != tile["sha256"]:
                    raise ValueError(f"Compressed cut digest changed for {tile['path']}")
            if (stage / tile["path"]).stat().st_size != tile["bytes"]:
                raise ValueError(f"Compressed cut size changed for {tile['path']}")
        with ExitStack() as readers:
            streams = [readers.enter_context(gzip.open(stage / t["path"], "rb")) for t in tiles]
            for slab_index, (depth, expected_hash) in enumerate(slabs):
                rebuilt = np.empty((depth, ny, nx), dtype=np.uint8)
                for i, (tile, stream) in enumerate(zip(tiles, streams)):
                    width = config["width"]
                    n = tile["stop"] - tile["start"]
                    decoded = np.frombuffer(stream.read(depth * n * width), dtype=np.uint8)
                    chunk = decoded.reshape(depth, n, width)
                    counts[i] += int(np.count_nonzero(chunk))
                    for j, index in enumerate(range(tile["start"], tile["stop"])):
                        if axis == "x":
                            rebuilt[:, :, index] = chunk[:, j, :]
                        else:
                            rebuilt[:, index, :] = chunk[:, j, :]
                if sha256(rebuilt) != expected_hash:
                    raise ValueError(f"{axis.upper()} cut readback changed Z slab {slab_index}")
                rebuilt_digest.update(rebuilt)
                rebuilt_voxels += int(np.count_nonzero(rebuilt))
            if any(stream.read(1) for stream in streams):
                raise ValueError(f"{axis.upper()} cut tiles contain trailing samples")
        if (sum(counts) != occupied or rebuilt_voxels != occupied
                or counts != [t["occupied_voxels"] for t in tiles]
                or rebuilt_digest.hexdigest() != source_digest):
            raise ValueError(f"{axis.upper()} cut readback changed accepted source totals")
        verified[axis] = {
            "source_order_sha256": rebuilt_digest.hexdigest(), "occupied_voxels": rebuilt_voxels,
            "lattice_samples": nz * ny * nx, "bytes": sum(t["bytes"] for t in tiles),
            "tiles": len(tiles), "max_tile_raw_bytes": max(t["raw_bytes"] for t in tiles),
            "max_tile_bytes": max(t["bytes"] for t in tiles),
        }
        print(f"Verified {axis.upper()} by rebuilding every source byte", flush=True)
    return verified


def export(source, output, x_tile_depth, y_tile_depth, workers, level, audit_path):
    source_bytes = (source / "manifest.json").read_bytes()
    original = json.loads(source_bytes)
    shape = original["shape_zyx"]
    nz, ny, nx = shape
    occupied = original["occupied_voxels"]
    if (original["schema"] != 1 or original["encoding"] != SOURCE_ENCODING
            or original["range_MPa"] != [0.5, 500] or any(n <= 0 for n in shape)):
        raise ValueError("Need the accepted native q8 Z slabs")
    if output.exists() or audit_path.exists():
        raise FileExistsError("Choose new output and audit paths")
    configs = {"x": (nx, ny, x_tile_depth), "y": (ny, nx, y_tile_depth)}
    for _, width, tile_depth in configs.values():
        if tile_depth < 1 or nz * width * tile_depth > MAX_TILE_BYTES:
            raise ValueError("A cut tile must fit the browser's 16 MiB decode budget")
    if shutil.disk_usage(output.parent).free < DISK_RESERVE:
        raise OSError("Insufficient free disk space for the cut tiles")
    with TemporaryDirectory(dir=output.parent, prefix=".stress-cuts-") as scratch:
        stage = Path(scratch) / "verified"
        stage.mkdir()
        with ExitStack() as writers, ThreadPoolExecutor(max_workers=workers) as pool:
            axes = {}
            streams = {}
            for axis, (length, width, tile_depth) in configs.items():
                (stage / axis).mkdir()
                streams[axis] = [
                    Tile(axis, begin, min(begin + tile_depth, length), width, nz, stage, level, writers)
                    for begin in range(0, length, tile_depth)
                ]
                axes[axis] = {"tile_depth": tile_depth, "width": width, "height": nz}
            all_tiles = list(chain.from_iterable(streams.values()))
            expected_slabs = []
            field_digest = hashlib.sha256()
            for i, (start, slab) in enumerate(source_slabs(source, original)):
                expected_slabs.append((len(slab), sha256(slab)))
                field_digest.update(slab)
                for _ in pool.map(lambda tile: tile.append(slab), all_tiles):
                    pass
                if i % 16 == 0:
                    print(f"Derived both cut orientations through Z={start + len(slab) - 1}", flush=True)
                    if shutil.disk_usage(stage).free < DISK_RESERVE:
                        raise OSError("Stopping cut export to preserve free disk space")
            for axis, axis_tiles in streams.items():
                axes[axis]["tiles"] = [tile.finish() for tile in axis_tiles]
        native_digest = field_digest.hexdigest()
        verified = rebuild_source_digest(stage, axes, shape, expected_slabs, native_digest, occupied)
        manifest = {
            "schema": 1, "encoding": CUT_ENCODING, "shape_zyx": shape,
            "source_job": original["source_job"], "pitch_mm": original["pitch_mm"],
            "range_MPa": original["range_MPa"], "occupied_voxels": occupied,
            "source_manifest_sha256": sha256(source_bytes), "source_order_sha256": native_digest,
            "axes": axes,
        }
        write_json(stage / "manifest.json", manifest)
        audit = {"manifest_sha256": sha256((stage / "manifest.json").read_bytes()),
                 "source_job": original["source_job"], "source_lattice_sha256": native_digest,
                 "axes": verified}
        stage.rename(output)
    write_json(audit_path, audit)
    return audit


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--audit", required=True, type=Path)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--level", type=int, choices=range(1, 10), default=3)
    parser.add_argument("--x-tile-depth", type=int, default=2)
    parser.add_argument("--y-tile-depth", type=int, default=4)
    args = parser.parse_args()
    result = export(args.source, args.output, args.x_tile_depth, args.y_tile_depth,
                    args.workers, args.level, args.audit)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
