import {unpack} from './section-geometry.mjs';

self.onmessage = async ({data: region}) => {
  try {
    const manifest = await fetch(new URL('./section-sources.json', import.meta.url)).then(r => r.json());
    const source = manifest.regions[region];
    const response = await fetch(new URL(source.file, import.meta.url));
    if (!response.ok) throw new Error('Section download: ' + response.status);
    const compressed = await response.arrayBuffer();
    if (compressed.byteLength !== source.bytes) throw new Error('Unexpected section size');
    if (crypto.subtle) {
      const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', compressed));
      if (Array.from(sum, n => n.toString(16).padStart(2, '0')).join('') !== source.sha256) {
        throw new Error('Section checksum mismatch');
      }
    }
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const model = unpack(await new Response(stream).arrayBuffer(), source);
    self.postMessage(model, Object.values(model).filter(ArrayBuffer.isView).map(a => a.buffer));
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
