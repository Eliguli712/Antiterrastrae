#!/usr/bin/env python3
"""Discover slender paths and branches inside sealed labels of the native CT mask.

Run from the project root. Mesh envelopes index regions to search. Candidate
geometry and thickness are recovered from the unmodified 18 µm mask.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import csv
from functools import lru_cache
import gzip
import hashlib
import json
from pathlib import Path
import struct

import numpy as np
from scipy import ndimage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize

ROOT = Path.cwd()
PAPER = ROOT/'output/pdf/debunk_myth_preprint_2026-11-19'
INTERACTIVE = ROOT/'output/native_interactive_r15_2026-11-25'
PITCH = .018
MIN_CHORD_MM = .108
MIN_ASPECT = 3.
MAX_TRANSVERSE_RATIO = 9.
MIN_ENVELOPE_MM = .126
MAX_CROP_VOXELS = 2_000_000
MAX_BRANCHES = 5
ORIGIN = np.array([7.056,1.368,1.368])
MASK_SHAPE_ZYX = (2886,1903,746)
CONNECTIVITY = ndimage.generate_binary_structure(3,1)


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


class PackedNativeSlabs:
    """Read and verify the published lossless mask, with a three-slab cache."""
    def __init__(self,directory):
        self.directory = directory
        self.meta = json.loads((directory/'native-mask.json').read_text())
        self.parts = self.meta['slabs']
        self.by_name = {part['url']:part for part in self.parts}
        if (tuple(self.meta['native_shape_zyx']) != MASK_SHAPE_ZYX or
                self.meta['native_spacing_mm'] != PITCH or
                not np.array_equal(self.meta['scanner_origin_xyz_mm'],ORIGIN)):
            raise ValueError('Unexpected native mask registration')

    @lru_cache(maxsize=3)
    def read(self,name):
        part = self.by_name[name]
        raw = gzip.decompress((self.directory/name).read_bytes())
        if hashlib.sha256(raw).hexdigest() != part['decoded_sha256']:
            raise ValueError(f'Native mask slab checksum mismatch: {name}')
        size = struct.unpack_from('<I',raw)[0]
        header = json.loads(raw[4:4+size])
        segment = header['segments']['packedMask']
        offset = 4+(size+3)//4*4+segment['offset']
        packed = np.frombuffer(raw,dtype='u1',offset=offset,count=segment['bytes'])
        return packed.reshape(part['planes'],MASK_SHAPE_ZYX[1],header['packed_width'])

    def __getitem__(self,selection):
        z,y,x = selection
        first,last = x.start//8,(x.stop+7)//8
        blocks = []
        for part in self.parts:
            start = part['first_z']
            lo,hi = max(z.start,start),min(z.stop,start+part['planes'])
            if lo < hi:
                subset = self.read(part['url'])[lo-start:hi-start,y,first:last]
                decoded = np.unpackbits(subset,axis=-1,bitorder='little')
                blocks.append(decoded[...,x.start-first*8:x.stop-first*8])
        if sum(len(b) for b in blocks) != z.stop-z.start:
            raise ValueError('Native slab range is incomplete')
        return np.concatenate(blocks)


def fit_component(native,row):
    """Apply the archived envelope-fit rule on original face-connected zeros."""
    low = np.asarray([float(row[f'min_{axis}']) for axis in 'xyz'])
    high = np.asarray([float(row[f'max_{axis}']) for axis in 'xyz'])
    first = np.maximum(0,np.floor((low-ORIGIN)/PITCH).astype(int)[::-1]-3)
    last = np.minimum(MASK_SHAPE_ZYX,np.ceil((high-ORIGIN)/PITCH).astype(int)[::-1]+4)
    if np.prod(last-first) > MAX_CROP_VOXELS:
        return None,'oversize mesh envelope'
    if np.any(last <= first):
        return None,'invalid mesh envelope'
    labels,count = ndimage.label(native[tuple(slice(a,b) for a,b in zip(first,last))]==0,
                                structure=CONNECTIVITY)
    exterior = np.zeros(count+1,dtype=bool)
    for axis in range(3):
        exterior[np.unique(np.take(labels,[0,labels.shape[axis]-1],axis=axis))] = True
    best = None
    expected = np.r_[low,high]
    for number,box in enumerate(ndimage.find_objects(labels),1):
        if exterior[number] or box is None:
            continue
        xyz_low = ORIGIN+(first+np.array([b.start for b in box]))[::-1]*PITCH-PITCH*.5
        xyz_high = ORIGIN+(first+np.array([b.stop-1 for b in box]))[::-1]*PITCH+PITCH*.5
        error = np.abs(np.r_[xyz_low,xyz_high]-expected)
        if error.max() > 2*PITCH+1e-5:
            continue
        score = float(error.sum())
        if best is None or score < best[0]:
            best = score,number,box
    if best is None:
        return None,'no matching sealed mask component'
    score,number,box = best
    base = first+np.array([b.start for b in box])-1
    return (np.pad(labels[box]==number,1),base,score),None


def symmetric_graph(size, pairs, values):
    a,b = pairs.T
    return csr_matrix((np.r_[values, values], (np.r_[a,b], np.r_[b,a])),shape=(size,size))


def path_to_source(end, predecessor):
    path = [int(end)]
    while predecessor[path[-1]] >= 0:
        path.append(int(predecessor[path[-1]]))
    return np.asarray(path[::-1])


def cross_section_ratio(path, radii, tree):
    ratios = []
    for i in np.linspace(1,len(path)-2,min(7,len(path)-2),dtype=int):
        tangent = (path[min(i+2,len(path)-1)] - path[max(0,i-2)]).astype(float)
        length = np.linalg.norm(tangent)
        if length < 1:
            continue
        tangent /= length
        nearby = tree.data[tree.query_ball_point(path[i],max(2.5,2.5*radii[i]))] - path[i]
        cut = nearby[np.abs(nearby @ tangent) <= .65]
        if len(cut) < 5:
            continue
        plane = cut - (cut @ tangent)[:,None]*tangent
        e = np.linalg.eigvalsh(np.cov(plane.T))
        ratios.append(float(e[2]/max(e[1],1e-4)))
    return float(np.median(ratios)) if ratios else None


def quantify(path, cavity, distance, void_tree):
    if len(path) < 5:
        return None
    if not cavity[tuple(path.T)].all():
        raise ValueError('A centreline sample exits the fitted native cavity')
    steps = np.diff(path,axis=0)
    if np.abs(steps).max() > 1:
        raise ValueError('A centreline step skips native voxels')
    length = np.linalg.norm(steps,axis=1).sum()*PITCH
    chord = np.linalg.norm(path[-1]-path[0])*PITCH
    radii = distance[tuple(path.T)]
    diameter = 2*np.median(radii)*PITCH
    if chord < MIN_CHORD_MM or length/diameter < MIN_ASPECT or chord/length < .35:
        return None
    ratio = cross_section_ratio(path,radii,void_tree)
    if ratio is not None and ratio > MAX_TRANSVERSE_RATIO:
        return None
    return {
        'trace_length_mm': round(float(length),6),
        'trace_chord_mm': round(float(chord),6),
        'median_native_diameter_mm': round(float(diameter),6),
        'transverse_variance_ratio': None if ratio is None else round(ratio,4),
        'diameter_profile_mm': np.round(2*radii*PITCH,6).tolist()
    }


def find_paths(cavity, previous=()):
    void = np.argwhere(cavity)
    if len(void) < 12:
        return [], 'small void'
    skeleton = np.argwhere(skeletonize(cavity,method='lee')).astype(np.int32)
    if len(skeleton) < 5:
        return [], 'short medial skeleton'
    pairs = cKDTree(skeleton).query_pairs(np.sqrt(3)+1e-6,output_type='ndarray')
    if not len(pairs):
        return [], 'no medial graph edges'
    distance = ndimage.distance_transform_edt(cavity)
    radii = distance[tuple(skeleton.T)]
    steps = np.linalg.norm(skeleton[pairs[:,0]]-skeleton[pairs[:,1]],axis=1)
    # A wall-distance cost discourages thin shortcuts in the medial graph.
    penalty = 1+np.minimum(radii[pairs[:,0]],radii[pairs[:,1]])**-2
    graph = symmetric_graph(len(skeleton),pairs,steps*penalty)
    _, labels = connected_components(graph,directed=False)
    group = np.flatnonzero(labels == np.bincount(labels).argmax())
    if len(group) < 5:
        return [], 'small medial component'
    if len(group) != len(skeleton):
        skeleton,radii = skeleton[group],radii[group]
        graph = graph[group][:,group]
    _, pred = dijkstra(graph,directed=False,indices=int(radii.argmax()),return_predecessors=True)
    children = np.flatnonzero(pred >= 0)
    if len(children) != len(skeleton)-1:
        raise ValueError('Expected one connected medial predecessor tree')
    pairs = np.c_[children,pred[children]]
    steps = np.linalg.norm(skeleton[children]-skeleton[pred[children]],axis=1)
    tree = symmetric_graph(len(skeleton),pairs,steps)
    ends = np.flatnonzero(np.diff(graph.indptr) == 1)
    loop_fallback = len(ends)<2
    if loop_fallback:
        # Closed or richly interconnected skeletons have no reliable tips.
        # Extrema provide path anchors without asserting loop anatomy.
        ends = np.unique(np.r_[skeleton.argmin(axis=0),skeleton.argmax(axis=0)])
    if len(ends)<2:
        return [], 'insufficient medial anchors'
    out = []
    void_tree = cKDTree(void)
    by_coord = {tuple(p):i for i,p in enumerate(skeleton)}
    used = {by_coord[tuple(p)] for p in previous if tuple(p) in by_coord}
    if not used:
        first = ends[dijkstra(tree,directed=False,indices=ends[0])[ends].argmax()]
        length,pred = dijkstra(tree,directed=False,indices=first,return_predecessors=True)
        ids = path_to_source(ends[length[ends].argmax()],pred)
        q = quantify(skeleton[ids],cavity,distance,void_tree)
        if q is None:
            return [], 'compact, short, or sheet-like medial route'
        if not len(previous):
            out.append((skeleton[ids],q,'medial path',loop_fallback))
        used.update(map(int,ids))
    for _ in range(MAX_BRANCHES):
        length,pred,_ = dijkstra(tree,directed=False,indices=sorted(used),
                                return_predecessors=True,min_only=True)
        end = int(ends[length[ends].argmax()])
        if length[end]*PITCH < MIN_CHORD_MM:
            break
        ids = path_to_source(end,pred)
        q = quantify(skeleton[ids],cavity,distance,void_tree)
        if q is not None:
            out.append((skeleton[ids],q,'medial branch',loop_fallback))
        used.update(map(int,ids))
    return out, None


def synthetic_checks():
    z,y,x = np.indices((48,48,48))
    straight = ((x-24)**2+(y-24)**2<=9)&(5<=z)&(z<=41)
    sphere = (x-24)**2+(y-24)**2+(z-24)**2<=64
    thin_sheet = (x==23)&(5<=y)&(y<=43)&(5<=z)&(z<=43)
    coords = np.stack([z,y,x],axis=-1)
    def segment(a,b):
        a,b = np.asarray(a),np.asarray(b)
        line = b-a
        pos = np.clip(((coords-a)@line)/(line@line),0,1)
        return np.sum((coords-a-pos[...,None]*line)**2,axis=-1)<=9
    fork = (segment([5,23,23],[22,23,23]) |
            segment([22,23,23],[41,12,23]) |
            segment([22,23,23],[41,35,23]))
    cases = {name: len(find_paths(grid)[0]) for name,grid in
             dict(straight=straight,fork=fork,sphere=sphere,thin_sheet=thin_sheet).items()}
    if cases['straight']!=1 or cases['fork']<2 or any(cases[n] for n in ('sphere','thin_sheet')):
        raise ValueError(f'Synthetic checks failed: {cases}')
    return cases


def run(args):
    checks = synthetic_checks()
    native = PackedNativeSlabs(args.slabs)
    prior = json.loads(args.prior.read_text())
    original_digest = digest(args.mha)
    if original_digest != prior['original_mha_sha256']:
        raise ValueError('Original specimen mask checksum mismatch')
    origin = ORIGIN
    known = defaultdict(list)
    for trace in prior['traces']:
        points = np.asarray(trace['points_registered_native_xyz_mm'])
        lattice = np.rint((points-origin)/PITCH).astype(int)[:,::-1]
        if np.max(np.abs(origin+lattice[:,::-1]*PITCH-points))>1e-5:
            raise ValueError('A previous trace is not on the native lattice')
        known[trace['mesh_component']].extend(lattice.tolist())
    envelopes = []
    opener = gzip.open if args.envelopes.suffix == '.gz' else open
    with opener(args.envelopes,'rt',newline='') as f:
        for row in csv.DictReader(f):
            low = np.array([float(row[f'min_{axis}']) for axis in 'xyz'])
            high = np.array([float(row[f'max_{axis}']) for axis in 'xyz'])
            span = np.linalg.norm(high-low)
            if span >= MIN_ENVELOPE_MM:
                envelopes.append((float((low[2]+high[2])/2),float(span),row))
    envelopes.sort(key=lambda e:e[0])
    selected = set()
    rejected = Counter()
    additions = []
    matched_previous = 0
    for i,(_,span,row) in enumerate(envelopes,1):
        if i%500==0:
            print(f'Native envelopes {i}/{len(envelopes)} · {len(additions)} graph paths',flush=True)
        info, reason = fit_component(native,row)
        if info is None:
            rejected[reason]+=1
            continue
        cavity,base,fit = info
        number=int(row['mesh_component'])
        identity = (tuple(base),cavity.shape,hashlib.sha256(np.packbits(cavity).tobytes()).digest())
        if identity in selected:
            rejected['duplicate sealed label envelope'] += 1
            continue
        selected.add(identity)
        old = np.asarray(known.get(number,()),dtype=int).reshape(-1,3)-base
        old = old[np.all((0<=old)&(old<np.array(cavity.shape)),axis=1)]
        old = old[cavity[tuple(old.T)]]
        matched_previous += bool(len(old))
        paths,reason = find_paths(cavity,old)
        if reason:
            rejected[reason]+=1
        for path,q,kind,fallback in paths:
            absolute = path+base
            # Recheck each path against the decoded native mask, independently
            # of the fitted component labels and medial graph construction.
            lo,hi = absolute.min(axis=0),absolute.max(axis=0)+1
            original = native[tuple(slice(a,b) for a,b in zip(lo,hi))]
            if original[tuple((absolute-lo).T)].any():
                raise ValueError('A path intersects selected native CT material')
            additions.append({
                'mesh_component':number,
                'mask_component_voxels':int(cavity.sum()),
                'bounding_fit_sum_abs_mm':round(float(fit),6),
                'envelope_diagonal_mm':round(span,6),
                'graph_class':kind,
                'used_extremal_seeds':bool(fallback),
                'points_registered_native_xyz_mm':np.round(origin+absolute[:,::-1]*PITCH,6).tolist(),
                **q
            })
    additions.sort(key=lambda t:(t['mesh_component'],t['graph_class'],-t['trace_length_mm']))
    traces = prior['traces']+additions
    for i,t in enumerate(traces,1):
        t['id']=i
    old_count = len(prior['traces'])
    new_ids = set(t['mesh_component'] for t in additions)-known.keys()
    summary = {
        'envelopes_tested':len(envelopes),
        'verified_sealed_native_labels':len(selected),
        'original_catalogue_traces':old_count,
        'earlier_subset_traces':prior['survey']['earlier_subset_traces'],
        'traces_displayed':len(traces),
        'additional_fine_candidates':len(traces)-prior['survey']['earlier_subset_traces'],
        'new_medial_graph_paths':len(additions),
        'new_medial_graph_branches':sum(t['graph_class']=='medial branch' for t in additions),
        'new_component_envelope_ids':len(new_ids),
        'known_components_matched':matched_previous,
        'synthetic_path_counts':checks,
        'rejections':dict(rejected)
    }
    audit = {
        'name':'Wall-distance weighted medial graph survey',
        'input_mha_sha256':original_digest,
        'input_native_slab_metadata_sha256':digest(args.slabs/'native-mask.json'),
        'input_envelope_csv_sha256':digest(args.envelopes),
        'input_previous_catalogue_sha256':digest(args.prior),
        'envelope_min_diagonal_mm':MIN_ENVELOPE_MM,
        'crop_max_voxels':MAX_CROP_VOXELS,
        'minimum_chord_mm':MIN_CHORD_MM,
        'minimum_length_over_median_diameter':MIN_ASPECT,
        'minimum_chord_over_length':.35,
        'maximum_median_transverse_variance_ratio':MAX_TRANSVERSE_RATIO,
        'branches_per_medial_tree_cap':MAX_BRANCHES,
        'scope':('Finite envelope-indexed survey of sealed native labels at one segmentation threshold. '
                 'Open channels, subvoxel features and biological identity lie outside this survey.'),
        'references':['https://doi.org/10.1006/cgip.1994.1042','https://doi.org/10.1038/s41598-019-46081-3'],
        'survey':summary
    }
    record = dict(prior,traces=traces,survey=summary,graph_audit=audit,
                  method=('A sealed-label survey adds wall-distance weighted medial trees to the preserved catalogue. '
                          'Lee thinning supplies candidate nodes. Shortest predecessor routes favour wider links. '
                          'Physical-length trunks and terminal branches pass chord, slenderness and sampled transverse-variance checks. '
                          'Every centreline sample is verified against the original mask.'),
                  interpretation='Candidate paths through closed CT voids, without an anatomical, tissue or complete-network claim.')
    args.output.write_text(json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n')
    audit['output_catalogue_sha256']=digest(args.output)
    args.audit.write_text(json.dumps(audit,indent=2)+'\n')
    print(json.dumps(summary,indent=2),flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mha',type=Path,default=ROOT/'full_3D/Megalodon_FullCT_SpecimenMask_18um.mha')
    parser.add_argument('--slabs',type=Path,default=INTERACTIVE/'review/run001/data')
    parser.add_argument('--envelopes',type=Path,default=INTERACTIVE/'review/microtubes/inner-shells.csv')
    parser.add_argument('--prior',type=Path,default=PAPER/'numerics/coupled_ct_submodels/native-microtubes-fine.json')
    parser.add_argument('--output',type=Path,default=Path(__file__).with_name('native-microtubes-graph.json'))
    parser.add_argument('--audit',type=Path,default=Path(__file__).with_name('native-microtubes-graph-audit.json'))
    parser.add_argument('--self-test',action='store_true')
    args=parser.parse_args()
    if args.self_test:
        print(synthetic_checks())
    else:
        run(args)
