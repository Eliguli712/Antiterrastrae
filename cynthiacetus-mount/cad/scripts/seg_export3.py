"""v3 print plates for the spine (8 segments). Changes from v2: the 24 joints of B5, C1 and C2 are the hinge-and-pad
joints (hjseg), printed pulled apart by their push travel T; the atlas leaves B1 (it prints in block A4) and B1 carries
the two atlas pegs instead of the link capsules; raised numbers on every vertebra and at every movable joint.
python3 seg_export3.py -> print/<seg>_*.stl, print/segments.json"""
import sys; sys.argv = [sys.argv[0]]
from seg_export import *
import final_meshes as FMX
LBL = pickle.load(open(SP + 'mount2/labels.pkl', 'rb')) if os.path.exists(SP + 'mount2/labels.pkl') else {}
ATL = pickle.load(open(SP + 'mount2/atlas_snap.pkl', 'rb'))
HJ = json.load(open(SP + 'mount2/hjseg/joints.json'))
SEG_TITLE['B1'] = 'Neck_C2-C7_atlas-pegs'


def offsets3(seg):
    vs = SEGS[seg]; off = {vs[0]: np.zeros(3)}
    for a, b in zip(vs[:-1], vs[1:]):
        k = a + '|' + b; T = HJ[k]['params']['T'] if (k in HJ and seg in FMX.SEG_ART) else 0.0
        off[b] = off[a] + (T * np.asarray(J[k]['n']) if T else 0.0)
    return off


def segment_bodies3(seg, pose='printed'):
    off = offsets3(seg) if pose == 'printed' else {v: np.zeros(3) for v in SEGS[seg]}
    out = []
    for v in SEGS[seg]:
        if v == 'C1': continue                                            # the atlas prints with block A4
        V, F = FMX.mesh(SPC[v]); out.append((v, V + off[v], F, 'vertebra'))
        for key, L in LBL.items():
            if L['host'] == SPC[v]: out.append((key, L['V'] + off[v], L['F'], 'number'))
    for k, d in EX['plugs'].items():
        if d['seg'] == seg and not k.startswith('FUSE_C1-C2'): out.append((k, d['mesh'][0], d['mesh'][1], 'plug'))
    for k, d in EX['eyes'].items():
        if d['seg'] == seg: out.append((k, d['mesh'][0] + off[d['vert']], d['mesh'][1], 'eyelet'))
    for k, (V, F) in RS['parts'].items():
        tag = k.split('_')[1]; h = rib_host(tag)
        if h and SEG_OF.get(h) == seg: out.append((k, V, F, 'rib clip' if k.endswith('_Clip') else 'rib head cup'))
    for k, v in YOKES.get(seg, []):
        V, F = PLA['parts'][k]; out.append((k, V + off[v], F, 'sling yoke'))
    if seg == 'B1':
        for sg, (V, F) in ATL['pegs'].items(): out.append(('ATLAS_PEG_%s' % ('L' if int(sg) > 0 else 'R'), V, F, 'atlas peg'))
    return out


if __name__ == '__main__':
    report = {}
    for f in os.listdir(OUTD):
        if f.startswith('B1_Neck_C1-C7'): os.remove(OUTD + f)
    for seg in SEGS:
        B = segment_bodies3(seg)
        R, sh, ext = place(B, SEG_UP[seg])
        V = np.vstack([b[1] @ R.T + sh for b in B]); F = np.vstack([b[2] + sum(len(x[1]) for x in B[:i]) for i, b in enumerate(B)])
        fn = '%s_%s.stl' % (seg, SEG_TITLE[seg]); open(OUTD + fn, 'wb').write(stl_bytes(V, F))
        fits = bool(ext[0] <= BED - 2 * MARGIN and ext[1] <= BED - 2 * MARGIN and ext[2] <= BED)
        report[seg] = dict(file=fn, bodies=len(B), kinds={k: sum(1 for b in B if b[3] == k) for k in set(b[3] for b in B)},
                           size_mm=[round(float(x), 1) for x in ext], fits=fits, tris=int(len(F)), R=R.tolist(), shift=sh.tolist(),
                           up='left side up (lies on its right side)' if SEG_UP[seg][0] > 0.5 else 'dorsal side up',
                           push_mm=round(float(sum(HJ[a + '|' + b]['params']['T'] for a, b in zip(SEGS[seg][:-1], SEGS[seg][1:]) if a + '|' + b in HJ)), 1) if seg in FMX.SEG_ART else 0.0)
        print(seg, fn, report[seg]['size_mm'], 'fits' if fits else 'DOES NOT FIT', report[seg]['kinds'], flush=True)
    json.dump(report, open(OUTD + 'segments.json', 'w'), indent=1)
