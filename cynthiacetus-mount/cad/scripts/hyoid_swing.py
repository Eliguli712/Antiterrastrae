"""Hyoid clear of the 75 deg gape by swinging the glued hyoid block about its two skull attachments (search -70..+70 deg,
plus up to 3 mm along the spine axis). Light imports. -> hyoid_fix.pkl"""
import sys; sys.argv = [sys.argv[0]]
from common import *
from blocks import bone_mesh
import json
TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); P_ = TB['params']
H = np.array(P_['hinge']); C0 = np.array(P_['c0']); SGN = P_['sign']; ROM = P_['ROM']
TP = pickle.load(open(SP + 'mount2/tips.pkl', 'rb')); VM, FM = TP['B100']; VS, FS = TP['B099']
mand = [(VM, FM)] + [TB['rings'][(s, 0.05)] for s in 'LR']
def jaw(P, deg):
    th = SGN * np.radians(deg); Q = P - C0; ct, st = np.cos(th), np.sin(th)
    return C0 + Q * ct + np.cross(H, Q) * st + np.outer(Q @ H, H) * (1 - ct)
HY = ['B101', 'B102', 'B103', 'B104', 'B105']; HM = {c: bone_mesh(c) for c in HY}
PH = np.vstack([surface_points(*HM[c], 0.2) for c in HY])
ts = cKDTree(surface_points(VS, FS, 0.3)); att = []
for c in ('B103', 'B104'):
    P = surface_points(*HM[c], 0.2); d, _ = ts.query(P); att.append(P[np.argmin(d)])
A0, A1 = att; ax = unit(A1 - A0)
lo = np.minimum(PH.min(0), A0) - 22; hi = np.maximum(PH.max(0), A0) + 22; g = Grid(lo, hi, 0.3)
occ = np.zeros(tuple(g.n), bool)
for t in np.arange(ROM[0], ROM[1] + 2.01, 1.0):
    for V, F in mand: occ |= occupancy_vote(jaw(V, t), F, g)
SW = sdf_from_occ(occ, g.h); del occ
oth = [(VS, FS)] + [bone_mesh(c) for c in ('B098', 'B097', 'B096', 'B095', 'B001', 'B009', 'B090')] + list(TB['parts'].values())
occ = np.zeros(tuple(g.n), bool)
for V, F in oth: occ |= occupancy_vote(V, F, g)
SO = sdf_from_occ(occ, g.h); del occ
yax = unit(np.array([0, 1.0, 0]))
def place(P, b, s):
    a = np.radians(b); Q = P - A0
    return A0 + Q * np.cos(a) + np.cross(ax, Q) * np.sin(a) + np.outer(Q @ ax, ax) * (1 - np.cos(a)) + s * yax
res = []
for b in np.arange(-70, 70.1, 2.5):
    for s in (0.0, 1.0, 2.0, 3.0):
        Q = place(PH, b, s); inb = np.all((Q > lo + 0.5) & (Q < hi - 0.5), axis=1)
        if inb.mean() < 0.999: continue
        res.append((float(b), s, float(g.lookup(SW, Q).min()), float(g.lookup(SO, Q).min())))
ok = [r for r in res if r[2] >= 0.4 and r[3] >= 0.25]
r0 = [r for r in res if r[0] == 0 and r[1] == 0]
print('no move:', r0, flush=True)
print('options with no shift:', [r for r in ok if r[1] == 0][:8]); print('all ok:', [(r[0], r[1]) for r in ok])
best = min(ok, key=lambda r: abs(r[0]) + 12 * r[1]) if ok else max(res, key=lambda r: min(r[2], r[3]))
print('chosen swing %+.1f deg, shift %.1f mm: mandible %.2f, others %.2f; options %d' % (best + (len(ok),)), flush=True)
out = dict(angle=best[0], shift=best[1], axis=[A0.tolist(), A1.tolist()], clear_mandible=best[2], clear_others=best[3],
           meshes={c: (place(HM[c][0], best[0], best[1]), HM[c][1]) for c in HY})
pickle.dump(out, open(SP + 'mount2/hyoid_fix.pkl', 'wb'))
json.dump({k: v for k, v in out.items() if k != 'meshes'}, open(SP + 'mount2/hyoid_fix.json', 'w'))
