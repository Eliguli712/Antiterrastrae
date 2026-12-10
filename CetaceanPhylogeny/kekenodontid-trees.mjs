import {figureTrees,terminals,sister,figureLineage} from './figure4-trees.mjs';
import {createOccurrencePanel} from './pbdb-occurrences.mjs';
import {branchPitch,playBranchMotif} from './branch-music.mjs';
import {localTaxonName} from './taxon-labels.mjs';

const $=id=>document.getElementById(id);
const lang=new URLSearchParams(location.search).get('lang')==='zh'?'zh':'en';
const text=(english,chinese)=>lang==='zh'?chinese:english;
const label=name=>localTaxonName(name,lang);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const focals=new Set(['Tohoraonepu nihokaiwaiu','Kekenodon onamata','OU 22023','OU 22294']);
const publishedSites={
 'OU 22100':['Oceania · New Zealand · Bortonian–Kaiatan · listed as Zygorhiza sp. in the 2023 fossil checklist.',
  '大洋洲 · 新西兰 · Bortonian–Kaiatan 地方阶 · 2023 年化石名录列为 Zygorhiza sp.。','https://www.researchgate.net/publication/376602155_Kingdom_Animalia_phylum_Chordata_class_Mammalia_marine_mammals'],
 'OU 22294':['Oceania · New Zealand · Awamoko Valley, Waitaki · Kokoamu Greensand · late Oligocene.',
  '大洋洲 · 新西兰 · 怀塔基地区 Awamoko 谷 · Kokoamu 绿砂岩 · 晚渐新世。','https://gsnz.org.nz/assets/Uploads/Shop/Products/GSNZ_annual_conference/MP139_2014_New_Plymouth/MP139A_2014_GSNZ_conference_New_Plymouth_abstract_volume.pdf#page=30'],
 'OU 22023':['Oceania · New Zealand · Waihao · Kokoamu Greensand · late Oligocene.',
  '大洋洲 · 新西兰 · Waihao · Kokoamu 绿砂岩 · 晚渐新世。','https://doi.org/10.1371/journal.pone.0116557.t001'],
 'ChM PV 5720':['North America · United States · South Carolina · Oligocene.',
  '北美洲 · 美国 · 南卡罗来纳州 · 渐新世。','https://doi.org/10.5252/geodiversitas2019v41a11'],
 'Tohoraonepu nihokaiwaiu':['Oceania · New Zealand · Awamoko Valley, North Otago · Kokoamu Greensand · 27.3–25.2 Ma.',
  '大洋洲 · 新西兰 · 北奥塔哥 Awamoko 谷 · Kokoamu 绿砂岩 · 27.3–25.2 Ma。','https://doi.org/10.1080/03036758.2024.2363436'],
 'Mystacodon selenensis':['South America · Peru · Playa Media Luna, Pisco Basin · Yumaque Member · late Eocene.',
  '南美洲 · 秘鲁 · 皮斯科盆地 Playa Media Luna · Yumaque 段 · 晚始新世。','https://zenodo.org/records/3704892'],
};
const pitchAnchors={archaeocetes:43,basilosaurids:49,kekenodontids:55,mysticetes:62,odontocetes:68};
const panel=createOccurrencePanel();
const active=new Set();
const requestedTaxon=new URLSearchParams(location.search).get('taxon');
const initialTaxon=terminals(figureTrees.equal).includes(requestedTaxon)?requestedTaxon:'Tohoraonepu nihokaiwaiu';
let treeType='equal',selected=initialTaxon,audio,gain,playTimer,playOrder=[];
const atlasParams=()=>new URLSearchParams({lang,taxon:selected});

document.documentElement.lang=lang;
$('atlas-return').href='./atlas.html?lang='+lang;
$('matrix-return').href='./fossil-placements.html?lang='+lang+'#matrices';
$('matrix-return').textContent=text('Placements and matrices','系统位置与矩阵');
$('title').textContent=text('Kekenodontidae in Figure 4','图 4 · Kekenodontidae 系统位置');
$('context').textContent=text(
 'Both strict consensus trees have 41 terminals. Labels show published symmetric-resampling GC scores. Horizontal spacing shows branching levels. Lineages have different timbres and the audio follows branch order.',
 '两棵严格共识树各含 41 个末端，数字为论文的对称重采样 GC 支持度。水平间距表达分叉层级，声音按分叉次序播放，不同支系有不同音色。');
$('equal').textContent=text('Equal weighting','等权');
$('implied').textContent=text('Implied weighting · k = 3','隐含加权 · k = 3');
const playLabel=()=>text('Play branch sequence','播放分叉序列');
$('listen').textContent=playLabel();

function detail(){
 const related=sister(figureTrees[treeType],selected);
 const study=t=>text(t[0],t[1]);
 const special=selected==='Tohoraonepu nihokaiwaiu'?study([
  'Both analyses place this juvenile holotype (OU 22394) with OU 22023. The surrounding clade lies crownward of sampled basilosaurids. The placement of Kekenodontidae as a whole is weakly supported internally.',
  '两种分析均将这个幼体正模（OU 22394）与 OU 22023 配对。所在分支位于取样龙王鲸类的冠侧，Kekenodontidae 的内部支持度较弱。']):'';
 const unnamed=/\d/.test(selected), container=$('inspector'), site=publishedSites[selected];
 container.innerHTML=`<h2>${escape(label(selected))}</h2>${label(selected)!==selected?`<p><i>${escape(selected)}</i></p>`:''}
  <p class="meta">${text('Closest terminals on this split','此分叉最近的末端')}</p>
  <p>${related.map(name=>escape(label(name))).join(' · ')}</p>${special?`<p>${escape(special)}</p>`:''}
  ${site?`<p class="meta">${text('Locality from the literature','文献所载产地')}</p><p>${escape(study(site))} <a href="${site[2]}">${text('Source','原始来源')}</a></p>`:''}
  ${unnamed?`<p>${text('Specimen-level geography is shown at published precision. This terminal has no mapped paleo-anchor here.','标本按已发表的地理精度展示，暂不绘制古坐标锚点。')}</p>`:
  `<a href="./atlas.html?${escape(atlasParams())}">${text('Search this species in the atlas','在图谱中查看此物种')}</a>`}`;
 panel.mount(container,{name:unnamed?null:selected,lang,rank:'species'});
}

function select(name){
 selected=name;
 $('consensus').querySelectorAll('[data-tip]').forEach(label=>{
  const active=label.dataset.tip===selected;
  label.classList.toggle('selected-tip',active);
  label.setAttribute('aria-pressed',String(active));
 });
 detail();
}

function draw(){
 const tree=figureTrees[treeType], count=terminals(tree).length;
 let row=0;
 const edges=[],labels=[],supports=[],play=[];
 function index(node,depth=0,sibling=0){
  const x=12+depth*18;
  if(typeof node==='string'){
   const y=15+row++*17;
   const focal=focals.has(node)?' focal-tip':'';
   labels.push(`<g tabindex="0" role="button" aria-label="${escape(label(node))}" data-tip="${escape(node)}" class="tree-tip${focal}">
     <title>${escape(node)}</title><rect x="266" y="${y-12}" width="292" height="17" rx="2"/><text x="273" y="${y+3}">${escape(label(node))}</text></g>`);
   edges.push(`M${x} ${y}H266`);
   play.push({node,depth,sibling});
   return {x,y,gc:null};
  }
  const kids=node.children.map((child,i)=>index(child,depth+1,i));
  const y=(kids[0].y+kids.at(-1).y)/2;
  edges.push(`M${x} ${kids[0].y}V${kids.at(-1).y}`);
  for(const child of kids) {
   edges.push(`M${x} ${child.y}H${child.x}`);
   if(child.gc!=null)supports.push(`<text class="gc" x="${x+3}" y="${child.y+8}">${child.gc}</text>`);
  }
  return {x,y,gc:node.gc};
 }
 index(tree);
 playOrder=play;
 const svg=$('consensus');
 svg.setAttribute('viewBox',`0 0 560 ${count*17+10}`);
 svg.innerHTML=`<path class="tree-lines" d="${edges.join(' ')}"/>${supports.join('')}${labels.join('')}`;
 $('tree-detail').textContent=treeType==='equal'?
  text('41 terminals · strict consensus of 8 most-parsimonious trees · 802 steps','41 个末端 · 8 棵最简约树的严格共识 · 802 步'):
  text('41 terminals · strict consensus of 2 most-parsimonious trees · implied weighting k = 3','41 个末端 · 2 棵最简约树的严格共识 · 隐含加权 k = 3');
 select(selected);
}
function stop(){
 clearInterval(playTimer);playTimer=null;
 for(const sound of active)sound.stop();
 $('listen').textContent=playLabel();
 $('consensus').querySelector('.playing-tip')?.classList.remove('playing-tip');
}
async function listen(){
 if(playTimer){stop();return;}
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 if(!audio){
  audio=new Audio();
  gain=audio.createGain();gain.gain.value=.55;gain.connect(audio.destination);
 }
 await audio.resume();
 if(playTimer)return;
 let at=0;
 $('listen').textContent=text('Stop','停止');
 function tick(){
  if(at>=playOrder.length){stop();return;}
  const row=playOrder[at], span=playOrder.length-1;
  const voice=figureLineage(row.node), groupAnchor=pitchAnchors[voice];
  $('consensus').querySelector('.playing-tip')?.classList.remove('playing-tip');
  $('consensus').querySelectorAll('[data-tip]')[at].classList.add('playing-tip');
  playBranchMotif(audio,gain,{midi:branchPitch(groupAnchor,row.depth,row.sibling),group:voice,
    kind:row.sibling===0?'split':'branch',duration:.28,pan:1.3*(at/span-.5)},active);
  at++;
 }
 playTimer=setInterval(tick,320);
 tick();
}
for(const mode of Object.keys(figureTrees))$(mode).addEventListener('click',()=>{
 stop();treeType=mode;
 for(const id of Object.keys(figureTrees))$(id).setAttribute('aria-pressed',String(id===mode));
 draw();
});
$('consensus').addEventListener('click',event=>{const tip=event.target.closest('[data-tip]');if(tip)select(tip.dataset.tip);});
$('consensus').addEventListener('keydown',event=>{
 if(event.key==='Enter'||event.key===' '){
  const tip=event.target.closest('[data-tip]');
  if(tip){event.preventDefault();select(tip.dataset.tip);}
 }
});
$('listen').addEventListener('click',listen);
addEventListener('pagehide',stop);
draw();
