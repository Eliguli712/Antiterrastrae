import {mrca,normalise} from './tree-engine.mjs';

export const placementKey=name=>normalise(name);

const labels={
 en:{native:'Original source tip',sister:'Published sister relationship',stem:'Published stem position',clade:'Published clade placement',context:'Reference within the published lineage',outside:'Outside this source tree’s scope',unresolved:'No suitable reference in this source tree',anchors:'Reference taxa',overlay:'New species on this tree',contextTree:'Whole-cetacean context',fossil:'Fossil occurrence',rankOnly:'Reference position only',show:'Show position',contextLink:'Show position in the whole tree',original:'Source tips',added:'additional placements',allRecent:'new species',catalogue:'Total unique labels',closeups:'Context for species outside this source',legend:'Diamond: sampled source tip. Numbered marker and dashed leader: placement from a later paper. The leaders show reference relationships. They have no calibrated duration.'},
 zh:{native:'来源树原有末端',sister:'论文的姐妹群位置',stem:'论文的干群位置',clade:'论文的支系位置',context:'论文支系内的参考落点',outside:'超出此来源树范围',unresolved:'此来源树缺少合适参照',anchors:'参照分类单元',overlay:'树上的新种',contextTree:'全鲸类定位图',fossil:'化石产出年代',rankOnly:'仅显示参照位置',show:'在树上定位',contextLink:'在全鲸类树上定位',original:'源树末端',added:'个补充落点',allRecent:'个新种',catalogue:'全部唯一标签',closeups:'当前来源树范围之外的新种',legend:'菱形是原论文取样的末端。编号与虚线连到后续论文所支持的参照位置。虚线的长度没有年代含义。'},
 de:{native:'Endtaxon im Originalbaum',sister:'Publizierte Schwesterbeziehung',stem:'Publizierte Stammposition',clade:'Publizierte Kladenposition',context:'Referenz in publizierter Linie',outside:'Außerhalb des Quellbaums',unresolved:'Keine geeignete Referenz im Quellbaum',anchors:'Referenztaxa',overlay:'Neue Arten im Baum',contextTree:'Gesamtbaum der Wale',fossil:'Fossilalter',rankOnly:'Nur Referenzposition',show:'Position zeigen',contextLink:'Im Gesamtbaum zeigen',original:'Endtaxa der Quelle',added:'ergänzte Platzierungen',allRecent:'neue Arten',catalogue:'Eindeutige Namen insgesamt',closeups:'Neue Arten außerhalb dieses Quellbaums',legend:'Rauten markieren publizierte Endtaxa. Nummern und gestrichelte Linien markieren spätere Platzierungen. Die gestrichelten Linien haben keine kalibrierte Dauer.'},
 el:{native:'Αρχικό άκρο της πηγής',sister:'Δημοσιευμένη αδελφή σχέση',stem:'Δημοσιευμένη θέση στελέχους',clade:'Δημοσιευμένη θέση κλάδου',context:'Σημείο αναφοράς εντός του κλάδου',outside:'Εκτός του πεδίου του δέντρου',unresolved:'Χωρίς κατάλληλο σημείο αναφοράς',anchors:'Ταξινομικές μονάδες αναφοράς',overlay:'Νέα είδη στο δέντρο',contextTree:'Συνολικό δέντρο κητωδών',fossil:'Ηλικία απολιθώματος',rankOnly:'Μόνο θέση αναφοράς',show:'Εμφάνιση θέσης',contextLink:'Εμφάνιση στο συνολικό δέντρο',original:'Απολήξεις της πηγής',added:'πρόσθετες τοποθετήσεις',allRecent:'νέα είδη',catalogue:'Σύνολο μοναδικών ονομασιών',closeups:'Νέα είδη εκτός του πεδίου του δέντρου',legend:'Οι ρόμβοι δείχνουν αρχικές απολήξεις. Οι αριθμοί και οι διακεκομμένες γραμμές δείχνουν μεταγενέστερες θέσεις. Οι διακεκομμένες γραμμές δεν έχουν χρονολογημένη διάρκεια.'},
};
export const placementCopy=lang=>labels[lang]||labels.en;

function inScope(tree,record,definition){
 const source=tree.meta.source;
 if(source==='lloyd')return true;
 if(source==='kimura')return record.group==='physeteroids';
 if(source==='pebanista')return definition?.scope?.includes('platanistidae');
 if(source==='marx')return definition?.scope?.includes('basilosauridae');
 return false;
}

function matchingAnchor(tree,definition){
 let base=tree.root;
 while(base.children?.length===1)base=base.children[0];
 for(const option of definition?.anchors||[]){
  if(option.datasets&&!option.datasets.includes(tree.meta.id))continue;
  const tips=option.taxa.map(name=>tree.byName.get(placementKey(name)));
  if(tips.some(tip=>!tip))continue;
  const anchor=option.feature==='crown'?tree.crownNode:
   tips.length?option.relation==='context'?tips[0]:mrca(tips):base;
  if(!anchor)continue;
  const maximumSpan=option.relation==='sister'?tips.length+4:Math.max(24,tips.length*12);
  if(tips.length>1&&['sister','clade'].includes(option.relation)&&anchor.count>maximumSpan)continue;
  if(anchor===tree.root&&tips.length&&option.relation!=='stem')continue;
  return {anchorId:anchor.id, relation:option.relation, referenceNames:tips.map(tip=>tip.display), reason:option.reason, incoming:option.incoming};
 }
 return null;
}

export function resolveRecentPlacements(tree,recent,definitions){
 return recent.taxa.map((record,index)=>{
  const name=placementKey(record.latinName), definition=definitions[name];
  const base={record,index:index+1,status:'unresolved',dataset:tree.meta.id,
   fossilAgeMa:definition?.fossilAgeMa||record.ageRangeMa,fossilAgeBasis:definition?.fossilAgeBasis,contextLink:definition?.contextLink};
  const included=tree.byName.get(name);
  if(included)return {...base, status:'native',relation:'native',anchorId:included.id,referenceNames:[included.display]};
  if(!inScope(tree,record,definition))return {...base,status:'outside'};
  const match=matchingAnchor(tree,definition);
  return match?{...base,status:'mapped',...match}:base;
 });
}

export function getFossilRange(placement){
 const range=placement.fossilAgeMa;
 return Array.isArray(range)&&range.length===2&&range.every(Number.isFinite)&&range[0]>=0&&range[0]<=range[1]?range:null;
}
