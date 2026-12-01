import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {NodeIO} from '@gltf-transform/core';
import {MeshoptSimplifier} from 'meshoptimizer';

if (!process.argv[2]) throw new Error('Pass the exact V4 assembly GLB as the first argument.');
const infile = process.argv[2];
const out = new URL('../ray-assembly.glb', import.meta.url);
const expectedSha256 = 'd8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2';
const source = await readFile(infile);
assert.equal(createHash('sha256').update(source).digest('hex'), expectedSha256);

const io = new NodeIO();
const doc = await io.readBinary(source);
const root = doc.getRoot();
const sourceTriangles = root.listMeshes().reduce((sum, mesh) => sum + mesh.listPrimitives().reduce((count, primitive) => count + primitive.getIndices().getCount() / 3, 0), 0);
assert.equal(sourceTriangles, 7826442);
const parts = root.listMeshes().length;
assert.equal(parts, 401);
for (const item of root.listAnimations()) item.dispose();
await MeshoptSimplifier.ready;

let rayTriangles = 0;
const mistakes = [];
for (const mesh of root.listMeshes()) {
  for (const part of mesh.listPrimitives()) {
    const positions = part.getAttribute('POSITION').getArray();
    const normals = part.getAttribute('NORMAL').getArray();
    const sourceIndices = part.getIndices().getArray();
    assert.equal(positions.length, normals.length);
    const triangleCount = sourceIndices.length / 3;
    const target = Math.min(triangleCount, Math.max(100, Math.round(triangleCount * 0.032)));
    // Meshoptimizer measures its internal quadric error in relative mesh units.
    // This is a rendering simplification, not a physical geometry or Hausdorff tolerance.
    const [simplified, error] = MeshoptSimplifier.simplify(
      Uint32Array.from(sourceIndices), positions, 3, 3 * target, 0.014
    );
    assert.ok(simplified.length >= 3 && simplified.length % 3 === 0);
    rayTriangles += simplified.length / 3;
    mistakes.push(error);
    const [remap, count] = MeshoptSimplifier.compactMesh(simplified);
    const nextPosition = new Float32Array(3 * count);
    const nextNormal = new Float32Array(3 * count);
    for (let oldIndex = 0; oldIndex < remap.length; oldIndex++) {
      const newIndex = remap[oldIndex];
      if (newIndex === 0xffffffff) continue;
      for (let component = 0; component < 3; component++) {
        nextPosition[3 * newIndex + component] = positions[3 * oldIndex + component];
        nextNormal[3 * newIndex + component] = normals[3 * oldIndex + component];
      }
    }
    assert.ok(simplified.every(index => index < count));
    part.getIndices().setArray(count <= 65536 ? Uint16Array.from(simplified) : simplified);
    part.getAttribute('POSITION').setArray(nextPosition);
    part.getAttribute('NORMAL').setArray(nextNormal);
  }
}

const bytes = await io.writeBinary(doc);
await writeFile(out, bytes);
const reread = await io.readBinary(bytes);
assert.equal(reread.getRoot().listMeshes().length, parts);
assert.equal(reread.getRoot().listNodes().length, 439);
const info = {
  source: 'Cynthiacetus_v4_assembly.glb',
  sourceSha256: expectedSha256,
  sourceTriangles,
  parts,
  displayTriangles: rayTriangles,
  displayBytes: bytes.length,
  displaySha256: createHash('sha256').update(bytes).digest('hex'),
  method: 'Per-body Meshoptimizer quadric simplification with shared coordinates, original local transforms and source materials.',
  purpose: 'Interactive material rendering. The supplied CAD data and exact original-geometry viewer are authoritative for dimensions.',
  largestInternalRelativeQuadricError: Math.max(...mistakes)
};
await writeFile(new URL('../ray-assembly.json', import.meta.url), JSON.stringify(info, null, 2) + '\n');
console.log(info);
