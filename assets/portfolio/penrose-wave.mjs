import {plateEcho,nova} from './penrose-echo.mjs';
// Travel time on the lifted Penrose triangulation. The release is attached to
// a material vertex, so further view rotation never detaches the wave front.
const tau=2*Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
export function waveMesh(vertices,triangles){
 const links=vertices.map(()=>new Map());
 for(const {u,v,w} of triangles)for(const [a,b] of [[u,v],[v,w],[w,u]]){
  links[a].set(b,(links[a].get(b)||0)+1);
  links[b].set(a,(links[b].get(a)||0)+1);
 }
 const rim=[];
 links.forEach((m,i)=>{if([...m.values()].includes(1))rim.push(i)});
 rim.sort((i,j)=>Math.atan2(vertices[i].y,vertices[i].x)-Math.atan2(vertices[j].y,vertices[j].x));
 function arrival(src){
  const dist=new Float64Array(vertices.length).fill(Infinity),done=new Uint8Array(vertices.length);
  dist[src]=0;
  // Fewer than 800 nodes, one solve per release. No per-frame path search.
  for(let count=0;count<dist.length;count++){
   let u=-1,d=Infinity;
   for(let j=0;j<dist.length;j++)if(!done[j]&&dist[j]<d){d=dist[j];u=j}
   if(u===-1)break;
   done[u]=1;const a=vertices[u];
   for(const v of links[u].keys()){
    if(done[v])continue;
    const b=vertices[v],via=d+Math.hypot(a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0));
    if(via<dist[v])dist[v]=via;
   }
  }
  return dist;
 }
 return {rim,arrival};
}
export function territory(g,root,vertices,triangles,options){
 const echo=plateEcho(vertices,triangles,options);
 const {rim,arrival}=waveMesh(vertices,triangles);
 let wave=null,serial=0;
 function clear(){echo.clear();wave=null;root.dataset.wave='idle'}
 function launch(x,y,clock,turn,animated){
  let origin=0,best=Infinity;
  vertices.forEach((p,i)=>{const d=(p.X-x)**2+(p.Y-y)**2;if(d<best){best=d;origin=i}});
  const dist=arrival(origin),span=Math.max(...dist);
  echo.excite(origin);const speed=1.32*options.speed,energy=.66+.34*clamp(Math.abs(turn)/1.25);
  wave={origin,dist,span,speed,energy,head:animated?0:.34*span,last:clock,hand:Math.sign(turn)||1,start:clock-(animated?0:.34*span/speed)};
  root.dataset.release=String(++serial);
  root.dataset.source=String(origin);
  return vertices[origin];
 }
 function advance(t){
  if(!wave)return;
  const w=wave,head=w.head+Math.max(0,t-w.last)*1.32*options.speed;w.last=t;
  const end=w.span+1.65+4.5*options.sustain;
  if(head>end){clear();return}
  echo.advance(head);w.envelope=clamp((end-head)/1.35)*w.energy;w.h=echo.h;
  w.head=head;w.fade=Math.min(1,w.energy*options.strength)*clamp((w.span+1.65-head)/1.25);
  root.dataset.wave=head<=w.span?'surface':options.plate?'echo':'field';
  return w;
 }
 // After reaching the rim, every ray continues into its own angular sector.
 // The radius depends on local arrival time and the handedness of the drag.
 function unfold(w,cx,cy,R,width,height){
  if(!options.back)return;
  nova(g,w,cx,cy,R,options);if(!w.fade)return;
  g.save();g.globalCompositeOperation='lighter';
  const wide=width>660,veil=g.createLinearGradient(0,0,wide?width:0,wide?0:height);
  if(wide){veil.addColorStop(.31,'#6accc900');veil.addColorStop(.52,'#58c7ce');veil.addColorStop(1,'#8bd3e6')}
  else{veil.addColorStop(0,'#84cedd00');veil.addColorStop(.28,'#73e4e3');veil.addColorStop(.72,'#8fe4ed');veil.addColorStop(1,'#78c4cc00')}
  for(let lane=0;lane<14;lane++){
   g.beginPath();let pen=false;
   for(let k=0;k<=rim.length;k++){
    const i=rim[k%rim.length],p=vertices[i],d=w.head-w.dist[i]-lane*.043;
    if(d<=0){pen=false;continue}
    const x=p.X-cx,y=p.Y-cy,bearing=Math.atan2(y,x);
    const q=Math.sin(bearing*5+w.hand*d*1.9),a=bearing+w.hand*(.14*d+.045*q)*Math.min(1,d*3);
    const length=Math.hypot(x,y)+R*d*(.88+.115*q+.048*Math.sin(10*a-3*d));
    const X=cx+length*Math.cos(a),Y=cy+length*Math.sin(a);
    if(pen)g.lineTo(X,Y);else g.moveTo(X,Y);
    pen=true;
   }
   g.strokeStyle=veil;g.globalAlpha=w.fade*(lane===0?.78:.26)*(1-lane/16);g.lineWidth=lane===0?1.6:.8;g.stroke();
  }
  for(const i of rim){
   const d=w.head-w.dist[i];
   if(d<=0||d>1.5)continue;
   const p=vertices[i],x=p.X-cx,y=p.Y-cy,u=d*(.93+.14*Math.sin(5*Math.atan2(y,x)+w.hand*d));
   const a=Math.atan2(y,x)+w.hand*d*.145;
   g.globalAlpha=.23*w.fade*(1-d/1.5);g.strokeStyle=veil;g.lineWidth=.75;g.beginPath();g.moveTo(p.X,p.Y);
   g.quadraticCurveTo(p.X+.52*R*u*Math.cos(a-.10*w.hand),p.Y+.52*R*u*Math.sin(a-.10*w.hand),p.X+R*u*Math.cos(a),p.Y+R*u*Math.sin(a));g.stroke();
  }
  g.restore()
 }
 function surface(w,R,plane){
  if(!options.plate)return;
  echo.paint(g,w,R,root.dataset.mode);
  if(!w.fade)return;
  g.save();g.globalCompositeOperation='lighter';
  // Isochrones intersect the individual triangles at interpolated edge points.
  // On curvature view we draw lines only, preserving the signed colour scale.
  if(!plane){
   g.beginPath();
   for(const {u,v,w:j} of triangles){
    const d=w.head-(w.dist[u]+w.dist[v]+w.dist[j])/3;
    if(d<0||d>.42)continue;
    const a=vertices[u],b=vertices[v],c=vertices[j];
    g.moveTo(a.X,a.Y);g.lineTo(b.X,b.Y);g.lineTo(c.X,c.Y);g.closePath();
   }
   g.fillStyle='rgba(35,100,121,'+.39*w.fade+')';g.fill();
  }
  for(const lag of [0,.085,.175,.29]){
   const level=w.head-lag;if(level<=0||level>w.span)continue;
   g.beginPath();
   for(const {u,v,w:j} of triangles){
    const a=w.dist[u],b=w.dist[v],c=w.dist[j];
    if(Math.min(a,b,c)>level||Math.max(a,b,c)<=level)continue;
    let first=true;
    function cut(i,k,d,f){
     if((d<=level)===(f<=level))return;
     const p=vertices[i],q=vertices[k],s=(level-d)/(f-d);
     const x=p.X+(q.X-p.X)*s,y=p.Y+(q.Y-p.Y)*s;
     if(first)g.moveTo(x,y);else g.lineTo(x,y);first=false;
    }
    cut(u,v,a,b);cut(v,j,b,c);cut(j,u,c,a);
   }
   g.lineCap='round';g.lineWidth=lag===0?1.9:1;g.strokeStyle=lag===0?'#ffd36e':'#8de3eb';
   g.globalAlpha=w.fade*(lag===0?.92:.62)*(1-lag*2.3);g.shadowColor=lag===0?'#f7cd6c':'#75effb';g.shadowBlur=lag===0?7:3;g.stroke();
  }
  const pt=vertices[w.origin];g.shadowBlur=6;g.globalAlpha=w.fade*clamp(1-w.head*.61);g.strokeStyle='#ffdb80';
  g.beginPath();g.arc(pt.X,pt.Y,Math.min(14,R*.052),0,tau);g.stroke();g.restore()
 }
 return {launch,advance,unfold,surface,clear};
}
