// A separate, immutable field attachment for the original CT meshlets.
const SHA256 = /^[a-f0-9]{64}$/;
const LOCAL_ROOT = new URL('./data/stress-voxels/', import.meta.url);
const SCHEMA = 'native74-surface-log-stress-u8-v1';

export function validateSurfaceStress(manifest, surface, native) {
  if (manifest?.schema !== SCHEMA ||
      (manifest.asset_commit && !/^[a-f0-9]{40}$/.test(manifest.asset_commit)) ||
      manifest.triangles !== surface.triangles ||
      manifest.source_job !== native.source_job ||
      native.source_manifest_sha256 !== manifest.source_manifest_sha256 ||
      !Array.isArray(manifest.range_MPa) || manifest.range_MPa.join(',') !== native.range_MPa.join(',') ||
      manifest.chunks?.length !== surface.chunks.length) {
    throw new Error('Surface stress provenance does not match the accepted field and CT geometry');
  }
  let vertices = 0;
  for (const [i, record] of manifest.chunks.entries()) {
    const mesh = surface.chunks[i];
    if (record.path !== mesh.url.replace(/\.bin\.gz$/, '.stress.gz') ||
        record.source_first_face !== mesh.source_first_face ||
        record.triangles !== mesh.triangles ||
        record.surface_sha256 !== mesh.sha256 ||
        record.decoded_surface_sha256 !== mesh.decoded_sha256 ||
        !Number.isSafeInteger(record.vertices) || record.vertices < 3 ||
        !Number.isSafeInteger(record.bytes) || record.bytes < 18 ||
        record.raw_bytes !== 2 * record.vertices || !SHA256.test(record.sha256) ||
        record.meshlet_vertices?.length !== mesh.meshlets ||
        !record.meshlet_vertices.every(v => Number.isInteger(v) && v >= 3 && v <= 65536) ||
        record.meshlet_vertices.reduce((total, count) => total + count, 0) !== record.vertices) {
      throw new Error('Surface stress bundle coverage or sampling metadata mismatch');
    }
    vertices += record.vertices;
  }
  if (vertices !== manifest.vertices) throw new Error('Surface stress coverage is incomplete');
  return manifest;
}

export function surfaceStressAsset(manifest, chunk) {
  const id = Math.floor(chunk.source_first_face / 1_000_000);
  const record = manifest.chunks[id];
  if (!record || record.surface_sha256 !== chunk.sha256 ||
      record.source_first_face !== chunk.source_first_face) {
    throw new Error('Selected geometry does not have a matching surface stress bundle');
  }
  const base = manifest.asset_commit
    ? new URL(`https://raw.githubusercontent.com/Eliguli712/Antiterrastrae/${manifest.asset_commit}/`)
    : LOCAL_ROOT;
  return {url: new URL(record.path, base), record};
}

async function fetchBytes(url, _record, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error(`Native surface stress data: HTTP ${response.status}`);
  return response.arrayBuffer();
}

export async function readSurfaceStress(manifest, chunk, parts, {signal, load = fetchBytes} = {}) {
  const {url, record} = surfaceStressAsset(manifest, chunk);
  if (record.meshlet_vertices.length !== parts.length ||
      parts.some((part,i) => part.grid.length !== 3 * record.meshlet_vertices[i])) {
    throw new Error('Surface stress does not match decoded meshlet vertices');
  }
  const bytes = await load(url.href, record, signal);
  if (bytes.byteLength !== record.bytes) throw new Error('Surface stress bundle size mismatch');
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
  if (actual !== record.sha256) throw new Error('Surface stress bundle SHA-256 mismatch');
  signal?.throwIfAborted();
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'),{signal});
  const values = new Uint8Array(await new Response(stream).arrayBuffer());
  if (values.length !== record.raw_bytes || values.includes(0)) {
    throw new Error('Surface stress palette indices do not cover every vertex');
  }
  signal?.throwIfAborted();
  let start = 0;
  return record.meshlet_vertices.map(length => {
    const end = start + length;
    const raw = values.subarray(start,end);
    const blended = values.subarray(record.vertices + start,record.vertices + end);
    start = end;
    return {raw,blended};
  });
}
