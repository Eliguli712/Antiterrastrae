"""Where the inverted pockets (negative winding) that untangle.py had to leave (locked zones) are, and how big:
volume of the region with winding <= -1, how far it reaches out from the real surface, and whether it lies in a
spine-joint zone, at a pin hole, or within 0.5 mm of a neighbouring bone (where a non-zero-rule slicer would fill a gap).
python3 pocket_where.py CODE ... | LEFT -> pocket_where.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
import final_meshes as FMX
from wind import winding, DIRS, boundary_faces
from untangle import bad_faces
from file_relief import PINS
from blocks import SPC
import json, os, glob


def reach(V, F):
    """how far the regions of negative winding reach out from the real boundary (0 if none)."""
    from robust_in import samples_with_normals
    from scipy.spatial import cKDTree
    bf, _ = bad_faces(V, F)
    if not len(bf): return 0.0
    P0, N0 = samples_with_normals(V, F[bf], 0.03)
    Q = np.vstack([P0 + t * N0 for t in (-0.3, -0.2, -0.1, -0.05, -0.02, 0.02, 0.05, 0.1, 0.2, 0.3)])
    neg = np.zeros(len(Q), np.int32)
    for d in DIRS:
        for i in range(0, len(Q), 200000): neg[i:i + 200000] += winding(V, F, Q[i:i + 200000], d) <= -1
    Pk = Q[neg >= 2]
    if not len(Pk): return 0.0
    fb = boundary_faces(V, F); tb = cKDTree(surface_points(V, F[fb], 0.02)); return float(tb.query(Pk)[0].max())


def pockets(code, h=0.02):
    V, F = FMX.mesh(code); bf, info = bad_faces(V, F)
    if not len(bf): return dict(code=code, pocket_faces=0)
    from robust_in import samples_with_normals
    from scipy.spatial import cKDTree
    P0, N0 = samples_with_normals(V, F[bf], 0.03)
    Q = np.vstack([P0 + t * N0 for t in (-0.3, -0.2, -0.1, -0.05, -0.02, 0.02, 0.05, 0.1, 0.2, 0.3)])
    neg = np.zeros(len(Q), np.int32)
    for d in DIRS:
        for i in range(0, len(Q), 200000): neg[i:i + 200000] += winding(V, F, Q[i:i + 200000], d) <= -1
    Pk = Q[neg >= 2]
    ar = np.linalg.norm(np.cross(V[F[bf, 1]] - V[F[bf, 0]], V[F[bf, 2]] - V[F[bf, 0]]), axis=1).sum() / 2
    rep = dict(code=code, pocket_faces=int(len(bf)), pocket_face_mm2=round(float(ar), 3), neg_points=int(len(Pk)))
    if not len(Pk): return rep
    fb = boundary_faces(V, F); tb = cKDTree(surface_points(V, F[fb], 0.02)); rep['reach_mm'] = round(float(tb.query(Pk)[0].max()), 3)
    v = FMX.C2V.get(code); inj = np.zeros(len(Pk), bool)
    if v:
        import thick2_run as TR
        for k in TR.HJ:
            if v in k.split('|'): inj |= TR.in_check_zone(Pk, k, 0.2)
    atpin = np.zeros(len(Pk), bool)
    for p0, ax, L, R in PINS:
        d = Pk - p0; t = d @ ax; r = np.linalg.norm(d - t[:, None] * ax, axis=1); atpin |= (t > -0.8) & (t < L + 0.8) & (r < R + 0.45)
    rep.update(in_joint_zone=round(float(inj.mean()), 3), at_pin=round(float(atpin.mean()), 3))
    # neighbours within 0.5 mm of the pocket
    near = []
    for c2 in FMX.all_codes():
        if c2 == code: continue
        V2, F2 = FMX.mesh(c2)
        if np.any(V2.min(0) > Pk.max(0) + 0.6) or np.any(V2.max(0) < Pk.min(0) - 0.6): continue
        P2 = surface_points(V2, F2, 0.05); P2 = P2[np.all((P2 > Pk.min(0) - 0.6) & (P2 < Pk.max(0) + 0.6), axis=1)]
        if len(P2) and cKDTree(P2).query(Pk)[0].min() < 0.5: near.append(c2)
    rep['near'] = near
    return rep


if __name__ == '__main__':
    OUTF = SP + 'mount2/pocket_where.json'
    if args == ['ALL']:
        args = FMX.all_codes(); OUTF = SP + 'mount2/pocket_where_final.json'
    if args == ['LEFT']:
        U = {}
        for f in glob.glob(SP + 'mount2/untangle_*of2.json'): U.update(json.load(open(f)))
        args = sorted(c for c, r in U.items() if r.get('bad_after', 0) > 0)
    out = {}
    for c in args:
        out[c] = pockets(c); print(json.dumps(out[c]), flush=True)
        json.dump(out, open(OUTF, 'w'), indent=0)
