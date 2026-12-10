"""Resolve Merdith GPlates polygons and subduction boundaries at 5 Ma intervals."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from hashlib import md5
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import pygplates as pg

ARCHIVE_MD5 = "f8855389b49af837be72050d57527f7a"
ROTATIONS = "Rotations/1000_0_rotfile_Merdith_etal.rot"
MODEL = "https://doi.org/10.1016/j.earscirev.2020.103477"
DATASET = "https://doi.org/10.5281/zenodo.13382092"


def init(folder):
    global topology_files, rotation
    topology_files = [pg.FeatureCollection(str(path)) for path in folder.glob("Topologies/*.gpml")]
    rotation = pg.RotationModel(str(folder / ROTATIONS))


def coordinate(point):
    latitude, longitude = point.to_lat_lon()
    return [round(longitude, 4), round(latitude, 4)]


def snapshot(age):
    resolved, sections = [], []
    pg.resolve_topologies(topology_files, rotation, resolved, age, sections, anchor_plate_id=0)
    plate_polygons = []
    for plate in resolved:
        polygon = plate.get_resolved_geometry()
        if not isinstance(polygon, pg.PolygonOnSphere):
            continue
        rings = [polygon.get_exterior_ring_points()]
        rings.extend(polygon.get_interior_ring_points(i) for i in range(polygon.get_number_of_interior_rings()))
        feature = plate.get_feature()
        geometry = [[coordinate(point) for point in ring] for ring in rings]
        orientation = 1 if polygon.get_orientation() == pg.PolygonOnSphere.Orientation.counter_clockwise else -1
        plate_polygons.append([feature.get_reconstruction_plate_id(), feature.get_name() or "", orientation, geometry])
    subduction = []
    for section in sections:
        feature = section.get_feature()
        if feature.get_feature_type() != pg.FeatureType.gpml_subduction_zone:
            continue
        polarity = feature.get_enumeration(pg.PropertyName.gpml_subduction_polarity)
        if polarity not in ("Left", "Right"):
            polarity = None
        for segment in section.get_shared_sub_segments():
            geometry = segment.get_resolved_geometry()
            subduction.append([feature.get_name() or "", polarity, [coordinate(p) for p in geometry.get_points()]])
    return {"age": age, "plates": plate_polygons, "subduction": subduction}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    with args.archive.open("rb") as archive:
        if md5(archive.read()).hexdigest() != ARCHIVE_MD5:
            raise ValueError("Unexpected Merdith model archive")
    args.output.mkdir(parents=True, exist_ok=True)
    ages = list(range(0, 691, 5))
    with TemporaryDirectory() as temporary, ZipFile(args.archive) as native:
        root = Path(temporary)
        for name in native.namelist():
            if name == ROTATIONS or (name.startswith("Topologies/") and name.endswith(".gpml")):
                native.extract(name, root)
        with ProcessPoolExecutor(max_workers=5, initializer=init, initargs=(root,)) as pool:
            for frame in pool.map(snapshot, ages):
                (args.output / f"{frame['age']}.json").write_text(
                    json.dumps(frame, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    (args.output / "manifest.json").write_text(json.dumps({
        "model": MODEL, "dataset": DATASET, "license": "https://creativecommons.org/licenses/by/4.0/",
        "agesMa": ages, "anchorPlate": 0, "version": "1.2.3",
    }, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
