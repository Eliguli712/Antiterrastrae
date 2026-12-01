const original = {
  bytes: 188221976,
  sha256: 'd8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2'
};
const viewer = document.querySelector('#v4-view');
const model = document.querySelector('#body-model');
const start = document.querySelector('#model-start');
const open = document.querySelector('#model-open');
const progress = document.querySelector('#model-progress');
const hint = document.querySelector('#model-hint');
const controls = document.querySelector('#model-controls');
const animation = document.querySelector('#model-animation');
const play = document.querySelector('#model-play');
const text = JSON.parse(document.querySelector('#body-v4-text').textContent);
const manifestURL = new URL(viewer.dataset.manifest, document.baseURI);
const initialOrbit = model.getAttribute('camera-orbit');
let modelURL;
let loading = false;

async function sha256(bytes) {
  const buffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buffer), value => value.toString(16).padStart(2, '0')).join('');
}

async function fetchChecked(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error(`V4 release request failed (${response.status}).`);
  return response;
}

async function readAssembly(signal) {
  const manifest = await (await fetchChecked(manifestURL, signal)).json();
  const separateEncoding = manifest.encoding === 'gzip';
  if (manifest.format !== 'chunked-file-v1' || !Array.isArray(manifest.parts) || manifest.parts.length < 1 ||
      manifest.parts.length > 100 || !Number.isSafeInteger(manifest.bytes) || manifest.bytes < 1 ||
      manifest.bytes > original.bytes ||
      (separateEncoding ? manifest.decodedBytes !== original.bytes || manifest.decodedSha256 !== original.sha256
                        : manifest.bytes !== original.bytes || manifest.sha256 !== original.sha256)) {
    throw new Error('Unexpected Cynthiacetus V4 manifest.');
  }
  let byteOffset = 0;
  const names = new Set();
  const parts = manifest.parts.map(part => {
    if (typeof part.path !== 'string' || !/^[\w.-]+\.bin$/.test(part.path) || names.has(part.path) ||
        !Number.isSafeInteger(part.bytes) || part.bytes < 1 || !/^[0-9a-f]{64}$/.test(part.sha256)) {
      throw new Error('Invalid V4 assembly part descriptor.');
    }
    names.add(part.path);
    const offset = byteOffset;
    byteOffset += part.bytes;
    return {...part, offset};
  });
  if (byteOffset !== manifest.bytes) throw new Error('V4 transport length mismatch.');

  const packed = new Uint8Array(manifest.bytes);
  let received = 0;
  const lanes = 3;
  async function lane(index) {
    for (let i = index; i < parts.length; i += lanes) {
      const part = parts[i];
      const bytes = await (await fetchChecked(new URL(part.path, manifestURL), signal)).arrayBuffer();
      if (bytes.byteLength !== part.bytes || await sha256(bytes) !== part.sha256) {
        throw new Error('An assembly part failed its checksum.');
      }
      packed.set(new Uint8Array(bytes), part.offset);
      received += bytes.byteLength;
      hint.textContent = `${text.fetch} ${Math.round(received / manifest.bytes * 100)}%`;
      progress.textContent = hint.textContent;
    }
  }
  await Promise.all(Array.from({length: lanes}, (_, index) => lane(index)));
  if (await sha256(packed) !== manifest.sha256) throw new Error('The joined V4 transport failed its checksum.');
  hint.textContent = text.opening;
  progress.textContent = text.opening;
  const bytes = separateEncoding
    ? await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : packed.buffer;
  if (bytes.byteLength !== original.bytes || await sha256(bytes) !== original.sha256) {
    throw new Error('The restored GLB does not match the supplied CAD archive.');
  }
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== bytes.byteLength) throw new Error('Unexpected V4 GLB header.');
  return URL.createObjectURL(new Blob([bytes], {type: 'model/gltf-binary'}));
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
  hint.textContent = text.fail;
  progress.textContent = text.fail;
  console.error('Cynthiacetus V4:', error);
}

open.addEventListener('click', async () => {
  if (loading || modelURL) return;
  loading = true;
  open.disabled = true;
  hint.textContent = text.fetch;
  progress.textContent = text.fetch;
  const controller = new AbortController();
  try {
    const [url] = await Promise.all([
      readAssembly(controller.signal),
      import('./model-viewer-4.1.0.min.js')
    ]);
    modelURL = url;
    model.src = url;
  } catch (error) {
    controller.abort();
    showFailure(error);
  }
});
model.addEventListener('load', () => {
  if (!modelURL) return;
  loading = false;
  start.hidden = true;
  controls.hidden = false;
  progress.textContent = text.ready;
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
