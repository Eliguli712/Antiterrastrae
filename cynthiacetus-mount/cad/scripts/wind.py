"""Exact inside test for closed meshes: signed crossing count (winding number) along rays in three fixed random
directions, majority vote. No grid, so it does not care whether vertices lie on grid lines, and overlapping closed shells
(a raised label on a bone) count as inside. Distances come from dense surface samples.
    W = Wind(V, F); W.inside(Q) -> bool; W.sdf(Q) -> signed distance (negative inside)"""
import numpy as np
from scipy.spatial import cKDTree

DIRS = np.array([[0.5377, 0.8339, -0.1250], [-0.3176, 0.4120, 0.8540], [0.7943, -0.2715, 0.5435]])
DIRS = DIRS / np.linalg.norm(DIRS, axis=1, keepdims=True)


def _basis(d):
    u = np.cross(d, [0.123, 0.456, 0.789]); u /= np.linalg.norm(u); v = np.cross(d, u); return u, v


def winding(V, F, Q, d, cell=None, chunk=4_000_000):
    """signed number of crossings of the rays q + t d (t > 0) with the oriented triangles."""
    u, v = _basis(d)
    A, B, C = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    a2 = np.stack([A @ u, A @ v], 1); b2 = np.stack([B @ u, B @ v], 1); c2 = np.stack([C @ u, C @ v], 1)
    q2 = np.stack([Q @ u, Q @ v], 1)
    lo2 = np.minimum(np.minimum(a2, b2), c2); hi2 = np.maximum(np.maximum(a2, b2), c2)
    keep = np.all((hi2 >= q2.min(0) - 1e-9) & (lo2 <= q2.max(0) + 1e-9), axis=1)
    ti = np.nonzero(keep)[0]
    if not len(ti) or not len(Q): return np.zeros(len(Q), np.int32)
    lo2, hi2 = lo2[ti], hi2[ti]
    if cell is None: cell = max(float(np.median(hi2 - lo2)) * 1.5, 1e-3)
    o = q2.min(0) - cell
    i0 = np.floor((lo2 - o) / cell).astype(np.int64); i1 = np.floor((hi2 - o) / cell).astype(np.int64)
    ny = int(np.floor((q2[:, 1].max() - o[1]) / cell)) + 3
    # (cell, triangle) pairs; a triangle that covers many cells (large flat faces of rods and plates) is tested against
    # every query directly instead, so the pair list stays small
    nx_ = i1[:, 0] - i0[:, 0] + 1; ny_ = i1[:, 1] - i0[:, 1] + 1; cnt = nx_ * ny_
    big = cnt > 256
    W_big = np.zeros(len(Q), np.int32)
    if big.any():
        tb = ti[big]; N_ = np.cross(B[tb] - A[tb], C[tb] - A[tb]); nd_ = N_ @ d
        for c0 in range(0, len(Q), max(1, 2_000_000 // max(1, len(tb)))):
            qq = slice(c0, c0 + max(1, 2_000_000 // max(1, len(tb)))); p = q2[qq][:, None, :]
            pa, pb, pc = a2[tb][None] - p, b2[tb][None] - p, c2[tb][None] - p
            w0 = pb[..., 0] * pc[..., 1] - pb[..., 1] * pc[..., 0]; w1 = pc[..., 0] * pa[..., 1] - pc[..., 1] * pa[..., 0]; w2 = pa[..., 0] * pb[..., 1] - pa[..., 1] * pb[..., 0]
            ins = ((w0 >= 0) & (w1 >= 0) & (w2 >= 0)) | ((w0 <= 0) & (w1 <= 0) & (w2 <= 0))
            ok = ins & (np.abs(nd_)[None] > 1e-14)
            tt = np.where(ok, ((A[tb][None] - Q[qq][:, None, :]) * N_[None]).sum(2) / np.where(ok, nd_[None], 1.0), -1.0)
            W_big[qq] = (np.where(ok & (tt > 0), np.sign(nd_)[None], 0)).sum(1).astype(np.int32)
        keep2 = ~big; ti, lo2, hi2, i0, i1, nx_, ny_, cnt = ti[keep2], lo2[keep2], hi2[keep2], i0[keep2], i1[keep2], nx_[keep2], ny_[keep2], cnt[keep2]
        if not len(ti): return W_big
    rep = np.repeat(np.arange(len(ti)), cnt); k = np.arange(cnt.sum()) - np.repeat(np.cumsum(cnt) - cnt, cnt)
    cx = i0[rep, 0] + k // ny_[rep]; cy = i0[rep, 1] + k % ny_[rep]; key = cx * ny + cy
    order = np.argsort(key, kind='stable'); key = key[order]; tri = ti[rep[order]]
    qk = np.floor((q2 - o) / cell).astype(np.int64); qkey = qk[:, 0] * ny + qk[:, 1]
    s = np.searchsorted(key, qkey, 'left'); e = np.searchsorted(key, qkey, 'right'); n = e - s
    W = np.zeros(len(Q), np.int32)
    N = np.cross(B - A, C - A)
    qi_all = np.repeat(np.arange(len(Q)), n); off = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n)
    for c0 in range(0, len(qi_all), chunk):
        qi = qi_all[c0:c0 + chunk]; t = tri[np.repeat(s, n)[c0:c0 + chunk] + off[c0:c0 + chunk]]
        p = q2[qi]; pa, pb, pc = a2[t] - p, b2[t] - p, c2[t] - p
        w0 = pb[:, 0] * pc[:, 1] - pb[:, 1] * pc[:, 0]; w1 = pc[:, 0] * pa[:, 1] - pc[:, 1] * pa[:, 0]; w2 = pa[:, 0] * pb[:, 1] - pa[:, 1] * pb[:, 0]
        inside2 = ((w0 >= 0) & (w1 >= 0) & (w2 >= 0)) | ((w0 <= 0) & (w1 <= 0) & (w2 <= 0))
        nd = N[t] @ d
        ok = inside2 & (np.abs(nd) > 1e-14)
        tt = np.where(ok, ((A[t] - Q[qi]) * N[t]).sum(1) / np.where(ok, nd, 1.0), -1.0)
        hit = ok & (tt > 0)
        np.add.at(W, qi[hit], np.sign(nd[hit]).astype(np.int32))
    return W + W_big


class Wind:
    def __init__(self, V, F, step=0.02, lo=None, hi=None):
        self.V, self.F = np.asarray(V, float), np.asarray(F)
        from common import surface_points
        P = surface_points(self.V, self.F, step)
        if lo is not None: P = P[np.all((P > np.asarray(lo)) & (P < np.asarray(hi)), axis=1)]
        self.P = P; self.t = cKDTree(P) if len(P) else None

    def inside(self, Q):
        Q = np.asarray(Q, float); votes = np.zeros(len(Q), np.int32)
        for d in DIRS:
            for i in range(0, len(Q), 200000): votes[i:i + 200000] += (winding(self.V, self.F, Q[i:i + 200000], d) != 0)
        return votes >= 2

    def sdf(self, Q, ub=np.inf):
        Q = np.asarray(Q, float); d = self.t.query(Q, distance_upper_bound=ub)[0] if self.t is not None else np.full(len(Q), np.inf)
        return np.where(self.inside(Q), -d, d)


def boundary_faces(V, F, fidx=None, eps=2e-4):
    """faces that bound the solid {w >= 1}: >= 1 just behind, <= 0 in front (folds inside the solid and pockets outside
    it are left out)."""
    fidx = np.arange(len(F)) if fidx is None else np.asarray(fidx)
    T = V[F[fidx]]; C = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar[:, None], 1e-18)
    wm = np.zeros((3, len(fidx)), np.int32); wp = np.zeros((3, len(fidx)), np.int32)
    for k, d in enumerate(DIRS):
        for i in range(0, len(fidx), 100000):
            s = slice(i, i + 100000); wm[k, s] = winding(V, F, C[s] - eps * n[s], d); wp[k, s] = winding(V, F, C[s] + eps * n[s], d)
    wm = np.median(wm, 0); wp = np.median(wp, 0)
    return fidx[(wm >= 1) & (wp <= 0) & (ar > 2e-7)]


class WindB(Wind):
    """inside = winding >= 1 (positive rule) by majority of three directions; distances to the boundary faces only."""
    def __init__(self, V, F, step=0.02, lo=None, hi=None):
        self.V, self.F = np.asarray(V, float), np.asarray(F)
        from common import surface_points
        fid = np.arange(len(self.F))
        if lo is not None:
            T = self.V[self.F]; fid = fid[np.all((T.max(1) > np.asarray(lo)) & (T.min(1) < np.asarray(hi)), axis=1)]
        fb = boundary_faces(self.V, self.F, fid)
        P = surface_points(self.V, self.F[fb], step) if len(fb) else np.zeros((0, 3))
        if lo is not None and len(P): P = P[np.all((P > np.asarray(lo)) & (P < np.asarray(hi)), axis=1)]
        self.P = P; self.t = cKDTree(P) if len(P) else None

    def inside(self, Q):
        Q = np.asarray(Q, float); votes = np.zeros(len(Q), np.int32)
        for d in DIRS:
            for i in range(0, len(Q), 200000): votes[i:i + 200000] += (winding(self.V, self.F, Q[i:i + 200000], d) >= 1)
        return votes >= 2
