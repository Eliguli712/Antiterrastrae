#!/usr/bin/env python3
"""Validate the archived 10 kPa reference under rotated coordinate frames.

Separately test whether the web viewer's illustrative fold preserves the
orientation of all L2 tetrahedra. Neither test is a contact or gape solve.
"""
from argparse import ArgumentParser
from hashlib import file_digest
import json
from pathlib import Path

import numpy as np

E = 150e6
NU = .3
MU = E / (2 * (1 + NU))
LAMBDA = E * NU / ((1 + NU) * (1 - 2 * NU))
IDENTITY = np.eye(3)
ANGLES = (5., 15., 25., 35., 45., 55.)
CHUNK = 7500


def rotation_x(degrees):
    s, c = np.sin(np.deg2rad(degrees)), np.cos(np.deg2rad(degrees))
    return np.array([[1., 0., 0.], [0., c, -s], [0., s, c]])


def edges(points, cells):
    return points[cells[:, 1:]] - points[cells[:, :1]]


def von_mises(sigma):
    deviator = sigma - np.trace(sigma, axis1=1, axis2=2)[:, None, None] * IDENTITY / 3
    return np.sqrt(1.5 * np.sum(deviator**2, axis=(1, 2)))


def assemble(points, tets, displacement, cauchy, q):
    internal = np.zeros_like(points)
    volume = np.empty(len(tets))
    vm = np.empty(len(tets))
    min_j = np.inf
    error = norm = 0.
    for start in range(0, len(tets), CHUNK):
        slc = slice(start, start + CHUNK)
        ids = tets[slc]
        X = edges(points, ids)
        V = np.abs(np.linalg.det(X)) / 6
        gradient = np.linalg.inv(X).transpose(0, 2, 1)
        F = IDENTITY + np.linalg.solve(X, edges(displacement, ids)).transpose(0, 2, 1)
        J = np.linalg.det(F)
        if np.min(J) <= 0:
            raise ValueError('Inverted archived material cell in rigid frame readback')
        lnJ = np.log(J)
        P = MU * F + (LAMBDA * lnJ - MU)[:, None, None] * np.linalg.inv(F).transpose(0, 2, 1)
        sigma = (P @ F.transpose(0, 2, 1)) / J[:, None, None]
        expected = q @ cauchy[slc] @ q.T
        error += float(np.sum(V[:, None, None] * (sigma - expected)**2))
        norm += float(np.sum(V[:, None, None] * expected**2))
        volume[slc] = V
        vm[slc] = von_mises(sigma)
        min_j = min(min_j, float(np.min(J)))
        nodal = np.empty((len(ids), 4, 3))
        nodal[:, 1:] = np.einsum('eij,ekj,e->eki', P, gradient, V)
        nodal[:, 0] = -nodal[:, 1:].sum(axis=1)
        for i in range(4):
            np.add.at(internal, ids[:, i], nodal[:, i])
    order = np.argsort(vm)
    weights = np.cumsum(volume[order])
    q95 = vm[order[np.searchsorted(weights, .95 * weights[-1])]]
    return internal, float(np.sqrt(error / norm)), float(min_j), float(q95)


def audit_rigid_frame(points, tets, displacement, loaded, fixed, cauchy, degrees):
    q = rotation_x(degrees)
    p, u, force = (vectors @ q.T for vectors in (points, displacement, loaded))
    internal, tensor_error, min_j, q95 = assemble(p, tets, u, cauchy, q)
    residual = internal - force
    free = np.ones(len(p), dtype=bool)
    free[fixed] = False
    free_error = np.linalg.norm(residual[free]) / np.linalg.norm(force[free])
    reactions = np.zeros_like(p)
    reactions[fixed] = residual[fixed]
    force_resultant = np.linalg.norm(force.sum(axis=0))
    net = reactions + force
    balance = np.linalg.norm(net.sum(axis=0)) / force_resultant
    moment = np.linalg.norm(np.cross(p + u, net).sum(axis=0)) / (force_resultant * np.ptp(points, axis=0).max())
    if not np.isfinite([free_error, balance, moment, tensor_error, q95]).all():
        raise ValueError('Non-finite residual, balance, or recovered stress')
    if max(free_error, balance, moment, tensor_error) > 2e-6:
        raise ValueError(f'{degrees:g} degree rigid frame failed equilibrium or Cauchy objectivity')
    return {
        'rigid_frame_rotation_deg': degrees,
        'free_residual_relative': float(free_error),
        'force_balance_relative': float(balance),
        'current_moment_balance_relative': float(moment),
        'cauchy_volume_weighted_relative_error': tensor_error,
        'minimum_jacobian': min_j,
        'volume_weighted_q95_von_mises_MPa': q95 / 1e6,
        'support_reaction_resultant_N': float(np.linalg.norm(reactions.sum(axis=0))),
    }


def illustrative_warp(points, gape):
    # Display-only deformation reproduced from great-white-jaw-viewer.js.
    x = np.clip((points[:, 1] + .065) / .087, 0, 1)
    theta = np.deg2rad(gape - 128) * (1 - x*x*(3 - 2*x))
    y = points[:, 1] + .006
    z = points[:, 2] + .042
    s, c = np.sin(theta), np.cos(theta)
    return np.column_stack((points[:, 0], -.006 + y*c-z*s, -.042 + y*s+z*c))


def audit_illustrative_warp(points, tets, gape):
    warped = illustrative_warp(points, gape)
    minimum = np.inf
    nonpositive = 0
    for start in range(0, len(tets), CHUNK):
        ids = tets[start:start + CHUNK]
        relative_jac = np.linalg.det(edges(warped, ids)) / np.linalg.det(edges(points, ids))
        minimum = min(minimum, float(np.min(relative_jac)))
        nonpositive += int(np.count_nonzero(relative_jac <= 0))
    return {
        'illustrative_ui_gape_deg': gape,
        'nonpositive_cells_under_web_display_map': nonpositive,
        'minimum_jacobian_under_web_display_map': minimum,
    }


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('fields', type=Path, help='Archived or accepted Torch L2 force-polish field NPZ')
    parser.add_argument('--field-sha256', required=True, help='Exact SHA-256 from the accepted readback')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    with args.fields.open('rb') as source:
        sha = file_digest(source, 'sha256').hexdigest()
    if sha != args.field_sha256:
        parser.error('field SHA-256 did not match the accepted readback')
    with np.load(args.fields, allow_pickle=False) as data:
        p, t, u, force, fixed, cauchy = [data[k] for k in (
            'points_m', 'tets', 'displacement_m', 'force_N', 'fixed_node_indices', 'cauchy_stress_Pa')]
    if p.shape != (169396, 3) or t.shape != (589700, 4) or u.shape != p.shape or force.shape != p.shape:
        parser.error('expected the paper L2 volume mesh and its saved displacement and force arrays')
    if cauchy.shape != (len(t), 3, 3) or np.max(np.abs(u[fixed])) != 0:
        parser.error('archive must contain the verified tensor and original zero-displacement support')
    if not np.allclose(force.sum(axis=0), [0., -576.238415700851, 0.], atol=1e-7, rtol=0):
        parser.error('integrated force did not match the fixed 10 kPa dead-traction archive')
    rigid = [audit_rigid_frame(p, t, u, force, fixed, cauchy, angle) for angle in (0., *ANGLES)]
    if max(abs(row['volume_weighted_q95_von_mises_MPa'] - 11.536552130204498) for row in rigid) > 2e-6:
        raise ValueError('Rigid frame verification did not reproduce the archived Q95')
    output = {
        'kind': 'archived_fixed_traction_coordinate_objectivity_and_viewer_warp_audit',
        'field_sha256': sha,
        'reference_traction_Pa': 10000,
        'nodes': len(p),
        'tetrahedra': len(t),
        'rigid_frame_checks': rigid,
        'display_warp_quality_only': [audit_illustrative_warp(p, t, angle) for angle in ANGLES],
        'bite_force_N': None,
        'bite_force_quotient': None,
        'interpretation': 'The 10 kPa equilibrium has no contact. Rotated frames preserve the same loading and shape. The web fold changes geometry for display and has no solver results.',
    }
    with args.output.open('x') as report:
        report.write(json.dumps(output, indent=2, allow_nan=False) + '\n')


if __name__ == '__main__':
    main()
