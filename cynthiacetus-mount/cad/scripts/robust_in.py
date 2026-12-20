"""inside test that does not use ray parity: nearest surface sample and the outward normal of its triangle
(sign of (p - q) . n). Needs a closed, consistently oriented mesh; exact enough away from sharp edges."""
import numpy as np
from scipy.spatial import cKDTree


def samples_with_normals(V, F, step, lo=None, hi=None):
    if lo is not None:
        T = V[F]; keep = np.all((T.max(1) > lo) & (T.min(1) < hi), axis=1); F = F[keep]
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1) / 2
    n = n / np.maximum(2 * ar[:, None], 1e-15)
    k = np.maximum(1, np.ceil(ar / (step * step) * 2.5)).astype(int); idx = np.repeat(np.arange(len(F)), k)
    rng = np.random.default_rng(0); u = rng.random(len(idx)); v = rng.random(len(idx)); m = u + v > 1; u[m] = 1 - u[m]; v[m] = 1 - v[m]
    P = a[idx] + u[:, None] * (b[idx] - a[idx]) + v[:, None] * (c[idx] - a[idx])
    P = np.vstack([P, a, b, c]); N = np.vstack([n[idx], n, n, n])
    return P, N


class Inside:
    def __init__(self, V, F, step=0.02, lo=None, hi=None):
        self.P, self.N = samples_with_normals(V, F, step, lo, hi); self.t = cKDTree(self.P)

    def sdf(self, Q, k=6):
        d, i = self.t.query(Q, k=k)
        s = np.einsum('ijk,ijk->ij', Q[:, None, :] - self.P[i], self.N[i])
        sg = np.where(np.median(np.sign(s), axis=1) >= 0, 1.0, -1.0)
        return sg * d[:, 0]
