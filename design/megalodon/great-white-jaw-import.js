import { Box3, Group, LoadingManager, Mesh, MeshStandardMaterial, Vector3 } from './vendor/three.module.js';

const MiB = 1024 * 1024;
const MAX_FILE_BYTES = 40 * MiB;
const MAX_ARCHIVE_BYTES = 64 * MiB;
const MAX_TRIANGLES = 500_000;
const MAX_TOPOLOGY_FACES = 120_000;
const METRES = new Map([
  ['mm', 0.001], ['millimeter', 0.001], ['cm', 0.01], ['centimeter', 0.01],
  ['m', 1], ['meter', 1], ['in', 0.0254], ['inch', 0.0254],
  ['ft', 0.3048], ['foot', 0.3048], ['µm', 0.000001], ['micron', 0.000001],
]);
const text = new TextDecoder('utf-8', {fatal: true});

function dispose(root) {
  if (!root) return;
  const resources = new Set();
  root.traverse(({geometry, material}) => {
    if (geometry) resources.add(geometry);
    for (const mat of Array.isArray(material) ? material : [material]) {
      if (!mat) continue;
      resources.add(mat);
      for (const texture of Object.values(mat)) {
        if (texture?.isTexture) resources.add(texture);
      }
    }
  });
  root.removeFromParent();
  for (const resource of resources) resource.dispose();
}

function safeXML(bytes) {
  const document = new DOMParser().parseFromString(text.decode(bytes), 'application/xml');
  if (document.doctype || document.querySelector('parsererror')) {
    throw new Error('The 3MF contains invalid model XML.');
  }
  return document;
}

function check3MFBuild(model) {
  const entries = [...model.querySelectorAll('resources > object')];
  const items = [...model.querySelectorAll('build > item')];
  if (entries.length > 512 || items.length > 512) throw new Error('The 3MF assembly has too many parts.');
  const objects = new Map(entries.map(object => [object.getAttribute('id'), object]));
  if (objects.size !== entries.length || [...objects.keys()].some(id => !/^[0-9]+$/.test(id))) {
    throw new Error('The 3MF has invalid object identifiers.');
  }
  const seen = new Map();
  const trail = new Set();

  function tally(id) {
    if (seen.has(id)) return seen.get(id);
    const object = objects.get(id);
    if (!object || trail.has(id) || trail.size >= 32) {
      throw new Error('The 3MF contains an invalid or unsupported component reference.');
    }
    trail.add(id);
    let triangles = object.querySelectorAll('mesh > triangles > triangle').length;
    let parts = 1;
    for (const node of object.querySelectorAll('components > component')) {
      const contribution = tally(node.getAttribute('objectid'));
      triangles += contribution.triangles;
      parts += contribution.parts;
      if (triangles > MAX_TRIANGLES || parts > 2048) {
        throw new Error('The expanded 3MF assembly is too large for the viewer.');
      }
    }
    trail.delete(id);
    const result = {triangles, parts};
    seen.set(id, result);
    return result;
  }

  let triangles = 0, parts = 0;
  for (const id of objects.keys()) tally(id);
  for (const item of items) {
    const contribution = tally(item.getAttribute('objectid'));
    triangles += contribution.triangles;
    parts += contribution.parts;
    if (triangles > MAX_TRIANGLES || parts > 2048) {
      throw new Error('The expanded 3MF assembly is too large for the viewer.');
    }
  }
}

async function parse3MF(buffer, signal) {
  const [{ThreeMFLoader}, {unzipSync}] = await Promise.all([
    import('./vendor/loaders/3MFLoader.js'),
    import('./vendor/libs/fflate.module.js'),
  ]);
  signal?.throwIfAborted();
  let inflatedSize = 0;
  const archivePaths = new Set();
  const archive = unzipSync(new Uint8Array(buffer), {filter({name, size, originalSize, compression}) {
    inflatedSize += Math.max(size, originalSize);
    if (inflatedSize > MAX_ARCHIVE_BYTES || archivePaths.size >= 384) {
      throw new Error('The expanded 3MF package is too large for the viewer.');
    }
    if (archivePaths.has(name) || ![0, 8].includes(compression) ||
        /^(?:[/.]|__proto__$|constructor$|prototype$)|[\\:\u0000-\u001f]/.test(name) ||
        name.split('/').includes('..')) {
      throw new Error('The 3MF package contains an invalid file entry.');
    }
    archivePaths.add(name);
    return name.endsWith('.model') || name.endsWith('.rels');
  }});
  if (!archive['_rels/.rels']) throw new Error('The 3MF has no root relationship.');
  const rootDocument = safeXML(archive['_rels/.rels']);
  const relationships = [...rootDocument.querySelectorAll('Relationship')];
  const modelPath = relationships.find(node =>
    node.getAttribute('Target')?.toLowerCase().endsWith('.model'))?.getAttribute('Target')?.replace(/^\//, '');
  if (!modelPath || !archive[modelPath] || !modelPath.startsWith('3D/')) {
    throw new Error('The 3MF has no readable build model.');
  }
  let declaredUnit;
  for (const [name, bytes] of Object.entries(archive)) {
    const document = name === '_rels/.rels' ? rootDocument : safeXML(bytes);
    if (document.querySelector('Relationship[TargetMode="External"]')) {
      throw new Error('Linked external assets are unavailable in local 3MF imports.');
    }
    if (name.endsWith('.model')) {
      check3MFBuild(document);
      if (name === modelPath) declaredUnit = document.documentElement.getAttribute('unit') || 'millimeter';
    }
  }

  const manager = new LoadingManager();
  const urls = new Set();
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:')) throw new Error('Only embedded 3MF image data can be loaded.');
    urls.add(url);
    return url;
  });
  let source;
  try {
    source = new ThreeMFLoader(manager).parse(buffer);
    signal?.throwIfAborted();
    return {source, declaredUnit, urls};
  } catch (error) {
    for (const url of urls) URL.revokeObjectURL(url);
    dispose(source);
    throw error;
  }
}

async function parseModel(extension, buffer, signal) {
  if (extension === '3mf') return parse3MF(buffer, signal);
  if (extension === 'obj') {
    const {OBJLoader} = await import('./vendor/loaders/OBJLoader.js');
    signal?.throwIfAborted();
    return {source: new OBJLoader().parse(text.decode(buffer))};
  }

  const {STLLoader} = await import('./vendor/loaders/STLLoader.js');
  signal?.throwIfAborted();
  if (buffer.byteLength >= 84) {
    const faces = new DataView(buffer).getUint32(80, true);
    if (84 + faces * 50 === buffer.byteLength && faces > MAX_TRIANGLES) {
      throw new Error('The STL has too many triangular faces for the viewer.');
    }
  }
  const geometry = new STLLoader().parse(buffer);
  const material = new MeshStandardMaterial({
    color: geometry.hasColors ? 0xffffff : 0x4ab9be,
    vertexColors: Boolean(geometry.hasColors),
    roughness: 0.65,
  });
  return {source: new Mesh(geometry, material)};
}

function inspect(source) {
  const meshes = [];
  const bounds = new Box3();
  const point = new Vector3();
  let triangleCount = 0;
  source.updateMatrixWorld(true);
  source.traverse(node => {
    if (!node.isMesh) return;
    const position = node.geometry.attributes.position;
    const index = node.geometry.index;
    const count = index?.count ?? position?.count;
    if (!position || !count || count % 3) throw new Error('The file has invalid triangle geometry.');
    triangleCount += count / 3;
    if (triangleCount > MAX_TRIANGLES) throw new Error('The file has too many triangular faces for the viewer.');
    if (index) for (let i = 0; i < count; i++) {
      const id = index.getX(i);
      if (!Number.isInteger(id) || id < 0 || id >= position.count) {
        throw new Error('The file contains an invalid vertex reference.');
      }
    }
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      if (![point.x, point.y, point.z].every(Number.isFinite)) {
        throw new Error('The file has non-finite vertex coordinates.');
      }
      bounds.expandByPoint(point);
    }
    meshes.push({node, position, index, count});
  });
  if (!triangleCount || bounds.isEmpty()) throw new Error('The file has no triangular surface.');
  return {meshes, bounds, triangleCount};
}

function disjointSets(size) {
  const parent = Int32Array.from({length: size}, (_, index) => index);
  function find(index) {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  }
  return {find, join(a, b) {parent[find(a)] = find(b);}};
}

function auditVolume(meshes, triangleCount, dimensionsM) {
  const empty = volumeStatus => ({volumeStatus, volumeM3: null, signedVolumeM3: null});
  if (triangleCount > MAX_TOPOLOGY_FACES) return empty('not-checked');
  const corners = disjointSets(triangleCount * 3);
  const faces = disjointSets(triangleCount);
  const positionIds = new Map();
  const edgeRecords = new Map();
  const vertexAt = new Uint32Array(triangleCount * 3);
  const keyBase = vertexAt.length + 1;
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const cross = new Vector3(), ab = new Vector3(), ac = new Vector3();
  let face = 0;
  let determinantSum = 0, compensation = 0;
  function vertexId(point) {
    const key = `${point.x},${point.y},${point.z}`;
    if (!positionIds.has(key)) positionIds.set(key, positionIds.size);
    return positionIds.get(key);
  }
  function nextCorner(corner) {
    return corner % 3 === 2 ? corner - 2 : corner + 1;
  }

  for (const {node, position, index, count} of meshes) {
    for (let i = 0; i < count; i += 3, face++) {
      const vertex = j => index ? index.getX(i + j) : i + j;
      a.fromBufferAttribute(position, vertex(0)).applyMatrix4(node.matrixWorld);
      b.fromBufferAttribute(position, vertex(1)).applyMatrix4(node.matrixWorld);
      c.fromBufferAttribute(position, vertex(2)).applyMatrix4(node.matrixWorld);
      if (!cross.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).lengthSq()) {
        return empty('degenerate');
      }
      const corrected = a.dot(cross.crossVectors(b, c)) - compensation;
      const next = determinantSum + corrected;
      compensation = (next - determinantSum) - corrected;
      determinantSum = next;
      const first = 3 * face;
      vertexAt[first] = vertexId(a);
      vertexAt[first + 1] = vertexId(b);
      vertexAt[first + 2] = vertexId(c);
      for (let j = 0; j < 3; j++) {
        const start = first + j;
        const end = nextCorner(start);
        const u = vertexAt[start], v = vertexAt[end];
        const ascending = u < v;
        const key = ascending ? u * keyBase + v : v * keyBase + u;
        const previous = edgeRecords.get(key);
        if (previous === undefined) {
          edgeRecords.set(key, ascending ? start + 1 : -(start + 1));
          continue;
        }
        if (!previous || ascending === (previous > 0)) return empty('open-or-nonmanifold');
        const other = Math.abs(previous) - 1;
        corners.join(start, nextCorner(other));
        corners.join(end, other);
        faces.join(face, Math.floor(other / 3));
        edgeRecords.set(key, 0);
      }
    }
  }
  for (const record of edgeRecords.values()) if (record) return empty('open-or-nonmanifold');
  const vertexFans = new Int32Array(positionIds.size);
  for (let i = 0; i < vertexAt.length; i++) {
    const id = vertexAt[i], root = corners.find(i) + 1;
    if (vertexFans[id] && vertexFans[id] !== root) return empty('open-or-nonmanifold');
    vertexFans[id] = root;
  }
  const shell = faces.find(0);
  for (let i = 1; i < face; i++) if (faces.find(i) !== shell) return empty('multiple-shells');
  const signedVolumeM3 = determinantSum / 6;
  if (Math.abs(signedVolumeM3) <= Math.max(...dimensionsM) ** 3 * 1e-13) return empty('degenerate');
  return {volumeStatus: 'closed', volumeM3: Math.abs(signedVolumeM3), signedVolumeM3};
}

/** Parse a local file and return a centered specimen in the viewer's metre frame. */
export async function loadJawImport(file, {unit = 'auto', targetSizeM, signal} = {}) {
  const extension = file?.name?.toLowerCase().match(/\.(obj|3mf|stl)$/)?.[1];
  if (!extension || typeof file.arrayBuffer !== 'function') throw new Error('Choose an OBJ, 3MF or STL file.');
  if (!file.size || file.size > MAX_FILE_BYTES) throw new Error('Choose a non-empty mesh below 40 MiB.');
  if (targetSizeM != null && (!Number.isFinite(targetSizeM) || targetSizeM <= 0)) {
    throw new Error('The longest dimension must be positive.');
  }
  signal?.throwIfAborted();
  const object = new Group();
  let source, urls, disposed = false;
  const release = () => {
    if (disposed) return;
    disposed = true;
    for (const url of urls ?? []) URL.revokeObjectURL(url);
    dispose(source?.parent ? object : source);
  };
  try {
    const buffer = await file.arrayBuffer();
    signal?.throwIfAborted();
    let declaredUnit;
    ({source, declaredUnit, urls} = await parseModel(extension, buffer, signal));
    if (!source) throw new Error('The selected mesh could not be decoded.');
    const {meshes, bounds, triangleCount} = inspect(source);
    const size = bounds.getSize(new Vector3());
    const longest = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(longest) || longest <= 0) throw new Error('The mesh has no finite extent.');
    const inputUnit = unit === 'auto' ? declaredUnit ?? 'mm' : unit;
    const ratio = METRES.get(inputUnit);
    const scaleToMetres = targetSizeM == null ? ratio : targetSizeM / longest;
    if (!Number.isFinite(scaleToMetres) || scaleToMetres <= 0) {
      throw new Error('Choose a supported source unit or set the longest dimension.');
    }
    const placement = new Group();
    placement.add(source);
    placement.scale.setScalar(scaleToMetres);
    placement.position.copy(bounds.getCenter(new Vector3())).multiplyScalar(-scaleToMetres);
    object.add(placement);
    object.updateMatrixWorld(true);
    const dimensionsM = size.multiplyScalar(scaleToMetres).toArray();
    if (!dimensionsM.every(Number.isFinite)) throw new Error('The scaled dimensions are outside viewer limits.');
    const volume = auditVolume(meshes, triangleCount, dimensionsM);
    signal?.throwIfAborted();
    return {
      object, fileName: file.name, inputUnit, scaleToMetres, dimensionsM, triangleCount,
      unitSource: targetSizeM != null ? 'target' : unit !== 'auto' ? 'selected' : declaredUnit ? 'archive' : 'assumed',
      ...volume, dispose: release,
    };
  } catch (error) {
    release();
    throw error;
  }
}
