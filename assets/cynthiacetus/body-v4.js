import {installStellar} from './stellar.js';
import {createNativeExhibitControls} from './native-exhibit-controls.js?v=3';
import {createNativeExhibitMaterials} from './native-exhibit-materials.js?v=3';

const viewer = document.querySelector('#v4-view');
const model = document.querySelector('#body-model');
const start = document.querySelector('#model-start');
const open = document.querySelector('#model-open');
const progress = document.querySelector('#model-progress');
const meter = document.querySelector('#model-meter');
const hint = document.querySelector('#model-hint');
const controls = document.querySelector('#model-controls');
const animation = document.querySelector('#model-animation');
const region = document.querySelector('#model-body');
const text = JSON.parse(document.querySelector('#body-v4-text').textContent);
const manifestURL = new URL(viewer.dataset.manifest, document.baseURI);
const initialOrbit = matchMedia('(max-width: 700px)').matches ? '196deg 76deg 119%' : '196deg 76deg 75%';
model.setAttribute('camera-orbit',initialOrbit);
const format = new Intl.NumberFormat(document.documentElement.lang);
const localeOrder = ['en','de','el','zh'];
const lang = Math.max(0,localeOrder.indexOf(document.documentElement.lang.split('-')[0]));
const fieldCopy = {
  compact:['Mobile 3D','Mobile 3D-Ansicht','3D για κινητά','轻量三维'],
  compactFetch:['Opening the 5.3 MB interactive skeleton…','Interaktives Skelett wird geöffnet (5,3 MB)…','Φόρτωση διαδραστικού σκελετού 5,3 MB…','正在打开 5.3 MB 交互骨架…'],
  compactReady:['Mobile 3D · 401 parts · 277,232 triangles. Choose Full mesh for the original geometry.','Mobile 3D-Ansicht · 401 Teile · 277.232 Dreiecke. Das vollständige Netz enthält die Originalgeometrie.','3D για κινητά · 401 μέρη · 277.232 τρίγωνα. Επιλέξτε το πλήρες πλέγμα για την αρχική γεωμετρία.','轻量三维 · 401 个部件 · 277,232 个三角面。选择完整网格可查看原始几何。'],
  recovered:['Original mesh unavailable. ','Originalnetz nicht verfügbar. ','Το πλήρες πλέγμα δεν είναι διαθέσιμο. ','原始网格暂时不可用。'],
  fullHint:['Original V4 · 111 MB download, 188 MB unpacked','Original V4 · 111 MB Download, 188 MB entpackt','Αρχικό V4 · 111 MB λήψη, 188 MB με αποσυμπίεση','原始 V4 · 下载 111 MB，解压后 188 MB'],

  mesh:['Full mesh','Vollständiges Netz','Πλήρες πλέγμα','完整网格'],
  vertices:['All native vertices','Alle Originalknoten','Όλες οι αρχικές κορυφές','全部原始顶点'],
  'surface-10m':['10M surface points','10 Mio. Oberflächenpunkte','10 εκατ. σημεία επιφάνειας','1,000 万个表面点'],
  mode:['Geometry display','Geometrieansicht','Προβολή γεωμετρίας','几何显示'],
  field:['Interactive skeletal point field','Interaktives Punktfeld des Skeletts','Διαδραστικό πεδίο σημείων του σκελετού','交互式骨架点场'],
  index:['Preparing source vertices…','Originalknoten werden vorbereitet…','Προετοιμασία αρχικών κορυφών…','正在准备原始顶点…'],
  sample:['Sampling the surface…','Oberfläche wird abgetastet…','Δειγματοληψία επιφάνειας…','正在采样表面…'],
  cache:['Saving prepared points…','Vorbereitete Punkte werden gespeichert…','Αποθήκευση σημείων…','正在缓存预处理点集…'],
  points:['{points} points · {parts} independent part groups','{points} Punkte · {parts} unabhängige Teilegruppen','{points} σημεία · {parts} ανεξάρτητες ομάδες','{points} 个点 · {parts} 个独立部件组'],
  original:['All source vertices in assembly coordinates','Alle Quellknoten in Baugruppenkoordinaten','Όλες οι κορυφές σε συντεταγμένες συναρμολόγησης','保留全部原始顶点及装配坐标'],
  representative:['Area-weighted sampling, with coverage of every part','Flächengewichtete Abtastung mit Abdeckung aller Teile','Δειγματοληψία βάσει εμβαδού σε κάθε εξάρτημα','按面积采样，覆盖每个部件'],
  cached:['Validated point cache','Validierter Punktcache','Ελεγμένη προσωρινή μνήμη σημείων','已校验点缓存'],
  positions:['Download full XYZ buffer','Vollständigen XYZ-Puffer herunterladen','Λήψη πλήρους πίνακα XYZ','下载完整 XYZ 点数据'],
  groups:['Download all group ranges','Alle Teilebereiche herunterladen','Λήψη όλων των ευρετηρίων ομάδων','下载全部部件索引'],
  reset:['Reset view','Ansicht zurücksetzen','Επαναφορά προβολής','重置视图'],
  failure:['The point view could not open. Retry it or choose Full mesh.','Punktansicht konnte nicht geöffnet werden. Erneut versuchen oder das vollständige Netz wählen.','Η προβολή σημείων δεν άνοιξε. Δοκιμάστε ξανά ή επιλέξτε πλήρες πλέγμα.','点场未能打开。请重试或切换到完整网格。'],
  retry:['Retry selected view','Ansicht erneut öffnen','Επανάληψη επιλεγμένης προβολής','重试当前视图'],
  keyboard:['Drag to orbit, pinch to zoom, or use the arrow and plus/minus keys.','Ziehen zum Drehen, mit zwei Fingern zoomen oder Pfeil- und Plus-/Minustasten verwenden.','Σύρετε για περιστροφή, κάντε ζουμ με δύο δάχτυλα ή χρησιμοποιήστε τα βέλη και τα πλήκτρα συν/πλην.','拖动旋转，双指缩放，或使用方向键与加减键。'],
};
const local = key => fieldCopy[key][lang];

let assembly, assemblyPromise, modelURL, modelLoaded=false, displayed, compactPromise;
let recovered=false;
const isMesh=choice=>choice==='compact'||choice==='mesh';
const modestDevice=matchMedia('(pointer:coarse), (max-width:760px)').matches || navigator.maxTouchPoints>1 ||
  navigator.deviceMemory<=4 || navigator.connection?.saveData;
function getCompact(){
 if (!compactPromise) compactPromise=import('./mobile-assembly.js?v=1').then(m=>m.mobileAssembly())
  .catch(error=>{compactPromise=null;throw error});
 return compactPromise;
}
let mode='mesh', modeToken=0, pointRenderer, pointData, fieldTask, warmField;
let assemblyControls, exhibitMaterials, activePartIds=null;
const modeButtons=new Map();
const pointModes=new Set(['vertices','surface-10m']);
const requestedView=new URL(location.href).searchParams.get('view');

function makeButton(label, callback) {
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.addEventListener('click',callback);
  return button;
}

const modes=document.createElement('div');
modes.className='native-modes';
modes.setAttribute('role','group');
modes.setAttribute('aria-label',local('mode'));
for (const choice of ['compact','mesh',...pointModes]) {
  const button=makeButton(local(choice),()=>activate(choice));
  button.dataset.nativeView=choice;
  if (choice==='mesh')button.title=local('fullHint');
  modes.append(button);
  modeButtons.set(choice,button);
}
region.before(modes);

const exhibit = createNativeExhibitControls({
  region, toolbar:modes, language:lang,
  onMaterial:finish=>exhibitMaterials?.setMaterial(finish),
  onSection:({side,height})=>exhibitMaterials?.setSection(side,height),
});
exhibit.setMeshActive(false);
const stellar=installStellar(model,region,document.querySelector('.native-exhibit-controls'),{
 onLight:visible=>exhibitMaterials?.setAdaptive(visible)
});
region.parentElement.addEventListener('change',stellar.schedule);
region.parentElement.addEventListener('click',stellar.schedule);

const rayHost=document.querySelector('[data-ray-v4]');
if (rayHost) void import('./ray-panel.js?v=20261219').then(({mountRayPanel})=>mountRayPanel(rayHost,{
  defaultMaterial:'lapis',
  poster:rayHost.dataset.rayPoster,
  nativeAsset:async()=>{
    const {blob,triangles,parts}=await getAssembly();
    return {blob,orientation:[-90,0,90],anatomyPalette:true,fullResolution:true,
      expectedTriangles:triangles,expectedParts:parts};
  },
})).catch(error=>console.warn('Cynthiacetus V4 ray panel:',error));

const canvas=document.createElement('canvas');
canvas.id='native-field';
canvas.className='native-field-canvas';
canvas.tabIndex=0;
canvas.hidden=true;
canvas.setAttribute('aria-label',local('field')+' · '+local('keyboard'));
region.append(canvas);

const fieldControls=document.createElement('div');
fieldControls.className='native-field-controls';
fieldControls.hidden=true;
fieldControls.append(
  makeButton(local('reset'),()=>pointRenderer?.reset()),
  makeButton(local('positions'),()=>downloadField(false)),
  makeButton(local('groups'),()=>downloadField(true)),
);
controls.after(fieldControls);

void import('./native-assembly-controls.js?v=1').then(({createAssemblyControls})=>
  createAssemblyControls({model,toolbar:modes,controls,region,language:lang,format,text,onSelection:ids=>{
    activePartIds=ids;
    if (mode===pointData?.mode && pointRenderer) showPointStatus(pointData);
  }})
).then(driver=>{
  assemblyControls=driver;
  if (modelLoaded) driver.onLoad();
}).catch(error=>console.warn('Cynthiacetus V4 assembly controls:',error));

function report(phase, fraction, suffix = '') {
  const message = text[phase] + suffix;
  if (hint.textContent !== message) hint.textContent = message;
  if (progress.textContent !== message) progress.textContent = message;
  meter.hidden = !Number.isFinite(fraction);
  if (!meter.hidden) meter.value = fraction;
  viewer.dataset.assemblyState = phase;
}

function prepareAssembly(worker) {
  return new Promise((resolve,reject)=>{
    worker.addEventListener('message',({data})=>{
      if (!['ready','failure'].includes(data.phase) && mode==='compact') return;
      switch (data.phase) {
        case 'ready': resolve(data); break;
        case 'failure': reject(new Error(data.message)); break;
        case 'fetch': {
          const fraction=data.total?data.received/data.total:0;
          report('fetch',fraction*.86,data.total?' '+Math.round(fraction*100)+'%':'');
          break;
        }
        case 'verify': report('verify',.89); break;
        case 'saving': report('saving',.94); break;
        default: report('checking',.01);
      }
    });
    worker.addEventListener('error',event=>reject(new Error(event.message || text.fail)),{once:true});
    worker.postMessage({manifestURL:manifestURL.href});
  });
}

function getAssembly() {
  if (assembly) return Promise.resolve(assembly);
  if (assemblyPromise) return assemblyPromise;
  report('checking',.01);
  const worker=new Worker(new URL('./full-assembly-worker.js?v=2',import.meta.url));
  assemblyPromise=prepareAssembly(worker).then(result=>{
    assembly=result;
    if(mode==='compact')return result;
    viewer.dataset.assemblySource=assembly.source;
    viewer.dataset.assemblyPrepared=String(assembly.prepared);
    viewer.dataset.assemblyTriangles=String(assembly.triangles);
    viewer.dataset.assemblyParts=String(assembly.parts);
    viewer.dataset.assemblyVertices=String(assembly.nativeVertices);
    return result;
  }).finally(()=>{
    worker.terminate();
    assemblyPromise=null;
  });
  return assemblyPromise;
}

function showMeshStatus() {
  start.hidden=true;
  controls.hidden=false;
  fieldControls.hidden=true;
  model.hidden=false;
  canvas.hidden=true;
  report('ready');
  viewer.dataset.assemblySource=displayed.source;
  viewer.dataset.assemblyTriangles=String(displayed.triangles);
  viewer.dataset.assemblyParts=String(displayed.parts);
  if (displayed.source==='compact'){
    delete viewer.dataset.assemblyVertices;
    viewer.dataset.assemblyPrepared='false';
    progress.textContent=(recovered?local('recovered'):'')+local('compactReady');
    return;
  }
  const description = text.counts.replace('{triangles}',format.format(assembly.triangles))
    .replace('{parts}',format.format(assembly.parts));
  const cacheMessage=assembly.source==='cache'?text.cached:assembly.prepared?text.saved:text.session;
  progress.textContent=description+' · '+cacheMessage;
}

function showFailure(error, stage) {
  if (stage==='mesh') {
    if (modelURL) URL.revokeObjectURL(modelURL);
    modelURL=undefined;
    modelLoaded=false;
    displayed=undefined;
    exhibitMaterials=undefined;
    exhibit.setMeshActive(false);
    model.removeAttribute('src');
    if(mode==='mesh'){
      console.warn('V4 full mesh unavailable, opening the local 401-part assembly.',error);
      recovered=true;
      activate('compact',false);
      return;
    }
  }
  start.hidden=false;
  controls.hidden=true;
  fieldControls.hidden=true;
  open.hidden=false;
  open.disabled=false;
  open.textContent=stage==='mesh'?text.retry:local('retry');
  if (stage==='mesh') report('fail');
  else {
    viewer.dataset.fieldState='failure';
    hint.textContent=progress.textContent=local('failure');
    meter.hidden=true;
  }
  console.error('Cynthiacetus V4 '+stage,error);
}

async function openMesh(choice,token) {
  if (modelLoaded && (displayed.source==='compact')===(choice==='compact')) { showMeshStatus(); return; }
  if (modelURL) {
    stellar.reset();
    assemblyControls?.suspend();
    model.pause?.();
    URL.revokeObjectURL(modelURL);modelURL=undefined;
    modelLoaded=false;displayed=undefined;exhibitMaterials=undefined;
    exhibit.setMeshActive(false);
    model.removeAttribute('src');
  }
  try {
    if(choice==='compact'){
      viewer.dataset.assemblyState='compact-loading';
      hint.textContent=progress.textContent=local('compactFetch');
      meter.hidden=true;
    }
    const [result]=await Promise.all([choice==='compact'?getCompact():getAssembly(),import('./model-viewer-4.1.0.min.js')]);
    if (mode!==choice || token!==modeToken) return;
    // Never retain the high-resolution model in an inactive viewer cache on phones.
    if (modestDevice) customElements.get('model-viewer').modelCacheSize=0;
    displayed=result;
    modelURL=URL.createObjectURL(result.blob);
    report('opening',.98);
    model.src=modelURL;
  } catch (error) {
    if (mode===choice && token===modeToken) showFailure(error,'mesh');
  }
}

function runFieldWorker(blob, choice, signal, onProgress) {
  return new Promise((resolve,reject)=>{
    if (signal.aborted) { reject(signal.reason); return; }
    const worker=new Worker(new URL('./native-field-worker.js?v=1',import.meta.url));
    function done() {
      worker.terminate();
      signal.removeEventListener('abort',abort);
    }
    function abort() { done(); reject(signal.reason); }
    signal.addEventListener('abort',abort,{once:true});
    worker.addEventListener('message',({data})=>{
      if (data.phase==='ready') { done(); resolve(data); }
      else if (data.phase==='failure') { done(); reject(new Error(data.message)); }
      else if (data.phase==='progress') onProgress(data);
    });
    worker.addEventListener('error',event=>{ done(); reject(new Error(event.message || local('failure'))); },{once:true});
    worker.postMessage({blob,mode:choice});
  });
}

function getField(choice) {
  if (warmField?.mode===choice) return Promise.resolve(warmField);
  if (pointData?.mode===choice) return Promise.resolve(pointData);
  if (fieldTask?.choice===choice) return fieldTask.promise;
  fieldTask?.controller.abort();
  const controller=new AbortController();
  const promise=getAssembly().then(result=>runFieldWorker(result.blob,choice,controller.signal,data=>{
    if (mode!==choice) return;
    hint.textContent=local(data.stage);
    progress.textContent=hint.textContent;
    meter.hidden=!Number.isFinite(data.fraction);
    if (!meter.hidden) meter.value=data.fraction;
  })).finally(()=>{
    if (fieldTask?.controller===controller) fieldTask=null;
  });
  fieldTask={choice,controller,promise};
  return promise;
}

function idle(callback) {
  if (window.requestIdleCallback) window.requestIdleCallback(callback,{timeout:1300});
  else window.setTimeout(callback,250);
}

let initialFieldWarm = false;
function warmVertices() {
  if (initialFieldWarm) return;
  initialFieldWarm=true;
  idle(()=>{
    if (mode!=='mesh' || fieldTask) return;
    void getField('vertices').then(data=>{
      viewer.dataset.fieldPreload=data.cached?'cached':'session';
      if (!data.cached && mode==='mesh') warmField=data;
    }).catch(()=>{
      if (mode==='mesh') viewer.dataset.fieldPreload='unavailable';
    });
  });
}

function showPointStatus(data) {
  canvas.hidden=false;
  model.hidden=true;
  start.hidden=true;
  controls.hidden=true;
  fieldControls.hidden=false;
  const visible=pointRenderer.selectMeshes(activePartIds);
  const parts=activePartIds?.size ?? data.parts.length;
  const size=local('points').replace('{points}',format.format(visible)).replace('{parts}',format.format(parts));
  progress.textContent=[size,local(data.mode==='vertices'?'original':'representative'),
    data.source==='cache'?local('cached'):''].filter(Boolean).join(' · ');
  meter.hidden=true;
  viewer.dataset.fieldState='ready';
  viewer.dataset.fieldPoints=String(data.count);
  viewer.dataset.fieldParts=String(data.parts.length);
  viewer.dataset.fieldVisiblePoints=String(visible);
  viewer.dataset.fieldSource=data.source;
}

async function openPointField(choice, token) {
  viewer.dataset.fieldState='preparing';
  try {
    if (pointData?.mode===choice && pointRenderer) {
      showPointStatus(pointData);
      pointRenderer.repaint();
      return;
    }
    const [{createNativeField},data]=await Promise.all([import('./native-field-view.js?v=2'),getField(choice)]);
    if (token!==modeToken || mode!==choice) return;
    if (!pointRenderer) pointRenderer=createNativeField(canvas,{onError:error=>{
      pointRenderer?.dispose();
      pointRenderer=null;
      if (pointModes.has(mode)) showFailure(error,'field');
    }});
    pointRenderer.setData(data);
    pointData=data;
    warmField=undefined;
    showPointStatus(data);
    pointRenderer.repaint();
  } catch (error) {
    if (token===modeToken && mode===choice) showFailure(error,'field');
  }
}

function activate(choice, user = true) {
  mode=choice;
  const token=++modeToken;
  if (user) {
    recovered=false;
    const url=new URL(location.href);
    if (choice===(modestDevice?'compact':'mesh')) url.searchParams.delete('view');
    else url.searchParams.set('view',choice);
    history.replaceState(null,'',url);
  }
  viewer.dataset.nativeView=choice;
  for (const [key,button] of modeButtons) button.setAttribute('aria-pressed',String(choice===key));
  open.hidden=true;
  open.disabled=true;
  controls.hidden=true;
  fieldControls.hidden=true;
  canvas.hidden=true;
  start.hidden=false;
  model.hidden=!isMesh(choice);
  stellar.setActive(isMesh(choice));
  exhibit.setMeshActive(isMesh(choice) && Boolean(exhibitMaterials));
  if (isMesh(choice)) {
    pointRenderer?.dispose();
    pointRenderer=null;
    if (assembly && !modelLoaded) report('opening',.98);
    void openMesh(choice,token);
  } else {
    assemblyControls?.suspend();
    model.pause?.();
    hint.textContent=progress.textContent=assembly?local('index'):text.checking;
    void openPointField(choice,token);
  }
}

function downloadField(metadataOnly) {
  if (!pointData || mode!==pointData.mode) return;
  const name='Cynthiacetus-v4-'+mode;
  const payload=metadataOnly
    ? new Blob([JSON.stringify({
      format:'float32-xyz-little-endian', file:name+'.f32', coordinateSpace:'native GLB assembly world',
      count:pointData.count, mode, bounds:pointData.bounds, parts:pointData.parts,
      sourceTriangles:pointData.triangles, sourceVertices:pointData.nativeVertices,
      sourceSha256:'d8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2',
      attribution:'Eliguli Han, Cynthiacetus V4 mount; specimen MNHN.F.PRU10, MorphoMuseuM M3#1130.',
      license:'https://creativecommons.org/licenses/by-nc/4.0/',
    },null,2)+'\n'],{type:'application/json'})
    : new Blob([pointData.positions],{type:'application/octet-stream'});
  const url=URL.createObjectURL(payload);
  const link=document.createElement('a');
  link.href=url;
  link.download=name+(metadataOnly?'.json':'.f32');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

open.addEventListener('click',()=>activate(mode,false));
model.addEventListener('load',()=>{
  if (!modelURL) return;
  modelLoaded=true;

  try {
    const materials=createNativeExhibitMaterials(model);
    if (materials.stats.triangles!==displayed.triangles || materials.stats.meshes!==displayed.parts) {
      throw new Error('The live mesh does not match the verified V4 assembly.');
    }
    exhibitMaterials=materials;
    exhibitMaterials.setAdaptive(document.querySelector('[data-edge]')?.checked!==false);
    exhibitMaterials.setMaterial(exhibit.material);
    exhibitMaterials.setSection(exhibit.section.side,exhibit.section.height);
    exhibit.setMeshActive(isMesh(mode));
  } catch (error) {
    exhibitMaterials=undefined;
    console.warn('Cynthiacetus V4 exhibition materials:',error);
  }
  const names=new Set(model.availableAnimations);
  for (const option of animation.options) option.disabled=Boolean(option.value && !names.has(option.value));
  try {
    assemblyControls?.onLoad();
  } catch (error) {
    console.warn('Cynthiacetus V4 assembly bindings:',error);
  }
  if (isMesh(mode)) { showMeshStatus(); if (mode==='mesh'&&!modestDevice) warmVertices(); }
});
model.addEventListener('error',event=>{
  if (!modelURL) return;
  if (isMesh(mode)) showFailure(event.detail?.type || 'WebGL or GLB decode error','mesh');
  else {
    URL.revokeObjectURL(modelURL);
    modelURL=undefined;
    displayed=undefined;
    model.removeAttribute('src');
  }
});
document.querySelector('#model-reset').addEventListener('click',()=>{
  model.cameraOrbit=initialOrbit;
  model.cameraTarget='auto auto auto';
  model.fieldOfView='auto';
  model.jumpCameraToGoal();
});
document.querySelector('#model-fullscreen').addEventListener('click',()=>{
  if (document.fullscreenElement) void document.exitFullscreen();
  else if (region.requestFullscreen) void region.requestFullscreen().catch(error=>console.info(error.message));
});

const firstMode=modeButtons.has(requestedView)?requestedView:(modestDevice || location.hash==='#section-lab')?'compact':'mesh';
for (const [key,button] of modeButtons) button.setAttribute('aria-pressed',String(firstMode===key));
idle(()=>{ if (!modeToken) activate(firstMode,false); });
