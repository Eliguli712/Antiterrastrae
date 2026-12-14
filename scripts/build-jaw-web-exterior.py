"""Pack the audited exterior axes for the Figure 8 viewer's datum calibration."""

import argparse
import gzip
from hashlib import file_digest
import json
from pathlib import Path
import struct
from xml.etree.ElementTree import iterparse
from zipfile import ZipFile

import numpy as np


def sha256(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def mesh_arrays(package, counts):
    points = np.empty((counts["vertices"], 3), dtype=np.float64)
    faces = np.empty((counts["faces"], 3), dtype="<u4")
    namespace = "{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}"
    bindings = {
        namespace + "vertex": (points, ("x", "y", "z"), float),
        namespace + "triangle": (faces, ("v1", "v2", "v3"), int),
    }
    rows = dict.fromkeys(bindings, 0)
    iter_stack = []
    with package.open("3D/3dmodel.model") as source:
        for event, element in iterparse(source, events=("start", "end")):
            if event == "start":
                iter_stack.append(element)
                continue
            iter_stack.pop()
            if element.tag in bindings:
                target, names, parse = bindings[element.tag]
                row = rows[element.tag]
                target[row] = [parse(element.attrib[name]) for name in names]
                rows[element.tag] = row + 1
            if iter_stack:
                iter_stack[-1].remove(element)
    if [len(points), len(faces)] != list(rows.values()) or faces.max() >= len(points):
        raise ValueError("3MF mesh counts and index bounds disagree with the audit")
    return points, faces


def build(package_path, registration_path, output):
    with ZipFile(package_path) as package:
        audit = json.loads(package.read("Metadata/provenance.json"))
        points, faces = mesh_arrays(package, audit["geometry_audit"])
    original = audit["unscaled_filled_source_provenance"]
    affine = original["baked_affine_source"]
    data = np.load(registration_path)
    scanner_mm = (points / audit["uniform_scale"] - affine["T"]) @ np.linalg.inv(affine["R"]).T
    local_m = (scanner_mm / 1000 - data["tooth_root_centre_m"]) @ data["reference_rotation"].T
    minimum, maximum = local_m.min(0), local_m.max(0)
    # The pack aligns the axes only. The viewer reconciles the crop datum to
    # the published FE scanner frame before placing the tooth at Figure 8.
    step = (maximum - minimum) / 65535
    encoded = np.rint((local_m - minimum) / step).astype("<u2")
    browser_points = (minimum + encoded * step).astype(np.float32)
    error = np.linalg.norm(browser_points - local_m, axis=1)
    assert np.isfinite(local_m).all() and np.all(step > 0)
    assert 50 < (scanner_mm.max(0) - scanner_mm.min(0))[2] < 54
    assert error.max() < 1e-6
    # Quantization must not collapse or invert faces.
    for start in range(0, len(faces), 100_000):
        index = faces[start:start + 100_000]
        original_face = local_m[index]
        stored_face = encoded[index] * step
        source_normal = np.cross(original_face[:, 1] - original_face[:, 0], original_face[:, 2] - original_face[:, 0])
        codec_normal = np.cross(stored_face[:, 1] - stored_face[:, 0], stored_face[:, 2] - stored_face[:, 0])
        if np.any(np.einsum("ij,ij->i", source_normal, codec_normal) <= 0):
            raise ValueError("Web encoding collapsed or inverted a face")

    output.mkdir(parents=True, exist_ok=True)
    binary = output / "megalodon-exterior.mtx.gz"
    header = struct.pack("<4sII6d", b"MTX1", len(points), len(faces), *minimum, *step)
    # The JS reader uses 32-bit indices at a four-byte-aligned offset.
    padding = bytes((-len(header) - encoded.nbytes) % 4)
    with binary.open("wb") as stream, gzip.GzipFile(fileobj=stream, mode="wb", filename="", mtime=0) as payload:
        payload.write(header)
        payload.write(memoryview(encoded).cast("B"))
        payload.write(padding)
        payload.write(memoryview(faces).cast("B"))
    bytes_decoded = len(header) + encoded.nbytes + len(padding) + faces.nbytes
    assert max(binary.stat().st_size, bytes_decoded) < 200_000_000
    output.joinpath("megalodon-exterior.json").write_text(json.dumps({
        "url": "./" + binary.name,
        "sha256": sha256(binary),
        "bytes": binary.stat().st_size,
        "decodedBytes": bytes_decoded,
        "vertices": len(points),
        "triangles": len(faces),
        "codecMaxErrorMm": float(error.max() * 1000),
        "codecP99ErrorMm": float(np.quantile(error, .99) * 1000),
        "sourceTransferP95Mm": original["colour_provenance"]["p95_transfer_distance_native_mm"],
        "sourceTransferMaxMm": original["colour_provenance"]["max_transfer_distance_native_mm"],
        "sourceSha256": sha256(package_path),
        "registrationSha256": sha256(registration_path),
        "registrationFit": {
            "projectedFootprintSamples": len(data["projected_points_m"]),
            "areaWeightedRmsGapMm": float(1000 * np.sqrt(np.average(
                data["bridge_distances_m"] ** 2, weights=data["root_face_area_m2"],
            ))),
            "largestGapMm": float(1000 * data["bridge_distances_m"].max()),
        },
        "frame": "Figure 8 axes and calibrated scanner scale. The packed CT crop uses a separate origin; the viewer applies the independently fitted translation before registration.",
        "datumCalibration": "../../great-white-jaw-seats.js",
        "source": "CT-derived closed exterior from two measured thin-axis heights. The 18 µm scan and the 36 µm generating grid are unchanged.",
    }, indent=2) + "\n")
    print(binary, binary.stat().st_size, bytes_decoded, float(error.max() * 1000), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_3mf", type=Path)
    parser.add_argument("figure8_registration", type=Path)
    parser.add_argument("output", type=Path)
    arguments = parser.parse_args()
    build(arguments.source_3mf, arguments.figure8_registration, arguments.output)
