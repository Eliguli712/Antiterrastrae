import {greekTaxonKey} from './taxon-labels.mjs';
import {prepareTree} from './tree-engine.mjs';
import {entriesFor, matches, comparePath, nearestEntries} from './research-distance.mjs';

import {localTaxonAliases,localTaxonName} from './taxon-labels.mjs';

const $=id=>document.getElementById(id);
const locales=['zh','en'];
const userLang=new URLSearchParams(location.search).get('lang');
const state={lang:locales.includes(userLang)?userLang:'en',target:'a',entries:[],a:null,b:null,window:'rise'};
const EN={
 skip:'Skip to related taxa',atlas:'Phylogeny atlas',sound:'Evolution in sound',cv:'Research CV',kicker:'CetaceanPhylogeny · Relationships & diversity',title:'Find relatives by branch length',
 intro:'Select a sampled species or clade to explore its closest comparisons on the published dated tree. Search also includes sourced oceanic-habitat tags.',
 sourceTree:'Published dated tree',tips:'terminal taxa',timeReference:'Root age',compare:'Phylogenetic distance',
 method:'Path length is the sum of both branch arms to their most recent common ancestor. Distances are in millions of years (Myr).',
 targetA:'Choose focal A',targetB:'Choose comparison B',keyword:'Keyword',loading:'Loading the published dated tree…',
 nearest:'Closest comparisons to focal A',level:'Comparison level',species:'Species',clades:'Clades',allLevels:'Both',
 ageScope:'Age scope',allAges:'Any age',living:'Living species',fossil:'Fossil species',habitatScope:'Sourced habitat tag',anyDomain:'All records',
 limits:'Equal distances share a rank. Sampling, branch lengths and tree topology influence the ordering. The distances do not score support.',
 chronology:'Miocene changes in diversity',windows:'The colored bands indicate evidence windows. Their vertical positions separate studies and do not represent counts.',
 lateOl:'Late Oligocene',earlyMi:'Early Miocene',middleMi:'Middle Miocene',lateMi:'Late Miocene',rise:'Recovery and expansion',decline:'Later decline',
 notes:'How to read these results',sampleLimits:'Clade nodes are computed from explicit anchor tips. Ancestor–descendant pairs are excluded from nearest-neighbor rankings and remain available for direct comparison. Only taxa sampled in this dated tree have these distances.',
 domainLimits:'Pelagic identifies a sourced regional deep-water or oceanic taxon. Pelagic-Worldwide also needs published cross-basin range evidence. The label does not imply presence in every sea, and is not propagated to fossil relatives or unevaluated taxa.',
 rawTree:'Download published dated tree data',downloads:'Atlas HTML, JSON & CSV downloads',references:'Research sources',
};
const CH={
 "skip": "跳到亲缘距离",
 "downloads": "下载图谱 HTML、数据与 CSV",
 "atlas": "演化图谱",
 "sound": "演化声谱",
 "cv": "研究简历",
 "kicker": "CetaceanPhylogeny · 亲缘与多样性",
 "title": "从枝长找最近亲",
 "intro": "选择有样本的物种或支系，在原始年代树上查看最近的比较对象。关键词也可查找有来源的大洋栖息地标签。",
 "sourceTree": "已发表的年代树",
 "tips": "末端分类单元",
 "timeReference": "根节点年代",
 "compare": "亲缘距离",
 "method": "路径距离等于两者各自到最近共同祖先的枝长之和。单位为百万年（Myr）。",
 "targetA": "选取焦点 A",
 "targetB": "选取比较对象 B",
 "keyword": "关键词",
 "loading": "正在加载已发表的年代树…",
 "nearest": "焦点 A 的最近比较对象",
 "level": "比较层级",
 "species": "物种",
 "clades": "支系",
 "allLevels": "两者",
 "ageScope": "年代范围",
 "allAges": "不限年代",
 "living": "仅现生物种",
 "fossil": "仅化石物种",
 "habitatScope": "有来源的栖息地标签",
 "anyDomain": "全部",
 "limits": "等距的结果按同一名次显示。枝长、分叉节点及数据采样会影响排名，距离本身不表示支持度。",
 "chronology": "中新世多样性演变",
 "windows": "色带表示文献所述的时期，纵向位置用于分隔证据，不代表物种数量。",
 "lateOl": "渐新世晚期",
 "earlyMi": "中新世早期",
 "middleMi": "中新世中期",
 "lateMi": "中新世晚期",
 "rise": "恢复与扩张",
 "decline": "晚中新世下降",
 "notes": "怎样读这些结果",
 "sampleLimits": "焦点为支系时，节点由明确列出的锚定末端计算。嵌套的祖先与后代不参与最近近邻排名，但可以直接比较。没有纳入所选年代树的物种无法获得这套枝长距离。",
 "domainLimits": "Pelagic 标记有深水或大洋栖息地证据的区域性物种。Pelagic-Worldwide 另须有跨大洋分布的来源，不能据此推断每片海域都有记录。化石与未核实物种不自动获得标签。",
 "references": "研究引文",
 "rawTree": "下载已发表的年代树数据"
};
const copy=()=>state.lang==='en'?EN:CH;
const tr=key=>copy()[key]||key;
const choose=(zh,en)=>state.lang==='zh'?zh:en;
const node=(tag,text='',cls='')=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const format=(value,digits=3)=>new Intl.NumberFormat(state.lang,{maximumFractionDigits:digits}).format(value);
const label=e=>state.lang==='zh'?
  /^(?:cf\.? )?\w+cetus(?:\b|_)/iu.test(e.label)?localTaxonName(e.label,'zh'):(e.labelZh||localTaxonName(e.label,'zh')):e.label;
function link(text,href){const a=node('a',text);a.href=href;return a;}
const load=async path=>{const r=await fetch(path);if(!r.ok)throw Error(path+': '+r.status);return r.json();};
const getEntry=id=>state.entries.find(entry=>entry.id===id);
const status=e=>e.type==='clade'?choose('锚定支系','Anchor clade'):e.role==='living'?choose('现生','Living'):e.role==='fossil'?choose('化石','Fossil'):choose('年代状态未明','Age status uncertain');
function treeLink(e) {
 return './atlas.html?tree=cetacea-time&lang='+state.lang+'&'+(e.type==='clade'?'branch='+encodeURIComponent(e.node.id):'taxon='+encodeURIComponent(e.name));
}
function chooseEntry(entry,target) {
 state[target]=entry;
 renderPair();renderNearest();renderSearch();
}
function searchPriority(entry,query) {
 const term=greekTaxonKey(query);
 if([entry.name,entry.labelZh,...localTaxonAliases(entry.name)].some(name=>greekTaxonKey(name)===term))return 2;
 return Number(entry.type==='clade'&&greekTaxonKey(entry.aliases[1])===term);
}
function renderSearch() {
 const q=$('keyword').value.trim();
 const preferred=['Orcinus orca','Tursiops truncatus','Physeter macrocephalus','Balaenoptera musculus','Cynthiacetus peruvianus','Crown Mysticeti'];
 const all=q?state.entries.filter(entry=>matches(q,entry)).sort((a,b)=>searchPriority(b,q)-searchPriority(a,q)||a.name.localeCompare(b.name))
  :preferred.map(name=>state.entries.find(entry=>entry.name===name)).filter(Boolean);
 $('match-count').textContent=q?choose('匹配 '+all.length+' 项，显示前 20 项',all.length+' matches · first 20 shown'):choose('常用比较对象','Suggested comparisons');
 $('search-results').replaceChildren(...all.slice(0,20).map(entry=>{
  const li=node('li'),button=node('button');
  button.type='button';button.dataset.entry=entry.id;
  button.append(node('span',label(entry)),node('small',entry.domain?.[0]||status(entry)));
  button.addEventListener('click',()=>chooseEntry(entry,state.target));
  li.append(button);return li;
 }));
}
function brief(entry,marker) {
 const panel=node('div');
 panel.append(node('small',marker+' · '+status(entry)),node('h3',label(entry)));
 const p=node('p');
 p.append(link(choose('在树中查看','Open in tree'),treeLink(entry)));
 if(entry.domain){
  const badge=link(entry.domain[0],'https://www.fisheries.noaa.gov/species/'+entry.domain[3]);
  p.append(document.createTextNode(' · '),badge);
 }
 panel.append(p);
 if(entry.domain){
  const evidence=node('p',choose(entry.domain[1],entry.domain[2]));
  if(entry.domain[4])evidence.append(document.createTextNode(' · '),link(choose('海洋栖息地来源','Offshore habitat source'),entry.domain[4]));
  panel.append(evidence);
 }
 if(entry.anchors?.length)panel.append(node('p',choose('锚定末端：','Anchor tips: ')+entry.anchors.join(' · ')));
 return panel;
}
function renderPair() {
 if(!state.a||!state.b)return;
 const box=$('pair');const path=comparePath(state.a,state.b);
 const top=node('div','','pair-head');top.append(brief(state.a,'A'),brief(state.b,'B'));
 box.replaceChildren(top);
 if(!path)return;
 const value=node('p','','distance-value');
 value.append(node('strong',format(path.total)+' Myr'),document.createTextNode(choose(' · 两条路径之和',' · Total branch path')));
 const chart=node('div','','arm-chart');
 chart.setAttribute('aria-hidden','true');
 if(path.total>0){
  const a=node('span'),b=node('span');a.style.width=(path.a/path.total*100)+'%';b.style.width=(path.b/path.total*100)+'%';
  chart.append(a,b);
 }
 const label=choose('A 枝长 ','A arm ')+format(path.a)+' Myr · '+choose('B 枝长 ','B arm ')+format(path.b)+' Myr · '+choose('共同祖先年代 ','MRCA age ')+format(path.parent.age)+' Ma';
 box.append(value,chart,node('p',label));
 if(path.zero)box.append(node('p',choose('两个选项在该树中共用一个节点或零长路径。','These selections share a node or a zero-length path in this tree.')));
}
function renderNearest() {
 const level=$('level').value, age=$('status-filter').value, domain=$('domain-filter').value;
 const candidates=state.entries.filter(e=>(level==='all'||e.type===level)&&(age==='all'||e.role===age)&&(domain==='all'||e.domain?.[0]===domain));
 const result=nearestEntries(state.a,candidates,5),list=$('nearest');
 list.replaceChildren();
 if(!result.length){list.append(node('p',choose('选择范围内没有可比较的近邻。','No comparable neighbors in this selection.')));return;}
 for(const group of result){
  const row=node('div','','rank-group'),metric=node('div'),targets=node('div','','rank-targets');
  metric.append(node('strong',format(group.distance)+' Myr'));
  if(group.rows.length>1)metric.append(node('small',choose(group.rows.length+' 项等距',group.rows.length+' tied')));
  for(const {entry} of group.rows){
   const button=node('button',label(entry));button.type='button';button.addEventListener('click',()=>chooseEntry(entry,'b'));targets.append(button);
  }
  row.append(metric,targets);list.append(row);
 }
}
const WINDOWS={
 rise:{
  zh:['渐新世晚期至中新世中期','Uhen 与 Pyenson 汇编的已报道属数在渐新世晚期恢复，并于中新世中期超过 75 个属。该结果受岩层出露、采集强度和分类修订影响。'],
  en:['Late Oligocene through Middle Miocene','Uhen and Pyenson’s compilation found a recovery in reported genera in the late Oligocene and a mid-Miocene peak above 75 genera. Rock exposure, collecting effort and taxonomy affect these counts.'],
  sources:[['Uhen & Pyenson (2007)','https://www.palaeo-electronica.org/2007_2/00123/index.html']],
 },
 decline:{
  zh:['约 10 Ma 起的晚中新世下降','Morlon 等人报告，化石记录中的多样性自约 10 Ma 起下降。同一研究中，四个大型现生科仍持续多样化。2026 年的生态空间分析也报告了中新世高峰后的选择性谱系流失。该时期不是单次灭绝事件。'],
  en:['Late Miocene decline from around 10 Ma','Morlon and colleagues reported a sharp decline in fossil diversity from around 10 Ma, alongside continued diversification in four large extant families. The 2026 ecospace study found selective lineage loss following Miocene peaks. This is a study interval, with no single extinction date.'],
  sources:[['Morlon, Parsons & Plotkin (2011)','https://doi.org/10.1073/pnas.1102543108'],['Nature Communications (2026)','https://doi.org/10.1038/s41467-026-73108-x']],
 },
};
function showWindow(id){
 state.window=id;
 const item=WINDOWS[id],body=$('window-detail'),[heading,description]=item[state.lang];
 const sources=node('p','','source-links');
 for(const [title,href] of item.sources)sources.append(link(title,href));
 body.replaceChildren(node('h3',heading),node('p',description),sources);
 for(const button of document.querySelectorAll('[data-window]'))button.setAttribute('aria-pressed',String(button.dataset.window===id));
}
function setLocale(language){
 state.lang=language;document.documentElement.lang=language;
 document.title=choose('鲸类最近亲与中新世多样性','Cetacean relatives & Miocene diversity')+' | CetaceanPhylogeny';
 for(const text of document.querySelectorAll('[data-copy]'))text.textContent=tr(text.dataset.copy);
 for(const button of document.querySelectorAll('[data-lang]'))button.setAttribute('aria-pressed',String(button.dataset.lang===language));
 $('keyword').placeholder=choose('虎鲸、Mysticeti 或 Pelagic','Orcinus, Mysticeti or Pelagic');
 const url=new URL(location.href);url.searchParams.set('lang',language);history.replaceState(null,'',url);
 for(const link of document.querySelectorAll('[data-locale-link]')){
  const target=new URL(link.href);
  target.searchParams.set('lang',language);
  link.href=target;
 }
 showWindow(state.window);
 if(state.a){renderSearch();renderPair();renderNearest();}
}
for(const button of document.querySelectorAll('[data-lang]'))button.addEventListener('click',()=>setLocale(button.dataset.lang));
for(const button of document.querySelectorAll('[data-window]'))button.addEventListener('click',()=>showWindow(button.dataset.window));
setLocale(state.lang);
try {
 const [raw,profiles]=await Promise.all([load('./data/cetacea-time.json'),load('./data/taxon-profiles.json')]);
 state.entries=entriesFor(prepareTree(raw.root,raw.meta),profiles.profiles)
  .map(entry=>({...entry,aliases:[...new Set([...entry.aliases,...localTaxonAliases(entry.name)])]}));
 state.a=state.entries.find(e=>e.name==='Orcinus orca')||state.entries[0];
 state.b=state.entries.find(e=>e.name==='Tursiops truncatus')||state.entries[1];
 $('keyword').disabled=false;
 $('keyword').addEventListener('input',renderSearch);
 $('keyword').addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'){event.preventDefault();$('search-results').querySelector('button')?.focus();}
  else if(event.key==='Enter')$('search-results').querySelector('button')?.click();
 });
 for(const button of document.querySelectorAll('[data-target]'))button.addEventListener('click',()=>{
  state.target=button.dataset.target;
  for(const item of document.querySelectorAll('[data-target]'))item.setAttribute('aria-pressed',String(item===button));
  $('keyword').focus();
 });
 for(const button of document.querySelectorAll('[data-search]'))button.addEventListener('click',()=>{
  $('keyword').value=button.dataset.search;renderSearch();$('keyword').focus();
 });
 for(const id of ['level','status-filter','domain-filter'])$(id).addEventListener('change',renderNearest);
 renderSearch();renderPair();renderNearest();
}catch(error){
 $('match-count').textContent=choose('年代树加载失败。请刷新页面。','The dated tree could not load. Reload to retry.');
 console.warn('Dated tree explorer',error);
}
