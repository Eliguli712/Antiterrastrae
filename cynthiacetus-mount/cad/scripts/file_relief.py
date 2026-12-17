"""Digital filing of the contacts that the boolean relief cuts could not clear (relief.json: errors and partial cuts).
Instead of rebuilding a zone and zipping it in, the contact face of the part is pushed inwards along its smoothed
normal, as a file would take it back: edges in the zone are split to <= 0.25 mm, the push is spread and smoothed so the
face stays fair, pin holes and their mouths are locked, no triangle may flip, and at least WALL mm of the original
bone must stay under every pushed point. No remeshing, so the part stays a closed manifold.
python3 file_relief.py [part ...] -> updates the meshes like relieve.py; file_relief.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
from robust_in import Inside
from scipy import ndimage
import final_meshes as FMX
import relieve as RV
import thick2 as T2
import json, os, glob, time
WALL = float(os.environ.get('WALL', 0.8))


def field(V, F, lo, hi, h, near_mm):
    """signed distance of a mesh on a grid: nearest-normal test within 0.6 mm of the surface, voxel majority beyond."""
    g = Grid(lo, hi, h); X, Y, Z = g.coords(); Q = np.stack([X, Y, Z], -1).reshape(-1, 3); del X, Y, Z
    ib = Inside(V, F, 0.04, lo - 0.5, hi + 0.5); S = np.full(len(Q), 9.0, np.float32)
    if len(ib.P):
        near = cKDTree(ib.P).query(Q, distance_upper_bound=near_mm)[0] < near_mm; idx = np.nonzero(near)[0]
        for i in range(0, len(idx), 300000): S[idx[i:i + 300000]] = ib.sdf(Q[idx[i:i + 300000]])
    occ = occupancy_vote(V, F, g).reshape(-1); far = np.abs(S) > 0.6
    S[far] = np.where(occ[far], -np.abs(S[far]), np.abs(S[far]))
    return g, S.reshape(tuple(g.n))


def look(g, S, P, cval=9.0):
    return ndimage.map_coordinates(S, ((np.asarray(P) - g.lo) / g.h).T, order=1, mode='constant', cval=cval)


def pin_lines():
    """every pin as (p0, axis, length, radius): rib pins and hyoid pins (holes are pin + 0.08 mm)."""
    L = []
    for f in glob.glob(SP + 'mount2/ribpin/R*.pkl'):
        d = pickle.load(open(f, 'rb')); p0, p1 = np.asarray(d['p0']), np.asarray(d['p1']); ax = unit(p1 - p0)
        L.append((p0, ax, float(np.linalg.norm(p1 - p0)), d['rep']['pin_diameter'] / 2))
    D = pickle.load(open(SP + 'mount2/hyoid_jaw.pkl', 'rb'))
    for rec in D['info']['dowels']:
        Vd = D['parts'][rec['part']][0]; ax = unit(np.asarray(rec['axis'])); t = (Vd - Vd.mean(0)) @ ax
        L.append((Vd.mean(0) + t.min() * ax, ax, float(t.max() - t.min()), rec['diameter'] / 2))
    return L


PINS = pin_lines()


def pin_lock(V):
    lock = np.zeros(len(V), bool)
    for p0, ax, L, R in PINS:
        d = V - p0; t = d @ ax
        if not ((t > -1.5) & (t < L + 1.5)).any(): continue
        r = np.linalg.norm(d - t[:, None] * ax, axis=1)
        lock |= (t > -0.8) & (t < L + 0.8) & (r < R + float(os.environ.get('PINLOCK', 0.45)))
    return lock


def closed_manifold(F):
    E = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); _, c = np.unique(E, axis=0, return_counts=True)
    return bool((c == 2).all())


def face_normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); return n


def file_part(a, obst, axis=None, travel=0.0, clr=0.12, log=print):
    t0 = time.time()
    VA, FA = RV.load(a); Vs = [RV.load(b) for b in obst]
    PA = surface_points(VA, FA, 0.05); OP = np.vstack([surface_points(Vb, Fb, 0.1) for Vb, Fb in Vs])
    reach = clr + travel + 0.6
    cand = PA[cKDTree(OP).query(PA, distance_upper_bound=reach)[0] < reach]
    if not len(cand): return dict(part=a, obstacles=list(obst), filed=False, min_clear=None)
    lo = cand.min(0) - 1.8; hi = cand.max(0) + 1.8; h = 0.06 if np.prod(hi - lo) < 6e3 else 0.08
    SO = None
    for Vb, Fb in Vs:
        g, s = field(Vb, Fb, lo, hi, h, reach + 0.3); SO = s if SO is None else np.minimum(SO, s)
    def sweep(P):
        s0 = look(g, SO, P)
        if axis is None or travel <= 0: return s0
        for s in np.arange(0.1, travel + 0.01, 0.1): s0 = np.minimum(s0, look(g, SO, P - s * axis))
        return s0
    _, SA = field(VA, FA, lo, hi, h, 0.7)                                        # the part as it was (for the wall guard)
    before = float(sweep(cand).min())
    if before >= clr - 0.01: return dict(part=a, obstacles=list(obst), filed=False, min_clear=round(before, 3))
    V, F = VA.copy(), FA.copy()
    for _ in range(4):
        inb = np.all((V > lo) & (V < hi), axis=1); s = np.full(len(V), 9.0); s[inb] = sweep(V[inb])
        V, F, ns = T2.split_long(V, F, s < clr + 1.0, 0.25)
        if ns == 0: break
    inb = np.all((V > lo + 0.3) & (V < hi - 0.3), axis=1); lock = pin_lock(V) | ~inb
    A = T2.adjacency(len(V), F); n = T2.vertex_normals(V, F)
    for _ in range(3): n = A @ n
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    tot = np.zeros(len(V)); capped = np.zeros(len(V), bool); fn0 = face_normals(V, F)
    for it in range(30):
        s = np.full(len(V), 9.0); s[inb] = sweep(V[inb])
        need = np.clip(clr + 0.02 - s, 0, None); need[lock | capped] = 0
        if need.max() < 0.004: break
        d = need.copy()
        for _ in range(5): d = np.maximum(d, 0.75 * (A @ d))                      # spread into a taper round the contact
        for _ in range(2): d = A @ d
        d = np.maximum(d, 0.5 * need); step = np.minimum(0.7 * d, 0.15); step[lock] = 0
        Vt = V - n * step[:, None]
        mv = step > 1e-5
        # wall guard: WALL mm under the new surface must still be bone of the original part
        if mv.any():
            ok = look(g, SA, Vt[mv] - WALL * n[mv], cval=9.0) < 0
            bad = np.nonzero(mv)[0][~ok]; capped[bad] = True; step[bad] = 0; Vt[bad] = V[bad]
        for _ in range(4):                                                        # no triangle may turn over or collapse
            fn = face_normals(Vt, F); flip = (fn * fn0).sum(1) <= 0.05 * (fn0 * fn0).sum(1)
            if not flip.any(): break
            vv = np.unique(F[flip]); step[vv] *= 0.3; Vt = V - n * step[:, None]
        else:
            vv = np.unique(F[flip]); Vt[vv] = V[vv]; step[vv] = 0
        V = Vt; tot += step
    Pn = surface_points(V, F, 0.04); Pn = Pn[np.all((Pn > lo + 0.3) & (Pn < hi - 0.3), axis=1)]
    after = float(sweep(Pn).min()) if len(Pn) else 9.0
    rep = dict(part=a, obstacles=list(obst), filed=True, before=round(before, 3), after=round(after, 3), max_push=round(float(tot.max()), 3),
               pushed_mm2=round(float((tot > 0.02).sum()) * 0.25 ** 2 * 0.5, 1), capped=int(capped.sum()), removed_mm3=round(mesh_volume(VA, FA) - mesh_volume(V, F), 3),
               closed=closed_manifold(F), t=round(time.time() - t0, 1))
    return rep, (V, F)


if __name__ == '__main__':
    RL = json.load(open(SP + 'mount2/relief.json')); RP = json.load(open(SP + 'mount2/ribpin/report.json'))
    HYJ = json.load(open(SP + 'mount2/hyoid_jaw.json'))
    PIN = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb'))['pinaxis']
    slide = {}
    for tag, r in RP.items():
        if 'axis' in r: slide[r['rib']] = (np.array(r['axis']), r['into_rib'] + 0.6)
    for dd in HYJ['dowels']:
        if dd['b'] != 'B100': slide[dd['a']] = (np.array(dd['axis']), 2.0)
    slide['B002'] = (-unit(np.array(PIN['G_L'])), 5.5); slide['B010'] = (-unit(np.array(PIN['G_R'])), 5.5)
    fixed = {k[:-9] for k, v in RL.items() if k.endswith('|fallback') and all(x.get('relieved') and x.get('after', -1) >= 0.03 for x in v['fallback_done'])}
    jobs = []
    for k, r in RL.items():
        if k.endswith('|fallback') or k in fixed: continue
        fc = r.get('final_clear')
        if fc is None: fc = r.get('after') if r.get('relieved') else r.get('min_clear')
        if r.get('error') or fc is None or fc < 0.03:
            a = r['part']; ax, tr = slide.get(a, (None, 0.0))
            jobs.append((k, a, r['obstacles'], ax, tr, 0.12 if ax is not None else 0.06))
    if args: jobs = [j for j in jobs if j[1] in args or j[0] in args]
    print(len(jobs), 'contacts to file', flush=True)
    OUT = SP + 'mount2/file_relief.json'; out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    for k, a, obst, ax, tr, clr in jobs:
        try:
            res = file_part(a, obst, ax, tr, clr)
            if isinstance(res, tuple):
                rep, (V, F) = res
                if rep['after'] > rep['before'] + 0.01: RV.save(a, V, F, 'filed vs ' + ','.join(obst))
                else: rep['kept_old'] = True
            else: rep = res
        except Exception as ex:
            import traceback; rep = dict(part=a, error=str(ex)[:200], tb=traceback.format_exc()[-400:])
        out[k] = rep; json.dump(out, open(OUT, 'w'), indent=0); print(k, json.dumps(rep), flush=True)
