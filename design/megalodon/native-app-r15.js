import { LOG_STRESS_TICKS_MPA, logStressGradient, matchesLogStressBounds } from './whole-tooth-3d/log-stress-palette.js';
import{mountInlineVideoControls}from'./inline-video-controls-r17.js?v=3';
import{mountSlicePanels,mountDomainMetrics,mountAxisMovies,foldSections,speedControl,syncSpeedLabel}from'./native-panels-r15.js?v=16';
import{NativeEngine,NATIVE_FACES}from'./native-engine-r15.js?v=31';
import{NATIVE_TUBE_SOURCE}from'./native-microtubes.js?v=5';
import{obliqueFrame,createCutRecorder}from'./native-live-plane.js?v=1';
import{renderAnalysis,hydrateOtherContent}from'./native-content-r15.js?v=8';
import{decodedBytes}from'./native-store-r15.js?v=2';
import{layoutCadScale}from'./cad-palaeo-ruler-r14.js?v=2';
async function get(url){
 const request=new AbortController();
 const timeout=setTimeout(()=>request.abort(),20000);
 const file=new URL(url,location.href).pathname.split('/').pop();
 try{
  const response=await fetch(url,{signal:request.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  return await response.json();
 }catch(error){
  throw Error(file+': '+(request.signal.aborted?'request timed out':error.message));
 }finally{
  clearTimeout(timeout);
 }
}
const count=n=>Number(n).toLocaleString('en-US'),q=s=>document.querySelector(s),qa=s=>document.querySelectorAll(s);
let nativeSize;
const state={size:null,part:'whole',root:51.3,gap:6,transition:10,curvature:8,pose:'front',rulerFixed:true,rulerX:0,rulerZ:0,sync:true};
const stressMode=0, fossilMode=9, archiveMode=12;
const exteriorSectionModes=new Set([1,6,8]);
const ctTextureModes=new Set([2,3,4,5,7,13]);
const parameters=new URLSearchParams(location.search);
const historicalField=parameters.get('fea')==='archived';
const printAnchor = hash => ['#compact-obj-downloads', '#r12-assembly'].includes(hash);
const previewOnly=parameters.get('mesh')==='preview';
const exteriorAnchor='#native-exterior-viewport';
const deferExterior=location.hash!==exteriorAnchor&&(document.documentElement.dataset.nativeLegacyPreview==='true'||
 printAnchor(location.hash)||location.hash==='#native-microtubes');
state.paper2x=parameters.get('fea')==='paper2x';
const defaultSize=historicalField?'native':state.paper2x?'paper100':'50';
const fieldKey=()=>state.size===100&&!state.paper2x?100:50;
const defaultExteriorMode=historicalField?archiveMode:stressMode;
const alternateField=new URLSearchParams(location.search);
if(historicalField)alternateField.delete('fea');else alternateField.set('fea','archived');
const archiveAssets=historicalField?'./assets/archive-von-mises-r30/':'./assets/a3-von-mises/';
const selectedSize=key=>key==='native'?nativeSize:key==='paper100'?100:Number(key);
const specimenField=size=>size===nativeSize||(historicalField&&size===50);
const archiveAppearance=historicalField?'Archived von Mises · Figure 1(c)':'FEA · Verified A3 von Mises · Figure 4(c)';
const stressAppearance=()=>state.paper2x?'Original 50 mm heat map ×2':state.size===100?'FEA equivalent stress · MR5':'FEA reference colours · 5 cm transport';
const fossilPaper='./assets/figure1-photo-projection/paper-2026-11-30/';
const modes=[['0',stressAppearance()],['1','Voxel mask · before colour'],['2','Original masked CT intensity'],['3','Art · basic filtration'],['4','Art · matte MPPCA'],['5','MPPCA display residual'],['6','Native voxels · exact 18 µm plane'],['7','MPPCA voxel reconstructed CT intensity'],['8','Cavities · native void contours'],['9','Fossil colour · Figure 1'],['10','Region colours · matte PLA'],['11','Archived photographic appearance'],['12',archiveAppearance],['13','Lapis lazuli · gold ridge light']];
const atlasModes={20:'volume',21:'shape',22:'depth'};
const atlasOptions=[
 ['20','Cavities · component volume by layer'],
 ['21','Cavities · shape by layer'],
 ['22','Cavities · wall depth by layer']
];
let pub,interactive,engine,geometry,palette,fields,archive,pca,stats,slicePanels,cavityMovie,viewList=[];
let restoreTubes=async()=>null;
const main=q('#native74-batch');
mountInlineVideoControls(document);
main.innerHTML=`<div class="batch-heading"><p class="eyebrow">CURRENT COLOUR FILES / SHARED NATIVE CT</p><h2 id="native-study-statistics">Astraeus Krystallisia</h2><p>The full 74,293,846-triangle mesh starts loading automatically. You can rotate the light preview while it loads.</p></div><div class="batch-statistics" id="native-statistics"><article><strong>32,687,264</strong><span>Archive surface triangles</span></article><article><strong>74,293,846</strong><span>Full native internal + external CT triangles</span></article><article><strong>37,951,699</strong><span>Native surface vertices · geometry</span></article><article><strong>18 µm</strong><span>Native CT specimen-mask sampling</span></article></div><div class="native-global-tools"><div class="batch-actions"><button data-native-size="native" aria-pressed="${defaultSize==='native'}">1:1 · original fossil</button><button data-native-size="50" aria-pressed="${defaultSize==='50'}">5 cm · ${historicalField?'archived stress projection':'A3 stress display'}</button><button data-native-size="paper100" data-t="compactInViewer" aria-pressed="${state.paper2x}">10 cm · original heat map ×2</button><button data-native-size="100" aria-pressed="false">10 cm · closed-solid MR5 projection</button><button id="nativeFull3D" type="button">Load complete 3D</button></div><label><input type="checkbox" id="nativeSync" checked>Synchronize views</label><label><input type="checkbox" id="nativeRulerFixed" checked>Ruler fixed to view</label><label><input type="checkbox" id="nativeWoodRuler">Uneven wood-grain ruler</label><label><input type="checkbox" id="nativeMeasuredSurface" checked>Show unchanged measured surface</label><label>Display resolution<select id="nativeResolution"><option value="smooth" selected>High resolution · smooth colour</option><option value="balanced">Balanced · lower fill cost</option></select></label><div class="native-ruler-adjust" hidden><p>Drag the CAD ruler, or adjust its position. Its measured span stays 50 mm.</p><label>Horizontal / mm<input id="nativeRulerX" type="range" min="-60" max="40" step=".25" value="0"></label><label>Vertical / mm<input id="nativeRulerZ" type="range" min="-60" max="60" step=".25" value="0"></label><button id="nativeRulerReset">Reset ruler</button></div></div><div id="nativeExteriorMount"></div><div class="native-cache-panel"><p id="nativeCacheStatus" role="status">Preparing shared native catalogue…</p><progress id="nativeLoadProgress" aria-label="Triangles loaded for interactive 3D" max="74293846" value="0" hidden></progress><p id="nativeLoadingStatus" role="status">Static views are available first. Interactive 3D reuses any verified local data.</p><button id="nativePrepareCache">Check / complete local cache</button><span id="nativeStorageStatus"></span></div><div class="batch-captions"><article><h3>5 cm · archived 3MF palette</h3><p>The archived 3MF supplies RGB values on a dimensionless 0–1 palette. The paper’s <a href="#paper-stress">A3 equivalent stress (Figure 4c)</a> has its own MPa scale.</p><div class="batch-downloads" id="batchDownloads50"></div></article><article><h3>10 cm · projected MR5 calculation</h3><p>The independently calculated 100 mm Mooney–Rivlin field (Section 6.5) uses a closed-solid proxy with a body force and six displacement/rotation constraints. Its equivalent stress is mapped onto the native display surface. <a href="../../publications/megalodon-current-preprint.pdf#page=9">Section 6.5</a>.</p><div class="batch-downloads" id="batchDownloads100"></div></article></div><div class="batch-downloads" id="batchCommonDownloads"></div><div id="batchStaticPlates"></div><div id="batchScientificAnalysis"></div>`;
q('#native-statistics').insertAdjacentHTML('afterend','<div class="native-quick-trace"><a href="#native-microtubes">Explore the 3,541 CT paths · microtubes and lapis light ↓</a></div>');
const chinesePoster=q('#native-source-to-sculpture');
if(chinesePoster)q('.native-quick-trace').after(chinesePoster);

function card(key,title,mode,cut){
 return `<section class="native-view-card" data-native-card="${key}"><div class="native-view-heading"><h3>${title}</h3><p class="native-pipeline">Original 18 µm voxel mask → full native surface → optional intensity filter → colour</p></div><div class="native-view-tools"><div class="batch-cameras"><button data-native-pose="front" aria-pressed="true">Front</button><button data-native-pose="oblique" aria-pressed="false">Oblique</button><button data-native-pose="reverse" aria-pressed="false">Reverse</button></div><div class="batch-cameras"><button data-native-nav="rotate" aria-pressed="true">Rotate</button><button data-native-nav="pan" aria-pressed="false">Pan</button><button data-native-nav="slice" aria-pressed="false">Move cut</button></div>${key==='internal'?'<a href="#native-pca-movies">PCA videos</a>':''}<label>Appearance<select class="native-appearance">${(key==='internal'?[...modes,...atlasOptions]:modes).map(([v,label])=>`<option value="${v}"${Number(v)===11&&key!=='exterior'?' disabled':''}${Number(v)===mode?' selected':''}>${label}</option>`).join('')}</select></label><label>Mesh display<select class="native-mesh"><option value="surface">Complete surface</option><option value="vertices">Native mesh vertices</option></select></label></div><div class="native-shared-stage native-poster-visible" id="native-${key}-viewport"><img class="native-stage-poster" loading="lazy" decoding="async" alt="Complete original native tooth render"/><div class="native-hit-area" tabindex="0" aria-label="${title}; drag to rotate, two fingers to pan, pinch to zoom"></div><span class="native-motion-hint" aria-hidden="true">Drag to rotate · pinch or scroll to zoom</span><div class="native-view-count" role="status">Complete static reference · 74,293,846 source triangles</div></div><div class="native-legend"><div class="native-legend-gradient"></div><div class="batch-axis"><span>0</span><span>0.2</span><span>0.4</span><span>0.6</span><span>0.8</span><span>1</span></div><p class="native-legend-label"></p></div><div class="native-view-tools native-parts"><label>Tooth part<select class="native-part"><option value="whole">Whole tooth</option><option value="crown">Crown</option><option value="root">Root</option><option value="transition">Transitional zone</option><option value="split">Show crown and root boundaries</option></select></label><label>Curved neck height<input class="native-root" type="range" min="5" max="60" step=".1" value="51.3"><span class="native-root-label">51.3% of height</span></label><label>Transition depth / relative %<input class="native-transition" type="range" min="1" max="25" step=".5" value="10"><span class="native-transition-label">100%</span></label><label>Neck profile strength<input class="native-curvature" type="range" min="2" max="16" step=".5" value="8"><span class="native-curvature-label">1.00×</span></label><label class="native-gap-label" hidden>Separation / mm<input class="native-gap" type="range" min="0" max="20" step=".5" value="6"></label></div><details class="native-cut-tools"${key==='internal'?' id="native-interior-cut" open':''}><summary>Internal cut and native voxel mask</summary><div class="native-view-tools"><label>Cut<select class="native-cut"><option value="none"${cut==='none'?' selected':''}>Off</option><option value="x">Transverse X</option><option value="y"${cut==='y'?' selected':''}>Thickness Y</option><option value="z">Longitudinal Z</option><option value="native">Original native axial plane · 18 µm mask</option><option value="pca1">PCA axis 1 · source voxel frame</option><option value="pca2">PCA axis 2 · source voxel frame</option><option value="pca3">PCA axis 3 · source voxel frame</option>${key==='internal'?'<option value="oblique">Custom oblique · bearing and tilt</option>':''}</select></label><label class="native-cut-range-label">Position / mm<input class="native-cut-range" type="range" min="-6" max="6" step=".05" value="0"><span class="native-cut-value">0.00 mm</span></label><label><input type="checkbox" class="native-cut-flip">Reverse cut</label><label>Curvature peak rule<select class="native-peak-rule"><option value="tail99" selected>High-curvature tail · 99th percentile</option><option value="conservative6MAD">Conservative · median + 6 MAD</option></select></label><label><input type="checkbox" class="native-contours" checked>Enclosed-void rims and distance blend</label><label><input type="checkbox" class="native-mask-first" checked>Apply original voxel mask before colour</label><label class="native-pca-sampling-label" hidden>Plane sampling<select class="native-pca-sampling"><option value=".018" selected>0.018 mm / 18 µm · native</option><option value=".072">0.072 mm / 72 µm · quicker sampling</option></select></label><label class="native-plane-label" hidden><input type="checkbox" class="native-plane-show" checked>Show section and contours</label></div>${key==='internal'? `<div class="native-view-tools native-sweep-controls" role="group" aria-label="Live 3D section playback">
 ${speedControl('3D cut speed','native-sweep-speed')}
 <label>3D cut direction<select class="native-sweep-direction"><option value="forward">Increasing position</option><option value="reverse">Decreasing position</option><option value="bounce">Back and forth</option></select></label>
 </div>`:''}<p class="native-mask-readout">The complete native mesh retains every original cavity wall. Select a native axial plane for the exact 18 µm binary mask.</p></details><div class="native-view-tools native-view-footer"><button class="native-spin" aria-pressed="false">Play rotation</button><button class="native-reset">Reset view</button> ${key==='exterior'?'<button type="button" class="native-figure-photo">Fossil colour · Figure 1</button>':''}<button class="native-ruler-lock" type="button" aria-pressed="false">Move ruler</button><button class="native-focus">Focus view</button><button class="native-paper-colours">${stressAppearance()}</button><button class="native-part-colour">Separate 3 regions · matte PLA</button><button class="native-zoom" data-zoom="16">Voxel zoom ×16</button><button class="native-zoom" data-zoom="64">Voxel zoom ×64</button><button class="native-photo" aria-pressed="false">Static reference</button><a href="#nativeRulerFixed">Lock / move ruler</a></div><p class="native-source-note">Complete 3D keeps every native triangle resident. The three-region display classifies the crown, transition and root in original coordinates before applying display offsets and colours. The upper guide follows the colour and gloss boundary of the archived natural 3MF. The lower guide follows the visible growth-line endings on the front. The reverse lower guide is estimated. <a href="./assets/curved-zone-guide.json?v=4">Boundary measurements</a>.</p></section>`;
}
q('#nativeExteriorMount').innerHTML=card('exterior','Exterior · '+(historicalField?archiveAppearance:'FEA appearance'),defaultExteriorMode,'none');
q('#nativeExteriorMount .native-view-heading').insertAdjacentHTML('beforeend',`
 <p><a href="../../publications/megalodon-current-preprint.pdf#page=${historicalField?2:6}">${historicalField?'Figure 1(c) · Archived COMSOL field':'Figure 4(c) · Verified A3 equivalent stress'}</a> · <a href="${archiveAssets}manifest.json">Field provenance and checksums</a> · <a href="?${alternateField}#nativeExteriorMount">${historicalField?'Open verified A3 finish':'Open archived Figure 1(c) finish'}</a></p>`);
q('#nativeExteriorMount .native-view-card').insertAdjacentHTML('beforeend',`
 <details class="native-paper-photographs">
  <summary>Specimen photographs · Figure 1(a, b)</summary>
  <div>
   <figure><a href="${fossilPaper}photo-a.webp"><img loading="lazy" decoding="async" width="576" height="793" src="${fossilPaper}photo-a.webp" alt="Figure 1(a), oblique photograph of the fossil"></a><figcaption>Figure 1(a) · oblique photograph</figcaption></figure>
   <figure><a href="${fossilPaper}photo-b.webp"><img loading="lazy" decoding="async" width="987" height="1130" src="${fossilPaper}photo-b.webp" alt="Figure 1(b), frontal photograph of the fossil"></a><figcaption>Figure 1(b) · frontal photograph</figcaption></figure>
  </div>
  <p><a href="../../publications/megalodon-current-preprint.pdf#page=2">Open Figure 1 in the paper</a> · <a href="${fossilPaper}manifest.json">Image provenance</a></p>
 </details>`);
q('#nativeArtMount').innerHTML=card('art','Artistic CT · mask, filtration and MPPCA',2,'none');
q('#nativeInternalMount').innerHTML=card('internal','Inside the tooth · complete native cavity walls',7,'none');
q('#nativeInternalMount .native-shared-stage').insertAdjacentHTML('beforebegin',`
 <div class="native-cavity-transport" id="native-full-axial-scan" role="group" aria-label="Cavity playback" tabindex="-1">
  <label>View <select class="native-cut-presentation"><option value="walls" selected>3D cavity walls</option><option value="section">Live CT mask section</option></select></label>
  <label>Cavity display <select class="native-cavity-display"><option value="inward" selected>Sharp edges · exterior to cavity wall</option><option value="legacy">Legacy · previous cavity display</option></select></label>
  <button type="button" class="native-live-cut" aria-pressed="false" hidden>Play live sweep</button>
  <input type="range" class="native-cavity-range" aria-label="Live CT cut position" hidden>
  <button type="button" class="native-cut-record" disabled>Record this view</button>
  <a class="native-live-export" hidden>Download live recording</a>
  <a href="#native-pca-movies" class="native-archive-link">Fixed-axis wall-depth sweeps · MP4 / GIF</a>
  <span class="native-record-status" role="status"></span>
 </div>
 <p class="native-cavity-atlas-status">On a stationary CT section, colour moves from the exterior toward the cavity walls using distances measured in that section. Intensity and fossil appearances supply their own base tones. Geometry-only views use the binary material tone. Antialiasing affects only screen coverage. Native material and void samples are preserved.</p>
 <div class="native-view-tools native-oblique-controls" hidden>
  <label>Bearing <input class="native-cut-bearing" type="range" min="-90" max="90" step="1" value="0"><output>0°</output></label>
  <label>Tilt <input class="native-cut-tilt" type="range" min="-89" max="89" step="1" value="0"><output>0°</output></label>
 </div>`);
q('#nativeInternalMount .native-shared-stage').insertAdjacentHTML('beforebegin',`
 <section class="native-cavity-atlas-tools" id="native-cavity-atlas-tools" aria-label="Native 3D cavity atlas">
  <div>
   <label for="nativeCavityAtlasMode">Volume, shape and wall depth</label>
   <p>Colour the closed voids of the original 18 µm mask on the same interactive tooth. <a href="assets/ct-atlas-r26/native-cavity-volume-r27.json">Sampling and palette audit</a> · <a href="assets/ct-atlas-r26/native-cavity-display-r28.json">Scan-band display audit</a></p>
  </div>
  <div class="native-cavity-atlas-controls">
   <select id="nativeCavityAtlasMode" aria-label="Cavity data shown in 3D">
    <option value="volume">Component volume · mm³</option>
    <option value="shape">Cavity shape</option>
    <option value="depth" selected>Wall depth · mm</option>
   </select>
   <button id="nativeCavityAtlasOpen" type="button" aria-pressed="false">Show in 3D</button>
   <label class="native-cavity-atlas-through" hidden><input id="nativeCavityAtlasThrough" type="checkbox" checked> Look through outer shell</label>
   <label hidden><input id="nativeCavityAtlasSourceMarks" type="checkbox"> Original voxel marks</label>
  </div>
  <div class="native-cavity-atlas-key" hidden></div>
  <p class="native-cavity-atlas-status native-ruler-note" data-native-ruler-note></p>
  <p class="native-cavity-atlas-status" role="status" aria-live="polite"></p>
 </section>`);
q('#nativeInternalMount .native-shared-stage').insertAdjacentHTML('afterend',`
 <div class="native-tube-tools" id="native-microtubes">
   <label><input type="checkbox" id="nativeMicrotubes" checked> Show traces at this cut</label>
   <label><input type="checkbox" id="nativeTubeGhost"> Whole tube network (grey preview)</label>
   <label><input type="checkbox" id="nativeMicrotubesOnly"> Hide tooth surface</label>
   <div class="native-optics">
    <button type="button" id="nativeLapis" aria-pressed="false">Lapis lazuli · gold ridges</button>
    <label><input type="checkbox" id="nativeStarlight"> Starlight on internal paths</label>
    <label><input type="checkbox" id="nativeTrail"> Persistent light trails</label>
    <small>Art view · gold follows bends in the registered traces. Light is illustrative. Switch back to the CT view for measurements.</small>
   </div>
   <p id="nativeMicrotubeStatus" role="status">3,541 geometric cavity paths from the native 18 µm mask. Gold marks the current cut. Return to the final slice for the complete red and blue network.</p>
   <a href="./assets/native-microtubes-graph.json" download>Download the 3,541-path catalogue (JSON)</a><a href="./assets/native-microtubes-graph-audit.json">Read the method and controls (JSON)</a><a href="./assets/native-microtubes-graph-replay.zip" download>Download replay code and inputs (ZIP)</a>
 </div>`);

const studio=q('.native-art-studio');
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==studio?.contentWindow||event.data?.type!=='megalodon-art-height')return;
  const height=Number(event.data.height);
  if(Number.isFinite(height)&&height>=240&&height<=3600)studio.style.height=`${Math.ceil(height)}px`;
 });
function note(t){q('#nativeLoadingStatus').textContent=t;}
let fossilArchiveRequest;
function loadFossilArchive(){
 if(engine.uniforms.uFossilArchiveReady.value===1)return Promise.resolve();
 if(fossilArchiveRequest)return fossilArchiveRequest;
 const base=new URL('./assets/fossil-colour-r25/',location.href);
 fossilArchiveRequest=get(new URL('manifest.json',base)).then(async record=>{
  const axis=vector=>Array.isArray(vector)&&vector.length===3&&vector.every(Number.isFinite);
  if(!axis(record.size)||!record.size.every(n=>Number.isInteger(n)&&n>0&&n<=512)||
     !axis(record.origin_mm_xyz)||!axis(record.extent_mm_xyz)||!record.extent_mm_xyz.every(n=>n>0)){
   throw Error('Fossil colour registration metadata is invalid');
  }
  const hash='48fb4c06dbebeb2caf86f42537faee1b577852a9ab321acf3965ce738fd1fd26';
  if(record.sha256!==hash)throw Error('Unexpected archived fossil appearance source');
  const buffer=await decodedBytes({url:new URL(record.file,base),sha256:hash});
  if(buffer.byteLength!==record.size.reduce((product,n)=>product*n,4))throw Error('Archived fossil colour dimensions do not match');
  engine.setFossilArchive(record,new Uint8Array(buffer));
 }).catch(error=>{
  fossilArchiveRequest=null;
  throw error;
 });
 return fossilArchiveRequest;
}
async function prepareFossilColour(view){
 if(engine.uniforms.uFigurePhotoReady.value&&engine.uniforms.uFossilArchiveReady.value)return;
 view.appearancePending=true;
 view.appearanceFailed=false;
 view.fallback(view.static);
 legends();sourceState();
 try{
  await Promise.all([loadFigurePhoto(),loadFossilArchive()]);
  if(view.mode!==fossilMode)return;
  view.appearancePending=false;
  view.fallback(view.static);
 }catch(error){
  if(view.mode!==fossilMode)return;
  view.appearanceFailed=true;
  console.info('Paper fossil colour:',error.message);
 }
 legends();sourceState();
}
async function prepareExteriorPhoto(view){
 view.archivedPhotoError=null;
 if(engine.ready){
  if(!engine.photoReady)loadOriginalPhoto(view);
  return;
 }
 try{
  await loadFossilArchive();
 }catch(error){
  view.archivedPhotoError=error.message;
 }
 if(view.mode!==11)return;
 legends();sourceState();
 if(engine.ready&&!engine.photoReady)loadOriginalPhoto(view);
}
function loadOriginalPhoto(view){
 engine.ensureNatural().catch(error=>{
  view.archivedPhotoError=error.message;
  if(view.mode!==11)return;
  legends();sourceState();
 });
}
function legends(){
 for(const entry of viewList){const root=entry.card,mode=entry.view.mode,gradient=root.querySelector('.native-legend-gradient'),label=root.querySelector('.native-legend-label');root.querySelector('.batch-axis').hidden=[4,8,9,10,11,13].includes(mode);
  const scaledField=root.querySelector('.native-appearance option[value="0"]');
  scaledField.hidden=specimenField(state.size);
  scaledField.textContent=stressAppearance();
  root.querySelector('.native-paper-colours').textContent=mode===archiveMode||specimenField(state.size)?archiveAppearance:stressAppearance();
  gradient.dataset.scaleKind=[8,9,10,11,13].includes(mode)?'categorical':'continuous';
  const limits=archive.colourbar_Pa, logarithmic=limits.scale==='log';
  const usesSharedScale=mode===archiveMode&&matchesLogStressBounds(limits);
  const ticks=usesSharedScale?LOG_STRESS_TICKS_MPA:mode===1||mode===6?[0,1]:mode===5?[-12,-6,0,6,12]:Array.from({length:6},(_,i)=>{
   if(mode!==archiveMode)return i/5;
   const pa=logarithmic?limits.min*(limits.max/limits.min)**(i/5):limits.min+(limits.max-limits.min)*i/5;
   return logarithmic?Number((pa/1e6).toPrecision(3)):(pa/1e6).toFixed(3);
  });
  root.querySelector('.batch-axis').replaceChildren(...ticks.map(value=>Object.assign(document.createElement('span'),{textContent:String(value)})));
  if(mode===archiveMode){
   gradient.style.background=usesSharedScale?logStressGradient(archive.turbo):
    'linear-gradient(90deg,'+archive.turbo.slice(logarithmic?1:0).map(rgb=>'rgb('+rgb.join(',')+')').join(',')+')';
   if(historicalField){
    label.textContent='Archived COMSOL von Mises stress · MPa · linear scale, Figure 1(c). Original '+nativeSize.toFixed(3)+' mm specimen. Archived load and support are undocumented.';
   }else{
    const mesh=archive.source_mesh;
    const scale=state.size===50?' The 50 mm view uses the same field and MPa colour scale.':state.size===100?' The 100 mm view is a scaled display of this field.':'';
    label.textContent=`A3 closed-solid P1 equivalent stress · MPa · logarithmic scale. The ${nativeSize.toFixed(3)} mm specimen uses ${count(mesh.elements)} solved tetrahedra and ${count(mesh.free_displacement_dof)} free displacement degrees of freedom. The solved field is projected onto the full CT surface. Lavender marks locations beyond the 1.5 mm support limit.${scale}`;
   }
  }
  else if(mode===stressMode){gradient.style.background='linear-gradient(90deg,'+palette.map((c,i)=>`rgb(${c.join(',')}) ${i*100/255}%`).join(',')+')';const l=fields[fieldKey()].legend;label.textContent=state.paper2x?'Original 50 mm paper colours at twice the size · 100 mm display · normalized reference colours 0–1.':state.size!==100?'5 cm transport reference colours · normalized reference colour coordinate 0–1.':`100 mm closed-solid MR5 equivalent stress · Section 6.5. Normalized colour range 0–1 = ${l.display_min_Pa.toFixed(3)}–${l.display_max_Pa.toFixed(3)} Pa. The display clips at the 2nd and 98th percentiles. Raw field values remain downloadable.`;}
  else if(mode===fossilMode){
   gradient.style.background='linear-gradient(90deg,#27221d,#48433b,#665748)';
   const provenance='Front RGB comes from Figure 1(b). Side and reverse use the archived photo-referenced 3MF shown in Figure 1. Reverse colour is inferred.';
   label.textContent=entry.view.appearanceFailed
    ?'The 3D colour data could not load. The Figure 1 still is shown. Select Fossil colour to retry.'
    :entry.view.appearancePending?'Figure 1 still shown while the 3D fossil colour loads. '+provenance:provenance;
  }
  else if(mode===13){gradient.style.background='linear-gradient(90deg,#091948,#2256ac,#73ccde,#f7c46f)';label.textContent='Lapis lazuli · refracted light through the pooled CT volume with gold at material boundaries. Artistic colour, no quantitative scale.';}
  else if(mode===11){
   gradient.style.background='linear-gradient(90deg,#3e3427,#6b6451,#414b48)';
   label.textContent=engine.ready&&engine.photoReady
    ?'Archived photographic appearance from the earlier colour 3MF. Original RGB projected to the native surface.'
    :'Archived photographic appearance from the earlier colour 3MF, sampled in the registered 144 µm colour texture. The archive infers colours between measured locations.';
  }
  else if(mode===10){gradient.style.background='linear-gradient(90deg,#527c82 0% 33.33%,#c7ae76 33.33% 66.67%,#e9e0c9 66.67% 100%)';label.textContent='Matte PLA region colours · slate root, ochre transition, ivory crown.';}
  else if(mode===8){gradient.style.background='linear-gradient(90deg,#4d5254 0% 49%,#dadbd5 51% 100%)';label.textContent='Charcoal outlines trace enclosed gaps in the paused 18 µm mask. A 144 µm preview can appear while moving the cut.';}
  else if(mode===4){gradient.style.background='#3391b3';label.textContent='Matte MPPCA surface · restrained contrast, no specular bloom or intensity-gradient normal warping. Choose reconstructed CT intensity for the quantitative 0–1 display.';}
  else if(mode===1||mode===6){gradient.style.background='linear-gradient(90deg,#02080c,#f2efdf)';label.textContent='Binary material mask · 0 background / void · 1 selected material. Original native cavity geometry; no colour-derived stress.';}
  else if(mode===5){gradient.style.background='linear-gradient(90deg,#245ed4,#f7f7f7,#e0381e)';label.textContent='MPPCA display change relative to original intensity · −12 to +12 grey levels. This residual is not an error against anatomical ground truth.';}
  else{gradient.style.background=(mode===2||mode===7)?'linear-gradient(90deg,#050505,#fff)':'linear-gradient(90deg,#0e1f45,#40c7e0)';label.textContent=`Normalized masked CT display intensity · 0–1 · ${mode===7?'MPPCA reconstructed intensity':mode===2?'original pooled intensity':mode===3?'basic filtration':'conditional patch-intensity MPPCA'}. Display cache 144 µm; original sampling and binary planes 18 µm. The display suppresses scan-Z intensity steps; no Pa interpretation.`;}
 }
}
function posters(){
 for(const{card,view}of viewList){
  const image=card.querySelector('.native-stage-poster');
  const fossil=view.mode===fossilMode;
  view.element.classList.toggle('native-fossil-poster',fossil);
  if(fossil)for(const property of ['left','top','width','height'])image.style.removeProperty(property);
  const pose=card.querySelector('[data-native-pose][aria-pressed="true"]').dataset.nativePose;
  const archived=view.mode===archiveMode||specimenField(state.size)&&view.mode!==stressMode;
  const src=fossil?fossilPaper+pose+'.webp':archived?archiveAssets+pose+'.webp':pub.cases[fieldKey()].views[pose];
  if(image.getAttribute('src')!==src)image.src=src;
  image.alt=fossil
   ?`Figure 1 · fossil appearance · ${pose}${pose==='reverse'?' (inferred)':''}`
   :`${archived?archiveAppearance:stressAppearance()} · ${pose}`;
  let ruler=card.querySelector('.native-stage-ruler');
  const layout=()=>{
   if(view.mode!==fossilMode)layoutCadScale(view.element,image,ruler,state.size);
  };
  if(!ruler){
   ruler=document.createElement('img');
   ruler.className='native-stage-ruler';
   ruler.alt='Traditional 50 mm palaeontological CAD scale';
   view.element.insertBefore(ruler,view.element.querySelector('.native-hit-area'));
   image.addEventListener('load',layout);
   ruler.addEventListener('load',layout);
   ruler.src=pub.ruler.png;
   if(typeof ResizeObserver==='function')new ResizeObserver(layout).observe(view.element);
  }
  layout();
 }
}
function rootControls(){qa('.native-part').forEach(e=>e.value=state.part);qa('.native-root').forEach(e=>e.value=state.root);qa('.native-root-label').forEach(e=>e.textContent=`${state.root}% · z = ${((state.root-50)*state.size/100).toFixed(2)} mm`);qa('.native-gap').forEach(e=>e.value=state.gap);qa('.native-transition').forEach(e=>e.value=state.transition);qa('.native-transition-label').forEach(e=>e.textContent=(state.transition*10).toFixed(0)+'%');qa('.native-curvature').forEach(e=>e.value=state.curvature);qa('.native-curvature-label').forEach(e=>e.textContent=(state.curvature/8).toFixed(2)+'×');engine?.setPart(state.part,state.root-50,state.gap,state.transition,state.curvature);if(engine)sourceState();}
function updateDomain(){
 const nativeHeight=Number(geometry?.native_longitudinal_height_mm);
 for(const note of qa('[data-native-ruler-note]')){
  if(Number.isFinite(nativeHeight))note.textContent=`Native apicobasal tooth height ${nativeHeight.toFixed(2)} mm · ${Number(state.size.toFixed(3))} mm display model. The 1 mm ruler ticks start at zero on the intact tooth’s projected basal edge.`;
 }
 qa('[data-domain-size]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.domainSize)===state.size)));
 const status=q('#domainStatus');if(status)status.textContent='The whole native porous tooth was solved on 967,429,317 Q1 hexahedra. Open the whole-tooth 3D viewer for that stress field. These archival stress colours are projections from the closed-solid A3 calculation.';
 const dl=q('#nativeDomainNumbers');if(dl)dl.innerHTML=[['Selected height',state.size+' mm'],['Native faces','74,293,846'],['Native boundary vertices','37,951,699'],['Original material voxels','967,429,317'],['Closed native surface components','803,442'],['Total displacement DOFs · Q1','2,947,655,649'],['Free displacement DOFs · Q1','2,932,400,325']].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
}
const hasVoxelPlane=axis=>axis==='native'||axis==='oblique'||axis.startsWith('pca');
function updatePlaneToggle(entry){
 const {card,view}=entry;
 const available=hasVoxelPlane(view.cut)||(view.mode===8&&view.cut!=='none');
 card.querySelector('.native-plane-label').hidden=!available||view.sectionOnly;
 view.showPlane=available&&card.querySelector('.native-plane-show').checked;
}
function cutSetup(entry, sample=true){
 const {card,view,input}=entry,axis=card.querySelector('.native-cut').value;
 const native=axis==='native',custom=axis==='oblique',principal=axis.startsWith('pca');
 if(custom){
  view.userFrame=obliqueFrame(pca,Number(bearing.value),Number(tilt.value));
  engine.setObliqueFrame(view.userFrame);
 }
 const frame=custom?view.userFrame:principal?pca.axes[Number(axis.slice(3))-1]:null;
 view.cut=axis;
 if(entry.key==='internal'){
  obliqueTools.hidden=!custom;
  updatePresentation(entry);
 }
 updatePlaneToggle(entry);
 card.querySelector('.native-pca-sampling-label').hidden=!(principal||custom);
 input.min=native?0:frame?frame.offset_range_mm[0]:-state.size*(axis==='y'?.13:axis==='x'?.42:.5);
 input.max=native?2885:frame?frame.offset_range_mm[1]:-Number(input.min);
 input.step=native?1:'any';
 input.disabled=axis==='none';
 if(entry.sweepInput){
  for(const property of ['min','max','step'])entry.sweepInput[property]=input[property];
  updateCavityPlayback();
 }
 if(axis==='none')setSweep(entry,false);
 entry.lastSweepTime=null;
 entry.sweepPosition=null;
 positionCut(entry,native?1443:principal?frame.maximum_area_offset_mm:0,Boolean(entry.sweeping));
 if(view.sectionOnly)engine.alignSection(view);
 if(sample&&!entry.sweeping)requestCut(entry);
}
function setExteriorSection(entry,active){
 const {card,view,input,sampling}=entry;
 const cut=card.querySelector('.native-cut');
 if(active){
  if(entry.exteriorCut)return;
  entry.exteriorCut={
   axis:cut.value,position:view.cutValue,sampling:sampling.value,
   camera:view.camera.position.clone(),up:view.camera.up.clone(),
   target:view.controls.target.clone(),zoom:view.camera.zoom
  };
  view.sectionOnly=true;
  view.exteriorSection=true;
  view.controls.enableRotate=false;
  for(const option of cut.options)option.disabled=!hasVoxelPlane(option.value);
  if(!hasVoxelPlane(cut.value))cut.value='native';
  sampling.value='.018';
  sampling.disabled=true;
  card.querySelector('.native-cut-tools').open=true;
  cutSetup(entry,false);
  if(cut.value===entry.exteriorCut.axis)positionCut(entry,entry.exteriorCut.position,false);
  requestCut(entry);
 }else if(entry.exteriorCut){
  const previous=entry.exteriorCut;
  entry.exteriorCut=null;
  for(const option of cut.options)option.disabled=false;
  cut.value=previous.axis;
  sampling.value=previous.sampling;
  sampling.disabled=false;
  cutSetup(entry,false);
  if(!input.disabled)positionCut(entry,previous.position,false);
  view.camera.position.copy(previous.camera);
  view.camera.up.copy(previous.up);
  view.controls.target.copy(previous.target);
  view.camera.zoom=previous.zoom;
  view.controls.update();
  view.sectionOnly=false;
  view.exteriorSection=false;
  view.controls.enableRotate=true;
  engine.fit(view);
  updatePlaneToggle(entry);
  requestCut(entry);
 }
}
function cutKey(entry){
 const {view,sampling}=entry;
 if(!hasVoxelPlane(view.cut))return null;
 return [view.cut,view.cut==='oblique'?view.userFrame.normal.join(','):'',view.cutValue,view.cut==='native'?.018:Number(sampling.value),view.peakRule].join(':');
}
function cancelCutRequest(entry){
 if(!entry.pendingMask)return;
 entry.pendingMask=null;
 const {view}=entry;
 view.maskTicket++;
 engine.worker?.postMessage({type:'cancel-section',target:view.element.id});
}
function setCutMotion(entry,moving){
 const {view}=entry;
 if(view.cutMoving===moving)return;
 view.cutMoving=moving;
 if(moving){
  clearTimeout(entry.cutTimer);
  cancelCutRequest(entry);
  entry.readout.textContent=view.sectionOnly&&view.cavityAtlasMode
   ?'Live 18 µm cavity layer. Pause for the full-resolution CT background.'
   :view.exteriorSection&&!engine.uniforms.uVolumeReady.value
    ?'Release the control to sample the selected 18 µm plane.'
   :(view.sectionOnly||view.mode===8&&view.showPlane)&&view.cut!=='none'
    ?'Live 144 µm sweep. Pause for the original 18 µm mask and neutral contours.'
    :'Live cut. Pause to show the selected native voxel plane.';
 }
 engine.dirty=true;
}
function positionCut(entry,position,moving){
 const {input,view,valueLabel}=entry;
 const bounded=Math.max(Number(input.min),Math.min(Number(input.max),position));
 const value=view.cut==='native'?Math.round(bounded):bounded;
 setCutMotion(entry,moving);
 input.value=String(value);
 view.cutValue=value;
 const end=view.flip===-1?Number(input.min):Number(input.max);
 const span=Number(input.max)-Number(input.min);
 view.tubeFinal=span>0&&Math.abs(value-end)<=Math.max(.000001,span*.000001);
 view.tubeSlabMm=view.cut==='native'?.009:Number(entry.sampling.value)/2;
 view.sectionKey=cutKey(entry);
 if(entry.pendingMask!==view.sectionKey)cancelCutRequest(entry);
 valueLabel.textContent=view.cut==='native'? 'Native grid '+value:
  (view.cut.startsWith('pca')||view.cut==='oblique')?value.toFixed(3)+' mm · source frame':value.toFixed(2)+' mm';
 if(entry.sweepInput){
  entry.sweepInput.value=String(value);
  entry.sweepInput.setAttribute('aria-valuetext',valueLabel.textContent);
 }
 engine.dirty=true;
}
function canSampleCut(view){
 return Boolean(engine?.worker&&!engine.failed&&!engine.lost&&
  (engine.ready||(engine.preview&&view.sectionOnly)));
}
function requestCut(entry){
 const {view,sampling,readout}=entry;
 clearTimeout(entry.cutTimer);
 if(view.cutMoving||!canSampleCut(view)||document.hidden)return;
 if(!view.sectionKey){
  if(view.cut==='none')readout.textContent='Choose an axis to move through the native cavity walls.';
  else if(view.mode===8&&view.showPlane)readout.textContent='Contours on the 144 µm CT preview. Choose a PCA or native axis for an exact sampled plane.';
  else readout.textContent='Clipped native cavity walls. Choose a PCA or native axis to sample a voxel plane.';
  return;
 }
 if(view.maskKey===view.sectionKey&&view.maskTexture){
  readout.textContent=entry.maskText;
  return;
 }
 if(entry.pendingMask===view.sectionKey)return;
 cancelCutRequest(entry);
 entry.pendingMask=view.sectionKey;
 readout.textContent='Sampling the selected position from the original CT mask…';
 if(view.cut==='native')engine.requestMask(view.cutValue,view);
 else engine.requestSection(view.cut==='oblique'?'oblique':Number(view.cut.slice(3)),view.cutValue,Number(sampling.value),view,view.userFrame);
}
function changeCut(entry){
 positionCut(entry,Number(entry.input.value),Boolean(entry.sweeping||entry.manualCut));
 requestCut(entry);
}
function beginManualCut(entry){
 entry.manualCut=true;
 entry.dragPosition=entry.view.cutValue;
 setCutMotion(entry,true);
}
function endManualCut(entry){
 if(!entry.manualCut)return;
 entry.manualCut=false;
 entry.lastSweepTime=null;
 setCutMotion(entry,Boolean(entry.sweeping));
 requestCut(entry);
}
function setSweep(entry,playing){
 if(!entry.playButton||Boolean(entry.sweeping)===playing)return;
 entry.sweeping=playing;
 entry.lastSweepTime=null;
 updateCavityPlayback();
 setCutMotion(entry,playing||Boolean(entry.manualCut));
 if(!playing)requestCut(entry);
}
function sweepFrame(now){
 const entry=viewList.find(v=>v.sweeping&&!v.manualCut);
 if(!entry)return;
 const {input,view}=entry;
 const stage=view.element.getBoundingClientRect();
 if(document.hidden||stage.bottom<=0||stage.top>=innerHeight){
  setSweep(entry,false);
  return;
 }
 const previous=entry.lastSweepTime??now;
 if(now-previous<(view.sectionOnly?33:engine.constrained?167:83)){
  entry.lastSweepTime=previous;
  return;
 }
 entry.lastSweepTime=now;
 const min=Number(input.min),max=Number(input.max),span=max-min;
 if(span<=0)return;
 const delta=Math.min(.25,(now-previous)/1000)*Number(entry.speed.value)*span/12;
 const direction=entry.direction.value;
 const at=entry.sweepPosition??view.cutValue;
 let next;
 if(direction==='bounce'){
  const phase=entry.bounceBack?2*span-(at-min):at-min;
  const advanced=(phase+delta)%(2*span);
  entry.bounceBack=advanced>=span;
  next=min+(entry.bounceBack?2*span-advanced:advanced);
 }else{
  const advanced=at+(direction==='reverse'?-delta:delta);
  next=Math.max(min,Math.min(max,advanced));
 }
 positionCut(entry,next,true);
 entry.sweepPosition=next;
 if(direction!=='bounce'&&(next===min||next===max))setSweep(entry,false);
}
function linkPlane(d){
 const entry=viewList.find(e=>e.key==='internal');
 const {card,view}=entry;
 const native=d.axis==='native';
 setSweep(entry,false);
 cancelCutRequest(entry);
 view.cut=native?'native':'pca'+d.axis;
 card.querySelector('.native-cut').value=view.cut;
 entry.sampling.value=d.sampling_mm.toFixed(3).replace(/^0/,'');
 view.showPlane=true;
 card.querySelector('.native-plane-show').checked=true;
 // Set up the input before applying the panel's sampled position.
 cutSetup(entry,false);
 positionCut(entry,native?d.z:d.offset_mm,false);
 view.maskTicket=(view.maskTicket||0)+1;
 engine.setMask({...d,target:view.element.id,request_id:view.maskTicket});
}
function changeSize(size,paper2x=false){
 if(!engine||size===state.size&&state.paper2x===paper2x)return;
 state.size=size;
 state.paper2x=paper2x;
 engine.setSize(size,paper2x);
 const exterior=viewList.find(entry=>entry.key==='exterior');
 if(specimenField(size))for(const entry of viewList){
  if(entry.view.mode!==stressMode)continue;
  entry.view.mode=archiveMode;
  entry.card.querySelector('.native-appearance').value=String(archiveMode);
 }
 if(exterior&&[archiveMode,stressMode].includes(exterior.view.mode)){
  const mode=specimenField(size)?archiveMode:stressMode;
  exterior.view.mode=mode;
  exterior.card.querySelector('.native-appearance').value=String(mode);
 }
 qa('[data-native-size]').forEach(button=>button.setAttribute('aria-pressed',String(selectedSize(button.dataset.nativeSize)===size&&(button.dataset.nativeSize==='paper100')===paper2x)));
 posters();legends();rootControls();updateDomain();
 for(const entry of viewList){
  if(['x','y','z'].includes(entry.view.cut))cutSetup(entry);
 }
 engine.dirty=true;
}

const cavityStage=q('#native-internal-viewport');
const liveToolbar=q('#nativeInternalMount .native-cavity-transport');
const liveCut=liveToolbar.querySelector('.native-live-cut');
const cavityScrub=liveToolbar.querySelector('.native-cavity-range');
const presentation=liveToolbar.querySelector('.native-cut-presentation');
const cavityDisplay=liveToolbar.querySelector('.native-cavity-display');
const recordButton=liveToolbar.querySelector('.native-cut-record');
const obliqueTools=q('#nativeInternalMount .native-oblique-controls');
const bearing=obliqueTools.querySelector('.native-cut-bearing');
const tilt=obliqueTools.querySelector('.native-cut-tilt');
const recorder=createCutRecorder(liveToolbar.querySelector('.native-record-status'),liveToolbar.querySelector('.native-live-export'));
function updatePresentation(entry){
 const {view}=entry;
 view.sectionOnly=presentation.value==='section'&&hasVoxelPlane(view.cut);
 view.controls.enableRotate=!view.sectionOnly;
 updatePlaneToggle(entry);
 view.element.dataset.nativePresentation=view.sectionOnly?'section':'walls';
 if(!view.sectionOnly)recorder.end();
 if(view.sectionOnly)engine.alignSection(view);
}
function updateCavityPlayback(){
 const entry=viewList.find(view=>view.key==='internal');
 const live=Boolean(entry&&!entry.view.static&&canSampleCut(entry.view));
 const moving=Boolean(live&&entry?.sweeping);
 liveCut.hidden=!live;
 liveCut.disabled=!live||entry?.view.cut==='none';
 liveCut.textContent=moving?'Pause live sweep':'Play live sweep';
 liveCut.setAttribute('aria-pressed',String(moving));
 cavityScrub.hidden=!live;
 cavityScrub.disabled=liveCut.disabled;
 recordButton.disabled=!live||!entry?.view.sectionOnly||entry?.view.microtubesOnly;
 recordButton.textContent=recorder.recording?'Stop recording':'Record this view';
}
presentation.onchange=()=>{
 const entry=viewList.find(e=>e.key==='internal');
 if(!entry)return;
 if(entry.view.cavityAtlasMode){
  const section=presentation.value==='section';
  entry.setCavityAtlas(entry.view.cavityAtlasMode,{section}).then(opened=>{
   if(opened&&!section)engine.camera(entry.view,state.pose);
  });
 }else{
  updatePresentation(entry);
  if(entry.view.sectionOnly)requestCut(entry);
  else engine.camera(entry.view,state.pose);
 }
 updateCavityPlayback();
 sourceState();
};
recordButton.onclick=()=>{
 const entry=viewList.find(e=>e.key==='internal');
 if(!entry||recordButton.disabled)return;
 if(recorder.recording)recorder.end();
 else recorder.begin(engine,entry.view);
 updateCavityPlayback();
};
for(const angle of[bearing,tilt]){
 angle.oninput=()=>{
  angle.nextElementSibling.value=angle.value+'°';
  const entry=viewList.find(e=>e.key==='internal');
  if(!entry||entry.view.cut!=='oblique')return;
  const old=entry.view.cutValue;
  cutSetup(entry,false);
  clearTimeout(entry.angleTimer);
  positionCut(entry,old,true);
  entry.angleTimer=setTimeout(()=>{if(!entry.sweeping){setCutMotion(entry,false);requestCut(entry);}},160);
 };
}
liveCut.onclick=()=>{
 const entry=viewList.find(view=>view.key==='internal');
 if(!entry||liveCut.disabled)return;
 const {view,input}=entry;
 if(!entry.sweeping){
  const reverse=entry.direction.value==='reverse';
  const terminal=Number(reverse?input.min:input.max);
  if(entry.direction.value!=='bounce'&&Math.abs(view.cutValue-terminal)<.000001)
   positionCut(entry,Number(reverse?input.max:input.min),true);
 }
 entry.sweepPosition=view.cutValue;
 setSweep(entry,!entry.sweeping);
};
 document.addEventListener('toggle',event=>{
  const fold=event.target;
  if(fold.tagName!=='DETAILS'||fold.open)return;
  for(const entry of viewList)if(entry.sweeping&&fold.contains(entry.card))setSweep(entry,false);
  if(fold.contains(cavityStage))cavityMovie?.pause();
 },true);
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return;
  for(const entry of viewList)if(entry.sweeping)setSweep(entry,false);
  cavityMovie?.pause();
  recorder.end();
  slicePanels?.stop();
 });
function graphicsUI(status){
 const ready=status==='ready',busy=status==='loading',button=q('#nativeFull3D');
 const movable=Boolean(engine.preview||ready)&&!engine.failed;
 const unavailable=status==='unavailable'||Boolean(engine.fullUnavailable);
 q('.native-cache-panel').dataset.graphicsState=status;
 button.disabled=unavailable||ready;
 button.textContent=ready?'Complete 3D loaded':busy?'Stop complete mesh loading':status==='error'?'Retry 3D after reload':unavailable?'Complete mesh unavailable':'Load complete 3D';

 cavityStage.dataset.geometryLoading=String(busy);
 q('#nativeLoadProgress').hidden=!busy&&!ready;
 qa('[data-native-size],[data-domain-size]').forEach(b=>b.disabled=busy);
 const controls='.native-part,.native-root,.native-transition,.native-curvature,.native-gap,.native-spin,.native-reset,.native-ruler-lock,.native-figure-photo,.native-paper-colours,.native-part-colour,.native-zoom,.native-photo,[data-native-nav]';
 qa(controls).forEach(el=>el.disabled=!movable);
 qa('.native-mesh').forEach(el=>el.disabled=!ready);
 for(const {card,key,view} of viewList){
  const appearance=card.querySelector('.native-appearance');
  const atlasAvailable=key==='internal'&&movable&&Boolean(engine.worker);
  const exteriorPreview=key==='exterior'&&movable;
  appearance.disabled=!movable||view.requiresFullSurface&&!ready;
  for(const item of appearance.options){
   const mode=Number(item.value);
   if(item.value in atlasModes)item.disabled=!atlasAvailable;
   else if(exteriorPreview)item.disabled=ctTextureModes.has(mode)&&engine.sectionVolumeUnavailable===true;
   else item.disabled=mode===11?!ready:!(ready||mode===view.mode||atlasAvailable||mode===13&&movable);
  }
 }
 // A tube request may be queued before the preview or the full mesh is ready.
 for(const item of qa('.native-tube-tools input,.native-tube-tools button'))item.disabled=Boolean(engine.failed||engine.unavailable||engine.lost);
 for(const entry of viewList){
  if(canSampleCut(entry.view))requestCut(entry);
  else if(entry.sweeping)setSweep(entry,false);
 }
 updateCavityPlayback();
 sourceState();
 if(status==='waiting')note(engine.recovering
  ?'The previous full-mesh attempt was interrupted. Select Load complete 3D to retry with the verified cache.'
  :previewOnly?'Using the light 3D preview. Select Load complete 3D to start the full mesh.'
  :deferExterior?'All 74,293,846 original triangles load when the exterior viewer comes into view.'
  :'Preparing to load the complete native mesh…');
 if(status==='preview-loading')note('Loading the light 3D model…');
}
function selectPart(value){
 state.part=value;
 rootControls();
}
function setRulerLock(locked){
 state.rulerFixed=locked;
 engine.rulerFixed=locked;
 q('#nativeRulerFixed').checked=locked;
 q('.native-ruler-adjust').hidden=locked;
 qa('.native-ruler-lock').forEach(button=>{
  button.textContent=locked?'Move ruler':'Lock ruler';
  button.setAttribute('aria-pressed',String(!locked));
 });
}

function installCavityAtlas(entry){
 const panel=q('#native-cavity-atlas-tools');
 const mode=q('#nativeCavityAtlasMode');
 const button=q('#nativeCavityAtlasOpen');
 const through=q('#nativeCavityAtlasThrough');
 const originalMarks=q('#nativeCavityAtlasSourceMarks');
 const appearance=entry.card.querySelector('.native-appearance');
 const cutSelect=entry.card.querySelector('.native-cut');
 const key=panel.querySelector('.native-cavity-atlas-key');
 const status=panel.querySelector('.native-cavity-atlas-status:not([data-native-ruler-note])');
 const view=entry.view;
 let active=false,pending=false,savedCut=null;
 function showKey(record,choice){
  const item=record?.legends?.[choice];
  key.replaceChildren();
  if (!item) {key.hidden=true;return;}
  if(item.categories){
   const list=document.createElement('ul');
   for(const category of item.categories){
    const li=document.createElement('li'),chip=document.createElement('b');
    chip.style.setProperty('--chip',category.color);
    li.append(chip,category.label);
    list.append(li);
   }
   key.append(list);
  }else{
   const bar=document.createElement('i'),ticks=document.createElement('div');
   bar.style.background=`linear-gradient(90deg,${item.colors.join(',')})`;
   for(const label of item.ticks){
    const tick=document.createElement('span');tick.textContent=label;ticks.append(tick);
   }
   key.append(bar,ticks);
  }
  key.hidden=false;
 }
 let previousAppearance;
 async function apply(choice,{section=view.sectionOnly,axis,offset}={}){
  if(pending)return false;
  if(choice!=='off'&&(!engine.worker||engine.unavailable||engine.failed||engine.lost)){
   status.textContent='This device can use the 2D cavity atlas and native CT movies.';
   return false;
  }
  pending=true;
  mode.disabled=button.disabled=appearance.disabled=true;
  try{
   if(choice==='off'){
    await engine.setCavityAtlas(view,'off');
    active=false;
    if(previousAppearance!==undefined){
     view.mode=previousAppearance;
     appearance.value=String(previousAppearance);
     previousAppearance=undefined;
    }
    if(savedCut&&cutSelect.value==='none'){
     cutSelect.value=savedCut.axis;
     cutSetup(entry,false);
     positionCut(entry,savedCut.value,false);
     requestCut(entry);
    }
    savedCut=null;

    status.textContent='';
    key.hidden=true;
    return true;
   }
   const starting=!active;
   status.textContent='Preparing calibrated native cavity layers…';
   const result=await engine.setCavityAtlas(view,choice);
   if(!result)throw Error('The native cavity data could not be prepared.');
   if(starting){
    view.static=false;
    view.fallback(false);
    engine.navigation('rotate');
    qa('[data-native-nav]').forEach(nav=>nav.setAttribute('aria-pressed',String(nav.dataset.nativeNav==='rotate')));
    entry.card.querySelector('.native-photo').setAttribute('aria-pressed','false');
   }
   active=true;
   mode.value=choice;
   presentation.value=section?'section':'walls';
   if(section){
    setSweep(entry,false);
    previousAppearance??=view.mode;
    view.mode=8;
    appearance.value=Object.keys(atlasModes).find(item=>atlasModes[item]===choice);
    const newAxis=axis??(hasVoxelPlane(cutSelect.value)?cutSelect.value:'pca3');
    const keepPosition=newAxis===cutSelect.value?view.cutValue:undefined;
    cutSelect.value=newAxis;
    entry.sampling.value='.018';
    engine.loadSectionVolume();
    entry.card.querySelector('.native-cut-tools').open=true;
    cutSetup(entry,false);
    if(Number.isFinite(offset??keepPosition))positionCut(entry,offset??keepPosition,false);
    engine.alignSection(view);
    requestCut(entry);
   }else{
    if(previousAppearance!==undefined){
     view.mode=previousAppearance;
     previousAppearance=undefined;
    }
    appearance.value=String(view.mode);
    if(starting&&through.checked&&cutSelect.value!=='none'){
     savedCut={axis:cutSelect.value,value:view.cutValue};
     setSweep(entry,false);
     cutSelect.value='none';
     cutSetup(entry,false);
    }
    updatePresentation(entry);
   }
   view.cavityAtlasThrough=through.checked;
   showKey(result,choice);
   const samples=`${count(result.count??3760962)} closed-void voxel samples across ${count(result.components)} six-connected components.`;
   status.textContent=samples+(section
    ?' Each layer uses the same metric and palette as the 3D atlas. Play or drag to inspect the scan.'
    :' Rotate to inspect, or select an appearance by layer for an 18 µm section.');
   return true;
  }catch(error){
   if(!active){savedCut=null;}
   status.textContent='The native cavity layer could not load. Try again or use the fixed-axis movies.';
   return false;
  }finally{
   pending=false;
   q('#nativeLapis').setAttribute('aria-pressed',String(view.mode===13&&!active));
   mode.disabled=button.disabled=appearance.disabled=false;
   button.textContent=active?'Hide atlas':'Show in 3D';
   button.setAttribute('aria-pressed',String(active));
   through.closest('label').hidden=!active||view.sectionOnly;
   originalMarks.closest('label').hidden=!active||view.sectionOnly||!through.checked;
   for(const item of cutSelect.options)item.disabled=active&&view.sectionOnly&&!hasVoxelPlane(item.value);
   entry.sampling.disabled=active&&view.sectionOnly;
   updateCavityPlayback();
   sourceState();
   engine.dirty=true;
  }
 }
 entry.setCavityAtlas=apply;
 button.addEventListener('click',()=>apply(active?'off':mode.value,{section:false}));
 mode.addEventListener('change',()=>{if(active)apply(mode.value);});
 through.addEventListener('change',()=>{
  view.cavityAtlasThrough=through.checked;
  originalMarks.closest('label').hidden=!through.checked;
  engine.dirty=true;
 });
 originalMarks.addEventListener('change',()=>{
  view.cavityAtlasSourceMarks=originalMarks.checked;
  engine.dirty=true;
 });
 panel.addEventListener('native-cavity-atlas-select',event=>{
  if(['volume','shape','depth'].includes(event.detail))mode.value=event.detail;
  for(let node=panel.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
  panel.scrollIntoView({block:'start'});
  button.focus({preventScroll:true});
  apply(mode.value,{section:false});
 });
}

function activateUI(){
 qa('[data-native-size]').forEach(b=>b.onclick=()=>{
  const key=b.dataset.nativeSize;
  changeSize(selectedSize(key),key==='paper100');
  if(key==='paper100'||key==='100'){
   const control=q('#nativeExteriorMount .native-appearance');
   if(control.value!=='0'){control.value='0';control.dispatchEvent(new Event('change'));}
  }
 });
 qa('[data-domain-size]').forEach(b=>b.onclick=()=>changeSize(Number(b.dataset.domainSize)));
 q('#nativeSync').onchange=e=>{state.sync=e.target.checked;engine.sync=state.sync;if(state.sync)engine.synchronize(viewList[0].view);};
 q('#nativeRulerFixed').onchange=e=>setRulerLock(e.target.checked);
 qa('.native-ruler-lock').forEach(button=>button.onclick=()=>setRulerLock(!state.rulerFixed));
 q('#nativeWoodRuler').onchange=e=>engine.setWood(e.target.checked);
 q('#nativeMeasuredSurface').onchange=e=>{engine.uniforms.uRefineSurface.value=e.target.checked?0:1;engine.dirty=true;};q('#nativeResolution').onchange=e=>{engine.quality=e.target.value;engine.resize();};
 for(const axis of['X','Z'])q('#nativeRuler'+axis).oninput=e=>{engine.rulerOffset[axis.toLowerCase()]=Number(e.target.value);engine.dirty=true;};
 q('#nativeRulerReset').onclick=()=>{engine.rulerOffset={x:0,z:0};q('#nativeRulerX').value=q('#nativeRulerZ').value=0;engine.dirty=true;};
 q('#nativePrepareCache').disabled=!engine.worker;
 q('#nativePrepareCache').onclick=()=>{
  q('#nativeCacheStatus').textContent='Checking verified local files and requesting missing cache bundles…';
  engine.prepareCache();
  navigator.storage?.persist?.().then(kept=>{
   const status=q('#nativeStorageStatus');
   if(!status.textContent)status.textContent=kept?'Persistent storage granted.':'Local cache retention follows browser storage limits.';
  }).catch(()=>{});
 };
 q('#nativeFull3D').onclick=()=>{
  const url=new URL(location.href);
  if(engine.fullLoading&&!engine.failed){
   url.searchParams.set('mesh','preview');
   history.replaceState(history.state,'',url);
   engine.returnToStatic();
  }else{
   url.searchParams.delete('mesh');
   history.replaceState(history.state,'',url);
   engine.loadFull3D();
  }
 };
 const tubes=q('#nativeMicrotubes'),tubesOnly=q('#nativeMicrotubesOnly'),ghost=q('#nativeTubeGhost'),tubeStatus=q('#nativeMicrotubeStatus');
 const internal=viewList.find(entry=>entry.key==='internal');
 installCavityAtlas(internal);
 const lapis=q('#nativeLapis'),stars=q('#nativeStarlight'),trail=q('#nativeTrail');
 const appearance=internal.card.querySelector('.native-appearance');
 let selectedBeforeLapis='7',tubeRequest=0,priorTubeSettings;
 lapis.onclick=()=>{
  if(appearance.value==='13')appearance.value=selectedBeforeLapis;
  else{selectedBeforeLapis=appearance.value;appearance.value='13';}
  appearance.dispatchEvent(new Event('change'));
 };
 const updateTubes=async event=>{
  const ticket=++tubeRequest;
  // The three CT switches are independent. Hiding the last visible layer
  // restores the surface. Asking for isolation alone reveals the full graph.
  if(event?.target===trail&&trail.checked)stars.checked=true;
  if(event?.target===stars&&!stars.checked)trail.checked=false;
  if(!tubes.checked&&!ghost.checked){
   if((event?.target===tubesOnly&&tubesOnly.checked)||stars.checked&&[stars,trail].includes(event?.target))ghost.checked=true;
   else tubesOnly.checked=trail.checked=stars.checked=false;
  }
  const visible=tubes.checked||ghost.checked;
  if(event&&visible&&internal.view.mode!==13&&!engine.failed&&!engine.lost)engine.loadSectionVolume();
  Object.assign(internal.view,{tubeSlice:tubes.checked,tubeGhost:ghost.checked,microtubesOnly:tubesOnly.checked,glint:stars.checked,glintTrail:trail.checked});
  if(visible&&(!engine.preview&&!engine.ready&&!engine.fullLoading))engine.loadPreview();
  engine.dirty=true;
  updateCavityPlayback();
  tubeStatus.textContent=visible?'Loading CT microtube traces…':'Traces hidden. Choose a cut or a full network preview.';
  try{
   const record=await engine.setMicrotubes(internal.view,visible);
   if(ticket!==tubeRequest)return;
   if(visible&&record){
    internal.view.static=false;
    if(!engine.failed&&!engine.lost)internal.view.fallback(false);
    internal.card.querySelector('.native-photo').setAttribute('aria-pressed','false');
    const {traces_displayed}=record.survey;
    tubeStatus.textContent=count(traces_displayed)+' registered CT paths · 36 µm minimum tube diameter in the display. Grey centrelines and gold intersection markers stay legible at screen scale. '+(ghost.checked?'Grey shows the whole network. ':'')+(tubes.checked?'Gold marks this cut. An uncut view shows all paths.':'');
   }
   updateCavityPlayback();sourceState();
   return record;
  }catch(error){
   if(ticket!==tubeRequest)return;
   tubes.checked=tubesOnly.checked=ghost.checked=stars.checked=trail.checked=false;
   Object.assign(internal.view,{tubeSlice:false,tubeGhost:false,microtubesOnly:false,glint:false,glintTrail:false});
   await engine.setMicrotubes(internal.view,false);
   tubeStatus.textContent='Tube catalogue unavailable. Select a trace option to retry. '+error.message;
   updateCavityPlayback();sourceState();
   return null;
  }
 };
 for(const control of [tubes,tubesOnly,ghost,stars,trail])control.onchange=updateTubes;
 restoreTubes=()=>updateTubes();
 if(engine.preview||engine.ready)restoreTubes();

 for(const entry of viewList){const{card,view}=entry;
  card.querySelector('.native-appearance').onchange=async e=>{
   const selected=specimenField(state.size)&&Number(e.target.value)===stressMode?String(archiveMode):e.target.value;
   if(selected in atlasModes){
    if(!await entry.setCavityAtlas(atlasModes[selected],{section:true}))e.target.value=String(view.mode);
    return;
   }
   if(view.cavityAtlasMode&&entry.setCavityAtlas)await entry.setCavityAtlas('off');
   e.target.value=selected;
   view.mode=Number(e.target.value);
   view.appearancePending=false;
   view.appearanceFailed=false;
   if(entry.key==='exterior'){
    setExteriorSection(entry,exteriorSectionModes.has(view.mode));
    if(ctTextureModes.has(view.mode))engine.loadSectionVolume();
   }else if(view.mode===13)engine.loadSectionVolume();
   if(entry.key==='internal'){
    lapis.setAttribute('aria-pressed',String(view.mode===13));
    if(view.mode===13){priorTubeSettings??=[stars.checked,trail.checked,ghost.checked];stars.checked=true;ghost.checked=true;updateTubes();}
    else if(priorTubeSettings){[stars.checked,trail.checked,ghost.checked]=priorTubeSettings;priorTubeSettings=null;updateTubes();}
   }
   posters();
   updatePlaneToggle(entry);
   view.static=false;
   view.fallback(false);
   if(entry.key==='internal')updateCavityPlayback();
   const photo=card.querySelector('.native-photo');
   photo.setAttribute('aria-pressed','false');
   photo.disabled=view.mode===11;
   if(view.mode===fossilMode)void prepareFossilColour(view);
   if(view.mode===11){
    if(entry.key==='exterior')void prepareExteriorPhoto(view);
    else{
     view.archivedPhotoError=null;
     if(entry.key==='internal')loadFossilArchive().catch(error=>console.info(error.message));
     loadOriginalPhoto(view);
    }
   }
   if(view.mode===6&&entry.key!=='exterior'){
    card.querySelector('.native-cut-tools').open=true;
    card.querySelector('.native-cut').value='pca3';
    entry.sampling.value='.018';
    cutSetup(entry);
    engine.camera(view,'front');
   }
   legends();
   sourceState();
   engine.dirty=true;
  };
  card.querySelector('.native-mesh').onchange=e=>{view.mesh=e.target.value;sourceState();engine.dirty=true;};
  card.querySelectorAll('.native-zoom').forEach(b=>b.onclick=()=>engine.zoom(view,Number(b.dataset.zoom)));
  const figurePhotoButton=card.querySelector('.native-figure-photo');
  if(figurePhotoButton)figurePhotoButton.onclick=()=>{
   const appearance=card.querySelector('.native-appearance');
   appearance.value='9';
   appearance.dispatchEvent(new Event('change'));
   card.querySelector('[data-native-pose="front"]').click();
  };
  card.querySelectorAll('[data-native-pose]').forEach(b=>b.onclick=()=>{state.pose=b.dataset.nativePose;engine.camera(view,state.pose);if(engine.sync){qa('[data-native-pose]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.nativePose===state.pose)));}else card.querySelectorAll('[data-native-pose]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));posters();});
  card.querySelectorAll('[data-native-nav]').forEach(b=>b.onclick=()=>{engine.navigation(b.dataset.nativeNav);qa('[data-native-nav]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.nativeNav===b.dataset.nativeNav)));});
  card.querySelector('.native-part').onchange=e=>selectPart(e.target.value);card.querySelector('.native-root').oninput=e=>{state.root=Number(e.target.value);rootControls();};card.querySelector('.native-transition').oninput=e=>{state.transition=Number(e.target.value);rootControls();};card.querySelector('.native-curvature').oninput=e=>{state.curvature=Number(e.target.value);rootControls();};card.querySelector('.native-gap').oninput=e=>{state.gap=Number(e.target.value);rootControls();};
  card.querySelector('.native-peak-rule').onchange=e=>{view.peakRule=e.target.value;changeCut(entry);};card.querySelector('.native-contours').onchange=e=>{view.contours=e.target.checked;engine.dirty=true;};card.querySelector('.native-paper-colours').onclick=()=>{
   const appearance=card.querySelector('.native-appearance');
   appearance.value=String(specimenField(state.size)||state.size===50?archiveMode:stressMode);
   appearance.dispatchEvent(new Event('change'));
  };card.querySelector('.native-pca-sampling').onchange=()=>changeCut(entry);card.querySelector('.native-part-colour').onclick=()=>selectPart('split');card.querySelector('.native-cut').onchange=()=>{entry.sweepPosition=null;cutSetup(entry);};
  const bindCutInput=input=>{
   input.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    beginManualCut(entry);
    const end=event=>{
     if(event.pointerId!==e.pointerId)return;
     window.removeEventListener('pointerup',end,true);
     window.removeEventListener('pointercancel',end,true);
     endManualCut(entry);
    };
    window.addEventListener('pointerup',end,true);
    window.addEventListener('pointercancel',end,true);
   });
   input.oninput=()=>{
    positionCut(entry,Number(input.value),true);
    entry.sweepPosition=view.cutValue;
    if(!entry.manualCut&&!entry.sweeping){
     clearTimeout(entry.cutTimer);
     entry.cutTimer=setTimeout(()=>{setCutMotion(entry,false);requestCut(entry);},150);
    }
   };
  };
  bindCutInput(entry.input);
  if(entry.playButton){
   bindCutInput(entry.sweepInput);
   entry.direction.onchange=()=>{entry.bounceBack=false;};
   entry.speed.oninput=()=>syncSpeedLabel(entry.speed);
  }
  card.querySelector('.native-cut-flip').onchange=e=>{view.flip=e.target.checked?-1:1;positionCut(entry,view.cutValue,view.cutMoving);};card.querySelector('.native-plane-show').onchange=e=>{view.showPlane=e.target.checked;engine.dirty=true;};card.querySelector('.native-mask-first').onchange=e=>{view.maskBefore=e.target.checked;engine.dirty=true;};
  card.querySelector('.native-spin').onclick=()=>{
   engine.playing=!(engine.playing&&(engine.sync||engine.playingView===view));
   engine.playingView=view;
   for(const entry of viewList){
    const button=entry.card.querySelector('.native-spin');
    const playing=engine.playing&&(engine.sync||engine.playingView===entry.view);
    button.textContent=playing?'Pause rotation':'Play rotation';
    button.setAttribute('aria-pressed',String(playing));
   }
  };
  card.querySelector('.native-focus').onclick=()=>{for(let p=view.element.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;view.element.scrollIntoView({behavior:'instant',block:'center'});engine.dirty=true;};card.querySelector('.native-reset').onclick=()=>engine.camera(view,state.pose);card.querySelector('.native-photo').onclick=e=>{view.static=!view.static;view.fallback(view.static);e.currentTarget.setAttribute('aria-pressed',String(view.static));if(view.static)setSweep(entry,false);else if(entry.key==='internal')updateCavityPlayback();sourceState();engine.dirty=true;};
 }
 q('#downloadNativeJob').onclick=()=>{const job={size_mm:state.size,domain:q('#domainMode').value,source_faces:74293846,source_vertices:37951699,selected_material_voxels:967429317,retained_closed_void_components:803442,retained_closed_voids_basis:"oriented native triangle surface; open channels excluded",closed_void_fraction_outer_envelope:0.002285,completed_native_tetrahedra:0,status:'deferred by user',native_mask_unchanged_by_display_filters:true};const url=URL.createObjectURL(new Blob([JSON.stringify(job,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='native-domain-'+state.size+'mm.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};q('#domainMode').onchange=updateDomain;
}
function sourceState(){
 for(const{card,key,view}of viewList){
  const el=card.querySelector('.native-view-count');
  if(view.mode===fossilMode&&view.posterVisible){el.textContent='Figure 1 · archived appearance still';}
  else if(view.requiresFullSurface&&!engine.ready&&engine.fullLoading){el.textContent=`Loading original surface · ${count(engine.faces)} / 74,293,846 triangles`;}
  else if(view.static||(!engine.ready&&(view.requiresFullSurface||!engine.preview))||engine.failed||engine.lost){el.textContent='74,293,846 source triangles · complete static reference';}
  else if(view.microtubes&&view.microtubesOnly){el.textContent='CT microtube candidates · native surface hidden';}
  else if(view.cavityAtlasMode&&view.sectionOnly){el.textContent='Native cavity layer · 18 µm slab · shared atlas palette';}
  else if(view.cavityAtlasMode){el.textContent='Native cavity atlas · 18 µm voxel samples · '+(engine.ready?'full 74M shell resident':'3D shell preview');}
  else if(view.exteriorSection){el.textContent='Native CT section · 18 µm grid when paused';}
  else if(key==='exterior'&&ctTextureModes.has(view.mode)&&!engine.uniforms.uVolumeReady.value){
   el.textContent=engine.sectionVolumeError?'144 µm CT display source could not load. Re-select the appearance to retry.':'Loading the registered 144 µm CT display texture…';
  }
  else if(view.mode===11&&!(engine.ready&&engine.photoReady)){
   el.textContent=engine.uniforms.uFossilArchiveReady.value?'Archived photographic colours · registered 144 µm texture':
    view.archivedPhotoError?'Archived photographic colours could not load. Re-select the appearance to retry.':'Loading archived photographic colours…';
  }
  else if(engine.ready&&view.sectionOnly){el.textContent='Live native CT section · 74,293,846 source triangles resident';}
  else if(engine.ready){el.textContent=`74,293,846 original source triangles · ${view.mesh==='vertices'?'complete native mesh vertices':'complete shared 3D'}${state.part==='whole'?'':state.part==='split'?' · crown, transition and root boundaries':' · '+state.part+' visible'}`;}
  else if(engine.preview){el.textContent=`${count(engine.preview.userData.faces)}-face rotatable preview${engine.fullLoading? ` · loading ${count(engine.faces)} / 74,293,846 native faces`:''}`;}
  view.element.dataset.sharedGpu=String(Boolean(engine.ready));
 }
}
let figurePhotoRequest;
function loadFigurePhoto(){
 if(engine.uniforms.uFigurePhotoReady.value===1)return Promise.resolve();
 if(figurePhotoRequest)return figurePhotoRequest;
 const base=new URL('./assets/figure1-photo-projection/',location.href);
 figurePhotoRequest=get(new URL('manifest.json',base)).then(async record=>{
  const hash='630c3f405d60d97907f9ac7db634da54baa8567141b73aa080e16c5fbbae677e';
  if(record.atlas_sha256!==hash)throw Error('Unexpected Figure 1 photo projection source');
  const [width,height]=record.size;
  if(![width,height].every(side=>Number.isInteger(side)&&side>0&&side<=2048)||
     !Array.isArray(record.bounds)||record.bounds.length!==4||!record.bounds.every(Number.isFinite)||
     !record.bounds.slice(2).every(length=>length>0)){
   throw Error('Figure 1 photo texture registration is invalid');
  }
  const pixels=width*height;
  const buffer=await decodedBytes({url:new URL(record.file,base),sha256:hash});
  if(buffer.byteLength!==pixels*8)throw Error('Figure 1 photo texture dimensions do not match');
  const rgba=new Uint8Array(buffer,0,pixels*4),depth=new Float32Array(buffer,pixels*4,pixels);
  engine.setFigurePhoto(record.size,record.bounds,rgba,depth);
 }).catch(error=>{
  figurePhotoRequest=null;
  throw error;
 });
 return figurePhotoRequest;
}

try{
 const depthRecord='./assets/native-depth-playback/depth-pca-movies.json';
 const [catalogue,depthMovies,batch]=await Promise.all([
  get('./assets/native-interactive-publication.json?v=6'),
  get(depthRecord).catch(()=>null),
  get('./assets/native74-batch-publication.json?v=1')
 ]);
 pub=batch;
 interactive=depthMovies?{...catalogue,movies:depthMovies.movies,movie_record:depthRecord}:catalogue;
 cavityMovie=mountAxisMovies(interactive,undefined,async({axis,offset})=>{
  const entry=viewList.find(view=>view.key==='internal');
  if(!entry)return;
  const opened=await entry.setCavityAtlas('depth',{section:true,axis:'pca'+axis,offset});
  if(opened){
   for(let p=entry.card.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
   entry.view.element.scrollIntoView({block:'center'});
  }
 });
 qa('a[href="#native-pca-movies"]').forEach(link=>link.addEventListener('click',()=>{
  cavityMovie.reveal();
  cavityMovie.host.querySelector('summary').focus({preventScroll:true});
 }));
 updateCavityPlayback();
 hydrateOtherContent(pub,interactive);
 renderAnalysis(q('#batchScientificAnalysis'),pub.analysis);
 mountInlineVideoControls(document);
 const data=await Promise.all([get(interactive.geometry),get(interactive.volume),get(interactive.mask),get(interactive.preview),get(pub.ruler.mesh),get(pub.palette),get(pub.cases[50].field),get(pub.cases[100].field),get(interactive.pca),get(interactive.counts),interactive.natural?.field?get(interactive.natural.field):Promise.resolve(null),get('./assets/curved-zone-guide.json?v=4'),get('./assets/native-ct-display-bias-r23.json').catch(()=>null),get('./assets/native-tooth-ruler-r28.json').catch(()=>null),get(archiveAssets+'manifest.json')]);
 [geometry]=data;const volume=data[1],mask=data[2],preview=data[3],ruler=data[4];palette=data[5];fields={50:data[6],100:data[7]};pca=data[8];stats=data[9];const natural=data[10];
 const correction=data[12];
 if(correction?.source_sha256===volume.file.sha256){
  if(correction.stabilized_display_file){
   volume.file={...correction.stabilized_display_file,url:new URL(correction.stabilized_display_file.url,location.href).href};
  }else{
   volume.scanSliceBias=correction.offset_8bit_levels_z;
  }
 }
 if(natural)natural.chunks=natural.chunks.map(p=>({...p,url:new URL(p.url,interactive.natural.base).href}));
 const absolute=(part,base)=>({...part,url:new URL(part.url,base).href});geometry.chunks=geometry.chunks.map(p=>absolute(p,interactive.base));mask.slabs=mask.slabs.map(p=>absolute(p,interactive.base));volume.file=absolute(volume.file,interactive.base);preview.file=absolute(preview.file,interactive.base);
 archive=data[14];
 nativeSize=geometry.native_longitudinal_height_mm;
 if(!Number.isFinite(nativeSize)||nativeSize!==archive.native_longitudinal_height_mm||
    archive.geometry_source_sha256!==geometry.source_sha256||archive.preview.geometry_sha256!==preview.file.sha256||
    archive.chunks.length!==geometry.chunks.length||archive.turbo.length!==256||
    archive.chunks.some((part,i)=>part.source_first_face!==geometry.chunks[i].source_first_face||
      part.triangles!==geometry.chunks[i].triangles||part.meshlets!==geometry.chunks[i].meshlets)){
  throw Error('The von Mises field does not match this specimen mesh.');
 }
 state.size=selectedSize(defaultSize);
 archive.preview=absolute(archive.preview,location.href);
 archive.chunks=archive.chunks.map(part=>absolute(part,location.href));
 engine=new NativeEngine({geometry,volume,mask,preview,archive,ruler,rulerMeasurement:data[13],pca,natural,neckGuide:data[11].active_display_guide,extra_sources:[...interactive.extra_sources.map(part=>absolute(part,location.href)),NATIVE_TUBE_SOURCE],persistent:interactive.persistent},{
  preview:()=>{restoreTubes();graphicsUI(engine.fullLoading?'loading':'preview');note(engine.fullLoading?'Rotatable preview ready while the complete mesh loads.':engine.fullUnavailable||'Rotatable preview ready. Drag, pan, zoom or play a slow rotation.');},
  progress:d=>{q('#nativeLoadProgress').value=d.faces;sourceState();note(`Native detail preparing · ${count(d.faces)} / 74,293,846. Camera movement does not discard loaded source data.`);},
  graphicsState:graphicsUI,
  ready:()=>{
   const exterior=viewList.find(entry=>entry.key==='exterior')?.view;
   if(exterior?.mode===11&&!engine.photoReady)loadOriginalPhoto(exterior);
   sourceState();
   note('Complete 74,293,846-face geometry ready in every view. Rotate either size with the same native triangles.');
   restoreTubes();
  },
  volumeReady:sourceState,
  volumeError:sourceState,
  cache:d=>{
   const complete=d.geometryAvailable===d.geometryTotal;
   q('#nativeCacheStatus').textContent=d.supported
    ? `Shared native geometry · ${d.geometryAvailable} / ${d.geometryTotal} verified native bundles cached${complete?' · complete original geometry and both export colour fields':''}. All sources ${d.available} / ${d.total} · ${(d.bytes/1e6).toFixed(1)} MB retained.`
    : 'Persistent browser storage is unavailable. Static renders, videos and streaming 3D are still available online.';
   q('#nativeCacheStatus').dataset.sources=String(d.available);
   q('#nativeCacheStatus').dataset.geometrySources=String(d.geometryAvailable);
   q('#nativeCacheStatus').dataset.sourceFetches=String(d.stats.sourceReads);
   q('#nativeCacheStatus').dataset.cacheHits=String(d.stats.cacheHits);
   const capacity=q('#nativeStorageStatus');
   if(d.stats.storageWarning){capacity.textContent='Cache paused at the browser storage limit. Try again when space is available.';capacity.dataset.warning='true';}
   else if(capacity.dataset.warning){capacity.textContent='';delete capacity.dataset.warning;}
  },
  cacheWarning:()=>{q('#nativeStorageStatus').textContent='The local cache could not finish. Select Check / complete local cache to retry.';},
  colourComplete:()=>{viewList.forEach(e=>e.view.fallback(e.view.static));updateCavityPlayback();sourceState();note('All views share the native mesh and its resident colour fields.');},
  mask:d=>{
   if(slicePanels?.receive(d))return;
   const entry=viewList.find(e=>e.view.element.id===d.target);
   if(!entry)return;
   entry.pendingMask=null;
   const position=d.axis==='native'? `Native grid ${d.z} · scanner z = ${d.offset_mm.toFixed(3)} mm`:
    `${d.axis==='oblique'?'Custom oblique':'PCA '+d.axis} plane · offset ${d.offset_mm.toFixed(3)} mm from voxel centroid`;
   const contour=d.contour_summary;
   entry.maskText=`${position} · ${count(d.selected_samples)} selected samples · plane grid ${d.sampling_mm.toFixed(3)} mm / ${(d.sampling_mm*1000).toFixed(0)} µm. Original CT sampling 18 µm.`;
   if(contour){
    const kurtosis=contour.curvature_excess_kurtosis;
    entry.maskText+=` Enclosed layer gaps ${count(contour.closed_components)} · curvature excess kurtosis ${kurtosis==null?'undefined':kurtosis.toFixed(3)}.`;
   }
   entry.readout.textContent=entry.maskText;
  },
  maskError:d=>{
   const entry=viewList.find(e=>e.view.element.id===d.target);
   if(!entry){if(!slicePanels?.fail?.(d))note(d.message);return;}
   if(d.request_id!==entry.view.maskTicket)return;
   entry.pendingMask=null;
   entry.readout.textContent='Voxel plane could not load. Move the cut to retry. '+d.message;
  },
  cutStart:view=>beginManualCut(viewList.find(e=>e.view===view)),
  cutMoved:(view,delta)=>{
   const entry=viewList.find(e=>e.view===view),{input}=entry;
   const min=Number(input.min),max=Number(input.max);
   entry.dragPosition=Math.max(min,Math.min(max,entry.dragPosition+delta*(max-min)));
   positionCut(entry,entry.dragPosition,true);
   entry.sweepPosition=view.cutValue;
  },
  cutEnd:view=>endManualCut(viewList.find(e=>e.view===view)),
  beforeFrame:sweepFrame,
  afterFrame:eng=>{recorder.frame(eng);if(recordButton.textContent==='Stop recording'&&!recorder.recording)updateCavityPlayback();},
  photoReady:()=>{legends();sourceState();note('Archived photographic colours ready. All native geometry is reused.');},
  rulerMoved:p=>{q('#nativeRulerX').value=p.x;q('#nativeRulerZ').value=p.z;},note,
  error:t=>{note(t);sourceState();}
 });
 engine.setSize(state.size,state.paper2x);
 engine.uniforms.uRefineSurface.value=0;
 for(const key of ['exterior','art','internal']){
  const card=q(`[data-native-card="${key}"]`);
  const view=engine.addView(card.querySelector('.native-shared-stage'),{
   mode:key==='exterior'?defaultExteriorMode:key==='art'?2:7,
   cut:'none',
   requiresFullSurface:key==='exterior'&&!previewOnly
  });
  if(key==='internal'){
   view.controls.enableRotate=true;
   const update=()=>{
    view.cavityDisplay=cavityDisplay.value;
    view.element.dataset.cavityDisplay=view.cavityDisplay;
    card.querySelector('.native-mask-first').disabled=view.cavityDisplay==='inward';
    engine.dirty=true;
   };
   cavityDisplay.addEventListener('change',update);
   update();
  }
  viewList.push({
   key,card,view,input:card.querySelector('.native-cut-range'),sampling:card.querySelector('.native-pca-sampling'),
   readout:card.querySelector('.native-mask-readout'),valueLabel:card.querySelector('.native-cut-value'),
   playButton:card.querySelector('.native-live-cut'),speed:card.querySelector('.native-sweep-speed'),
   direction:card.querySelector('.native-sweep-direction'),sweepInput:key==='internal'?cavityScrub:null
  });
 }

 activateUI();
 posters();legends();rootControls();updateDomain();
 cavityMovie.mountStats?.(stats);
 engine.start();
 if(previewOnly||engine.recovering){
  main.querySelector('.batch-heading p:last-child').textContent='Choose Load complete 3D to open the 74,293,846-triangle surface.';
 }else if(deferExterior&&typeof IntersectionObserver==='function'){
  main.querySelector('.batch-heading p:last-child').textContent='All 74,293,846 original triangles load when the exterior viewer comes into view.';
  const exterior=viewList.find(entry=>entry.key==='exterior');
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   observer.disconnect();
   engine.loadFull3D();
  });
  observer.observe(exterior.view.element);
 }else engine.loadFull3D();
 if(engine.worker)slicePanels=mountSlicePanels(engine,pca,stats,linkPlane);
 mountDomainMetrics(stats);
 const internalEntry=viewList.find(e=>e.key==='internal');
 const fullAxial=q('#native-full-axial-scan');
 async function openFullAxial(offset){
  for(let fold=fullAxial.parentElement;fold;fold=fold.parentElement)if(fold.tagName==='DETAILS')fold.open=true;
  const opened=await internalEntry.setCavityAtlas('depth',{section:true,axis:'native',offset});
  fullAxial.scrollIntoView({block:'start'});
  if(opened)fullAxial.focus({preventScroll:true});
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href="#native-full-axial-scan"]');
  if(!link)return;
  event.preventDefault();
  history.pushState(null,'','#native-full-axial-scan');
  const index=link.dataset.nativeZ;
  void openFullAxial(index===undefined?undefined:Number(index));
 });
 internalEntry.card.querySelector('.native-cut').value='pca3';
 internalEntry.card.querySelector('.native-pca-sampling').value='.018';
 viewList.forEach(e=>cutSetup(e));
 if(presentation.value==='walls')engine.alignSection(internalEntry.view);
 foldSections(engine);
 const focusTubes=()=>{
  const stage=internalEntry.view.element;
  for(let el=stage;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
  engine.loadPreview();engine.loadSectionVolume();engine.dirty=true;
  requestAnimationFrame(()=>{
   const controls=document.querySelector('#native-microtubes');
   controls.scrollIntoView({block:'end',behavior:'instant'});
   q('#nativeMicrotubes').focus({preventScroll:true});
  });
 };
 q('.native-quick-trace a').onclick=event=>{
  event.preventDefault();
  if(location.hash!=='#native-microtubes')history.pushState(null,'','#native-microtubes');
  focusTubes();
 };
 if(location.hash==='#native-microtubes')focusTubes();
 window.addEventListener('hashchange',()=>{if(location.hash==='#native-microtubes')focusTubes()});
 window.addEventListener('native-shared-state',sourceState);

 if('serviceWorker'in navigator)navigator.serviceWorker.register('./native-precache-r15-sw.js?v=40',{scope:'./',type:'module'}).catch(e=>console.info('Offline shell',e.message));
 window.__nativeSharedR15={engine,state,publication:interactive,prepareTubeOverlay:restoreTubes};
 window.dispatchEvent(new Event('native-study-ready'));
 if(printAnchor(location.hash))q(location.hash)?.scrollIntoView({block:'start'});
 if(location.hash===exteriorAnchor)q(exteriorAnchor)?.scrollIntoView({block:'start'});
 if(location.hash==='#native-full-axial-scan')void openFullAxial();
}catch(error){
 const message='The shared 3D viewer could not start. '+error.message;
 q('#nativeFull3D').disabled=true;
 q('#nativePrepareCache').disabled=true;
 note(message);
 window.dispatchEvent(new CustomEvent('native-study-unavailable',{detail:{message}}));
 throw error;
}
