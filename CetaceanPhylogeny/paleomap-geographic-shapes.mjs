import {projectPoint, wrapLongitude} from './paleomap-renderer.mjs';
import {waterwayDisplayLine} from './paleomap-waterway-detail.mjs';

const tau = Math.PI * 2;

function boundary(a, b, camera) {
  let lower = 0, upper = 1;
  const longitude = wrapLongitude(b.coordinate[0] - a.coordinate[0]);
  const latitude = b.coordinate[1] - a.coordinate[1];
  let point;
  for (let i = 0; i < 20; i++) {
    const halfway = (lower + upper) / 2;
    point = projectPoint(a.coordinate[0] + longitude * halfway, a.coordinate[1] + latitude * halfway, camera);
    if (point.front === a.front) lower = halfway;
    else upper = halfway;
  }
  return point;
}

function globeSegments(coordinates, camera, closed) {
  let points = coordinates.map(coordinate => ({coordinate, ...projectPoint(...coordinate, camera)}));
  if (points.every(p => p.front)) return [{points, clip:false}];
  if (points.every(p => !p.front)) return [];
  if (closed) {
    const outside = points.findIndex(p => !p.front);
    points = [...points.slice(outside), ...points.slice(0, outside + 1)];
  }
  let segment = points[0].front ? [points[0]] : [];
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i-1], b = points[i];
    if (!a.front && b.front) segment.push(boundary(a, b, camera));
    if (b.front) segment.push(b);
    if (a.front && !b.front) {
      segment.push(boundary(a, b, camera));
      segments.push({points:segment, clip:closed});
      segment = [];
    }
  }
  if (segment.length > 1) segments.push({points:segment, clip:false});
  return segments;
}

function flatSegments(coordinates, camera, closed) {
  const worldWidth = camera.flatWidth * 2;
  const points = [];
  let previous;
  for (const coordinate of coordinates) {
    const {x, y} = projectPoint(...coordinate, camera);
    let adjusted = x;
    if (previous !== undefined) adjusted += worldWidth * Math.round((previous - x) / worldWidth);
    points.push({x:adjusted, y});
    previous = adjusted;
  }
  // A ring that winds around a pole spans one whole map width in an
  // unwrapped view. Connect its seam edges along the pole's latitude.
  const first = points[0], last = points.at(-1);
  if (closed && Math.abs(last.x - first.x) > worldWidth / 2) {
    const pole = coordinates.reduce((sum, [, latitude]) => sum + latitude, 0) >= 0 ? 90 : -90;
    const y = projectPoint(camera.longitude, pole, camera).y;
    points.push({x:last.x, y}, {x:first.x, y});
  }
  return [-worldWidth, 0, worldWidth].map(offset => ({
    points:points.map(({x, y}) => ({x:x + offset, y})), clip:false,
  }));
}

function addLine(path, coordinates, camera, closed=false) {
  if (coordinates.length < 2) return;
  const segments = camera.projection === 'flat' ? flatSegments(coordinates, camera, closed) : globeSegments(coordinates, camera, closed);
  for (const {points, clip} of segments) {
    if (points.length < 2) continue;
    const first = points[0];
    path.moveTo(first.x, first.y);
    for (const point of points.slice(1)) path.lineTo(point.x, point.y);
    if (clip) {
      const centerX = camera.width / 2;
      const centerY = camera.height / 2;
      const last = points.at(-1);
      const start = Math.atan2(last.y - centerY, last.x - centerX);
      const end = Math.atan2(first.y - centerY, first.x - centerX);
      const arc = ((end - start + Math.PI + tau) % tau) - Math.PI;
      path.arc(centerX, centerY, camera.radius, start, start + arc, arc < 0);
    }
    if (closed) path.closePath();
  }
}

export function geographicShape(geometry, camera, detail) {
  const path = new Path2D();
  const {type, coordinates} = geometry;
  if (type === 'Point') {
    const {visible, x, y} = projectPoint(...coordinates, camera);
    if (visible) path.arc(x, y, 4.5, 0, tau);
    return {path, filled:true, point:true};
  }
  const trace = (line, closed=false) => addLine(path, detail ? waterwayDisplayLine(line, camera, detail, closed) : line, camera, closed);
  if (type === 'LineString') trace(coordinates);
  if (type === 'MultiLineString') for (const line of coordinates) trace(line);
  if (type === 'Polygon') for (const ring of coordinates) trace(ring, true);
  if (type === 'MultiPolygon') for (const polygon of coordinates) for (const ring of polygon) trace(ring, true);
  return {path, filled:type === 'Polygon' || type === 'MultiPolygon', point:false};
}
