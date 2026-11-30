const select = document.querySelector('#localStressCase');
const panel = document.querySelector('#localStressPlanes');
const summary = document.querySelector('#localStressSummary');
const base = new URL('./assets/ct-cavity-local-r27/', import.meta.url);
const movieManifest = 'roi-native-layer-movies-r2.json';

async function readAsset(filename) {
 const response = await fetch(new URL(filename, base));
 if (!response.ok) throw new Error(`Could not load ${filename}`);
 return response.json();
}

async function initStillSections() {
 try {
  const record = await readAsset('roi-stress-series.json');
  const cards = [...panel.querySelectorAll('figure')];

  function show() {
   const region = record.cases.find(entry => entry.id === select.value);
   if (!region || region.planes.length !== cards.length) return;
   const centre = region.scanner_center_mm.map(value => value.toFixed(3)).join(', ');
   summary.textContent = `${region.marker} · Scanner centre ${centre} mm. Retained-void collar Q95 ${region.collar_q95_MPa.toFixed(3)} MPa. Filled reference ${region.filled_vm_MPa.toFixed(3)} MPa.`;
   region.planes.forEach((plane, i) => {
    const card = cards[i];
    const image = card.querySelector('img');
    const caption = card.querySelector('figcaption');
    const title = document.createElement('strong');
    title.textContent = plane.title;
    image.alt = `${region.title}, ${plane.title.toLowerCase()}, retained and filled cavity stress maps`;
    image.src = card.querySelector('a').href = new URL(plane.image, base).href;
    caption.replaceChildren(title, document.createTextNode(' ' + plane.caption));
   });
  }

  select.addEventListener('change', show);
  show();
 } catch {
  summary.textContent = 'The representative stills and their method file remain available below.';
 }
}

function createLayerPlayer() {
 const player = document.createElement('section');
 player.className = 'local-layer-player';
 player.setAttribute('aria-labelledby', 'nativeLayerPlayerTitle');
 player.innerHTML = `
  <header class="local-layer-player-heading">
   <h3 id="nativeLayerPlayerTitle">Every native axial layer</h3>
   <p>Select any of the 112 native axial layers in this computed region by scanner index. Each 18 µm layer compares the retained voids with the filled control. Edges are antialiased on display.</p>
  </header>
  <div class="local-layer-player-media">
   <video id="nativeLocalSliceMovie" width="1920" height="1080" preload="metadata" playsinline aria-label="Matched local stress through the native axial layers"></video>
  </div>
  <div class="local-layer-player-tools">
   <div class="local-layer-buttons">
    <button type="button" data-layer-action="play" aria-controls="nativeLocalSliceMovie">Play</button>
    <button type="button" data-layer-action="previous" aria-controls="localNativeLayerIndex">Previous</button>
    <button type="button" data-layer-action="next" aria-controls="localNativeLayerIndex">Next</button>
    <button type="button" data-layer-action="fullscreen" aria-controls="nativeLocalSliceMovie">Full screen</button>
   </div>
   <div class="local-layer-slider">
    <label for="localNativeLayerIndex">Axial layer</label>
    <input id="localNativeLayerIndex" type="range" min="0" max="111" value="0" step="1">
    <label for="localNativeScannerIndex">Native scanner index</label>
    <select id="localNativeScannerIndex" aria-describedby="localNativeLayerCoverage"></select>
   </div>
   <output class="local-layer-readout" for="localNativeLayerIndex localNativeScannerIndex" aria-live="off"></output>
   <p class="local-layer-coverage" id="localNativeLayerCoverage"></p>
   <p class="local-layer-error" role="status" hidden></p>
  </div>
  <div class="batch-downloads local-layer-downloads">
   <a class="local-layer-download" download>Download current sweep · MP4</a>
   <a href="${new URL(movieManifest, base).href}">All frame coordinates · JSON</a>
   <a href="${new URL('roi-native-layer-replay-r2.zip', base).href}" download>Inputs and replay code · ZIP</a>
   <a href="#native-full-axial-scan">Whole CT scan · native layers 0–2885</a>
  </div>`;
 return player;
}

function connectLayerPlayer(player, cases) {
 const video = player.querySelector('video');
 const seek = player.querySelector('#localNativeLayerIndex');
 const scanner = player.querySelector('#localNativeScannerIndex');
 const output = player.querySelector('output');
 const coverage = player.querySelector('.local-layer-coverage');
 const play = player.querySelector('[data-layer-action="play"]');
 const previous = player.querySelector('[data-layer-action="previous"]');
 const next = player.querySelector('[data-layer-action="next"]');
 const fullscreen = player.querySelector('[data-layer-action="fullscreen"]');
 const error = player.querySelector('.local-layer-error');
 const download = player.querySelector('.local-layer-download');
 let current;
 let selected = 0;
 let shown = null;
 let pending = null;
 let playAfterSeek = false;
 let frameCallback = null;
 fullscreen.hidden = !(document.fullscreenEnabled || video.webkitEnterFullscreen);

 function setControls(index) {
  const frame = current.frames[index];
  selected = index;
  seek.value = String(index);
  scanner.value = String(index);
  seek.setAttribute('aria-valuetext', `Layer ${index + 1} of ${current.frame_count}, scanner index ${frame.native_z_index}`);
  previous.disabled = index === 0;
  next.disabled = index === current.frame_count - 1;
 }

 function showFrame(index) {
  const frame = current.frames[index];
  shown = index;
  setControls(index);
  output.textContent = `Layer ${index + 1} / ${current.frame_count} · native index ${frame.native_z_index} · z = ${frame.native_z_mm.toFixed(3)} mm · ${frame.target_void_pixels} selected cavity pixels`;
  player.dataset.layerIndex = String(index);
  player.dataset.nativeZIndex = String(frame.native_z_index);
  video.removeAttribute('aria-busy');
 }

 function frameAt(time) {
  return Math.max(0, Math.min(current.frame_count - 1, Math.floor(time * current.fps + .00001)));
 }

 function finishSeek() {
  if (pending === null || video.seeking || video.readyState < 2 || video.currentSrc !== video.src) return;
  if (frameAt(video.currentTime) !== pending) return;
  const index = pending;
  pending = null;
  showFrame(index);
  if (playAfterSeek) startPlayback();
 }

 function applySeek() {
  if (pending === null || video.readyState < 1 || video.currentSrc !== video.src) return;
  const midpoint = current.frames[pending].seek_seconds;
  if (Math.abs(video.currentTime - midpoint) > .001) {
   video.currentTime = midpoint;
  } else {
   finishSeek();
  }
 }

 function choose(index) {
  playAfterSeek = false;
  video.pause();
  pending = index;
  setControls(index);
  video.setAttribute('aria-busy', 'true');
  output.textContent = `Loading native axial index ${current.frames[index].native_z_index}…`;
  if (shown !== index) {
   delete player.dataset.layerIndex;
   delete player.dataset.nativeZIndex;
  }
  applySeek();
 }

 function syncFromTime(time = video.currentTime) {
  if (pending !== null || video.seeking || video.readyState < 2) return;
  const index = frameAt(time);
  if (index !== shown) showFrame(index);
 }

 function stopFrameCallbacks() {
  if (frameCallback === null) return;
  video.cancelVideoFrameCallback(frameCallback);
  frameCallback = null;
 }

 function watchFrames() {
  if (!video.requestVideoFrameCallback || frameCallback !== null) return;
  frameCallback = video.requestVideoFrameCallback((_, metadata) => {
   frameCallback = null;
   syncFromTime(metadata.mediaTime);
   if (!video.paused) watchFrames();
  });
 }

 function setPlaying(playing) {
  play.textContent = playing ? 'Pause' : 'Play';
  if (playing) watchFrames();
  else stopFrameCallbacks();
 }

 function report(message) {
  error.textContent = message;
  error.hidden = !message;
 }

 async function startPlayback() {
  playAfterSeek = false;
  try {
   report('');
   await video.play();
  } catch (error) {
   if (error.name !== 'AbortError') {
    report('Playback is unavailable in this browser. The MP4 download is available below.');
   }
  }
 }

 function switchRegion() {
  const region = cases.get(select.value);
  if (!region) return;
  video.pause();
  stopFrameCallbacks();
  current = region;
  shown = null;
  const url = new URL(region.movie, base).href;
  video.src = url;
  video.load();
  download.href = url;
  video.setAttribute('aria-label', `${region.title}, paired stress comparison through every axial layer`);
  player.dataset.region = region.id;
  seek.max = String(region.frame_count - 1);
  scanner.replaceChildren(...region.frames.map(frame =>
   new Option(`${frame.native_z_index} · ${frame.native_z_mm.toFixed(3)} mm`, String(frame.index))));
  const first = region.frames[0].native_z_index;
  const last = region.frames[region.frame_count - 1].native_z_index;
  coverage.textContent = `Computed region: native indices ${first}–${last}. The whole CT scan includes slices outside these stress models.`;
  report('');
  setPlaying(false);
  choose(0);
 }

 video.addEventListener('loadedmetadata', applySeek);
 video.addEventListener('loadeddata', finishSeek);
 video.addEventListener('seeked', () => {
  finishSeek();
  if (video.paused) syncFromTime();
 });
 video.addEventListener('timeupdate', () => {
  if (video.paused || !video.requestVideoFrameCallback) syncFromTime();
 });
 video.addEventListener('play', () => setPlaying(true));
 video.addEventListener('pause', () => setPlaying(false));
 video.addEventListener('ended', () => {
  syncFromTime();
  setPlaying(false);
 });
 video.addEventListener('error', () => {
  video.removeAttribute('aria-busy');
  output.textContent = '';
  report('The movie could not load. Use the MP4 download to play it locally.');
  setPlaying(false);
 });
 play.addEventListener('click', () => {
  if (!video.paused || playAfterSeek) {
   playAfterSeek = false;
   video.pause();
   return;
  }
  if (video.ended || selected === current.frame_count - 1) choose(0);
  if (pending !== null) playAfterSeek = true;
  else startPlayback();
 });
 seek.addEventListener('input', () => choose(Number(seek.value)));
 scanner.addEventListener('change', () => choose(Number(scanner.value)));
 previous.addEventListener('click', () => choose(selected - 1));
 next.addEventListener('click', () => choose(selected + 1));
 fullscreen.addEventListener('click', async () => {
  try {
   if (document.fullscreenEnabled) await video.requestFullscreen();
   else video.webkitEnterFullscreen();
  } catch {
   report('Full-screen playback is unavailable. You can open the MP4 separately.');
  }
 });
 select.addEventListener('change', switchRegion);
 switchRegion();
}

function hasNativeLayers(region) {
 if (!region || region.axis !== 'scanner z' || region.frame_count !== 112 || region.fps !== 12 ||
     region.native_pitch_mm !== .018 || region.frames.length !== region.frame_count) return false;
 const first = region.frames[0];
 return Number.isInteger(first.native_z_index) && region.frames.every((frame, index) =>
  frame.index === index && frame.native_z_index === first.native_z_index + index &&
  Math.abs(frame.native_z_mm - first.native_z_mm - index * region.native_pitch_mm) < .0000001 &&
  Math.abs(frame.pts_seconds - index / region.fps) < .0000001 &&
  Math.abs(frame.seek_seconds - (index + .5) / region.fps) < .0000001);
}

async function initLayerMovies() {
 const anchor = select.closest('.local-stress-controls');
 try {
  const record = await readAsset(movieManifest);
  const cases = new Map(record.cases.map(region => [region.id, region]));
  const valid = [...select.options].every(option => hasNativeLayers(cases.get(option.value)));
  if (!valid || record.schema !== 'local-roi-native-axial-movies-v2') {
   throw new Error('Invalid native layer movie catalogue');
  }
  const viewer = createLayerPlayer();
  anchor.after(viewer);
  connectLayerPlayer(viewer, cases);
 } catch {
  const note = document.createElement('p');
  note.className = 'local-layer-error';
  note.textContent = 'The axial-layer viewer could not load. The representative section images remain available below.';
  anchor.after(note);
 }
}

if (select && panel && summary) {
 initStillSections();
 initLayerMovies();
}
