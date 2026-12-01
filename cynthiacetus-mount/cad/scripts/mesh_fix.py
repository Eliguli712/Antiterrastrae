"""Closing of the added parts before they are written: vertices within 1e-5 mm welded, faces that collapse dropped, and
small holes (boundary loops of at most 24 edges, e.g. the J0 tongue of v2) closed by a fan, oriented with the rest."""
import numpy as np


def weld(V, F, tol=1e-5):
    Vr = np.round(np.asarray(V, float) / tol).astype(np.int64)
    _, idx, inv = np.unique(Vr, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    F2 = inv[F]; deg = (F2[:, 0] == F2[:, 1]) | (F2[:, 1] == F2[:, 2]) | (F2[:, 0] == F2[:, 2])
    return np.asarray(V, float)[idx], F2[~deg]


def open_edges(V, F):
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = E[:, 0].astype(np.int64) * len(V) + E[:, 1]
    rk = E[:, 1].astype(np.int64) * len(V) + E[:, 0]
    return E[~np.isin(k, rk)]


def close_small(V, F, maxlen=24):
    B = open_edges(V, F)
    if not len(B): return V, F, 0
    nxt = {}
    for a, b in B: nxt.setdefault(int(a), []).append(int(b))
    used = set(); add = []; V = list(map(tuple, V)); nloops = 0
    for a0 in list(nxt):
        for b0 in list(nxt[a0]):
            if (a0, b0) in used: continue
            loop = [a0]; a, b = a0, b0; ok = True
            while True:
                used.add((a, b)); loop.append(b)
                if b == a0: break
                c = [x for x in nxt.get(b, []) if (b, x) not in used]
                if not c or len(loop) > maxlen + 1: ok = False; break
                a, b = b, c[0]
            if not ok or len(loop) < 4: continue
            ring = loop[:-1]; cen = np.mean([V[i] for i in ring], 0); ci = len(V); V.append(tuple(cen))
            # boundary edge a->b has no twin: the cap needs b->a, i.e. faces (b, a, c)
            for i in range(len(ring)):
                a, b = ring[i], ring[(i + 1) % len(ring)]; add.append((b, a, ci))
            nloops += 1
    V = np.array(V, float)
    if add: F = np.vstack([F, np.array(add, np.int64)])
    return V, F, nloops


def fix_body(V, F):
    V, F = weld(V, F); V, F, n = close_small(V, F); return V, F
