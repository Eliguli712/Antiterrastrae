// A display-only layer for Cynthiacetus. No mesh buffer, node, material map,
// bind matrix, animation clip or export is written by the sampling code.
const png=() => document.createElement('canvas');
const range=(a,b,v)=>Math.min(b,Math.max(a,v));
const words={
 en:['Lapis crystal','Adaptive octree highlights','Silhouette echoes','Zoom in','Zoom out','Pick a point twice to focus. The contours are sampled from visible parts.'],
 zh:['青金石晶面','自适应八叉树高光','骨缘回波','放大','缩小','双击骨面聚焦。轮廓从可见部件的三角面采样。'],
 de:['Lapislazuli','Adaptive Oktree-Lichter','Silhouettenecho','Vergrößern','Verkleinern','Doppelklick fokussiert einen Punkt. Konturen folgen den sichtbaren Teilen.'],
 el:['Λάπις λάζουλι','Προσαρμοστικός φωτισμός οκταδέντρου','Ηχώ περιγράμματος','Μεγέθυνση','Σμίκρυνση','Διπλό κλικ για εστίαση. Τα περιγράμματα προέρχονται από τα ορατά μέρη.']
};
export const stellarText=()=>words[document.documentElement.lang.split('-')[0]]||words.en;
const orbitLimit='auto auto 0.02%';
export function deepZoom(model){
 model.setAttribute('min-camera-orbit',orbitLimit);
 model.setAttribute('min-field-of-view','0.2deg');
 model.setAttribute('max-camera-orbit','auto auto 180%');
}
function sceneOf(model){return model[Object.getOwnPropertySymbols(model).find(x=>x.description==='scene')]}
function installCSS(){
 if(document.getElementById('cynth-optics-css'))return;
 const style=document.createElement('style');style.id='cynth-optics-css';
 style.textContent=`
  .stellar-observatory{isolation:isolate;position:relative;overflow:hidden;background:
   radial-gradient(ellipse at 67% 37%,#21325175,transparent 53%),radial-gradient(ellipse at 27% 66%,#09607850,transparent 48%),
   linear-gradient(158deg,#03071a 7%,#0c1b37 48%,#070d21 74%,#020616)!important}
  .stellar-observatory .ray-water{opacity:.21}
  .stellar-observatory model-viewer{background:transparent!important;--poster-color:transparent}
  .stellar-observatory .stellar-layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
  .stellar-observatory .stellar-ridges{z-index:2}
  .stellar-observatory .stellar-wave{z-index:1}
  .stellar-observatory .stellar-space{opacity:.91}
  .stellar-tools{display:flex;align-items:center;flex-wrap:wrap;gap:9px 16px;font:500 13px/1.5 system-ui,sans-serif;padding:10px 0 4px}
  .stellar-tools label{display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap}
  .stellar-tools input{accent-color:#285c8b;margin:0}
  .stellar-tools button{font:600 16px/1.2 system-ui,sans-serif;min-width:38px;min-height:34px;border-radius:7px}
  .stellar-tools small{flex:1 1 210px;opacity:.8;font-size:12px}
  .stellar-tools[hidden]{display:none}
  #model-dialog .stellar-tools{margin:0 20px;padding:10px 0}
  #model-dialog .stellar-observatory model-viewer{position:relative;z-index:1}
  @media(prefers-reduced-motion:no-preference){.stellar-wave{animation:cynth-wave 5.8s ease-in-out infinite alternate}}
  @keyframes cynth-wave{from{transform:scaleY(1);opacity:.73}to{transform:scaleY(1.06);opacity:1}}
 `;
 document.head.append(style);
}
// Additive view-dependent optical finish. Derivatives respond to changes in
// the actual normal field. The base mesh and material are kept for restoration.
export function lapisMaterial(material,adaptive){
 const original=material.onBeforeCompile,previous=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer);
  shader.uniforms.cynthAdaptive=adaptive;
  shader.vertexShader='varying vec3 cynthLocal;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ncynthLocal=position;');
  shader.fragmentShader='uniform float cynthAdaptive;varying vec3 cynthLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 cynthV=normalize(vViewPosition),cynthN=normalize(normal);
   float rim=pow(max(0.,1.-abs(dot(cynthN,cynthV))),2.75);
   vec3 ref=reflect(-cynthV,cynthN);
   float slope=clamp(length(fwidth(cynthN))*.82,0.,1.);
   float glint=pow(max(0.,dot(ref,normalize(vec3(-.32,.86,.55)))),29.);
   float facet=pow(max(0.,dot(ref,normalize(vec3(.87,.32,.46)))),52.);
   float veins=.5+.5*sin(dot(cynthLocal,vec3(4.3,10.1,13.2))+cynthLocal.x*.5);
   outgoingLight*=vec3(.43,.64,.97);
   outgoingLight+=vec3(.042,.13,.29)*(.48+.43*veins)+vec3(.60,.94,1.)*(.63*rim+.82*glint);
   outgoingLight+=vec3(1.,.65,.22)*(facet+.67*slope*pow(veins,7.))*cynthAdaptive;
   outgoingLight+=vec3(.32,.85,1.)*slope*rim*cynthAdaptive;
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>previous+'-lapis-v3';
 material.needsUpdate=true;return material;
}

// A bounded sample of actual triangles. The octree subdivides densely sampled
// regions and retains high-area edges with rapidly changing vertex normals.
function samples(graph,budget){
 const objects=[],data=[];
 graph.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position)objects.push(o)});
 const all=objects.reduce((s,o)=>s+Math.sqrt((o.geometry.index||o.geometry.attributes.position).count),0);
 const V=graph.position.constructor,A=new V(),B=new V(),C=new V(),n0=new V(),n1=new V(),mid=new V(),cross=new V();
 const minimum=new V(Infinity,Infinity,Infinity),maximum=new V(-Infinity,-Infinity,-Infinity);
 for(const mesh of objects){
  const g=mesh.geometry,pos=g.attributes.position,n=g.attributes.normal,ind=g.index,count=(ind||pos).count;
  const limit=Math.max(5,Math.floor(budget*Math.sqrt(count)/all)),faces=count/3;
  const jump=Math.max(1,faces/limit);
  for(let f=0;f<faces;f+=jump){
   const i=3*Math.floor(f),a=ind?ind.getX(i):i,b=ind?ind.getX(i+1):i+1,c=ind?ind.getX(i+2):i+2;
   A.fromBufferAttribute(pos,a).applyMatrix4(mesh.matrixWorld);
   B.fromBufferAttribute(pos,b).applyMatrix4(mesh.matrixWorld);
   C.fromBufferAttribute(pos,c).applyMatrix4(mesh.matrixWorld);
   mid.copy(A).lerp(B,.5);
   const area=.5*cross.crossVectors(B.sub(A),C.sub(A)).length();
   if(!(area>0))continue;
   const crease=n?1-Math.min(1,Math.abs(n0.fromBufferAttribute(n,a).dot(n1.fromBufferAttribute(n,b)))):0;
   minimum.min(mid);maximum.max(mid);
   data.push({mesh,a,b,c,x:mid.x,y:mid.y,z:mid.z,weight:Math.sqrt(area)*(.08+crease)});
  }
 }
 const picked=[];let nodes=0;
 function visit(set,x,y,z,size,depth){
  nodes++;
  if(set.length<=8||depth>=8){
   let best=set[0];for(const t of set)if(t.weight>best.weight)best=t;
   picked.push(best);return;
  }
  const children=Array.from({length:8},()=>[]);
  for(const t of set)children[+(t.x>x)+2*(t.y>y)+4*(t.z>z)].push(t);
  for(let i=0;i<8;i++)if(children[i].length){
   visit(children[i],x+(i&1?size:-size),y+(i&2?size:-size),z+(i&4?size:-size),size*.5,depth+1);
  }
 }
 const m=minimum.clone().lerp(maximum,.5),span=maximum.sub(minimum);
 if(data.length)visit(data,m.x,m.y,m.z,Math.max(span.x,span.y,span.z)*.25,0);
 return {picked,nodes,total:data.length};
}
function drawSky(c,w,h){
 const g=c.getContext('2d');g.clearRect(0,0,w,h);
 let seed=1729;const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<w*h/880;i++){
  const x=w*next(),y=h*next(),r=.38+.93*next()**5;
  g.fillStyle='rgba(175,223,255,'+(.11+.62*next())+')';g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
  if(r>1.2){g.fillRect(x-3,y-.28,6,.56);g.fillRect(x-.28,y-3,.56,6)}
 }
}
function outline(graph,camera,set,canvas,edges,adaptive,ripples){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d'),e=edges.getContext('2d');
 g.clearRect(0,0,w,h);e.clearRect(0,0,w,h);
 const V=graph.position.constructor,a=new V(),b=new V(),c=new V();
 const bins=Math.max(80,Math.round(w/4)),top=new Float32Array(bins).fill(Infinity),bottom=new Float32Array(bins).fill(-Infinity);
 const sampleDepth=new Map(),screen=graph.matrixWorld.clone();
 const vp=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
 let current;
 for(const row of set.picked){
  const {mesh}=row;
  if(!mesh.visible||mesh.parent?.visible===false)continue;
  if(mesh!==current){screen.multiplyMatrices(vp,mesh.matrixWorld);current=mesh}
  const pos=mesh.geometry.attributes.position;
  a.fromBufferAttribute(pos,row.a).applyMatrix4(screen);
  b.fromBufferAttribute(pos,row.b).applyMatrix4(screen);
  c.fromBufferAttribute(pos,row.c).applyMatrix4(screen);
  if(!Number.isFinite(a.x+a.y+a.z)||a.z< -1||a.z>1||Math.abs(a.x)>1.12||Math.abs(a.y)>1.12)continue;
  const x=w*(.5+a.x*.5),y=h*(.5-a.y*.5),j=Math.floor(x*bins/w);
  if(j<0||j>=bins)continue;
  top[j]=Math.min(top[j],y);bottom[j]=Math.max(bottom[j],y);
  if(!adaptive)continue;
  const k=Math.floor(x/7)+Math.ceil(w/7)*Math.floor(y/7);
  if(!sampleDepth.has(k)||sampleDepth.get(k).z>a.z){
   sampleDepth.set(k,{x,y,z:a.z,bx:w*(.5+.5*b.x),by:h*(.5-.5*b.y),cx:w*(.5+.5*c.x),cy:h*(.5-.5*c.y),weight:row.weight});
  }
 }
 if(adaptive){
  e.lineCap='round';e.lineWidth=.84;
  for(const {x,y,bx,by,cx,cy,weight} of sampleDepth.values()){
   if(Math.hypot(x-bx,y-by)>w*.08||Math.hypot(bx-cx,by-cy)>w*.08)continue;
   const spec=weight>.002;
   e.strokeStyle=spec?'rgba(255,214,130,.36)':'rgba(146,233,255,.23)';
   e.beginPath();e.moveTo(x,y);e.lineTo(bx,by);e.lineTo(cx,cy);e.stroke();
  }
 }
 if(!ripples)return;
 // The outer envelopes come from projected surface vertices. Nested echoes
 // expand away from both sides of the specimen, leaving the mesh unobscured.
 g.lineCap='round';g.lineJoin='round';
 for(const sign of [-1,1]){
  const env=sign<0?top:bottom;
  for(let j=0;j<7;j++){
   g.strokeStyle='rgba('+(j%3===0?'149,193,255,':'90,222,228,')+(.51/(1+.40*j))+')';
   g.lineWidth=j===0?1.4:1.02;g.beginPath();
   let last=-100,smoothed=0;
   for(let k=0;k<bins;k++){
    if(!Number.isFinite(env[k]))continue;
    const x=w*(k+.5)/bins;
    const y=env[k]+sign*((7+j*7.1)+(.9+1.44*j)*Math.sin(.16*k+.38*j));
    smoothed=last<k-5?y:.53*smoothed+.47*y;
    g[last<k-5?'moveTo':'lineTo'](x,smoothed);last=k;
   }
   g.stroke();
  }
 }
}
export function installStellar(model,region,toolsHost,{onLight,modal=false}={}){
 installCSS();deepZoom(model);region.classList.add('stellar-observatory');
 const t=stellarText(),sky=png(),wave=png(),edges=png(),tools=document.createElement('div');
 for(const [c,cls] of [[sky,'space'],[wave,'wave'],[edges,'ridges']]){
  c.setAttribute('aria-hidden','true');c.className='stellar-layer stellar-'+cls;region.prepend(c);
 }
 tools.className='stellar-tools';
 tools.innerHTML=`<label><input type="checkbox" data-edge checked>${t[1]}</label><label><input type="checkbox" data-wave checked>${t[2]}</label><button type="button" aria-label="${t[3]}">＋</button><button type="button" aria-label="${t[4]}">−</button><small>${t[5]}</small>`;
 toolsHost.append(tools);
 const edge=tools.querySelector('[data-edge]'),echo=tools.querySelector('[data-wave]');
 const adaptive={value:1};
 let graph,cache,request=0,active=true,ready=false,patched=[];
 const small=matchMedia('(max-width:760px),(pointer:coarse)').matches;
 function repaint(){
  request=0;
  if(!active||!model.loaded||model.hidden||!model.clientWidth||!ready)return;
  const scene=sceneOf(model),current=scene?.currentGLTF?.scene;
  if(!scene?.camera||!current)return;
  scene.updateMatrixWorld(true);scene.camera.updateMatrixWorld(true);
  if(current!==graph||!cache){
   graph=current;cache=samples(graph,small?8000:20000);
   region.dataset.edgeSamples=cache.total;region.dataset.octreeNodes=cache.nodes;
  }
  const w=Math.min(1420,Math.round(region.clientWidth*(small?1.33:1))),h=Math.round(w*region.clientHeight/Math.max(1,region.clientWidth));
  if(!w||!h)return;
  if(sky.width!==w||sky.height!==h){
   for(const c of [sky,wave,edges]){c.width=w;c.height=h}drawSky(sky,w,h);
  }
  const section=document.getElementById('native-section');
  if(section&&section.value!=='full'){wave.hidden=edges.hidden=true;return}
  outline(graph,scene.camera,cache,wave,edges,edge.checked,echo.checked);
  wave.hidden=!echo.checked;edges.hidden=!edge.checked;
 }
 function schedule(){
  clearTimeout(request);if(!active)return;
  wave.hidden=edges.hidden=true;
  request=setTimeout(()=>{try{repaint()}catch(error){console.warn('Cynthiacetus contour overlay unavailable',error)}},small?185:95);
 }
 function refresh(){
  adaptive.value=+edge.checked;onLight?.(edge.checked);
  if(modal){for(const [mesh,original,finish] of patched)mesh.material=edge.checked?finish:original;sceneOf(model)?.queueRender()}
  schedule();
 }
 edge.onchange=echo.onchange=refresh;
 // Read the existing motion clock rather than advancing the animation. Limit
 // projection to 6–10 Hz and coalesce consecutive joint updates.
 if(!modal)new MutationObserver(()=>{
  if(!active||!ready||request||document.hidden)return;
  request=setTimeout(()=>{try{repaint()}catch{wave.hidden=edges.hidden=true}},small?165:100);
 }).observe(model,{attributes:true,attributeFilter:['data-motion-phase','data-visible-parts']});
 model.addEventListener('camera-change',schedule);
 model.addEventListener('load',()=>{
  ready=true;
  if(modal){
   const root=sceneOf(model)?.currentGLTF?.scene;
   for(const [, ,clones] of patched)for(const m of [clones].flat())m.dispose();
   patched=[];root?.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const original=mesh.material,clone=m=>lapisMaterial(m.clone(),adaptive);
    const finish=Array.isArray(original)?original.map(clone):clone(original);
    patched.push([mesh,original,finish]);
   });
  }
  refresh();
 });
 new ResizeObserver(schedule).observe(region);
 for(const [i,btn] of [...tools.querySelectorAll('button')].entries())btn.onclick=()=>{
  if(!model.loaded)return;
  const orbit=model.getCameraOrbit(),next=range(.000001,1e5,orbit.radius*(i?1.65:.61));
  model.cameraOrbit=orbit.theta+'rad '+orbit.phi+'rad '+next+'m';
 };
 model.addEventListener('dblclick',e=>{
  if(!model.loaded||!model.positionAndNormalFromPoint)return;
  const hit=model.positionAndNormalFromPoint(e.clientX,e.clientY);if(!hit)return;
  const {x,y,z}=hit.position;model.cameraTarget=x+'m '+y+'m '+z+'m';
  tools.querySelector('button').click();
 });
 return {schedule,reset(){clearTimeout(request);ready=false;cache=graph=null;wave.hidden=edges.hidden=true;
  for(const [mesh,original,finish] of patched){mesh.material=original;for(const m of [finish].flat())m.dispose()}patched=[]},
  setActive(v){active=v;tools.hidden=!v;if(!v)wave.hidden=edges.hidden=true;else schedule()}};
}
