#!/usr/bin/env python3
"""Project accepted native von Mises palette indices onto the original CT surface.

Read one original bundle at a time. Retain the native stress volume in compact
row spans, including enclosed gaps. No original mesh bundles are written here.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import gzip
from itertools import product
import json
from pathlib import Path
from struct import unpack_from
from urllib.parse import urljoin
from urllib.request import urlopen

import numpy as np

BASE = ('https://raw.githubusercontent.com/Eliguli712/Antiterrastrae/'
        '6b67de5136e47d080e7828d1d8d70e13c2e41181/assets/native-interactive-r15/')
ORIGIN = np.array([783, 151, 151], dtype=np.int32)
SCHEMA = 'native74-surface-log-stress-u8-v1'


def check(blob, expected_bytes, expected_hash, label):
    if len(blob) != expected_bytes or sha256(blob).hexdigest() != expected_hash:
        raise ValueError(f'{label} does not match its recorded size and SHA-256')


class NativeRows:
    """Store each dense ZYX row from its first to its last material voxel."""
    def __init__(self, root, manifest):
        self.nz, self.ny, self.nx = manifest['shape_zyx']
        self.depth = manifest['slab_depth']
        self.chunks = []
        self.left = np.empty(self.nz*self.ny, np.uint16)
        self.right = np.empty_like(self.left)
        self.offset = np.empty(self.nz*self.ny, np.uint32)
        grid_x = np.arange(self.nx, dtype=np.uint16)
        total = 0
        current = 0
        for slab in manifest['slabs']:
            z0, z1 = slab['z_start'], slab['z_stop']
            if z0 != current or z1 != min(self.nz, z0+self.depth):
                raise ValueError('Invalid native stress slab order')
            source=(root/slab['path']).read_bytes()
            check(source, slab['bytes'], slab['sha256'], slab['path'])
            field=np.frombuffer(gzip.decompress(source),np.uint8).reshape(-1,self.nx)
            positive=field!=0
            occupied=int(positive.sum())
            if occupied!=slab['occupied_voxels'] or field.size != (z1-z0)*self.ny*self.nx:
                raise ValueError('Native stress occupancy or shape mismatch')
            total+=occupied
            active=positive.any(axis=1)
            left=positive.argmax(axis=1).astype(np.uint16)
            right=np.where(active,self.nx-positive[:,::-1].argmax(axis=1),0).astype(np.uint16)
            indices=slice(z0*self.ny,z1*self.ny)
            self.left[indices]=left
            self.right[indices]=right
            offset=self.offset[indices]
            offset[0]=0
            np.cumsum((right-left)[:-1],dtype=np.uint32,out=offset[1:])
            self.chunks.append(field[(grid_x>=left[:,None])&(grid_x<right[:,None])])
            current=z1
        if current!=self.nz or total!=manifest['occupied_voxels']:
            raise ValueError('Incomplete native stress volume')

    def lookup(self, points):
        values=np.zeros(len(points),dtype=np.uint8)
        x,y,z=points.T
        good=np.flatnonzero((x>=0)&(x<self.nx)&(y>=0)&(y<self.ny)&(z>=0)&(z<self.nz))
        row=y[good]+z[good]*self.ny
        cols=x[good]
        inside=(cols>=self.left[row])&(cols<self.right[row])
        row,cols,good=row[inside],cols[inside],good[inside]
        offset=self.offset[row]+cols-self.left[row]
        blocks=z[good]//self.depth
        for index in np.unique(blocks):
            rows=blocks==index
            values[good[rows]]=self.chunks[index][offset[rows]]
        return values


def assign_nearest(field, q):
    """Select the nearest occupied voxel center in half-pitch integer XYZ.

    Equal-distance ties use lexicographic offsets. All nearer candidates are
    tested before a farther center. A missing neighborhood aborts publication.
    """
    parity=q%2
    floor=q//2
    which=np.full(len(q),-1,dtype=np.int32)
    selected=np.empty_like(q)
    values=np.zeros(len(q),dtype=np.uint8)

    def consider(index, offset):
        if not len(index):
            return
        proposed=floor[index]+offset
        code=field.lookup(proposed)
        chosen=code!=0
        ids=index[chosen]
        values[ids]=code[chosen]
        selected[ids]=proposed[chosen]
        which[ids]=np.sum((2*proposed[chosen]+1-q[ids])**2,axis=1)

    for offsets in product((-1,0),repeat=3):
        shift=np.array(offsets,dtype=np.int32)
        consider(np.flatnonzero((which<0)&np.all((shift==0)|(parity==0),axis=1)),shift)
    fallback=int(np.count_nonzero(which<0))
    for parity_xyz in product((0,1),repeat=3):
        reduced=np.flatnonzero((which<0)&np.all(parity==parity_xyz,axis=1))
        if not len(reduced):
            continue
        # Every closer position than the chosen offset lies in this cube if
        # the rounded distance is at most 24 half-steps.
        delta=sorted(product(range(-12,13),repeat=3),
                     key=lambda offset: sum((2*s+1-p)**2 for s,p in zip(offset,parity_xyz)))
        for offset in delta:
            if not len(reduced):
                break
            if sum((2*s+1-p)**2 for s,p in zip(offset,parity_xyz))>24**2:
                break
            consider(reduced,np.asarray(offset,dtype=np.int32))
            reduced=reduced[which[reduced]<0]
    if np.any(which<0):
        raise ValueError(f'{np.count_nonzero(which<0)} surface vertices had no stress within 216 µm')
    return values,selected,which,fallback


def adjacent_surface_blend(field, q, selected, raw, squared_distance):
    """Blend only tangent neighbors on the same oriented exposed voxel wall."""
    blend=raw.copy()
    odd=q%2==1
    for normal in range(3):
        eligible=np.flatnonzero((odd.sum(axis=1)==2)&~odd[:,normal]&(squared_distance==1))
        if not len(eligible):
            continue
        cells=selected[eligible]
        outward=np.zeros_like(cells)
        outward[:,normal]=q[eligible,normal]-(2*cells[:,normal]+1)
        on_wall=field.lookup(cells+outward)==0
        eligible,cells,outward=eligible[on_wall],cells[on_wall],outward[on_wall]
        weighted=raw[eligible].astype(np.uint16)*2
        weight=np.full(len(eligible),2,dtype=np.uint8)
        for tangent in range(3):
            if tangent==normal:
                continue
            for step in (-1,1):
                neighbors=cells.copy()
                neighbors[:,tangent]+=step
                codes=field.lookup(neighbors)
                same_wall=(codes!=0)&(field.lookup(neighbors+outward)==0)
                weighted[same_wall]+=codes[same_wall]
                weight[same_wall]+=1
        blend[eligible]=(weighted+weight//2)//weight
    return blend


def bundle_geometry(chunk):
    with urlopen(urljoin(BASE,chunk['url']),timeout=90) as result:
        compressed=result.read()
    check(compressed,chunk['bytes'],chunk['sha256'],chunk['url'])
    raw=gzip.decompress(compressed)
    check(raw,chunk['decoded_bytes'],chunk['decoded_sha256'],chunk['url'])
    size=unpack_from('<I',raw)[0]
    offset=4+((size+3)//4)*4
    header=json.loads(raw[4:4+size])
    if (header['schema']!='native74-lossless-grid-v1' or header['half_voxel_mm']!=0.009
        or header['source_first_face']!=chunk['source_first_face']
        or header['triangles']!=chunk['triangles'] or len(header['meshlets'])!=chunk['meshlets']):
        raise ValueError('Original CT surface manifest mismatch')
    parts=[]
    next_face=chunk['source_first_face']
    for mesh in header['meshlets']:
        if mesh['source_first_face']!=next_face:
            raise ValueError('Invalid original CT triangle order')
        next_face+=mesh['triangles']
        segment=header['segments'][mesh['prefix']+'_grid']
        if (segment['dtype']!='uint16' or segment['bytes']!=mesh['vertices']*6
            or offset+segment['offset']+segment['bytes']>len(raw)):
            raise ValueError('Malformed surface vertex segment')
        rows=np.frombuffer(raw,'<u2',count=mesh['vertices']*3,offset=offset+segment['offset'])
        parts.append(rows.astype(np.int32).reshape(-1,3)-ORIGIN)
    if next_face != chunk['source_first_face']+chunk['triangles']:
        raise ValueError('Incomplete original CT triangle order')
    return np.concatenate(parts),[len(part) for part in parts]


def process(field, root, chunk):
    grid,lengths=bundle_geometry(chunk)
    raw,selected,distance,fallback=assign_nearest(field,grid)
    blended=adjacent_surface_blend(field,grid,selected,raw,distance)
    blob=gzip.compress(raw.tobytes()+blended.tobytes(),compresslevel=5,mtime=0)
    path=chunk['url'].replace('.bin.gz','.stress.gz')
    temporary=root/(path+'.tmp')
    temporary.write_bytes(blob)
    temporary.replace(root/path)
    return {
        'path':path, 'surface_sha256':chunk['sha256'], 'decoded_surface_sha256':chunk['decoded_sha256'],
        'source_first_face':chunk['source_first_face'], 'triangles':chunk['triangles'],
        'vertices':len(raw), 'meshlet_vertices':lengths,
        'raw_bytes':2*len(raw), 'bytes':len(blob), 'sha256':sha256(blob).hexdigest(),
        'nearest_max_mm':float(np.sqrt(distance.max())*.009),
        'fallback_vertices':fallback, 'adjacency_changed_vertices':int((raw!=blended).sum()),
    }


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('original_surface',type=Path)
    parser.add_argument('verified_field',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--workers',type=int,default=4)
    parser.add_argument('--sample',type=int,nargs='+',help='Bundle indices to audit without a release manifest')
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=False)
    mesh=json.loads(args.original_surface.read_bytes())
    field_bytes=(args.verified_field/'manifest.json').read_bytes()
    source=json.loads(field_bytes)
    if source['source_job']!=27659146 or source['voxel_pitch_mm' if 'voxel_pitch_mm' in source else 'pitch_mm']!=.018:
        raise ValueError('Expected the accepted Torch 18 µm whole-tooth field')
    if mesh['triangles']!=74_293_846 or len(mesh['chunks'])!=75:
        raise ValueError('Expected all 74,293,846 original CT triangles')
    field=NativeRows(args.verified_field,source)
    print(f'Prepared compact native rows: {sum(chunk.nbytes for chunk in field.chunks):,} stress bytes',flush=True)
    subset=mesh['chunks'] if args.sample is None else [mesh['chunks'][i] for i in args.sample]
    records=[]
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for record in pool.map(lambda item:process(field,args.output,item),subset):
            records.append(record)
            print(json.dumps({k:record[k] for k in ('path','vertices','bytes','nearest_max_mm','fallback_vertices','adjacency_changed_vertices')}),flush=True)
    if args.sample is not None:
        (args.output/'sample.json').write_text(json.dumps(records,indent=2)+'\n')
        return
    manifest={
        'schema':SCHEMA, 'triangles':sum(record['triangles'] for record in records),
        'vertices':sum(record['vertices'] for record in records),
        'source_job':source['source_job'], 'source_manifest_sha256':sha256(field_bytes).hexdigest(),
        'range_MPa':source['range_MPa'], 'chunks':records,
        'method':'First equally nearest occupied voxel center in lexicographic ZYX-independent XYZ order. The second palette index is a tangent-neighbor display average across the same oriented exposed voxel wall. Neither modifies native cut values.',
    }
    temporary=args.output/'manifest.json.tmp'
    temporary.write_text(json.dumps(manifest,indent=2,allow_nan=False)+'\n')
    temporary.replace(args.output/'manifest.json')


if __name__=='__main__':
    main()
