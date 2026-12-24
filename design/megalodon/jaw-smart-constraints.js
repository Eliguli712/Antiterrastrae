import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {loadJawImport} from './great-white-jaw-import.js';
import {indexSurface,surfaceTopology,selectSurfacePatch} from './jaw-smart-constraints-topology.js';
import {inspectPreflightReceipt} from './jaw-smart-receipt.js';

const panel=document.querySelector('[data-jaw-smart]');
const regions=new Map([
 ['upper-contact',{label:'Upper contact',color:0xffb45f}],
 ['lower-contact',{label:'Lower contact',color:0x76decb}],
 ['left-support',{label:'Left joint or support',color:0xc5a7ff}],
 ['right-support',{label:'Right joint or support',color:0x6eb7ff}],
]);
const encode=new TextEncoder();
const decimals=new Intl.NumberFormat('en-US',{maximumFractionDigits:3});
const packetIdentityKey='liveorca.smartconstraints.last-packet.sha256';

function surfaceBytes(points,indices) {
 const result=new ArrayBuffer(12+points.byteLength+indices.byteLength);
 const header=new DataView(result);
 new Uint8Array(result,0,4).set(encode.encode('JAW1'));
 header.setUint32(4,points.length/3,true);
 header.setUint32(8,indices.length/3,true);
 for(let i=0;i<points.length;i++)header.setFloat32(12+4*i,points[i],true);
 for(let i=0;i<indices.length;i++)header.setUint32(12+points.byteLength+4*i,indices[i],true);
 return result;
}

async function digest(bytes) {
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),value=>value.toString(16).padStart(2,'0')).join('');
}

function makeTar(files) {
 const archive=[];
 for(const [name,payload] of files){
  const length=payload.size??payload.byteLength;
  const header=new Uint8Array(512);
  const set=(value,offset)=>header.set(encode.encode(value),offset);
  set(name,0);set('0000600',100);set('0000000',108);set('0000000',116);
  set(length.toString(8).padStart(11,'0'),124);
  set('00000000000',136);header.fill(32,148,156);set('0',156);
  set('ustar\0'+'00',257);
  const checksum=header.reduce((sum,value)=>sum+value,0);
  set(checksum.toString(8).padStart(6,'0')+'\0 ',148);
  archive.push(header,payload,new Uint8Array((512-length%512)%512));
 }
 archive.push(new Uint8Array(1024));
 return new Blob(archive,{type:'application/x-tar'});
}

if(panel) {
 const get=name=>panel.querySelector('[data-smart-'+name+']');
 const fileInput=get('file'),unitSelect=get('unit'),status=get('status'),canvas=get('canvas');
 const role=get('region'),radius=get('radius'),confirm=get('confirm'),packet=get('download'),clear=get('clear');
 const savedList=get('patches'),gape=get('gape');
 const receiptFile=get('receipt'),receiptStatus=get('receipt-status'),receiptDetails=get('receipt-details');
 const scene=new THREE.Scene(),rendererOptions={antialias:true,powerPreference:'low-power'};
 let renderer,camera,orbit,mesh,outline,source,geometry,topology,load,revision=0,packaging=false;
 let packetHash=null;
 try{
  const stored=localStorage.getItem(packetIdentityKey);
  if(stored&&/^[0-9a-f]{64}$/.test(stored))packetHash=stored;
 }catch{}
 const patches=new Map();
 const pointer=new THREE.Vector2(),ray=new THREE.Raycaster();
 const world=new THREE.Vector3(),center=new THREE.Vector3();
 let pointerStart;

 function render() {
  if(renderer&&mesh)renderer.render(scene,camera);
 }
 function ready() {
  packet.disabled=packaging||Boolean(load)||!mesh||patches.size!==regions.size||!confirm.checked||!gape.checkValidity();
 }
 function removeOutline() {
  if(!outline)return;
  scene.remove(outline);
  outline.geometry.dispose();
  for(const material of outline.material)material.dispose();
  outline=null;
 }
 function repaint() {
  removeOutline();
  const coords=[],groups=[],materials=[];
  for(const [id,{triangles}] of patches){
   const start=coords.length/3;
   for(const face of triangles)for(let corner=0;corner<3;corner++){
    const index=geometry.indices[face*3+corner]*3;
    coords.push(geometry.points[index],geometry.points[index+1],geometry.points[index+2]);
   }
   groups.push([start,coords.length/3-start,materials.length]);
   materials.push(new THREE.MeshBasicMaterial({color:regions.get(id).color,
    side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  }
  if(coords.length){
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
   for(const group of groups)g.addGroup(...group);
   outline=new THREE.Mesh(g,materials);
   scene.add(outline);
  }
  savedList.replaceChildren(...Array.from(regions,([id,definition])=>{
   const item=document.createElement('li'),patch=patches.get(id);
   item.textContent=patch?
    `${definition.label} · ${patch.triangles.length} triangles · ${decimals.format(patch.area_m2*1e6)} mm²`:
    `${definition.label} · select on mesh`;
   return item;
  }));
  ready();render();
 }
 function clearCase() {
  load?.abort();load=null;
  revision++;
  patches.clear();
  removeOutline();
  if(mesh){
   scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh=null;
  }
  topology=geometry=source=null;
  confirm.checked=false;
  packet.disabled=true;
  clear.disabled=true;
  if(renderer){renderer.renderLists.dispose();renderer.clear();}
  repaint();
 }
 function admit(file) {
  load?.abort();
  const choice=unitSelect.value;
  if(!choice){
   load=null;ready();
   status.textContent='Select the source unit before opening the file.';
   return;
  }
  const ticket=new AbortController();load=ticket;ready();
  return open(file,choice,ticket);
 }
 async function open(file,choice,ticket) {
  const previous=revision;
  status.textContent='Reading the surface locally…';
  let imported;
  try{
   imported=await loadJawImport(file,{unit:choice,signal:ticket.signal});
   ticket.signal.throwIfAborted();
   if(imported.unitSource==='assumed')throw new Error('This file does not declare a unit. Select its measured source unit.');
   const nextGeometry=indexSurface(imported.object,world);
   if(revision!==previous||ticket.signal.aborted)return;
   if(!renderer)initialise();
   clearCase();
   geometry=nextGeometry;
   source={file,unit:imported.inputUnit,units_source:imported.unitSource,scale_m:imported.scaleToMetres};
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.BufferAttribute(geometry.points,3));
   g.setIndex(new THREE.BufferAttribute(geometry.indices,1));
   g.computeVertexNormals();
   g.computeBoundingSphere();
   mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xd6e3df,roughness:.85,side:THREE.DoubleSide}));
   scene.add(mesh);
   const sphere=g.boundingSphere;
   center.copy(sphere.center);
   camera.position.copy(center).addScaledVector(new THREE.Vector3(1,.7,1).normalize(),sphere.radius*3.5);
   camera.near=Math.max(sphere.radius*.001,1e-9);
   camera.far=Math.max(sphere.radius*100,camera.near*10);
   camera.updateProjectionMatrix();
   orbit.target.copy(center);orbit.update();
   clear.disabled=false;
   status.textContent=`Loaded locally · ${geometry.indices.length/3} triangles · ${source.unit} source units. Choose a named region and click its surface.`;
   repaint();
  }catch(error){
   if(!ticket.signal.aborted)status.textContent=error.message||'Unable to open this surface.';
  }finally{
   imported?.dispose();
   if(load===ticket){load=null;ready();}
  }
 }
 function initialise() {
  renderer=new THREE.WebGLRenderer({...rendererOptions,canvas});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.setClearColor(0x09202a);
  scene.add(new THREE.HemisphereLight(0xecf7ff,0x546355,2.3));
  const key=new THREE.DirectionalLight(0xffffff,2.3);
  key.position.set(1,2,3);scene.add(key);
  camera=new THREE.PerspectiveCamera(42,1,.001,100);
  orbit=new OrbitControls(camera,canvas);
  orbit.addEventListener('change',render);
  const setSize=()=>{
   const width=canvas.clientWidth,height=canvas.clientHeight;
   if(!width||!height)return;
   camera.aspect=width/height;camera.updateProjectionMatrix();
   renderer.setSize(width,height,false);render();
  };
  new ResizeObserver(setSize).observe(canvas);
  setSize();
 }
 function pick(event) {
  if(!pointerStart||Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y)>4||!mesh||load)return;
  const rect=canvas.getBoundingClientRect();
  pointer.set((event.clientX-rect.left)*2/rect.width-1,-(event.clientY-rect.top)*2/rect.height+1);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObject(mesh,false)[0];
  if(!hit)return;
  const radiusM=radius.valueAsNumber/1000;
  if(!radius.checkValidity()||!(radiusM>0)){
   status.textContent='Set a positive contact patch radius in millimetres.';return;
  }
  if(!topology)topology=surfaceTopology(geometry);
  const point=hit.point.toArray();
  const triangles=selectSurfacePatch(topology,hit.faceIndex,point,radiusM);
  if(!triangles.length){
   status.textContent='The seed does not identify a non-degenerate triangle.';return;
  }
  const id=role.value;
  const occupied=new Set(Array.from(patches).filter(([name])=>name!==id).flatMap(([,patch])=>patch.triangles));
  if(triangles.some(face=>occupied.has(face))){
   status.textContent='This proposal overlaps another region. Adjust the seed or use a smaller radius.';return;
  }
  patches.set(id,{seed_triangle:hit.faceIndex,seed_m:point,radius_m:radiusM,triangles,
   area_m2:triangles.reduce((sum,face)=>sum+topology.areas[face],0)});
  confirm.checked=false;
  revision++;
  status.textContent=`${regions.get(id).label} proposed from connected, similarly oriented faces. Inspect every region before downloading.`;
  repaint();
 }
 fileInput.addEventListener('change',()=>{if(fileInput.files[0])void admit(fileInput.files[0]);});
 unitSelect.addEventListener('change',()=>{if(fileInput.files[0])void admit(fileInput.files[0]);});
 canvas.addEventListener('pointerdown',event=>{pointerStart={x:event.clientX,y:event.clientY};});
 canvas.addEventListener('pointerup',pick);
 clear.addEventListener('click',()=>{
  clearCase();fileInput.value='';status.textContent='Model and selections cleared.';
 });
 confirm.addEventListener('change',ready);
 gape.addEventListener('input',ready);
 packet.addEventListener('click',async()=>{
  if(packet.disabled)return;
  const current=revision,model=source,selectedGape=gape.valueAsNumber;
  const currentCase=()=>current===revision&&!load&&confirm.checked&&selectedGape===gape.valueAsNumber;
  packaging=true;ready();
  try{
   const meshBytes=surfaceBytes(geometry.points,geometry.indices);
   const captured=Object.fromEntries(patches);
   const inventory=topology.audit;
   const scale=model.scale_m;
   const extension=model.file.name.toLowerCase().split('.').at(-1);
   const rawName=`source.${extension}`;
   const [originalHash,surfaceHash]=await Promise.all([model.file.arrayBuffer().then(digest),digest(meshBytes)]);
   if(!currentCase())return;
   const data={schema:'liveorca-jaw-preflight/v1',purpose:'surface_and_constraints_only',
    coordinate_frame:'centered_cartesian_metres',anatomical_regions_confirmed:true,gape_deg:selectedGape,
    source:{path:rawName,input_unit:model.unit,unit_source:model.units_source,scale_to_m:scale,sha256:originalHash},
    surface:{path:'surface.bin',encoding:'JAW1-f32le-u32le-v1',sha256:surfaceHash,...inventory},
    patches:captured};
   const archive=makeTar([['case.json',encode.encode(JSON.stringify(data,null,2)+'\n')],['surface.bin',meshBytes],[rawName,model.file]]);
   const tarHash=await digest(await archive.arrayBuffer());
   if(!currentCase())return;
   const url=URL.createObjectURL(archive);
   const download=document.createElement('a');
   download.href=url;download.download='jaw-smart-constraints.tar';download.click();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
   packetHash=tarHash;
   try{localStorage.setItem(packetIdentityKey,packetHash);}catch{}
   receiptFile.value='';
   receiptDetails.hidden=true;
   receiptStatus.textContent='Open the preflight receipt after Torch finishes checking this packet.';
   status.textContent='Packet ready. Upload the TAR and both scripts to your private folder in Torch Files.';
  }catch(error){status.textContent=error.message||'Unable to package the case.';}
  finally{packaging=false;ready();}
 });
 receiptFile.addEventListener('change',async()=>{
  const file=receiptFile.files[0];
  receiptDetails.hidden=true;
  if(!file)return;
  try{
   if(file.size>32*1024)throw new Error('A SmartConstraints receipt must be 32 KiB or smaller.');
   const text=await file.text();
   if(receiptFile.files[0]!==file)return;
   const receipt=inspectPreflightReceipt(text,packetHash);
   const rows=[
    ['Run record',receipt.jobId?`Slurm job ${receipt.jobId}`:'Standalone validator output'],
    ['Packet',receipt.packetMatched?'Matches the last TAR exported by this browser':'No exported TAR digest is available in this browser'],
    ['Surface',receipt.counts],
    ['Reference gape',`${decimals.format(receipt.gape)}°`],
    ['TAR SHA-256',receipt.caseHash],
   ];
   receiptDetails.replaceChildren(...rows.flatMap(([label,value])=>[
    Object.assign(document.createElement('dt'),{textContent:label}),
    Object.assign(document.createElement('dd'),{textContent:value}),
   ]));
   receiptStatus.textContent='Surface and region preflight passed according to the selected receipt. A contact solve still requires the model inputs listed above.';
   receiptDetails.hidden=false;
  }catch(error){
   if(receiptFile.files[0]===file)receiptStatus.textContent=error.message||'Unable to read this preflight receipt.';
  }
 });
 repaint();
}
