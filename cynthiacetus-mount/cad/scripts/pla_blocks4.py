"""v4 blocks off the spine: as v3 (pla_blocks3), with the skull's first-incisor cusps, the mandible's two strut holes,
the hyoid in its fossil pose with its holes, and the six printed hyoid pins (block A3, lying on their flats).
python3 pla_blocks4.py -> print/Block_*.stl, print/blocks.json"""
import sys; sys.argv = [sys.argv[0]]
import pla_blocks3 as PB3
from pla_blocks3 import *
from pinprint import lay_flat
import final_meshes as FMX
TITLE.update({'A1': 'Skull_with_jaw_balls_and_I1_cusps', 'A2': 'Mandible_with_ball_cups_and_hyoid_strut_holes_grip0.05', 'A3': 'Hyoid_fossil_pose_with_6_pins'})
_bo = block_objects


def block_objects4(bid):
    from mesh_fix import fix_body
    objs = [(o[0],) + fix_body(o[1], o[2]) + tuple(o[3:]) if o[3] != 'bone' else o for o in _bo(bid)]      # added parts welded and closed
    if bid == 'A3':
        for nm, (V, F) in sorted(FMX.hyoid_parts().items()):
            W = lay_flat(V, F); objs.append((nm, W, F, 'pin', []))
    return objs


if __name__ == '__main__':
    for f in os.listdir(OUTD):
        if f.startswith(('Block_A1_', 'Block_A2_', 'Block_A3_', 'Block_A4_')): os.remove(OUTD + f)
    rep = {}
    for bid in OFFSPINE:
        objs = [o for o in block_objects4(bid) if not o[0].startswith('LOCK_A1_TMJ')]
        pl, n = placed(objs)
        for pi in range(n):
            L = [(V, F) for nm, V, F, k, p in pl if p == pi]
            V, F = merge(L); fn = 'Block_%s_%s%s.stl' % (bid, TITLE[bid], '' if n == 1 else '_plate%d' % (pi + 1))
            open(OUTD + fn, 'wb').write(stl_bytes(V, F))
            rep.setdefault(bid, []).append(dict(file=fn, objects=[nm for nm, V_, F_, k, p in pl if p == pi], size_mm=(V.max(0) - V.min(0)).round(1).tolist()))
            print(bid, fn, rep[bid][-1]['size_mm'], flush=True)
    for gv in (0.03, 0.08):
        for _s in 'LR': PARTS_PLA['TMJ_%s_Cup' % _s] = TB['rings'][(_s, gv)]
        pl, n = placed(block_objects4('A2')); V, F = merge([(V_, F_) for nm, V_, F_, k, p in pl])
        fn = 'Block_A2_Mandible_with_ball_cups_and_hyoid_strut_holes_grip%.2f.stl' % gv; open(OUTD + fn, 'wb').write(stl_bytes(V, F))
        rep.setdefault('A2_variants', []).append(dict(file=fn, grip=gv, size_mm=(V.max(0) - V.min(0)).round(1).tolist())); print('A2 variant', fn, flush=True)
    for _s in 'LR': PARTS_PLA['TMJ_%s_Cup' % _s] = TB['rings'][(_s, GRIP3)]
    json.dump(rep, open(OUTD + 'blocks.json', 'w'), indent=1)
