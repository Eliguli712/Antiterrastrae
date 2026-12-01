const launch = document.querySelector('#opal-ray-open');
const dialog = document.querySelector('#opal-ray-dialog');
const host = document.querySelector('#opal-ray-stage');
const asset = {
  url: new URL('./ray-legacy.glb', import.meta.url).href,
  orientation: [0, 0, 0],
};
let panel;
let request = 0;

async function openRayDialog() {
  if (dialog.open) return;
  const opening = ++request;
  dialog.showModal();
  try {
    const {mountRayPanel} = await import('./ray-panel.js');
    if (dialog.open && opening === request) {
      const poster = new URL('./ray-legacy-poster.png', import.meta.url).href;
      panel = mountRayPanel(host, {asset, poster, defaultMaterial: 'opal', lang: 'zh'});
    }
  } catch (error) {
    if (dialog.open && opening === request) {
      host.textContent = '暂时无法启动光线追踪。请关闭此窗口，继续查看原始欧珀模型。';
      console.warn('Legacy Opal ray view could not start.', error);
    }
  }
}

launch.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  void openRayDialog();
});

dialog.addEventListener('close', () => {
  ++request;
  panel?.dispose();
  panel = undefined;
  host.replaceChildren();
  launch.focus();
});

const params = new URLSearchParams(location.search);
if (params.get('ray') === '1') void openRayDialog();
