#!/usr/bin/env python3
"""Independently verify archived stress coverage and selected wall samples."""
import argparse
from hashlib import sha256
import gzip
from itertools import product
import json
from pathlib import Path
from struct import unpack_from
from urllib.parse import urljoin
from urllib.request import urlopen

import numpy as np

from export_surface_stress import BASE


def verify_bytes(path, count, digest):
    data=path.read_bytes()
    assert len(data)==count and sha256(data).hexdigest()==digest, str(path)
    return data


def decode_sample(mesh, record, root):
    with urlopen(urljoin(BASE,mesh['url']),timeout=60) as f:
        received=f.read()
    assert sha256(received).hexdigest()==mesh['sha256']
    blob=gzip.decompress(received)
    assert sha256(blob).hexdigest()==mesh['decoded_sha256']
    n=unpack_from('<I',blob)[0]
    payload=(n+7)//4*4
    header=json.loads(blob[4:4+n])
    arrays=[]
    for part in header['meshlets']:
        item=header['segments'][part['prefix']+'_grid']
        xyz=np.frombuffer(blob,'<u2',count=part['vertices']*3,offset=payload+item['offset']).reshape(-1,3)
        arrays.append(xyz.astype(np.int32))
    assert [len(a) for a in arrays]==record['meshlet_vertices']
    codes=gzip.decompress(verify_bytes(root/record['path'],record['bytes'],record['sha256']))
    return np.concatenate(arrays),np.frombuffer(codes,dtype=np.uint8).reshape(2,-1).T


class DirectVoxels:
    """Use original dense slabs for independent grouped point queries."""
    def __init__(self, directory, manifest):
        self.root=directory
        self.shape=manifest['shape_zyx']
        self.depth=manifest['slab_depth']
        self.slabs=manifest['slabs']
        self.sampled={}
        self.todo=set()
        self.field=None
        self.current=-1

    def lookup(self, xyz):
        x,y,z=xyz
        nz,ny,nx=self.shape
        if not (0<=x<nx and 0<=y<ny and 0<=z<nz):
            return 0
        return self.sampled[xyz]

    def fill(self, coordinates):
        by_slab={}
        nz,ny,nx=self.shape
        for x,y,z in coordinates:
            if 0<=x<nx and 0<=y<ny and 0<=z<nz:
                by_slab.setdefault(z//self.depth,[]).append((x,y,z))
        for tile, points in sorted(by_slab.items()):
            if tile!=self.current:
                slab=self.slabs[tile]
                self.field=np.frombuffer(gzip.decompress(verify_bytes(self.root/slab['path'],slab['bytes'],slab['sha256'])),np.uint8).reshape(-1,ny,nx)
                self.current=tile
            for x,y,z in points:
                self.sampled[(x,y,z)]=int(self.field[z%self.depth,y,x])


def support_check(reader, q, codes):
    # Independently derive the scanner-origin conversion from millimetres.
    base=np.rint((np.array([7.056,1.368,1.368])-.009)/.009).astype(int)
    q=q.astype(int)-base
    seeds=[]; queries=set()
    for point in q.tolist():
        axes=[(x//2-1,x//2) if x%2==0 else (x//2,) for x in point]
        seeds.append(list(product(*axes)))
        queries.update(seeds[-1])
    reader.fill(queries)
    adjacencies=[]; queries=set(); actual=[]
    for point,options in zip(q.tolist(),seeds):
        nearest=next(option for option in options if reader.lookup(option)>0)
        code=reader.lookup(nearest)
        actual.append(code)
        evens=[i for i,p in enumerate(point) if p%2==0]
        candidates=[]
        if len(evens)==1:
            i=evens[0]; sign=point[i]-(2*nearest[i]+1)
            across=list(nearest); across[i]+=sign
            if reader.lookup(tuple(across))==0:
                for j in range(3):
                    if i==j:
                        continue
                    for s in (-1,1):
                        adjacent=list(nearest); adjacent[j]+=s
                        air=adjacent.copy(); air[i]+=sign
                        candidates.append((tuple(adjacent),tuple(air)))
                queries.update(p for pair in candidates for p in pair)
        adjacencies.append(candidates)
    reader.fill(queries)
    alternate=[]
    for raw, pairs in zip(actual,adjacencies):
        included=[reader.lookup(near) for near,air in pairs if reader.lookup(near) and not reader.lookup(air)]
        weight=2+len(included)
        alternate.append((2*raw+sum(included)+weight//2)//weight)
    assert np.array_equal(codes,np.column_stack((actual,alternate)))
    return len(actual)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('geometry',type=Path)
    cli.add_argument('native',type=Path)
    cli.add_argument('surface',type=Path)
    cli.add_argument('output',type=Path)
    v=cli.parse_args()
    spec=json.loads(v.geometry.read_bytes())
    native=json.loads((v.native/'manifest.json').read_bytes())
    blob=(v.surface/'manifest.json').read_bytes()
    manifest=json.loads(blob)
    assert sha256((v.native/'manifest.json').read_bytes()).hexdigest()==manifest['source_manifest_sha256']
    assert len(spec['chunks'])==len(manifest['chunks'])==75
    totals=dict(triangles=0,vertices=0,compressed_bytes=0,filtered_vertices=0)
    farthest=0.
    for mesh, record in zip(spec['chunks'], manifest['chunks']):
        for key in ('triangles','source_first_face'):
            assert record[key]==mesh[key], key
        assert record['source_first_face']==totals['triangles']
        assert record['surface_sha256']==mesh['sha256']
        assert record['decoded_surface_sha256']==mesh['decoded_sha256']
        assert record['fallback_vertices']==0
        decoded=gzip.decompress(verify_bytes(v.surface/record['path'],record['bytes'],record['sha256']))
        assert len(decoded)==2*record['vertices'] and 0 not in decoded
        totals['triangles']+=record['triangles']
        totals['vertices']+=record['vertices']
        totals['compressed_bytes']+=record['bytes']
        totals['filtered_vertices']+=record['adjacency_changed_vertices']
        farthest=max(farthest,record['nearest_max_mm'])
    assert totals['triangles']==manifest['triangles']==74_293_846
    assert totals['vertices']==manifest['vertices']
    assert farthest<=.009*3**.5+1e-9
    samples=[]
    seam=[]
    for i in (0,28,37,38,74):
        grid, codes=decode_sample(spec['chunks'][i],manifest['chunks'][i],v.surface)
        selected=np.linspace(0,len(grid)-1,1024,dtype=int)
        verified=support_check(DirectVoxels(v.native,native),grid[selected],codes[selected])
        samples.append({'bundle':i,'vertices':verified})
        if i in (37,38):
            seam.append((grid.astype(np.uint64),codes))
    all_grid=np.concatenate([part[0] for part in seam])
    colors=np.concatenate([part[1] for part in seam])
    keys=all_grid[:,0]+(all_grid[:,1]<<16)+(all_grid[:,2]<<32)
    order=np.argsort(keys)
    neighbors=(keys[order][:-1]==keys[order][1:])
    assert neighbors.any()
    assert np.array_equal(colors[order[:-1][neighbors]],colors[order[1:][neighbors]])
    receipt={
        'manifest_sha256':sha256(blob).hexdigest(), 'torch_job':native['source_job'],
        **totals, 'nearest_max_mm':farthest,
        'inverted_void_or_unassigned_vertices':0, 'total_bundles':75,
        'independent_sampled_bundles':samples,
        'seam_identical_duplicate_vertex_pairs':int(neighbors.sum()),
    }
    v.output.write_text(json.dumps(receipt,indent=2,allow_nan=False)+'\n')
    print(json.dumps(receipt))


if __name__=='__main__':
    main()
