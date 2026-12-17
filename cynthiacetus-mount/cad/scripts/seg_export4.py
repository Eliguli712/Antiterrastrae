"""v4 print plates for the spine (8 segments): as v3, but the ribs no longer have printed clips or head cups (they sit on
their natural facets on hidden pins, see rib_dowel.py); vertebrae carry the pin holes and the smooth thickness pass.
python3 seg_export4.py -> print/<seg>_*.stl, print/segments.json"""
import sys; sys.argv = [sys.argv[0]]
import seg_export3 as S3
from seg_export3 import *
_orig = S3.segment_bodies3


def segment_bodies4(seg, pose='printed'):
    from mesh_fix import fix_body
    return [b if b[3] in ('vertebra', 'number') else (b[0],) + fix_body(b[1], b[2]) + (b[3],) for b in _orig(seg, pose) if b[3] not in ('rib clip', 'rib head cup')]


S3.segment_bodies3 = segment_bodies4
if __name__ == '__main__':
    report = {}
    for seg in SEGS:
        B = segment_bodies4(seg)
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
