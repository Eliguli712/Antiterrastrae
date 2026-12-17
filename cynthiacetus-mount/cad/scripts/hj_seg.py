"""All 24 articulated spine joints (M01-M24) in segment order; snap junction edits re-applied first.
python3 hj_seg.py [seg ...]  -> hjseg/<vertebra>.pkl, hjseg/joints.json"""
import sys
from hj_build import *
import pip_build as pb
SEG_ART = ['B5', 'C1', 'C2']
segs = [a for a in sys.argv[1:] if a in SEG_ART] or SEG_ART
MJ = [k for s in SEG_ART for k in ['%s|%s' % (a, b) for a, b in zip(SEGS[s][:-1], SEGS[s][1:])]]
MID = {k: 'M%02d' % (i + 1) for i, k in enumerate(MJ)}
INFO = OUT + 'joints.json'
info = json.load(open(INFO)) if os.path.exists(INFO) else {}


def base_mesh(v):
    V, F = bone_mesh(SPC[v]); i = ORDER.index(v)
    kp = ORDER[i - 1] + '|' + v if i else None; kn = v + '|' + ORDER[i + 1] if i + 1 < len(ORDER) else None
    if kp in J and pb.jtype(kp) == 'snap': V, F, _ = pb.with_retries(pb.edit_joint_b, V, F, kp, 'snap')
    if kn in J and pb.jtype(kn) == 'snap': V, F, _ = pb.with_retries(pb.edit_joint_a, V, F, kn, 'snap')
    return V, F


if __name__ == '__main__':
    for s in segs:
        for v in SEGS[s]:
            if not os.path.exists(OUT + v + '.pkl'):
                pickle.dump(dict(mesh=base_mesh(v), stage='base'), open(OUT + v + '.pkl', 'wb')); print('base', v, flush=True)
        for a, b in zip(SEGS[s][:-1], SEGS[s][1:]):
            k = a + '|' + b
            if k in info: continue
            r = build_joint(k)
            pickle.dump(dict(mesh=r['a'], stage='after ' + k), open(OUT + a + '.pkl', 'wb'))
            pickle.dump(dict(mesh=r['b'], stage='after ' + k), open(OUT + b + '.pkl', 'wb'))
            r['info']['id'] = MID[k]; r['info']['frame'] = [np.asarray(r['frame'][0]).tolist(), np.asarray(r['frame'][1]).tolist()]
            info[k] = r['info']; json.dump(info, open(INFO, 'w'), indent=0)
            print(MID[k], k, 'done', flush=True)
