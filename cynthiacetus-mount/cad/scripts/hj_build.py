"""Build one spine joint (hj_geom): knuckle on the cranial vertebra a, cavity in the caudal vertebra b; checks.
python3 hj_build.py L4|L5   -> hjseg/joint_<a>-<b>.pkl  (local grids are not kept; meshes of the edited zones are)"""
import sys
from pip_build import J, ORDER, SEGS, SEG_UP, SEG_OF, up_frame, jtype
from pip_geom import Frame
from blocks import *
from vox import Grid, sdf_from_occ, occupancy_vote, mesh_volume, surface_points
from pip_edit import edit2
import hj_geom as hg
from hj_geom import params, profile_masks, slit_mask, tent, roof_fill, floor_fill, round_occ, C, R_H, ROM
import pickle, time, os, gc, json
from scipy import ndimage
OUT = SP + 'mount2/hjseg/'; os.makedirs(OUT, exist_ok=True)
H = 0.05


def frame_of(k, kk):
    j = J[k]; O = j['p'] + j['n'] * (j['face_b'] + kk['z_p'])
    return up_frame(O, j['n'], SEG_UP[SEG_OF[k.split('|')[0]]])


def grids(kk):
    xm = kk['r_pad'] + C + 1.6; ym = kk['h_k'] + R_H + C + 1.2
    lo = np.array([-xm, -ym, kk['z_neck'] - kk['T'] - 0.8]); hi = np.array([xm, ym, R_H + C + 1.0])
    g = Grid(lo, hi, H); ax = g.axes(); return g, ax


def depth_union(ax, kk, motions, pads):
    X, Z = np.meshgrid(ax[0], ax[2], indexing='ij'); dep = np.zeros(X.shape, np.float32)
    for m in motions:
        msk = profile_masks(X, Z, kk, pads=pads, motion=m)
        dep = np.maximum(dep, ndimage.distance_transform_edt(msk) * H)
    return dep, X, Z


def tent_dep(dep, Y, h_k):
    return ((np.abs(Y)[None, :, None] - h_k) <= dep[:, None, :]) & (dep[:, None, :] > 0)


def largest_component(V, F):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    n = len(V); E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    k, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(n, n)), directed=False)
    if k == 1: return V, F
    fl = lab[F[:, 0]]; keep = fl == np.bincount(fl).argmax(); used = np.unique(F[keep]); m = -np.ones(n, int); m[used] = np.arange(len(used))
    return V[used], m[F[keep]]


def full_remesh(V, F, fr, g, SL, mode):
    """fallback when the local zip fails: rebuild the whole vertebra on a grid (<= 22 M voxels) in the joint frame,
    union with (mode 'union') or minus (mode 'cut') the local field SL (grid g)."""
    import pip_edit as pe
    Vl = fr.loc(V); ext = Vl.max(0) - Vl.min(0); h2 = max(0.06, float((np.prod(ext + 2.4) / 22e6) ** (1 / 3)))
    ghi = g.lo + (g.n - 1) * H; lo2 = np.minimum(Vl.min(0), g.lo) - 1.2; hi2 = np.maximum(Vl.max(0), ghi) + 1.2
    h2 = max(h2, float((np.prod(hi2 - lo2) / 22e6) ** (1 / 3)))
    g2 = Grid(lo2, hi2, h2); S = sdf_from_occ(occupancy_vote(Vl, F, g2), h2)
    X2, Y2, Z2 = g2.coords(); P = np.stack([X2, Y2, Z2], -1).reshape(-1, 3); del X2, Y2, Z2
    hi = g.lo + (g.n - 1) * H; inside = np.all((P > g.lo) & (P < hi), axis=1)
    L = np.full(len(P), 9.0, np.float32); L[inside] = g.lookup(SL, P[inside]); del P
    S = S.reshape(-1)
    S = np.minimum(S, L) if mode == 'union' else np.maximum(S, -L)
    Vn, Fn = mesh_from_sdf(S.reshape(tuple(g2.n)), g2, level=0.0007); del S
    Vn, Fn = pe.weld(Vn, Fn); Vn, Fn = pe.fill_small_holes(Vn, Fn); Vn, Fn = largest_component(Vn, Fn)
    Vn, Fn = pe.simplify_fast(Vn, Fn, max(80000, len(Fn) // 4), max_err=0.008)
    return fr.glob(Vn), Fn


def fields(kk, ax):
    """knuckle K and cavity cav (bool, local grid ax) of one joint."""
    Y = ax[1]
    # ---- knuckle (mount pose): 2D profile with 0.2 mm fillets (closing + opening), 45 deg tents above and below +-h_k
    X, Z = np.meshgrid(ax[0], ax[2], indexing='ij')
    nr = int(round(0.2 / H)); disk = np.sum(np.mgrid[-nr:nr + 1, -nr:nr + 1] ** 2, 0) <= nr * nr
    def prof(m, pads):
        msk = profile_masks(X, Z, kk, pads=pads, motion=m)
        return ndimage.binary_opening(ndimage.binary_closing(msk, disk), disk)
    def sdist(msk):
        return (ndimage.distance_transform_edt(msk) - ndimage.distance_transform_edt(~msk)) * H
    def tent_sd(sd, extra):
        """|y| <= h_k + extra + sd(x, z) where sd >= -C (extra = 0: the solid; C(sqrt2-1) + C: the cavity, 45 deg, normal gap C)"""
        return ((np.abs(Y)[None, :, None] - kk['h_k'] - extra) <= sd[:, None, :]) & (sd[:, None, :] >= (-C if extra > 0 else 1e-6))
    K = tent_sd(np.where(prof((0.0, 0.0), True), sdist(prof((0.0, 0.0), True)), -9), 0.0)
    K &= ndimage.binary_opening(K, np.ones((1, 3, 1), bool)) | True
    # ---- cavity: union over motions of 45 deg tents grown by C (exact: max of signed distances)
    #      (1) knuckle without the hub's front half and with the slits filled, over bending (mount) and the push path,
    #          with the pads; (2) hub front half over the push path from 0.5 mm short of home; (3) last 0.5 mm: the
    #          hub at zero clearance (front half-cone = pivot seat and push stop)
    def hubfront(m):
        th, u = m; c_, s_ = np.cos(np.radians(th)), np.sin(np.radians(th)); Zs = Z - u
        xl = c_ * X - s_ * Zs; zl = s_ * X + c_ * Zs
        return (np.hypot(xl, zl) <= R_H) & (zl > 0)
    mot = [(t, 0.0) for t in np.arange(-ROM - 1.0, ROM + 1.01, 0.5)] + [(0.0, -u) for u in np.arange(0, kk['T'] + 0.001, 0.1)]
    SDc = np.full(X.shape, -9.0, np.float32)
    for m in mot:
        msk = prof(m, True) & ~hubfront(m)
        SDc = np.maximum(SDc, sdist(msk))
    for u in np.arange(0.5, kk['T'] + 0.001, 0.1):
        SDc = np.maximum(SDc, sdist(prof((0.0, -u), True)))
    cav = tent_sd(SDc, C * np.sqrt(2) - C + C)
    SDh = np.full(X.shape, -9.0, np.float32)
    for u in np.arange(0.0, 0.501, 0.05):
        SDh = np.maximum(SDh, sdist(prof((0.0, -u), False)))
    cav |= tent_sd(np.where(np.hypot(X, Z + 0.25) <= R_H + 0.3, SDh, -9), 0.0) & (np.hypot(X, Z + 0.25) <= R_H + 0.3)[:, None, :]
    # ---- pads: b keeps (or gets back) its band (cylinder about the pivot, r_band) and the ramp in front of it;
    #      their top and bottom edges recede at 45 deg above |y| = h_k + 0.1
    r = np.hypot(X, Z); phi = np.degrees(np.arctan2(Z, np.abs(X)))
    xb = kk['r_band'] * np.cos(np.radians(kk['phi_b']))
    s_ = np.clip((kk['zb0'] - Z) / kk['lead'], 0, 1); xw = xb + (kk['r_pad'] + C - xb) * s_
    wall_r = np.where(np.abs(phi) <= kk['phi_b'], kk['r_band'] - r, np.where(Z <= kk['zb0'], xw - np.abs(X), 9.0))   # >0 inside the allowed room
    sidezone = (np.abs(X) > kk['x_ao'] + 0.05) & (Z >= -kk['T'] - hg.PAD_L - 1.5) & (Z <= kk['r_band'])
    keepb = sidezone[:, None, :] & ((np.abs(Y)[None, :, None] - kk['h_k'] - 0.1) <= -wall_r[:, None, :] * 0 + np.minimum(0, wall_r)[:, None, :] * -1 - 0.0)
    keepb = sidezone[:, None, :] & (wall_r[:, None, :] < 0) & ((np.abs(Y)[None, :, None] - kk['h_k'] - 0.1) <= -wall_r[:, None, :])
    cav &= ~keepb
    del SDc, SDh
    return K, cav, X, Z


def build_joint(k, grip=hg.GRIP, verbose=True, h_k=None, x_scale=1.0):
    t0 = time.time(); a, b = k.split('|'); j = J[k]
    kk = params(j['D'], j['gap'], j['depth_b'], grip=grip, h_k=h_k); fr = frame_of(k, kk)
    g, ax = grids(kk); Y = ax[1]
    K, cav, X, Z = fields(kk, ax)
    # ---- old bones on the grid
    Va, Fa = bone_mesh(SPC[a]) if not os.path.exists(OUT + a + '.pkl') else pickle.load(open(OUT + a + '.pkl', 'rb'))['mesh']
    Vb, Fb = bone_mesh(SPC[b]) if not os.path.exists(OUT + b + '.pkl') else pickle.load(open(OUT + b + '.pkl', 'rb'))['mesh']
    A0 = occupancy_vote(fr.loc(Va), Fa, g); B0 = occupancy_vote(fr.loc(Vb), Fb, g)
    wall = ndimage.distance_transform_edt(B0) * H                                          # b's wall depth
    cs = cav & ~ndimage.binary_erosion(cav) & (ax[2] > kk['z_face'] + 1.0)[None, None, :]
    walls = wall[cs & B0]; wall_min = float(np.percentile(walls, 0.5)) if len(walls) else 0.0
    wi = np.argwhere(cs & B0 & (wall <= wall_min)); wall_at = (g.lo + wi.mean(0) * H).round(2).tolist() if len(wi) else None
    # new a: old | knuckle, fillets near the knuckle; new b: old minus cavity, fillets near the cavity
    An = A0 | K
    Bn = B0 & ~cav
    nearc = ndimage.distance_transform_edt(~cav) * H < 0.6
    nb = max(1, int(round(0.2 / H))); ball = np.sum(np.mgrid[-nb:nb + 1, -nb:nb + 1, -nb:nb + 1] ** 2, 0) <= nb * nb
    Bn = np.where(nearc, ndimage.binary_opening(Bn, ball), Bn) & ~cav
    SA = sdf_from_occ(An, H); SB = sdf_from_occ(Bn, H); SK = sdf_from_occ(K, H); SC = sdf_from_occ(cav, H)
    if os.environ.get('HJ_DIAG'):
        import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
        fig, axs = plt.subplots(1, 5, figsize=(22, 5))
        iy = np.argmin(np.abs(Y)); ext = [ax[2][0], ax[2][-1], ax[0][0], ax[0][-1]]
        img = B0[:, iy, :].astype(int) + 2 * cav[:, iy, :] + 4 * K[:, iy, :]
        axs[0].imshow(img, origin='lower', extent=ext, cmap='tab10', vmin=0, vmax=9); axs[0].set_title('x-z at y=0: 1 b, 2 cav, 4 knuckle')
        for i, zz in enumerate((kk['z_face'] + 0.3, -3.0, -1.0, 0.8)):
            iz = np.argmin(np.abs(ax[2] - zz)); im = B0[:, :, iz].astype(int) + 2 * cav[:, :, iz] + 4 * K[:, :, iz]
            axs[i + 1].imshow(im.T, origin='lower', extent=[ax[0][0], ax[0][-1], ax[1][0], ax[1][-1]], cmap='tab10', vmin=0, vmax=9); axs[i + 1].set_title('x-y (y up) at z=%.1f' % zz)
        plt.tight_layout(); plt.savefig(SP + 'mount2/hj_diag_%s.png' % k.replace('|', '-'), dpi=70); print('diag saved, wall p05 %.2f' % wall_min, flush=True)
        if os.environ.get('HJ_DIAG') == 'only': return None
    info = dict(k=k, params={q: (round(float(v), 4) if np.isscalar(v) else v) for q, v in kk.items()}, wall_min_p05=round(wall_min, 2), wall_min_at=wall_at)
    # ---- edits (zip the rebuilt zone into the old meshes)
    lo, hi = g.lo + 0.35, g.lo + (g.n - 1) * H - 0.35
    zfa = -(kk['z_p'] + kk['gap']); errs = []
    for rc in (None, 3.8, 4.4, 3.3, 5.0):
        if rc is None: regA = lambda Q: g.lookup(SK, Q) - 0.5
        else: regA = lambda Q, rc=rc: np.minimum(g.lookup(SK, Q) - 0.5, np.maximum(np.hypot(Q[:, 0], Q[:, 1]) - rc, np.maximum(zfa - 1.6 - Q[:, 2], Q[:, 2] - (zfa + 1.0))))
        try:
            Va2, Fa2, ia = edit2(Va, Fa, fr, regA, lambda Q, S: g.lookup(SA, Q), lo, hi, h=H, steps=8, dr=0.1, label=k + ' a', ptol=0.35); ia['rc'] = rc; break
        except RuntimeError as ex: errs.append(str(ex)[:80])
    else:
        Va2, Fa2 = full_remesh(Va, Fa, fr, g, SK, 'union'); ia = dict(remeshed=True, errs=[e[:60] for e in errs])
    regB = lambda Q: g.lookup(SC, Q) - 0.5
    try:
        Vb2, Fb2, ib = edit2(Vb, Fb, fr, regB, lambda Q, S: g.lookup(SB, Q), lo, hi, h=H, steps=8, dr=0.1, label=k + ' b', ptol=0.35)
    except RuntimeError as ex:
        Vb2, Fb2 = full_remesh(Vb, Fb, fr, g, SC, 'cut'); ib = dict(remeshed=True, err=str(ex)[:80])
    info.update(edit_a=ia, edit_b=ib, vol_a=[round(mesh_volume(Va, Fa), 1), round(mesh_volume(Va2, Fa2), 1)],
                vol_b=[round(mesh_volume(Vb, Fb), 1), round(mesh_volume(Vb2, Fb2), 1)])
    # ---- checks on the meshes: printed pose, bending range (core and pads apart), overhangs
    info.update(check(k, kk, fr, g, Va2, Fa2, Vb2, Fb2, SB, SK, SC))
    info.update(rom_check(kk, fr, Va2, Fa2, Vb2, Fb2))
    info['time_s'] = round(time.time() - t0)
    if verbose: print(json.dumps({q: v for q, v in info.items() if q != 'params'}), flush=True)
    return dict(info=info, a=(Va2, Fa2), b=(Vb2, Fb2), frame=(fr.O, fr.M))


def moved(Q, th, u):
    """knuckle-side points (mount pose, local) moved to bending angle th and push offset u."""
    c, s = np.cos(np.radians(th)), np.sin(np.radians(th)); Q = Q.copy(); Q[:, 2] += 0
    x = c * Q[:, 0] + s * Q[:, 2]; z = -s * Q[:, 0] + c * Q[:, 2]
    return np.c_[x, Q[:, 1], z + u]


def check(k, kk, fr, g, Va, Fa, Vb, Fb, SB, SK, SC):
    P = fr.loc(surface_points(Va, Fa, 0.07))
    hi = g.lo + (g.n - 1) * H
    zone = np.all((P > g.lo + 0.2) & (P < hi - 0.2), axis=1)
    Pz = P[zone]; kn = g.lookup(SK, Pz) < 0.12                        # knuckle surface (incl. neck)
    xo = kk['x_ao']; padm = (np.abs(Pz[:, 0]) > xo - 0.05) & (np.abs(Pz[:, 2]) < hg.PAD_L + 1.2) & (np.abs(Pz[:, 1]) <= kk['h_k'] + 0.4)
    hubf = (np.hypot(Pz[:, 0], Pz[:, 2]) < R_H + 0.15) & (Pz[:, 2] > -0.6)
    out = {}
    d = g.lookup(SB, moved(Pz, 0.0, -kk['T'])); i = np.argmin(d)
    out['printed_clear'] = round(float(d.min()), 3); out['printed_worst_at'] = np.round(Pz[i], 2).tolist()
    worst = (9.0, None); pad_pen = []
    for th in np.arange(-ROM, ROM + 0.01, 1.5):
        d = g.lookup(SB, moved(Pz, th, 0.0)); m = ~padm & ~hubf
        i = np.argmin(np.where(m, d, 9)); 
        if d[i] < worst[0]: worst = (float(d[i]), np.round(Pz[i], 2).tolist() + [float(th)])
        pad_pen.append(float(-d[padm].min()) if padm.any() else float("nan"))
    out['bend_core_clear'] = round(worst[0], 3); out['bend_worst_at'] = worst[1]
    out['pad_squeeze'] = [round(min(pad_pen), 3), round(max(pad_pen), 3)]
    # internal overhangs (faces of the knuckle and of the cavity that look down more than 45 deg; print up = local y)
    for nm, (V, F), SS in (('a', (Va, Fa), SK), ('b', (Vb, Fb), SC)):
        Vl = fr.loc(V); T_ = Vl[F]; cen = T_.mean(1)
        inz = np.all((cen > g.lo + 0.2) & (cen < hi - 0.2), axis=1)
        inz[inz] = np.abs(g.lookup(SS, cen[inz])) < 0.15
        inz &= cen[:, 2] > kk['z_face'] + 0.3
        N = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]); A = 0.5 * np.linalg.norm(N, axis=1); n = N / np.maximum(2 * A[:, None], 1e-12)
        bad = inz & (n[:, 1] < -0.73)
        out['overhang_mm2_' + nm] = round(float(A[bad].sum()), 3)
        if bad.any(): out['overhang_where_' + nm] = np.round(np.percentile(cen[bad], [5, 50, 95], axis=0), 1).tolist()
    return out


def rom_check(kk, fr, Va, Fa, Vb, Fb):
    """whole vertebrae: a turned about the pivot against b, outside the joint zone; the bending range each way with
    >= 0.15 mm between the bones."""
    Pa = fr.loc(surface_points(Va, Fa, 0.15)); Vbl = fr.loc(Vb)
    zone = (np.abs(Pa[:, 0]) < kk['r_pad'] + C + 0.6) & (np.abs(Pa[:, 1]) < kk['h_k'] + R_H + C + 0.6) & (Pa[:, 2] > kk['z_face'] - 0.8)
    Pa = Pa[~zone]
    lo = np.minimum(Pa.min(0), Vbl.min(0)) - 1.0; hi = np.maximum(Pa.max(0), Vbl.max(0)) + 1.0
    lo[2] = max(lo[2], kk['z_face'] - 14.0); hi[2] = min(hi[2], kk['z_face'] + 14.0)
    g = Grid(lo, hi, 0.12); SBc = sdf_from_occ(occupancy_vote(Vbl, Fb, g), g.h)
    inb = np.all((Pa > lo + 0.5) & (Pa < hi - 0.5), axis=1); Pa = Pa[inb]
    res = {}
    for sg in (1, -1):
        ok = 0.0
        for th in np.arange(0.5, ROM + 0.01, 0.5):
            d = g.lookup(SBc, moved(Pa, sg * th, 0.0)).min()
            if d < 0.15: break
            ok = th
        res['rom_%s' % ('pos' if sg > 0 else 'neg')] = float(ok)
    res['rest_clear'] = round(float(g.lookup(SBc, Pa).min()), 3)
    return res


if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else 'L4|L5'
    r = build_joint(k)
    pickle.dump(r, open(OUT + 'joint_%s.pkl' % k.replace('|', '-'), 'wb'))
