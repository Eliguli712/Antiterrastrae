"""Where a rib sits on its pin, the swellings round the two blind holes (on the rib end and on the vertebral facet) can
meet in the gap between them. Both are trimmed back to a plane square to the pin, CLR/2 either side of the middle of
the gap, inside a cylinder of radius RC round the pin: the vertices beyond the plane move along the pin onto it (edges
there split first), the hole walls stay as they are. Then inverted pockets are relaxed and the contact is measured
again with the exact test.
python3 collar_trim.py RIB ... -> meshes saved like relieve.save(); collar_trim.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
from common import *
import final_meshes as FMX
import thick2 as T2
import json, os, glob, time
CLR, RC = 0.10, 2.4


def trim(code, p0, u, t_plane, side, R):
    """side +1: the part lies at t < t_plane (rib); -1: at t > t_plane (vertebra)."""
    V, F = FMX.mesh(code); V0n = len(V)
    def beyond(V):
        d = V - p0; t = d @ u; r = np.linalg.norm(d - t[:, None] * u, axis=1)
        return ((t - t_plane) * side > -0.15) & (r < RC + 0.3), t, r
    for _ in range(4):
        b, t, r = beyond(V); V, F, ns = T2.split_long(V, F, b, 0.15)
        if ns == 0: break
    b, t, r = beyond(V)
    mv = ((t - t_plane) * side > 0) & (r < RC) & (r > R + 0.10)                      # hole wall (R + 0.08) stays
    V2 = V.copy(); V2[mv] -= ((t[mv] - t_plane))[:, None] * u
    # blend the rim of the trimmed patch over 0.3 mm of radius so no step forms at RC
    rim = ((t - t_plane) * side > 0) & (r >= RC) & (r < RC + 0.3)
    w = 1 - (r[rim] - RC) / 0.3; V2[rim] -= (w * (t[rim] - t_plane))[:, None] * u
    return V2, F, int(mv.sum() + rim.sum())


if __name__ == '__main__':
    from untangle import untangle, save
    from pocket_where import reach
    from contacts_exact import clearance, jobs_all
    J = {a: (k, o, ax, tr) for k, a, o, ax, tr in jobs_all()}
    pins = {}
    for f in glob.glob(SP + 'mount2/ribpin/R*.pkl'):
        d = pickle.load(open(f, 'rb')); pins[d['rep']['rib']] = d
    out = json.load(open(SP + 'mount2/collar_trim.json')) if os.path.exists(SP + 'mount2/collar_trim.json') else {}
    for rib in args:
        k, obst, ax, tr = J[rib]; d = pins[rib]; rep = d['rep']
        p0, p1 = np.asarray(d['p0'], float), np.asarray(d['p1'], float); u = unit(p1 - p0); L = float(np.linalg.norm(p1 - p0)); R = rep['pin_diameter'] / 2
        t_r, t_v = rep['into_rib'], L - rep['into_vertebra']; tm = 0.5 * (t_r + t_v)
        host = FMX.SPC[rep['host']]
        before = clearance(rib, obst, ax, tr)['clear']
        res = dict(rib=rib, host=host, gap=round(t_v - t_r, 2), before=before)
        for code, side, tp in ((rib, 1, tm - CLR / 2), (host, -1, tm + CLR / 2)):
            V2, F2, n = trim(code, p0, u, tp, side, R)
            V3, ur = untangle(code, V2, F2); rr = reach(V3, F2)
            res[code] = dict(moved=n, untangle={q: ur[q] for q in ('bad_before', 'bad_after', 'max_move')}, pocket_reach=round(rr, 3),
                             removed_mm3=round(float(mesh_volume(*FMX.mesh(code)) - mesh_volume(V3, F2)), 3))
            if rr <= 0.05: save(code, V3, F2, 'collar trimmed at the %s pin' % rep['tag']); res[code]['saved'] = True
            else: res[code]['kept_old'] = 'pockets'
        res['after'] = clearance(rib, obst, ax, tr)['clear']
        out[k] = res; json.dump(out, open(SP + 'mount2/collar_trim.json', 'w'), indent=0); print(k, json.dumps(res), flush=True)
