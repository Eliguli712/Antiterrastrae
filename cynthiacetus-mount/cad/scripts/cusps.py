"""Cusps of the first upper incisors (I1, both sides). In the scan both I1 crowns end in blunt, rounded stubs at the tip
of the snout. Each stub gets a conical cusp along its own axis:
 * axis: centroids of cross-sections of the stub (0.4 - 2.4 mm behind its end), fitted by a line, three rounds; the
   start direction points forward, down and outwards from the snout tip (so the fit cannot run along the tooth row)
 * cusp: a round cone from 0.8 mm inside the stub (radius 0.95 x the stub radius there) to a tip ball of TIP_R, half
   angle HALF; joined to the stub with a 0.25 mm smooth blend
 * the jaw must still close: clearance of the new cusps to the mandible over the whole gape (occlusion to 75 degrees)
python3 cusps.py -> cusps.pkl {B099, info}, cusps.json"""
import sys; sys.argv = [sys.argv[0]]
from common import *
from pip_edit import edit2
import json, os
TIP_R, HALF, BLEND = 0.5, 21.0, 0.25
TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); P_ = TB['params']
HG = np.array(P_['hinge']); C0 = np.array(P_['c0']); SGN = P_['sign']; ROM = P_['ROM']


class WF:
    def loc(self, P): return np.asarray(P)
    def glob(self, Q): return np.asarray(Q)


def jaw(P, deg):
    th = SGN * np.radians(deg); Q = P - C0; ct, st = np.cos(th), np.sin(th)
    return C0 + Q * ct + np.cross(HG, Q) * st + np.outer(Q @ HG, HG) * (1 - ct)


def round_cone(p, a, b, r1, r2):
    """signed distance to the round cone between ball (a, r1) and ball (b, r2)."""
    ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    pa = p - a; y = pa @ ba; z = y - l2
    x2 = np.sum((pa * l2 - np.outer(y, ba)) ** 2, axis=1); y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    d3 = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    d1 = np.sqrt(x2 + z2) * il2 - r2; d2 = np.sqrt(x2 + y2) * il2 - r1
    return np.where(np.sign(z) * a2 * z2 > k, d1, np.where(np.sign(y) * a2 * y2 < k, d2, d3))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


if __name__ == '__main__':
    VS, FS = pickle.load(open(SP + 'mount2/thick2/B099.pkl', 'rb'))['mesh']
    hj = SP + 'mount2/hyoid_jaw.pkl'
    VM, FM = pickle.load(open(hj, 'rb'))['mandible'] if os.path.exists(hj) else pickle.load(open(SP + 'mount2/thick2/B100.pkl', 'rb'))['mesh']
    ymin = VS[:, 1].min(); T_ = VS[FS]; Fs = FS[np.all(T_[:, :, 1] < ymin + 16.0, axis=1)]
    P = surface_points(VS, Fs, 0.05); front = P[P[:, 1] < ymin + 9.0]; print('snout points', len(P), flush=True)
    xm = float(np.median(front[:, 0])); info = dict(midline_x=round(xm, 2)); new = (VS, FS)
    for side, sg in (('L', 1.0), ('R', -1.0)):
        Q = front[(front[:, 0] - xm) * sg > 0.3]
        e = unit(np.array([0.35 * sg, -0.75, -0.55])); t = Q[np.argmax(Q @ e)]; a = e
        for it in range(4):
            near = P[np.linalg.norm(P - t, axis=1) < 4.0]; s = (near - t) @ a
            cs = []
            for s0 in np.arange(0.4, 2.41, 0.2):
                m = np.abs(s + s0) < 0.12
                r = np.linalg.norm((near[m] - t) - np.outer(s[m], a), axis=1) if m.any() else np.zeros(0)
                if m.sum() > 12 and np.percentile(r, 90) < 2.2: cs.append(near[m].mean(0))
            if len(cs) < 4: break
            cs = np.array(cs); c = cs.mean(0); _, _, vt = np.linalg.svd(cs - c, full_matrices=False); a_new = vt[0] * np.sign(vt[0] @ a)
            a = unit(0.5 * a + 0.5 * a_new)
            # the end of the stub along the new axis: the farthest point within 1.5 mm of the axis line
            near = P[np.linalg.norm(P - c, axis=1) < 5.0]; rr = np.linalg.norm((near - c) - np.outer((near - c) @ a, a), axis=1)
            cand = near[rr < 1.2]; t = cand[np.argmax((cand - c) @ a)]
        # radius of the stub 0.8 mm behind its end
        near = P[np.linalg.norm(P - t, axis=1) < 4.0]; s = (near - t) @ a; m = np.abs(s + 0.8) < 0.15
        rad = float(np.median(np.linalg.norm((near[m] - t) - np.outer(s[m], a), axis=1)))
        cax = t - (t - c - ((t - c) @ a) * a)                                     # end point moved onto the axis line
        r1 = 0.95 * rad; base = cax - 0.8 * a; L = (r1 - TIP_R) / np.tan(np.radians(HALF)); tip = base + (L + 0.0) * a
        if L < 0.6: L = 0.6; tip = base + L * a
        lo = np.minimum(base, tip) - r1 - 1.0; hi = np.maximum(base, tip) + r1 + 1.0; g = Grid(lo, hi, 0.04)
        X, Y, Z = g.coords(); G = np.stack([X, Y, Z], -1).reshape(-1, 3); del X, Y, Z
        CN = round_cone(G, base, tip, r1, TIP_R).reshape(tuple(g.n)).astype(np.float32)
        v0 = mesh_volume(*new); print(side, 'axis', np.round(a, 3), 'end', np.round(t, 2), 'radius %.2f' % rad, 'cone length %.2f' % L, flush=True)
        Vn, Fn, inf = edit2(*new, WF(), lambda Q_: g.lookup(CN, Q_) - 0.7, lambda Q_, S_: smin(S_, g.lookup(CN, Q_), BLEND), lo + 0.15, hi - 0.15,
                            h=0.04, steps=8, dr=0.05, label='I1 cusp ' + side, ptol=0.3)
        new = (Vn, Fn)
        Tn_ = new[0][new[1]]; Fn_ = new[1][np.all(Tn_[:, :, 1] < ymin + 16.0, axis=1)]
        Pc = surface_points(new[0], Fn_, 0.04); Pc = Pc[round_cone(Pc, base, tip, r1, TIP_R) < 0.05]
        Tm = VM[FM]; Fm_ = FM[np.all(Tm[:, :, 1] < ymin + 45.0, axis=1)]; tm = cKDTree(surface_points(VM, Fm_, 0.08)); clr = []
        for th in np.arange(ROM[0], ROM[1] + 0.01, 1.0):
            clr.append((float(th - ROM[0]), float(tm.query(jaw(Pc, -th))[0].min())))   # cusp moved by the inverse jaw motion vs the resting mandible
        w = min(clr, key=lambda x: x[1])
        info[side] = dict(stub_end=np.round(t, 2).tolist(), axis=np.round(a, 3).tolist(), stub_radius=round(rad, 2), cusp_height_beyond_stub=round(float(L - 0.8 + TIP_R), 2),
                          tip=np.round(tip + TIP_R * a, 2).tolist(), tip_radius=TIP_R, half_angle_deg=HALF, added_mm3=round(mesh_volume(*new) - v0, 3),
                          min_clear_to_mandible=round(w[1], 2), at_gape_deg=w[0])
        print(side, info[side], flush=True)
        pickle.dump(dict(B099=new, info=info), open(SP + 'mount2/cusps.pkl', 'wb'))
    pickle.dump(dict(B099=new, info=info), open(SP + 'mount2/cusps.pkl', 'wb')); json.dump(info, open(SP + 'mount2/cusps.json', 'w'), indent=1)
    import rview
    lo = np.array([-8, -168, 8.0]); hi = np.array([14, -148, 22.0]); im = []
    for view, up in [((-1, 0, 0), (0, 0, 1)), ((1, 0, 0), (0, 0, 1)), ((0, 0, 1), (0, -1, 0)), ((0, 1, 0), (0, 0, 1))]:
        im.append(rview.render(*new, view, up, px=0.025, lo=lo, hi=hi))
    rview.save(SP + 'mount2/t_cusps.png', im)
