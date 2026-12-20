// The clicked ray supplies the sample, not an assumed hit. The bathymetric
// envelope follows the voyage's 15 Ma grid. It is not the relief shader or
// a measured sediment map. Acoustic distances stay in local, unscaled metres.
import {elevation} from './ocean.mjs';
import {waterProfile} from './vent-field.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rad=Math.PI/180;
const mix=(a,b,u)=>({x:a.x+u*(b.x-a.x),y:a.y+u*(b.y-a.y),z:a.z+u*(b.z-a.z)});
const diff=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
function chart(s,terrain){
 const c=Math.cos(s.heading),sn=Math.sin(s.heading);
 const dx=111195*Math.max(.02,Math.cos(s.lat*rad));
 const datum=s.river?0:terrain(s.lon,s.lat);
 return (x,z)=>{
  if(s.river)return s.bottom;
  const lon=s.lon+(x*sn+z*c)/dx,lat=clamp(s.lat+(x*c-z*sn)/111195,-90,90);
  return s.bottom+datum-terrain(lon,lat);
 };
}
function bottomMaterial(s,bed,p,depth){
 const slope=Math.hypot(bed(p.x+50,p.z)-bed(p.x-50,p.z),bed(p.x,p.z+50)-bed(p.x,p.z-50))/100;
 const sediment=waterProfile({...s,depth,bottom:depth}).silt;
 // Gameplay impedance presets in Pa s/m. Composition is inferred, never surveyed.
 if(slope>.075||depth>2300&&s.vent>.65)return ['岩脊',7.7e6];
 if(s.river||sediment>.72)return ['粉砂',2.15e6];
 if(depth<230||Math.abs(s.flow||0)>.91)return ['砂砾',3.65e6];
 return ['软泥',1.93e6];
}
// Intersect a wet-to-dry segment with the chart and the free surface.
// A high camera may look down through the interface before entering the water.
function clip(a,b,surface,bed){
 const clearance=p=>Math.min(surface-p.y,bed(p.x,p.z)-surface+p.y);
 let wet=false,prev=0;
 for(let i=0;i<=24;i++){
  const u=i/24,p=mix(a,b,u);
  if(clearance(p)>=0){wet=true;prev=u;continue}
  if(!wet)continue;
  let lo=prev,hi=u;
  for(let j=0;j<15;j++){
   const h=(lo+hi)*.5;if(clearance(mix(a,b,h))>=0)lo=h;else hi=h;
  }
  return {p:mix(a,b,lo),kind:p.y>surface?'surface':'bed'};
 }
 return wet?{p:b,kind:'water'}:null;
}
export function sampleEcho(s,scene,x,y,terrain=elevation){
 const surface=s.depth+.16,from=scene.emitter();
 if(s.crawling||from.y>surface||s.airHeight>.1)return null;
 const bed=chart(s,terrain),eye=scene.screenPoint(x,y,0);
 const reach=clamp(2.75*(s.bottom-s.depth)+12,25,350);
 const aim=clip(eye,scene.screenPoint(x,y,reach),surface,bed);
 if(!aim)return null;
 // The probed location comes from the camera, but sound originates in the
 // melon. A nearer obstruction along that second path takes precedence.
 const path=clip(from,aim.p,surface,bed);
 if(!path)return null;
 const {p}=path,kind=path.kind==='water'?aim.kind:path.kind;
 const range=diff(from,p);if(!Number.isFinite(range)||range<.04)return null;
 const dx=(p.x-from.x)/range,dy=(p.y-from.y)/range,dz=(p.z-from.z)/range;
 const bearing=Math.hypot(dx,dz)<1e-5?null:((s.heading+Math.atan2(dz,dx))/rad+720)%360;
 const bottom=Math.max(0,bed(p.x,p.z)),depth=clamp(surface-p.y,0,bottom);
 const [material,impedance]=bottomMaterial(s,bed,p,bottom);
 // Integrate slowness over eight water layers. Keep the in-game temperature
 // anomaly at the source and taper it away from that depth.
 const anomaly=(s.envTemp??waterProfile(s).temperature)-waterProfile({...s,envTemp:undefined}).temperature;
 let inverse=0,silt=0;
 for(let i=0;i<8;i++){
  const q=mix(from,p,(i+.5)/8),h=surface-q.y;
  const local={...s,depth:h,bottom:bed(q.x,q.z),envTemp:undefined};
  local.envTemp=waterProfile(local).temperature+anomaly*Math.exp(-Math.abs(h-s.depth)/35);
  const layer=waterProfile(local);inverse+=.125/layer.speed;silt+=.125*layer.silt;
 }
 const speed=1/inverse,delay=2*range*inverse;
 const end=waterProfile({...s,depth,bottom,envTemp:undefined}),Z=end.speed*end.density;
 const contrast=kind==='water'?.012+.085*silt+.035*Math.min(1,Math.abs(end.gradient)):
  kind==='surface'?(415-Z)/(415+Z):(impedance-Z)/(impedance+Z);
 const lens=s.lensField,absorb=lens?.active&&
   dx*(lens.x-from.x)+dy*(lens.y-from.y)+dz*(lens.z-from.z)>0?lens.absorb||0:0;
 const gain=contrast*(.55+.45*Math.abs(dy))*Math.exp(-range*(.00036+.00052*silt))*(1-absorb)/(1+range/114);
 const db=20*Math.log10(Math.max(1e-6,Math.abs(gain)));
 return {p,kind,material,bottom,depth,bearing,db,range,speed,delay,gain,dx,dy,dz};
}

const css=`
#sense[aria-pressed=true]{color:#072a32;border-color:#bcffee;background:#baf7e6;box-shadow:0 0 22px #76ece64d}
#echo-card,#echo-landing{position:fixed;z-index:16;pointer-events:none;user-select:none}
#echo-card[hidden],#echo-landing[hidden],.relic-view :is(#echo-card,#echo-landing){display:none}
#echo-card{--ink:#b0efdf;width:min(228px,calc(100vw - 24px));padding:12px 14px;color:#effffc;
 background:linear-gradient(128deg,#092f3bef,#031e30ee);border:1px solid #9ed8d34f;border-radius:11px;
 box-shadow:0 5px 22px #00162541;backdrop-filter:blur(12px);font:12px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
 font-variant-numeric:tabular-nums;letter-spacing:.015em}
#echo-card>div{display:flex;justify-content:space-between;align-items:baseline;gap:6px;white-space:nowrap}
#echo-card .echo-head{color:var(--ink);font-weight:500;letter-spacing:.06em}
#echo-card .echo-head span:first-child::before{content:"";display:inline-block;background:var(--ink);width:5px;height:5px;margin:0 7px 2px 0;border-radius:50%;box-shadow:0 0 7px #99efd5}
#echo-card .echo-major{margin:3px 0 6px;border-bottom:1px solid #ace1e52e;padding-bottom:5px}
#echo-card strong{font:500 22px/1.4 ui-monospace,Menlo,monospace;letter-spacing:-.04em}
#echo-card .echo-major span{font:500 14px ui-monospace,Menlo,monospace}
#echo-card .echo-data{line-height:1.68;color:#d9efef;font-size:11.5px}
#echo-card .echo-data span:first-child{color:#a7c7cb}
#echo-landing{width:14px;height:14px;transform:translate(-50%,-50%);border-radius:50%;border:1px solid #d3fff4;box-shadow:0 0 7px #043149,0 0 17px #65ffe4}
#echo-landing b,#echo-landing i{position:absolute;inset:0;border-radius:50%;border:1px solid #abffec}
#echo-landing b{inset:4px;background:white}
#echo-landing i{animation:echo-ripple 1.6s cubic-bezier(.12,.52,.47,.94) both}
#echo-landing i+i{animation-duration:1.3s;animation-delay:.30s}
@keyframes echo-ripple{0%{transform:scale(.89);opacity:0}12%{opacity:.94}100%{transform:scale(6);opacity:0;border-width:.18px}}
@media(max-width:680px),(max-height:530px){
 #echo-card{width:min(186px,calc(100vw - 20px));padding:8px 10px;font-size:10.5px}
 #echo-card .echo-data{font-size:10.5px;line-height:1.45}
 #echo-card .echo-major{margin:2px 0 4px;padding-bottom:3px}
 #echo-card strong{font-size:18px}#echo-card .echo-major span{font-size:12px}
}
@media(prefers-reduced-motion:reduce){#echo-landing i{animation:none;transform:scale(2);opacity:.45}#echo-landing i+i{display:none}}
`;
export function echoCard(){
 const style=document.createElement('style');style.textContent=css;document.head.append(style);
 const card=document.createElement('div'),mark=document.createElement('div');
 card.id='echo-card';card.setAttribute('role','status');card.setAttribute('aria-atomic','true');
 mark.id='echo-landing';mark.setAttribute('aria-hidden','true');
 card.hidden=mark.hidden=true;document.getElementById('hud').append(card,mark);
 let timeout;
 function clear(){clearTimeout(timeout);card.hidden=mark.hidden=true}
 function show(d,x,y){
  clear();
  const bearing=d.bearing==null?'垂直':String(Math.round(d.bearing)%360).padStart(3,'0')+'° '+['N','NE','E','SE','S','SW','W','NW'][Math.round(d.bearing/45)%8];
  const label={surface:'海面反射',water:'水体散射',bed:'估算底床'}[d.kind];
  const line=(cls,a,b)=>'<div class="'+cls+'"><span>'+a+'</span><span>'+b+'</span></div>';
  card.dataset.kind=d.kind;
  card.innerHTML=line('echo-head','定向回波',label)+
   '<div class="echo-major"><strong>'+d.range.toFixed(1)+' m</strong><span aria-label="方位">'+bearing+'</span></div>'+
   line('echo-data','往返时间',(d.delay*1000).toFixed(1)+' ms')+
   line('echo-data','相对回波强度',d.db.toFixed(1)+' dB')+
   line('echo-data','模拟底质',d.material+' · 底深 '+Math.round(d.bottom)+' m');
  mark.style.left=x+'px';mark.style.top=y+'px';
  mark.innerHTML='<b></b><i></i><i></i>';card.hidden=mark.hidden=false;
  // Keep the marker, game controls and the spectrum legible even on phones.
  const w=card.offsetWidth,h=card.offsetHeight;
  const blocks=Array.from(document.querySelectorAll('.verbs,#telemetry,#touch,#relic,#acoustics,.foot,#memory,header'))
   .map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
  const options=[[x+42,y-h*.5],[x-w-42,y-h*.5],[x-w*.5,y+34],[x-w*.5,y-h-34],
   [innerWidth-w-90,innerHeight-h-98],[innerWidth*.5-w*.5,innerHeight*.68-h*.5],[10,innerHeight-h-105]];
  let best=Infinity;
  for(let [a,b] of options){
   a=clamp(a,10,innerWidth-w-10);b=clamp(b,10,innerHeight-h-10);
   const overlap=r=>Math.max(0,Math.min(a+w,r.right)-Math.max(a,r.left))*Math.max(0,Math.min(b+h,r.bottom)-Math.max(b,r.top));
   const centre=overlap({left:.22*innerWidth,top:.36*innerHeight,right:.67*innerWidth,bottom:.65*innerHeight});
   const penalty=.007*centre+blocks.reduce((sum,r)=>sum+overlap(r),0)+8*overlap({left:x-17,top:y-17,right:x+17,bottom:y+17})+.1*Math.hypot(x-a-w/2,y-b-h/2);
   if(penalty<best){best=penalty;card.style.left=Math.round(a)+'px';card.style.top=Math.round(b)+'px'}
  }
  timeout=setTimeout(clear,5600);
 }
 window.addEventListener('resize',clear);
 return {show,clear};
}
