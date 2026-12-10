#!/usr/bin/env python3
"""Build the present-day river layer from Natural Earth. Requires pyshp."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import shapefile


LICENSE_URL = "https://www.naturalearthdata.com/about/terms-of-use/"
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "paleomap"


def build(scale, precision, expected_count, output):
    name = f"ne_{scale}m_rivers_lake_centerlines"
    archive_url = f"https://naturalearth.s3.amazonaws.com/{scale}m_physical/{name}.zip"
    source_url = (f"https://www.naturalearthdata.com/downloads/{scale}m-physical-vectors/"
                  f"{scale}m-rivers-lake-centerlines/")
    with urlopen(archive_url, timeout=30) as response:
        archive = response.read()
    with ZipFile(BytesIO(archive)) as package:
        version = package.read(name + ".VERSION.txt").decode().strip()
        projection = package.read(name + ".prj").decode()
        if version != "5.0.0" or "WGS_1984" not in projection:
            raise ValueError(f"Unexpected source version or coordinate system: {version}")
        reader = shapefile.Reader(
            shp=BytesIO(package.read(name + ".shp")),
            dbf=BytesIO(package.read(name + ".dbf")),
        )
        features = []
        missing_geometries = []
        for item in reader.iterShapeRecords():
            if item.record["featurecla"] != "River":
                continue
            river_name = item.record["name_en"] or item.record["name"]
            if item.shape.shapeType == shapefile.NULL:
                missing_geometries.append(river_name)
                continue
            geometry = item.shape.__geo_interface__
            paths = geometry["coordinates"]
            if geometry["type"] == "LineString":
                paths = [paths]
            features.append({
                "rank": item.record["scalerank"],
                "name": river_name,
                "paths": [[[round(lon, precision), round(lat, precision)] for lon, lat in path] for path in paths],
            })
    features.sort(key=lambda feature: feature["rank"])
    if len(features) != expected_count:
        raise ValueError(f"Unexpected feature count: {len(features)}")
    dataset = {
        "source": f"Natural Earth 1:{scale}m Rivers and Lake Centerlines",
        "version": version,
        "sourceUrl": source_url,
        "archiveUrl": archive_url,
        "archiveSha256": sha256(archive).hexdigest(),
        "license": "Public domain",
        "licenseUrl": LICENSE_URL,
        "coordinateReferenceSystem": "EPSG:4326",
        "coordinatePrecisionDegrees": 10 ** -precision,
        "ageMa": 0,
        "featureClass": "River",
        "sourceRecordsWithoutGeometry": missing_geometries,
        "features": features,
    }
    destination = OUTPUT / output
    destination.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(features)} river features, {destination.stat().st_size} bytes")


if __name__ == "__main__":
    build(50, 3, 360, "modern-rivers.json")
    build(10, 5, 1201, "modern-rivers-10m.json")
