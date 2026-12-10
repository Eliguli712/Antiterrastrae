import {locatePoint,projectPoint,heightAt,wrapLongitude} from './paleomap-renderer.mjs';
import {marineAt} from './paleomap-modern-water.mjs';
import {createMarineRouteSolver} from './paleomap-marine-routes.mjs';
import {oceanFlow,productivityPotential} from './paleomap-circulation.mjs';
import {nearshoreRisk,solveCoastalRoute} from './paleomap-coastal-route.mjs';
import {pressureAtDepth} from './paleomap-pressure.mjs';

const copy={
 zh:['浅滩风险与古生态适宜度','颜色图层','关闭','浅水与潮落风险','古生态适宜度','现生类比生态型','近海型','远洋型','潮落情景（米）','通过所需最小水深（米）','设起点','设终点','清除路线','点选地图上的起点','点选地图上的终点','源水深已就绪后才能计算。','未找到满足当前水深条件的连通路径。','选择物种及与海相化石记录重叠的年代。','同龄海相锚点','高','中','低','低潮后可通行水深','声学与搁浅风险指数','相对适宜度','营养能量代理','珊瑚礁、潮流与搁浅的实际风险需本地测绘和观测。此处潮落为设置值，声学项用浅缓地形估计。','适宜度是受现生生态型先验约束的情景评分。水深、地形与海相化石提供约束，洋流和初级生产力为模型代理。','路线长度','最浅低潮水深','路径情景平均风险','路线网格','低风险','高风险','探测点','动物可通行宽度和潮位变化无法从 0.1°–0.5° 地形直接解析。','营养传递比例（情景）','年代/物种关联','点选浅水地图以读取水深与风险。'],
 en:['Nearshore shoals and paleo-habitat suitability','Colour layer','Off','Shoals and ebb-tide risk','Paleo-habitat suitability','Modern analogue ecotype','Inshore','Pelagic','Ebb scenario (m)','Minimum passable depth (m)','Set start','Set destination','Clear route','Pick a start point on the map','Pick a destination on the map','Load the bathymetry before running a scenario.','No connected path meets the selected clearance.','Choose a taxon and an age that overlaps a marine fossil record.','Age-matched marine anchors','High','Medium','Low','Water depth after ebb','Acoustic and stranding risk index','Relative suitability','Trophic energy proxy','Local surveys and observations are required for real-world assessment. Ebb is a chosen scenario, and acoustic hazard uses shallow, gently sloping bathymetry.','An ecotype-conditioned scenario score. Bathymetry and marine fossil anchors constrain it. Currents and productivity are proxies.','Route length','Minimum low-tide depth','Mean scenario risk','Routing grid','Lower risk','Higher risk','Map probe','Channel width and changing tides are below the resolution of the 0.1°–0.5° elevation grids.','Trophic transfer fraction (scenario)','Age / taxon association','Click the shallow-water map to inspect depth and risk.'],
 de:['Untiefen und Paläohabitat-Eignung','Farblayer','Aus','Untiefen und Ebberisiko','Paläohabitat-Eignung','Heutiger Analog-Ökotyp','Küstennah','Pelagisch','Ebbeszenario (m)','Minimal erforderliche Wassertiefe (m)','Start setzen','Ziel setzen','Route löschen','Startpunkt auf der Karte wählen','Zielpunkt auf der Karte wählen','Bathymetrie laden, um das Szenario zu berechnen.','Kein verbundener Weg hält die notwendige Tiefe ein.','Taxon und Alter mit marinem Fossilfund auswählen.','Zeitgleiche marine Fundorte','Hoch','Mittel','Niedrig','Wassertiefe nach Ebbe','Akustischer Risiko- und Strandungsindex','Relative Eignung','Trophischer Energie-Proxy','Reale Risiken benötigen örtliche Messungen. Ebbe und akustisches Risiko sind Szenarioannahmen.','Szenario mit Ökotyp, Bathymetrie, Fossilfundorten und Proxys für Strömung und Produktivität.','Routenlänge','Geringste Wassertiefe nach Ebbe','Mittleres Szenariorisiko','Routengitter','Geringeres Risiko','Höheres Risiko','Kartenpunkt','Kanalbreite und Gezeiten sind im Reliefgitter von 0,1°–0,5° nicht aufgelöst.','Trophische Transferrate (Szenario)','Alter / Taxon','Karte anklicken, um Tiefe und Risiko zu sehen.'],
 el:['Ἀβαθῆ ὕδατα καὶ καταλληλότητα παλαιοενδιαιτήματος','Χρωματικὴ στρώση','Ἀνενεργό','Ἀβαθῆ ὕδατα καὶ ἄμπωτις','Καταλληλότητα παλαιοενδιαιτήματος','Σύγχρονος ἀνάλογος οἰκότυπος','Παράκτιος','Πελαγικός','Σενάριο ἀμπώτιδος (m)','Ἐλάχιστο βάθος διελεύσεως (m)','Ὁρισμὸς ἀφετηρίας','Ὁρισμὸς προορισμοῦ','Διαγραφὴ διαδρομῆς','Ἐπιλογὴ ἀφετηρίας στὸν χάρτη','Ἐπιλογὴ προορισμοῦ στὸν χάρτη','Φορτώστε τὴ βαθυμετρία πρὶν ἀπὸ τὸν ὑπολογισμό.','Δὲν ὑπάρχει συνδεδεμένη διαδρομὴ μὲ τὸ ἀπαιτούμενο βάθος.','Ἐπιλέξτε ταξινομικὴ μονάδα καὶ ἡλικία μὲ θαλάσσιο ἀπολίθωμα.','Σύγχρονες μὲ τὴν ἡλικία θαλάσσιες θέσεις','Ὑψηλή','Μέση','Χαμηλή','Βάθος μετὰ τὴν ἄμπωτι','Δείκτης ἀκουστικοῦ κινδύνου καὶ προσάραξης','Σχετικὴ καταλληλότητα','Δείκτης τροφικῆς ἐνέργειας','Ἡ πραγματικὴ ἐκτίμηση χρειάζεται τοπικὲς μετρήσεις. Ἡ ἄμπωτις καὶ τὸ ἀκουστικὸ ρίσκο εἶναι παράμετροι σεναρίου.','Σενάριο μὲ οἰκότυπο, βαθυμετρία, ἀπολιθωματοφόρες θέσεις καὶ δείκτες ῥευμάτων καὶ παραγωγικότητας.','Μῆκος διαδρομῆς','Ἐλάχιστο βάθος μετὰ τὴν ἄμπωτι','Μέσος κίνδυνος σεναρίου','Πλέγμα διαδρομῆς','Χαμηλότερος κίνδυνος','Ὑψηλότερος κίνδυνος','Σημεῖο χάρτη','Τὰ κανάλια καὶ οἱ παλίρροιες δὲν ἀναλύονται στὸ πλέγμα 0,1°–0,5°.','Κλάσμα τροφικῆς μεταφορᾶς','Ἡλικία / ταξινομικὴ μονάδα','Πατήστε στὸν χάρτη γιὰ βάθος καὶ κίνδυνο.'],
};
const sourceLinks=[
 ['Roberts et al. · cetacean habitat models','https://doi.org/10.1038/srep22615'],
 ['Sundaram et al. · acoustic dead zones','https://www.sciencedirect.com/science/article/pii/S0022519305002808'],
 ['NOAA · Bathymetric Data Viewer','https://www.ncei.noaa.gov/maps/bathymetry/'],
 ['JRC · Global Surface Water','https://global-surface-water.appspot.com/map'],
 ['Earth · interactive flows','https://earth.nullschool.net/'],
];
const clamp=(value,low=0,high=1)=>Math.max(low,Math.min(high,value));
const radians=Math.PI/180;
const mix=(a,b,t)=>a+(b-a)*t;
const bands=[.35,.65];
const coastalStops=[[0,25,105,141],[.3,72,195,194],[.62,253,199,85],[1,236,88,62]];
const habitatStops=[[0,43,100,190],[.35,68,153,230],[.65,49,213,178],[1,245,236,122]];
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const link=(label,href)=>Object.assign(node('a',label),{href,target:'_blank',rel:'noopener'});
const activeAgeLabel={zh:'跳到最近的海相化石年代',en:'Jump to the nearest marine fossil age',de:'Zum nächsten marinen Fossilalter springen',el:'Μετάβαση στὴν πλησιέστερη ἡλικία θαλάσσιου ἀπολιθώματος'};
const physicalStep=scene=>Math.abs(scene.grid?.spec.longitudeStep??.5);
const seaPoint=(point,dx,dy)=>({longitude:wrapLongitude(point.longitude+dx),latitude:clamp(point.latitude+dy,-89.999,89.999)});

function seaDepth(scene){
 if(!scene.grid||!scene.model)return null;
 return point=>{
  if(scene.age===0&&scene.ocean&&!marineAt(scene.ocean,point))return 0;
  return Math.max(0,-heightAt(point,scene.grid,scene.model));
 };
}

function marineFossils(scene,environment){
 return (scene?.records??[]).filter(row=>environment?.has(String(row.collectionId||row.occurrenceId))&&
  [row.youngestMa,row.oldestMa,row.paleoLongitude,row.paleoLatitude].every(Number.isFinite));
}

function frameAnchors(scene,environment,depth){
 const anchors=[],seen=new Set();
 for(const row of marineFossils(scene,environment)){
  const id=String(row.collectionId||row.occurrenceId);
  if(seen.has(id)||row.youngestMa>scene.age||row.oldestMa<scene.age)continue;
  seen.add(id);
  const point={longitude:row.paleoLongitude,latitude:row.paleoLatitude};
  if(depth(point)>0){anchors.push(point);continue;}
  // Bound shoreline alignment because fossil and grid reconstructions use different plate models.
  const reach=Math.max(.9,2*physicalStep(scene));
  for(let ring=1;ring<=6;ring++){
   const radius=ring*reach/6;
   const wet=Array.from({length:16},(_,part)=>{
    const phase=part*Math.PI/8;
    return seaPoint(point,radius*Math.cos(phase)/Math.max(.4,Math.cos(point.latitude*radians)),radius*Math.sin(phase));
   }).find(candidate=>depth(candidate)>0);
   if(wet){anchors.push(wet);break;}
  }
 }
 return anchors;
}

function relation(point,depth,age,prior,transfer,resolution,distance){
 const water=depth(point);
 if(!(water>0))return null;
 const cost=distance(point,water);
 if(!Number.isFinite(cost))return null;
 const delta=Math.max(.3,resolution);
 const east=seaPoint(point,delta,0),north=seaPoint(point,0,delta);
 const here=oceanFlow(point,depth,0,age),along=oceanFlow(east,depth,0,age),across=oceanFlow(north,depth,0,age);
 const shear=[along,across].filter(Boolean).map(flow=>Math.hypot(here.east-flow.east,here.north-flow.north));
 const front=clamp((Math.max(0,...shear)/delta)*8);
 const gradient=Math.hypot(depth(east)-water,depth(north)-water)/(delta*110.6);
 const shelf=clamp(Math.log1p(gradient)/4);
 const productivity=productivityPotential(point,depth)??0;
 const trophic=clamp(productivity*transfer/.15);
 const mode=prior==='inshore'?75:1150;
 const spread=prior==='inshore'?1.25:1.55;
 const depthAffinity=Math.exp(-.5*(Math.log((water+15)/(mode+15))/spread)**2);
 const current=Math.hypot(here.east,here.north);
 const connection=Math.exp(-cost/(prior==='inshore'?950:1500));
 // Log-depth affinity, independently labeled proxy fields, and water-path decay.
 const suitability=clamp(connection*(.49*depthAffinity+.14*front+.12*(.45*shelf+.55*clamp(current))+.25*Math.sqrt(trophic)));
 return {score:suitability,trophic,water,front,productivity};
}

function gradientColor(stops,value){
 const n=Math.min(stops.length-2,Math.max(0,stops.findLastIndex(stop=>value>=stop[0])));
 const a=stops[n],b=stops[n+1],t=clamp((value-a[0])/(b[0]-a[0]));
 return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)];
}

function strokeContours(ctx,values,width,height){
 const edges=[[0,1],[1,2],[2,3],[3,0]];
 for(const level of bands){
  ctx.beginPath();
  for(let y=0;y<height-1;y++)for(let x=0;x<width-1;x++){
   const i=y*width+x;
   const corners=[values[i],values[i+1],values[i+width+1],values[i+width]];
   if(!corners.every(Number.isFinite))continue;
   const cut=edges.flatMap(([a,b],edge)=>{
    if((corners[a]>=level)===(corners[b]>=level))return [];
    const t=(level-corners[a])/(corners[b]-corners[a]);
    const vx=[t,1,1-t,0][edge],vy=[0,t,1,1-t][edge];
    return [[x+.5+vx,y+.5+vy]];
   });
   const join=(a,b)=>{ctx.moveTo(...cut[a]);ctx.lineTo(...cut[b]);};
   if(cut.length===2)join(0,1);
   if(cut.length===4){
    const centre=(corners[0]+corners[1]+corners[2]+corners[3])*.25;
    if((centre>=level)===(corners[0]>=level)){join(0,1);join(2,3);}
    else{join(0,3);join(1,2);}
   }
  }
  ctx.strokeStyle=level===.65?'#fff3adbb':'#8cebd99c';
  ctx.lineWidth=.85;
  ctx.stroke();
 }
}

function makeFieldPainter(){
 let image,context,key;
 return (ctx,camera,sceneKey,sample,mode)=>{
  const signature=[sceneKey,mode,camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  if(signature!==key){
   key=signature;
   image??=document.createElement('canvas');context??=image.getContext('2d');
   const scale=Math.min(.82,385/camera.width,225/camera.height);
   const width=image.width=Math.max(1,Math.round(camera.width*scale));
   const height=image.height=Math.max(1,Math.round(camera.height*scale));
   const buffer=context.createImageData(width,height);
   const values=mode==='habitat'?new Float32Array(width*height).fill(NaN):null;
   const view={...camera,reliefScale:0,reliefAt:null};
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const point=locatePoint((x+.5)/scale,(y+.5)/scale,view);
    if(!point)continue;
    const result=sample(point);
    if(!result)continue;
    const index=y*width+x,value=result.score;
    if(values)values[index]=value;
    const alpha=mode==='risk'?68+147*value:113+110*value;
    buffer.data.set([...gradientColor(mode==='risk'?coastalStops:habitatStops,value),alpha],4*index);
   }
   context.putImageData(buffer,0,0);
   if(values)strokeContours(context,values,width,height);
  }
  ctx.drawImage(image,0,0,camera.width,camera.height);
 };
}

function paintRoute(ctx,camera,route,points){
 ctx.save();
 if(route){
  ctx.beginPath();
  let previous;
  for(const point of route.points){
   const projected=projectPoint(point.longitude,point.latitude,camera);
   if(!projected.front){previous=null;continue;}
   if(previous&&Math.abs(projected.x-previous.x)<camera.width*.85)ctx.lineTo(projected.x,projected.y);
   else ctx.moveTo(projected.x,projected.y);
   previous=projected;
  }
  ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle='#133c4a';ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#e4fabb';ctx.lineWidth=2.6;ctx.stroke();
 }
 for(const [i,point] of points.entries()){
  if(!point)continue;
  const p=projectPoint(point.longitude,point.latitude,camera);
  if(!p.visible)continue;
  ctx.beginPath();ctx.arc(p.x,p.y,8,0,Math.PI*2);
  ctx.fillStyle=i?'#ffe2a0':'#a4eee2';ctx.fill();
  ctx.fillStyle='#102737';ctx.font='700 10px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(i?'B':'A',p.x,p.y);
 }
 ctx.restore();
}

export function mountCoastalEcology(host,{language,requestDraw,popup,onFossilAge}){
 const headline=node('h2'),select=node('select'),prior=node('select'),tide=node('select'),clearance=node('select'),transfer=node('select');
 select.id='coastal-color-layer';prior.id='coastal-ecotype';tide.id='coastal-tide';clearance.id='coastal-clearance';transfer.id='coastal-trophic';
 for(const value of ['off','risk','habitat'])select.add(new Option('',value));
 for(const value of ['inshore','pelagic'])prior.add(new Option('',value));
 for(const value of [0,1,2,4])tide.add(new Option(String(value),value));
 for(const value of [2,5,10,20])clearance.add(new Option(String(value),value));
 clearance.value='5';
 for(const value of [.05,.1,.15,.2])transfer.add(new Option(value*100+'%',value));
 transfer.value='0.1';
 const label=(control)=>{
  const wrapper=node('label'),text=node('span');
  wrapper.append(text,control);return {wrapper,text};
 };
 const [layerField,priorField,tideField,clearanceField,transferField]=[select,prior,tide,clearance,transfer].map(label);
 const inputs=node('div');inputs.className='coastal-controls';
 inputs.append(...[layerField,priorField,tideField,clearanceField,transferField].map(field=>field.wrapper));
 const buttons=node('div'),start=node('button'),end=node('button'),clear=node('button');
 buttons.className='igneous-actions';buttons.append(start,end,clear);
 for(const button of [start,end,clear])button.type='button';
 const status=node('p'),notes=node('p'),caption=node('p'),bar=node('div'),refs=node('div'),jump=node('button');
 jump.type='button';
 status.setAttribute('role','status');status.className='fine';notes.className='fine muted';caption.className='fine';
 bar.className='coastal-gradient';refs.className='igneous-actions fine';
 refs.append(...sourceLinks.map(([title,url])=>link(title,url)));
 host.append(headline,inputs,bar,caption,buttons,status,jump,notes,refs);
 const t=()=>copy[language()]??copy.en;
 const format=(number,digits=1)=>new Intl.NumberFormat(language(),{maximumFractionDigits:digits}).format(number);
 const painter=makeFieldPainter();
 let environment,pending,input=null,points=[],route,routeFailure=false,scene,compiled,compiledScene,revision=0,lastUpdate=0;
 function settings(){
  const tideLoss=Number(tide.value),minimum=Number(clearance.value);
  const sourceStep=physicalStep(scene??{});
  return {tideLoss,clearance:minimum,step:sourceStep,margin:Math.max(.5,2*sourceStep),
   sampleKm:Math.min(8,Math.max(1,sourceStep*30)),probeKm:Math.max(2,sourceStep*36),riskWeight:3,shoalDepth:40};
 }
 function loadEnvironment(){
  pending??=fetch(new URL('./data/paleomap/habitat-environments.json',import.meta.url))
   .then(response=>{if(!response.ok)throw Error('PBDB environments');return response.json();})
   .then(data=>{environment=new Set(data.marine.map(String));compiled=null;requestDraw();})
   .catch(()=>{pending=null;});
 }
 function localize(){
  const labels=t();
  headline.textContent=labels[0];layerField.text.textContent=labels[1];
  [...select.options].forEach((option,i)=>{option.textContent=labels[2+i];});
  priorField.text.textContent=labels[5];[...prior.options].forEach((option,i)=>{option.textContent=labels[6+i];});
  tideField.text.textContent=labels[8];clearanceField.text.textContent=labels[9];transferField.text.textContent=labels[36];
  [start.textContent,end.textContent,clear.textContent]=labels.slice(10,13);
  jump.textContent=activeAgeLabel[language()]??activeAgeLabel.en;
  refresh();
 }
 function refresh(){
  const labels=t(),mode=select.value;
  const habitat=mode==='habitat',risk=mode==='risk';
  for(const field of [priorField,transferField])field.wrapper.hidden=!habitat;
  for(const field of [tideField,clearanceField])field.wrapper.hidden=!risk;
  buttons.hidden=!risk;
  jump.hidden=!habitat||!scene?.taxon||!marineFossils(scene,environment).length;bar.hidden=caption.hidden=notes.hidden=refs.hidden=mode==='off';
  bar.dataset.mode=mode;
  caption.textContent=habitat?labels[21]+' < 0.35 · '+labels[20]+' 0.35–0.65 · '+labels[19]+' ≥ 0.65':labels[32]+' · '+labels[33];
  notes.textContent=habitat?labels[27]:labels[26]+' '+labels[35];
  start.setAttribute('aria-pressed',String(input===0));end.setAttribute('aria-pressed',String(input===1));
  end.disabled=!points[0];clear.disabled=!points[0];
  let message='';
  if(input!=null)message=labels[13+input];
  else if(mode!=='off'&&!scene?.grid)message=labels[15];
  else if(habitat)message=compiled?.anchors?labels[18]+' · '+compiled.anchors:labels[17];
  else if(route){
   message=[labels[28]+' '+format(route.pathKm)+' km',labels[29]+' '+format(route.minimumLowTideDepth)+' m',
    labels[30]+' '+format(route.meanRisk,2),labels[31]+' '+format(settings().step,2)+'°'].join(' · ');
  }else if(routeFailure)message=labels[16];
  else if(risk)message=labels[38];
  if(status.textContent!==message)status.textContent=message;
 }
 function buildField(next,mode,option,ecotype=prior.value,efficiency=Number(transfer.value)){
  const depth=seaDepth(next);
  if(!depth)return {sample:()=>null};
  if(mode==='risk'){
   return {depth,sample:point=>{
    const water=depth(point);
    if(water<.05||water>275)return null;
    const risk=nearshoreRisk(point,depth,option);
    return {...risk,score:clamp(.12*(1-clamp(water/240))+.88*risk.score)};
   }};
  }
  if(next.mode==='modern'||!next.taxon)return {depth,anchors:0,sample:()=>null};
  const anchors=frameAnchors(next,environment,depth);
  if(!anchors.length)return {depth,anchors:0,sample:()=>null};
  const step=physicalStep(next)>.1001?.5:.25;
  const flowDistance=createMarineRouteSolver(step)(anchors,depth,2100);
  return {depth,anchors:anchors.length,sample:point=>
   relation(point,depth,next.age,ecotype,efficiency,physicalStep(next),flowDistance)};
 }
 function resetFromChange(){
  popup.close('coastal');
  input=null;route=null;points=[];routeFailure=false;compiled=null;revision++;
  if(select.value==='habitat')loadEnvironment();
  refresh();requestDraw();
 }
 function calculate(){
  popup.close('coastal');
  const depth=scene&&seaDepth(scene);
  route=depth&&points[0]&&points[1]?solveCoastalRoute(points[0],points[1],depth,settings()):null;
  routeFailure=Boolean(points[0]&&points[1]&&!route);
  compiled=null;revision++;refresh();requestDraw();
 }
 select.addEventListener('change',resetFromChange);
 for(const control of [prior,transfer])control.addEventListener('change',resetFromChange);
 for(const control of [tide,clearance])control.addEventListener('change',calculate);
 start.addEventListener('click',()=>{input=0;refresh();});
 end.addEventListener('click',()=>{input=1;refresh();});
 clear.addEventListener('click',resetFromChange);
 jump.addEventListener('click',()=>{
  const nearest=marineFossils(scene,environment).map(row=>{
   const age=(row.youngestMa+row.oldestMa)/2;
   return {row,age,distance:Math.abs(age-scene.age)};
  }).sort((a,b)=>a.distance-b.distance)[0];
  if(nearest)onFossilAge?.(nearest.age,{longitude:nearest.row.paleoLongitude,latitude:nearest.row.paleoLatitude});
 });
 localize();
 return {
  paint(ctx,camera,next,playing){
   const mode=select.value;
   if(scene&&(scene.age!==next.age||scene.mode!==next.mode)){
    popup.close('coastal');points=[];input=null;route=null;routeFailure=false;
   }
   const changed=compiledScene?.model!==next.model||compiledScene?.grid!==next.grid||compiledScene?.taxon!==next.taxon||
    compiledScene?.age!==next.age||compiledScene?.mode!==next.mode||compiledScene?.ocean!==next.ocean||compiledScene?.records!==next.records;
   scene=next;
   if(mode==='off')return;
   if(!compiled||changed&&(!playing||performance.now()-lastUpdate>230)){
    compiled=buildField(next,mode,settings());compiledScene=next;revision++;lastUpdate=performance.now();
   }
   if(compiled.depth)painter(ctx,camera,revision,compiled.sample,mode);
   if(mode==='risk')paintRoute(ctx,camera,route,points);
   refresh();
  },
  armed:()=>input!=null,
  layerSelected:()=>select.value!=='off',
  activate(at,camera){
   if(select.value==='off'||!scene?.grid)return false;
   const point=locatePoint(at.x,at.y,camera);
   if(!point)return false;
   if(input!=null){
    if(input===0)points=[point];
    else points[1]=point;
    input=null;calculate();return true;
   }
   const info=compiled?.sample(point);
   if(!info)return false;
   const labels=t(),body=node('div');
   const water=info.water??info.depth;
   body.append(node('p',format(water)+' m · '+format(pressureAtDepth(water,point.latitude),2)+' MPa'));
   if(select.value==='habitat'){
    body.append(node('p',labels[24]+' '+format(info.score,2)+' · '+labels[info.score>=.65?19:info.score>=.35?20:21]),
     node('p',labels[25]+' '+format(info.trophic,2)),node('p',labels[27]));
   }else{
    body.append(node('p',labels[22]+' '+format(info.lowTideDepth)+' m'),node('p',labels[23]+' '+format(info.score,2)));
   }
   popup.present('coastal',labels[34],body,{at});return true;
  },
  localize,
  snapshot(){
   const mode=select.value,option=settings(),chosenPrior=prior.value,efficiency=Number(transfer.value),paint=makeFieldPainter();
   const savedRoute=route,savedPoints=points.slice(),routeAge=scene?.age;
   let saved,currentModel,currentGrid,currentAge;
   return (ctx,camera,next)=>{
    if(mode==='off')return;
    if(currentAge!==next.age||currentModel!==next.model||currentGrid!==next.grid){
     saved=buildField(next,mode,option,chosenPrior,efficiency);
     currentModel=next.model;currentGrid=next.grid;currentAge=next.age;
    }
    if(saved?.depth)paint(ctx,camera,next.age,saved.sample,mode);
    if(mode==='risk'&&next.age===routeAge)paintRoute(ctx,camera,savedRoute,savedPoints);
   };
  },
 };
}
