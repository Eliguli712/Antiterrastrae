#!/usr/bin/env python3
"""Build the 20–5 Ma cetacean discovery layer from PBDB and atlas references."""

import argparse
import hashlib
import json
import math
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1]
OLDEST = 20
YOUNGEST = 5
PBDB = 'https://paleobiodb.org/data1.2/'
OCCURRENCES = PBDB + 'occs/list.json?' + urlencode({
    'base_name': 'Cetacea',
    'max_ma': OLDEST,
    'min_ma': YOUNGEST,
    'time_rule': 'overlap',
    'show': 'coll,coords,loc,paleoloc,strat,ref',
    'pgm': 'scotese,gplates',
    'pgs': 'mid',
    'limit': 'all',
    'vocab': 'pbdb',
    'datainfo': '1',
})
REGIONS = PBDB + 'config.json?show=countries,continents&vocab=pbdb&datainfo'


def load_bytes(url, snapshot):
    if snapshot:
        return snapshot.read_bytes()
    with urlopen(url, timeout=90) as response:
        return response.read()


def read_pbdb(raw):
    payload = json.loads(raw)
    if payload.get('errors') or payload.get('warnings') or not payload.get('records'):
        raise ValueError('The PBDB response is incomplete or rejected a requested parameter.')
    return payload


def clean(value):
    return ' '.join(str(value).split()) if value is not None else ''


def number(value):
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if math.isfinite(parsed) else None


def coordinate_pair(latitude, longitude):
    lat, lon = number(latitude), number(longitude)
    if lat is None or lon is None or not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None, None
    return lat, lon


def age_range(row):
    young, old = number(row.get('min_ma')), number(row.get('max_ma'))
    if young is not None and old is not None and 0 <= young <= old and young <= OLDEST and old >= YOUNGEST:
        return young, old
    return None


def paleo_positions(row, ages):
    points = []
    for suffix in ('', '2'):
        model = row.get('paleomodel' + suffix)
        lat, lon = coordinate_pair(row.get('paleolat' + suffix), row.get('paleolng' + suffix))
        if model not in ('scotese', 'gplates') or lat is None:
            continue
        age_type = row.get('paleoage' + suffix)
        young, old = ages
        age = {'early': old, 'mid': (old + young) / 2, 'late': young}.get(age_type)
        points.append({'model': model, 'latitude': lat, 'longitude': lon, 'ageMa': age})
    return sorted(points, key=lambda point: point['model'] != 'scotese')


def make_record(row, regions, continents, *, taxon=None, rank=None, source=None):
    ages = age_range(row)
    if ages is None:
        return None
    young, old = ages
    geographic_code = clean(row.get('cc'))
    geographic = regions.get(geographic_code, {})
    offshore = geographic_code.startswith('O') and geographic_code[1:].isdigit()
    country_code = 'GB' if geographic_code == 'UK' else geographic_code
    lat, lon = coordinate_pair(row.get('lat'), row.get('lng'))
    points = paleo_positions(row, ages)
    paleo = points[0] if points else {}
    occurrence = clean(row.get('occurrence_no'))
    source_url = source or (PBDB + 'occs/single.json?' + urlencode({
        'id': occurrence, 'show': 'coll,coords,loc,paleoloc,strat,ref',
        'pgm': 'scotese,gplates', 'pgs': 'mid', 'vocab': 'pbdb',
    }) if occurrence.isdigit() else None)
    record = {
        'occurrenceId': occurrence or None,
        'collectionId': clean(row.get('collection_no')) or None,
        'taxon': taxon or clean(row.get('accepted_name')) or clean(row.get('identified_name')),
        'taxonRank': rank or clean(row.get('accepted_rank')) or None,
        'taxonId': clean(row.get('accepted_no')) or None,
        'identifiedName': clean(row.get('identified_name')) or None,
        'youngestMa': young,
        'oldestMa': old,
        'latitude': lat,
        'longitude': lon,
        'paleoLatitude': paleo.get('latitude'),
        'paleoLongitude': paleo.get('longitude'),
        'paleoModel': paleo.get('model'),
        'paleoAgeMa': paleo.get('ageMa'),
        'countryCode': country_code if geographic and not offshore else None,
        'country': geographic.get('country_name') if not offshore else None,
        'continent': continents.get(geographic.get('continent')),
        'marineRegion': geographic.get('country_name') if offshore else None,
        'region': clean(row.get('state')) or None,
        'county': clean(row.get('county')) or None,
        'locality': clean(row.get('collection_name')) or None,
        'formation': clean(row.get('formation')) or None,
        'referenceId': clean(row.get('reference_no')) or None,
        'publication': clean(row.get('primary_reference')) or None,
        'sourceUrl': source_url,
        'coordinateBasis': clean(row.get('latlng_basis')) or None,
        'coordinatePrecision': clean(row.get('latlng_precision')) or None,
        'provenance': 'literature' if source else 'pbdb',
    }
    if len(points) > 1:
        record['paleoAlternate'] = points[1]
    return record


def literature_supplement(profiles, db_records, regions, continents):
    represented_ids = {row['occurrenceId'] for row in db_records}
    seen_collections = set()
    records = []
    for profile in profiles.values():
        if profile.get('rank') != 'species':
            continue
        for row in profile.get('occurrences', []):
            source = row.get('sourceURL') or ''
            key = (clean(row.get('collection_no')), source)
            if not source.startswith('https://') or not key[0] or key in seen_collections:
                continue
            if clean(row.get('occurrence_no')) in represented_ids:
                continue
            record = make_record(row, regions, continents, taxon=profile['name'], rank='species', source=source)
            if record is not None:
                records.append(record)
                seen_collections.add(key)
    return records


def integrate_literature(db_records, literature):
    """Merge a cited specimen with a uniquely matching database occurrence."""
    records = list(db_records)
    for source in literature:
        if source['latitude'] is None or not source['formation']:
            records.append(source)
            continue
        matches = [
            row for row in db_records
            if row['taxon'] == source['taxon'] and row['formation'] == source['formation']
            and row['latitude'] is not None
            and abs(row['latitude'] - source['latitude']) <= 0.000002
            and abs(row['longitude'] - source['longitude']) <= 0.000002
        ]
        if len(matches) != 1:
            records.append(source)
            continue

        db = matches[0]
        db['databaseAgeRangeMa'] = [db['youngestMa'], db['oldestMa']]
        db['databaseSourceUrl'] = db['sourceUrl']
        for key in ('youngestMa', 'oldestMa', 'latitude', 'longitude', 'region', 'county',
                    'locality', 'publication', 'sourceUrl'):
            if source[key] is not None:
                db[key] = source[key]
        age = db['paleoAgeMa']
        if age is not None and not db['youngestMa'] <= age <= db['oldestMa']:
            db['databasePaleoPoint'] = {
                'model': db['paleoModel'], 'ageMa': age,
                'latitude': db['paleoLatitude'], 'longitude': db['paleoLongitude'],
            }
            for key in ('paleoLatitude', 'paleoLongitude', 'paleoModel', 'paleoAgeMa'):
                db[key] = None
            alternate = db.pop('paleoAlternate', None)
            if alternate:
                db['databaseAlternatePaleoPoint'] = alternate
        db['provenance'] = 'pbdb+literature'
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profiles', type=Path, default=ROOT / 'data/taxon-profiles.json')
    parser.add_argument('--pbdb-snapshot', type=Path)
    parser.add_argument('--regions-snapshot', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'data/paleomap/occurrences.json')
    args = parser.parse_args()

    raw = load_bytes(OCCURRENCES, args.pbdb_snapshot)
    regions_raw = load_bytes(REGIONS, args.regions_snapshot)
    response = read_pbdb(raw)
    countries = read_pbdb(regions_raw)['records']
    regions = {row['country_code']: row for row in countries if 'country_code' in row}
    continents = {row['continent_code']: row['continent_name'] for row in countries if 'continent_code' in row}
    profiles_raw = args.profiles.read_bytes()
    records_by_id = {}
    for row in response['records']:
        record = make_record(row, regions, continents)
        if record is not None and record['taxon'] and record['occurrenceId']:
            records_by_id[record['occurrenceId']] = record
    if not records_by_id:
        raise ValueError('No valid cetacean occurrence rows match the requested age range.')
    db_records = list(records_by_id.values())
    literature = literature_supplement(json.loads(profiles_raw)['profiles'], db_records, regions, continents)
    integrated = integrate_literature(db_records, literature)
    records = sorted(integrated, key=lambda row: (row['taxon'].lower(), row['collectionId'] or '', row['occurrenceId'] or ''))
    stats = {
        'records': len(records),
        'collections': len({row['collectionId'] for row in records if row['collectionId']}),
        'pbdbRecords': len(db_records),
        'literatureRecords': len(literature),
        'modernCoordinates': sum(row['latitude'] is not None for row in records),
        'paleoCoordinates': sum(row['paleoLatitude'] is not None for row in records),
        'scoteseCoordinates': sum(row['paleoModel'] == 'scotese' for row in records),
        'gplatesFallbackCoordinates': sum(row['paleoModel'] == 'gplates' for row in records),
        'countries': len({row['countryCode'] for row in records if row['countryCode']}),
    }
    sources = {
        'pbdb': {
            'url': OCCURRENCES,
            'documentation': PBDB + 'occs/list_doc.html',
            'citation': 'The Paleobiology Database, its contributors and the primary publications identified in each record.',
            'accessed': response.get('access_time'),
            'license': response.get('data_license'),
            'licenseUrl': response.get('license_url'),
            'sha256': hashlib.sha256(raw).hexdigest(),
        },
        'geography': {'url': REGIONS, 'sha256': hashlib.sha256(regions_raw).hexdigest()},
        'atlasProfiles': {'path': '../taxon-profiles.json', 'sha256': hashlib.sha256(profiles_raw).hexdigest()},
    }
    output = {
        'schemaVersion': 1,
        'coverage': {'olderMa': OLDEST, 'youngerMa': YOUNGEST, 'timeRule': 'overlap'},
        'sources': sources,
        'stats': stats,
        'records': records,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(json.dumps(stats))


if __name__ == '__main__':
    main()
