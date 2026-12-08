const SOURCE = Object.freeze({
  bytes: 188221976,
  sha256: 'd8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2',
  nativeVertices: 3912887,
  triangles: 7826442,
  parts: 401
});
const SAMPLE_COUNT = 10000000;
const cacheName = 'cynthiacetus-v4-field-v1-' + SOURCE.sha256;
const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const isFiniteArray = (value, length) =>
  Array.isArray(value) && value.length === length && value.every(Number.isFinite);

function announce(stage, fraction) {
  self.postMessage({phase: 'progress', stage, fraction});
}

function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b[col * 4] + a[row + 4] * b[col * 4 + 1] +
        a[row + 8] * b[col * 4 + 2] + a[row + 12] * b[col * 4 + 3];
    }
  }
  return out;
}

function localMatrix(node) {
  if (node.matrix !== undefined) {
    if (!isFiniteArray(node.matrix, 16)) throw new Error('Invalid source node matrix.');
    return node.matrix;
  }
  const translation = node.translation ?? [0,0,0];
  const rotation = node.rotation ?? [0,0,0,1];
  const scale = node.scale ?? [1,1,1];
  if (!isFiniteArray(translation, 3) || !isFiniteArray(rotation, 4) || !isFiniteArray(scale, 3)) {
    throw new Error('Invalid source node transform.');
  }
  const [x,y,z,w] = rotation;
  const [sx,sy,sz] = scale;
  const [tx,ty,tz] = translation;
  const xx = 2*x*x, yy = 2*y*y, zz = 2*z*z;
  const xy = 2*x*y, xz = 2*x*z, yz = 2*y*z;
  const wx = 2*w*x, wy = 2*w*y, wz = 2*w*z;
  return [
    (1-yy-zz)*sx, (xy+wz)*sx, (xz-wy)*sx, 0,
    (xy-wz)*sy, (1-xx-zz)*sy, (yz+wx)*sy, 0,
    (xz+wy)*sz, (yz-wx)*sz, (1-xx-yy)*sz, 0,
    tx,ty,tz,1
  ];
}

async function indexAssembly(blob) {
  const header = new DataView(await blob.slice(0, 20).arrayBuffer());
  if (blob.size !== SOURCE.bytes || header.byteLength !== 20 ||
      header.getUint32(0,true) !== 0x46546c67 || header.getUint32(4,true) !== 2 ||
      header.getUint32(8,true) !== blob.size || header.getUint32(16,true) !== 0x4e4f534a) {
    throw new Error('Unexpected V4 GLB header.');
  }
  const jsonBytes = header.getUint32(12,true);
  if (!jsonBytes || jsonBytes > 1024*1024) throw new Error('Unexpected V4 scene metadata length.');
  const json = JSON.parse(await blob.slice(20,20+jsonBytes).text());
  const binaryStart = 28+jsonBytes;
  const binaryHeader = new DataView(await blob.slice(binaryStart-8,binaryStart).arrayBuffer());
  const binaryBytes = binaryHeader.getUint32(0,true);
  if (binaryHeader.getUint32(4,true) !== 0x004e4942 || binaryStart+binaryBytes !== blob.size ||
      json.buffers?.length !== 1 || json.buffers[0].uri) {
    throw new Error('Unexpected V4 GLB binary layout.');
  }

  function geometryAccessor(index, kind) {
    const accessor = json.accessors?.[index];
    const view = json.bufferViews?.[accessor?.bufferView];
    const components = kind === 'positions' ? 3 : 1;
    const componentType = kind === 'positions' ? 5126 : 5125;
    if (!view || view.buffer !== 0 || accessor.sparse || accessor.normalized ||
        accessor.componentType !== componentType || accessor.type !== (components===3?'VEC3':'SCALAR') ||
        !Number.isSafeInteger(accessor.count) || accessor.count <= 0) {
      throw new Error('Unexpected V4 geometry accessor.');
    }
    const first = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const stride = view.byteStride ?? components*4;
    const length = (accessor.count-1)*stride + components*4;
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(stride) || first < 0 ||
        stride !== components*4 || first%4 !== 0 || first+length > binaryBytes ||
        (accessor.byteOffset ?? 0)+length > view.byteLength) {
      throw new Error('V4 geometry accessor falls outside its buffer view.');
    }
    return {start:binaryStart+first, end:binaryStart+first+length, count:accessor.count};
  }

  const visited = new Set(), meshes = new Set(), parts = [];
  let nativeVertices = 0, triangles = 0;
  function visit(id, parent) {
    const node = json.nodes?.[id];
    if (!node || visited.has(id)) throw new Error('Unexpected node layout in the V4 scene.');
    visited.add(id);
    const matrix = multiply(parent, localMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = json.meshes?.[node.mesh];
      if (!mesh?.primitives?.length || meshes.has(node.mesh)) {
        throw new Error('Unexpected mesh layout in the V4 scene.');
      }
      meshes.add(node.mesh);
      const primitives = mesh.primitives.map(primitive => {
        const positions = geometryAccessor(primitive.attributes?.POSITION, 'positions');
        const indices = geometryAccessor(primitive.indices, 'indices');
        if ((primitive.mode ?? 4) !== 4 || indices.count%3 !== 0) {
          throw new Error('Unexpected primitive topology in the V4 scene.');
        }
        nativeVertices += positions.count;
        triangles += indices.count/3;
        return {positions,indices};
      });
      parts.push({name:node.name ?? mesh.name ?? String(node.mesh),mesh:node.mesh,matrix,primitives});
    }
    for (const child of node.children ?? []) visit(child,matrix);
  }

  const scene = json.scenes?.[json.scene ?? 0];
  for (const root of scene?.nodes ?? []) visit(root,identity);
  if (triangles !== SOURCE.triangles || parts.length !== SOURCE.parts || nativeVertices !== SOURCE.nativeVertices) {
    throw new Error('Unexpected V4 triangle, part, or native vertex count.');
  }
  return parts;
}

function newBounds() {
  return {min: [Infinity,Infinity,Infinity], max: [-Infinity,-Infinity,-Infinity]};
}

async function worldPositions(blob, descriptor, matrix, destination, offset, bounds) {
  const input = new Float32Array(await blob.slice(descriptor.start, descriptor.end).arrayBuffer());
  const output = destination ?? new Float32Array(input.length);
  for (let i = 0; i < input.length; i += 3) {
    const x=input[i], y=input[i+1], z=input[i+2];
    const a=Math.fround(matrix[0]*x + matrix[4]*y + matrix[8]*z + matrix[12]);
    const b=Math.fround(matrix[1]*x + matrix[5]*y + matrix[9]*z + matrix[13]);
    const c=Math.fround(matrix[2]*x + matrix[6]*y + matrix[10]*z + matrix[14]);
    output[offset+i]=a;
    output[offset+i+1]=b;
    output[offset+i+2]=c;
    if (bounds) {
      if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(c)) {
        throw new Error('Non-finite V4 world vertex.');
      }
      bounds.min[0]=Math.min(bounds.min[0],a); bounds.max[0]=Math.max(bounds.max[0],a);
      bounds.min[1]=Math.min(bounds.min[1],b); bounds.max[1]=Math.max(bounds.max[1],b);
      bounds.min[2]=Math.min(bounds.min[2],c); bounds.max[2]=Math.max(bounds.max[2],c);
    }
  }
  return output;
}

async function indicesFor(blob, descriptor) {
  return new Uint32Array(await blob.slice(descriptor.start,descriptor.end).arrayBuffer());
}

function twiceArea(p,i,j,k) {
  const ax=p[j]-p[i], ay=p[j+1]-p[i+1], az=p[j+2]-p[i+2];
  const bx=p[k]-p[i], by=p[k+1]-p[i+1], bz=p[k+2]-p[i+2];
  const x=ay*bz-az*by, y=az*bx-ax*bz, z=ax*by-ay*bx;
  return Math.sqrt(x*x+y*y+z*z);
}

function nativeMetadata(part, start, count) {
  return {name:part.name, mesh:part.mesh, start, count};
}

async function nativeField(blob, parts) {
  const positions = new Float32Array(SOURCE.nativeVertices*3);
  const bounds = newBounds();
  const groups = [];
  let offset = 0;
  for (const [index,part] of parts.entries()) {
    const start = offset;
    for (const primitive of part.primitives) {
      await worldPositions(blob, primitive.positions, part.matrix, positions, offset*3, bounds);
      offset += primitive.positions.count;
    }
    groups.push(nativeMetadata(part,start,offset-start));
    if (index%12 === 0) announce('index', (index+1)/parts.length);
  }
  return {positions,parts:groups,bounds};
}

async function surfaceAreas(blob, parts, bounds) {
  let total = 0;
  const areas = new Float64Array(parts.length);
  for (const [index,part] of parts.entries()) {
    let area = 0;
    for (const primitive of part.primitives) {
      const p = await worldPositions(blob,primitive.positions,part.matrix,null,0,bounds);
      const f = await indicesFor(blob,primitive.indices);
      for (let i = 0; i < f.length; i += 3) {
        const a = f[i]*3, b = f[i+1]*3, c = f[i+2]*3;
        if (a >= p.length || b >= p.length || c >= p.length) throw new Error('Out-of-range V4 triangle index.');
        area += twiceArea(p,a,b,c);
      }
    }
    if (!(area > 0) || !Number.isFinite(area)) throw new Error('Invalid V4 surface area.');
    total += area;
    areas[index] = area;
    if (index%12 === 0) announce('index',(index+1)/parts.length);
  }
  return {total, areas};
}

async function surfaceField(blob, parts) {
  const bounds = newBounds();
  const {total,areas} = await surfaceAreas(blob,parts,bounds);
  const positions = new Float32Array(SAMPLE_COUNT*3);
  const groups = [];
  let randomState = 0x723bc15b, globalPoint = 0, prefixArea = 0, priorExtras = 0;
  function random() {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0)/0x100000000;
  }
  for (const [index,part] of parts.entries()) {
    const start = globalPoint;
    const area = areas[index];
    prefixArea += area;
    // Reserve one point for every part, then assign remaining slots by surface area.
    const extras = Math.round(prefixArea/total*(SAMPLE_COUNT-parts.length));
    const count = 1+extras-priorExtras;
    priorExtras = extras;
    const interval = area/count;
    let cumulative = 0, emitted = 0;
    for (const primitive of part.primitives) {
      const p = await worldPositions(blob,primitive.positions,part.matrix,null,0);
      const f = await indicesFor(blob,primitive.indices);
      for (let i = 0; i < f.length; i += 3) {
        const a = f[i]*3, b = f[i+1]*3, c = f[i+2]*3;
        cumulative += twiceArea(p,a,b,c);
        const limit = Math.min(count, Math.floor(cumulative/interval+.5));
        for (; emitted < limit; emitted++) {
          let u=random(), v=random();
          if (u+v>1) { u=1-u; v=1-v; }
          let write = globalPoint++ * 3;
          for (let dim = 0; dim < 3; dim++) {
            const base = p[a+dim];
            positions[write++] = base+u*(p[b+dim]-base)+v*(p[c+dim]-base);
          }
        }
      }
    }
    if (emitted !== count) throw new Error('V4 part sampling count does not match its allocation.');
    groups.push(nativeMetadata(part,start,count));
    if (index%6 === 0) announce('sample',(index+1)/parts.length);
  }
  if (globalPoint !== SAMPLE_COUNT) throw new Error('V4 field sample count mismatch.');
  return {positions,parts:groups,bounds};
}

async function hash(buffer) {
  const digest = await crypto.subtle.digest('SHA-256',buffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
}

function keys(mode) {
  const base = './prepared-field-' + mode;
  return [new URL(base+'.json',self.location.href),new URL(base+'.bin',self.location.href)];
}

function validateGroups(metadata, mode, count) {
  if (metadata.mode !== mode || metadata.nativeVertices !== SOURCE.nativeVertices ||
      metadata.triangles !== SOURCE.triangles || metadata.parts?.length !== SOURCE.parts ||
      !isFiniteArray(metadata.bounds?.min,3) || !isFiniteArray(metadata.bounds?.max,3) ||
      metadata.bounds.max.some((value,i)=>value<=metadata.bounds.min[i])) {
    throw new Error('V4 prepared field metadata mismatch.');
  }
  let offset = 0;
  const meshes = new Set();
  for (const part of metadata.parts) {
    if (!Number.isSafeInteger(part.count) || part.count < 1 || part.start !== offset ||
        !Number.isSafeInteger(part.mesh) || meshes.has(part.mesh)) {
      throw new Error('V4 prepared field part offsets are invalid.');
    }
    meshes.add(part.mesh);
    offset += part.count;
  }
  if (offset !== count) throw new Error('V4 prepared field point count mismatch.');
}

async function openCache() {
  try { return await caches.open(cacheName); }
  catch { return null; }
}

async function loadCached(cache, mode, count) {
  if (!cache) return null;
  const [metaKey,dataKey] = keys(mode);
  try {
    const [meta,data] = await Promise.all([cache.match(metaKey),cache.match(dataKey)]);
    if (!meta || !data) return null;
    const metadata = await meta.json();
    validateGroups(metadata,mode,count);
    const buffer = await data.arrayBuffer();
    if (buffer.byteLength !== count*3*4 || await hash(buffer) !== metadata.sha256) {
      throw new Error('V4 prepared field binary mismatch.');
    }
    const {sha256,...result} = metadata;
    return {...result,positions:new Float32Array(buffer),source:'cache',cached:true};
  } catch {
    await Promise.allSettled([cache.delete(metaKey),cache.delete(dataKey)]);
    return null;
  }
}

async function saveCached(cache, metadata, positions) {
  if (!cache) return false;
  const [metaKey,dataKey] = keys(metadata.mode);
  announce('cache',.99);
  try {
    const sha256 = await hash(positions.buffer);
    await cache.put(dataKey,new Response(positions,{
      headers:{'Content-Type':'application/octet-stream'}
    }));
    await cache.put(metaKey,new Response(JSON.stringify({...metadata,sha256}),{
      headers:{'Content-Type':'application/json'}
    }));
    return true;
  } catch {
    await Promise.allSettled([cache.delete(metaKey),cache.delete(dataKey)]);
    return false;
  }
}

async function prepare({blob,mode}) {
  if (mode !== 'vertices' && mode !== 'surface-10m') throw new Error('Unknown V4 point-field mode.');
  const count = mode === 'vertices' ? SOURCE.nativeVertices : SAMPLE_COUNT;
  const cache = await openCache();
  const prepared = await loadCached(cache,mode,count);
  if (prepared) return prepared;
  if (blob instanceof ArrayBuffer) blob = new Blob([blob]);
  if (!(blob instanceof Blob)) throw new Error('The verified V4 GLB is required.');
  announce('index',0);
  const sourceParts = await indexAssembly(blob);
  const field = await (mode === 'vertices' ? nativeField(blob,sourceParts) : surfaceField(blob,sourceParts));
  const metadata = {
    mode, count, parts:field.parts, bounds:field.bounds,
    nativeVertices:SOURCE.nativeVertices, triangles:SOURCE.triangles
  };
  validateGroups(metadata,mode,count);
  const cached = await saveCached(cache,metadata,field.positions);
  return {...metadata,positions:field.positions,source:'prepared',cached};
}

self.addEventListener('message', async ({data}) => {
  try {
    const result = await prepare(data);
    self.postMessage({phase:'ready',...result},[result.positions.buffer]);
  } catch (error) {
    self.postMessage({phase:'failure',message:error.message});
  }
}, {once:true});
