import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { readSurfaceBundle, SOLVER_ORIGIN_XYZ } from './surface-bundles.js';
import { readStressPlane, readCropStress, readStressSurface, validateStressCuts, validateStressManifest } from './stress-voxels.js';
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
const palette = await fetchJSON('assets/palette.json');
const names = Intl.NumberFormat('en-US');
const layers = {
  stress: ['Von Mises stress', 'The accepted ParOSol field uses native Q1 hexahedral voxels.'],
  boundary: ['Boundary conditions', 'Blue spheres mark prescribed displacement. Gold arrows show the resultant applied load.'],
  void: ['Internal structures', 'Open a native crop to inspect exact solid–void interfaces. The CT census found 930,788 enclosed six-connected components.'],
  tetra: ['Voxel tetrahedra', 'Six conforming geometric tetrahedra per material voxel. The whole mask defines 5,804,575,902 tetrahedra for viewing and export.'],
  triangles: ['Surface triangles', 'The complete tooth is visible immediately. Load all 74,293,846 original faces on demand, or inspect a verified bundle.'],
  dof: ['Degrees of freedom', 'The accepted model has three displacement components per active corner. Fixed components reduce the free count to 2,932,400,325.'],
};
const state = { layer: 'stress', mode: 'whole', geometry: null, overview: null, manifest: null,
  boundaries: null, presets: null, sections: null, paths: null, surface: null, crop: null, cropBC: null,
  voxelStress: null, surfaceStress: null, cropStress: null, cutStress: null, stressSlice: null, stressError: null,
  exactFaces: 0, exactBundles: 0, exactIsFull: false, loadingSurface: false, abort: null };

async function fetchJSON(path, optional = false) {
  const response = await fetch(path, {cache: optional ? 'no-cache' : 'default'});
  if (optional && response.status === 404) return null;
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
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
function stressColor(mpa) { return gradient(Math.log10(Math.max(0.5, mpa) / 0.5) / 3); }
function cssGradient() {
  return `linear-gradient(90deg,${palette.rgb.slice(1).map(rgb => `rgb(${rgb.join(',')})`).join(',')})`;
}
function number(value) { return names.format(value); }

const viewport = $('viewport');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (_) {
  $('scene-error').hidden = false;
  $('scene-error').textContent = 'WebGL 2 is unavailable. Open this viewer on a browser with hardware acceleration.';
  throw new Error('WebGL 2 initialization failed');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.localClippingEnabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.003, 630);
camera.up.set(0, 0, 1);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.minDistance = 0.02;
controls.maxDistance = 380;
const base = new THREE.Group();
const layer = new THREE.Group();
const exactSurface = new THREE.Group();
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
  camera.position.copy(c).add(new THREE.Vector3(...direction).normalize().multiplyScalar(span*1.86));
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
  const value=0.5*10**(3*(code-1)/254);
  return `≈${value.toPrecision(3)} MPa`;
}

function drawStress() {
  setLegend('von Mises stress (MPa) · log scale', ['0.5','5','50','500']);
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
function drawTriangles() {
  const selection=+$('surface-file').value;
  const chunk=state.surface.chunks[selection];
  const color=$('surface-color').value;
  setLegend('von Mises (MPa) · block means',['0.5','5','50','500'],color==='stress');
  const complete=state.exactFaces===state.surface.triangles;
  if (complete) {
    sceneInfo('Complete original surface','74,293,846 original faces · native archive geometry');
    writeSelection('All 75 original bundles verified and loaded.');
  } else if (state.exactIsFull && state.loadingSurface) {
    sceneInfo('Whole tooth · loading original faces','The complete overview remains visible during streaming');
    writeSelection(`${number(state.exactFaces)} of ${number(state.surface.triangles)} original faces · ${state.exactBundles} / ${state.surface.chunks.length} bundles`);
  } else if (state.exactIsFull && state.exactFaces) {
    sceneInfo('Whole tooth · original data loading paused','The complete overview shows the entire specimen');
    writeSelection(`${number(state.exactFaces)} verified original faces loaded alongside the whole-tooth overview.`);
  } else if (state.exactFaces) {
    sceneInfo('Whole tooth · original bundle overlay','The selected exact bundle overlays the complete overview');
    writeSelection(`${number(state.exactFaces)} verified original faces in the selected bundle. Load all original triangles for exact whole-tooth coverage.`);
  } else {
    sceneInfo('Complete tooth overview','Load original faces from the gallery archive on demand');
    writeSelection(`Selected bundle covers original faces ${number(chunk.source_first_face+1)}–${number(chunk.source_first_face+chunk.triangles)}.`);
  }
}

function clearExactSurface() {
  dispose(exactSurface);
  if (state.mode === 'whole' && state.layer === 'triangles' && shell) shell.visible=true;
  needsRender=true;
  state.exactFaces=0;
  state.exactBundles=0;
  state.exactIsFull=false;
  state.loadingSurface=false;
  $('surface-progress').hidden=true;
  $('surface-progress').value=0;
  $('release-triangles').hidden=true;
}

function nativeSurfaceMaterial() {
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{
    const offset=SOLVER_ORIGIN_XYZ.map(x=>x.toFixed(3)).join(',');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      `vec3 transformed=position*0.009-vec3(${offset});`);
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_COLOR
      vColor.rgb=mix(vColor.rgb/12.92,pow((vColor.rgb+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),vColor.rgb));
      #endif`);
  };
  return material;
}

function blockColors() {
  if (!state.overview?.stress_available) return null;
  const [nz,ny,nx]=state.overview.block_shape_zyx;
  const data=new Uint8Array(nx*ny*nz);
  for (const r of state.overview.blocks) if (Number.isFinite(r[4])) {
    data[(r[2]*ny+r[1])*nx+r[0]]=Math.round(1+254*fraction(Math.log10(Math.max(0.5,r[4])/0.5)/3));
  }
  return { data,shape:[nx,ny,nz], step:state.overview.block_width_voxels*pitch };
}

function addCompactBundle(parts, sampled) {
  const material=nativeSurfaceMaterial();
  for (const part of parts) {
    const g=new THREE.BufferGeometry();
    const grid=part.grid;
    g.setAttribute('position',new THREE.BufferAttribute(grid,3));
    g.setIndex(new THREE.BufferAttribute(part.indices,1));
    const box=new THREE.Box3();
    const rgb=part.rgb ?? new Uint8Array(grid.length);
    const voxel=new THREE.Vector3();
    for (let i=0;i<grid.length;i+=3) {
      const x=grid[i]*0.009-SOLVER_ORIGIN_XYZ[0],y=grid[i+1]*0.009-SOLVER_ORIGIN_XYZ[1],z=grid[i+2]*0.009-SOLVER_ORIGIN_XYZ[2];
      box.expandByPoint(voxel.set(x,y,z));
      if (sampled) {
        const [nx,ny,nz]=sampled.shape;
        const ix=Math.floor(x/sampled.step),iy=Math.floor(y/sampled.step),iz=Math.floor(z/sampled.step);
        const q=ix>=0&&ix<nx&&iy>=0&&iy<ny&&iz>=0&&iz<nz?sampled.data[(iz*ny+iy)*nx+ix]:0;
        rgb.set(palette.rgb[q],i);
      }
    }
    g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3,true));
    exactSurface.add(new THREE.Mesh(g,material));
    state.exactFaces+=part.indices.length/3;
  }
  state.exactBundles++;
  $('surface-progress').value=state.exactFaces;
  needsRender=true;
}

const drawers={stress:drawStress,boundary:drawBoundary,void:drawVoid,tetra:drawTetra,triangles:drawTriangles,dof:drawDOF};
function renderLayer() {
  if (!state.geometry || !shell) return;
  dispose(layer);
  controls.enableRotate=state.mode!=='slice';
  const whole = state.mode === 'whole';
  const surfaceLayer=state.layer==='triangles';
  const voxelStressLayer=state.layer==='stress' && state.voxelStress;
  const exactComplete=surfaceLayer && state.exactFaces===state.surface?.triangles;
  shell.visible=whole&&!exactComplete;
  exactSurface.visible=whole&&surfaceLayer;
  floor.visible=whole;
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
  if (state.layer==='triangles' && mode!==state.layer) {
    state.abort?.abort();
    clearExactSurface();
    $('load-triangles').disabled=false;
    $('load-all-triangles').disabled=false;
  } else state.abort?.abort();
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
  const response=await fetch(`data/torch-preview/${record.path}`,{signal});
  if(!response.ok) throw new Error(`Native boundary block HTTP ${response.status}`);
  const data=await response.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
  if(data.byteLength!==record.bytes||hash!==record.sha256) throw new Error('Native boundary block hash mismatch');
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
async function loadTriangles(all) {
  state.abort?.abort();
  clearExactSurface();
  const abort=new AbortController(); state.abort=abort;
  state.exactIsFull=all;
  state.loadingSurface=true;
  $('load-triangles').disabled=true;
  $('load-all-triangles').disabled=true;
  $('release-triangles').hidden=false;
  $('surface-progress').hidden=!all;
  const requested=$('surface-color').value;
  const sampled=requested==='stress'?blockColors():null;
  const color=sampled?'stress':requested==='100'?'100':'50';
  const selected=state.surface.chunks[+$('surface-file').value];
  const queue=all?state.surface.chunks:[selected];
  try {
    drawTriangles();
    if (!all) writeSelection('Fetching and verifying original surface bundle…');
    for (const chunk of queue) {
      const parts=await readSurfaceBundle(chunk,abort.signal,color);
      abort.signal.throwIfAborted();
      addCompactBundle(parts,sampled);
      drawTriangles();
      exactSurface.visible=true;
    }
    if (all && state.exactFaces!==state.surface.triangles) throw new Error('The original face sequence is incomplete.');
    if (all && state.exactFaces===state.surface.triangles) shell.visible=false;
    needsRender=true;
    if (all) writeSelection(`All ${state.exactBundles} original bundles verified · ${number(state.exactFaces)} original faces loaded.`);
  } catch(error) {
    if (!abort.signal.aborted) {
      state.loadingSurface=false;
      drawTriangles();
      writeSelection(`${$('selection').textContent}
${error.message}`);
    }
  } finally {
    if(state.abort===abort) {
      state.loadingSurface=false;
      $('load-triangles').disabled=false;
      $('load-all-triangles').disabled=false;
    }
  }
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
$('load-triangles').addEventListener('click',()=>loadTriangles(false));
$('load-all-triangles').addEventListener('click',()=>loadTriangles(true));
function releaseExact() {
  state.abort?.abort();
  clearExactSurface();
  $('load-triangles').disabled=false;
  $('load-all-triangles').disabled=false;
  renderLayer();
}
$('release-triangles').addEventListener('click',releaseExact);
$('surface-file').addEventListener('change',releaseExact);
$('surface-color').addEventListener('change',releaseExact);
$('back-whole').addEventListener('click',()=>{clearTimeout(sliceTimer); state.abort?.abort(); $('load-stress-slice').disabled=false; $('load-crop').disabled=false; state.mode='whole'; state.stressSlice=null; renderLayer(); fit();});
for (const button of document.querySelectorAll('[data-layer]')) button.addEventListener('click',()=>selectLayer(button.dataset.layer));
for (const id of ['clipped','cut-axis','cut-pos']) $(id).addEventListener('input',setClip);
for (const id of ['front','side','reset']) $(id).addEventListener('click',()=>fit(id));
let pointerStart=null;
renderer.domElement.addEventListener('pointerdown',e=>{pointerStart=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>4) return;
  const r=renderer.domElement.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
  const hit = ray.intersectObjects(layer.children.filter(x=>x.userData.describe))
    .find(x=>!$('clipped').checked || state.mode!=='whole' || clipping.distanceToPoint(x.point)>=0);
  if(hit) writeSelection(hit.object.userData.describe(hit.instanceId ?? hit.index ?? hit.faceIndex,hit.point));
});

try {
  let geometryBytes;
  const geometryRequest=fetch('data/geometry-overview.json').then(async response=>{
    if (!response.ok) throw new Error(`Tooth geometry: HTTP ${response.status}`);
    geometryBytes=await response.arrayBuffer();
    return JSON.parse(new TextDecoder().decode(geometryBytes));
  });
  let volumeManifest,cutManifest;
  [state.geometry,state.manifest,state.surface,state.paths,volumeManifest,cutManifest] = await Promise.all([
    geometryRequest,fetchJSON('data/mask-manifest.json'),fetchJSON('data/gallery-surface.json'),
    fetchJSON('data/gallery-paths.json',true),
    fetchJSON('data/stress-voxels/manifest.json',true),fetchJSON('data/stress-voxels/cuts.json',true)]);
  if (volumeManifest) {
    try {
      state.voxelStress=validateStressManifest(volumeManifest,gridXYZ,state.manifest.occupied_voxels);
      state.surfaceStress=await readStressSurface(state.voxelStress,geometryBytes,u32(state.geometry.surface.indices).length/3);
    } catch (error) {
      state.stressError=error.message;
    }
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
  $('surface-torch').disabled=Boolean(state.voxelStress)||!full?.stress_available;
  $('surface-torch').hidden=Boolean(state.voxelStress);
  const sel=$('surface-file');
  state.surface.chunks.forEach((v,i)=>sel.append(new Option(`${String(i+1).padStart(2,'0')} · faces ${number(v.source_first_face+1)}–${number(v.source_first_face+v.triangles)}`,i)));
  sel.value='37';
  announce(state.stressError|| (state.voxelStress?'Native voxel stress ready. Exact slices and crops load on demand.':full?.stress_available?'Whole-tooth stress and geometry overview loaded. Native detail is available on demand.':preview?'Exact CT and boundary records loaded. Torch stress overview is pending.':'Exact CT geometry and three accepted Torch stress sections.'));
  const downloads=[['Verified result data','data/whole-tooth.json'],['Exact voxel manifest','data/mask-manifest.json'],['Original surface manifest','data/gallery-surface.json'],['Original 74M 3MF','https://github.com/Eliguli712/Antiterrastrae/releases/download/megalodon-ct-18um/Megalodon_FullCT_Native_Internal_74M_18um.3mf'],['Source and method','README.md']];
  if(state.voxelStress) downloads.push(['Native voxel stress tile manifest','data/stress-voxels/manifest.json']);
  downloads.push(['Whole-tooth export verification','data/export-verification.json'],
    ['Registered supports and traction','data/registration.json'],['Cavity reconciliation','data/cavity-reconciliation.json'],
    ['Recovered stress sections (NPZ)','data/evidence/whole-tooth-sections.npz'],
    ['Full front stress image','../assets/torch-native/front.webp'],
    ['Verified data and records','../gallery#whole-tooth-data']);
  if(state.cutStress) downloads.push(['X/Y stress cut tile manifest','data/stress-voxels/cuts.json']);
  if(state.paths) downloads.push(['Registered candidate CT traces','data/gallery-paths.json']);
  if(full) downloads.push(['Whole-tooth stress and DOF blocks','data/torch-full/overview.json']);
  if(preview) downloads.push(['Exact boundary component manifest','data/torch-preview/manifest.json']);
  for(const [title,href] of downloads) $('downloads').append(Object.assign(document.createElement('a'),{href,textContent:title}));
  buildShell(); renderLayer(); fit();
} catch(error) {
  $('scene-error').hidden=false;
  $('scene-error').textContent=error.message;
  announce('Native viewer failed to load.');
  throw error;
}
