import {normalise,genusOf,mrca,phyloDistance,descendants} from './tree-engine.mjs';

export const EVENT_COLORS={birth:'#7ee7cf',explicit:'#f27d89',implicit:'#e9b56b',uncertain:'#c5a1ef',living:'#c7f8f0'};
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function isSpecies(name){return /^[A-Z][a-z]+ [a-z][a-z-]+$/.test(String(name).replaceAll('_',' '))&&!/ (sp|indet|cf|aff)$/.test(String(name).replaceAll('_',' '));}
export function attachProfiles(tree,profiles={}){
 tree.maxTopoDepth=Math.max(...tree.nodes.map(n=>n.topoDepth),1);
 for(const n of tree.leaves){n.profile=profiles[normalise(n.name)]||null;n.statusUncertain=n.profile?.currentStatus==='possibly_extinct';n.living=n.occurrenceMa?.[0]>0?false:Boolean(n.profile?.living||n.occurrenceMa?.[0]===0&&n.occurrenceMa?.[1]===0);n.family=n.profile?.family||null;if(n.group==='other'&&(['Platanistidae','Squalodelphinidae','Iniidae','Pontoporiidae','Lipotidae'].includes(n.family)||n.profile?.classification?.some(x=>x.name==='Odontoceti')))n.group='odontocetes';n.rank=n.profile?.rank||(isSpecies(n.display)?'species':'source unit');}
 function annotate(n){if(!n.children?.length){n.hasLivingDescendant=n.living;n.lineageRange=occurrence(n);n.lineageExtinctionType=extinctionType(n);return;}n.children.forEach(annotate);n.hasLivingDescendant=n.children.some(c=>c.hasLivingDescendant);const ranges=n.children.map(c=>c.lineageRange);n.lineageRange=ranges.every(Boolean)?[Math.min(...ranges.map(r=>r[0])),Math.max(...ranges.map(r=>r[1]))]:null;n.lineageExtinctionType=ranges.every(Boolean)?'implicit':'uncertain';}
 annotate(tree.root);
 return tree;
}
export function nodeProgress(node,tree){
 if(tree.meta.dated)return clamp((tree.meta.rootAgeMa-node.age)/tree.meta.rootAgeMa);
 return node.topoDepth/(tree.maxTopoDepth||Math.max(...tree.nodes.map(n=>n.topoDepth),1));
}
export function occurrence(node){return node.occurrenceMa||node.profile?.sourceOccurrenceMa||node.profile?.occurrenceMa||null;}
export function extinctionType(node){
 if(node.living)return 'living';
 if(node.children?.length)return node.hasLivingDescendant?'living':node.lineageExtinctionType||'uncertain';
 if(node.profile?.extinctionEvidence?.type==='explicit'&&node.profile.extinctionEvidence.citation)return 'explicit';
 const r=occurrence(node);return r&&r[0]>0&&Number.isFinite(r[1])?'implicit':'uncertain';
}
export function branchState(node,tree,progress,mode='birth',fadeWindow=.018){
 if(!node.parent)return {visible:true,fraction:1,alpha:1,type:'birth'};
 const start=nodeProgress(node.parent,tree),end=nodeProgress(node,tree);
 const fraction=end===start?Number(progress>=end):clamp((progress-start)/(end-start));
 if(progress+1e-10<start)return {visible:false,fraction:0,alpha:0,type:'birth'};
 let alpha=1,type='birth';
 if(mode==='birth-extinction'&&!node.living&&!node.hasLivingDescendant){
  type=extinctionType(node);
  const range=node.children?.length?node.lineageRange:occurrence(node),death=tree.meta.dated&&range?(tree.meta.rootAgeMa-range[0])/tree.meta.rootAgeMa:end;
  alpha=1-.92*smooth((progress-death)/Math.max(fadeWindow,.0001));
 }
 return {visible:true,fraction,alpha,type};
}
export function timelineEvents(tree){
 const events=[];
 for(const n of tree.nodes){
  const at=nodeProgress(n,tree);
  if(n.children?.length)events.push({at,node:n,type:'birth',kind:'split'});
  else{
   const r=occurrence(n),first=tree.meta.dated&&r&&r[1]>0?clamp((tree.meta.rootAgeMa-r[1])/tree.meta.rootAgeMa):nodeProgress(n.parent||n,tree);
   events.push({at:first,node:n,type:'birth',kind:r&&r[1]>0?'first-occurrence':'model-lineage'});
   if(!n.living)events.push({at:tree.meta.dated&&r?clamp((tree.meta.rootAgeMa-r[0])/tree.meta.rootAgeMa):at,node:n,type:extinctionType(n),kind:'last-occurrence'});
  }
 }
 return events.sort((a,b)=>a.at-b.at||a.node.id.localeCompare(b.node.id));
}
export function timelineStats(tree,progress,scope=tree.leaves){
 const age=tree.meta.dated?tree.meta.rootAgeMa*(1-progress):null,leaves=new Set(scope.map(n=>n.id));
 const living=[];let uncertain=0;
 for(const n of scope){
  const r=occurrence(n),birth=nodeProgress(n.parent||n,tree);
  const alive=tree.meta.dated?(n.living?progress>=birth:r&&age>=r[0]&&age<=r[1]):progress>=nodeProgress(n,tree);
  if(alive)living.push(n);if(!r&&!n.living)uncertain++;
 }
 const nodes=tree.nodes.filter(n=>n.parent&&n.parent.children&&descendants(n).some(v=>leaves.has(v.id)));
 const lineages=nodes.filter(n=>progress>=nodeProgress(n.parent,tree)&&progress<nodeProgress(n,tree)).length+scope.filter(n=>n.living&&progress>=nodeProgress(n,tree)).length;
 return {age,lineages,species:living.filter(n=>isSpecies(n.display)).length,terminals:living.length,genera:new Set(living.map(n=>genusOf(n.name))).size,families:new Set(living.map(n=>n.family).filter(Boolean)).size,unknownFamily:living.filter(n=>!n.family).length,uncertain};
}
export function relationship(tree,a,b){
 const ancestor=mrca([a,b]);if(!ancestor)return null;
 const paths=[];for(const node of [a,b]){let n=node;while(n&&n!==ancestor){paths.push(n.id);n=n.parent;}}paths.push(ancestor.id);
 return {ancestor,pathIds:[...new Set(paths)],distance:phyloDistance(a,b,tree.meta.dated),sisters:a!==b&&a.parent===b.parent&&a.parent.children.length===2,unresolved:ancestor.children.length>2,same:a===b,members:descendants(ancestor).length};
}
export function nearestRelations(tree,node,count=8){return tree.leaves.filter(n=>n!==node).map(n=>({node:n,...relationship(tree,node,n)})).sort((a,b)=>a.distance-b.distance||a.node.display.localeCompare(b.node.display)).slice(0,count);}
export function rankPath(node){
 if(node.profile?.classification?.length)return node.profile.classification;
 return [{rank:'order',name:'Cetacea'},...(node.family?[{rank:'family',name:node.family}]:[]),{rank:'genus',name:genusOf(node.name)},...(isSpecies(node.display)?[{rank:'species',name:node.display}]:[])];
}
export function shortestRotation(from,target){let delta=(target-from)%(Math.PI*2);if(delta>Math.PI)delta-=Math.PI*2;if(delta< -Math.PI)delta+=Math.PI*2;return from+delta;}
