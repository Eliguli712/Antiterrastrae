"""Jaw ball-joint coupon (v3): three ball stands and three spherical-cup levers with the jaw hinge's exact section (pin 3.0 mm, ring wall 0.7 mm,
3.0 mm wide, 200 deg wrap) and grip pads of 0.03 / 0.05 / 0.08 mm (1 / 2 / 3 grooves). Pins and rings print with their axes
horizontal, as on the skull and mandible. A US quarter (5.7 g) taped 32 mm out on a lever gives about the jaw's torque
on one hinge (1.8 N mm)."""
import sys; sys.argv = [sys.argv[0]]
from blocks import *
from vox import Grid, mesh_from_sdf, mesh_volume
from seg_export import stl_bytes, OUTD
import pip_edit as pe
from tmj_ball import cup_sdf as ring_sdf, RB as RP, RS, TW, BW, PSI, ROUT, DELTAS

def box(P, lo, hi):
    c = (np.array(lo) + hi) / 2; e = (np.array(hi) - lo) / 2; q = np.abs(P - c) - e
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0)

def cyl_y(P, c, r, y0, y1):
    d = np.hypot(P[:, 0] - c[0], P[:, 2] - c[1]); return np.maximum(d - r, np.maximum(y0 - P[:, 1], P[:, 1] - y1))

ZAX = 7.2
def stand(P, n):
    s = box(P, [-5, -6, 0], [5, 6, 1.6])
    s = np.minimum(s, box(P, [-3, -6, 0], [3, -4, ZAX + 2.4]))                         # wall (the inner side stop)
    y0 = -4.0; y1 = y0 + 0.3 + BW + 0.3
    ym = (y0 + y1) / 2
    s = np.minimum(s, np.linalg.norm(P - np.array([0, ym, ZAX]), axis=1) - RP)                # ball
    s = np.minimum(s, cyl_y(P, (0, ZAX), RS, y0 - 0.2, y1 + 0.8))                      # stem
    for i in range(n):                                                                 # grooves: 1, 2, 3
        s = np.maximum(s, -box(P, [-4 + 1.2 * i, 3.0, 1.2], [-3.4 + 1.2 * i, 5.5, 1.7]))
    return s

def lever(P, dl, n):
    # ring: axis along y at (0, ROUT); opening up (+z). ring_sdf's local frame: x = opening, z = hinge axis
    Q = np.c_[P[:, 2] - ROUT, P[:, 0], P[:, 1] - 0.0]
    s = ring_sdf(Q, dl)
    bar = box(P, [-1.2, -BW / 2, 0], [34, BW / 2, 1.6])
    bar = np.maximum(bar, RP + 0.12 - np.sqrt(P[:, 0] ** 2 + P[:, 1] ** 2 + (P[:, 2] - ROUT) ** 2))   # keep the bore clear
    s = np.minimum(s, bar)
    s = np.minimum(s, box(P, [30, -BW / 2 - 2, 0], [34, BW / 2 + 2, 1.6]))             # pad for the coin, 32 mm out
    for i in range(n):
        s = np.maximum(s, -box(P, [8 + 1.2 * i, -BW / 2 - 0.1, 1.2], [8.6 + 1.2 * i, BW / 2 + 0.1, 1.7]))
    return s

if __name__ == '__main__':
    parts = []
    for i, dl in enumerate(DELTAS):
        for f, off, lo, hi in ((stand, np.array([i * 16.0, 0, 0]), [-5.5, -6.5, -0.2], [5.5, 7.5, ZAX + RP + 0.6]),
                                (lever, np.array([i * 16.0 - 2, 16, 0]), [-ROUT - 0.5, -BW / 2 - 2.5, -0.2], [34.5, BW / 2 + 2.5, 2 * ROUT + 0.5])):
            g = Grid(np.array(lo), np.array(hi), 0.06); X, Y, Z = g.coords(); P = np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32); del X, Y, Z
            S = f(P, i + 1) if f is stand else f(P, dl, i + 1)
            V, F = mesh_from_sdf(S.reshape(tuple(g.n)), g, level=0.0007); V, F = pe.weld(V, F)
            V, F = pe.simplify_fast(V, F, max(6000, len(F) // 5), max_err=0.004)
            parts.append((V + off, F)); print(f.__name__, dl, len(F), 'tris, %.1f mm3' % mesh_volume(V, F), flush=True)
    V = np.vstack([p[0] for p in parts]); F = np.vstack([p[1] + sum(len(q[0]) for q in parts[:k]) for k, p in enumerate(parts)])
    V[:, :2] += 20 - V[:, :2].min(0)
    open(OUTD + 'Coupon_jaw_ball_0.03-0.05-0.08.stl', 'wb').write(stl_bytes(V, F))
    print('coupon', (V.max(0) - V.min(0)).round(1))
