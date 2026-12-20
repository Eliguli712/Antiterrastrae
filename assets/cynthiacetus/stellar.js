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
const orbitLimit='auto auto 0.001%';
export function deepZoom(model){
 model.setAttribute('min-camera-orbit',orbitLimit);
 model.setAttribute('min-field-of-view','0.01deg');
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
   // Principal normal variation in screen coordinates. The tangent lies
   // along the weaker direction of the 2x2 normal-derivative tensor.
   vec3 nx=dFdx(cynthN),ny=dFdy(cynthN);
   float aa=dot(nx,nx),bb=dot(nx,ny),cc=dot(ny,ny);
   float theta=.5*atan(2.*bb,aa-cc+1.e-9);
   vec3 tangent=dFdy(vViewPosition)*cos(theta)-dFdx(vViewPosition)*sin(theta);
   tangent/=max(length(tangent),1.e-7);
   vec3 halfVec=normalize(cynthV+normalize(vec3(.66,.64,.48)));
   float kr=sqrt(max(0.,.5*(aa+cc+length(vec2(aa-cc,2.*bb)))));
   float pathSpec=pow(max(0.,1.-pow(abs(dot(tangent,halfVec)),2.)),8.)*smoothstep(.025,.16,kr);
   float veins=.5+.5*sin(dot(cynthLocal,vec3(4.3,10.1,13.2))+cynthLocal.x*.5);
   outgoingLight*=vec3(.19,.38,.77);
   outgoingLight+=vec3(.023,.055,.17)*(.48+.43*veins)+vec3(.60,.94,1.)*(.63*rim+.82*glint);
   outgoingLight+=vec3(1.,.65,.22)*(1.19*facet+.84*pathSpec+.74*slope*pow(veins,7.))*cynthAdaptive;
   outgoingLight+=vec3(.32,.85,1.)*slope*rim*cynthAdaptive;
   #include <opaque_fragment>`);
 };
 material.customProgramCacheKey=()=>previous+'-lapis-v5';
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
// Compact incident-corner lists, allocated only for bones picked on screen.
// The original index, positions, normals and triangle order remain read-only.
const fans=new WeakMap();
function incidence(g){
 if(fans.has(g))return fans.get(g);
 const index=g.index?.array,n=g.attributes.position.count;
 if(!index||index.length<6||index.length>6000000)return;
 const begin=new Uint32Array(n+1),corners=new Uint32Array(index.length);
 for(let i=0;i<index.length;i++)begin[index[i]+1]++;
 for(let i=1;i<=n;i++)begin[i]+=begin[i-1];
 for(let i=0;i<index.length;i++)corners[begin[index[i]]++]=i;
 for(let i=n;i>0;i--)begin[i]=begin[i-1];begin[0]=0;
 const table={index,begin,corners};fans.set(g,table);return table;
}
function traceRidges(e,first,vp,V,w,h){
 const near=new V(),next=new V(),projected=new V(),other=new V(),d=new V(),d2=new V(),prior=new V(),normal=new V(),n2=new V();
 const matrix=vp.clone(),used=new Set(),reserved=new Set(),paths=[],cw=Math.ceil(w/30);
 let work=0;
 // Start on the more prominent faces, with at most one seed per screen cell.
 const candidates=Array.from(first.values()).sort((a,b)=>b.weight-a.weight);
 for(const start of candidates){
  if(paths.length>=(w<700?23:56))break;
  const {row,x,y}=start,{mesh}=row,g=mesh.geometry,P=g.attributes.position,N=g.attributes.normal;
  const cell=Math.floor(x/30)+cw*Math.floor(y/30);
  if(!N||!g.index||reserved.has(cell))continue;
  if(!fans.has(g)){
   if(work&&work+g.index.count>3400000)continue;
   work+=g.index.count;
  }
  const fan=incidence(g);if(!fan)continue;
  const {begin,corners,index}=fan;
  matrix.multiplyMatrices(vp,mesh.matrixWorld);
  let at=row.a,prev=-1,total=0;
  const points=[[x,y]];
  for(let step=0;step<38;step++){
   near.fromBufferAttribute(P,at);normal.fromBufferAttribute(N,at).normalize();
   if(prev!==-1)prior.copy(near).sub(other.fromBufferAttribute(P,prev)).normalize();
   let best=-1,score=-1,px=0,py=0,gap=0;
   const last=points[points.length-1];
   for(let z=begin[at];z<begin[at+1];z++){
    const corner=corners[z],base=corner-corner%3;
    for(let side=1;side<=2;side++){
     const dest=index[base+(corner+side)%3];
     if(dest===prev||used.has(mesh.id+':'+dest))continue;
     next.fromBufferAttribute(P,dest);
     d.copy(next).sub(near);
     const len=d.length();if(len<1e-11)continue;
     const turn=prev<0?1:prior.dot(d)/len;if(turn<.14)continue;
     projected.copy(next).applyMatrix4(matrix);
     if(Math.abs(projected.x)>1||Math.abs(projected.y)>1||Math.abs(projected.z)>1)continue;
     const u=w*(.5+.5*projected.x),v=h*(.5-.5*projected.y),delta=Math.hypot(u-last[0],v-last[1]);
     if(!Number.isFinite(delta)||delta>w*.1)continue;
     const front=first.get(Math.floor(u/7)+Math.ceil(w/7)*Math.floor(v/7));
     if(front&&front.z+.00025<projected.z)continue;
     other.fromBufferAttribute(P,index[base+(corner+3-side)%3]);
     const area=d2.copy(other).sub(near).cross(d).length()*.5;
     const crease=Math.max(0,1-normal.dot(n2.fromBufferAttribute(N,dest).normalize()));
     const rank=(.16+turn*turn)*(.09+Math.sqrt(crease))*(.22+Math.min(1,Math.sqrt(area)/len));
     if(rank>score){score=rank;best=dest;px=u;py=v;gap=delta}
    }
   }
   if(best<0)break;
   used.add(mesh.id+':'+at);prev=at;at=best;total+=gap;points.push([px,py]);
   if(total>Math.min(135,w*.14))break;
  }
  if(points.length<4||total<4)continue;
  reserved.add(cell);paths.push(points);
 }
 e.save();e.lineJoin='round';e.globalCompositeOperation='lighter';
 for(const [i,points] of paths.entries()){
  const [x,y]=points[0],end=points[points.length-1],gold=i%4===0;
  const rgb=gold?'255,181,66':'63,210,255';
  e.beginPath();e.moveTo(x,y);
  for(let i=1;i<points.length;i++)e.lineTo(...points[i]);
  e.strokeStyle='rgba('+rgb+',.13)';e.lineWidth=3.3;e.stroke();
  const grad=e.createLinearGradient(x,y,...end);
  for(const [s,a] of [[0,.12],[.33,.85],[.57,.54],[1,.04]])grad.addColorStop(s,'rgba('+rgb+','+a+')');
  e.strokeStyle=grad;e.lineWidth=gold?1.12:.93;e.stroke();
  if(i%3===0){
   const [u,v]=points[Math.floor(points.length/3)],r=gold?4:2.8;
   e.fillStyle=gold?'rgba(255,196,112,.9)':'rgba(149,241,255,.93)';
   e.beginPath();e.moveTo(u-r,v);e.lineTo(u-.52,v-.52);e.lineTo(u,v-r*1.3);e.lineTo(u+.52,v-.52);
   e.lineTo(u+r,v);e.lineTo(u+.52,v+.52);e.lineTo(u,v+r*1.3);e.lineTo(u-.52,v+.52);e.fill();
  }
 }
 e.restore();return paths.length;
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
   sampleDepth.set(k,{row,x,y,z:a.z,bx:w*(.5+.5*b.x),by:h*(.5-.5*b.y),cx:w*(.5+.5*c.x),cy:h*(.5-.5*c.y),weight:row.weight});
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
 const paths=adaptive?traceRidges(e,sampleDepth,vp,V,w,h):0;
 edges.dataset.connectedPaths=String(paths);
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
 const origin={orbit:model.getAttribute('camera-orbit')||'auto auto auto',target:model.getAttribute('camera-target')||'auto auto auto',fov:model.getAttribute('field-of-view')||'auto'};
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
  if(request||!active||document.hidden)return;
  // Reproject on the next frame even during a continuous drag. Never clear
  // the preceding drawn overlay while the camera is changing.
  request=requestAnimationFrame(()=>{
   try{repaint();region.dataset.opticalFrames=String(1+(+region.dataset.opticalFrames||0))}
   catch(error){request=0;console.warn('Cynthiacetus contour overlay unavailable',error)}
  });
 }
 function refresh(){
  adaptive.value=+edge.checked;onLight?.(edge.checked);
  if(modal){for(const [mesh,original,finish] of patched)mesh.material=edge.checked?finish:original;sceneOf(model)?.queueRender()}
  schedule();
 }
 edge.onchange=echo.onchange=refresh;
 if(!modal)new MutationObserver(schedule).observe(model,{attributes:true,attributeFilter:['data-motion-phase','data-visible-parts']});
 document.addEventListener('visibilitychange',schedule);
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
 const home=document.createElement('button');home.type='button';home.textContent='⟲';
 home.title=({zh:'复位视角',de:'Ansicht zurücksetzen',el:'Επαναφορά όψης'})[document.documentElement.lang.split('-')[0]]||'Reset view';
 home.setAttribute('aria-label',home.title);
 tools.querySelector('small').before(home);
 let initialRadius,initialFov,lastTouch;
 model.addEventListener('load',()=>{
  initialRadius=initialFov=lastTouch=null;
  if(modal){
   origin.orbit=model.getAttribute('camera-orbit')||'auto auto auto';
   origin.target=model.getAttribute('camera-target')||'auto auto auto';
   origin.fov=model.getAttribute('field-of-view')||'auto';
  }
 });
 function zoom(out){
  if(!model.loaded)return;
  const orbit=model.getCameraOrbit(),fov=model.getFieldOfView();
  initialRadius??=orbit.radius;initialFov??=fov;
  const factor=out?1/.61:.61;
  // Once close enough, narrow the lens instead of moving the near plane
  // through the picked bone. Unwind the lens first when zooming back out.
  if((out&&fov<initialFov*.999)||(!out&&orbit.radius<initialRadius*.07)){
   const next=range(.01,initialFov,fov*factor);
   model.fieldOfView=next+'deg';
  }else model.cameraOrbit=orbit.theta+'rad '+orbit.phi+'rad '+orbit.radius*factor+'m';
 }
 const [plus,minus]=tools.querySelectorAll('button');
 plus.onclick=()=>zoom(false);minus.onclick=()=>zoom(true);
 home.onclick=()=>{model.cameraTarget=origin.target;model.cameraOrbit=origin.orbit;model.fieldOfView=origin.fov;initialRadius=initialFov=null;schedule()};
 let focusTime=-Infinity;
 function focus(x,y){
  if(!model.loaded||!model.positionAndNormalFromPoint||performance.now()-focusTime<360)return;
  const hit=model.positionAndNormalFromPoint(x,y);if(!hit)return;
  focusTime=performance.now();const p=hit.position;
  model.cameraTarget=p.x+'m '+p.y+'m '+p.z+'m';zoom(false);
 }
 model.addEventListener('dblclick',e=>focus(e.clientX,e.clientY));
 let down;
 model.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch')return;
  down=e.isPrimary?{x:e.clientX,y:e.clientY,time:performance.now()}:null;
  if(!down)lastTouch=null;
 });
 model.addEventListener('pointercancel',()=>{down=lastTouch=null});
 model.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary||!down)return;
  if(performance.now()-down.time>400||Math.hypot(e.clientX-down.x,e.clientY-down.y)>12){down=lastTouch=null;return}
  down=null;
  const x=e.clientX,y=e.clientY,time=performance.now();
  if(lastTouch&&time-lastTouch.time<320&&Math.hypot(x-lastTouch.x,y-lastTouch.y)<18){
   lastTouch=null;focus(x,y);
  }else lastTouch={x,y,time};
 });
 return {schedule,reset(){cancelAnimationFrame(request);request=0;ready=false;cache=graph=null;wave.hidden=edges.hidden=true;
  for(const [mesh,original,finish] of patched){mesh.material=original;for(const m of [finish].flat())m.dispose()}patched=[]},
  setActive(v){active=v;tools.hidden=!v;if(!v){cancelAnimationFrame(request);request=0;wave.hidden=edges.hidden=true;}else schedule()}};
}
