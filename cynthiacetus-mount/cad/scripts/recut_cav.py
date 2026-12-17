"""Re-cut the exact joint cavity (with its 0.2 mm fillet) into the caudal vertebra of the joints whose final meshes failed
the printed-pose check: a skin of bone left across the cavity mouth by the v3 remesh of the neighbouring joint.
The rest of the vertebra stays as it is (local zip). Writes back into thick2/<code>.pkl and re-checks the joint.
python3 recut_cav.py M10 M13 ... (or joint keys)"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from verify_joints import *
from pip_edit import edit2
from blocks import SPC
from hj_build import check, rom_check
import final_meshes as FMX
ID = {v['id']: k for k, v in HJ.items()}
out = {}
for key in args:
    k = ID.get(key, key); v = HJ[k]; kk = dict(v['params']); fr = Fr(*v['frame']); a, b = k.split('|')
    g, ax = grids(kk); K, cav, X, Z = fields(kk, ax)
    code = SPC[b]; Vb, Fb = FMX.mesh(code)
    if os.environ.get('MOUTH'):                                    # widen the cavity mouth by MOUTH mm (towards the face of b)
        nv = max(1, int(round(float(os.environ['MOUTH']) / H))); cav = cav | (ndimage.binary_dilation(cav, iterations=nv) & (ax[2] < kk['z_face'] + 1.5)[None, None, :])
    B0 = occupancy_vote(fr.loc(Vb), Fb, g); Bn = B0 & ~cav
    nearc = ndimage.distance_transform_edt(~cav) * H < 0.6
    nb = max(1, int(round(0.2 / H))); ball = np.sum(np.mgrid[-nb:nb + 1, -nb:nb + 1, -nb:nb + 1] ** 2, 0) <= nb * nb
    Bn = np.where(nearc, ndimage.binary_opening(Bn, ball), Bn) & ~cav
    SB = sdf_from_occ(Bn, H); SC = sdf_from_occ(cav, H)
    lo, hi = g.lo + 0.35, g.lo + (g.n - 1) * H - 0.35; info = None
    for grow in (0.5, 0.8, 0.3, 1.1):
        try:
            Vb2, Fb2, info = edit2(Vb, Fb, fr, lambda Q, grow=grow: g.lookup(SC, Q) - grow, lambda Q, S: g.lookup(SB, Q), lo, hi, h=H, steps=8, dr=0.1, label=k + ' recut', ptol=0.35)
            break
        except RuntimeError as ex: print(k, 'grow', grow, str(ex)[:100], flush=True)
    if info is None: out[k] = dict(error='no zip'); continue
    Va, Fa = FMX.mesh(SPC[a]); Bf = occupancy_vote(fr.loc(Vb2), Fb2, g)
    r = check(k, kk, fr, g, Va, Fa, Vb2, Fb2, sdf_from_occ(Bf, H), sdf_from_occ(K, H), SC); r.update(rom_check(kk, fr, Va, Fa, Vb2, Fb2))
    f = SP + 'mount2/thick2/%s.pkl' % code; d = pickle.load(open(f, 'rb')) if os.path.exists(f) else dict(rep=dict(code=code))
    d['mesh'] = (Vb2, Fb2); d['rep']['changed'] = True; d['rep'].setdefault('recut', []).append(k)
    pickle.dump(d, open(f, 'wb'))
    out[k] = dict(id=v['id'], vertebra=b, vol_change=round(mesh_volume(Vb2, Fb2) - mesh_volume(Vb, Fb), 3), **{q: r[q] for q in ('printed_clear', 'bend_core_clear', 'pad_squeeze', 'rom_pos', 'rom_neg')})
    print(json.dumps(out[k]), flush=True)
fn = SP + 'mount2/recut_cav.json'; prev = json.load(open(fn)) if os.path.exists(fn) else {}; prev.update(out); json.dump(prev, open(fn, 'w'), indent=1)
