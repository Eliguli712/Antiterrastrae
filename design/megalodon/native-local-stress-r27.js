const select = document.querySelector('#localStressCase');
const panel = document.querySelector('#localStressPlanes');
const summary = document.querySelector('#localStressSummary');
const base = new URL('./assets/ct-cavity-local-r27/', import.meta.url);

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
   <p>Move through all 112 layers in scanner z. Each frame compares retained voids and the filled control on the same 18 µm section.</p>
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
   </div>
   <output class="local-layer-readout" for="localNativeLayerIndex" aria-live="off"></output>
   <p class="local-layer-error" role="status" hidden></p>
  </div>
  <div class="batch-downloads local-layer-downloads">
   <a class="local-layer-download" download>Download current sweep · MP4</a>
   <a href="${new URL('roi-native-layer-movies.json', base).href}">All frame coordinates · JSON</a>
   <a href="${new URL('roi-native-layer-replay.zip', base).href}" download>Inputs and replay code · ZIP</a>
  </div>`;
 return player;
}

function connectLayerPlayer(player, cases) {
 const video = player.querySelector('video');
 const seek = player.querySelector('input');
 const output = player.querySelector('output');
 const play = player.querySelector('[data-layer-action="play"]');
 const previous = player.querySelector('[data-layer-action="previous"]');
 const next = player.querySelector('[data-layer-action="next"]');
 const fullscreen = player.querySelector('[data-layer-action="fullscreen"]');
 const error = player.querySelector('.local-layer-error');
 const download = player.querySelector('.local-layer-download');
 let current;
 let frameIndex = 0;
 let pending = null;
 let frameCallback = null;
 fullscreen.hidden = !(document.fullscreenEnabled || video.webkitEnterFullscreen);

 function showFrame(index) {
  const frame = current.frames[index];
  frameIndex = index;
  seek.value = String(index);
  const text = `Layer ${index + 1} / ${current.frame_count} · native index ${frame.native_z_index} · z = ${frame.native_z_mm.toFixed(3)} mm · ${frame.target_void_pixels} selected cavity pixels`;
  output.textContent = text;
  seek.setAttribute('aria-valuetext', text);
  previous.disabled = index === 0;
  next.disabled = index === current.frame_count - 1;
  player.dataset.layerIndex = String(index);
  player.dataset.nativeZIndex = String(frame.native_z_index);
 }

 function timeOf(index) {
  return current.frames[index].seek_seconds;
 }

 function applyPending() {
  if (pending !== null && video.readyState >= 1) {
   const time = timeOf(pending);
   if (!video.seeking && Math.abs(video.currentTime - time) < .001) {
    pending = null;
   } else {
    video.currentTime = time;
   }
  }
 }

 function choose(index) {
  pending = Math.min(Math.max(0, index), current.frame_count - 1);
  showFrame(pending);
  applyPending();
 }

 function syncFromTime(time = video.currentTime) {
  if (pending !== null || video.seeking) return;
  const index = Math.min(current.frame_count - 1, Math.floor(time * current.fps + .00001));
  if (index !== frameIndex) showFrame(index);
 }

 function stopFrameCallbacks() {
  if (frameCallback !== null) {
   video.cancelVideoFrameCallback(frameCallback);
   frameCallback = null;
  }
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

 function switchRegion() {
  const region = cases.get(select.value);
  if (!region) return;
  video.pause();
  stopFrameCallbacks();
  current = region;
  video.poster = new URL(`roi-${region.id}-central.webp`, base).href;
  const url = new URL(region.movie, base).href;
  video.src = url;
  download.href = url;
  video.setAttribute('aria-label', `${region.title}, paired stress comparison through every axial layer`);
  player.dataset.region = region.id;
  seek.max = String(region.frame_count - 1);
  report('');
  setPlaying(false);
  choose(0);
 }

 video.addEventListener('loadedmetadata', applyPending);
 video.addEventListener('seeked', () => {
  if (pending !== null && Math.abs(video.currentTime - timeOf(pending)) < .06) pending = null;
  syncFromTime();
 });
 video.addEventListener('timeupdate', () => syncFromTime());
 video.addEventListener('play', () => setPlaying(true));
 video.addEventListener('pause', () => setPlaying(false));
 video.addEventListener('ended', () => setPlaying(false));
 video.addEventListener('error', () => {
  report('The movie could not load. Use the MP4 download to play it locally.');
  setPlaying(false);
 });
 play.addEventListener('click', async () => {
  if (!video.paused) {
   video.pause();
   return;
  }
  try {
   report('');
   if (video.ended) choose(0);
   await video.play();
  } catch {
   report('Playback is unavailable in this browser. The MP4 download is available below.');
  }
 });
 seek.addEventListener('input', () => {
  video.pause();
  choose(Number(seek.value));
 });
 previous.addEventListener('click', () => {
  video.pause();
  choose(frameIndex - 1);
 });
 next.addEventListener('click', () => {
  video.pause();
  choose(frameIndex + 1);
 });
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

async function initLayerMovies() {
 const anchor = select.closest('.local-stress-controls');
 try {
  const record = await readAsset('roi-native-layer-movies.json');
  const cases = new Map(record.cases.map(region => [region.id, region]));
  const valid = [...select.options].every(option => {
   const region = cases.get(option.value);
   return region && region.frame_count === 112 && region.frames.length === region.frame_count;
  });
  if (!valid || record.schema !== 'local-roi-native-axial-movies-v1') {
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
