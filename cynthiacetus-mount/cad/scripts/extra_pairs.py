"""Neighbours that are printed separately and come within 1 mm of each other in the scan, but are not among the
assembly contacts (contacts_exact.jobs_all): do they touch or overlap on the final meshes? Bones fused in one rigid
segment, the spine-joint pairs and the jaw joint are left out (checked on their own).
python3 extra_pairs.py -> extra_pairs.json"""
import sys; sys.argv = [sys.argv[0]]
from common import *
import final_meshes as FMX
from blocks import bone_mesh, SPC
from pip_build import SEG_OF
from contacts_exact import clearance, jobs_all
import json, os, time
C2V = {c: v for v, c in SPC.items()}
HJ = json.load(open(SP + 'mount2/hjseg/joints.json'))
art = {tuple(sorted((SPC[k.split('|')[0]], SPC[k.split('|')[1]]))) for k in HJ}
known = set()
for k, a, o, ax, tr in jobs_all():
    for b in o: known.add(tuple(sorted((a, b))))
codes = FMX.all_codes(); SPm = {c: surface_points(*bone_mesh(c), 0.4) for c in codes}; box = {c: (SPm[c].min(0), SPm[c].max(0)) for c in codes}
seg = {c: SEG_OF.get(C2V.get(c)) for c in codes}
pairs = []
for i, a in enumerate(codes):
    for b in codes[i + 1:]:
        if np.any(box[a][0] > box[b][1] + 1.0) or np.any(box[b][0] > box[a][1] + 1.0): continue
        if seg[a] is not None and seg[a] == seg[b]: continue
        p = tuple(sorted((a, b)))
        if p in art or p in known or {a, b} == {'B099', 'B100'}: continue
        if cKDTree(SPm[b]).query(SPm[a])[0].min() < 1.0: pairs.append(p)
print(len(pairs), 'extra pairs', flush=True)
out = {}
for a, b in pairs:
    t = time.time(); r = clearance(a, [b]); r['t'] = round(time.time() - t, 1); out['%s|%s' % (a, b)] = r
    json.dump(out, open(SP + 'mount2/extra_pairs.json', 'w'), indent=0); print(a, b, json.dumps(r), flush=True)
