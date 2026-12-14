import * as THREE from './vendor/three.module.js';
import {subdivideJaw} from './great-white-jaw-detail.js';
import {figure8Placement} from './great-white-jaw-registration.js';
import {OrbitControls} from './vendor/OrbitControls.js';

const DEG = Math.PI/180;
// Sampled cusp references in the archive's metre frame. The museum scan
// contains both arches laid open. Fold the negative-y half upward so its
// dental surface points toward the facing row, while preserving the raw scan
// for the published stress visualisation.
const hinge=new THREE.Vector2(-.006,-.042);
const closeTurn=-128;
const openingFraction=y=>1-THREE.MathUtils.smoothstep(y,-.065,.022);
const cusp={
 anterior:{fixed:new THREE.Vector3(.0477,.2268,.0936),moving:new THREE.Vector3(.0396,-.2349,.045)},
 posterior:{fixed:new THREE.Vector3(.1512,.0558,-.0027),moving:new THREE.Vector3(.1161,-.0756,-.009)},
};
const axisZ=new THREE.Vector3(0,0,1);
const axisX=new THREE.Vector3(1,0,0);
const crownAxis=new THREE.Vector3(0,-1,0);
const protectedJawPoints=[
 ...Object.values(cusp).flatMap(({fixed,moving})=>[fixed,moving]),
 ...figure8Placement.seatCenters.map(p=>new THREE.Vector3(...p)),
];

function articulated(point,angle){
 const y=point.y-hinge.x,z=point.z-hinge.y;
 const rotation=angle*openingFraction(point.y),sin=Math.sin(rotation),cos=Math.cos(rotation);
 return new THREE.Vector3(point.x,hinge.x+y*cos-z*sin,hinge.y+y*sin+z*cos);
}

function decodeGeometry(buffer) {
 const header = new DataView(buffer);
 if(header.byteLength<20||header.getUint32(0)!==0x47574a31)throw new Error('Unexpected jaw geometry header');
 const sizes = [4,8,12,16].map(offset=>header.getUint32(offset,true)*3);
 if(sizes.some(size=>!size)||20+4*sizes.reduce((sum,size)=>sum+size,0)!==buffer.byteLength){
  throw new Error('Truncated jaw or tooth geometry');
 }
 let offset = 20;
 return [0,2].map(index=>{
  const positions = new Float32Array(buffer,offset,sizes[index]);
  offset += positions.byteLength;
  const indices = new Uint32Array(buffer,offset,sizes[index+1]);
  offset += indices.byteLength;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  return geometry;
 });
}

function makeJaw(geometry,gape) {
 const material = new THREE.MeshStandardMaterial({color:0xd2b28a,roughness:.77,metalness:.02});
 material.onBeforeCompile = shader=>{
  shader.uniforms.jawAngle = gape;
  shader.uniforms.jawHinge = {value:hinge};
  shader.vertexShader = shader.vertexShader
   .replace('#include <common>',`#include <common>
    uniform float jawAngle;
    uniform vec2 jawHinge;
    vec2 rotateJaw(vec2 p,float a) {
     float s=sin(a),c=cos(a);
     return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
    }
    float rotateAmount(vec3 p) {
     return (1.0-smoothstep(-0.065,0.022,p.y))*jawAngle;
    }`)
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    objectNormal.yz=rotateJaw(objectNormal.yz,rotateAmount(position));`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.yz=jawHinge+rotateJaw(transformed.yz-jawHinge,rotateAmount(position));`);
 };
 const jaw = new THREE.Mesh(geometry,material);
 jaw.frustumCulled = false;
 return jaw;
}

export default function createViewer(host,buffer) {
 const [jawGeometry,toothGeometry] = decodeGeometry(buffer);
 const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.22;
 const scene = new THREE.Scene();
 const camera = new THREE.PerspectiveCamera(37,1,.002,8);
 camera.up.set(0,0,1);
 const controls = new OrbitControls(camera,renderer.domElement);
 controls.minDistance = .12;
 controls.maxDistance = 2.2;
 controls.enableDamping = false;
 const gape = {value:(closeTurn+20)*DEG};
 const jaw = makeJaw(jawGeometry,gape);
 scene.add(jaw);
 toothGeometry.computeBoundingBox();
 const originalSize=toothGeometry.boundingBox.getSize(new THREE.Vector3());
 const specimenCenter=toothGeometry.boundingBox.getCenter(new THREE.Vector3());
 toothGeometry.center();
 const tooth = new THREE.Mesh(toothGeometry,new THREE.MeshStandardMaterial({
  color:0xefb245,roughness:.38,metalness:.13,emissive:0x241300,emissiveIntensity:.18,
 }));
 const testBody=new THREE.Group();
 const rotationBody=new THREE.Group();
 rotationBody.add(tooth);
 testBody.add(rotationBody);
 scene.add(testBody);
 let uploaded,highGeometry,detailMode='native',registrationMode=false;
 function setDetail(value){
  detailMode=value;
  if(value==='high')highGeometry??=subdivideJaw(jawGeometry,protectedJawPoints);
  jaw.geometry=registrationMode||value!=='high'?jawGeometry:highGeometry;
  draw();
 }
 function setBody(object){
  if(uploaded)rotationBody.remove(uploaded);
  uploaded=object;
  if(uploaded)rotationBody.add(uploaded);
  if(uploaded)uploaded.visible=!registrationMode;
  tooth.visible=registrationMode||!uploaded;
  draw();
 }
 function setSpecimen({positions,indices,mesh}){
  const detail=new THREE.BufferGeometry();
  detail.setAttribute('position',new THREE.BufferAttribute(positions,3));
  detail.setIndex(new THREE.BufferAttribute(indices,1));
  detail.computeBoundingBox();
  detail.boundingBox.getCenter(specimenCenter);
  detail.computeVertexNormals();
  tooth.geometry.dispose();
  tooth.geometry=detail;
  tooth.position.copy(specimenCenter).negate();
  host.dataset.specimenTriangles=String(mesh.triangles);
  host.dataset.specimenBytes=String(mesh.bytes);
  if(registrationMode)positionRegisteredSpecimen();
  draw();
 }
 const seatMarkerMaterial = new THREE.MeshBasicMaterial({color:0x73e8dc});
 const markers=new THREE.Group();
 scene.add(markers);
 const seatMarkerGeometry = new THREE.SphereGeometry(.0026,14,10);
 for(let i=0;i<2;i++)markers.add(new THREE.Mesh(seatMarkerGeometry,seatMarkerMaterial));
 const seats=new THREE.Group();
 const seatPositions=new Float32Array(figure8Placement.seatSamples);
 for(const [start,end,col] of [
  [0,figure8Placement.leftSeatSamples*3,0xff9bd1],
  [figure8Placement.leftSeatSamples*3,seatPositions.length,0x9ef4ec],
 ]){
  const dots=new THREE.BufferGeometry();
  dots.setAttribute('position',new THREE.BufferAttribute(seatPositions.subarray(start,end),3));
  const dotMaterial=new THREE.PointsMaterial({color:col,size:4,sizeAttenuation:false,depthTest:false});
  seats.add(new THREE.Points(dots,dotMaterial));
 }
 seats.visible=false;
 scene.add(seats);
 const patch=new THREE.Group();
 const contactColors=[0xf18d66,0xf6be69,0xf7e396,0xffffd7];
 for(const color of contactColors){
  const geometry=new THREE.RingGeometry(.76,1,48);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.84,side:THREE.DoubleSide}));
  patch.add(mesh);
 }
 scene.add(patch);
 patch.visible=false;
 const arrow = new THREE.ArrowHelper(
  new THREE.Vector3(0,0,-1),new THREE.Vector3(),.043,0xffd289,.012,.014,
 );
 scene.add(arrow);
 scene.add(new THREE.HemisphereLight(0xf7eddb,0x55757f,2.35));
 const key = new THREE.DirectionalLight(0xffe9c5,3.2);
 key.position.set(-.2,.5,.65);
 scene.add(key);
 const rim = new THREE.DirectionalLight(0x89ddec,2.25);
 rim.position.set(.35,-.45,.25);
 scene.add(rim);

 const target = new THREE.Vector3();
 const direction = new THREE.Vector3();
 let frame;
 function draw(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=undefined;
   renderer.render(scene,camera);
  });
 }
 function resize(){
  const {clientWidth:width,clientHeight:height} = host;
  if(!width||!height)return;
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  draw();
 }
 let focus=new THREE.Vector3(0,.14,.045);
 function view(close=false,layout='oblique'){
  if(close){
   target.copy(focus);
   camera.position.copy(target).add(new THREE.Vector3(.12,.19,.13));
  }else{
   target.set(0,.080,.036);
   const portraitScale = 1.2*Math.max(1,1.27/camera.aspect);
   const preset=layout==='front'?[0,.62,.105]:layout==='side'?[.62,.13,.12]:[.33,.60,.20];
   camera.position.set(...preset).sub(target).multiplyScalar(portraitScale).add(target);
  }
  controls.target.copy(target);
  controls.update();
  draw();
 }
 function contactGeometry(opening,position,layout,dimensions){
  const angle=(closeTurn+opening)*DEG;
  const stationary=cusp[position].fixed,moving=articulated(cusp[position].moving,angle);
  const size=dimensions??originalSize.toArray();
  const axis=layout==='transverse'?0:layout==='longitudinal'?1:2;
  return {stationary,moving,gap:stationary.distanceTo(moving),thickness:size[axis],angle};
 }
 function pose(opening,progress,position,layout,dimensions){
  if(registrationMode){
   registrationMode=false;
   host.dataset.jawPlacement='bite';
   if(uploaded)uploaded.visible=true;
   tooth.visible=!uploaded;
   jaw.geometry=detailMode==='high'?highGeometry:jawGeometry;
  }
  seats.visible=false;
  markers.visible=arrow.visible=true;
  const {stationary,moving,angle}=contactGeometry(opening,position,layout,dimensions);
  gape.value=angle;
  const normal=moving.clone().sub(stationary).normalize();
  focus=stationary.clone().lerp(moving,.5);
  const away=position==='posterior'?new THREE.Vector3(.075,.021,0):new THREE.Vector3(0,.087,0);
  testBody.position.copy(focus).addScaledVector(away,1-progress);
  testBody.quaternion.setFromUnitVectors(axisZ,normal);
  rotationBody.quaternion.identity();
  if(layout==='transverse')rotationBody.quaternion.setFromUnitVectors(axisX,axisZ);
  if(layout==='longitudinal')rotationBody.quaternion.setFromUnitVectors(crownAxis,axisZ);
  arrow.position.copy(moving).addScaledVector(normal,.04);
  arrow.setDirection(normal.clone().negate());
  markers.children[0].position.copy(stationary);
  markers.children[1].position.copy(moving);
  patch.position.copy(stationary).addScaledVector(normal,.0004);
  patch.quaternion.setFromUnitVectors(axisZ,normal);
  draw();
 }
 function positionRegisteredSpecimen(){
  testBody.position.set(...figure8Placement.location).add(specimenCenter);
  testBody.quaternion.identity();
  rotationBody.quaternion.identity();
 }
 function showRegistration(){
  registrationMode=true;
  host.dataset.jawPlacement='figure8';
  gape.value=0;
  jaw.geometry=jawGeometry;
  positionRegisteredSpecimen();
  focus.set(...figure8Placement.location);
  if(uploaded)uploaded.visible=false;
  tooth.visible=true;
  seats.visible=true;
  markers.visible=arrow.visible=patch.visible=false;
  view(true);
 }
 function showContact(model,enabled){
  patch.visible=Boolean(!registrationMode&&enabled&&model?.force>0);
  if(patch.visible)patch.children.forEach((ring,index)=>
   ring.scale.setScalar(Math.max(.0001,model.contactRadius*(1-index*.23))));
  draw();
 }

 let stressMesh;
 const stressStyles={
  vonMises:{anchors:[0,.1,2,20],palette:[0x201a49,0x3869be,0x16b6a5,0xffd454]},
  s22:{anchors:[-22,-4,0,4,22],palette:[0x143875,0x639bc4,0xf1e9da,0xf39a67,0x9a251e]},
 };
 function showStress(metric,samples){
  const stressMode=metric!=='motion';
  if(stressMode){
   const {anchors,palette}=stressStyles[metric];
   const count=jawGeometry.index.count/3;
   if(samples.length!==count*2)throw new Error('Stress and boundary face counts differ');
   if(!stressMesh){
    const boundary=jawGeometry.toNonIndexed();
    boundary.deleteAttribute('normal');
    boundary.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*9),3));
    stressMesh=new THREE.Mesh(boundary,new THREE.MeshBasicMaterial({
     vertexColors:true,toneMapped:false,side:THREE.DoubleSide,
    }));
    scene.add(stressMesh);
   }
   const attr=stressMesh.geometry.getAttribute('color');
   const colors=palette.map(hex=>new THREE.Color(hex));
   const color=new THREE.Color();
   const offset=metric==='s22'?count:0;
   for(let face=0;face<count;face++){
    const value=samples[offset+face];
    const index=anchors.findIndex((bound,i)=>i&&value<=bound);
    const high=index<0?anchors.length-1:index;
    const proportion=THREE.MathUtils.clamp((value-anchors[high-1])/(anchors[high]-anchors[high-1]),0,1);
    color.copy(colors[high-1]).lerp(colors[high],proportion);
    for(let i=0;i<3;i++)attr.setXYZ(3*face+i,color.r,color.g,color.b);
   }
   attr.needsUpdate=true;
  }
  if(stressMesh)stressMesh.visible=stressMode;
  jaw.visible=testBody.visible=markers.visible=arrow.visible=!stressMode;
  seats.visible=!stressMode&&registrationMode;
  if(stressMode||registrationMode)patch.visible=markers.visible=arrow.visible=false;
  draw();
 }
 controls.addEventListener('change',draw);
 host.addEventListener('keydown',event=>{
  const sign={ArrowLeft:1,ArrowRight:-1,'+':-1,'-':1}[event.key];
  if(!sign)return;
  event.preventDefault();
  direction.copy(camera.position).sub(controls.target);
  if(event.key.startsWith('Arrow'))direction.applyAxisAngle(camera.up,sign*12*DEG);
  else direction.setLength(THREE.MathUtils.clamp(direction.length()*(1+.12*sign),controls.minDistance,controls.maxDistance));
  camera.position.copy(controls.target).add(direction);
  controls.update();
  draw();
 });
 host.append(renderer.domElement);
 host.dataset.specimenTriangles=String(toothGeometry.index.count/3);
 host.dataset.jawPlacement='bite';
 new ResizeObserver(resize).observe(host);
 resize();
 view(false);
 return {pose,contactGeometry,view,showStress,showContact,showRegistration,setBody,setDetail,setSpecimen};
}
