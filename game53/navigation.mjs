import {pickRiver,riverKeys} from './river-geometry.mjs';
import {reefSites,reefFloor} from './reef-sites.mjs';
import {chartClimate,chartPlaces} from './ocean-chart.mjs';
import {iceAt} from './ice.mjs';
import {describe} from './pod.mjs';
import {places,drawMap,elevation,distanceKm} from './map.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const coord=(x,y,digits=2)=>Math.abs(y).toFixed(digits)+'°'+(y<0?' S':' N')+' · '+Math.abs(x).toFixed(digits)+'°'+(x<0?' W':' E');
const routesText={
 zh:['原速','快速巡航','逆流','顺流','航程','点击青色河道可进入该河段。','大堡礁 · 戴维斯礁','赤道近海 · 富瓦穆拉礁','距河口','岸边冲滩'],
 en:['Real time','Chart speed','Upstream','Downstream','Track','Select a cyan channel to enter that reach.','Great Barrier Reef · Davies','Fuvahmulah Reef','From mouth','Strand'],
 de:['Echtzeit','Zeitraffer','Flussauf','Flussab','Strecke','Türkise Flussläufe führen zum gewählten Abschnitt.','Great Barrier Reef · Davies','Fuvahmulah-Riff','Ab Mündung','Stranden'],
 el:['Πραγματικός χρόνος','Επιτάχυνση','Ανάντη','Κατάντη','Διαδρομή','Επιλέξτε ένα κυανό τμήμα για είσοδο.','Μεγάλος Κοραλλιογενής Ύφαλος · Davies','Ύφαλος Fuvahmulah','Από εκβολές','Προσάραξη'],
 nomoi:['Tempus','Cursus','Contra','Secundum','Iter','Elige il flumen.','Great Barrier Reef · Davies','Fuvahmulah','Ab ostio','Ad litus']
};
const words=()=>routesText[document.getElementById('language')?.value]||routesText.zh;

const lengthText=n=>n<1?Math.round(n*1000)+' m':Math.round(n).toLocaleString()+' km';
export function installMap(voyage,open,notice,ping){
 const get=id=>document.getElementById(id),map=get('map'),atlas=get('atlas'),s=voyage.s;
 if(!map||map.dataset.bound)return;
 map.dataset.bound='true';
 const controls=document.createElement('div'),actions=document.createElement('div'),nearby=document.createElement('div');
 controls.className=actions.className=nearby.className='routes';
 controls.style.cssText='align-items:center;margin:8px 0;gap:7px';nearby.style.cssText='margin-top:9px';
 actions.style.cssText='margin:9px 0;align-items:center';
 controls.innerHTML='<button id="mapMinus" aria-label="缩小">−</button><input id="mapScale" type="range" min="1" max="24" step=".05" value="1" aria-label="地图比例" style="width:min(23vw,190px);accent-color:#92e1db"><button id="mapPlus" aria-label="放大">＋</button><output id="mapRatio" style="font:12px monospace;min-width:50px"></output><button id="mapHere">回到当前位置</button><button id="mapWorld">全球</button>';
 actions.innerHTML='<button id="mapGo" disabled>立即抵达</button><button id="mapCourse" disabled>按航向游动</button><button id="mapBack" hidden>撤销航向</button><button id="mapShore">潮间带 · 岸爬</button>';
 nearby.innerHTML='<button id="mapPod">跟随同伴</button><button id="mapGem">协作找晶体</button>';
 const pace=document.createElement('button'),direction=document.createElement('button'),strand=document.createElement('button');
 pace.id='mapPace';direction.id='mapFlow';strand.id='mapStrand';
 actions.append(pace,direction,strand);
 pace.onclick=()=>{if(voyage.setPace(s.travelScale===1?3600:1))draw()};
 direction.onclick=()=>{if(s.river&&!s.rewind){s.riverDirection*=-1;draw()}};
 strand.onclick=()=>{
  if(!s.rewind&&voyage.travel('strand')){atlas.close();notice('Space  ▸  '+words()[9]+' · S ↓');ping()}
 };
 const projection=document.createElement('select');projection.id='projection';projection.setAttribute('aria-label','海图投影');
 projection.innerHTML='<option value="globe">球面 · 随当前位置</option><option value="pacific">太平洋 · 等面积展开</option><option value="hammer">海洋中心 · Hammer 等面积</option>';
 controls.prepend(projection);
 map.before(controls);get('nav').after(actions);const routes=atlas.querySelector('[data-zone]')?.parentElement;
 (routes||actions).after(nearby);
 map.style.touchAction='none';map.style.cursor='crosshair';map.tabIndex=0;
 get('nav').setAttribute('role','status');
 const v={projection:'globe',zoom:1,x:0,y:0,detail:true,markers:places},pointers=new Map();
 let frame,selected=null,drag=null,pinch=0,refine,raf=0;
 const climate=chartClimate(controls,map,s,draw);
 const size=()=>[map.clientWidth,map.clientHeight];
 // Follow the selected, still-present individual. Never silently substitute
 // the first whale when the pod changed size while the player was travelling.
 function companion(){
  const pod=s.eco?.pod||[];
  if(pod[s.targetMember])return s.targetMember;
  let id=-1,range=Infinity;
  for(const [i,p] of pod.entries()){
   const d=Math.hypot(p.x,p.y,p.z);
   if(d<range){range=d;id=i}
  }
  return id;
 }
 const show=t=>get('nav').textContent=t;
 const dist=p=>lengthText(distanceKm(s.lon,s.lat,p.lon,p.lat));
 const message=p=>p.name+' · '+coord(p.lon,p.lat)+' · 距离 '+dist(p)+(riverKeys.includes(p.zone)?' · '+words()[8]+' '+lengthText((p.riverMetres||0)/1000):' · 水深 '+Math.round(reefFloor(p.lon,p.lat,-elevation(p.lon,p.lat)))+' m');
 function draw(){
  if(!atlas.open)return;
  const [w,h]=size(),scale=Math.min(w/2,h)*.96*v.zoom;
  v.x=clamp(v.x,-scale+.14*w,scale-.14*w);v.y=clamp(v.y,-scale*.5+.14*h,scale*.5-.14*h);
  v.destination=selected||s.course;v.iceTime=s.time+(s.epochShift||0)*12;
  const copy=words();
  pace.disabled=!!(s.circuit||s.encounter||s.beachRun||s.crawling||s.rewind);
  pace.textContent=(s.travelScale===1?copy[0]:copy[1])+'  '+s.travelScale+'×';
  pace.setAttribute('aria-pressed',String(s.travelScale!==1));
  direction.hidden=!s.river;direction.disabled=s.rewind;
  direction.textContent=(s.riverDirection===1?'→  '+copy[2]:'←  '+copy[3]);
  strand.hidden=!s.river;strand.disabled=s.rewind;strand.textContent=copy[9];
  v.riverIndex=s.river?s.riverIndex:-1;
  v.markers=chartPlaces(places).map(p=>reefSites[p.zone]?{...p,name:copy[p.zone==='davies'?6:7]}:p);
  v.circulation=v.detail?climate(selected):null;
  frame=drawMap(map,s.lon,s.lat,s.heading,s.trail,v);
  get('location').textContent=coord(s.lon,s.lat,8)+'　·　'+(s.crawling?'潮间带 '+s.landTravelM.toFixed(1)+' m':'海底 '+Math.round(s.bottom)+' m')+'　·　邻域海洋 '+Math.round(100*frame.waterFraction)+'% · '+iceAt(s.lon,s.lat,s.time).label;
  get('location').textContent+=' · WGS84  '+copy[4]+' '+s.distance.toFixed(2)+' m'+(s.river?' · '+copy[8]+' '+s.riverMetres.toFixed(2)+' m':'');
  if(s.encounter)get('location').textContent+='  ·  '+(s.age/1e6).toFixed(2)+' Ma / DEM 15 Ma';
  get('mapRatio').textContent=v.zoom.toFixed(1)+'×';get('mapScale').value=v.zoom;
  get('mapBack').hidden=!s.course;
 }
 function refresh(){
  v.detail=false;clearTimeout(refine);
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw()});
  refine=setTimeout(()=>{v.detail=true;draw()},160);
 }
 function scaleTo(r,x=map.clientWidth/2,y=map.clientHeight/2){
  const next=clamp(r,1,24),k=next/v.zoom,[w,h]=size();
  v.x+=(x-w/2-v.x)*(1-k);v.y+=(y-h/2-v.y)*(1-k);v.zoom=next;
  if(next<=1.001)v.x=v.y=0;refresh();
 }
 const iceNotice='冰盖封航 · 请选择蓝白冰缘外的开阔水面，或等待冰退。';
 function select(point){
  if(point&&iceAt(point.lon,point.lat,s.time).blocked){
   select(null);show(iceNotice);return;
  }
  selected=point;
  get('mapGo').disabled=!point||s.rewind;
  get('mapCourse').disabled=!point||s.rewind||s.crawling||s.river||['nile','amazon','yangtze'].includes(point.zone);
  if(point)show(message(point));draw();
 }
 function pick(x,y){
  if(!frame)return;
  const node=frame.pins.map(p=>({...p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0];
  if(node&&node.d<13){select(node);return}
  const river=pickRiver(frame.rivers,x,y);
  if(river){select({...river,name:v.markers.find(p=>p.zone===river.zone).name});return}
  const geo=frame.geographic(x,y);
  if(geo&&iceAt(geo[0],geo[1],s.time).blocked){select(null);show(iceNotice);return}
  if(!geo||reefFloor(...geo,-elevation(...geo))<2){select(null);show('此处是陆地、浅滩或图外区域。请选择海水或使用岸爬。');return}
  select({name:'海上目标',lon:geo[0],lat:geo[1]});
 }
 function go(){
  if(!selected||s.rewind)return;
  let ok;
  if([...riverKeys,'vent','sea'].includes(selected.zone)||reefSites[selected.zone])ok=voyage.travel(selected.zone,selected.riverMetres);
  else{
   ok=voyage.navigate(selected.lon,selected.lat);
   if(ok&&selected.zone==='kelp'){s.shelf=true;s.depth=8;s.pod=true;s.travelScale=s.pace}
  }
  if(!ok){show(iceAt(selected.lon,selected.lat,s.time).blocked?iceNotice:'此处无法进入，回溯结束后请重新选择海水。');return}
  atlas.close();notice('抵达 · '+selected.name);ping();
 }
 let unfold=0;
 function centre(){
  v.x=v.y=0;v.centerLon=s.lon;v.centerLat=s.lat;v.reveal=1;cancelAnimationFrame(unfold);
 }
 projection.onchange=()=>{
  v.projection=projection.value;v.zoom=1;centre();v.detail=true;
  map.setAttribute('aria-label',projection.selectedOptions[0].textContent);
  if(v.projection!=='pacific'||matchMedia('(prefers-reduced-motion: reduce)').matches){draw();return}
  const start=performance.now();
  function expand(now){if(!atlas.open)return;v.reveal=1-(1-Math.min(1,(now-start)/840))**3;draw();if(v.reveal<1)unfold=requestAnimationFrame(expand)}
  unfold=requestAnimationFrame(expand);
 };
 get('mapBtn').onclick=()=>{
  if(v.projection==='globe')centre();
  map.setAttribute('aria-label',projection.selectedOptions[0].textContent);
  open('atlas');if(s.encounter&&get('mapCurrents').getAttribute('aria-pressed')==='false')get('mapCurrents').click();v.detail=true;draw();select(null);
  show(s.course?'航线剩余直线距离 '+dist(s.course)+'。左右转向可取消。':'拖动平移，滚轮或双指缩放。选中海水或圆点后选择迁移方式。虚线表示目标方向，躲开蓝白冰盖，遇浅水或冰缘会停止引导。'+' '+words()[5]);
  const id=companion(),p=s.eco?.pod?.[id],g=s.eco?.crystal;
  get('mapPod').disabled=s.rewind||!p;
  get('mapPod').textContent=(s.follow?'停止跟随':'跟随同伴')+(p?' · '+describe(s,id).name+' · '+Math.hypot(p.x,p.y,p.z).toFixed(1)+' m':'');
  get('mapGem').textContent=(s.collect?'停止收集':'协作找晶体')+(g?' · '+Math.hypot(g.x,g.y,g.z).toFixed(1)+' m':'');
  get('mapShore').textContent=s.crawling?'返回外海':'潮间带 · 岸爬';
 };
 get('mapGo').onclick=go;
 get('mapCourse').onclick=()=>{
  if(selected&&voyage.route(selected.lon,selected.lat)){atlas.close();notice('朝目标游动 · '+dist(selected));ping()}
  else show(selected&&iceAt(selected.lon,selected.lat,s.time).blocked?iceNotice:'请在开阔海域选择海上目标。');
 };
 get('mapBack').onclick=()=>{s.course=null;s.routeStatus='';select(null);show('已撤销航向。')};
 get('mapShore').onclick=()=>{
  if(!(s.crawling?voyage.returnToWater():voyage.travel('shore'))){show(s.iceBlockedUntil>s.time?iceNotice:'暂时无法找到海陆交界，请先返回外海。');return}
  atlas.close();notice(s.crawling?'沿岸爬行 · W 前进，S 滑回水中，A / D 转向':'已回到水中');ping();
 };
 get('mapPod').onclick=()=>{
  if(s.rewind)return;
  const id=companion();
  if(id<0){show('附近没有可跟随的同伴。');return}
  s.follow=!s.follow;s.pod=true;s.targetMember=s.follow?id:-1;
  atlas.close();notice(s.follow?'跟随同伴':'停止跟随');
 };
 get('mapGem').onclick=()=>{
  if(s.rewind)return;
  s.collect=!s.collect;
  if(s.collect){s.hunt=false;s.pod=true}
  atlas.close();notice(s.collect?'鲸群开始寻找回声晶体':'已停止收集');
 };
 get('mapPlus').onclick=()=>scaleTo(v.zoom*1.5);get('mapMinus').onclick=()=>scaleTo(v.zoom/1.5);
 get('mapScale').oninput=e=>scaleTo(+e.target.value);
 get('mapWorld').onclick=()=>{centre();scaleTo(1)};
 get('mapHere').onclick=()=>{
  if(v.projection==='globe'){centre();refresh();return}
  draw();const [x,y]=frame.point(s.lon,s.lat);v.x+=map.clientWidth*.5-x;v.y+=map.clientHeight*.5-y;refresh();
 };
 map.onwheel=e=>{e.preventDefault();const b=map.getBoundingClientRect();scaleTo(v.zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?17:1),-300,300)*.0023),e.clientX-b.left,e.clientY-b.top)};
 map.onkeydown=e=>{
  const motion={ArrowLeft:[42,0],ArrowRight:[-42,0],ArrowUp:[0,42],ArrowDown:[0,-42]}[e.key];
  if(motion){v.x+=motion[0];v.y+=motion[1];refresh()}
  else if(['+','='].includes(e.key))scaleTo(v.zoom*1.32);
  else if(e.key==='-')scaleTo(v.zoom/1.32);
  else if(e.key==='Enter')pick(map.clientWidth/2,map.clientHeight/2);
  else return;
  e.preventDefault();
 };
 function position(e){const b=map.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
 map.onpointerdown=e=>{
  map.setPointerCapture(e.pointerId);const [x,y]=position(e);pointers.set(e.pointerId,[x,y]);
  if(pointers.size===1)drag={x,y,ox:v.x,oy:v.y,lon:v.centerLon,lat:v.centerLat,moved:false};
  if(pointers.size>1){if(drag)drag.moved=true;const [a,b]=pointers.values();pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}
 };
 map.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const [x,y]=position(e);pointers.set(e.pointerId,[x,y]);
  if(pointers.size>1){
   const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
   if(pinch>1)scaleTo(v.zoom*d/pinch,(a[0]+b[0])*.5,(a[1]+b[1])*.5);pinch=d;return;
  }
  if(drag&&(drag.moved||Math.hypot(x-drag.x,y-drag.y)>4)){
   drag.moved=true;
   if(v.projection==='globe'&&drag.lon!=null){
    const k=115/(Math.min(...size())*v.zoom);v.centerLon=drag.lon-(x-drag.x)*k;v.centerLat=clamp(drag.lat+(y-drag.y)*k,-89.9,89.9);
   }else{v.x=drag.ox+x-drag.x;v.y=drag.oy+y-drag.y;}map.style.cursor='grabbing';refresh();
  }
 };
 map.onpointerup=map.onpointercancel=e=>{
  if(!pointers.has(e.pointerId))return;
  if(pointers.size===1&&drag&&!drag.moved&&e.type==='pointerup')pick(...position(e));
  pointers.delete(e.pointerId);map.style.cursor='crosshair';drag=null;pinch=0;
  if(pointers.size===1){const [[x,y]]=pointers.values();drag={x,y,ox:v.x,oy:v.y,moved:true}}
 };
 atlas.addEventListener('close',()=>{
  pointers.clear();drag=null;pinch=0;clearTimeout(refine);
  cancelAnimationFrame(raf);raf=0;cancelAnimationFrame(unfold);v.reveal=1;
  map.style.cursor='crosshair';
  if(!atlas.open)get('mapBtn').blur();
 });
 window.addEventListener('resize',()=>{if(atlas.open)refresh()});
 return {draw,scaleTo,select,go};
}
