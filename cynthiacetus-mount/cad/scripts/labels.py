"""Raised engineering lettering (single-stroke, ISO 3098 type B proportions: stroke = h/10 -> 0.4 mm at 2.5 mm... here
the stroke is fixed at one nozzle width, 0.42 mm) conforming to the bone surface: the letters stand LIFT mm proud of the
local surface and reach EMBED mm into it, so the slicer prints them as one with the bone.
place(code, V, F, text, ...) -> (V, F) of the lettering, in the mount frame."""
import numpy as np
from common import unit
from scipy.spatial import cKDTree
from vox import Grid, occupancy_vote, sdf_from_occ, mesh_from_sdf, surface_points
import pip_edit as pe

LIFT, EMBED, STROKE = 0.40, 0.60, 0.42
# glyphs on a 4 x 6 box (x right, y up), polylines
G = {
    '0': [[(0, 1), (0, 5), (1, 6), (3, 6), (4, 5), (4, 1), (3, 0), (1, 0), (0, 1)], [(0, 1), (4, 5)]],
    '1': [[(1, 5), (2, 6), (2, 0)], [(1, 0), (3, 0)]],
    '2': [[(0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (0, 0), (4, 0)]],
    '3': [[(0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (3, 3), (1.5, 3)], [(3, 3), (4, 2), (4, 1), (3, 0), (1, 0), (0, 1)]],
    '4': [[(3, 0), (3, 6), (0, 2), (4, 2)]],
    '5': [[(4, 6), (0, 6), (0, 3.5), (3, 3.5), (4, 2.5), (4, 1), (3, 0), (1, 0), (0, 1)]],
    '6': [[(4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2.5), (3, 3.5), (0, 3.5)]],
    '7': [[(0, 6), (4, 6), (1.5, 0)]],
    '8': [[(1, 3), (0, 4), (0, 5), (1, 6), (3, 6), (4, 5), (4, 4), (3, 3), (1, 3), (0, 2), (0, 1), (1, 0), (3, 0), (4, 1), (4, 2), (3, 3)]],
    '9': [[(4, 2.5), (1, 2.5), (0, 3.5), (0, 5), (1, 6), (3, 6), (4, 5), (4, 1), (3, 0), (1, 0), (0, 1)]],
    'A': [[(0, 0), (2, 6), (4, 0)], [(0.7, 2), (3.3, 2)]],
    'B': [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3), (0, 3)], [(3, 3), (4, 2), (4, 1), (3, 0), (0, 0)]],
    'C': [[(4, 5), (3, 6), (1, 6), (0, 5), (0, 1), (1, 0), (3, 0), (4, 1)]],
    'L': [[(0, 6), (0, 0), (4, 0)]],
    'M': [[(0, 0), (0, 6), (2, 2.5), (4, 6), (4, 0)]],
    'R': [[(0, 0), (0, 6), (3, 6), (4, 5), (4, 4), (3, 3), (0, 3)], [(2, 3), (4, 0)]],
    'T': [[(0, 6), (4, 6)], [(2, 6), (2, 0)]],
    '-': [[(0.8, 3), (3.2, 3)]],
}


def segments(text, height):
    """2D stroke segments (k, 2, 2) of a string, cap height `height`, centred at the origin."""
    s = height / 6.0; adv = 5.6 * s; segs = []
    for i, ch in enumerate(text):
        for pl in G.get(ch.upper(), []):
            for a, b in zip(pl[:-1], pl[1:]):
                segs.append([(i * adv + a[0] * s, a[1] * s), (i * adv + b[0] * s, b[1] * s)])
    segs = np.array(segs, float); w = (len(text) - 1) * adv + 4 * s
    segs[..., 0] -= w / 2; segs[..., 1] -= height / 2
    return segs, w


def seg_dist2(P, S):
    """min distance from 2D points P (n,2) to segments S (k,2,2)."""
    d = np.full(len(P), 1e9)
    for a, b in S:
        ab = b - a; t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(P - (a + t[:, None] * ab), axis=1))
    return d


def find_spot(V, F, height, width, up, avoid=None, prefer=None, rng=None, rect=False):
    """a flat patch for the label: surface points whose normal looks sideways or up in print (n . up > -0.3), with the
    surface within 0.2 mm of the tangent plane over the label footprint; avoid(P) -> bool excludes zones.
    Returns (centre, normal, u-axis) or None."""
    P = surface_points(V, F, 0.25)
    tr = cKDTree(V); _, iv = tr.query(P)
    N = pe.vertex_normals(V, F)[iv] if hasattr(pe, 'vertex_normals') else None
    if N is None:
        from cad_export import vertex_normals; N = vertex_normals(V, F)[iv]
    ok = (N @ up > -0.3)
    if avoid is not None: ok &= ~avoid(P)
    cand = np.nonzero(ok)[0]
    if prefer is not None and len(cand): cand = cand[np.argsort(-prefer(P[cand]))]
    tp = cKDTree(P); best = None
    if prefer is None and len(cand) > 1500: cand = np.random.default_rng(0).choice(cand, 1500, replace=False)
    else: cand = cand[:2500]
    rad = 0.5 * np.hypot(width, height) + 0.2
    if rect:                                     # rectangular footprint along the bone's own length (ribs, thin bones)
        su, sv = np.meshgrid(np.linspace(-width / 2, width / 2, 9), np.linspace(-height / 2, height / 2, 3), indexing='ij'); S2 = np.c_[su.ravel(), sv.ravel()]
        for i in cand:
            c, n = P[i], N[i]; nb = tp.query_ball_point(c, max(3.5, rad + 0.5))
            if len(nb) < 12: continue
            Q = P[nb] - c; Qt = Q - np.outer(Q @ n, n); w_, v_ = np.linalg.eigh(Qt.T @ Qt); u = unit(v_[:, -1] - (v_[:, -1] @ n) * n); v = np.cross(n, u)
            inr = (np.abs(Q @ u) <= width / 2 + 0.25) & (np.abs(Q @ v) <= height / 2 + 0.25) & (np.abs(Q @ n) < 0.9) & (N[nb] @ n > 0.2)   # this face only
            if inr.sum() < 10: continue
            q2 = np.c_[Q[inr] @ u, Q[inr] @ v]; dn = Q[inr] @ n
            if np.abs(dn).max() > 0.45: continue
            if cKDTree(q2).query(S2)[0].max() > 0.3: continue                    # footprint covered by the bone
            nm = N[nb][inr] @ n
            if np.percentile(nm, 5) < 0.55: continue
            score = np.abs(dn).max() + (1 - nm.mean()) - 0.2 * (n @ up)
            if best is None or score < best[0]: best = (score, c, n, u)
        if best is None: return None
        return best[1], best[2], best[3]
    for i in cand:
        c, n = P[i], N[i]
        nb = tp.query_ball_point(c, rad)
        if len(nb) < 8: continue
        Q = P[nb] - c; dn = Q @ n
        # the footprint must be covered by surface (no label hanging over an edge) and not curve away too much
        r2 = np.linalg.norm(Q - np.outer(dn, n), axis=1)
        if r2.max() < 0.85 * rad or np.abs(dn).max() > 1.3: continue
        nm = N[nb] @ n
        if np.percentile(nm, 5) < 0.4: continue
        score = np.abs(dn).max() + (1 - nm.mean()) - 0.2 * (n @ up)
        if best is None or score < best[0]: best = (score, c, n)
        if prefer is not None and best is not None: break
    if best is None: return None
    _, c, n = best
    ax = np.array([0, 0, 1.0]) if abs(n[2]) < 0.9 else np.array([1.0, 0, 0])
    u = np.cross(ax, n); u /= np.linalg.norm(u)
    return c, n, u


def make(V, F, text, c, n, u, height, h=0.06):
    """lettering mesh conforming to the bone: inside the stroke prism, between EMBED under and LIFT over the surface."""
    segs, w = segments(text, height); v = np.cross(n, u)
    R = max(w, height) / 2 + 1.0
    g = Grid(c - R - 1.0, c + R + 1.0, h)
    keep = np.linalg.norm(V[F].mean(1) - c, axis=1) < 1.8 * R + 3.0; Vb, Fb = V, F[keep]
    S = sdf_from_occ(occupancy_vote(Vb, Fb, g), h)
    X, Y, Z = g.coords(); P = np.stack([X, Y, Z], -1).reshape(-1, 3); Q = P - c
    d2 = seg_dist2(np.c_[Q @ u, Q @ v], segs) - STROKE / 2
    sb = S.reshape(-1)
    body = np.maximum(d2, np.maximum(sb - LIFT, -sb - EMBED))
    body = np.maximum(body, np.abs(Q @ n) - (LIFT + EMBED + 1.0))
    Vt, Ft = mesh_from_sdf(body.reshape(S.shape), g, level=0.0); Vt, Ft = pe.weld(Vt, Ft)
    if len(Ft) > 6000: Vt, Ft = pe.simplify_fast(Vt, Ft, 6000, max_err=0.01)
    return Vt, Ft
