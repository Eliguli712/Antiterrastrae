#!/usr/bin/env python3
"""Tetrahedralize the fluid outside an indexed and certified shark exterior."""
import argparse
import json
from pathlib import Path
import gmsh
import numpy as np
import trimesh

from make_case import LENGTH


def generate(surface, output, threads, level):
    mesh = trimesh.load(surface, process=False, force="mesh")
    if not mesh.is_volume or mesh.body_count != 1:
        raise ValueError("The exterior must be one closed, outward-wound positive-volume shell")
    extent = np.array([2.5, 5.5, 2.5]) * LENGTH
    minus, plus, side = extent
    xyz = [(-minus, -side, -side), (plus, -side, -side),
           (plus, side, -side), (-minus, side, -side),
           (-minus, -side, side), (plus, -side, side),
           (plus, side, side), (-minus, side, side)]
    faces = [(0, 4, 7, 3), (1, 2, 6, 5), (0, 1, 5, 4),
             (3, 7, 6, 2), (0, 3, 2, 1), (4, 5, 6, 7)]

    gmsh.initialize()
    try:
        gmsh.model.add("Shimada exterior")
        inner = gmsh.model.addDiscreteEntity(2)
        geo = gmsh.model.geo
        vertices = [geo.addPoint(*p, 6 / level) for p in xyz]
        edges = {}

        def line(a, b):
            if (a, b) in edges:
                return edges[a, b]
            if (b, a) in edges:
                return -edges[b, a]
            tag = geo.addLine(vertices[a], vertices[b])
            edges[a, b] = tag
            return tag

        outer = []
        for face in faces:
            loop = geo.addCurveLoop([line(i, j) for i, j in zip(face, face[1:] + face[:1])])
            outer.append(geo.addPlaneSurface([loop]))
        shell = geo.addSurfaceLoop(outer)
        wall = geo.addSurfaceLoop([inner])
        fluid = geo.addVolume([shell, wall])
        geo.synchronize()
        tags = np.arange(1, len(mesh.vertices) + 1, dtype=np.int64)
        gmsh.model.mesh.addNodes(2, inner, tags, mesh.vertices.ravel())
        gmsh.model.mesh.addElementsByType(inner, 2, [], (mesh.faces + 1).ravel())
        for name, patches in {"inlet": outer[:1], "outlet": outer[1:2],
                              "farfield": outer[2:], "shark": [inner]}.items():
            gmsh.model.addPhysicalGroup(2, patches, name=name)
        gmsh.model.addPhysicalGroup(3, [fluid], name="fluid")
        # Distance field from explicitly embedded source wall vertices. Turning
        # off the generic size-extension rule prevents overrefining the farfield.
        near = gmsh.model.mesh.field.add("Box")
        minv, maxv = mesh.bounds
        for i, axis in enumerate("XYZ"):
            gmsh.model.mesh.field.setNumber(near, axis + "Min", minv[i] - 1.8)
            gmsh.model.mesh.field.setNumber(near, axis + "Max", maxv[i] + (12 if i == 0 else 1.8))
        gmsh.model.mesh.field.setNumber(near, "VIn", .44 / level)
        gmsh.model.mesh.field.setNumber(near, "VOut", 6 / level)
        gmsh.model.mesh.field.setNumber(near, "Thickness", 8)
        gmsh.model.mesh.field.setAsBackgroundMesh(near)
        for k, value in {"General.NumThreads": threads, "Mesh.Algorithm3D": 1, "Mesh.MshFileVersion": 2.2,
                         "Mesh.Binary": 0, "Mesh.MeshSizeExtendFromBoundary": 0, "Mesh.MeshSizeFromPoints": 0,
                         "Mesh.MeshSizeFromCurvature": 0}.items():
            gmsh.option.setNumber(k, value)
        gmsh.model.mesh.generate(3)

        element_types, element_tags, node_tags = gmsh.model.mesh.getElements(3, fluid)
        if list(element_types) != [4] or len(element_tags[0]) == 0:
            raise ValueError("The volume must consist entirely of linear tetrahedra")
        wall_conn = gmsh.model.mesh.getElementsByType(2, inner)[1].reshape(-1, 3)
        if len(wall_conn) != len(mesh.faces):
            raise ValueError("Gmsh changed the number of wall faces")
        used = np.unique(wall_conn)
        all_nodes, coords, _ = gmsh.model.mesh.getNodes()
        sort = np.argsort(all_nodes)
        wall_xyz = coords.reshape(-1, 3)[sort[np.searchsorted(all_nodes[sort], used)]]
        from scipy.spatial import cKDTree
        delta, nearest = cKDTree(mesh.vertices).query(wall_xyz)
        native_faces = {tuple(row) for row in np.sort(mesh.faces, axis=1)}
        replay_faces = {tuple(row) for row in np.sort(nearest[np.searchsorted(used, wall_conn)], axis=1)}
        if delta.max() > 1e-10 or replay_faces != native_faces:
            raise ValueError("Gmsh changed the certified shark wall geometry")
        quality = gmsh.model.mesh.getElementQualities(element_tags[0], "minSICN")
        report = {"surface_faces_exact": len(wall_conn), "tetrahedra": len(quality),
                  "minimum_signed_inverse_condition_number": float(np.min(quality)),
                  "wall_vertex_max_deviation_m": float(delta.max()), "grid_factor": level}
        if np.min(quality) <= 0:
            raise ValueError(f"Volume contains inverted or zero-quality tetrahedra: {report}")

        gmsh.write(str(output))
        output.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n")
    finally:
        gmsh.finalize()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("surface", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--grid-factor", type=float, default=1.0)
    args = parser.parse_args()
    generate(args.surface, args.output, args.threads, args.grid_factor)


if __name__ == "__main__":
    main()
