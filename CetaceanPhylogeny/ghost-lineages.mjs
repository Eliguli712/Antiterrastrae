export const GHOST_DASH = [3, 2.5];
export const GHOST_REFERENCE = 'https://doi.org/10.1098/rspb.1997.0123';

export const GHOST_COPY = {
  en: {
    label: 'Ghost lineage',
    detail: 'Muted dashes show a minimum fossil-record gap. The youngest defensible age of the oldest sampled sister fossil is older than the oldest plausible age of the oldest sampled fossil on this side of the split. The marked interval is clipped to the dated branch.',
    undated: 'Ghost intervals require a dated tree.',
    empty: 'No minimum ghost intervals in this view.',
  },
  de: {
    label: 'Geisterlinie',
    detail: 'Gedämpfte Striche zeigen eine Mindestlücke im Fossilbefund. Selbst die jüngste mögliche Datierung des ältesten beprobten Fossils der Schwestergruppe liegt vor dem ältesten möglichen Fossilalter dieser Linie. Markiert ist der Abschnitt auf dem datierten Ast.',
    undated: 'Geisterintervalle erfordern einen datierten Stammbaum.',
    empty: 'In dieser Ansicht sind keine Mindestintervalle für Geisterlinien belegt.',
  },
  el: {
    label: 'Γραμμή-φάντασμα',
    detail: 'Οι αχνές παύλες δείχνουν το ελάχιστο κενό στην απολιθωματική καταγραφή. Ακόμη και η νεότερη δυνατή ηλικία του αρχαιότερου δείγματος του αδελφού κλάδου προηγείται της παλαιότερης δυνατής ηλικίας των δειγμάτων αυτής της γραμμής. Η σήμανση περιορίζεται στον χρονολογημένο κλάδο.',
    undated: 'Τα διαστήματα των γραμμών-φαντασμάτων απαιτούν χρονολογημένο δέντρο.',
    empty: 'Η προβολή αυτή δεν περιέχει ελάχιστα διαστήματα γραμμών-φαντασμάτων.',
  },
  zh: {
    label: '幽灵谱系',
    detail: '低饱和度虚线标示化石记录的最小缺口。姊妹谱系最早化石的最年轻可能年代，仍早于这一谱系最早化石的最古老可能年代。标示仅覆盖有年代标定的分支区间。',
    undated: '推断幽灵区间需要有年代标定的系统树。',
    empty: '当前视图无可标示的最小幽灵区间。',
  },
};

const EPSILON = 1e-7;
const measurements = new WeakMap();

function fossilRange(node) {
  const [younger, older] = node.occurrenceMa || [];
  if (!Number.isFinite(younger) || !Number.isFinite(older) || older <= 0 ||
      younger < 0 || younger > older) return null;
  return {younger, older};
}

function oldestBounds(summaries) {
  let younger = -Infinity;
  let older = -Infinity;
  for (const sample of summaries) {
    if (!sample) continue;
    younger = Math.max(younger, sample.younger);
    older = Math.max(older, sample.older);
  }
  return Number.isFinite(older) ? {younger, older} : null;
}

/**
 * Minimum sister-group gap compatible with the source age bounds.
 * Each returned interval is the intersection with that original, time-scaled
 * edge. Unresolved splits and sides without sampled fossils supply no bound.
 */
export function measureGhostLineages(tree) {
  if (!tree.meta.dated || !tree.root) return new Map();
  if (measurements.has(tree.root)) return measurements.get(tree.root);

  const gaps = new Map();
  function visit(node) {
    const children = node.children || [];
    if (!children.length) return fossilRange(node);

    const samples = children.map(visit);
    if (children.length === 2 && samples.every(Boolean) && Number.isFinite(node.age)) {
      children.forEach((child, index) => {
        if (!Number.isFinite(child.age)) return;
        const olderMa = Math.min(node.age, samples[1 - index].younger);
        const youngerMa = Math.max(child.age, samples[index].older);
        if (olderMa - youngerMa > EPSILON) gaps.set(child.id, {olderMa, youngerMa});
      });
    }
    return oldestBounds(samples);
  }

  visit(tree.root);
  measurements.set(tree.root, gaps);
  return gaps;
}

/** Original edge gaps in older-to-younger order, including hidden score nodes. */
export function ghostSpansOnPath(parent, node, gaps) {
  const spans = [];
  for (let current = node; current; current = current.parent) {
    if (current.id === parent.id) return spans.reverse();
    const gap = gaps.get(current.id);
    if (gap) spans.push(gap);
  }
  return [];
}

export function ghostBranchColour(colour) {
  const hsl = /^hsl\(([\d.-]+), ([\d.]+)%, ([\d.]+)%\)$/.exec(colour);
  if (!hsl) return '#7895a1';
  const [, hue, saturation, lightness] = hsl.map(Number);
  return `hsl(${hue}, ${Math.round(saturation * .42)}%, ${Math.round(lightness * .76)}%)`;
}
