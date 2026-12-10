import {baikalGeometry} from './paleomap-baikal-geometry.mjs';
import {greatLakesGeometry} from './paleomap-great-lakes-geometry.mjs';
import {pebasGeometry} from './paleomap-pebas-geometry.mjs';
import {messinianRegion} from './paleomap-messinian-evidence.mjs';
import {eurasianBasins} from './paleomap-eurasian-seas.mjs';
import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {locatePoint, projectPoint} from './paleomap-renderer.mjs';

const tau = Math.PI * 2;
const langIndex = {en:0, zh:1, de:2, el:3};
const regions = {
  ...eurasianBasins,
  messinian:messinianRegion,
  baikal:{name:['Lake Baikal','贝加尔湖','Baikalsee','Λίμνη Βαϊκάλη'], data:baikalGeometry},
  greatLakes:{name:['North American Great Lakes','北美五大湖','Große Seen Nordamerikas','Μεγάλες Λίμνες της Βόρειας Αμερικής'], data:greatLakesGeometry},
  pebas:{name:['Pebas wetlands and freshwater rivers','佩巴斯湿地与淡水水系','Pebas-Feuchtgebiet und Süßwasserflüsse','Υγρότοποι Pebas και ποτάμια γλυκού νερού'], data:pebasGeometry},
};
const certaintyColor={evidence:'#7bffe3',inferred:'#ffbd65'};
const text = {
  title:['Lake outlines and freshwater networks','湖泊轮廓与淡水水系','Seeumrisse und Süßwassernetze','Λιμναία περιγράμματα και δίκτυα γλυκού νερού'],
  layer:['Show lake and river layers','显示湖泊与河网图层','Seen und Flüsse anzeigen','Εμφάνιση λιμνών και ποταμών'],
  region:['Watershed','水系区域','Gewässerregion','Υδρογραφική περιοχή'],
  all:['All watersheds','全部水系','Alle Gewässerregionen','Όλες οι υδρογραφικές περιοχές'],
  hint:['Click a feature for its dates and sources. Dashed lines show inferred extent or routes. At closer zooms, the Pebas curves show schematic detail.',
    '点击图层要素查看年代与来源。虚线表示推测范围或路径。佩巴斯的曲线随缩放显示不同尺度的示意细节。',
    'Zeitangaben und Quellen sind per Klick zugänglich. Gestrichelte Linien zeigen abgeleitete Ausdehnungen oder Verläufe. Die Pebas-Kurven zeigen beim Zoomen schematische Details.',
    'Ἐπιλέξτε ἕνα στοιχεῖο γιὰ χρονολογίες καὶ πηγές. Οἱ διακεκομμένες γραμμὲς δείχνουν ἐκτιμώμενα ὅρια ἢ διαδρομές. Μὲ τὴ μεγέθυνση, οἱ καμπύλες Πέμπας δείχνουν σχηματικὲς λεπτομέρειες.'],
  noPhase:['No layer for this age in the selected watershed.','此年代在所选水系没有可显示的图层。','Für dieses Alter gibt es in der gewählten Region keine Ebene.','Δεν υπάρχει επίπεδο για αυτή την ηλικία στην επιλεγμένη περιοχή.'],
  evidence:['Source geometry or documented location','来源几何或有资料支持的位置','Quellgeometrie oder belegter Ort','Γεωμετρία πηγής ή τεκμηριωμένη θέση'],
  inferred:['Interpretive reconstruction','解释性重建','Interpretierende Rekonstruktion','Ερμηνευτική αναπαράσταση'],
  inspect:['Inspect a feature','查看图层要素','Element untersuchen','Εξέταση στοιχείου'],
  present:['Present','现今','Heute','Σήμερα'],
};

function localization(lang) {
  const index = langIndex[String(lang).split('-')[0]] ?? 0;
  return names => Array.isArray(names) ? names[index] ?? names[0] : names ?? '';
}

function atAge(feature, age) {
  const {older, younger} = feature.properties;
  return age >= younger - 1e-9 && age <= older + 1e-9;
}

function activeFeatures(age, selected) {
  return Object.entries(regions).flatMap(([key, {data}]) =>
    selected === 'all' || selected === key
      ? data.features.filter(feature => atAge(feature, age)).map(feature => ({feature, color:certaintyColor[feature.properties.certainty]}))
      : []);
}

function shapeCache() {
  let view, features, geometry = [];
  return (camera, list, age) => {
    const cameraKey = [camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection,
      camera.reliefScale,camera.reliefScale ? age : 0].join(':');
    const featureKey = list.map(({feature}) => feature.properties.id).join(':');
    if (cameraKey !== view || featureKey !== features) {
      view = cameraKey;
      features = featureKey;
      geometry = list.map(item => {
        const {geometry,properties} = item.feature;
        const detail = properties.certainty === 'inferred' && properties.detail ? {id:properties.id,kind:properties.detail} : undefined;
        return {...item, ...geographicShape(geometry, camera, detail)};
      });
      geometry.sort((a, b) => Number(a.point) - Number(b.point) || Number(b.filled) - Number(a.filled));
    }
    return geometry;
  };
}

function renderShapes(ctx, camera, shapes, picked) {
  ctx.save();
  const boundary = new Path2D();
  if (camera.projection === 'flat') {
    const south = projectPoint(camera.longitude, -90, camera).y;
    boundary.rect(camera.width/2 - camera.flatWidth, south - 2 * camera.flatHeight, 2 * camera.flatWidth, 2 * camera.flatHeight);
  } else {
    boundary.arc(camera.width/2, camera.height/2, camera.radius, 0, tau);
  }
  ctx.clip(boundary);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const {feature, color, path, filled, point} of shapes) {
    const {id, kind, certainty} = feature.properties;
    const selected = id === picked;
    const interpreted = certainty === 'inferred';
    const channel = kind === 'channel' || kind === 'outlet';
    ctx.fillStyle = ctx.strokeStyle = color;
    if (filled) {
      ctx.globalAlpha = point ? .98 : selected ? .35 : interpreted ? .19 : .30;
      ctx.fill(path, 'evenodd');
    }
    if (channel && feature.properties.detail) {
      ctx.globalAlpha = selected ? .26 : .15;
      ctx.setLineDash([]);
      ctx.lineWidth = Math.min(14,2.4 + Math.log2(Math.max(1,camera.zoom)) * 1.55);
      ctx.stroke(path);
    }
    ctx.globalAlpha = selected ? 1 : interpreted ? .86 : .94;
    ctx.setLineDash(interpreted && !point ? (channel ? [4, 2.5] : [5, 4]) : []);
    ctx.lineWidth = point ? 1.25 : selected ? 2.7 : channel ? 2.1 : 1.45;
    ctx.stroke(path);
  }
  ctx.restore();
}

function node(name, className, content) {
  const item = document.createElement(name);
  item.className = className;
  item.textContent = content;
  return item;
}

function ageLabel({older,younger}, t, locale) {
  if (older === 0 && younger === 0) return t(text.present) + ' · 0 Ma';
  const factor = older < 1 ? 1000 : 1;
  const unit = factor === 1000 ? ' ka' : ' Ma';
  const format = new Intl.NumberFormat(locale, {maximumFractionDigits:3});
  const oldAge = format.format(older * factor);
  return (older === younger ? oldAge : oldAge + '–' + format.format(younger * factor)) + unit;
}

export function createLakeOverlays(host, {requestDraw, popup, language='en'} = {}) {
  if (!host) return {setLanguage(){},show(){},paint(){},hit:()=>null,open(){},snapshot:()=>()=>{}};
  let picked;
  let viewAge = 55;
  let listKey = '';
  const cached = shapeCache();
  let hitContext;
  const shell = node('details', 'lake-overlays', '');
  const heading = node('summary', '', '');
  const toggleLabel = node('label', 'check lake-overlay-toggle', '');
  const toggle = node('input', '', '');
  toggle.type = 'checkbox';
  toggle.checked = true;
  const toggleText = node('span', '', '');
  toggleLabel.append(toggle, toggleText);
  const regionLabel = node('label', 'lake-overlay-region', '');
  const regionText = node('span', '', '');
  const region = node('select', '', '');
  regionLabel.append(regionText, region);
  const hint = node('p', 'muted fine', '');
  const legend = node('ul','lake-overlay-legend','');
  const keys = Object.keys(certaintyColor).map(certainty=>{
    const entry=node('li','','');
    entry.dataset.certainty=certainty;
    entry.style.setProperty('--evidence-color',certaintyColor[certainty]);
    legend.append(entry);
    return {entry,certainty};
  });
  const inspectLabel = node('label', 'lake-overlay-region', '');
  const inspectText = node('span', '', '');
  const inspect = node('select', '', '');
  inspectLabel.append(inspectText, inspect);
  const empty = node('p', 'muted fine', '');
  const detail = node('div', 'lake-history-detail', '');
  detail.setAttribute('role', 'region');
  shell.append(heading, toggleLabel, regionLabel, legend, hint, inspectLabel, empty, detail);
  host.append(shell);

  function option(value, label) {
    const entry = node('option', '', label);
    entry.value = value;
    return entry;
  }

  function writeDetail() {
    detail.hidden = !picked;
    if (!picked) {popup?.close('lake');return;}
    const t = localization(language);
    const props = picked.properties;
    detail.setAttribute('aria-label', t(props.title));
    const title = node('strong', '', t(props.title));
    const age = node('p','muted fine',ageLabel(props, t, language) + ' · ' +
      t(props.certainty === 'inferred' ? text.inferred : text.evidence));
    const note = node('p','',t(props.note));
    const links = node('div','lake-history-links','');
    for (const [label, href] of props.sources ?? []) {
      const link = node('a','',t(label));
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener';
      links.append(link);
    }
    detail.replaceChildren(title,age,note,links);
    if(popup?.isOpen('lake'))popup.update('lake',t(props.title),popupContent());
  }

  function refresh() {
    const t = localization(language);
    const entries = toggle.checked ? activeFeatures(viewAge, region.value) : [];
    if(picked&&!entries.some(({feature})=>feature===picked)){
      picked=undefined;
      writeDetail();
    }
    const key = [language,toggle.checked,region.value,...entries.map(({feature})=>feature.properties.id)].join(':');
    if (key === listKey) return;
    listKey = key;
    inspect.replaceChildren(option('',t(text.inspect)), ...entries.map(({feature}) =>
      option(feature.properties.id,t(feature.properties.title))));
    inspect.value = picked?.properties.id ?? '';
    inspectLabel.hidden = !entries.length;
    empty.hidden = Boolean(entries.length) || !toggle.checked;
  }

  function setLanguage(lang) {
    const t = localization(lang);
    language = lang;
    heading.textContent = t(text.title);
    toggleText.textContent = t(text.layer);
    regionText.textContent = t(text.region);
    hint.textContent = t(text.hint);
    for(const {entry,certainty} of keys)entry.textContent=t(text[certainty]);
    inspectText.textContent = t(text.inspect);
    empty.textContent = t(text.noPhase);
    const current = region.value || 'all';
    region.replaceChildren(option('all',t(text.all)),...Object.entries(regions).map(([id, data]) => option(id,t(data.name))));
    region.value = current;
    refresh();
    writeDetail();
  }

  function popupContent() {
    const copy=detail.cloneNode(true);
    copy.firstElementChild.remove();
    return copy;
  }

  function open(feature,{at,from=inspect}={}) {
    if (!feature) return;
    picked = feature;
    shell.open = true;
    inspect.value = picked.properties.id;
    writeDetail();
    popup?.present('lake',localization(language)(picked.properties.title),popupContent(),{at,from});
    requestDraw?.();
  }

  function changed() {
    picked = undefined;
    refresh();
    writeDetail();
    requestDraw?.();
  }

  toggle.addEventListener('change',changed);
  region.addEventListener('change',changed);
  inspect.addEventListener('change', () => open(activeFeatures(viewAge,region.value)
    .find(({feature}) => feature.properties.id === inspect.value)?.feature));
  setLanguage(language);
  return {
    setLanguage,
    show(key) {
      toggle.checked = true;
      if (key && key in regions) region.value = key;
      changed();
    },
    paint(ctx,camera,{age=viewAge}={}) {
      viewAge = age;
      refresh();
      if (toggle.checked) renderShapes(ctx,camera,cached(camera,activeFeatures(age,region.value),age),picked?.properties.id);
    },
    hit(point,camera,{age=viewAge}={}) {
      if (!toggle.checked || !camera || !locatePoint(point.x,point.y,camera)) return null;
      hitContext ??= document.createElement('canvas').getContext('2d');
      hitContext.lineWidth = 10;
      hitContext.lineCap = 'round';
      const layers = cached(camera,activeFeatures(age,region.value),age);
      for (let i=layers.length-1; i>=0; i--) {
        const {feature,path,filled} = layers[i];
        if ((filled && hitContext.isPointInPath(path,point.x,point.y,'evenodd')) ||
            hitContext.isPointInStroke(path,point.x,point.y)) return feature;
      }
      return null;
    },
    open,
    inspectFeature(id,age,from){
      const entry=activeFeatures(age,region.value).find(({feature})=>feature.properties.id===id);
      if(entry)open(entry.feature,{from});
    },
    snapshot() {
      if (!toggle.checked) return () => {};
      const selected = region.value;
      const selectedFeature = picked?.properties.id;
      const getShapes = shapeCache();
      const currentAge = viewAge;
      return (ctx,camera,{age=currentAge}={}) =>
        renderShapes(ctx,camera,getShapes(camera,activeFeatures(age,selected),age),selectedFeature);
    },
  };
}
