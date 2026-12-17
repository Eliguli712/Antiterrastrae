"""Re-check the 24 spine joints M01-M24 on the FINAL meshes (after the smooth thickness pass, numbers etc.):
printed clearance (as printed, pulled apart by T), bending clearance of the cores, pad squeeze over the range,
downward-facing faces inside the joint, bending range of the whole vertebrae, and the wall of b round the cavity.
python3 verify_joints.py -> joints_v4_check.json  (ONLY=M10,M13 OUT=x.json for a subset)"""
import sys; sys.argv = [sys.argv[0]]
from common import *
import hj_build as HB
from hj_build import grids, fields, check, rom_check
import final_meshes as FMX
from blocks import SPC
from scipy import ndimage
import json, os, gc
H = HB.H
HJ = json.load(open(SP + 'mount2/hjseg/joints.json'))


class Fr:
    def __init__(self, O, M): self.O = np.asarray(O, float); self.M = np.asarray(M, float)
    def loc(self, P): return (np.asarray(P) - self.O) @ self.M
    def glob(self, Q): return np.asarray(Q) @ self.M.T + self.O


if __name__ == '__main__':
    out = {}; ONLY = [x for x in os.environ.get('ONLY', '').split(',') if x]; OUT = os.environ.get('OUT', 'joints_v4_check.json')
    for k in sorted(HJ, key=lambda k: FMX.MJ.get(k, k)):
        if ONLY and FMX.MJ.get(k) not in ONLY: continue
        v = HJ[k]; kk = dict(v['params']); fr = Fr(*v['frame']); a, b = k.split('|')
        g, ax = grids(kk); K, cav, X, Z = fields(kk, ax)
        Va, Fa = FMX.mesh(SPC[a]); Vb, Fb = FMX.mesh(SPC[b])
        Bf = occupancy_vote(fr.loc(Vb), Fb, g)
        SB = sdf_from_occ(Bf, H); SK = sdf_from_occ(K, H); SC = sdf_from_occ(cav, H)
        r = check(k, kk, fr, g, Va, Fa, Vb, Fb, SB, SK, SC); r.update(rom_check(kk, fr, Va, Fa, Vb, Fb))
        wall = ndimage.distance_transform_edt(Bf | cav) * H
        cs = cav & ~ndimage.binary_erosion(cav) & (ax[2] > kk['z_face'] + 1.0)[None, None, :]
        from blocks import bone_mesh
        B0 = occupancy_vote(fr.loc(bone_mesh(SPC[b])[0]), bone_mesh(SPC[b])[1], g)               # where b was bone before the joint (as in hj_build)
        w = wall[cs & B0]
        r['wall_p05'] = round(float(np.percentile(w, 5)), 2) if len(w) else None
        r['wall_p05_v3'] = v.get('wall_min_p05')
        r['id'] = FMX.MJ.get(k); out[k] = r
        print(r['id'], k, {q: r[q] for q in ('printed_clear', 'bend_core_clear', 'pad_squeeze', 'rom_pos', 'rom_neg', 'wall_p05', 'overhang_mm2_a', 'overhang_mm2_b')}, flush=True)
        del SB, SK, SC, Bf, K, cav; gc.collect()
    json.dump(out, open(SP + 'mount2/' + OUT, 'w'), indent=1)
