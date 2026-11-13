"""Parametric reinforcement: reinforce.json lists local minimum thicknesses to add on top of the v3 rules, e.g.
[{"bone": "B001", "min_mm": 1.8, "centre": [x, y, z], "radius": 6.0}]  (mount frame, mm).
Each entry thickens the bone (same skeleton method as thick.py) inside the sphere; the result replaces thick/<bone>.pkl,
so seg_export3.py, pla_blocks3.py and export_cad.py pick it up. python3 reinforce.py [reinforce.json]"""
import sys
fn = sys.argv[1] if len(sys.argv) > 1 else 'reinforce.json'; sys.argv = [sys.argv[0]]
from thick import *
import final_meshes as FMX
req = json.load(open(fn))
for r in req:
    code = r['bone']; c = np.asarray(r['centre'], float); rad = float(r['radius']); t = float(r['min_mm'])
    V, F = FMX.mesh(code)
    zone = lambda P, c=c, rad=rad: np.linalg.norm(P - c, axis=1) < rad
    Vn, Fn, rep = run(code, V, F, lock=lambda P, z=zone: ~z(P), fragile=zone, fragile_t=max(t, 1.0))
    pickle.dump(dict(mesh=(Vn, Fn), rep=dict(rep, reinforce=r)), open(OUT + code + '.pkl', 'wb'))
    print(code, json.dumps(rep)[:300])
