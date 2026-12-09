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
  reference.href = '../../publications/megalodon-current-preprint.pdf#page=2';
}
const meter = dialog.querySelector('progress');
const cacheMeter = dialog.querySelector('#study-entry-cache-progress');
const status = dialog.querySelector('.study-entry-status');
const cacheStatus = dialog.querySelector('.study-entry-cache');
const enter = dialog.querySelector('.study-entry-enter');
const preview = dialog.querySelector('.study-entry-preview');
const retry = dialog.querySelector('.study-entry-retry');
const format = new Intl.NumberFormat();
const target = '#native-statistics';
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

function setProgress(progress, value, max = progress.max) {
  progress.max = max;
  progress.value = value;
  progress.parentElement.style.setProperty('--study-progress', String(progress.position));
}

function goToStudy() {
  if (dialog.open) dialog.close();
  if (location.hash !== target) history[automaticEntry?'replaceState':'pushState'](null, '', target);
  const section = document.querySelector(target) || document.querySelector('#native74-batch');
  section?.scrollIntoView({block: 'start'});
  if (section) {
    section.tabIndex = -1;
    section.focus({preventScroll: true});
  }
}

function showState(state, message, retryLabel = '') {
  if (dialog.dataset.state !== state) dialog.dataset.state = state;
  if (status.textContent !== message) status.textContent = message;
  enter.disabled = state !== 'ready';
  retry.hidden = !retryLabel;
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
  if (!dialog.open) return;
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
  if (cached !== lastCached || cacheMeter.max !== (report?.total || 1)) {
    lastCached = cached;
    lastProgressAt = now;
    setProgress(cacheMeter, cached, report?.total || 1);
  }

  const faces = engine.ready ? meter.max : Math.min(engine.faces, meter.max);
  if (faces !== lastFaces) {
    lastFaces = faces;
    lastProgressAt = now;
    setProgress(meter, faces);
  }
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
    if (cacheComplete(report)) {
      showState('ready', 'All 74,293,846 surface triangles and the specimen-scale von Mises field are ready. The source cache is complete.');
      preview.hidden = true;
      pendingEntry ??= setTimeout(() => {
        pendingEntry = undefined;
        if (dialog.open && dialog.dataset.state === 'ready' && cacheComplete(engine.cacheReport)) goToStudy();
      }, 380);
    } else {
      preview.hidden = false;
      const incomplete = report?.cachePhase === 'incomplete';
      const unavailable = report?.supported === false || report?.cachePhase === 'unavailable';
      showState(incomplete || unavailable ? 'paused' : 'loading',
        incomplete || unavailable ? 'Full 3D is ready. The local source cache is incomplete.' :
          'Full 3D is ready. Verifying and retaining the remaining source bundles…',
        incomplete ? 'Retry source cache' : slow && !unavailable ? 'Retry loading' : '');
    }
  } else {
    const percent = Math.floor(100 * faces / meter.max);
    const progress = faces ? `${format.format(faces)} / ${format.format(meter.max)} triangles · ${percent}%` :
      'Checking this browser’s cache and preparing the full mesh…';
    showState('loading', slow ? `${progress} Waiting for the next bundle.` : progress, slow ? 'Retry full 3D' : '');
  }
}

function openStudy(automatic = false) {
  if (dialog.open) return;
  automaticEntry = automatic;
  const engine = window.__nativeSharedR15?.engine;
  if (!dialog.showModal || (engine?.ready && cacheComplete(engine.cacheReport))) {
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
  setProgress(meter, 0);
  setProgress(cacheMeter, 0, 1);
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
preview.addEventListener('click', goToStudy);
retry.addEventListener('click', () => {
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
dialog.querySelector('.study-entry-close').addEventListener('click', () => dialog.close());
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

// Keep the entry dialog responsive even while downloading the 3D module and its dependencies.
import('./native-app-r15.js?v=35').then(() => {
  if (!dialog.open && studyAnchors.has(location.hash)) {
    document.querySelector(location.hash)?.scrollIntoView({block: 'start'});
  }
}).catch(error => {
  console.error('Native study viewer startup failed:', error);
  bootstrapError ||= 'The 3D viewer module could not load. Check the connection and retry.';
  checkViewer();
});
