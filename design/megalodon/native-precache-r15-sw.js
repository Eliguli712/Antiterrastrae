import{SOURCE_CACHE,digest}from'./native-store-r15.js?v=2';
const SHELL='megalodon-shell-r15-v37';
const files=['./','./native-lapis.js?v=1','./r12-assembly.css?v=1','./r12-assembly.js?v=1','./assets/r12-assembly/poster.webp','./compact-obj-downloads.css?v=1','./exhibition-i18n-r12.js?v=r12-4','./assets/obj-textures-r32/Megalodon_100mm_Paper_Heatmap_2x_preview.webp','./assets/obj-textures-r32/Megalodon_100mm_Fossil_Matte_preview.webp','./assets/a3-von-mises/manifest.json','./assets/a3-von-mises/front.webp','./assets/a3-von-mises/oblique.webp','./assets/a3-von-mises/reverse.webp','./assets/archive-von-mises-r30/manifest.json','./assets/archive-von-mises-r30/front.webp','./assets/archive-von-mises-r30/oblique.webp','./assets/archive-von-mises-r30/reverse.webp','./native-study-gateway.js?v=21','./native-study-gateway.css?v=5','./assets/study-entry/paper-2026-11-30-fig4c.webp','./assets/study-entry/paper-2026-11-30-fig1f.webp','./assets/study-entry/paper-2026-11-30-fig1e1.webp','./research-gallery-r26.css?v=1','./research-gallery-r27.css?v=4','./ct-cavity-atlas.js?v=2','./native-micro-motion.js?v=1','./native-local-stress-r27.js?v=3','./assets/ct-cavity-local-r27/roi-native-layer-movies-r2.json','./native-cavity-volume-r27.js?v=3','./native-cavity-worker-r27.js?v=1','./studio.html?lang=en&appearance=art&embed=1&motion=1','./studio-feature-r16.js?v=9','./studio-feature-r16.css?v=6','./studio-stress-finish.js?v=2','./studio-art-view-r16.js?v=5','./studio-support-r17.js?v=2','./studio-mesh-preview.js?v=1','./studio-mesh-preview.js?v=3','./native-microtubes.js?v=5','./inline-video-controls-r17.js?v=3','./inline-video-controls-r17.css?v=3','./exhibition.css','./native-batch-r14.css?v=1','./native-shared-r15.css?v=11','./native-app-r15.js?v=41','./native-media-r14.js?v=4','./native-engine-r15.js?v=27','./native-packed-gpu-r18.js?v=1','./native-content-r15.js?v=7','./native-live-plane.js?v=1','./native-stream-r15.js?v=13','./native-store-r15.js?v=2','./native-section-r15.js?v=5','./native-boundary-blend.js?v=1','./native-contours-r15.js?v=1','./native-panels-r15.js?v=15','./cad-palaeo-ruler-r14.js?v=2','./native-local-player-r28.css?v=2','./assets/native-tooth-ruler-r28.json','./assets/native-depth-playback/depth-pca-movies.json','./assets/ct-atlas-r26/native-cavity-display-r28.json','./vendor/three.module.js','./vendor/OrbitControls.js','./assets/native74-batch-publication.json?v=1','./assets/native-interactive-publication.json?v=6','./assets/curved-zone-guide.json?v=4','./assets/native-ct-display-bias-r23.json','./assets/figure1-photo-projection/manifest.json','./assets/figure1-photo-projection/atlas-r24.bin.gz','./assets/figure1-photo-projection/specimen-photo-b-matte.png','./assets/figure1-photo-projection/paper-2026-11-30/front.webp','./assets/figure1-photo-projection/paper-2026-11-30/oblique.webp','./assets/figure1-photo-projection/paper-2026-11-30/reverse.webp','./plane-strain-series.js?v=2','./plane-strain-series.css?v=1','./assets/native-ct-figure2/figure2-ct-plate.webp','./assets/native-depth-playback/Native74_depth_PCA_axis_1_largest.png','./assets/native-depth-playback/Native74_depth_PCA_axis_2_largest.png','./assets/native-depth-playback/Native74_depth_PCA_axis_3_largest.png'];
async function installShell(){
 const cache=await caches.open(SHELL);
 await Promise.allSettled(files.map(file=>cache.add(file)));
 // Keep both complete static cases usable when WebGL or the network is lost.
 // Decode no images here; the browser retains their original response bytes.
 try{
  const batch=await (await cache.match('./assets/native74-batch-publication.json?v=1')).json();
  const interactive=await (await cache.match('./assets/native-interactive-publication.json?v=6')).json();
  const cases=Object.values(batch.cases);
  const urls=[
   batch.ruler.png,batch.ruler.mesh,batch.palette,
   ...cases.flatMap(entry=>[entry.field,...Object.values(entry.views)]),
   interactive.geometry,interactive.volume,interactive.mask,interactive.preview,interactive.pca,
   interactive.counts,interactive.natural?.field
  ].filter(Boolean);
  // Static preparation overlaps neither a burst of image decodes nor a
  // full geometry transfer. Individual failures remain fetchable on demand.
  for(const url of new Set(urls))await cache.add(url).catch(()=>{});
 }catch{}
 await self.skipWaiting();
}
self.addEventListener('install',e=>e.waitUntil(installShell()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(key=>/^megalodon-shell-r15-v\d+$/.test(key)&&key!==SHELL).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
const catalogueURL='./assets/native-interactive-publication.json?v=6';
let catalogue;
async function loadMovieCatalogue(){
 const cache=await caches.open(SHELL);
 try{
  const response=await fetch(catalogueURL);
  if(!response.ok)throw Error('Movie catalogue unavailable');
  const entries=await response.clone().json();
  await cache.put(catalogueURL,response).catch(()=>{});
  return entries;
 }catch(error){
  const cached=await cache.match(catalogueURL);
  if(cached)return cached.json();
  throw error;
 }
}
async function moviePart(url){
 catalogue??=loadMovieCatalogue();
 try{
  const {extra_sources}=await catalogue;
  return extra_sources?.find(part=>new URL(part.url,location.href).href===url);
 }catch{
  catalogue=null;
  return undefined;
 }
}
// Retain only the active movie. Concurrent seeking requests share its byte
// verification and use Blob views, with the original video and frame timing.
let verifiedMovie;
async function readCachedMovie(part){
 const cache=await caches.open(SOURCE_CACHE);
 const key=new URL('./.native-source-r15/'+part.sha256,import.meta.url).href;
 const cached=await cache.match(key);
 if(!cached)return null;
 const blob=await cached.blob();
 if(await digest(await blob.arrayBuffer())===part.sha256)return blob;
 await cache.delete(key);
 return null;
}
async function movieResponse(request){
 const part=await moviePart(request.url);
 if(!part)return fetch(request);
 if(verifiedMovie?.hash!==part.sha256){
  verifiedMovie={hash:part.sha256,blob:readCachedMovie(part).catch(()=>null)};
 }
 const record=verifiedMovie;
 const blob=await record.blob;
 if(!blob){
  if(verifiedMovie===record)verifiedMovie=null;
  return fetch(request);
 }
 const headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Access-Control-Allow-Origin':'*'};
 const range=request.headers.get('Range');
 if(!range)return new Response(blob,{headers:{...headers,'Content-Length':String(blob.size)}});
 const invalid=()=>new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+blob.size}});
 const match=/^bytes=(\d*)-(\d*)$/.exec(range);
 if(!match||(!match[1]&&!match[2]))return invalid();
 const offset=match[1]?Number(match[1]):Math.max(0,blob.size-Number(match[2]));
 const last=match[1]&&match[2]?Math.min(blob.size-1,Number(match[2])):blob.size-1;
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(last)||offset>last)return invalid();
 return new Response(blob.slice(offset,last+1),{status:206,headers:{
  ...headers,'Content-Length':String(last-offset+1),'Content-Range':`bytes ${offset}-${last}/${blob.size}`,
 }});
}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 const raw=u.hostname==='raw.githubusercontent.com'&&/\/Antiterrastrae\/[0-9a-f]{40}\/assets\//.test(u.pathname);
 const local=u.origin===location.origin&&u.pathname.startsWith(new URL('./',location.href).pathname);if(u.pathname.endsWith('.mp4')&&((raw&&u.pathname.includes('/native-interactive-r15/'))||(local&&u.pathname.includes('/assets/native-cut-playback/')))){e.respondWith(movieResponse(e.request));return;}
 const staticArtwork=raw&&/\/(native74-paper-mr5|palaeo-ruler-r14)\/[^/]+\.png$/.test(u.pathname);
 if(!local&&!(raw&&u.pathname.endsWith('.json'))&&!staticArtwork)return;
 // The whole-tooth viewer manages its own verified cache and storage fallback.
 if(u.pathname.includes('/.native-source-r15/')||u.pathname.includes('/whole-tooth-3d/')||u.pathname.includes('/assets/astraeus-plates/'))return;
 e.respondWith((async()=>{const cache=await caches.open(SHELL);if(raw){const old=await cache.match(e.request);if(old)return old;}try{const response=await fetch(e.request);if(response.ok&&(raw||e.request.mode==='navigate'||/\.(js|css|json|svg)$/.test(u.pathname)))await cache.put(e.request,response.clone()).catch(()=>{});return response;}catch(error){const cached=await cache.match(e.request);if(cached)return cached;if(e.request.mode==='navigate'){const page=await cache.match('./');if(page)return page;}throw error;}})());
});
