const dialog = document.querySelector('#native-study-gateway');
const parameters = new URLSearchParams(location.search);
const archived = parameters.get('fea') === 'archived';
if (archived) {
  const plate = dialog.querySelector('#study-entry-fea');
  const image = plate.querySelector('img');
  const reference = plate.querySelector('a');
  image.src = 'assets/archive-von-mises-r30/front.webp';
  image.alt = 'Native tooth with the archived Figure 1(c) von Mises field';
  plate.querySelector('strong').textContent = 'Original fossil · 1:1';
  plate.querySelector('figcaption span').textContent = 'Archived von Mises · 0.056766–0.326888 MPa · ';
  reference.textContent = 'Figure 1(c)';
  reference.href = 'assets/archive-von-mises-r30/front.webp';
}
const meter = dialog.querySelector('progress');
const status = dialog.querySelector('.study-entry-status');
const cacheStatus = dialog.querySelector('.study-entry-cache');
const enter = dialog.querySelector('.study-entry-enter');
const preview = dialog.querySelector('.study-entry-preview');
const retry = dialog.querySelector('.study-entry-retry');
const session = dialog.querySelector('.study-entry-session');
const format = new Intl.NumberFormat();
const surfaceFaces = 74293846;
const target = '#whole-tooth-3d';
const studyAnchors = new Set([target, '#native-study-statistics']);
let monitor;
let pendingEntry;
let automaticEntry = false;
let bootstrapError = '';
let lastProgressAt;
let lastFaces;
let downloadRequested;
let cacheRequested;
let lastCached;

function setProgress(value) {
  meter.value = value;
  meter.parentElement.style.setProperty('--study-progress', String(meter.position));
}

function goToStudy() {
  if (loadingNative && frame) frame.closest('details').open = true;
  if(loadingNative) bootLegacy();
  if (dialog.open) dialog.close();
  if (location.hash !== target) history[automaticEntry?'replaceState':'pushState'](null, '', target);
  const section = document.querySelector(target) || document.querySelector('#native74-batch');
  if (section) requestAnimationFrame(() => {
    section.tabIndex = -1;
    section.focus({preventScroll: true});
    section.scrollIntoView({block: 'start'});
  });
}

function showState(state, message, retryLabel = '') {
  if (dialog.dataset.state !== state) dialog.dataset.state = state;
  if (status.textContent !== message) status.textContent = message;
  enter.disabled = state !== 'ready';
  retry.hidden = !retryLabel;
  session.hidden = state !== 'storage';
  if (retryLabel && retry.textContent !== retryLabel) retry.textContent = retryLabel;
}

function storageReadout(report) {
  if (!report) return 'Checking this browser’s source cache…';
  if (!report.supported) return 'Browser storage is unavailable. You can still use the online view.';
  const counts = `Shared native geometry · ${report.geometryAvailable} / ${report.geometryTotal} native bundles · All sources ${report.available} / ${report.total} · ${(report.bytes / 1e6).toFixed(1)} MB retained.`;
  return report.cacheMessage ? `${counts} ${report.cacheMessage}` : counts;
}

function cacheComplete(report) {
  return report?.cachePhase === 'complete' && report.supported && report.total > 0 &&
    report.available === report.total && report.geometryAvailable === report.geometryTotal;
}

function requestCache(engine) {
  cacheRequested = true;
  engine.prepareCache();
}

function checkViewer() {
  if (!dialog.open || loadingNative) return;
  const engine = window.__nativeSharedR15?.engine;
  const now = performance.now();
  if (!engine) {
    if (bootstrapError) {
      showState('paused', 'The 3D viewer could not start.', 'Retry viewer startup');
      cacheStatus.textContent = bootstrapError;
    } else if (now - lastProgressAt > 10000) {
      // Keep checking even when the connection is slow. A later readiness event can start 3D.
      showState('loading', 'Still preparing the 3D viewer…', 'Retry viewer startup');
    }
    return;
  }

  if (!downloadRequested && !engine.ready && !engine.fullLoading &&
      !engine.failed && !engine.lost && !engine.fullUnavailable && !engine.unavailable) {
    downloadRequested = true;
    lastProgressAt = now;
    engine.loadFull3D();
  }
  if (!cacheRequested && engine.worker && crypto?.subtle) requestCache(engine);
  const report = engine.cacheReport;
  const storage = storageReadout(report);
  if (cacheStatus.textContent !== storage) cacheStatus.textContent = storage;
  const cached = report?.available ?? 0;
  if (cached !== lastCached) {
    lastCached = cached;
    lastProgressAt = now;
  }

  const faces = engine.ready ? surfaceFaces : Math.min(engine.faces || 0, surfaceFaces);
  if (faces !== lastFaces) {
    lastFaces = faces;
    lastProgressAt = now;
  }
  const sourceFraction = report?.total ? cached / report.total : 0;
  setProgress(engine.ready ? 100 : 50 * (sourceFraction + faces / surfaceFaces));
  const slow = now - lastProgressAt > 30000;
  if (engine.failed || engine.lost) {
    showState('paused', 'Full 3D stopped on this device. The source cache can continue.', 'Retry full 3D');
    return;
  }
  if (engine.fullUnavailable || engine.unavailable) {
    showState('paused', engine.fullUnavailable || engine.unavailable,
      report?.cachePhase === 'incomplete' ? 'Retry source cache' : '');
    return;
  }
  if (engine.ready) {
    const readyMessage = 'All 74,293,846 surface triangles and the specimen-scale von Mises field are ready.';
    showState('ready', cacheComplete(report) ? `${readyMessage} The source cache is complete.` : readyMessage);
    preview.hidden = true;
    pendingEntry ??= setTimeout(() => {
      pendingEntry = undefined;
      if (dialog.open && dialog.dataset.state === 'ready' && engine.ready && !engine.failed && !engine.lost) goToStudy();
    }, 380);
  } else {
    const percent = Math.floor(100 * faces / surfaceFaces);
    const progress = faces ? `${format.format(faces)} / ${format.format(surfaceFaces)} triangles · ${percent}%` :
      'Checking this browser’s cache and preparing the full mesh…';
    showState('loading', slow ? `${progress} Waiting for the next bundle.` : progress, slow ? 'Retry full 3D' : '');
  }
}

const legacyEntry=archived||['#native-statistics','#native-study-statistics'].includes(location.hash);
const frame=document.querySelector('#whole-tooth-3d .whole-tooth-launch iframe');
let nativeState=null;
let loadingNative=false;
let legacyApp;
let pendingNativeCommand;
function sendNativeCommand(type) {
  pendingNativeCommand=type;
  if (!nativeState || !frame?.contentWindow) return;
  frame.contentWindow.postMessage({type},location.origin);
  pendingNativeCommand=undefined;
}
function bootLegacy() {
  document.documentElement.dataset.nativeLegacyPreview=String(!legacyEntry);
  legacyApp??=import('./native-app-r15.js?v=48').catch(error=>{
    console.error('Legacy study initialization failed',error);
    bootstrapError=error.message;
    if (!loadingNative) checkViewer();
  });
}
function openNativeStudy() {
  loadingNative=true;
  preview.hidden=false;
  preview.textContent='Open lightweight overview';
  cacheStatus.textContent='Verified data is reused from this device when available.';
  setProgress(0);
  showState('loading','Preparing the complete original tooth surface…');
  dialog.showModal();
  frame.closest('details').open=true;
  if ((nativeState?.phase==='ready' || nativeState?.phase==='restoring') && !nativeState.preview) {
    showNativeState(nativeState);
    return;
  }
  if (!frame.hasAttribute('src')) {
    const url=new URL(frame.dataset.src,location.href);
    if(parameters.get('storage')==='session') url.searchParams.set('storage','session');
    frame.src=url.href;
  }
  else if(nativeState?.preview || pendingNativeCommand==='whole-tooth-preview') sendNativeCommand('whole-tooth-prepare');
  else if(nativeState) showNativeState(nativeState);
  frame.hidden=false;
}
function showNativeState(message) {
  // The cached overview is already interactive. Let the iframe rebuild its
  // graphics buffers in place, without a second prompt or a second scroll.
  if (message.phase==='restoring' || (message.phase==='ready' && !message.preview)) {
    goToStudy();
    return;
  }
  if(message.phase==='storage') {
    showState('storage',message.status,'Retry device cache');
  } else if(message.phase==='error') {
    showState('paused',message.status,'Retry full preparation');
  } else if(message.phase==='ready') {
    setProgress(100);
    cacheStatus.textContent=message.status;
    showState('ready',message.preview?'Lightweight overview ready.':'Whole-tooth viewer ready.');
    preview.hidden=true;
  } else {
    const fraction=Math.max(0,Math.min(1, message.done / Math.max(1,message.total) || 0));
    const stage=message.stage || (message.total===surfaceFaces?'surface':message.total>1?'assets':'startup');
    // The single bar allocates equal space to verifying assets and preparing geometry.
    setProgress(stage==='surface'?50+50*fraction:stage==='assets'?50*fraction:0);
    showState('loading',message.status);
  }
}
window.addEventListener('message',event=>{
  if (event.origin!==location.origin||event.source!==frame?.contentWindow||event.data?.type!=='whole-tooth-preload') return;
  const message=event.data;
  nativeState=message;
  if (pendingNativeCommand) sendNativeCommand(pendingNativeCommand);
  if(!loadingNative||!dialog.open)return;
  showNativeState(message);
});

function openStudy(automatic = false) {
  if (dialog.open) return;
  automaticEntry = automatic;
  if (!legacyEntry && frame && dialog.showModal) {
    openNativeStudy();
    return;
  }
  const engine = window.__nativeSharedR15?.engine;
  if (!dialog.showModal || (engine?.ready && !engine.failed && !engine.lost)) {
    goToStudy();
    return;
  }
  clearInterval(monitor);
  clearTimeout(pendingEntry);
  pendingEntry = undefined;
  preview.hidden = false;
  cacheStatus.textContent = '';
  downloadRequested = false;
  cacheRequested = false;
  lastFaces = 0;
  lastCached = -1;
  lastProgressAt = performance.now();
  setProgress(0);
  showState('loading', 'Preparing the study viewer…');
  dialog.showModal();
  checkViewer();
  monitor = setInterval(checkViewer, 200);
}

for (const link of document.querySelectorAll('[data-native-study-entry]')) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    openStudy();
  });
}
enter.addEventListener('click', goToStudy);
preview.addEventListener('click',()=>{
  if(loadingNative) sendNativeCommand('whole-tooth-preview');
  goToStudy();
});
session.addEventListener('click',()=>{
  if(!loadingNative || !frame?.contentWindow) return;
  showState('loading','Preparing the surface for this session…');
  sendNativeCommand('whole-tooth-session');
});
retry.addEventListener('click', () => {
  if(loadingNative && frame) {
    nativeState=null;
    pendingNativeCommand=undefined;
    setProgress(0);
    showState('loading','Reusing all verified assets and retrying missing bundles…');
    frame.src=frame.src;
    return;
  }
  const engine = window.__nativeSharedR15?.engine;
  if (retry.textContent === 'Retry source cache' && engine?.worker) {
    requestCache(engine);
    showState('loading', 'Retrying the missing source bundles…');
    return;
  }
  // A fresh document resets a failed module load or graphics context and keeps verified caches.
  history.replaceState(null, '', '#study');
  location.reload();
});
function dismissStudy() {
  if(loadingNative && nativeState?.phase!=='ready') sendNativeCommand('whole-tooth-preview');
  dialog.close();
  bootLegacy();
}
dialog.querySelector('.study-entry-close').addEventListener('click', dismissStudy);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  dismissStudy();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  clearInterval(monitor);
  clearTimeout(pendingEntry);
  pendingEntry = undefined;
});
window.addEventListener('native-study-ready', checkViewer);
window.addEventListener('native-study-unavailable', event => {
  bootstrapError = event.detail?.message || 'Viewer initialization failed. Continue with the preview or retry.';
  checkViewer();
});

const { hash } = location;
const fullGalleryEntry = parameters.get('mesh') !== 'preview' && (!hash || studyAnchors.has(hash));
if (hash === '#study' || fullGalleryEntry) {
  openStudy(true);
}

// Deep links to the jaw and legacy results stay usable without importing the full tooth.
if (legacyEntry || !loadingNative) bootLegacy();
