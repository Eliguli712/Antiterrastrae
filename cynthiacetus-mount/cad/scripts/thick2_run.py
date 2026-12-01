"""Smooth minimum-thickness pass (thick2) over the skeleton.
python3 thick2_run.py thor            thoracic vertebrae first (rib facets get 2.0 mm so that a mortise fits), before rib_pin
python3 thick2_run.py rest [a|b]      everything else (after rib_pin, hyoid, tips), optionally one half
python3 thick2_run.py <code> ...      single bones
-> thick2/<code>.pkl {mesh, rep}; thick2/report_<tag>.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
import thick2 as T2
from blocks import bone_mesh, SPC, ribno
from pip_build import SEGS, SEG_OF, ORDER, J, jtype
import json, os
OUT = SP + 'mount2/thick2/'; os.makedirs(OUT, exist_ok=True)
RS = pickle.load(open(SP + 'mount2/ribsnap_s.pkl', 'rb'))
HJ = json.load(open(SP + 'mount2/hjseg/joints.json'))
C2V = {c: v for v, c in SPC.items()}
THOR = [v for v in ORDER if v.startswith('T')] + ['C7']
ARM = {'L': ['B002', 'B003', 'B004', 'B005', 'B006', 'B007', 'B008'], 'R': ['B010', 'B011', 'B012', 'B013', 'B014', 'B015', 'B016']}
FRAGILE = set(['B101', 'B102', 'B103', 'B104', 'B105', 'B005', 'B006', 'B007', 'B008', 'B013', 'B014', 'B015', 'B016'])
PLA = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb')); PP = PLA['parts']
FUSE = {'B001': ['B8L_Scapula_Sleeve', 'PEG_G_L_Bracket'], 'B009': ['B8R_Scapula_Sleeve', 'PEG_G_R_Bracket'], 'B002': ['PEG_G_L_Socket'], 'B010': ['PEG_G_R_Socket'],
        'B090': ['B6_Sternum_Sleeve'], 'B123': ['C4L_Innominate_Sleeve'], 'B124': ['C4R_Innominate_Sleeve']}


def base(code):
    """mesh before thickening (joints, atlas, hyoid, tips already in). Ribs: the plain scanned rib (no clip notches)."""
    import final_meshes as FMX
    if code in ribno or code in ('B101', 'B102', 'B103', 'B104', 'B105'): return bone_mesh(code)      # hyoid: fossil pose
    return FMX.base_mesh(code)


def joint_box(k):
    v = HJ[k]; O = np.array(v['frame'][0]); M = np.array(v['frame'][1]); p = v['params']
    return O, M, p['r_pad'] + 0.32 + 0.5, p['h_k'] + 1.75 + 0.32 + 0.7, p['z_face'] - 0.8, 1.75 + 0.32 + 0.7


def inbox(P, k, grow=0.0):
    O, M, xm, ym, z0, z1 = joint_box(k); Q = (P - O) @ M
    return (np.abs(Q[:, 0]) < xm + grow) & (np.abs(Q[:, 1]) < ym + grow) & (Q[:, 2] > z0 - grow) & (Q[:, 2] < z1 + grow)


_cav = {}
def incav(P, k):
    if k not in _cav:
        d = np.load(SP + 'mount2/hjseg/cav/' + k.replace('|', '-') + '.npz')
        g_ = Grid(d['lo'], d['lo'] + (np.array(d['cav'].shape) - 1) * float(d['h']), float(d['h'])); g_.n = np.array(d['cav'].shape)     # no rounding slip
        _cav[k] = (g_, d['cav'].astype(np.float32))
    O, M = joint_box(k)[:2]; Q = (P - O) @ M; g, c = _cav[k]
    hi = g.lo + (g.n - 1) * g.h; m = np.all((Q > g.lo) & (Q < hi), axis=1); out = np.zeros(len(P), bool)
    if m.any(): out[m] = g.lookup(c, Q[m]) > 0.5
    return out


def rib_contacts(v):
    """rib surface points within 3 mm of vertebra v."""
    V, F = base(SPC[v]); tr = cKDTree(surface_points(V, F, 0.3)); lo, hi = V.min(0) - 3.5, V.max(0) + 3.5; pts = []
    for code, (Vr, Fr) in RS['ribs'].items():
        if np.any(Vr.min(0) > hi) or np.any(Vr.max(0) < lo): continue
        P = surface_points(Vr, Fr, 0.25); P = P[np.all((P > lo) & (P < hi), axis=1)]
        if len(P): pts.append(P[tr.query(P)[0] < 3.0])
    return np.vstack(pts) if pts and sum(len(p) for p in pts) else np.zeros((0, 3))


def in_check_zone(P, k, m=0.4):
    """inside the grid box of joint k on which the joint was built and checked (hj_build.grids), plus m."""
    p = HJ[k]['params']; O = np.array(HJ[k]['frame'][0]); M = np.array(HJ[k]['frame'][1]); Q = (P - O) @ M
    xm = p['r_pad'] + 0.32 + 1.6 + m; ym = p['h_k'] + 1.75 + 0.32 + 1.2 + m
    return (np.abs(Q[:, 0]) < xm) & (np.abs(Q[:, 1]) < ym) & (Q[:, 2] > p['z_neck'] - p['T'] - 0.8 - m) & (Q[:, 2] < 1.75 + 0.32 + 1.0 + m)


def sweep_lock(v, k, rom=9.0, near=1.2):
    """points of vertebra v within `near` of the neighbour across joint k while it bends +-rom about the pivot (outside
    the joint box itself): no growth there, or the bending range would shrink."""
    a, b = k.split('|'); other = b if v == a else a
    Vo, Fo = base(SPC[other]); Po = surface_points(Vo, Fo, 0.3); O = np.array(HJ[k]['frame'][0]); M = np.array(HJ[k]['frame'][1])
    Q = (Po - O) @ M; S = []
    for th in np.arange(-rom, rom + 0.01, 1.5):
        c, s = np.cos(np.radians(th)), np.sin(np.radians(th)); S.append(np.c_[c * Q[:, 0] + s * Q[:, 2], Q[:, 1], -s * Q[:, 0] + c * Q[:, 2]] @ M.T + O)
    tr = cKDTree(np.vstack(S))
    return lambda P, tr=tr, k=k: (tr.query(P, distance_upper_bound=near)[0] < near) & ~inbox(P, k, 0.6)


def spec(code):
    """(target, lock, lock_add, base_t, tmax, allow_remesh, extra) for a bone."""
    v = C2V.get(code); target = lock = lock_add = None; base_t, tmax, remesh = 1.0, 1.25, False; locks = []; adds = []; tg = []
    if v:
        i = ORDER.index(v)
        for k in ([ORDER[i - 1] + '|' + v] if i else []) + ([v + '|' + ORDER[i + 1]] if i + 1 < len(ORDER) else []):
            if k in HJ:
                locks.append(sweep_lock(v, k))                                                         # where the neighbour passes while bending
                locks.append(lambda P, k=k: in_check_zone(P, k))                                       # the whole joint zone stays as built and verified
                if k.split('|')[0] == v: locks.append(lambda P, k=k: inbox(P, k))                      # knuckle: springs, leave alone
                else:
                    adds.append(lambda P, k=k: incav(P, k)); tg.append((lambda P, k=k: inbox(P, k, 0.6), 1.2))
            elif k in J and jtype(k) != 'fuse':
                p = np.asarray(J[k]['p']); r = 0.8 * float(J[k]['D'])
                locks.append(lambda P, p=p, r=r: np.linalg.norm(P - p, axis=1) < r)                   # v2 snap / tongue features
        if v == 'C1':
            A = pickle.load(open(SP + 'mount2/atlas_snap.pkl', 'rb'))
            for sg, inf in A['info'].items():
                if isinstance(inf, dict) and 'at' in inf:
                    p = np.array(inf['at']); locks.append(lambda P, p=p: np.linalg.norm(P - p, axis=1) < 4.5)
    elif code in ('B099', 'B100'):
        TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); C0 = np.array(TB['params']['c0']); Hh = np.array(TB['params']['hinge'])
        V, F = base(code); zt, zb = V[:, 2].max(), V[:, 2].min()
        if code == 'B099':
            # cranial vault (dorsal 45 % of the height), the tooth rows (ventral 5 mm in front of the jaw joint) and the jaw-joint zone stay as scanned
            locks.append(lambda P: (P[:, 2] > zb + 0.55 * (zt - zb)) | ((P[:, 2] < zb + 5.0) & (P[:, 1] < C0[1] - 6)) | (np.linalg.norm(np.cross(P - C0, Hh), axis=1) < 8.0))
        else:
            locks.append(lambda P: (P[:, 2] > zt - 5.0) | (np.linalg.norm(np.cross(P - C0, Hh), axis=1) < 8.0))
    elif code in ('B001', 'B009'):
        target = scap_target(code); tmax = 2.05; remesh = True
    if code in FRAGILE: base_t, tmax = 1.5, 1.55
    if code in FUSE:
        tr = cKDTree(np.vstack([surface_points(*PP[p], 0.3) for p in FUSE[code]]))
        tg.append((lambda P, tr=tr: tr.query(P, distance_upper_bound=3.0)[0] < 3.0, 1.2))
    if tg and target is None:
        def target(P, tg=tg):
            t = np.full(len(P), base_t, np.float32)
            for f, val in tg: t = np.maximum(t, base_t + (val - base_t) * np.asarray(f(P), np.float32))
            return t
    if locks: lock = lambda P: np.any([f(P) for f in locks], axis=0)
    if adds: lock_add = lambda P: np.any([f(P) for f in adds], axis=0)
    return target, lock, lock_add, base_t, tmax, remesh


def scap_target(code):
    """plane-stress FE (thick.scapula_target) on a 0.15 mm grid -> smooth target thickness: 1.0 mm in the unloaded blade,
    1.5 mm along every free edge (handling), 2.0 mm at the glenoid neck and the sleeve, stress-scaled in between."""
    import thick as T
    side = 'L' if code == 'B001' else 'R'
    T.PARTS_PLA_S = {'L': PP['B8L_Scapula_Sleeve'], 'R': PP['B8R_Scapula_Sleeve']}; T.PEG_S = {'L': PP['PEG_G_L_Bracket'], 'R': PP['PEG_G_R_Bracket']}
    T.ARM_MASS = {s: sum(mesh_volume(*bone_mesh(c)) for c in cs) / 1000 * 1.24 for s, cs in ARM.items()}
    V, F = base(code); g = Grid(V.min(0) - 1.2, V.max(0) + 1.2, 0.15); occ = occupancy_vote(V, F, g)
    T3, fe = T.scapula_target(occ, g, code, edge_t=1.5, load_t=2.0, sigma_px=5.0)
    FEI[code] = fe
    return lambda P: g.lookup(T3.astype(np.float32), P)


FEI = {}
if __name__ == '__main__':
    import final_meshes as FMX
    tagname = 'x'
    tagfile = None
    if args and args[0] == 'thor': codes = [SPC[v] for v in THOR] + sorted(ribno); tagname = 'thor'
    elif args and args[0] == 'joints':
        codes = [SPC[v] for s in ('B5', 'C1', 'C2') for v in SEGS[s]]; tagname = 'joints'
    elif args and args[0] == 'rest':
        allc = [c for c in FMX.all_codes() if c not in [SPC[v] for v in THOR] and c not in ribno and c not in ('B099', 'B100', 'B101', 'B102', 'B103', 'B104', 'B105')]
        if len(args) > 1: allc = allc[(0 if args[1] == 'a' else 1)::2]
        codes = allc; tagname = 'rest' + (args[1] if len(args) > 1 else '')
    else: codes = args; tagname = 'single'
    tagfile = os.environ.get('T2TAG', tagname)
    tagfile = tagfile or tagname; REP = OUT + 'report_%s.json' % tagfile; rep = json.load(open(REP)) if os.path.exists(REP) else {}
    for code in codes:
        if code in rep and tagname not in ('single', 'joints'): continue
        try:
            V, F = base(code); target, lock, lock_add, base_t, tmax, remesh = spec(code)
            Vn, Fn, r = T2.run(code, V, F, target=target, lock=lock, lock_add=lock_add, base_t=base_t, tmax=tmax, allow_remesh=remesh,
                               max_vox=(18e6 if code == 'B099' else 16e6))
            if code in FEI: r['fe'] = FEI[code]
            if r.get('changed'): r['after'] = T2.measure(Vn, Fn, t=base_t, lock=lock)
            for _pass in (2, 3):                                     # thin plates that one smooth offset did not reach
                if not r.get('changed') or r['after']['below'] <= 0.015: break
                Vn2, Fn2, r2 = T2.run(code, Vn, Fn, target=target, lock=lock, lock_add=lock_add, base_t=base_t, tmax=tmax, allow_remesh=remesh,
                                      max_vox=(18e6 if code == 'B099' else 16e6))
                if not r2.get('changed'): break
                a2 = T2.measure(Vn2, Fn2, t=base_t, lock=lock)
                if a2['below'] >= r['after']['below']: break
                Vn, Fn = Vn2, Fn2; r['pass%d' % _pass] = dict(moved=r2['moved_vertices'], max_offset=r2['max_offset'], flipped=r2.get('flipped')); r['after'] = a2
                r['vol'][1] = round(mesh_volume(Vn, Fn), 1)
        except Exception as ex:
            import traceback; r = dict(code=code, error=str(ex)[:200], tb=traceback.format_exc()[-300:]); Vn, Fn = base(code)
        pickle.dump(dict(mesh=(Vn, Fn), rep=r), open(OUT + code + '.pkl', 'wb'))
        rep[code] = r; json.dump(rep, open(REP, 'w'), indent=0); print(json.dumps(r)[:420], flush=True)
