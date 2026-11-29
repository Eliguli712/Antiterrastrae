import * as THREE from 'three';
import {decodedBytes} from './native-store-r15.js?v=2';

const MINIMUM_DISPLAY_DIAMETER_MM = 0.036;
const SIDES = 8;
const UNIT_RING = Array.from({length: SIDES}, (_, index) => {
  const angle = 2 * Math.PI * index / SIDES;
  return [Math.cos(angle), Math.sin(angle)];
});
const RED = [213,45,55];
const BLUE = [20,122,202];

export const NATIVE_TUBE_SOURCE = {
  url: new URL('./assets/native-microtubes-graph.json.gz', import.meta.url).href,
  sha256: '0a736857f7d46691fed1db96f0084a35a563c3421f935fce57f2a618e339077d',
  decoded_sha256: 'eb4609381c80c722eb53a465afd61d4a3c50607a67d3bc26bf6351cb7af400ec',
  bytes: 331725,
};

function addTrace(trace, forward, translation, arrays, offsets, frame) {
  const points = trace.points_registered_native_xyz_mm;
  const profile = trace.diameter_profile_mm;
  const colour = 'envelope_diagonal_mm' in trace ? BLUE : RED;
  const {centre,tangent,previous,normal,binormal,rotation,normalDisplay,binormalDisplay} = frame;
  for (let i = 0; i < points.length; i++) {
    const before = points[Math.max(0,i-1)], after = points[Math.min(points.length-1,i+1)];
    tangent.set(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize();
    if (i === 0) {
      const absolute = [Math.abs(tangent.x),Math.abs(tangent.y),Math.abs(tangent.z)];
      const axis = absolute.indexOf(Math.min(...absolute));
      normal.set(0,0,0).setComponent(axis,1).cross(tangent).normalize();
    } else {
      rotation.setFromUnitVectors(previous,tangent);
      normal.applyQuaternion(rotation);
    }
    previous.copy(tangent);
    binormal.crossVectors(tangent,normal).normalize();

    centre.fromArray(points[i]).applyMatrix3(forward).add(translation);
    const diameter = profile?.[i] ?? trace.median_native_diameter_mm;
    const radius = Math.max(diameter,MINIMUM_DISPLAY_DIAMETER_MM) / 2;
    normalDisplay.copy(normal).applyMatrix3(forward).multiplyScalar(radius);
    binormalDisplay.copy(binormal).applyMatrix3(forward).multiplyScalar(radius);
    const ring = offsets.vertex + i*SIDES;
    for (let side = 0; side < SIDES; side++) {
      const [c,s] = UNIT_RING[side], at = 3*(ring+side);
      arrays.position[at] = centre.x+c*normalDisplay.x+s*binormalDisplay.x;
      arrays.position[at+1] = centre.y+c*normalDisplay.y+s*binormalDisplay.y;
      arrays.position[at+2] = centre.z+c*normalDisplay.z+s*binormalDisplay.z;
      arrays.colour[at] = colour[0];
      arrays.colour[at+1] = colour[1];
      arrays.colour[at+2] = colour[2];
      if (i === points.length-1) continue;
      const a = ring+side, b = ring+(side+1)%SIDES;
      const index = offsets.index;
      arrays.indices[index] = a;
      arrays.indices[index+1] = b;
      arrays.indices[index+2] = a+SIDES;
      arrays.indices[index+3] = a+SIDES;
      arrays.indices[index+4] = b;
      arrays.indices[index+5] = b+SIDES;
      offsets.index += 6;
    }
  }
  offsets.vertex += points.length*SIDES;
}

export async function loadMicrotubes(forward,translation,material) {
  const bytes = await decodedBytes(NATIVE_TUBE_SOURCE);
  const record = JSON.parse(new TextDecoder().decode(bytes));
  if (record.schema !== 'native-ct-tubular-cavity-traces-v1' ||
      !Array.isArray(record.traces) ||
      record.traces.length !== record.survey?.traces_displayed) {
    throw Error('The CT cavity trace catalogue is incomplete');
  }
  let pointCount = 0;
  for (const trace of record.traces) {
    const n = trace.points_registered_native_xyz_mm?.length;
    if (!(n >= 2) || trace.diameter_profile_mm && trace.diameter_profile_mm.length !== n) {
      throw Error('The CT cavity trace geometry is incomplete');
    }
    pointCount += n;
  }
  const vertexCount = pointCount*SIDES;
  const indexCount = (pointCount-record.traces.length)*SIDES*6;
  const arrays = {
    position: new Float32Array(vertexCount*3),
    colour: new Uint8Array(vertexCount*3),
    indices: new Uint32Array(indexCount),
  };
  const frame = {
    centre:new THREE.Vector3(), tangent:new THREE.Vector3(), previous:new THREE.Vector3(),
    normal:new THREE.Vector3(), binormal:new THREE.Vector3(), rotation:new THREE.Quaternion(),
    normalDisplay:new THREE.Vector3(), binormalDisplay:new THREE.Vector3(),
  };
  const offsets = {vertex:0,index:0};
  for (let i = 0; i < record.traces.length; i++) {
    addTrace(record.traces[i],forward,translation,arrays,offsets,frame);
    // Yield periodically so camera events continue while the first build runs.
    if (i % 128 === 127) await new Promise(resolve => setTimeout(resolve,0));
  }
  if (offsets.vertex !== vertexCount || offsets.index !== indexCount) {
    throw Error('The CT cavity trace draw buffers are incomplete');
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(arrays.position,3));
  geometry.setIndex(new THREE.BufferAttribute(arrays.indices,1));
  const colours = new THREE.Uint8BufferAttribute(arrays.colour,3,true);
  geometry.setAttribute('color',colours);
  geometry.setAttribute('photoColour',colours);
  geometry.setAttribute('nativeRoughness',new THREE.Uint8BufferAttribute(new Uint8Array(vertexCount),1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(),300);
  const mesh = new THREE.Mesh(geometry,material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {record,scene};
}
