import {normalise} from './tree-engine.mjs';

const labels = {
  en: ['New species · 2024–2026', 'Publication, fossil age and position', 'All lineages', 'Tagged in this source tree', 'Publication placement', 'Range and dated tree', 'Audited through'],
  zh: ['新种 · 2024–2026', '发表时间、化石年代和系统位置', '全部支系', '此来源树中有标记', '原论文系统位置', '产出年代和定年树', '核查截至'],
  de: ['Neue Arten · 2024–2026', 'Publikation, Fossilalter und Position', 'Alle Linien', 'Im Quellbaum markiert', 'Position in der Publikation', 'Alter und datierter Baum', 'Geprüft bis'],
  el: ['Νέα είδη · 2024–2026', 'Δημοσίευση, ηλικία και θέση', 'Όλες οι γραμμές', 'Σήμανση στο δέντρο πηγής', 'Θέση στη δημοσίευση', 'Ηλικία και χρονολογημένο δέντρο', 'Ελεγμένα έως'],
};
const notes = {
  en: 'Published positions are shown on a separate evidence track. Points on the tree identify species already sampled by its authors. The survey uses original descriptions, covering dated records found by the review cutoff.',
  zh: '证据栏保留各论文给出的系统位置。树上的标记对应原论文实际取样的物种。查找范围以截止日期前核实的原始描述为准。',
};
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

export function renderRecentTrack(host,{recent,tree,lang,groupLabel,onSelect}) {
  const words=labels[lang]||labels.en;
  const previousFilter=host.querySelector('select')?.value||'';
  const summary=element('summary',`${words[0]} · ${recent.taxa.length}`);
  const filter=element('select','');filter.setAttribute('aria-label',words[2]);
  for(const id of ['',...new Set(recent.taxa.map(row=>row.group))])filter.add(new Option(id?groupLabel(id):words[2],id));
  filter.value=previousFilter;
  const status=element('p',`${words[6]} ${recent.reviewedOn} · ${notes[lang]||notes.en}`);
  const root=element('div','');root.className='new-species-grid';
  function paint(){
    const records=recent.taxa.filter(row=>!filter.value||row.group===filter.value);
    root.replaceChildren(...records.map(row=>{
      const card=element('article','');card.dataset.newSpecies=row.latinName;
      const taxonomy=element('p','new-species');taxonomy.className='new-species';
      const name=element('button',row.latinName);name.type='button';name.className='text-button';
      name.addEventListener('click',()=>onSelect(row.latinName));
      const placement=element('p',`${groupLabel(row.group)} · ${row.placement}`);
      const age=element('small',[row.age,row.locality].filter(Boolean).join(' · '));
      const source=element('a',row.authors+' · '+row.publicationDate);
      source.href=row.sourceURL;source.target='_blank';source.rel='noopener';
      card.append(taxonomy,name,placement,age,source);
      if(tree?.byName.has(normalise(row.latinName)))card.append(element('small',words[3]));
      return card;
    }));
  }
  filter.addEventListener('change',paint);
  host.replaceChildren(summary,status,filter,root);paint();
}
