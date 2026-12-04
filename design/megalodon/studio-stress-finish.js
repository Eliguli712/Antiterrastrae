const editions={
 tooth:{vertices:20588,sha256:'bd2879b1f35569be5d28cb7a957142159a774565fded2616288691a218c1a29f'},
 'tooth-soft':{vertices:7947,sha256:'d3fd0c6e00d964ca0bb04ccdf99917f2f2e633c36f0f49d0feb54985712d573a'},
};
const archiveSource='69928fc1d776a0cb2cd3da389802e0b08d226395005bbf4a2094180e90622b73';
const assets=new URL('./assets/',import.meta.url);
const downloads=new Map();

async function fetchAsset(path){
 const response=await fetch(new URL(path,assets));
 if(!response.ok)throw new Error(`Archived stress data unavailable (${response.status})`);
 return response;
}

async function readField(name,edition){
 const [record,bytes]=await Promise.all([
  fetchAsset('native-stress-provenance.json').then(response=>response.json()),
  fetchAsset(name+'-von-mises.bin').then(response=>response.arrayBuffer()),
 ]);
 const min=record.min_pa,max=record.max_pa;
 if(record.source_geometry_sha256!==archiveSource||!Number.isFinite(min)||!Number.isFinite(max)||min>=max||
   bytes.byteLength!==edition.vertices*Float32Array.BYTES_PER_ELEMENT){
  throw new Error('Archived stress data does not match the artwork');
 }
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 const sha=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
 if(sha!==edition.sha256)throw new Error('Archived stress file checksum mismatch');
 return {values:new Float32Array(bytes),min,max};
}

// These numerical copies share vertex ordering with the immutable artwork meshes.
export function loadStudioStress(name,vertices){
 const edition=editions[name];
 if(!edition||edition.vertices!==vertices)throw new Error('Artwork tooth vertex count mismatch');
 if(!downloads.has(name))downloads.set(name,readField(name,edition).catch(error=>{
  downloads.delete(name);
  throw error;
 }));
 return downloads.get(name);
}

export const isStudioStressFinish=finish=>finish==='von-mises'||finish==='a3-von-mises';
export function loadStudioFinish(finish,name,vertices){
 if(finish==='von-mises')return loadStudioStress(name,vertices);
 const key='a3:'+name;
 if(!downloads.has(key)){
  const request=fetchAsset('a3-von-mises/studio.json').then(response=>response.json()).then(async record=>{
   const mesh=record.meshes[name],{min,max,scale}=record.colourbar_Pa;
   if(mesh?.vertices!==vertices||scale!=='log'||min!==500000||max!==500000000||record.palette.length!==256)
    throw new Error('A3 artwork data do not match the mesh');
   const bytes=await fetchAsset('a3-von-mises/'+mesh.file).then(response=>response.arrayBuffer());
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const sha=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
   if(sha!==mesh.scalar_sha256||bytes.byteLength!==vertices*4)throw new Error('A3 artwork field checksum mismatch');
   return {values:new Float32Array(bytes),min,max,palette:record.palette,scale};
  }).catch(error=>{downloads.delete(key);throw error;});
  downloads.set(key,request);
 }
 return downloads.get(key);
}
