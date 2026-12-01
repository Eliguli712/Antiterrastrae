"""Relief by pressing: where a part overlaps its neighbour (or would rub it on the way in), the part's surface there is
pressed onto the neighbour's surface grown by CLR, the way a boolean subtraction would leave it, but without rebuilding
and zipping a zone: edges in the zone are split to <= 0.2 mm, every vertex that lies inside the grown neighbour (at any
point of the slide) is moved to the nearest point of the grown neighbour's real boundary, then relaxed and pressed again.
Inside tests and boundary by exact winding (wind.py). Pin holes and spine-joint zones are locked. If the part would be
pressed through (less than WALL mm of it left behind the pressed face), the neighbour is pressed instead.
python3 press_relief.py [keys or parts] -> meshes saved like relieve.save(); press_relief.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
from wind import WindB, boundary_faces, winding, DIRS
from robust_in import samples_with_normals
import final_meshes as FMX
import thick2 as T2
import json, os, time
WALL = float(os.environ.get('WALL', 0.6))


class Obst:
    """a neighbour: exact inside test, real boundary samples with outward normals."""
    def __init__(self, V, F, lo, hi, step=0.03):
        T = V[F]; fid = np.nonzero(np.all((T.max(1) > lo) & (T.min(1) < hi), axis=1))[0]
        fb = boundary_faces(V, F, fid); self.V, self.F = V, F
        self.P, self.N = samples_with_normals(V, F[fb], step) if len(fb) else (np.zeros((0, 3)), np.zeros((0, 3)))
        self.t = cKDTree(self.P) if len(self.P) else None

    def inside(self, Q):
        v = np.zeros(len(Q), np.int32)
        for d in DIRS:
            for i in range(0, len(Q), 200000): v[i:i + 200000] += winding(self.V, self.F, Q[i:i + 200000], d) >= 1
        return v >= 2

    def sd(self, Q, ub=1.6, exact=None):
        """signed distance and nearest sample. Sign by the median of the 4 nearest real-boundary normals (fast, reliable
        near a clean boundary); EXACT_PRESS=1 or exact=True decides by the winding test instead. Every contact is
        measured again with the exact test afterwards (contacts_exact.clearance)."""
        exact = bool(os.environ.get('EXACT_PRESS')) if exact is None else exact
        if exact:
            d, i = self.t.query(Q, distance_upper_bound=ub); m = d < ub; s = np.full(len(Q), ub); idx = np.full(len(Q), -1)
            if m.any():
                ins = self.inside(Q[m]); s[m] = np.where(ins, -d[m], d[m]); idx[m] = i[m]
            return s, idx
        d, i = self.t.query(Q, k=4, distance_upper_bound=ub); ok = np.isfinite(d[:, 0]); s = np.full(len(Q), ub); idx = np.full(len(Q), -1)
        if ok.any():
            ii = np.where(np.isfinite(d[ok]), i[ok], i[ok][:, :1]); g = np.einsum('ijk,ijk->ij', Q[ok][:, None, :] - self.P[ii], self.N[ii])
            s[ok] = np.where(np.median(np.sign(g), 1) >= 0, 1.0, -1.0) * d[ok, 0]; idx[ok] = i[ok, 0]
        return s, idx


def press(a, obst, axis=None, travel=0.0, clr=0.08, log=print, lock_extra=None, floor=None, step=0.25):
    """press part a out of its neighbours (over its slide: a moves along +axis by travel into place). With floor (a
    mesh, normally the scanned bone) no vertex is pressed inside the floor: where thickening and the way in conflict,
    the way in wins down to the scanned surface and no further."""
    t0 = time.time()
    VA, FA = FMX.mesh(a); Ob = [FMX.mesh(b) for b in obst]
    lo = np.min([V.min(0) for V, F in Ob], 0) - travel - 2.0; hi = np.max([V.max(0) for V, F in Ob], 0) + travel + 2.0
    lo = np.maximum(lo, VA.min(0) - 1); hi = np.minimum(hi, VA.max(0) + 1)
    O = [Obst(V, F, lo - travel - 1, hi + travel + 1) for V, F in Ob]
    FL = Obst(floor[0], floor[1], lo - 1, hi + 1, 0.04) if floor is not None else None
    shifts = [0.0] if axis is None or travel <= 0 else list(np.arange(0.0, travel + 0.01, step))
    if shifts[-1] < travel - 1e-6: shifts.append(travel)
    def worst(P):
        """least signed distance to any neighbour over the slide; the neighbour, shift and nearest sample for it."""
        best = np.full(len(P), 9.0); bo = np.full(len(P), -1); bs = np.zeros(len(P)); bi = np.full(len(P), -1)
        for k, o in enumerate(O):
            for s in shifts:
                Q = P - s * axis if s else P
                sd, idx = o.sd(Q); m = sd < best
                best[m] = sd[m]; bo[m] = k; bs[m] = s; bi[m] = idx[m]
        return best, bo, bs, bi
    PA = surface_points(VA, FA, 0.04); PA = PA[np.all((PA > lo) & (PA < hi), axis=1)]
    before = float(worst(PA)[0].min()) if len(PA) else 9.0
    if before >= clr - 0.01: return dict(part=a, obstacles=list(obst), pressed=False, clear=round(before, 3)), None
    V, F = VA.copy(), FA.copy()
    inb = np.all((V > lo + 0.2) & (V < hi - 0.2), axis=1); sv = np.full(len(V), 9.0); sv[inb] = worst(V[inb])[0]
    from untangle import locks
    WA = Obst(VA, FA, lo - 1, hi + 1, 0.05)                              # the part as it was, for the wall guard
    pressed = np.zeros(len(V), bool); floored = 0
    for it in range(14):
        # keep the zone fine: pressing stretches triangles, so split again where they got long
        n0 = len(V); E0 = F.copy()
        V, F, ns = T2.split_long(V, F, sv < clr + 0.5, 0.2)
        if ns:
            E = np.sort(np.stack([E0[:, [0, 1]], E0[:, [1, 2]], E0[:, [2, 0]]], 1).reshape(-1, 2), 1)
            pr = np.zeros(len(V), bool); pr[:n0] = pressed
            tmid = cKDTree(V[n0:]); em = (V[E[:, 0]] + V[E[:, 1]]) / 2
            d, k = tmid.query(em); hit = d < 1e-9; pr[n0 + k[hit]] = pressed[E[hit, 0]] & pressed[E[hit, 1]]
            pressed = pr; sv = np.r_[sv, np.zeros(len(V) - n0)]
        lk = locks(a, V)
        if lock_extra is not None: lk |= lock_extra(V)
        zone = np.all((V > lo + 0.2) & (V < hi - 0.2), axis=1) & ~lk
        act = np.nonzero(zone & ((sv < clr + 0.6) | (np.arange(len(V)) >= n0)))[0]
        if not len(act): break
        sd, bo, bs, bi = worst(V[act]); sv[act] = sd; m = sd < clr
        if not m.any() and not ns: break
        A = T2.adjacency(len(V), F)
        j = act[m]; tgt = np.zeros((len(j), 3))
        for k, o in enumerate(O):
            mk = bo[m] == k
            if mk.any(): tgt[mk] = o.P[bi[m][mk]] + clr * o.N[bi[m][mk]] + (bs[m][mk, None] * axis if axis is not None else 0)
        if FL is not None and len(j):
            sf, fi = FL.sd(tgt); bad = sf < 0
            if bad.any(): tgt[bad] = FL.P[fi[bad]]; floored += int(bad.sum())
        V[j] = tgt; pressed[j] = True
        if it < 10:
            L = A @ V - V; pz = pressed & zone
            nb = (A @ pz.astype(float)) > 0; ring = nb & ~pz & zone            # and the ring round it, so the rim stays fair
            V[pz | ring] += 0.3 * L[pz | ring]
    A = T2.adjacency(len(V), F)
    nA = T2.vertex_normals(V, F)
    for _ in range(3): nA = A @ nA
    nA /= np.maximum(np.linalg.norm(nA, axis=1, keepdims=True), 1e-12)
    thru = np.zeros(len(V), bool)
    # wall guard: WALL mm behind every pressed vertex must be bone of the part as it was
    pi = np.nonzero(pressed)[0]
    if len(pi):
        ok = WA.inside(V[pi] - WALL * nA[pi]); thru[pi[~ok]] = True   # exact
    Pn = surface_points(V, F, 0.04); Pn = Pn[np.all((Pn > lo + 0.3) & (Pn < hi - 0.3), axis=1)]
    after = float(worst(Pn)[0].min()) if len(Pn) else 9.0
    rep = dict(part=a, obstacles=list(obst), pressed=True, before=round(before, 3), after=round(after, 3), n_pressed=int(pressed.sum()), floored=floored,
               through=int(thru.sum()), through_share=round(float(thru.sum() / max(1, pressed.sum())), 3), max_move=round(float(np.linalg.norm(V[:len(VA)] - VA, axis=1).max()), 3),
               removed_mm3=round(float(mesh_volume(VA, FA) - mesh_volume(V, F)), 3), t=round(time.time() - t0, 1))
    return rep, (V, F)


def press_half(a, b, clr=0.05, log=print):
    """split a lens that two glued neighbours share in the scan: each gives up the half next to its own intruding face.
    Part a's surface moves inwards (smoothed normal) until sd_a0 - sd_b0 <= -clr, sd from the ORIGINAL meshes of both,
    so calling it for (a, b) and then (b, a) leaves about clr between them along the middle of the lens."""
    t0 = time.time()
    VA, FA = FMX.mesh(a); VB, FB = FMX.mesh(b)
    lo = np.maximum(VA.min(0), VB.min(0)) - 2.0; hi = np.minimum(VA.max(0), VB.max(0)) + 2.0
    OA, OB = Obst(VA, FA, lo - 1, hi + 1), Obst(VB, FB, lo - 1, hi + 1)
    def g(P):
        sa, _ = OA.sd(P); sb, _ = OB.sd(P); return sa - sb, sb
    PA = surface_points(VA, FA, 0.04); PA = PA[np.all((PA > lo) & (PA < hi), axis=1)]
    before = float(OB.sd(PA)[0].min()) if len(PA) else 9.0
    V, F = VA.copy(), FA.copy()
    from untangle import locks
    for it in range(10):
        zone = np.all((V > lo + 0.2) & (V < hi - 0.2), axis=1)
        gv = np.full(len(V), -9.0); gv[zone] = g(V[zone])[0]
        V, F, ns = T2.split_long(V, F, zone & (gv > -clr - 0.4), 0.2)
        zone = np.all((V > lo + 0.2) & (V < hi - 0.2), axis=1) & ~locks(a, V)
        A = T2.adjacency(len(V), F); n = T2.vertex_normals(V, F)
        for _ in range(2): n = A @ n
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        idx = np.nonzero(zone)[0]; gi = g(V[idx])[0]; need = gi + clr + 0.01; m = need > 0
        if not m.any() and not ns: break
        j = idx[m]
        # never more than HALF_MAX mm into the part, and never once the vertex has left it (thin plates: no runaway)
        sa_j, _ = OA.sd(V[j], ub=2.0); room = np.clip(float(os.environ.get('HALF_MAX', 0.6)) + np.minimum(sa_j, 0), 0, None); room[sa_j > 0.02] = 0
        V[j] -= n[j] * np.minimum(np.minimum(need[m] / 2, 0.4), room)[:, None]
        if it < 7:
            mv = np.zeros(len(V), bool); mv[j] = True; ring = ((A @ mv.astype(float)) > 0) & zone
            L = A @ V - V; V[ring] += 0.25 * L[ring]
    Pn = surface_points(V, F, 0.04); Pn = Pn[np.all((Pn > lo + 0.3) & (Pn < hi - 0.3), axis=1)]
    gg, sb = g(Pn) if len(Pn) else (np.array([-9.0]), np.array([9.0]))
    rep = dict(part=a, obstacles=[b], pressed=True, mode='half', before=round(before, 3), g_max=round(float(gg.max()), 3), vs_old_b=round(float(sb.min()), 3),
               max_move=round(float(np.linalg.norm(V[:len(VA)] - VA, axis=1).max()), 3), removed_mm3=round(float(mesh_volume(VA, FA) - mesh_volume(V, F)), 3), t=round(time.time() - t0, 1))
    return rep, (V, F)


def file2(a, obst, axis=None, travel=0.0, clr=0.10, floor=None, step=0.25, it_max=40):
    """digital filing: the part's face moves inwards along its own smoothed normal, spread and smoothed, never past the
    floor (its scanned surface) and never turning a triangle over, until it clears its neighbours over the whole slide.
    No vertex is snapped onto the neighbour, so no folds form (the way pressing can fold a thin rim)."""
    t0 = time.time()
    VA, FA = FMX.mesh(a); Ob = [FMX.mesh(b) for b in obst]
    lo = np.min([V.min(0) for V, F in Ob], 0) - travel - 2.0; hi = np.max([V.max(0) for V, F in Ob], 0) + travel + 2.0
    lo = np.maximum(lo, VA.min(0) - 1); hi = np.minimum(hi, VA.max(0) + 1)
    O = [Obst(V, F, lo - travel - 1, hi + travel + 1) for V, F in Ob]
    FL = Obst(floor[0], floor[1], lo - 1, hi + 1) if floor is not None else None
    shifts = [0.0] if axis is None or travel <= 0 else list(np.arange(0.0, travel + 0.01, step))
    if shifts[-1] < travel - 1e-6: shifts.append(travel)
    def sweep(P):
        best = np.full(len(P), 9.0)
        for o in O:
            for s_ in shifts: best = np.minimum(best, o.sd(P - s_ * axis if s_ else P)[0])
        return best
    PA = surface_points(VA, FA, 0.04); PA = PA[np.all((PA > lo) & (PA < hi), axis=1)]
    before = float(sweep(PA).min()) if len(PA) else 9.0
    if before >= clr - 0.01: return dict(part=a, obstacles=list(obst), pressed=False, clear=round(before, 3)), None
    V, F = VA.copy(), FA.copy()
    inb = np.all((V > lo + 0.3) & (V < hi - 0.3), axis=1)
    for _ in range(4):
        s = np.full(len(V), 9.0); s[inb] = sweep(V[inb])
        V, F, ns = T2.split_long(V, F, s < clr + 1.0, 0.25)
        inb = np.all((V > lo + 0.3) & (V < hi - 0.3), axis=1)
        if ns == 0: break
    from untangle import locks
    lk = locks(a, V) | ~inb
    A = T2.adjacency(len(V), F); n = T2.vertex_normals(V, F)
    for _ in range(3): n = A @ n
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    fn0 = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    s = np.full(len(V), 9.0); s[inb] = sweep(V[inb]); capped = np.zeros(len(V), bool); tot = np.zeros(len(V))
    for it in range(it_max):
        act = np.nonzero(inb & (s < clr + 0.8))[0]
        if not len(act): break
        s[act] = sweep(V[act])
        need = np.clip(clr + 0.02 - s, 0, None); need[lk | capped] = 0
        if need.max() < 0.004: break
        d = need.copy()
        for _ in range(5): d = np.maximum(d, 0.75 * (A @ d))
        for _ in range(2): d = A @ d
        d = np.maximum(d, 0.5 * need); stp = np.minimum(0.7 * d, 0.12); stp[lk] = 0
        Vt = V - n * stp[:, None]; mv = np.nonzero(stp > 1e-5)[0]
        if FL is not None and len(mv):
            sf, _ = FL.sd(Vt[mv]); bad = mv[sf < 0]; capped[bad] = True; stp[bad] = 0; Vt[bad] = V[bad]
        for _ in range(4):
            fn = np.cross(Vt[F[:, 1]] - Vt[F[:, 0]], Vt[F[:, 2]] - Vt[F[:, 0]]); flip = (fn * fn0).sum(1) <= 0.05 * (fn0 * fn0).sum(1)
            if not flip.any(): break
            vv = np.unique(F[flip]); stp[vv] *= 0.3; Vt = V - n * stp[:, None]
        else:
            vv = np.unique(F[flip]); Vt[vv] = V[vv]; stp[vv] = 0
        V = Vt; tot += stp
    Pn = surface_points(V, F, 0.04); Pn = Pn[np.all((Pn > lo + 0.3) & (Pn < hi - 0.3), axis=1)]
    after = float(sweep(Pn).min()) if len(Pn) else 9.0
    rep = dict(part=a, obstacles=list(obst), pressed=True, mode='file', before=round(before, 3), after=round(after, 3), max_push=round(float(tot.max()), 3),
               capped=int(capped.sum()), removed_mm3=round(float(mesh_volume(VA, FA) - mesh_volume(V, F)), 3), t=round(time.time() - t0, 1))
    return rep, (V, F)


if __name__ == '__main__':
    from contacts_exact import jobs_all, clearance
    from untangle import untangle, save
    CE = json.load(open(SP + 'mount2/contacts_exact.json'))
    J = {k: (a, o, ax, tr) for k, a, o, ax, tr in jobs_all()}
    lim = lambda k: 0.05 if J[k][2] is not None else 0.02
    todo = sorted([k for k, r in CE.items() if r.get('clear', 9) < lim(k)], key=lambda k: J[k][2] is not None)   # glued first
    if args: todo = [k for k in J if k in args or J[k][0] in args]
    print(len(todo), 'contacts to press', flush=True)
    OUT = SP + 'mount2/press_relief.json'; out = json.load(open(OUT)) if os.path.exists(OUT) else {}
    def keep(code, mesh, note):
        V2, ur = untangle(code, *mesh); save(code, V2, mesh[1], note); import gc; gc.collect()
        return {q: ur[q] for q in ('bad_before', 'bad_after', 'max_move')}
    for k in todo:
        a, obst, ax, tr = J[k]
        try:
            now = clearance(a, obst, ax, tr)['clear']                      # other presses may already have cleared it
            if now >= lim(k): out[k] = dict(part=a, obstacles=obst, pressed=False, clear=now, note='clear after earlier presses'); print(k, json.dumps(out[k]), flush=True); continue
            if ax is not None or len(obst) > 1:
                # first the neighbours where they grew into the part's place or its way in (thickened vertebrae round a
                # rib head), then the part itself along its slide; neither is pressed inside its scanned surface
                from blocks import bone_mesh
                c0 = 0.10 if ax is not None else 0.05
                def try_keep(code, res, note):
                    rr, mm = res
                    if mm is None or rr['after'] <= rr['before'] + 0.01: rr['kept_old'] = 'no gain'; return rr
                    V2, ur = untangle(code, *mm); rr['untangle'] = {q: ur[q] for q in ('bad_before', 'bad_after', 'max_move')}
                    if ur['bad_after'] > ur['bad_before'] + 20:
                        from pocket_where import reach
                        rr['pocket_reach'] = round(reach(V2, mm[1]), 3)
                        if rr['pocket_reach'] > 0.05: rr['kept_old'] = 'pressing left new pockets'; return rr
                    save(code, V2, mm[1], note); rr['saved'] = True; import gc; gc.collect(); return rr
                pre = [try_keep(b, press(b, [a], (-ax if ax is not None else None), tr, c0, floor=bone_mesh(b)), 'pressed vs ' + a) for b in obst]
                now = clearance(a, obst, ax, tr)['clear']
                rep = dict(part=a, obstacles=obst, pressed=True, mode='neighbours first', neighbours=pre, after_neighbours=now)
                if now < lim(k):
                    rep['part_press'] = try_keep(a, press(a, obst, ax, tr, c0, floor=bone_mesh(a)), 'pressed vs ' + ','.join(obst))
                rep['saved'] = any(x.get('saved') for x in pre) or rep.get('part_press', {}).get('saved', False)
            else:
                b = obst[0]; rep, mesh = press(a, [b], None, 0.0, 0.05)
                if mesh is not None and (rep['through_share'] > 0.05 or now < -0.3):
                    ra, ma = press_half(a, b, 0.05); rb, mb = press_half(b, a, 0.05)
                    ra['untangle'] = keep(a, ma, 'half-lens vs ' + b); rb['untangle'] = keep(b, mb, 'half-lens vs ' + a)
                    rep = dict(part=a, obstacles=[b], pressed=True, mode='half', a=ra, b=rb, saved=True)
                elif mesh is not None: rep['untangle'] = keep(a, mesh, 'pressed vs ' + b); rep['saved'] = True
            rep['clear_after'] = clearance(a, obst, ax, tr)['clear']
        except Exception as ex:
            import traceback; rep = dict(part=a, error=str(ex)[:200], tb=traceback.format_exc()[-500:])
        out[k] = rep; json.dump(out, open(OUT, 'w'), indent=0); print(k, json.dumps(rep), flush=True)
