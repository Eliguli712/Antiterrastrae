#!/usr/bin/env python3
"""Reproject Green et al. (2020), Figure 1, into display textures (CC BY 4.0).

Use "pdfimages -f 2 -l 2 -png green2020.pdf green-tide" on the publisher PDF.
Pass green-tide-000.png as the input to this script. Requires NumPy, SciPy
and Pillow. The PNGs represent figure colors and carry its plate geometry.
They do not contain the numerical tidal harmonics or their phases.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.optimize import least_squares


WIDTH, HEIGHT = 720, 360
LAND = [163, 152, 117]
# Approximate ellipse centers and radii in the image on page 2. The order of
# the maps is identical to Fig. 1, which labels their ages outside the rasters.
PANELS = {
    680: (1085, 101, 200, 100), 660: (201, 337, 200, 100),
    655: (636, 336, 200, 100), 650: (1083, 336, 200, 100),
    635: (203, 573, 200, 100), 630: (636, 573, 200, 100),
    600: (1085, 574, 200, 100),
}


def fit_ellipse(rgb, guess):
    """Fit the frame's black border, robust to the 630 Ma site arrow."""
    cx, cy, rx, ry = guess
    start = max(0, cx - rx - 5)
    stop = min(rgb.shape[1], cx + rx + 6)
    samples = []
    for y in range(cy - ry + 10, cy + ry - 9):
        edge = rx * np.sqrt(max(0, 1 - ((y - cy) / ry) ** 2))
        black = np.flatnonzero(rgb[y, start:stop].max(axis=1) < 45) + start
        left = black[np.abs(black - (cx - edge)) < 12]
        right = black[np.abs(black - (cx + edge)) < 12]
        if left.size:
            samples.append((left[0], y))
        if right.size:
            samples.append((right[-1], y))
    x, y = np.array(samples).T

    def residual(parameters):
        center_x, center_y, radius_x, radius_y = parameters
        return np.hypot((x - center_x) / radius_x, (y - center_y) / radius_y) - 1

    result = least_squares(residual, guess, loss="huber", f_scale=0.008)
    if not result.success or np.quantile(np.abs(result.fun), 0.90) > 0.006:
        raise ValueError(f"Could not register frame near {guess}")
    return result.x


def mollweide_grid():
    """Normalized figure-plane coordinates of the output texel centers."""
    lon = ((np.arange(WIDTH) + 0.5) / WIDTH * 2 - 1)[None, :]
    lat = (0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT) * np.pi
    theta = lat.copy()
    target = np.pi * np.sin(lat)
    for _ in range(24):
        theta -= (2 * theta + np.sin(2 * theta) - target) / (2 + 2 * np.cos(2 * theta))
    return lon * np.cos(theta[:, None]), np.sin(theta)


def adapt_panel(rgb, ellipse, grid):
    cx, cy, rx, ry = ellipse
    left, top = max(0, int(cx - rx - 1)), max(0, int(cy - ry - 1))
    right, bottom = int(cx + rx + 2), int(cy + ry + 2)
    panel = rgb[top:bottom, left:right]
    yy, xx = np.ogrid[top:top + panel.shape[0], left:left + panel.shape[1]]
    # Omit the outside white page, which otherwise resembles continental land.
    in_frame = np.hypot((xx - cx) / rx, (yy - cy) / ry) < 0.995
    highest, lowest = panel.max(axis=2), panel.min(axis=2)
    marine = in_frame & (highest - lowest >= 23) & (highest >= 36)
    continent = in_frame & (highest - lowest < 23) & (lowest >= 206)
    distances, nearest = distance_transform_edt(~(marine | continent), return_indices=True)
    iy, ix = nearest
    # Use nearest classified pixels to clean neutral ink within two source pixels.
    # Larger obscured areas, such as the author's 630 Ma arrow, retain a mask.
    colors = np.where(continent[..., None], LAND, panel)[iy, ix].astype(np.uint8)
    alpha = np.where(distances <= 2.0, 255, 0).astype(np.uint8)
    u, v = grid
    x = np.rint(cx + u * rx).astype(int) - left
    y = np.rint(cy - v * ry).astype(int) - top
    x = np.clip(x, 0, panel.shape[1] - 1)
    y = np.clip(y, 0, panel.shape[0] - 1)
    sampled_alpha = alpha[y[:, None], x]
    # Beyond 82°, the ellipse rim and neighboring raster rows collapse into a
    # few pixels. Leaving those caps blank avoids turning page white into land.
    latitude = (0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT) * 180
    sampled_alpha[np.abs(latitude) >= 82] = 0
    return np.dstack((colors[y[:, None], x], sampled_alpha))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="RGB PNG extracted by pdfimages")
    default = Path("CetaceanPhylogeny/data/paleomap/precambrian-tides")
    parser.add_argument("output", type=Path, default=default, nargs="?")
    args = parser.parse_args()
    rgb = np.asarray(Image.open(args.input).convert("RGB"), dtype=np.int16)
    if rgb.shape != (742, 1286, 3):
        raise ValueError("Expected the 1286×742 pixel image from page 2")
    args.output.mkdir(parents=True, exist_ok=True)
    grid = mollweide_grid()
    weights = np.cos((0.5 - (np.arange(HEIGHT) + 0.5) / HEIGHT) * np.pi)
    slices = []
    for age, guess in sorted(PANELS.items()):
        ellipse = fit_ellipse(rgb, guess)
        array = adapt_panel(rgb, ellipse, grid)
        path = args.output / f"{age}ma.png"
        Image.fromarray(array).save(path, optimize=True)
        missing = array[..., 3] == 0
        slices.append({
            "ageMa": age,
            "path": path.name,
            "sourceEllipsePx": np.round(ellipse, 4).tolist(),
            "noDataTexels": int(missing.sum()),
            "noDataSphericalFraction": round(float(np.average(missing.mean(axis=1), weights=weights)), 6),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        })
    manifest = {
        "title": "Green et al. (2020), Figure 1 · displayed M₂ tidal amplitude",
        "type": "figure-derived-colors",
        "license": "https://creativecommons.org/licenses/by/4.0/",
        "paper": "https://doi.org/10.1038/s41467-020-20008-3",
        "figure": "https://www.nature.com/articles/s41467-020-20008-3/figures/1",
        "citation": "J. A. M. Green, H. S. Davies, J. C. Duarte, J. R. Creveling and C. Scotese (2020), Nature Communications 11, 6227, Fig. 1",
        "adaptation": "Mollweide panels fitted and reprojected to equirectangular textures using nearest-neighbor sampling. White land recolored. Neutral graticule, border and arrow ink is cleaned within two source pixels. Unclassified areas and the compressed polar caps beyond 82° have no data.",
        "frame": "Native Green–Scotese display frame. The unnumbered source graticule is centered at 0° display longitude. The figure is not registered to Merdith.",
        "field": "Lunar semidiurnal tide amplitude (M₂) shown in the colors published in Figure 1. Colors saturate at 1.5 m. No numerical lookup or harmonic phase.",
        "displayRangeM": [0, 1.5],
        "colors": {"land": LAND, "noDataAlpha": 0, "aboveDisplayRange": "#747d2d",
                   "bar": ["#19337c", "#8f548c", "#f4854b", "#edff5d"]},
        "grid": {"projection": "equirectangular", "width": WIDTH, "height": HEIGHT, "longitudeStart": -179.75, "latitudeStart": 89.75, "longitudeStep": 0.5, "latitudeStep": -0.5},
        "slices": slices,
    }
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
