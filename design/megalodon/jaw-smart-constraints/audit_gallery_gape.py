#!/usr/bin/env python3
"""Check whether LiveOrca's illustrative gape map can be a solver geometry."""
from argparse import ArgumentParser
from hashlib import file_digest
import json
from pathlib import Path
import struct

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

REFERENCE = 'b8b1c4521be2de6ff3496e8ae95fc9eb56f49fd914d94e87409d2679cc483815'


def audit(path):
    with path.open('rb') as source:
        header = source.read(20)
        source.seek(0)
        sha = file_digest(source, 'sha256').hexdigest()
    if sha != REFERENCE or header[:4] != b'GWJ1':
        raise ValueError('Asset does not match the verified LiveOrca jaw reference')
    vertices, faces, tooth_vertices, tooth_faces = struct.unpack('<4I', header[4:])
    if path.stat().st_size != 20 + 12*(vertices + faces + tooth_vertices + tooth_faces):
        raise ValueError('Invalid length for jaw and tooth records')
    points = np.memmap(path, mode='r', dtype='<f4', offset=20, shape=(vertices, 3))
    triangles = np.memmap(path, mode='r', dtype='<u4', offset=20 + 12*vertices, shape=(faces, 3))
    start, end = triangles.T.ravel(), triangles[:, (1, 2, 0)].T.ravel()
    links = coo_matrix((np.ones(len(start), np.uint8), (start, end)), shape=(vertices,vertices))
    count, group = connected_components(links.tocsr(), directed=False)
    edge_ids = np.minimum(start, end).astype(np.uint64) * vertices + np.maximum(start, end)
    _, incidence = np.unique(edge_ids, return_counts=True)

    # Motion mode in great-white-jaw-viewer.js rotates (y+.006,z+.042)
    # by theta(y) = (gape-128°) * [1-smoothstep(-.065,.022,y)].
    # In the y,z plane, det(Dphi) = 1 - (z+.042)*dtheta/dy.
    t = np.clip((points[:, 1].astype('d') + .065) / .087, 0, 1)
    contribution = (points[:, 2].astype('d') + .042) * 6*t*(1-t) / .087
    rows = []
    for gape in (5,15,25,35,45,55):
        jac = 1 - np.deg2rad(128 - gape) * contribution
        rows.append({
            'illustrative_gape_deg': gape,
            'sampled_vertices_with_nonpositive_continuous_warp_jacobian': int(np.count_nonzero(jac <= 0)),
            'minimum_continuous_warp_jacobian_at_sampled_vertices': float(jac.min()),
        })

    return {
        'kind': 'illustrative_gape_geometry_audit',
        'asset_sha256': sha,
        'public_asset_url': 'https://liveorca.com/design/megalodon/great-white-jaw.bin',
        'source_file': 'design/megalodon/great-white-jaw.bin',
        'motion_map_source': 'design/megalodon/great-white-jaw-viewer.js',
        'vertices': vertices,
        'faces': faces,
        'connected_components_of_surface_vertex_graph': int(count),
        'largest_component_vertices': int(np.bincount(group).max()),
        'edges_without_two_incident_faces': int(np.count_nonzero(incidence != 2)),
        'mechanical_contact_solve': False,
        'rows': rows,
        'interpretation': 'The viewer has one joined jaw surface. Its illustrative motion map reverses orientation locally and cannot be used directly as a registered multibody solver geometry.',
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('liveorca_jaw_binary', type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    data = audit(args.liveorca_jaw_binary)
    with args.output.open('x') as output:
        output.write(json.dumps(data, indent=2, allow_nan=False) + '\n')


if __name__ == '__main__':
    main()
