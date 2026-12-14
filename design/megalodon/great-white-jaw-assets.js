import {decodeBuffer, sourceBytes} from './native-store-r15.js?v=2';

const byteLimit=200_000_000;
const reference={
 url:new URL('./great-white-jaw.bin',import.meta.url),
 bytes:5_339_960,
 sha256:'b8b1c4521be2de6ff3496e8ae95fc9eb56f49fd914d94e87409d2679cc483815',
};
const manifestURL=new URL('./assets/great-white-jaw/megalodon-exterior.json',import.meta.url);
let referenceRequest,toothRequest;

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
