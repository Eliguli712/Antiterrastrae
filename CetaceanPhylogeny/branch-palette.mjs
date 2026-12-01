const hues = {
  all: 193, archaeocetes: 42, basilosaurids: 27, mysticetes: 173,
  odontocetes: 223, physeteroids: 283, delphinoids: 204, ziphiids: 123, other: 194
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
    const hue = hues[node.data.group] ?? hues.other;
    function key(position) {
      const depth = unit(position / maximumDistance);
      const near = 1 - unit((metric.furthest - position) / maximumDistance);
      const saturation = 40 + 42 * Math.log1p(metric.terminals) / scaleCount;
      const lightness = 37 + 30 * depth + 5 * near;
      return `hsl(${Math.round(hue + 24 * near - 12)}, ${Math.round(saturation)}%, ${Math.round(lightness)}%)`;
    }
    metric.share = metric.terminals / total;
    metric.from = key(parentDistance);
    metric.to = key(metric.rootDistance);
    for (const child of node.children) colour(child, metric.rootDistance);
  }

  colour(root, distance(root));
  return metrics;
}
