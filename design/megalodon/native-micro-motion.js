const panel = document.querySelector('#native-micro-motion');
const videos = [...panel.querySelectorAll('.native-micro-panel video')];
const toggle = panel.querySelector('#nativeMicroMotionToggle');
let autoPlayed = false;

function refresh() {
 const running = videos.some(video => !video.paused && !video.ended);
 toggle.textContent = running ? 'Pause all three' : 'Play all three';
 toggle.setAttribute('aria-pressed', String(running));
}

function playFromStart() {
 for (const video of videos) {
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0;
 }
 for (const video of videos) video.play().catch(refresh);
}

for (const video of videos) {
 for (const event of ['play','pause','ended','error']) video.addEventListener(event, refresh);
}
toggle.addEventListener('click', () => {
 autoPlayed = true;
 if (videos.some(video => !video.paused && !video.ended)) videos.forEach(video => video.pause());
 else playFromStart();
});
if ('IntersectionObserver' in window) {
 const grid = panel.querySelector('.native-micro-grid');
 const observer = new IntersectionObserver(entries => {
  const visible = entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .35);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (visible && !autoPlayed && !reduced && !navigator.connection?.saveData) {
   autoPlayed = true;
   playFromStart();
  }
  if (!visible) videos.forEach(video => video.pause());
 }, {threshold:[0,.35]});
 observer.observe(grid);
}
