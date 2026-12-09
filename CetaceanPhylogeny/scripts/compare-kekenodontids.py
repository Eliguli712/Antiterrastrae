#!/usr/bin/env python3
"""Derive descriptive distances, fixed-quartet scores and nominal associations."""
import argparse
from collections import Counter
import csv
from hashlib import sha256
from itertools import combinations, product
from math import sqrt
from pathlib import Path
import re

INPUT_SHA256 = '6efb4466bfe52de20e659d40ebffc576086b6d1e8241b3f8556d688332d539be'
SITE_COUNT = 239
FOCAL = 'OU_22394'
SITES = (34, 35, 159, 160, 172, 174, 184, 185)
QUARTETS = (
    (FOCAL, 'OU_22023', 'Basilosaurus_isis', 'Janjucetus_hunderi'),
    (FOCAL, 'Kekenodon_onamata', 'Basilosaurus_isis', 'Artiocetus_clavis'),
    (FOCAL, 'OU_22023', 'Dorudon_atrox', 'Aetiocetus_polydentatus'),
)


def read_matrix(path):
    source = path.read_bytes()
    if sha256(source).hexdigest() != INPUT_SHA256:
        raise ValueError('Input differs from the audited Figshare TNT file')
    header, dimensions, *rows = source.decode('latin-1').split(';', 1)[0].split()
    if header != 'xread' or dimensions != str(SITE_COUNT) or rows.pop(0) != '41':
        raise ValueError('Unexpected xread dimensions')
    # Keep original lines so spaces inside square brackets do not split a state.
    data = {}
    for line in source.decode('latin-1').split(';', 1)[0].splitlines()[2:]:
        label, encoded = line.split(maxsplit=1)
        encoded = re.sub(r'\s+', '', encoded)
        states = re.findall(r'\[[0-9]+\]|[0-9?\-]', encoded)
        if label in data or len(states) != SITE_COUNT or ''.join(states) != encoded:
            raise ValueError(f'Unexpected TNT tokens in {label}')
        data[label] = [state if state.isdigit() else None for state in states]
    if len(data) != 41:
        raise ValueError('Expected 41 unique terminal labels')
    return data


def mismatch(left, right):
    cases = [(a, b) for a, b in zip(left, right) if a is not None and b is not None]
    return sum(a != b for a, b in cases), len(cases)


def split_score(leaves):
    a, b, c, d = leaves
    return min((a != x) + (b != x) + (x != y) + (c != y) + (d != y)
               for x, y in product(set(leaves), repeat=2))


def association(pairs):
    count = len(pairs)
    rows = Counter(a for a, _ in pairs)
    columns = Counter(b for _, b in pairs)
    if count < 10 or min(len(rows), len(columns)) < 2:
        return None
    observed = Counter(pairs)
    chi2 = 0
    for a, b in product(rows, columns):
        expected = rows[a] * columns[b] / count
        chi2 += (observed[a, b] - expected) ** 2 / expected
    return sqrt(chi2 / (count * (min(len(rows), len(columns)) - 1)))


def write_csv(output, name, header, rows):
    with (output / name).open('w', encoding='utf-8', newline='') as file:
        writer = csv.writer(file, lineterminator='\n')
        writer.writerow(header)
        writer.writerows(rows)


def compute(matrix, output):
    labels = list(matrix)
    distance_rows = []
    for left, right in combinations(labels, 2):
        difference, count = mismatch(matrix[left], matrix[right])
        distance_rows.append([left, right, difference, count, difference / count if count else ''])
    write_csv(output, 'taxon-distances.csv',
              ['taxon_a', 'taxon_b', 'mismatches', 'comparable_characters', 'fraction_mismatched'],
              distance_rows)

    fit_rows = []
    for a, b, c, d in QUARTETS:
        splits = ((a, b, c, d), (a, c, b, d), (a, d, b, c))
        for last in (60, 120, 180, SITE_COUNT):
            indices = [index for index in range(last) if all(matrix[t][index] is not None for t in (a,b,c,d))]
            scores = [sum(split_score([matrix[t][i] for t in split]) for i in indices) for split in splits]
            variable = sum(len({matrix[t][i] for t in (a,b,c,d)}) > 1 for i in indices)
            for split, score in zip(splits, scores):
                name = f'{split[0]} + {split[1]} | {split[2]} + {split[3]}'
                fit_rows.append([b, c, d, last, len(indices), variable, name, score, score - min(scores)])
    write_csv(output, 'progressive-quartet-fit.csv',
              ['taxon_b', 'taxon_c', 'taxon_d', 'last_character_in_prefix',
               'complete_characters', 'variable_characters', 'split', 'steps', 'extra_steps'], fit_rows)

    associations = []
    for left, right in product(SITES, repeat=2):
        pairs = [(row[left - 1], row[right - 1]) for row in matrix.values()
                 if row[left - 1] is not None and row[right - 1] is not None]
        v = association(pairs)
        associations.append([left, right, len(pairs), '' if v is None else v])
    write_csv(output, 'character-association.csv',
              ['one_based_character_a', 'one_based_character_b', 'complete_taxa', 'cramers_v'], associations)

    assert len(distance_rows) == 820 and len(fit_rows) == 36 and len(associations) == 64
    assert all(0 <= entry[8] <= entry[7] for entry in fit_rows)
    assert all(row[3] == '' or 0 <= row[3] <= 1 + 1e-12 for row in associations)
    print(f'{len(matrix)} taxa × {SITE_COUNT} characters; {len(distance_rows)} distances; '
          f'{len(fit_rows)} fixed-quartet comparisons; {len(associations)} associations.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tnt', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    assert split_score('0011') == 1 and split_score('0101') == 2
    assert mismatch('01', '11') == (1, 2) and mismatch([None, '1'], ['0', '1']) == (0, 1)
    assign = [('0', '0')] * 10 + [('1', '1')] * 10
    independent = list(product('01', repeat=2)) * 6
    assert association(assign) == 1 and association(independent) == 0
    args.output.mkdir(parents=True, exist_ok=True)
    compute(read_matrix(args.tnt), args.output)


if __name__ == '__main__':
    main()
