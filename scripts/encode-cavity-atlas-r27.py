"""Encode native closed-void runs for the exact-position browser overlay."""
import argparse
import gzip
import hashlib
import json
import struct
import zipfile
from pathlib import Path

import numpy as np
from matplotlib import colormaps

PITCH_MM = .018
ORIGIN_XYZ_MM = [7.056, 1.368, 1.368]
DEPTH_LIMIT_MM = 4.3
RUN_DTYPE = np.dtype([
    ('component', '<u4'), ('z', '<u2'), ('y', '<u2'),
    ('x0', '<u2'), ('x1', '<u2'),
])


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_verified_replay(path):
    with zipfile.ZipFile(path) as archive:
        manifest = json.loads(archive.read('audited-run/manifest.json'))
        outputs = {record['path']: record['sha256'] for record in manifest['outputs']}
        payload = {}
        for key in ('scan-result.json', 'void-runs.bin', 'void-depths.bin'):
            member = f'audited-run/{key}'
            payload[key] = archive.read(member)
            if digest(payload[key]) != outputs[member]:
                raise ValueError(f'Audited CT output differs from its recorded hash: {member}')
        atlas = json.loads(archive.read('native-cavity-atlas.json'))
    return payload, atlas, outputs


def classify(ids, x0, x1, y, z, length, sizes):
    """Apply the atlas's uniform-voxel covariance thresholds."""
    selectors = sizes >= 5
    data = [length * (x0+x1)/2, length*y, length*z]
    def sums(values):
        return np.bincount(ids, weights=values, minlength=len(sizes))[selectors]
    means = np.stack([sums(values) for values in data], axis=-1) / sizes[selectors, None]
    covariance = np.zeros((len(means), 3, 3), dtype=np.float64)
    def squares(x):
        return x*(x+1)*(2*x+1)/6
    raw_moments = [
        (0, 0, squares(x1)-squares(x0-1)),
        (0, 1, data[0]*y), (0, 2, data[0]*z),
        (1, 1, length*y*y), (1, 2, length*y*z), (2, 2, length*z*z),
    ]
    for first, second, moment in raw_moments:
        value = sums(moment)/sizes[selectors] - means[:, first]*means[:, second]
        covariance[:, first, second] = covariance[:, second, first] = value
    covariance += np.eye(3)/12
    small, middle, big = np.linalg.eigvalsh(covariance).T
    elongated = middle/big <= .20
    sheet_like = ~elongated & (small/middle <= .20)
    shape = np.zeros(len(sizes), dtype=np.uint8)
    shape[selectors] = 1 + elongated.astype(np.uint8) + 2*sheet_like.astype(np.uint8)
    return shape


def execute(replay, destination):
    payload, atlas, outputs = read_verified_replay(replay)
    result = json.loads(payload['scan-result.json'])
    runs = np.frombuffer(payload['void-runs.bin'], RUN_DTYPE)
    distance = np.frombuffer(payload['void-depths.bin'], dtype='<u4').reshape(-1, 2)
    ids = runs['component']
    z_count, height, width = result['shape_zyx']
    x0, x1, y, z = [runs[key].astype(np.float64) for key in ('x0','x1','y','z')]
    length = x1-x0+1
    count = result['closed_components']
    if (len(runs) != result['closed_runs'] or len(distance) != count+1 or
        ids.min() != 1 or ids.max() != count or length.min() <= 0 or
        x1.max() >= width or y.max() >= height or z.max() >= z_count):
        raise ValueError('Invalid native closed cavity scan dimensions')
    size = np.bincount(ids, weights=length, minlength=count+1).astype(np.uint32)
    if size[1:].min() < 1 or int(size.sum()) != result['closed_voxels']:
        raise ValueError('Closed cavity voxel coverage does not match source audit')
    classes = classify(ids, x0, x1, y, z, length, size)
    class_names = ('under_5_voxels','compact_or_mixed','elongated','sheet_like')
    class_counts = dict(zip(class_names, map(int,np.bincount(classes[1:], minlength=4))))
    if class_counts != atlas['morphology_components']:
        raise ValueError('3D shape categories disagree with the audited planar atlas')
    row = (z*height+y).astype('<u4')
    start = row.astype(np.uint64)*width + x0.astype(np.uint64)
    end = start + length.astype(np.uint64) - 1
    order = np.argsort(start)
    if np.any(end[order[:-1]] >= start[order[1:]]):
        raise ValueError('Native cavity runs overlap')
    span = x0.astype('<u4') | length.astype('<u4') << 16
    depth_mm = np.sqrt(distance[:,0].astype(np.float64))*PITCH_MM/2
    if depth_mm[1:].max() > DEPTH_LIMIT_MM:
        raise ValueError('Computational wall depth exceeds the audited colour scale')
    max_size = int(size.max())
    volume_color = np.rint(np.log(np.maximum(1,size[ids])) / np.log(max_size) * 255).astype(np.uint8)
    depth_color = np.rint(depth_mm[ids]/DEPTH_LIMIT_MM*255).astype(np.uint8)
    fields = {
        'row': row, 'span': span,
        'measures': np.column_stack([volume_color, classes[ids], depth_color]).ravel(),
        'volume_lut': colormaps['magma'](np.linspace(.16, 1, 256), bytes=True).ravel(),
        'depth_lut': colormaps['cividis'](np.linspace(0,1,256), bytes=True).ravel(),
    }
    position = 0
    segments = {}
    for name, array in fields.items():
        segments[name] = dict(offset=position, bytes=array.nbytes, dtype=array.dtype.name)
        position += array.nbytes
    header = {
        'schema': 'native-cavity-volume-r27',
        'voxels': result['closed_voxels'],
        'runs': result['closed_runs'],
        'components': count,
        'shape_zyx': result['shape_zyx'],
        'pitch_mm': PITCH_MM,
        'registered_origin_xyz_mm': ORIGIN_XYZ_MM,
        'volume_mm3_range': [PITCH_MM**3,max_size*PITCH_MM**3],
        'depth_mm_range': [0,DEPTH_LIMIT_MM],
        'segments': segments,
    }
    head = json.dumps(header, separators=(',', ':')).encode()
    prefix = struct.pack('<I',len(head))+head+b'\0'*((-len(head))%4)
    decoded_hash = hashlib.sha256(prefix)
    destination.mkdir(parents=True, exist_ok=True)
    data = destination/'native-cavity-volume-r27.bin.gz'
    with data.open('wb') as file, gzip.GzipFile(filename='',fileobj=file,mode='wb',compresslevel=8,mtime=0) as packed:
        packed.write(prefix)
        for values in fields.values():
            payload = values.tobytes()
            packed.write(payload)
            decoded_hash.update(payload)
    with data.open('rb') as file:
        compressed_hash = hashlib.file_digest(file,'sha256').hexdigest()
    def css_colors(palette):
        rgba = palette.reshape(256,4)
        return ['#'+''.join(f'{component:02x}' for component in color[:3])
                for color in rgba[np.rint(np.linspace(0,255,9)).astype(int)]]
    legends = {
        'volume': {'colors': css_colors(fields['volume_lut']),
                   'ticks': ['5.83 × 10⁻⁶ mm³','1.92 × 10⁻³','0.631 mm³']},
        'depth': {'colors': css_colors(fields['depth_lut']),
                  'ticks': ['0 mm','2.15 mm','4.3 mm']},
        'shape': {'categories': [
            {'color': '#797092', 'label': 'Under 5 voxels'},
            {'color': '#51a2a2', 'label': 'Compact / mixed'},
            {'color': '#72ccf2', 'label': 'Elongated'},
            {'color': '#f0a060', 'label': 'Sheet-like'},
        ]},
    }
    manifest = {
        **{key: value for key,value in header.items() if key != 'segments'},
        'count': result['closed_voxels'],
        'legends': legends,
        'file': data.name,
        'bytes': data.stat().st_size,
        'sha256': compressed_hash,
        'decoded_sha256': decoded_hash.hexdigest(),
        'source': {'replay': 'native-cavity-replay.zip', 'outputs': outputs, 'mask_sha256': atlas['mask_sha256']},
        'shape_component_counts': class_counts,
        'geometry_note': 'All sealed voxel centres at their integer native coordinates. Points show the original occupancy locations. Point glyph diameter has a visibility floor.',
        'volume_color': 'Logarithmic closed-component volume on magma [0.16,1]. Minimum is one voxel. Values are banded to 256 colours.',
        'depth_color': 'Audited minimum wall separation of each component, on a linear cividis scale with a maximum of 4.3 mm. Values are banded to 256 colours.',
        'shape_color': 'Grey-violet: fewer than five voxels. Teal: compact or mixed. Blue: elongated. Ochre: sheet-like.',
        'scope': 'Six-connected closed voxel components; exterior-connected channels excluded. Cavity identity and physiological function are unestablished.',
        'checks': ['Replay output SHA-256','Declared original voxel count','No overlapping runs','Shape table matches planar atlas','Wall depth fits display limits'],
    }
    (destination/'native-cavity-volume-r27.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(json.dumps(manifest))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('replay',type=Path)
    parser.add_argument('destination',type=Path)
    arguments = parser.parse_args()
    execute(arguments.replay,arguments.destination)
