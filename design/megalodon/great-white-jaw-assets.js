import {decodeBuffer, sourceBytes} from './native-store-r15.js?v=2';

const byteLimit=200_000_000;
const reference={
 url:new URL('./great-white-jaw.bin',import.meta.url),
 bytes:5_339_960,
 sha256:'b8b1c4521be2de6ff3496e8ae95fc9eb56f49fd914d94e87409d2679cc483815',
};
const archiveStress={
 url:new URL('./great-white-jaw-stress.f32',import.meta.url),
 bytes:2_250_240,
 sha256:'5275ab5da79fc74a035f0682c26e1210d6a75f9db3ce8ba915a5a5cb6a5fa3f7',
};
const manifestURL=new URL('./assets/great-white-jaw/megalodon-exterior.json',import.meta.url);
const bilateralManifest={
 url:new URL('./assets/great-white-jaw/bilateral/manifest.json',import.meta.url),
 bytes:5_834,
 sha256:'79d5614987768b8595e5c6946c4fb94a60349ab907d1066f0816ae4d8ccca8af',
};
const bilateralCases={
 'bilateral-linear':'linear','bilateral-narrow':'narrow','bilateral-wide':'wide','bilateral-nh':'nh',
};
const bilateralRequests=new Map();
let referenceRequest,toothRequest,archiveStressRequest;
let bilateralCatalogue;

async function verifiedAsset(part){
 const bytes=await sourceBytes(part);
 if(bytes.byteLength!==part.bytes)throw new Error('Jaw asset length does not match the checked catalogue.');
 return bytes;
}

export function preloadJawReference(){
 referenceRequest??=verifiedAsset(reference).catch(error=>{
  referenceRequest=undefined;
  throw error;
 });
 return referenceRequest;
}

export function preloadJawArchiveStress(){
 archiveStressRequest??=verifiedAsset(archiveStress).then(bytes=>new Float32Array(bytes)).catch(error=>{
  archiveStressRequest=undefined;
  throw error;
 });
 return archiveStressRequest;
}

export function isBilateralJawStress(mode){
 return Object.hasOwn(bilateralCases,mode);
}

async function loadBilateralField(preset){
 bilateralCatalogue??=verifiedAsset(bilateralManifest).then(bytes=>{
  const manifest=JSON.parse(new TextDecoder().decode(bytes));
  if(manifest.schema!==1||manifest.geometry?.sha256!==reference.sha256||
     manifest.geometry.boundary_faces!==281_280||manifest.units!=='MPa'||manifest.palette_range_mpa.join()!=='0.001,100'){
   throw new Error('Bilateral jaw stress catalogue does not match the checked reference surface.');
  }
  return manifest;
 }).catch(error=>{
  bilateralCatalogue=undefined;
  throw error;
 });
 const manifest=await bilateralCatalogue;
 const record=manifest.archive_cases[preset];
 const expectedBytes=4*manifest.geometry.boundary_faces;
 if(record.file!==preset+'-von-mises.f32.gz'||!Number.isSafeInteger(record.bytes)||
    record.bytes<=0||record.bytes>expectedBytes+1024||record.decoded_bytes!==expectedBytes||
    !Number.isFinite(record.volume_weighted_von_mises_q95_mpa)||
    ![record.sha256,record.decoded_sha256].every(sha=>/^[a-f\d]{64}$/.test(sha))){
  throw new Error('Invalid verified bilateral jaw stress descriptor.');
 }
 const part={...record,url:new URL(record.file,bilateralManifest.url)};
 const bytes=await decodeBuffer(part,await verifiedAsset(part));
 if(bytes.byteLength!==expectedBytes)throw new Error('Bilateral jaw stress and boundary face counts differ.');
 const values=new Float32Array(bytes);
 if(record.sample_faces.some(sample=>values[sample.face_index]!==sample.stress_mpa_f32)){
  throw new Error('Bilateral jaw stress samples do not match the checked face order.');
 }
 return {values,record,url:part.url};
}

export function loadBilateralJawStress(mode){
 if(!isBilateralJawStress(mode))throw new Error('Unknown bilateral jaw stress case.');
 const preset=bilateralCases[mode];
 if(!bilateralRequests.has(preset)){
  bilateralRequests.set(preset,loadBilateralField(preset).catch(error=>{
   bilateralRequests.delete(preset);
   throw error;
  }));
 }
 return bilateralRequests.get(preset);
}

async function loadTooth(){
 const response=await fetch(manifestURL);
 if(!response.ok)throw new Error('Detailed tooth catalogue could not load.');
 const mesh=await response.json();
 if(![mesh.bytes,mesh.decodedBytes,mesh.vertices,mesh.triangles].every(x=>Number.isSafeInteger(x)&&x>0)||
    Math.max(mesh.bytes,mesh.decodedBytes)>byteLimit||!/^[a-f\d]{64}$/.test(mesh.sha256)){
  throw new Error('Detailed tooth catalogue exceeds the verified jaw asset budget.');
 }
 mesh.url=new URL(mesh.url,manifestURL);
 const buffer=await decodeBuffer(mesh,await verifiedAsset(mesh));
 const header=new DataView(buffer);
 if(buffer.byteLength!==mesh.decodedBytes||buffer.byteLength<60||header.getUint32(0)!==0x4d545831||
    header.getUint32(4,true)!==mesh.vertices||header.getUint32(8,true)!==mesh.triangles){
  throw new Error('Detailed tooth mesh header does not match the checked catalogue.');
 }
 const positions=new Float32Array(3*mesh.vertices);
 const packed=new Uint16Array(buffer,60,positions.length);
 const start=4*Math.ceil((60+packed.byteLength)/4);
 if(buffer.byteLength!==start+12*mesh.triangles)throw new Error('Invalid detailed tooth mesh index range.');
 const origin=Array.from({length:3},(_,axis)=>header.getFloat64(12+8*axis,true));
 const step=Array.from({length:3},(_,axis)=>header.getFloat64(36+8*axis,true));
 if(!origin.every(Number.isFinite)||!step.every(x=>Number.isFinite(x)&&x>0))throw new Error('Invalid detailed tooth coordinates.');
 for(let i=0;i<positions.length;i++)positions[i]=origin[i%3]+packed[i]*step[i%3];
 const indices=new Uint32Array(buffer,start,3*mesh.triangles);
 for(const index of indices)if(index>=mesh.vertices)throw new Error('Detailed tooth index exceeds the checked positions.');
 return {positions,indices,mesh};
}

export function preloadJawTooth(){
 if(!toothRequest){
  toothRequest=loadTooth().catch(error=>{
   toothRequest=undefined;
   throw error;
  });
 }
 return toothRequest;
}

if(typeof document!=='undefined'){
 // Start the two requests together, while the gateway and the initial view render.
 void preloadJawReference().catch(()=>{});
 const network=navigator.connection;
 if(!network?.saveData&&!/2g$/.test(network?.effectiveType||'')&&!(navigator.deviceMemory>0&&navigator.deviceMemory<4)){
  void preloadJawTooth().catch(()=>{});
 }
}
