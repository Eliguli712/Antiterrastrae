const dataUrl = new URL('./data/mpi-benchmark.json', import.meta.url);
const integer = new Intl.NumberFormat('en-US');
const duration = new Intl.NumberFormat('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const elements = document.querySelectorAll('[data-mpi-benchmark]');

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(label, url) {
  const anchor = node('a', label);
  anchor.href = url;
  return anchor;
}

function configuration(level) {
  return `${integer.format(level.ranks)} ranks / ${integer.format(level.nodes)} nodes`;
}

function status(level, torch) {
  if (level.measurement) return level.measurement.build === 'morton_boundary_fix' ?
    'Verified cold run · corrected build' : 'Verified cold run';
  if (level.queued_job_id) return `Retry submitted · job ${level.queued_job_id}`;
  if (level.failed_job_id) return `Failed · job ${level.failed_job_id}`;
  if (level.scheduler_rejected) return 'Rejected by scheduler';
  if (level.nodes > torch.all_listed_nodes) return 'Exceeds Torch capacity';
  if (level.nodes > torch.cpu_only_nodes) return 'Exceeds CPU-only fleet';
  return 'Unmeasured';
}

function addMeasuredBars(measured, output, rowSelected) {
  const chart = node('ul', null, 'mpi-chart');
  chart.setAttribute('aria-label', 'Verified solver elapsed times');
  const longest = Math.max(...measured.map(level => level.measurement.runtime_s));
  for (const level of measured) {
    const row = node('li');
    const button = node('button', null, 'mpi-bar-button');
    button.type = 'button';
    button.dataset.n = level.n;
    const label = node('span', configuration(level), 'mpi-bar-label');
    const track = node('span', null, 'mpi-bar-track');
    const bar = node('span', null, 'mpi-bar');
    bar.style.inlineSize = `${100 * level.measurement.runtime_s / longest}%`;
    track.setAttribute('aria-hidden', 'true');
    track.append(bar);
    button.append(label, track, node('strong', `${duration.format(level.measurement.runtime_s)} s`));
    button.addEventListener('click', () => rowSelected(level));
    row.append(button);
    chart.append(row);
  }
  output.append(chart);
}

function addTable(data, output) {
  const details = node('details', null, 'mpi-layouts');
  details.append(node('summary', 'All 24 MPI configurations'));
  const scroll = node('div', null, 'mpi-table-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('aria-label', 'MPI configurations table');
  const table = node('table');
  const head = table.createTHead().insertRow();
  for (const label of ['n', 'Nodes', 'Ranks', 'Solver time', 'Status']) {
    const cell = node('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const level of data.levels) {
    const row = body.insertRow();
    row.dataset.n = level.n;
    const label = node('th', String(level.n));
    label.scope = 'row';
    row.append(label);
    const time = level.measurement ? `${duration.format(level.measurement.runtime_s)} s` : '—';
    for (const cell of [integer.format(level.nodes), integer.format(level.ranks), time, status(level, data.torch)]) {
      row.insertCell().textContent = cell;
    }
  }
  scroll.append(table);
  details.append(scroll);
  output.append(details);
}

function addSeparateEvidence(data, output) {
  if (!data.separate_evidence.length) return;
  const details = node('details', null, 'mpi-layouts');
  details.append(node('summary', 'Other solve records'));
  const runs = node('ul');
  for (const run of data.separate_evidence) {
    const timing = run.solver_runtime_s
      ? `${duration.format(run.solver_runtime_s)} s solver time`
      : `${run.slurm_elapsed} Slurm elapsed`;
    runs.append(node('li', `${run.experiment} · ${configuration(run)} · ${timing} (Torch job ${run.job_id})`));
  }
  details.append(runs);
  output.append(details);
}

function render(container, data) {
  container.classList.add('mpi-benchmark');
  const title = node('h2', 'Same-domain MPI benchmark · native tooth', 'mpi-title');
  title.id = `${container.id || 'mpi-benchmark'}-title`;
  container.setAttribute('aria-labelledby', title.id);
  const benchmark = data.domain;
  container.append(title, node('p',
    `256³ native voxel subdomain · ${integer.format(benchmark.occupied_voxels)} material voxels · ${integer.format(benchmark.free_dofs)} free displacement DOFs. Cold ParOSol runs used Open MPI TCP at eight ranks per node.`,
    'mpi-description'));
  const measured = data.levels.filter(level => level.measurement);
  const baseline = measured[0];
  const selection = node('p', null, 'mpi-reading');
  selection.setAttribute('aria-live', 'polite');
  const selector = node('select');
  const selectLabel = node('label', 'Inspect configuration', 'mpi-select');
  selectLabel.append(selector);
  for (const level of data.levels) {
    const option = node('option', `n = ${level.n} · ${configuration(level)}`);
    option.value = level.n;
    selector.append(option);
  }
  function select(level) {
    selector.value = level.n;
    const result = level.measurement;
    const description = `n = ${level.n} · ${configuration(level)}. `;
    if (result) {
      const speedup = baseline.measurement.runtime_s / result.runtime_s;
      const efficiency = speedup * baseline.ranks / level.ranks;
      const reference = level === baseline ? 'Reference run.' :
        `${speedup.toFixed(2)}× speedup and ${(100 * efficiency).toFixed(1)}% parallel efficiency relative to n = ${baseline.n}.`;
      const comparison = result.build === 'morton_boundary_fix' ?
        `Corrected Morton partition build. Its four-node control ran in ${duration.format(data.protocol.morton_rebuild_control.runtime_s)} s.` : reference;
      selection.textContent = `${description}${duration.format(result.runtime_s)} s solver time (Torch job ${result.job_id}). ${comparison}`;
      if (result.agreement_url) {
        selection.append(document.createTextNode(' '), link('Saved-field agreement', new URL(result.agreement_url, dataUrl)));
      }
    } else if (level.queued_job_id) {
      const wait=level.after_job_id ? ` It can start after job ${level.after_job_id} ends.` : '';
      const allocation=level.retry_memory_gib_per_node ? ` The retry requests ${level.retry_memory_gib_per_node} GiB per node.` : '';
      const prior=level.failed_job_id ? ` Previous job ${level.failed_job_id}. ${level.failure_detail}` : '';
      selection.textContent = `${description}Retry submitted as Torch job ${level.queued_job_id}. Timing awaits verification.${allocation}${wait}${prior}`;
    } else if (level.failed_job_id) {
      selection.textContent = `${description}Torch job ${level.failed_job_id}. ${level.failure_detail}`;
    } else if (level.scheduler_rejected) {
      selection.textContent = description + level.scheduler_rejected;
    } else if (level.nodes > data.torch.all_listed_nodes) {
      selection.textContent = `${description}This exceeds all ${data.torch.all_listed_nodes} nodes listed for Torch.`;
    } else if (level.nodes > data.torch.cpu_only_nodes) {
      selection.textContent = `${description}This exceeds Torch’s ${data.torch.cpu_only_nodes} CPU-only nodes. It has no verified timing or allocation.`;
    } else {
      selection.textContent = `${description}No verified cold-start timing. Scheduling depends on the allocation and cluster availability.`;
    }
    for (const button of container.querySelectorAll('.mpi-bar-button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.n) === level.n));
    }
    for (const row of container.querySelectorAll('tbody tr')) {
      if (Number(row.dataset.n) === level.n) row.setAttribute('data-selected', '');
      else row.removeAttribute('data-selected');
    }
  }
  selector.addEventListener('change', () => select(data.levels[Number(selector.value) - 1]));
  if (baseline) addMeasuredBars(measured, container, select);
  container.append(selectLabel, selection);
  addTable(data, container);
  addSeparateEvidence(data, container);
  const sources = node('p', null, 'mpi-sources');
  sources.append(
    link('Benchmark data (JSON)', dataUrl.href),
    document.createTextNode(' · '),
    link('Torch hardware inventory', data.torch.hardware_reference),
    document.createTextNode(' · '),
    link('Torch scheduling and allocation', data.torch.scheduling_reference),
  );
  container.append(sources);
  const fastest=measured.reduce((best,level)=>!best||level.measurement.runtime_s<best.measurement.runtime_s?level:best,null);
  select(fastest || data.levels[0]);
}

if (elements.length) {
  fetch(dataUrl)
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(data => elements.forEach(element => render(element, data)))
    .catch(() => elements.forEach(element => {
      element.replaceChildren(node('h2', 'Same-domain MPI benchmark'),
        link('Open the benchmark data', dataUrl.href));
    }));
}
