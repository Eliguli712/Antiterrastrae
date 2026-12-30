import {jawPaperPalette,jawPaperStressBin} from './great-white-jaw-palette.js';
import {jawField} from './great-white-jaw-field.js';
import {sites as cusp,insertionAxis,installBoundaryStudy} from './great-white-jaw-fit.js';
import * as THREE from './vendor/three.module.js';
import {subdivideJaw} from './great-white-jaw-detail.js?v=reference-colour-1';
import {jawStressAtVertices} from './great-white-jaw-refine.js?v=gape-fem-1';
import {figure8Placement} from './great-white-jaw-registration.js';
import {rootSeatSupports} from './great-white-jaw-seats.js';
import {OrbitControls} from './vendor/OrbitControls.js';

const DEG = Math.PI/180;
// Sampled cusp references in the archive's metre frame. The museum scan
// contains both arches laid open. Fold the negative-y half upward so its
// dental surface points toward the facing row, while preserving the raw scan
// for the published stress visualisation.
const hinge=new THREE.Vector2(-.006,-.042);
const closeTurn=-128;
const openingFraction=y=>1-THREE.MathUtils.smoothstep(y,-.065,.022);
const axisZ=new THREE.Vector3(0,0,1);
const axisX=new THREE.Vector3(1,0,0);
const crownAxis=new THREE.Vector3(0,-1,0);
const registeredOrigin=new THREE.Vector3(...figure8Placement.location);
// Area-weighted outward normal of the Figure 8 jaw facets within 1.5 mm.
// The straight approach is illustrative and finishes at the published pose.
const seatApproach=new THREE.Vector3(-.37583121,-.07509078,.92364077).multiplyScalar(.024);
const protectedJawPoints=[
 ...Object.values(cusp).flatMap(({fixed,moving})=>[fixed,moving]),
 ...Array.from({length:figure8Placement.seatSamples.length/3},(_,i)=>new THREE.Vector3().fromArray(figure8Placement.seatSamples,i*3)),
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

function posedJaw(geometry,samples,rows){
 if(rows.length!==3||rows.some(row=>row.length!==4||!row.every(Number.isFinite))){
  throw new Error('Invalid solved gape transform');
 }
 const matrix=new THREE.Matrix4().set(...rows[0],...rows[1],...rows[2],0,0,0,1);
 const determinant=matrix.determinant();
 if(!Number.isFinite(determinant)||determinant<=0)throw new Error('Solved gape transform reverses the jaw');
 const faces=geometry.index.array;
 if(samples.length!==faces.length/3)throw new Error('Solved stress and boundary face counts differ');
 const source=geometry.getAttribute('position').array,positions=new Float64Array(source.length);
 const point=new THREE.Vector3();
 for(let i=0;i<source.length;i+=3){
  point.fromArray(source,i).applyMatrix4(matrix).toArray(positions,i);
 }
 const stress=jawStressAtVertices(positions,faces,samples);
 const posed=new THREE.BufferGeometry();
 posed.setAttribute('position',new THREE.BufferAttribute(new Float32Array(positions),3));
 posed.setIndex(new THREE.BufferAttribute(faces,1));
 posed.setAttribute('jawReferenceStress',new THREE.BufferAttribute(stress,1));
 const anchors=protectedJawPoints.map(point=>point.clone().applyMatrix4(matrix));
 return {posed,positions,anchors};
}

function makeJaw(geometry,gape) {
 const material = new THREE.MeshStandardMaterial({color:0xdacdb5,roughness:.68,metalness:.045});
 const colours=new Uint8Array(jawPaperPalette.flatMap(hex=>[(hex>>16)&255,(hex>>8)&255,hex&255,255]));
 const jawPalette=new THREE.DataTexture(colours,jawPaperPalette.length,1);
 jawPalette.colorSpace=THREE.SRGBColorSpace;
 jawPalette.needsUpdate=true;
 const reference={value:geometry.hasAttribute('jawReferenceStress')};
 material.onBeforeCompile = shader=>{
  shader.uniforms.jawAngle = gape;
  shader.uniforms.jawHinge = {value:hinge};
  shader.uniforms.jawPalette={value:jawPalette};
  shader.uniforms.jawHasReference=reference;
  shader.vertexShader = shader.vertexShader
   .replace('#include <common>',`#include <common>
    uniform float jawAngle;
    uniform vec2 jawHinge;
    attribute float jawReferenceStress;
    varying float jawMpa;
    vec2 rotateJaw(vec2 p,float a) {
     float s=sin(a),c=cos(a);
     return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
    }
    float rotateAmount(vec3 p) {
     return (1.0-smoothstep(-0.065,0.022,p.y))*jawAngle;
    }`)
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    if(jawAngle!=0.0) objectNormal.yz=rotateJaw(objectNormal.yz,rotateAmount(position));`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    if(jawAngle!=0.0) transformed.yz=jawHinge+rotateJaw(transformed.yz-jawHinge,rotateAmount(position));
    jawMpa=jawReferenceStress;`);
  // Match the archived static mesh colours. Keep the paper lookup independent
  // of the camera, lights and the illustrative gape transformation.
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <common>',`#include <common>
    uniform sampler2D jawPalette;
    uniform bool jawHasReference;
    varying float jawMpa;`)
   .replace('#include <tonemapping_fragment>',`#include <tonemapping_fragment>
    if (jawHasReference) {
     float logUnit=(log2(max(jawMpa,0.001))*0.3010299956639812+3.0)/5.0;
     float bin=clamp(floor(256.0*logUnit),0.0,255.0);
     gl_FragColor.rgb=texture2D(jawPalette,vec2((bin+0.5)/256.0,0.5)).rgb;
    }`);
 };
 const jaw = new THREE.Mesh(geometry,material);
 jaw.frustumCulled = false;
 return {jaw,reference};
}

export default function createViewer(host,buffer,archiveSamples) {
 const [jawGeometry,toothGeometry] = decodeGeometry(buffer);
 const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(1);
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.01;
 const scene = new THREE.Scene();
 const camera = new THREE.PerspectiveCamera(37,1,.002,8);
 camera.up.set(0,0,1);
 const controls = new OrbitControls(camera,renderer.domElement);
 controls.minDistance = .016;
 controls.maxDistance = 2.2;
 controls.enableDamping = false;
 const gape = {value:(closeTurn+20)*DEG};
 const renderAngle = {value:gape.value};
 if(archiveSamples){
  const values=jawStressAtVertices(jawGeometry.attributes.position.array,jawGeometry.index.array,archiveSamples);
  jawGeometry.setAttribute('jawReferenceStress',new THREE.BufferAttribute(values,1));
 }
 const {jaw,reference}=makeJaw(jawGeometry,renderAngle);
 scene.add(jaw);
 toothGeometry.computeBoundingBox();
 const originalSize=toothGeometry.boundingBox.getSize(new THREE.Vector3());
 const tooth = new THREE.Mesh(toothGeometry,new THREE.MeshStandardMaterial({
  color:0xefb245,roughness:.38,metalness:.13,emissive:0x241300,emissiveIntensity:.18,
 }));
 tooth.position.copy(registeredOrigin);
 scene.add(tooth);
 const attachmentGeometry=new THREE.BufferGeometry();
 attachmentGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rootSeatSupports.vertices),3));
 attachmentGeometry.setIndex(new THREE.BufferAttribute(new Uint32Array(rootSeatSupports.indices),1));
 attachmentGeometry.computeVertexNormals();
 const attachment=new THREE.Mesh(attachmentGeometry,new THREE.MeshStandardMaterial({color:0xa6754b,roughness:.84,side:THREE.DoubleSide}));
 scene.add(attachment);
 const testBody=new THREE.Group();
 const rotationBody=new THREE.Group();
 testBody.add(rotationBody);
 scene.add(testBody);
 let uploaded,highGeometry,detailMode='native',registrationMode=false,samplesVisible=false;
 let requested='native',pending=false,built='native';
 let gapeMesh,gapePositions;
 let gapeRequest=0,gapeQueue=Promise.resolve();
 function meshForView(){
  const raw=detailMode==='native'||!highGeometry;
  jaw.geometry=raw?jawGeometry:highGeometry;
  if(!gapeMesh)host.dataset.jawTriangles=String(jaw.geometry.index.count/3);
  draw();
 }
 async function setDetail(value){
  requested=value;detailMode=value==='native'?'native':'high';
  meshForView();
  if(pending||value==='native'||value===built)return;
  pending=true;host.setAttribute('aria-busy','true');host.dataset.refining=value;
  try{
   const next=await subdivideJaw(jawGeometry,protectedJawPoints,value==='ultra'?2:1);
   const previous=highGeometry;highGeometry=next;built=value;
   host.dataset.lockedVertices=String(next.userData.refinement.locked);
   meshForView();previous?.dispose();
  }catch(error){
   console.warn('Retaining previous display mesh',error);
   if(requested===value){
    requested=built;detailMode=built==='native'?'native':'high';
    if(!gapeMesh)host.closest('section').querySelector('[data-jaw-detail]').value=built;
    meshForView();
   }
  }finally{
   pending=false;host.removeAttribute('aria-busy');delete host.dataset.refining;
   if(requested!==built&&requested!=='native')setDetail(requested);
  }
 }
 function setBody(object){
  if(uploaded)rotationBody.remove(uploaded);
  uploaded=object;
  if(uploaded)rotationBody.add(uploaded);
  draw();
 }
 function setSpecimen({positions,indices,mesh}){
  const detail=new THREE.BufferGeometry();
  detail.setAttribute('position',new THREE.BufferAttribute(positions,3));
  detail.setIndex(new THREE.BufferAttribute(indices,1));
  detail.translate(...rootSeatSupports.toothCorrectionM);
  detail.computeVertexNormals();
  tooth.geometry.dispose();
  tooth.geometry=detail;
  host.dataset.specimenTriangles=String(mesh.triangles);
  host.dataset.specimenBytes=String(mesh.bytes);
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
 scene.add(new THREE.HemisphereLight(0xe5f0fc,0x487083,1.24));
 const key = new THREE.DirectionalLight(0xffebcc,2.19);
 key.position.set(-.2,.5,.65);
 scene.add(key);
 const rim = new THREE.DirectionalLight(0x82d8ee,2.05);
 rim.position.set(.35,-.45,.25);
 scene.add(rim);

 const field=jawField(host,step=>{
  const offset=camera.position.clone().sub(controls.target);
  offset.applyAxisAngle(axisZ,step);camera.position.copy(controls.target).add(offset);
  controls.update();draw()
 });
 controls.addEventListener('start',()=>{field.stop();manualView=true});
 const target = new THREE.Vector3();
 const direction = new THREE.Vector3();
 let frame;
 function draw(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=undefined;
   const raw=!jaw.visible||detailMode==='native'||!highGeometry;
   if(jaw.visible)jaw.geometry=raw?jawGeometry:highGeometry;
   const geometry=gapeMesh?.geometry??(raw?jawGeometry:jaw.geometry);
   host.dataset.jawTriangles=String(geometry.index.count/3);
   reference.value=geometry.hasAttribute('jawReferenceStress');
   renderAngle.value=gapeMesh?0:gape.value;
   host.dataset.jawColour=gapeMesh?'bilateral-gape-fem':jaw.visible?(reference.value?'archived-reference':'neutral'):'static-fem';
   renderer.render(scene,camera);
  });
 }
 function resize(){
  const {clientWidth:width,clientHeight:height} = host;
  if(!width||!height)return;
  const ratio=Math.min(2.5,Math.max(1.55,devicePixelRatio||1),Math.sqrt(3150000/(width*height)));
  renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
  host.dataset.sampleRatio=ratio.toFixed(2);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  if(!manualView)view(lastClose,lastLayout);else draw();
 }
 let focus=new THREE.Vector3(0,.14,.045),manualView=false,lastClose=false,lastLayout='oblique';
 // Fit the perspective frustum to the articulated scan including the back row.
 function fit(layout){
  const raw=!jaw.visible&&!gapeMesh;
  const dir=new THREE.Vector3(...(raw?[0,-.03,1]:layout==='front'?[0,1,.24]:layout==='side'?[1,.05,.06]:[.64,1,.48])).normalize();
  const right=new THREE.Vector3().crossVectors(axisZ,dir).normalize();
  const up=new THREE.Vector3().crossVectors(dir,right).normalize();
  const input=gapePositions??jawGeometry.attributes.position.array;
  const lim=Math.tan(camera.fov*DEG/2),sx=lim*camera.aspect*.84,sy=lim*.74;
  let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity,minD=Infinity,maxD=-Infinity;
  for(let i=0;i<input.length;i+=3){
   const x=input[i];
   let vy=input[i+1],vz=input[i+2];
   if(!raw&&!gapeMesh){
    const y=vy-hinge.x,z=vz-hinge.y;
    const ang=gape.value*openingFraction(vy),sn=Math.sin(ang),cs=Math.cos(ang);
    vy=hinge.x+cs*y-sn*z;vz=hinge.y+sn*y+cs*z;
   }
   const u=right.x*x+right.y*vy,v=up.x*x+up.y*vy+up.z*vz,d=dir.x*x+dir.y*vy+dir.z*vz;
   minU=Math.min(minU,u-sx*d);maxU=Math.max(maxU,u+sx*d);
   minV=Math.min(minV,v-sy*d);maxV=Math.max(maxV,v+sy*d);
   minD=Math.min(minD,d);maxD=Math.max(maxD,d);
  }
  const mid=(minD+maxD)*.5,dist=Math.max((maxU-minU)/(2*sx),(maxV-minV)/(2*sy))-mid;
  target.copy(right).multiplyScalar((minU+maxU)*.5).addScaledVector(up,(minV+maxV)*.5-.055*dist*lim).addScaledVector(dir,mid);
  camera.position.copy(target).addScaledVector(dir,dist);
 }
 function view(close=false,layout='oblique'){
  lastClose=close;lastLayout=layout;manualView=false;field.stop();
  if(close){
   target.copy(focus);
   const offset=registrationMode?new THREE.Vector3(.065,.083,.18):new THREE.Vector3(.104,.152,.079);
   camera.position.copy(target).addScaledVector(offset,Math.max(1,.93/camera.aspect));
  }else fit(layout);
  controls.target.copy(target);
  controls.update();
  draw();
 }
 installBoundaryStudy(host,scene,jaw,jawGeometry,gape,hinge,draw);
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
   meshForView();
  }
  seats.visible=false;
  markers.visible=arrow.visible=true;
  progress=THREE.MathUtils.clamp(progress,0,1);
  // Ease into both rigid supports with zero endpoint velocity and acceleration.
  const travel=THREE.MathUtils.smootherstep(progress,0,1);
  const seatedProgress=uploaded?1:travel;
  // The earlier overlap audit found 7.44° at the registered seat and 12.86°
  // at the start of its approach. Use a conservative visibility envelope
  // for the fossil and keep the actual jaw pose at the selected test angle.
  const specimenVisible=opening>=8+7*(1-seatedProgress);
  host.dataset.displayGape=String(opening);
  const {stationary,moving,angle}=contactGeometry(opening,position,layout,dimensions);
  gape.value=angle;
  const normal=moving.clone().sub(stationary).normalize();
  focus=stationary.clone().lerp(moving,.5);
  const away=insertionAxis(position,normal);
  host.dataset.cuspIds=cusp[position].ids.join(',');
  host.dataset.shownGapMm=(1000*stationary.distanceTo(moving)).toFixed(3);
  positionSpecimen(seatedProgress,specimenVisible);
  testBody.visible=Boolean(uploaded);
  testBody.position.copy(focus).addScaledVector(away,1-travel);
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
  return specimenVisible;
 }
 function positionSpecimen(progress,visible=true){
  tooth.visible=visible;
  tooth.position.copy(registeredOrigin).addScaledVector(seatApproach,1-progress);
  attachment.visible=visible&&progress>=1;
  host.dataset.specimenSeated=String(progress>=1);
  host.dataset.specimenVisible=String(visible);
 }
 function showRegistration(){
  registrationMode=true;field.lock(true);
  host.dataset.jawPlacement='figure8';
  gape.value=0;
  meshForView();
  positionSpecimen(1);
  focus.copy(registeredOrigin);
  testBody.visible=false;
  seats.visible=samplesVisible;
  markers.visible=arrow.visible=patch.visible=false;
  view(true);
 }
 function showSeatSamples(visible){
  samplesVisible=visible;
  seats.visible=!gapeMesh&&registrationMode&&visible;
  draw();
 }
 function showContact(model,enabled){
  if(gapeMesh)return;
  field.lock(registrationMode||!jaw.visible);field.energy(.15+.65*Math.abs(gape.value)/Math.PI+.2*Number(enabled));
  if(!manualView&&!lastClose&&jaw.visible&&host.dataset.fittedAngle!==String(gape.value)){
   host.dataset.fittedAngle=String(gape.value);fit(lastLayout);controls.target.copy(target);controls.update();
  }
  patch.visible=Boolean(!registrationMode&&enabled&&model?.force>0);
  if(patch.visible)patch.children.forEach((ring,index)=>
   ring.scale.setScalar(Math.max(.0001,model.contactRadius*(1-index*.23))));
  draw();
 }

 let stressMesh;
 const signedAnchors=[-22,-4,0,4,22];
 const signedColors=[0x143875,0x639bc4,0xf1e9da,0xf39a67,0x9a251e].map(hex=>new THREE.Color(hex));
 const paperColors=jawPaperPalette.map(hex=>new THREE.Color(hex));
 function clearGape(){
  gapeRequest++;
  if(!gapeMesh)return;
  scene.remove(gapeMesh);
  gapeMesh.geometry.dispose();
  gapeMesh=undefined;gapePositions=undefined;
 }
 function showGape(samples,rows,isCurrent){
  const version=++gapeRequest;
  const current=()=>version===gapeRequest&&isCurrent();
  const request=gapeQueue.then(async()=>{
   if(!current())return false;
   const {posed,positions,anchors}=posedJaw(jawGeometry,samples,rows);
   const refined=await subdivideJaw(posed,anchors,2);
   if(!current()){
    refined.dispose();
    return false;
   }
   if(refined.index.count!==16*jawGeometry.index.count||!refined.hasAttribute('jawReferenceStress')){
    refined.dispose();
    throw new Error('Incomplete Taubin HD solved surface');
   }
   if(gapeMesh){
    const previous=gapeMesh.geometry;
    gapeMesh.geometry=refined;
    previous.dispose();
   }else{
    gapeMesh=new THREE.Mesh(refined,jaw.material);
    gapeMesh.frustumCulled=false;
    scene.add(gapeMesh);
   }
   gapePositions=positions;
   if(stressMesh)stressMesh.visible=false;
   jaw.visible=tooth.visible=attachment.visible=testBody.visible=seats.visible=false;
   markers.visible=arrow.visible=patch.visible=false;
   field.lock(true);
   view(false,lastLayout);
   return true;
  });
  gapeQueue=request.catch(()=>{});
  return request;
 }
 function showStress(metric,samples){
  clearGape();
  const stressMode=metric!=='motion';field.lock(stressMode||registrationMode);
  if(stressMode){
   const count=jawGeometry.index.count/3;
   const signed=metric==='s22';
   if(samples.length!==count*2&&(signed||samples.length!==count))throw new Error('Stress and boundary face counts differ');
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
   const color=new THREE.Color();
   const offset=signed?count:0;
   for(let face=0;face<count;face++){
    const value=samples[offset+face];
    if(!signed) color.copy(paperColors[jawPaperStressBin(value)]);
    else {
     const next=signedAnchors.findIndex((bound,i)=>i&&value<=bound);
     const high=next<0?signedAnchors.length-1:next;
     const proportion=THREE.MathUtils.clamp((value-signedAnchors[high-1])/(signedAnchors[high]-signedAnchors[high-1]),0,1);
     color.copy(signedColors[high-1]).lerp(signedColors[high],proportion);
    }
    for(let i=0;i<3;i++)attr.setXYZ(3*face+i,color.r,color.g,color.b);
   }
   attr.needsUpdate=true;
  }
  if(stressMesh)stressMesh.visible=stressMode;
  jaw.visible=markers.visible=arrow.visible=!stressMode;
  tooth.visible=!stressMode&&host.dataset.specimenVisible!=='false';
  testBody.visible=!stressMode&&!registrationMode&&Boolean(uploaded);
  attachment.visible=tooth.visible&&host.dataset.specimenSeated==='true';
  seats.visible=!stressMode&&registrationMode&&samplesVisible;
  if(stressMode||registrationMode)patch.visible=markers.visible=arrow.visible=false;
  draw();
 }
 controls.addEventListener('change',draw);
 host.addEventListener('keydown',event=>{
  const sign={ArrowLeft:1,ArrowRight:-1,'+':-1,'-':1}[event.key];
  if(!sign)return;
  event.preventDefault();manualView=true;field.stop();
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
 return {pose,contactGeometry,view,showStress,showGape,showContact,showRegistration,showSeatSamples,setBody,setDetail,setSpecimen};
}
