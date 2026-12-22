import {slice, chords} from './section-geometry.mjs';

const copy = {
  en: {
    skull: 'Skull', thorax: 'Thorax', flip: 'Keep other side', reset: 'Reset view',
    plane: 'Cut position', probe: 'Probe height', auto: 'Auto probe', stage: '3D cutaway · drag to rotate',
    section: 'Transverse section · drag to measure', span: 'Material thickness along X',
    empty: 'No material on this line', loading: 'Preparing the native mesh…', retry: 'Retry',
    error: 'The section could not be loaded.', flat: '3D unavailable. The original section and measurements are still active.',
    note: 'Choose a point on the section to measure the nearest continuous span along the horizontal line. The amber segment excludes gaps. Values are millimetres on the 1:10 CAD model and do not measure cortical bone. The cut and measurements use the original triangles. Only the translucent guide is simplified.',
    source: 'Geometry and method', next: 'Next span',
  },
  de: {
    skull: 'Schädel', thorax: 'Brustkorb', flip: 'Andere Seite zeigen', reset: 'Ansicht zurücksetzen',
    plane: 'Schnittposition', probe: 'Messhöhe', auto: 'Automatisch', stage: '3D-Schnitt · Ziehen zum Drehen',
    section: 'Querschnitt · Ziehen zum Messen', span: 'Materialstärke in X-Richtung',
    empty: 'Kein Material auf der Messlinie', loading: 'Originalnetz wird vorbereitet…', retry: 'Erneut versuchen',
    error: 'Der Schnitt konnte nicht geladen werden.', flat: '3D nicht verfügbar. Querschnitt und Messung bleiben aktiv.',
    note: 'Wählen Sie einen Punkt im Schnitt. Die orangefarbene Strecke zeigt den nächsten zusammenhängenden Materialabschnitt auf der Messlinie. Alle Maße in Millimetern beziehen sich auf das CAD-Modell im Maßstab 1:10, nicht auf die Kortikalis. Schnitt und Messung nutzen die Originaldreiecke. Nur die transparente Orientierungshilfe ist vereinfacht.',
    source: 'Geometrie und Methode', next: 'Nächste Strecke',
  },
  el: {
    skull: 'Κρανίο', thorax: 'Θώρακας', flip: 'Άλλη πλευρά', reset: 'Επαναφορά',
    plane: 'Θέση τομής', probe: 'Ύψος μέτρησης', auto: 'Αυτόματη μέτρηση', stage: 'Τρισδιάστατη τομή · Σύρετε για περιστροφή',
    section: 'Εγκάρσια τομή · Σύρετε για μέτρηση', span: 'Πάχος υλικού στον άξονα Χ',
    empty: 'Δεν υπάρχει υλικό στη γραμμή', loading: 'Προετοιμασία του αρχικού πλέγματος…', retry: 'Επανάληψη',
    error: 'Η τομή δεν φορτώθηκε.', flat: 'Η τρισδιάστατη προβολή δεν είναι διαθέσιμη. Η τομή και οι μετρήσεις παραμένουν ενεργές.',
    note: 'Επιλέξτε ένα σημείο στην τομή. Το πορτοκαλί τμήμα δείχνει το πλησιέστερο συνεχές μήκος υλικού στην οριζόντια γραμμή, χωρίς κενά. Οι τιμές σε χιλιοστά αφορούν το μοντέλο CAD σε κλίμακα 1:10 και όχι το πάχος του φλοιώδους οστού. Η τομή και οι μετρήσεις χρησιμοποιούν τα αρχικά τρίγωνα. Μόνο το ημιδιαφανές περίγραμμα είναι απλοποιημένο.',
    source: 'Γεωμετρία και μέθοδος', next: 'Επόμενο τμήμα',
  },
  zh: {
    skull: '头骨', thorax: '胸廓', flip: '保留另一侧', reset: '重置视图',
    plane: '剖切位置', probe: '测量线高度', auto: '自动选线', stage: '三维剖切 · 拖动旋转',
    section: '横截面 · 拖动测量', span: '沿 X 轴的材料厚度',
    empty: '测量线未穿过实体', loading: '正在准备原始网格…', retry: '重试',
    error: '无法载入剖切模型。', flat: '三维显示暂不可用，仍可查看原始截面和测量厚度。',
    note: '在截面上点选或拖动，橙线标出同一部件中距选点最近的一段连续材料，空隙不计入厚度。读数以 1:10 CAD 模型的毫米尺寸为准，不能据此推断真实骨皮质厚度。剖切与测量始终使用原始三角面，仅半透明参照轮廓采用简化网格。',
    source: '网格来源与测量方法', next: '下一段',
  },
};
const lang = document.documentElement.lang.split('-')[0];
const t = copy[lang] || copy.en;
const lab = document.querySelector('#section-lab');
const host = lab.querySelector('.section-lab');
const $ = selector => host.querySelector(selector);
const format = new Intl.NumberFormat(lang, {minimumFractionDigits: 2, maximumFractionDigits: 2});
const mm = value => format.format(value * 1000) + ' mm';
const clamp = n => Math.min(1, Math.max(0, n));
const initial = {skull: 650, thorax: 250};
host.innerHTML = `
  <div class="section-toolbar">
    <div class="section-switch"><button type="button" data-part="skull">${t.skull}</button><button type="button" data-part="thorax">${t.thorax}</button></div>
    <div class="section-switch"><button type="button" data-flip>${t.flip}</button><button type="button" data-reset>${t.reset}</button></div>
  </div>
  <p role="status"></p>
  <div data-content hidden>
    <div class="section-settings">
      <label>${t.plane}<output for="section-plane"></output><input id="section-plane" type="range" min="1" max="999" value="650" step="1"></label>
      <label>${t.probe}<output for="section-probe"></output><input id="section-probe" type="range" min="0" max="1000" value="500" step="1"></label>
      <button type="button" data-auto aria-pressed="true">${t.auto}</button>
    </div>
    <div class="section-layout">
      <div class="section-space"><canvas aria-label="${t.stage}"></canvas><span class="section-caption">${t.stage}</span></div>
      <div class="section-drawing"><canvas aria-label="${t.section}"></canvas><span class="section-caption">${t.section}</span></div>
    </div>
    <div class="section-meter"><span>${t.span}</span><output id="section-thickness" for="section-plane section-probe"></output><button type="button" data-next>${t.next}</button></div>
  </div>
  <div class="section-footer"><p>${t.note}</p><a href="./assets/cynthiacetus/section-sources.json">${t.source}</a></div>`;
const plane = $('#section-plane'), probe = $('#section-probe');
const drawing = $('.section-drawing canvas'), canvas = $('.section-space canvas');
const g = drawing.getContext('2d');
const status = $('[role=status]'), thickness = $('#section-thickness');
let region, worker, model, stage, stagePromise, section, mapping;
let side, probeX, selected, ranges, auto = true, frame = 0;

function requestDraw() {
  if (model && lab.open && !frame) frame = requestAnimationFrame(draw);
}
function setAuto(enabled) {
  auto = enabled;
  $('[data-auto]').setAttribute('aria-pressed', String(auto));
}
function reset() {
  if (!model) return;
  side = region === 'skull' ? -1 : 1;
  plane.value = initial[region];
  probeX = 0;
  setAuto(true);
  section = null;
  stage?.set(model, side);
  requestDraw();
}
function draw() {
  frame = 0;
  if (!model || !lab.open) return;
  const {min, max} = model.bounds;
  const y = min[1] + (max[1] - min[1]) * plane.valueAsNumber / 1000;
  if (section?.y !== y) section = slice(model, y);
  const dz = max[2] - min[2];
  let z = min[2] + dz * probe.valueAsNumber / 1000;
  if (auto && section.sections.length) {
    // Try the centre, then alternate above and below until material is hit.
    const mid = section.low + .55 * (section.high - section.low);
    for (let j = 0; j < 64; j++) {
      const trial = mid + ((j % 2 ? j + 1 : -j) / 128) * (section.high - section.low);
      if (chords(section, trial).length) {z = trial; break;}
    }
    probe.value = Math.round(1000 * clamp((z - min[2]) / dz));
  }
  ranges = chords(section, z).sort((a, b) => a.left - b.left);
  selected = ranges.reduce((best, r) => {
    const distance = s => Math.max(0, s.left - probeX, probeX - s.right);
    return !best || distance(r) < distance(best) ? r : best;
  }, null);
  $('[data-next]').disabled = ranges.length < 2;
  $('output[for=section-plane]').value = mm(y - min[1]);
  $('output[for=section-probe]').value = mm(z - min[2]);
  thickness.value = selected ? selected.name.split('_')[0] + ' · ' + mm(selected.right - selected.left) : t.empty;
  paint(min, max, z);
  stage?.draw(y);
  host.dataset.y = y;
  host.dataset.z = z;
  host.dataset.span = selected ? selected.right - selected.left : '';
  host.dataset.ready = region;
}

function paint(min, max, z) {
  const w = drawing.clientWidth, h = drawing.clientHeight;
  if (!w || !h) return;
  const dpi = Math.min(2, devicePixelRatio || 1);
  if (drawing.width !== Math.round(w * dpi) || drawing.height !== Math.round(h * dpi)) {
    drawing.width = Math.round(w * dpi); drawing.height = Math.round(h * dpi);
  }
  const scale = Math.min((w - 36) / (max[0] - min[0]), (h - 64) / (max[2] - min[2]));
  const cx = w / 2 - side * scale * (min[0] + max[0]) / 2;
  const cy = h / 2 + scale * (min[2] + max[2]) / 2;
  mapping = {cx, cy, scale};
  const X = x => cx + side * scale * x, Z = value => cy - value * scale;
  g.setTransform(dpi, 0, 0, dpi, 0, 0);
  g.clearRect(0, 0, w, h);
  const unit = region === 'skull' ? .005 : .01;
  const step = unit * scale;
  g.lineWidth = .7;
  g.strokeStyle = '#284344';
  g.beginPath();
  for (let x = cx % step; x < w; x += step) {g.moveTo(x, 0); g.lineTo(x, h);}
  for (let v = cy % step; v < h; v += step) {g.moveTo(0, v); g.lineTo(w, v);}
  g.stroke();
  g.lineWidth = 1.15; g.lineJoin = 'round';
  g.fillStyle = '#83b4a8'; g.strokeStyle = '#d7eee2';
  for (const {loops} of section.sections) {
    g.beginPath();
    for (const loop of loops) {
      g.moveTo(X(loop[0]), Z(loop[1]));
      for (let i = 2; i < loop.length; i += 2) g.lineTo(X(loop[i]), Z(loop[i + 1]));
      g.closePath();
    }
    g.fill('evenodd'); g.stroke();
  }
  const row = Z(z);
  g.strokeStyle = '#eeb771'; g.lineWidth = 1;
  g.setLineDash([4, 4]);
  g.beginPath(); g.moveTo(0, row); g.lineTo(w, row); g.stroke(); g.setLineDash([]);
  for (const segment of ranges) {
    const left = X(segment.left), right = X(segment.right);
    g.lineWidth = segment === selected ? 4 : 2;
    g.strokeStyle = segment === selected ? '#ffae53' : '#fff4de';
    g.beginPath(); g.moveTo(left, row); g.lineTo(right, row); g.stroke();
    if (segment === selected) {
      g.lineWidth = 1.75;
      g.beginPath();
      for (const x of [left, right]) {g.moveTo(x, row - 7); g.lineTo(x, row + 7);}
      g.stroke();
    }
  }
  g.lineWidth = 1.25; g.strokeStyle = g.fillStyle = '#b5cec4';
  g.beginPath(); g.moveTo(15, h - 18); g.lineTo(15, h - 13);
  g.lineTo(15 + step, h - 13); g.lineTo(15 + step, h - 18); g.stroke();
  g.font = '12px system-ui'; g.fillText(Math.round(1000 * unit) + ' mm', 22 + step, h - 10);
  g.fillText(side > 0 ? 'X →' : '← X', w - 42, h - 10);
}
function point(event) {
  if (!mapping || !model) return;
  const r = drawing.getBoundingClientRect(), {cx, cy, scale} = mapping;
  const {min, max} = model.bounds;
  probeX = side * (event.clientX - r.left - cx) / scale;
  probe.value = Math.round(clamp(((cy - (event.clientY - r.top)) / scale - min[2]) / (max[2] - min[2])) * 1000);
  setAuto(false); requestDraw();
}
drawing.onpointerdown = event => {drawing.setPointerCapture(event.pointerId); point(event);};
drawing.onpointermove = event => {if (drawing.hasPointerCapture(event.pointerId)) point(event);};
plane.oninput = requestDraw;
probe.oninput = () => {setAuto(false); requestDraw();};
$('[data-auto]').onclick = () => {setAuto(!auto); requestDraw();};
$('[data-reset]').onclick = reset;
$('[data-flip]').onclick = () => {side *= -1; stage?.flip(); requestDraw();};
$('[data-next]').onclick = () => {
  if (!ranges?.length) return;
  const next = ranges[(ranges.indexOf(selected) + 1) % ranges.length];
  probeX = (next.left + next.right) / 2;
  requestDraw();
};

function failed(error) {
  console.warn('Section viewer:', error);
  worker?.terminate();
  worker = null; region = null; model = null;
  status.textContent = t.error + ' ';
  const retry = document.createElement('button');
  retry.type = 'button'; retry.textContent = t.retry;
  retry.onclick = () => load($('[data-part][aria-pressed=true]').dataset.part);
  status.append(retry);
}
function load(name) {
  if (region === name) return;
  worker?.terminate();
  model = null; region = name;
  delete host.dataset.ready;
  $('[data-content]').hidden = true;
  $('[data-flip]').disabled = $('[data-reset]').disabled = true;
  for (const button of host.querySelectorAll('[data-part]')) button.setAttribute('aria-pressed', String(button.dataset.part === name));
  status.textContent = t.loading;
  if (!stagePromise) {
    stagePromise = import('./section-stage.mjs').then(module => module.makeStage(canvas, requestDraw))
      .catch(error => {console.warn('3D section unavailable:', error); return null;});
  }
  try {
    const active = worker = new Worker(new URL('./section-worker.mjs', import.meta.url), {type: 'module'});
    active.onerror = event => {if (worker === active) failed(event.message);};
    active.onmessage = async ({data}) => {
      if (worker !== active) return;
      if (data.error) return failed(data.error);
      active.terminate();
      stage = await stagePromise;
      if (worker !== active) return;
      worker = null; model = data;
      status.textContent = stage ? '' : t.flat;
      $('[data-flip]').hidden = $('.section-space').hidden = !stage;
      $('.section-layout').classList.toggle('no-webgl', !stage);
      $('[data-content]').hidden = false;
      $('[data-flip]').disabled = $('[data-reset]').disabled = false;
      reset();
    };
    active.postMessage(name);
  } catch (error) {failed(error);}
}
for (const button of host.querySelectorAll('[data-part]')) button.onclick = () => load(button.dataset.part);
new ResizeObserver(requestDraw).observe(drawing);
function expand() {
  if (location.hash === '#section-lab') {
    lab.open = true;
    requestAnimationFrame(() => lab.scrollIntoView({block: 'start'}));
  }
}
function opened() {
  if (!lab.open) return;
  if (!region) load('skull');
  else requestDraw();
}
lab.addEventListener('toggle', opened);
window.addEventListener('hashchange', expand);
expand();
opened();
