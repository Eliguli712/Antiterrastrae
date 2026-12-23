// The anatomy selector reads the same released files as the download links.
const host=document.getElementById('cranial'),frame=host.querySelector('.bone-stage'),note=host.querySelector('output'),poster=host.querySelector('img');
let pending=0,abort,viewer,active='skull';
const sizes={skull:213676,thorax:402692,lumbar:161540,caudal:159620,whole:436336};
function local(en,zh){return document.documentElement.lang.startsWith('zh')?zh:en}
function press(k){for(const btn of host.querySelectorAll('[data-part]'))btn.setAttribute('aria-pressed',String(btn.dataset.part===k))}
function updateFiles(k){
 const base='./print/C301-1-10-'+k;
 for(const a of host.querySelectorAll('[data-format]'))a.href=base+'.'+a.dataset.format;
}
async function select(k){
 const token=++pending;abort?.abort();abort=new AbortController();
 press(k);updateFiles(k);active=k;
 frame.setAttribute('aria-busy','true');note.textContent=local('Loading surface…','载入表面中…');
 frame.querySelector('.start3d').hidden=true;
 try{
  const [lib,response]=await Promise.all([import('./cranial-3d.mjs'),fetch('./print/C301-1-10-'+k+'.stl',{signal:abort.signal})]);
  if(!response.ok)throw Error(response.status);
  const data=await response.arrayBuffer();
  if(token!==pending)return;
  if(data.byteLength!==84+50*sizes[k]||new DataView(data).getUint32(80,true)!==sizes[k])throw Error('Unrecognised mesh');
  viewer??=lib.start(frame);
  viewer.load(data,k);
  poster.hidden=true;frame.dataset.active=k;
  note.textContent=local('Drag to rotate · Pinch or scroll to zoom','拖动旋转 · 双指或滚轮缩放')+'　/　'+sizes[k].toLocaleString()+' △';
  host.querySelector('.bone-tools').hidden=false;
 }catch(e){
  if(token!==pending)return;
  viewer?.dispose();viewer=null;
  poster.src='./print/C301-'+(k==='skull'?'skull':'whole')+'.png';poster.hidden=false;
  note.textContent=local('3D unavailable. Reference image shown. All files remain available.','暂时无法启动三维视图。下方仍可下载模型。');
  frame.querySelector('.start3d').hidden=false;host.querySelector('.bone-tools').hidden=true;
  delete frame.dataset.active;
 }finally{if(token===pending)frame.removeAttribute('aria-busy')}
}
host.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.part)select(b.dataset.part);
 else if(b.classList.contains('start3d'))select(active);
 else if(b.dataset.orbit)viewer?.aim(b.dataset.orbit);
});
function deepLink(){
 if(location.hash==='#cranial'||location.hash==='#skeleton-3d'){
  const target=location.hash==='#cranial'?'skull':'whole';
  if(frame.dataset.active!==target)select(target);
  requestAnimationFrame(()=>host.scrollIntoView({block:'start'}))
 }
}
addEventListener('hashchange',deepLink);deepLink();
