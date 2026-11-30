"""Minimum thickness, second method (smooth, no dents): the scanned surface is moved outwards along its normal by a smooth
amount g(x) = (target - local thickness) / 2 wherever the bone is thinner than its target; nothing else changes, so
the surface keeps its texture and no pits or bumps appear.
local thickness tau(x) = diameter of the largest ball inside the bone that contains x (openings by balls, 0.05 mm steps)
targets: 1.0 mm bone, 1.2 mm contact / joint zones, 1.5 mm fragile parts, scapulae graded 1.0 -> 2.0 by the FE model
locks  : zones that must stay as they are (cranial vault, tooth rows, joint knuckles, snap features); lock_add: zones
         nothing may grow into (joint cavities, mortises) - there the wall grows on its free side by the full deficit
The change is zipped into the mesh patch by patch (edit2); only plain blades (scapulae) may be rebuilt whole, from a
smoothed distance field on a fine grid."""
import numpy as np, os, json, time, pickle
from scipy import ndimage
from common import *
from pip_edit import edit2
import pip_edit as pe


class Fr:
    def __init__(self, c, R): self.O = c; self.M = R.T
    def loc(self, P): return (np.asarray(P) - self.O) @ self.M
    def glob(self, Q): return np.asarray(Q) @ self.M.T + self.O


def pca_frame(V):
    c = V.mean(0); _, _, vt = np.linalg.svd(V[::max(1, len(V) // 20000)] - c, full_matrices=False)
    R = np.array([vt[0], vt[1], np.cross(vt[0], vt[1])]); return Fr(c, R)


RHO = 0.5        # a crest or tip less than 0.5 mm tall on a thick enough part is not "thin": it keeps its scanned shape


def local_thickness(occ, h, tmax, rho=RHO):
    """tau on occ voxels: diameter of the largest ball inside the bone that lies within rho of the voxel (0.05 mm steps in
    radius; 0.3 where even the smallest ball is further away), up to tmax."""
    DT = ndimage.distance_transform_edt(occ).astype(np.float32) * h - h / 2
    tau = np.where(occ, 0.3, 0.0).astype(np.float32)
    for r in np.arange(max(0.2, h), tmax / 2 + 0.051, 0.05):
        core = DT >= r
        if not core.any(): break
        op = ndimage.distance_transform_edt(~core) * h <= r + rho + 0.6 * h      # 0.6 voxel: the surface layer is not missed
        tau[op & occ] = 2 * r
    full = DT >= tmax / 2 + 0.05
    if full.any(): tau[(ndimage.distance_transform_edt(~full) * h <= tmax / 2 + 0.05 + rho + 0.6 * h) & occ] = tmax + 0.2
    return tau, DT


def run(code, V, F, target=None, lock=None, lock_add=None, base_t=1.0, tmax=1.5, h=None, allow_remesh=False, max_vox=16e6, fr=None, log=print, smooth=0.5, edge=0.45, margin=0.1):
    """target(P_world) -> required thickness (N,), or None for base_t everywhere. lock/lock_add(P_world) -> bool."""
    t0 = time.time(); fr = fr or pca_frame(V); Vl = fr.loc(V); ext = Vl.max(0) - Vl.min(0)
    if h is None: h = float(np.clip((np.prod(ext + 2.4) / max_vox) ** (1 / 3), 0.07, 0.2))
    g = Grid(Vl.min(0) - 1.2, Vl.max(0) + 1.2, h); occ = occupancy_vote(Vl, F, g)
    tau, DT = local_thickness(occ, h, tmax); del DT
    idx = np.argwhere(occ)
    if target is None: T = np.full(len(idx), base_t, np.float32)
    else:
        T = np.zeros(len(idx), np.float32)
        for i in range(0, len(idx), 2000000): T[i:i + 2000000] = np.maximum(base_t, target(fr.glob(g.lo + idx[i:i + 2000000] * h)))
    tv = tau[occ]; need = np.where(tv < T - 0.01, np.clip((T + margin - tv) / 2, 0, None), 0).astype(np.float32); del tv
    if lock is not None: need[chunked(lock, fr, g, idx)] = 0
    del idx
    rep = dict(code=code, grid_h=round(h, 3), thin_share=round(float((need > 0.02).mean()), 4), max_deficit=round(float(2 * need.max()) if len(need) else 0.0, 2))
    if not (need > 0.03).any():
        rep['changed'] = False; return V, F, rep
    G = np.zeros(occ.shape, np.float32); G[occ] = need
    # one-sided growth next to a no-add zone: the free side takes the whole deficit
    LA = None
    if lock_add is not None:
        nearb = ndimage.binary_dilation(occ, iterations=max(1, int(round(2.0 / h)))) & ~ndimage.binary_erosion(occ, iterations=max(1, int(round(2.5 / h))))
        LA = np.zeros(occ.shape, bool); LA[nearb] = chunked(lock_add, fr, g, np.argwhere(nearb)); del nearb
        if LA.any():
            nearla = ndimage.distance_transform_edt(~LA) * h < 1.6
            G[nearla & occ] *= 2; del nearla
    # spread g to the surface neighbourhood: max over 0.3 mm, carried outside by nearest voxel, then smoothed (sigma 0.5 mm)
    k = max(1, int(round(0.3 / h)))
    G = ndimage.maximum_filter(G, size=2 * k + 1)
    ii = ndimage.distance_transform_edt(~occ, return_distances=False, return_indices=True)
    out = ~occ & (ndimage.distance_transform_edt(~occ) * h < 1.6)
    G[out] = np.maximum(G[out], G[tuple(i[out] for i in ii)]); del ii
    G = ndimage.gaussian_filter(G, smooth / h)
    if LA is not None: G[LA] = 0
    if lock is not None:
        band = np.argwhere(G > 0.01); lk = np.zeros(occ.shape, bool)
        if len(band): lk[tuple(band.T)] = chunked(lock, fr, g, band)
        G[lk] = 0
        G = ndimage.gaussian_filter(G, 0.15 / h)                                    # soft edge at a lock
        G[lk] = 0; del lk
    # apply: the vertices move along the smoothed mesh normal by g (itself smoothed over the mesh). Edges longer than
    # 0.45 mm in the moved zone are split first. The mesh keeps its topology and every untouched vertex its position.
    Vw, Fw = V.copy(), F.copy()
    for _ in range(8):
        gv = g.lookup(G, fr.loc(Vw)); Vw, Fw, nsplit = split_long(Vw, Fw, gv > 0.02, edge)
        if not nsplit: break
    gv = g.lookup(G, fr.loc(Vw)); fixed = gv <= 0.004
    A = adjacency(len(Vw), Fw)
    N = vertex_normals(Vw, Fw)
    for _ in range(4): N = 0.5 * N + 0.5 * (A @ N); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    gs = gv.copy()
    for _ in range(6): gs = 0.5 * gs + 0.5 * (A @ gs)
    gs = np.maximum(gs, 0.9 * gv); gs[fixed] = 0
    Vn = Vw + gs[:, None] * N
    for _ in range(6):                                              # a fold (turned triangle): take the offset back there
        n0 = np.cross(Vw[Fw[:, 1]] - Vw[Fw[:, 0]], Vw[Fw[:, 2]] - Vw[Fw[:, 0]]); n1 = np.cross(Vn[Fw[:, 1]] - Vn[Fw[:, 0]], Vn[Fw[:, 2]] - Vn[Fw[:, 0]])
        bad = (n0 * n1).sum(1) < 0.2 * np.linalg.norm(n0, axis=1) * np.linalg.norm(n1, axis=1)
        if not bad.any(): break
        w_ = np.zeros(len(Vw)); w_[Fw[bad].ravel()] = 1.0
        for _i in range(2): w_ = np.maximum(w_, A @ w_)
        gs = gs * (1 - 0.5 * np.clip(w_ * 2, 0, 1)); Vn = Vw + gs[:, None] * N
    # two Taubin steps on the moved vertices only (takes out the facets of the split triangles, not the bone relief)
    mv = gs > 0.01; w = np.clip(gs / 0.15, 0, 1)[:, None]
    for lam in (0.5, -0.52, 0.5, -0.52):
        Vn = Vn + lam * w * (A @ Vn - Vn)
    rep.update(changed=True, moved_vertices=int(mv.sum()), max_offset=round(float(gs.max()), 2), added_vertices=int(len(Vw) - len(V)),
               flipped=int(flipped(Vw, Vn, Fw)), vol=[round(mesh_volume(V, F), 1), round(mesh_volume(Vn, Fw), 1)], time_s=round(time.time() - t0))
    return Vn, Fw, rep


def chunked(fn, fr, g, idx, n=2000000):
    out = np.zeros(len(idx), bool)
    for i in range(0, len(idx), n): out[i:i + n] = fn(fr.glob(g.lo + idx[i:i + n] * g.h))
    return out


def adjacency(n, F):
    """row-normalised vertex adjacency (uniform weights)."""
    from scipy import sparse
    i = np.r_[F[:, 0], F[:, 1], F[:, 2], F[:, 1], F[:, 2], F[:, 0]]; j = np.r_[F[:, 1], F[:, 2], F[:, 0], F[:, 0], F[:, 1], F[:, 2]]
    A = sparse.coo_matrix((np.ones(len(i)), (i, j)), shape=(n, n)).tocsr(); A.data[:] = 1.0
    d = np.asarray(A.sum(1)).ravel(); d[d == 0] = 1
    return sparse.diags(1.0 / d) @ A


def vertex_normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def flipped(V0, V1, F):
    """triangles whose normal turned by more than 90 degrees (a sign of a fold)."""
    n0 = np.cross(V0[F[:, 1]] - V0[F[:, 0]], V0[F[:, 2]] - V0[F[:, 0]]); n1 = np.cross(V1[F[:, 1]] - V1[F[:, 0]], V1[F[:, 2]] - V1[F[:, 0]])
    return int(((n0 * n1).sum(1) < 0).sum())


def split_long(V, F, flag, lmax):
    """split every edge longer than lmax that has a flagged end (conforming 1-to-2/3/4 templates)."""
    E = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1), axis=2)            # (m, 3, 2)
    L = np.linalg.norm(V[E[..., 0]] - V[E[..., 1]], axis=2); mark = (L > lmax) & (flag[E[..., 0]] | flag[E[..., 1]])
    if not mark.any(): return V, F, 0
    keys = E[..., 0].astype(np.int64) * len(V) + E[..., 1]
    uk, inv = np.unique(keys[mark], return_inverse=True)
    mid = np.full(mark.shape, -1, np.int64); mid[mark] = len(V) + inv
    a_, b_ = uk // len(V), uk % len(V); Vn = np.vstack([V, (V[a_] + V[b_]) / 2])
    out = [F[~mark.any(1)]]
    for t in np.nonzero(mark.any(1))[0]:
        v = F[t]; m = mid[t]; k = int((m >= 0).sum())
        if k == 3: out.append(np.array([[v[0], m[0], m[2]], [m[0], v[1], m[1]], [m[2], m[1], v[2]], [m[0], m[1], m[2]]]))
        elif k == 1:
            i = int(np.argmax(m >= 0)); a, b, c = v[i], v[(i + 1) % 3], v[(i + 2) % 3]; out.append(np.array([[a, m[i], c], [m[i], b, c]]))
        else:
            i = int(np.argmin(m >= 0))                                                   # the unmarked edge i: (v[i], v[i+1])
            a, b, c = v[i], v[(i + 1) % 3], v[(i + 2) % 3]; mbc, mca = m[(i + 1) % 3], m[(i + 2) % 3]
            out.append(np.array([[a, b, mbc], [a, mbc, mca], [mca, mbc, c]]))
    return Vn, np.vstack(out), int(len(uk))


def measure(V, F, t=1.0, h=None, fr=None, lock=None):
    """share of the surface whose local thickness is below t (after the change), and the 1st percentile thickness."""
    fr = fr or pca_frame(V); Vl = fr.loc(V); ext = Vl.max(0) - Vl.min(0)
    if h is None: h = float(np.clip((np.prod(ext + 2.4) / 16e6) ** (1 / 3), 0.07, 0.2))
    g = Grid(Vl.min(0) - 1.2, Vl.max(0) + 1.2, h); occ = occupancy_vote(Vl, F, g); tau, _ = local_thickness(occ, h, t + 0.3)
    surf = occ ^ ndimage.binary_erosion(occ); ts = tau[surf]
    if lock is not None:
        keep = ~lock(fr.glob(g.lo + np.argwhere(surf) * h)); ts = ts[keep]
    return dict(below=round(float((ts < t - h).mean()), 4), p01=round(float(np.percentile(ts, 1)), 2), h=round(h, 3))
