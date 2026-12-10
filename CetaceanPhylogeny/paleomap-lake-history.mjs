import {baikalEvents, baikalMap} from './paleomap-baikal.mjs';
import {greatLakesEvents, greatLakesMap} from './paleomap-great-lakes.mjs';
import {projectPoint} from './paleomap-renderer.mjs';

const languageIndex = {en:0, zh:1, de:2, el:3};
const regions = {
  baikal:{
    name:['Lake Baikal', '贝加尔湖', 'Baikalsee', 'Λίμνη Βαϊκάλη'],
    color:'#f4b98c',
    events:baikalEvents,
    notes:[
      'Rift geology, seismic surveys and lake cores record different stages of the basin’s development. The present-day depth contours are based on hydrographic surveys.',
      '裂谷地质、地震剖面和湖底钻芯记录了湖盆发展的不同阶段。现代湖底等深线以实测水深为依据。',
      'Riftgeologie, Seismik und Seebohrkerne dokumentieren verschiedene Entwicklungsphasen des Beckens. Heutige Tiefenlinien beruhen auf hydrographischen Vermessungen.',
      'Η γεωλογία του ρήγματος, οι σεισμικές τομές και οι πυρήνες καταγράφουν διαφορετικά στάδια ανάπτυξης της λεκάνης. Οι σύγχρονες ισοβαθείς βασίζονται σε υδρογραφικές αποτυπώσεις.',
    ],
    sources:[
      ['INTAS / Russian Academy of Sciences · modern depth charts', baikalMap.modernContoursURL],
      ['GFZ · Baikal bathymetry archive', baikalMap.bathymetryArchiveURL],
    ],
  },
  greatLakes:{
    name:['North American Great Lakes', '北美五大湖', 'Große Seen Nordamerikas', 'Μεγάλες Λίμνες της Βόρειας Αμερικής'],
    color:'#c4b7fb',
    events:greatLakesEvents,
    ...greatLakesMap,
  },
};

const copy = {
  title:['Formation of the great lakes', '大型湖泊形成史', 'Entstehung großer Seen', 'Σχηματισμός μεγάλων λιμνών'],
  region:['Lake system', '湖泊系统', 'Seensystem', 'Λιμναίο σύστημα'],
  markers:['Show evidence markers on the map', '在地图上显示证据定位点', 'Belegpunkte auf der Karte anzeigen', 'Εμφάνιση σημείων τεκμηρίων στον χάρτη'],
  choose:['Select a phase to move the map to its reference age and location.', '选择一个阶段，把地图定位到对应的参考年代与地点。', 'Eine Phase wählen, um die Karte zu ihrem Referenzalter und Ort zu bewegen.', 'Επιλέξτε μια φάση για να μεταβείτε στην ηλικία και τη θέση αναφοράς.'],
  method:[
    'Markers use modern coordinates to locate survey sites or approximate evidence regions. The sources document former shorelines and the uncertainty of their ages. Ma and ka are millions and thousands of years before present.',
    '定位点采用现代经纬度，标示调查点或年代证据的大致区域。古岸线及其年代不确定性见原始资料。Ma 为百万年，ka 为千年。',
    'Die Punkte verorten Messstellen oder ungefähre Belegregionen in heutigen Koordinaten. Die Quellen dokumentieren alte Ufer und die Unsicherheit ihrer Datierung. Ma und ka bezeichnen Millionen beziehungsweise Tausende Jahre vor heute.',
    'Τα σημεία εντοπίζουν θέσεις έρευνας ή κατά προσέγγιση περιοχές τεκμηρίωσης σε σύγχρονες συντεταγμένες. Οι πηγές τεκμηριώνουν τις παλιές ακτές και την αβεβαιότητα της χρονολόγησής τους. Ma και ka σημαίνουν εκατομμύρια και χιλιάδες χρόνια πριν από σήμερα.',
  ],
  present:['Present', '现今', 'Heute', 'Σήμερα'],
  reference:['Map reference age', '地图定位年代', 'Referenzalter der Karte', 'Ηλικία αναφοράς χάρτη'],
  mapSources:['Source maps and datasets', '原始图件与数据', 'Quellkarten und Datensätze', 'Χάρτες πηγών και σύνολα δεδομένων'],
};

function indexFor(language) {
  return languageIndex[String(language).split('-')[0]] ?? 0;
}

function atAge(event, age) {
  if (event.stage === 'modern') return age === 0;
  const epsilon = 1e-9;
  return age >= event.younger - epsilon && age <= event.older + epsilon;
}

function ageText(event, t, number) {
  if (event.age === 0) return t(copy.present) + ' · 0 Ma';
  const multiplier = event.older < 1 ? 1000 : 1;
  const unit = multiplier === 1000 ? ' ka' : ' Ma';
  if (event.older === event.younger) return '≈ ' + number.format(event.age * multiplier) + unit;
  return number.format(event.older * multiplier) + '–' + number.format(event.younger * multiplier) + unit;
}

function makeNode(name, className, content) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function putLinks(container, sources) {
  container.replaceChildren(...sources.map(([label, href]) => {
    const link = makeNode('a', '', label);
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }));
}

function paintMarkers(ctx, camera, age, language, picked) {
  ctx.save();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const labels = [];
  for (const {events, color} of Object.values(regions)) {
    for (const event of events) {
      if (!atAge(event, age)) continue;
      for (const [[longitude, latitude], name] of event.markers ?? [[event.view, event.title]]) {
        const {x, y, visible} = projectPoint(longitude, latitude, camera);
        if (!visible) continue;
        const active = picked === event.id;
        ctx.beginPath();
        ctx.arc(x, y, active ? 5.5 : 4.3, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.strokeStyle = '#142431';
        ctx.stroke();
        if (active || camera.zoom >= 3) labels.push({x:x+9, y, label:name[language] ?? name[0], color, active});
      }
    }
  }
  labels.sort((a, b) => Number(b.active) - Number(a.active));
  const placed = [];
  for (const {x, y, label, color} of labels) {
    const width = Math.min(ctx.measureText(label).width, Math.max(94, camera.width * .45));
    const left = x + width > camera.width - 5 ? Math.max(5, x - width - 19) : x;
    if (placed.some(other => Math.abs(other.y - y) < 16 && left < other.right && left + width > other.left)) continue;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#142431';
    ctx.strokeText(label, left, y, width);
    ctx.fillStyle = color;
    ctx.fillText(label, left, y, width);
    placed.push({left, right:left+width, y});
  }
  ctx.restore();
}

export function createLakeHistory(host, {focus, requestDraw, language='en'} = {}) {
  if (!host) return {setLanguage(){}, update(){}, paint(){}, snapshot:()=>()=>{}};
  let activeRegion = 'baikal';
  let age = 55;
  let selected;
  const rows = new Map();
  const shell = makeNode('details', 'lake-history');
  const heading = makeNode('summary');
  const regionLabel = makeNode('label', 'lake-history-region');
  const regionCaption = makeNode('span');
  const regionSelect = makeNode('select');
  regionLabel.append(regionCaption, regionSelect);
  const markerLabel = makeNode('label', 'check lake-history-toggle');
  const markerToggle = makeNode('input');
  markerToggle.type = 'checkbox';
  const markerCaption = makeNode('span');
  markerLabel.append(markerToggle, markerCaption);
  const notes = makeNode('p', 'lake-history-notes');
  const instruction = makeNode('p', 'muted fine');
  const timeline = makeNode('ol', 'lake-history-events');
  const detail = makeNode('div', 'lake-history-detail');
  detail.setAttribute('role', 'region');
  const sourceTitle = makeNode('p', 'muted fine');
  const sourceLinks = makeNode('div', 'lake-history-links');
  const method = makeNode('p', 'muted fine');
  shell.append(heading, regionLabel, notes, markerLabel, instruction, timeline, detail, sourceTitle, sourceLinks, method);
  host.append(shell);

  function highlight() {
    const matching=regions[activeRegion].events.filter(event=>atAge(event,age));
    const nearest=matching.reduce((closest,event)=>
      !closest||Math.abs(event.age-age)<Math.abs(closest.age-age)?event:closest,null);
    const current=matching.includes(selected)?selected:nearest;
    for (const [event, button] of rows) {
      if (event === current) button.setAttribute('aria-current', 'time');
      else button.removeAttribute('aria-current');
      button.classList.toggle('lake-history-at-age', atAge(event, age));
      button.classList.toggle('lake-history-selected', selected === event);
    }
  }

  function showDetail(event) {
    detail.hidden = !event;
    if (!event) return;
    const index = indexFor(language);
    const t = translation => translation[index] ?? translation[0];
    detail.setAttribute('aria-label', t(event.title));
    const number = new Intl.NumberFormat(language, {maximumFractionDigits:3});
    const ref = event.age > 0 && event.age < 1 ? number.format(event.age * 1000)+' ka' : number.format(event.age)+' Ma';
    const summary = makeNode('p', '', t(event.summary));
    const reference = makeNode('small', 'muted', t(copy.reference) + ' · ' + ref);
    const links = makeNode('div', 'lake-history-links');
    putLinks(links, event.sources);
    detail.replaceChildren(summary, reference, links);
  }

  function render() {
    const index = indexFor(language);
    const t = translation => translation[index] ?? translation[0];
    const number = new Intl.NumberFormat(language, {maximumFractionDigits:3});
    const region = regions[activeRegion];
    heading.textContent = t(copy.title);
    regionCaption.textContent = t(copy.region);
    regionSelect.replaceChildren(...Object.entries(regions).map(([key, data]) => {
      const option = makeNode('option', '', t(data.name));
      option.value = key;
      return option;
    }));
    regionSelect.value = activeRegion;
    notes.textContent = t(region.notes);
    markerCaption.textContent = t(copy.markers);
    instruction.textContent = t(copy.choose);
    method.textContent = t(copy.method);
    sourceTitle.textContent = t(copy.mapSources);
    putLinks(sourceLinks, region.sources);
    rows.clear();
    timeline.replaceChildren(...region.events.map(event => {
      const row = makeNode('li');
      const button = makeNode('button');
      button.type = 'button';
      button.dataset.lakeEvent = event.id;
      button.append(makeNode('strong', '', ageText(event, t, number)), makeNode('span', '', t(event.title)));
      button.addEventListener('click', () => {
        selected = event;
        markerToggle.checked = true;
        age = event.age;
        const [longitude, latitude] = event.view;
        showDetail(event);
        focus?.({age:event.age, longitude, latitude, zoom:event.zoom});
        highlight();
        requestDraw?.();
      });
      rows.set(event, button);
      row.append(button);
      return row;
    }));
    showDetail(selected);
    highlight();
  }

  regionSelect.addEventListener('change', () => {
    activeRegion = regionSelect.value;
    selected = undefined;
    render();
  });
  markerToggle.addEventListener('change', () => requestDraw?.());
  render();
  return {
    setLanguage(lang) { language = lang; render(); },
    update(value) {
      if (Number.isFinite(value) && value !== age) {
        age = value;
        highlight();
      }
    },
    paint(ctx, camera, options = {}) {
      if (markerToggle.checked) paintMarkers(ctx, camera, options.age ?? age, indexFor(language), selected?.id);
    },
    snapshot() {
      if (!markerToggle.checked) return () => {};
      const index = indexFor(language);
      const picked = selected?.id;
      const fallback = age;
      return (ctx, camera, options = {}) => paintMarkers(ctx, camera, options.age ?? fallback, index, picked);
    },
  };
}
