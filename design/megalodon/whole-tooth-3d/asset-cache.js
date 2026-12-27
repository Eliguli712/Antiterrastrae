// Verified compressed objects share one on-device store across viewer versions.
// Decoded geometry and voxel fields remain in their own bounded working sets.
const CACHE_NAME = 'megalodon-native-lossless-r15';
const VERIFIED_HEADER = 'x-native-source-sha256';
const DIGEST = /^[0-9a-f]{64}$/;
const PUBLICATION_KEY = '/design/megalodon/.native-source-r15/whole-tooth-publication';
const flights = new Map();
let writesBlocked = false;

export function useSessionAssets() {
  writesBlocked = true;
}

function descriptor(record) {
  if (!record || !DIGEST.test(record.sha256) ||
      !Number.isSafeInteger(record.bytes) || record.bytes <= 0) {
    throw new Error('Invalid verified asset descriptor');
  }
  return { sha256: record.sha256, bytes: record.bytes };
}

function objectId(record) {
  return `${record.sha256}/${record.bytes}`;
}

function objectKey(record) {
  // Also used by the gallery's earlier surface gateway and service worker.
  return new URL(`/design/megalodon/.native-source-r15/${record.sha256}`, location.origin).href;
}

function completeKey(version) {
  return new URL(`/design/megalodon/.native-source-r15/complete/${version}`, location.origin).href;
}

async function digest(bytes) {
  const result = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function openCache() {
  try {
    return globalThis.caches ? await caches.open(CACHE_NAME) : null;
  } catch {
    return null;
  }
}

async function matches(bytes, record) {
  return bytes.byteLength === record.bytes && await digest(bytes) === record.sha256;
}

async function publicationRecord(cache) {
  try {
    return await (await cache.match(PUBLICATION_KEY))?.json();
  } catch {
    return null;
  }
}

async function hasPublishedObjects(cache,saved) {
  if (!DIGEST.test(saved?.version) || !saved.catalogue || !Array.isArray(saved.digests) || !saved.digests.length) return false;
  try {
    const keys=new Set((await cache.keys()).map(request=>request.url));
    return keys.has(completeKey(saved.version)) && saved.digests.every(sha256=>DIGEST.test(sha256)&&keys.has(objectKey({sha256})));
  } catch {
    return false;
  }
}

/** Return the saved release only while the completion marker and its objects exist. */
export async function readVerifiedPublication() {
  const cache=await openCache();
  if (!cache) return null;
  const saved=await publicationRecord(cache);
  return await hasPublishedObjects(cache,saved) ? saved : null;
}

/** Switch the active catalogue only after its complete cache has been committed. */
export async function activateVerifiedPublication(catalogue, result, previousVersion) {
  if (!result.persistent || !catalogue || !result.digests.length) return false;
  const cache=await openCache();
  if (!cache) return false;
  const activate=async()=>{
    try {
      const previous=await publicationRecord(cache);
      // Another viewer may have committed a release while this one staged.
      // An evicted release can be replaced, but a complete one stays active.
      if (previous?.version!==previousVersion && previous?.version!==result.version &&
          await hasPublishedObjects(cache,previous)) return false;
      if (previous?.version===result.version && !catalogueChanged(previous.catalogue,catalogue)) return true;
      const {version,digests}=result;
      const publication={version,digests,catalogue};
      if (!await hasPublishedObjects(cache,publication)) return false;
      await cache.put(PUBLICATION_KEY,Response.json(publication));
      void globalThis.navigator?.storage?.persist?.().catch(() => {});
      return true;
    } catch {
      return false;
    }
  };
  return globalThis.navigator?.locks
    ? navigator.locks.request('native-r15:whole-tooth-publication',activate)
    : activate();
}

export function catalogueChanged(current,incoming) {
  const entries=Object.entries(incoming);
  return entries.length!==Object.keys(current).length || entries.some(([path,next])=>{
    const previous=current[path];
    return previous?.sha256!==next.sha256 || previous?.bytes!==next.bytes;
  });
}

async function readSizedBody(response, size, signal) {
  const buffer = new Uint8Array(size);
  if (!response.body) throw new Error('Verified asset has no response body');
  const reader = response.body.getReader();
  let offset = 0;
  let complete = false;
  try {
    for (;;) {
      signal.throwIfAborted();
      const {done,value} = await reader.read();
      if (done) break;
      if (value.byteLength > size - offset) throw new Error('Verified asset exceeds its declared byte count');
      buffer.set(value, offset);
      offset += value.byteLength;
    }
    complete = true;
  } finally {
    if (!complete) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (offset !== size) throw new Error('Verified asset is shorter than its declared byte count');
  return buffer.buffer;
}

async function loadObject(url, record, signal) {
  const load = async () => {
    signal.throwIfAborted();
    const cache = await openCache();
    const key = cache && objectKey(record);
    if (cache) {
      let bytes;
      try {
        const saved = await cache.match(key);
        if (saved) bytes = await readSizedBody(saved, record.bytes, signal);
      } catch {
        // Storage can become inaccessible while an earlier version is in use.
      }
      if (bytes && await matches(bytes, record)) {
        signal.throwIfAborted();
        return { bytes, fromCache: true, stored: true };
      }
    }

    const path=new URL(url,location.href).pathname;
    let bytes;
    try {
      const response=await fetch(url,{signal,cache:'no-store'});
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      bytes=await readSizedBody(response, record.bytes, signal);
    } catch(error) {
      signal.throwIfAborted();
      throw new Error(`Could not read ${path}. ${error.message}`,{cause:error});
    }
    if (!await matches(bytes, record)) throw new Error(`Verified asset size or SHA-256 mismatch for ${path}`);
    signal.throwIfAborted();

    let stored = false;
    if (cache && !writesBlocked) {
      try {
        // CacheStorage publishes the replacement only after the whole body has been written.
        const headers = { 'Content-Type': 'application/octet-stream', [VERIFIED_HEADER]: record.sha256 };
        await cache.put(key, new Response(bytes, { headers }));
        stored = true;
      } catch {
        // Stop retrying writes in this session. Existing objects remain readable.
        writesBlocked = true;
      }
    }
    signal.throwIfAborted();
    return { bytes, fromCache: false, stored };
  };
  return globalThis.navigator?.locks
    ? navigator.locks.request(`native-r15:${record.sha256}`, { signal }, load)
    : load();
}

function untilAborted(promise, signal) {
  if (!signal) return promise;
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      error => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
    );
  });
}

async function sharedObject(url, record, signal, read = false) {
  signal?.throwIfAborted();
  const id = objectId(record);
  let flight = flights.get(id);
  if (!flight) {
    const controller = new AbortController();
    const promise = loadObject(url, record, controller.signal);
    flight = { controller, promise, users: 0 };
    flights.set(id, flight);
    const clear = () => {
      if (flights.get(id) === flight) flights.delete(id);
    };
    promise.then(clear, clear);
  }
  flight.users++;
  try {
    const result = await untilAborted(flight.promise, signal);
    signal?.throwIfAborted();
    // Concurrent consumers receive private buffers. The last can take the
    // completed request's buffer once no other consumer can observe it.
    return read ? (flight.users === 1 ? result.bytes : result.bytes.slice(0)) : result;
  } finally {
    flight.users--;
    if (!flight.users && flights.get(id) === flight) {
      flights.delete(id);
      flight.controller.abort();
    }
  }
}

/** Return a private buffer after checking its declared byte count and digest. */
export async function readVerifiedAsset(url, record, signal) {
  return sharedObject(url, descriptor(record), signal, true);
}

/**
 * Stage a complete data version without evicting another tab's working assets.
 * The completion marker is written only after every unique object is verified
 * and stored. It is not a shortcut around checking for browser-side evictions.
 */
export async function preloadVerifiedAssets(entries, { signal, onProgress, concurrency = 3, requireStorage = false } = {}) {
  signal?.throwIfAborted();
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error('Invalid preload concurrency');
  const unique = new Map();
  for (const entry of entries) {
    const record = descriptor(entry);
    unique.set(objectId(record), { url: entry.url, ...record });
  }
  const assets = Array.from(unique.values());
  const totalBytes = assets.reduce((sum, record) => sum + record.bytes, 0);
  const digests = assets.map(record=>record.sha256);
  const version = await digest(new TextEncoder().encode(Array.from(unique.keys()).sort().join('\n')));
  let cache, cached;
  if (requireStorage) {
    cache=await openCache();
    if (!cache) throw Object.assign(new Error('Persistent device storage is unavailable.'),{name:'AssetStorageError'});
    const keys=await cache.keys().catch(()=>null);
    if (!keys) throw Object.assign(new Error('Persistent device storage is unavailable.'),{name:'AssetStorageError'});
    cached=new Set(keys.map(request=>request.url));
    const missing=assets.reduce((sum,asset)=>sum+(cached.has(objectKey(asset))?0:asset.bytes),0);
    signal?.throwIfAborted();
    if(!missing && cached.has(completeKey(version))) {
      const ready={done:assets.length,total:assets.length,bytes:totalBytes,totalBytes,cacheHits:assets.length,cachedBytes:totalBytes};
      onProgress?.(ready);
      return {...ready,version,digests,persistent:true};
    }
    if (writesBlocked) throw Object.assign(new Error('Persistent device storage is unavailable.'),{name:'AssetStorageError'});
    const estimate=await globalThis.navigator?.storage?.estimate?.().catch(()=>null);
    if (Number.isFinite(estimate?.quota) && Number.isFinite(estimate?.usage) && estimate.quota-estimate.usage<missing) {
      throw Object.assign(new Error('Device storage is too small for the complete cache.'),{name:'AssetStorageError'});
    }
  }
  const progress = { done: 0, total: assets.length, bytes: 0, totalBytes, cacheHits: 0, cachedBytes: 0 };
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', abort, { once: true });

  let next = 0;
  let persistent = true;
  let lastProgress = -Infinity;
  try {
    signal?.throwIfAborted();
    const worker = async () => {
      try {
        while (next < assets.length) {
          const entry = assets[next++];
          const key = cached && objectKey(entry);
          const saved = cached?.has(key) ? await cache.match(key).catch(() => null) : null;
          const stamped = saved?.headers.get(VERIFIED_HEADER) === entry.sha256;
          // The bundled viewers stamp entries after verification. An existing
          // stamp qualifies for inventory reuse. Actual reads still check the
          // body, even for entries in a completed version.
          if (saved?.body) void saved.body.cancel().catch(() => {});
          const { fromCache, stored } = stamped
            ? { fromCache: true, stored: true }
            : await sharedObject(entry.url, entry, controller.signal);
          controller.signal.throwIfAborted();
          if (requireStorage && !stored) throw Object.assign(new Error('The device could not retain the complete cache.'),{name:'AssetStorageError'});
          persistent &&= stored;
          progress.done++;
          progress.bytes += entry.bytes;
          if (fromCache) {
            progress.cacheHits++;
            progress.cachedBytes += entry.bytes;
          }
          const now = performance.now();
          if (onProgress && (progress.done === progress.total || now - lastProgress >= 100)) {
            lastProgress = now;
            onProgress({ ...progress });
          }
        }
      } catch (error) {
        controller.abort(error);
        throw error;
      }
    };
    const outcomes = await Promise.allSettled(Array.from({ length: Math.min(concurrency, assets.length) }, worker));
    const failure = outcomes.find(outcome => outcome.status === 'rejected');
    if (failure) throw failure.reason;
    controller.signal.throwIfAborted();

    if (persistent) {
      cache ??= await openCache();
      const marker = { version, objects: assets.length, bytes: totalBytes };
      try {
        if (!cache) persistent = false;
        else {
          controller.signal.throwIfAborted();
          const key = completeKey(version);
          if (!await cache.match(key)) {
            controller.signal.throwIfAborted();
            await cache.put(key, Response.json(marker));
          }
        }
      } catch {
        persistent = false;
      }
    }
    controller.signal.throwIfAborted();
    return { ...progress, version, digests, persistent };
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}
