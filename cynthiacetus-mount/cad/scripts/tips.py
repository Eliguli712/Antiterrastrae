"""Snout details. (1) Mandible: the sharp spur at the very front of the symphysis is taken off by a 1.0 mm opening
(material narrower than ~2 mm goes, the rest of the outline stays), radius >= 1.5 mm at the tip.
(2) Upper first teeth (I1, left and right): each crown gets its cusp back - a cone along the crown's own axis, 1.0 mm
beyond the worn tip, 0.5 mm tip radius (1.0 mm minimum thickness), blended into the crown.
Works on the bones from tmj_ball.pkl; writes tips.pkl {'B099': skull, 'B100': mandible, info}."""
import sys; sys.argv = [sys.argv[0]]
from plocks_pla import *
from pip_edit import edit2
from scipy import ndimage
import json


class WF:
    def loc(self, P): return np.asarray(P)
    def glob(self, Q): return np.asarray(Q)


TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb'))
VS, FS = TB['bones']['B099']; VM, FM = TB['bones']['B100']
info = {}
# (1) mandible tip
tip = VM[np.argmin(VM[:, 1])]
h = 0.05; R = 3.2
g = Grid(tip - R - 1.0, tip + R + 1.0, h)
occ = occupancy_vote(VM, FM, g)
er = ndimage.distance_transform_edt(occ) * h > 1.0                 # opening by a 1.0 mm ball, via distance maps
op = ndimage.distance_transform_edt(~er) * h <= 1.0
S_op = sdf_from_occ(op, h)
reg = lambda Q: np.linalg.norm(Q - tip, axis=1) - R
VM2, FM2, inf = edit2(VM, FM, WF(), reg, lambda Q, S: np.maximum(S, g.lookup(S_op, Q)), g.lo + 0.3, g.lo + (g.n - 1) * h - 0.3, h=h, steps=8, dr=0.12, label='mandible tip', ptol=0.5)
info['mandible_tip'] = dict(point=tip.round(2).tolist(), removed_mm3=round(float(mesh_volume(VM, FM) - mesh_volume(VM2, FM2)), 2), edit=inf)
print(info['mandible_tip'], flush=True)
# (2) I1 cusps: the two most anterior downward-pointing crown tips of the skull
P = surface_points(VS, FS, 0.1)
front = P[P[:, 1] < P[:, 1].min() + 4.5]
cands = []
for side in (1, -1):
    mid = np.median(front[:, 0])
    sel = front[(front[:, 0] - mid) * side > 0]
    if not len(sel): continue
    t0 = sel[np.argmin(sel[:, 2])]                                   # lowest point = worn tip
    crown = P[np.linalg.norm(P - t0, axis=1) < 2.2]
    c = crown.mean(0); _, _, vt = np.linalg.svd(crown - c, full_matrices=False); ax = vt[0]
    if ax @ (t0 - c) < 0: ax = -ax
    cands.append((t0, ax, crown))
VS2, FS2 = VS, FS; info['I1'] = []
for t0, ax, crown in cands:
    r0 = np.percentile(np.linalg.norm(np.cross(crown - t0, ax), axis=1), 60)          # crown radius near the tip
    apex = t0 + 1.0 * ax; base = t0 - 1.2 * ax
    g = Grid(np.minimum(apex, base) - r0 - 1.5, np.maximum(apex, base) + r0 + 1.5, 0.03)
    def cone(Q):
        q = Q - base; s = np.clip(q @ ax / np.linalg.norm(apex - base), 0, 1)
        rad = (r0 + 0.1) * (1 - s) + 0.5 * s
        d = np.linalg.norm(q - np.outer(q @ ax, ax), axis=1) - rad
        return np.maximum(d, np.maximum(-(q @ ax), q @ ax - np.linalg.norm(apex - base) - 0.5 * 0))
    tipball = lambda Q: np.linalg.norm(Q - apex, axis=1) - 0.5
    add = lambda Q: np.minimum(cone(Q), tipball(Q))
    reg = lambda Q: add(Q) - 0.45
    VS2, FS2, inf = edit2(VS2, FS2, WF(), reg, lambda Q, S: np.minimum(S, add(Q)), g.lo + 0.3, g.lo + (g.n - 1) * 0.03 - 0.3, h=0.03, steps=8, dr=0.1, label='I1 cusp', ptol=0.5)
    info['I1'].append(dict(tip=t0.round(2).tolist(), axis=ax.round(3).tolist(), crown_r=round(float(r0), 2), edit=inf))
    print(info['I1'][-1], flush=True)
info['I1_added_mm3'] = round(float(mesh_volume(VS2, FS2) - mesh_volume(VS, FS)), 2)
pickle.dump(dict(B099=(VS2, FS2), B100=(VM2, FM2), info=info), open(SP + 'mount2/tips.pkl', 'wb'))
print(json.dumps({k: v for k, v in info.items() if k != 'I1'}))
