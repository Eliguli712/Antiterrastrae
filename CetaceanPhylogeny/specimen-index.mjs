import {TEXT} from './locale.mjs';
import {descendants} from './tree-engine.mjs';
import {figureTrees,terminals} from './figure4-trees.mjs';

const $=id=>document.getElementById(id);
const lang=new URLSearchParams(location.search).get('lang')==='zh'?'zh':'en';
const t=(english,chinese)=>lang==='zh'?chinese:english;
const title=t('Numbered source-tree labels','系统树中的编号标本');
document.documentElement.lang=lang;
document.title=title+' | CetaceanPhylogeny';
$('title').textContent=title;
$('scope').textContent=t('Browse labels that carry a catalogue number in the atlas source trees and the Kekenodontidae comparison. The same specimen can appear under different identifications, and one label can cite several specimens.',
 '可检索图谱来源树和凯肯鲸科比较图中带编号的标签。同一标本可能以不同鉴定出现，同一标签也可能对应多件标本。');
$('register').textContent=t('Fossil specimen register','化石标本登记');
$('label-column').textContent=t('Source label','原始标签');
$('tree-column').textContent=t('Tree and publication','系统树与论文');
$('search-label').textContent=t('Search by number or name','按编号或名称检索');
for(const id of ['atlas','register'])$(id).href+='?lang='+lang;
$('status').textContent=t('Loading source trees…','正在加载来源树…');

function readable(label){
 return label.replaceAll('_dash_','-').replaceAll('_dot_','.').replaceAll('_slash_','/').replaceAll('_',' ');
}
const searchKey=value=>value.normalize('NFKC').toLowerCase().replace(/[\s_./-]/g,'');
const read=async file=>{
 const response=await fetch(new URL('./data/'+file,import.meta.url));
 if(!response.ok)throw Error(response.status);
 return response.json();
};
function link(href,text){
 return Object.assign(document.createElement('a'),{href,textContent:text});
}

async function load(){
 const manifest=await read('manifest.json');
 const labelMap=new Map();
 function add(label,reference){
  if(!/\d/.test(label??''))return;
  const name=readable(label);
  if(!labelMap.has(name))labelMap.set(name,[]);
  labelMap.get(name).push(reference);
 }
 const results=await Promise.allSettled(manifest.datasets.map(async tree=>{
  const {root}=await read(tree.file);
  const source=manifest.sources[tree.source];
  for(const {name} of descendants(root)){
   const params=new URLSearchParams({lang,tree:tree.id,taxon:name??''});
   add(name,{href:'./atlas?'+params,title:TEXT[lang][tree.titleKey],source});
  }
 }));
 const unavailable=results.filter(result=>result.status==='rejected').length;
 for(const name of terminals(figureTrees.equal)){
  const params=new URLSearchParams({lang,taxon:name});
  add(name,{href:'./kekenodontid-trees?'+params,title:t('Kekenodontidae · Fig. 4','凯肯鲸科 · 图 4'),
   source:{authors:'Corrie & Fordyce',year:2024,url:'https://doi.org/10.1080/03036758.2023.2297696'}});
 }
 const rows=[...labelMap].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}));
 function render(){
  const query=searchKey($('search').value);
  const items=rows.filter(([name])=>searchKey(name).includes(query));
  $('results').replaceChildren(...items.map(([name,references])=>{
   const row=document.createElement('tr');
   const label=document.createElement('th');
   label.scope='row';label.textContent=name;
   const evidence=document.createElement('td');
   const sources=new Set();
   const labels=references.map(({href,title,source})=>{
    const item=document.createElement('span');
    item.append(link(href,title));
    if(source&&!sources.has(source.url)){
     sources.add(source.url);
     item.append(' · ',link(source.url,source.authors+' ('+source.year+')'));
    }
    return item;
   });
   evidence.append(...labels.flatMap((label,index)=>index?[document.createElement('br'),label]:[label]));
   row.append(label,evidence);
   return row;
  }));
  const coverage=unavailable?t(' · '+unavailable+' source trees unavailable',' · '+unavailable+' 棵来源树暂时不可用'):'';
  $('status').textContent=t(items.length+' of '+rows.length+' labels',items.length+' / '+rows.length+' 个标签')+coverage;
 }
 $('search').disabled=false;
 $('search').addEventListener('input',render);
 render();
}
load().catch(()=>{$('status').textContent=t('The source-tree index is temporarily unavailable.','暂时无法加载来源树索引。');});
