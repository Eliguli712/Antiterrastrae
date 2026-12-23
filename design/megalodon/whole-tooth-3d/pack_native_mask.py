#!/usr/bin/env python3
"""Pack the complete native CT mask and make a bounded-memory overview mesh."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import zlib

import numpy as np
from skimage.measure import marching_cubes

SOURCE_SHA256 = '8a68259cc4c079eaef5ec604e60bea2de6bf8bf4ebb7d9499347651676e19bce'
SOURCE_URL = 'https://github.com/Eliguli712/Antiterrastrae/releases/download/megalodon-ct-18um/Megalodon_FullCT_SpecimenMask_18um.mha'
BLOCK = 16


def slices(stream, dimension, binary_size):
    z, y, x = dimension
    decoder = zlib.decompressobj()
    remaining = binary_size
    pending = b''
    for start in range(0, z, BLOCK):
        depth = min(BLOCK, z - start)
        size = depth * y * x
        result = bytearray()
        while len(result) < size:
            if not pending:
                pending = stream.read(min(remaining, 2**18))
                remaining -= len(pending)
            if not pending:
                raise ValueError('Compressed data ended before the declared volume shape')
            result.extend(decoder.decompress(pending, size - len(result)))
            pending = decoder.unconsumed_tail
        view = np.frombuffer(result, dtype=np.uint8).reshape(depth, y, x)
        if view.max() > 1:
            raise ValueError('Expected a binary mineralized-voxel mask')
        yield start, view
    extra = decoder.decompress(pending + stream.read(remaining))
    if extra or not decoder.eof or decoder.unused_data or stream.read(1):
        raise ValueError('Compressed image size does not match the header')


def encode(data, dtype):
    return base64.b64encode(np.asarray(data, dtype=dtype).tobytes()).decode('ascii')


def pack(path, dest):
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != SOURCE_SHA256:
            raise ValueError('Mask SHA-256 differs from the Torch-registered source')
        stream.seek(0)
        header = {}
        for line in stream:
            k, _, v = line.decode('ascii').strip().partition(' = ')
            header[k] = v
            if k == 'ElementDataFile':
                break
        sx, sy, sz = tuple(map(int, header['DimSize'].split()))
        pitch = list(map(float, header['ElementSpacing'].split()))
        if len(set(pitch)) != 1 or header['ElementType'] != 'MET_UCHAR' or header['ElementDataFile'] != 'LOCAL':
            raise ValueError('Unexpected CT header dimensions or element data format')
        pitch = pitch[0]
        coarse = np.empty(((sz+BLOCK-1)//BLOCK, (sy+BLOCK-1)//BLOCK, (sx+BLOCK-1)//BLOCK), np.int32)
        slabs = []
        folder = dest / 'mask'
        folder.mkdir(parents=True, exist_ok=True)
        for start, volume in slices(stream, (sz, sy, sx), int(header['CompressedDataSize'])):
            b = np.packbits(volume, axis=2, bitorder='little')
            rel = f'mask/z{start:04}.bin.gz'
            data = gzip.compress(memoryview(b).cast('B'), compresslevel=3, mtime=0)
            (dest / rel).write_bytes(data)
            slabs.append({'path':rel,'z_start':start,'z_stop':start+volume.shape[0],
                          'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
            c = volume.sum(axis=0, dtype=np.int32)
            coarse[start//BLOCK] = np.add.reduceat(np.add.reduceat(c, np.arange(0,sy,BLOCK), axis=0),
                                                   np.arange(0,sx,BLOCK), axis=1)
    cells = int(coarse.sum(dtype=np.int64))
    if cells != 967_429_317 or (sz,sy,sx) != (2886,1903,746):
        raise ValueError('Mask population or dimensions do not match the independent solver audit')
    padded = np.pad(coarse.astype(np.float32) / (BLOCK**3), 1)
    verts, faces, _, _ = marching_cubes(padded, level=0.5, spacing=(BLOCK*pitch,)*3, allow_degenerate=False)
    verts = (verts[:,::-1] - BLOCK*pitch/2).clip(min=0)
    tri = {'encoding':'base64-float32le-xyz+base64-uint32le','vertices':encode(verts,'<f4'),
           'indices':encode(faces[:,::-1],'<u4'),'vertex_count':len(verts),'triangle_count':len(faces),
           'block_width_voxels':BLOCK,'scope':'Block-occupancy 50% isosurface for orientation'}
    bb = coarse.nonzero()
    occupied = coarse[bb]
    blocks = np.column_stack((bb[2], bb[1], bb[0], occupied))
    with (dest / 'geometry-overview.json').open('w') as out:
        json.dump({'pitch_mm':pitch,'cell_shape_zyx':[sz,sy,sx], 'block_width_voxels':BLOCK,
                   'blocks':blocks.tolist(),'surface':tri,'occupied_voxels':cells},out,separators=(',',':'))
    mask = {'schema':'megalodon-18um-occupancy-v1','pitch_mm':pitch,'shape_zyx':[sz,sy,sx],
            'source_dicom_origin_xyz_mm':list(map(float,header['Offset'].split())),
            'source':SOURCE_URL,'source_sha256':SOURCE_SHA256,'occupied_voxels':cells,'visual_tetrahedra':cells*6,
            'mask':{'encoding':'gzip+packbits-lsb-x','row_bytes':(sx+7)//8,'slab_depth':BLOCK,'slabs':slabs}}
    (dest / 'mask-manifest.json').write_text(json.dumps(mask,separators=(',',':'))+'\n')
    print(f'{cells:,} occupied voxels in {len(slabs)} verified slabs ({sum(s["bytes"] for s in slabs)/1024**2:.1f} MiB)')
    print(f'{len(faces):,} overview triangles at {BLOCK*pitch:.3f} mm display spacing')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('image', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    pack(args.image,args.output)
