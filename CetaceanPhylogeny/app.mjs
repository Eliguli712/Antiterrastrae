import {AtlasExtras} from './atlas-extras.mjs';
import {EvolutionController} from './evolution-ui.mjs';
import {attachProfiles} from './evolution.mjs';
import {TEXT,GROUP_DESCRIPTIONS} from './locale.mjs';
import {recordDescription,recordAgeLabel,recordGroup,sourceTranslation,sourceScope} from './catalogue-zh.mjs';
import {localTaxonName} from './taxon-labels.mjs';
import {chineseTaxon,chineseTaxonSources} from './taxon-zh.mjs';
import {prepareAtlasTree,datedSupplementCount} from './tree-supplements.mjs';
import {inducedView,layoutTree,normalise,displayName,descendants,nearestTaxa,viewToNewick,COLORS,genusOf,mrca,phyloDistance} from './tree-engine.mjs';
import {TreeRenderer} from './renderer.mjs';
import {createOccurrencePanel} from './pbdb-occurrences.mjs';
import {mergeRecentSpecies,renderRecentTrack} from './recent-species.mjs';
import {resolveRecentPlacements,placementCopy,placementKey,getFossilRange} from './recent-placement.mjs';
import {PlacementLayer} from './placement-layer.mjs';
import {openGeologyContext,findGeologicalUnit} from './geology-context.mjs';

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const params=new URLSearchParams(location.search);
const state={lang:Object.hasOwn(TEXT,params.get('lang'))?params.get('lang'):'en',view:['radial','rectangular'].includes(params.get('view'))?params.get('view'):'radial',dataset:params.get('tree')||'cetacea-time',group:params.get('lineage')||'all',showNewSpecies:params.get('newSpecies')!=='hide',branch:null,selected:null,record:null,dialog:'sources',tree:null};
const t=key=>TEXT[state.lang][key]??TEXT.en[key]??key;
const num=(n,d=2)=>new Intl.NumberFormat(state.lang,{maximumFractionDigits:d}).format(n);
const srcURL=u=>/^https:\/\//.test(u||'')?u:'#';
const groups=['all','archaeocetes','basilosaurids','mysticetes','odontocetes','physeteroids','delphinoids','ziphiids'];
const groupLatin={all:'Cetacea',archaeocetes:'Archaeoceti',basilosaurids:'Basilosauridae',mysticetes:'Mysticeti',odontocetes:'Odontoceti',physeteroids:'Physeteroidea',delphinoids:'Delphinoidea',ziphiids:'Ziphiidae'};
if(!groups.includes(state.group))state.group='all';
let evolutionUI,extras,profileData,timeData,mediaData,extensionData;
let manifest,catalogue,recentSpecies,placementDefinitions,recordMap,treeCache=new Map(),view,loadTicket=0;
let placementsByName=new Map(),contextTreePromise,contextRenderer;
if(params.get('embedded')==='1')document.body.classList.add('embedded');
const taxonLabel=name=>localTaxonName(name,state.lang);
function renderedName(name){
 const label=taxonLabel(name);
 return label===name?`<i>${esc(name)}</i>`:`${esc(label)} <small class="taxon-scientific"><i>${esc(name)}</i></small>`;
}
const renderer=new TreeRenderer($('treeCanvas'),{onSelect:(n,held)=>{selectNode(n);if(held)extras?.neighborhood(n);},onHover:(n,p)=>showHover(n,p),onCamera:k=>$('zoomLevel').textContent=num(k*100,0)+'%',t});
renderer.placementLayer=new PlacementLayer($('recent-placement-layer'),row=>selectPlacedSpecies(row.record.latinName));
const occurrences=createOccurrencePanel();

const atlasText=(english,chinese)=>state.lang==='zh'?chinese:english;
const roleLabels=()=>({stem:atlasText('Cetacean stem','鲸类干群'),transition:atlasText('Incoming crown branch','进入冠群的分支'),crown:atlasText('Cetacean crown','鲸类冠群')});
const ma=(value,digits=6)=>num(value,digits)+' Ma';

function currentPlacementName(){return (state.record||recordFor(state.selected))?.recentSpecies?.latinName;}

function contextTree(){
 if(contextTreePromise)return contextTreePromise;
 const meta=manifest.datasets.find(dataset=>dataset.id==='cetacea-time');
 contextTreePromise=Promise.resolve(treeCache.get(meta.id)||readJSON('./data/'+meta.file))
  .then(raw=>prepareAtlasTree(raw.root,meta)).catch(error=>{contextTreePromise=null;throw error;});
 return contextTreePromise;
}

async function renderContext(rows,copy){
 const details=$('placement-context'), missing=rows.filter(row=>!row.anchorId);
 const previous=details.dataset.tree;
 details.hidden=!state.showNewSpecies||missing.length===0;
 if(details.hidden)return;
 details.dataset.tree=state.dataset;
 if(previous!==state.dataset)details.open=true;
 $('placement-context-title').textContent=`${copy.closeups} · ${missing.length}`;
 $('placement-context-note').textContent=`${copy.contextTree} · Lloyd & Slater (2021) · ${copy.legend}`;
 const snapshot=state.tree,layout=state.view;
 try{
  const reference=await contextTree();
  if(!state.showNewSpecies||snapshot!==state.tree||layout!==state.view||copy!==placementCopy(state.lang))return;
  const names=new Set(missing.map(row=>placementKey(row.record.latinName)));
  const context=resolveRecentPlacements(reference,recentSpecies,placementDefinitions).filter(row=>names.has(placementKey(row.record.latinName)));
  const contextView=layoutTree(inducedView(reference),state.view,true,{radius:300,width:950,height:560});
  if(!contextRenderer){
   contextRenderer=new TreeRenderer($('contextTreeCanvas'),{onSelect:()=>{},t});
   contextRenderer.placementLayer=new PlacementLayer($('context-placement-layer'),row=>selectPlacedSpecies(row.record.latinName));
  }
  contextRenderer.setView(contextView,reference.meta);
  contextRenderer.placementLayer.set(context,contextView,copy);
  contextRenderer.placementLayer.select(currentPlacementName());
 }catch{
  $('placement-context-note').textContent=copy.unresolved;
 }
}

function applyPlacementOverlay(){
 const copy=placementCopy(state.lang);
 const rows=resolveRecentPlacements(state.tree,recentSpecies,placementDefinitions);
 placementsByName=new Map(rows.map(row=>[placementKey(row.record.latinName),row]));
 renderer.showNewSpecies=state.showNewSpecies;
 if(extras?.localRenderer)extras.localRenderer.showNewSpecies=state.showNewSpecies;
 renderer.placementLayer.set(state.showNewSpecies?rows:[],view,copy);
 renderer.placementLayer.select(currentPlacementName());
 renderer.schedule();
 $('recent-placement-layer').setAttribute('aria-label',copy.overlay);
 $('context-placement-layer').setAttribute('aria-label',copy.contextTree);
 $('uniqueCountLabel').textContent=copy.catalogue;
 $('recentCountLabel').textContent=copy.allRecent;
 void renderContext(rows,copy);
}

function selectPlacedSpecies(name,{fromRoster=false}={}){
 const key=placementKey(name),record=recordMap.get(key),row=placementsByName.get(key);
 if(!record)return;
 if(row?.anchorId&&!view.nodes.some(node=>node.data.id===row.anchorId)){
  state.group='all';state.branch=null;if(extras)extras.scope='all';rebuildView();
 }
 if(row?.status==='native')selectNode(state.tree.byId.get(row.anchorId));
 else selectRecord(record);
 if(row?.anchorId){
  renderer.select(row.anchorId);
  if(fromRoster&&state.showNewSpecies){renderer.fit();$('chartPane').scrollIntoView({block:'nearest'});}
 }else if(fromRoster&&state.showNewSpecies){
  $('placement-context').open=true;
  contextRenderer?.fit();$('placement-context').scrollIntoView({block:'nearest'});
 }
}

function renderSourceMetrics(){
 const target=$('source-metrics'), tree=state.tree;
 if(!tree)return;
 const modeNote=atlasText('Model ages are from the source tree. The angles and row order lay out its branching order. Geographic proximity and overlap are separate evidence.',
  '模型年龄取自来源树。角度和行序呈现分叉关系，地理远近和记录共存是独立证据。');
 const ageButton=(node,label)=>`<button class="text-button" data-node-age="${esc(node.age)}" title="${esc(modeNote)}">${esc(label)} · ${esc(ma(node.age))}</button>`;
 const root=tree.meta.dated?ageButton(tree.root,atlasText('Source root','来源树根节点')):'';
 const crown=tree.meta.dated&&tree.crownNode?ageButton(tree.crownNode,roleLabels().crown):'';
 const legend=tree.crownNode?Object.entries(roleLabels()).map(([role,label])=>`<span data-role="${role}">${esc(label)}</span>`).join(''):'';
 const title=atlasText('How to read the shape of the tree','如何理解树的形状');
 const reading=atlasText('A ladder-like view can favour familiar living whales and obscure overlapping fossil lineages. Keep the dated tree for descent. The score’s coexistence layer links lineages sampled at the same age.',
  '把鲸类演化看成通向现生鲸的一条阶梯，会放大熟悉的分支，并掩盖同时存在的化石支系。定年树表达祖先关系，演化声谱的共存连线表达化石记录的时间重叠。');
 const rootSplits=tree.meta.dated?tree.root.children.map(child=>{
  const samples=descendants(child).slice(0,3).map(tip=>taxonLabel(tip.display)).join(' · ');
  return `<li>${esc(ma(tree.root.age-child.age))} · ${child.count} ${esc(t('tips'))} · ${esc(samples)}</li>`;
 }).join(''):'';
 const key=placementCopy(state.lang),matched=[...placementsByName.values()].filter(row=>row.anchorId);
 const annotated=matched.filter(row=>row.status==='mapped').length;
 const originalTips=tree.meta.archivedTipCount??tree.leaves.length;
 const sourceLabel=`${num(originalTips,0)} ${key.original}${tree.meta.archivedTipCount?' · '+num(datedSupplementCount,0)+' '+atlasText('annotated time-tree tips','有注释的年代树末端'):''} · ${num(annotated,0)} ${key.added} · ${num(matched.length,0)} / ${num(recentSpecies.taxa.length,0)} ${key.allRecent}`;
 const countDetails=atlasText(`${manifest.uniqueSourceLabels} labels in published trees + ${manifest.additionalLabels} additional species names. One of the 28 already appears in a source tree. The two Mesoplodon additions are labelled separately.`,
  `已发表树含 ${manifest.uniqueSourceLabels} 个标签，另补 ${manifest.additionalLabels} 个种名。28 个新种中有 1 个已在来源树中。另有两种中喙鲸纳入年代树并注明依据。`);
 target.innerHTML=`<div class="tree-evidence-legend">${root}${crown}${legend}</div><p id="placement-count" data-source-tips="${originalTips}" data-mapped="${matched.length}" data-additional="${annotated}">${esc(sourceLabel)}</p>
  <p class="placement-legend"${state.showNewSpecies?'':' hidden'}>${esc(key.legend)}</p><details><summary>${esc(title)}</summary><p>${esc(modeNote)} ${esc(reading)}</p><p>${esc(countDetails)}</p>
  ${rootSplits?`<p>${esc(atlasText('Source root branches. Parent-to-child duration, descendant count and example tips.','源树根部分叉。各列给出父子节点时长、后代末端数及部分例子。'))}</p><ul>${rootSplits}</ul>`:''}</details>`;
 for(const button of target.querySelectorAll('[data-node-age]'))button.addEventListener('click',()=>{
  const unit=findGeologicalUnit(timeData.units,Number(button.dataset.nodeAge));
  if(unit)openGeologyContext(unit,state.lang);
 });
 renderRecentTrack($('recent-species-track'),{recent:recentSpecies,placements:placementsByName,lang:state.lang,groupLabel:t,showMarkers:state.showNewSpecies,
  onSelect:name=>selectPlacedSpecies(name,{fromRoster:true})});
}

function updateScoreLink(name){
 const query=new URLSearchParams({lang:state.lang});
 if(!state.showNewSpecies)query.set('newSpecies','hide');
 $('evidence-score-link').href='./sonification.html?'+query;
 if(name)query.set('taxon',name);
 document.querySelector('.score-launch').href='./sonification.html?'+query;
}

function sourcePosition(node){
 const tree=state.tree, labels=roleLabels();
 const position=node.crownRole?labels[node.crownRole]:null;
 const branch=node.parent&&tree.meta.dated?ma(node.depthLength-node.parent.depthLength):null;
 const depth=tree.meta.dated?ma(node.depthLength):null;
 const parts=[position,depth?atlasText('Distance from root','距源树根节点')+' '+depth:null,
  branch?atlasText('Incoming branch','入边时长')+' '+branch:null].filter(Boolean);
 if(!parts.length)return '';
 return `<p class="source-position">${parts.map(esc).join(' · ')}</p>`;
}

function compareOccurrences(first,second){
 const rows=node=>(profileData.profiles[normalise(node.name)]?.occurrences||[]).flatMap(row=>{
  if([row.min_ma,row.max_ma,row.lng,row.lat].some(value=>value==null||value===''))return [];
  const [younger,older,lng,lat]=[row.min_ma,row.max_ma,row.lng,row.lat].map(Number);
  return [younger,older,lng,lat].every(Number.isFinite)?[{younger,older,lng,lat}]:[];
 });
 const left=rows(first),right=rows(second), radians=Math.PI/180;
 let closest=Infinity;
 for(const a of left)for(const b of right){
  if(Math.max(a.younger,b.younger)>Math.min(a.older,b.older))continue;
  const haversine=Math.sin((a.lat-b.lat)*radians/2)**2+Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin((a.lng-b.lng)*radians/2)**2;
  closest=Math.min(closest,12742.0176*Math.asin(Math.sqrt(Math.min(1,haversine))));
 }
 return Number.isFinite(closest)?closest:null;
}

function relationshipDetails(node){
 const tree=state.tree;
 const options=nearestTaxa(tree,node,3);
 if(!options.length)return '';
 const records=options.map(peer=>{
  const ancestor=mrca([node,peer]);
  const distance=tree.meta.dated?ma(phyloDistance(node,peer)):num(phyloDistance(node,peer,false),0)+' '+atlasText('edges','条分支');
  const rootAge=tree.meta.dated?`${atlasText('shared ancestor','共同祖先')} ${ma(ancestor.age)}`:'';
  const geography=compareOccurrences(node,peer);
  const places=geography==null?'':`${num(geography,0)} km · ${atlasText('nearest modern discovery sites with overlapping fossil ages','年代重叠样本的最近现代发现地')}`;
  return `<li><i>${esc(taxonLabel(peer.display))}</i> · ${[distance,rootAge,places].filter(Boolean).map(esc).join(' · ')}</li>`;
 });
 return `<details class="source-position"><summary>${esc(atlasText('Source-tree and discovery distances','源树距离与发现地距离'))}</summary><ul>${records.join('')}</ul></details>`;
}

async function readJSON(path){const r=await fetch(path);if(!r.ok)throw new Error(`${path}: HTTP ${r.status}`);return r.json();}
function recordFor(node){return recordMap?.get(normalise(node?.name));}
function ageText(range){if(!range)return t('ageRangeUnavailable');if(range[0]===0&&range[1]===0)return t('present');if(range[0]===range[1])return '≈ '+num(range[0])+' '+t('ma');return num(range[1])+'–'+num(range[0])+' '+t('ma');}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,3200);}
function persist(){const p=new URLSearchParams(location.search);p.set('lang',state.lang);p.set('tree',state.dataset);p.set('view',state.view);if(state.showNewSpecies)p.delete('newSpecies');else p.set('newSpecies','hide');if(state.group==='all')p.delete('lineage');else p.set('lineage',state.group);if(extras?.scope&&extras.scope!=='all')p.set('scope',extras.scope);else p.delete('scope');if(state.branch)p.set('branch',state.branch);else p.delete('branch');const taxon=state.record?.latinName||state.selected?.display;if(taxon)p.set('taxon',taxon);else p.delete('taxon');history.replaceState(null,'',location.pathname+'?'+p.toString());}
function setLocale(lang){if(!TEXT[lang])return;state.lang=lang;document.documentElement.lang=lang==='el'?'el-polyton':lang;for(const [selector,page] of [['.score-launch','sonification'],['[data-i18n="specimenRegister"]','specimens'],['[data-i18n="lineageNotes"]','lineage-notes'],['#evidence-score-link','sonification'],['[data-i18n="paleomapLink"]','paleomap'],['[data-i18n="researchExplorer"]','research-explorer'],['[data-i18n="researchSources"]','research-sources'],['[data-i18n="matrixDownloads"]','data-downloads']]){document.querySelector(selector).href='./'+page+'.html?lang='+(page==='sonification'||page==='paleomap'||lang==='zh'?lang:'en');}document.querySelector('.brand').href='./atlas.html?lang='+lang;const studyLink=$('study-placement-link');studyLink.href='./fossil-placements.html?lang='+lang;studyLink.textContent=({de:'Fossilpositionen und Matrizen',el:'Θέσεις απολιθωμάτων και πίνακες',zh:'化石系统位置与矩阵'})[lang]||'Fossil placements & matrices';document.title=t('headline')+' | CetaceanPhylogeny';document.querySelectorAll('[data-i18n]').forEach(el=>el.textContent=t(el.dataset.i18n));document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));$('taxonSearch').placeholder=t('searchPlaceholder');$('datasetSelect').setAttribute('aria-label',t('publishedTree'));$('treeCanvas').setAttribute('aria-label',t('publishedTree')+' · Cetacea');$('fullScreenButton').setAttribute('aria-label',t('fullScreen'));$('fullScreenButton').title=t('fullScreen');$('closeDialog').setAttribute('aria-label',t('close'));$('zoomIn').setAttribute('aria-label',t('zoomIn'));$('zoomOut').setAttribute('aria-label',t('zoomOut'));$('downloadNewick').title=t('newickHint');renderControls();evolutionUI?.localise();extras?.localise();if(state.tree){renderHeadings();renderDetail();renderer.schedule();}if($('libraryDialog').open)renderDialog();persist();}
function renderControls(){if(!manifest)return;$('datasetSelect').innerHTML=manifest.datasets.map(d=>`<option value="${d.id}">${esc(t(d.titleKey))}</option>`).join('');$('datasetSelect').value=state.dataset;$('lineageFilters').innerHTML=groups.map(g=>`<button data-lineage="${g}" style="--clade-color:${COLORS[g]}" aria-pressed="${g===state.group}">${esc(t(g))}</button>`).join('');$('catalogueCount').textContent=num(catalogue.taxa.length,0)+' '+t('records');document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));}

async function loadDataset(id,{taxon,keepRecord=false}={}){const ticket=++loadTicket;const meta=manifest.datasets.find(d=>d.id===id)||manifest.datasets[0];state.dataset=meta.id;state.branch=null;$('loading').hidden=false;showHover(null);try{let raw=treeCache.get(meta.id);if(!raw){raw=await readJSON('./data/'+meta.file);treeCache.set(meta.id,raw);}if(ticket!==loadTicket)return;state.tree=attachProfiles(prepareAtlasTree(raw.root,meta),profileData?.profiles||{});for(const tip of state.tree.leaves)tip.recentSpecies=Boolean(recordFor(tip)?.recentSpecies);extras?.setTree(state.tree,catalogue);if(ticket===1&&params.get('branch')&&state.tree.byId.has(params.get('branch')))state.branch=params.get('branch');state.selected=null;if(!keepRecord)state.record=null;renderControls();rebuildView();const proposed=taxon||(ticket===1&&params.get('taxon'))||meta.defaultTaxon||(meta.source==='kimura'?'Miophyseter gunmaensis':'Cynthiacetus peruvianus');const found=state.tree.byName.get(normalise(proposed));if(found&&state.group!=='all')selectVisibleNode(found);else if(found)selectNode(found,false);else{const record=recordMap.get(normalise(proposed))||extras?.findRecord(proposed);if(record?.recentSpecies)selectPlacedSpecies(record.latinName);else if(record)selectRecord(record);else selectNode(state.tree.root,false);}persist();$('loading').hidden=true;updateDebug();}catch(error){if(ticket!==loadTicket)return;$('loading').hidden=true;$('emptyState').hidden=false;toast(String(error.message));}}

function rebuildView(){if(!state.tree)return;view=inducedView(state.tree,state.group,state.branch,extras?.ids());const availableHeight=Math.max(260,renderer.h-165),availableWidth=Math.max(220,renderer.w-115);layoutTree(view,state.view,state.tree.meta.dated,{width:950,height:Math.max(380,Math.min(1900,availableHeight/availableWidth*1185-45)),radius:300});renderer.setView(view,state.tree.meta);renderer.select(state.selected?.id);evolutionUI?.setTree(state.tree,view);$('emptyState').hidden=!!view.root;$('showTime').disabled=!state.tree.meta.dated;renderer.showTime=$('showTime').checked;renderHeadings();renderControls();updateDebug();}
function renderHeadings(){const meta=state.tree.meta,source=manifest.sources[meta.source];$('treeStatus').textContent=t(meta.dated?'timeTree':'topologyTree')+' · '+source.year;$('chartTitle').textContent=taxonLabel(state.group==='all'?(meta.cladeTitle||(meta.source==='kimura'?'Physeteroidea':meta.source==='marx'?'Basilosauridae':'Cetacea')):groupLatin[state.group]);$('chartSub').textContent=num(view.leaves.length,0)+' '+t('tips')+' · '+(meta.dated&&view.root?num(view.maxAge)+'–0 '+t('ma'):t('dateOnly'));$('sourceCitation').textContent=source.authors+' ('+source.year+') · '+source.doi;$('sourceCitation').title=source.title;$('resetBranch').hidden=!state.branch;applyPlacementOverlay();renderSourceMetrics();}
function selectNode(node,move=false){state.selected=node;state.record=null;renderer.select(node.id);renderDetail();evolutionUI?.onSelection(node);persist();if(move&&!extras?.auto)renderer.panTo(node.id);updateDebug();}
function selectVisibleNode(preferred){
 const visible=view.nodes.find(node=>node.data===preferred)??view.leaves[0];
 if(visible){selectNode(visible.data);return;}
 state.selected=null;
 state.record=null;
 renderer.select(null);
 renderDetail();
 updateDebug();
}
function selectRecord(record){state.record=record;state.selected=null;renderer.select(null);renderDetail();persist();updateDebug();}
function nodeHeading(node){if(node.name)return taxonLabel(node.display);if(node===state.tree.root)return state.tree.meta.source==='marx'?taxonLabel('Archaeoceti')+' + '+taxonLabel('Neoceti'):taxonLabel(state.tree.meta.source==='kimura'?'Physeteroidea':'Cetacea');const children=descendants(node),genera=new Set(children.map(n=>genusOf(n.name)));if(genera.size===1)return taxonLabel([...genera][0]);return t('unnamed');}
function renderDetail(){
 renderDetailBase();
 evolutionUI?.decorateDetail(state.selected,state.record);
 extras?.detail(state.selected,state.record);
 const record=state.record||recordFor(state.selected);
 const detail=$('detailPanel');
 const recentName=record?.recentSpecies?.latinName;
 renderer.placementLayer.select(recentName);
 contextRenderer?.placementLayer.select(recentName);
 contextRenderer?.schedule();
 renderer.schedule();
 if(state.selected){
  detail.insertAdjacentHTML('beforeend',sourcePosition(state.selected));
  if(state.selected.name)detail.insertAdjacentHTML('beforeend',relationshipDetails(state.selected));
 }
 const selectedName=state.selected?.display||record?.latinName||'';
 if(/^Zygophyseter(?: |$)/i.test(selectedName)){
  const params=new URLSearchParams({lang:state.lang});
  detail.insertAdjacentHTML('beforeend',`<p><a href="./specimens?${params}#zygophyseter">${esc(t('specimenRegister'))} · Zygophyseter</a></p>`);
 }
 if(record?.recentSpecies){
  const fossil=record.recentSpecies;
  const placement=placementsByName.get(placementKey(fossil.latinName));
  const labels=placementCopy(state.lang), range=getFossilRange(placement||fossil);
  const status=placement&&(labels[placement.relation||placement.status]);
  const reference=placement?.referenceNames?.length?`${labels.anchors} · ${placement.referenceNames.map(taxonLabel).join(' / ')}`:'';
  const query=new URLSearchParams({lang:state.lang,tree:'cetacea-time',view:state.view,taxon:fossil.latinName});
  const context=placement&&!placement.anchorId?`<p><a href="./atlas.html?${esc(query)}">${esc(labels.contextLink)}</a></p>`:'';
  const analysis=placement?.contextLink?`<p><a href="${esc(placement.contextLink+(placement.contextLink.includes('?')?'&':'?')+'lang='+state.lang)}">${esc(atlasText('Study-specific tree','查看原研究树'))}</a></p>`:'';
  detail.insertAdjacentHTML('beforeend',`<section class="study-placement source-position"><span class="new-species">new-species</span>
   <h3>${esc(atlasText('Placement in the describing paper','描述论文给出的系统位置'))}</h3><p>${esc(fossil.placement)}</p>
   ${status?`<p class="placement-status" data-status="${esc(placement.status)}"><strong>${esc(status)}</strong>${reference?`<br>${esc(reference)}`:''}</p>`:''}
   ${placement?.reason?`<p>${esc(placement.reason)}</p>`:''}
   <p>${[fossil.age,fossil.locality].filter(Boolean).map(esc).join(' · ')}</p>
   ${range?`<p>${esc(labels.fossil)} · ${esc(ageText(range))}${placement?.fossilAgeBasis?' · '+esc(placement.fossilAgeBasis):''}</p>`:''}
   ${context}${analysis}<a href="${srcURL(fossil.sourceURL)}">${esc(fossil.authors+' · '+fossil.publicationDate)}</a></section>`);
 }
 if(record?.placementNotes){
  const copy=record.placementNotes;
  const title={zh:'文献中的系统位置',de:'Veröffentlichte Platzierung',el:'Δημοσιευμένη τοποθέτηση',en:'Published placement'};
  const caption={zh:'研究注释与矩阵',de:'Forschungsnotizen und Matrizen',el:'Σημειώσεις και πίνακες',en:'Research notes and matrices'};
  detail.insertAdjacentHTML('beforeend',`<section class="pbdb-occurrences study-placement"><h3>${esc(title[state.lang])}</h3>
   <p>${esc(copy[state.lang]||copy.en)}</p>${record.locality?`<p><small>${esc(record.locality)}</small></p>`:''}
   <a href="./fossil-placements.html?lang=${esc(state.lang)}#${esc(record.placementSlug)}">${esc(caption[state.lang])}</a></section>`);
 }
 const evidence=state.selected?.placementEvidence;
 if(evidence){
  const provisional=state.selected.provisionalPlacement;
  const heading=provisional?atlasText('Historical fossil · placement unresolved','历史化石记录 · 位置未定'):atlasText('Molecular supplement to the dated tree','年代树的分子证据补充');
  detail.insertAdjacentHTML('beforeend',`<section class="source-position" data-time-tree-supplement><h3>${esc(heading)}</h3><p>${esc(evidence[state.lang]||evidence.en)}</p><a href="${srcURL(evidence.source)}" target="_blank" rel="noopener">${esc(atlasText('View evidence','查看证据'))}</a>${evidence.revision?` · <a href="${srcURL(evidence.revision)}" target="_blank" rel="noopener">${esc(atlasText('Fossil review','化石修订研究'))}</a>`:''}</section>`);
 }
 const name=state.record?.latinName||(state.selected?.name?state.selected.display:null);
 if(name&&normalise(name)==='scaldicetus caretti'){
  const copy={
   en:['Type species of Scaldicetus','Recent treatments restrict the name to the lectotype IRSNB M. 512, a tooth from the late Miocene of Borgerhout, Belgium.','Museum record','Taxonomic assessment'],
   zh:['斯卡尔鲸属的模式种','近年的分类研究将此学名限定于选模标本 IRSNB M. 512。这枚牙齿出土于比利时博赫尔豪特的晚中新世地层。','馆藏记录','分类研究'],
   de:['Typusart von Scaldicetus','Neuere Arbeiten beschränken den Namen auf den Lectotypus IRSNB M. 512, einen Zahn aus dem späten Miozän von Borgerhout in Belgien.','Museumsdatensatz','Taxonomische Studie'],
   el:['Είδος τύπου του Scaldicetus','Νεότερες μελέτες περιορίζουν το όνομα στον λεκτότυπο IRSNB M. 512, ένα δόντι από το ύστερο Μειόκαινο του Μπόργκερχαουτ στο Βέλγιο.','Κατάλογος μουσείου','Ταξινομική μελέτη'],
  }[state.lang];
  detail.insertAdjacentHTML('beforeend',`<section class="source-position" data-type-species="Scaldicetus caretti"><h3>${copy[0]}</h3><p>${copy[1]}</p><p><a href="https://virtualcollections.naturalsciences.be/virtual-collections/paleontology/Fossil%20Vertebrates/Fossil%20Mammals/cetacea/scaldicetus-caretti-du-bus-1867">${copy[2]}</a> · <a href="https://repository.naturalis.nl/pub/800553">${copy[3]}</a></p></section>`);
 }
 updateScoreLink(name);
 occurrences.mount(detail,{name,lang:state.lang,rank:state.record?.rank});
}
function renderDetailBase(){if(state.record)return renderRecordDetail(state.record);const n=state.selected;if(!n){$('detailPanel').innerHTML=`<p class="detail-kicker">${esc(t('branch'))}</p><h2>${esc(taxonLabel('Cetacea'))}</h2><p class="description">${esc(t('selectHint'))}</p>`;return;}
 const terminal=!!n.name,record=recordFor(n),source=manifest.sources[state.tree.meta.source];const range=record?.ageRangeMa||n.occurrenceMa;const context=GROUP_DESCRIPTIONS[n.group]||GROUP_DESCRIPTIONS.all;const description=(record&&recordDescription(record,state.lang))||(terminal?t('terminalDescription')+' '+context[state.lang]:context[state.lang]+' '+t('branchDescription').replace('{n}',num(n.count,0)));
 let timing='';if(state.tree.meta.dated)timing+=`<div><dt>${esc(t('modelAge'))}</dt><dd>${num(n.age)} ${esc(t('ma'))}</dd></div>`;else timing+=`<div><dt>${esc(t('topologyOnly'))}</dt><dd><small>${esc(t('topologyHint'))}</small></dd></div>`;
 if(terminal&&(range||record?.ageText))timing+=`<div><dt>${esc(t('occurrence'))}</dt><dd>${esc(ageText(range))}<small>${esc((record&&recordAgeLabel(record,state.lang))||t('occurrenceSource'))}</small></dd></div>`;
 if(!terminal)timing+=`<div><dt>${esc(t('members'))}</dt><dd>${num(n.count,0)}</dd></div>`;
 const nearby=nearestTaxa(state.tree,n,3);const isLiving=range?.[1]===0;const isFossil=!!range?.[1]||(!isLiving&&!!record?.ageText);
 const profileSource=record?.doi&&record.doi!==source.doi?`<br>${esc({en:'Taxon profile',de:'Taxonprofil',el:'Περιγραφή ταξινομικής μονάδας',zh:'分类单元资料'}[state.lang])}: <a href="${srcURL(record.sourceURL)}" target="_blank" rel="noopener">${esc(record.doi)}</a>`:'';
 $('detailPanel').innerHTML=`<p class="detail-kicker" style="--clade-color:${COLORS[n.group]||COLORS.all}">${esc(t(terminal?'terminal':'selectedBranch'))}</p><h2>${terminal?renderedName(n.display):esc(nodeHeading(n))}</h2>${terminal?nameEvidence(n.display):''}<p class="detail-common">${esc(t(n.group||'all'))}</p><div class="detail-metadata"><span>${esc(t(terminal?(isLiving?'living':isFossil?'fossil':'statusUnknown'):'branch'))}</span><span>${source.year}</span>${state.tree.meta.characterCount?`<span>${state.tree.meta.characterCount} ${esc({en:'characters',de:'Merkmale',el:'χαρακτήρες',zh:'性状'}[state.lang])}</span>`:''}</div><p class="description">${esc(description)}</p><dl class="time-data">${timing}</dl><div class="relative-block"><h3 class="detail-section-title">${esc(t(terminal?'nearby':'representatives'))}</h3><div class="relative-list">${nearby.map(v=>`<button data-node="${v.id}" style="--clade-color:${COLORS[v.group]||COLORS.other}"><span class="taxon-dot"></span><span>${esc(taxonLabel(v.display))}</span></button>`).join('')}</div></div>${!terminal?`<button class="focus-button" data-focus="${n.id}">${esc(t('focusBranch'))}</button>`:''}<p class="detail-source">${esc(t('source'))}: ${esc(source.authors)} (${source.year}).<br><a href="${srcURL(source.url)}" target="_blank" rel="noopener">${esc(source.doi)}</a>${profileSource}</p>`;
}
function renderRecordDetail(record){const inTree=record.treeDatasets?.length>0,ageLabel=recordAgeLabel(record,state.lang)||record.ageText?.en;$('detailPanel').innerHTML=`<p class="detail-kicker" style="--clade-color:${COLORS[record.group==='Basilosauridae'?'basilosaurids':'physeteroids']||COLORS.all}">${esc(t('recent'))}</p><h2>${renderedName(record.latinName)}</h2>${nameEvidence(record.latinName)}<p class="detail-common">${esc(recordGroup(record,state.lang))}</p><div class="detail-metadata"><span>${esc(t(inTree?'inTree':'catalogueOnly'))}</span>${record.publicationDate?`<span>${esc(record.publicationDate.slice(0,4))}</span>`:''}</div><p class="description">${esc(recordDescription(record,state.lang))}</p><dl class="time-data"><div><dt>${esc(t('occurrence'))}</dt><dd>${esc(record.ageRangeMa?ageText(record.ageRangeMa):ageLabel||t('ageRangeUnavailable'))}${record.ageRangeMa&&ageLabel?`<small>${esc(ageLabel)}</small>`:''}</dd></div></dl>${inTree?`<button class="focus-button" data-record-locate="${esc(record.latinName)}">${esc(t('locate'))}</button>`:''}<p class="detail-source"><a href="${srcURL(record.sourceURL)}" target="_blank" rel="noopener">${esc(t('readPaper'))}</a><br>${esc(record.doi||'')}</p>`;}
function showHover(node,p){const tip=$('hoverTooltip');if(!node){tip.hidden=true;return;}tip.innerHTML=`<strong>${esc(nodeHeading(node))}</strong><small>${esc(node.name?(node.age!==null?num(node.age)+' '+t('ma'):t('terminal')):num(node.count,0)+' '+t('tips'))} · ${esc(t('holdHint'))}</small>`;tip.hidden=false;tip.style.left=Math.min(p.x+14,renderer.w-230)+'px';tip.style.top=Math.max(110,Math.min(p.y+14,renderer.h-100))+'px';}

function openDialog(kind){state.dialog=kind;renderDialog();const dialog=$('libraryDialog');dialog.setAttribute('aria-labelledby','dialogTitle');dialog.showModal();}
function renderDialog(){const recent=state.dialog==='catalogue';$('dialogEyebrow').textContent=t(recent?'researchUpdates':'caption');$('dialogTitle').textContent=t(recent?'recentSpecies':'sourceTitle');$('dialogBody').innerHTML=recent?catalogueHTML():sourcesHTML();}
function catalogueHTML(){const recent=[...catalogue.taxa].sort((a,b)=>(b.publicationDate||'').localeCompare(a.publicationDate||''));return `<p class="catalogue-note">${esc(t('catalogueNote'))}</p><p class="method-copy">${esc(t('catalogueIntro'))}</p>${state.lang==='zh'?'<p class="method-copy">完整的中文译名、词义和命名出处已收录于 <a href="./nomenclature.html">鲸类中文译名表</a>。</p>':''}<div class="catalogue-grid">${recent.map(r=>`<article class="record-card"><div class="record-meta"><span>${esc(recordGroup(r,state.lang))}</span><span>${esc((r.publicationDate||'').slice(0,4))}</span></div><h3>${renderedName(r.latinName)}</h3><p>${esc(recordDescription(r,state.lang))}</p><p>${esc(recordAgeLabel(r,state.lang)||ageText(r.ageRangeMa))}</p><div class="record-actions"><a href="${srcURL(r.sourceURL)}" target="_blank" rel="noopener">${esc(t('readPaper'))}</a><button data-record="${esc(r.latinName)}">${esc(t(r.treeDatasets?.length?'locate':'catalogueOnly'))}</button></div></article>`).join('')}</div>`;}
function nameEvidence(name){
 if(state.lang!=='zh')return '';
 const translation=chineseTaxon(name),source=chineseTaxonSources[translation.source];
 const title=translation.source==='scientific'?'沿用来源学名':source.label;
 if(translation.nomenclature){
  const link='./nomenclature.html?'+new URLSearchParams({q:name});
  return `<small class="name-evidence"><a href="${esc(link)}">${esc(title)} · 查看词源</a></small>`;
 }
 return `<small class="name-evidence">${source.url?`<a href="${srcURL(source.url)}" target="_blank" rel="noopener">${esc(title)}</a>`:esc(title)}</small>`;
}
function namingSources(){
 if(state.lang!=='zh')return '';
 const keys=['modern-author','author','fisheries','gazette','cites','smm-translation','edna','ivpp','scientific'];
 return `<section class="naming-sources"><h3>中文名称依据</h3><p>译名优先依据原始命名或可辨认的拉丁语与古希腊语词义。通行名、指定译名与音译暂名各有标记。<a href="./nomenclature.html">浏览译名与词源表</a>。</p><ul>${keys.map(key=>chineseTaxonSources[key]).filter(Boolean).map(source=>`<li>${source.url?`<a href="${srcURL(source.url)}" target="_blank" rel="noopener">${esc(source.label)}</a>`:esc(source.label)}</li>`).join('')}</ul></section>`;
}
function sourcesHTML(){return `<p class="method-copy">${esc(t('methodIntro'))}</p>${namingSources()}<div class="method-points">${[['methodTiming','methodTimingCopy'],['methodTopology','methodTopologyCopy'],['methodUpdates','methodUpdatesCopy'],['methodControls','methodControlsCopy']].map(([a,b])=>`<article><h3>${esc(t(a))}</h3><p>${esc(t(b))}</p></article>`).join('')}</div><div class="source-grid"><article class="source-card"><span class="source-year">LLOYD & SLATER · 2021</span><h3>${esc(t('supplement'))}</h3><p>${esc(t('sourceSnapshot'))}. ${esc(t('evidenceNote'))}</p><a href="./${manifest.sourcePDF.file}" target="_blank" rel="noopener">PDF · ${state.lang==='zh'?'24 页':'24 pp'}</a><a href="./downloads/Cetacea_Dangerous_median_paged.pdf" target="_blank" rel="noopener">${esc(t('treePdf'))}</a><a href="https://github.com/graemetlloyd/ProjectBlackFish" target="_blank" rel="noopener">${esc(t('rawData'))}</a></article>${Object.entries(manifest.sources).map(([id,s])=>{const scope=sourceScope(id,s,state.lang);const translatedTitle=state.lang==='zh'&&sourceTranslation(id);return `<article class="source-card"><span class="source-year">${esc(s.authors)} · ${s.year}</span><h3 lang="en">${esc(s.title)}</h3>${translatedTitle?`<p>${esc(translatedTitle)}</p>`:''}<a href="${srcURL(s.url)}" target="_blank" rel="noopener">${esc(t('sourcePaper'))}</a>${s.dataURL?`<a href="${srcURL(s.dataURL)}" target="_blank" rel="noopener">${esc(t('sourceDataset'))}</a>`:''}<p>${esc(s.doi)}</p>${scope?`<p>${esc(scope)}</p>`:''}</article>`;}).join('')}</div>`;}
async function locateRecord(record){$('libraryDialog').close();if(extras)extras.scope='all';if(record.recentSpecies){selectPlacedSpecies(record.latinName,{fromRoster:true});return;}const available=record.treeDatasets||[];const id=available.includes(state.dataset)?state.dataset:available.find(d=>d.endsWith('2026'))||available.find(d=>d==='cetacea-time')||available[0];if(!id){const tip=state.tree.byName.get(normalise(record.latinName));if(tip){state.group='all';state.branch=null;rebuildView();selectNode(tip,true);}else selectRecord(record);return;}state.group='all';if(id!==state.dataset)await loadDataset(id,{taxon:record.latinName});const n=state.tree.byName.get(normalise(record.latinName));if(n){selectNode(n,true);}else selectRecord(record);}

function searchTaxa(){const query=$('taxonSearch').value,box=$('searchResults');if(!query.trim()){box.hidden=true;$('taxonSearch').setAttribute('aria-expanded','false');return;}extras.search(query);box.hidden=false;$('taxonSearch').setAttribute('aria-expanded','true');}
function closeSearch(){ $('searchResults').hidden=true;$('taxonSearch').setAttribute('aria-expanded','false');$('taxonSearch').value='';}
function download(content,type,filename){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);toast(t('downloaded'));}
function exportCsv(){const rows=[['source_tree','terminal_label','tree_age_Ma','occurrence_youngest_Ma','occurrence_oldest_Ma'],...view.leaves.map(({data:n})=>[state.dataset,n.name,n.age??'',n.occurrenceMa?.[0]??'',n.occurrenceMa?.[1]??''])];const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');download(csv,'text/csv;charset=utf-8',state.dataset+'.csv');}
function updateDebug(){if(!state.tree)return;document.body.dataset.tree=state.dataset;document.body.dataset.view=state.view;document.body.dataset.tips=String(view?.leaves.length||0);document.body.dataset.selected=state.record?.latinName||state.selected?.display||state.selected?.id||'';}

function bind(){
 const newSpeciesToggle=$('showNewSpecies');
 newSpeciesToggle.checked=state.showNewSpecies;
 newSpeciesToggle.addEventListener('change',()=>{
  state.showNewSpecies=newSpeciesToggle.checked;
  if(state.tree){
   applyPlacementOverlay();
   renderSourceMetrics();
  }
  updateScoreLink(state.record?.latinName||state.selected?.display);
  persist();
 });
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>setLocale(b.dataset.lang)));
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;rebuildView();persist();}));
 $('lineageFilters').addEventListener('click',e=>{const b=e.target.closest('[data-lineage]');if(!b)return;state.group=b.dataset.lineage;state.branch=null;rebuildView();const candidates=view.leaves;const match=candidates.find(n=>n.data.name?.startsWith(state.group==='basilosaurids'?'Cynthiacetus_peruvianus':state.group==='physeteroids'?'Livyatan_melvillei':'Orcinus_orca'));selectVisibleNode(match?.data??state.selected);persist();});
 $('datasetSelect').addEventListener('change',e=>{state.group='all';if(extras)extras.scope='all';loadDataset(e.target.value,{taxon:currentPlacementName()});});$('context-fit').addEventListener('click',()=>contextRenderer?.fit());$('zoomIn').addEventListener('click',()=>renderer.zoom(1.65));$('zoomOut').addEventListener('click',()=>renderer.zoom(1/1.65));$('fitTree').addEventListener('click',()=>extras?.auto?extras.update(true):renderer.fit());$('showLabels').addEventListener('change',e=>{renderer.showLabels=e.target.checked;renderer.schedule();});$('showTime').addEventListener('change',e=>{renderer.showTime=e.target.checked;renderer.schedule();});$('resetBranch').addEventListener('click',()=>{state.branch=null;rebuildView();});$('emptyReset').addEventListener('click',()=>{state.group='all';state.branch=null;rebuildView();persist();});
 $('fullScreenButton').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('explorer').requestFullscreen();}catch{renderer.fit();}});
 for(const id of ['sourcesButton','aboutButton'])$(id).addEventListener('click',()=>openDialog('sources'));for(const id of ['catalogueButton','recentButton','catalogueFooter'])$(id).addEventListener('click',()=>openDialog('catalogue'));$('closeDialog').addEventListener('click',()=>$('libraryDialog').close());$('libraryDialog').addEventListener('click',e=>{if(e.target===$('libraryDialog'))$('libraryDialog').close();});
 $('detailPanel').addEventListener('click',e=>{const target=e.target.closest('button');if(!target)return;if(target.dataset.node){const n=state.tree.byId.get(target.dataset.node);if(n){if(!view.nodes.some(node=>node.data===n)){state.group='all';state.branch=null;if(extras)extras.scope='all';rebuildView();}selectNode(n,true);}}if(target.dataset.focus){state.branch=target.dataset.focus;state.group='all';rebuildView();persist();}if(target.dataset.recordLocate){const r=recordMap.get(normalise(target.dataset.recordLocate));if(r)locateRecord(r);}});
 $('dialogBody').addEventListener('click',e=>{const b=e.target.closest('[data-record]');if(b){const r=recordMap.get(normalise(b.dataset.record));if(r)locateRecord(r);}});
 $('taxonSearch').addEventListener('input',searchTaxa);$('taxonSearch').addEventListener('keydown',e=>{if(e.key==='Escape'){closeSearch();}else if(e.key==='Enter'){const first=$('searchResults').querySelector('button');if(first){e.preventDefault();first.click();}}else if(e.key==='ArrowDown'){$('searchResults').querySelector('button')?.focus();}});
 $('searchResults').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.searchExtra){extras.choose(b.dataset.searchExtra);}else if(b.dataset.searchNode){const n=state.tree.byId.get(b.dataset.searchNode);if(n){state.branch=null;state.group='all';rebuildView();selectNode(n,true);}}else if(b.dataset.searchRecord){const r=recordMap.get(normalise(b.dataset.searchRecord));if(r)locateRecord(r);}closeSearch();});document.addEventListener('click',e=>{if(!e.target.closest('.search-area'))$('searchResults').hidden=true;});
 $('downloadNewick').addEventListener('click',()=>download(viewToNewick(view,state.tree.meta.dated),'text/plain;charset=utf-8',state.dataset+'-view.nwk'));$('downloadSvg').addEventListener('click',()=>download(renderer.svg($('chartTitle').textContent,manifest.sources[state.tree.meta.source].authors+' · '+manifest.sources[state.tree.meta.source].doi),'image/svg+xml',state.dataset+'-'+state.view+'.svg'));$('downloadCsv').addEventListener('click',exportCsv);
 $('shareButton').addEventListener('click',async()=>{persist();try{await navigator.clipboard.writeText(location.href);toast(t('shared'));}catch{prompt(t('shareFallback'),location.href);}});
}

async function init(){[manifest,catalogue,profileData,timeData,mediaData,extensionData,recentSpecies,placementDefinitions]=await Promise.all([readJSON('./data/manifest.json'),readJSON('./data/catalogue.json'),readJSON('./data/taxon-profiles.json'),readJSON('./data/stratigraphy.json'),readJSON('./data/media.json'),readJSON('./data/taxonomy-extension.json'),readJSON('./data/new-species-2024-26.json'),readJSON('./data/recent-placements.json')]);placementDefinitions=Object.fromEntries(Object.entries(placementDefinitions).map(([name,definition])=>[placementKey(name),definition]));catalogue=mergeRecentSpecies(catalogue,recentSpecies,groupLatin);recordMap=new Map(catalogue.taxa.map(r=>[normalise(r.latinName),r]));evolutionUI=new EvolutionController(renderer,{getLang:()=>state.lang,getSelected:()=>state.selected,selectNode,locateRecord,findRecord:name=>recordMap.get(normalise(name))||extras?.findRecord(name),extraUpdate:(force,dt)=>extras?.update(force,dt),showWholeTree:()=>{if(state.branch||state.group!=='all'||extras?.scope!=='all'){state.branch=null;state.group='all';if(extras)extras.scope='all';rebuildView();}},toast,download},{profiles:profileData,times:timeData,media:mediaData});extras=new AtlasExtras({getLang:()=>state.lang,getTree:()=>state.tree,getView:()=>view,getSelected:()=>state.selected,renderer,evolution:evolutionUI,t,search:searchTaxa,rebuild:()=>{state.group='all';state.branch=null;rebuildView();renderDetail();persist();},selectNode,selectRecord,locateRecord,locateNode:n=>{state.group='all';state.branch=null;rebuildView();selectNode(n,true);},locateName:name=>{const n=state.tree.byName.get(normalise(name));if(n){extras.scope='all';state.group='all';state.branch=null;rebuildView();selectNode(n,true);}else{const r=extras.findRecord(name);if(r)locateRecord(r);}},focus:id=>{evolutionUI.pause();extras.scope='all';state.group='all';state.branch=id;rebuildView();persist();}},{extension:extensionData,profiles:profileData.profiles,times:timeData});if(extensionData.scopes.some(s=>s.id===params.get('scope')))extras.scope=params.get('scope');$('uniqueCount').textContent=num(manifest.uniqueDisplayedLabels+datedSupplementCount,0);$('recentCount').textContent=num(manifest.recentSpeciesCount,0);$('datasetCount').textContent=manifest.datasets.length;bind();setLocale(state.lang);await loadDataset(state.dataset,{taxon:params.get('taxon')});}

init().catch(error=>{$('loading').hidden=true;$('emptyState').hidden=false;$('chartSub').textContent=String(error.message);toast(String(error.message));});
