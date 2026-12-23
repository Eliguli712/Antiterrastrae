// Verified compressed objects share one on-device store across viewer versions.
// Decoded geometry and voxel fields remain in their own bounded working sets.
const CACHE_NAME = 'megalodon-native-lossless-r15';
const DIGEST = /^[0-9a-f]{64}$/;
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

async function matches(blob, record) {
  return blob.size === record.bytes && await digest(await blob.arrayBuffer()) === record.sha256;
}

async function loadObject(url, record, signal) {
  const load = async () => {
    signal.throwIfAborted();
    const cache = await openCache();
    const key = cache && objectKey(record);
    if (cache) {
      let blob;
      try {
        const saved = await cache.match(key);
        if (saved) blob = await saved.blob();
      } catch {
        // Storage can become inaccessible while an earlier version is in use.
      }
      if (blob && await matches(blob, record)) {
        signal.throwIfAborted();
        return { blob, fromCache: true, stored: true };
      }
    }

    const response = await fetch(url, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`Verified asset HTTP ${response.status}`);
    const blob = await response.blob();
    if (!await matches(blob, record)) throw new Error('Verified asset size or SHA-256 mismatch');
    signal.throwIfAborted();

    let stored = false;
    if (cache && !writesBlocked) {
      try {
        // CacheStorage publishes the replacement only after the whole body has been written.
        const headers = { 'Content-Type': 'application/octet-stream', 'x-native-source-sha256': record.sha256 };
        await cache.put(key, new Response(blob, { headers }));
        stored = true;
      } catch {
        // Stop retrying writes in this session. Existing objects remain readable.
        writesBlocked = true;
      }
    }
    signal.throwIfAborted();
    return { blob, fromCache: false, stored };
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

async function sharedObject(url, record, signal) {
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
    return await untilAborted(flight.promise, signal);
  } finally {
    flight.users--;
    if (!flight.users && flights.get(id) === flight) {
      flights.delete(id);
      flight.controller.abort();
    }
  }
}

/** Return a private buffer. Shared requests and CacheStorage retain only immutable blobs. */
export async function readVerifiedAsset(url, record, signal) {
  const { blob } = await sharedObject(url, descriptor(record), signal);
  signal?.throwIfAborted();
  const bytes = await blob.arrayBuffer();
  signal?.throwIfAborted();
  return bytes;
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
  const version = await digest(new TextEncoder().encode(Array.from(unique.keys()).sort().join('\n')));
  if (requireStorage) {
    const cache=await openCache();
    if (!cache || writesBlocked) throw Object.assign(new Error('Persistent device storage is unavailable.'),{name:'AssetStorageError'});
    const cached=new Set((await cache.keys()).map(request=>request.url));
    const missing=assets.reduce((sum,asset)=>sum+(cached.has(objectKey(asset))?0:asset.bytes),0);
    signal?.throwIfAborted();
    if(!missing && cached.has(completeKey(version))) {
      const ready={done:assets.length,total:assets.length,bytes:totalBytes,totalBytes,cacheHits:assets.length,cachedBytes:totalBytes};
      onProgress?.(ready);
      return {...ready,version,persistent:true};
    }
    const estimate=await navigator.storage?.estimate?.().catch(()=>null);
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
  try {
    signal?.throwIfAborted();
    const worker = async () => {
      try {
        while (next < assets.length) {
          const entry = assets[next++];
          const { fromCache, stored } = await sharedObject(entry.url, entry, controller.signal);
          controller.signal.throwIfAborted();
          if (requireStorage && !stored) throw Object.assign(new Error('The device could not retain the complete cache.'),{name:'AssetStorageError'});
          persistent &&= stored;
          progress.done++;
          progress.bytes += entry.bytes;
          if (fromCache) {
            progress.cacheHits++;
            progress.cachedBytes += entry.bytes;
          }
          onProgress?.({ ...progress });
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
      const cache = await openCache();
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
    return { ...progress, version, persistent };
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}
