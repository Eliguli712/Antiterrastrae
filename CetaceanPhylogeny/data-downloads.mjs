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
