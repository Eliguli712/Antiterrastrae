const panel = document.querySelector('#native-micro-motion');
const grid = panel.querySelector('.native-micro-grid');
const videos = [...grid.querySelectorAll('video')];
const toggle = panel.querySelector('#nativeMicroMotionToggle');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const linkedSeeks = new WeakMap();
// A 25 fps sweep should stay within two frames of the active timeline.
const driftLimit = 2 / 25;
let leader = videos[0];
let visible = false;
let pausedByUser = false;
let active = false;
let attempt = 0;
let preloadTimer;

function refresh() {
 const running = videos.some(video => !video.paused && !video.ended);
 toggle.textContent = running ? 'Pause all three' : 'Play all three';
 toggle.setAttribute('aria-pressed', String(running));
}

function align(force = false) {
 for (const video of videos) {
  if (video === leader || video.error || video.readyState < HTMLMediaElement.HAVE_METADATA) continue;
  const time = Number.isFinite(video.duration) ? Math.min(leader.currentTime, video.duration) : leader.currentTime;
  const delta = Math.abs(video.currentTime - time);
  // Crossing the loop boundary can temporarily put neighboring frames on opposite ends of the timeline.
  const drift = video.loop && Number.isFinite(video.duration) ? Math.min(delta, Math.abs(video.duration - delta)) : delta;
  if (force ? delta < .001 : drift <= driftLimit || video.seeking) continue;
  linkedSeeks.set(video, time);
  video.currentTime = time;
 }
}

function pauseGroup() {
 clearTimeout(preloadTimer);
 preloadTimer = undefined;
 active = false;
 attempt++;
 videos.forEach(video => video.pause());
 refresh();
}

function playGroup(origin = leader) {
 if (active) return;
 clearTimeout(preloadTimer);
 preloadTimer = undefined;
 active = true;
 leader = origin;
 const serial = ++attempt;
 align(true);
 Promise.allSettled(videos.map(video => video.play())).then(results => {
  if (serial !== attempt) return;
  const playable = videos.filter((_, index) => results[index].status === 'fulfilled');
  if (!playable.length) active = false;
  else {
   if (!playable.includes(leader)) leader = playable[0];
   align(true);
  }
  refresh();
 });
}

function canAutoplay() {
 return visible && !document.hidden && !pausedByUser && !reducedMotion.matches && !navigator.connection?.saveData;
}

function prepareAutoplay() {
 if (!canAutoplay() || active) return;
 if (videos.every(video => video.error || video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA)) {
  playGroup();
  return;
 }
 if (preloadTimer !== undefined) return;
 videos.forEach(video => { video.preload = 'auto'; });
 // Preload is a hint. Try starting even when a browser defers one of the clips.
 preloadTimer = setTimeout(() => {
  preloadTimer = undefined;
  if (canAutoplay()) playGroup();
 }, 2000);
}

for (const video of videos) {
 video.addEventListener('play', () => {
  if (!active && !video.paused) {
   pausedByUser = false;
   playGroup(video);
  }
  refresh();
 });
 video.addEventListener('pause', () => {
  if (active && video.paused && !video.error && !video.ended) {
   pausedByUser = true;
   pauseGroup();
  }
  refresh();
 });
 video.addEventListener('seeking', () => {
  const linkedTime = linkedSeeks.get(video);
  if (linkedTime !== undefined && Math.abs(video.currentTime - linkedTime) < .04) return;
  leader = video;
  align(true);
 });
 video.addEventListener('seeked', () => { linkedSeeks.delete(video); });
 video.addEventListener('timeupdate', () => {
  if (video === leader && active && !video.seeking) align();
 });
 video.addEventListener('ratechange', () => {
  for (const peer of videos) {
   if (peer.playbackRate !== video.playbackRate) peer.playbackRate = video.playbackRate;
  }
 });
 video.addEventListener('canplay', prepareAutoplay);
 video.addEventListener('ended', refresh);
 video.addEventListener('error', () => {
  prepareAutoplay();
  refresh();
 });
}

toggle.addEventListener('click', () => {
 pausedByUser = active;
 if (active) pauseGroup();
 else playGroup();
});

if ('IntersectionObserver' in window) {
 const observer = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting && entry.intersectionRatio >= .10;
  if (visible) prepareAutoplay();
  else pauseGroup();
 }, {threshold:[0,.10]});
 observer.observe(grid);
 document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGroup();
  else prepareAutoplay();
 });
}
