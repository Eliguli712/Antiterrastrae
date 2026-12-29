import{NativeSections}from'./native-section-r15.js?v=5';
import{decodedBytes,decodeBuffer,sourceBytes,cacheInventory,setPersistence}from'./native-store-r15.js?v=2';
const NATIVE_FACES=74293846;
let config,sections,allParts=[],viewerParts=new Set(),geometryStarted=false,geometryActive=false,stopped=false,naturalActive=false,naturalComplete=false,cacheRun;
let cacheRequested=false,cachePhase='idle',cacheMessage='';
let inventoryRequest=0,inventoryPublished=0;
let previewTask, volumeTask;
const waiting=new Map();
const stats={cacheHits:0,cacheWrites:0,sourceReads:0,sourceBytes:0};
const send=(type,data={})=>postMessage({type,...data,stats:{...stats}});
function upload(type,id,buffer,archive){
 return new Promise((resolve,reject)=>{
  waiting.set(id+(type==='photo-bundle'?1000:0),{resolve,reject});
  postMessage({type,id,buffer,archive},archive?[buffer,archive]:[buffer]);
 });
}
async function reportCache(){
 const request=++inventoryRequest;
 const {missing,...info}=await cacheInventory(allParts);
 const missingKeys=new Set(missing.map(part=>part.sha256));
 const geometryTotal=config.geometry.chunks.length;
 const geometryAvailable=config.geometry.chunks.filter(part=>!missingKeys.has(part.sha256)).length;
 if(request>inventoryPublished){
  inventoryPublished=request;
  send('cache-progress',{...info,geometryTotal,geometryAvailable,cachePhase,cacheMessage});
 }
 return {missing,...info};
}
function loadPreview(){
 if(!previewTask){
  previewTask=Promise.all([
   decodedBytes(config.preview.file,stats),
   config.archive&&decodedBytes(config.archive.preview,stats),
  ]).then(([buffer,archive])=>{
   if(!stopped)postMessage({type:'preview',buffer,archive},archive?[buffer,archive]:[buffer]);
  }).catch(error=>{
   previewTask=null;
   throw error;
  });
 }
 return previewTask;
}
function loadVolume(){
 if(volumeTask||stopped)return;
 volumeTask=decodedBytes(config.volume.file,stats).then(buffer=>{
  if(!stopped)postMessage({type:'volume',buffer},[buffer]);
 }).catch(error=>{
  volumeTask=null;
  if(!stopped)send('volume-error',{message:String(error.message||error)});
 });
}
async function loadGeometry(sectionVolumeAvailable){
 if(geometryStarted||stopped)return;
 geometryStarted=true;
 geometryActive=true;
 try{
  // An explicitly requested complete load never waits on the independent light preview.
  loadPreview().catch(()=>{});
  if(stopped)return;
  const chunks=config.geometry.chunks,inflight=new Map();
  const concurrency=config.constrained?1:3;
  const prepare=i=>{
   if(i>=chunks.length)return;
   // Attach the rejection handler before work is queued. A later chunk can
   // fail while the current one is still being uploaded.
   inflight.set(i,Promise.all([
    sourceBytes(chunks[i],stats),
    config.archive&&decodedBytes(config.archive.chunks[i],stats),
   ]).then(([encoded,archive])=>({encoded,archive}),error=>({error})));
  };
  for(let i=0;i<concurrency;i++)prepare(i);
  let submitted=0;
  for(let i=0;i<chunks.length&&!stopped;i++){
   const {encoded,archive,error}=await inflight.get(i);
   inflight.delete(i);
   if(error)throw error;
   if(stopped)return;
   if(!config.constrained)prepare(i+concurrency);
   const buffer=await decodeBuffer(chunks[i],encoded);
   if(stopped)return;
   await upload('bundle',i,buffer,archive);
   submitted+=chunks[i].triangles;
   send('progress',{faces:submitted,total:NATIVE_FACES});
   if(cachePhase==='loading'&&i%5===4)void reportCache().catch(()=>{});
   if(config.constrained)prepare(i+concurrency);
  }
  if(stopped)return;
  if(submitted!==NATIVE_FACES)throw Error('Native source triangle coverage mismatch');
  send('geometry-complete',{faces:submitted});
  if(sectionVolumeAvailable)loadVolume();
 }catch(e){if(!stopped)send('error',{message:String(e.message||e)});}
 finally{geometryActive=false;resumeCache();}
}
async function loadNatural(){
 if(naturalActive||naturalComplete||stopped)return;
 naturalActive=true;
 try{
  if(!config.natural)throw Error('Original natural colour field is unavailable');
  for(let i=0;i<config.natural.chunks.length&&!stopped;i++){
   const buffer=await decodedBytes(config.natural.chunks[i],stats);
   if(stopped)return;
   await upload('photo-bundle',i,buffer);
  }
  if(!stopped){naturalComplete=true;send('photo-complete');}
 }catch(e){if(!stopped)send('natural-error',{message:String(e.message||e)});}
 finally{naturalActive=false;resumeCache();}
}

function resumeCache(){
 if(cacheRequested&&!cacheRun&&!geometryActive&&!naturalActive)prepareCache();
 else void reportCache().catch(()=>{});
}

function prepareCache(){
 if(cacheRun)return;
 cacheRequested=true;
 cachePhase='loading';
 cacheMessage='';
 const viewerActive=()=>geometryActive||naturalActive;
 const prebuild=viewerActive();
 if(prebuild&&config.constrained){
  void reportCache().catch(()=>{});
  return;
 }
 cacheRequested=false;
 cacheRun=(async()=>{
  stats.storageWarning='';
  const {missing,supported}=await reportCache();
  if(!supported){
   cachePhase='unavailable';
   cacheMessage='This browser did not allow a local source cache.';
   await reportCache();
   return;
  }
  // The viewer prioritizes geometry and its colour channels. A spare desktop
  // lane can prepare disjoint assets without competing for the same bundles.
  const queue=prebuild?missing.filter(part=>!viewerParts.has(part.sha256)):missing;
  let next=0,failed=0,lastError='',yieldToViewer=false;
  const runners=prebuild||config.constrained?1:4;
  await Promise.all(Array.from({length:runners},async()=>{
   while(next<queue.length&&!stats.storageWarning){
    if(prebuild!==viewerActive()){
     yieldToViewer=true;
     return;
    }
    const i=next++;
    const part=queue[i];
    try{await sourceBytes(part,stats);}
    catch(error){failed++;lastError=String(error.message||error);}
    if(i%5===4)await reportCache();
   }
  }));
  if(prebuild||yieldToViewer){
   cacheRequested=true;
   await reportCache();
   return;
  }
  const remaining=await cacheInventory(allParts);
  if(!remaining.missing.length&&remaining.supported)cachePhase='complete';
  else{
   cachePhase='incomplete';
   cacheMessage=stats.storageWarning
    ?'Browser storage could not retain every source bundle.'
    :failed?`${failed} source bundle${failed===1?'':'s'} could not be verified. ${lastError}`
    :'Some source bundles were not retained by the browser.';
  }
  await reportCache();
 })().catch(async error=>{
  cachePhase='incomplete';
  cacheMessage=String(error.message||error);
  await reportCache().catch(()=>send('cache-warning',{message:cacheMessage}));
 }).finally(()=>{
  cacheRun=null;
  if(cacheRequested&&!geometryActive&&!naturalActive)prepareCache();
 });
}
self.onmessage=({data:d})=>{
 if(d.type==='init'){
  config=d.config;
  setPersistence(config.persistent);
  sections=new NativeSections(config,stats,p=>postMessage(p,[p.data.buffer,...(p.overlay?[p.overlay.buffer]:[]),...(p.blend?[p.blend.buffer]:[])]));
  const archiveParts=config.archive?[config.archive.preview,...config.archive.chunks]:[];
  const streamed=[...config.geometry.chunks,config.preview.file,config.volume.file,...(config.natural?.chunks||[]),...archiveParts];
  viewerParts=new Set(streamed.map(part=>part.sha256));
  const parts=[...streamed,...config.mask.slabs,...(config.extra_sources||[])];
  allParts=[...new Map(parts.map(part=>[part.sha256,part])).values()];
 }else if(d.type==='load-preview')loadPreview().catch(error=>send('preview-error',{message:String(error.message||error)}));
 else if(d.type==='load-volume')loadVolume();
 else if(d.type==='load-geometry')loadGeometry(d.sectionVolumeAvailable!==false);
 else if(d.type==='stop-geometry'){
  stopped=true;
  for(const job of waiting.values())job.reject(Error('Interactive 3D stopped'));
  waiting.clear();
 }else if(d.type==='ack'){
  waiting.get(d.id)?.resolve();
  waiting.delete(d.id);
 }else if(d.type==='cancel-section')sections.cancel(d.target);
 else if(d.type==='mask'||d.type==='section')sections.request(d).catch(e=>send('mask-error',{message:e.message,target:d.target,request_id:d.request_id}));
 else if(d.type==='cache'||d.type==='cache-only')prepareCache();
 else if(d.type==='cache-status')reportCache().catch(e=>send('cache-warning',{message:e.message}));
 else if(d.type==='natural')loadNatural();
};
