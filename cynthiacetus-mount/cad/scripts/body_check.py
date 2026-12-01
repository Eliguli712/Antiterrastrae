"""Every separate body that goes into the print files, checked on its own before the files are merged: closed, every edge
with its twin (consistent orientation), positive volume, and (on up to 6000 faces) no face next to negative winding.
Bones come from the same registry as the print files (final_meshes); added parts are the pins, rods, plugs, eyelets,
yokes, pegs, sleeves, jaw parts and labels.
python3 body_check.py -> body_check.json"""
import sys; sys.argv = [sys.argv[0]]
from common import *
from wind import winding, DIRS
import final_meshes as FMX
import json, os


def check(V, F, nsamp=6000):
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = E[:, 0].astype(np.int64) * len(V) + E[:, 1]
    rk = E[:, 1].astype(np.int64) * len(V) + E[:, 0]; _, c = np.unique(k, return_counts=True)
    twin = bool(np.isin(k, rk).all()) and bool((c == 1).all())
    vol = float(mesh_volume(V, F))
    s = np.random.default_rng(0).choice(len(F), min(nsamp, len(F)), replace=False)
    T = V[F[s]]; C = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar[:, None], 1e-18)
    wm = np.median([winding(V, F, C - 2e-4 * n, d) for d in DIRS], 0); wp = np.median([winding(V, F, C + 2e-4 * n, d) for d in DIRS], 0)
    ok = ar > 2e-7; neg = ok & ((wm <= -1) | (wp <= -1))
    return dict(closed_oriented=twin, vol=round(vol, 2), neg_faces=int(neg.sum()), sampled=int(ok.sum()))


if __name__ == '__main__':
    import seg_export4 as S4, pla_blocks4 as P4
    from pip_build import SEGS
    bodies = {}
    for seg in SEGS:
        for nm, V, F, kind in S4.segment_bodies4(seg):
            if kind == 'vertebra': continue
            bodies['%s/%s' % (seg, nm)] = (V, F, kind)
    for bid in P4.OFFSPINE:
        for o in P4.block_objects4(bid):
            nm, V, F, kind = o[:4]
            if nm.startswith('LOCK_A1_TMJ'): continue
            if kind == 'bone' and '_with_' not in nm: continue
            bodies['%s/%s' % (bid, nm)] = (V, F, kind)
    for tag, (pm, code, host) in FMX.rib_pins().items(): bodies['rib_pin/%s' % tag] = (pm[0], pm[1], 'rib pin')
    for nm, (V, F) in FMX.hyoid_parts().items(): bodies['hyoid_pin/%s' % nm] = (V, F, 'hyoid pin')
    L = pickle.load(open(SP + 'mount2/labels.pkl', 'rb'))
    for k, d in L.items(): bodies['label/%s' % k] = (d['V'], d['F'], 'label')
    print(len(bodies), 'bodies', flush=True)
    out = {}
    for k, (V, F, kind) in bodies.items():
        r = check(np.asarray(V, float), np.asarray(F)); r['kind'] = kind; out[k] = r
        if not r['closed_oriented'] or r['vol'] <= 0 or r['neg_faces']: print(k, r, flush=True)
    json.dump(out, open(SP + 'mount2/body_check.json', 'w'), indent=0)
    bad = {k: r for k, r in out.items() if not r['closed_oriented'] or r['vol'] <= 0 or r['neg_faces']}
    print('done', len(out), 'bodies;', len(bad), 'with a problem', flush=True)
