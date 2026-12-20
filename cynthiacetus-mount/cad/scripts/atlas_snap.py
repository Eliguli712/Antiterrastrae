"""Atlas (C1) to axis (C2): snap fixing in the natural joint. The atlas now prints on its own (block A4, caudal face
on the bed); C2 carries two split, barbed pegs that sit inside the left and right atlanto-axial facet contacts (where the
old atlas link capsules were), and the atlas has the matching blind holes with a barb groove. Pushed together the barbs
click into the grooves; a firm pull takes the head and atlas off.
Peg: 2.2 mm, teardrop underside (45 deg, prints without support in B1, dorsal side up), split by a 0.45 mm slot,
barb 0.18 mm with a 30 deg lead and a 45 deg retaining face. Hole: peg + 0.08 mm, cone roof (prints up in A4).
python3 atlas_snap.py -> atlas_snap.pkl"""
import sys; sys.argv = [sys.argv[0]]
from plocks_pla import *
from pip_edit import edit2
from pip_build import J
import json
R_P, SLOT, BARB, FIT, L_IN, L_ROOT = 0.95, 0.45, 0.18, 0.08, 2.4, 1.6
n = unit(J['C2|C3']['n'])
Va, Fa = bone_mesh(SPC['C1']); Vb, Fb = bone_mesh(SPC['C2'])
# the two closest points between atlas and axis, one each side (as the old link capsules)
Pa = surface_points(Va, Fa, 0.2); Pb = surface_points(Vb, Fb, 0.2)
tb = cKDTree(Pb); d, ib = tb.query(Pa)
lat = np.cross(n, [0, 0, 1.0]); lat /= np.linalg.norm(lat)
mid = (Pa.mean(0) + Pb.mean(0)) / 2
out = dict(pegs={}, holes={}, info={})
pegsV = []; SIDES = []
for sg in (1, -1):
    m = ((Pa - mid) @ lat) * sg > 2.0
    i = np.argmin(np.where(m, d, 1e9)); pa, pb = Pa[i], Pb[ib[i]]
    c = (pa + pb) / 2                                   # contact centre
    # push the peg axis into the thicker side of both bones: search a few mm around c in the face plane
    up = np.array([0, 0, 1.0]); e1 = unit(up - (up @ n) * n); e2 = np.cross(n, e1)
    g = Grid(c - 12, c + 12, 0.1)
    SA = sdf_from_occ(occupancy_vote(Va, Fa, g), 0.1); SB = sdf_from_occ(occupancy_vote(Vb, Fb, g), 0.1)
    best = None
    for a in np.arange(-6, 6.01, 0.25):
        for b in np.arange(-6, 6.01, 0.25):
            o = c + a * e1 + b * e2
            ta = np.linspace(0.6, L_IN + 0.8, 10); tb_ = np.linspace(0.6, L_ROOT, 6)
            wa = g.lookup(SA, o[None] - np.outer(ta, n)).max()            # atlas lies towards -n
            wb = g.lookup(SB, o[None] + np.outer(tb_, n)).max()
            sc = max(wa, wb)
            if best is None or sc < best[0]: best = (sc, o)
    sc, o = best
    out['info'][sg] = dict(wall=round(float(-sc - R_P), 2), at=o.round(2).tolist())
    fr = type('F', (), {})()
    M = np.c_[e2, e1, -n]; O = o
    loc = lambda P: (np.asarray(P) - O) @ M; glob = lambda Q: np.asarray(Q) @ M.T + O
    # local: z along the peg into the atlas, y = up (mount), x lateral
    def teardrop(Q, r):
        x, y = Q[:, 0], Q[:, 1]; rr = np.hypot(x, y)
        down = (np.abs(x) + (-y)) / np.sqrt(2) - r                     # 45 deg point downwards (-y)
        return np.where(y < 0, np.minimum(rr - r, np.maximum(down, rr - r * np.sqrt(2))), rr - r)
    gl = Grid(np.array([-4.2, -4.2, -L_ROOT - 1.0]), np.array([4.2, 4.2, L_IN + 3.4]), 0.04)
    X, Y, Z = gl.coords(); Q = np.stack([X, Y, Z], -1).reshape(-1, 3)
    z = Q[:, 2]
    rb = R_P + BARB * np.clip(np.minimum((z - (L_IN - 1.4)) / 0.35, (L_IN - z) / np.tan(np.radians(60)) / BARB * BARB / 0.31), 0, 1)
    peg = np.maximum(teardrop(Q, R_P), np.maximum(-L_ROOT - z, z - L_IN))
    barb = np.maximum(np.hypot(Q[:, 0], Q[:, 1]) - rb, np.maximum((L_IN - 1.6) - z, z - L_IN))
    peg = np.minimum(peg, barb)
    peg = np.maximum(peg, np.minimum(SLOT / 2 - np.abs(Q[:, 0]), z - 0.4) * -1 * -1) if False else np.maximum(peg, -np.maximum(SLOT / 2 - np.abs(Q[:, 0]), 0.6 - z))
    peg = np.maximum(peg, (z - L_IN) + np.hypot(Q[:, 0], Q[:, 1]) * 0.0 - 0.0)
    Vp, Fp = mesh_from_sdf(peg.reshape(tuple(gl.n)), gl, level=0.0); Vp, Fp = pe.weld(Vp, Fp); Vp, Fp = largest_component(Vp, Fp)
    out['pegs'][sg] = (glob(Vp), Fp)
    # hole in the atlas (local frame): peg + FIT, groove for the barb, 45 deg cone roof in the atlas' print (atlas prints
    # caudal face down, i.e. +z of this frame up)
    print(sg, 'wall around the peg %.2f' % (-sc - R_P), flush=True)
    rh = R_P + FIT - np.clip(z - L_IN, 0, None) + BARB * ((z > L_IN - 1.7) & (z < L_IN + 0.05)) + 0.3 * np.clip(-z + 0.3, 0, 1)
    hole = np.maximum(teardrop(Q, 1.0) * 0 + teardrop(Q / np.maximum(rh, 0.05)[:, None] * np.array([1, 1, 0]), 1.0) * rh, np.maximum(-1.0 - z, z - (L_IN + R_P)))
    Sh = hole.reshape(tuple(gl.n))
    # the atlas' lateral mass is thinner than the hole needs: a boss (1.2 mm wall round the hole), kept 0.3 mm off C2
    Rb = R_P + FIT + BARB + 1.2
    boss = np.maximum(teardrop(Q, Rb), np.maximum(0.1 - z, z - (L_IN + R_P + 1.2)))
    boss = np.maximum(boss, (z - (L_IN + R_P + 1.2)) + np.hypot(Q[:, 0], Q[:, 1]) - Rb)
    SIDES.append((loc, glob, Rb))
    inf = dict(boss_r=round(Rb, 2))
    out['holes'][sg] = inf
    print(sg, out['info'][sg], inf, flush=True)
# whole-atlas remesh: atlas | bosses (0.3 mm off C2) minus holes
ext = Va.max(0) - Va.min(0); h = max(0.05, float((np.prod(ext + 3) / 14e6) ** (1 / 3)))
gw = Grid(Va.min(0) - 1.5, Va.max(0) + 1.5, h)
S = sdf_from_occ(occupancy_vote(Va, Fa, gw), h); SC2 = sdf_from_occ(occupancy_vote(Vb, Fb, gw), h)
X, Y, Z = gw.coords(); Pw = np.stack([X, Y, Z], -1).reshape(-1, 3); del X, Y, Z
S = S.reshape(-1); SC2 = SC2.reshape(-1)
for loc, glob, Rb in SIDES:
    Q = loc(Pw); z = Q[:, 2]; near = np.linalg.norm(Q, axis=1) < 9
    q = Q[near]; zz = q[:, 2]
    boss = np.maximum(teardrop(q, Rb), np.maximum(0.1 - zz, zz - (L_IN + R_P + 1.2)))
    boss = np.maximum(boss, (zz - (L_IN + R_P + 1.2)) + np.hypot(q[:, 0], q[:, 1]) - Rb)
    boss = np.maximum(boss, 0.3 - SC2[near])
    rh = R_P + FIT - np.clip(zz - L_IN, 0, None) + BARB * ((zz > L_IN - 1.7) & (zz < L_IN + 0.05)) + 0.3 * np.clip(-zz + 0.3, 0, 1)
    hole = np.maximum(teardrop(q / np.maximum(rh, 0.05)[:, None] * np.array([1, 1, 0]), 1.0) * rh, np.maximum(-1.0 - zz, zz - (L_IN + R_P)))
    S[near] = np.maximum(np.minimum(S[near], boss), -hole)
Vn, Fn = mesh_from_sdf(S.reshape(tuple(gw.n)), gw, level=0.0007); Vn, Fn = pe.weld(Vn, Fn); Vn, Fn = pe.fill_small_holes(Vn, Fn)
Vn, Fn = largest_component(Vn, Fn); Vn, Fn = pe.simplify_fast(Vn, Fn, max(40000, len(Fn) // 4), max_err=0.008)
out['atlas'] = (Vn, Fn); out['peg_dir'] = (-n).tolist(); out['info']['remesh_h'] = round(h, 3)
print('atlas remeshed h %.3f, %d tris, closed %s' % (h, len(Fn), half_edge_ok(Fn)))
pickle.dump(out, open(SP + 'mount2/atlas_snap.pkl', 'wb'))
print(json.dumps(out['info']))
