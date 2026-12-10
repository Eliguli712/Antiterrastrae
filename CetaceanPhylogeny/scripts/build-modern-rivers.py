#!/usr/bin/env python3
"""Build the present-day river layer from Natural Earth. Requires pyshp."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import shapefile


NAME = "ne_50m_rivers_lake_centerlines"
SOURCE_URL = "https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-rivers-lake-centerlines/"
ARCHIVE_URL = f"https://naturalearth.s3.amazonaws.com/50m_physical/{NAME}.zip"
LICENSE_URL = "https://www.naturalearthdata.com/about/terms-of-use/"
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "paleomap" / "modern-rivers.json"


def main():
    with urlopen(ARCHIVE_URL, timeout=30) as response:
        archive = response.read()
    with ZipFile(BytesIO(archive)) as package:
        version = package.read(NAME + ".VERSION.txt").decode().strip()
        projection = package.read(NAME + ".prj").decode()
        if version != "5.0.0" or "WGS_1984" not in projection:
            raise ValueError(f"Unexpected source version or coordinate system: {version}")
        reader = shapefile.Reader(
            shp=BytesIO(package.read(NAME + ".shp")),
            dbf=BytesIO(package.read(NAME + ".dbf")),
        )
        features = []
        missing_geometries = []
        for item in reader.iterShapeRecords():
            if item.record["featurecla"] != "River":
                continue
            name = item.record["name_en"] or item.record["name"]
            if item.shape.shapeType == shapefile.NULL:
                missing_geometries.append(name)
                continue
            geometry = item.shape.__geo_interface__
            paths = geometry["coordinates"]
            if geometry["type"] == "LineString":
                paths = [paths]
            features.append({
                "rank": item.record["scalerank"],
                "name": name,
                "paths": [[[round(lon, 3), round(lat, 3)] for lon, lat in path] for path in paths],
            })
    features.sort(key=lambda feature: feature["rank"])
    if len(features) != 360:
        raise ValueError(f"Unexpected feature count: {len(features)}")
    dataset = {
        "source": "Natural Earth 1:50m Rivers and Lake Centerlines",
        "version": version,
        "sourceUrl": SOURCE_URL,
        "archiveUrl": ARCHIVE_URL,
        "archiveSha256": sha256(archive).hexdigest(),
        "license": "Public domain",
        "licenseUrl": LICENSE_URL,
        "coordinateReferenceSystem": "EPSG:4326",
        "coordinatePrecisionDegrees": 0.001,
        "ageMa": 0,
        "featureClass": "River",
        "sourceRecordsWithoutGeometry": missing_geometries,
        "features": features,
    }
    OUTPUT.write_text(json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(features)} river features, {OUTPUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
