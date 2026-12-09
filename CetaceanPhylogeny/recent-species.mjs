import {normalise} from './tree-engine.mjs';
import {placementCopy} from './recent-placement.mjs';
import {localTaxonName} from './taxon-labels.mjs';

const labels = {
  en: ['New species · 2024–2026', 'Publication, fossil age and position', 'All lineages', 'Tagged in this source tree', 'Publication placement', 'Range and dated tree', 'Audited through'],
  zh: ['新种 · 2024–2026', '发表时间、化石年代和系统位置', '全部支系', '此来源树中有标记', '原论文系统位置', '产出年代和定年树', '核查截至'],
  de: ['Neue Arten · 2024–2026', 'Publikation, Fossilalter und Position', 'Alle Linien', 'Im Quellbaum markiert', 'Position in der Publikation', 'Alter und datierter Baum', 'Geprüft bis'],
  el: ['Νέα είδη · 2024–2026', 'Δημοσίευση, ηλικία και θέση', 'Όλες οι γραμμές', 'Σήμανση στο δέντρο πηγής', 'Θέση στη δημοσίευση', 'Ηλικία και χρονολογημένο δέντρο', 'Ελεγμένα έως'],
};
const notes = {
  en: 'Select a name to highlight its numbered marker on the source tree or in the whole-cetacean context.',
  zh: '点击名称可在来源树或全鲸类定位图中高亮对应编号。',
  de: 'Wählen Sie einen Namen, um seine nummerierte Markierung im Baum hervorzuheben.',
  el: 'Επιλέξτε ένα όνομα για να επισημάνετε την αριθμημένη θέση του στο δέντρο.',
};
const openRecord = {en:'Open species record',zh:'查看物种记录',de:'Artprofil öffnen',el:'Άνοιγμα καταχώρισης είδους'};
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});

export function mergeRecentSpecies(catalogue,recent,oldGroups) {
  const records=new Map(catalogue.taxa.map(row=>[normalise(row.latinName),row]));
  for(const fossil of recent.taxa){
    const key=normalise(fossil.latinName), previous=records.get(key);
    records.set(key,{
      latinName:fossil.latinName,rank:'species',group:oldGroups[fossil.group]||'Cetacea',
      ageText:{en:fossil.age,zh:fossil.age},description:{en:fossil.placement},
      ageRangeMa:fossil.ageRangeMa,publicationDate:fossil.publicationDate,authorYear:fossil.authors+' ('+fossil.year+')',
      locality:fossil.locality,doi:fossil.doi,sourceURL:fossil.sourceURL,treeDatasets:[],
      ...previous,recentSpecies:fossil,
    });
  }
  return {...catalogue,taxa:[...records.values()]};
}

export function renderRecentTrack(host,{recent,placements,lang,groupLabel,showMarkers=true,onSelect}) {
  const words=labels[lang]||labels.en;
  const positions=placementCopy(lang);
  const previousFilter=host.querySelector('select')?.value||'';
  const summary=element('summary',`${words[0]} · ${recent.taxa.length}`);
  const filter=element('select','');filter.setAttribute('aria-label',words[2]);
  for(const id of ['',...new Set(recent.taxa.map(row=>row.group))])filter.add(new Option(id?groupLabel(id):words[2],id));
  filter.value=previousFilter;
  const summaryNote=showMarkers?notes[lang]||notes.en:openRecord[lang]||openRecord.en;
  const status=element('p',`${words[6]} ${recent.reviewedOn} · ${summaryNote}`);
  const root=element('div','');root.className='new-species-grid';
  function paint(){
    const records=recent.taxa.filter(row=>!filter.value||row.group===filter.value);
    root.replaceChildren(...records.map(row=>{
      const card=element('article','');card.dataset.newSpecies=row.latinName;
      const taxonomy=element('p','new-species');taxonomy.className='new-species';
      const marker=placements.get(normalise(row.latinName));
      const display=localTaxonName(row.latinName,lang);
      const name=element('button',showMarkers&&marker?`${marker.index} · ${display}`:display);name.type='button';name.className='text-button';
      name.setAttribute('aria-label',`${showMarkers?positions.show:summaryNote} · ${display}`);
      name.addEventListener('click',()=>onSelect(row.latinName));
      const placement=element('p',`${groupLabel(row.group)} · ${row.placement}`);
      const age=element('small',[row.age,row.locality].filter(Boolean).join(' · '));
      const source=element('a',row.authors+' · '+row.publicationDate);
      source.href=row.sourceURL;source.target='_blank';source.rel='noopener';
      card.append(taxonomy,name,placement,age,source);
      if(display!==row.latinName)card.append(element('small',row.latinName));
      if(marker)card.append(element('small',positions[marker.relation||marker.status]));
      return card;
    }));
  }
  filter.addEventListener('change',paint);
  host.replaceChildren(summary,status,filter,root);paint();
}
