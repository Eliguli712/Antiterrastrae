"""Final bone meshes (mount pose) of the v4 build, in the order the edits were made:
jaw joint (tmj_ball) -> snout details (tips) -> spine joints (hjseg) / atlas snap -> smooth minimum thickness (thick2/)
-> hyoid on the mandible (hyoid_jaw) / rib mortises in the vertebrae and rib tenons (ribpin/) -> first upper incisor cusps (cusps).
Also: print 'up' for each bone, the joint ids M01-M24 and their frames."""
import os, pickle, json
import numpy as np
from common import SP
from blocks import bone_mesh, best_flat, SPC, ribno
from pip_build import SEGS, SEG_UP, SEG_OF, J
D = SP + 'mount2/'
SEG_ART = ['B5', 'C1', 'C2']
MJ = {}
for s in SEG_ART:
    for a, b in zip(SEGS[s][:-1], SEGS[s][1:]): MJ[a + '|' + b] = 'M%02d' % (len(MJ) + 1)
_J = json.load(open(D + 'hjseg/joints.json')) if os.path.exists(D + 'hjseg/joints.json') else {}
JFRAME = {k: (np.array(v['frame'][0]), np.array(v['frame'][1])) for k, v in _J.items() if 'frame' in v}
V2C = {v: c for v, c in SPC.items()}; C2V = {c: v for v, c in SPC.items()}
_cache = {}


def _pk(fn):
    if fn not in _cache: _cache[fn] = pickle.load(open(fn, 'rb'))
    return _cache[fn]


def base_mesh(code):
    """mesh before the thickness pass."""
    if code in ('B099', 'B100'):
        if os.path.exists(D + 'tips.pkl'): return _pk(D + 'tips.pkl')[code]
        return _pk(D + 'tmj_ball.pkl')['bones'][code]
    if code in HYOID or code in ribno: return bone_mesh(code)                     # v4: hyoid in the fossil pose; plain ribs (no clip notches)
    v = C2V.get(code)
    if v == 'C1' and os.path.exists(D + 'atlas_snap.pkl'): return _pk(D + 'atlas_snap.pkl')['atlas']
    if v is not None and SEG_OF.get(v) in SEG_ART and os.path.exists(D + 'hjseg/%s.pkl' % v): return _pk(D + 'hjseg/%s.pkl' % v)['mesh']
    if v is not None:
        from pip_pose import load
        return load(v)
    if code.startswith('B') and os.path.exists(D + 'ribsnap_s.pkl'):
        RS = _pk(D + 'ribsnap_s.pkl')
        if code in RS.get('ribs', {}): return RS['ribs'][code]
    PLA = _pk(D + 'plocks_pla_s.pkl')
    if code in PLA['bones']: return PLA['bones'][code]
    return bone_mesh(code)


HYOID = ('B101', 'B102', 'B103', 'B104', 'B105')
RIBPIN = D + 'ribpin/'


def rib_tags(code):
    RS = _pk(D + 'ribsnap_s.pkl'); return [t for t, c in RS['clips'].items() if c['rib'] == code]


def thick2(code):
    t = D + 'thick2/%s.pkl' % code
    if os.path.exists(t):
        d = _pk(t)
        if d.get('rep', {}).get('changed'): return d['mesh']
    return None


def merge(L):
    V = np.vstack([m[0] for m in L]); off = np.cumsum([0] + [len(m[0]) for m in L[:-1]])
    return V, np.vstack([m[1] + o for m, o in zip(L, off)])


def rib_body(code):
    """the rib as it prints (thickened, with its pin hole)."""
    f = RIBPIN + 'rib_%s.pkl' % code
    if os.path.exists(f): return _pk(f)
    m = thick2(code)
    return m if m is not None else base_mesh(code)


def rib_pins():
    """{tag: (pin mesh, rib code, vertebra)} of the hidden rib pins."""
    out = {}
    if os.path.exists(RIBPIN):
        for f in sorted(os.listdir(RIBPIN)):
            if f.startswith('R') and f.endswith('.pkl'):
                d = _pk(RIBPIN + f); out[f[:-4]] = (d['pin'], d['rep']['rib'], d['host'])
    return out


def hyoid_parts():
    """{name: mesh} of the printed hyoid dowels (struts and links)."""
    hj = D + 'hyoid_jaw.pkl'
    return dict(_pk(hj)['parts']) if os.path.exists(hj) else {}


def mesh(code):
    hj = D + 'hyoid_jaw.pkl'
    if code in HYOID and os.path.exists(hj): return _pk(hj)['meshes'][code]
    if code == 'B100' and os.path.exists(hj): return _pk(hj)['mandible']
    if code == 'B099' and os.path.exists(D + 'cusps.pkl'): return _pk(D + 'cusps.pkl')['B099']
    v = C2V.get(code)
    if v is not None and os.path.exists(RIBPIN + 'vert_%s.pkl' % v): return _pk(RIBPIN + 'vert_%s.pkl' % v)
    if code in ribno and os.path.exists(RIBPIN + 'rib_%s.pkl' % code): return _pk(RIBPIN + 'rib_%s.pkl' % code)
    m = thick2(code)
    return m if m is not None else base_mesh(code)


def all_codes():
    from plocks_pla import ALLB
    return sorted(c for c in ALLB if c != 'SPCR')


def final_meshes():
    return {c: mesh(c) for c in all_codes()}


def print_up(code):
    """print 'up' (mount frame) of the bone as it lies on its plate."""
    v = C2V.get(code)
    if v is not None and v != 'C1' and v in SEG_OF: return np.asarray(SEG_UP[SEG_OF[v]], float)
    from blocks import ribno
    if code in ribno:
        from rib_plates import flat
        R, c = flat(rib_body(code)[0]); return R[2]
    V, F = mesh(code); return best_flat(V)[2]
