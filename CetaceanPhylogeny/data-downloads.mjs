const distance = document.querySelector('#jc-distance');
const value = document.querySelector('#jc-value');
const download = document.querySelector('#jc-download');
const tableRows = [...document.querySelectorAll('#jc-table tbody tr')];
const bases = ['A', 'C', 'G', 'T'];
let downloadUrl;

function updateTransitionMatrix() {
  const d = Number(distance.value);
  const offDiagonal = -Math.expm1(-4 * d / 3) / 4;
  const diagonal = 1 - 3 * offDiagonal;
  const parameter = d.toFixed(2);
  const csvRows = [['from_to', ...bases]];
  value.value = `d = ${parameter}`;

  for (const [i, row] of tableRows.entries()) {
    const probabilities = bases.map((_, j) => i === j ? diagonal : offDiagonal);
    for (const [j, probability] of probabilities.entries()) {
      row.cells[j + 1].textContent = probability.toFixed(6);
    }
    csvRows.push([bases[i], ...probabilities.map(p => p.toPrecision(16))]);
  }

  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  const csv = csvRows.map(row => row.join(',')).join('\r\n') + '\r\n';
  downloadUrl = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  download.href = downloadUrl;
  download.download = `JC69-transition-d-${parameter}.csv`;
}

distance.addEventListener('input', updateTransitionMatrix);
window.addEventListener('pagehide', event => {
  if (!event.persisted && downloadUrl) URL.revokeObjectURL(downloadUrl);
});
updateTransitionMatrix();


const localeControls = document.getElementById('download-languages');
function setLocale(language) {
  document.documentElement.lang = language;
  document.documentElement.dataset.ui = language;
  document.title = language === 'zh' ? '数据与矩阵下载 | CetaceanPhylogeny' : 'Data and matrix downloads | CetaceanPhylogeny';
  for (const button of localeControls.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.selectLang === language));
  }
  for (const link of document.querySelectorAll('[data-locale-link]')) {
    const target = new URL(link.href);
    target.searchParams.set('lang', language);
    link.href = target;
  }
}
const requested = new URLSearchParams(location.search).get('lang');
setLocale(requested === 'zh' ? 'zh' : 'en');
localeControls.addEventListener('click', event => {
  const button = event.target.closest('[data-select-lang]');
  if (!button) return;
  const language = button.dataset.selectLang;
  setLocale(language);
  const current = new URL(location.href);
  current.searchParams.set('lang', language);
  history.replaceState(null, '', current);
});
localeControls.hidden = false;
