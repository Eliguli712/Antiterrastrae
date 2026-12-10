import {polytonicGreek} from './greek-polytonic.mjs';
import {geologicalEvidence} from './geology-evidence.mjs';

const chart = 'https://stratigraphy.org/chart/';
const chartEdition = 'https://stratigraphy.org/ICSchart/ChronostratChart2026-06.pdf';
const presentMa = 0;
const copy = {
  en: {
    introduction: 'Geological background', importance: 'Why it matters for whale evolution', sources: 'Sources', close: 'Close',
    period: 'International period', epoch: 'International epoch', age: 'International age', regional: 'Regional stratigraphy', event: 'Geological context',
    invalidAge: 'Numerical age unavailable', open: 'Open geological context', all: 'Browse geological intervals', reported: 'Reported collection reference',
    bounds: 'The atlas retains the collection age interval as reported by its source. Timescales and local rock units use different kinds of boundaries.',
    local: 'Cetacean occurrences in this local interval help establish when and where particular lineages are documented. A collection interval gives the age of the evidence. The species’ full range and its divergence time require additional evidence.',
    standard: 'The age interval follows the International Commission on Stratigraphy. Numerical boundaries are estimates and may be updated in future calibrations.',
    context: 'This geological interval provides an environmental or chronological comparison for the fossil record. Specific fossil placements require their own provenance.',
    occurrences: 'Paleobiology Database · collection record', environment: 'Local geological evidence',
  },
  zh: {
    introduction: '地质背景', importance: '对鲸类演化研究的重要性', sources: '资料来源', close: '关闭',
    period: '国际地质纪', epoch: '国际地质世', age: '国际地质期', regional: '区域地层', event: '地质事件',
    invalidAge: '暂无数值年代', open: '查看地质背景', all: '浏览年代地层', reported: '采集记录所引文献',
    bounds: '图谱保留该来源报告的采集层位年代。国际年代单位和区域岩石地层单元采用不同的界线。',
    local: '这一局地层位的鲸类记录可帮助确定特定支系出现的地点和时间。采集层位约束的是化石记录本身的年代，确定物种的完整生存范围和支系分化时间需要更多证据。',
    standard: '此年代范围采用国际地层委员会的标准。数值界线为估计值，会随未来校准更新。',
    context: '这一地质时段为解读化石记录提供环境或时间上的对照。具体化石的系统位置仍需结合原始资料。',
    occurrences: '古生物数据库 · 采集记录', environment: '当地地质证据',
  },
  de: {
    introduction: 'Geologischer Hintergrund', importance: 'Bedeutung für die Walevolution', sources: 'Quellen', close: 'Schließen',
    period: 'Internationale Periode', epoch: 'Internationale Epoche', age: 'Internationale Stufe', regional: 'Regionale Stratigraphie', event: 'Geologischer Kontext',
    invalidAge: 'Numerisches Alter fehlt', open: 'Geologischen Kontext öffnen', all: 'Stratigraphische Intervalle durchsuchen', reported: 'In der Fundsammlung zitierte Literatur',
    bounds: 'Der Atlas übernimmt den Altersbereich der Fundsammlung aus der Quelle. Internationale Zeiteinheiten und örtliche Gesteinseinheiten verwenden unterschiedliche Grenzen.',
    local: 'Walfunde in diesem lokalen Intervall zeigen, wann und wo bestimmte Linien belegt sind. Das Fundalter datiert den Befund. Für Verbreitungsdauer und Aufspaltungszeit sind weitere Belege nötig.',
    standard: 'Das Intervall folgt der Internationalen Stratigraphischen Kommission. Neue Kalibrierungen können numerische Grenzen verändern.',
    context: 'Dieses geologische Intervall bietet einen zeitlichen oder ökologischen Vergleich für den Fossilbericht. Einzelne Fossilien erfordern eigene Belege.',
    occurrences: 'Paleobiology Database · Fundsammlung', environment: 'Lokale geologische Befunde',
  },
  el: {
    introduction: 'Γεωλογικό υπόβαθρο', importance: 'Σημασία για την εξέλιξη των κητωδών', sources: 'Πηγές', close: 'Κλείσιμο',
    period: 'Διεθνής περίοδος', epoch: 'Διεθνής εποχή', age: 'Διεθνής ηλικία', regional: 'Τοπική στρωματογραφία', event: 'Γεωλογικό πλαίσιο',
    invalidAge: 'Δεν διατίθεται αριθμητική ηλικία', open: 'Άνοιγμα γεωλογικού πλαισίου', all: 'Περιήγηση στα γεωλογικά διαστήματα', reported: 'Αναφορά της συλλογής',
    bounds: 'Ο άτλαντας διατηρεί το ηλικιακό διάστημα της συλλογής όπως αναφέρεται στην πηγή. Οι διεθνείς χρονικές και οι τοπικές λιθοστρωματογραφικές μονάδες έχουν διαφορετικά όρια.',
    local: 'Τα ευρήματα κητωδών στο τοπικό διάστημα τεκμηριώνουν πότε και πού καταγράφηκαν συγκεκριμένες γραμμές. Η ηλικία αφορά το εύρημα. Για τη συνολική εξάπλωση και την απόκλιση χρειάζονται πρόσθετα στοιχεία.',
    standard: 'Το διάστημα ακολουθεί τη Διεθνή Επιτροπή Στρωματογραφίας. Οι αριθμητικές τιμές των ορίων μπορεί να αναθεωρηθούν με νεότερες βαθμονομήσεις.',
    context: 'Το διάστημα παρέχει περιβαλλοντικό ή χρονικό πλαίσιο σύγκρισης για το αρχείο των απολιθωμάτων. Η θέση κάθε απολιθώματος απαιτεί δική της τεκμηρίωση.',
    occurrences: 'Paleobiology Database · εγγραφή συλλογής', environment: 'Τοπικά γεωλογικά τεκμήρια',
  },
};

const chineseNames = {
  Paleogene:'古近纪', Neogene:'新近纪', Quaternary:'第四纪', Paleocene:'古新世', Eocene:'始新世',
  Oligocene:'渐新世', Miocene:'中新世', Pliocene:'上新世', Pleistocene:'更新世', Holocene:'全新世',
  Danian:'达宁期', Selandian:'塞兰特期', Thanetian:'坦尼特期', Ypresian:'伊普雷斯期', Lutetian:'卢台特期',
  Bartonian:'巴顿期', Priabonian:'普里阿邦期', Rupelian:'鲁培尔期', Chattian:'夏特期', Aquitanian:'阿基坦期',
  Burdigalian:'布尔迪加尔期', Langhian:'兰盖期', Serravallian:'塞拉瓦尔期', Tortonian:'托尔托纳期',
  Messinian:'墨西拿期', Zanclean:'赞克尔期', Piacenzian:'皮亚琴察期', Gelasian:'格拉斯期',
  Calabrian:'卡拉布里亚期', Chibanian:'千叶期', UpperPleistocene:'晚更新世', Greenlandian:'格陵兰期',
  Northgrippian:'诺斯格里皮安期', Meghalayan:'梅加拉亚期',
};
const greekNames = {
  Paleogene:'Παλαιογενές', Neogene:'Νεογενές', Quaternary:'Τεταρτογενές',
  Paleocene:'Παλαιόκαινο', Eocene:'Ηώκαινο', Oligocene:'Ολιγόκαινο', Miocene:'Μειόκαινο',
  Pliocene:'Πλειόκαινο', Pleistocene:'Πλειστόκαινο', Holocene:'Ολόκαινο',
  Danian:'Δάνιο', Selandian:'Σελλάνδιο', Thanetian:'Θανέτιο', Ypresian:'Υπρέσιο', Lutetian:'Λουτήτιο',
  Bartonian:'Βαρτόνιο', Priabonian:'Πριαμπόνιο', Rupelian:'Ρουπέλιο', Chattian:'Χάττιο',
  Aquitanian:'Ακουιτάνιο', Burdigalian:'Βουρδιγάλιο', Langhian:'Λάγγιο', Serravallian:'Σερραβάλλιο',
  Tortonian:'Τορτόνιο', Messinian:'Μεσσήνιο', Zanclean:'Ζαγκλίο', Piacenzian:'Πιακένζιο',
  Gelasian:'Γελάσιο', Calabrian:'Καλάβριο', Chibanian:'Τσιμπάνιο', UpperPleistocene:'Ανώτερο Πλειστόκαινο',
  Greenlandian:'Γροιλανδικό', Northgrippian:'Νορθγκρίπιο', Meghalayan:'Μεγκαλάγιαν',
};

const greekCopy=Object.fromEntries(Object.entries(copy.el).map(([name,value])=>[name,typeof value==='string'?polytonicGreek(value):value]));
const localeCopy = lang => lang==='el'?greekCopy:copy[lang]??copy.en;
const localized = (value, lang) => typeof value === 'string' ? value : value?.[lang] || value?.en;
const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const sourceLink = (url, text) => /^https:\/\//.test(url || '') ? `<a href="${escape(url)}" target="_blank" rel="noopener">${escape(text)}</a>` : '';

export function findGeologicalUnit(units, age) {
  if (!Number.isFinite(age) || age < presentMa) return null;
  return (units ?? []).filter(unit => age <= unit.older && (age > unit.younger || (age === presentMa && unit.younger === presentMa)))
    .sort((left, right) => (left.older - left.younger) - (right.older - right.younger))[0] ?? null;
}

export function geologicalName(unit, lang) {
  const name = localized(unit.name, lang);
  if (unit.regional) {
    const country = /^[A-Z]{2}$/.test(unit.country || '') ? new Intl.DisplayNames([lang], {type:'region'}).of(unit.country) : unit.country;
    return [unit.formation || name, unit.member, unit.region, country].filter(Boolean).join(' · ') || localeCopy(lang).regional;
  }
  const id = unit.id || name;
  const fallback = id === 'UpperPleistocene'
    ? (lang === 'de' ? 'Oberpleistozän' : 'Upper Pleistocene') : name;
  if (lang === 'zh') return unit.name?.zh || chineseNames[id] || fallback || id || localeCopy(lang).event;
  if (lang === 'el') return polytonicGreek(unit.name?.el || greekNames[id] || fallback || id || localeCopy(lang).event);
  return fallback || id || localeCopy(lang).event;
}

export function geologicalAge(unit, lang) {
  if (![unit.older, unit.younger].every(Number.isFinite)) return localeCopy(lang).invalidAge;
  const unitScale = unit.older > 0 && unit.older < 0.1 ? 1000 : 1;
  const decimals = unitScale === 1000 ? 2 : 4;
  const format = value => new Intl.NumberFormat(lang, {maximumFractionDigits:decimals}).format(value * unitScale);
  const text = unit.older === unit.younger ? format(unit.older) : `${format(unit.older)}–${format(unit.younger)}`;
  return text + (unitScale === 1000 ? ' ka' : ' Ma');
}

export function geologyButtonAttributes(unit, lang) {
  const title = `${localeCopy(lang).open} · ${geologicalName(unit, lang)} · ${geologicalAge(unit, lang)}`;
  return `type="button" data-geology="${escape(JSON.stringify(unit))}" aria-haspopup="dialog" aria-label="${escape(title)}" title="${escape(title)}"`;
}

export function geologyBrowseHTML(units, lang, {regional = false} = {}) {
  if (!units.length) return '';
  const buttons = units.map(value => {
    const unit = regional ? {...value, regional} : value;
    return `<button ${geologyButtonAttributes(unit, lang)}>${escape(geologicalName(unit, lang))} <small>${escape(geologicalAge(unit, lang))}</small></button>`;
  });
  return `<details class="geology-browse"><summary>${escape(localeCopy(lang).all)}</summary><div>${buttons.join('')}</div></details>`;
}

export function openGeologyContext(unit, lang = 'en') {
  if (!unit) return;
  const labels = localeCopy(lang);
  const title = geologicalName(unit, lang);
  const evidence = geologicalEvidence(unit, lang);
  const notes = [
    unit.regional ? labels.bounds : localized(unit.note, lang),
    unit.rank ? labels.standard : '',
  ].filter(Boolean);
  const sources = new Map(evidence?.references.map(([label, url]) => [url, label]) ?? []);
  if (unit.rank) {
    sources.set(chart, 'International Commission on Stratigraphy');
    sources.set(chartEdition, 'ICS International Chronostratigraphic Chart v2026/06');
  }
  if (unit.sourceURL && !sources.has(unit.sourceURL)) sources.set(unit.sourceURL, labels.sources);
  const collection = String(unit.collection_no ?? '');
  if (/^\d+$/.test(collection)) sources.set(`https://paleobiodb.org/data1.2/colls/single.json?id=col:${collection}`, labels.occurrences);
  const evidenceLang = evidence?.contentLanguage ?? lang;
  const stratigraphicFacts = [unit.geological_group, unit.formation ? '' : unit.early_interval, unit.zone, unit.zone_type, unit.localbed, unit.localsection, unit.stratcomments].filter(Boolean);
  let dialog = document.getElementById('geologyContext');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'geologyContext';
    dialog.className = 'geology-context';
    dialog.setAttribute('aria-labelledby', 'geologyContextTitle');
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
  }
  dialog.lang = lang;
  dialog.innerHTML = `<header><div><p class="geology-context-kicker">${escape(labels[unit.regional ? 'regional' : unit.rank] || labels.event)}</p>
    <h2 id="geologyContextTitle">${escape(title)}</h2><p class="geology-context-age">${escape(geologicalAge(unit, lang))}</p></div>
    <form method="dialog"><button autofocus>${escape(labels.close)}</button></form></header>
    <section><h3>${escape(labels.introduction)}</h3>
      ${evidence ? `<p lang="${escape(evidenceLang)}">${escape(evidence.introduction)}</p>` : ''}
      ${notes.map(note => `<p>${escape(note)}</p>`).join('')}</section>
    <section><h3>${escape(labels.importance)}</h3>
      <p lang="${escape(evidenceLang)}">${escape(evidence?.importance || (unit.regional ? labels.local : labels.context))}</p></section>
    ${stratigraphicFacts.length ? `<section><h3>${escape(labels.environment)}</h3><p>${escape(stratigraphicFacts.join(' · '))}</p></section>` : ''}
    ${unit.reference || sources.size ? `<section class="geology-context-sources"><h3>${escape(labels.sources)}</h3>
      ${unit.reference ? `<p lang="en">${escape(unit.reference)}</p>` : ''}
      ${sources.size ? `<ul>${[...sources].map(([url, label]) => sourceLink(url, label)).filter(Boolean).map(link => `<li>${link}</li>`).join('')}</ul>` : ''}</section>` : ''}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

export function bindGeologyContext(container, language, beforeOpen) {
  container.addEventListener('click', event => {
    const button = event.target.closest?.('[data-geology]');
    if (!button) return;
    beforeOpen?.();
    openGeologyContext(JSON.parse(button.dataset.geology), language());
  });
}
