#!/usr/bin/env python3
"""Render signed Gaussian curvature on the original OBJ body object."""
import argparse
import hashlib
import json
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, Normalize
import numpy as np
from PIL import Image
import pyvista as pv


def body_from_obj(path):
    vertices = []
    quads = []
    part = ''
    with path.open(encoding='utf-8') as obj:
        for line in obj:
            fields = line.split()
            if not fields:
                continue
            if fields[0] == 'o':
                part = fields[1]
            elif fields[0] == 'v':
                vertices.append(tuple(float(item) for item in fields[1:4]))
            elif fields[0] == 'f' and part == 'bodymesh':
                indices = [int(item.split('/')[0]) for item in fields[1:]]
                if len(indices) != 4 or min(indices) <= 0:
                    raise ValueError('Unexpected bodymesh polygon or OBJ index')
                quads.append([index - 1 for index in indices])
    if not quads:
        raise ValueError('The OBJ has no bodymesh polygons')
    index, quads = np.unique(np.array(quads), return_inverse=True)
    return np.array(vertices)[index], quads.reshape(-1, 4)


def triangulate(vertices, quads):
    points = vertices[quads]
    diagonal_02 = points[:, 0] - points[:, 2]
    diagonal_13 = points[:, 1] - points[:, 3]
    split = (diagonal_02 ** 2).sum(axis=1) <= (diagonal_13 ** 2).sum(axis=1)
    first = np.where(split[:, None], quads[:, [0, 1, 2]], quads[:, [0, 1, 3]])
    second = np.where(split[:, None], quads[:, [0, 2, 3]], quads[:, [1, 2, 3]])
    return np.vstack((first, second))


def invalid_links(faces, vertex_count):
    # A manifold interior link is one cycle, with every neighbour of degree two.
    links = [[] for _ in range(vertex_count)]
    for a, b, c in faces:
        links[a].append((b, c))
        links[b].append((c, a))
        links[c].append((a, b))
    invalid = np.zeros(vertex_count, dtype=bool)
    for i, pairs in enumerate(links):
        neighbours = {}
        for a, b in pairs:
            neighbours.setdefault(a, []).append(b)
            neighbours.setdefault(b, []).append(a)
        if not neighbours or any(len(adjacent) != 2 for adjacent in neighbours.values()):
            invalid[i] = True
            continue
        start = next(iter(neighbours))
        visited = {start}
        stack = [start]
        while stack:
            for vertex in neighbours[stack.pop()]:
                if vertex not in visited:
                    visited.add(vertex)
                    stack.append(vertex)
        invalid[i] = len(visited) != len(neighbours)
    return invalid


def angle_defect_field(vertices, faces):
    tri = vertices[faces]
    face_area = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2
    if not np.all(face_area > np.finfo(float).eps):
        raise ValueError('Unexpected degenerate triangle in original exterior')
    edges = np.sort(np.vstack((faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]])), axis=1)
    unique_edges, incidence = np.unique(edges, axis=0, return_counts=True)
    boundary = np.unique(unique_edges[incidence == 1])
    nonmanifold_edge = incidence > 2
    invalid = invalid_links(faces, len(vertices))
    assert np.all(invalid[np.unique(unique_edges[incidence != 2])])
    angle_sum = np.zeros(len(vertices))
    area = np.zeros(len(vertices))
    triangle_angle_sum = np.zeros(len(faces))
    for local in range(3):
        left = tri[:, (local + 1) % 3] - tri[:, local]
        right = tri[:, (local + 2) % 3] - tri[:, local]
        angle = np.arctan2(np.linalg.norm(np.cross(left, right), axis=1), np.einsum('ij,ij->i', left, right))
        triangle_angle_sum += angle
        np.add.at(angle_sum, faces[:, local], angle)
        np.add.at(area, faces[:, local], face_area / 3)
    assert np.allclose(triangle_angle_sum, np.pi, atol=2e-12, rtol=0)
    assert np.isclose(area.sum(), face_area.sum(), atol=1e-10, rtol=1e-12)
    defect = 2 * np.pi - angle_sum
    euler = len(vertices) - len(unique_edges) + len(faces)
    discrepancy = None
    if not invalid.any():
        discrepancy = float(defect.sum() - 2 * np.pi * euler)
        assert abs(discrepancy) < 1e-8
    curvature = defect / area
    curvature[invalid] = np.nan
    return curvature, area, {
        'vertices': len(vertices),
        'triangles': len(faces),
        'edges': len(unique_edges),
        'boundary_edges': int((incidence == 1).sum()),
        'boundary_vertices_masked': len(boundary),
        'nonmanifold_edges': int(nonmanifold_edge.sum()),
        'vertices_masked_boundary_or_nonmanifold': int(invalid.sum()),
        'euler_characteristic': euler,
        'gauss_bonnet_residual_rad': discrepancy,
        'triangle_angle_sum_max_residual_rad': float(np.max(np.abs(triangle_angle_sum - np.pi))),
        'vertex_area_sum_source_units_squared': float(area.sum()),
    }


def weighted_percentile(values, weights, q):
    order = np.argsort(values)
    cdf = np.cumsum(weights[order])
    return float(values[order[np.searchsorted(cdf, q * cdf[-1])]])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('obj', type=Path)
    parser.add_argument('image', type=Path)
    args = parser.parse_args()
    vertices, quads = body_from_obj(args.obj)
    faces = triangulate(vertices, quads)
    curvature, areas, metadata = angle_defect_field(vertices, faces)
    mesh_test = pv.Icosphere(radius=2, nsub=3)
    test_field, test_areas, test_audit = angle_defect_field(mesh_test.points, mesh_test.faces.reshape(-1, 4)[:, 1:])
    assert abs(np.average(test_field, weights=test_areas) - .25) < .005
    metadata['sphere_self_test'] = {
        'radius': 2,
        'expected_curvature': .25,
        'area_weighted_curvature': float(np.average(test_field, weights=test_areas)),
        'gauss_bonnet_residual_rad': test_audit['gauss_bonnet_residual_rad'],
    }
    good = np.isfinite(curvature)
    limit = weighted_percentile(np.abs(curvature[good]), areas[good], .99)
    transition = weighted_percentile(np.abs(curvature[good]), areas[good], .65)
    assert limit > transition > 0
    display_limit = np.arcsinh(limit / transition)
    cmap = LinearSegmentedColormap.from_list('signed-K', ['#124573', '#4389b2', '#dce8de', '#df8759', '#861f16'])
    cmap.set_bad('#7f8988')
    view = vertices[:, [2, 1, 0]] * np.array([-1, 1, 1])
    view -= (view.max(axis=0) + view.min(axis=0)) / 2
    mesh = pv.PolyData(view, np.column_stack((np.full(len(faces), 3), faces)).ravel())
    mesh['Kmapped'] = np.arcsinh(curvature / transition)
    background = (0.970, 0.973, 0.965)
    plot = pv.Plotter(off_screen=True, window_size=(1800, 710))
    plot.set_background(background)
    plot.add_mesh(mesh, scalars='Kmapped', cmap=cmap, clim=(-display_limit, display_limit), nan_color='#7f8988',
                  lighting=False, show_scalar_bar=False, interpolate_before_map=True, n_colors=512)
    plot.camera_position = [(0, 0, 90), (0, 0, 0), (0, 1, 0)]
    plot.enable_parallel_projection()
    plot.camera.parallel_scale = max(np.ptp(view[:, 1]) / 2 * 1.1, np.ptp(view[:, 0]) / 2 * 1.05 * 710 / 1800)
    plot.enable_anti_aliasing('ssaa')
    plot.show(auto_close=False)
    raster = plot.screenshot(return_img=True)
    plot.close()

    paper = plt.figure(figsize=(12, 5.05), dpi=150, facecolor=background)
    picture = paper.add_axes([.015, .13, .97, .865])
    picture.imshow(raster)
    picture.axis('off')
    gradient = paper.add_axes([.235, .131, .53, .035])
    scalar = plt.cm.ScalarMappable(norm=Normalize(-display_limit, display_limit), cmap=cmap)
    bar = paper.colorbar(scalar, cax=gradient, orientation='horizontal', extend='both')
    inner_tick = 10.0 ** np.floor(np.log10(np.sqrt(limit * transition)))
    raw_ticks = np.array([-limit, -inner_tick, 0, inner_tick, limit])
    bar.set_ticks(np.arcsinh(raw_ticks / transition), labels=[f'{tick:.2g}' for tick in raw_ticks])
    bar.ax.tick_params(labelsize=12, length=3, pad=4, colors='#1e393e')
    bar.outline.set_linewidth(.45)
    bar.set_label('Gaussian curvature K (source unit⁻²)', fontsize=15, color='#1e393e', labelpad=8)
    paper.canvas.draw()
    rgba = np.asarray(paper.canvas.buffer_rgba())
    args.image.parent.mkdir(exist_ok=True, parents=True)
    Image.fromarray(rgba).convert('RGB').save(args.image, lossless=True, method=6)
    plt.close(paper)
    with args.obj.open('rb') as obj:
        obj_hash = hashlib.file_digest(obj, 'sha256').hexdigest()
    metadata.update({
        'source_filename': args.obj.name,
        'source_sha256': obj_hash,
        'source_object': 'bodymesh',
        'source_quads': len(quads),
        'scope': 'Complete external surface of the reference body asset. The separate oral, eye and scale-marker objects are excluded.',
        'provenance': 'The project attributes the reference asset to Shimada. DOI 10.26879/1502 discusses comparative body form.',
        'estimator': 'Interior vertex angle defect divided by incident triangle area apportioned one third per vertex. Original quads split along their shorter 3D diagonal. Source positions remain unchanged. Grey marks unsupported boundary or nonmanifold vertex links.',
        'orientation': 'Orthographic lateral view. Horizontal = −source Z, vertical = +source Y, viewing side = +source X. Snout left, dorsal fin up.',
        'units': 'inverse square of the uncalibrated native OBJ length unit',
        'display': {'transfer': 'asinh(K/transition)', 'symmetric_limit_raw': limit, 'transition_raw': transition,
                    'limit_definition': '99th surface-area-weighted percentile of |K|. Clipping is used only for display.'},
        'raw_vertex_K_minmax_source_units_inverse_squared': [float(np.nanmin(curvature)), float(np.nanmax(curvature))],
        'production_command': 'python scripts/render_shimada_gaussian_curvature.py /path/to/base_megalodon.obj design/megalodon/assets/study-entry/shimada-body-gaussian-curvature.webp',
    })
    args.image.with_suffix('.json').write_text(json.dumps(metadata, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(json.dumps(metadata, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
