// Hammer coordinates in radians on a unit sphere; dX dY = cos(phi) dλ dφ.
import {inverse as distance,routeArc} from './geodesy.mjs';
import {drawRivers,riverTracks} from './river-geometry.mjs';
import {reefSites} from './reef-sites.mjs';
import {iceGap} from './ice.mjs';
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
// Shade the inverse-projected sample itself. This avoids date-line seams,
 // antipodal wedges and any interaction with label collision boxes.
function iceTint(pixels,i,geo,z,time){
 if(Math.abs(geo[1])<58)return;
 const d=iceGap(geo[0],geo[1],time);
 if(d>.32)return;
 const light=z>0?.55:d>0?.45:d>-.42?.98:.84;
 const ridge=4*Math.sin(geo[0]*.42+geo[1]*1.3)+7*Math.cos(d*4);
 const r=d>0?57:d>-.42?243:159+ridge;
 const g=d>0?208:d>-.42?255:215+ridge;
 const b=d>0?232:d>-.42?255:236+ridge;
 pixels[i]+=light*(r-pixels[i]);pixels[i+1]+=light*(g-pixels[i+1]);pixels[i+2]+=light*(b-pixels[i+2]);
}
function atlas(w,h,central,crop,time=0){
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
   iceTint(d,px,z,m,time);d[px+3]=255;prev=m;last[x]=m;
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
 return distance(lon,lat,x,y).metres/1000;
}
// Orthographic visible hemisphere, and a Lambert azimuthal equal-area
// unfolding of the whole sphere. Longitudes wrap across the date line.
export function sphereFrame(lon0,lat0,equal=false){
 const p=lat0*rad,s=Math.sin(p),c=Math.cos(p);
 function forward(lon,lat){
  const a=wrapLon(lon-lon0)*rad,b=lat*rad,k=Math.cos(b),z=s*Math.sin(b)+c*k*Math.cos(a);
  if((!equal&&z<0)||z<=-1+1e-12)return [NaN,NaN];
  const r=equal?1/Math.sqrt(2*(1+z)):1;
  return [r*k*Math.sin(a),r*(c*Math.sin(b)-s*k*Math.cos(a))];
 }
 function inverse(u,v){
  const r2=u*u+v*v;
  if(r2>1+1e-10)return null;
  const h=Math.sqrt(Math.max(0,1-r2)),z=equal?1-2*r2:h,k=equal?2*h:1;
  return [wrapLon(lon0+Math.atan2(u*k,c*z-s*v*k)/rad),Math.asin(Math.max(-1,Math.min(1,s*z+c*v*k)))/rad];
 }
 return {forward,inverse};
}
export const places=[
 ['远洋',-145,-6,'sea'],['热泉',-109,-27,'vent'],['巨藻',30.34245043,31.04529815,'kelp'],
 ['西北太平洋',142,24],['南洋脊',172,-50],['北大西洋',-32,27],['印度洋',82,-34],
 ['亚马孙河',-49,0,'amazon'],['长江',122,31.4,'yangtze'],['尼罗河',...riverTracks[2][0],'nile'],
 ...Object.entries(reefSites).map(([key,p])=>[p.label,p.lon,p.lat,key])
].map(([name,lon,lat,zone])=>({name,lon,lat,zone}));

// Use the full ink bounds (plus the stroke and a guard for CJK fallback fonts).
// No clipping a place name into a different, shorter place name at the horizon.
export function chartLabels(ctx,pins,{cw,ch,ox,oy,rx,ry,reveal=1,focus}){
 const labels=[],occupied=[],fade=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const protect=([x,y],r)=>{if(Number.isFinite(x+y))occupied.push([x-r,y-r,x+r,y+r])};
 for(const p of pins)protect([p.x,p.y],5);
 if(focus)protect(focus,11);
 ctx.save();ctx.font='12px system-ui';ctx.textAlign='left';ctx.textBaseline='alphabetic';
 ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle='#052135';
 for(const {x,y,name,active} of pins){
  if(!name)continue;
  const d=Math.hypot((x-ox)/rx,(y-oy)/ry);
  // In the orthographic projection this is the cosine of the central angle.
  const z=Math.sqrt(Math.max(0,1-d*d));
  const opacity=fade((z-.16)/.32)*fade((reveal-d)*Math.min(rx,ry)/12)
    *fade(Math.min(x,y,cw-x,ch-y)/15);
  if(opacity<.025)continue;
  const m=ctx.measureText(name),w=Math.ceil(Math.max(m.width,m.actualBoundingBoxRight||0)),
   rise=Math.ceil(Math.max(11,m.actualBoundingBoxAscent||0)),drop=Math.ceil(Math.max(4,m.actualBoundingBoxDescent||0)),
   left=Math.ceil(Math.max(0,m.actualBoundingBoxLeft||0));
  // Prefer the side facing the centre, then try alternate quadrants.
  const near=x>ox?x-w-9:x+9,far=x>ox?x+9:x-w-9,above=y-drop-3,below=y+rise+3;
  const positions=[[near,above],[near,below],[far,above],[far,below],[x-w/2,y-10-drop],[x-w/2,y+10+rise]];
  for(const [tx,ty] of positions){
   const l=tx-left-3,r=tx+w+3,t=ty-rise-3,b=ty+drop+3;
   if(l<3||t<3||r>cw-3||b>ch-3)continue;
   const u=Math.max(Math.abs(l-ox),Math.abs(r-ox))/rx,v=Math.max(Math.abs(t-oy),Math.abs(b-oy))/ry;
   const edge=(reveal-Math.hypot(u,v))*Math.min(rx,ry);
   if(edge<2||occupied.some(([a,c,d,e])=>l<d+1&&r>a-1&&t<e+1&&b>c-1))continue;
   const alpha=opacity*fade(Math.min(edge, l,t,cw-r,ch-b)/9);
   if(alpha<.025)continue;
   ctx.globalAlpha=alpha;ctx.fillStyle=active?'#ffdda4':'#ecfbfa';
   ctx.strokeText(name,tx,ty);ctx.fillText(name,tx,ty);
   const bounds=[l,t,r,b];occupied.push(bounds);labels.push({name,bounds,alpha});break;
  }
 }
 ctx.restore();return labels;
}

function discMap(canvas,lon,lat,heading,trail,o){
 const equal=o.projection==='pacific',clon=equal?180:o.centerLon??lon,clat=equal?0:o.centerLat??lat;
 const ctx=canvas.getContext('2d'),cw=canvas.clientWidth||canvas.width,ch=canvas.clientHeight||canvas.height;
 const radius=.465*Math.min(cw,ch)*o.zoom,ox=cw/2+o.x,oy=ch/2+o.y;
 const {forward,inverse}=sphereFrame(clon,clat,equal);
 const point=(l,p)=>{const [x,y]=forward(l,p);return [ox+radius*x,oy-radius*y]};
 const geographic=(x,y)=>inverse((x-ox)/radius,(oy-y)/radius);
 const q=Math.min(o.detail?1.75:.57,(o.detail?1180:420)/cw);
 const w=Math.max(2,Math.round(cw*q)),h=Math.max(2,Math.round(ch*q));
 let cache=states.get(canvas);if(!cache){cache={};states.set(canvas,cache)}
 const iceTime=o.iceTime??0;
 const id=[w,h,ox,oy,clon,clat,radius,equal,iceTime].join('/');
 if(cache.discID!==id){
  const buf=cache.disc||document.createElement('canvas');buf.width=w;buf.height=h;
  const g=buf.getContext('2d'),im=g.createImageData(w,h),bytes=im.data,line=new Float32Array(w);
  for(let j=0;j<h;j++){
   let last;
   for(let i=0;i<w;i++){
    const u=((i+.5)*cw/w-ox)/radius,v=(oy-(j+.5)*ch/h)/radius,geo=inverse(u,v);
    if(!geo)continue;
    const z=elevation(...geo),idx=3*Math.min(18000,Math.max(0,Math.round(z+7300))),at=(j*w+i)*4;
    const west=last??z,north=line[i]||z,limb=Math.sqrt(Math.max(0,1-u*u-v*v));
    const diffuse=equal?1:.42+.65*Math.max(0,.88*limb+.29*v-.31*u);
    const slope=Math.max(-27,Math.min(29,(z-.5*west-.5*north)*.021));
    const coast=(z<0)!==(west<0)||(z<0)!==(north<0);
    const contour=Math.floor(z/750)!==Math.floor(west/750);
    for(let c=0;c<3;c++)bytes[at+c]=(lut[idx+c]+slope+(coast?42:contour?9:0))*diffuse+(equal?0:[21,74,105][c]*(1-limb)**4);
    iceTint(bytes,at,geo,z,iceTime);bytes[at+3]=255;last=z;line[i]=z;
   }
  }
  g.putImageData(im,0,0);cache.disc=buf;cache.discID=id;
 }
 ctx.save();ctx.setTransform(canvas.width/cw,0,0,canvas.height/ch,0,0);ctx.clearRect(0,0,cw,ch);
 const f=Math.min(1,Math.max(.001,o.reveal??1));
 const disc=()=>{ctx.beginPath();ctx.arc(ox,oy,radius*f,0,Math.PI*2)};
 disc();ctx.strokeStyle='#9cffee';ctx.lineWidth=1.4;ctx.shadowBlur=14;ctx.shadowColor='#61ceff';ctx.stroke();ctx.shadowBlur=0;ctx.clip();
 ctx.drawImage(cache.disc,0,0,cw,ch);
 if(o.circulation&&f===1)o.circulation(ctx,point,geographic,cw,ch);
 function curve(coords,color,width){
  let prev;ctx.beginPath();
  for(const [a,b] of coords){const xy=point(a,b);
   if(!Number.isFinite(xy[0])){prev=null;continue}
   ctx[prev&&Math.hypot(prev[0]-xy[0],prev[1]-xy[1])<radius*.52?'lineTo':'moveTo'](...xy);prev=xy;
  }
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
 }
 const grid=o.zoom>3?10:30;
 for(let a=-180;a<180;a+=grid)curve(Array.from({length:91},(_,i)=>[a,2*i-90]),'#e9faff36',.65);
 for(let b=-90+grid;b<90;b+=grid)curve(Array.from({length:181},(_,i)=>[2*i-180,b]),'#e9faff36',.65);
 const rivers=drawRivers(ctx,point,cw,ch,radius,o.riverIndex);
 if(o.destination){
  const t=o.destination;ctx.setLineDash([3,5]);
  curve(routeArc(lon,lat,t),'#ffcf82',1.6);ctx.setLineDash([]);
 }
 curve(trail.slice(-600).map(t=>[t.lon??t[0],t.lat??t[1]]),'#ffe1a6',1.6);
 const pins=[];
 for(const m of o.markers||[]){
  const [x,y]=point(m.lon,m.lat);if(!Number.isFinite(x+y)||x<0||y<0||x>cw||y>ch||Math.hypot(x-ox,y-oy)>radius*f)continue;
  pins.push({...m,x,y});ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fillStyle='#a4ffe3';ctx.fill();
 }
 const [x,y]=point(lon,lat);
 const labels=chartLabels(ctx,pins,{cw,ch,ox,oy,rx:radius,ry:radius,reveal:f,focus:[x,y]});
 if(Number.isFinite(x+y)){
  const up=point(lon+.001*Math.sin(heading)/Math.max(.01,Math.cos(lat*rad)),lat+.001*Math.cos(heading));
  ctx.translate(x,y);ctx.rotate(Math.atan2(up[0]-x,y-up[1])||0);ctx.strokeStyle='#ffd591';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ffeac0';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4,5);ctx.lineTo(0,3);ctx.lineTo(-4,5);ctx.fill();
 }
 ctx.restore();canvas.dataset.projection=o.projection;
 return {...coastFrame(lon,lat),point,geographic,pins,labels,rivers,scale:2*radius};
}

export function drawMap(canvas,lon,lat,heading=0,trail=[],options={}){
 if(options.projection&&options.projection!=='hammer')return discMap(canvas,lon,lat,heading,trail,options);
 canvas.dataset.projection='hammer';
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
 const iceTime=options.iceTime??0;
 if(!state.grid||state.grid.width!==sw||state.centre!==central||state.iceTime!==iceTime){state.centre=central;state.iceTime=iceTime;state.grid=atlas(sw,sw/2,central,null,iceTime)}
 g.save();g.setTransform(w/cw,0,0,h/ch,0,0);g.clearRect(0,0,cw,ch);
 const zoom=options.zoom||1;
 // The detailed pass resamples only visible pixels. A 24× zoom never allocates
 // a 24× global atlas. During gestures reuse the coarse texture, then refine.
 if(zoom>1.35&&options.detail){
  const id=[ox,oy,scale,central,cw,ch,iceTime].join('/');
  if(state.tileID!==id){
   const ratio=Math.min(1.55,1152/cw,660/ch);
   state.tile=atlas(Math.max(1,Math.round(cw*ratio)),Math.max(1,Math.round(ch*ratio)),central,{cw,ch,ox,oy,span:scale},iceTime);
   state.tileID=id;
  }
  g.drawImage(state.tile,0,0,cw,ch);
 }else g.drawImage(state.grid,left,top,2*scale,scale);
 const point=(l,p)=>{const [x,y]=project(l,p,central);return [ox+x*scale/(2*root),oy-y*scale/(2*root)]};
 const geographic=(x,y)=>unproject((x-ox)*2*root/scale,(oy-y)*2*root/scale,central);
 if(options.circulation)options.circulation(g,point,geographic,cw,ch);
 if(zoom>1.35&&options.detail){
  const delta=zoom<3?15:zoom<7?10:zoom<14?5:2;
  g.beginPath();
  for(let i=-90+delta;i<90;i+=delta)for(let j=-180;j<180;j+=2){
   const p=point(central+j,i);g[j===-180?'moveTo':'lineTo'](...p);
  }
  for(let j=-180;j<180;j+=delta)for(let i=-90;i<=90;i+=2)g[i===-90?'moveTo':'lineTo'](...point(central+j,i));
  g.strokeStyle='rgba(207,239,236,.22)';g.lineWidth=.8;g.stroke();
 }
 const rivers=drawRivers(g,point,cw,ch,scale,options.riverIndex);
 const pins=[];
 for(const marker of options.markers||[]){
  const [x,y]=point(marker.lon,marker.lat);
  if(x<-15||y<-16||x>cw+15||y>ch+16)continue;
  pins.push({...marker,x,y});
  g.beginPath();g.arc(x,y,marker.active?6:4,0,Math.PI*2);
  g.fillStyle=marker.active?'#fbc67a':'#9cfff4';g.strokeStyle='#041e30';g.lineWidth=1.5;g.fill();g.stroke();
 }
 const labels=chartLabels(g,pins,{cw,ch,ox,oy,rx:scale,ry:scale/2,focus:point(lon,lat)});
 if(options.destination){
  const end=options.destination,[dx,dy]=point(end.lon,end.lat);
  g.save();g.strokeStyle='#ffd087';g.lineWidth=1.6;g.setLineDash([5,5]);g.beginPath();
  let prev=null;
  for(const coords of routeArc(lon,lat,end,80)){
   const k=point(...coords);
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
 return {...state.frame,point,geographic,pins,labels,rivers,scale};
}
