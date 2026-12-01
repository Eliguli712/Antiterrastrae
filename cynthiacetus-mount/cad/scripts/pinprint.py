"""print pose of a printed pin: its flat (the largest plane face) on the bed, its axis along x."""
import numpy as np


def lay_flat(V, F):
    N = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); A = np.linalg.norm(N, axis=1); n = N / np.maximum(A[:, None], 1e-12)
    key = np.round(n * 20).astype(int); u, inv = np.unique(key, axis=0, return_inverse=True); area = np.bincount(inv.ravel(), A)
    nf = n[inv.ravel() == np.argmax(area)].mean(0); nf /= np.linalg.norm(nf)                 # outward normal of the flat
    c = V.mean(0); _, _, vt = np.linalg.svd(V - c, full_matrices=False); ax = vt[0] - (vt[0] @ nf) * nf; ax /= np.linalg.norm(ax)
    R = np.array([ax, np.cross(-nf, ax), -nf])                                               # rows: x = axis, z = -flat normal (up)
    W = (V - c) @ R.T; return W - W.min(0)
