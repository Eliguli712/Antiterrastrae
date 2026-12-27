// The chart and steering reference the same generalized centreline.
// Stations parameterise hydraulic sections. Position between chart vertices
// is the WGS84 direct solution at the travelled distance along each arc.
import {reaches} from './river-tracks.mjs';
import {inverse,direct} from './geodesy.mjs';
export const riverKeys=['amazon','yangtze','nile'];
export const riverTracks=reaches.map(({xy})=>Array.from({length:xy.length/2},(_,k)=>[xy[k*2]/1e6,xy[k*2+1]/1e6]));
function interval(list,d){
 let l=0,r=list.length-1;
 while(r-l>1){const m=(l+r)>>1;if(list[m]>d)r=m;else l=m}
 return l
}
const cache=[];
export function waterway(i){
 if(cache[i])return cache[i];
 const track=riverTracks[i],total=[0],courses=[];
 for(let k=0;k<track.length-1;k++){
  const arc=inverse(...track[k],...track[k+1]);
  total.push(total[k]+arc.metres);courses.push(arc);
 }
 const stops=reaches[i].stations.map(n=>total[n]);
 function locate(d){
  const j=interval(total,d),arc=courses[j],u=d-total[j];
  const p=direct(...track[j],arc.bearing,u);
  // Blend tangents at bends only for steering and the normal offsets.
  // The point on the thalweg stays exactly on the original polyline.
  const course=j!==0&&u<arc.metres/2?courses[j-1].endBearing:
   j<courses.length-1&&u>=arc.metres/2?courses[j+1].bearing:p.bearing;
  const delta=course-p.bearing,t=Math.min(1,Math.min(u,arc.metres-u)/Math.min(170,arc.metres/2));
  p.bearing+=.5*(1-t*t*(3-2*t))*Math.atan2(Math.sin(delta),Math.cos(delta));
  const k=interval(stops,d);
  p.t=k+(d-stops[k])/(stops[k+1]-stops[k]);
  return p
 }
 return cache[i]={length:total.at(-1),total,stops,locate};
}
// Retain both edge coordinates for picking, so even the space between
// vertices on a high-zoom projection can start a river journey.
export function drawRivers(ctx,point,w,h,scale,active){
 const segments=[];
 ctx.save();ctx.lineCap=ctx.lineJoin='round';
 for(let i=0;i<riverTracks.length;i++){
  let prev=null;
  ctx.beginPath();
  for(const [j,coord] of riverTracks[i].entries()){
   const [x,y]=point(...coord);
   if(!Number.isFinite(x+y)){prev=null;continue}
   if(prev&&Math.hypot(x-prev.x,y-prev.y)<scale*.25){
    ctx.lineTo(x,y);
    if(Math.min(prev.x,x)<w+6&&Math.max(prev.x,x)>-6&&Math.min(prev.y,y)<h+6&&Math.max(prev.y,y)>-6)
     segments.push({x,y,x0:prev.x,y0:prev.y,i,j});
   }else ctx.moveTo(x,y);
   prev={x,y};
  }
  const focus=i===active,weight=Math.min(3.8,1.35+scale*.00055)+(focus?.85:0);
  ctx.lineWidth=weight+2.3;ctx.strokeStyle='rgba(5,40,53,.84)';ctx.stroke();
  ctx.lineWidth=weight;ctx.strokeStyle=focus?'#f9d07d':'#56e8fa';ctx.stroke();
  ctx.lineWidth=.62;ctx.strokeStyle='#ecffff';ctx.stroke();
 }
 ctx.restore();return segments
}
export function pickRiver(segments,x,y,tolerance=7){
 let best=tolerance,selected;
 for(const p of segments){
  const u=p.x-p.x0,v=p.y-p.y0;
  const f=Math.max(0,Math.min(1,((x-p.x0)*u+(y-p.y0)*v)/(u*u+v*v||1)));
  const gap=Math.hypot(x-(p.x0+u*f),y-(p.y0+v*f));
  if(gap>=best)continue;
  best=gap;selected={...p,f};
 }
 if(!selected)return null;
 const {i,j,f}=selected,way=waterway(i),d=way.total[j-1]*(1-f)+way.total[j]*f;
 const {lon,lat}=way.locate(d);
 return {zone:riverKeys[i],lon,lat,riverMetres:d}
}
