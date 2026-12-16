"""Compile the Merdith et al. v1.2.3 continent-shapes model for the browser."""

import argparse
from array import array
from hashlib import md5, sha256
import json
from math import cos, degrees, isfinite, radians, sin
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import pygplates as pg


MODEL_URL = "https://doi.org/10.5281/zenodo.13382092"
PAPER_URL = "https://doi.org/10.1016/j.earscirev.2020.103477"
EXPECTED_MD5 = "f8855389b49af837be72050d57527f7a"
YOUNGER = 540
OLDER = 720
MAX_ARC = radians(1)
ROTATIONS = "Rotations/1000_0_rotfile_Merdith_etal.rot"
CONTINENTS = "Continents/shapes_continents.gpml"
CRATONS = "Cratons/cratons_Merdith_etal.gpml"


def sample_times(rotation_text):
    """Resolve the model every 0.5 Ma and at each explicit source rotation knot."""
    ages = {half / 2 for half in range(2 * YOUNGER, 2 * OLDER + 1)}
    for line in rotation_text.splitlines():
        fields = line.split("!", 1)[0].split()
        if len(fields) >= 6 and fields[0].isdigit() and int(fields[0]) != 999:
            age = float(fields[1])
            if YOUNGER <= age <= OLDER:
                ages.add(age)
    return sorted(ages)


def ring_values(arcs):
    values = array("f")
    vertices = 0
    for arc in arcs:
        points = arc.to_uniform_points(MAX_ARC)
        for point_index, point in enumerate(points):
            if point_index > 0 and point == arc.get_end_point():
                continue
            values.extend(point.to_xyz())
        vertices += 1
    return values, vertices


def collect_shapes(collection):
    coordinates = array("f")
    features = []
    native_vertices = 0
    for feature in collection:
        older, younger = feature.get_valid_time()
        if older < YOUNGER or younger > OLDER:
            continue
        for geometry in feature.get_geometries():
            if not isinstance(geometry, pg.PolygonOnSphere):
                raise ValueError(f"Expected a spherical polygon: {feature.get_name()}")
            rings = [geometry.get_exterior_ring_segments()]
            rings.extend(
                geometry.get_interior_ring_segments(index)
                for index in range(geometry.get_number_of_interior_rings())
            )
            offsets = []
            for ring in rings:
                values, original = ring_values(ring)
                offsets.append([len(coordinates) // 3, len(values) // 3])
                coordinates.extend(values)
                native_vertices += original
            features.append({
                "name": feature.get_name(),
                "plate": feature.get_reconstruction_plate_id(),
                "older": min(OLDER, older) if isfinite(older) else OLDER,
                "younger": max(YOUNGER, younger) if isfinite(younger) else YOUNGER,
                "rings": offsets,
            })
    return coordinates, features, native_vertices


def finite_quaternion(rotation):
    pole, angle = rotation.get_euler_pole_and_angle()
    factor = sin(angle / 2)
    return [*[coord * factor for coord in pole.to_xyz()], cos(angle / 2)]


def compile_rotations(model, plates, ages):
    rotations = array("f")
    max_midpoint_error = 0
    tested = 0
    for plate, intervals in plates.items():
        source = [model.get_rotation(age, plate, anchor_plate_id=0) for age in ages]
        for rotation in source:
            rotations.extend(finite_quaternion(rotation))
        for left, right, a, b in zip(ages, ages[1:], source, source[1:]):
            midpoint = (left + right) / 2
            if not any(younger <= midpoint <= older for younger, older in intervals):
                continue
            approximate = pg.FiniteRotation.interpolate(a, b, left, right, midpoint)
            exact = model.get_rotation(midpoint, plate, anchor_plate_id=0)
            _, delta = (approximate.get_inverse() * exact).get_euler_pole_and_angle()
            difference = abs((degrees(delta) + 180) % 360 - 180)
            max_midpoint_error = max(max_midpoint_error, difference)
            tested += 1
    return rotations, max_midpoint_error, tested


def little_endian(values):
    if values.itemsize != 4:
        raise ValueError("Expected IEEE 754 binary32")
    if sys.byteorder != "little":
        values.byteswap()
    return values.tobytes()


def build(archive_path, output, shapes_file=CONTINENTS):
    archive_checksum = md5(archive_path.read_bytes()).hexdigest()
    if archive_checksum != EXPECTED_MD5:
        raise ValueError("Archive checksum differs from the Zenodo v1.2.3 release")
    with TemporaryDirectory() as temporary, ZipFile(archive_path) as archive:
        root = Path(temporary)
        for member in (ROTATIONS, shapes_file):
            path = root / member
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(archive.read(member))
        ages = sample_times((root / ROTATIONS).read_text())
        shapes = pg.FeatureCollection(str(root / shapes_file))
        model = pg.RotationModel(str(root / ROTATIONS))
        coordinates, features, native_vertices = collect_shapes(shapes)
        plates = {plate: [] for plate in sorted({feature["plate"] for feature in features})}
        for feature in features:
            plates[feature["plate"]].append((feature["younger"], feature["older"]))
        rotations, max_midpoint_error, tested_midpoints = compile_rotations(model, plates, ages)
        polygon_audit = {}
        for age in (540, 575, 600, 640, 650, 690, 717, 720):
            direct = []
            pg.reconstruct(shapes, model, direct, age)
            active = [item for item in features if item["younger"] <= age <= item["older"]]
            if len(direct) != len(active):
                raise ValueError(f"Active feature count differs from direct reconstruction at {age} Ma")
            polygon_audit[age] = len(direct)
    packed_data = little_endian(coordinates) + little_endian(rotations)
    output.mkdir(parents=True, exist_ok=True)
    (output / "geometry.bin").write_bytes(packed_data)
    metadata = {
        "dataset": MODEL_URL,
        "paper": PAPER_URL,
        "license": {"id": "CC-BY-4.0", "url": "https://creativecommons.org/licenses/by/4.0/"},
        "archiveMd5": archive_checksum,
        "rotationFile": ROTATIONS,
        "continentalShapesFile": shapes_file,
        "anchorPlateId": 0,
        "referenceFrame": "Paleomagnetic reference frame",
        "sourceVertexCount": native_vertices,
        "renderVertexCount": len(coordinates) // 3,
        "rotationOffset": len(coordinates),
        "agesMa": ages,
        "plateIds": list(plates),
        "features": features,
        "binary": {"encoding": "little-endian IEEE 754 binary32", "sha256": sha256(packed_data).hexdigest()},
        "validation": {
            "polygonCountsAgainstPyGPlates": polygon_audit,
            "testedActiveRotationMidpoints": tested_midpoints,
            "maxActiveSampledMidpointRotationDifferenceDegrees": max_midpoint_error,
            "runtime": f"pyGPlates {pg.__version__}",
        },
    }
    (output / "manifest.json").write_text(json.dumps(metadata, separators=(",", ":"), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    default_output = Path(__file__).resolve().parents[1] / "data/paleomap/deep-continents"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Merdith_etal_2021_ESR_v1.2.3.zip from " + MODEL_URL)
    parser.add_argument("--output", type=Path, default=default_output)
    parser.add_argument("--cratons", action="store_true", help="Compile the original craton polygons")
    arguments = parser.parse_args()
    output = arguments.output
    if arguments.cratons and output == default_output:
        output = output.with_name("deep-cratons")
    build(arguments.archive, output, CRATONS if arguments.cratons else CONTINENTS)
