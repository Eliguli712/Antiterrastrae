"""Hyoid v4: the five elements stay in the fossil pose (as scanned with the skull and the mandible) and are carried by
the mandible, so the set opens and closes with the jaw and never meets it.
 pieces (each prints flat on its own plane, no support):
   L  left stylohyal  + strut to the left ramus  + link towards the basihyal
   R  right stylohyal + strut to the right ramus + link
   C  basihyal with the two thyrohyals (welded where they touch)
 joints: flat tenons (TW x TH, flat side on the bed) in blind mortises (CLR all round, END at the end, 45 degree roof in
   the print 'up' of the host); a collar of WALL grows round a mortise where the bone is thinner. Both strut tenons point
   the same way (dS): the assembled hyoid pushes onto the mandible in one move.
 clearance: the hyoid moves with the mandible; where a stylohyal tip would meet the skull base / atlas between occlusion
   and full gape it is trimmed back to CLEAR.
python3 hyoid_jaw.py -> hyoid_jaw.pkl, hyoid_jaw.json"""
import sys; sys.argv = [sys.argv[0]]
from common import *
from blocks import bone_mesh
from pip_edit import edit2
import pip_edit as pe
import thick2 as T2
from hj_geom import roof_fill
import final_meshes as FMX
from scipy import ndimage
import json, os
DBG = bool(os.environ.get('HYDBG'))
DOWEL = dict(pclr=0.10, lim=0.8, wall=0.9)          # dowel holes: collar hugs the pin, stays within 0.55 mm of the bone
CLR, END, WALL, PCLR, CLEAR, H, DEPTH = 0.08, 0.30, 0.6, 0.20, 0.40, 0.05, -0.25
TW, TH, TL, TLC = 1.2, 1.5, 1.6, 1.4          # tenon width, height above the bed, length in the mandible / in the basihyal set
BW, BT = 1.6, 2.0                             # bar width, height above the bed
TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); P_ = TB['params']
HG = np.array(P_['hinge']); C0 = np.array(P_['c0']); SGN = P_['sign']; ROM = P_['ROM']
TP = pickle.load(open(SP + 'mount2/tips.pkl', 'rb'))
HY = ['B101', 'B102', 'B103', 'B104', 'B105']; CEN = ['B105', 'B101', 'B102']; SIDE = {'L': 'B103', 'R': 'B104'}


def jaw(P, deg):
    th = SGN * np.radians(deg); Q = P - C0; ct, st = np.cos(th), np.sin(th)
    return C0 + Q * ct + np.cross(HG, Q) * st + np.outer(Q @ HG, HG) * (1 - ct)


def t2(c, fallback):
    f = SP + 'mount2/thick2/%s.pkl' % c
    return pickle.load(open(f, 'rb'))['mesh'] if os.path.exists(f) else fallback


class WF:
    def loc(self, P): return np.asarray(P)
    def glob(self, Q): return np.asarray(Q)


def smin(a, b, k=0.2):
    hh = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * hh - k * hh * (1 - hh)


def rbox(P, o, ex, ey, ez, lo3, hi3, r):
    """rounded box in the frame (o; ex, ey, ez): negative inside."""
    q = P - o; L = np.c_[q @ ex, q @ ey, q @ ez]; c = (np.asarray(lo3) + np.asarray(hi3)) / 2; b = (np.asarray(hi3) - np.asarray(lo3)) / 2
    d = np.abs(L - c) - (b - r)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r


def sdf_grid(meshes, lo, hi, h):
    g = Grid(lo, hi, h); occ = np.zeros(tuple(g.n), bool)
    for V, F in meshes:
        if np.all(V.max(0) > lo) and np.all(V.min(0) < hi): occ |= occupancy_vote(V, F, g)
    return g, sdf_from_occ(occ, h).astype(np.float32)


def look(g, S, P):
    return g.lookup(S, np.clip(P, g.lo + 0.01, g.hi - 0.01))


def frame_of(d):
    a = np.array([0, 0, 1.0]) if abs(d[2]) < 0.9 else np.array([1.0, 0, 0]); u = unit(np.cross(a, d)); return u, np.cross(d, u)


UPC = None


def socket(Vh, Fh, up, ten, piece, d, q, label, trav, back=0.7, mouth_out=False, pclr=PCLR, lim=None, wall=WALL):
    """collar + mortise for the tenon ten(P) in the host; piece(P) = the part that carries the tenon (without it)."""
    if up is None: up = UPC
    e1 = unit(np.cross(up, d)) if abs(up @ d) < 0.95 else unit(np.cross(up, [1.0, 0, 0])); e2 = np.cross(up, e1); fr = T2.Fr(q, np.array([e1, e2, up]))
    g = Grid(np.full(3, -4.5), np.full(3, 4.5), H); shp = tuple(g.n)
    X, Y, Z = g.coords(); Pw = fr.glob(np.stack([X, Y, Z], -1).reshape(-1, 3)); del X, Y, Z
    Sh = sdf_from_occ(occupancy_vote(fr.loc(Vh), Fh, g), H).astype(np.float32)
    Mo = ((np.minimum(ten(Pw), ten(Pw - END * d)) - CLR < 0) & (((Pw - q) @ d) > -back)).reshape(shp)
    Mo = roof_fill(Mo, up_axis=2); SM = sdf_from_occ(Mo, H).astype(np.float32)
    sw = piece(Pw)
    for s in np.arange(0.1, trav + 0.01, 0.1): sw = np.minimum(sw, piece(Pw + s * d))
    B = np.maximum(SM - wall, pclr - sw.reshape(shp)).astype(np.float32)
    if lim is not None: B = np.maximum(B, Sh - lim)                    # the collar only swells the bone round the hole
    reg = np.minimum(B, SM); err = None
    for grow in (0.3, 0.5, 0.8, 1.1, 0.2):
        try:
            Vn, Fn, inf = edit2(Vh, Fh, fr, lambda P: g.lookup(reg, P) - grow, lambda P, S_: np.maximum(smin(S_, g.lookup(B, P)), -g.lookup(SM, P)),
                                g.lo + 0.3, g.hi - 0.3, h=H, steps=8, dr=0.1, label=label, ptol=0.4)
            err = None; break
        except RuntimeError as ex: err = str(ex)[:200]
    if err: raise RuntimeError('socket %s: %s' % (label, err))
    host_new = ((Sh < 0) | (smin(Sh, B) < 0)) & ~Mo
    Dout = ndimage.distance_transform_edt(host_new | Mo) * H
    rim = Mo & ~ndimage.binary_erosion(Mo) & ndimage.binary_dilation(host_new) & (sw.reshape(shp) > 0.6)
    wall = Dout[rim] if rim.any() else np.array([0.0])
    return Vn, Fn, dict(wall_min=round(float(wall.min()), 2), wall_p10=round(float(np.percentile(wall, 10)), 2),
                        added_mm3=round(mesh_volume(Vn, Fn) - mesh_volume(Vh, Fh), 2), inside_share=round(float((Mo & (Sh < 0)).sum()) / max(1, int(Mo.sum())), 2))


if __name__ == '__main__':
    CACHE = SP + 'mount2/hyoid_cache.pkl'
    if os.environ.get('HYCACHE') and os.path.exists(CACHE):
        info, HM, VMd, FMd, glo, ghi, SS = pickle.load(open(CACHE, 'rb')); gS = Grid(glo, ghi, 0.2); ANG = np.arange(ROM[0], ROM[1] + 0.01, 1.5)
        allp = np.vstack([HM[c][0] for c in HY])

        def SSw(P):
            out = np.full(len(P), 9.0, np.float32)
            for t in ANG: out = np.minimum(out, look(gS, SS, jaw(P, t)))
            return out
    else:
        info = {}
        HM = {c: t2(c, bone_mesh(c)) for c in HY}
        VMd, FMd = t2('B100', TP['B100']); VS, FS = t2('B099', TP['B099'])
        A4 = pickle.load(open(SP + 'mount2/a4_parts.pkl', 'rb'))
        stat = [(VS, FS)] + [FMX.base_mesh(c) for c in ('B098', 'B097', 'B096', 'B095')] + list(TB['parts'].values()) + [v for k, v in A4.items() if k.startswith('LOCK')]
        allp = np.vstack([HM[c][0] for c in HY]); sw_pts = np.vstack([jaw(allp[::5], t) for t in np.arange(ROM[0], ROM[1] + 0.1, 5.0)])
        gS, SS = sdf_grid(stat, sw_pts.min(0) - 3.5, sw_pts.max(0) + 3.5, 0.2); print('sweep grid', gS.n, flush=True)
        ANG = np.arange(ROM[0], ROM[1] + 0.01, 1.5)

        def SSw(P):
            out = np.full(len(P), 9.0, np.float32)
            for t in ANG: out = np.minimum(out, look(gS, SS, jaw(P, t)))
            return out

        # 1. tips of the stylohyals against the skull base / atlas over the whole gape
        for sd, c in SIDE.items():
            V, F = HM[c]; P = surface_points(V, F, 0.1); w = SSw(P); info['tip_' + sd] = dict(clear_before=round(float(w.min()), 2))
            if w.min() < CLEAR:
                bad = P[w < CLEAR + 0.3]; lo = bad.min(0) - 1.5; hi = bad.max(0) + 1.5; g = Grid(lo, hi, H)
                X, Y, Z = g.coords(); Q = np.stack([X, Y, Z], -1).reshape(-1, 3); W = SSw(Q).reshape(tuple(g.n)); del X, Y, Z
                W = ndimage.gaussian_filter(W, 2.0)                                           # the 0.2 mm sweep grid, smoothed
                v0 = mesh_volume(V, F)
                V, F, inf = edit2(V, F, WF(), lambda P: g.lookup(W, P) - (CLEAR + 0.35), lambda P, S_: np.maximum(S_, CLEAR + 0.05 - g.lookup(W, P)),
                                  lo + 0.3, hi - 0.3, h=H, steps=8, dr=0.1, label='hyoid tip ' + c, ptol=0.4)
                HM[c] = (V, F); P2 = surface_points(V, F, 0.1)
                info['tip_' + sd].update(trimmed_mm3=round(v0 - mesh_volume(V, F), 2), clear_after=round(float(SSw(P2).min()), 2),
                                         shortened_mm=round(float(cKDTree(P2).query(P[w < CLEAR])[0].max()), 2))
            print('tip', sd, info['tip_' + sd], flush=True)


        if os.environ.get('HYCACHE'): pickle.dump((info, HM, VMd, FMd, gS.lo, gS.hi, SS), open(CACHE, 'wb'))
    # 2. dowel joints: printed round pins (0.15 mm flat for the bed), glued. thyrohyals -> basihyal and stylohyal tips ->
    #    basihyal set: blind holes in both bones; stylohyal -> ramus (strut): pushed through the stylohyal into a blind
    #    hole in the ramus. Every joint has its own straight axis, so the parts go together one after another.
    gM, SMd = sdf_grid([(VMd, FMd)], np.array([-24, -92, -28.0]), np.array([24, -60, 4.0]), 0.15)
    gH = Grid(allp.min(0) - 4, allp.max(0) + 4, 0.15); SB = {}
    for c in HY: SB[c] = sdf_from_occ(occupancy_vote(*HM[c], gH), gH.h).astype(np.float32)
    fld = {c: (lambda P, c=c: look(gH, SB[c], P)) for c in HY}; fld['B100'] = lambda P: look(gM, SMd, P)

    def interior(c, near_pts, rad, k=140, core=0.45):
        g_, S_ = (gM, SMd) if c == 'B100' else (gH, SB[c])
        idx = np.argwhere(S_ < -core); P = g_.lo + idx * g_.h
        P = P[cKDTree(near_pts).query(P, distance_upper_bound=rad)[0] < rad]
        return P[np.random.default_rng(1).choice(len(P), min(k, len(P)), replace=False)] if len(P) else P

    def dowel_search(A, Bc, R, dA, dB, gapmax, through_A=False, sweep=False):
        """straight dowel A -> Bc: (score, A exit, Bc entry, axis, info). depth dA into A (or through A), dB into Bc."""
        PAs = surface_points(*HM[A], 0.2); PBs = surface_points(VMd, FMd, 0.25) if Bc == 'B100' else surface_points(*HM[Bc], 0.2)
        PBs = PBs[cKDTree(PAs).query(PBs, distance_upper_bound=gapmax + 3)[0] < gapmax + 3]
        if not len(PBs): return None
        CA = interior(A, PBs, gapmax + 4); CB = interior(Bc, PAs, gapmax + 4)
        fa, fb = fld[A], fld[Bc]; others = [c for c in HY if c not in (A, Bc)]; cands_ = []; why = {}
        for pa in CA:
            v = CB - pa; L = np.linalg.norm(v, axis=1); ok = (L > 0.5) & (L < gapmax + dA + dB + 6)
            for pb, Lb in zip(CB[ok], L[ok]):
                bb = (pb - pa) / Lb; s = np.arange(-8.0, Lb + 8.0, 0.1); X = pa + s[:, None] * bb
                va, vb = fa(X), fb(X); i0 = int(np.searchsorted(s, 0.0)); i1 = min(int(np.searchsorted(s, Lb)), len(s) - 1)
                j = i0
                while j < len(s) - 1 and va[j] < 0: j += 1
                ea = s[j]                                                            # A exit towards Bc
                k = i1
                while k > 0 and vb[k] < 0: k -= 1
                eb = s[k + 1]                                                        # Bc entry
                gap = eb - ea
                if gap < -0.05 or gap > gapmax: why['gap'] = why.get('gap', 0) + 1; continue
                gap = max(gap, 0.0)
                inB = (s > eb + 0.3) & (s < eb + dB + END)
                if not inB.any() or vb[inB].max() > -0.2: why['depthB'] = why.get('depthB', 0) + 1; continue
                if through_A:
                    j2 = i0
                    while j2 > 0 and va[j2] < 0: j2 -= 1
                    entry = s[j2 + 1]
                    if ea - entry < 1.0: why['thinA'] = why.get('thinA', 0) + 1; continue
                    inA = (s > entry + 0.3) & (s < ea - 0.3)
                    if va[inA].max() > -0.15: why['offA'] = why.get('offA', 0) + 1; continue
                    back = X[(s < entry) & (s > entry - (ea - entry) - gap - dB - END - 2)]
                    if len(back) and (fld['B100'](back).min() < R + 0.15 or min(fld[c](back).min() for c in HY if c != A) < R + 0.15):
                        why['access'] = why.get('access', 0) + 1; continue
                else:
                    entry = ea - dA
                    inA = (s > ea - dA - END) & (s < ea - 0.3)
                    if not inA.any() or va[inA].max() > -0.2: why['depthA'] = why.get('depthA', 0) + 1; continue
                vis = X[(s > ea + 0.3) & (s < eb - 0.3)]; mid = X[(s > ea + 1.0) & (s < eb - 1.0)]
                if len(mid) and (fa(mid).min() < R + 0.1 or fb(mid).min() < R + 0.1): why['recross'] = why.get('recross', 0) + 1; continue
                if len(vis):
                    if others and min(fld[c](vis).min() for c in others) < R + 0.3: why['others'] = why.get('others', 0) + 1; continue
                    if Bc != 'B100' and fld['B100'](vis).min() < R + 0.2: why['mand'] = why.get('mand', 0) + 1; continue
                    if sweep and SSw(vis).min() < R + CLEAR: why['sweep'] = why.get('sweep', 0) + 1; continue
                core = float(min(va[inA].max(), vb[inB].max()))
                sc = gap - 0.5 * min(-core, 1.0)
                cands_.append((sc, pa + ea * bb, pa + eb * bb, bb, dict(gap=round(gap, 2), core=round(-core, 2), entry=pa + entry * bb)))
        print('   search %s -> %s: %s' % (A, Bc, why), flush=True)
        # rank by the bone left round the hole: rays square to the axis at 8 angles, every 0.2 mm inside each bone
        def wall_est(cnd):
            _, ea_, eb_, bb_, inf_ = cnd; u_ = unit(np.cross(bb_, [0.3, 0.5, 0.8])); v_ = np.cross(bb_, u_); ws_ = []
            for f_, s0_, s1_ in ((fa, (inf_['entry'] - ea_) @ bb_ + 0.3 if through_A else -dA, -0.3), (fb, 0.3, dB)):
                for s_ in np.arange(s0_, s1_ + 1e-6, 0.2):
                    c_ = (ea_ if f_ is fa else eb_) + s_ * bb_
                    for th_ in np.radians(np.arange(0, 360, 45)):
                        d_ = np.cos(th_) * u_ + np.sin(th_) * v_; rr_ = np.arange(R + 0.05, R + 2.5, 0.05); ins_ = f_(c_ + rr_[:, None] * d_) < 0
                        ws_.append(float(rr_[np.argmin(ins_)] - R - CLR) if ins_.all() is False or not ins_.all() else 2.5)
            return float(np.percentile(ws_, 10)) if ws_ else 0.0
        cands_.sort(key=lambda x: x[0]); top = cands_[:60]
        for i_, cnd in enumerate(top):
            w_ = wall_est(cnd); top[i_] = (cnd[0] - 1.5 * min(w_, 0.9),) + cnd[1:4] + (dict(cnd[4], wall_est=round(w_, 2)),)
        cands_ = top
        out_ = []
        for cnd in sorted(cands_, key=lambda x: x[0]):
            if all(np.linalg.norm(cnd[1] - o[1]) > 0.4 or cnd[3] @ o[3] < 0.97 for o in out_): out_.append(cnd)
            if len(out_) == 6: break
        return out_ or None

    def dowel_mesh(p0, p1, R, flat_up):
        """round pin from p0 to p1, 45 degree chamfers, a 0.15 mm flat on the side opposite flat_up (that side goes on the bed)."""
        ax = unit(p1 - p0); L = float(np.linalg.norm(p1 - p0)); fu = unit(flat_up - (flat_up @ ax) * ax); fw = np.cross(fu, ax)
        g_ = Grid(np.array([-0.6, -R - 0.4, -R - 0.4]), np.array([L + 0.6, R + 0.4, R + 0.4]), 0.04); X, Y, Z = g_.coords()
        S_ = np.maximum.reduce([np.hypot(Y, Z) - R, -X, X - L, -(Z + R - 0.15)])
        S_ = np.maximum(S_, np.hypot(Y, Z) + np.abs(X - L / 2) - (L / 2 + R - 0.12))
        V_, F_ = mesh_from_sdf(S_.astype(np.float32), g_, level=0.0); V_, F_ = pe.weld(V_, F_)
        if len(F_) > 3000: V_, F_ = pe.simplify_fast(V_, F_, 3000, max_err=0.003)
        M_ = np.array([ax, fw, fu])
        if np.linalg.det(M_) < 0: M_ = np.array([ax, -fw, fu])
        return p0 + V_ @ M_, F_

    def cyl(p0, p1, R):
        ax = unit(p1 - p0); L = float(np.linalg.norm(p1 - p0))
        def f(P):
            q = P - p0; t = q @ ax; r = np.linalg.norm(q - np.outer(t, ax), axis=1)
            return np.maximum(r - R, np.maximum(-t, t - L))
        return f

    UP = {}
    for c in HY:
        P_ = HM[c][0]; _c = P_.mean(0); _, _, vt_ = np.linalg.svd(P_[::2] - _c, full_matrices=False); UP[c] = unit(vt_[2])
    JOINTS = [('B101', 'B105', 0.60, 1.4, 1.4, 4.0, False, False, 'thyrohyal L - basihyal'),
              ('B102', 'B105', 0.60, 1.4, 1.4, 4.0, False, False, 'thyrohyal R - basihyal'),
              ('B103', None, 0.60, 1.4, 1.4, 3.0, False, True, 'link L: stylohyal - basihyal set'),
              ('B104', None, 0.60, 1.4, 1.4, 3.0, False, True, 'link R: stylohyal - basihyal set'),
              ('B103', 'B100', 0.75, 0.0, 1.6, 13.0, True, True, 'strut L: stylohyal - left ramus'),
              ('B104', 'B100', 0.75, 0.0, 1.6, 13.0, True, True, 'strut R: stylohyal - right ramus')]
    parts = {}; orient = {}; Vm2, Fm2 = VMd, FMd; info['dowels'] = []
    for A, Bc0, R, dA, dB, gapmax, thr, sw, name in JOINTS:
        if Bc0 is None:
            CL = []
            for c2 in CEN:
                r_ = dowel_search(A, c2, R, dA, dB, gapmax, thr, sw)
                if r_: CL += [(x, c2) for x in r_]
            CL.sort(key=lambda x: x[0][0])
        else:
            r_ = dowel_search(A, Bc0, R, dA, dB, gapmax, thr, sw); CL = [(x, Bc0) for x in (r_ or [])]
        if not CL: raise SystemExit('no dowel for ' + name)
        done = False; errs = []
        for k_, (best, Bc) in enumerate(CL):
            _, ea, eb, bb, inf = best
            p0 = (inf['entry'] + 0.1 * bb) if thr else (ea - dA * bb); p1 = eb + dB * bb
            ten = cyl(p0, p1, R); Lw = float(np.linalg.norm(p1 - p0))
            try:
                if thr:
                    VhA, FhA, repA = socket(*HM[A], UP[A], cyl(p0 - 1.0 * bb, p1, R), ten, bb, inf['entry'], 'hole %s in %s' % (name, A), Lw, back=9.0, mouth_out=True, **DOWEL)
                else:
                    VhA, FhA, repA = socket(*HM[A], UP[A], ten, ten, -bb, ea, 'hole %s in %s' % (name, A), Lw, **DOWEL)
                if Bc == 'B100':
                    VhB, FhB, repB = socket(Vm2, Fm2, np.array([0, 0, 1.0]), ten, ten, bb, eb, 'hole %s in mandible' % name, Lw, **DOWEL)
                else:
                    VhB, FhB, repB = socket(*HM[Bc], UP[Bc], ten, ten, bb, eb, 'hole %s in %s' % (name, Bc), Lw, **DOWEL)
            except RuntimeError as ex:
                errs.append(str(ex)[:90]); continue
            HM[A] = (VhA, FhA)
            if Bc == 'B100': Vm2, Fm2 = VhB, FhB
            else: HM[Bc] = (VhB, FhB)
            done = True; break
        if not done: raise SystemExit('no dowel hole for %s: %s' % (name, errs))
        nm = 'HY_dowel_%s_%s' % (A, Bc); parts[nm] = dowel_mesh(p0, p1, R, UP[A])
        rec = dict(name=name, part=nm, a=A, b=Bc, diameter=2 * R, length=round(Lw, 2), visible=inf['gap'], core=inf['core'], candidate=k_, wall_est=inf.get('wall_est'),
                   through_a=thr, axis=np.round(bb, 3).tolist(), hole_a=repA, hole_b=repB)
        if sw: rec['clear_sweep'] = round(float(SSw(surface_points(*parts[nm], 0.08)).min()), 2)
        info['dowels'].append(rec); print('dowel', json.dumps(rec)[:700], flush=True)
    for c in HY: orient[c] = dict(up=np.round(UP[c], 4).tolist())
    # 4. the whole set against skull, neck and joint parts over the gape
    for c in HY: info.setdefault('clear_sweep', {})[c] = round(float(SSw(surface_points(*HM[c], 0.15)).min()), 2)
    info['mandible_change_mm3'] = round(mesh_volume(Vm2, Fm2) - mesh_volume(VMd, FMd), 2)
    info['params'] = dict(CLR=CLR, END=END, CLEAR=CLEAR, dowel_holes=DOWEL)
    pickle.dump(dict(meshes=HM, mandible=(Vm2, Fm2), parts=parts, orient=orient, info=info), open(SP + 'mount2/hyoid_jaw.pkl', 'wb'))
    json.dump(info, open(SP + 'mount2/hyoid_jaw.json', 'w'), indent=1); print(json.dumps(info)[:1500])
