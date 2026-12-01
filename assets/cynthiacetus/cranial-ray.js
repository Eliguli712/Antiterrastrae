import {loadChunkedModel} from './chunked-model.js';
import {mountRayPanel} from './ray-panel.js';

const dialog = document.querySelector('#cranial-ray-dialog');
const panel = dialog.querySelector('[data-ray-mount]');
const title = dialog.querySelector('h2');
const supports = dialog.querySelector('[data-ray-supports]');
const switchSource = dialog.querySelector('[data-ray-show-source]');
const supportStatus = dialog.querySelector('[data-ray-support-status]');
let source;
let opener;
let mount;
let supportUrl;
let supportRequest;

function mountGeometry(url) {
  const finish = panel.querySelector("[data-ray-material]")?.value;
  mount?.dispose();
  mount = mountRayPanel(panel, {
    asset: new URL(url, document.baseURI).href,
    poster: source.dataset.poster,
    defaultMaterial: finish ?? (source.dataset.exploreModel.startsWith('print') ? 'bone' : 'opal'),
  });
}

for (const button of document.querySelectorAll('[data-cranial-ray-source]')) {
  button.addEventListener('click', () => {
    opener = button;
    source = button.parentElement.querySelector('[data-explore-model]');
    title.textContent = source.dataset.title;
    supports.hidden = !source.dataset.supportSrc;
    supports.disabled = false;
    supports.setAttribute('aria-pressed', 'false');
    supports.textContent = 'Trace print supports';
    supportStatus.textContent = '';
    dialog.showModal();
    mountGeometry(source.dataset.src);
  });
}

supports.addEventListener('click', async () => {
  if (supports.getAttribute('aria-pressed') === 'true') {
    supports.setAttribute('aria-pressed', 'false');
    supports.textContent = 'Trace print supports';
    mountGeometry(source.dataset.src);
    return;
  }
  const request = new AbortController();
  supportRequest = request;
  supports.disabled = true;
  supportStatus.textContent = 'Loading and verifying support geometry…';
  try {
    const cached = supportUrl;
    const url = cached ?? await loadChunkedModel(source.dataset.supportSrc, {
      signal: request.signal,
      onProgress(received, total) {
        if (!request.signal.aborted) supportStatus.textContent = `Support geometry ${Math.round(received / total * 100)}%`;
      },
    });
    if (request.signal.aborted || !dialog.open || supportRequest !== request) {
      if (!cached) URL.revokeObjectURL(url);
      return;
    }
    supportUrl = url;
    supports.setAttribute('aria-pressed', 'true');
    supports.textContent = 'Hide print supports';
    mountGeometry(supportUrl);
    supportStatus.textContent = '';
  } catch (error) {
    if (!request.signal.aborted) supportStatus.textContent = 'The support asset could not be prepared. The anatomy remains available.';
  } finally {
    if (supportRequest === request) {
      supportRequest = undefined;
      supports.disabled = false;
    }
  }
});

dialog.querySelector('[data-ray-close]').addEventListener('click', () => dialog.close());
switchSource.addEventListener('click', () => {
  const button = source;
  dialog.close();
  button.click();
});
dialog.addEventListener('close', () => {
  supportRequest?.abort();
  supportRequest = undefined;
  mount?.dispose();
  mount = undefined;
  if (supportUrl) URL.revokeObjectURL(supportUrl);
  supportUrl = undefined;
  source = undefined;
  if (!document.querySelector('#model-dialog').open) opener?.focus();
});
