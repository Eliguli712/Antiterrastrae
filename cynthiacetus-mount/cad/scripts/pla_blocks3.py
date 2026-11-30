"""v3 blocks off the spine. Changes from v2: jaw = two ball joints (balls on the skull, spherical cups on the condyles,
grips 0.03 / 0.05 / 0.08), hyoid swung clear of the 75 deg gape, mandible tip and I1 cusps, atlas (with its two peg
holes) in block A4, minimum thickness on every bone, raised numbers.
python3 pla_blocks3.py -> print/Block_*.stl, print/blocks.json"""
import sys; sys.argv = [sys.argv[0]]
import pla_blocks as PB
from pla_blocks import *
import final_meshes as FMX
LBL = pickle.load(open(SP + 'mount2/labels.pkl', 'rb')) if os.path.exists(SP + 'mount2/labels.pkl') else {}
TB = pickle.load(open(SP + 'mount2/tmj_ball.pkl', 'rb')); GRIP3 = 0.05
for k in [k for k in PARTS_PLA if k.startswith('TMJ_')]: del PARTS_PLA[k]
PARTS_PLA.update(TB['parts'])
for _s in 'LR': PARTS_PLA['TMJ_%s_Cup' % _s] = TB['rings'][(_s, GRIP3)]
FUSED['B099'] = ['TMJ_L_Ball', 'TMJ_R_Ball']; FUSED['B100'] = ['TMJ_L_Cup', 'TMJ_R_Cup']
TITLE.update({'A1': 'Skull_with_jaw_balls', 'A2': 'Mandible_with_ball_cups_grip0.05', 'A4': 'Atlas_with_peg_holes_J0_saddle_and_clip'})


def bone_pla3(c):
    V, F = FMX.mesh(c)
    L = [(d['V'], d['F']) for d in LBL.values() if d['host'] == c]
    return merge([(V, F)] + L) if L else (V, F)


PB.bone_pla = bone_pla3
PB.HJ = dict(params=dict(TB['params'], RP=TB['params']['RB']), info=TB['info'])


if __name__ == '__main__':
    for f in os.listdir(OUTD):
        if f.startswith(('Block_A1_', 'Block_A2_', 'Block_A4_')): os.remove(OUTD + f)
    rep = {}
    for bid in OFFSPINE:
        objs = block_objects(bid)
        objs = [o for o in objs if not o[0].startswith('LOCK_A1_TMJ')]
        pl, n = placed(objs)
        for pi in range(n):
            L = [(V, F) for nm, V, F, k, p in pl if p == pi]
            V, F = merge(L); fn = 'Block_%s_%s%s.stl' % (bid, TITLE[bid], '' if n == 1 else '_plate%d' % (pi + 1))
            open(OUTD + fn, 'wb').write(stl_bytes(V, F))
            rep.setdefault(bid, []).append(dict(file=fn, objects=[nm for nm, V_, F_, k, p in pl if p == pi], size_mm=(V.max(0) - V.min(0)).round(1).tolist()))
            print(bid, fn, rep[bid][-1]['size_mm'], flush=True)
    for gv in (0.03, 0.08):
        for _s in 'LR': PARTS_PLA['TMJ_%s_Cup' % _s] = TB['rings'][(_s, gv)]
        pl, n = placed(block_objects('A2')); V, F = merge([(V_, F_) for nm, V_, F_, k, p in pl])
        fn = 'Block_A2_Mandible_with_ball_cups_grip%.2f.stl' % gv; open(OUTD + fn, 'wb').write(stl_bytes(V, F))
        rep.setdefault('A2_variants', []).append(dict(file=fn, grip=gv, size_mm=(V.max(0) - V.min(0)).round(1).tolist())); print('A2 variant', fn, flush=True)
    for _s in 'LR': PARTS_PLA['TMJ_%s_Cup' % _s] = TB['rings'][(_s, GRIP3)]
    json.dump(rep, open(OUTD + 'blocks.json', 'w'), indent=1)
