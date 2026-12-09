import {SWEEP_MS} from './lineage-sweep.mjs';
import {COLORS,displayName,pointSegmentDistance,layoutTree} from './tree-engine.mjs';
import {branchState,nodeProgress,EVENT_COLORS} from './evolution.mjs';
import {measureBranchPalette} from './branch-palette.mjs';
import {pulseOnCladeChange,installBranchColourKey} from './clade-pulse.mjs';
import {localTaxonName,localTaxonRank} from './taxon-labels.mjs';
import {GHOST_COPY,GHOST_DASH,ghostBranchColour,ghostSpansOnPath,measureGhostLineages} from './ghost-lineages.mjs';
import {drawRadiationRays,installRadiationControl,measureRadiationRays} from './radiation-rays.mjs';
const treeLabel=name=>localTaxonName(name,document.documentElement.lang);
const TAU=Math.PI*2;
const EXEMPLARS=new Set(['Cynthiacetus peruvianus','Basilosaurus cetoides','Basilosaurus isis','Dorudon atrox','Saghacetus osiris','Masracetus markgrafi','Pakicetus attocki','Ambulocetus natans','Orcinus orca','Balaenoptera musculus','Megaptera novaeangliae','Balaena mysticetus','Caperea marginata','Physeter macrocephalus','Livyatan melvillei','Acrophyseter deinodon','Brygmophyseter shigensis','Zygophyseter varolai','Kogia breviceps','Tursiops truncatus','Monodon monoceros','Delphinapterus leucas','Phocoena phocoena','Ziphius cavirostris','Berardius minimus','Platanista gangetica','Inia geoffrensis','Llanocetus denticrenatus','Mystacodon selenensis','Miophyseter gunmaensis']);
const escapeXML=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export class TreeRenderer{
 constructor(canvas,{onSelect,onHover,onCamera,t}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.onSelect=onSelect;this.onHover=onHover;this.onCamera=onCamera;this.t=t;this.camera={x:0,y:0,k:1};this.pointers=new Map();this.labelBoxes=[];this.showTime=true;this.showLabels=false;this.lastSize={w:0,h:0};
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);this.bind();this.updateGhostKey=installBranchColourKey(canvas);
  this.radiationControl=installRadiationControl(canvas,()=>this.schedule());
 }
 resize(){const b=this.canvas.getBoundingClientRect();this.w=b.width;this.h=b.height;this.dpr=Math.min(window.devicePixelRatio||1,2.5);this.canvas.width=Math.round(this.w*this.dpr);this.canvas.height=Math.round(this.h*this.dpr);if(this.view&&(!this.lastSize.w||Math.abs(this.w-this.lastSize.w)>80)){this.fit();}this.lastSize={w:this.w,h:this.h};this.schedule();}
 setView(view,meta){
  this.view=view;this.meta=meta;
  this.branchPalette=measureBranchPalette(view.root,{dated:meta.dated,rootAge:meta.rootAgeMa});
  if(this.radiationControl){
   this.radiationRays=measureRadiationRays(view,this.branchPalette);
   this.radiationControl.show(Boolean(this.radiationRays?.rays.length));
  }
  const root=view.root?.data;
  let sourceRoot=root;
  while(sourceRoot?.parent)sourceRoot=sourceRoot.parent;
  const gaps=measureGhostLineages({root:sourceRoot,meta});
  this.ghostEdges=new Map();
  if(gaps.size){
    for(const node of view.nodes){
      if(!node.parent)continue;
      const older=node.parent.data.age, duration=older-node.data.age;
      const spans=ghostSpansOnPath(node.parent.data,node.data,gaps);
      if(!spans.length||duration<=0)continue;
      this.ghostEdges.set(node.data.id,spans.map(({olderMa,youngerMa})=>({
        olderMa,youngerMa,start:(older-olderMa)/duration,end:(older-youngerMa)/duration
      })));
    }
  }
  this.updateGhostKey?.(meta.dated,this.ghostEdges.size);
  pulseOnCladeChange(this.canvas,view,meta);
  this.selectionId=null;this.hoverId=null;this.fit();this.schedule();
 }
 select(id){this.selectionId=id;this.schedule();}
 fit(){if(!this.view?.root||!this.w||!this.h)return;const v=this.view;if(v.kind==='radial'){this.camera.k=Math.min((this.w-110)/660,(this.h-150)/660);this.camera.x=this.w/2;this.camera.y=this.h/2+28;}else{this.camera.k=Math.min((this.w-115)/(v.width+235),(this.h-165)/(v.height+45));this.camera.x=42;this.camera.y=115;}this.camera.k=Math.max(this.camera.k,.01);this.fitScale=this.camera.k;this.onCamera?.(this.camera.k/this.fitScale);this.schedule();}
 panTo(id){const n=this.view?.nodes.find(v=>v.data.id===id);if(!n)return;const min=this.view.kind==='radial'?2:Math.max(1.1,this.view.leaves.length/50);if(this.camera.k<min)this.camera.k=min;this.camera.x=this.w*.47-n.px*this.camera.k;this.camera.y=this.h*.5-n.py*this.camera.k;this.onCamera?.(this.camera.k/this.fitScale);this.schedule();}
 zoom(factor,anchor={x:this.w/2,y:this.h/2}){const old=this.camera.k,next=old*factor;if(!Number.isFinite(next)||next<=0)return;const wx=(anchor.x-this.camera.x)/old,wy=(anchor.y-this.camera.y)/old;this.camera.k=next;this.camera.x=anchor.x-wx*next;this.camera.y=anchor.y-wy*next;this.onCamera?.(this.camera.k/this.fitScale);this.schedule();}
 point(n){return this.xy(n.px,n.py);}
 xy(x,y){const a=this.view?.kind==='radial'?(this.evolution?.rotation||0):0;return{x:(x*Math.cos(a)-y*Math.sin(a))*this.camera.k+this.camera.x,y:(x*Math.sin(a)+y*Math.cos(a))*this.camera.k+this.camera.y};}
 schedule(){if(this.raf)return;this.raf=requestAnimationFrame(()=>{this.raf=null;this.draw();});}
 draw(){
  if(!this.w||!this.h)return;
  const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,this.w,this.h);this.labelBoxes=[];if(!this.view?.root)return;this.drawGuides();
  const evo=this.evolution,activeEvolution=!!evo?.enabled,states=new Map(this.view.nodes.map(n=>[n.data.id,activeEvolution?branchState(n.data,evo.tree,evo.progress,evo.mode):{visible:true,fraction:1,alpha:1,type:'birth'}]));this.animationStates=states;
  const pathIds=new Set(evo?.pairIds||[]);let selected=this.view.nodes.find(n=>n.data.id===this.selectionId),cur=selected;while(cur){pathIds.add(cur.data.id);cur=cur.parent;}
  const descendantIds=new Set();function mark(n){descendantIds.add(n.data.id);n.children.forEach(mark);}if(selected?.children.length)mark(selected);
  c.save();c.beginPath();c.rect(0,103,this.w,this.h-147);c.clip();
  if(this.radiationRays?.rays.length){
   const time={dated:this.meta.dated,rootAgeMa:this.meta.rootAgeMa,
    maxTopoDepth:evo?.tree.maxTopoDepth??this.radiationRays.maxTopoDepth,
    progress:activeEvolution?evo.progress:1};
   this.radiationControl.update(this.radiationRays,time);
   if(this.radiationControl.enabled())drawRadiationRays(c,this,states,time,this.radiationControl.mix());
  }
  for(const n of this.view.nodes){if(!n.parent)continue;const state=states.get(n.data.id);if(!state.visible)continue;const active=pathIds.has(n.data.id),inBranch=descendantIds.has(n.data.id),hover=n.data.id===this.hoverId;c.globalAlpha=(active?1:inBranch?.9:.58)*state.alpha;c.lineWidth=active?2:hover?1.7:.8;const colour=active?'#efd0a6':activeEvolution&&state.type!=='birth'&&state.alpha<.95?EVENT_COLORS[state.type]:this.edgeColour(c,n);this.drawBranch(c,n,state.fraction,colour);
   if(activeEvolution&&state.fraction>0&&state.fraction<1){const p=this.frontier(n,state.fraction);c.globalAlpha=.9;c.fillStyle=EVENT_COLORS.birth;c.shadowColor=EVENT_COLORS.birth;c.shadowBlur=9;c.beginPath();c.arc(p.x,p.y,2.6,0,TAU);c.fill();c.shadowBlur=0;}
  }
  for(const n of this.view.leaves){const state=states.get(n.data.id);if(!state.visible||state.fraction<=0)continue;const p=state.fraction<1?this.frontier(n,state.fraction):this.point(n);if(p.x<0||p.y<100||p.x>this.w||p.y>this.h-43)continue;const active=n.data.id===this.selectionId;c.globalAlpha=state.alpha;c.strokeStyle=active?'#f4d4aa':activeEvolution&&state.alpha<.95?EVENT_COLORS[state.type]:COLORS[n.data.group]||COLORS.other;if(n.data.statusUncertain)c.strokeStyle=EVENT_COLORS.uncertain;c.fillStyle=c.strokeStyle;c.lineWidth=active?1.8:1;c.beginPath();c.arc(p.x,p.y,active?4:n.data.living?2.3:1.8,0,TAU);if(n.data.living||active)c.fill();else c.stroke();
   if(this.showNewSpecies!==false&&n.data.recentSpecies){c.strokeStyle='#ffdeb1';c.beginPath();c.moveTo(p.x,p.y-5);c.lineTo(p.x+5,p.y);c.lineTo(p.x,p.y+5);c.lineTo(p.x-5,p.y);c.closePath();c.stroke();}
   if(evo?.crown&&n.data.living&&!n.data.statusUncertain){const grad=c.createRadialGradient(p.x,p.y,0,p.x,p.y,13);grad.addColorStop(0,'#cefff5b8');grad.addColorStop(1,'#75e7dc00');c.fillStyle=grad;c.globalAlpha=.35+.4*(n.order%7)/6;c.beginPath();c.arc(p.x,p.y,13,0,TAU);c.fill();}
  }
  c.globalAlpha=1;
  const spacing=this.view.kind==='radial'?TAU*300*this.camera.k/Math.max(this.view.leaves.length,1):this.view.height*this.camera.k/Math.max(this.view.leaves.length,1);
  const adaptive=!!evo?.autoLabels&&!this.showLabels;const sorted=[...this.view.leaves].sort((a,b)=>this.priority(b)-this.priority(a));
  for(const n of adaptive?[]:sorted){const state=states.get(n.data.id);if(!state.visible||state.fraction<=0||state.alpha<.15)continue;if(!this.showLabels&&spacing<13&&!this.priority(n)&&!evo?.autoLabels)continue;c.globalAlpha=state.alpha;this.drawLabel(c,n,spacing,state.fraction<1?this.frontier(n,state.fraction):null);}
  if(adaptive)this.drawAdaptiveLabels(c,states);c.globalAlpha=1;if(evo?.ranks)this.drawRankLabels(c,states);
  if(activeEvolution)for(const event of evo.recent||[]){const n=this.view.nodes.find(n=>n.data.id===event.id);if(!n)continue;const state=states.get(n.data.id);if(!state.visible)continue;const p=this.frontier(n,state.fraction),intensity=Math.max(0,1-(evo.progress-event.at)/.015);c.strokeStyle=EVENT_COLORS[event.type]||EVENT_COLORS.birth;c.globalAlpha=intensity*.85;c.lineWidth=1.8;c.beginPath();c.arc(p.x,p.y,4+(1-intensity)*23,0,TAU);c.stroke();c.globalAlpha=1;}
  const sweep=evo?.sweep,progress=sweep?(performance.now()-sweep.stamp)/SWEEP_MS:1;
  if(progress<1&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   c.save();c.globalAlpha=Math.pow(1-Math.max(0,progress),1.45)*.9;
   c.lineWidth=2.3;c.lineCap='round';
   sweep.ids.forEach((id,index)=>{
    const n=this.view.nodes.find(item=>item.data.id===id);
    if(!n)return;
    const p=this.frontier(n,states.get(id)?.fraction??1);
    const radius=12+Math.max(0,progress)*Math.min(210,this.w*.26);
    const angle=Math.atan2(p.y-this.h*.53,p.x-this.w*.5)+index*Math.PI*.44;
    c.strokeStyle=COLORS[n.data.group]||COLORS.all;
    c.beginPath();c.arc(p.x,p.y,radius,angle-.78,angle+.78);c.stroke();
   });
   c.restore();
  }
  for(const h of this.provisional||[]){const n=this.view.nodes.find(n=>n.data.id===h.anchor);if(!n)continue;const p=this.point(n),sign=p.x>this.w/2?-1:1;c.save();c.setLineDash([4,4]);c.strokeStyle='#f1c67b';c.lineWidth=1.3;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+sign*70,p.y-35);c.stroke();c.font='14px system-ui';c.fillStyle='#f1d09b';c.textAlign=sign<0?'right':'left';c.fillText(h.name+' [hypothesis]',p.x+sign*76,p.y-37);c.restore();}
  this.placementLayer?.draw(this);
  c.restore();
  if(this.view.kind==='radial'&&this.camera.k<1.4){const p=this.xy(0,0);if(p.x>60&&p.x<this.w-60&&p.y>145&&p.y<this.h-85){c.textAlign='center';c.font='italic 15px Georgia,serif';c.fillStyle='#b7d0d84d';c.fillText(treeLabel(this.view.leaves.length>100?'Cetacea':this.meta.source==='marx'?'Pelagiceti':'Physeteroidea'),p.x,p.y-3);c.font='12px system-ui,sans-serif';c.fillStyle='#6d94a46e';c.fillText(this.view.leaves.length+' '+this.t('tips'),p.x,p.y+15);}}
 }
 edgeColour(c,n,ghost=false){
  const colours=this.branchPalette.get(n.data.id);
  const paint=colour=>ghost?ghostBranchColour(colour):colour;
  if(!colours)return paint(COLORS[n.data.group]||COLORS.other);
  const a=this.frontier(n,0),b=this.point(n);
  if(a.x===b.x&&a.y===b.y)return paint(colours.to);
  const gradient=c.createLinearGradient(a.x,a.y,b.x,b.y);
  gradient.addColorStop(0,paint(colours.from));gradient.addColorStop(1,paint(colours.to));
  return gradient;
 }
 drawBranch(c,n,fraction,colour){
  if(n.data.provisionalPlacement){
   c.save();c.setLineDash([4,4]);c.strokeStyle='#f2ce96';
   this.edge(c,n,fraction);c.stroke();c.restore();return;
  }
  c.strokeStyle=colour;
  const spans=this.ghostEdges.get(n.data.id);
  if(!spans||spans[0].start>=fraction){this.edge(c,n,fraction);c.stroke();return;}
  this.edge(c,n,0);c.stroke();
  const ghostColour=this.edgeColour(c,n,true);
  const width=c.lineWidth;
  const stroke=(from,to)=>{
   if(to<=from)return;
   const a=this.frontier(n,from),b=this.frontier(n,to);
   c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  };
  let at=0;
  for(const span of spans){
   stroke(at,Math.min(fraction,span.start));
   if(span.start>=fraction)return;
   c.setLineDash(GHOST_DASH);c.strokeStyle=ghostColour;c.lineWidth=Math.max(width,.95);
   at=Math.min(fraction,span.end);
   stroke(span.start,at);
   c.setLineDash([]);c.strokeStyle=colour;c.lineWidth=width;
  }
  stroke(at,fraction);
 }
 frontier(n,fraction){if(!n.parent)return this.point(n);if(this.view.kind==='radial'){const r=n.parent.radius+(n.radius-n.parent.radius)*fraction;return this.xy(Math.cos(n.angle)*r,Math.sin(n.angle)*r);}return this.xy(n.parent.px+(n.px-n.parent.px)*fraction,n.py);}
 drawRankLabels(c,states){
  const candidates=[];for(const n of this.view.nodes){if(!n.children.length||!states.get(n.data.id)?.visible)continue;const names=[];const collect=v=>v.children.length?v.children.forEach(collect):names.push(v.data);collect(n);const groups=new Set(names.map(v=>v.group)),families=new Set(names.map(v=>v.family)),genera=new Set(names.map(v=>v.display.split(' ')[0]));let name,rank;
   if(families.size===1&&names[0].family){name=names[0].family;rank='family';}else if(genera.size===1){name=[...genera][0];rank='genus';}else if(groups.size===1){name={basilosaurids:'Basilosauridae',physeteroids:'Physeteroidea',mysticetes:'Mysticeti',odontocetes:'Odontoceti',delphinoids:'Delphinoidea',ziphiids:'Ziphiidae',archaeocetes:'stem Cetacea'}[[...groups][0]];rank='clade';}if(name&&names.length>1)candidates.push({n,name,rank,count:names.length});
  }
  const used=new Set();for(const x of candidates.sort((a,b)=>b.count-a.count)){if(used.has(x.name)||used.size>=14)continue;used.add(x.name);const p=this.point(x.n);if(p.x<12||p.x>this.w-100||p.y<130||p.y>this.h-75)continue;const text=treeLabel(x.name)+' · '+localTaxonRank(x.rank,document.documentElement.lang);c.font='13px system-ui';const width=c.measureText(text).width;const box={x:p.x+5,y:p.y-19,w:width+8,h:18};if(this.labelBoxes.some(b=>box.x<b.x+b.w&&box.x+box.w>b.x&&box.y<b.y+b.h&&box.y+box.h>b.y))continue;c.fillStyle='#0a2536dd';c.fillRect(box.x,box.y,box.w,box.h);c.fillStyle='#c6dbe2';c.textAlign='left';c.fillText(text,p.x+9,p.y-6);this.labelBoxes.push({...box,node:x.n});}
 }
 drawAdaptiveLabels(c,states){const ar=this.view.leaves.filter(n=>{const s=states.get(n.data.id);return s.visible&&s.fraction>0&&s.alpha>=.15;}).map(n=>({n,p:this.frontier(n,states.get(n.data.id).fraction)})).sort((a,b)=>a.p.x-b.p.x);const half=Math.ceil(ar.length/2);for(const [group,left]of [[ar.slice(0,half),true],[ar.slice(half),false]]){group.sort((a,b)=>a.p.y-b.p.y);const top=132,bottom=this.h-76;group.forEach(({n,p},i)=>{const y=top+(i+.5)*(bottom-top)/Math.max(1,group.length),x=left?14:this.w-14,text=treeLabel(n.data.display);c.font='12.5px system-ui';const width=c.measureText(text).width;c.globalAlpha=.3;c.strokeStyle='#a7d6dc';c.lineWidth=.7;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(left?x+width+5:x-width-5,y);c.stroke();c.globalAlpha=.95;c.fillStyle=n.data.id===this.selectionId?'#f2d3a5':'#bedbdc';c.textAlign=left?'left':'right';c.textBaseline='middle';c.fillText(text,x,y);this.labelBoxes.push({x:left?x:x-width,y:y-9,w:width,h:18,node:n});});}}
 priority(n){return n.data.id===this.selectionId?5:n.data.raptorial?3:EXEMPLARS.has(n.data.display)?2:0;}
 edge(c,n,fraction=1){const p=this.point(n.parent),q=this.frontier(n,fraction);c.beginPath();if(this.view.kind==='radial'){const centre=this.xy(0,0),r=n.parent.radius*this.camera.k,rotation=this.evolution?.rotation||0;const a=n.parent.angle+rotation,b=n.angle+rotation;c.arc(centre.x,centre.y,Math.max(0,r),Math.min(a,b),Math.max(a,b));const elbow=this.xy(Math.cos(n.angle)*n.parent.radius,Math.sin(n.angle)*n.parent.radius);c.moveTo(elbow.x,elbow.y);c.lineTo(q.x,q.y);}else{c.moveTo(p.x,p.y);c.lineTo(p.x,q.y);c.lineTo(q.x,q.y);}}
 drawLabel(c,n,spacing,frontier=null){const p=frontier||this.point(n),active=n.data.id===this.selectionId;if(p.x<-100||p.y<108||p.x>this.w+40||p.y>this.h-48)return;let angle=0,align='left',x=p.x+7,y=p.y;if(this.view.kind==='radial'){angle=n.angle+(this.evolution?.rotation||0);const left=Math.cos(angle)<0;if(left){angle+=Math.PI;align='right';}x=p.x+Math.cos(n.angle+(this.evolution?.rotation||0))*7;y=p.y+Math.sin(n.angle+(this.evolution?.rotation||0))*7;}
  const font=active?15:spacing>=17?14:12.5;const text=treeLabel(n.data.display);c.font=`${active?'600 ':''}${font}px system-ui,sans-serif`;const width=c.measureText(text).width;
  // Screen-space collision boxes keep overview labels readable; zoom reveals more.
  const x0=align==='right'?-width-3:-3,x1=align==='right'?3:width+3;
  const corners=[[x0,-8],[x0,8],[x1,-8],[x1,8]].map(([a,b])=>[x+a*Math.cos(angle)-b*Math.sin(angle),y+a*Math.sin(angle)+b*Math.cos(angle)]);
  const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
  const box={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
  if(!active&&(box.x<5||box.y<108||box.x+box.w>this.w-5||box.y+box.h>this.h-47))return;
  if(!this.showLabels&&!this.evolution?.autoLabels&&!active&&this.labelBoxes.some(b=>box.x<b.x+b.w&&box.x+box.w>b.x&&box.y<b.y+b.h&&box.y+box.h>b.y))return;
  c.save();c.translate(x,y);c.rotate(angle);c.textAlign=align;c.textBaseline='middle';if(active){c.fillStyle='#193b47ed';c.fillRect(align==='left'?-3:-width-3,-10,width+7,20);}c.fillStyle=active?'#ffdbac':this.priority(n)?COLORS[n.data.group]||'#d1e2e7':'#9bbcc9';c.fillText(text,0,0);c.restore();this.labelBoxes.push({...box,node:n});
 }
 drawGuides(){if(!this.showTime||!this.meta.dated)return;const c=this.ctx,v=this.view,max=v.maxAge;if(!max)return;const minSpacing=this.view.kind==='radial'?300*this.camera.k*10/max:v.width*this.camera.k*10/max;const step=minSpacing<32?20:minSpacing>130?5:10;c.save();c.lineWidth=.65;c.setLineDash([2,6]);c.font='12px system-ui,sans-serif';c.fillStyle='#6f95a6';c.strokeStyle='#719eaf24';
  if(v.kind==='radial'){const centre=this.xy(0,0);for(let age=0;age<max;age+=step){const r=(max-age)/max*v.radius*this.camera.k;if(!Number.isFinite(r)||r>1e7)continue;c.beginPath();c.arc(centre.x,centre.y,r,0,TAU);c.stroke();const y=centre.y-r;if(y>123&&y<this.h-70&&centre.x>10&&centre.x<this.w-70)c.fillText(age+' Ma',centre.x+5,y-5);}}
  else{const top=this.xy(0,0).y,bottom=this.xy(0,v.height).y;for(let age=0;age<max;age+=step){const x=this.xy((max-age)/max*v.width,0).x;if(x<15||x>this.w-20)continue;c.beginPath();c.moveTo(x,Math.max(113,top));c.lineTo(x,Math.min(bottom+16,this.h-86));c.stroke();c.textAlign='center';c.fillText(age+' Ma',x,Math.min(bottom+33,this.h-72));}}
  c.restore();
 }
 hit(x,y){for(const b of [...this.labelBoxes].reverse())if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.node;
  let best=null,dist=14;for(const n of this.view?.nodes||[]){const anim=this.animationStates?.get(n.data.id);if(anim&&!anim.visible)continue;const p=anim&&n.parent?this.frontier(n,anim.fraction):this.point(n);if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;const dot=Math.hypot(x-p.x,y-p.y);if(dot<dist){best=n;dist=dot;}if(n.parent){const a=this.point(n.parent);let d;if(this.view.kind==='radial'){const elbow=this.xy(Math.cos(n.angle)*n.parent.radius,Math.sin(n.angle)*n.parent.radius);d=pointSegmentDistance(x,y,elbow.x,elbow.y,p.x,p.y);const centre=this.xy(0,0),ar=n.parent.radius*this.camera.k;const angle=Math.atan2(y-centre.y,x-centre.x)-(this.evolution?.rotation||0);let checkAngle=angle;while(checkAngle<Math.min(n.angle,n.parent.angle))checkAngle+=TAU;while(checkAngle>Math.max(n.angle,n.parent.angle))checkAngle-=TAU;if(checkAngle>=Math.min(n.angle,n.parent.angle)&&checkAngle<=Math.max(n.angle,n.parent.angle))d=Math.min(d,Math.abs(Math.hypot(x-centre.x,y-centre.y)-ar));}else d=Math.min(pointSegmentDistance(x,y,a.x,a.y,a.x,p.y),pointSegmentDistance(x,y,a.x,p.y,p.x,p.y));if(d<dist){dist=d;best=n;}}}return best;
 }
 bind(){const c=this.canvas;const pos=e=>{const r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};const clearHold=()=>{clearTimeout(this.holdTimer);this.holdTimer=null;};
  c.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0016),pos(e));},{passive:false});
  c.addEventListener('pointerdown',e=>{const p=pos(e);this.pointers.set(e.pointerId,p);c.setPointerCapture(e.pointerId);this.start={...p,camX:this.camera.x,camY:this.camera.y};this.moved=false;this.held=false;this.holdTarget=this.hit(p.x,p.y);this.onHover?.(null);clearHold();if(this.pointers.size===1)this.holdTimer=setTimeout(()=>{if(!this.moved){const n=this.holdTarget||this.hit(p.x,p.y);if(n){this.held=true;this.onSelect(n.data,true);}}},450);else this.startPinch();});
  c.addEventListener('pointermove',e=>{const p=pos(e);if(this.pointers.has(e.pointerId)){const prev=this.pointers.get(e.pointerId);this.pointers.set(e.pointerId,p);if(this.pointers.size===2){clearHold();const ar=[...this.pointers.values()],centre={x:(ar[0].x+ar[1].x)/2,y:(ar[0].y+ar[1].y)/2},d=Math.hypot(ar[0].x-ar[1].x,ar[0].y-ar[1].y);if(this.pinch){this.zoom(d/this.pinch.distance,this.pinch.centre);this.camera.x+=centre.x-this.pinch.centre.x;this.camera.y+=centre.y-this.pinch.centre.y;this.schedule();}this.pinch={centre,distance:d};this.moved=true;}else if(this.start){if(Math.hypot(p.x-this.start.x,p.y-this.start.y)>5){this.moved=true;clearHold();}if(this.moved){this.camera.x+=p.x-prev.x;this.camera.y+=p.y-prev.y;c.classList.add('dragging');this.schedule();}}}else{const n=p.y>105&&p.y<this.h-45?this.hit(p.x,p.y):null;this.hoverId=n?.data.id;this.onHover?.(n?.data||null,p);this.schedule();}});
  const up=e=>{clearHold();const p=pos(e);if(this.pointers.has(e.pointerId)&&!this.moved&&!this.held&&this.pointers.size===1&&p.y>105&&p.y<this.h-45){const n=this.hit(p.x,p.y);if(n)this.onSelect(n.data,false);}this.pointers.delete(e.pointerId);this.pinch=null;this.start=this.pointers.size===1?{...[...this.pointers.values()][0]}:null;if(this.start)this.moved=true;c.classList.remove('dragging');};
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('pointerleave',()=>{if(!this.pointers.size){this.hoverId=null;this.onHover?.(null);this.schedule();}});c.addEventListener('contextmenu',e=>e.preventDefault());
  c.addEventListener('keydown',e=>{if(['+','=','-','_','0','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();if(['+','='].includes(e.key))this.zoom(1.5);else if(['-','_'].includes(e.key))this.zoom(1/1.5);else if(['0','Home'].includes(e.key))this.fit();else{const move={ArrowLeft:[50,0],ArrowRight:[-50,0],ArrowUp:[0,50],ArrowDown:[0,-50]}[e.key];if(move){this.camera.x+=move[0];this.camera.y+=move[1];this.schedule();}}});
 }
 startPinch(){const ar=[...this.pointers.values()];if(ar.length===2)this.pinch={centre:{x:(ar[0].x+ar[1].x)/2,y:(ar[0].y+ar[1].y)/2},distance:Math.hypot(ar[0].x-ar[1].x,ar[0].y-ar[1].y)};}
 svg(title,source){const duplicate=n=>({data:n.data,children:n.children.map(duplicate)});const root=duplicate(this.view.root),nodes=[],leaves=[];const walk=(n,parent=null)=>{n.parent=parent;nodes.push(n);n.children.forEach(c=>walk(c,n));if(!n.children.length)leaves.push(n);};walk(root);const radial=this.view.kind==='radial';const v={root,nodes,leaves};layoutTree(v,this.view.kind,this.meta.dated,{width:1250,height:Math.max(480,leaves.length*19),radius:Math.max(600,leaves.length*3.4)});const margin=radial?390:70,w=radial?(v.radius+margin)*2:1900,h=radial?w:v.height+170;const ox=radial?w/2:70,oy=radial?h/2:100;
  const locale=document.documentElement.lang;
  const ghost=GHOST_COPY[locale]||GHOST_COPY.en;
  const count=this.ghostEdges.size;
  const dateLabel=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const explanation=count?' · '+ghost.label+' · '+ghost.detail:'';
  const key=count?`<path d="M32,78 H61" stroke="#7895a1" stroke-width="2" stroke-dasharray="${GHOST_DASH.join(' ')}"/><text x="70" y="82" fill="#bcd2d7" font-family="Arial,sans-serif" font-size="13">${escapeXML(ghost.label)}</text>`:'';
  let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>${escapeXML(title)}</title><desc>${escapeXML(source+' · source topology preserved'+explanation)}</desc><rect width="100%" height="100%" fill="#091e2b"/><text x="32" y="35" fill="#f0f6f6" font-family="Georgia,serif" font-size="23">${escapeXML(title)}</text><text x="32" y="59" fill="#91b5c6" font-family="Arial,sans-serif" font-size="13">${escapeXML(source)}</text>${key}<g transform="translate(${ox},${oy})">`;
  for(const [index,n] of nodes.entries()){
   if(!n.parent)continue;
   const p=n.parent;
   const x1=radial?Math.cos(n.angle)*p.radius:p.px;
   const y1=radial?Math.sin(n.angle)*p.radius:n.py;
   const connector=radial
      ?`M${p.px},${p.py} A${p.radius},${p.radius} 0 ${Math.abs(n.angle-p.angle)>Math.PI?1:0},${n.angle>p.angle?1:0} ${x1},${y1}`
      :`M${p.px},${p.py} V${n.py}`;
   const colours=this.branchPalette.get(n.data.id);
   const gradient=(id,from,to)=>{
    if(x1===n.px&&y1===n.py)return to;
    out+=`<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" x2="${n.px}" y1="${y1}" y2="${n.py}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`;
    return `url(#${id})`;
   };
   const colour=colours?gradient('branch-colour-'+index,colours.from,colours.to):COLORS[n.data.group]||COLORS.other;
   const spans=this.ghostEdges.get(n.data.id);
   if(!spans){
    out+=`<path d="${connector} L${n.px},${n.py}" fill="none" stroke="${colour}" stroke-width="1.1"/>`;
    continue;
   }
   const muted=colours?gradient('ghost-colour-'+index,ghostBranchColour(colours.from),ghostBranchColour(colours.to)):ghostBranchColour(colour);
   out+=`<path d="${connector}" fill="none" stroke="${colour}" stroke-width="1.1"/>`;
   const at=t=>`${x1+(n.px-x1)*t},${y1+(n.py-y1)*t}`;
   function stroke(from,to,span){
    if(to<=from)return '';
    const style=span?`stroke="${muted}" stroke-dasharray="${GHOST_DASH.join(' ')}"`:`stroke="${colour}"`;
    const label=span?`<title>${escapeXML(ghost.label+' · '+dateLabel.format(span.olderMa)+'–'+dateLabel.format(span.youngerMa)+' Ma')}</title>`:'';
    return `<path d="M${at(from)} L${at(to)}" fill="none" ${style} stroke-width="1.1">${label}</path>`;
   }
   let position=0;
   for(const span of spans){out+=stroke(position,span.start)+stroke(span.start,span.end,span);position=span.end;}
   out+=stroke(position,1);
  }
  for(const n of leaves){const left=radial&&Math.cos(n.angle)<0,rot=radial?n.angle*180/Math.PI+(left?180:0):0;out+=`<g transform="translate(${n.px},${n.py}) rotate(${rot})"><circle r="2" fill="${COLORS[n.data.group]||COLORS.other}"/><text x="${left?-8:8}" y="4" text-anchor="${left?'end':'start'}" fill="#d5e6ed" font-family="Arial,sans-serif" font-size="12">${escapeXML(treeLabel(n.data.display))}</text></g>`;}return out+'</g></svg>';
 }
}
