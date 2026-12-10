#!/usr/bin/env python3
"""Extract cartographic water outlines from selected NASA MODIS 7-2-1 scenes.

Dependencies: numpy, scipy, pillow, contourpy and shapely. Requires a working
network on the first run, or an existing local NASA Worldview snapshot cache.
"""

import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

import numpy as np
from contourpy import contour_generator
from PIL import Image
from scipy.ndimage import label
from shapely import make_valid
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.polygon import orient


DATES = ('2000-08-25', '2004-08-16', '2008-08-16', '2010-08-26', '2014-08-19', '2024-08-19')
BOUNDS = (57.55, 42.7, 62.6, 47.1)
SIZE = (1110, 967)
# Keep the historical lake basin at these observation dates. Exclude delta
# reservoirs south of the sea and separate lakes east of the North Aral.
LAKE_WINDOW = (58.0, 43.85, 61.55, 46.9)
LAYER = 'MODIS_Terra_CorrectedReflectance_Bands721'
EARTH_RADIUS_KM = 6371.0088
SNAPSHOT_URL = 'https://wvs.earthdata.nasa.gov/api/v1/snapshot'
OUTPUT = Path(__file__).resolve().parents[1] / 'paleomap-aral-shorelines.mjs'


def date_sources(date):
    west, south, east, north = BOUNDS
    width, height = SIZE
    request = urlencode(dict(REQUEST='GetSnapshot', TIME=date, BBOX=f'{south},{west},{north},{east}',
                             CRS='EPSG:4326', LAYERS=LAYER, FORMAT='image/png', WIDTH=width, HEIGHT=height))
    viewer = urlencode(dict(l=LAYER, p='geographic', t=date, v=','.join(map(str, BOUNDS))))
    return SNAPSHOT_URL + '?' + request, 'https://worldview.earthdata.nasa.gov/?' + viewer


def snapshot(date, cache):
    path = cache / (date + '.png')
    source, _ = date_sources(date)
    if not path.exists():
        with urlopen(source, timeout=30) as response:
            if response.headers.get('Acquisition-Time') != date or response.headers.get('Data-Present') != 'true':
                raise ValueError(f'No dated MODIS image for {date}')
            path.write_bytes(response.read())
    with Image.open(path) as image:
        if image.size != SIZE:
            raise ValueError(f'Unexpected raster shape {image.size} in {path}')
        rgba = np.asarray(image.convert('RGBA'), dtype=np.int16)
    return rgba, hashlib.sha256(path.read_bytes()).hexdigest()


def water_mask(rgba):
    west, south, east, north = BOUNDS
    width, height = SIZE
    red, green, blue, alpha = np.moveaxis(rgba, -1, 0)
    # Thresholds operate on the displayed SWIR/NIR/red composite. Pale salt
    # flats, bright cloud and vegetation have different display signatures.
    water = (alpha > 0) & (red < 78) & ((green < 88) | ((green < 139) & (blue - green > 2)))
    lon = west + (np.arange(width) + 0.5) * (east - west) / width
    lat = north - (np.arange(height) + 0.5) * (north - south) / height
    lake_west, lake_south, lake_east, lake_north = LAKE_WINDOW
    water &= ((lon >= lake_west) & (lon <= lake_east))[None, :] & ((lat >= lake_south) & (lat <= lake_north))[:, None]
    components, _ = label(water)
    counts = np.bincount(components.ravel())
    counts[0] = 0
    return counts[components] >= 200


def polygons(geometry):
    if geometry.geom_type == 'Polygon':
        yield orient(geometry, sign=1)
    elif geometry.geom_type in ('GeometryCollection', 'MultiPolygon'):
        for part in geometry.geoms:
            yield from polygons(part)


def rings(polygon):
    return [[[round(x, 5), round(y, 5)] for x, y in ring.coords]
            for ring in (polygon.exterior, *polygon.interiors)]


def extract(date, cache):
    rgba, checksum = snapshot(date, cache)
    water = water_mask(rgba)
    west, south, east, north = BOUNDS
    width, height = SIZE
    lon = west + (np.arange(width) + 0.5) * (east - west) / width
    lat = north - (np.arange(height) + 0.5) * (north - south) / height
    pieces = []
    contour = contour_generator(x=lon, y=lat, z=water, fill_type='OuterOffset')
    points, offsets = contour.filled(0.5, 1.5)
    for coordinates, indices in zip(points, offsets, strict=True):
        shell, *holes = np.split(coordinates, indices[1:-1])
        simplified = make_valid(Polygon(shell, holes)).simplify(0.0035, preserve_topology=True)
        pieces.extend(part for part in polygons(simplified) if part.area > 0)
    if not pieces or not MultiPolygon(pieces).is_valid:
        raise ValueError(f'Invalid or missing water polygons in {date}')
    edges = np.deg2rad(np.linspace(north, south, SIZE[1] + 1))
    pixel_areas = EARTH_RADIUS_KM**2 * np.deg2rad((east - west) / SIZE[0]) * -np.diff(np.sin(edges))
    area = round(float(water.sum(axis=1) @ pixel_areas))
    download, source = date_sources(date)
    return dict(type='Feature', properties=dict(id='aral-' + date, year=int(date[:4]), date=date,
                areaKm2=area, source=source, snapshot=download, sourceSha256=checksum, kind='shoreline',
                certainty='evidence'), geometry=dict(type='MultiPolygon', coordinates=list(map(rings, pieces))))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path, help='Local directory for the six date-stamped NASA PNGs')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    data = dict(type='FeatureCollection',
                metadata=dict(attribution='NASA EOSDIS Worldview / GIBS, Terra MODIS corrected reflectance',
                              nasa='https://science.nasa.gov/earth/earth-observatory/world-of-change/aral-sea/',
                              regional='https://www.cawater-info.net/aral/data/satellite.htm',
                              synthesis='https://www.cawater-info.net/library/eng/aral-sic-icwc-2020-e.pdf',
                              vintage1964='https://science.nasa.gov/earth/earth-observatory/the-aral-sea-before-the-streams-ran-dry-77193/',
                              bounds=BOUNDS, lakeWindow=LAKE_WINDOW, sourceSize=SIZE, rasterCrs='EPSG:4326',
                              method='Water-like pixels inside an Aral Sea window from inspected MODIS 7-2-1 scenes. 200-pixel component minimum, 0.0035 degree topology-preserving simplification. Area sums classified pixels before simplification.'),
                features=[extract(date, args.cache) for date in DATES])
    args.output.write_text('// Generated by scripts/build-aral-shorelines.py.\nexport const aralShorelines = '
                           + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(*(f'{f["properties"]["date"]}: {f["properties"]["areaKm2"]:,} km²' for f in data['features']), sep='\n')


if __name__ == '__main__':
    main()
