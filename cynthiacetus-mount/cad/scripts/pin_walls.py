"""bone wall round pin holes: rays square to the pin axis at 24 angles every 0.1 mm along the part of the pin inside a
bone; positions where fewer than 80 % of the rays meet bone (the mouth) are left out."""
import numpy as np
from common import *


def walls(V, F, p0, ax, R, t0, t1, clr=0.08, h=0.03):
    """rays square to the pin axis (24 angles, every 0.1 mm of [t0, t1]); inside test by nearest surface normal (no ray parity)."""
    from robust_in import Inside
    u = unit(np.cross(ax, [0.3, 0.5, 0.8])); v = np.cross(ax, u)
    P = np.array([p0 + t0 * ax, p0 + t1 * ax]); lo = P.min(0) - 3.2; hi = P.max(0) + 3.2
    IN = Inside(V, F, 0.025, lo, hi)
    ts = np.arange(min(t0, t1), max(t0, t1) + 1e-6, 0.1); ths = np.radians(np.arange(0, 360, 15)); rr = np.arange(R + clr + 0.015, R + 3.0, 0.03)
    D = np.cos(ths)[:, None] * u + np.sin(ths)[:, None] * v
    Q = (p0 + ts[:, None, None, None] * ax) + rr[None, None, :, None] * D[None, :, None, :]
    ins = (IN.sdf(Q.reshape(-1, 3)) < 0).reshape(len(ts), len(ths), len(rr))
    res = []
    for i in range(len(ts)):
        ws = []
        for j in range(len(ths)):
            row = ins[i, j]; k0 = int(np.argmax(row))
            if not row.any() or rr[k0] > R + clr + 0.9: ws.append(0.0); continue
            k1 = k0 + int(np.argmin(row[k0:])) if not row[k0:].all() else len(rr) - 1
            ws.append(float(rr[k1] - rr[k0]))
        ws = np.array(ws)
        if (ws > 0).mean() >= 0.8: res.append(ws)
    if not res: return dict(enclosed_steps=0)
    W = np.concatenate(res); return dict(enclosed_steps=len(res), min=round(float(W.min()), 2), p10=round(float(np.percentile(W, 10)), 2), p50=round(float(np.median(W)), 2))


if __name__ == '__main__':
    import sys, json, os
    D = sys.argv[1]; out = {}
    for f in sorted(os.listdir(D)):
        if not (f.startswith('R') and f.endswith('.pkl')): continue
        d = pickle.load(open(D + f, 'rb')); r = d['rep']; p0, p1 = d['p0'], d['p1']; ax = d['axis']; L = float(np.linalg.norm(p1 - p0)); R = r['pin_diameter'] / 2
        Vr, Fr = pickle.load(open(D + 'rib_%s.pkl' % r['rib'], 'rb')); Vv, Fv = pickle.load(open(D + 'vert_%s.pkl' % r['host'], 'rb'))
        wr = walls(Vr, Fr, p0, ax, R, 0.0, r['into_rib'] - 0.6); wv = walls(Vv, Fv, p0, ax, R, L - r['into_vertebra'] + 0.6, L)
        out[r['tag']] = dict(rib=wr, vertebra=wv); print(r['tag'], out[r['tag']], flush=True)
    json.dump(out, open(D + 'walls.json', 'w'), indent=1)
