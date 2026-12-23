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
// Reserve the full viewport for the actual specimen on short screens.
// A late font or the older viewer above can change the anchor location.
// Stop correcting as soon as the visitor chooses a scroll or control.
const targets={'#cranial':'skull','#skeleton-3d':'whole'};
let anchor;
function deepLink(){
 anchor?.abort();
 const hash=location.hash,target=targets[hash];
 if(!target&&hash!=='#print')return;
 const controller=anchor=new AbortController(),{signal}=controller;
 const end=()=>controller.abort();
 const focus=()=>{
  if(signal.aborted||location.hash!==hash)return;
  const panel=target?host:document.getElementById('print');
  const top=panel.getBoundingClientRect().top;
  const gap=target?Math.min(22,innerHeight-(frame.getBoundingClientRect().bottom-top)-10):20;
  const adjustment=target?Math.max(gap,20-(host.querySelector('.bone-options').getBoundingClientRect().top-top)):gap;
  if(Math.abs(top-adjustment)>2)scrollBy({top:top-adjustment,behavior:'instant'});
 };
 for(const type of ['pointerdown','wheel','touchstart','keydown'])addEventListener(type,end,{once:true,passive:true,signal});
 const loaded=target&&frame.dataset.active!==target?select(target):null;
 requestAnimationFrame(focus);
 if(loaded)loaded.then(focus);
 if(document.readyState!=='complete')addEventListener('load',focus,{once:true,signal});
 document.fonts?.ready.then(focus);
 const observer=new ResizeObserver(focus);
 observer.observe(document.body);
 signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
 setTimeout(end,6500);
}
addEventListener('hashchange',deepLink);
document.querySelector('.c301-shortcuts')?.addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(a&&a.hash===location.hash&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();deepLink()}
});
deepLink();
