import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { readSurfaceBundle, SOLVER_ORIGIN_XYZ } from './surface-bundles.js';
import { activateVerifiedPublication, catalogueChanged, readVerifiedPublication, readVerifiedAsset, preloadVerifiedAssets, useSessionAssets } from './asset-cache.js';
import { preloadInventory, readViewerCatalogue, readViewerInventory, readViewerJSON } from './viewer-data.js';
import { readSurfaceStress, validateSurfaceStress } from './surface-stress.js';
import { readStressPlane, readCropStress, readStressSurface, validateStressCuts, validateStressManifest } from './stress-voxels.js';
import { LOG_STRESS_TICKS_MPA, logStressFraction, logStressGradient, stressMPaAtBin } from './log-stress-palette.js';
import { createSurfaceDisplayFilter } from './surface-display-filter.js';
import { CORNERS, TETRAHEDRA, cropNodes, makeVTK, readOccupancy } from './voxels.js';

const $ = id => document.getElementById(id);
const pitch = 0.018;
const gridXYZ = [746, 1903, 2886];
const bounds = new THREE.Vector3(...gridXYZ.map(n => n * pitch));
const center = bounds.clone().multiplyScalar(0.5);
const stressAxes = {
  x: {normal:0,u:1,v:2,side:1,name:'sagittal'},
  y: {normal:1,u:0,v:2,side:-1,name:'coronal'},
  z: {normal:2,u:0,v:1,side:1,name:'axial'},
};
const sliceIndices={x:317,y:951,z:1194};
let sliceTimer;
const embedded=window.parent!==window;
let sessionOnly=new URLSearchParams(location.search).get('storage')==='session';
if(sessionOnly) useSessionAssets();
const savedPublication=sessionOnly?null:await readVerifiedPublication();
let catalogue=savedPublication?.catalogue;
const palette = await fetchJSON('assets/palette.json').catch(failStartup);
const names = Intl.NumberFormat('en-US');
const layers = {
  stress: ['Von Mises stress', 'The accepted ParOSol field uses native Q1 hexahedral voxels.'],
  boundary: ['Boundary conditions', 'Blue spheres mark prescribed displacement. Gold arrows show the resultant applied load.'],
  void: ['Internal structures', 'Open a native crop to inspect exact solid–void interfaces. The CT census found 930,788 enclosed six-connected components.'],
  tetra: ['Voxel tetrahedra', 'Six conforming geometric tetrahedra per material voxel. The whole mask defines 5,804,575,902 tetrahedra for viewing and export.'],
  triangles: ['Surface triangles', 'Inspect all 74,293,846 original faces or isolate a verified bundle.'],
  dof: ['Degrees of freedom', 'The accepted model has three displacement components per active corner. Fixed components reduce the free count to 2,932,400,325.'],
};
const state = { layer: 'stress', mode: 'whole', geometry: null, overview: null, manifest: null,
  boundaries: null, presets: null, sections: null, paths: null, surface: null, crop: null, cropBC: null,
  voxelStress: null, surfaceStress: null, cropStress: null, cutStress: null, stressSlice: null, stressError: null,
  exactFaces: 0, exactBundles: 0, mappedStress: null, visibleBundle: null, pick: null, abort: null };

async function fetchJSON(path, optional = false) {
  catalogue ??= await readViewerCatalogue() ?? {};
  return readViewerJSON(path,catalogue,optional);
}
function failStartup(error) {
  const dialog=$('viewer-preload');
  if(!dialog.open) dialog.showModal();
  $('preload-status').textContent=error.message;
  $('preload-retry').hidden=false;
  $('preload-session').hidden=true;
  $('preload-preview').hidden=true;
  $('preload-retry').addEventListener('click',()=>location.reload(),{once:true});
  notifyParent('error',error.message);
  throw error;
}
function f32(b64) { return new Float32Array(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); }
function u32(b64) { return new Uint32Array(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); }
const gamut = palette.rgb.map(bytes => new THREE.Color().setRGB(...bytes.map(v => v / 255), THREE.SRGBColorSpace));
function fraction(value) { return Math.max(0, Math.min(1, value)); }
function gradient(t) {
  if (!Number.isFinite(t)) return gamut[0];
  const q = 1 + 254 * fraction(t), low = Math.floor(q);
  const left = palette.rgb[low], right = palette.rgb[Math.min(low + 1, 255)];
  const rgb = left.map((v, channel) => (v + (right[channel]-v)*(q-low))/255);
  return new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace);
}
function stressColor(mpa) { return gradient(logStressFraction(mpa)); }
function cssGradient() {
  return logStressGradient(palette.rgb);
}
function number(value) { return names.format(value); }

const viewport = $('viewport');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (_) {
  $('scene-error').hidden = false;
  $('scene-error').textContent = 'WebGL 2 is unavailable. Open this viewer on a browser with hardware acceleration.';
  failStartup(new Error($('scene-error').textContent));
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.localClippingEnabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.003, 630);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
if(embedded) renderer.domElement.style.touchAction='pan-y';
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.enableZoom = false;
const zoomRight=new THREE.Vector3(),zoomUp=new THREE.Vector3(),zoomShift=new THREE.Vector3();
const minOpticalZoom=.02, maxOpticalZoom=2**22;
function magnify(factor,x=0,y=0) {
  const next=Math.max(minOpticalZoom,Math.min(maxOpticalZoom,camera.zoom*factor));
  if (!Number.isFinite(next)||next===camera.zoom) return;
  const depth=camera.position.distanceTo(controls.target);
  const span=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*depth*(1/camera.zoom-1/next);
  camera.updateMatrixWorld();
  zoomRight.setFromMatrixColumn(camera.matrixWorld,0);
  zoomUp.setFromMatrixColumn(camera.matrixWorld,1);
  zoomShift.copy(zoomRight).multiplyScalar(x*camera.aspect*span).addScaledVector(zoomUp,y*span);
  camera.position.add(zoomShift);
  controls.target.add(zoomShift);
  camera.zoom=next;
  camera.updateProjectionMatrix();
  controls.update();
  needsRender=true;
}
function magnifyAt(factor,clientX,clientY) {
  const view=renderer.domElement.getBoundingClientRect();
  if(view.width&&view.height) magnify(factor,2*(clientX-view.left)/view.width-1,1-2*(clientY-view.top)/view.height);
}
renderer.domElement.addEventListener('wheel',event=>{
  if(embedded&&!event.ctrlKey&&!event.metaKey) return;
  event.preventDefault();
  const units=event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1;
  magnifyAt(Math.exp(Math.max(-2,Math.min(2,-event.deltaY*units*.0025))),event.clientX,event.clientY);
},{passive:false});
$('zoom-in').addEventListener('click',()=>magnify(1.6));
$('zoom-out').addEventListener('click',()=>magnify(1/1.6));
const touchPositions=new Map();
renderer.domElement.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch') touchPositions.set(event.pointerId,[event.clientX,event.clientY]);
},{capture:true});
renderer.domElement.addEventListener('pointermove',event=>{
  const previous=touchPositions.get(event.pointerId);
  if(!previous) return;
  touchPositions.set(event.pointerId,[event.clientX,event.clientY]);
  if(touchPositions.size!==2) return;
  const other=[...touchPositions].find(([id])=>id!==event.pointerId)[1];
  const before=Math.hypot(previous[0]-other[0],previous[1]-other[1]);
  const after=Math.hypot(event.clientX-other[0],event.clientY-other[1]);
  if(before>0&&after>0) magnifyAt(after/before,(event.clientX+other[0])/2,(event.clientY+other[1])/2);
},{capture:true});
for(const event of ['pointerup','pointercancel','lostpointercapture']) {
  renderer.domElement.addEventListener(event,point=>touchPositions.delete(point.pointerId),{capture:true});
}
const base = new THREE.Group();
const layer = new THREE.Group();
let exactSurface = new THREE.Group();
const pickMarker=new THREE.Mesh(new THREE.SphereGeometry(0.18,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));
pickMarker.visible=false;
scene.add(pickMarker);
exactSurface.visible=false;
scene.add(base, layer, exactSurface);
scene.add(new THREE.HemisphereLight(0xccebf0, 0x5c6875, 2.15));
const sunlight = new THREE.DirectionalLight(0xe9f3f0, 2.45);
sunlight.position.set(51, -25, 60);
scene.add(sunlight);
const floor = new THREE.GridHelper(66, 22, 0x30444e, 0x223745);
floor.rotateX(Math.PI / 2);
floor.position.set(center.x, center.y, -0.15);
floor.material.transparent = true;
floor.material.opacity = 0.5;
scene.add(floor);
const floorToggle=$('show-floor-grid');
floorToggle?.addEventListener('change',()=>{
  floor.visible=state.mode==='whole'&&floorToggle.checked;
  needsRender=true;
});
const clipping = new THREE.Plane(new THREE.Vector3(1,0,0), -317 * pitch);
let shell = null;
const loc = new THREE.Vector3();
const transform = new THREE.Matrix4();
const colorAt = new THREE.Color();
const arrow = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const up = new THREE.Vector3(0,1,0);
const ray = new THREE.Raycaster();
ray.params.Points.threshold = 0.45;

new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = viewport;
  if (!w || !h) return;
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  needsRender=true;
}).observe(viewport);
let needsRender=true, lastFrame=0;
function frame(now) {
  const moved=controls.update();
  needsRender ||= moved;
  const spacing = exactSurface.visible && state.exactFaces>15_000_000 ? 1000/18 : 0;
  if (needsRender && now-lastFrame>=spacing) {
    renderer.render(scene,camera); needsRender=false; lastFrame=now;
  }
}
renderer.setAnimationLoop(frame);
function dispose(group) {
  for (const child of [...group.children]) {
    child.traverse(item => {
      item.geometry?.dispose();
      if (item.material) for (const m of [item.material].flat()) {
        m.map?.dispose();
        m.dispose();
      }
    });
    group.remove(child);
  }
}
function fit(which = 'fit') {
  camera.zoom=1;
  camera.updateProjectionMatrix();
  if (state.mode==='slice') {
    const {axis,index}=state.stressSlice;
    const {normal,u,v,side}=stressAxes[axis];
    const planeCenter=center.clone().setComponent(normal,(index+0.5)*pitch);
    const span=Math.max(bounds.getComponent(u)/camera.aspect,bounds.getComponent(v));
    camera.up.set(0,0,0).setComponent(v,1);
    camera.position.copy(planeCenter).setComponent(normal,(index+0.5)*pitch+side*span*1.80);
    controls.target.copy(planeCenter);
    controls.update();
    needsRender=true;
    return;
  }
  camera.up.set(0,0,1);
  const c = state.mode === 'crop' && state.crop
    ? new THREE.Vector3(...state.crop.originXYZ.map((n,i) => (n + state.crop.shapeXYZ[i]/2) * pitch))
    : center;
  const span = state.mode === 'crop' ? Math.max(...state.crop.shapeXYZ)*pitch : 56;
  const direction = which === 'front' ? [1,0,0.08] : which === 'side' ? [0,-1,0.13] : [1,-0.55,0.22];
  const view=new THREE.Vector3(...direction).normalize();
  const right=camera.up.clone().cross(view).normalize();
  const up=view.clone().cross(right);
  const fov=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*0.86;
  const half=state.mode==='crop' ? new THREE.Vector3(span/2,span/2,span/2) : bounds.clone().multiplyScalar(0.5);
  let distance=0;
  for(const i of [-1,1]) for(const j of [-1,1]) for(const k of [-1,1]){
    const offset=new THREE.Vector3(i*half.x,j*half.y,k*half.z);
    distance=Math.max(distance,offset.dot(view)+Math.max(Math.abs(offset.dot(right))/(fov*camera.aspect),Math.abs(offset.dot(up))/fov));
  }
  camera.position.copy(c).addScaledVector(view,distance);
  controls.target.copy(c);
  controls.update();
  needsRender=true;
}
function writeSelection(value) { $('selection').textContent = value; }
function sceneInfo(label,note) { $('scene-label').textContent = label; $('scene-note').textContent = note; }
function announce(value) { $('dataset').textContent = value; }
function setLegend(title, values, show = true) {
  $('legend').hidden = !show;
  $('legend-title').textContent = title;
  $('legend-gradient').style.background = cssGradient();
  $('legend-ticks').replaceChildren(...values.map(text => Object.assign(document.createElement('span'), {textContent:text})));
}
function setClip() {
  needsRender=true;
  const clip = $('clipped').checked && state.mode === 'whole';
  if (state.layer === 'void' && state.mode === 'whole') {
    sceneInfo(clip ? 'CT interior cut' : 'Whole tooth · internal CT traces', 'Open an exact crop to resolve 18 µm interfaces');
  }
  const i = 'xyz'.indexOf($('cut-axis').value);
  $('cut-pos').max = gridXYZ[i];
  const index = +$('cut-pos').value;
  $('cut-label').textContent = `${index} · ${(index*pitch).toFixed(3)} mm`;
  clipping.normal.set(0,0,0).setComponent(i,1);
  clipping.constant = -index*pitch;
  for (const group of [base, layer]) group.traverse(o => {
    if (!o.material || o.userData.unclipped) return;
    if (!!o.material.clippingPlanes?.length !== clip) {
      o.material.clippingPlanes = clip ? [clipping] : [];
      o.material.needsUpdate = true;
    }
  });
}
function buildShell() {
  const s = state.geometry.surface;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(f32(s.vertices),3));
  g.setIndex(new THREE.BufferAttribute(u32(s.indices),1));
  g.computeVertexNormals();
  shell = new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x608596,roughness:0.69,side:THREE.DoubleSide,transparent:true,opacity:0.24,depthWrite:false}));
  shell.renderOrder = -1;
  base.add(shell);
}
function pointCloud(xyz, values, size, describe, mapColor = stressColor) {
  const col = new Float32Array(xyz.length);
  for(let i=0;i<values.length;i++) mapColor(values[i]).toArray(col,i*3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(xyz,3));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({size,vertexColors:true,opacity:0.95,transparent:true}));
  points.userData.describe = describe;
  layer.add(points);
  return points;
}
function blocksOf(rows, prop, describe, mapColor, visit) {
  const step = state.overview.block_width_voxels*pitch;
  const xyz = new Float32Array(rows.length*3), vals = new Float32Array(rows.length);
  rows.forEach((r,i) => {
    for (let k=0;k<3;k++) xyz[i*3+k]=(r[k]+0.5)*step;
    vals[i]=r[prop];
    if (visit) visit(r,xyz.subarray(i*3,i*3+3));
  });
  return pointCloud(xyz, vals, step*0.83, i => describe(rows[i]), mapColor);
}
function glyphs(rows, mode, coord, value, vector) {
  if (!rows.length) return;
  const peak = rows.reduce((m,r) => Math.max(m,value(r)),1e-20);
  const cone = mode === 'load';
  const step = state.mode === 'crop' ? pitch : state.overview.block_width_voxels*pitch;
  const geo = cone ? new THREE.ConeGeometry(0.28,1,6) : new THREE.SphereGeometry(0.55,8,6);
  const mesh = new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),rows.length);
  const scale = new THREE.Vector3();
  mesh.userData.describe = i => cone
    ? `Applied force component group\nMagnitude ${value(rows[i]).toPrecision(4)} N`
    : `${number(value(rows[i]))} constrained displacement components`;
  rows.forEach((r,i) => {
    loc.fromArray(coord(r));
    const t = Math.sqrt(value(r)/peak);
    quaternion.identity();
    if (cone) {
      arrow.fromArray(vector(r)).normalize();
      if (arrow.lengthSq()>0) quaternion.setFromUnitVectors(up,arrow);
      scale.set(step*(0.4+t),step*(1.15+2.1*t),step*(0.4+t));
    } else scale.setScalar(step*(0.46+0.92*t));
    transform.compose(loc,quaternion,scale);
    mesh.setMatrixAt(i,transform);
    const color = cone ? gamut[185+Math.round(54*t)] : gamut[31+Math.round(43*t)];
    mesh.setColorAt(i,color);
  });
  layer.add(mesh);
}
function displayStress(code) {
  if (code===1) return '≤0.51 MPa';
  if (code===255) return '≥493 MPa';
  const value=stressMPaAtBin(code);
  return `≈${value.toPrecision(3)} MPa`;
}

function drawStress() {
  setLegend('von Mises stress (MPa) · log scale', LOG_STRESS_TICKS_MPA);
  if (state.mode==='crop' && state.cropStress) {
    sceneInfo('Native voxel stress crop','One saved stress color per occupied 18 µm voxel');
    const n=state.crop.cells;
    writeSelection(`${number(n)} native material voxels. Select a visible voxel face to inspect its stress color bin.`);
    drawStressCrop(state.crop,state.cropStress);
    return;
  }
  if (state.mode==='slice' && state.stressSlice) {
    drawStressSlice();
    return;
  }
  if (hasExactSurface() && state.mappedStress) {
    sceneInfo('Whole tooth · remapped native stress','0.5–500 MPa logarithmic Turbo');
    $('layer-description').textContent='Surface colours sample the native solve onto the original CT faces. Display smoothing softens isolated hot spots and narrow cold streaks. Set it to 0% for the raw surface map, or open a cut for native voxel stress.';
    shell.visible=false;
    writeSelection('74,293,846 original faces. Select a surface point to read its raw sampled stress.');
    return;
  }
  if (state.surfaceStress) {
    sceneInfo('Whole tooth · native voxel stress','0.5–500 MPa logarithmic gallery palette');
    $('layer-description').textContent='The whole-tooth surface samples the nearest occupied native voxel. Open a native X, Y or Z cut or crop to inspect individual voxels.';
    const geometry=shell.geometry.toNonIndexed();
    const colors=new Float32Array(geometry.attributes.position.count*3);
    state.surfaceStress.forEach((code,i)=>{
      for(let j=0;j<3;j++) gamut[code].toArray(colors,9*i+3*j);
    });
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.userData.describe=face=>`Nearest occupied voxel · ${displayStress(state.surfaceStress[face])}`;
    layer.add(mesh);
    shell.visible=false;
    writeSelection('967,429,317 native material voxels with registered stress. Open native data on demand.');
    return;
  }
  sceneInfo('Entire registered tooth','0.5–500 MPa logarithmic gallery palette');
  if (state.overview?.stress_available) {
    const rows = state.overview.blocks.filter(r=>r[3] && Number.isFinite(r[4]));
    $('layer-description').textContent = state.voxelStress
      ? 'Block-mean fallback for this overview. Native slices and crops still load on demand.'
      : 'Whole-tooth overview of block-mean stress. This copy does not include native color slabs.';
    blocksOf(rows,4,r=>`Block [${r.slice(0,3).join(', ')}] · ${number(r[3])} material voxels\nMean ${r[4].toPrecision(4)} MPa · peak ${r[8].toPrecision(4)} MPa`,stressColor);
  } else if (state.sections) {
    $('layer-description').textContent = 'Three registered stress sections from Torch, shown inside the full CT overview.';
    for (const s of state.sections) {
      const xyz=f32(s.positions), values=f32(s.stress);
      pointCloud(xyz,values,pitch*5.45,i=>`Index ${s.plane} · von Mises ${values[i].toPrecision(4)} MPa`);
    }
  }
}

function drawBoundary() {
  setLegend('Boundary condition role', ['Support','Applied load']);
  $('legend-gradient').style.background = `linear-gradient(90deg, rgb(${palette.rgb[54]}) 0 50%, rgb(${palette.rgb[222]}) 50% 100%)`;
  sceneInfo('Registered load and supports','Select a glyph to inspect · axes in solver mm');
  if (state.mode === 'crop' && state.cropBC) {
    const merge = (rows, isLoad) => {
      const seen = new Map();
      for (const [z,y,x,component,value] of rows) {
        const k = `${x},${y},${z}`;
        if (!seen.has(k)) seen.set(k,{p:[x*pitch,y*pitch,z*pitch],f:[0,0,0],n:0});
        const r = seen.get(k); r.n++; if(isLoad) r.f[component]+=value;
      }
      return [...seen.values()];
    };
    const fixed=merge(state.cropBC.fixed,false), loads=merge(state.cropBC.loaded,true);
    glyphs(fixed,'fixed',r=>r.p,r=>r.n);
    glyphs(loads,'load',r=>r.p,r=>Math.hypot(...r.f),r=>r.f);
    writeSelection(`${number(state.cropBC.fixed.length)} fixed and ${number(state.cropBC.loaded.length)} loaded components in this native crop.`);
    drawCropTriangles(state.crop, true);
  } else if (state.mode === 'crop') {
    drawCropTriangles(state.crop, true);
    writeSelection('Boundary components are loading for this crop.');
  } else if (state.overview) {
    const step = state.overview.block_width_voxels*pitch;
    const coordinate = r=>r.slice(0,3).map((x,i)=>Math.min(bounds.getComponent(i),(x+0.5)*step));
    const b = state.overview.blocks;
    glyphs(b.filter(r=>r[5]),'fixed',coordinate,r=>r[5]);
    glyphs(b.filter(r=>r[6] && Math.hypot(...r.slice(10,13))>0),'load',coordinate,r=>Math.hypot(...r.slice(10,13)),r=>r.slice(10,13));
    writeSelection('15,255,324 fixed components\n382,161 loaded components');
  } else writeSelection('The exact constraint and traction overlays are generated by the Torch export.');
}
function drawVoid() {
  const traces = state.paths && $('show-paths').checked;
  setLegend('Native Z coordinate (mm)', ['0','26','52'], Boolean(traces && state.mode === 'whole'));
  if (state.mode === 'crop') {
    sceneInfo('Native solid–void interfaces','18 µm voxel faces · no geometric smoothing');
    drawCropTriangles(state.crop, false);
    writeSelection(`${number(state.crop.cells)} solid voxels · ${number(state.crop.occupied.length-state.crop.cells)} void or background samples in this crop.`);
  } else {
    if (traces) {
      const pos=[], colors=[];
      for (const line of state.paths.polylines) for (let i=1;i<line.length;i++) {
        for (const xyz of [line[i-1],line[i]]) {
          pos.push(...xyz);
          const c=gradient(xyz[2]/bounds.z);
          colors.push(c.r,c.g,c.b);
        }
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      layer.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.87})));
      writeSelection(`${number(state.paths.trace_count)} candidate CT traces over ${number(state.paths.sample_count)} verified native void sample points. The full mask contains 930,788 enclosed six-connected void components.`);
    } else writeSelection('930,788 enclosed six-connected void components in the full CT mask.');
  }
}
function drawDOF() {
  const exact = state.mode === 'crop';
  const cornerLegend = state.cropBC ? 'Free components per corner' : 'Active components per corner';
  setLegend(exact ? cornerLegend : 'Active components per block', exact ? ['0','1','2','3'] : ['Low','High']);
  sceneInfo('Active displacement DOFs','XYZ components on native voxel corners');
  if (state.mode === 'crop') {
    const n=cropNodes(state.crop), xyz=new Float32Array(n.positions.length), values=new Float32Array(n.count).fill(3);
    for(let i=0;i<xyz.length;i++) xyz[i]=(n.positions[i]+state.crop.originXYZ[i%3])*pitch;
    const fixed=state.cropBC?.fixed ?? [];
    let fixedInCrop=0;
    for (const [z,y,x] of fixed) {
      const local=[x,y,z].map((c,i)=>c-state.crop.originXYZ[i]);
      const id=n.nodeId(...local);
      if (id>=0) { values[id]--; fixedInCrop++; }
    }
    pointCloud(xyz,values,pitch*0.42,i=>`Native XYZ [${[0,1,2].map(a=>n.positions[i*3+a]+state.crop.originXYZ[a]).join(', ')}]\n${values[i]} ${state.cropBC ? 'free' : 'active'} components`,v=>gradient(v/3));
    writeSelection(`${number(n.count)} active nodes · ${number(3*n.count)} total components${state.cropBC ? ` · ${number(3*n.count-fixedInCrop)} free` : ''}`);
  } else if (state.overview) {
    const b=state.overview.blocks.filter(r=>r[7]);
    const peak=b.reduce((m,r)=>Math.max(m,r[7]),1);
    blocksOf(b,7,r=>`Block [${r.slice(0,3).join(', ')}]\n${number(r[7])} active · ${number(r[7]-r[5])} free · ${number(r[5])} fixed components`, v=>gradient(Math.sqrt(v/peak)));
  } else writeSelection('2,947,655,649 total · 2,932,400,325 free. Open an exact crop for native corner geometry.');
}

const SIDES = [
  [[-1,0,0],[0,4,6,2]], [[1,0,0],[1,3,7,5]], [[0,-1,0],[0,1,5,4]],
  [[0,1,0],[2,6,7,3]], [[0,0,-1],[0,2,3,1]], [[0,0,1],[4,5,7,6]],
];
function eachCell(crop, visit) {
  const [nx,ny,nz]=crop.shapeXYZ;
  for(let k=0;k<nz;k++) for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) if(crop.maskAt(i,j,k)) visit(i,j,k);
}
function cornerXYZ(crop,x,y,z,c) {
  return CORNERS[c].map((d,i)=>(crop.originXYZ[i]+[x,y,z][i]+d)*pitch);
}
function drawCropTriangles(crop, pale) {
  const pos=[],col=[];
  eachCell(crop,(x,y,z)=>{
    for(const [d,f] of SIDES) {
      if(crop.maskAt(x+d[0],y+d[1],z+d[2])) continue;
      const t=0.22+0.65*z/Math.max(1,crop.shapeXYZ[2]-1);
      const color=pale ? gamut[37] : gradient(t);
      for(const i of [0,1,2,0,2,3]) {
        pos.push(...cornerXYZ(crop,x,y,z,f[i])); col.push(color.r,color.g,color.b);
      }
    }
  });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  layer.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:pale,opacity:pale?0.19:1.0,roughness:0.83})));
}
function drawStressCrop(crop,values) {
  const [nx,ny,nz]=crop.shapeXYZ;
  const positions=[],colors=[],cells=[];
  eachCell(crop,(x,y,z)=>{
    const cell=(z*ny+y)*nx+x;
    const color=gamut[values[cell]];
    for (const [delta,face] of SIDES) {
      const ix=x+delta[0],iy=y+delta[1],iz=z+delta[2];
      if(ix>=0&&ix<nx&&iy>=0&&iy<ny&&iz>=0&&iz<nz&&crop.maskAt(ix,iy,iz)) continue;
      for (const i of [0,1,2,0,2,3]) {
        positions.push(...cornerXYZ(crop,x,y,z,face[i]));
        colors.push(color.r,color.g,color.b);
      }
      cells.push(cell,cell);
    }
  });
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.userData.describe=face=>{
    const cell=cells[face];
    const local=[cell%nx,Math.floor(cell/nx)%ny,Math.floor(cell/(nx*ny))];
    const xyz=local.map((n,i)=>n+crop.originXYZ[i]).join(', ');
    return `Native voxel [${xyz}] · ${displayStress(values[cell])}`;
  };
  layer.add(mesh);
}

function drawStressSlice() {
  const {axis,index,values}=state.stressSlice;
  const {normal,u,v,side,name}=stressAxes[axis];
  const width=gridXYZ[u],height=gridXYZ[v];
  const describe=(_,point)=>{
    const col=Math.floor(point.getComponent(u)/pitch);
    const row=Math.floor(point.getComponent(v)/pitch);
    const code=col>=0&&col<width&&row>=0&&row<height ? values[row*width+col] : 0;
    const xyz=[0,0,0];
    xyz[normal]=index; xyz[u]=col; xyz[v]=row;
    return code ? `Native voxel [${xyz.join(', ')}] · ${displayStress(code)}` : 'Void or exterior';
  };
  const transform=new THREE.Matrix4().makeBasis(
    new THREE.Vector3().setComponent(u,1),
    new THREE.Vector3().setComponent(v,1),
    new THREE.Vector3().setComponent(normal,side),
  );
  const limit=renderer.capabilities.maxTextureSize;
  let count=0;
  for (let row=0;row<height;row+=limit) {
    const h=Math.min(limit,height-row);
    for (let col=0;col<width;col+=limit) {
      const w=Math.min(limit,width-col);
      const rgba=new Uint8Array(w*h*4);
      for(let y=0;y<h;y++) for(let x=0;x<w;x++){
        const code=values[(row+y)*width+col+x];
        if (!code) continue;
        const i=(y*w+x)*4;
        rgba.set(palette.rgb[code],i);
        rgba[i+3]=255;
        count++;
      }
      const map=new THREE.DataTexture(rgba,w,h);
      map.colorSpace=THREE.SRGBColorSpace;
      map.magFilter=map.minFilter=THREE.NearestFilter;
      map.needsUpdate=true;
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w*pitch,h*pitch),new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:0.5,side:THREE.DoubleSide}));
      mesh.quaternion.setFromRotationMatrix(transform);
      mesh.position.setComponent(normal,(index+0.5)*pitch).setComponent(u,(col+w/2)*pitch).setComponent(v,(row+h/2)*pitch);
      mesh.userData.describe=describe;
      layer.add(mesh);
    }
  }
  sceneInfo(`Native ${name} stress · ${axis.toUpperCase()}=${index}`,'One color per 18 µm voxel · click to inspect');
  writeSelection(`${number(count)} material voxels on this plane at ${((index+0.5)*pitch).toFixed(3)} mm. Void and exterior are transparent.`);
}
const edgePairs = [...new Set(TETRAHEDRA.flatMap(t=>t.flatMap((v,i)=>t.slice(i+1).map(w=>Math.min(v,w)*8+Math.max(v,w)))))]
  .map(code=>[Math.floor(code/8),code%8]);
function drawTetra() {
  setLegend('Relative native depth', ['Near','Far']);
  if (state.mode !== 'crop') {
    sceneInfo('Whole-tooth tet coverage','Choose a native crop to enumerate its tetrahedra');
    writeSelection('5,804,575,902 tetrahedra are addressable by native voxel and subdivision index.');
    return;
  }
  const crop=state.crop, points=[], col=[];
  eachCell(crop,(x,y,z)=>{
    const c=gradient(0.16+0.79*z/Math.max(1,crop.shapeXYZ[2]-1));
    for (const edge of edgePairs) for (const corner of edge) {
      points.push(...cornerXYZ(crop,x,y,z,corner)); col.push(c.r,c.g,c.b);
    }
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  layer.add(new THREE.LineSegments(geo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.56})));
  sceneInfo('Exact native tetrahedral split','Six conforming tetrahedra per occupied voxel');
  writeSelection(`${number(crop.cells*6)} geometric tetrahedra in ${number(crop.cells)} material voxels. VTK export preserves the native mm coordinates.`);
}
function hasExactSurface() {
  return state.exactFaces===state.surface?.triangles;
}

function drawTriangles() {
  const isMapped=$('surface-color').value==='stress'&&state.mappedStress;
  setLegend('von Mises stress (MPa) · log scale',LOG_STRESS_TICKS_MPA,Boolean(isMapped));
  if (!hasExactSurface()) {
    sceneInfo('Complete tooth overview','Prepare the full surface to inspect original triangles.');
    writeSelection('The full geometry has not been loaded in this viewer.');
    return;
  }
  const chunk=state.surface.chunks[state.visibleBundle];
  sceneInfo(chunk?'Selected original bundle':'Complete original surface','Native archive geometry');
  writeSelection(chunk
    ? `Faces ${number(chunk.source_first_face+1)}–${number(chunk.source_first_face+chunk.triangles)} in this bundle.`
    : 'All 75 verified bundles · 74,293,846 original faces.');
}

const blendUniform={value:$('surface-blend').valueAsNumber/100};
const gradientPixels=new Uint8Array(palette.rgb.flatMap(rgb=>[...rgb,255]));
const stressPalette=new THREE.DataTexture(gradientPixels,256,1);
stressPalette.colorSpace=THREE.SRGBColorSpace;
stressPalette.magFilter=stressPalette.minFilter=THREE.LinearFilter;
stressPalette.needsUpdate=true;
const plainSurface=new THREE.MeshBasicMaterial({color:0x83a6b4,side:THREE.DoubleSide});
const mappedSurface=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
mappedSurface.customProgramCacheKey=()=>'whole-tooth-log-stress-q8-antialias';
mappedSurface.onBeforeCompile=shader=>{
  shader.uniforms.stressBlend=blendUniform;
  shader.uniforms.stressPalette={value:stressPalette};
  shader.vertexShader=`attribute float sourceStress;
attribute float blendedStress;
varying float vStressCode;
uniform float stressBlend;
${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vStressCode=mix(sourceStress,blendedStress,stressBlend);`)}`;
  shader.fragmentShader=`uniform sampler2D stressPalette;
uniform float stressBlend;
varying float vStressCode;
vec3 nativeStressColour(float code) {
  return texture2D(stressPalette,vec2((clamp(code,1.0/255.0,1.0)*255.0+0.5)/256.0,0.5)).rgb;
}
vec3 antialiasNativeStress() {
  vec2 slope=vec2(dFdx(vStressCode),dFdy(vStressCode));
  vec3 centre=nativeStressColour(vStressCode);
  if (stressBlend==0.0 || dot(abs(slope),vec2(1.0))<1.0/255.0) return centre;
  // A stable per-pixel rotation avoids a regular sampling pattern. The
  // symmetric footprint filters visible colour without moving the surface.
  float theta=6.28318530718*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
  vec2 drift=0.35*vec2(cos(theta),sin(theta));
  float dx=clamp(dot(slope,drift),-0.025,0.025);
  float dy=clamp(dot(slope,vec2(-drift.y,drift.x)),-0.025,0.025);
  return 0.25*centre+0.1875*(nativeStressColour(vStressCode+dx)+nativeStressColour(vStressCode-dx)
    +nativeStressColour(vStressCode+dy)+nativeStressColour(vStressCode-dy));
}
${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= antialiasNativeStress();`)}`;
};

function originalMesh(part,scalars,bundle) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(part.grid,3));
  geometry.setIndex(new THREE.BufferAttribute(part.indices,1));
  geometry.computeBoundingBox();
  geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
  if (scalars) {
    geometry.setAttribute('sourceStress',new THREE.BufferAttribute(scalars.raw,1,true));
    geometry.setAttribute('blendedStress',new THREE.BufferAttribute(scalars.blended,1,true));
  }
  const mesh=new THREE.Mesh(geometry,scalars?mappedSurface:plainSurface);
  mesh.position.set(...SOLVER_ORIGIN_XYZ.map(value=>-value));
  mesh.scale.setScalar(0.009);
  mesh.userData.bundle=bundle;
  return mesh;
}

function setOriginalVisibility(visible) {
  exactSurface.visible=visible;
  pickMarker.visible=visible && Boolean(state.pick);
  const filtered=state.layer==='triangles' && state.visibleBundle!==null;
  const showStress=state.mappedStress && (state.layer==='stress'||$('surface-color').value==='stress');
  for(const mesh of exactSurface.children){
    mesh.visible=!filtered||mesh.userData.bundle===state.visibleBundle;
    mesh.material=showStress?mappedSurface:plainSurface;
  }
}

async function buildExactSurface(signal,onProgress,preserveView) {
  if(hasExactSurface() && !renderer.getContext().isContextLost()) return;
  const staging=new THREE.Group();
  let faces=0;
  const smoothDisplay=createSurfaceDisplayFilter();
  try {
    for (const [bundle,chunk] of state.surface.chunks.entries()) {
      const parts=await readSurfaceBundle(chunk,signal,'geometry');
      const field=state.mappedStress?await readSurfaceStress(state.mappedStress,chunk,parts,{signal,load:readVerifiedAsset}):null;
      signal.throwIfAborted();
      parts.forEach((part,i)=>{
        const values=field?.[i];
        if (values) smoothDisplay(part, values);
        staging.add(originalMesh(part,values,bundle));
      });
      faces+=chunk.triangles;
      onProgress(faces);
    }
    if (faces!==state.surface.triangles) throw new Error('Original triangle coverage is incomplete');
    signal.throwIfAborted();

    const previous=exactSurface;
    const previousFaces=state.exactFaces;
    const previousBundles=state.exactBundles;
    exactSurface=staging;
    scene.add(exactSurface);
    scene.remove(previous);
    try {
      state.exactFaces=faces;
      state.exactBundles=state.surface.chunks.length;
      renderLayer();
      if(!preserveView) fit();
      renderer.render(scene,camera);
      if (renderer.getContext().isContextLost()) throw new Error('The graphics device could not retain the full mesh');
    } catch (error) {
      scene.remove(staging);
      exactSurface=previous;
      scene.add(previous);
      state.exactFaces=previousFaces;
      state.exactBundles=previousBundles;
      renderLayer();
      throw error;
    }
    for (const child of previous.children) child.geometry.dispose();
  } catch(error) {
    if (exactSurface!==staging) for(const child of staging.children) child.geometry.dispose();
    throw error;
  }
}

const preloadDialog=$('viewer-preload');
let prepController;
let dataReady=false;
let previewRequested=false;
let restoring=false;
let preparingSurface=false;
let storageError=false;
let renewal;
function cacheNotice(message) {
  const notice=$('cache-notice');
  notice.textContent=message;
  notice.hidden=!message;
}
function renewSavedPublication() {
  if (!savedPublication || sessionOnly || renewal) return;
  renewal=(async()=>{
    const latest=await readViewerCatalogue();
    if (!latest || !catalogueChanged(savedPublication.catalogue,latest)) return;
    cacheNotice('Saving updated datasets while you inspect the saved release…');
    const assets=await readViewerInventory(latest,gridXYZ);
    const result=await preloadVerifiedAssets(assets,{concurrency:2,requireStorage:true});
    const active=await activateVerifiedPublication(latest,result,savedPublication.version);
    cacheNotice(active?'The updated dataset is saved for your next visit.':'This viewer is using its saved dataset.');
  })().catch(error=>{
    cacheNotice(error.name==='AssetStorageError'
      ?'The device has insufficient storage for this update. Your saved dataset remains available.'
      :'The update could not be saved. Your saved dataset remains available.');
  });
}
function notifyParent(phase,status,done=0,total=1,preview=false,stage='startup') {
  if(embedded) window.parent.postMessage({type:'whole-tooth-preload',phase,status,done,total,preview,stage},location.origin);
}
function closePreload(status,preview) {
  if(preloadDialog.open) preloadDialog.close();
  notifyParent('ready',status,1,1,preview);
}
function progress(status,done,total,stage='startup') {
  $('preload-status').textContent=status;
  $('preload-progress').max=Math.max(total,1);
  $('preload-progress').value=done;
  if(previewRequested) cacheNotice(status);
  else notifyParent('loading',status,done,total,false,stage);
}
function preloadError(error) {
  storageError=error.name==='AssetStorageError';
  if(previewRequested){
    cacheNotice(error.message);
    return;
  }
  if (!preloadDialog.open) preloadDialog.showModal();
  $('preload-status').textContent=error.message;
  $('preload-retry').hidden=false;
  notifyParent(storageError?'storage':'error',error.message);
}
async function prepareFullViewer() {
  if (!dataReady || prepController && !prepController.signal.aborted) return;
  if (!previewRequested&&!preloadDialog.open) preloadDialog.showModal();
  const request=new AbortController();
  prepController=request;
  const signal=request.signal;
  $('preload-retry').hidden=true;
  let persistent=false;
  restoring=false;
  storageError=false;
  try {
    progress('Checking the complete on-device dataset…',0,1);
    if(!state.mappedStress||!state.cutStress||!state.boundaries) throw new Error('Some verified layer manifests could not be prepared. Retry or open the lightweight overview.');
    if(!sessionOnly) {
      const assets=preloadInventory(state,catalogue);
      const result=await preloadVerifiedAssets(assets,{signal,concurrency:3,requireStorage:true,onProgress:info=>{
        progress(`Verified ${number(info.done)} / ${number(info.total)} data assets · ${number(Math.round(info.cachedBytes/1048576))} MiB reused`,info.bytes,info.totalBytes,'assets');
      }});
      signal.throwIfAborted();
      if(!result.persistent) throw Object.assign(new Error('The device could not retain the complete cache.'),{name:'AssetStorageError'});
      persistent=true;
      if(!savedPublication) await activateVerifiedPublication(catalogue,result);
      if(previewRequested) {
        cacheNotice('Complete dataset saved on this device.');
        renewSavedPublication();
        return;
      }
      restoring=result.total>0 && result.cacheHits===result.total;
      if (restoring) {
        // A fresh WebGL context reconstructs GPU buffers from the saved bytes.
        preloadDialog.close();
        announce('Opening saved geometry…');
        notifyParent('restoring','Opening saved geometry…');
        renewSavedPublication();
      }
    }
    if(previewRequested) return;
    if(sessionOnly) $('preload-storage').textContent='The original surface will load for this session. Exact cuts will stream as needed.';
    if (!restoring) progress('Preparing the original mesh and solver colors…',0,state.surface.triangles,'surface');
    preparingSurface=true;
    await buildExactSurface(signal,faces=>{
      if (restoring) announce(`Restoring saved geometry · ${Math.floor(100*faces/state.surface.triangles)}%`);
      else progress(`Preparing original geometry · ${number(faces)} of ${number(state.surface.triangles)} faces`,faces,state.surface.triangles,'surface');
    },restoring);
    signal.throwIfAborted();
    const mapped=state.mappedStress?'Original geometry and remapped stress verified. ':'Original geometry verified. Remapped stress is unavailable. ';
    const report=mapped+(restoring?'Loaded from this browser’s saved dataset.':persistent?'Complete dataset saved on this device.':'Exact cuts may stream for this session.');
    announce(report);
    closePreload(report,false);
    renewSavedPublication();
  } catch(error) {
    if(!signal.aborted) preloadError(error);
  } finally {
    if(prepController===request){
      prepController=null;
      preparingSurface=false;
      restoring=false;
    }
  }
}
$('preload-retry').addEventListener('click',()=>{
  if(!dataReady || storageError || renderer.getContext().isContextLost()) location.reload();
  else prepareFullViewer();
});
function chooseSession(){
  if(sessionOnly&&!previewRequested) return;
  prepController?.abort();
  sessionOnly=true;
  previewRequested=false;
  useSessionAssets();
  if(dataReady) prepareFullViewer();
}
$('preload-session').addEventListener('click',chooseSession);
function chooseOverview(){
  if(preparingSurface) prepController?.abort();
  restoring=false;
  previewRequested=true;
  if(dataReady) closePreload('Lightweight overview selected.',true);
  else progress('Preparing the lightweight overview…',0,1);
  renewSavedPublication();
}
$('preload-preview').addEventListener('click',chooseOverview);
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==window.parent) return;
  if(event.data?.type==='whole-tooth-preview') chooseOverview();
  if(event.data?.type==='whole-tooth-session') chooseSession();
  if(event.data?.type==='whole-tooth-prepare') {
    previewRequested=false;
    prepareFullViewer();
  }
});
preloadDialog.addEventListener('cancel',event=>event.preventDefault());
if(!preloadDialog.open) preloadDialog.showModal();
const drawers={stress:drawStress,boundary:drawBoundary,void:drawVoid,tetra:drawTetra,triangles:drawTriangles,dof:drawDOF};
function renderLayer() {
  if (!state.geometry || !shell) return;
  dispose(layer);
  controls.enableRotate=state.mode!=='slice';
  const whole = state.mode === 'whole';
  const surfaceLayer=state.layer==='triangles';
  const voxelStressLayer=state.layer==='stress' && state.voxelStress;
  const exactVisible=whole && hasExactSurface() && (surfaceLayer||(state.layer==='stress'&&state.mappedStress));
  shell.visible=whole&&!exactVisible;
  setOriginalVisibility(exactVisible);
  $('surface-blend-controls').hidden=!exactVisible||!state.mappedStress||
    (surfaceLayer && $('surface-color').value!=='stress');
  floor.visible=whole&&(floorToggle?.checked??true);
  shell.material.opacity=state.layer==='tetra'||surfaceLayer ? 0.76 : 0.35;
  if (state.layer==='void'||state.layer==='boundary') shell.material.opacity=0.49;
  needsRender=true;
  $('viewport').dataset.layer=state.layer;
  $('viewport').dataset.mode=state.mode;
  $('layer-title').textContent=layers[state.layer][0];
  $('layer-description').textContent=layers[state.layer][1];
  $('triangle-controls').hidden=state.layer!=='triangles';
  $('slice-controls').hidden=['tetra','triangles'].includes(state.layer)||!whole||voxelStressLayer;
  $('stress-slice-controls').hidden=!voxelStressLayer;
  $('front').hidden=state.mode==='slice';
  $('side').hidden=state.mode==='slice';
  $('crop-controls').hidden=!voxelStressLayer&&!['void','tetra','dof','boundary'].includes(state.layer);
  $('path-controls').hidden=state.layer!=='void'||!state.paths||!whole;
  $('back-whole').hidden=whole;
  $('save-crop').disabled=state.mode!=='crop';
  writeSelection('');
  drawers[state.layer]();
  setClip();
}
async function selectLayer(mode) {
  clearTimeout(sliceTimer);
  state.abort?.abort();
  state.layer=mode;
  $('load-stress-slice').disabled=false;
  $('load-crop').disabled=false;
  for(const b of document.querySelectorAll('[data-layer]')) b.setAttribute('aria-pressed',b.dataset.layer===mode);
  if ((mode==='triangles' && state.mode==='crop') || (mode!=='stress' && state.mode==='slice') ||
      (mode==='stress' && state.mode==='crop' && !state.cropStress)) { state.mode='whole'; fit(); }
  renderLayer();
  if (state.mode === 'crop' && state.boundaries && !state.cropBC && ['boundary','dof'].includes(mode)) {
    const abort=new AbortController();
    state.abort=abort;
    try {
      const bc=await readBoundary(state.crop,abort.signal);
      abort.signal.throwIfAborted();
      state.cropBC=bc;
      renderLayer();
    } catch(error) {
      if (!abort.signal.aborted) writeSelection(error.message);
    }
  }
}
async function checkedBoundaryFile(record, signal) {
  const data=await readVerifiedAsset(new URL(`data/torch-preview/${record.path}`,import.meta.url).href,record,signal);
  const raw=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(raw.byteLength!==12*record.records) throw new Error('Native boundary block size mismatch');
  return new DataView(raw);
}
async function readBoundary(crop,signal) {
  if(!state.boundaries) return null;
  const answer={fixed:[],loaded:[]};
  const {nodeId}=cropNodes(crop);
  const [lowX,lowY,lowZ]=crop.originXYZ;
  const [highX,highY,highZ]=crop.shapeXYZ.map((n,i)=>n+crop.originXYZ[i]);
  for (const kind of Object.keys(answer)) {
    for (const b of state.boundaries.boundary[kind]) {
      if (b.z_stop<=lowZ || b.z_start>highZ) continue;
      const d=await checkedBoundaryFile(b,signal);
      for(let i=0;i<d.byteLength;i+=12) {
        const z=d.getUint16(i,true), y=d.getUint16(i+2,true),x=d.getUint16(i+4,true);
        if(x>=lowX&&x<=highX&&y>=lowY&&y<=highY&&z>=lowZ&&z<=highZ && nodeId(x-lowX,y-lowY,z-lowZ)>=0) {
          answer[kind].push([z,y,x,d.getUint16(i+6,true),d.getFloat32(i+8,true)]);
        }
      }
    }
  }
  return answer;
}
async function loadCrop() {
  clearTimeout(sliceTimer);
  state.abort?.abort();
  $('load-stress-slice').disabled=false;
  const abort = new AbortController();
  state.abort=abort;
  $('load-crop').disabled=true;
  writeSelection('Reading exact native slabs…');
  try {
    const side=+$('crop-size').value;
    const xyz=['x','y','z'].map((a,i)=>{
      const v=Number($(`crop-${a}`).value);
      const n=Math.max(0,Math.min(gridXYZ[i]-side,Math.trunc(v)));
      if (!Number.isFinite(n)) throw new Error('Enter a valid voxel index for each axis');
      $(`crop-${a}`).value=n;
      return n;
    });
    const crop=await readOccupancy(state.manifest,xyz,side,abort.signal);
    const bc=['boundary','dof'].includes(state.layer)?await readBoundary(crop,abort.signal):null;
    const stress=state.layer==='stress' && state.voxelStress ? await readCropStress(state.voxelStress,crop,abort.signal) : null;
    abort.signal.throwIfAborted();
    state.crop=crop;
    state.cropBC=bc;
    state.cropStress=stress;
    state.mode='crop';
    renderLayer();
    fit();
  } catch (error) {
    if(!abort.signal.aborted) writeSelection(error.message);
  } finally {
    if (state.abort===abort) $('load-crop').disabled=false;
  }
}
async function loadStressSlice() {
  clearTimeout(sliceTimer);
  state.abort?.abort();
  const controller=new AbortController();
  state.abort=controller;
  $('load-crop').disabled=false;
  const button=$('load-stress-slice');
  button.disabled=true;
  writeSelection('Reading the registered native stress slab…');
  try {
    const axis=$('stress-slice-axis').value;
    const index=$('stress-slice-index').valueAsNumber;
    const values=await readStressPlane(state.voxelStress,state.cutStress,axis,index,controller.signal);
    controller.signal.throwIfAborted();
    const prior=state.mode==='slice' && state.stressSlice;
    state.stressSlice={axis,index,values};
    state.mode='slice';
    renderLayer();
    if (prior?.axis===axis) {
      const normal=stressAxes[axis].normal;
      const offset=(index-prior.index)*pitch;
      camera.position.setComponent(normal,camera.position.getComponent(normal)+offset);
      controls.target.setComponent(normal,controls.target.getComponent(normal)+offset);
      controls.update();
    } else fit();
  } catch(error) {
    if (!controller.signal.aborted) writeSelection(error.message);
  } finally {
    if (state.abort===controller || state.layer!=='stress') button.disabled=false;
  }
}
function updateSliceInputs(axis,index) {
  const max=gridXYZ[stressAxes[axis].normal]-1;
  const bounded=Math.max(0,Math.min(max,index));
  sliceIndices[axis]=bounded;
  $('stress-slice-index').max=$('stress-slice-slide').max=max;
  $('stress-slice-index').value=$('stress-slice-slide').value=bounded;
  $('stress-cut-position').textContent=`${((bounded+0.5)*pitch).toFixed(3)} mm`;
}

function queueStressSlice() {
  if (state.mode!=='slice' && !$('load-stress-slice').disabled) return;
  state.abort?.abort();
  clearTimeout(sliceTimer);
  sliceTimer=setTimeout(loadStressSlice,140);
}
function showTriangles(all) {
  if (!hasExactSurface()) {
    if (restoring) {
      state.visibleBundle=all?null:+$('surface-file').value;
      return;
    }
    prepareFullViewer();
    return;
  }
  state.visibleBundle=all?null:+$('surface-file').value;
  renderLayer();
}

function download(text,name,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a'); a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('save-crop').addEventListener('click',()=>{
  const crop=state.crop;
  const kind=state.layer==='tetra'?'tetra':'triangles';
  download(makeVTK(crop,pitch,kind),`megalodon-${kind}-${crop.originXYZ.join('-')}.vtk`,'text/plain');
});
$('load-crop').addEventListener('click',loadCrop);
$('load-stress-slice').addEventListener('click',loadStressSlice);
$('stress-slice-axis').addEventListener('change',e=>{
  updateSliceInputs(e.target.value,sliceIndices[e.target.value]);
  queueStressSlice();
});
$('stress-slice-slide').addEventListener('input',e=>{
  updateSliceInputs($('stress-slice-axis').value,e.target.valueAsNumber);
  queueStressSlice();
});
$('stress-slice-index').addEventListener('change',e=>{
  if (!Number.isInteger(e.target.valueAsNumber)) return;
  updateSliceInputs($('stress-slice-axis').value,e.target.valueAsNumber);
  queueStressSlice();
});
$('show-paths').addEventListener('change',renderLayer);
$('load-triangles').addEventListener('click',()=>showTriangles(false));
$('load-all-triangles').addEventListener('click',()=>showTriangles(true));
$('surface-color').addEventListener('change',renderLayer);
$('surface-blend').addEventListener('input',e=>{
  blendUniform.value=e.target.valueAsNumber/100;
  $('surface-blend-value').textContent=`${e.target.value}%`;
  needsRender=true;
});
$('crop-at-selection').addEventListener('click',async()=>{
  if(!state.pick) return;
  const side=$('crop-size').valueAsNumber || +$('crop-size').value;
  ['x','y','z'].forEach((axis,i)=>{
    $(`crop-${axis}`).value=Math.min(gridXYZ[i]-side,Math.max(0,Math.floor(state.pick.getComponent(i)/pitch)-Math.floor(side/2)));
  });
  if(state.layer!=='stress') await selectLayer('stress');
  await loadCrop();
});
$('back-whole').addEventListener('click',()=>{clearTimeout(sliceTimer); state.abort?.abort(); $('load-stress-slice').disabled=false; $('load-crop').disabled=false; state.mode='whole'; state.stressSlice=null; renderLayer(); fit();});
for (const button of document.querySelectorAll('[data-layer]')) button.addEventListener('click',()=>selectLayer(button.dataset.layer));
for (const id of ['clipped','cut-axis','cut-pos']) $(id).addEventListener('input',setClip);
for (const id of ['front','side','reset']) $(id).addEventListener('click',()=>fit(id));
let pointerStart=null;
renderer.domElement.addEventListener('pointerdown',e=>{
  pointerStart=touchPositions.size>1?null:[e.clientX,e.clientY];
});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>4) return;
  const r=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
  const hit = ray.intersectObjects(layer.children.filter(x=>x.userData.describe))
    .find(x=>!$('clipped').checked || state.mode!=='whole' || clipping.distanceToPoint(x.point)>=0);
  if(hit) {
    writeSelection(hit.object.userData.describe(hit.instanceId ?? hit.index ?? hit.faceIndex,hit.point));
    return;
  }
  if (!exactSurface.visible) return;
  const surfaceHit=ray.intersectObjects(exactSurface.children.filter(mesh=>mesh.visible),false)[0];
  if(!surfaceHit) return;
  state.pick=surfaceHit.point.clone();
  pickMarker.position.copy(state.pick);
  pickMarker.visible=true;
  $('crop-at-selection').disabled=!state.mappedStress;
  const {object,face,barycoord}=surfaceHit;
  const attribute=object.geometry.getAttribute('sourceStress');
  const code=attribute?Math.round(255*(
    attribute.getX(face.a)*(barycoord?.x??1/3)+attribute.getX(face.b)*(barycoord?.y??1/3)+attribute.getX(face.c)*(barycoord?.z??1/3)
  )):null;
  const point=state.pick.toArray().map(value=>value.toFixed(3)).join(', ');
  writeSelection(`Original surface [${point}] mm${code?' · sampled native stress '+displayStress(code):''}`);
  needsRender=true;

});

try {
  let geometryBytes;
  const geometryPath='data/geometry-overview.json';
  const geometryURL=new URL(geometryPath,import.meta.url).href;
  const geometryRequest=(async()=>{
    if(catalogue[geometryPath]) geometryBytes=await readVerifiedAsset(geometryURL,catalogue[geometryPath]);
    else {
      const response=await fetch(geometryURL);
      if(!response.ok) throw new Error(`Tooth geometry: HTTP ${response.status}`);
      geometryBytes=await response.arrayBuffer();
    }
    return JSON.parse(new TextDecoder().decode(geometryBytes));
  })();
  let volumeManifest,cutManifest,mapManifest;
  [state.geometry,state.manifest,state.surface,state.paths,volumeManifest,cutManifest,mapManifest] = await Promise.all([
    geometryRequest,fetchJSON('data/mask-manifest.json'),fetchJSON('data/gallery-surface.json'),
    fetchJSON('data/gallery-paths.json',true),
    fetchJSON('data/stress-voxels/manifest.json',true),fetchJSON('data/stress-voxels/cuts.json',true),fetchJSON('data/stress-voxels/surface.json',true)]);
  if (volumeManifest) {
    try {
      state.voxelStress=validateStressManifest(volumeManifest,gridXYZ,state.manifest.occupied_voxels);
      state.surfaceStress=await readStressSurface(state.voxelStress,geometryBytes,u32(state.geometry.surface.indices).length/3);
    } catch (error) {
      state.stressError=error.message;
    }
  }
  if(state.voxelStress && mapManifest) {
    try { state.mappedStress=validateSurfaceStress(mapManifest,state.surface,state.voxelStress); }
    catch (error) { state.stressError=error.message; }
  }
  if (state.voxelStress && cutManifest) {
    try { state.cutStress=validateStressCuts(cutManifest,state.voxelStress); }
    catch (error) { state.stressError=error.message; }
  }
  for (const option of $('stress-slice-axis').options) option.disabled=option.value!=='z'&&!state.cutStress;
  updateSliceInputs('z',sliceIndices.z);
  if (state.manifest.occupied_voxels!==967429317||state.surface.triangles!==74293846) throw new Error('Archive geometry does not match the verified specimen');
  const [full,preview] = await Promise.all([fetchJSON('data/torch-full/overview.json',true),fetchJSON('data/torch-preview/overview.json',true)]);
  state.overview=full??preview;
  if (!state.surfaceStress && !full?.stress_available) state.sections=await fetchJSON('data/stress-sections.json');
  if (state.overview && (state.overview.counts.active_dofs!==2947655649 || state.overview.counts.occupied_voxels!==967429317)) throw new Error('Torch block totals do not pass the whole-model count check');
  if(preview) {
    state.boundaries=await fetchJSON('data/torch-preview/manifest.json');
    state.presets=Object.fromEntries(await Promise.all(['support','load','cavity'].map(async name=>[name,await fetchJSON(`data/torch-preview/${name}.json`,true)])));
    for (const [name,crop] of Object.entries(state.presets)) if(crop){
      const b=Object.assign(document.createElement('button'),{type:'button',textContent:`${name[0].toUpperCase()+name.slice(1)} crop`});
      b.addEventListener('click',async()=>{
        const xyz=crop.origin_zyx.slice().reverse(); ['x','y','z'].forEach((axis,i)=>{$(`crop-${axis}`).value=xyz[i];});
        $('crop-size').value=crop.shape_zyx[0];
        await loadCrop();
      });
      $('crop-controls').append(b);
    }
  }
  $('surface-color').options[0].disabled=!state.mappedStress;
  if (!state.mappedStress) $('surface-color').value='neutral';
  const sel=$('surface-file');
  state.surface.chunks.forEach((v,i)=>sel.append(new Option(`${String(i+1).padStart(2,'0')} · faces ${number(v.source_first_face+1)}–${number(v.source_first_face+v.triangles)}`,i)));
  sel.value='37';
  announce(state.stressError|| (state.voxelStress?'Native voxel stress ready. Exact slices and crops load on demand.':full?.stress_available?'Whole-tooth stress and geometry overview loaded. Native detail is available on demand.':preview?'Exact CT and boundary records loaded. Torch stress overview is pending.':'Exact CT geometry and three accepted Torch stress sections.'));
  const downloads=[['Verified result data','data/whole-tooth.json'],['Exact voxel manifest','data/mask-manifest.json'],['Original surface manifest','data/gallery-surface.json'],['Original 74M 3MF','https://github.com/Eliguli712/Antiterrastrae/releases/download/megalodon-ct-18um/Megalodon_FullCT_Native_Internal_74M_18um.3mf'],['Source and method','README.md']];
  if(state.voxelStress) downloads.push(['Native voxel stress tile manifest','data/stress-voxels/manifest.json']);
  if(state.cutStress) downloads.push(['X/Y stress cut tile manifest','data/stress-voxels/cuts.json']);
  if(state.paths) downloads.push(['Registered candidate CT traces','data/gallery-paths.json']);
  if(full) downloads.push(['Whole-tooth stress and DOF blocks','data/torch-full/overview.json']);
  if(preview) downloads.push(['Exact boundary component manifest','data/torch-preview/manifest.json']);
  if(state.mappedStress) downloads.push(['Original surface stress remap audit','data/surface-stress-audit.json']);
  if(full) downloads.push(['Whole-tooth export verification','data/export-verification.json'],['Registered supports and traction','data/registration.json'],['Cavity reconciliation','data/cavity-reconciliation.json']);
  if(location.pathname.startsWith('/design/megalodon/')) downloads.push(['Recovered stress sections (NPZ)','data/evidence/whole-tooth-sections.npz'],['Full front stress image','../assets/torch-native/front.webp'],['Verified data and records','../gallery#whole-tooth-data']);
  for(const [title,href] of downloads) $('downloads').append(Object.assign(document.createElement('a'),{href,textContent:title}));
  buildShell(); renderLayer(); fit();
  dataReady=true;
  if(previewRequested) closePreload('Lightweight overview selected.',true);
  prepareFullViewer();
} catch(error) {
  $('scene-error').hidden=false;
  $('scene-error').textContent=error.message;
  announce('Native viewer failed to load.');
  preloadError(error);
  throw error;
}
