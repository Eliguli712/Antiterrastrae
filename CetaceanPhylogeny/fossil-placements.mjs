import {greekTaxonKey} from './taxon-labels.mjs';
import {localTaxonAliases,localTaxonName} from './taxon-labels.mjs';

const $=id=>document.getElementById(id);
const escape = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const param=new URLSearchParams(location.search);
let ui=param.get('lang')==='zh'?'zh':'en';
let atlasLanguage=['en','de','el','zh'].includes(param.get('lang'))?param.get('lang'):'en';
let records=[], scores=[];
const scoreBox=$('scores');
const speciesBox=$('species');
const tr=(en,zh)=>ui==='zh'?zh:en;
const safeLink=url=>typeof url==='string'&&url.startsWith('https://')?url:'';
const norm=text=>greekTaxonKey(text);
const label=name=>localTaxonName(name,atlasLanguage);
const splitLabel=split=>split.replaceAll('_',' ').split(/( \+ | \| )/u).map((value,index)=>index%2?value:label(value)).join('');
const atlasLink=(record,related=false)=>{
  const options=new URLSearchParams({lang:atlasLanguage,taxon:related?record.relatedTree.label:record.latinName});
  if (related) options.set('tree',record.relatedTree.id);
  return './atlas.html?'+options;
};
function renderSpecies(){
  const query=norm($('filter').value);
  const filtered=records.filter(r=>norm([r.latinName,r.group,r.placementTitle,r.locality,...(r.aliases||[]),...localTaxonAliases(r.latinName)].join(' ')).includes(query));
  speciesBox.innerHTML=filtered.map(r=>`<article class="card" id="${escape(r.placementSlug)}">
    <h3><i>${escape(label(r.latinName))}</i></h3>${label(r.latinName)!==r.latinName?`<small><i>${escape(r.latinName)}</i></small>`:''}<p class="meta">${escape([r.group,r.ageText?.[ui]||r.ageText?.en,r.locality].filter(Boolean).join(' · '))}</p>
    <p>${escape(r.placementNotes[ui])}</p><div class="links">
    ${safeLink(r.sourceURL)?`<a href="${escape(r.sourceURL)}">${tr('Primary paper','原始论文')}</a>`:''}
    ${safeLink(r.placementSupplement)?`<a href="${escape(r.placementSupplement)}">${tr('Related study or data','相关研究或数据')}</a>`:''}
    <a href="${escape(atlasLink(r))}">${r.treeDatasets?.includes('cetacea-time')?tr('Locate source-tree tip','定位来源树末端'):tr('Inspect atlas record','查看图谱记录')}</a>
    ${r.relatedTree?`<a href="${escape(atlasLink(r,true))}">${tr('Open published genus extract','打开已发表的属级子树')}</a>`:''}
    </div></article>`).join('')||tr('No matching species.','没有匹配物种。');
}
function renderScores(){
  const rows=scores.filter(row=>row[3]===$('prefix').value);
  if (!rows.length){scoreBox.textContent=tr('Scores unavailable.','暂时无法显示拟合分数。');return;}
  const count=rows[0][4];
  scoreBox.innerHTML=`<p>${tr('Comparable characters','可比较性状')} · ${escape(count)}</p>
   <div class="table-wrap"><table><thead><tr><th scope="col">${tr('Unrooted split','无根划分')}</th><th scope="col">${tr('Minimum changes','最少变化')}</th></tr></thead>
   <tbody>${rows.map(row=>`<tr${row[8]==='0'?' class="best"':''}><th scope="row">${escape(splitLabel(row[6]))}</th><td>${escape(row[7])}</td></tr>`).join('')}</tbody></table></div>`;
}
function renderCopy(){
  document.documentElement.lang=ui;
  document.querySelectorAll('[data-en][data-zh]').forEach(node=>{node.textContent=node.dataset[ui];});
  document.querySelectorAll('button[data-lang]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.lang===ui)));
  $('back-atlas').href='./atlas.html?lang='+atlasLanguage;
  $('back-sources').href='./research-sources.html?lang='+ui;
  $('interactive-figure-four').href='./kekenodontid-trees.html?lang='+ui;
  renderScores();
  renderSpecies();
}
document.querySelectorAll('button[data-lang]').forEach(button=>button.addEventListener('click',()=>{
  ui=atlasLanguage=button.dataset.lang;
  const url=new URL(location.href);
  url.searchParams.set('lang',ui);
  history.replaceState(null,'',url);
  renderCopy();
}));
$('filter').addEventListener('input',renderSpecies);
$('prefix').addEventListener('change',renderScores);
async function read(path,type){
  const response=await fetch(path);
  if(!response.ok) throw new Error(String(response.status));
  return response[type]();
}
renderCopy();
const [catalogue,fit]=await Promise.allSettled([
  read('./data/catalogue.json','json'),
  read('./downloads/kekenodontid-analysis/progressive-quartet-fit.csv','text')
]);
if (catalogue.status==='fulfilled'){
  records=catalogue.value.taxa.filter(r=>r.placementNotes);
  renderSpecies();
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
}else speciesBox.textContent=tr('The catalogue is unavailable.','图谱目录暂不可用。');
if(fit.status==='fulfilled'){
  scores=fit.value.trim().split(/\r?\n/).slice(1).map(line=>line.split(','))
    .filter(r=>r[0]==='OU_22023'&&r[1]==='Basilosaurus_isis'&&r[2]==='Janjucetus_hunderi');
  renderScores();
}
