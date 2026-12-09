#!/usr/bin/env python3
"""Cache Müller et al. (2019) GPlates Web Service geometry for the paleomap."""

import argparse
import json
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

AGES = range(0, 56, 5)
PLATES = {101, 102, 201, 224, 301, 501, 503, 511, 608, 701, 709, 801, 802, 804,
          815, 818, 901, 902, 903, 904, 909, 911, 918}
DEST = Path(__file__).resolve().parents[1] / 'data' / 'paleomap' / 'tectonics'
ENDPOINT = 'https://gws.gplates.org/topology/plate_{kind}/?time={age}&model=Muller2019'
CATEGORY = {
    'MidOceanRidge': 'ridge', 'SubductionZone': 'subduction', 'Transform': 'transform',
    'ContinentalRift': 'rift', 'OrogenicBelt': 'rift', 'ContinentalCrust': 'rift',
    'ExtendedContinentalCrust': 'rift', 'PassiveContinentalBoundary': 'rift',
}


def finite_point(point):
    return len(point) >= 2 and all(math.isfinite(value) for value in point[:2])


def round_point(point):
    return [round(value, 4) for value in point[:2]]


def representative_point(ring):
    """Find an interior label anchor on a wide, low-distortion scanline."""
    points = [point[:2] for point in ring if finite_point(point)]
    low = min(point[1] for point in points)
    high = max(point[1] for point in points)
    best = None
    for index in range(1, 20):
        lat = low + (high - low) * index / 20
        crossings = []
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            if (y1 <= lat < y2) or (y2 <= lat < y1):
                crossings.append(x1 + (x2 - x1) * (lat - y1) / (y2 - y1))
        crossings.sort()
        for west, east in zip(crossings[::2], crossings[1::2]):
            width = (east - west) * math.cos(math.radians(lat))
            score = width * (0.8 + 0.2 * (1 - abs(index - 10) / 10))
            if best is None or score > best[0]:
                best = score, round_point(((east + west) / 2, lat))
    return best


def load(kind, age, snapshots):
    if snapshots:
        payload = json.loads((snapshots / f'{kind}-{age}.json').read_text())
    else:
        with urlopen(ENDPOINT.format(kind=kind, age=age), timeout=45) as response:
            payload = json.load(response)
    if payload.get('type') != 'FeatureCollection' or not payload['features']:
        raise ValueError(f'No GPlates {kind} at {age} Ma')
    return payload['features']


def process(age, snapshots):
    boundaries = {key: [] for key in ['ridge', 'subduction', 'transform', 'rift', 'other']}
    for feature in load('boundaries', age, snapshots):
        geometry = feature['geometry']
        lines = [geometry['coordinates']] if geometry['type'] == 'LineString' else geometry['coordinates']
        category = CATEGORY.get(feature['properties']['type'], 'other')
        for line in lines:
            points = [round_point(point) for point in line if finite_point(point)]
            if len(points) >= 2:
                boundaries[category].append(points)
    labels = {}
    for feature in load('polygons', age, snapshots):
        props = feature['properties']
        plate_id = props['pid']
        if props['type'] != 'gpml:TopologicalClosedPlateBoundary' or plate_id not in PLATES:
            continue
        geometry = feature['geometry']
        polygons = [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']
        for polygon in polygons:
            if not polygon or not polygon[0]:
                continue
            candidate = representative_point(polygon[0])
            if candidate and (plate_id not in labels or candidate[0] > labels[plate_id][0]):
                labels[plate_id] = candidate
    snapshot = {'age': age, 'boundaries': boundaries,
                'labels': [[plate_id, *point] for plate_id, (_, point) in sorted(labels.items())]}
    (DEST / f'{age}.json').write_text(json.dumps(snapshot, separators=(',', ':')) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--snapshots', type=Path,
                        help='Use locally downloaded boundaries-{age}.json and polygons-{age}.json.')
    args = parser.parse_args()
    DEST.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(lambda age: process(age, args.snapshots), AGES))


if __name__ == '__main__':
    main()
