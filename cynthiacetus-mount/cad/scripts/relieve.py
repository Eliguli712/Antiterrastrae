"""Relief cuts: where a part that is assembled separately (a rib onto its pin, a hyoid bone onto its pin, a glued bone)
would overlap or rub its neighbour, the part is cut back to CLR from the neighbour, over the whole way it slides in.
Local zip, the rest of the part stays as it is. Inside tests by nearest surface normal (no ray parity).
python3 relieve.py [pairs from overlap_scan.json] -> updates ribpin/rib_*.pkl, hyoid_jaw.pkl, thick2/*.pkl; relief.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
from robust_in import Inside
from pip_edit import edit2
from scipy import ndimage
import final_meshes as FMX
from blocks import SPC, ribno
import json, os
CLR, H = 0.12, 0.05
HY = ('B101', 'B102', 'B103', 'B104', 'B105')


class WF:
    def loc(self, P): return np.asarray(P)
    def glob(self, Q): return np.asarray(Q)


def load(code):
    return FMX.mesh(code)


def save(code, V, F, note):
    v_ = FMX.C2V.get(code)
    if v_ is not None and os.path.exists(FMX.RIBPIN + 'vert_%s.pkl' % v_):
        pickle.dump((V, F), open(FMX.RIBPIN + 'vert_%s.pkl' % v_, 'wb'))
    elif code in ribno and os.path.exists(FMX.RIBPIN + 'rib_%s.pkl' % code):
        pickle.dump((V, F), open(FMX.RIBPIN + 'rib_%s.pkl' % code, 'wb'))
    elif code in HY:
        d = pickle.load(open(SP + 'mount2/hyoid_jaw.pkl', 'rb')); d['meshes'][code] = (V, F); pickle.dump(d, open(SP + 'mount2/hyoid_jaw.pkl', 'wb'))
    else:
        f = SP + 'mount2/thick2/%s.pkl' % code; d = pickle.load(open(f, 'rb')) if os.path.exists(f) else dict(rep=dict(code=code))
        d['mesh'] = (V, F); d['rep']['changed'] = True; d['rep'].setdefault('relief', []).append(note); pickle.dump(d, open(f, 'wb'))
    FMX._cache.clear()


def relieve(a, obst, axis=None, travel=0.0, clr=CLR):
    """cut part a back to clr from the obstacles, over its slide (a moves along +axis by `travel` into place)."""
    VA, FA = load(a); Vs = [load(b) for b in obst]
    PA = surface_points(VA, FA, 0.05)
    OP = np.vstack([surface_points(Vb, Fb, 0.1) for Vb, Fb in Vs])
    reach = clr + travel + 0.4
    dA = cKDTree(OP).query(PA, distance_upper_bound=reach)[0]; cand = PA[dA < reach]
    if not len(cand): return dict(part=a, obstacles=list(obst), relieved=False, min_clear=None)
    lo0 = cand.min(0) - 0.8; hi0 = cand.max(0) + 0.8; gO = Grid(lo0, hi0, 0.08)
    X, Y, Z = gO.coords(); Q = np.stack([X, Y, Z], -1).reshape(-1, 3); del X, Y, Z
    SO = np.full(len(Q), 9.0, np.float32)
    for Vb, Fb in Vs:
        ib = Inside(Vb, Fb, 0.04, lo0 - 0.5, hi0 + 0.5)
        near = cKDTree(ib.P).query(Q, distance_upper_bound=reach + 0.3)[0] < reach + 0.3
        sd = np.full(len(Q), 9.0, np.float32)
        idx = np.nonzero(near)[0]
        for i in range(0, len(idx), 300000): sd[idx[i:i + 300000]] = ib.sdf(Q[idx[i:i + 300000]])
        # far from the surface the normal test can flip its sign; there the voxel majority vote decides inside/outside
        occ = occupancy_vote(Vb, Fb, gO).reshape(-1)
        far = np.abs(sd) > 0.6
        sd[far] = np.where(occ[far], -np.abs(sd[far]), np.abs(sd[far]))
        SO = np.minimum(SO, sd)
    SO = SO.reshape(tuple(gO.n)); del Q
    def S_obst(P):
        return ndimage.map_coordinates(SO, ((P - gO.lo) / gO.h).T, order=1, mode='constant', cval=9.0)
    def S_sweep(P):
        s0 = S_obst(P)
        if axis is None or travel <= 0: return s0
        for s in np.arange(0.1, travel + 0.01, 0.1): s0 = np.minimum(s0, S_obst(P - s * axis))
        return s0
    IB = [type('o', (), {'P': OP})()]
    sw = S_sweep(cand); worst = float(sw.min())
    if worst >= clr - 0.01: return dict(part=a, obstacles=list(obst), relieved=False, min_clear=round(worst, 3))
    # boolean: a minus (obstacles grown by clr, swept along the slide), rebuilt in a zone large enough that the seam lies
    # on plain bone, not across a pin-hole mouth
    v0 = mesh_volume(VA, FA); Vn = None; errs = []
    for grow in (0.8, 1.3, 1.8, 2.5, 0.4):
        bad = cand[sw < clr + grow + 0.2]
        lo = bad.min(0) - 1.0; hi = bad.max(0) + 1.0; g = Grid(lo, hi, H)
        X, Y, Z = g.coords(); Q = np.stack([X, Y, Z], -1).reshape(-1, 3); del X, Y, Z
        SW = np.full(len(Q), 9.0, np.float32)
        for i in range(0, len(Q), 400000): SW[i:i + 400000] = S_sweep(Q[i:i + 400000])
        SW = ndimage.gaussian_filter(SW.reshape(tuple(g.n)), 0.6)
        try:
            Vn, Fn, inf = edit2(VA, FA, WF(), lambda P, grow=grow, g=g, SW=SW: g.lookup(SW, P) - (clr + grow),
                                lambda P, S_, g=g, SW=SW: np.maximum(S_, clr + 0.02 - g.lookup(SW, P)), lo + 0.15, hi - 0.15, h=H, steps=8, dr=0.05,
                                label='relief %s' % a, ptol=0.4)
            break
        except RuntimeError as ex: errs.append(str(ex)[-60:]); Vn = None
    if Vn is None: return dict(part=a, obstacles=list(obst), relieved=False, min_clear=round(worst, 3), error='no zip: ' + ' | '.join(errs)[:200])
    Pn = surface_points(Vn, Fn, 0.05); Pn = Pn[np.all((Pn > lo0) & (Pn < hi0), axis=1)]; after = float(S_sweep(Pn).min()) if len(Pn) else 9.0
    save(a, Vn, Fn, 'relief vs ' + ','.join(obst))
    return dict(part=a, obstacles=list(obst), relieved=True, before=round(worst, 3), after=round(after, 3), removed_mm3=round(v0 - mesh_volume(Vn, Fn), 3))


if __name__ == '__main__':
    RP = json.load(open(SP + 'mount2/ribpin/report.json'))
    HYJ = json.load(open(SP + 'mount2/hyoid_jaw.json'))
    from blocks import bone_mesh
    from pip_build import SEG_OF
    C2V = {c: v for v, c in SPC.items()}
    codes = FMX.all_codes(); SPm = {c: surface_points(*bone_mesh(c), 0.4) for c in codes}; TR = {c: cKDTree(SPm[c]) for c in codes}
    box = {c: (SPm[c].min(0), SPm[c].max(0)) for c in codes}
    def gap(a, b):
        if np.any(box[a][0] > box[b][1] + 1.5) or np.any(box[b][0] > box[a][1] + 1.5): return 9.0
        return float(TR[b].query(SPm[a])[0].min())
    jobs = []
    # ribs: against every vertebra within 1 mm in the scan (and the pin host), along the pin; glued ribs seated
    verts = [c for c in codes if c in C2V]
    for tag, r in RP.items():
        code = r.get('rib')
        if code is None: continue
        obst = sorted({v for v in verts if gap(code, v) < 1.0} | ({SPC[r['host']]} if 'host' in r else set()))
        if obst: jobs.append((code, obst, np.array(r['axis']) if 'axis' in r else None, (r['into_rib'] + 0.6) if 'axis' in r else 0.0))
    # hyoid bones onto their pins
    for d in HYJ['dowels']:
        if d['b'] != 'B100': jobs.append((d['a'], [d['b']], np.array(d['axis']), 2.0))
    # the arms slide onto the glenoid pegs (along the old pin axis, towards the scapula)
    PIN = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb'))['pinaxis']
    jobs.append(('B002', ['B001'], -unit(np.array(PIN['G_L'])), 5.5)); jobs.append(('B010', ['B009'], -unit(np.array(PIN['G_R'])), 5.5))
    # other separately printed neighbours touching in the scan (glued in their blocks): the smaller one, seated
    have = {(j[0], o) for j in jobs for o in j[1]} | {(o, j[0]) for j in jobs for o in j[1]}
    for i, a in enumerate(codes):
        for b in codes[i + 1:]:
            if (a, b) in have or a in C2V and b in C2V or {a, b} == {'B099', 'B100'}: continue
            if a in ribno and b in ribno: pass
            if gap(a, b) < 0.3:
                small = a if mesh_volume(*bone_mesh(a)) < mesh_volume(*bone_mesh(b)) else b
                jobs.append((small, [b if small == a else a], None, 0.0))
    print(len(jobs), 'relief jobs', flush=True)
    if args: jobs = [j for j in jobs if j[0] in args]
    W = os.environ.get('WORKER')                                         # 'i/n': this worker takes the parts with crc32(part) % n == i
    import zlib
    if W:
        wi, wn = map(int, W.split('/')); jobs = [j for j in jobs if zlib.crc32(j[0].encode()) % wn == wi]
    done0 = json.load(open(SP + 'mount2/relief.json')) if os.path.exists(SP + 'mount2/relief.json') else {}
    skip = {k for k, r in done0.items() if r.get('relieved') and r.get('after', -1) >= 0.03 or (not r.get('relieved') and r.get('min_clear') is not None and r['min_clear'] >= 0.03)}
    jobs = [j for j in jobs if j[0] + '|' + ','.join(j[1]) not in skip]
    print(len(jobs), 'jobs for this worker', flush=True)
    REP = SP + 'mount2/relief_%s.json' % (W.replace('/', 'of') if W else 'all'); rep = json.load(open(REP)) if os.path.exists(REP) else {}
    FALLBACK = os.environ.get('FALLBACK')                                # cut the neighbour instead (sequential pass)
    for a, obst, axis, travel in jobs:
        if FALLBACK:
            prev = done0.get(a + '|' + ','.join(obst)) or {}
            for wf in sorted(os.listdir(SP + 'mount2')):
                if wf.startswith('relief_') and wf.endswith('.json'): prev = json.load(open(SP + 'mount2/' + wf)).get(a + '|' + ','.join(obst), prev)
            if not prev.get('fallback'): continue
            rs = []
            for o in obst:
                try: rs.append(relieve(o, [a], -axis if axis is not None else None, travel, clr=(0.06 if axis is None else CLR)))
                except Exception as ex: rs.append(dict(part=o, error=str(ex)[:200]))
            r = dict(part=a, fallback_done=rs); rep[a + '|' + ','.join(obst) + '|fallback'] = r; json.dump(rep, open(REP, 'w'), indent=0); print(json.dumps(r), flush=True); continue
        A0 = load(a); hist = []
        for rnd in range(3):                                            # repeat while it helps; keep the best mesh
            Ab = load(a)
            try: r = relieve(a, obst, axis, travel, clr=(0.06 if axis is None else CLR))
            except Exception as ex:
                import traceback; r = dict(part=a, error=str(ex)[:200], tb=traceback.format_exc()[-300:])
            hist.append({q: r.get(q) for q in ('relieved', 'before', 'after', 'min_clear', 'removed_mm3')})
            if r.get('relieved') and r.get('after', -9) < r.get('before', 0) + 0.01:
                save(a, *Ab, 'restored: no gain'); break
            if not r.get('relieved') or r.get('after', -9) >= 0.03: break
        r = dict(r, rounds=hist)
        cl = [h.get('after') if h.get('relieved') else h.get('min_clear') for h in hist]
        best = max([c for c in cl if c is not None] or [None]) if any(c is not None for c in cl) else None
        r['final_clear'] = best
        if best is None or best < 0.03: r['fallback'] = True
        rep[a + '|' + ','.join(obst)] = r; json.dump(rep, open(REP, 'w'), indent=0); print(json.dumps(r), flush=True)
