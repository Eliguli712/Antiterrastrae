const tau = 2 * Math.PI;
const boundaryTolerance = 64 * Number.EPSILON;
const cache = new Map();

function placementHeight(order) {
  let factorial = 1;
  for (let i = 2; i <= order; i++) factorial *= i;
  const theta = Math.PI / 2 - Math.PI / (3 * factorial);
  const phi = Math.PI / (2 * 3 ** (order - 2));
  return (Math.sin(theta) - (2 / order) * Math.cos(phi) * Math.cos(theta) +
    (2 * (order - 1) / order) * Math.cos(order * theta) * Math.cos(phi)) / 3 ** (order - 3);
}

// Unit-radius circular sectors from Simple_Kayeka_optimized.py, in the source order.
export function fanSectors(order) {
  if (!Number.isInteger(order) || order < 3 || order > 9) throw new RangeError('Order must be between 3 and 9');
  if (cache.has(order)) return cache.get(order);
  const elements = 3 ** (order - 2);
  const height = placementHeight(order);
  const delta = Math.PI / (2 * elements);
  const middle = delta / order;
  const sectors = [];
  const specialDistance = placementHeight(3) * 1.5;
  for (let i = 0; i < elements; i++) {
    const angle = tau * i / elements + (order === 3 ? 0 : Math.PI);
    const distance = order === 3 ? height : i % (3 ** (order - 3)) === 0 ? specialDistance : height / 3;
    const x = distance * Math.sin(angle);
    const y = -distance * Math.cos(angle);
    const left = angle + Math.PI / 2 - middle;
    const right = angle + Math.PI / 2 + middle;
    const reverse = angle - Math.PI / 2;
    sectors.push(
      {x, y, start: left, end: right},
      {x: x + Math.cos(left), y: y + Math.sin(left), start: reverse - delta, end: reverse - middle},
      {x: x + Math.cos(right), y: y + Math.sin(right), start: reverse + middle, end: reverse + delta},
    );
  }
  for (const sector of sectors) {
    sector.startX = Math.cos(sector.start);
    sector.startY = Math.sin(sector.start);
    sector.endX = Math.cos(sector.end);
    sector.endY = Math.sin(sector.end);
  }
  cache.set(order, sectors);
  return sectors;
}

export function overlapCount(sectors, point, rotation) {
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  const x = point.x * cosine + point.y * sine;
  const y = point.y * cosine - point.x * sine;
  let count = 0;
  for (const sector of sectors) {
    const dx = x - sector.x;
    const dy = y - sector.y;
    if (dx * dx + dy * dy <= 1 + boundaryTolerance &&
        sector.startX * dy - sector.startY * dx >= -boundaryTolerance &&
        dx * sector.endY - dy * sector.endX >= -boundaryTolerance) count++;
  }
  return count;
}

export function effectiveOpacity(count, opacity) {
  if (count === 0 || opacity === 0) return 0;
  return opacity === 1 ? 1 : -Math.expm1(count * Math.log1p(-opacity));
}

export function sharedView(orders, rotation) {
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  function include(x, y) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  for (const sectors of orders) for (const sector of sectors) {
    const x = sector.x * cosine - sector.y * sine;
    const y = sector.x * sine + sector.y * cosine;
    const start = sector.start + rotation;
    const end = sector.end + rotation;
    include(x, y);
    include(x + Math.cos(start), y + Math.sin(start));
    include(x + Math.cos(end), y + Math.sin(end));
    for (let k = Math.ceil(start / (Math.PI / 2)); k <= Math.floor(end / (Math.PI / 2)); k++) {
      const angle = k * Math.PI / 2;
      include(x + Math.cos(angle), y + Math.sin(angle));
    }
  }
  return {x: (left + right) / 2, y: (bottom + top) / 2, span: Math.max(right - left, top - bottom) * 1.1};
}
