"""Sample the archived photograph colours in the registered 100 mm front frame."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import gzip
import json

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

parser=ArgumentParser(description=__doc__)
parser.add_argument("project",type=Path)
parser.add_argument("destination",type=Path)
args=parser.parse_args()
root=args.project/"output"
source=root/"tooth_continuous_surfaces/cache"
vertices=np.load(source/"web_original_ct_vertices.npy",mmap_mode="r")
rgb=np.load(source/"natural_area_weighted_vertex_rgb.npy",mmap_mode="r")
print(vertices.shape,rgb.shape,rgb.dtype,flush=True)
g=json.loads((root/"native_interactive_r15_2026-11-25/review/compact-run002/data/compact-native.json").read_text())
rotation=np.array(g["display_affine_R"])
translation=g["display_affine_T"]-np.array([0,0,136.73910524340096])
step=.25
xmin,zmin=-36,-35
width,height=288,280
depth=np.full(width*height,-np.inf)
colors=np.zeros((width*height,3),dtype=np.uint8)
for start in range(0,len(vertices),800_000):
    xyz=np.array(vertices[start:start+800_000], dtype=np.float64)
    xyz[:,2]*=18/16
    x,y,z=(xyz@rotation.T+translation).T
    ix=np.floor((x-xmin)/step).astype(int)
    iz=np.floor((z-zmin)/step).astype(int)
    good=(ix>=0)&(ix<width)&(iz>=0)&(iz<height)
    index=iz[good]*width+ix[good]
    y=y[good]
    order=np.lexsort((-y,index))
    loc=index[order]
    keep=np.r_[True,loc[1:]!=loc[:-1]] if len(loc) else np.zeros(0,dtype=bool)
    choose=order[keep]
    dest=index[choose]
    save=y[choose]>depth[dest]
    ids=dest[save]
    colors[ids]=rgb[start:start+len(xyz)][good][choose[save]]
    depth[ids]=y[choose[save]]
mask=np.isfinite(depth.reshape(height,width))
nearest=distance_transform_edt(~mask, return_distances=False, return_indices=True)
color=colors.reshape(height,width,3)[tuple(nearest)]
low=gaussian_filter(color.astype(np.float32),sigma=(.95,1.1,0))
output=args.destination
output.mkdir(parents=True,exist_ok=True)
asset=output/"cervical-photo-tone-r23.bin.gz"
payload=np.uint8(np.rint(low)).tobytes()
asset.write_bytes(gzip.compress(payload,compresslevel=6,mtime=0))
audit={
    "texture_size":[width,height],"canonical_mm":[xmin,zmin,step],
    "filled_source_cells":int(mask.sum()),"source_vertex_slots":len(vertices),
    "prior_source":"Registered archived photograph-based RGB values from the unchanged repaired full specimen surface",
    "sampling":"Frontmost vertex per 0.25 mm canonical cell, nearest valid neighbours outside the silhouette, sub-0.3 mm Gaussian tone smoothing",
    "use":"Move the low-frequency tone across the fitted cervical guide while preserving the vertex-specific high-frequency photo detail; no CT or stress data used.",
    "sha256":sha256(payload).hexdigest(),
    "asset_sha256":sha256(asset.read_bytes()).hexdigest(),"decoded_bytes":len(payload)
}
(output/"cervical-photo-tone-r23.json").write_text(json.dumps(audit,indent=2)+"\n")
print(audit,flush=True)
