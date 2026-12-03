import {COLORS} from './tree-engine.mjs';
import {GHOST_COPY,GHOST_REFERENCE} from './ghost-lineages.mjs';

const text = {
  en: ['Branch colours', 'Hue identifies the lineage. Lightness follows distance from the source root and saturation follows the share of displayed tips below each branch. The accent shifts toward the youngest displayed descendant. Dated trees use Ma. Topology-only trees use branch steps and the deepest displayed descendant.'],
  de: ['Astfarben', 'Der Farbton kennzeichnet die Abstammungslinie. Die Helligkeit folgt dem Abstand zur Wurzel des Quellbaums, die Sättigung dem Anteil der dargestellten Nachfahren. Der Akzent folgt dem jüngsten gezeigten Nachfahren. Datierte Bäume verwenden Ma, reine Topologien Astschritte und den am tiefsten liegenden Nachfahren.'],
  el: ['Χρώματα κλάδων', 'Η απόχρωση δείχνει τη γενεαλογική γραμμή. Η φωτεινότητα ακολουθεί την απόσταση από τη ρίζα και ο κορεσμός το μερίδιο των εμφανιζόμενων απογόνων. Η χρωματική έμφαση ακολουθεί τον νεότερο απόγονο. Στα χρονολογημένα δέντρα η μονάδα είναι Ma. Στις τοπολογίες χρησιμοποιούνται βήματα και ο βαθύτερος απόγονος.'],
  zh: ['分支配色', '各谱系使用不同色相。亮度随距来源树根的距离变化，饱和度随该分支所含可见末端的比例变化。渐变色调随距最年轻的可见后代末端的距离变化。定年树以百万年计量，纯拓扑树以分支步数计量，并采用最深的可见后代末端。']
};
let activePulse, pending, lastPulse = -Infinity;

function pulse(colour, host) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pending = {colour, host};
  requestAnimationFrame(() => {
    if (!pending) return;
    const next = pending;
    pending = null;
    const now = performance.now();
    if (now - lastPulse < 420) return;
    lastPulse = now;
    activePulse?.remove();
    const overlay = document.createElement('div');
    overlay.className = 'clade-pulse';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.setProperty('--pulse-colour', next.colour);
    (next.host || document.fullscreenElement || document.body).append(overlay);
    activePulse = overlay;
    const remove = () => {
      overlay.remove();
      if (activePulse === overlay) activePulse = null;
    };
    overlay.addEventListener('animationend', remove, {once:true});
    setTimeout(remove, 970);
  });
}

function viewKey(view, meta) {
  return [meta.id, view.root?.data.id, ...view.leaves.map(leaf => leaf.data.id)].join('/');
}

const previousViews = new WeakMap();
export function pulseOnCladeChange(canvas, view, meta) {
  const signature = viewKey(view, meta);
  const previous = previousViews.get(canvas);
  previousViews.set(canvas, signature);
  if (signature === previous || (!previous && canvas.id === 'treeCanvas')) return;
  const counts = new Map();
  for (const {data:{group}} of view.leaves) counts.set(group, (counts.get(group) || 0) + 1);
  let predominant = view.root?.data.group || 'all';
  for (const [group, count] of counts) {
    if (count > (counts.get(predominant) || 0)) predominant = group;
  }
  pulse(COLORS[predominant] || COLORS.all, canvas.closest('dialog[open]'));
}

export function installBranchColourKey(canvas) {
  if (canvas.id !== 'treeCanvas') return;
  const key = document.createElement('details');
  key.className = 'branch-colour-key';
  const title = document.createElement('summary');
  const description = document.createElement('p');
  const ghostDescription = document.createElement('p');
  const method = document.createElement('a');
  method.href = GHOST_REFERENCE;
  method.target = '_blank';
  method.rel = 'noopener';
  method.textContent = 'Benton & Hitchin (1997)';
  key.append(title, description, ghostDescription);
  const visual = canvas.closest('.visual-area');
  visual?.after(key);

  const ghostKey = document.createElement('div');
  ghostKey.className = 'atlas-ghost-key';
  const swatch = document.createElement('span');
  swatch.className = 'atlas-ghost-swatch';
  swatch.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  ghostKey.append(swatch,label);
  visual?.before(ghostKey);
  let dated = true;
  let count = 0;
  function localise() {
    const locale=document.documentElement.lang;
    const [heading, copy] = text[locale] || text.en;
    const ghost=GHOST_COPY[locale]||GHOST_COPY.en;
    title.textContent = heading;
    description.textContent = copy;
    ghostDescription.replaceChildren(ghost.detail+' ',method);
    label.textContent=dated?(count?ghost.label:ghost.empty):ghost.undated;
    ghostKey.title=count?ghost.detail:'';
    swatch.hidden=!count;
  }
  function updateGhostKey(isDated, edgeCount) {
    dated=isDated;
    count=edgeCount;
    ghostKey.dataset.ghostEdgeCount=String(count);
    localise();
  }
  localise();
  new MutationObserver(localise).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});

  // A new category can select the same tips as the previous filter.
  // Keep that change visible without producing a second pulse after a tree update.
  const filters = document.querySelector('#lineageFilters');
  if (!filters) return updateGhostKey;
  let category;
  const scope = () => document.querySelector('#taxonomicScope')?.value || 'all';
  function checkCategory() {
    const lineage = filters.querySelector('[aria-pressed="true"]')?.dataset.lineage;
    if (!lineage) return;
    const next = lineage + '/' + scope();
    if (category && next !== category) pulse(COLORS[lineage] || COLORS.all);
    category = next;
  }
  new MutationObserver(checkCategory).observe(filters, {childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('change', event => {
    if (event.target.id === 'taxonomicScope') checkCategory();
  });
  return updateGhostKey;
}
