"""Package EarthByte source polygons and rotations without removing vertices."""
import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
from math import cos, isfinite, sin
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import pygplates as pg

BASE = "https://www.earthbyte.org/webdav/ftp/earthbyte/GPlates/GPlates2.3_GeoData/Individual/"
LAYERS = {
    "whittaker": {
        "file": "Whittaker_etal_2015_LIPs.gpmlz",
        "paper": "https://doi.org/10.1038/ngeo2437",
        "maximumFirstAppearanceMa": 70,
    },
    "johansson": {
        "file": "Johansson_etal_2018_VolcanicProvinces_v2.gpmlz",
        "paper": "https://doi.org/10.1029/2017GL076691",
        "maximumFirstAppearanceMa": 67,
    },
}
MAX_AGE = 70


def encode(value, file):
    with gzip.GzipFile(filename="", mode="wb", fileobj=file.open("wb"), mtime=0, compresslevel=9) as out:
        out.write(json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode())


def get_member(archive, name):
    return next(member for member in archive.namelist() if member.endswith("/" + name))


def coordinate(vertex):
    lat, lon = vertex.to_lat_lon()
    return [lon, lat]


def ring(points):
    coordinates = [coordinate(vertex) for vertex in points]
    return coordinates if coordinates[0] == coordinates[-1] else coordinates + [coordinates[0]]


def read_features(path, layer, limit):
    features = []
    for source in pg.FeatureCollection(str(path)):
        older, younger = source.get_valid_time()
        if not isfinite(older) or older < 0 or older > limit:
            continue
        geometries = list(source.get_geometries())
        if not geometries:
            continue
        polygons = []
        for geometry in geometries:
            assert isinstance(geometry, pg.PolygonOnSphere)
            polygons.append([ring(geometry.get_exterior_ring_points()), *[
                ring(geometry.get_interior_ring_points(i))
                for i in range(geometry.get_number_of_interior_rings())
            ]])
        features.append({
            "type": "Feature",
            "id": source.get_feature_id().get_string(),
            "geometry": {"type": "MultiPolygon", "coordinates": polygons},
            "properties": {
                "source": layer, "sourceName": source.get_name(), "reconstructionPlateId": source.get_reconstruction_plate_id(),
                "featureValidTimeMa": [older, younger if isfinite(younger) else None],
                "sourceDescription": source.get_description(),
                "nativeVertexCount": sum(
                    len(g.get_exterior_ring_points()) + sum(
                        len(g.get_interior_ring_points(i)) for i in range(g.get_number_of_interior_rings())
                    ) for g in geometries
                ),
            },
        })
    return features


def rotation_knots(file):
    ages = {half / 2 for half in range(2 * MAX_AGE + 1)}
    for row in file.read_text().splitlines():
        tokens = row.split("!", 1)[0].split()
        if len(tokens) != 6:
            continue
        try:
            plate, age = int(tokens[0]), float(tokens[1])
        except ValueError:
            continue
        if plate != 999 and 0 <= age <= MAX_AGE:
            ages.add(age)
    return sorted(ages)


def quaternion(rotation):
    if rotation is None:
        return None
    pole, angle = rotation.get_euler_pole_and_angle()
    return [*[component * sin(angle / 2) for component in pole.to_xyz()], cos(angle / 2)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("features", type=Path)
    parser.add_argument("rotations", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    all_plates = set()
    tracks = {}
    feature_digest = sha256(args.features.read_bytes()).hexdigest()
    with TemporaryDirectory() as tmp, ZipFile(args.features) as features, ZipFile(args.rotations) as rotations:
        for layer, source in LAYERS.items():
            path = Path(features.extract(get_member(features, source["file"]), tmp))
            rows = read_features(path, layer, source["maximumFirstAppearanceMa"])
            all_plates.update(feature["properties"]["reconstructionPlateId"] for feature in rows)
            stats = {
                "featureCount": len(rows),
                "nativeVertexCount": sum(f["properties"]["nativeVertexCount"] for f in rows),
                "uniqueNames": len(Counter(f["properties"]["sourceName"] for f in rows)),
            }
            encode({"type":"FeatureCollection", "source":{**source, "archive":BASE + "IgneousProvinces.zip",
                    "archiveSHA256":feature_digest}, "stats":stats, "features":rows},
                   args.output / (layer + ".geojson.gz"))
            print(layer, stats)
        file = next(member for member in rotations.namelist() if member.endswith(".rot"))
        rotation_file = Path(rotations.extract(file, tmp))
        ages = rotation_knots(rotation_file)
        model = pg.RotationModel(str(rotation_file))
        for plate in sorted(all_plates):
            tracks[plate] = [quaternion(model.get_rotation(age, plate, use_identity_for_missing_plate_ids=False))
                             for age in ages]
    encode({
        "agesMa":ages, "tracks":tracks, "anchorPlate":0,
        "rotationModel":"Muller2019-Young2019-Cao2020_CombinedRotations",
        "source":BASE + "Rotations.zip", "sourceArchiveSHA256":sha256(args.rotations.read_bytes()).hexdigest(),
    }, args.output / "rotations.json.gz")
    print("source archive SHA256", feature_digest)
    print(len(tracks), "plates at", len(ages), "source or half-Ma times")


if __name__ == "__main__":
    main()
