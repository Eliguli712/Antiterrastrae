#!/usr/bin/env python3
"""Build atlas ocean masks from the Scotese & Wright v2 elevation archive."""
import argparse
from base64 import b64encode
from csv import reader
from hashlib import md5, sha256
from io import TextIOWrapper
import json
from math import asin, degrees
from pathlib import Path
import re
from zipfile import ZipFile

WIDTH, HEIGHT = 180, 90
ARCHIVE_MD5 = '17b8c13425c71b17f87a540178d45d9c'


def marine_classes(archive, filename):
    with archive.open(filename) as stream:
        reader_rows = reader(TextIOWrapper(stream))
        next(reader_rows)
        fields = {(int(float(lon)), int(float(lat))): float(elevation)
                  for lon, lat, elevation in reader_rows}
    longitude = [round(-180 + (column + 0.5) * 360 / WIDTH) for column in range(WIDTH)]
    latitude = [round(degrees(asin(-1 + (row + 0.5) * 2 / HEIGHT))) for row in range(HEIGHT)]
    grid = bytearray()
    for lat in latitude:
        for lon in longitude:
            elevation = fields[(lon, lat)]
            grid.append(0 if elevation >= 0 else
                        1 if elevation >= -200 else
                        2 if elevation >= -1500 else 3)
    packed = bytes(sum(grid[i + j] << (2 * j) for j in range(4))
                   for i in range(0, len(grid), 4))
    return b64encode(packed).decode(), [grid.count(state) for state in range(4)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('countries_geojson', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    contents = args.archive.read_bytes()
    if md5(contents).hexdigest() != ARCHIVE_MD5:
        raise ValueError('Expected the published v2 PALEOMAP archive')
    mapping = {}
    with ZipFile(args.archive) as archive:
        for filename in archive.namelist():
            age = re.search(r'_(\d{3})Ma\.csv$', filename)
            if not age or int(age[1]) not in range(0, 61, 5):
                continue
            packed, histogram = marine_classes(archive, filename)
            mapping[str(int(age[1]))] = {'data': packed, 'counts': histogram}
    assert len(mapping) == 13 and all(sum(row['counts']) == WIDTH * HEIGHT for row in mapping.values())
    country_data = args.countries_geojson.read_bytes()
    continent_for = {p['ISO_A2_EH']:p['CONTINENT'] for p in
                     (row['properties'] for row in json.loads(country_data)['features'])
                     if re.fullmatch('[A-Z]{2}', p.get('ISO_A2_EH', ''))}
    output = {
        'width': WIDTH, 'height': HEIGHT, 'radiusKm': 6371.0088,
        'encoding': 'Rows from south to north, equal steps in sine latitude; columns from -180 eastward; 2-bit values, low bits first',
        'binsMetres': {'land': '>= 0', 'shelf': '[-200, 0)', 'slope': '[-1500, -200)', 'deep': '< -1500'},
        'source': {'title': 'Scotese & Wright, 2018 PALEOMAP PaleoDEMs (v2)',
                   'doi': '10.5281/zenodo.5460860', 'license': 'CC BY 4.0',
                   'archiveMD5': ARCHIVE_MD5, 'archiveSHA256': sha256(contents).hexdigest()},
        'countrySource': {'title': 'Natural Earth 1:110m Admin 0 Countries, v5.1.2',
                          'license': 'Public domain', 'sha256': sha256(country_data).hexdigest()},
        'continents': continent_for, 'slices': mapping,
    }
    args.output.write_text(json.dumps(output, separators=(',', ':'))+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
