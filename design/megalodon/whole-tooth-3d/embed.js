const disclosure = document.querySelector('.whole-tooth-launch');
const viewer = disclosure.querySelector('iframe');

function syncViewer() {
  if (disclosure.open && !viewer.hasAttribute('src')) {
    viewer.src = viewer.dataset.src;
    viewer.hidden = false;
  }
}

disclosure.addEventListener('toggle', syncViewer);
syncViewer();
