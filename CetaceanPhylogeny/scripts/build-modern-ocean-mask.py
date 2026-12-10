#!/usr/bin/env python3
"""Rasterize the public-domain Natural Earth 1:10m ocean polygons.

Requires NumPy, Pillow, pyshp and Shapely 2. The atlas uses this mask to
exclude inland basins from marine pressure and bathymetry shading.
"""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np
from PIL import Image
import shapefile
import shapely
from shapely.geometry import Point, shape


ARCHIVE = "https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_ocean.zip"
OUT = Path(__file__).resolve().parents[1] / "data" / "paleomap"
WIDTH, HEIGHT = 3600, 1800
CASPIAN = (Point(50.5, 41.5), Point(53.5, 41.0))


def pixel(longitude, latitude):
    column = int(((longitude + 180) % 360) * WIDTH / 360)
    row = min(HEIGHT - 1, int((90 - latitude) * HEIGHT / 180))
    return row, column


def main():
    with urlopen(ARCHIVE, timeout=40) as response:
        archive = response.read()
    with ZipFile(BytesIO(archive)) as package:
        version = package.read("ne_10m_ocean.VERSION.txt").decode().strip()
        projection = package.read("ne_10m_ocean.prj").decode()
        if version != "5.1.1" or "WGS_1984" not in projection:
            raise ValueError(f"Unexpected Natural Earth ocean {version} or coordinate reference system")
        reader = shapefile.Reader(
            shp=BytesIO(package.read("ne_10m_ocean.shp")),
            shx=BytesIO(package.read("ne_10m_ocean.shx")),
            dbf=BytesIO(package.read("ne_10m_ocean.dbf")),
        )
        geometries = [shape(geometry.__geo_interface__) for geometry in reader.iterShapes()]
    marine, excluded = [], 0
    for geometry in geometries:
        for part in shapely.get_parts(geometry):
            if any(part.contains(point) for point in CASPIAN):
                west, south, east, north = part.bounds
                if not (44 < west < east < 56 and 35 < south < north < 49):
                    raise ValueError(f"Caspian component is no longer isolated: {part.bounds}")
                excluded += 1
            else:
                marine.append(shapely.make_valid(part))
    if not excluded:
        raise ValueError("Expected the isolated Caspian component in Natural Earth v5.1.1")
    ocean = shapely.union_all(marine)
    shapely.prepare(ocean)
    lon = (np.arange(WIDTH) + 0.5) * 360 / WIDTH - 180
    lat = 90 - (np.arange(HEIGHT) + 0.5) * 180 / HEIGHT
    mask = shapely.contains_xy(ocean, lon[None, :], lat[:, None])

    examples = {
        "Black Sea": (33.5, 43.1, True),
        "Caspian Sea": (50.5, 41.5, False),
        "Garabogaz Aylagy": (53.5, 41.0, False),
        "Dead Sea": (35.48, 31.5, False),
        "Lake Michigan": (-87.0, 43.0, False),
        "Gulf of Bohai": (119.0, 38.5, True),
    }
    for label, (longitude, latitude, marine) in examples.items():
        if bool(mask[pixel(longitude, latitude)]) != marine:
            raise ValueError(f"{label} has unexpected marine classification")

    path = OUT / "modern-ocean.png"
    Image.fromarray(mask.astype(np.uint8) * 255).save(path, optimize=True)
    provenance = {
        "source": "Natural Earth 1:10m Ocean, version 5.1.1",
        "sourceURL": "https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-ocean/",
        "sourceArchive": ARCHIVE,
        "sourceArchiveSha256": sha256(archive).hexdigest(),
        "license": "Public domain",
        "licenseURL": "https://www.naturalearthdata.com/about/terms-of-use/",
        "projection": "EPSG:4326, global equirectangular",
        "registration": "Centers of 0.1° cells, west-to-east columns, north-to-south rows",
        "width": WIDTH,
        "height": HEIGHT,
        "description": "255 for cell centers inside marine polygons, 0 otherwise",
        "inlandCorrection": f"Excluded {excluded} isolated Caspian component(s), including Garabogaz Aylagy, present in Natural Earth's ocean layer.",
        "file": path.name,
        "sha256": sha256(path.read_bytes()).hexdigest(),
    }
    (OUT / "modern-ocean.provenance.json").write_text(json.dumps(provenance, indent=2) + "\n")
    for label, (_, _, marine) in examples.items():
        print(f"{label}: {'ocean' if marine else 'inland'}")
    print(f"{path.name}: {WIDTH}×{HEIGHT}, {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
