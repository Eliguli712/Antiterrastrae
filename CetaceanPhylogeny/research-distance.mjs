import {mrca, normalise} from './tree-engine.mjs';
import {key} from './taxon-tools.mjs';

const EPSILON = 1e-8;
const CLADE_ANCHORS = [
 ['cetacea','Cetacea','鲸目','Cetacea',[]],
 ['neoceti','Neoceti','新鲸类','Neoceti',['Balaenoptera musculus','Physeter macrocephalus']],
 ['mysticeti','Crown Mysticeti','须鲸冠群','Mysticeti',['Balaenoptera musculus','Balaena mysticetus']],
 ['odontoceti','Crown Odontoceti','齿鲸冠群','Odontoceti',['Orcinus orca','Physeter macrocephalus']],
 ['delphinoidea','Crown Delphinoidea','海豚总科冠群','Delphinoidea',['Orcinus orca','Phocoena phocoena','Monodon monoceros']],
 ['delphinidae','Crown Delphinidae','海豚科冠群','Delphinidae',['Orcinus orca','Tursiops truncatus','Orcaella brevirostris']],
 ['physeteroidea','Crown Physeteroidea','抹香鲸总科冠群','Physeteroidea',['Physeter macrocephalus','Kogia breviceps']],
 ['ziphiidae','Crown Ziphiidae','喙鲸科冠群','Ziphiidae',['Berardius bairdii','Ziphius cavirostris','Mesoplodon bidens']],
 ['basilosaurids','Basilosaurid anchor group','龙王鲸类锚定比较组','Basilosauridae',['Basilosaurus isis','Dorudon atrox','Cynthiacetus peruvianus']],
];

// A habitat tag does not transfer from a species to its ancestors or relatives.
export const DOMAIN = {
 'physeter macrocephalus': ['Pelagic-Worldwide','深水开阔海域遍及全球各大洋。','Deep oceanic waters across the world’s oceans.','sperm-whale'],
 'stenella coeruleoalba': ['Pelagic-Worldwide','全球暖水海域中的深海水域。','Deep oceanic waters in the worldwide warm-water range.','striped-dolphin'],
 'steno bredanensis': ['Pelagic-Worldwide','全球热带及暖温带深海水域。','Deep oceanic waters throughout tropical and warm temperate regions worldwide.','rough-toothed-dolphin'],
 'balaenoptera borealis': ['Pelagic-Worldwide','主要见于各大洋中纬度的远岸深水。','Global mid-latitude distribution, typically in deep oceanic waters far offshore.','sei-whale','https://www.fisheries.noaa.gov/s3/2025-08/SWFSC-2026LOA-App-Reuploaded-OPR1.pdf#page=62'],
 'lagenorhynchus obliquidens': ['Pelagic','北太平洋温带大洋水域。','Pelagic waters of the temperate North Pacific.','pacific-white-sided-dolphin'],
 'berardius bairdii': ['Pelagic','北太平洋及邻近海域的深海水域。','Deep oceanic waters of the North Pacific and adjacent seas.','bairds-beaked-whale'],
 'hyperoodon ampullatus': ['Pelagic','北大西洋寒冷的深海水域。','Cold, deep oceanic waters of the North Atlantic.','northern-bottlenose-whale'],
};
const ALIASES = {
 'orcinus orca':['orca','killer whale','虎鲸'],
 'physeter macrocephalus':['sperm whale','抹香鲸'],
 'balaenoptera musculus':['blue whale','蓝鲸'],
 'balaenoptera borealis':['sei whale','塞鲸'],
 'steno bredanensis':['rough-toothed dolphin','粗齿海豚'],
 'stenella coeruleoalba':['striped dolphin','条纹海豚'],
 'tursiops truncatus':['common bottlenose dolphin','宽吻海豚'],
 'phocoena phocoena':['harbor porpoise','港湾鼠海豚'],
 'ziphius cavirostris':['Cuvier’s beaked whale','柯氏喙鲸'],
 'berardius bairdii':['Baird’s beaked whale','贝氏喙鲸'],
 'hyperoodon ampullatus':['northern bottlenose whale','北瓶鼻鲸'],
 'lagenorhynchus obliquidens':['Aethalodelphis obliquidens','Pacific white-sided dolphin','太平洋斑纹海豚'],
 'inia geoffrensis':['Amazon river dolphin','亚马孙河豚'],
 'platanista gangetica':['Ganges river dolphin','恒河豚'],
 'cynthiacetus peruvianus':['Cynthiacetus','辛西娅鲸'],
 'basilosaurus isis':['Basilosaurus','龙王鲸'],
 'livyatan melvillei':['Livyatan','利维坦鲸'],
};
const speciesPattern = /^[A-Z][a-z]+ [a-z][a-z-]+$/;
function isSpecies(node) {
 return speciesPattern.test(node.display)&&!['sp','cf','aff','indet','spp'].includes(node.display.split(' ')[1]);
}
function livingStatus(node) {
 const range=node.occurrenceMa;
 return range?.[0]===0&&range?.[1]===0?'living':range?.[0]>0?'fossil':'uncertain';
}
export function entriesFor(tree,profiles={}) {
 const species=tree.leaves.filter(isSpecies).map(node=>{
  const name=normalise(node.display), p=profiles[name]||{}, role=livingStatus(node);
  const domain=role==='living'?DOMAIN[name]:null;
  const aliases=[...(ALIASES[name]||[]), ...(p.aliases||[]), p.currentAcceptedName,
   p.commonName,p.family,...(p.classification||[]).map(c=>c.name),node.group].filter(Boolean);
  return {id:node.id,type:'species',node,name:node.display,label:node.display,aliases,domain,role};
 });
 const samples=CLADE_ANCHORS.flatMap(([id,name,zh,latin,anchors])=>{
  const nodes=anchors.map(name=>tree.byName.get(normalise(name)));
  if(nodes.some(n=>!n))return [];
  const node=anchors.length?mrca(nodes):tree.root;
  return [{id:'scope:'+id,type:'clade',node,name,labelZh:zh,label:name,aliases:[zh,latin,...anchors],anchors,domain:null,role:'clade'}];
 });
 return [...species,...samples];
}
export function matches(query,entry) {
 const normalized=key(query);
 if(!normalized)return true;
 const words=normalized.split(/\s+/u);
 const searchable=key([entry.name,entry.labelZh,entry.role,...entry.aliases,
  ...(entry.domain?[entry.domain[0],'Pelagic',entry.domain[0]==='Pelagic-Worldwide'?'全球性 大洋 开阔海':'区域 大洋 开阔海']:[]),
  ...(entry.role==='fossil'?['化石 extinct']:entry.role==='living'?['现生 extant']:['支系 分支 clade'])].filter(Boolean).join(' '));
 return words.every(word=>searchable.includes(word));
}
export function comparePath(left,right) {
 const parent=mrca([left.node,right.node]);
 if(!parent)return null;
 const a=Math.max(0,left.node.depthLength-parent.depthLength);
 const b=Math.max(0,right.node.depthLength-parent.depthLength);
 return {a,b,total:a+b,parent,zero:a+b<=EPSILON};
}
function descendsFrom(node,ancestor) {
 for(let n=node;n;n=n.parent)if(n===ancestor)return true;
 return false;
}
export function nearestEntries(focal,candidates,count=4) {
 const eligible=candidates.flatMap(entry=>{
  if(entry.id===focal.id||descendsFrom(entry.node,focal.node)||descendsFrom(focal.node,entry.node))return [];
  const path=comparePath(focal,entry);
  return path?[{...path,entry}]:[];
 }).sort((a,b)=>a.total-b.total||a.entry.name.localeCompare(b.entry.name));
 const result=[];
 for(const row of eligible){
  const last=result.at(-1);
  if(last&&Math.abs(row.total-last.distance)<=EPSILON)last.rows.push(row);
  else if(result.length===count)break;
  else result.push({distance:row.total,rows:[row]});
 }
 return result;
}
