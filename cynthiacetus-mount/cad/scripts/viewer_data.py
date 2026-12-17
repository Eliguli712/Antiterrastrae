"""Compact geometry + metadata for the interactive viewer."""
import base64, io
from blocks import *
from PIL import Image

BL = json.load(open(SP + 'bundles2/stage/Cynthiacetus_1-10_SubBlocks_3MF/SubBlocks.json'))
# printed spine (no metal): edited vertebrae, rib clips, fusion plugs, eyelets, print plates
from pip_build import SEGS, SEG_OF, J as JOINTS, jtype, collet_size, keyed_params, KEYED, SNAP
from pip_pose import load as vload
from seg_extra import HANGERS
RS = pickle.load(open(SP + 'mount2/ribsnap_s.pkl', 'rb'))
SX = pickle.load(open(SP + 'mount2/seg_extra.pkl', 'rb'))
JC = pickle.load(open(SP + 'mount2/jcheck.pkl', 'rb'))
SEGREP = json.load(open(SP + 'mount2/print/segments.json'))
SPINE_BLK = ['B1', 'B2', 'B3', 'B4', 'B5', 'C1', 'C2', 'C3']
import pla_blocks as PB
import pla_blocks3 as PB3                      # v3/v4: ball-joint jaw, final meshes with numbers
import final_meshes as FMX
def bone_now(c):
    """v4 geometry of a bone (joints, atlas holes, smooth minimum thickness, rib and hyoid pin holes, I1 cusps) with its raised numbers."""
    return PB3.bone_pla3(c)


def blk_of_code(c): return [r['id'] for r in BL if c in r['bones']][0]
NEWPARTS = {}
for tag, (pm, rcode, host) in FMX.rib_pins().items(): NEWPARTS['PIN_rib_' + tag] = (pm, blk_of_code(FMX.SPC[host]), 'lock')      # v4: hidden rib pins
for k, m in FMX.hyoid_parts().items(): NEWPARTS[k] = (m, 'A3', 'lock')                                                    # v4: hyoid pins and struts
for k, d in SX['plugs'].items(): NEWPARTS[k] = (d['mesh'], d['seg'], 'disc')
for k, d in SX['eyes'].items(): NEWPARTS[k] = (d['mesh'], d['seg'], 'lock')
OLDGONE = lambda p: p.startswith('DISC_') or (p.startswith('RC_R') and p[3:6].startswith('R')) or p.startswith('SPR_') or p.startswith('PIN_R') or p.startswith('CORE_')
# all-PLA build: sling yokes print with the spine, sleeves/pegs/sockets fused to their bones, rods printed; no metal
PLA_BLK = {k: b for k, (b, v) in PB.SPINE_FUSED.items()}
for c, ps in PB.FUSED.items():
    for p in ps: PLA_BLK[p] = blk_of_code(c)
PLA_BLK.update(PB.ROD_BLOCK)
for k, b in PLA_BLK.items():
    m = PB.PARTS_PLA[k] if k in PB.PARTS_PLA else PB.RODS[k]
    NEWPARTS[k] = (m, b, 'rod' if k.startswith('ROD_') else 'lock')
OLDGONE = lambda p: p.startswith('DISC_') or (p.startswith('RC_R') and p[3:6].startswith('R')) or p.startswith('SPR_') or p.startswith('PIN_') or p.startswith('CORE_') or p.startswith('W_') or p.startswith('RC_') or p in PLA_BLK or p == 'A1_TMJ_Spacer_R'
for r in BL:                                            # block rows as they are now
    r['lock_parts'] = [p for p in r['lock_parts'] if not OLDGONE(p)] + sorted(k for k, (m, b, kd) in NEWPARTS.items() if b == r['id'])
    r['hardware'] = []
LK = json.load(open(SP + 'mount2/locks.json'))


FULL = os.environ.get('VIEW_REDUCED') != '1'                 # v4 final: every mesh at full precision, nothing merged
EXT = {}


def cluster(V, F, cell, extras=()):
    if FULL:
        V = np.asarray(V, float); return V, np.asarray(F, np.int64), [np.asarray(E, float).reshape(len(V), -1) for E in extras]
    lo = V.min(0); q = np.floor((V - lo) / cell).astype(np.int64); n = q.max(0) + 1
    key = q[:, 0] + q[:, 1] * n[0] + q[:, 2] * n[0] * n[1]
    u, inv = np.unique(key, return_inverse=True); m = len(u)
    cnt = np.bincount(inv, minlength=m).astype(float)
    Vn = np.column_stack([np.bincount(inv, V[:, k], m) for k in range(3)]) / cnt[:, None]
    ex = []
    for E in extras:
        E = E.reshape(len(V), -1).astype(float)
        ex.append(np.column_stack([np.bincount(inv, E[:, k], m) for k in range(E.shape[1])]) / cnt[:, None])
    Fn = inv[F]
    ok = (Fn[:, 0] != Fn[:, 1]) & (Fn[:, 1] != Fn[:, 2]) & (Fn[:, 0] != Fn[:, 2]); Fn = Fn[ok]
    _, first = np.unique(np.sort(Fn, axis=1), axis=0, return_index=True); Fn = Fn[np.sort(first)]
    used = np.unique(Fn); remap = -np.ones(m, int); remap[used] = np.arange(len(used))
    return Vn[used], remap[Fn], [e[used] for e in ex]


def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


def pack(V, F, extra=None):
    c = (V.max(0) + V.min(0)) / 2
    if FULL:                                                     # arrays go to separate files (geo_codec), the page loads them
        k = 'e%d' % len(EXT); EXT[k] = (np.asarray(V, float), np.asarray(F, np.int64))
        d = dict(c=np.round(c, 3).tolist(), ext=k, i32=True, nv=int(len(V)), nt=int(len(F)))
        if extra: d.update(extra)
        return d
    Q = np.round((V - c) / 0.01).astype(np.int16)
    idx = F.astype(np.uint16 if len(V) < 65536 else np.uint32)
    d = dict(c=np.round(c, 3).tolist(), p=b64(Q), i=b64(idx), i32=bool(len(V) >= 65536), nv=int(len(V)), nt=int(len(F)))
    if extra: d.update(extra)
    return d


# ---------------------------------------------------------------- head colours: opal texture and residual
def opal_vertex_rgb(part):
    q = P['%s_Retrodeformed_ArchaeoceteAsym' % part]
    img = np.asarray(Image.open(io.BytesIO(q['tex'])).convert('RGB')); H, W, _ = img.shape
    uv = np.zeros((len(q['V']), 2)); uv[q['F'].ravel()] = q['UV'][q['FT'].ravel()]
    x = np.clip(np.round(uv[:, 0] * (W - 1)).astype(int), 0, W - 1); y = np.clip(np.round((1 - uv[:, 1]) * (H - 1)).astype(int), 0, H - 1)
    return img[y, x].astype(float)

def residual(part, code):
    q = P['%s_Retrodeformed_ArchaeoceteAsym' % part]; V = q['V'] @ REG['R'].T + REG['t']
    Vr, Fr = bone(code)
    rng = np.random.default_rng(0); A, B, C = Vr[Fr[:, 0]], Vr[Fr[:, 1]], Vr[Fr[:, 2]]
    n = np.cross(B - A, C - A); area = 0.5 * np.linalg.norm(n, axis=1); nu = n / np.maximum(2 * area, 1e-12)[:, None]
    k = 12; r1 = rng.random((len(Fr), k)); r2 = rng.random((len(Fr), k)); s = np.sqrt(r1)
    pts = ((1 - s)[..., None] * A[:, None] + (s * (1 - r2))[..., None] * B[:, None] + (s * r2)[..., None] * C[:, None]).reshape(-1, 3)
    nrm = np.repeat(nu, k, axis=0)
    d, i = cKDTree(pts).query(V); sg = np.sign(np.einsum('ij,ij->i', V - pts[i], nrm[i])); sg[sg == 0] = 1
    return d * sg

head_extra = {}
for part, code in (('Skull', 'B099'), ('Mandible', 'B100')):
    head_extra[code] = (opal_vertex_rgb(part), residual(part, code))
    r = head_extra[code][1]; print(part, 'residual median |d| %.2f p95 %.2f' % (np.median(np.abs(r)), np.percentile(np.abs(r), 95)))

# ---------------------------------------------------------------- per-block geometry
def cell_for(V):
    ext = (V.max(0) - V.min(0)).max()
    return float(np.clip(ext / 38.0, 0.32, 1.5))

DEMO_RIBS = {t: RS['clips'][t]['rib'] for t in ('R04L', 'R14L')}
RIB_SKIP = set(DEMO_RIBS.values())
GEOM = {}; total = 0
for r in BL:
    bid = r['id']; Vs = []; Fs = []; RGB = []; RES = []; off = 0; has_head = False
    for c in r['bones']:
        if c in RIB_SKIP: continue
        V, F = bone_now(c)
        if c in head_extra:
            cell = 0.95 if c == "B099" else 0.85
            ex0, ex1 = head_extra[c]
            Vo = opal({'B099': 'Skull', 'B100': 'Mandible'}[c], OFF)[0]
            if len(Vo) != len(V) or not np.allclose(Vo, V):                 # relieved for the jaw hinge: carry the colours over
                ii = cKDTree(Vo).query(V)[1]; ex0, ex1 = ex0[ii], ex1[ii]
            Vd, Fd, (rgb, res) = cluster(V, F, cell, extras=(ex0, ex1))
            has_head = True
        else:
            Vd, Fd, _ = cluster(V, F, cell_for(V)); rgb = np.full((len(Vd), 3), -1.0); res = np.full((len(Vd), 1), np.nan)
        Vs.append(Vd); Fs.append(Fd + off); off += len(Vd); RGB.append(rgb); RES.append(res)
    if not Vs: continue
    V = np.vstack(Vs); F = np.vstack(Fs); RGB = np.vstack(RGB); RES = np.vstack(RES).ravel()
    extra = {}
    if has_head:
        rgb8 = np.where(RGB < 0, 0, np.clip(RGB, 0, 255)).astype(np.uint8)
        flag = (RGB[:, 0] >= 0).astype(np.uint8)
        res8 = np.where(np.isnan(RES), -128, np.clip(np.round(RES * 40), -127, 127)).astype(np.int8)
        extra = dict(rgb=b64(rgb8), hf=b64(flag), res=b64(res8))
    GEOM[bid] = pack(V, F, extra); total += len(F)
    print('%-4s %6d tris' % (bid, len(F)))

from blocks import RHO_BONE, RHO_SOLID
for r in BL:
    vb = sum(mesh_volume(*bone_now(c)) for c in r['bones'])
    vp = sum(mesh_volume(*(LOCKPARTS[p] if p in LOCKPARTS and p not in NEWPARTS else NEWPARTS[p][0])) for p in r['lock_parts'] if p in LOCKPARTS or p in NEWPARTS)
    r['mass_g'] = round(vb * RHO_BONE + vp * RHO_SOLID, 2)
PART_BLOCK = {}
for r in BL:
    for p in r['lock_parts']: PART_BLOCK[p] = r['id']
    for h in r['hardware']: PART_BLOCK.setdefault(h, r['id'])
RIBS = {}
for t, code in DEMO_RIBS.items():
    V, F = bone_now(code); Vd, Fd, _ = cluster(V, F, 0.3); bid = [r['id'] for r in BL if code in r['bones']][0]
    RIBS[t] = pack(Vd, Fd, dict(blk=bid, code=code)); total += len(Fd)
ATT = {'J0_Tongue': 'A1', 'A1_TMJ_Spacer_R': 'A1', 'J0_Saddle': 'A4', 'J0_RClip': 'J0_RClip',
       'B7_PectoralSling_Yoke_T3': 'B7', 'B8L_Scapula_Sleeve': 'B8L', 'B8R_Scapula_Sleeve': 'B8R',
       'B6_SternalDrop_Root_T5': 'B2', 'B6_Sternum_Sleeve': 'B6', 'C1_PelvicSling_Yoke_L17': 'C1',
       'C4L_Innominate_Sleeve': 'C4L', 'C4R_Innominate_Sleeve': 'C4R'}
PARTS = {}
for p, (V, F) in LOCKPARTS.items():
    if OLDGONE(p): continue
    if p == 'J0_RClip': Vd, Fd = V, F
    elif p.startswith('DISC_'): Vd, Fd, _ = cluster(V, F, 0.25)
    else: Vd, Fd, _ = cluster(V, F, 0.3 if p.startswith('RC_') else 0.34)
    grp = ATT.get(p) or PART_BLOCK[p]; blk = 'A4' if p == 'J0_RClip' else (ATT.get(p) if ATT.get(p) in [r['id'] for r in BL] else PART_BLOCK.get(p, grp))
    kind = 'disc' if p.startswith('DISC_') else 'lock'
    PARTS[p] = pack(Vd, Fd, dict(grp=grp, blk=blk, kind=kind)); total += len(Fd)
for p, ((V, F), blk, kind) in NEWPARTS.items():
    Vd, Fd, _ = cluster(V, F, 0.25 if kind in ('lock', 'rod') else 0.34)
    PARTS[p] = pack(Vd, Fd, dict(grp=blk, blk=blk, kind=kind)); total += len(Fd)
HW_ATT = {'W_PS_L': 'B7', 'W_PS_R': 'B7', 'RC_PS_L': 'RC_PS_L', 'RC_PS_R': 'RC_PS_R', 'W_ST': 'B2', 'RC_ST': 'RC_ST',
          'W_PV_L': 'C1', 'W_PV_R': 'C1', 'RC_PV_L': 'RC_PV_L', 'RC_PV_R': 'RC_PV_R', 'PIN_G_L': 'B8L', 'PIN_G_R': 'B8R',
          'RC_G_L': 'RC_G_L', 'RC_G_R': 'RC_G_R', 'PIN_TMJ_L': 'A1', 'PIN_TMJ_R': 'A1', 'RC_TMJ_L': 'RC_TMJ_L', 'RC_TMJ_R': 'RC_TMJ_R'}
CLIPPARENT = {'RC_PS_L': 'B8L', 'RC_PS_R': 'B8R', 'RC_G_L': 'B9L', 'RC_G_R': 'B9R', 'RC_TMJ_L': 'A2', 'RC_TMJ_R': 'A2', 'RC_ST': 'B6', 'RC_PV_L': 'C4L', 'RC_PV_R': 'C4R'}
for k, h in ([] if True else PL['hardware'].items()):          # no metal in the all-PLA build
    if h['kind'] in ('wire', 'pin'): V, F = cylinder_mesh(h['p0'], h['p1'], h['d'] / 2, 12); kind = h['kind']
    else: V, F = h['mesh']; kind = 'rclip'
    grp = HW_ATT[k]; PARTS[k] = pack(V, F, dict(grp=grp, blk=CLIPPARENT.get(grp, grp), kind=kind)); total += len(F)

BORE_ATT = {'G_L_fixed': 'B8L', 'G_L_moving': 'B9L', 'G_R_fixed': 'B8R', 'G_R_moving': 'B9R', 'TMJ_L_fixed': 'A1', 'TMJ_L_moving': 'A2', 'TMJ_R_fixed': 'A1', 'TMJ_R_moving': 'A2'}
for k, (p0, p1, rr) in ([] if True else PL['bores'].items()):  # nothing to drill
    V, F = cylinder_mesh(p0, p1, rr + 0.05, 10)
    nm = k.replace('BORE_', '').replace('XHOLE_', '')
    att = BORE_ATT.get(nm, {'G_L': 'B9L', 'G_R': 'B9R', 'TMJ_L': 'A2', 'TMJ_R': 'A2'}.get(nm))
    PARTS[k] = pack(V, F, dict(grp=att, blk=att, kind='bore')); total += len(F)

print('total triangles', total)

# R-clip insertion directions (the straight leg enters with its free end first)
def rclip_w(k):
    V, F = PL['hardware'][k]['mesh']
    # straight leg = first ring centres: approximate w by the principal direction of the first 2*8 ring vertices
    ring0 = V[:8].mean(0); ring1 = V[8:16].mean(0); return unit(ring1 - ring0).round(4).tolist()
RCW = {k: rclip_w(k) for k in PL['hardware'] if PL['hardware'][k]['kind'] == 'rclip'}
RCL_LEN = {k: float(np.linalg.norm(PL['hardware'][k]['mesh'][0][8:16].mean(0) - PL['hardware'][k]['mesh'][0][:8].mean(0))) for k in RCW}


# ---------------------------------------------------------------- rib clip, disc and rib-fit summaries
RELIEF_PK = pickle.load(open(SP + 'mount2/relief.pkl', 'rb')) if os.path.exists(SP + 'mount2/relief.pkl') else dict(report={}, dirs={}, bonded=[])
def blk_of(code): return [r['id'] for r in BL if code in r['bones']][0]
RIBMETA = {}
_RP = json.load(open(SP + 'mount2/ribpin/report.json')) if os.path.exists(SP + 'mount2/ribpin/report.json') else {}
_RW = json.load(open(SP + 'mount2/ribpin/walls.json')) if os.path.exists(SP + 'mount2/ribpin/walls.json') else {}
for t, c in RS['clips'].items():
    m = dict(type='pin', rib_no=c['rib_no'], side=c['side'], blk=blk_of(c['rib']), mass_g=c['mass_g'], neck_point=c['neck_point'])
    r = _RP.get(t, {})
    if 'axis' in r:
        w = _RW.get(t, {}); wv = [x.get('p10') for x in (w.get('rib', {}), w.get('vertebra', {})) if x.get('p10') is not None]
        m.update(dir=r['axis'], travel=r['into_rib'] + 0.5, host=r['host'], len=r['pin_length'], gap=r['visible_gap'], slide=r['slide_clear'], wall=min(wv) if wv else None)
    else:
        m.update(type='glued', dir=[0, 0, 0], travel=0.0, note=r.get('error', ''))
    RIBMETA[t] = m
JMETA = dict(collet={k: dict(R=round(v['R'], 2), e=round(v['e'], 2), T=v['T_sag_lat'][0], Tl=v['T_sag_lat'][1], rng=min(v['range']['sag'] + v['range']['lat']),
                             clear=v.get('printed_clear'), path=v.get('path_max'), grip=v['grip_interf'][1], wall=v['wall_b']) for k, v in JC.items() if v['type'] == 'collet'},
             snap={k: dict(R=round(v['R'], 2), T=v['T_sag_lat'][0], wall=min(v['wall_b'], v.get('wall_a', 9))) for k, v in JC.items() if v['type'] == 'snap'},
             keyed={k: round(keyed_params(JOINTS[k]['D'], JOINTS[k]['gap'], JOINTS[k]['depth_b'], JOINTS[k]['face_a'])['w'], 2) for k in KEYED},
             fused=len(SX['plugs']), hangers=HANGERS, ratio=0.36, segs={k: dict(size=v['size_mm'], up=v['up']) for k, v in SEGREP.items()})
FITMETA = {}
CLEARALL = [r['clear_after'] for r in RELIEF_PK['report'].values()]
for code, r in RELIEF_PK['report'].items():
    if not r.get('regions') or r['vol_removed_mm3'] < 0.05: continue
    FITMETA[r['tag']] = dict(ends=[(g['end'], g['obstacles']) for g in r['regions']], vol=round(r['vol_removed_mm3'], 2), frac=round(r['vol_frac'], 4),
                             before=round(r['clear_before'], 2), after=round(r['clear_after'], 2))

# ---------------------------------------------------------------- print bins: every printable part of a block, print orientation
import struct, csv as _csv
from printlayout import part_objects, layout, CREDIT
HWROWS = {r['id']: r for r in _csv.DictReader(open(SP + 'bundles2/stage/Cynthiacetus_1-10_Locks_and_Hardware/Hardware_List.csv'))}
DRROWS = list(_csv.DictReader(open(SP + 'bundles2/stage/Cynthiacetus_1-10_Locks_and_Hardware/Drill_List.csv')))
DRILL_BLK = {'G_L_fixed': 'B8L', 'G_L_moving': 'B9L', 'G_R_fixed': 'B8R', 'G_R_moving': 'B9R', 'TMJ_L_fixed': 'A1', 'TMJ_L_moving': 'A2',
             'TMJ_R_fixed': 'A1', 'TMJ_R_moving': 'A2', 'G_L': 'B9L', 'G_R': 'B9R', 'TMJ_L': 'A2', 'TMJ_R': 'A2'}
def drills_for(r):
    out = []
    for d in DRROWS:
        k = d['id']
        if k.startswith('CORE_'):
            v = k[5:]
            if v in SPC and SPC[v] in r['bones']: out.append(d)
        elif k.startswith('RIBPIN_'):
            if 'PIN_' + k[7:] in r['hardware']: out.append(d)
        else:
            nm = k.replace('BORE_', '').replace('XHOLE_', '')
            if DRILL_BLK.get(nm) == r['id']: out.append(d)
    return out
os.makedirs(SP + 'mount2/viewer/parts', exist_ok=True)
DLMETA = {}
KINDN = {'block': 'print file of the pack', 'bone': 'bone', 'lock': 'lock part', 'disc': 'disc', 'bore': 'negative volume', 'seg': 'segment, print as one', 'rib': 'rib'}
RIBPL = json.load(open(SP + 'mount2/print/ribs.json'))
BLKFILES = {k: [e['file'] for e in v] for k, v in json.load(open(SP + 'mount2/print/blocks.json')).items()}
RIBNAME = {v.split('_')[-1]: k for k, v in [(k, k) for k in RIBPL]}
def read_stl(fn):
    raw = open(fn, 'rb').read(); n = struct.unpack('<I', raw[80:84])[0]
    T = np.frombuffer(raw[84:84 + 50 * n], dtype=[('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])['v'].reshape(-1, 3).astype(float)
    u, inv = np.unique(np.round(T, 4), axis=0, return_inverse=True); return u, inv.reshape(-1, 3)
from rib_plates import flat
from blocks import shelf_pack as _shelf
def spine_entries(r):
    """segment file as printed + the block's loose bones (ribs flat, chevrons) + glued lock parts, packed on extra plates."""
    bid = r['id']; out = []
    if bid == 'A4':
        pl, _ = PB.placed(PB.block_objects(bid))
        return [(nm, V_, F_, {'bone': 'bone', 'lock': 'lock', 'rod': 'lock'}[k_]) for nm, V_, F_, k_, pi_ in pl]
    V, F = read_stl(SP + 'mount2/print/' + SEGREP[bid]['file']); out.append((SEGREP[bid]['file'][:-4], V, F, 'seg'))
    segc = {SPC[v] for v in SEGS[bid]}; loose = []
    for c in r['bones']:
        if c in segc: continue
        Vb, Fb = bone_now(c)
        if c in ribno: R, c0 = flat(Vb); W = (Vb - c0) @ R.T; kind = 'rib'
        else: W = Vb @ best_flat(Vb).T; kind = 'bone'
        loose.append(('%s_%s' % (c, label(c).replace(' ', '_')), W - W.min(0), Fb, kind))
    for p in r['lock_parts']:
        if p in NEWPARTS or OLDGONE(p): continue
        o = [x for x in part_objects(bid) if x['name'] == 'LOCK_' + p]
        if o: Rr = print_orient(o[0]['name'], o[0]['V']); W = o[0]['V'] @ Rr.T; loose.append((o[0]['name'], W - W.min(0), o[0]['F'], 'lock'))
    if loose:
        pos, _ = _shelf([(n_, W_.max(0)[0], W_.max(0)[1]) for n_, W_, F_, k_ in loose], W=244.0, H=244.0, gap=3.0)
        for n_, W_, F_, k_ in loose: pi, x, y = pos[n_]; out.append((n_, W_ + np.array([x + 6, y + 6, 0]), F_, k_))
    return out
from printlayout import print_orient
NOTE_DL = {
  'seg': ['这个段是一个 STL：椎骨、融合盘、吊环相互重叠 0.3 mm，切片时打成一体，不要拆分为对象。v4：没有肋夹和肋头杯，胸椎关节面上只有藏销的盲孔。',
          'This segment is one STL: vertebrae, fusion plugs and eyelets overlap by 0.3 mm and print as one piece; do not split it into objects. v4: no rib clips or head cups; the thoracic facets carry only the blind holes of the hidden rib pins.'],
  'pip': ['一体打印可动段（v3 铰链关节 M01–M24）：每个关节打印时拉开约 2.8 mm，关节内部所有朝下的面都是 45° 斜面，不需要也不会生成支撑。拆外部支撑后沿脊柱方向把每对椎体推到底：枢轴锥面落座、两侧摩擦片压上带面；之后每节矢状面 ±9° 无级定位、靠摩擦保持。切片：0.16 mm 层高，树状支撑“仅在热床上”。',
          'Print-in-place articulated segment (v3 hinge joints M01-M24): every joint prints about 2.8 mm apart; every face inside a joint that looks down is a 45 deg slope, so no support is needed or placed there. After removing the outside supports push each pair of vertebrae together along the spine: the pivot cone seats and both friction pads ride onto their band; each joint then bends +-9 deg sagittally and holds any angle by friction. Slice at 0.16 mm, tree supports on build plate only.']}
PLA_NOTE = {
  'A1': ['v4：左右第一颗上门齿的残桩按各自牙轴补出圆锥牙尖（尖端 R0.5 mm）。v3：两个 Ø5.6 mm 球头（带支架、沿开合轴的短轴）与头骨打成一体；开合轴比原关节中心后移 2.0 mm、下移 1.0 mm，使下颌能从咬合张开到 75°。J0 舌板单独打印后粘上。', 'v4: the blunt stubs of both first upper incisors get conical cusps along their own axes (0.5 mm tip radius). v3: two 5.6 mm balls (on stems and brackets along the opening axis) print with the skull; the opening axis sits 2.0 mm behind and 1.0 mm below the old joint centre, so the jaw opens from occlusion to 75 deg. The J0 tongue prints loose and is glued on.'],
  'A2': ['v4：两侧下颌支上各有一个舌骨支撑销的盲孔。v3：两个球面卡碗与下颌髁打成一体（壁厚 1.5 mm，握紧过盈 0.05 mm；0.03 和 0.08 mm 版本在打印包里）。下颌从前下方按上两个球头“咔”一声，之后在 0–75° 任意张口角靠摩擦停住。下颌前端尖突已按化石轮廓修圆。', 'v4: each ramus has a blind hole for a hyoid strut pin. v3: two spherical cups print with the condyles (1.5 mm wall, 0.05 mm grip; 0.03 and 0.08 mm versions are in the pack). Press the jaw onto both balls from the front and below until it clicks; it then stays at any gape from 0 to 75 deg by friction. The spur at the front of the symphysis is rounded to the fossil outline.'],
  'A3': ['v4：舌骨 5 件保持化石原角度，由下颌带着动：两根 Ø1.5 mm 打印销穿过左右茎突舌骨插进下颌支，四根 Ø1.2 mm 短销把茎突舌骨和甲状舌骨接到基舌骨上（插好后点胶）。茎突舌骨上端分别磨短 0.9 和 2.3 mm，0–75° 张口全程离头骨和寰椎至少 0.35 mm。六根销平放打印在本块里。', 'v4: the five hyoid elements keep their fossil pose and ride on the mandible: a 1.5 mm printed pin runs through each stylohyal into the ramus, and four 1.2 mm pins join stylohyals and thyrohyals to the basihyal (glue once seated). The stylohyal tips are 0.9 and 2.3 mm shorter, so the set clears skull and atlas by at least 0.35 mm from occlusion to 75 deg gape. The six pins print flat on this plate.'],
  'A4': ['v3：寰椎单独打印，两个带倒刺槽的盲孔对准 C2 上的两根开口倒刺销，按上即卡住，用力可拔下。J0 鞍座和 R 形卡扣照旧。', 'v3: the atlas prints on its own; its two blind holes with barb grooves take the two split barbed pegs on C2 and click on; a firm pull takes it off. J0 saddle and R-clip as before.'],
  'B6': ['套筒与最后一节胸骨打成一体；打印吊杆（D 形截面，平放打印）上端卡进 T5 下方的根座（在 B2 段里），下端卡进套筒。', 'The sleeve prints with the last sternebra; the printed drop rod (D-section, printed flat) clicks into the root under T5 (in segment B2) and into the sleeve.'],
  'B7': ['两根打印肩带杆（D 形截面，平放打印）。根部端（75° 倒钩）卡进 T2–T4 下方的轭座（在 B2 段里）后不再取出；尖端（45°）卡进肩胛骨套筒，可拆。', 'Two printed sling rods (D-section, printed flat). The root end (75° barb) clicks into the yoke under T2-T4 (in segment B2) and stays; the tip end (45°) clicks into the scapular sleeve and comes off.'],
  'B8L': ['套筒和关节盂旁的卡销支架都与肩胛骨打成一体。', 'The sleeve and the glenoid peg bracket print with the scapula.'],
  'B8R': ['套筒和关节盂旁的卡销支架都与肩胛骨打成一体（肩胛骨上为套筒孔让开了一个浅窝）。', 'The sleeve and the glenoid peg bracket print with the scapula (a shallow pocket in the scapula keeps the socket clear).'],
  'B9L': ['卡销座与肱骨打成一体；其余前肢骨照旧粘成一体。', 'The peg socket prints with the humerus; the other forelimb bones are glued on as before.'],
  'B9R': ['卡销座与肱骨打成一体；其余前肢骨照旧粘成一体。', 'The peg socket prints with the humerus; the other forelimb bones are glued on as before.'],
  'C4L': ['套筒与髋骨打成一体，附打印吊杆；吊杆根部卡进 L17 下方的骨盆轭（在 C1 段里）。', 'The sleeve prints with the innominate; the printed rod clicks into the pelvic yoke under L17 (in segment C1).'],
  'C4R': ['套筒与髋骨打成一体，附打印吊杆；吊杆根部卡进 L17 下方的骨盆轭（在 C1 段里）。', 'The sleeve prints with the innominate; the printed rod clicks into the pelvic yoke under L17 (in segment C1).']}
for r in BL:
    bid = r['id']; tag = '%s_%s' % (bid, r['en'].split(' (')[0].replace(' + ', '_').replace(' ', '_').replace('–', '-'))
    if bid in SPINE_BLK: entries = spine_entries(r)
    else:                                                        # the print files of the pack, as they are
        entries = []
        for fn_ in BLKFILES.get(bid, []) + (BLKFILES.get('A2_variants', []) if bid == 'A2' else []):
            V_, F_ = read_stl(SP + 'mount2/print/' + fn_); entries.append((fn_[:-4], V_, F_, 'block'))
    lines = ['Cynthiacetus peruvianus, 1:10 mount - block %s: %s' % (bid, r['en']), '%s %s' % (bid, r['zh']), '',
             'Print-ready STL files, millimetres, in print orientation for a 256 x 256 mm Bambu Lab bed (0.4 mm nozzle, PLA).',
             '打印就绪的 STL（毫米），已按打印方向摆在 256 × 256 mm 的 Bambu Lab 打印盘上（0.4 mm 喷嘴，PLA）。', '']
    if bid in SPINE_BLK: lines += [NOTE_DL['seg'][0], NOTE_DL['seg'][1], '']
    if bid in ('B5', 'C1', 'C2'): lines += [NOTE_DL['pip'][0], NOTE_DL['pip'][1], '']
    if bid in PLA_NOTE: lines += PLA_NOTE[bid] + ['']
    lines += ['Parts (%d):' % len(entries)]
    lines += ['  %-58s %7d faces  %s' % (n_ + '.stl', len(F_), KINDN.get(k_, k_)) for n_, V_, F_, k_ in entries]
    hw = [HWROWS[h] for h in r['hardware'] if h in HWROWS and not OLDGONE(h)]
    lines += ['', 'Hardware for this block (cut lengths in mm):' if hw else 'Hardware for this block: none (printed snaps only)']
    lines += ['  %-10s %-40s %6s  %s' % (h['id'], h['material'], h['cut_length_mm'], h['use']) for h in hw]
    dr = [d for d in drills_for(r) if not d['id'].startswith('CORE_') and not d['id'].startswith('RIBPIN_')]
    lines += ['', 'Holes to drill (mm):' if dr else 'Holes to drill: none']
    lines += ['  %-16s dia %-5s length %-6s from %s to %s' % (d['id'], d['diameter_mm'], d['length_mm'], d['from_xyz_mm'], d['to_xyz_mm']) for d in dr]
    lines += ['', 'Full print and assembly notes: README.txt of the print set (release page).', 'Coordinates of holes are in the mount frame (mm, cranial -Y, dorsal +Z, left +X).', '',
              CREDIT.strip(), 'https://github.com/Eliguli712/Antiterrastrae']
    readme = '\n'.join(lines) + '\n'
    import geo_codec as GC                                       # full precision: 0.0001 mm, differences, deflated later
    hdr, body = GC.encode([(n_, V_, F_, dict(n=n_, k=k_, nf=int(len(F_)))) for n_, V_, F_, k_ in entries])
    blob = GC.blob(b'CYN2', dict(v=2, q=GC.QUANT, block=bid, tag=tag, readme=readme, parts=hdr), body)
    open(SP + 'mount2/viewer/parts/%s.bin' % bid, 'wb').write(blob)
    stl_bytes = sum(84 + 50 * len(F_) for _, _, F_, _ in entries)
    DLMETA[bid] = dict(file='parts/%s.bin' % bid, tag=tag, bytes=len(blob), stl_bytes=stl_bytes, parts=[[n_, int(len(F_)), k_] for n_, V_, F_, k_ in entries])
    print('bin %-4s %6.2f MB  %3d parts  (STL %.1f MB)' % (bid, len(blob) / 1e6, len(entries), stl_bytes / 1e6))

RCLEN = RCL_LEN
PLAMETA = {k: dict((kk, INFO_[kk]) for kk in ('F_in', 'F_out', 'strain', 'r', 'length', 'offset', 'tipback') if kk in INFO_) for k, INFO_ in PB.INFO.items() if not k.startswith('TMJ')}
_hp = PB.HJ['params']; _hm = PB.HJ['info']['mech_%.2f' % PB.GRIP]
PLAMETA['hinge'] = dict(pivot=[round(x, 4) for x in _hp['c0']], axis=[round(_hp['sign'] * x, 6) for x in _hp['hinge']], rom=list(_hp['ROM']), rp=_hp['RP'],
                        T=_hm['T'], F_in=_hm['F_in'], F_out=_hm['F_out'], eps_snap=_hm['eps_snap'], eps_seated=_hm['eps_seated'],
                        grav=PB.HJ['info']['gravity']['torque_max_Nmm'], grip=PB.GRIP, snap_dir=[round(x, 4) for x in _hp['snap_dir']])
PLAMETA['walls'] = json.load(open(SP + 'mount2/plocks_walls.json'))
PLAMETA['hinge'].update(rp=PB3.TB['params']['RB'], gape=[0, PB3.TB['params']['GAPE_MAX']], occ=PB3.TB['params']['OCC'], version='v4 ball joints, hyoid on the mandible')
_HJ3 = json.load(open(SP + 'mount2/hjseg/joints.json'))
PLAMETA['spine'] = {v['id']: dict(joint=k, T=v['params']['T'], hold=round(v['params']['T_hold'], 1), rom=[-v.get('rom_neg', 9.0), v.get('rom_pos', 9.0)], squeeze=v['pad_squeeze']) for k, v in _HJ3.items()}
JMETA['pla'] = PLAMETA
meta = dict(clear_all=[round(min(CLEARALL), 2), len(CLEARALL)] if CLEARALL else None, blocks=BL, locks=LK, rclip_w=RCW, rclip_len=RCLEN, head_offset=OFF.tolist(), ribclips=RIBMETA, joints=JMETA, ribfit=FITMETA, dl=DLMETA, demo_ribs=DEMO_RIBS,
            length_mm=float(max(v[0][:, 1].max() for v in M.values()) - min(opal('Skull', OFF)[0][:, 1].min(), 0)))
out = dict(geom=GEOM, parts=PARTS, ribs=RIBS, meta=meta)
if FULL: pickle.dump(EXT, open(SP + 'mount2/viewer_ext.pkl', 'wb'), protocol=4); print('full-precision meshes', len(EXT), sum(len(f) for v, f in EXT.values()), 'triangles')
s = json.dumps(out, separators=(',', ':'))
open(SP + 'mount2/viewer_data.json', 'w').write(s)
print('json %.2f MB' % (len(s) / 1e6))
