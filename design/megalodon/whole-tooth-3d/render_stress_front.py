#!/usr/bin/env python3
"""Orthographic front view of the accepted voxel field, oriented by the archived front plate."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image


def bounds(mask):
    rows, columns = mask.nonzero()
    return int(columns.min()), int(rows.min()), int(columns.max())+1, int(rows.max())+1


def comparable(mask):
    return np.asarray(Image.fromarray(mask).crop(bounds(mask)).resize((384,384),Image.Resampling.NEAREST))


def choose_orientation(reference,mask):
    actual = comparable(reference)
    scores = {}
    for flip_z in (False,True):
        for flip_y in (False,True):
            case = mask[::(-1 if flip_z else 1),::(-1 if flip_y else 1)]
            expected = comparable(case)
            scores[(flip_z,flip_y)] = float(np.count_nonzero(actual & expected)/np.count_nonzero(actual | expected))
    key = max(scores,key=scores.get)
    return key,scores[key]


def run(args):
    manifest = json.loads((args.field/"manifest.json").read_text())
    nz,ny,nx = manifest["shape_zyx"]
    positive = np.zeros((nz,ny),dtype=np.uint8)
    negative = np.zeros_like(positive)
    occupied = 0
    for record in manifest["slabs"]:
        slab = args.field/record["path"]
        raw = slab.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=record["sha256"]:
            raise ValueError(f"Invalid native asset at z={record['z_start']}")
        first,last = record["z_start"],record["z_stop"]
        codes = np.frombuffer(gzip.decompress(raw),dtype=np.uint8).reshape(last-first,ny,nx)
        solid = codes!=0
        occupied += int(np.count_nonzero(solid))
        near = np.take_along_axis(codes,solid.argmax(axis=2)[...,None],axis=2)[...,0]
        far = np.take_along_axis(codes,nx-1-solid[...,::-1].argmax(axis=2)[...,None],axis=2)[...,0]
        negative[first:last] = near
        positive[first:last] = far
    if occupied!=manifest["occupied_voxels"]:
        raise ValueError("Native material count mismatch")
    old = np.asarray(Image.open(args.reference).convert("RGB"))
    reference = (old.max(axis=2)-old.min(axis=2)>16)&(old.min(axis=2)<235)
    (flip_z,flip_y),iou = choose_orientation(reference,positive!=0)
    camera_side = 1 if flip_z != flip_y else -1
    front = (positive if camera_side>0 else negative)[::(-1 if flip_z else 1),::(-1 if flip_y else 1)]
    palette = np.asarray(json.loads(args.palette.read_text())["rgb"],dtype=np.uint8)
    rgb = palette[front]
    rgb[front==0] = 255
    source = Image.fromarray(rgb).crop(bounds(front!=0))
    margin = 75
    target = Image.new("RGB",(source.width+2*margin,source.height+2*margin),"white")
    target.paste(source,(margin,margin))
    target.save(args.output,lossless=True)
    if args.card:
        thumbnail = source.copy()
        thumbnail.thumbnail((1370,684),Image.Resampling.LANCZOS)
        card = Image.new("RGB",(1440,720),"white")
        card.paste(thumbnail,((1440-thumbnail.width)//2,(720-thumbnail.height)//2))
        card.save(args.card,lossless=True)
    data={"source_job":manifest["source_job"],"occupied_voxels":occupied,
          "voxel_pitch_mm":manifest["pitch_mm"],"range_MPa":manifest["range_MPa"],
          "projection":"Orthographic X rays use the first occupied native cell and its saved color code.",
          "view_from":"+X" if camera_side>0 else "-X",
          "row_order":"descending Z" if flip_z else "ascending Z",
          "column_order":"descending Y" if flip_y else "ascending Y",
          "archived_front_normalized_mask_iou":iou,"visible_columns":int(np.count_nonzero(front)),
          "width":target.width,"height":target.height,"sha256":hashlib.sha256(args.output.read_bytes()).hexdigest()}
    args.output.with_suffix(".json").write_text(json.dumps(data,indent=2)+"\n")
    print(json.dumps(data))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("field",type=Path)
    parser.add_argument("palette",type=Path)
    parser.add_argument("reference",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--card",type=Path)
    run(parser.parse_args())
