const root = new URL('./data/stress-voxels/', import.meta.url);
const cache = new Map();
const cacheSize = 2;

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readChecked(manifest, record, signal) {
  const base = manifest.asset_commit
    ? new URL(`https://raw.githubusercontent.com/Eliguli712/Antiterrastrae/${manifest.asset_commit}/`)
    : root;
  const response = await fetch(new URL(record.path, base), {signal});
  if (!response.ok) throw new Error(`Native stress data: HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== record.bytes || await sha256(bytes) !== record.sha256) {
    throw new Error('Native stress asset failed its size or digest check');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'), {signal});
  const values = new Uint8Array(await new Response(stream).arrayBuffer());
  if (values.length !== record.raw_bytes) throw new Error('Incorrect native stress asset length');
  signal?.throwIfAborted();
  return values;
}

export function validateStressManifest(manifest, shapeXYZ, occupied) {
  const [nz,ny,nx] = [...shapeXYZ].reverse();
  if (manifest.schema !== 1 || manifest.encoding !== 'uint8-turbo-log-mpa-zyx-gzip' ||
      manifest.source_job !== 27659146 || (manifest.asset_commit && !/^[a-f0-9]{40}$/.test(manifest.asset_commit)) || manifest.range_MPa.join(',') !== '0.5,500' ||
      manifest.occupied_voxels !== occupied || manifest.shape_zyx.join(',') !== [nz,ny,nx].join(',') ||
      !Number.isInteger(manifest.slab_depth) || manifest.slab_depth < 1 ||
      manifest.slabs.length !== Math.ceil(nz/manifest.slab_depth)) {
    throw new Error('Native stress manifest disagrees with the accepted Torch field');
  }
  let total = 0;
  for (const [i, slab] of manifest.slabs.entries()) {
    const start = i*manifest.slab_depth;
    const stop = Math.min(start+manifest.slab_depth,nz);
    if (slab.z_start !== start || slab.z_stop !== stop || slab.raw_bytes !== (stop-start)*ny*nx ||
        !Number.isSafeInteger(slab.occupied_voxels) || slab.occupied_voxels < 0 || slab.occupied_voxels > slab.raw_bytes) {
      throw new Error('Native stress slabs do not cover the native lattice');
    }
    total += slab.occupied_voxels;
  }
  if (total !== occupied) throw new Error('Native stress slab counts do not match the accepted field');
  return manifest;
}

export function validateStressCuts(cuts, native) {
  const [nz,ny,nx] = native.shape_zyx;
  if (cuts.schema !== 1 || cuts.encoding !== 'uint8-turbo-log-mpa-orthogonal-z-index-width-gzip' ||
      cuts.source_job !== native.source_job ||
      (native.source_manifest_sha256 && cuts.source_manifest_sha256 !== native.source_manifest_sha256) || cuts.shape_zyx.join(',') !== native.shape_zyx.join(',') ||
      cuts.occupied_voxels !== native.occupied_voxels || cuts.range_MPa.join(',') !== native.range_MPa.join(',') ||
      (cuts.asset_commit && !/^[a-f0-9]{40}$/.test(cuts.asset_commit))) {
    throw new Error('Orthogonal stress cuts disagree with the accepted Torch field');
  }
  for (const [axis,width,extent] of [['x',ny,nx],['y',nx,ny]]) {
    const spec=cuts.axes[axis];
    if (spec.width!==width || spec.height!==nz || !Number.isInteger(spec.tile_depth) || spec.tile_depth<1 ||
        spec.tiles.length!==Math.ceil(extent/spec.tile_depth)) throw new Error('Invalid stress cut tiling');
    let occupied=0;
    for (const [i,record] of spec.tiles.entries()) {
      const start=i*spec.tile_depth;
      const stop=Math.min(extent,start+spec.tile_depth);
      if (record.start!==start || record.stop!==stop || record.raw_bytes!==(stop-start)*width*nz ||
          !Number.isSafeInteger(record.occupied_voxels) || record.occupied_voxels<0 ||
          record.occupied_voxels>record.raw_bytes) throw new Error('Incomplete native stress cut stack');
      occupied+=record.occupied_voxels;
    }
    if (occupied!==native.occupied_voxels) throw new Error('Orthogonal stress occupancy count mismatch');
  }
  return cuts;
}

async function readCached(manifest,record,signal) {
  const key = record.sha256;
  let values = cache.get(key);
  if (values) cache.delete(key);
  else values = await readChecked(manifest,record,signal);
  signal?.throwIfAborted();
  cache.set(key,values);
  if (cache.size > cacheSize) cache.delete(cache.keys().next().value);
  return values;
}

export async function readAxialStress(manifest,z,signal) {
  const [nz,ny,nx] = manifest.shape_zyx;
  if (!Number.isInteger(z) || z<0 || z>=nz) throw new Error('Select a valid native axial index');
  const record=manifest.slabs[Math.floor(z/manifest.slab_depth)];
  const values=await readCached(manifest,record,signal);
  const offset = (z-record.z_start)*nx*ny;
  return values.subarray(offset,offset+nx*ny);
}

export async function readStressPlane(manifest,cuts,axis,index,signal) {
  if (axis==='z') return readAxialStress(manifest,index,signal);
  const spec=cuts?.axes[axis];
  if (!spec) throw new Error('The requested native stress axis is unavailable');
  const extent=manifest.shape_zyx[axis==='x'?2:1];
  if (!Number.isInteger(index) || index<0 || index>=extent) throw new Error('Select a valid native cut index');
  const record=spec.tiles[Math.floor(index/spec.tile_depth)];
  const tile=await readCached(cuts,record,signal);
  const {width,height}=spec;
  const depth=record.stop-record.start;
  const result=new Uint8Array(width*height);
  for (let row=0;row<height;row++) {
    const first=(row*depth+index-record.start)*width;
    result.set(tile.subarray(first,first+width),row*width);
  }
  return result;
}

export async function readCropStress(manifest,crop,signal) {
  const [x0,y0,z0] = crop.originXYZ;
  const [nx,ny,nz] = crop.shapeXYZ;
  const imageWidth = manifest.shape_zyx[2];
  const values = new Uint8Array(nx*ny*nz);
  for (let z=0;z<nz;z++) {
    const plane = await readAxialStress(manifest,z0+z,signal);
    for (let y=0;y<ny;y++) {
      const start = (y0+y)*imageWidth+x0;
      values.set(plane.subarray(start,start+nx),(z*ny+y)*nx);
    }
  }
  if (values.some((code,i)=>Boolean(code)!==Boolean(crop.occupied[i]))) {
    throw new Error('Saved native stress does not match this exact CT crop');
  }
  return values;
}

export async function readStressSurface(manifest,geometryBytes,triangles) {
  const source = manifest.overview_surface;
  if (!source || source.triangles !== triangles || await sha256(geometryBytes) !== source.geometry_sha256) {
    throw new Error('Native stress samples do not match the whole-tooth display surface');
  }
  const values = await readChecked(manifest,source);
  if (values.length !== triangles || values.includes(0)) throw new Error('Incomplete stress samples on the display surface');
  return values;
}
