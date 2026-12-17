"""Remove the places where a bone surface passes through itself (left by the thickness offset and by local zips):
every face is classified by the exact winding number just behind and in front of it (wind.py); a real boundary face
has 1 behind and 0 in front. Faces with 2|1 lie inside the bone (a fold that went through it), faces with 0|-1 bound an
inverted pocket outside it (a slicer using the non-zero rule would fill it, the positive rule would not). Folds inside
the bone print the same under both rules, so by default only the faces next to negative winding are treated (ALLFOLDS=1
treats every fold). Around such faces the vertices are relaxed (umbrella smoothing, a few rings wide, growing if needed) until no such face is left.
Pin holes are locked; spine-joint zones are locked unless UNLOCK_JOINTS is set. No remeshing, topology unchanged.
python3 untangle.py CODE ... | ALL -> writes the meshes back like relieve.save(); untangle.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
import final_meshes as FMX
import thick2 as T2
from wind import winding, DIRS
import json, os, time


def classify(V, F, fidx=None, eps=2e-4):
    fidx = np.arange(len(F)) if fidx is None else fidx
    T = V[F[fidx]]; C = T.mean(1); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar[:, None], 1e-18)
    wm = np.zeros((3, len(fidx)), np.int32); wp = np.zeros((3, len(fidx)), np.int32)
    for k, d in enumerate(DIRS):
        for i in range(0, len(fidx), 100000):
            s = slice(i, i + 100000); wm[k, s] = winding(V, F, C[s] - eps * n[s], d); wp[k, s] = winding(V, F, C[s] + eps * n[s], d)
    wm = np.median(wm, 0).astype(int); wp = np.median(wp, 0).astype(int)
    deg = ar / 2 < 1e-7
    return wm, wp, deg


def bad_faces(V, F, fidx=None):
    fidx = np.arange(len(F)) if fidx is None else fidx
    wm, wp, deg = classify(V, F, fidx)
    if os.environ.get('ALLFOLDS'): bad = ~((wm == 1) & (wp == 0)) & ~deg
    else: bad = ((wm <= -1) | (wp <= -1)) & ~deg                     # negative winding: the only place where fill rules differ
    return fidx[bad], dict(inner=int(((wm >= 2) & ~deg).sum()), pocket=int(((wp <= -1) & ~deg).sum()), other=int((bad & (wm < 2) & (wp > -1)).sum()))


def locks(code, V):
    from file_relief import pin_lock
    lk = pin_lock(V)
    v = FMX.C2V.get(code)
    if v and not os.environ.get('UNLOCK_JOINTS'):
        import thick2_run as TR
        for k in TR.HJ:
            if v in k.split('|'): lk |= TR.in_check_zone(V, k, 0.2)
    return lk


def untangle(code, V, F, log=print, max_pass=None, taubin=None, max_rings=None):
    """relax only round pocket faces that have a movable vertex; rings grow from 1 to 4 while it does not help; stop when
    three passes in a row bring nothing. Taubin steps (lambda 0.5, mu -0.53) unless TAUBIN=0, so the bone does not shrink."""
    taubin = (os.environ.get('TAUBIN', '1') != '0') if taubin is None else taubin
    max_pass = int(os.environ.get('MAXPASS', 24)) if max_pass is None else max_pass
    max_rings = int(os.environ.get('MAXRINGS', 4)) if max_rings is None else max_rings
    t0 = time.time(); V = V.copy(); V0 = V.copy()
    A = T2.adjacency(len(V), F)
    lk = locks(code, V)
    bf, info0 = bad_faces(V, F)
    area = lambda fs: float(np.linalg.norm(np.cross(V[F[fs, 1]] - V[F[fs, 0]], V[F[fs, 2]] - V[F[fs, 0]]), axis=1).sum() / 2) if len(fs) else 0.0
    a0 = area(bf); hist = [len(bf)]; rings = 1; stale = 0; best = None
    for p in range(max_pass):
        seed = bf[~lk[F[bf]].all(1)] if len(bf) else bf
        if not len(seed):
            bf, _ = bad_faces(V, F); seed = bf[~lk[F[bf]].all(1)] if len(bf) else bf     # moving a zone can change the winding elsewhere
            if not len(seed): break
        zone = np.zeros(len(V), bool); zone[F[seed].ravel()] = True
        for _ in range(rings): zone |= (A @ zone.astype(float)) > 0
        mv = zone & ~lk
        for _ in range(3):
            L = A @ V - V; V[mv] += 0.5 * L[mv]
            if taubin: L = A @ V - V; V[mv] -= 0.53 * L[mv]
        near = np.nonzero(np.isin(F, np.nonzero(zone)[0]).any(1))[0]
        bnear, _ = bad_faces(V, F, near)
        bf = np.union1d(bnear, np.setdiff1d(bf, near))
        nfree = int((~lk[F[bf]].all(1)).sum()) if len(bf) else 0
        if nfree >= (best if best is not None else 10 ** 9): stale += 1; rings = min(rings + 1, max_rings)
        else: stale = 0; best = nfree
        hist.append(len(bf))
        if stale >= 3: break
    bf_all, info1 = bad_faces(V, F)
    locked_bad = int(lk[F[bf_all]].all(1).sum()) if len(bf_all) else 0
    disp = np.linalg.norm(V - V0, axis=1)
    rep = dict(code=code, bad_before=int(hist[0]), bad_area_before=round(a0, 3), bad_after=int(len(bf_all)), bad_area_after=round(area(bf_all), 3),
               after=info1, before=info0, locked_bad=locked_bad, max_move=round(float(disp.max()), 3), p99_move=round(float(np.percentile(disp[disp > 0], 99)) if (disp > 0).any() else 0.0, 3),
               moved=int((disp > 1e-4).sum()), dvol=round(float(mesh_volume(V, F) - mesh_volume(V0, F)), 3), passes=len(hist) - 1, t=round(time.time() - t0, 1))
    return V, rep


def save(c, V, F, note):
    import relieve as RV
    if c == 'B100':
        f = SP + 'mount2/hyoid_jaw.pkl'; d = pickle.load(open(f, 'rb')); d['mandible'] = (V, F); pickle.dump(d, open(f, 'wb'))
    elif c == 'B099':
        f = SP + 'mount2/cusps.pkl'; d = pickle.load(open(f, 'rb')); d['B099'] = (V, F); pickle.dump(d, open(f, 'wb'))
    else: return RV.save(c, V, F, note)
    FMX._cache.clear()


if __name__ == '__main__':
    codes = FMX.all_codes() if args == ['ALL'] else args
    FZ = json.load(open(SP + 'mount2/fold_zones.json')) if os.path.exists(SP + 'mount2/fold_zones.json') else {}
    if args == ['ALL'] and FZ: codes = [c for c in codes if FZ.get(c, {}).get('pocket', 1) > 0]
    W = os.environ.get('WORKER')
    if W:
        import zlib; wi, wn = map(int, W.split('/')); shared = {'B100', 'B101', 'B102', 'B103', 'B104', 'B105'}   # all in hyoid_jaw.pkl: one worker
        codes = [c for c in codes if (0 if c in shared else zlib.crc32(c.encode()) % wn) == wi]
    OUT = SP + 'mount2/untangle%s.json' % ('_' + W.replace('/', 'of') if W else '')
    out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    for c in codes:
        if c in out and out[c].get('bad_after', 1) == 0 and not os.environ.get('REDO'): continue
        V, F = FMX.mesh(c)
        try:
            V2, rep = untangle(c, V, F)
            if rep['bad_after'] < rep['bad_before']: save(c, V2, F, 'untangled'); rep['saved'] = True
        except Exception as ex:
            import traceback; rep = dict(code=c, error=str(ex)[:200], tb=traceback.format_exc()[-300:])
        out[c] = rep; json.dump(out, open(OUT, 'w'), indent=0); print(json.dumps(rep), flush=True)
