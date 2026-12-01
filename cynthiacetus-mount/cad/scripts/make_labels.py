"""Raised lettering on every bone (its catalogue number, B001-B167) and the 24 movable spine joints (M01-M24, on the
caudal vertebra next to the joint), on faces that look up or sideways in print. Final meshes come from final_meshes().
python3 make_labels.py -> labels.pkl {key: dict(host, text, V, F, height)}, labels.json"""
import sys; sys.argv = [sys.argv[0]]
from plocks_pla import *
import labels as LB
from blocks import best_flat
import json, os
from final_meshes import final_meshes, print_up, MJ, JFRAME
FM = final_meshes()
out = {}; rep = {}
todo = []
for code, (V, F) in FM.items():
    todo.append(('bone_' + code, code, code, None))
for k, mid in MJ.items():
    b = k.split('|')[1]; cb = SPC[b]
    O, M = JFRAME[k]; face = np.asarray(O) + np.asarray(M)[:, 1] * 7.0 + np.asarray(M)[:, 2] * 1.0   # b's side that looks up in print, over the joint
    todo.append(('joint_' + mid, cb, mid, face))
ONLY_MISSING = os.environ.get('LABEL_ONLY_MISSING')
if ONLY_MISSING and os.path.exists(SP + 'mount2/labels.pkl'):
    out = pickle.load(open(SP + 'mount2/labels.pkl', 'rb')); rep = json.load(open(SP + 'mount2/labels.json'))
    todo = [t for t in todo if not rep.get(t[0], {}).get('placed')]
    print(len(todo), 'labels still to place', flush=True)
for key, host, text, near in todo:
    V, F = FM[host]; up = print_up(host)
    ext = (V.max(0) - V.min(0)).max()
    spot = None
    for hgt in ((2.0, 1.6, 1.3) if ext > 9 else (1.6, 1.3, 1.1)):
        segs, w = LB.segments(text, hgt)
        prefer = None
        if near is not None: prefer = lambda P, near=near: -np.linalg.norm(P - near, axis=1)
        elif key.startswith('bone_') and host in [SPC[a] for a in sum([[k.split('|')[0], k.split('|')[1]] for k in MJ], [])]:
            # vertebrae in the articulated segments: keep the number away from the cranial joint label
            O = None
        avoid = None
        if key.startswith('bone_') and any(k.split('|')[1] == next((v for v, c in SPC.items() if c == host), None) for k in MJ):
            k0 = [k for k in MJ if SPC[k.split('|')[1]] == host][0]; O0, M0 = JFRAME[k0]; f0 = np.asarray(O0) + 7.0 * np.asarray(M0)[:, 1] + 1.0 * np.asarray(M0)[:, 2]
            avoid = lambda P, f0=f0: np.linalg.norm(P - f0, axis=1) < 5.5
        spot = LB.find_spot(V, F, hgt, w, up, avoid=avoid, prefer=prefer)
        if spot is not None: break
    if spot is None:                                         # v4: rectangular footprint along the bone (ribs, small bones)
        for hgt in (1.3, 1.1):
            segs, w = LB.segments(text, hgt)
            spot = LB.find_spot(V, F, hgt, w, up, avoid=avoid, prefer=prefer, rect=True)
            if spot is not None: break
    if spot is None:
        rep[key] = dict(host=host, text=text, placed=False); print(key, 'no room', flush=True); continue
    c, n, u = spot
    Vt, Ft = LB.make(V, F, text, c, n, u, hgt)
    out[key] = dict(host=host, text=text, V=Vt, F=Ft, height=hgt, at=c.tolist(), normal=n.tolist())
    rep[key] = dict(host=host, text=text, placed=True, height=hgt, at=np.round(c, 2).tolist())
    print(key, text, 'h %.1f' % hgt, len(Ft), flush=True)
pickle.dump(out, open(SP + 'mount2/labels.pkl', 'wb'))
json.dump(rep, open(SP + 'mount2/labels.json', 'w'), indent=0)
print('placed', sum(1 for r in rep.values() if r['placed']), 'of', len(rep))
