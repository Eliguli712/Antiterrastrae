"""Check of the print files as delivered (print/*.stl): every body closed and consistently oriented with positive
volume, and, on 20 000 random faces per file, the winding just behind and in front of each face (exact, wind.py):
the share of faces next to negative winding (where slicers with the non-zero and the positive fill rule would differ)
and how far such regions reach. Overlapping bodies (a label on its bone, the vertebrae of one rigid segment) give
winding 2, which every fill rule except even-odd prints as solid.
python3 stl_check.py -> stl_check.json"""
import sys; sys.argv = [sys.argv[0]]
from common import *
from wind import winding, DIRS
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import json, os, glob, struct


def read_stl(fn):
    b = open(fn, 'rb').read(); n = struct.unpack('<I', b[80:84])[0]
    a = np.frombuffer(b[84:84 + n * 50], dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]))
    T = a['v'].reshape(-1, 3).astype(float); V, inv = np.unique(T, axis=0, return_inverse=True); return V, inv.reshape(-1, 3)


out = {}
for fn in sorted(glob.glob(SP + 'mount2/print/*.stl')):
    V, F = read_stl(fn); nm = os.path.basename(fn)
    k, lab = connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(len(V), len(V))), directed=False)
    fl = lab[F[:, 0]]
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = E[:, 0].astype(np.int64) * len(V) + E[:, 1]
    rkey = E[:, 1].astype(np.int64) * len(V) + E[:, 0]
    u, c = np.unique(key, return_counts=True); twin = np.isin(key, rkey)
    vols = np.bincount(fl, weights=np.einsum('ij,ij->i', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])) / 6.0)
    nb = int(len(np.unique(fl)))
    rng = np.random.default_rng(0); s = rng.choice(len(F), min(20000, len(F)), replace=False)
    T = V[F[s]]; C = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar[:, None], 1e-18)
    wm = np.zeros((3, len(s)), np.int32); wp = np.zeros((3, len(s)), np.int32)
    for j, d in enumerate(DIRS):
        wm[j] = winding(V, F, C - 2e-4 * n, d); wp[j] = winding(V, F, C + 2e-4 * n, d)
    wm = np.median(wm, 0); wp = np.median(wp, 0); ok = ar > 2e-7
    neg = ok & ((wm <= -1) | (wp <= -1))
    out[nm] = dict(bodies=nb, tris=int(len(F)), open_or_flipped_edges=int((~twin).sum() + (c > 1).sum()), neg_volume_bodies=int((vols[np.unique(fl)] <= 0).sum()),
                   faces_sampled=int(ok.sum()), neg_share=round(float(neg.sum() / max(1, ok.sum())), 5), w2_share=round(float((ok & (wm >= 2)).sum() / max(1, ok.sum())), 4))
    print(nm, out[nm], flush=True)
json.dump(out, open(SP + 'mount2/stl_check.json', 'w'), indent=0)
