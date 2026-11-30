const dialog = document.querySelector('#native-study-gateway');
const meter = dialog.querySelector('progress');
const status = dialog.querySelector('.study-entry-status');
const cacheStatus = dialog.querySelector('.study-entry-cache');
const enter = dialog.querySelector('.study-entry-enter');
const preview = dialog.querySelector('.study-entry-preview');
const retry = dialog.querySelector('.study-entry-retry');
const format = new Intl.NumberFormat();
const target = '#native-statistics';
let monitor;
let pendingEntry;
let automaticEntry = false;
let bootstrapError = '';
let lastProgressAt;
let lastFaces;
let downloadRequested;

function setProgress(value) {
  if (meter.value === value && meter.parentElement.style.getPropertyValue('--study-progress')) return;
  meter.value = value;
  meter.parentElement.style.setProperty('--study-progress', String(value / meter.max));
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

function storageReadout(engine) {
  const cache = document.querySelector('#nativeCacheStatus');
  const {chunks} = engine.config.geometry;
  const report = engine.cacheReport;
  const found = Number(report?.geometryAvailable ?? cache?.dataset.geometrySources ?? 0);
  const mb = Math.ceil(chunks.reduce((sum, part) => sum + Number(part.bytes || 0), 0) / 1e6);
  if (found === chunks.length) return `All ${chunks.length} source bundles are in this browser’s cache.`;
  if (report?.supported === false) return 'Browser storage is unavailable. The full mesh can still stream for this visit.';
  if (document.querySelector('#nativeStorageStatus')?.dataset.warning) return 'Browser storage is full. The mesh can still stream for this visit.';
  if (engine.ready && !report) return 'The full mesh is ready. Checking which source bundles were retained.';
  if (found) return `${found} of ${chunks.length} source bundles already cached. Full source: ${mb} MB.`;
  return `Full source: ${mb} MB. Verified downloads can be reused from this browser’s cache.`;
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
  if (engine.fullUnavailable || engine.unavailable) {
    showState('paused', engine.fullUnavailable || engine.unavailable);
    cacheStatus.textContent = 'Continue to the study to use its preview and CT videos.';
    return;
  }
  if (engine.failed || engine.lost) {
    showState('paused', 'Full 3D stopped on this device.', 'Retry full 3D');
    cacheStatus.textContent = 'A new attempt can reuse verified bundles already in this browser.';
    return;
  }

  const faces = engine.ready ? meter.max : Math.min(engine.faces, meter.max);
  if (faces !== lastFaces) {
    lastFaces = faces;
    lastProgressAt = now;
    setProgress(faces);
  }
  if (engine.ready) {
    showState('ready', 'All 74,293,846 surface triangles are ready.');
    preview.hidden = true;
    pendingEntry ??= setTimeout(() => {
      if (dialog.open && dialog.dataset.state === 'ready') goToStudy();
    }, 380);
  } else {
    const percent = Math.floor(100 * faces / meter.max);
    const progress = faces ? `${format.format(faces)} / ${format.format(meter.max)} triangles · ${percent}%` :
      'Checking this browser’s cache and preparing the full mesh…';
    const slow = now - lastProgressAt > 30000;
    showState('loading', slow ? `${progress} Waiting for the next bundle.` : progress, slow ? 'Retry full 3D' : '');
  }
  const storage = storageReadout(engine);
  if (cacheStatus.textContent !== storage) cacheStatus.textContent = storage;
}

function openStudy() {
  if (!dialog.showModal || window.__nativeSharedR15?.engine?.ready) {
    goToStudy();
    return;
  }
  if (dialog.open) return;
  clearInterval(monitor);
  clearTimeout(pendingEntry);
  pendingEntry = undefined;
  preview.hidden = false;
  cacheStatus.textContent = '';
  downloadRequested = false;
  lastFaces = 0;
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
preview.addEventListener('click', goToStudy);
retry.addEventListener('click', () => {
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

if (!location.hash || location.hash === target || location.hash === '#study') {
  automaticEntry = true;
  openStudy();
}

// Keep the entry dialog responsive even while downloading the 3D module and its dependencies.
import('./native-app-r15.js?v=24').catch(error => {
  console.error('Native study viewer startup failed:', error);
  bootstrapError ||= 'The 3D viewer module could not load. Check the connection and retry.';
  checkViewer();
});
