"""v4 rib plates: every rib laid flat on the face its pin hole was shaped for (45 degree roof up), with its raised number;
the 40 hidden rib pins lie on their flats on the last plate. Chevrons as before.
python3 rib_plates4.py -> print/Ribs_plate_*.stl, print/ribs.json, print/Chevrons_plate.stl"""
import sys; sys.argv = [sys.argv[0]]
from blocks import *
from seg_export import stl_bytes, OUTD
from rib_plates import flat
from pinprint import lay_flat
import final_meshes as FMX, pla_blocks3 as PB3
import json
if __name__ == '__main__':
    for f in os.listdir(OUTD):
        if f.startswith('Ribs_plate_'): os.remove(OUTD + f)
    items = []; prep = {}
    for code, (side, n) in sorted(ribno.items(), key=lambda kv: (kv[1][1], kv[1][0])):
        V, F = PB3.bone_pla3(code); R, c = flat(FMX.rib_body(code)[0])        # same face down as the hole was shaped for
        W = (V - c) @ R.T; W -= W.min(0)
        name = 'Rib_%02d%s_%s' % (n, side, code); prep[name] = (W, F, R, c); items.append((name, W.max(0)[0], W.max(0)[1]))
    pins = FMX.rib_pins()
    for tag, (pm, code, host) in sorted(pins.items()):
        W = lay_flat(*pm); name = 'Pin_%s_%s-%s' % (tag, code, host); prep[name] = (W, pm[1], None, None); items.append((name, W.max(0)[0], W.max(0)[1]))
    pos, nplates = shelf_pack(items, W=244.0, H=244.0, gap=3.0)
    plates = {}; place = {}
    for name, (W, F, R, c) in prep.items():
        pi, x, y = pos[name]; Wp = W + np.array([x + 6, y + 6, 0]); plates.setdefault(pi, []).append((Wp, F))
        place[name] = dict(plate=int(pi) + 1, xy=[round(x + 6, 1), round(y + 6, 1)]) if R is None else dict(plate=int(pi) + 1, R=R.tolist(), c=c.tolist(), xy=[x + 6, y + 6])
    for pi, L in sorted(plates.items()):
        V = np.vstack([w for w, f in L]); F = np.vstack([f + sum(len(w2) for w2, _ in L[:i]) for i, (w, f) in enumerate(L)])
        open(OUTD + 'Ribs_plate_%d.stl' % (pi + 1), 'wb').write(stl_bytes(V, F))
        print('plate', pi + 1, len(L), 'parts, height %.1f mm' % V[:, 2].max(), flush=True)
    json.dump(place, open(OUTD + 'ribs.json', 'w'))
    from pip_build import SEGS
    BLr = json.load(open(SP + 'bundles2/stage/Cynthiacetus_1-10_SubBlocks_3MF/SubBlocks.json'))
    segc = {SPC[v] for s in SEGS.values() for v in s}
    ch = [c for r in BLr if r['id'] in ('C2', 'C3') for c in r['bones'] if c not in segc]
    items = []; prep = {}
    for c in ch:
        V, F = PB3.bone_pla3(c); W = V @ best_flat(V).T; W -= W.min(0); prep[c] = (W, F); items.append((c, W.max(0)[0], W.max(0)[1]))
    pos, n = shelf_pack(items, W=244.0, H=244.0, gap=3.0)
    L = [(prep[c][0] + np.array([pos[c][1] + 6, pos[c][2] + 6, 0]), prep[c][1]) for c in ch]
    V = np.vstack([w for w, f in L]); F = np.vstack([f + sum(len(w2) for w2, _ in L[:i]) for i, (w, f) in enumerate(L)])
    open(OUTD + 'Chevrons_plate.stl', 'wb').write(stl_bytes(V, F)); print('chevrons', len(ch), 'plates', n)
