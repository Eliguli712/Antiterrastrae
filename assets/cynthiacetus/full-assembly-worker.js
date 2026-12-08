const ORIGINAL = {
  bytes: 188221976,
  sha256: 'd8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2',
  triangles: 7826442,
  parts: 401,
  nativeVertices: 3912887
};
const FORMAT = 'model/gltf-binary';
const cacheName = 'cynthiacetus-v4-prepared-' + ORIGINAL.sha256;
const checkpointName = cacheName + '-transport';
const preparedKey = new URL('./prepared-' + ORIGINAL.sha256 + '.glb', self.location.href);

function announce(phase, extra) {
  self.postMessage({phase, ...extra});
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function openCache(name) {
  try {
    return await caches.open(name);
  } catch {
    // Private contexts and storage quotas can disable caching.
    return null;
  }
}

async function fetchChecked(url, signal) {
  const response = await fetch(url, {signal, cache: 'no-store'});
  if (!response.ok) throw new Error(`V4 release request failed (${response.status}).`);
  return response;
}

async function inspectAssembly(blob) {
  const header = new DataView(await blob.slice(0, 20).arrayBuffer());
  const jsonBytes = header.getUint32(12, true);
  if (blob.size !== ORIGINAL.bytes || header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== blob.size ||
      header.getUint32(16, true) !== 0x4e4f534a || jsonBytes < 1 || jsonBytes > 1024 * 1024) {
    throw new Error('Unexpected V4 GLB header.');
  }
  const assembly = JSON.parse(await blob.slice(20, 20 + jsonBytes).text());
  const scene = assembly.scenes[assembly.scene ?? 0];
  const visited = new Set();
  const instances = new Set();
  let triangles = 0;
  let nativeVertices = 0;
  function visit(index) {
    if (visited.has(index)) throw new Error('Unexpected node reuse in the V4 scene.');
    visited.add(index);
    const node = assembly.nodes[index];
    if (node.mesh !== undefined) {
      if (instances.has(node.mesh)) throw new Error('Unexpected shared mesh in the V4 scene.');
      instances.add(node.mesh);
      for (const primitive of assembly.meshes[node.mesh].primitives) {
        const positions = assembly.accessors[primitive.attributes.POSITION];
        const count = assembly.accessors[primitive.indices ?? primitive.attributes.POSITION].count;
        if ((primitive.mode ?? 4) !== 4 || !Number.isSafeInteger(count) || count < 3 || count % 3) {
          throw new Error('Unexpected primitive in the V4 scene.');
        }
        triangles += count / 3;
        nativeVertices += positions.count;
      }
    }
    for (const child of node.children ?? []) visit(child);
  }
  scene.nodes.forEach(visit);
  if (triangles !== ORIGINAL.triangles || instances.size !== ORIGINAL.parts ||
      nativeVertices !== ORIGINAL.nativeVertices) {
    throw new Error('The restored V4 scene has an unexpected triangle, vertex, or part count.');
  }
  return {triangles, parts: instances.size, nativeVertices};
}

async function readPrepared(cache) {
  if (!cache) return null;
  try {
    const response = await cache.match(preparedKey);
    if (!response) return null;
    if (response.headers.get('X-Assembly-SHA256') !== ORIGINAL.sha256) throw new Error('Cache key mismatch.');
    const blob = await response.blob();
    const counts = await inspectAssembly(blob);
    return {blob, ...counts, prepared: true, source: 'cache'};
  } catch {
    await cache.delete(preparedKey).catch(() => {});
    return null;
  }
}

async function readManifest(url, signal) {
  const manifest = await (await fetchChecked(url, signal)).json();
  const gzip = manifest.encoding === 'gzip';
  if (manifest.format !== 'chunked-file-v1' || !Array.isArray(manifest.parts) ||
      manifest.parts.length < 1 || manifest.parts.length > 100 ||
      !Number.isSafeInteger(manifest.bytes) || manifest.bytes < 1 || manifest.bytes > ORIGINAL.bytes ||
      (gzip ? manifest.decodedBytes !== ORIGINAL.bytes || manifest.decodedSha256 !== ORIGINAL.sha256
            : manifest.bytes !== ORIGINAL.bytes || manifest.sha256 !== ORIGINAL.sha256)) {
    throw new Error('Unexpected Cynthiacetus V4 manifest.');
  }

  let total = 0;
  const names = new Set();
  for (const part of manifest.parts) {
    if (typeof part.path !== 'string' || !/^[\w.-]+\.bin$/.test(part.path) || names.has(part.path) ||
        !Number.isSafeInteger(part.bytes) || part.bytes < 1 || part.bytes > 16 * 1024 * 1024 ||
        !/^[0-9a-f]{64}$/.test(part.sha256)) {
      throw new Error('Invalid V4 assembly part descriptor.');
    }
    names.add(part.path);
    total += part.bytes;
  }
  if (total !== manifest.bytes) throw new Error('V4 transport length mismatch.');
  return manifest;
}

async function readPart(descriptor, manifestURL, checkpoints, signal) {
  const key = new URL('./transport-' + descriptor.sha256 + '.bin', self.location.href);
  let response;
  if (checkpoints) response = await checkpoints.match(key).catch(() => undefined);
  if (response) {
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength === descriptor.bytes && await sha256(bytes) === descriptor.sha256) return bytes;
    await checkpoints.delete(key).catch(() => {});
  }
  const bytes = await (await fetchChecked(new URL(descriptor.path, manifestURL), signal)).arrayBuffer();
  if (bytes.byteLength !== descriptor.bytes || await sha256(bytes) !== descriptor.sha256) {
    throw new Error('A V4 assembly part failed its SHA-256 checksum.');
  }
  if (checkpoints) await checkpoints.put(key, new Response(bytes)).catch(() => {});
  return bytes;
}

async function readAssembly(manifestURL, signal, checkpoints) {
  const manifest = await readManifest(manifestURL, signal);
  const pending = new Map();
  let received = 0;
  let next = 0;
  const packed = new ReadableStream({
    async pull(output) {
      for (let index = next; index < Math.min(manifest.parts.length, next + 3); index++) {
        if (pending.has(index)) continue;
        const promise = readPart(manifest.parts[index], manifestURL, checkpoints, signal).then(bytes => {
          received += bytes.byteLength;
          announce('fetch', {received, total: manifest.bytes});
          return {bytes};
        }).catch(error => ({error}));
        pending.set(index, promise);
      }
      const {bytes, error} = await pending.get(next);
      if (error) throw error;
      pending.delete(next++);
      output.enqueue(new Uint8Array(bytes));
      if (next === manifest.parts.length) {
        output.close();
        announce('verify');
      }
    }
  });
  const decoded = manifest.encoding === 'gzip'
    ? packed.pipeThrough(new DecompressionStream('gzip'))
    : packed;
  const bytes = await new Response(decoded).arrayBuffer();
  if (bytes.byteLength !== ORIGINAL.bytes || await sha256(bytes) !== ORIGINAL.sha256) {
    throw new Error('The restored GLB does not match the supplied CAD archive.');
  }
  return new Blob([bytes], {type: FORMAT});
}

async function load(manifestURL) {
  const controller = new AbortController();
  try {
    announce('checking');
    const cache = await openCache(cacheName);
    const prepared = await readPrepared(cache);
    if (prepared) {
      announce('ready', prepared);
      return;
    }

    announce('fetch', {received: 0});
    const checkpoints = await openCache(checkpointName);
    const blob = await readAssembly(manifestURL, controller.signal, checkpoints);
    const counts = await inspectAssembly(blob);
    // Save the verified GLB to skip download and decompression on return.
    // Checkpoints can resume a partially completed transfer.
    let saved = false;
    if (cache) {
      announce('saving');
      try {
        await cache.put(preparedKey, new Response(blob, {
          headers: {'Content-Type': FORMAT, 'X-Assembly-SHA256': ORIGINAL.sha256}
        }));
        saved = true;
        await caches.delete(checkpointName).catch(() => {});
      } catch {
        // A full browser quota still permits viewing the verified model.
      }
    }
    announce('ready', {blob, ...counts, prepared: saved, source: 'transport'});
  } catch (error) {
    controller.abort();
    announce('failure', {message: error.message});
  }
}

self.addEventListener('message', event => { void load(new URL(event.data.manifestURL)); }, {once: true});
