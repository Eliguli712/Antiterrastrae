"""Spine joints M01-M24, all-PLA, print-in-place, no support anywhere inside (every downward face >= 45 deg).

Local joint frame (the caudal vertebra b, mount pose): origin = pivot, y = print 'up' = lateral (hinge axis),
z = spine axis (cranial -> caudal, into b), x = y cross z (dorso-ventral).

knuckle (fused to the cranial vertebra a through a neck across the disc gap), lying inside b's centrum:
  hub     : disc r_h about the pivot; its top and bottom are 45 deg cones (pivot cones)
  arms    : two spring arms either side of the hub, rooted behind it (towards a), free ends level with the pivot,
            each carrying a friction pad; 0.45 mm slits between arms and hub
  every face is the 45 deg 'tent' of the 2D profile above +-h_k, so the knuckle needs no support
cavity in b (the 'U' of the clevis: b's walls above and below the knuckle interlock it):
  the knuckle swept over the push path and the bending range, grown by the print clearance C, roofs filled at 45 deg;
  front half of the hub's cone seat at zero clearance (pivot + push stop); side walls: a ramp and then a band
  (cylinder about the pivot) that squeezes the pads by GRIP in the mount pose and over the whole bending range.
printed : every joint pulled apart by T (pads clear of the band by C); pushing the segment end to end once seats every
          hub in its cone and every pad on its band; from then on the joint bends +-ROM and holds any angle by friction.
"""
import numpy as np
from scipy import ndimage

C = 0.32            # print-in-place clearance (0.4 mm nozzle)
R_H = 1.75          # hub radius
WS = 0.45           # relief slit
TA = 1.2            # spring-arm thickness (>= 1.2: joint parts)
L_A = 4.5           # spring-arm length (root to pad)
TAPER = 1.0         # arms converge by this much (each side) towards the root
PAD = 0.80          # pad bulge
PAD_L = 0.55        # pad half length (along z) at full height; 35 deg lead-in/out
GRIP = 0.15         # pad squeeze on the band (mount pose)
ROM = 9.0           # bending range, deg (sagittal)
CAP = 1.1           # hub cone cut flat this far above h_k (top only: a flat top looks up)
ROOT_L = 1.2        # root block length
NECK_W = 1.3        # neck half width (x)
INTO_A = 3.0        # neck reaches this far into a (1.5 for M01-M13)
E_PLA = 2346.5; MU = 0.30


def params(D, gap, depth_b, grip=GRIP, h_k=None):
    """per-joint sizes. Pivot depth inside b's face so that the whole knuckle sits in b's centrum in the mount pose."""
    if h_k is None: h_k = float(np.clip(0.15 * D, 1.3, 2.0))
    x_ao = R_H + WS + TA                                      # arm outer x at the pivot (3.4)
    z_root = -L_A
    z_p = L_A + ROOT_L + C + 0.25                             # knuckle back end 0.25 mm inside b's face (mount pose)
    r_pad = x_ao + PAD
    r_band = r_pad - grip
    phi_pad = np.degrees(PAD_L / r_pad)                       # pad half angle at full height
    phi_b = ROM + phi_pad + 2.0                               # band half span about +-x
    zb0 = -r_band * np.sin(np.radians(phi_b))                 # band back end (z)
    lead = (r_pad + C - r_band) / np.tan(np.radians(30.0))    # ramp at 30 deg
    T = -(zb0 - lead - PAD_L - 0.15)                          # push travel: printed pad clear of ramp and band
    k = dict(D=D, gap=gap, h_k=h_k, x_ao=x_ao, z_root=z_root, z_p=z_p, r_pad=r_pad, r_band=r_band, phi_pad=phi_pad,
             phi_b=phi_b, zb0=zb0, lead=lead, T=T, grip=grip, z_face=-z_p, z_neck=-(z_p + gap + INTO_A))
    # spring arm: straight cantilever, length L_A, thickness TA, width 2 h_k (tents ignored): pad force, torque
    I = 2 * h_k * TA ** 3 / 12; F = 3 * E_PLA * I * grip / L_A ** 3
    k.update(F_pad=F, T_hold=2 * MU * F * r_band, strain=1.5 * TA * grip / L_A ** 2)
    return k


# ------------------------------------------------------------------ 2D profile (x, z) of the knuckle
def arm_x(z, k):
    """outer / inner x of the right arm (x > 0) at z (root at z_root, free end at +PAD_L)."""
    s = np.clip((z - k['z_root']) / (0.0 - k['z_root']), 0, 1)
    xo = k['x_ao'] - TAPER * (1 - s); return xo, xo - TA


def profile_masks(X, Z, k, pads=True, motion=(0.0, 0.0)):
    """boolean masks of the knuckle profile on 2D grids X, Z, for the knuckle turned by theta (deg) about the pivot
    and shifted by u along z (motion = (theta, u)); u < 0 = pulled towards a."""
    th, u = motion
    c, s = np.cos(np.radians(th)), np.sin(np.radians(th))
    Zs = Z - u
    xl = c * X - s * Zs; zl = s * X + c * Zs                  # knuckle-local coordinates
    hub = np.hypot(xl, zl) <= R_H
    body = (np.abs(xl) <= 0.9) & (zl <= 0) & (zl >= k['z_root'])
    root = (zl >= k['z_root'] - ROOT_L) & (zl <= k['z_root']) & (np.abs(xl) <= arm_x(k['z_root'], k)[0])
    xo, xi = arm_x(zl, k)
    arm = (zl >= k['z_root']) & (zl <= PAD_L + 0.3) & (np.abs(xl) <= xo) & (np.abs(xl) >= xi)
    # round the arm's free end (z > PAD_L): quarter circle
    arm &= ~((zl > PAD_L) & (np.hypot(np.abs(xl) - (xo - TA / 2), zl - PAD_L) > TA / 2 + 0.3))
    neck = (zl <= k['z_root'] - ROOT_L + 0.2) & (zl >= k['z_neck']) & (np.abs(xl) <= NECK_W)
    m = hub | body | root | arm | neck
    if pads:
        xo0, _ = arm_x(np.zeros(1), k)
        bump = np.clip(PAD - np.maximum(np.abs(zl) - PAD_L, 0) * np.tan(np.radians(55.0)), 0, None)   # 35 deg lead
        pad = (np.abs(xl) >= xo - 0.05) & (np.abs(xl) <= xo + bump) & (np.abs(zl) <= PAD_L + PAD / np.tan(np.radians(55.0)))
        m |= pad
    return m


def tent(mask2, h2, h_k, Y, top_cap=None):
    """3D occupancy of the 45 deg tent over a 2D mask: (x, z) inside and |y| - h_k <= depth(x, z).
    mask2: (nx, nz) bool, h2 its spacing; Y: y-coordinates of the 3D grid (ny,). returns (nx, ny, nz)."""
    dep = ndimage.distance_transform_edt(mask2) * h2           # depth inside the profile
    out = (np.abs(Y)[None, :, None] - h_k) <= dep[:, None, :]
    out &= mask2[:, None, :]
    if top_cap is not None: out &= (Y <= h_k + top_cap)[None, :, None]
    return out


def roof_fill(occ, up_axis=1):
    """grow a cavity so every face that looks down is >= 45 deg: going up layer by layer, each layer also holds the
    layer below eroded by one voxel (a converging 45 deg roof)."""
    occ = np.moveaxis(occ, up_axis, 0).copy(); st = ndimage.generate_binary_structure(2, 1)
    for i in range(1, occ.shape[0]):
        if occ[i - 1].any(): occ[i] |= ndimage.binary_erosion(occ[i - 1], st)
    return np.moveaxis(occ, 0, up_axis)


def floor_fill(occ, up_axis=1):
    """the same for a solid: going down, each layer also holds the layer above eroded by one voxel (45 deg underside)."""
    occ = np.moveaxis(occ, up_axis, 0).copy(); st = ndimage.generate_binary_structure(2, 1)
    for i in range(occ.shape[0] - 2, -1, -1):
        if occ[i + 1].any(): occ[i] |= ndimage.binary_erosion(occ[i + 1], st)
    return np.moveaxis(occ, 0, up_axis)


def round_occ(occ, h, r=0.2):
    """0.2 mm fillets: closing then opening with a ball of radius r."""
    n = max(1, int(round(r / h))); b = np.sum(np.mgrid[-n:n + 1, -n:n + 1, -n:n + 1] ** 2, 0) <= n * n
    return ndimage.binary_opening(ndimage.binary_closing(occ, b), b)


def slit_mask(X, Z, k, motion=(0.0, 0.0)):
    """the two relief slits (and the gap in front of them) between hub/body and arms: b must never reach in there."""
    th, u = motion
    c, s = np.cos(np.radians(th)), np.sin(np.radians(th)); Zs = Z - u
    xl = c * X - s * Zs; zl = s * X + c * Zs
    xo, xi = arm_x(zl, k)
    m = (zl >= k['z_root']) & (zl <= PAD_L + 0.3 + TA / 2) & (np.abs(xl) <= xi + 0.01)
    m &= ~((np.hypot(xl, zl) <= R_H) | ((np.abs(xl) <= 0.9) & (zl <= 0)))
    return m
