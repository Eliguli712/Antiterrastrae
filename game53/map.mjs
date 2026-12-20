// Hammer coordinates in radians on a unit sphere; dX dY = cos(phi) dλ dφ.
import {elevation,loadOcean,wrapLon} from './ocean.mjs';
export {elevation,loadOcean};
const rad=Math.PI/180,root=Math.SQRT2;
const oceanCentre=-122; // 180 meridians tested on a 180 × 90 equal-solid-angle marine sample.
export function project(lon,lat,central=oceanCentre){
  const a=wrapLon(lon-central)*rad/2,b=lat*rad,c=Math.cos(b),h=root/Math.sqrt(1+c*Math.cos(a));
  return [2*h*c*Math.sin(a),h*Math.sin(b)];
}
export function unproject(x,y,central=oceanCentre){
  if(x*x+4*y*y>8+1e-10)return null;
  const z=Math.sqrt(1-x*x/16-y*y/4);
  return [wrapLon(central+2*Math.atan2(z*x,2*(2*z*z-1))/rad),Math.asin(Math.max(-1,Math.min(1,y*z)))/rad];
}
// Sample equal-area rings. Only the rigid spherical orientation changes with the
// local marine fraction; no independent screen-space stretching is applied.
export function coastFrame(lon,lat){
  const p=lat*rad,s=Math.sin(p),c=Math.cos(p);
  let wet=0,east=0,total=0;
  for(let i=0;i<64;i++){
    const d=Math.acos(1-((i+.5)/64)*(1-Math.cos(4*rad))),a=i*2.3999632297;
    const q=Math.asin(s*Math.cos(d)+c*Math.sin(d)*Math.cos(a));
    const delta=Math.atan2(Math.sin(a)*Math.sin(d)*c,Math.cos(d)-s*Math.sin(q))/rad;
    if(elevation(lon+delta,q/rad)<0){wet++;east+=delta}
    total++;
  }
  const f=wet/total,near=4*f*(1-f),offshore=wet?east/wet:0;
  // Shift towards coastal detail, avoiding the cut near the antipode.
  const a=wrapLon(lon+offshore-oceanCentre)*rad,w=.06+.34*near;
  const turn=Math.atan2(w*Math.sin(a),1-w+w*Math.cos(a))/rad;
  return {waterFraction:f,central:oceanCentre+2*Math.round(turn/2),coastWeight:near};
}
const ramp=[[-7200,6,20,36],[-4600,10,39,62],[-2600,18,66,87],[-600,32,108,121],[-100,81,157,154],[0,162,206,177],[1,137,153,134],[500,108,126,107],[1900,148,144,121],[4500,201,193,166],[10500,239,236,217]];
const lut=new Uint8ClampedArray(18001*3);
for(let i=0;i<=18000;i++){
 const z=i-7300;let j=1;while(j<ramp.length-1&&z>ramp[j][0])j++;
 const a=ramp[j-1],b=ramp[j],k=Math.max(0,Math.min(1,(z-a[0])/(b[0]-a[0])));
 for(let t=0;t<3;t++)lut[i*3+t]=a[t+1]+k*(b[t+1]-a[t+1]);
}
function atlas(w,h,central,crop){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data,last=new Float32Array(w);
 for(let y=0;y<h;y++){
  let prev=0;
  for(let x=0;x<w;x++){
   const z=crop?unproject(((x+.5)/w*crop.cw-crop.ox)*2*root/crop.span,(crop.oy-(y+.5)/h*crop.ch)*2*root/crop.span,central):unproject(((x+.5)/w-.5)*4*root,(.5-(y+.5)/h)*2*root,central);
   if(!z)continue;
   const m=elevation(z[0],z[1]),idx=Math.round(m+7300)*3,px=(y*w+x)*4;
   const shade=Math.max(-19,Math.min(19,(m*.65-prev*.45-last[x]*.2)*.019));
   const coast=(prev<0)!==(m<0)||(last[x]<0)!==(m<0);
   const band=z=>z<0?z>-200?-1:Math.floor(z/1000)-1:Math.floor(z/500);
   const contour=(band(m)!==band(prev)||band(m)!==band(last[x]))?(m<0?11:-12):0;
   for(let k=0;k<3;k++)d[px+k]=lut[idx+k]+shade+contour+(coast?24:0);
   d[px+3]=255;prev=m;last[x]=m;
  }
 }
 g.putImageData(im,0,0);if(crop)return c;g.strokeStyle='rgba(199,232,229,.2)';g.lineWidth=Math.max(.55,w/1800);
 const point=(lon,lat)=>{const [a,b]=project(lon,lat,central);return [w*(.5+a/(4*root)),h*(.5-b/(2*root))]};
 g.beginPath();
 for(let lat=-60;lat<=60;lat+=30)for(let l=-180;l<180;l+=2)g[l===-180?'moveTo':'lineTo'](...point(central+l,lat));
 for(let l=-150;l<=150;l+=30)for(let lat=-90;lat<=90;lat+=2)g[lat===-90?'moveTo':'lineTo'](...point(central+l,lat));
 g.stroke();g.beginPath();g.ellipse(w/2,h/2,w/2-1,h/2-1,0,0,Math.PI*2);g.strokeStyle='#8ebab5';g.stroke();return c;
}
const states=new WeakMap();
export function distanceKm(lon,lat,x,y){
 const a=Math.sin((lat-y)*rad/2)**2+Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lon-x)*rad/2)**2;
 return 12742.0176*Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))));
}
export function drawMap(canvas,lon,lat,heading=0,trail=[],options={}){
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 if(!w||!h)return;
 // Compensate nonuniform CSS scaling so the ellipse always has a 2:1 aspect.
 const cw=canvas.clientWidth||w,ch=canvas.clientHeight||h,scale=Math.min(cw/2,ch)*.96*(options.zoom||1);
 const ox=cw/2+(options.x||0),oy=ch/2+(options.y||0);
 const left=ox-scale,top=oy-scale/2;
 let state=states.get(canvas);
 if(!state){state={};states.set(canvas,state)}
 const key=Math.round(lon*2)+'/'+Math.round(lat*2);
 if(state.key!==key){state.key=key;state.frame=coastFrame(lon,lat)}
 const central=state.frame.central,sw=Math.max(288,Math.min(1280,2*Math.round(Math.min(w,h*2)/2)));
 if(!state.grid||state.grid.width!==sw||state.centre!==central){state.centre=central;state.grid=atlas(sw,sw/2,central)}
 g.save();g.setTransform(w/cw,0,0,h/ch,0,0);g.clearRect(0,0,cw,ch);
 const zoom=options.zoom||1;
 // The detailed pass resamples only visible pixels. A 24× zoom never allocates
 // a 24× global atlas. During gestures reuse the coarse texture, then refine.
 if(zoom>1.35&&options.detail){
  const id=[ox,oy,scale,central,cw,ch].join('/');
  if(state.tileID!==id){
   const ratio=Math.min(1.55,1152/cw,660/ch);
   state.tile=atlas(Math.max(1,Math.round(cw*ratio)),Math.max(1,Math.round(ch*ratio)),central,{cw,ch,ox,oy,span:scale});
   state.tileID=id;
  }
  g.drawImage(state.tile,0,0,cw,ch);
 }else g.drawImage(state.grid,left,top,2*scale,scale);
 const point=(l,p)=>{const [x,y]=project(l,p,central);return [ox+x*scale/(2*root),oy-y*scale/(2*root)]};
 const geographic=(x,y)=>unproject((x-ox)*2*root/scale,(oy-y)*2*root/scale,central);
 if(zoom>1.35&&options.detail){
  const delta=zoom<3?15:zoom<7?10:zoom<14?5:2;
  g.beginPath();
  for(let i=-90+delta;i<90;i+=delta)for(let j=-180;j<180;j+=2){
   const p=point(central+j,i);g[j===-180?'moveTo':'lineTo'](...p);
  }
  for(let j=-180;j<180;j+=delta)for(let i=-90;i<=90;i+=2)g[i===-90?'moveTo':'lineTo'](...point(central+j,i));
  g.strokeStyle='rgba(207,239,236,.22)';g.lineWidth=.8;g.stroke();
 }
 const pins=[];
 for(const marker of options.markers||[]){
  const [x,y]=point(marker.lon,marker.lat);
  if(x<-15||y<-16||x>cw+15||y>ch+16)continue;
  pins.push({...marker,x,y});
  g.beginPath();g.arc(x,y,marker.active?6:4,0,Math.PI*2);
  g.fillStyle=marker.active?'#fbc67a':'#9cfff4';g.strokeStyle='#041e30';g.lineWidth=1.5;g.fill();g.stroke();
  const tx=x+9,ty=y-7;
  if(cw>550||marker.active||zoom>2){
   g.font='12px system-ui';g.fillStyle='#e5f7f2';g.lineWidth=3;g.strokeStyle='#042233';g.strokeText(marker.name,tx,ty);g.fillText(marker.name,tx,ty);
  }
 }
 if(options.destination){
  const end=options.destination,[dx,dy]=point(end.lon,end.lat);
  g.save();g.strokeStyle='#ffd087';g.lineWidth=1.6;g.setLineDash([5,5]);g.beginPath();
  let prev=null;
  for(let j=0;j<=80;j++){
   const u=j/80,k=point(lon+wrapLon(end.lon-lon)*u,lat+(end.lat-lat)*u);
   g[!prev||Math.abs(k[0]-prev[0])>scale?'moveTo':'lineTo'](...k);prev=k;
  }
  g.stroke();g.setLineDash([]);g.beginPath();g.arc(dx,dy,9,0,2*Math.PI);g.stroke();g.restore();
 }
 let previous=null;g.beginPath();g.strokeStyle='#ffe2a6';g.lineWidth=1.35;
 for(const q of (trail||[]).slice(-600)){
  const a=q.lon??q[0],b=q.lat??q[1];if(!Number.isFinite(a+b))continue;
  const xy=point(a,b);g[!previous||Math.abs(xy[0]-previous[0])>scale?'moveTo':'lineTo'](...xy);previous=xy;
 }
 g.stroke();
 if(options.zoom){
  g.fillStyle='#ffe2a6';
  for(let i=0;i<trail.length;i+=Math.max(1,Math.ceil(trail.length/36))){
   const a=trail[i],[x,y]=point(a.lon??a[0],a.lat??a[1]);
   g.beginPath();g.arc(x,y,1.9,0,2*Math.PI);g.fill();
  }
 }
 const [x,y]=point(lon,lat),up=point(lon+.001*Math.sin(heading)/Math.max(.01,Math.cos(lat*rad)),Math.min(90,lat+.001*Math.cos(heading)));
 g.translate(x,y);g.rotate(Math.atan2(up[0]-x,y-up[1]));g.beginPath();g.arc(0,0,7,0,2*Math.PI);g.fillStyle='rgba(4,17,25,.7)';g.fill();
 g.strokeStyle='#f6db96';g.lineWidth=1;g.stroke();g.beginPath();g.moveTo(0,-6);g.lineTo(3.8,4.5);g.lineTo(0,2.5);g.lineTo(-3.8,4.5);g.closePath();g.fillStyle='#fff1c9';g.fill();g.restore();
 return {...state.frame,point,geographic,pins,scale};
}
