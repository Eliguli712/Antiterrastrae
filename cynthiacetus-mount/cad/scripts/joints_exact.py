"""The 24 spine joints checked again on the final meshes with the exact inside test (winding >= 1, the solid a slicer
builds) instead of voxel ray parity: same quantities and point sets as hj_build.check / rom_check.
  printed_clear   knuckle side as printed (pulled apart by T) against the caudal vertebra
  bend_core_clear the cores while bending -9..9 deg (pads and hub left out, as in the design check)
  pad_squeeze     how far the pads press in over that range (designed interference)
  rom_pos/neg     bending range of the whole vertebrae with >= 0.15 mm between them
python3 joints_exact.py [M01 ...] -> joints_exact.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from verify_joints import *
import hj_build as HB
from hj_build import moved, grids
from wind import WindB
import time
ID = {v['id']: k for k, v in HJ.items()}


from contacts_exact import BSet


def low_exact(B, Q, n=300, ub=0.5, s=None):
    """least signed distance of points Q to the mesh in B: fast sign for all, exact winding for the n lowest."""
    s = B.sd_fast(Q, ub) if s is None else s; o = np.argsort(s)[:n]; d = B.t.query(Q[o])[0]; ins = B.inside(Q[o]); e = np.where(ins, -d, d)
    i = int(np.argmin(e)); return float(e[i]), int(o[i])


def joint(k):
    v = HJ[k]; kk = dict(v['params']); fr = Fr(*v['frame']); a, b = k.split('|')
    g, ax = grids(kk); hi = g.lo + (g.n - 1) * H
    Va, Fa = FMX.mesh(SPC[a]); Vb, Fb = FMX.mesh(SPC[b]); Val, Vbl = fr.loc(Va), fr.loc(Vb)
    SA = BSet(Val, Fa, g.lo - 0.5, hi + 0.5, 0.1); SB = BSet(Vbl, Fb, g.lo - 1.5, hi + 1.5, 0.03)
    P = SA.P; Pz = P[np.all((P > g.lo + 0.2) & (P < hi - 0.2), axis=1)]
    xo = kk['x_ao']; padm = (np.abs(Pz[:, 0]) > xo - 0.05) & (np.abs(Pz[:, 2]) < HB.hg.PAD_L + 1.2) & (np.abs(Pz[:, 1]) <= kk['h_k'] + 0.4)
    hubf = (np.hypot(Pz[:, 0], Pz[:, 2]) < HB.R_H + 0.15) & (Pz[:, 2] > -0.6)
    out = {}
    d, i = low_exact(SB, moved(Pz, 0.0, -kk['T']), 400)
    out['printed_clear'] = round(d, 3); out['printed_worst_at'] = np.round(Pz[i], 2).tolist()
    worst = (9.0, None); pad = []; core = ~padm & ~hubf
    for th in np.arange(-HB.ROM, HB.ROM + 0.01, 1.5):
        Q = moved(Pz, th, 0.0); sq = SB.sd_fast(Q, 0.5)
        d, i = low_exact(SB, Q[core], 200, s=sq[core])
        if d < worst[0]: worst = (d, np.round(Pz[core][i], 2).tolist() + [float(th)])
        pad.append(-low_exact(SB, Q[padm], 200, s=sq[padm])[0] if padm.any() else float('nan'))
    out['bend_core_clear'] = round(worst[0], 3); out['bend_worst_at'] = worst[1]; out['pad_squeeze'] = [round(min(pad), 3), round(max(pad), 3)]
    # whole vertebrae, outside the joint zone (as rom_check)
    SA2 = BSet(Val, Fa, Val.min(0) - 1, Val.max(0) + 1, 0.15); Pa = SA2.P
    zone = (np.abs(Pa[:, 0]) < kk['r_pad'] + HB.C + 0.6) & (np.abs(Pa[:, 1]) < kk['h_k'] + HB.R_H + HB.C + 0.6) & (Pa[:, 2] > kk['z_face'] - 0.8)
    Pa = Pa[~zone]; Pa = Pa[(Pa[:, 2] > kk['z_face'] - 14.0) & (Pa[:, 2] < kk['z_face'] + 14.0)]
    SBf = BSet(Vbl, Fb, Pa.min(0) - 3, Pa.max(0) + 3, 0.04)
    out['rest_clear'] = round(low_exact(SBf, Pa, 300)[0], 3)
    for sg in (1, -1):
        ok = 0.0
        for th in np.arange(0.5, HB.ROM + 0.01, 0.5):
            if SBf.t.query(moved(Pa, sg * th, 0.0), distance_upper_bound=0.16)[0].min() < 0.15: break
            ok = th
        out['rom_%s' % ('pos' if sg > 0 else 'neg')] = float(ok)
    out['id'] = v['id']
    return out


if __name__ == '__main__':
    keys = [ID.get(x, x) for x in args] if args else sorted(HJ, key=lambda k: FMX.MJ.get(k, k))
    OUT = SP + 'mount2/joints_exact.json'; res = json.load(open(OUT)) if os.path.exists(OUT) and args else {}
    for k in keys:
        t = time.time(); r = joint(k); r['t'] = round(time.time() - t, 1); res[k] = r
        json.dump(res, open(OUT, 'w'), indent=1)
        print(r['id'], k, {q: r[q] for q in ('printed_clear', 'bend_core_clear', 'pad_squeeze', 'rest_clear', 'rom_pos', 'rom_neg', 't')}, flush=True)
