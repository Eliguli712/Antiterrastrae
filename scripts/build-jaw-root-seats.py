"""Reconcile the CT display datum and construct the two Figure 8 root supports.

Inputs are the public Figure 8 registration.npz, gallery jaw .bin, and packed
CT exterior. Computations use millimetres. Exported geometry uses metres in
the untouched museum jaw frame. The support is a reconstructed interface.
"""

import argparse
import gzip
from hashlib import file_digest
import json
from pathlib import Path
import struct

import numpy as np
import pyvista as pv
from scipy.optimize import least_squares
from scipy.spatial import cKDTree


def read_assets(jaw_path, tooth_path, registration_path):
    data = np.load(registration_path)
    packed = gzip.decompress(tooth_path.read_bytes())
    magic, vertex_count, face_count, *bounds = struct.unpack_from("<4sII6d", packed)
    assert magic == b"MTX1"
    encoded = np.frombuffer(packed, "<u2", vertex_count * 3, 60).reshape(-1, 3)
    tooth = (np.asarray(bounds[:3]) + encoded * bounds[3:]).astype(np.float32)
    face_start = (60 + encoded.nbytes + 3) & ~3
    tooth_faces = np.frombuffer(packed, "<u4", face_count * 3, face_start).reshape(-1, 3)
    jaw_raw = jaw_path.read_bytes()
    assert jaw_raw[:4] == b"GWJ1"
    vertex_count, face_count, _, _ = struct.unpack_from("<IIII", jaw_raw, 4)
    jaw = np.frombuffer(jaw_raw, "<f4", vertex_count * 3, 20).reshape(-1, 3)
    jaw_faces = np.frombuffer(jaw_raw, "<u4", face_count * 3, 20 + 12 * vertex_count).reshape(-1, 3)
    return data, jaw.astype(np.float64) * 1000, jaw_faces, tooth.astype(np.float64) * 1000, tooth_faces


def calibrate_datum(high, low, faces):
    triangles = low[faces]
    centres = triangles.mean(1)
    area_vectors = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    area = np.linalg.norm(area_vectors, axis=1)
    assert np.all(area > 1e-9)
    normals = area_vectors / area[:, None]
    # Only the central shaft trains the translation. All root/crown ends and
    # every fourth remaining triangle are held out.
    train = (centres[:, 1] > -36) & (centres[:, 1] < -6) & (np.arange(len(centres)) % 4 != 0)
    tree = cKDTree(high)
    shift = ((low.min(0) + low.max(0)) - (high.min(0) + high.max(0))) / 2
    for _ in range(40):
        distance, nearest = tree.query(centres[train] - shift, workers=2)
        use = distance < .35
        axes = normals[train][use]
        rhs = np.einsum("ij,ij->i", centres[train][use] - high[nearest[use]], axes)
        weights = np.sqrt(area[train][use])
        weights /= weights.mean()
        updated = least_squares(lambda x: weights * (axes @ x - rhs), shift,
                                loss="soft_l1", f_scale=.035).x
        converged = np.linalg.norm(updated - shift) < .00001
        shift = updated
        if converged:
            break

    def measure(samples):
        return {name: float(np.quantile(tree.query(samples - delta, workers=2)[0], .95))
                for name, delta in (("before", np.zeros(3)), ("after", shift))}

    held = triangles[~train]
    held_centres = measure(centres[~train])
    held_edges = measure((held + np.roll(held, 1, axis=1)).reshape(-1, 3) / 2)
    assert held_centres["after"] < .11 and held_edges["after"] < .12
    return shift, {"centroidCount": int((~train).sum()), "edgeMidpointCount": int(3 * (~train).sum()),
                   "centroidP95Mm": held_centres, "edgeMidpointP95Mm": held_edges}


def mesh_patch(points, faces, bounds):
    inside = np.all((points >= bounds[0]) & (points <= bounds[1]), axis=1)
    faces = faces[inside[faces].any(1)]
    used, indices = np.unique(faces.ravel(), return_inverse=True)
    local_faces = indices.reshape(-1, 3)
    local = points[used]
    polygon_count = np.full(len(local_faces), 3)
    surface = pv.PolyData(local, np.column_stack([polygon_count, local_faces]).ravel())
    oriented = local[local_faces]
    normals = np.cross(oriented[:, 1] - oriented[:, 0], oriented[:, 2] - oriented[:, 0])
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    return surface, normals


def face_grid(vertices, subdivisions):
    points = vertices[0] + np.array([(i, j) for i in range(subdivisions + 1)
                              for j in range(subdivisions + 1 - i)]) @ (
                                  (vertices[1:] - vertices[0]) / subdivisions)
    corner = {p: k for k, p in enumerate((i, j) for i in range(subdivisions + 1)
                                         for j in range(subdivisions + 1 - i))}
    faces = []
    for i in range(subdivisions):
        for j in range(subdivisions - i):
            a, b, c = corner[i, j], corner[i + 1, j], corner[i, j + 1]
            faces.append([a, b, c])
            if i + j < subdivisions - 1:
                faces.append([b, corner[i + 1, j + 1], c])
    return points, np.array(faces)


def support_lobe(jaw, jaw_faces, tooth, tooth_faces, data, side):
    selected = data["root_face_side"] == side
    projected = data["projected_points_m"][selected] * 1000
    root_seed = data["posed_root_points_m"][selected] * 1000
    face_ids = data["projection_face_ids"][selected]
    jet = jaw[jaw_faces[face_ids]]
    recovered = np.einsum("ij,ijk->ik", data["barycentric_weights"][selected], jet)
    assert np.max(np.linalg.norm(recovered - projected, axis=1)) < .0001
    minimum = np.minimum(projected.min(0), root_seed.min(0)) - 3
    maximum = np.maximum(projected.max(0), root_seed.max(0)) + 3
    root_surface, root_normals = mesh_patch(tooth, tooth_faces, (minimum, maximum))
    jaw_seed_tree = cKDTree(projected)
    root_seed_tree = cKDTree(root_seed)
    sampled_faces = []
    raw_gaps = data["bridge_distances_m"][selected] * 1000
    for face in jaw[jaw_faces[np.unique(face_ids)]]:
        normal = np.cross(face[1] - face[0], face[2] - face[0])
        normal /= np.linalg.norm(normal)
        points, ids = face_grid(face, 12)
        nearest_face, closest = root_surface.find_closest_cell(points, return_closest_point=True)
        offset = closest - points
        dist = np.linalg.norm(offset, axis=1)
        direction = offset / np.maximum(dist[:, None], 1e-9)
        valid = (
            (jaw_seed_tree.query(points)[0] <= .55)
            & (root_seed_tree.query(closest)[0] <= .70)
            & (dist > .018) & (dist <= raw_gaps.max() + .15)
            & (direction @ normal >= .20)
            & (np.einsum("ij,ij->i", root_normals[nearest_face], -direction) >= .28)
        )
        sampled_faces.append((points, closest, ids, normal, valid))
    # A top face's interpolant must stay within tolerance at three edge
    # midpoints and the centroid. Those locations are never used as vertices.
    bary = np.array([[.5, .5, 0], [.5, 0, .5], [0, .5, .5], [1 / 3, 1 / 3, 1 / 3]])
    vertices, mapped, triangles, point_indices = [], [], [], {}
    patch_triangle_count = sum(len(entry[2]) for entry in sampled_faces)
    candidate_area = 0.
    overlap_count, overlap_area, tested_area = 0, 0., 0.
    for points, closest, ids, normal, valid in sampled_faces:
        original_tri = points[ids]
        face_areas = np.linalg.norm(np.cross(original_tri[:, 1] - original_tri[:, 0],
                                            original_tri[:, 2] - original_tri[:, 0]), axis=1) / 2
        centroids = original_tri.mean(1)
        near_seed = jaw_seed_tree.query(centroids)[0] <= .55
        _, on_root = root_surface.find_closest_cell(centroids, return_closest_point=True)
        normal_depth = (on_root - centroids) @ normal
        overlap = near_seed & (normal_depth < -.018) & (root_seed_tree.query(on_root)[0] <= .70)
        overlap_count += int(overlap.sum())
        overlap_area += float(face_areas[overlap].sum())
        tested_area += float(face_areas[near_seed].sum())
        candidates = valid[ids].all(1)
        ids = ids[candidates]
        candidate_area += float(face_areas[candidates].sum())
        if not len(ids):
            continue
        inner_jaw = np.einsum("ki,fij->fkj", bary, points[ids])
        inner_tooth = np.einsum("ki,fij->fkj", bary, closest[ids])
        _, on_tooth = root_surface.find_closest_cell(inner_tooth.reshape(-1, 3), return_closest_point=True)
        error = np.linalg.norm(inner_tooth.reshape(-1, 3) - on_tooth, axis=1).reshape(-1, 4)
        shell_gap = (on_tooth.reshape(-1, 4, 3) - inner_jaw) @ normal
        ids = ids[(error <= .035).all(1) & (shell_gap > .007).all(1)]
        for row in ids:
            top = closest[row]
            if np.linalg.norm(np.cross(top[1] - top[0], top[2] - top[0])) < 1e-8:
                continue
            keys = np.rint(points[row] * 1e8).astype(np.int64)
            face = []
            for k, vertex_id in zip(keys, row, strict=True):
                idx = point_indices.get(tuple(k))
                if idx is None:
                    idx = len(vertices)
                    point_indices[tuple(k)] = idx
                    vertices.append(points[vertex_id])
                    mapped.append(closest[vertex_id])
                face.append(idx)
            triangles.append(face)
    bottom = np.array(triangles)
    assert len(bottom) >= 4, side
    jaw_vertices = np.array(vertices)
    tooth_vertices = np.array(mapped)
    # Bottom and top use opposite winding; exposed boundary edges define walls.
    top = bottom + len(jaw_vertices)
    edges = bottom[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2)
    _, edge_inv, counts = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True, return_counts=True)
    assert counts.max() <= 2
    boundary = edges[counts[edge_inv] == 1]
    offset = len(jaw_vertices)
    walls = np.concatenate([np.column_stack([boundary[:, 0], boundary[:, 1], boundary[:, 1] + offset]),
                            np.column_stack([boundary[:, 0], boundary[:, 1] + offset, boundary[:, 0] + offset])])
    faces = np.concatenate([bottom[:, ::-1], top, walls])
    combined = (np.concatenate([jaw_vertices, tooth_vertices]) / 1000).astype(np.float32)
    # Independent check after the Float32 web roundtrip. Probe each plate at
    # edge midpoints and centroids against the original triangle surfaces.
    rounded = combined.astype(np.float64) * 1000
    jaw_surface, _ = mesh_patch(jaw, jaw_faces, (minimum, maximum))
    held_out = np.array([[.6, .2, .2], [.2, .6, .2], [.2, .2, .6],
                         [.2, .8, 0], [0, .2, .8], [.8, 0, .2]])

    def verify(plate, source, locations):
        probes = np.einsum("ki,fij->fkj", locations, rounded[plate]).reshape(-1, 3)
        _, projected = source.find_closest_cell(probes, return_closest_point=True)
        return float(np.linalg.norm(probes - projected, axis=1).max())

    faces_points = jaw_vertices[bottom]
    area = np.linalg.norm(np.cross(faces_points[:, 1] - faces_points[:, 0],
                                   faces_points[:, 2] - faces_points[:, 0]), axis=1).sum() / 2
    jaw_max = verify(bottom, jaw_surface, bary)
    tooth_max = verify(top, root_surface, bary)
    jaw_held = verify(bottom, jaw_surface, held_out)
    tooth_held = verify(top, root_surface, held_out)
    assert jaw_max <= .0001 and tooth_max <= .036
    assert jaw_held <= .0001 and tooth_held <= .050
    check_edges = faces[:, [0, 1, 1, 2, 2, 0]].reshape(-1, 2)
    _, edge_ids, counts = np.unique(np.sort(check_edges, axis=1), axis=0,
                                    return_inverse=True, return_counts=True)
    assert np.all(counts == 2), f"Lobe {side} support contains an open or nonmanifold edge"
    assert np.all(np.bincount(edge_ids, weights=np.sign(check_edges[:, 0] - check_edges[:, 1])) == 0)
    return combined, faces, {
        "paperFootprintPoints": int(selected.sum()), "sampledJawTriangles": patch_triangle_count,
        "supportFaces": int(len(faces)), "testedFootprintAreaMm2": tested_area,
        "estimatedWallSideOverlapAreaMm2": overlap_area,
        "candidateOverlapCentroids": overlap_count, "eligibleGapAreaMm2": candidate_area,
        "supportedAreaMm2": float(area), "jawContactMaxErrorMm": jaw_max,
        "toothContactMaxErrorMm": tooth_max,
        "centroidAndMidpointProbesPerSurface": 4 * len(bottom),
        "heldOutProbesPerSurface": len(held_out) * len(bottom),
        "jawHeldOutMaxErrorMm": jaw_held, "toothHeldOutMaxErrorMm": tooth_held,
        "largestSupportConnectorMm": float(np.linalg.norm(tooth_vertices - jaw_vertices, axis=1).max()),
    }


def build(jaw_path, tooth_path, registration_path, output):
    data, jaw, jaw_faces, tooth, tooth_faces = read_assets(jaw_path, tooth_path, registration_path)
    rotation = data["reference_rotation"]
    assert abs(np.linalg.det(rotation) - 1) < 1e-12
    np.testing.assert_allclose(rotation @ rotation.T, np.eye(3), atol=1e-12)
    low = (data["tooth_points_m"] - data["tooth_root_centre_m"]) @ rotation.T * 1000
    correction, audit = calibrate_datum(tooth, low, data["tooth_boundary_faces"])
    # Match the browser's Float32 translation, then use the exact archived pose.
    tooth = (tooth / 1000 + correction / 1000).astype(np.float32).astype(np.float64) * 1000
    tooth += data["reference_location_m"] * 1000
    parts = []
    for side in (0, 1):
        parts.append(support_lobe(jaw, jaw_faces, tooth, tooth_faces, data, side))

    def digest(path):
        with path.open("rb") as stream:
            return file_digest(stream, "sha256").hexdigest()

    payload = {
        "toothCorrectionM": (correction / 1000).tolist(),
        "vertices": np.concatenate([parts[0][0], parts[1][0]]).ravel().tolist(),
        "indices": np.concatenate([parts[0][1], parts[1][1] + len(parts[0][0])]).ravel().tolist(),
        "statistics": {
            "rootBaseScale": 1, "paperRootSpanMm": float(data["rotation_length_m"] * 1000),
            "paperFootprintRmsMm": float(1000 * np.sqrt(np.average(
                data["bridge_distances_m"] ** 2, weights=data["root_face_area_m2"]))),
            "paperFootprintMaxMm": float(1000 * data["bridge_distances_m"].max()),
            "highResolutionDatum": audit,
            "lobes": [part[2] for part in parts],
            "sourceSha256": {"jaw": digest(jaw_path), "tooth": digest(tooth_path),
                             "registration": digest(registration_path)},
        },
    }
    def flat_rows(values, per_line, precision):
        return ",\n".join(
            "    " + ", ".join(format(value, precision) for value in values[offset:offset + per_line])
            for offset in range(0, len(values), per_line)
        )

    parts_text = [
        "// Generated by scripts/build-jaw-root-seats.py from the Figure 8 reference.",
        "export const rootSeatSupports = {",
        "  toothCorrectionM: [" + ", ".join(format(v, ".17g") for v in payload["toothCorrectionM"]) + "],",
        "  vertices: [\n" + flat_rows(payload["vertices"], 9, ".10g") + "\n  ],",
        "  indices: [\n" + flat_rows(payload["indices"], 18, "d") + "\n  ],",
        "  statistics: " + json.dumps(payload["statistics"], indent=2).replace("\n", "\n  "),
        "};",
    ]
    output.write_text("\n".join(parts_text) + "\n")
    print(json.dumps({"bytes": output.stat().st_size, "toothCorrectionM": payload["toothCorrectionM"],
                      "statistics": payload["statistics"]}, indent=2), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jaw_bin", type=Path)
    parser.add_argument("tooth_exterior", type=Path)
    parser.add_argument("registration", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.jaw_bin, args.tooth_exterior, args.registration, args.output)
