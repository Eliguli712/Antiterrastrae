"""Jaw joint v3: two coaxial spherical snap joints (a hinge of two ball joints), 75 deg gape, friction hold.
Hinge line: same direction as before (the restored left-right alignment); position moved 2.0 mm back and 1.0 mm down
inside the condyles (jaw_axis.py) so that the mandible clears the skull from occlusion to 77 deg of gape.
Skull : a ball (R 2.8) on the hinge line at each jaw joint, carried by stems along the hinge line (R 1.55) and brackets
        fused to the skull. Mandible: a spherical C-ring (inner sphere = ball, grip pads DELTA near the arm tips, wall 1.5,
        band 4.0 wide) fused to each condyle; it snaps on from the front and below and holds the jaw at any gape by friction.
Angles: theta about the new hinge line, 0 = the restored (scan) pose; occlusion at OCC; gape = theta - OCC.
python3 tmj_ball.py -> tmj_ball.pkl"""
import sys; sys.argv = [sys.argv[0]]
from plocks_pla import *
from pip_edit import edit2
from cring import seated, spread, MU
import json, time
T0 = time.time()
R0 = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb')); BONES.update(R0['bones'])
TR = json.load(open(SP + 'mount2/tmj_range.json')); H = unit(np.array(TR['hinge'])); C_OLD = np.array(TR['c0']); SGN = TR['sign']
E2 = unit(np.array([0, 0, 1.0]) - H[2] * H); E1 = np.cross(E2, H)
if E1[1] > 0: E1 = -E1; E2 = np.cross(H, E1)
AX_A, AX_B = -2.0, -1.0                                   # hinge line moved (forward, up), mm
C0 = C_OLD + AX_A * E1 + AX_B * E2
OCC = -18.0                                               # occlusion (jaw_axis.py)
GAPE_MAX = 75.0
ROM = (OCC, OCC + GAPE_MAX)
RB, TW, BW, PSI, ROOT, PADA = 2.8, 1.5, 4.0, 97.0, 20.0, 14.0
RS = 1.55                                                 # stem radius
ROUT = RB + TW; DELTAS = (0.03, 0.05, 0.08); DELTA0 = 0.05
GAMMA = 40.0; STROKE = 6.4
M_ = unit(np.cos(np.radians(GAMMA)) * (-E1) + np.sin(np.radians(GAMMA)) * E2)
CENT = {}
for s in 'LR':
    c = np.array(PL['locks']['TMJ_' + s]['centre']); CENT[s] = C0 + ((c - C0) @ H) * H


class Fr:
    def __init__(self, O, x, z):
        y = np.cross(z, x); self.O = O; self.M = np.c_[x, y, z]
    def loc(self, P): return (np.asarray(P) - self.O) @ self.M
    def glob(self, Q): return np.asarray(Q) @ self.M.T + self.O


def jaw(P, deg):
    th = SGN * np.radians(deg); Q = P - C0; ct, st = np.cos(th), np.sin(th)
    return C0 + Q * ct + np.cross(H, Q) * st + np.outer(Q @ H, H) * (1 - ct)


def cup_sdf(Q, delta):
    """spherical C-ring, local frame (x: opening, z: hinge). Inner sphere RB with grip pads, outer sphere ROUT, band |z| < BW/2."""
    x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; r2 = np.hypot(x, y); r3 = np.sqrt(x * x + y * y + z * z)
    a = np.degrees(np.abs(np.arctan2(y, x)))
    tipa = 180.0 - PSI; pada = 180.0 - (PSI - PADA)
    rin = RB - delta * np.clip(1 - ((a - pada) / 6.0) ** 2, 0, 1) + 0.30 * np.clip(1 - (a - tipa) / 10.0, 0, 1) + 0.05 * np.clip((a - 160.0) / 5.0, 0, 1)
    ann = np.maximum(np.maximum(rin - r3, r3 - ROUT), np.abs(z) - BW / 2)
    cut = -r2 * np.sin(np.radians(np.clip(a - tipa, -89, 89)))
    return np.maximum(ann, cut)


def cup_clear(Q):
    """room for the cup's arms to flex: its sphere + 0.35 within the band, except the root sector."""
    x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; r3 = np.sqrt(x * x + y * y + z * z); a = np.degrees(np.abs(np.arctan2(y, x)))
    sector = np.hypot(x, y) * np.sin(np.radians(np.clip(a - (180.0 - ROOT), -89, 89)))
    return np.maximum(np.maximum(r3 - (ROUT + 0.35), np.abs(z) - (BW / 2 + 0.35)), sector)


def carve_skull_sdf(Q):
    """off the skull: the cup's sphere + 0.3 (rotation-invariant) and its snap-on path (towards -x)."""
    x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]
    xs = np.clip(x, -STROKE, 0.0); d3 = np.sqrt((x - xs) ** 2 + y * y + z * z)
    return np.maximum(d3 - (ROUT + 0.3), np.abs(z) - (BW / 2 + 0.3))


def mesh_part(S, g):
    V, F = mesh_from_sdf(S.reshape(tuple(g.n)), g, level=0.0007); V, F = pe.weld(V, F); V, F = pe.fill_small_holes(V, F)
    return largest_component(V, F)


def local_grid(lo, hi, h):
    g = Grid(np.asarray(lo, float), np.asarray(hi, float), h); X, Y, Z = g.coords()
    return g, np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32)


def near_tris(V, F, c, rad):
    keep = np.linalg.norm(V[F].mean(1) - c, axis=1) < rad
    return V, F[keep]


if __name__ == '__main__':
    out = dict(params=dict(RB=RB, RS=RS, TW=TW, BW=BW, PSI=PSI, ROOT=ROOT, PAD=PADA, DELTAS=DELTAS, GAMMA=GAMMA, ROM=ROM, OCC=OCC, GAPE_MAX=GAPE_MAX,
                           hinge=H.tolist(), c0=C0.tolist(), c0_old=C_OLD.tolist(), shift=[AX_A, AX_B], sign=SGN, snap_dir=M_.tolist()),
               parts={}, rings={}, info={})
    statics = [c for c, (V, F) in ALLB.items() if c not in ('B099', 'B100', 'SPCR') and np.linalg.norm(V.mean(0) - C0) < 80]
    VS, FS = opal('Skull', OFF); VM, FM = opal('Mandible', OFF)
    # 1. skull relief
    for side, c in CENT.items():
        fr = Fr(c, M_, H)
        region = lambda Q: carve_skull_sdf(Q) - 0.25
        field = lambda Q, S: np.maximum(S, -carve_skull_sdf(Q))
        VS, FS, inf = edit2(VS, FS, fr, region, field, [-STROKE - ROUT - 4.5, -ROUT - 4.5, -BW / 2 - 4.5], [ROUT + 4.5, ROUT + 4.5, BW / 2 + 4.5], h=0.06, steps=26, dr=0.15, label='skull relief ' + side, ptol=0.5)
        print('  skull relieved at %s: %s' % (side, inf), flush=True)
    out['info']['skull_relief_mm3'] = round(float(mesh_volume(*opal('Skull', OFF)) - mesh_volume(VS, FS)), 1)
    # 2. balls, stems and brackets on the skull
    for side, c in CENT.items():
        fr = Fr(c, M_, H); Vl = fr.loc(VS)
        keep = np.linalg.norm(Vl[FS].mean(1), axis=1) < 11.0
        PSk = surface_points(Vl, FS[keep], 0.08)
        PMd = fr.loc(surface_points(*near_tris(VM, FM, c, 14.0), 0.15))
        sw = np.vstack([np.c_[np.cos(np.radians(SGN * t)) * PMd[:, 0] - np.sin(np.radians(SGN * t)) * PMd[:, 1],
                              np.sin(np.radians(SGN * t)) * PMd[:, 0] + np.cos(np.radians(SGN * t)) * PMd[:, 1], PMd[:, 2]] for t in np.arange(ROM[0] - 1, ROM[1] + 1.1, 3)])
        swt = cKDTree(sw); ends = {}
        for sg in (-1, 1):
            ze = sg * (BW / 2 + 0.45 + 1.0)
            cand = PSk[(sg * PSk[:, 2] > BW / 2 + 0.45) & (np.hypot(PSk[:, 0], PSk[:, 1]) > 0.3)]
            if not len(cand): continue
            d = np.linalg.norm(cand - [0, 0, ze], axis=1); ok = d < 5.5
            if not ok.any(): continue
            dm = swt.query(cand[ok])[0]; score = d[ok] + 2.0 * np.clip(1.8 - dm, 0, None)
            jj = np.argmin(score); ends[sg] = (ze, cand[ok][jj], float(d[ok][jj]), float(dm[jj]))
        if not ends: raise RuntimeError(side + ': no skull within reach of the ball stems')
        z0 = min([e[0] for e in ends.values()] + [-(BW / 2 + 0.8)]); z1 = max([e[0] for e in ends.values()] + [BW / 2 + 0.8])
        pts = np.vstack([[0, 0, z0], [0, 0, z1]] + [e[1] for e in ends.values()] + [[RB, RB, 0], [-RB, -RB, 0]])
        g, Q = local_grid(pts.min(0) - 2.0, pts.max(0) + 2.0, 0.04)
        rr = np.hypot(Q[:, 0], Q[:, 1]); r3 = np.linalg.norm(Q, axis=1)
        ball = r3 - RB
        stem = np.maximum(rr - RS, np.maximum(z0 - Q[:, 2], Q[:, 2] - z1))
        br = np.full(len(Q), 9.0, np.float32)
        for sg, (ze, p, d, dm) in ends.items():
            p2 = p + 0.5 * unit(p - np.array([0, 0, ze]))
            br = np.minimum(br, capsule_sdf(Q, np.array([0, 0, ze]), p2, 1.25))
        br = np.maximum(br, -cup_clear(Q))
        S = np.minimum(np.minimum(ball, stem), br)
        S = np.maximum(S, -OVER - sdf_box(['B099'], g, fr).reshape(-1) * 0 - 9.0) if False else S
        Ssk = sdf_box(['B099'], g, fr).reshape(-1)
        S = np.maximum(S, OTHER - sdf_box(statics, g, fr).reshape(-1))
        V1, F1 = mesh_part(S, g); del S, Q
        V1, F1 = pe.simplify_fast(V1, F1, max(10000, len(F1) // 6), max_err=0.008)
        out['parts']['TMJ_%s_Ball' % side] = (fr.glob(V1), F1)
        out['info'][side] = dict(stem_span=[round(z0, 2), round(z1, 2)], brackets={('medial' if sg * (1 if side == 'R' else -1) < 0 else 'lateral'): dict(length=round(d, 2), mandible_clear=round(dm, 2)) for sg, (ze, p, d, dm) in ends.items()},
                                 vol_ball=round(float(mesh_volume(V1, F1)), 1), closed=half_edge_ok(F1))
        print('  %s: ball + stems %.1f..%.1f, brackets %s' % (side, z0, z1, out['info'][side]['brackets']), flush=True)
    # 3. mandible relief: skull, balls and brackets swept over the range and the snap path
    VM0 = VM.copy()
    for side, c in CENT.items():
        fr = Fr(c, M_, H)
        lo, hi = [-11.0, -11.0, -11.0], [11.0, 11.0, 11.0]
        g = Grid(np.array(lo) - 0.6, np.array(hi) + 0.6, 0.09)
        Vk, Fk = near_tris(VS, FS, c, 15.0); Vk = fr.loc(Vk)
        Vp, Fp = out['parts']['TMJ_%s_Ball' % side]; Vp = fr.loc(Vp)
        occ = np.zeros(tuple(g.n), bool)
        for t in np.arange(ROM[0] - 1.0, ROM[1] + 2.01, 1.0):
            a = -SGN * np.radians(t); Rz = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
            occ |= occupancy_vote(Vk @ Rz.T, Fk, g); occ |= occupancy_vote(Vp @ Rz.T, Fp, g)
        for s_ in np.linspace(0, STROKE + 0.4, 16): occ |= occupancy_vote(Vp + [s_, 0, 0], Fp, g)
        SR = sdf_from_occ(occ, g.h); del occ
        region = lambda Q: np.minimum(g.lookup(SR, Q) - 0.55, cup_clear(Q) - 0.25)
        field = lambda Q, S: np.maximum(np.maximum(S, 0.3 - g.lookup(SR, Q)), -cup_clear(Q))
        v0 = mesh_volume(VM, FM)
        VM, FM, inf = edit2(VM, FM, fr, region, field, lo, hi, h=0.075, steps=20, dr=0.15, label='mandible relief ' + side, ptol=0.5)
        out['info'][side]['mandible_relief_mm3'] = round(float(v0 - mesh_volume(VM, FM)), 1)
        print('  mandible relieved at %s: %.1f mm3 off' % (side, v0 - mesh_volume(VM, FM)), flush=True)
    # 4. cups on the condyles (three grips)
    for side, c in CENT.items():
        fr = Fr(c, M_, H)
        g, Q = local_grid([-ROUT - 3.4, -ROUT - 2.6, -BW / 2 - 0.5], [ROUT + 0.5, ROUT + 2.6, BW / 2 + 0.5], 0.045)
        Vk, Fk = near_tris(VS, FS, c, 14.0); Vk = fr.loc(Vk); occ = np.zeros(tuple(g.n), bool)
        for t in np.arange(ROM[0] - 1.0, ROM[1] + 2.01, 1.0):
            a = -SGN * np.radians(t); Rz = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
            occ |= occupancy_vote(Vk @ Rz.T, Fk, g)
        SKs = sdf_from_occ(occ, g.h).reshape(-1); del occ
        Smd = sdf_box(['B100'], g, fr).reshape(-1) if False else None
        gm = g; occm = occupancy_vote(fr.loc(VM), FM, gm); Smd = sdf_from_occ(occm, gm.h).reshape(-1); del occm
        SO = sdf_box(statics, g, fr).reshape(-1)
        PMl = fr.loc(surface_points(*near_tris(VM, FM, c, 12.0), 0.08))
        base = np.array([-(ROUT - 0.4), 0, 0])
        cand = PMl[(np.abs(PMl[:, 2]) < BW / 2) & (PMl[:, 0] < -RB)]
        jj = np.argmin(np.linalg.norm(cand - base, axis=1)); pM = cand[jj]; droot = float(np.linalg.norm(pM - base))
        for dl in DELTAS:
            S = cup_sdf(Q, dl)
            if droot > 0.2:
                st = capsule_sdf(Q, base, pM + 0.5 * unit(pM - base), 1.4)
                st = np.maximum(st, RB + 0.15 - np.linalg.norm(Q, axis=1))
                S = np.minimum(S, st)
            S = np.maximum(S, 0.3 - SKs)
            S = np.maximum(S, OTHER - SO)
            V2, F2 = mesh_part(S, g)
            V2, F2 = pe.simplify_fast(V2, F2, max(10000, len(F2) // 6), max_err=0.006)
            out['rings'][(side, dl)] = (fr.glob(V2), F2)
            if dl == DELTA0:
                out['info'][side].update(root_gap=round(droot, 2), cup_vol=round(float(mesh_volume(V2, F2)), 1), cup_closed=half_edge_ok(F2))
            print('  %s cup delta %.2f: %.1f mm3' % (side, dl, mesh_volume(V2, F2)), flush=True)
    # 5. mechanics and gravity
    for dl in DELTAS:
        s = seated(RB, TW, BW, dl, PSI, ROOT); p = spread(RB, TW, BW, dl, PSI, ROOT)
        a = np.radians(PSI - 90); Fout = 2 * p['P'] * (MU + np.tan(a)) / (1 - MU * np.tan(a))
        out['info']['mech_%.2f' % dl] = dict(T=round(s['T'], 2), eps_seated=round(100 * s['eps'], 2), eps_snap=round(100 * p['eps'], 2), F_in=round(p['F_in'], 1), F_out=round(Fout, 1))
    Tr = VM[FM]; v6 = np.einsum('ij,ij->i', Tr[:, 0], np.cross(Tr[:, 1], Tr[:, 2])); com = (Tr.sum(1) * v6[:, None]).sum(0) / (4 * v6.sum())
    mass = (mesh_volume(VM, FM) + sum(mesh_volume(*out['rings'][(s, DELTA0)]) for s in 'LR')) / 1000 * 1.24
    grav = []
    for t in np.arange(ROM[0], ROM[1] + 0.1, 1.0):
        cp = jaw(com[None], t)[0] - C0; arm = cp - (cp @ H) * H; grav.append(abs(np.cross(H, arm) @ np.array([0, 0, 1.0])))
    out['info']['gravity'] = dict(mass_g=round(mass, 2), com=com.round(2).tolist(), torque_max_Nmm=round(mass / 1000 * 9.81 * max(grav), 2),
                                  torque_curve=[round(mass / 1000 * 9.81 * x, 2) for x in grav[::5]])
    print(json.dumps({k: v for k, v in out['info'].items() if k.startswith('mech') or k == 'gravity'}, indent=0), flush=True)
    out['bones'] = {'B099': (VS, FS), 'B100': (VM, FM)}
    pickle.dump(out, open(SP + 'mount2/tmj_ball.pkl', 'wb'))
    print('done %.0fs' % (time.time() - T0))
