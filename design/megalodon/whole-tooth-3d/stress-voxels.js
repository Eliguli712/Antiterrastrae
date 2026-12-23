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

async function readSlab(manifest, z, signal) {
  const record = manifest.slabs[Math.floor(z/manifest.slab_depth)];
  const key = record.sha256;
  let values = cache.get(key);
  if (values) cache.delete(key);
  else values = await readChecked(manifest,record,signal);
  signal?.throwIfAborted();
  cache.set(key,values);
  if (cache.size > cacheSize) cache.delete(cache.keys().next().value);
  return {record,values};
}

export async function readAxialStress(manifest,z,signal) {
  const [nz,ny,nx] = manifest.shape_zyx;
  if (!Number.isInteger(z) || z<0 || z>=nz) throw new Error('Select a valid native axial index');
  const {record,values} = await readSlab(manifest,z,signal);
  const offset = (z-record.z_start)*nx*ny;
  return values.subarray(offset,offset+nx*ny);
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
