const DATA_ROOT = new URL('./data/', import.meta.url);
const SHA256 = /^[a-f0-9]{64}$/;
const CACHE_SIZE = 4;
const MAX_SIDE = 64;
const slabCache = new Map();

export const CORNERS = Object.freeze(Array.from({ length: 8 }, (_, i) =>
  Object.freeze([i & 1, (i >>> 1) & 1, i >>> 2])));

// Global Freudenthal split. Each oriented tetrahedron has positive volume.
export const TETRAHEDRA = Object.freeze([
  [0, 1, 3, 7], [0, 5, 1, 7], [0, 3, 2, 7],
  [0, 2, 6, 7], [0, 4, 5, 7], [0, 6, 4, 7],
].map(Object.freeze));

const FACES = [
  { step: [-1, 0, 0], corners: [0, 4, 6, 2] },
  { step: [1, 0, 0], corners: [1, 3, 7, 5] },
  { step: [0, -1, 0], corners: [0, 1, 5, 4] },
  { step: [0, 1, 0], corners: [2, 6, 7, 3] },
  { step: [0, 0, -1], corners: [0, 2, 3, 1] },
  { step: [0, 0, 1], corners: [4, 5, 7, 6] },
];

function checkManifest(manifest) {
  if (manifest?.schema !== 'megalodon-18um-occupancy-v1' ||
      manifest.mask?.encoding !== 'gzip+packbits-lsb-x' ||
      !Array.isArray(manifest.shape_zyx) || manifest.shape_zyx.length !== 3 ||
      manifest.shape_zyx.some(value => !Number.isSafeInteger(value) || value < 1)) {
    throw new Error('Invalid native occupancy manifest');
  }
  const [nz, ny, nx] = manifest.shape_zyx;
  const { slab_depth: depth, row_bytes: rowBytes, slabs } = manifest.mask;
  if (!Number.isSafeInteger(depth) || depth < 1 || rowBytes !== Math.ceil(nx / 8) ||
      !Array.isArray(slabs) || slabs.length !== Math.ceil(nz / depth)) {
    throw new Error('Native occupancy manifest does not cover the voxel lattice');
  }
  for (let i = 0; i < slabs.length; i++) {
    const slab = slabs[i];
    const start = i * depth;
    const name = `mask/z${String(start).padStart(4, '0')}.bin.gz`;
    if (slab?.path !== name || slab.z_start !== start || slab.z_stop !== Math.min(start + depth, nz) ||
        !Number.isSafeInteger(slab.bytes) || slab.bytes < 18 || !SHA256.test(slab.sha256)) {
      throw new Error(`Invalid native occupancy slab at z=${start}`);
    }
  }
  return { nz, ny, nx, depth, rowBytes, slabs };
}

async function readSlab(slab, decodedSize, signal) {
  signal?.throwIfAborted();
  const key = `${slab.path}:${slab.sha256}:${decodedSize}`;
  const cached = slabCache.get(key);
  if (cached) {
    slabCache.delete(key);
    slabCache.set(key, cached);
    return cached;
  }
  const response = await fetch(new URL(slab.path, DATA_ROOT), { signal });
  if (!response.ok) throw new Error(`Native occupancy slab HTTP ${response.status}`);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== slab.bytes) throw new Error('Compressed native occupancy slab size mismatch');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== slab.sha256) throw new Error('Native occupancy slab SHA-256 mismatch');
  signal?.throwIfAborted();
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'), { signal });
  const decoded = new Uint8Array(await new Response(stream).arrayBuffer());
  if (decoded.length !== decodedSize) throw new Error('Decoded native occupancy slab size mismatch');
  signal?.throwIfAborted();
  slabCache.set(key, decoded);
  while (slabCache.size > CACHE_SIZE) slabCache.delete(slabCache.keys().next().value);
  return decoded;
}

/**
 * Open a cube at a global integer XYZ corner. The returned occupancy is
 * packed densely in ZYX row-major order and maskAt exposes its one-cell halo.
 */
export async function readOccupancy(manifest, originXYZ, side, signal) {
  const { nz, ny, nx, depth, rowBytes, slabs } = checkManifest(manifest);
  if (!Array.isArray(originXYZ) || originXYZ.length !== 3 ||
      !Number.isInteger(side) || side < 1 || side > MAX_SIDE ||
      originXYZ.some((value, i) => !Number.isSafeInteger(value) || value < 0 ||
        value > [nx, ny, nz][i] - side)) {
    throw new Error(`Crop must lie within the native grid and have side 1–${MAX_SIDE} voxels`);
  }
  const [x0, y0, z0] = originXYZ;
  const padded = side + 2;
  const halo = new Uint8Array(padded ** 3);
  const zFirst = Math.max(0, z0 - 1);
  const zStop = Math.min(nz, z0 + side + 1);
  const yFirst = Math.max(0, y0 - 1);
  const yStop = Math.min(ny, y0 + side + 1);
  const xFirst = Math.max(0, x0 - 1);
  const xStop = Math.min(nx, x0 + side + 1);
  for (let z = zFirst; z < zStop;) {
    const slab = slabs[Math.floor(z / depth)];
    const bytes = await readSlab(slab, (slab.z_stop - slab.z_start) * ny * rowBytes, signal);
    const end = Math.min(zStop, slab.z_stop);
    for (; z < end; z++) {
      for (let y = yFirst; y < yStop; y++) {
        const src = ((z - slab.z_start) * ny + y) * rowBytes;
        const dst = ((z - z0 + 1) * padded + y - y0 + 1) * padded;
        for (let x = xFirst; x < xStop; x++) {
          halo[dst + x - x0 + 1] = (bytes[src + (x >>> 3)] >>> (x & 7)) & 1;
        }
      }
    }
  }
  const occupied = new Uint8Array(side ** 3);
  let cells = 0;
  for (let z = 0; z < side; z++) {
    for (let y = 0; y < side; y++) {
      const start = ((z + 1) * padded + y + 1) * padded + 1;
      const offset = (z * side + y) * side;
      const row = halo.subarray(start, start + side);
      occupied.set(row, offset);
      for (const value of row) cells += value;
    }
  }
  const maskAt = (x, y, z) => {
    if (x < -1 || y < -1 || z < -1 || x > side || y > side || z > side) return 0;
    return halo[((z + 1) * padded + y + 1) * padded + x + 1] ?? 0;
  };
  return { originXYZ: [...originXYZ], shapeXYZ: [side, side, side], occupied, cells, maskAt };
}

function visitVoxels(crop, visit) {
  const [sx, sy, sz] = crop.shapeXYZ;
  for (let z = 0; z < sz; z++) {
    for (let y = 0; y < sy; y++) {
      const offset = (z * sy + y) * sx;
      for (let x = 0; x < sx; x++) {
        if (crop.occupied[offset + x]) visit(x, y, z);
      }
    }
  }
}

function nodeLattice(crop) {
  const size = crop.shapeXYZ.map(n => n + 1);
  const offset = (x, y, z) => (z * size[1] + y) * size[0] + x;
  return { size, offset, count: size[0] * size[1] * size[2] };
}

function compactNodes(lattice, used) {
  const indices = new Int32Array(lattice.count).fill(-1);
  const count = used.reduce((n, value) => n + value, 0);
  const positions = new Uint32Array(count * 3);
  const [nx, ny] = lattice.size;
  let next = 0;
  for (let index = 0; index < used.length; index++) {
    if (!used[index]) continue;
    const row = Math.floor(index / nx);
    indices[index] = next;
    positions.set([index % nx, row % ny, Math.floor(row / ny)], next++ * 3);
  }
  return { positions, count, indices, nodeId: (x, y, z) => indices[lattice.offset(x, y, z)] };
}

/** Return one geometry vertex per active corner in the selected crop. */
export function cropNodes(crop) {
  const lattice = nodeLattice(crop);
  const used = new Uint8Array(lattice.count);
  visitVoxels(crop, (x, y, z) => {
    for (const [dx, dy, dz] of CORNERS) used[lattice.offset(x + dx, y + dy, z + dz)] = 1;
  });
  return compactNodes(lattice, used);
}

function vtkPoints(crop, pitch, nodes) {
  const [x0, y0, z0] = crop.originXYZ;
  const lines = [];
  for (let i = 0; i < nodes.positions.length; i += 3) {
    const [x, y, z] = nodes.positions.subarray(i, i + 3);
    lines.push(`${((x0 + x) * pitch).toFixed(9)} ${((y0 + y) * pitch).toFixed(9)} ${((z0 + z) * pitch).toFixed(9)}`);
  }
  return lines.join('\n');
}

function tetraVTK(crop, pitch) {
  const nodes = cropNodes(crop);
  const lines = [];
  visitVoxels(crop, (x, y, z) => {
    const ids = CORNERS.map(([dx, dy, dz]) => nodes.nodeId(x + dx, y + dy, z + dz));
    for (const [a, b, c, d] of TETRAHEDRA) lines.push(`4 ${ids[a]} ${ids[b]} ${ids[c]} ${ids[d]}`);
  });
  return [
    '# vtk DataFile Version 3.0',
    'Native voxel Freudenthal subdivisions, solver XYZ mm',
    'ASCII', 'DATASET UNSTRUCTURED_GRID',
    `POINTS ${nodes.count} double`, vtkPoints(crop, pitch, nodes),
    `CELLS ${lines.length} ${lines.length * 5}`, lines.join('\n'),
    `CELL_TYPES ${lines.length}`, '10\n'.repeat(lines.length),
  ].join('\n');
}

function surfaceVTK(crop, pitch) {
  const lattice = nodeLattice(crop);
  const used = new Uint8Array(lattice.count);
  const faces = [];
  visitVoxels(crop, (x, y, z) => {
    for (const { step: [dx, dy, dz], corners } of FACES) {
      if (crop.maskAt(x + dx, y + dy, z + dz)) continue;
      const ids = corners.map(index => {
        const [cx, cy, cz] = CORNERS[index];
        const id = lattice.offset(x + cx, y + cy, z + cz);
        used[id] = 1;
        return id;
      });
      faces.push(ids);
    }
  });
  const nodes = compactNodes(lattice, used);
  const lines = faces.flatMap(face => {
    const [a, b, c, d] = face.map(id => nodes.indices[id]);
    return [`3 ${a} ${b} ${c}`, `3 ${a} ${c} ${d}`];
  });
  return [
    '# vtk DataFile Version 3.0',
    'Native occupied/void grid faces, solver XYZ mm',
    'ASCII', 'DATASET POLYDATA',
    `POINTS ${nodes.count} double`, vtkPoints(crop, pitch, nodes),
    `POLYGONS ${lines.length} ${lines.length * 4}`, lines.join('\n'), '',
  ].join('\n');
}

export function makeVTK(crop, pitch, kind) {
  if (!Number.isFinite(pitch) || pitch <= 0) throw new Error('Invalid native voxel pitch');
  if (kind === 'tetra') return tetraVTK(crop, pitch);
  if (kind === 'triangles') return surfaceVTK(crop, pitch);
  throw new Error('Expected tetra or triangles crop export');
}
