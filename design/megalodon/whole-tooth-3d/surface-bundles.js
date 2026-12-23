export const SURFACE_BASE = 'https://raw.githubusercontent.com/Eliguli712/Antiterrastrae/6b67de5136e47d080e7828d1d8d70e13c2e41181/assets/native-interactive-r15/';
export const SURFACE_MANIFEST_URL = `${SURFACE_BASE}compact-native.json`;

const SCHEMA = 'native74-lossless-grid-v1';
const FACE_COUNT = 74_293_846;
const HALF_VOXEL_MM = 0.009;
// The archive stores absolute scanner XYZ. The registered center of voxel 0 is
// [7.056, 1.368, 1.368] in this frame. Subtract the voxel's lower grid corner
// for ParOSol's relative XYZ. The MHA's DICOM origin is a different frame.
export const SOLVER_ORIGIN_XYZ = [7.056, 1.368, 1.368].map(value => value - HALF_VOXEL_MM);
const LITTLE_ENDIAN = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;
const SHA256 = /^[a-f0-9]{64}$/;

async function checkedDigest(buffer, expected, description) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw new Error(`${description} SHA-256 mismatch`);
}

function segment(buffer, payload, descriptor, Type, length, name) {
  const byteLength = length * Type.BYTES_PER_ELEMENT;
  const dtype = Type === Uint16Array ? 'uint16' : 'uint8';
  if (!descriptor || descriptor.dtype !== dtype || descriptor.bytes !== byteLength ||
      !Number.isSafeInteger(descriptor.offset) || descriptor.offset < 0 ||
      descriptor.offset > buffer.byteLength - payload - byteLength) {
    throw new Error(`Invalid native surface segment ${name}`);
  }
  const start = payload + descriptor.offset;
  if (Type === Uint8Array || (LITTLE_ENDIAN && start % 2 === 0)) {
    return new Type(buffer, start, length);
  }
  const view = new DataView(buffer, start, byteLength);
  return Uint16Array.from({ length }, (_, index) => view.getUint16(index * 2, true));
}

export async function readSurfaceBundle(chunk, signal, compactColor = null) {
  const match = /^native-(\d{2})\.bin\.gz$/.exec(chunk?.url);
  const number = match ? Number(match[1]) : -1;
  const firstFace = number * 1_000_000;
  if (number < 0 || firstFace >= FACE_COUNT || chunk.source_first_face !== firstFace ||
      chunk.triangles !== Math.min(1_000_000, FACE_COUNT - firstFace) ||
      !Number.isInteger(chunk.meshlets) || chunk.meshlets < 1 || chunk.meshlets > 100 ||
      !Number.isSafeInteger(chunk.bytes) || chunk.bytes < 18 ||
      !Number.isSafeInteger(chunk.decoded_bytes) || chunk.decoded_bytes < 8 ||
      !SHA256.test(chunk.sha256) || !SHA256.test(chunk.decoded_sha256)) {
    throw new Error('Invalid original-surface bundle manifest entry');
  }

  const response = await fetch(new URL(chunk.url, SURFACE_BASE), { signal });
  if (!response.ok) throw new Error(`Original surface bundle HTTP ${response.status}`);
  const compressed = await response.arrayBuffer();
  if (compressed.byteLength !== chunk.bytes) throw new Error('Compressed surface bundle size mismatch');
  await checkedDigest(compressed, chunk.sha256, 'Compressed surface bundle');
  signal?.throwIfAborted();
  const decoded = await new Response(new Blob([compressed]).stream()
    .pipeThrough(new DecompressionStream('gzip'), { signal })).arrayBuffer();
  if (decoded.byteLength !== chunk.decoded_bytes) throw new Error('Decoded surface bundle size mismatch');
  await checkedDigest(decoded, chunk.decoded_sha256, 'Decoded surface bundle');
  signal?.throwIfAborted();

  const headerLength = new DataView(decoded).getUint32(0, true);
  const payload = 4 + Math.ceil(headerLength / 4) * 4;
  if (headerLength === 0 || payload >= decoded.byteLength) throw new Error('Invalid surface bundle header size');
  const header = JSON.parse(new TextDecoder('utf-8', { fatal: true })
    .decode(new Uint8Array(decoded, 4, headerLength)));
  if (header.schema !== SCHEMA || header.half_voxel_mm !== HALF_VOXEL_MM ||
      header.source_first_face !== firstFace || header.triangles !== chunk.triangles ||
      !Array.isArray(header.meshlets) || header.meshlets.length !== chunk.meshlets || !header.segments) {
    throw new Error('Surface bundle header does not match the source manifest');
  }

  let nextFace = firstFace;
  const seen = new Set();
  const meshlets = header.meshlets.map(mesh => {
    const { prefix, vertices, triangles, source_first_face: sourceFirstFace } = mesh;
    if (!/^m\d{2}$/.test(prefix) || seen.has(prefix) || sourceFirstFace !== nextFace ||
        !Number.isInteger(vertices) || vertices < 3 || vertices > 65_536 ||
        !Number.isInteger(triangles) || triangles < 1 || triangles > 100_000) {
      throw new Error('Invalid original meshlet sequence');
    }
    seen.add(prefix);
    nextFace += triangles;
    const read = (suffix, Type, length) => {
      const name = `${prefix}_${suffix}`;
      return segment(decoded, payload, header.segments[name], Type, length, name);
    };
    const grid = read('grid', Uint16Array, vertices * 3);
    const indices = read('index', Uint16Array, triangles * 3);
    for (const index of indices) {
      if (index >= vertices) throw new Error(`Original triangle references a missing vertex in ${prefix}`);
    }
    if (compactColor !== null) {
      const archived = compactColor === '50' || compactColor === '100';
      return { grid: grid.slice(), indices: indices.slice(), sourceFirstFace,
        rgb: archived ? read(`c${compactColor}`, Uint8Array, grid.length).slice() : null };
    }
    const positions = new Float32Array(grid.length);
    for (let i = 0; i < grid.length; i += 3) {
      positions[i] = grid[i] * HALF_VOXEL_MM - SOLVER_ORIGIN_XYZ[0];
      positions[i + 1] = grid[i + 1] * HALF_VOXEL_MM - SOLVER_ORIGIN_XYZ[1];
      positions[i + 2] = grid[i + 2] * HALF_VOXEL_MM - SOLVER_ORIGIN_XYZ[2];
    }
    return { positions, indices, rgb50: read('c50', Uint8Array, grid.length),
      rgb100: read('c100', Uint8Array, grid.length), sourceFirstFace };
  });
  if (nextFace !== firstFace + chunk.triangles) throw new Error('Incomplete original surface face coverage');
  return meshlets;
}
