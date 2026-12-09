import {discoveryPlace,loadHabitatGrids,mountHabitatGlobe} from './habitat-globe.mjs';
import {pbdbOccurrenceURL,pbdbOccurrenceLabel} from './pbdb-direct.mjs';
import {bindGeologyContext,geologyButtonAttributes} from './geology-context.mjs';

const api = 'https://paleobiodb.org/data1.2/occs/';
const navigatorURL = 'https://paleobiodb.org/navigator/';
const limit = 150;
const copy = {
  heading: ['PBDB fossil occurrences','PBDB-Fossilfunde','Απολιθωμένες καταγραφές PBDB','PBDB 化石产出'],
  lookup: ['Show time and occurrence map','Fundalter und Fundkarte anzeigen','Εμφάνιση ηλικίας και χάρτη ευρημάτων','显示年代与产出地图'],
  source: ['Open PBDB Navigator','PBDB Navigator öffnen','Άνοιγμα PBDB Navigator','打开 PBDB Navigator'],
  query: ['PBDB records for this taxon','PBDB-Daten für dieses Taxon','Εγγραφές PBDB για την ταξινομική μονάδα','该类群的 PBDB 原始记录'],
  loading: ['Loading published occurrences…','Fossilfunde werden geladen…','Φόρτωση δημοσιευμένων ευρημάτων…','正在读取已发表的化石记录…'],
  empty: ['PBDB returned no occurrences for this name.','Für diesen Namen meldet PBDB keine Funde.','Η PBDB δεν επέστρεψε ευρήματα για αυτό το όνομα.','PBDB 未返回该名称的产出记录。'],
  failed: ['The PBDB request failed. You can retry or open Navigator.','Die PBDB-Abfrage ist fehlgeschlagen. Erneut versuchen oder Navigator öffnen.','Το αίτημα απέτυχε. Δοκιμάστε ξανά ή ανοίξτε το Navigator.','PBDB 请求失败。可重试或打开 Navigator。'],
  cached: ['Showing the published 55–0 Ma snapshot while PBDB is unavailable.','PBDB ist nicht erreichbar. Angezeigt wird der veröffentlichte Datenstand von 55–0 Ma.','Η PBDB δεν είναι διαθέσιμη. Εμφανίζεται το δημοσιευμένο σύνολο 55–0 Ma.','PBDB 暂不可用，正在显示已发布的 55–0 Ma 数据快照。'],
  retry: ['Retry','Erneut versuchen','Επανάληψη','重试'],
  modern: ['Modern coordinates','Heutige Koordinaten','Σύγχρονες συντεταγμένες','现代坐标'],
  paleo: ['Reconstructed paleocoordinates','Rekonstruierte Paläokoordinaten','Ανακατασκευασμένες παλαιοσυντεταγμένες','重建古地理坐标'],
  age: ['Age filter','Altersfilter','Φίλτρο ηλικίας','年代筛选'],
  all: ['All available ages','Alle verfügbaren Alter','Όλες οι διαθέσιμες ηλικίες','所有可用年代'],
  count: ['Displayed / returned / total','Angezeigt / geliefert / gesamt','Ορατές / ληφθείσες / σύνολο','显示记录 / 已读取 / 共计'],
  coords: ['Plotted pairs of coordinates','Koordinatenpaare auf der Karte','Συντεταγμένες στον χάρτη','地图坐标数'],
  note: ['Fossil sites constrain known occurrence, with sampling gaps. A range of sites alone cannot establish where a lineage originated. Reconstructed points use PBDB paleomodel metadata.',
    'Fossilfundorte belegen bekannte Vorkommen mit Stichprobenlücken. Der Ursprung einer Linie lässt sich aus Fundorten allein nicht ableiten. Paläokoordinaten stammen aus den PBDB-Modellen.',
    'Οι θέσεις καταγράφουν τεκμηριωμένη παρουσία με κενά δειγματοληψίας. Η προέλευση μιας γραμμής δεν προκύπτει μόνο από τις θέσεις. Οι παλαιοσυντεταγμένες προέρχονται από τα μοντέλα της PBDB.',
    '化石地点反映已知产出，记录可能存在采样空缺。仅凭产出地点无法确定支系的起源。古坐标采用 PBDB 提供的重建模型。'],
  location: ['Locality not given','Fundort nicht angegeben','Δεν δηλώνεται τοποθεσία','记录未给出地点'],
  openMap: ['Open the paleogeographic map','Paläogeografische Karte öffnen','Άνοιγμα παλαιογεωγραφικού χάρτη','打开古地理地图'],
  discovery: ['Discovery regions','Fundregionen','Περιοχές εύρεσης','化石发现地区'],
};

const escape = value => String(value ?? '').replace(/[&<>"']/g, character =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[character]);
const numeric = value => value != null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
const accepted = ['genus','species','subspecies'];
let archivedOccurrences;

function loadArchivedOccurrences() {
  return archivedOccurrences??=fetch(new URL('./data/paleomap/occurrences.json', import.meta.url)).then(response=>{
    if(!response.ok)throw new Error('Occurrence snapshot');
    return response.json();
  }).catch(error=>{archivedOccurrences=undefined;throw error;});
}

function archiveRows(data,name) {
  const query=name.toLowerCase().replaceAll('_',' ').trim();
  const genus=!query.includes(' ');
  return data.records.filter(record=>{
    const label=record.taxon.toLowerCase();
    return label===query||(genus&&label.startsWith(query+' '));
  }).map(record=>({
    id:record.occurrenceId,name:record.taxon,interval:'',
    country:record.countryCode,place:[record.locality,record.region,record.countryCode].filter(Boolean).join(' · '),
    landAreas:[record.region,record.county].filter(Boolean),formation:record.formation,
    collection_no:record.collectionId,older:record.oldestMa,younger:record.youngestMa,
    environment:record.environment,paleo:[record.paleoLongitude,record.paleoLatitude],
    coordinates:[record.longitude,record.latitude],model:record.paleoModel,archive:true,
  }));
}

export function occurrenceQuery(name) {
  const taxon = String(name ?? '').replaceAll('_',' ').trim();
  if (!/^[\p{L}][\p{L}-]+(?: [\p{L}][\p{L}-]+){0,2}$/u.test(taxon) ||
      /(?:^| )(?:sp|spp|aff|cf|indet|unidentified)(?: |$)/i.test(taxon)) return null;
  const url = new URL('list.json',api);
  url.search = new URLSearchParams({base_name:taxon,show:'coords,loc,paleoloc,strat,env',
    pgm:'scotese,gplates',pgs:'mid',vocab:'pbdb',rowcount:'',limit:String(limit)}).toString();
  return url;
}

export function occurrenceRows(json) {
  const seen = new Set();
  return (json.records ?? []).flatMap(raw => {
    const id = String(raw.occurrence_no ?? '');
    if (!/^\d+$/.test(id) || seen.has(id)) return [];
    seen.add(id);
    const older = numeric(raw.max_ma), younger = numeric(raw.min_ma);
    const primary = [numeric(raw.paleolng),numeric(raw.paleolat)];
    const alternative = [numeric(raw.paleolng2),numeric(raw.paleolat2)];
    const fallback = !primary.every(Number.isFinite)&&alternative.every(Number.isFinite);
    return [{
      id, name: raw.accepted_name || raw.identified_name || '',
      interval: [raw.early_interval, raw.late_interval].filter(Boolean).filter((item,i,items)=>items.indexOf(item)===i).join(' – '),
      place: [raw.formation,raw.county,raw.state,raw.cc].filter(Boolean).join(' · '),
      country: raw.cc,
      landAreas: [raw.state,raw.county].filter(Boolean),
      formation: raw.formation,
      member: raw.member,
      collection_no: raw.collection_no,
      early_interval: raw.early_interval,
      stratcomments: raw.stratcomments,
      localbed: raw.localbed,
      environment: raw.environment,
      older: younger != null && older != null && older >= younger && younger >= 0 ? older : null,
      younger: younger != null && older != null && older >= younger && younger >= 0 ? younger : null,
      coordinates: [numeric(raw.lng),numeric(raw.lat)], paleo:fallback?alternative:primary,
      model:(fallback?raw.paleomodel2:raw.paleomodel)??'',
    }];
  });
}

function landmarks(rows, system) {
  return rows.flatMap(row => {
    const [lon,lat] = system==='paleo' ? row.paleo : row.coordinates;
    if (lon==null || lat==null || Math.abs(lon)>180 || Math.abs(lat)>90) return [];
    return [{row,x:lon+180,y:90-lat}];
  });
}

function pointPath() {
  const lines=[];
  for (let lon=0;lon<=360;lon+=30) lines.push(`M${lon} 0v180`);
  for (let lat=0;lat<=180;lat+=30) lines.push(`M0 ${lat}h360`);
  return lines.join(' ');
}

export function createOccurrencePanel() {
  const cache=new Map();
  let controller;
  let activeKey;
  let host;
  let isOpen=false;
  let habitatPreferences={};

  function mount(container,{name,lang,rank}) {
    const url=(!rank || accepted.includes(rank) || rank==='taxon') ? occurrenceQuery(name) : null;
    const key=url?.href;
    if (activeKey!==key) {
      controller?.abort();
      isOpen=Boolean(key);
      activeKey=key;
      habitatPreferences={};
    } else if (host?.isConnected && key) {
      isOpen=host.open;
    }
    if (!url) {host=null;return;}
    const index=({en:0,de:1,el:2,zh:3})[lang] ?? 0;
    const t=key=>copy[key][index];
    const format=n=>new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(n);
    host=document.createElement('details');
    host.className='pbdb-occurrences';
    host.open=isOpen;
    const current=host;
    host.innerHTML=`<summary>${escape(t('heading'))}</summary><div class="pbdb-body">
      <p><button type="button" class="focus-button" data-pbdb-load>${escape(t('lookup'))}</button>
      <a href="${navigatorURL}" target="_blank" rel="noopener">${escape(t('source'))}</a> ·
      <a href="${escape(url.href)}" data-pbdb-query target="_blank" rel="noopener">${escape(t('query'))}</a></p>
      <p class="pbdb-shortcuts" data-pbdb-shortcuts hidden></p>
      <div data-pbdb-results></div><div data-habitat-globe></div></div>`;
    container.append(host);
    const result=host.querySelector('[data-pbdb-results]');
    const button=host.querySelector('[data-pbdb-load]');
    const updateHabitat=mountHabitatGlobe(host.querySelector('[data-habitat-globe]'),{lang,name,preferences:habitatPreferences});
    function display(data) {
      button.hidden=true;
      current.querySelector('[data-pbdb-query]').href=data.url;
      if (!data.rows.length) {
        result.textContent=t('empty');
        updateHabitat([],null);
        return;
      }
      const dated=data.rows.filter(row=>row.older!=null);
      const bands=[...new Set(dated.flatMap(row=>[row.younger,row.older]))].sort((a,b)=>b-a);
      const options=bands.map(value=>`<option value="${value}">${format(value)} Ma</option>`).join('');
      result.innerHTML=`${data.archived?`<p class="pbdb-note">${escape(t('cached'))}</p>`:''}<div class="pbdb-controls"><label>${escape(t('age'))}
          <select data-pbdb-age><option value="">${escape(t('all'))}</option>${options}</select></label>
        <select data-pbdb-coordinates aria-label="${escape(t('coords'))}">
          <option value="modern">${escape(t('modern'))}</option>
          <option value="paleo">${escape(t('paleo'))}</option></select></div>
        <div data-pbdb-map></div><p class="pbdb-count" data-pbdb-count></p>
        <p class="pbdb-note" data-discovery-regions></p>
        <ul class="pbdb-records"></ul><p class="pbdb-note">${escape(t('note'))}</p>`;
      const ages=result.querySelector('[data-pbdb-age]');
      const system=result.querySelector('[data-pbdb-coordinates]');
      if(landmarks(data.rows,'paleo').length)system.value='paleo';
      bindGeologyContext(result,()=>lang);
      let regions;
      loadHabitatGrids().then(lookup=>{if(host===current){regions=lookup;paint();}}).catch(()=>{});
      function paint() {
        const age=numeric(ages.value);
        const rows=age==null ? data.rows : dated.filter(row=>row.younger<=age && row.older>=age);
        const dots=landmarks(rows,system.value);
        const shortcuts=current.querySelector('[data-pbdb-shortcuts]');
        const occurrence=rows.length===1?rows[0]:null;
        const fossilLink=row=>`<a data-pbdb-occurrence="${row.id}" href="${escape(pbdbOccurrenceURL(row.id))}" target="_blank" rel="noopener">${escape(pbdbOccurrenceLabel(row.id,lang))}</a>`;
        const mapURL=new URL('./paleomap.html',import.meta.url);
        mapURL.search=new URLSearchParams({taxon:name,lang,projection:'globe',mode:system.value});
        if(age!=null)mapURL.searchParams.set('age',age);
        shortcuts.hidden=!rows.length;
        shortcuts.innerHTML=rows.length?(occurrence?fossilLink(occurrence)+' · ':'')+`<a href="${escape(mapURL.href)}">${escape(t('openMap'))}</a>`:'';

        result.querySelector('[data-pbdb-count]').textContent=
          `${t('count')} · ${format(rows.length)} / ${format(data.rows.length)} / ${format(data.total)} · ${t('coords')} ${format(dots.length)}`;
        result.querySelector('[data-pbdb-map]').innerHTML=`<svg class="pbdb-map" role="group" aria-label="${escape(t(system.value))}" viewBox="0 0 360 180">
          ${system.value==='modern'?'<image href="./pbdb-land.svg" width="360" height="180" />':''}
          <path class="pbdb-graticule" d="${pointPath()}"/>
          ${dots.map(({row,x,y})=>`<a data-pbdb-map-occurrence="${row.id}" href="${escape(pbdbOccurrenceURL(row.id))}" target="_blank" rel="noopener" aria-label="${escape(pbdbOccurrenceLabel(row.id,lang))}"><circle cx="${x}" cy="${y}" r="4"><title>${escape(pbdbOccurrenceLabel(row.id,lang)+' · '+(row.place||row.name))}</title></circle></a>`).join('')}</svg>`;
        const localities=[...new Set(rows.map(row=>discoveryPlace(row,regions,lang).join(' / ')).filter(Boolean))];
        result.querySelector('[data-discovery-regions]').textContent=localities.length?
          `${t('discovery')} · ${localities.slice(0,6).join(' · ')}${localities.length>6?' · +'+format(localities.length-6):''}`:'';
        result.querySelector('.pbdb-records').innerHTML=rows.map(row=>{
          const when=row.older==null ? row.interval : `${format(row.older)}–${format(row.younger)} Ma`;
          const locality=discoveryPlace(row,regions,lang).join(' / ');
          const details=[row.name,locality||row.place||t('location'),when,row.environment,system.value==='paleo'?row.model:''].filter(Boolean).join(' · ');
          const geology={...row,regional:true,name:row.formation||row.interval||when,region:row.landAreas.join(' / ')};
          const formation=[row.formation,row.member].filter(Boolean).join(' · ')||row.interval||when;
          const context=formation?`<button ${geologyButtonAttributes(geology,lang)} class="pbdb-geology">${escape(formation)}</button>`:'';
          return `<li>${fossilLink(row)}
            <small>${escape(details)}</small>${context}</li>`;
        }).join('');
        updateHabitat(rows,age);
      }
      ages.addEventListener('change',paint);
      system.addEventListener('change',paint);
      paint();
    }
    async function load() {
      if (cache.has(key)) { display(cache.get(key)); return; }
      controller?.abort();
      const request = new AbortController();
      controller=request;
      result.textContent=t('loading');
      button.disabled=true;
      try {
        const response=await fetch(url,{signal:request.signal});
        if (!response.ok) throw new Error(String(response.status));
        let json=await response.json();
        if ((!Array.isArray(json.records) && json.records_found!==0) || json.errors?.length) throw new Error('PBDB');
        let resultURL=url.href;
        // PBDB sometimes returns a named species only through its direct taxon filter.
        if (!json.records?.length) {
          const direct=new URL(url);
          direct.searchParams.set('taxon_name',direct.searchParams.get('base_name'));
          direct.searchParams.delete('base_name');
          const alternate=await fetch(direct,{signal:request.signal}).catch(()=>null);
          if (request.signal.aborted) return;
          const exact=alternate?.ok?await alternate.json().catch(()=>null):null;
          if (Array.isArray(exact?.records)&&exact.records.length) {json=exact;resultURL=direct.href;}
        }
        const rows=occurrenceRows(json);
        const data={rows,total:numeric(json.records_found)??rows.length,url:resultURL};
        if (cache.size>=24) cache.delete(cache.keys().next().value);
        cache.set(key,data);
        if (host===current) display(data);
      } catch (error) {
        if (host!==current || error.name==='AbortError') return;
        const snapshot=await loadArchivedOccurrences().catch(()=>null);
        if(host!==current||request.signal.aborted)return;
        if(snapshot){
          const records=archiveRows(snapshot,name);
          if(records.length){
            display({rows:records.slice(0,limit),total:records.length,url:url.href,archived:true});
            return;
          }
        }
        result.textContent=t('failed');
        button.textContent=t('retry');
        button.disabled=false;
      }
    }
    button.addEventListener('click',load);
    host.addEventListener('toggle',()=>{if (host===current) isOpen=current.open;});
    if (cache.has(key)) display(cache.get(key));
    else if (isOpen) load();
  }
  return {mount};
}
