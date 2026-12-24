// Feeding grounds are game habitats on the 15 Ma DEM. They are not fossil
// localities. The fish are family-level visual proxies, not reconstructions.
// Early Miocene teleost assemblage: https://doi.org/10.1080/00288306.1984.10422291
import {wrapLon,elevation} from './ocean.mjs';
import {iceGap} from './ice.mjs';
const core=124, step=4, clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export const maxFish=324;
const riverSlots=168;
// A bounded local food web on the game clock. Water exchange replenishes
// food; grazing, scour and sustained capture reduce future recruitment.
// The count describes the player's neighbourhood, not fish per river km.
export function riverHabitat(s,old,dt){
 const prev=old.habitat;
 const live=prev?.live??old.absent.reduce((n,a)=>n+(a<=0),0);
 const width=clamp(Math.log1p((s.riverWidth??450)/100)/4.6,0,1);
 const volume=clamp((s.bottom-3)/27,0,1);
 const branch=clamp((s.branchDepth||0)/3,0,1);
 const flow=Math.abs(s.riverFlow||0);
 const scour=clamp((flow-1.25)/2,0,1);
 const exchange=clamp(flow/1.2,0,1);
 const supply=clamp(.39+.18*(s.sun??.5)+.22*exchange+.18*branch-.26*scour,.18,1);
 const stock=prev?.food??.65;
 const food=clamp(stock+dt*(.072*(supply-stock)-.023*stock*live/core),0,1);
 const pressure=(prev?.pressure||0)*Math.exp(-dt/24);
 const capacity=Math.round(clamp(21+38*width+28*volume+90*food+18*branch-26*scour-37*pressure,42,riverSlots));
 // Migration into and out of the active water takes several seconds.
 const resident=prev?.resident??Math.min(old.absent.length,riverSlots);
 const next=resident+clamp(capacity-resident,-6*dt,dt*(1+4*food));
 return {capacity,food,pressure,resident:next,live};
}
export const layers=[
 {depth:18,title:'沙丁鱼 · 鲭形鱼',label:'表层'},
 {depth:560,title:'灯笼鱼 · 褶胸鱼',label:'中层'},
 {depth:1610,title:'深海鳕 · 长尾鳕',label:'深层'},
 {depth:4100,title:'长尾鳕 · 深海鳗形鱼',label:'深渊'}
];
export const zone=d=>d<200?0:d<1000?1:d<4000?2:3;
function key(x,y,b){
 const i=Math.round((wrapLon(x)+180)/step),j=Math.round((y+90)/step);
 let h=Math.imul(i+100*j+5003*b+13,0x45d9f3b);
 h=Math.imul(h^(h>>>16),0x45d9f3b);return (h^(h>>>16))>>>0;
}
// Each 4-degree ocean cell may host a large shoal. Use a stable position
// and a smooth radial falloff so ordinary travel and map search agree.
export function shoalCount(s){
 if(s.river)return riverSlots;
 if(!Number.isFinite(s.lat+s.lon)||s.crawling||s.shore>.1)return core;
 const x=step*Math.floor(wrapLon(s.lon)/step)+step/2,y=step*Math.floor(s.lat/step)+step/2;
 const h=key(x,y,zone(s.depth));
 if(h%5>1||Math.abs(y)>64)return core;
 const r=Math.hypot((s.lon-x+540)%360-180,s.lat-y);
 if(r>=1.5)return core;
 const falloff=clamp((1.5-r)/.95,0,1);
 return core+4*Math.round((31+((h>>>9)%20))*falloff*falloff*(3-2*falloff));
}
export function locateForage(s,band){
 const {depth,title}=layers[band],scale=Math.cos(s.lat*Math.PI/180);
 let best=null,min=Infinity;
 for(let y=-62;y<64;y+=step)for(let x=-178;x<180;x+=step){
  const d=Math.hypot(wrapLon(x-s.lon)*Math.max(.2,scale),y-s.lat);
  if(d>=min||d<.09||key(x,y,band)%5>1||iceGap(x,y,s.time)<.2)continue;
  const bottom=-elevation(x,y);
  if(bottom<Math.max(depth+90,125))continue;
  const p={lon:x,lat:y,depth,bottom,band,name:title};
  p.count=shoalCount(p);
  if(p.count>core){best=p;min=d}
 }
 return best;
}
// The initial 124 IDs and all their timers survive entering and leaving
// a patch. New IDs use the same neighbourhood, alarm, contact, and capture
// simulation in ecology.mjs. Allocate only on a population change; never
// mutate an array referenced by an earlier rewind frame.
export function prepareForage(s,old){
 const before=old.absent.length,n=shoalCount(s);
 if(before===n)return old;
 const next={...old};
 for(const name of ['fish','absent','alarm','beat']){
  const v=new Float32Array(n*(name==='fish'?6:1));
  v.set(old[name].subarray(0,v.length));next[name]=v;
 }
 for(let i=before;i<n;i++){
  const slot=(i*37)%core*6,theta=i*2.39996323,r=1.2+1.45*(i%19)/18;
  const a=old.fish;
  next.fish.set([a[slot]+r*Math.cos(theta),a[slot+1]+.72*Math.sin(theta*2.7),
      a[slot+2]+r*Math.sin(theta),.42*Math.cos(theta+.3),.06*Math.sin(theta*2),.43*Math.sin(theta+.3)],6*i);
  next.beat[i]=theta%(Math.PI*2);
  // New river slots enter through schoolStep, not as a full-size clone.
  if(s.river||old.habitat)next.absent[i]=.6+(i*37%151)*.08;
 }
 return next;
}
// Morphology varies by stable identity. The enlarged meshes use the same
// bounded pose as sonar/capture. A conservative enclosing radius leaves the
// forked tail within water even at its maximum stroke and pitch.
export function fishKind(n,s,y=s.eco?.fish?.[6*n+1]||0){const b=zone(s.depth-y),large=n%11===0||n>=core&&n%6===0;return s.river?0:b===0?(large?1:0):b===1?(n%3===0?3:2):b===2?(n%3===0?4:5):(n%4===0?6:5);}
export function fishTraits(f,s,w){
 const n=f.id,b=zone(s.depth-f.y),large=n%11===0||n>=core&&n%6===0;
 const kind=fishKind(n,s,f.y);
 const bounds=[0,200,1000,4000,Infinity],depth=s.depth-f.y;
 const gap=Math.min(depth-bounds[b],bounds[b+1]-depth);
 const grown=[1,2.48,1.19,1.46,2.26,2.57,2.84][kind]*(large&&b>0?1.42:1);
 const zLimit=w.river?w.margin+.44-Math.abs(f.z+1.9*Math.sin((w.travel+f.x)*.092)):w.shore?10.55+f.z:20;
 const safe=Math.min(gap,(s.depth??0)-.11-f.y,f.y-w.low+.34,zLimit,17-f.x,17+f.x,w.river?.44:3);
 const radius=kind===6?1.28:kind===5?1.02:.85;
 f.kind=kind;f.size=Math.min(f.base*grown,Math.max(0,safe)/radius);
 return f;
}
export function installForage(voyage,notice,active,map){
 const get=id=>document.getElementById(id),atlas=get('atlas'),s=voyage.s;
 if(!atlas||get('forageFind'))return;
 const box=document.createElement('section');
 box.style.cssText='margin:12px 0 8px;border-block:1px solid #9fcfc533;padding:10px 0;color:#bde6df';
 box.innerHTML='<div class="routes" style="align-items:center"><select id="forageLayer" aria-label="鱼群水层" style="max-width:100%;font:inherit;font-size:13px;border:1px solid #8dcfc566;border-radius:10px;background:#06232f;color:#e2f6ef;padding:7px">'+layers.map((a,i)=>'<option value="'+i+'">'+a.label+' · '+a.title+'　'+a.depth+' m</option>').join('')+'</select><button id="forageFind">定位大鱼群</button><button id="forageHunt" disabled>前往围猎</button></div><div role="status" id="forageInfo" style="font-size:12px;line-height:1.6;margin-top:6px"></div>';
 const marker=get('nav')||get('map');
 marker.after(box);
 const info=get('forageInfo'),find=get('forageFind'),hunt=get('forageHunt'),select=get('forageLayer');
 let chosen;
 function reset(){
  chosen=null;hunt.disabled=true;
  const live=s.crawling?0:s.eco.absent.reduce((a,x)=>a+(x<=0),0);
  info.textContent='本地 '+live+' 尾 · '+(s.river?'河道':layers[zone(s.depth)].title)+'　/　聚群为模拟，鱼形参考中新世化石记录。';
 }
 select.onchange=()=>{reset();map?.select(null)};
 get('mapBtn')?.addEventListener('click',reset);reset();
 find.onclick=()=>{
  active();chosen=locateForage(s,Number(select.value));hunt.disabled=!chosen;
  if(!chosen){info.textContent='当前水层没有找到合适的聚群点。';return}
  map?.select(chosen);
  const {lon,lat,count,depth}=chosen;
  info.textContent='约 '+count+' 尾　·　'+Math.abs(lat)+'°'+(lat<0?'S':'N')+' '+Math.abs(lon)+'°'+(lon<0?'W':'E')+'　·　'+depth+' m。前往围猎后，联络同伴选择左切、前压或右切。';
 };
 hunt.onclick=()=>{
  active();
  if(!chosen||!voyage.navigate(chosen.lon,chosen.lat)){
   info.textContent='暂时无法前往，请在回溯结束后重新定位。';return;
  }
  const {depth,name}=chosen;
  Object.assign(s,{depth,targetDepth:depth,pressure:1+1025*9.80665*depth/101325,deep:depth>=700,
    pod:true,collect:false,hunt:true,shore:0,kelp:0,vent:clamp((depth-2300)/180,0,1),
    pitch:0,targetPitch:0,breathing:false,breathTimer:0,travelScale:80,sonar:0});
  s.eco=prepareForage(s,{...s.eco,order:null});
  if(get('plan')){get('plan').value='hunt';get('plan').dispatchEvent(new Event('change'))}
  atlas.close();notice(name+' · '+depth+' m　/　侧翼围猎');
 };
}
