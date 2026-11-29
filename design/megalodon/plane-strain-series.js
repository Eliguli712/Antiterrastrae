const panel = document.querySelector('#native-local-mechanics');
const base = new URL('./assets/ct-cavity-mechanics/', import.meta.url);
const seriesURL = new URL('plane-strain-series.json', base);
const controlsURL = new URL('cavity-window-controls.json', base);

async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function display3D(cases, details) {
  const container = document.createElement('div');
  container.className = 'strain-table';
  const table = document.createElement('table');
  table.innerHTML = '<caption>3D window and shape comparison · trace 28</caption><thead><tr><th scope="col">Cavity geometry</th><th scope="col">Window side (mm)</th><th scope="col">Displacement DOFs</th><th scope="col">Equivalent-stress Q95 (MPa)</th><th scope="col">Ratio to filled</th></tr></thead>';
  const body = table.createTBody();
  for (const row of cases) {
    const tr = body.insertRow();
    for (const value of [row.name, row.side_mm.toFixed(3), row.displacement_dof.toLocaleString(),
                         row.porous_vm_q95_MPa.toFixed(3), row.q95_ratio.toFixed(4)]) {
      tr.insertCell().textContent = value;
    }
  }
  container.append(table);
  details.append(container);
}

async function mount() {
  const slot = panel.querySelector('.strain-series-controls');
  const plot = panel.querySelector('.strain-archive-plot');
  const [series, controls] = await Promise.all([read(seriesURL), read(controlsURL)]);
  const values = series.results;
  const original = Math.max(...values.filter(record => record.factor<=8).map(record => record.factor));
  slot.innerHTML = '<div class="strain-field-toolbar"><label>FE element pitch <select name="pitch"></select></label><label>Field <select name="field"><option value="stress">Von Mises stress</option><option value="strain">Axial strain</option></select></label></div><p class="strain-active-result" role="status"></p>';
  const pitch = slot.querySelector('[name="pitch"]');
  const field = slot.querySelector('[name="field"]');
  for (const row of values) {
    const caption = `${(row.element_pitch_mm*1000).toLocaleString(undefined,{maximumFractionDigits:3})} µm${row.factor>original?' · fine mesh':''}`;
    pitch.add(new Option(caption, row.factor));
  }
  pitch.value = values.at(-1).factor;
  const img = plot.querySelector('img');
  const link = plot.querySelector('a');
  const figcaption = plot.querySelector('figcaption');
  const resultText = slot.querySelector('.strain-active-result');
  function update() {
    const record = values.find(row => row.factor===Number(pitch.value));
    const name = field.selectedOptions[0].textContent;
    const url = new URL(record.figures[field.value], base);
    img.width = 1927;
    img.height = 1558;
    img.alt = `Paired local finite-element ${name.toLowerCase()} maps at ${pitch.selectedOptions[0].textContent} for retained and filled CT voids, with and without a seeded crack`;
    img.src = link.href = url;
    figcaption.textContent = `Acquired plane ${series.geometry.source_z_index} · fixed 18 µm specimen mask. Element pitch changes numerical resolution. Arrow directions come from the recorded near-tip fits.`;
    const fmt = value => value.toLocaleString(undefined,{maximumFractionDigits:4,minimumFractionDigits:4});
    const metric = field.value==='strain'?'axial_strain_q95_over_nominal_in_collar':'collar_q95_over_nominal';
    const kind = field.value==='strain'?'Axial strain':'Equivalent stress';
    const angle = record.ct_pores.seeded_crack.face_jump_fit[1].first_kink_deg;
    resultText.textContent = `${kind} Q95 in the uncracked collar · retained ${fmt(record.ct_pores.intact[metric])}×, filled ${fmt(record.filled.intact[metric])}× nominal. Retained-void initial kink ${angle.toFixed(2)}°. ${record.ct_pores.seeded_crack.dofs.toLocaleString()} displacement DOFs with the seeded crack.`;
  }
  pitch.addEventListener('change', update);
  field.addEventListener('change', update);
  update();
  const cases = document.createElement('details');
  cases.className = 'strain-3d-cases';
  cases.innerHTML = '<summary>Compare all eight 3D window and shape controls</summary><p>The 3D audit uses separate 18 µm voxel domains and the same prescribed affine displacement for each comparison. The tabulated equivalent-stress quantile is measured in the two-voxel collar.</p>';
  display3D(controls.cases, cases);
  panel.append(cases);
}

if (panel?.querySelector('.strain-series-controls')) {
  mount().catch(error => console.warn('Plane-strain series:', error.message));
}
