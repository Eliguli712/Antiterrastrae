"""Project ungraded Figure 1(b) colours onto the +Y native display face."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import binary_closing, binary_erosion, binary_fill_holes, distance_transform_edt, gaussian_filter


SHAPE = (832, 576)
ORIGIN_XZ = np.array([-36., -52.])
STEP = .125
DISPLAY_ORIGIN_Z = 136.73910524340096
# [native front display column, row, photograph column, row]
ANCHORS = np.array([
 # Apex, visible shoulders, lateral outlines and two lobe/central notch landmarks.
 [340,17,450,24],[224,91,376,74],[183,161,314,140],[175,198,270,265],
 [137,248,237,364],[97,326,211,415],[66,395,181,508],[55,457,172,605],
 [48,492,153,670],[29,521,142,758],[16,575,101,879],[26,657,75,970],
 [42,709,163,1083],[112,679,314,1053],[172,663,427,1000],[229,650,539,967],
 [288,664,610,983],[351,702,693,1035],[388,752,755,1080],[460,816,854,1105],
 [516,736,927,1081],[541,652,960,1000],[559,608,956,893],
 [536,552,912,788],[525,507,863,687],[511,452,831,600],[492,367,778,468],
 [484,267,734,365],[455,153,671,218],[423,89,600,124],[394,40,514,35],
 # Paper colour break crest and nearby texture anchors.
 [315,389,504,504],[206,415,316,612],[431,430,721,583]
], dtype=float)


def native_depth(vertex_path, affine):
    vertices = np.memmap(vertex_path, dtype='<f8', mode='r', shape=(37_951_699, 3))
    rotation = np.asarray(affine['display_affine_R'])
    offset = np.asarray(affine['display_affine_T']) - [0., 0., DISPLAY_ORIGIN_Z]
    height, width = SHAPE
    depth = np.full(height * width, -np.inf, dtype=np.float32)
    for start in range(0, len(vertices), 1_000_000):
        xyz = vertices[start:start + 1_000_000] @ rotation.T + offset
        x, z = np.floor((xyz[:, [0, 2]] - ORIGIN_XZ) / STEP).astype(np.int32).T
        keep = (x >= 0) & (x < width) & (z >= 0) & (z < height)
        np.maximum.at(depth, z[keep] * width + x[keep], xyz[keep, 1])
    depth = depth.reshape(SHAPE)
    seen = np.isfinite(depth)
    mask = binary_fill_holes(binary_closing(seen))
    nearest = distance_transform_edt(~seen, return_distances=False, return_indices=True)
    return mask, depth[tuple(nearest)].astype('<f4')


def unannotated_rgb(photo, border_crop):
    published = np.asarray(photo.convert('RGB'))
    base = np.asarray(border_crop.convert('RGB')).astype(float) / 255
    if base.shape != published.shape:
        raise ValueError('The border crop and Figure 1(b) photograph must have identical dimensions')
    luminance = base @ np.array([.2126, .7152, .0722])
    filtered = gaussian_filter(luminance, 18)
    saturation = base.max(2) - base.min(2)
    weight = np.clip((luminance - .28) / .32, 0, 1)
    weight *= np.clip((.24 - saturation) / .2, 0, 1)
    weight *= np.clip((luminance - filtered - .025) / .16, 0, 1)
    corrected = luminance - .70 * weight * np.maximum(luminance - filtered, 0)
    ratio = np.divide(corrected, luminance, out=np.ones_like(corrected), where=luminance > 0)
    matte = np.uint8(np.round(255 * np.clip(base * ratio[:, :, None], 0, 1)))
    changed = np.any(matte != published, axis=2)
    if changed.sum() != 802 or changed[:406].any() or changed[506:].any():
        raise ValueError('The archived matte transform does not match the published photograph outside its blue marks')
    return matte, int(changed.sum())


def source_pixels(photo, border_crop, outline):
    path = re.search(r'<path d="([^"]+)"', outline).group(1)
    polygon = np.array(re.findall(r'([0-9.]+),([0-9.]+)', path), dtype=float)
    width, height = photo.size
    scale = min(270 / width, 350 / height)
    polygon = (polygon - [25 + (270 - width * scale) / 2, 45]) / scale
    silhouette = Image.new('1', photo.size)
    ImageDraw.Draw(silhouette).polygon(list(map(tuple, polygon)), fill=1)
    safe = binary_erosion(np.asarray(silhouette), iterations=4)
    rgb, annotations = unannotated_rgb(photo, border_crop)
    return rgb, safe, annotations


def register(mask, rgb, safe):
    fit = RBFInterpolator(ANCHORS[:, :2], ANCHORS[:, 2:], kernel='thin_plate_spline', smoothing=36)
    j, i = np.nonzero(mask[::-1, ::-1])
    samples = np.column_stack((i, j))
    x, y = np.rint(fit(samples)).astype(int).T
    h, w = safe.shape
    bounded = (x >= 0) & (x < w) & (y >= 0) & (y < h)
    x = np.clip(x, 0, w - 1)
    y = np.clip(y, 0, h - 1)
    mapped = bounded & safe[y, x]
    output = np.zeros((*SHAPE, 4), dtype=np.uint8)
    output[j[mapped], i[mapped], :3] = rgb[y[mapped], x[mapped]]
    output[j[mapped], i[mapped], 3] = 255
    residual = fit(ANCHORS[:, :2]) - ANCHORS[:, 2:]
    dx = fit(samples + [.5, 0]) - fit(samples - [.5, 0])
    dy = fit(samples + [0, .5]) - fit(samples - [0, .5])
    jacobian = np.linalg.det(np.stack((dx, dy), axis=-1)).min()
    if jacobian <= 0:
        raise ValueError('The photograph map folds within the projected silhouette')
    audit = {
        'cover_fraction_of_front_atlas': float(mapped.mean()),
        'anchor_rms_photo_pixels': float(np.sqrt(np.mean(np.sum(residual**2, axis=1)))),
        'minimum_sampled_jacobian_determinant': float(jacobian),
    }
    return output[::-1, ::-1], audit


def archive(output, photo_path, rgba, depth, audit):
    output.mkdir(parents=True, exist_ok=True)
    photo = photo_path.read_bytes()
    payload = gzip.compress(rgba.tobytes() + depth.tobytes(), compresslevel=6, mtime=0)
    photo_name = 'specimen-photo-b-matte.png'
    atlas_name = 'atlas-r24.bin.gz'
    (output / photo_name).write_bytes(photo)
    (output / atlas_name).write_bytes(payload)
    metadata = {
        'file': atlas_name,
        'size': list(reversed(SHAPE)),
        'bounds': [*ORIGIN_XZ.tolist(), SHAPE[1] * STEP, SHAPE[0] * STEP],
        'source': photo_name,
        'source_label': 'Figure 1(b), published specimen photograph',
        'source_sha256': hashlib.sha256(photo).hexdigest(),
        'atlas_sha256': hashlib.sha256(payload).hexdigest(),
        'registration': 'Thin-plate spline fit on silhouette and photographic colour-break landmarks. Nearest ungraded source RGB. Background masked. Blue marks restored from the original photograph using the published matte transform.',
        'scope': 'Photographed face only. Unobserved surface coverage is shown in neutral grey. The atlas uses the full native mesh, with no geometry edits.',
        'format': 'C-order RGBA8 followed by little-endian float32 front depths in mm. Rows increase in canonical Z and columns increase in canonical X.',
        **audit,
    }
    (output / 'manifest.json').write_text(json.dumps(metadata, indent=2) + '\n')
    print(json.dumps(metadata, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('photo', type=Path)
    parser.add_argument('border_crop', type=Path, help='Figure 1(b) border crop before the original matte transform and mark-up')
    parser.add_argument('outline', type=Path)
    parser.add_argument('vertices', type=Path, help='Raw little-endian float64 native vertices, XYZ in mm')
    parser.add_argument('affine', type=Path, help='Native gallery geometry manifest with the display affine')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    mask, depth = native_depth(args.vertices, json.loads(args.affine.read_text()))
    with Image.open(args.photo) as photo, Image.open(args.border_crop) as border_crop:
        rgb, safe, annotations = source_pixels(photo, border_crop, args.outline.read_text())
    rgba, audit = register(mask, rgb, safe)
    audit['source_annotation_pixels_restored'] = annotations
    archive(args.output, args.photo, rgba, depth, audit)


if __name__ == '__main__':
    main()
