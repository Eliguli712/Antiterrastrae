"""Spine-joint coupon: three joints of the M01-M24 type (D 11.5 mm, gap 3 mm) with pad squeeze 0.10 / 0.15 / 0.20 mm,
printed in place (pulled apart by T) on their side like the segments. Push each one home, then hang a US quarter
(5.7 g) on the lever hole 30 mm from the pivot: the setting that holds it level matches the spine segments (0.15)."""
import sys; sys.argv = [sys.argv[0]]
from hj_build import *
from seg_export import stl_bytes, OUTD
import pip_edit as pe
from vox import mesh_from_sdf
parts = []
for i, gr in enumerate((0.10, 0.15, 0.20)):
    kk = params(11.5, 3.0, 12.5, grip=gr); g, ax = grids(kk)
    lo = g.lo.copy(); lo[2] -= 6.0; hi = g.lo + (g.n - 1) * H; hi[2] += 4.0; hi[0] += 0; g = Grid(lo, hi, H); ax = g.axes()
    K, cav, X, Z = fields(kk, ax)
    Xg, Yg, Zg = np.meshgrid(ax[0], ax[1], ax[2], indexing='ij')
    zf = kk['z_face']; za = zf - kk['gap']
    b_occ = (np.abs(Xg) <= 5.6) & (np.abs(Yg) <= 4.6) & (Zg >= zf) & (Zg <= zf + 12.0) & ~cav
    a_occ = ((np.abs(Xg) <= 5.6) & (np.abs(Yg) <= 4.6) & (Zg <= za) & (Zg >= za - 5.0)) | K
    # lever on a: a bar 30 mm long from the pivot, with a 2.2 mm hole at the end (for a coin on a thread)
    lev = (Xg >= 5.0) & (Xg <= 32.0) & (np.abs(Yg) <= 4.6) & (np.abs(Zg - (za - 2.5)) <= 1.6)
    hole = np.hypot(Xg - 30.0, Zg - (za - 2.5)) <= 1.1
    a_occ = (a_occ | lev) & ~hole
    for nm, occ, dz in (('a', a_occ, -kk['T']), ('b', b_occ, 0.0)):
        S = sdf_from_occ(occ, H); V, F = mesh_from_sdf(S, g, level=0.0007); V, F = pe.weld(V, F)
        V, F = pe.simplify_fast(V, F, max(20000, len(F) // 5), max_err=0.006)
        V = V + [0, 0, dz]
        # print on its side: local y up
        W = np.c_[V[:, 0], -V[:, 2], V[:, 1]]                         # a turn about x (v3 swapped y and z: a mirror, every face inside out)
        parts.append((W + [i * 50.0, 0, 0], F))
    print('grip', gr, 'T %.2f' % kk['T'], 'hold %.1f N.mm' % kk['T_hold'], flush=True)
zmin = min(p[0][:, 2].min() for p in parts)
V = np.vstack([p[0] for p in parts]); F = np.vstack([p[1] + sum(len(q[0]) for q in parts[:k]) for k, p in enumerate(parts)])
V[:, 2] -= zmin; V[:, :2] += 10 - V[:, :2].min(0)
open(OUTD + 'Coupon_spine_joint_grip0.10-0.15-0.20.stl', 'wb').write(stl_bytes(V, F)); print('coupon', (V.max(0) - V.min(0)).round(1))
