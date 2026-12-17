"""v3 assembly exports (mount pose, mm):
cad/Cynthiacetus_v3_assembly.glb  glTF 2.0: every printed body as its own node, the jaw on its hinge and the 24 spine joints
                                  (L1-Ca10) as a hinge chain; animations 'jaw open-close' (0-75 deg gape) and 'spine wave'
cad/Cynthiacetus_v3_assembly.3mf  every body as a named object (slicers, 3D viewers)
cad/Cynthiacetus_v3_assembly.step AP214, faceted B-rep, one named body per bone / printed part (CAD)
cad/parameters.json               design parameters of every engineered feature (regenerate with the scripts)"""
import sys; sys.argv = [sys.argv[0]]
from plocks_pla import *
import final_meshes as FMX
import pip_edit as pe
from cad_export import write_glb, write_3mf, write_step, quat_axis_angle
import hj_geom as hg, json, os
OUT = SP + 'mount2/cad/'; os.makedirs(OUT, exist_ok=True)
LBL = pickle.load(open(SP + 'mount2/labels.pkl', 'rb')) if os.path.exists(SP + 'mount2/labels.pkl') else {}
TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); HJ = json.load(open(SP + 'mount2/hjseg/joints.json'))
ATL = pickle.load(open(SP + 'mount2/atlas_snap.pkl', 'rb'))
PLA = pickle.load(open(SP + 'mount2/plocks_pla_s.pkl', 'rb'))
from pla_blocks import FUSED, RODS
from blocks import label as blabel
FUSED = dict(FUSED); FUSED['B099'] = ['TMJ_L_Ball', 'TMJ_R_Ball']; FUSED['B100'] = ['TMJ_L_Cup', 'TMJ_R_Cup']
PARTS = dict(PLA['parts']); PARTS.update(TB['parts'])
for s in 'LR': PARTS['TMJ_%s_Cup' % s] = TB['rings'][(s, 0.05)]
COL = {'bone': (0.86, 0.82, 0.72), 'part': (0.35, 0.55, 0.75), 'label': (0.75, 0.30, 0.20), 'rod': (0.45, 0.45, 0.50)}


def dec(V, F, n, err=0.05):
    if len(F) <= n: return V, F
    return pe.simplify_fast(V, F, n, max_err=err)


def bodies():
    """[(name, V, F, kind, bone code)]"""
    out = []
    for c in FMX.all_codes():
        V, F = FMX.mesh(c); nm = '%s_%s' % (c, blabel(c).replace(' ', '_'))
        out.append((nm, V, F, 'bone', c))
        for p in FUSED.get(c, []):
            if p in PARTS: out.append((nm + '__' + p, PARTS[p][0], PARTS[p][1], 'part', c))
        for k, d in LBL.items():
            if d['host'] == c: out.append((nm + '__' + d['text'], d['V'], d['F'], 'label', c))
    c2 = FMX.SPC['C2']
    for sg, (V, F) in ATL['pegs'].items(): out.append(('B097_C2__atlas_peg_%s' % ('L' if int(sg) > 0 else 'R'), V, F, 'part', c2))
    for k, (V, F) in RODS.items(): out.append((k, V, F, 'rod', None))
    return out


if __name__ == '__main__':
    B = bodies(); print(len(B), 'bodies', flush=True)
    # ---- 3MF (fine) and STEP (coarse)
    write_3mf(OUT + 'Cynthiacetus_v3_assembly.3mf', [(nm, *dec(V, F, 20000 if k == 'bone' else 6000), COL[k]) for nm, V, F, k, c in B])
    print('3mf', os.path.getsize(OUT + 'Cynthiacetus_v3_assembly.3mf') // 1e6, 'MB', flush=True)
    write_step(OUT + 'Cynthiacetus_v3_assembly.step', [(nm, *dec(V, F, 1500 if k == 'bone' else 500, 1.5)) for nm, V, F, k, c in B])
    print('step', os.path.getsize(OUT + 'Cynthiacetus_v3_assembly.step') // 1e6, 'MB', flush=True)
    # ---- GLB with hierarchy and animations
    meshes = []; nodes = []; mesh_of = {}
    for nm, V, F, k, c in B:
        Vd, Fd = dec(V, F, 5000 if k == 'bone' else 1500, 0.3); meshes.append((nm, Vd, Fd, COL[k])); mesh_of.setdefault(c, []).append(len(meshes) - 1)
    def mesh_nodes(code, shift):
        ids = []
        for mi in mesh_of.get(code, []):
            nodes.append(dict(name=meshes[mi][0], mesh=mi, translation=-np.asarray(shift))); ids.append(len(nodes) - 1)
        return ids
    roots = []; anims_jaw = []; anims_spine = []
    moving = {FMX.SPC['C1'] if False else None}
    chain_codes = [FMX.SPC[v] for s in ('B5', 'C1', 'C2', 'C3') for v in FMX.SEGS[s]]
    jaw_code = 'B100'
    static = [c for c in mesh_of if c not in chain_codes + [jaw_code]]
    for c in static: roots += mesh_nodes(c, np.zeros(3))
    # jaw
    P_ = TB['params']; C0 = np.array(P_['c0']); Hh = np.array(P_['hinge']); SGN = P_['sign']; OCC = P_['OCC']; GM = P_['GAPE_MAX']
    kids = mesh_nodes(jaw_code, C0)
    nodes.append(dict(name='JAW_HINGE', mesh=None, translation=C0, children=kids)); roots.append(len(nodes) - 1); jn = len(nodes) - 1
    tt = np.linspace(0, 4, 41); th = OCC + GM * 0.5 * (1 - np.cos(2 * np.pi * tt / 4))
    anims_jaw.append((jn, tt, np.array([quat_axis_angle(Hh, SGN * t) for t in th])))
    # spine chain L1 -> Ca21 (hinges at the 24 movable joints, rigid elsewhere)
    vs = [v for s in ('B5', 'C1', 'C2', 'C3') for v in FMX.SEGS[s]]
    prevO = np.zeros(3); parent = None; first = True
    for i, v in enumerate(vs):
        c = FMX.SPC[v]
        if first:
            roots += mesh_nodes(c, np.zeros(3)); parentlist = roots; first = False; prevO = np.zeros(3); holder = None
            continue
        k = vs[i - 1] + '|' + v
        if k in HJ: O = np.array(HJ[k]['frame'][0]); ax = np.array(HJ[k]['frame'][1])[:, 1]
        else: O = FMX.J[k]['p'] if k in FMX.J else prevO; ax = None
        kids = mesh_nodes(c, O)
        nodes.append(dict(name='JOINT_' + (HJ[k]['id'] if k in HJ else k.replace('|', '-')), mesh=None, translation=O - prevO, children=kids)); ni = len(nodes) - 1
        if holder is None: roots.append(ni)
        else: nodes[holder]['children'].append(ni)
        if ax is not None:
            j = int(HJ[k]['id'][1:])
            ang = 7.0 * np.sin(2 * np.pi * tt / 4 - 0.35 * j)
            anims_spine.append((ni, tt, np.array([quat_axis_angle(ax, a) for a in ang])))
        holder = ni; prevO = O
    write_glb(OUT + 'Cynthiacetus_v3_assembly.glb', meshes, nodes, roots,
              animations=[dict(name='jaw open-close (gape 0-75 deg)', channels=anims_jaw), dict(name='spine wave (24 joints, +-7 deg)', channels=anims_spine)])
    print('glb', os.path.getsize(OUT + 'Cynthiacetus_v3_assembly.glb') // 1e6, 'MB', len(meshes), 'meshes', flush=True)
    # ---- parameters
    prm = dict(units='mm, deg, N, N.mm', scale='1:10',
               spine_joint=dict(constants={k: getattr(hg, k) for k in ('C', 'R_H', 'WS', 'TA', 'L_A', 'TAPER', 'PAD', 'PAD_L', 'GRIP', 'ROM', 'ROOT_L', 'NECK_W', 'INTO_A', 'MU')},
                                joints={HJ[k]['id']: dict(joint=k, **{q: HJ[k]['params'][q] for q in ('D', 'gap', 'h_k', 'z_p', 'T', 'r_pad', 'r_band', 'F_pad', 'T_hold')}) for k in HJ}),
               jaw={k: (list(v) if isinstance(v, tuple) else v) for k, v in TB['params'].items()},
               atlas=dict(peg_d=2 * 0.95, slot=0.45, barb=0.18, fit=0.08, depth=2.4),
               thickness=dict(bone=1.0, joints_contacts=1.2, fragile=1.5, scapula='plane-stress FE, 8 MPa membrane stress, 1.0-2.0 mm graded'),
               lettering=dict(height=[2.0, 1.6, 1.3], stroke=0.42, raised=0.40, embedded=0.60), fillet=0.2,
               regenerate=['tmj_ball.py', 'tips.py', 'hyoid_fix.py', 'hj_seg.py', 'atlas_snap.py', 'thick_run.py', 'make_labels.py', 'seg_export3.py', 'pla_blocks3.py', 'export_cad.py'],
               reinforce='add entries to reinforce.json ({"bone": "B001", "min_mm": 1.8, "centre": [x, y, z], "radius": r}) and run reinforce.py')
    json.dump(prm, open(OUT + 'parameters.json', 'w'), indent=1, default=float)
    print('parameters.json written')
