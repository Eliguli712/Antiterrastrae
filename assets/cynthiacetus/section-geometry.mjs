// Native coordinates stay in metres. Only the UI converts a chord to millimetres.
const bins = 512;
const bin = (bounds, y) => Math.max(0, Math.min(bins - 1,
  Math.floor(bins * (y - bounds.min[1]) / (bounds.max[1] - bounds.min[1]))));

export function unpack(buffer, source) {
  const header = new DataView(buffer).getUint32(0, true);
  const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, header)));
  if (buffer.byteLength !== source.decodedBytes || JSON.stringify(parts) !== JSON.stringify(source.parts)
      || !parts.every(part => part.closed)) throw new Error('Invalid section source');
  let cursor = header + 4;
  function read(Type, length) {
    const array = new Type(buffer, cursor, length);
    cursor = (cursor + array.byteLength + 3) & ~3;
    return array;
  }
  const sum = key => parts.reduce((n, part) => n + part[key], 0);
  const points = new Float32Array(3 * sum('v')), faces = new Uint32Array(3 * sum('f'));
  const preview = new Float32Array(3 * sum('pv')), small = new Uint32Array(3 * sum('pf'));
  const owner = new Uint8Array(sum('f'));
  let vertex = 0, triangle = 0, pv = 0, pf = 0;
  for (const [id, part] of parts.entries()) {
    points.set(read(Float32Array, 3 * part.v), 3 * vertex);
    const indices = read(part.v < 65536 ? Uint16Array : Uint32Array, 3 * part.f);
    for (let j = 0; j < indices.length; j++) faces[3 * triangle + j] = indices[j] + vertex;
    owner.fill(id, triangle, triangle + part.f);
    preview.set(read(Float32Array, 3 * part.pv), 3 * pv);
    const compact = read(Uint16Array, 3 * part.pf);
    for (let j = 0; j < compact.length; j++) small[3 * pf + j] = compact[j] + pv;
    vertex += part.v; triangle += part.f; pv += part.pv; pf += part.pf;
  }
  if (cursor !== buffer.byteLength) throw new Error('Truncated geometry');
  const min = [Infinity, Infinity, Infinity], max = min.map(() => -Infinity);
  for (let i = 0; i < points.length; i++) {
    const k = i % 3;
    min[k] = Math.min(min[k], points[i]); max[k] = Math.max(max[k], points[i]);
  }
  const bounds = {min, max};
  // Compressed lists of triangle IDs per Y interval. A triangle spanning several
  // intervals belongs to each. No vertex snapping or resampling is involved.
  const offsets = new Uint32Array(bins + 1);
  const intervals = new Uint16Array(2 * triangle);
  for (let i = 0; i < triangle; i++) {
    const a = points[3 * faces[3 * i] + 1], b = points[3 * faces[3 * i + 1] + 1], c = points[3 * faces[3 * i + 2] + 1];
    const lo = bin(bounds, Math.min(a, b, c)), hi = bin(bounds, Math.max(a, b, c));
    intervals[2 * i] = lo; intervals[2 * i + 1] = hi;
    for (let j = lo; j <= hi; j++) offsets[j + 1]++;
  }
  for (let i = 0; i < bins; i++) offsets[i + 1] += offsets[i];
  const ids = new Uint32Array(offsets[bins]), write = offsets.slice();
  for (let i = 0; i < triangle; i++) {
    for (let j = intervals[2 * i]; j <= intervals[2 * i + 1]; j++) ids[write[j]++] = i;
  }
  return {bounds, parts, points, faces, preview, small, owner, offsets, ids};
}

export function slice(model, y) {
  const {bounds, points, faces, owner, offsets, ids, parts} = model;
  const index = bin(bounds, y), stride = points.length / 3;
  const links = new Map(), sections = [];
  let low = Infinity, high = -Infinity;
  for (let n = offsets[index]; n < offsets[index + 1]; n++) {
    const id = ids[n], i = 3 * id;
    const a = faces[i], b = faces[i + 1], c = faces[i + 2];
    const belowA = points[3 * a + 1] < y, belowB = points[3 * b + 1] < y, belowC = points[3 * c + 1] < y;
    if (belowA === belowB && belowB === belowC) continue;
    // Each consistently wound triangle crosses upwards on one edge and
    // downwards on the other. Shared edge IDs join loops even at a vertex.
    const u = belowA && !belowB ? a : belowB && !belowC ? b : c;
    const v = belowA && !belowB ? b : belowB && !belowC ? c : a;
    const s = !belowA && belowB ? a : !belowB && belowC ? b : c;
    const t = !belowA && belowB ? b : !belowB && belowC ? c : a;
    const r = (y - points[3 * u + 1]) / (points[3 * v + 1] - points[3 * u + 1]);
    const x = points[3 * u] + r * (points[3 * v] - points[3 * u]);
    const z = points[3 * u + 2] + r * (points[3 * v + 2] - points[3 * u + 2]);
    low = Math.min(low, z); high = Math.max(high, z);
    links.set(u * stride + v, {x, z, next: t * stride + s, part: owner[id]});
  }
  let previous = -1, group;
  for (const [start, edge] of links) {
    if (edge.part !== previous) {
      previous = edge.part;
      group = {name: parts[previous].name, loops: []};
      sections.push(group);
    }
    const loop = [];
    let key = start;
    do {
      const current = links.get(key);
      if (!current || current.part !== edge.part) throw new Error('Open section contour');
      loop.push(current.x, current.z);
      links.delete(key);
      key = current.next;
    } while (key !== start);
    group.loops.push(loop);
  }
  return {y, low, high, sections};
}

// Pair even-odd intersections within each solid. Gaps and separate ribs never
// contribute to the reported thickness, even if two projected parts overlap.
export function chords(section, z) {
  const spans = [];
  for (const {loops, name} of section.sections) {
    const hits = [];
    for (const loop of loops) {
      for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2) {
        const a = loop[j + 1], b = loop[i + 1];
        if ((a < z) === (b < z)) continue;
        hits.push(loop[j] + (z - a) * (loop[i] - loop[j]) / (b - a));
      }
    }
    hits.sort((a, b) => a - b);
    for (let j = 1; j < hits.length; j += 2) {
      if (hits[j] - hits[j - 1] > 1e-10) spans.push({left: hits[j - 1], right: hits[j], name});
    }
  }
  return spans;
}
