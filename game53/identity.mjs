import {schoolWords} from './identity-school.mjs';
import {recurrenceWords} from './identity-recurrence.mjs';
import {labWords} from './identity-lab.mjs';
import {podWords} from './identity-pod.mjs';
import {panels} from './identity-panels.mjs';
import {installSonar} from './identity-sonar.mjs';
import {words} from './identity-words.mjs';
import {signals} from './identity-signals.mjs';
import {guide} from './identity-guide.mjs';

const languages=['zh','en','de','el','nomoi'];
const tags=['zh-Hans','en','de','el','art-x-nomoi'];
const epochs=['中新世古鲸','Miocene whales','Wale des Miozäns','Φάλαινες του Μειόκαινου','Le cetacee Miocenae'];
const titles=['Antiterrastrae 泛地引航 · 中新世古鲸 | Miocene whales','Antiterrastrae · Miocene whales | Orca simulator','Antiterrastrae · Wale des Miozäns | Orca-Simulator','Antiterrastrae · Φάλαινες του Μειόκαινου | Προσομοίωση όρκας','Antiterrastrae · Le cetacee Miocenae'];
const verses=[
 null,
 ['Wind. Of this multiverse, the many ancient things held in suspense.',
  'Where the two lips of the gorge part and stretch from the heart of the sunken mountains,',
  'two inverted fortresses pass with a hiss,',
  'until the tower’s twin panes of stained glass — the hollow of His nest — draw near.'],
 ['Wind. Von diesem Multiversum die vielen uralten Dinge in der Schwebe.',
  'Wo die beiden Ränder der Schlucht aus der Mitte der versunkenen Berge auseinanderstreben,',
  'ziehen zwei umgekehrte Festungen zischend vorüber,',
  'bis die beiden bunten Fenster des Turms — die Höhlung Seines Nestes — näher rücken.'],
 ['Άνεμος. Στο πολυσύμπαν αυτό, τόσα αρχαία πράγματα μετέωρα.',
  'Εκεί όπου τα δυο χείλη του φαραγγιού ανοίγουν κι απλώνονται απ’ τα σπλάχνα των βυθισμένων βουνών,',
  'δυο ανεστραμμένα φρούρια περνούν σφυρίζοντας,',
  'ώσπου ζυγώνουν τα δυο χρωματιστά τζάμια του πύργου — το κοίλωμα της φωλιάς Του.'],
 null
];
const dictionary=new Map([...words,...guide,...signals,...panels,...podWords,...labWords,...schoolWords,...recurrenceWords].map(row=>[row[0],row]));
const hasHan=/[\u3400-\u9fff]/;
const normalize=v=>v.trim().replace(/\s+/g,' ');
const aliases=new Map([...dictionary].map(([key,row])=>[normalize(key),row]));
const lookup=s=>dictionary.get(s)||aliases.get(normalize(s));
// Exact sentences take priority. Telemetry is composed by the simulation from
// short labels, changing measurements and unit symbols. Keep the numbers intact.
export function translate(source,index){
 if(!index||!source)return source;
 const exact=lookup(source);
 if(exact)return source.replace(source.trim(),exact[index]);
 if(!hasHan.test(source))return source;
 return source.replace(/[\u3400-\u9fff]+/g,token=>dictionary.get(token)?.[index]??token)
  .replaceAll('　',' ').replaceAll('。','. ').replaceAll('，',', ').replaceAll('、',', ').trimEnd();
}
const $=id=>document.getElementById(id);
const original=new WeakMap(),drawn=new WeakSet();
let index=0;
function localize(node,key){
 const current=key?node.getAttribute(key):node.data;
 if(!current)return;
 const entry=original.get(node),saved=entry?.[key];
 const source=saved?.output===current?saved.source:current;
 if(!saved&&!hasHan.test(current)&&!dictionary.has(current.trim()))return;
 const output=translate(source,index);
 if(current!==output){
  if(key)node.setAttribute(key,output);
  else node.data=output;
 }
 if(source!==output||saved){
  const fields=entry||{};fields[key]={source,output};original.set(node,fields);
 }
}
const canvasIds=new Set(['axes','pathLight','flightPath','callCompass','map','senses','ncField','bands']);
// Use only the named 2D instruments. Acquiring a context on #sea here would
// prevent the WebGL renderer from starting.
function instrument(el){
 if(!canvasIds.has(el.id)||drawn.has(el))return;
 const g=el.getContext('2d');if(!g)return;
 drawn.add(el);
 const text=g.fillText.bind(g);
 g.fillText=(label,...args)=>text(translate(String(label),index),...args);
}
const attrs=['aria-label','title','alt'];
function visit(node){
 if(node.nodeType===3){
  if(node.parentNode?.closest('script,style,noscript,#proem,.invocation,select[translate=no],h1'))return;
  localize(node,'');return;
 }
 if(node.nodeType!==1||node.matches('script,style,noscript,#proem,.invocation,h1'))return;
 if(node.nodeName==='CANVAS')instrument(node);
 for(const attr of attrs)if(node.hasAttribute(attr))localize(node,attr);
 if(node.matches('select[translate=no]'))return;
 for(const child of node.childNodes)visit(child);
}
const monitor=new MutationObserver(records=>{
 for(const mutation of records){
  if(mutation.type==='childList'){for(const node of mutation.addedNodes)if(node.isConnected)visit(node)}
  else if(mutation.type==='attributes')localize(mutation.target,mutation.attributeName);
  else visit(mutation.target);
 }
});
function watch(){
 monitor.observe(document.body,{childList:true,characterData:true,attributes:true,attributeFilter:attrs,subtree:true});
}
function stored(){try{return localStorage.getItem('antiterrastrae.language')}catch{return null}}
const alias={aa:'nomoi','art-x-nomoi':'nomoi','zh-hans':'zh','zh-cn':'zh','gr':'el',aainaea:'nomoi'};
function code(value){
 const v=String(value||'').toLowerCase();
 return alias[v]||languages.find(item=>item===v||v.startsWith(item+'-'));
}
const sourceLines=[...$('proem').children].map(p=>p.textContent);
const selectors=[$('language'),$('guideLanguage')];
selectors[1].replaceChildren(...Array.from(selectors[0].options,option=>option.cloneNode(true)));
function setLanguage(value,remember=false){
 index=Math.max(0,languages.indexOf(value));
 const tag=tags[index];document.documentElement.lang=tag;document.title=titles[index];
 if($('epochName'))$('epochName').textContent=epochs[index];
 for(const selector of selectors)selector.value=languages[index];
 const lines=verses[index]||sourceLines;
 $('proem').lang=verses[index]?tag:tags[4];
 [...$('proem').children].forEach((p,i)=>p.textContent=lines[i]);
 // Keep the Greek source line with the original-language poem.
 document.querySelector('.invocation [lang=grc]').hidden=!!verses[index];
 document.querySelector('#gate h1 span').textContent=index?'':'泛地引航';
 const verse=$('tideVerse');
 if(verse)verse.textContent=index?'':'离岸潮行 溯源而歌';
 if(remember){
  try{localStorage.setItem('antiterrastrae.language',languages[index])}catch{}
  try{
   const url=new URL(location.href);
   if(url.searchParams.has('lang')){url.searchParams.set('lang',languages[index]);history.replaceState(history.state,'',url)}
  }catch{}
 }
 monitor.disconnect();visit(document.body);watch();
}
for(const control of selectors)control.addEventListener('change',()=>setLanguage(control.value,true));
const query=new URLSearchParams(location.search);
setLanguage(code(query.get('lang'))||code(stored())||'zh');
installSonar();
