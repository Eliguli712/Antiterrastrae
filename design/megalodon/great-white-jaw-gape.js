import {decodeBuffer,sourceBytes} from './native-store-r15.js?v=2';

const boundarySha='b8b1c4521be2de6ff3496e8ae95fc9eb56f49fd914d94e87409d2679cc483815';
const fieldBytes=281_280*4;
const angles=[15,25,35,45,55];
const cataloguePart={
 url:new URL('./assets/great-white-jaw/gape/manifest.json',import.meta.url),
 bytes:5760,
 sha256:'b9c7877ab8e40abb9e0dc5704d80bb3de286296a5bf06e6e8ddb0c0ead76bc4b',
};
const pending=new Map();
let catalogue;

async function readCatalogue(){
 const bytes=await sourceBytes(cataloguePart);
 if(bytes.byteLength!==cataloguePart.bytes)throw new Error('Invalid jaw gape catalogue length.');
 const manifest=JSON.parse(new TextDecoder().decode(bytes));
 if(manifest.schema!==1||manifest.units!=='MPa'||manifest.geometry?.sha256!==boundarySha||
    manifest.geometry.boundary_faces*4!==fieldBytes||Object.keys(manifest.cases).join(',')!==angles.join(',')){
  throw new Error('Jaw gape catalogue does not match the archived boundary mesh.');
 }
 return manifest.cases;
}

async function openField(angle){
 catalogue??=readCatalogue().catch(error=>{
  catalogue=undefined;
  throw error;
 });
 const record=(await catalogue)[angle];
 if(record.status!=='independent_verified'||Math.abs(record.gape_degrees-angle)>1e-8||
    record.file!==`gape-${angle}-von-mises.f32.gz`||record.decoded_bytes!==fieldBytes||
    !Number.isSafeInteger(record.bytes)||record.bytes<=0||record.bytes>fieldBytes+1024||
    !Number.isFinite(record.volume_weighted_von_mises_q95_mpa)||
    ![record.sha256,record.decoded_sha256].every(sha=>/^[a-f0-9]{64}$/.test(sha))){
  throw new Error('Invalid verified jaw gape field descriptor.');
 }
 const url=new URL(record.file,cataloguePart.url);
 const part={...record,url};
 const encoded=await sourceBytes(part);
 if(encoded.byteLength!==record.bytes)throw new Error('Wrong jaw gape field transfer length.');
 const bytes=await decodeBuffer(part,encoded);
 if(bytes.byteLength!==fieldBytes)throw new Error('Jaw gape field and face counts differ.');
 const values=new Float32Array(bytes);
 if(values.some(value=>!Number.isFinite(value)||value<0))throw new Error('Invalid boundary von Mises sample.');
 return {values,record,url,receipt:new URL(`gape-${angle}-receipt.json`,cataloguePart.url)};
}

export function loadJawGape(angle){
 if(!angles.includes(angle))throw new Error('No solved jaw case at this gape.');
 if(!pending.has(angle))pending.set(angle,openField(angle).catch(error=>{
  pending.delete(angle);
  throw error;
 }));
 return pending.get(angle);
}
