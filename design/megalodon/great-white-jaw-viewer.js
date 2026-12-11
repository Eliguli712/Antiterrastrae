import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';

const DEG = Math.PI/180;
// These coordinates use the preprint solver's meter frame. The hinge is an
// illustrative articulation of the flattened museum surface. The tooth pose
// and both root-seat centres come from the archive's registration.npz.
const hinge = new THREE.Vector2(-.006,-.042);
const seated = new THREE.Vector3(0,.2265245202,.0782662096);
const extract = new THREE.Vector3(.11686213,-.99279994,.02629731).multiplyScalar(.058);
const rootSeats = [
 new THREE.Vector3(-.0127963277,.2231827126,.0780849256),
 new THREE.Vector3(.0127963277,.2298663277,.0784474936),
];
const biteSite = {
 anterior:new THREE.Vector3(.043,.226,.095),
 posterior:new THREE.Vector3(.145,.045,.032),
};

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
     return (1.0-smoothstep(-0.108,0.026,p.y))*jawAngle;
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
 const gape = {value:Math.PI};
 const jaw = makeJaw(jawGeometry,gape);
 scene.add(jaw);
 const tooth = new THREE.Mesh(toothGeometry,new THREE.MeshStandardMaterial({
  color:0xefb245,roughness:.38,metalness:.13,emissive:0x241300,emissiveIntensity:.18,
 }));
 scene.add(tooth);
 const seatMarkerMaterial = new THREE.MeshBasicMaterial({color:0x73e8dc});
 const markers=new THREE.Group();
 scene.add(markers);
 const seatMarkerGeometry = new THREE.SphereGeometry(.0026,14,10);
 for(const point of rootSeats){
  const marker = new THREE.Mesh(seatMarkerGeometry,seatMarkerMaterial);
  marker.position.copy(point);
  markers.add(marker);
 }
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
 function view(close){
  if(close){
   target.copy(seated);
   camera.position.set(.11,.382,.199);
  }else{
   target.set(0,.088,-.047);
   const portraitScale = Math.max(1,1.27/camera.aspect);
   camera.position.set(.29,.65,.25).sub(target).multiplyScalar(portraitScale).add(target);
  }
  controls.target.copy(target);
  controls.update();
  draw();
 }
 function pose(opening,progress,bite) {
  gape.value = (168-opening)*DEG;
  tooth.position.copy(seated).addScaledVector(extract,1-progress);
  arrow.position.copy(biteSite[bite]);
  arrow.position.z+=.053;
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
  jaw.visible=tooth.visible=markers.visible=arrow.visible=!stressMode;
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
 new ResizeObserver(resize).observe(host);
 resize();
 view(false);
 return {pose,view,showStress};
}
