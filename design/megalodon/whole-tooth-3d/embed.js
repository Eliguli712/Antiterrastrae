const disclosure = document.querySelector('.whole-tooth-launch');
const viewer = disclosure.querySelector('iframe');
const summary = disclosure.querySelector('summary');
let observedBody;
let observer;

function fitViewer() {
  if (!disclosure.open || !observedBody) return;
  const height = Math.ceil(observedBody.getBoundingClientRect().height);
  if (height > 0 && viewer.style.height !== `${height}px`) viewer.style.height = `${height}px`;
}

function observeViewer() {
  const child = viewer.contentDocument;
  if (!child?.querySelector('.source-footer') || child.body === observedBody || !window.ResizeObserver) return;
  observer?.disconnect();
  child.documentElement.classList.add('gallery-embedded');
  observedBody = child.body;
  observer = new ResizeObserver(fitViewer);
  observer.observe(observedBody);
  fitViewer();
}

function syncViewer() {
  if (!disclosure.open) return;
  if (!viewer.hasAttribute('src')) viewer.src = viewer.dataset.src;
  viewer.hidden = false;
  observeViewer();
  fitViewer();
}

viewer.addEventListener('load', observeViewer);
disclosure.addEventListener('toggle', syncViewer);
disclosure.querySelector('.whole-tooth-collapse').addEventListener('click', () => {
  disclosure.open = false;
  summary.focus({preventScroll: true});
  summary.scrollIntoView({block: 'nearest'});
});
syncViewer();
