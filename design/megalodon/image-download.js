const labels = {
  en: ['Save gallery image', 'Download image', 'Close', 'Preparing image…', 'Open full-size image'],
  de: ['Galeriebild speichern', 'Bild herunterladen', 'Schließen', 'Bild wird vorbereitet …', 'Bild in voller Größe öffnen'],
  el: ['Αποθήκευση εικόνας', 'Λήψη εικόνας', 'Κλείσιμο', 'Προετοιμασία εικόνας…', 'Άνοιγμα εικόνας πλήρους μεγέθους'],
  ru: ['Сохранить изображение', 'Скачать изображение', 'Закрыть', 'Подготовка изображения…', 'Открыть полноразмерное изображение']
};
const dialog = document.createElement('dialog');
dialog.className = 'gallery-image-download';
dialog.setAttribute('aria-labelledby', 'gallery-image-download-title');
dialog.innerHTML = `<h2 id="gallery-image-download-title"></h2>
  <p></p><div><a aria-live="polite"></a><form method="dialog"><button autofocus></button></form></div>`;
document.body.append(dialog);
const heading = dialog.querySelector('h2');
const description = dialog.querySelector('p');
const download = dialog.querySelector('a');
const close = dialog.querySelector('button');
let pending;
let heldImage;
let suppressUntil = 0;
let request;
let blobUrl;

function imageAt(event) {
  if (!(event.target instanceof Element)) return null;
  const image = event.target.closest('img');
  if (image) return image;
  const stage = event.target.closest('.native-poster-visible');
  const poster = stage?.querySelector('.native-stage-poster');
  if (!poster) return null;
  const bounds = poster.getBoundingClientRect();
  return event.clientX >= bounds.left && event.clientX <= bounds.right &&
    event.clientY >= bounds.top && event.clientY <= bounds.bottom ? poster : null;
}

function sourceFor(image) {
  const linked = image.closest('a[href]');
  const file = /\.(?:avif|bmp|gif|ico|jpe?g|png|svg|tiff?|webp)$/i;
  const candidate = image.dataset.downloadSrc ||
    (linked && file.test(new URL(linked.href, location.href).pathname) ? linked.href : '') ||
    image.currentSrc || image.getAttribute('src');
  if (!candidate) return null;
  const url = new URL(candidate, document.baseURI);
  return ['http:', 'https:', 'blob:', 'data:'].includes(url.protocol) ? url : null;
}

function configureLink(text, href, name) {
  download.textContent = text;
  download.removeAttribute('href');
  download.removeAttribute('download');
  download.removeAttribute('target');
  if (!href) return;
  download.href = href;
  if (name) download.download = name;
  else download.target = '_blank';
  download.rel = 'noopener noreferrer';
}

async function offerImage(image) {
  if (dialog.open) return;
  const source = sourceFor(image);
  if (!source) return;
  const name = source.protocol === 'data:' ? `gallery-image.${source.pathname.split(/[;,]/)[0].split('/')[1]?.split('+')[0] || 'png'}` :
    source.pathname.split('/').at(-1) || 'gallery-image';
  const [title, save, cancel, preparing, open] = labels[document.documentElement.lang] || labels.en;
  heading.textContent = title;
  description.textContent = image.alt || name;
  close.textContent = cancel;
  const remote = ['http:', 'https:'].includes(source.protocol) && source.origin !== location.origin;
  configureLink(remote ? preparing : save, remote ? null : source.href, name);
  dialog.showModal();
  if (!remote) return;
  const currentRequest = new AbortController();
  request = currentRequest;
  try {
    const response = await fetch(source, {signal: currentRequest.signal});
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw Error('Image unavailable');
    const imageFile = await response.blob();
    if (request !== currentRequest || !dialog.open) return;
    blobUrl = URL.createObjectURL(imageFile);
    configureLink(save, blobUrl, name);
  } catch {
    if (request === currentRequest && dialog.open) configureLink(open, source.href);
  }
}

function cancelHold() {
  clearTimeout(pending?.timer);
  pending = undefined;
}

function openFromPress(image) {
  cancelHold();
  heldImage = image;
  suppressUntil = performance.now() + 800;
  void offerImage(image);
}

document.addEventListener('pointerdown', event => {
  cancelHold();
  heldImage = undefined;
  if (!event.isPrimary || event.button !== 0 || dialog.open) return;
  const image = imageAt(event);
  if (!image || !sourceFor(image)) return;
  const timer = setTimeout(() => openFromPress(image), 550);
  pending = {x: event.clientX, y: event.clientY, timer};
}, {capture: true, passive: true});
document.addEventListener('pointermove', event => {
  if (pending && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) > 10) cancelHold();
}, {capture: true, passive: true});
for (const type of ['pointerup', 'pointercancel', 'dragstart', 'scroll']) {
  document.addEventListener(type, cancelHold, {capture: true, passive: true});
}
window.addEventListener('blur', cancelHold);

document.addEventListener('contextmenu', event => {
  const image = imageAt(event);
  if (!image || !sourceFor(image)) return;
  event.preventDefault();
  openFromPress(image);
}, true);
document.addEventListener('click', event => {
  if (event.detail > 0 && heldImage && performance.now() < suppressUntil && imageAt(event) === heldImage) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}, true);
dialog.addEventListener('close', () => {
  request?.abort();
  request = undefined;
  if (blobUrl) {
    const oldUrl = blobUrl;
    // Give the browser time to consume the URL after activating its download link.
    setTimeout(() => URL.revokeObjectURL(oldUrl), 30000);
    blobUrl = undefined;
  }
});
