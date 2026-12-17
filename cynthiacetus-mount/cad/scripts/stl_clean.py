"""Last step before release: the print files as they will be read (32-bit floats) are welded, faces that collapse to a
line or a point at that precision are dropped (their edges pair up among themselves, so the bodies stay closed), and the
files are written again; pairs of coincident faces of opposite orientation (walls of no thickness) are removed and a
repeated face is kept once. Reports open or doubled edges before and after.
python3 stl_clean.py [files] -> rewrites print/*.stl; stl_clean.json"""
import sys
args = sys.argv[1:]; sys.argv = [sys.argv[0]]
import numpy as np, struct, glob, os, json
SP = './work/'


def read(fn):
    b = open(fn, 'rb').read(); n = struct.unpack('<I', b[80:84])[0]
    a = np.frombuffer(b[84:84 + n * 50], dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')]))
    T = a['v'].reshape(-1, 3); V, inv = np.unique(T, axis=0, return_inverse=True); return b[:80], V, inv.reshape(-1, 3)


def edges_bad(V, F):
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = E[E[:, 0] != E[:, 1]]
    k = E[:, 0].astype(np.int64) * len(V) + E[:, 1]; rk = E[:, 1].astype(np.int64) * len(V) + E[:, 0]
    _, c = np.unique(k, return_counts=True)
    return int((~np.isin(k, rk)).sum()), int((c > 1).sum())


def write(fn, head, V, F):
    V = V.astype(np.float32); T = V[F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-30)
    rec = np.zeros(len(F), dtype=np.dtype([('n', '<f4', 3), ('v', '<f4', (3, 3)), ('a', '<u2')])); rec['n'] = n; rec['v'] = T
    open(fn, 'wb').write(head + struct.pack('<I', len(F)) + rec.tobytes())


if __name__ == '__main__':
    files = args or sorted(glob.glob(SP + 'mount2/print/*.stl')); out = {}
    for fn in files:
        head, V, F = read(fn); before = edges_bad(V, F)
        deg = (F[:, 0] == F[:, 1]) | (F[:, 1] == F[:, 2]) | (F[:, 0] == F[:, 2])
        F2 = F[~deg]
        # coincident faces: a pair with opposite orientation is a wall of no thickness (both go), a repeated face goes once
        srt = np.sort(F2, 1); _, inv, cnt = np.unique(srt, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1)
        keep = np.ones(len(F2), bool); nfin = 0
        for g in np.nonzero(cnt > 1)[0]:
            ii = np.nonzero(inv == g)[0]; ref = F2[ii[0]]; rots = [tuple(np.roll(ref, j)) for j in range(3)]
            same = [i for i in ii if tuple(F2[i]) in rots]; opp = [i for i in ii if tuple(F2[i]) not in rots]
            m = min(len(same), len(opp)); drop = same[:m] + opp[:m]; nfin += m
            rest = [i for i in ii if i not in drop]; drop += rest[1:]
            keep[drop] = False
        F2 = F2[keep]; after = edges_bad(V, F2)
        if (~keep).any() or deg.any(): write(fn, head, V, F2)
        out[os.path.basename(fn)] = dict(tris=int(len(F)), dropped=int(deg.sum()), fins=int(nfin), repeated=int((~keep).sum() - 2 * nfin), open_before=before[0], doubled_before=before[1], open_after=after[0], doubled_after=after[1])
        print(os.path.basename(fn), out[os.path.basename(fn)], flush=True)
    json.dump(out, open(SP + 'mount2/stl_clean.json', 'w'), indent=0)
