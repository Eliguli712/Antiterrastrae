const hues = {
  all: 193, archaeocetes: 42, basilosaurids: 27, mysticetes: 173,
  odontocetes: 223, physeteroids: 283, delphinoids: 204, ziphiids: 123, other: 194
};
const crownHues = {
  all: 194, archaeocetes: 181, basilosaurids: 193, mysticetes: 163,
  odontocetes: 220, physeteroids: 235, delphinoids: 204, ziphiids: 181, other: 196,
};

const unit = value => Math.min(1, Math.max(0, value));

export function measureBranchPalette(root, {dated = false, rootAge = root?.data.age} = {}) {
  const metrics = new Map();
  if (!root) return metrics;

  const distance = node => dated ? Math.max(0, rootAge - node.data.age) : node.data.topoDepth;
  function collect(node) {
    const rootDistance = distance(node);
    let terminals = node.children.length ? 0 : 1;
    let furthest = rootDistance;
    for (const child of node.children) {
      const tip = collect(child);
      terminals += tip.terminals;
      furthest = Math.max(furthest, tip.furthest);
    }
    const metric = {rootDistance, terminals, furthest, terminalDistance: furthest - rootDistance};
    metrics.set(node.data.id, metric);
    return metric;
  }

  const {terminals: total, furthest} = collect(root);
  const maximumDistance = Math.max(dated ? rootAge : furthest, 1);
  const scaleCount = Math.log1p(total);

  function colour(node, parentDistance) {
    const metric = metrics.get(node.data.id);
    const role = node.data.crownRole;
    const palette = role ? crownHues : hues;
    const hue = palette[node.data.group] ?? palette.other;
    const id = String(node.data.id || '0');
    const branchOffset = ((node.data.topoDepth || 0) * 7 + id.charCodeAt(id.length - 1)) % 13 - 6;
    function key(position, accent) {
      const depth = unit(position / maximumDistance);
      const near = 1 - unit((metric.furthest - position) / maximumDistance);
      const saturation = (accent === 'stem' ? 21 : 43) + 35 * Math.log1p(metric.terminals) / scaleCount;
      const lightness = (accent === 'transition' ? 71 : accent === 'stem' ? 45 : 48) + 21 * depth + 3 * near;
      const shift = accent === 'transition' ? -18 : branchOffset;
      return `hsl(${Math.round(hue + 18 * near - 9 + shift)}, ${Math.round(saturation)}%, ${Math.round(lightness)}%)`;
    }
    metric.share = metric.terminals / total;
    metric.role = role;
    metric.from = key(parentDistance, role === 'transition' ? 'stem' : role);
    metric.to = key(metric.rootDistance, role);
    for (const child of node.children) colour(child, metric.rootDistance);
  }

  colour(root, distance(root));
  return metrics;
}
