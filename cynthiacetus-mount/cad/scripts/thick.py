"""Minimum thickness for the all-PLA print: bone >= 1.0 mm, joint / contact zones >= 1.2 mm, stress-concentration zones
>= 1.5 mm; scapulae graded by a plane-stress FE model (thicker where the load flows, thinning out towards the
unloaded middle of the blade).
Method: medial skeleton of the voxelised bone; every skeleton point whose local thickness (2 x inscribed radius) is
below its target gets a ball of the target diameter; the union is zipped into the mesh (the rest of the surface,
and every locked zone - cranial vault, tooth rows - stays as scanned).
python3 thick.py <bone code> ...   -> thick/<code>.pkl, thick/report.json"""
import sys
from common import *                     # light: no bone meshes loaded
from scipy.spatial import cKDTree
import pickle


def largest_component(V, F):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(V); E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    k, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(n, n)), directed=False)
    if k == 1: return V, F
    fl = lab[F[:, 0]]; keep = fl == np.bincount(fl).argmax(); used = np.unique(F[keep]); m = -np.ones(n, int); m[used] = np.arange(len(used))
    return V[used], m[F[keep]]
from pip_edit import edit2
from skimage.morphology import skeletonize
from scipy import ndimage
import json, os, time
OUT = SP + 'mount2/thick/'; os.makedirs(OUT, exist_ok=True)
REP = OUT + 'report.json'


class WF:                                   # world frame (identity) for edit2
    O = np.zeros(3); M = np.eye(3)
    def loc(self, P): return np.asarray(P)
    def glob(self, Q): return np.asarray(Q)


def thickness_share(occ, h, t):
    """share of the volume whose local thickness (largest inscribed ball through the point) is below t."""
    DT = ndimage.distance_transform_edt(occ) * h
    sk = skeletonize(occ) > 0
    # local thickness of a voxel ~ 2 x DT of the nearest skeleton voxel
    idx = ndimage.distance_transform_edt(~sk, return_distances=False, return_indices=True)
    lt = 2 * DT[tuple(idx)]
    return float(((lt < t - 1e-6) & occ).sum() / max(occ.sum(), 1)), lt


def scapula_target(occ, g, code):
    """plane-stress FE (CST on the blade's projection, thickness from the voxels): arm weight at the glenoid and a 2 N
    handling load, fixed at the sleeve. Target thickness = membrane stress scaled to 8 MPa, at least 1.0 mm,
    1.5 mm along every edge that takes load (glenoid rim, sleeve, acromion and coracoid roots), smoothed (sigma 1.5 mm)."""
    X, Y, Z = g.coords(); P = np.stack([X[occ], Y[occ], Z[occ]], -1)
    c = P.mean(0); _, _, vt = np.linalg.svd(P - c, full_matrices=False); e1, e2, nrm = vt
    uv = np.c_[(P - c) @ e1, (P - c) @ e2]; hp = 0.5
    i0 = np.floor((uv - uv.min(0)) / hp).astype(int); n = i0.max(0) + 1
    thick2 = np.zeros(n); np.add.at(thick2, (i0[:, 0], i0[:, 1]), g.h ** 3 / hp ** 2)     # thickness per pixel
    act = thick2 > 0.05
    side = 'L' if code == 'B001' else 'R'
    sleeve = PARTS_PLA_S[side]; peg = PEG_S[side]
    def pix(Q): q = np.c_[(Q - c) @ e1, (Q - c) @ e2]; return np.floor((q - uv.min(0)) / hp).astype(int)
    # nodes on the pixel corners; elements: two triangles per active pixel
    nid = -np.ones((n[0] + 1, n[1] + 1), int); els = []; tt = []
    for i, j in zip(*np.nonzero(act)):
        for a, b, cc in (((i, j), (i + 1, j), (i + 1, j + 1)), ((i, j), (i + 1, j + 1), (i, j + 1))):
            ids = []
            for q in (a, b, cc):
                if nid[q] < 0: nid[q] = nid.max() + 1
                ids.append(nid[q])
            els.append(ids); tt.append(thick2[i, j])
    nn = nid.max() + 1; xy = np.zeros((nn, 2))
    for (i, j) in zip(*np.nonzero(nid >= 0)): xy[nid[i, j]] = (np.array([i, j]) * hp + uv.min(0))
    els = np.array(els); tt = np.array(tt)
    E, nu = 3500.0, 0.35; Dm = E / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    from scipy.sparse import coo_matrix
    from scipy.sparse.linalg import spsolve
    rows, cols, vals = [], [], []; Bs = []
    for e, (ids, t) in enumerate(zip(els, tt)):
        x = xy[ids]; A2 = (x[1, 0] - x[0, 0]) * (x[2, 1] - x[0, 1]) - (x[2, 0] - x[0, 0]) * (x[1, 1] - x[0, 1])
        b = np.array([x[1, 1] - x[2, 1], x[2, 1] - x[0, 1], x[0, 1] - x[1, 1]]) / A2
        cc = np.array([x[2, 0] - x[1, 0], x[0, 0] - x[2, 0], x[1, 0] - x[0, 0]]) / A2
        B = np.zeros((3, 6)); B[0, 0::2] = b; B[1, 1::2] = cc; B[2, 0::2] = cc; B[2, 1::2] = b
        k = t * abs(A2) / 2 * B.T @ Dm @ B; dof = np.ravel([[2 * i, 2 * i + 1] for i in ids]); Bs.append((B, dof))
        rows += list(np.repeat(dof, 6)); cols += list(np.tile(dof, 6)); vals += list(k.ravel())
    K = coo_matrix((vals, (rows, cols)), shape=(2 * nn, 2 * nn)).tocsr()
    ps = pix(surface_points(*sleeve, 0.3)); pg = pix(surface_points(*peg, 0.3))
    def nodes_near(pp, r):
        q = (pp * hp + uv.min(0)); d = cKDTree(q).query(xy)[0]; return np.nonzero(d < r)[0]
    fixn = nodes_near(ps, 1.0); lodn = nodes_near(pg, 1.0)
    if not len(fixn) or not len(lodn): raise RuntimeError('scapula FE: sleeve or glenoid not on the blade')
    sig = np.zeros(len(els))
    for fdir in (np.array([0, 0, -1.0]), unit(np.cross(nrm, [0, 0, 1.0]))):
        w = 9.81 * ARM_MASS[side] / 1000 * 3.0 if fdir[2] < 0 else 2.0          # 3x arm weight (handling), 2 N side push
        f2 = np.array([fdir @ e1, fdir @ e2]) * w
        F = np.zeros(2 * nn); F[2 * lodn] += f2[0] / len(lodn); F[2 * lodn + 1] += f2[1] / len(lodn)
        free = np.ones(2 * nn, bool); free[2 * fixn] = False; free[2 * fixn + 1] = False
        U = np.zeros(2 * nn); U[free] = spsolve(K[free][:, free], F[free])
        for e, (B, dof) in enumerate(Bs):
            s = Dm @ B @ U[dof]; vm = np.sqrt(s[0] ** 2 - s[0] * s[1] + s[1] ** 2 + 3 * s[2] ** 2); sig[e] = max(sig[e], vm)
    # element -> pixel
    tpix = np.zeros(n); spix = np.zeros(n)
    k = 0
    for i, j in zip(*np.nonzero(act)):
        spix[i, j] = max(sig[k], sig[k + 1]); k += 2
    treq = np.where(act, thick2 * spix / 8.0, 0)                                   # membrane: t ~ stress
    edge = act & ~ndimage.binary_erosion(act, iterations=2)
    loaded = np.zeros(n, bool)
    for pp in (ps, pg):
        m = np.zeros(n, bool); q = np.clip(pp, 0, n - 1); m[q[:, 0], q[:, 1]] = True; loaded |= ndimage.binary_dilation(m, iterations=6)
    tgt = np.maximum(1.0, treq); tgt = np.where(edge & loaded, np.maximum(tgt, 1.5), tgt)
    tgt = np.where(loaded, np.maximum(tgt, 1.5), tgt)
    tgt = ndimage.gaussian_filter(np.where(act, tgt, 1.0), 3.0); tgt = np.clip(np.maximum(tgt, 1.0), 1.0, 2.0)
    # back to voxels
    Xs = np.stack([X, Y, Z], -1); q = np.stack([(Xs - c) @ e1, (Xs - c) @ e2], -1)
    ii = np.clip(np.floor((q - uv.min(0)) / hp).astype(int), 0, n - 1)
    T3 = tgt[ii[..., 0], ii[..., 1]]
    fe = dict(sigma_max_MPa=round(float(sig.max()), 2), sigma_p95_MPa=round(float(np.percentile(sig, 95)), 2), target_mm=[round(float(tgt[act].min()), 2), round(float(tgt[act].max()), 2)],
              nodes=int(nn), elements=int(len(els)))
    return T3, fe


def run(code, V, F, lock=None, contact=None, fragile=None, fe=False, h=None, fragile_t=1.5, lock_add=None, allow_remesh=True):
    """lock/contact/fragile: callables P (N,3) -> bool."""
    t0 = time.time(); ext = V.max(0) - V.min(0)
    if h is None: h = max(0.06, float((np.prod(ext + 2.4) / 6e6) ** (1 / 3)))
    g = Grid(V.min(0) - 1.2, V.max(0) + 1.2, h); occ = occupancy_vote(V, F, g)
    def pts(mask):                                      # world coordinates of the voxels in mask
        return g.lo + np.argwhere(mask) * h
    fei = None
    import resource; _m = lambda t: print('  mem', t, int(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024), flush=True) if os.environ.get('TMEM') else None
    _m('occ %s' % (occ.shape,))
    DT = ndimage.distance_transform_edt(occ) * h; _m('dt'); sk = skeletonize(occ) > 0; _m('skel')
    # targets only where they matter: at skeleton voxels
    if fe:
        T3full, fei = scapula_target(occ, g, code); tsk = T3full[sk]; del T3full
    else: tsk = np.full(int(sk.sum()), 1.0, np.float32)
    Psk = pts(sk)
    if contact is not None: tsk = np.where(contact(Psk), np.maximum(tsk, 1.2), tsk)
    if fragile is not None: tsk = np.where(fragile(Psk), np.maximum(tsk, fragile_t), tsk)
    thin_s = 2 * DT[sk] < tsk - 0.02
    if lock is not None: thin_s &= ~lock(Psk)
    T3 = np.zeros(occ.shape, np.float32); thin = np.zeros(occ.shape, bool)
    ii = tuple(np.argwhere(sk)[thin_s].T); thin[ii] = True; T3[ii] = tsk[thin_s]
    add = np.zeros(occ.shape, bool)
    for t in np.unique(np.round(T3[thin], 1)):
        sel = thin & (np.abs(T3 - t) < 0.051)
        if sel.any(): add |= ndimage.distance_transform_edt(~sel) * h <= t / 2
    _m('add'); add &= ~occ
    if add.any() and (lock is not None or lock_add is not None):
        Pa = pts(add); bad = np.zeros(len(Pa), bool)
        if lock is not None: bad |= lock(Pa)
        if lock_add is not None: bad |= lock_add(Pa)
        ia = tuple(np.argwhere(add)[bad].T); add[ia] = False
    rep = dict(code=code, grid_h=round(h, 3), thin_skeleton_pts=int(thin.sum()), added_mm3=round(float(add.sum() * h ** 3), 1))
    if fei: rep['fe'] = fei
    if not add.any():
        rep['changed'] = False; return V, F, rep
    new = occ | add
    S_new = sdf_from_occ(new, h); S_add = sdf_from_occ(add, h)
    reg = sdf_from_occ(ndimage.binary_dilation(add, iterations=max(2, int(0.35 / h))), h)
    try:
        idx = np.argwhere(add); alo = g.lo + idx.min(0) * h - 1.6; ahi = g.lo + idx.max(0) * h + 1.6
        alo = np.maximum(alo, g.lo + 0.6); ahi = np.minimum(ahi, g.lo + (g.n - 1) * h - 0.6)
        he = max(0.06, min(h, float((np.prod(ahi - alo + 0.6) / 9e6) ** (1 / 3))))
        Vn, Fn, inf = edit2(V, F, WF(), lambda Q: g.lookup(reg, Q), lambda Q, S: np.minimum(S, g.lookup(S_add, Q)),
                            alo, ahi, h=he, steps=10, dr=max(0.12, he), label='thick ' + code, ptol=0.5)
        inf['edit_h'] = round(he, 3)
    except RuntimeError as ex:
        print('  zip failed, remeshing:', str(ex)[:120], flush=True)
        if not allow_remesh:
            rep.update(changed=False, skipped='local zip failed; bone kept as scanned (a full remesh would blur its surface)'); return V, F, rep
        # large changes (e.g. a scapular blade): remesh the whole bone from old | added on a finer grid
        import pip_edit as pe
        h2 = max(0.06, float((np.prod(ext + 2.4) / 12e6) ** (1 / 3))); g2 = Grid(V.min(0) - 1.2, V.max(0) + 1.2, h2)
        S2 = sdf_from_occ(occupancy_vote(V, F, g2), h2); ax2 = g2.axes()
        for i0 in range(0, g2.n[0], 16):                         # union with the added material, slab by slab
            Xs, Ys, Zs = np.meshgrid(ax2[0][i0:i0 + 16], ax2[1], ax2[2], indexing='ij')
            S2[i0:i0 + 16] = np.minimum(S2[i0:i0 + 16], g.lookup(S_add, np.stack([Xs, Ys, Zs], -1).reshape(-1, 3)).reshape(Xs.shape))
        del Xs, Ys, Zs
        Vn, Fn = mesh_from_sdf(S2, g2, level=0.0007); del S2
        Vn, Fn = pe.weld(Vn, Fn); Vn, Fn = pe.fill_small_holes(Vn, Fn); Vn, Fn = largest_component(Vn, Fn)
        Vn, Fn = pe.simplify_fast(Vn, Fn, max(60000, len(Fn) // 4), max_err=0.01)
        inf = dict(remeshed=True, grid_h=round(h2, 3))
    rep.update(changed=True, edit=inf, vol=[round(mesh_volume(V, F), 1), round(mesh_volume(Vn, Fn), 1)], time_s=round(time.time() - t0))
    return Vn, Fn, rep
