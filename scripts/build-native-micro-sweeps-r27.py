#!/usr/bin/env python3
"""Replay the three archived native axial sweeps as bounded display derivatives."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROI_SIZE = 192
N_FRAMES = 101
SOURCE_CROP_INDEX_OFFSET = 76
VOXEL_SPACING_MM = 0.018
FILTER_WINDOW = 3
DISPLAY_DELTA_LIMIT = 640
INTENSITY_WINDOW = (-3292, 26623)
THRESHOLD = 10361.669921875
CROP_SHAPE = (2886, 1903, 746)
SLICES = [1500, 1900, 2100]
SOURCE_BRANCH = "37ea516b75facd7dacbaacb332c4b5c522d15ad1"
PUBLIC_MEDIA = f"https://raw.githubusercontent.com/Eliguli712/Antiterrastrae/{SOURCE_BRANCH}/assets/native18-inference"
FONT = Path("/System/Library/Fonts/Supplemental/Arial.ttf")
FPS = 25
STRIDE = 4
MARGIN = 24
WIDTH = ROI_SIZE * STRIDE + 2*MARGIN
BACKGROUND = (8,16,22)
FOREGROUND = (238,242,245)
SECONDARY = (160,186,191)


def hash_file(path: Path) -> str:
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def sha_array(values: np.ndarray) -> str:
    return hashlib.sha256(np.ascontiguousarray(values).tobytes()).hexdigest()


def wiener_display(raw: np.ndarray, mask: np.ndarray, sigma: float) -> tuple[np.ndarray, np.ndarray]:
    """Attenuation and source-mask edges remain byte-identical before quantisation."""
    material_class = 2 * mask.astype(np.uint8) + (raw >= THRESHOLD)
    lowest = ndimage.minimum_filter(material_class, size=(1,FILTER_WINDOW,FILTER_WINDOW), mode="reflect")
    highest = ndimage.maximum_filter(material_class, size=(1,FILTER_WINDOW,FILTER_WINDOW), mode="reflect")
    mixed = lowest != highest

    values = raw.astype(np.float64)
    window = (1,FILTER_WINDOW,FILTER_WINDOW)
    local_mean = ndimage.uniform_filter(values, size=window, mode="reflect")
    local_var = ndimage.uniform_filter(values**2, size=window, mode="reflect") - local_mean**2
    gain = np.maximum(local_var-sigma**2,0) / np.maximum(local_var,1)
    delta = np.clip((1-gain)*(local_mean-values),-DISPLAY_DELTA_LIMIT,DISPLAY_DELTA_LIMIT)
    filtered = np.where(mixed,values,values+delta)
    assert np.array_equal(filtered[mixed],raw[mixed])
    assert (np.abs(filtered-values) <= DISPLAY_DELTA_LIMIT + 1e-8).all()
    assert np.array_equal(filtered>=THRESHOLD,raw>=THRESHOLD)
    return filtered, mixed


def overlay(grey: np.ndarray, original_slice: int, central: int, font: ImageFont.FreeTypeFont) -> Image.Image:
    canvas = Image.new("RGB",(WIDTH,WIDTH),BACKGROUND)
    raster = Image.fromarray(grey).resize((ROI_SIZE*STRIDE,ROI_SIZE*STRIDE),Image.Resampling.NEAREST)
    canvas.paste(raster,(MARGIN,MARGIN))
    draw = ImageDraw.Draw(canvas)
    draw.text((MARGIN,4),f"AXIAL {original_slice}  /  REGION {central}",fill=FOREGROUND,font=font)
    draw.text((WIDTH-MARGIN,4),"18 µm native sampling",fill=SECONDARY,font=font,anchor="ra")
    length = round(0.5/VOXEL_SPACING_MM*STRIDE)
    bar_y = WIDTH - 13
    draw.line((MARGIN,bar_y,MARGIN+length,bar_y),fill=FOREGROUND,width=3)
    draw.text((MARGIN+length+10,bar_y-7),"0.50 mm",fill=FOREGROUND,font=font)
    draw.text((WIDTH-MARGIN,bar_y-7),"DENOISED DISPLAY",fill=SECONDARY,font=font,anchor="ra")
    return canvas


def gray_window(values: np.ndarray) -> np.ndarray:
    lo,hi = INTENSITY_WINDOW
    normalised = (np.asarray(values,dtype=np.float64)-lo)/(hi-lo)
    return np.uint8(np.rint(np.clip(normalised,0,1)*255))


def media_probe(ffprobe: str, asset: Path) -> dict:
    result = subprocess.check_output(
        [ffprobe,"-v","error","-select_streams","v:0","-show_entries",
         "stream=width,height,nb_frames,r_frame_rate,duration,pix_fmt","-of","json",str(asset)],
        text=True,
    )
    return json.loads(result)["streams"][0]


def write_movies(ffmpeg: str, ffprobe: str, output: Path, label: str, frames: np.ndarray, central: int) -> dict:
    mp4 = output/f"{label}-denoised.mp4"
    gif = output/f"{label}-denoised.gif"
    poster = output/f"{label}-denoised.webp"
    font = ImageFont.truetype(FONT,15)
    command = [
        ffmpeg,"-hide_banner","-loglevel","error","-y",
        "-f","rawvideo","-pix_fmt","rgb24","-s",f"{WIDTH}x{WIDTH}","-r",str(FPS),"-i","pipe:0",
        "-an","-c:v","libx264","-preset","fast","-crf","19","-threads","3",
        "-pix_fmt","yuv420p","-movflags","+faststart","-map_metadata","-1",str(mp4)
    ]
    palettes = []
    # A fixed palette keeps a common tone scale across every compact GIF frame.
    palette = Image.new("P",(1,1))
    colors = [(g,g,g) for g in np.rint(np.linspace(0,255,253)).astype(int)]
    colors.extend([BACKGROUND,FOREGROUND,SECONDARY])
    palette.putpalette([value for rgb in colors for value in rgb])
    with subprocess.Popen(command,stdin=subprocess.PIPE) as encoder:
        assert encoder.stdin is not None
        for index,gray in enumerate(frames):
            frame = overlay(gray,central-50+index,central,font)
            encoder.stdin.write(frame.tobytes())
            if index == 50:
                frame.save(poster,lossless=True,method=6)
            small = frame.resize((WIDTH//2,WIDTH//2),Image.Resampling.NEAREST)
            palettes.append(small.quantize(palette=palette,dither=Image.Dither.NONE))
        encoder.stdin.close()
        assert encoder.wait() == 0

    palettes[0].save(gif,save_all=True,append_images=palettes[1:],loop=0,duration=1000//FPS,optimize=True,disposal=1)
    meta = media_probe(ffprobe,mp4)
    assert meta["width"] == meta["height"] == WIDTH
    assert meta["r_frame_rate"] == "25/1" and int(meta["nb_frames"]) == N_FRAMES
    assert abs(float(meta["duration"])-N_FRAMES/FPS)<1e-8
    with Image.open(gif) as decoded:
        assert decoded.n_frames == N_FRAMES and decoded.info["loop"] == 0
        assert decoded.size == (WIDTH//2,WIDTH//2)
        for i in range(N_FRAMES):
            decoded.seek(i)
            assert decoded.info["duration"] == 1000//FPS
    return {
        "mp4": mp4.name,
        "poster_webp": poster.name,
        "gif": gif.name,
        "mp4_encoding": meta,
        "gif_encoding": {"frame_width": WIDTH//2, "frame_height": WIDTH//2, "frames": N_FRAMES, "delay_ms":1000//FPS},
        "outputs": [{"name": path.name,"size_bytes":path.stat().st_size,"sha256":hash_file(path)} for path in [mp4,gif,poster]],
    }


def validate_filter() -> dict:
    # A noisy two-phase synthetic section gives a known edge and signal.
    rng = np.random.default_rng(20261129)
    expected = np.full((3,64,64),8000,dtype=np.int16)
    expected[:,:,32:] = 12000
    raw = (expected + rng.normal(0,360,expected.shape)).astype(np.int16)
    mask = expected >= THRESHOLD
    filtered,protected = wiener_display(raw,mask,360)
    interior = ~protected
    before = float(np.sqrt(np.mean((expected[interior].astype(np.float64)-raw[interior])**2)))
    after = float(np.sqrt(np.mean((expected[interior]-filtered[interior])**2)))
    assert after < before
    assert np.array_equal(filtered[:, :, 31:33],raw[:, :, 31:33])
    return {"random_seed": 20261129,"interior_RMS_raw": before,"interior_RMS_display": after,
            "boundary_unchanged": True,"verified_noise_case": "synthetic independent Gaussian perturbation in two constant phases"}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace",type=Path)
    parser.add_argument("out",type=Path)
    args = parser.parse_args()
    started = time.monotonic()
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    assert ffmpeg is not None and ffprobe is not None
    args.out.mkdir(parents=True,exist_ok=True)
    stage = args.workspace/"output/native_inference_2026-11-24"
    meta_path = stage/"presentation/interpretation.json"
    data_path = stage/"review/run001/result.json"
    source = json.loads(meta_path.read_text())
    data = json.loads(data_path.read_text())
    assert source["raw_result_sha256"] == hash_file(data_path)
    figures = stage/"presentation/media"
    cache = args.workspace/"output/ct_web_2026-11-19/cache"
    original_mask = np.memmap(cache/"selected_native_mask.u8",mode="r",dtype=np.uint8,shape=CROP_SHAPE)
    original_raw = np.memmap(cache/"native_specimen_crop.i16",mode="r",dtype="<i2",shape=CROP_SHAPE)
    controls = validate_filter()
    records = []
    for central in SLICES:
        existing = next(e for e in source["microstructure_ROIs"] if e["source_slice"]==central)
        definition = next(e for e in data["internal_microstructure"]["native_slice_diagnostics"]
                          if e["original_DICOM_slice_index"]==central)
        label = f"micro_{central}"
        original_path = figures/f"{label}_original_ROI.npz"
        original_gif = figures/f"{label}_native18um_sweep.gif"
        input_digest = hash_file(original_path)
        with np.load(original_path) as saved:
            raw = saved["raw_signed16"]
            z0,y0,x0 = map(int,saved["origin_native_crop_zyx"])
            assert saved["native_spacing_mm"].item() == VOXEL_SPACING_MM
        assert raw.shape == (N_FRAMES,ROI_SIZE,ROI_SIZE) and raw.dtype==np.int16
        assert z0 == central-SOURCE_CROP_INDEX_OFFSET-50
        assert existing["native_crop_ROI_yx"] == [y0,y0+ROI_SIZE,x0,x0+ROI_SIZE]
        crop = np.s_[z0:z0+N_FRAMES,y0:y0+ROI_SIZE,x0:x0+ROI_SIZE]
        assert np.array_equal(original_raw[crop],raw)
        mask = np.array(original_mask[crop],dtype=np.uint8,copy=True)
        assert np.isin(mask,[0,1]).all()
        sigma = float(definition["background_MAD_raw_intensity"])
        filtered,protected = wiener_display(raw,mask,sigma)
        raw_gray = gray_window(raw)
        filtered_gray = gray_window(filtered)
        assert np.array_equal(raw_gray[protected],filtered_gray[protected])
        formats = write_movies(ffmpeg,ffprobe,args.out,label,filtered_gray,central)
        assert input_digest == hash_file(original_path)
        with Image.open(original_gif) as img:
            assert img.size == (768,768) and img.n_frames == N_FRAMES and img.info["duration"] == 40
        change = np.abs(filtered-raw)
        records.append(
            {"slice":central,"acquired_slice_interval_inclusive":[central-50,central+50],
             "native_crop_origin_zyx":[z0,y0,x0],"native_roi_width_pixels":ROI_SIZE,
             "source_published_npz":f"{PUBLIC_MEDIA}/{original_path.name}",
             "original_GIF":f"{PUBLIC_MEDIA}/{original_gif.name}",
             "source_published_npz_sha256":input_digest,"original_GIF_sha256":hash_file(original_gif),
             "exact_roi_raw_sha256":sha_array(raw),"native_mask_ROI_sha256":sha_array(mask),
             "raw_cache_match_exact":True,"acquired_pitch_mm":VOXEL_SPACING_MM,"axial_positions":N_FRAMES,
             "background_MAD_raw_intensity":sigma,"threshold_changed":0,
             "max_abs_display_change_raw":float(change.max()),"mean_abs_display_change_raw":float(change.mean()),
             "phase_boundary_pixels_untouched":int(protected.sum()),
             "display_pixels_changed":int((raw_gray!=filtered_gray).sum()),**formats}
        )
        print(f"Axial region {central} complete",flush=True)
    report = {
        "schema":"megalodon-native-micro-sweeps/1","status":"completed",
        "source_presentation_sha256":hash_file(meta_path),"source_result_sha256":hash_file(data_path),
        "method":"Frame-local adaptive Wiener shrinkage in uniform 3 × 3 neighborhoods of the original native material mask and raw attenuation class. Reflect padding. Mixed neighborhoods retain their exact values. Signed16 adjustment bounded to 640 raw levels. Windowed previews are displayed with nearest blocks. Analysis uses the archived original samples.",
        "local_statistics_reference":"https://doi.org/10.1109/TPAMI.1980.4766994",
        "segmentation_threshold_raw_for_edge_guard":THRESHOLD,"intensity_window_raw":list(INTENSITY_WINDOW),
        "scope":"These aligned axial microstructure sweeps are display derivatives. Their native coordinates, timing, voxel count and raw downloads are unchanged. They show candidate low-density structures whose tissue identity is unestablished.",
        "MP4_display_magnification":STRIDE,"GIF_display_magnification":STRIDE//2,
        "timing":{"frames":N_FRAMES,"fps":FPS,"duration_seconds":N_FRAMES/FPS,"native_step_mm":VOXEL_SPACING_MM,
                  "axial_span_mm":(N_FRAMES-1)*VOXEL_SPACING_MM},
        "software":{"numpy":np.__version__,"ffmpeg":subprocess.check_output([ffmpeg,"-version"],text=True).splitlines()[0]},
        "synthetic_control":controls,"records":records,"runtime_seconds":round(time.monotonic()-started,3)
    }
    (args.out/"micro-sweeps-audit.json").write_text(json.dumps(report,indent=2)+"\n")


if __name__ == "__main__":
    main()
