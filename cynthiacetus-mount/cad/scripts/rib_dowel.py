"""Ribs v4: natural articular surfaces + hidden pins. Each rib keeps its scanned place against its vertebra (no clips,
no cups). One printed round pin (diameter 2R, a 0.15 mm flat for the bed) joins the rib end to the vertebra: blind holes
in both, axis chosen where both bones leave the most wall round the hole; the pin crosses the gap between the rib and
its facet (0.1 - 2 mm), so it is hidden once the rib is on. The pin goes into the vertebra first, the rib slides onto it
along the pin axis (that path is checked against the vertebrae and the other ribs); glue.
Holes: pin + CLR, END deeper, 45 degree roof for the print 'up' of each part; where the bone is thin a collar swells the
surface by at most LIM round the hole.
python3 rib_dowel.py [R05L ...] -> ribpin/<tag>.pkl {rep, pin, ...}, ribpin/rib_<code>.pkl, ribpin/vert_<v>.pkl, ribpin/report.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
from blocks import bone_mesh, SPC, ribno
from pip_build import SEGS, SEG_OF, SEG_UP, ORDER, J, jtype
import final_meshes as FMX
import hyoid_jaw as HJW
from rib_plates import flat
from scipy import ndimage
import json, os, time
OUT = SP + 'mount2/' + os.environ.get('RIBOUT', 'ribpin') + '/'; os.makedirs(OUT, exist_ok=True)
RS = pickle.load(open(SP + 'mount2/ribsnap_s.pkl', 'rb'))
R_PIN, DA, DB, GAPMAX, CLR, END, GH = 0.6, 1.5, 1.8, 2.2, 0.08, 0.30, 0.08
HOLE = dict(pclr=0.10, lim=0.8, wall=1.0)
HOSTS = [v for v in ORDER if v[0] in 'TC' and v != 'C1'] + [v for v in ORDER if v.startswith('L')][:2]
HJW.CLR, HJW.END = CLR, END


def t2(code):
    f = SP + 'mount2/thick2/%s.pkl' % code
    return pickle.load(open(f, 'rb'))['mesh'] if os.path.exists(f) else FMX.base_mesh(code)


def rib_mesh(code):
    f = OUT + 'rib_%s.pkl' % code
    return pickle.load(open(f, 'rb')) if os.path.exists(f) else t2(code)


def vert_mesh(v):
    f = OUT + 'vert_%s.pkl' % v
    return pickle.load(open(f, 'rb')) if os.path.exists(f) else t2(SPC[v])


def build(tag):
    t0 = time.time(); c = RS['clips'][tag]; code = c['rib']; Vr, Fr = rib_mesh(code)
    Pr_all = surface_points(Vr, Fr, 0.1)
    hosts = []
    for v in HOSTS:
        Vv, Fv = vert_mesh(v)
        if np.any(Vv.min(0) > Vr.max(0) + 3) or np.any(Vv.max(0) < Vr.min(0) - 3): continue
        if cKDTree(surface_points(Vv, Fv, 0.3)).query(Pr_all[::3])[0].min() < 2.6: hosts.append(v)
    if not hosts: return dict(tag=tag, rib=code, error='no vertebra within 2.6 mm')
    HM = {v: vert_mesh(v) for v in hosts}; th = cKDTree(np.vstack([surface_points(*HM[v], 0.2) for v in hosts]))
    prox = Pr_all[th.query(Pr_all)[0] < 2.6]; lo = prox.min(0) - 4.5; hi = prox.max(0) + 4.5; g = Grid(lo, hi, GH)
    SR = sdf_from_occ(occupancy_vote(Vr, Fr, g), GH).astype(np.float32)
    SHv = {v: sdf_from_occ(occupancy_vote(*HM[v], g), GH).astype(np.float32) for v in hosts}
    oth = np.zeros(tuple(g.n), bool)
    for t2_, c2 in RS['clips'].items():
        if c2['rib'] != code:
            V2, F2 = rib_mesh(c2['rib'])
            if np.all(V2.max(0) > lo) and np.all(V2.min(0) < hi): oth |= occupancy_vote(V2, F2, g)
    SO = sdf_from_occ(oth, GH).astype(np.float32) if oth.any() else np.full(tuple(g.n), 9.0, np.float32)
    fR = lambda P: g.lookup(SR, P)
    best_all = []
    def keep_out(v):
        """spheres round the snap / keyed joints of v with its neighbours: no pin hole there."""
        i = ORDER.index(v); ks = ([ORDER[i - 1] + '|' + v] if i else []) + ([v + '|' + ORDER[i + 1]] if i + 1 < len(ORDER) else [])
        return [(np.asarray(J[k]['p'], float), 0.8 * float(J[k]['D'])) for k in ks if k in J and jtype(k) != 'fuse']
    for v in hosts:
        SH = SHv[v]; fH = lambda P, SH=SH: g.lookup(SH, P); KO = keep_out(v)
        others = [SO] + [SHv[w] for w in hosts if w != v]; SOv = np.minimum.reduce(others); fO = lambda P, SOv=SOv: g.lookup(SOv, P)
        idx = np.argwhere(SR < -0.45); CA = g.lo + idx * GH; CA = CA[g.lookup(SH, CA) < 3.5]
        idx = np.argwhere(SH < -0.45); CB = g.lo + idx * GH; CB = CB[g.lookup(SR, CB) < 3.5]
        if not len(CA) or not len(CB): continue
        rng = np.random.default_rng(2); CA = CA[rng.choice(len(CA), min(150, len(CA)), replace=False)]; CB = CB[rng.choice(len(CB), min(400, len(CB)), replace=False)]
        s = np.arange(-(DA + END + 1.0), GAPMAX + DA + DB + 2 * END + 6.0, 0.1); i0 = int(np.searchsorted(s, 0.0))
        for pa in CA:
            Vv_ = CB - pa; L = np.linalg.norm(Vv_, axis=1); sel = (L > 0.4) & (L < GAPMAX + DA + DB + 3.0)
            if not sel.any(): continue
            bbs = Vv_[sel] / L[sel, None]; Ls = L[sel]; X = pa + s[None, :, None] * bbs[:, None, :]; m = len(bbs)
            va = fR(X.reshape(-1, 3)).reshape(m, -1); vb = fH(X.reshape(-1, 3)).reshape(m, -1)
            outA = va[:, i0:] >= 0; has = outA.any(1); ea = s[i0 + np.argmax(outA, 1)]
            mB = (vb >= 0) & (s[None, :] <= Ls[:, None]); kB = mB.shape[1] - 1 - np.argmax(mB[:, ::-1], 1); eb = s[np.minimum(kB + 1, len(s) - 1)]
            gap = eb - ea; ok = has & mB.any(1) & (gap >= -0.05) & (gap <= GAPMAX)
            inB = (s[None] > eb[:, None] + 0.3) & (s[None] < eb[:, None] + DB + END); ok &= np.where(inB, vb, -9).max(1) <= -0.2
            inA = (s[None] > ea[:, None] - DA - END) & (s[None] < ea[:, None] - 0.3); ok &= np.where(inA, va, -9).max(1) <= -0.2
            for kp, kr in KO:
                endp = pa + (eb[:, None] + np.array([0.0, (DB + END) / 2, DB + END])[None, :])[..., None] * bbs[:, None, :]
                ok &= np.linalg.norm(endp - kp, axis=2).min(1) > kr + R_PIN + 0.6
            if not ok.any(): continue
            vis = (s[None] > ea[:, None] + 0.3) & (s[None] < eb[:, None] - 0.3); vo = fO(X.reshape(-1, 3)).reshape(m, -1)
            ok &= np.where(vis, vo, 9).min(1) >= R_PIN + 0.25
            mid = (s[None] > ea[:, None] + 1.0) & (s[None] < eb[:, None] - 1.0)
            ok &= (np.where(mid, va, 9).min(1) >= R_PIN + 0.1) & (np.where(mid, vb, 9).min(1) >= R_PIN + 0.1)
            for k in np.nonzero(ok)[0]:
                core = float(max(np.where(inA[k], va[k], -9).max(), np.where(inB[k], vb[k], -9).max()))
                best_all.append((float(max(gap[k], 0)) + 0.5 * (1 - min(-core, 1.0)), pa + ea[k] * bbs[k], pa + eb[k] * bbs[k], bbs[k], v, round(float(max(gap[k], 0)), 2)))
    if not best_all: return dict(tag=tag, rib=code, error='no pin axis', hosts=hosts)
    best_all.sort(key=lambda x: x[0])

    def wall_est(ea, eb, bb, f_r, f_h):
        u = unit(np.cross(bb, [0.3, 0.5, 0.8])); w = np.cross(bb, u); ws = []
        for f_, c0, s0, s1 in ((f_r, ea, -DA, -0.3), (f_h, eb, 0.3, DB)):
            for s_ in np.arange(s0, s1 + 1e-6, 0.3):
                for th_ in np.radians(np.arange(0, 360, 45)):
                    d_ = np.cos(th_) * u + np.sin(th_) * w; rr = np.arange(R_PIN + 0.05, R_PIN + 2.0, 0.05); ins = f_(c0 + s_ * bb + rr[:, None] * d_) < 0
                    ws.append(2.0 if ins.all() else float(rr[np.argmin(ins)] - R_PIN - CLR))
        return float(np.percentile(ws, 10))
    top = []
    for cnd in best_all[:600:4]:
        sc, ea, eb, bb, v, gp = cnd; we = wall_est(ea, eb, bb, fR, lambda P, v=v: g.lookup(SHv[v], P)); top.append((sc - 1.5 * min(we, 1.0), ea, eb, bb, v, gp, we))
    top.sort(key=lambda x: x[0])
    # the rib's way onto the pin: rib surface moved back along the axis must stay clear of vertebrae and ribs
    allobst = np.minimum.reduce([SO] + [SHv[w] for w in hosts]); Pchk = Pr_all[np.all((Pr_all > lo + 0.3) & (Pr_all < hi - 0.3), axis=1)][::2]
    seat = g.lookup(allobst, Pchk)
    chosen = None; tried = []; errs = []
    upr = flat(Vr)[0][2]
    for cnd in top[:60]:
        sc, ea, eb, bb, v, gp, we = cnd; worst = 9.0
        for sv in np.arange(0.1, DA + END + 0.31, 0.1):
            dd = g.lookup(allobst, np.clip(Pchk - sv * bb, lo + 0.2, hi - 0.2)) - np.minimum(seat, 0); worst = min(worst, float(dd.min()))
        tried.append(round(worst, 2))
        if worst <= 0.03: continue
        p0 = ea - DA * bb; p1 = eb + DB * bb; ten = HJW_cyl(p0, p1, R_PIN); Lw = float(np.linalg.norm(p1 - p0))
        upv = np.asarray(SEG_UP[SEG_OF[v]], float)
        try:
            Vh, Fh, repB = HJW.socket(*HM[v], upv, ten, ten, bb, eb, 'rib pin %s in %s' % (tag, v), Lw, **HOLE)
            Vr2, Fr2, repA = HJW.socket(Vr, Fr, upr, ten, ten, -bb, ea, 'rib pin %s in rib %s' % (tag, code), Lw, **HOLE)
        except RuntimeError as ex:
            errs.append(str(ex)[-80:]); continue
        chosen = cnd + (worst,); break
    if chosen is None: return dict(tag=tag, rib=code, error='no pin axis that the rib can slide onto and that zips', path=tried[:8], zip_errors=errs[:3])
    sc, ea, eb, bb, v, gp, we, worst = chosen
    pickle.dump((Vh, Fh), open(OUT + 'vert_%s.pkl' % v, 'wb')); pickle.dump((Vr2, Fr2), open(OUT + 'rib_%s.pkl' % code, 'wb'))
    pin = HJW_dowel(p0, p1, R_PIN, upr)
    rep = dict(tag=tag, rib=code, type=c['type'], host=v, pin_diameter=2 * R_PIN, pin_length=round(Lw, 2), visible_gap=gp, axis=np.round(bb, 3).tolist(),
               into_rib=DA, into_vertebra=DB, wall_est_p10=round(we, 2), slide_clear=round(worst, 2), hole_rib=repA, hole_vertebra=repB,
               rib_print_up=np.round(upr, 3).tolist(), candidate=len(tried) - 1, time_s=round(time.time() - t0))
    pickle.dump(dict(rep=rep, pin=pin, p0=p0, p1=p1, axis=bb, host=v), open(OUT + tag + '.pkl', 'wb'))
    return rep


def HJW_cyl(p0, p1, R):
    ax = unit(p1 - p0); L = float(np.linalg.norm(p1 - p0))
    def f(P):
        q = P - p0; t = q @ ax; r = np.linalg.norm(q - np.outer(t, ax), axis=1)
        return np.maximum(r - R, np.maximum(-t, t - L))
    return f


def HJW_dowel(p0, p1, R, flat_up):
    import pip_edit as pe
    ax = unit(p1 - p0); L = float(np.linalg.norm(p1 - p0)); fu = unit(flat_up - (flat_up @ ax) * ax); fw = np.cross(fu, ax)
    g_ = Grid(np.array([-0.6, -R - 0.4, -R - 0.4]), np.array([L + 0.6, R + 0.4, R + 0.4]), 0.03); X, Y, Z = g_.coords()
    S_ = np.maximum.reduce([np.hypot(Y, Z) - R, -X, X - L, -(Z + R - 0.15)])
    S_ = np.maximum(S_, np.hypot(Y, Z) + np.abs(X - L / 2) - (L / 2 + R - 0.1))
    V_, F_ = mesh_from_sdf(S_.astype(np.float32), g_, level=0.0); V_, F_ = pe.weld(V_, F_)
    if len(F_) > 2000: V_, F_ = pe.simplify_fast(V_, F_, 2000, max_err=0.002)
    M_ = np.array([ax, fw, fu])
    if np.linalg.det(M_) < 0: M_ = np.array([ax, -fw, fu])
    return p0 + V_ @ M_, F_


if __name__ == '__main__':
    REP = OUT + 'report.json'; rep = json.load(open(REP)) if os.path.exists(REP) else {}
    for tag in (args or sorted(RS['clips'])):
        if tag in rep and not args and 'error' not in rep[tag]: continue
        try: r = build(tag)
        except Exception as ex:
            import traceback; r = dict(tag=tag, error=str(ex)[:300], tb=traceback.format_exc()[-600:])
        rep[tag] = r; json.dump(rep, open(REP, 'w'), indent=0); print(json.dumps(r)[:700], flush=True)
