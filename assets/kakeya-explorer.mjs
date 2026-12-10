import {effectiveOpacity, fanSectors, overlapCount, sharedView} from './kakeya-geometry.mjs';

const element = id => document.getElementById(id);
const controls = document.querySelector('.controls');
const order = element('order');
const rotation = element('rotation');
const opacity = element('opacity');
const boundaries = element('boundaries');
const charts = ['left', 'right'].map(side => ({
  canvas: element(side + '-plot'),
  title: element(side + '-title'),
  count: element(side + '-count'),
}));
const legend = document.querySelectorAll('#opacity-legend li');
const format = new Intl.NumberFormat('en');
const pathsByOrder = new Map();
const violet = '#7c3aed';
const background = '#faf8ff';
const keyOffsets = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1]};
let sample = null;
let state;
let frame = 0;

function sectorPaths(orderNumber, sectors) {
  if (!pathsByOrder.has(orderNumber)) {
    pathsByOrder.set(orderNumber, sectors.map(({x, y, start, end}) => {
      const path = new Path2D();
      path.moveTo(x, y);
      path.arc(x, y, 1, start, end);
      path.closePath();
      return path;
    }));
  }
  return pathsByOrder.get(orderNumber);
}

function drawPlot(ctx, size, paths, view, markerScale = 1) {
  const scale = size / view.span;
  const left = size / 2 - view.x * scale;
  const top = size / 2 + view.y * scale;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(scale, -scale);
  ctx.rotate(state.angle);
  ctx.fillStyle = violet;
  ctx.globalAlpha = state.opacity;
  if (state.opacity > 0) for (const path of paths) ctx.fill(path);
  if (state.boundaries) {
    ctx.globalAlpha = .42;
    ctx.strokeStyle = '#54317f';
    ctx.lineWidth = .7 * markerScale / scale;
    for (const path of paths) ctx.stroke(path);
  }
  ctx.restore();
  if (sample) {
    ctx.beginPath();
    ctx.arc(left + sample.x * scale, top - sample.y * scale, 4 * markerScale, 0, 2 * Math.PI);
    ctx.fillStyle = background;
    ctx.fill();
    ctx.lineWidth = 1.5 * markerScale;
    ctx.strokeStyle = '#281b42';
    ctx.stroke();
  }
}

function readControls() {
  const first = Number(order.value);
  const angle = Number(rotation.value) * Math.PI / 180;
  const data = [first, first + 1].map(number => {
    const sectors = fanSectors(number);
    return {number, sectors, paths: sectorPaths(number, sectors)};
  });
  return {first, angle, opacity: Number(opacity.value), boundaries: boundaries.checked,
    data, view: sharedView(data.map(item => item.sectors), angle)};
}

function draw() {
  frame = 0;
  state = readControls();
  const {first, opacity: alpha, data, view, angle} = state;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  element('order-value').value = first;
  element('rotation-value').value = rotation.value + '°';
  element('opacity-value').value = alpha.toFixed(2);
  charts.forEach(({canvas, title, count}, index) => {
    const {number, sectors, paths} = data[index];
    title.textContent = 'Order ' + number;
    count.textContent = `${format.format(sectors.length)} sectors · ${format.format(sectors.length / 3)} fan elements`;
    const size = Math.max(1, Math.round(canvas.clientWidth * dpr));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    drawPlot(canvas.getContext('2d'), size, paths, view, dpr);
  });
  for (const item of legend) {
    item.style.setProperty('--swatch', `rgb(124 58 237 / ${effectiveOpacity(Number(item.dataset.count), alpha)})`);
  }
  if (!sample) {
    element('probe-result').textContent = 'Select a point to see the sector counts.';
    return;
  }
  const summary = data.map(({number, sectors}) => {
    const count = overlapCount(sectors, sample, angle);
    const combined = effectiveOpacity(count, alpha);
    return `Order ${number} · ${format.format(count)} ${count === 1 ? 'sector' : 'sectors'}, ${(combined * 100).toFixed(1)}% ideal opacity`;
  });
  element('probe-result').textContent = `(${sample.x.toFixed(4)}, ${sample.y.toFixed(4)}) · ${summary.join(' · ')}`;
}

function scheduleDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

for (const {canvas} of charts) {
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    const {view} = state;
    sample = {
      x: view.x + ((event.clientX - rect.x) / rect.width - .5) * view.span,
      y: view.y - ((event.clientY - rect.y) / rect.height - .5) * view.span,
    };
    scheduleDraw();
  });
  canvas.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      sample = {x: 0, y: 0};
    } else if (Object.hasOwn(keyOffsets, event.key)) {
      const [east, north] = keyOffsets[event.key];
      const {view} = state;
      const step = view.span * (event.shiftKey ? .05 : .01);
      const limit = (value, center) => Math.max(center - view.span / 2, Math.min(value, center + view.span / 2));
      sample = {x: limit((sample?.x ?? 0) + east * step, view.x), y: limit((sample?.y ?? 0) + north * step, view.y)};
    } else {
      return;
    }
    event.preventDefault();
    scheduleDraw();
  });
}
controls.addEventListener('input', scheduleDraw);
controls.addEventListener('reset', () => {
  sample = null;
  scheduleDraw();
});
const resize = new ResizeObserver(scheduleDraw);
for (const {canvas} of charts) resize.observe(canvas);

element('download').addEventListener('click', () => {
  const image = document.createElement('canvas');
  const plot = 1200;
  image.width = 2 * plot + 72;
  image.height = plot + 125;
  const ctx = image.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, image.width, image.height);
  state.data.forEach(({number, sectors, paths}, index) => {
    const offset = 24 + index * (plot + 24);
    ctx.save();
    ctx.translate(offset, 100);
    drawPlot(ctx, plot, paths, state.view, 2);
    ctx.restore();
    ctx.fillStyle = '#281b42';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.fillText('Order ' + number, offset + 12, 48);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`${format.format(sectors.length)} sectors`, offset + 12, 79);
  });
  const {first} = state;
  image.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kakeya-orders-${first}-and-${first + 1}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
});
draw();
