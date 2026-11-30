"""Clearance of every contact that matters for assembly, on the final meshes, with the exact inside test (winding >= 1,
the solid a slicer builds; wind.WindB) and distances to the real boundary faces only:
  sliding parts (ribs onto their pins, hyoid bones onto theirs, the arms onto the glenoid pegs): the least clearance of
  the part to its neighbours over the whole way in; glued neighbours (touching in the scan, separate prints): the least
  clearance where they sit. Negative = overlap depth (reported down to -UB, 0.6 mm; deeper overlaps show as -0.6).
python3 contacts_exact.py [keys] -> contacts_exact.json   (MESH=scan: the same on the scanned meshes)"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
from wind import WindB
import final_meshes as FMX
import json, os, time


def jobs_all():
    """the contacts relieve.py worked on (relief.json keys), with how each part goes in."""
    RL = json.load(open(SP + 'mount2/relief.json')); RP = json.load(open(SP + 'mount2/ribpin/report.json'))
    HYJ = json.load(open(SP + 'mount2/hyoid_jaw.json')); PIN = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb'))['pinaxis']
    slide = {}
    for tag, r in RP.items():
        if 'axis' in r: slide[r['rib']] = (np.array(r['axis']), r['into_rib'] + 0.6)
    for d in HYJ['dowels']:
        if d['b'] != 'B100': slide[d['a']] = (np.array(d['axis']), 2.0)
    slide['B002'] = (-unit(np.array(PIN['G_L'])), 5.5); slide['B010'] = (-unit(np.array(PIN['G_R'])), 5.5)
    J = []
    for k, r in RL.items():
        if k.endswith('|fallback'): continue
        ax, tr = slide.get(r['part'], (None, 0.0)); J.append((k, r['part'], r['obstacles'], ax, tr))
    return J


def _mesh(c):
    if os.environ.get('MESH') == 'scan':
        from blocks import bone_mesh
        return bone_mesh(c)
    return FMX.mesh(c)


class BSet:
    """real boundary of a mesh near a box: samples with outward normals (fast sign by the nearest normals) and the mesh
    itself for the exact winding test of the points that decide."""
    def __init__(self, V, F, lo, hi, step):
        from wind import boundary_faces
        from robust_in import samples_with_normals
        T = V[F]; fid = np.nonzero(np.all((T.max(1) > lo) & (T.min(1) < hi), axis=1))[0]
        fb = boundary_faces(V, F, fid) if len(fid) else fid
        self.V, self.F = V, F
        self.P, self.N = samples_with_normals(V, F[fb], step) if len(fb) else (np.zeros((0, 3)), np.zeros((0, 3)))
        self.t = cKDTree(self.P) if len(self.P) else None

    def sd_fast(self, Q, ub):
        d, i = self.t.query(Q, k=int(os.environ.get('KSIGN', 6)), distance_upper_bound=ub); ok = np.isfinite(d[:, 0]); s = np.full(len(Q), ub)
        if ok.any():
            ii = np.where(np.isfinite(d[ok]), i[ok], i[ok][:, :1]); g = np.einsum('ijk,ijk->ij', Q[ok][:, None, :] - self.P[ii], self.N[ii])
            s[ok] = np.where(np.median(np.sign(g), 1) >= 0, 1.0, -1.0) * d[ok, 0]
        return s

    def inside(self, Q):
        from wind import winding, DIRS
        v = np.zeros(len(Q), np.int32)
        for dd in DIRS: v += winding(self.V, self.F, Q, dd) >= 1
        return v >= 2


def clearance(a, obst, axis=None, travel=0.0, reach=1.2, step=0.04, ub=float(os.environ.get('UB', 0.6)), nref=400):
    """least signed distance of part a to its neighbours (over the slide). Fast sign by nearest normals for every point;
    the nref lowest points (and the lowest per shift) are decided again by the exact winding test."""
    VA, FA = _mesh(a); Vs = [_mesh(b) for b in obst]
    lo = np.min([V.min(0) for V, F in Vs], 0) - travel - reach - 0.5; hi = np.max([V.max(0) for V, F in Vs], 0) + travel + reach + 0.5
    lo = np.maximum(lo, VA.min(0) - 0.5); hi = np.minimum(hi, VA.max(0) + 0.5)
    if np.any(lo > hi): return dict(clear=9.0)
    SA = BSet(VA, FA, lo - 1, hi + 1, step); PA = SA.P
    worst = 9.0; at = None; worst_s = None
    shifts = [0.0] if axis is None or travel <= 0 else list(np.arange(0.0, travel + 0.01, 0.1))
    for Vb, Fb in Vs:
        SB = BSet(Vb, Fb, lo - travel - 1, hi + travel + 1, 0.02)
        if SB.t is None or not len(PA): continue
        cand = []
        for s in shifts:
            P = PA - s * axis if s else PA
            sd = SB.sd_fast(P, ub); o = np.argsort(sd)[:max(20, nref // len(shifts))]
            cand.append((P[o], sd[o], np.full(len(o), s)))
        Q = np.vstack([c[0] for c in cand]); S = np.concatenate([c[1] for c in cand]); Ss = np.concatenate([c[2] for c in cand])
        o = np.argsort(S)[:nref]; Q, S, Ss = Q[o], S[o], Ss[o]
        d = SB.t.query(Q)[0]; ins = SB.inside(Q); S = np.where(ins, -d, d)
        i = int(np.argmin(S))
        if S[i] < worst: worst = float(S[i]); worst_s = float(Ss[i]); at = (Q[i] + (Ss[i] * axis if Ss[i] else 0)).round(2).tolist()
        if axis is None:                                                     # and the neighbour's surface inside the part
            PB = SB.P[np.all((SB.P > lo) & (SB.P < hi), axis=1)]
            if len(PB):
                sd = SA.sd_fast(PB, ub); o = np.argsort(sd)[:nref]; Q = PB[o]
                d = SA.t.query(Q)[0]; ins = SA.inside(Q); S = np.where(ins, -d, d); i = int(np.argmin(S))
                if S[i] < worst: worst = float(S[i]); at = Q[i].round(2).tolist(); worst_s = 0.0
    return dict(clear=round(worst, 3), at=at, slide_at=round(worst_s, 1) if worst_s is not None else None)


if __name__ == '__main__':
    J = jobs_all()
    if args: J = [j for j in J if j[0] in args or j[1] in args]
    W = os.environ.get('WORKER')
    if W:
        import zlib; wi, wn = map(int, W.split('/')); J = [j for j in J if zlib.crc32(j[0].encode()) % wn == wi]
    OUT = SP + 'mount2/' + os.environ.get('OUT', 'contacts_exact%s.json' % ('_' + W.replace('/', 'of') if W else '')); out = json.load(open(OUT)) if os.path.exists(OUT) and not os.environ.get('FRESH') else {}
    for k, a, obst, ax, tr in J:
        if os.environ.get('STATIC'): ax, tr = None, 0.0
        t = time.time()
        try: r = clearance(a, obst, ax, tr)
        except Exception as ex: r = dict(error=str(ex)[:200])
        r.update(part=a, obstacles=obst, sliding=ax is not None, travel=tr, t=round(time.time() - t, 1)); out[k] = r
        json.dump(out, open(OUT, 'w'), indent=0); print(k, json.dumps(r), flush=True)
