import {contextual55} from './tone55.mjs';
import {contextual54} from './tone54.mjs';
import {readHan,literary} from './literary.mjs';
import './runtime/pinyin.js';
import {contextual53} from './tone53.mjs';
import {contextual} from './tone.mjs';
const $=id=>document.getElementById(id);
async function unzip(files){
 const chunks=await Promise.all(files.map(async f=>{
  const r=await fetch(new URL('./han/'+f+'.bin',import.meta.url));if(!r.ok)throw Error('data');
  const x=new Uint8Array(await r.arrayBuffer());return x.slice(x.indexOf(10)+1)
 }));
 return new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
async function load(){
 const [raw,dict]=await Promise.all([unzip(['pen-0','pen-1','pen-2','pen-3']),unzip(['readings'])]);
 const data=new DataView(raw),lookup=JSON.parse(new TextDecoder().decode(dict)),offsets=new Map();
 for(let i=0;i<raw.byteLength;){
  const ch=String.fromCodePoint(data.getUint32(i,true));i+=4;offsets.set(ch,i);
  const count=data.getUint8(i++);for(let j=0;j<count;j++)i+=1+2*data.getUint8(i)
 }
 return ch=>{
  let i=offsets.get(ch);if(i==null)return [[],[]];
  const count=data.getUint8(i++),lines=[];
  for(let s=0;s<count;s++){const n=data.getUint8(i++);lines.push(new Uint8Array(raw,i,2*n));i+=2*n}
  return [lines,lookup[ch]]
 }
}
export function initHan(){
 const detail=$('hanGuide'),canvas=$('brush'),ctx=canvas.getContext('2d'),chars=$('hanzis');
 let lookup,timer,lines=[],step=0,loading;
 function paint(n){
  step=n;ctx.clearRect(0,0,512,512);ctx.lineJoin=ctx.lineCap='round';
  lines.forEach((xy,j)=>{
   ctx.strokeStyle=j>=n?'#e2e1ea':j===n-1?'#6258cf':'#262943';ctx.lineWidth=13;
   ctx.beginPath();for(let i=0;i<xy.length;i+=2)ctx.lineTo(xy[i]*2,xy[i+1]*2);ctx.stroke()
  });
  $('strokeCount').textContent=lines.length?'第 '+n+' / '+lines.length+' 笔':'暂无笔顺数据'
 }
 function show(b,c,py){
  clearInterval(timer);for(const a of chars.children)a.setAttribute('aria-pressed',String(a===b));
  const [pens,[radical,ids,readings]] = lookup(c);lines=pens;
  $('nextStroke').disabled=$('drawStroke').disabled=!lines.length;
  $('character').textContent=c+'　'+(radical?'部首 '+radical+'　'+lines.length+' 画':'字库未收录');
  $('structure').textContent='字形拆分　'+(ids&&ids!=='？'?ids:'暂无');
  const match=/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?([a-z]+)([1-5])$/.exec(py||'');
  $('phone').textContent=match?'普通话　'+py+'　声母 '+(match[1]||'∅')+'　韵母 '+match[2].replace('v','ü')+'　'+['','一声','二声','三声','四声','轻声'][+match[3]]:'上下文读音待核';
  $('other').textContent=readings?.length?'字典读音　'+readings.join(' · '):'';paint(lines.length)
 }
 $('nextStroke').onclick=()=>{clearInterval(timer);paint(step%lines.length+1)};
 $('drawStroke').onclick=()=>{clearInterval(timer);paint(1);timer=setInterval(()=>{if(step===lines.length)clearInterval(timer);else paint(step+1)},300)};
 async function update(){
  clearInterval(timer);if(!detail.open)return;
  try{lookup=await (loading??=load())}catch(e){console.warn(String(e));loading=null;$('hanHint').textContent='未能加载笔顺字库。请重新展开再试。';return}
  const text=$('script').value;chars.replaceChildren();
  for(const [run] of text.matchAll(/\p{Script=Han}+/gu)){
   const current=$('engine').value;
   const value=readHan(['v53','v54','v55'].includes(current)&&$('poemReading').value==='she'?run.replace(/囁(?=者)/gu,'摄'):run);
   const seq=globalThis.pinyinPro.pinyin(value,{toneType:'num',type:'array',v:true,toneSandhi:true}).map(x=>x.replace(/0$/,'5'));
   const phones=literary(value,(current==='v55'?contextual55:current==='v54'?contextual54:current==='v53'?contextual53:contextual)(value,seq));
   [...run].forEach((ch,i)=>{const b=document.createElement('button');b.textContent=ch;b.onclick=()=>show(b,ch,phones[i]);chars.append(b)})
  }
  $('hanHint').textContent=chars.children.length?'点选任一汉字，查看普通话读音与书写顺序。':'在上方输入汉字后可查看笔顺。';
  $('hanView').hidden=!chars.children.length;chars.firstElementChild?.click()
 }
 $('poemReading').addEventListener('change',update);$('engine').addEventListener('change',update);
 detail.ontoggle=update;new MutationObserver(update).observe($('count'),{childList:true})
}
