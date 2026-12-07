const viewer = document.querySelector('#v4-view');
const model = document.querySelector('#body-model');
const start = document.querySelector('#model-start');
const open = document.querySelector('#model-open');
const progress = document.querySelector('#model-progress');
const meter = document.querySelector('#model-meter');
const archive = document.querySelector('.ray-archive');
const hint = document.querySelector('#model-hint');
const controls = document.querySelector('#model-controls');
const animation = document.querySelector('#model-animation');
const play = document.querySelector('#model-play');
const text = JSON.parse(document.querySelector('#body-v4-text').textContent);
const manifestURL = new URL(viewer.dataset.manifest, document.baseURI);
const initialOrbit = model.getAttribute('camera-orbit');
const format = new Intl.NumberFormat(document.documentElement.lang);
let assembly;
let modelURL;
let loading = false;

function report(phase, fraction, suffix = '') {
  const message = text[phase] + suffix;
  if (hint.textContent !== message) hint.textContent = message;
  if (progress.textContent !== message) progress.textContent = message;
  meter.hidden = !Number.isFinite(fraction);
  if (!meter.hidden) meter.value = fraction;
  viewer.dataset.assemblyState = phase;
}

function prepareAssembly(worker) {
  return new Promise((resolve, reject) => {
    worker.addEventListener('message', ({data}) => {
      switch (data.phase) {
        case 'ready':
          resolve(data);
          break;
        case 'failure':
          reject(new Error(data.message));
          break;
        case 'fetch': {
          const fraction = data.total ? data.received / data.total : 0;
          report('fetch', fraction * .86, data.total ? ` ${Math.round(fraction * 100)}%` : '');
          break;
        }
        case 'verify':
          report('verify', .89);
          break;
        case 'saving':
          report('saving', .94);
          break;
        default:
          report('checking', .01);
      }
    });
    worker.addEventListener('error', event => reject(new Error(event.message || text.fail)), {once: true});
    worker.postMessage({manifestURL: manifestURL.href});
  });
}

function showFailure(error) {
  if (modelURL) URL.revokeObjectURL(modelURL);
  modelURL = undefined;
  model.removeAttribute('src');
  loading = false;
  start.hidden = false;
  controls.hidden = true;
  open.disabled = false;
  open.textContent = text.retry;
  report('fail');
  console.error('Cynthiacetus V4:', error);
}

async function openAssembly() {
  if (loading || modelURL) return;
  loading = true;
  open.disabled = true;
  report('checking', .01);
  let worker;
  try {
    worker = new Worker(new URL('./full-assembly-worker.js?v=1', import.meta.url));
    [assembly] = await Promise.all([
      prepareAssembly(worker),
      import('./model-viewer-4.1.0.min.js')
    ]);
    modelURL = URL.createObjectURL(assembly.blob);
    // The object URL owns the payload during rendering.
    delete assembly.blob;
    report('opening', .98);
    model.src = modelURL;
  } catch (error) {
    showFailure(error);
  } finally {
    worker?.terminate();
  }
}
open.addEventListener('click', openAssembly);
archive.addEventListener('toggle', () => {
  if (archive.open && !viewer.dataset.assemblyState) void openAssembly();
});
if (archive.open) void openAssembly();

model.addEventListener('load', () => {
  if (!modelURL) return;
  loading = false;
  start.hidden = true;
  controls.hidden = false;
  report('ready');
  const description = text.counts.replace('{triangles}', format.format(assembly.triangles))
    .replace('{parts}', format.format(assembly.parts));
  const cacheMessage = assembly.source === 'cache' ? text.cached
    : (assembly.prepared ? text.saved : text.session);
  progress.textContent = `${description} · ${cacheMessage}`;
  viewer.dataset.assemblySource = assembly.source;
  viewer.dataset.assemblyPrepared = String(assembly.prepared);
  viewer.dataset.assemblyTriangles = String(assembly.triangles);
  viewer.dataset.assemblyParts = String(assembly.parts);
  const names = new Set(model.availableAnimations);
  for (const option of animation.options) option.disabled = Boolean(option.value && !names.has(option.value));
});
model.addEventListener('error', event => {
  if (modelURL) showFailure(event.detail?.type || 'WebGL or GLB decode error');
});
model.addEventListener('play', () => { play.textContent = text.pause; });
model.addEventListener('pause', () => { play.textContent = text.play; });
animation.addEventListener('change', () => {
  model.pause();
  if (model.animationName) model.currentTime = 0;
  play.textContent = text.play;
  play.disabled = !animation.value;
  if (animation.value) {
    model.animationName = animation.value;
    model.currentTime = 0;
  }
});
play.addEventListener('click', () => {
  if (!animation.value) return;
  if (model.paused) {
    model.animationName = animation.value;
    model.play();
    play.textContent = text.pause;
  } else {
    model.pause();
    play.textContent = text.play;
  }
});
document.querySelector('#model-reset').addEventListener('click', () => {
  model.cameraOrbit = initialOrbit;
  model.cameraTarget = 'auto auto auto';
  model.fieldOfView = 'auto';
  model.jumpCameraToGoal();
});
document.querySelector('#model-fullscreen').addEventListener('click', () => {
  const region = document.querySelector('#model-body');
  if (document.fullscreenElement) void document.exitFullscreen();
  else if (region.requestFullscreen) void region.requestFullscreen().catch(error => console.info(error.message));
});
