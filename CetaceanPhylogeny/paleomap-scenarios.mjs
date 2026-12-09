import {heightAt,locatePoint,projectPoint} from './paleomap-renderer.mjs';

const rad=Math.PI/180,earthRadius=6371;
const caps={marine:[250,600,1200],freshwater:[50,150,350]};
const palette={marine:[[55,219,229,145],[42,151,211,122],[61,100,202,93]],freshwater:[[203,245,153,155],[123,198,126,127],[76,151,119,104]]};
const words={
 en:['Candidate habitat range','Marine','Freshwater','Conservative','Low estimate','High estimate','Locate a supported fossil','Select a taxon to explore three nested distance scenarios.','Loading collection environments…','Collection environments could not be loaded.','Switch to paleogeography to display the range overlay.','No age-matched fossil has both a reconstructed location and a classified environment.','Marine fossil sites','Freshwater fossil sites','Ranges are sensitivity scenarios, not recorded distributions. Marine routes sample water along shortest paths. Freshwater shading marks proximity on land: the global grid does not resolve ancient river or lake boundaries. The three cutoffs are shown in kilometres.'],
 zh:['候选栖息范围','古海洋','古淡水','保守','低估','高估','定位有证据的化石点','选定一个分类单元以查看三层嵌套距离情景。','正在载入采集地点的沉积环境…','无法载入采集地点的沉积环境。','切换到古地理模式以绘制分布范围。','当前年代缺少同时具备重建坐标和环境分类的化石记录。','海相化石点','淡水化石点','距离带用于比较情景敏感性。海域沿最短路径抽样，排除经过陆地的路径。淡水范围显示陆地上的距离邻域，全球格网无法识别古河湖边界。三个距离上限以公里计。'],
 de:['Möglicher Lebensraum','Meer','Süßwasser','Konservativ','Untere Schätzung','Obere Schätzung','Belegten Fossilfund zentrieren','Taxon zur Anzeige der drei verschachtelten Distanzen wählen.','Fundumgebungen werden geladen…','Fundumgebungen nicht verfügbar.','Für das Areal zur Paläogeografie wechseln.','Keine zeitlich passenden Funde mit rekonstruierten Koordinaten und klassifizierter Umwelt.','Marine Fundorte','Süßwasserfundorte','Die Entfernungen sind Szenarien. Meeresszenarien folgen einer über Wasser geprüften kürzesten Route. Süßwasser zeigt Nähe auf Land. Das globale Raster löst Flüsse und Seen nicht auf.'],
 el:['Πιθανή περιοχή ενδιαιτήματος','Θαλάσσια','Γλυκά νερά','Συντηρητικό','Χαμηλή εκτίμηση','Υψηλή εκτίμηση','Εστίαση σε τεκμηριωμένο εύρημα','Επιλέξτε ταξινομική μονάδα για τα τρία σενάρια απόστασης.','Φόρτωση περιβαλλόντων συλλογών…','Μη διαθέσιμα περιβάλλοντα συλλογών.','Επιλέξτε παλαιογεωγραφία για την κατανομή.','Δεν υπάρχουν ευρήματα κατάλληλης ηλικίας με συντεταγμένες και ταξινομημένο περιβάλλον.','Θαλάσσια ευρήματα','Ευρήματα γλυκών νερών','Οι αποστάσεις αποτελούν σενάρια. Οι θαλάσσιες διαδρομές ελέγχονται ως προς την παρουσία νερού. Η χερσαία εγγύτητα δεν αναπαριστά ποτάμια και λίμνες.'],
};

const vector=({longitude,latitude})=>{const lon=longitude*rad,lat=latitude*rad,cos=Math.cos(lat);return [cos*Math.cos(lon),cos*Math.sin(lon),Math.sin(lat)];};
const vectorPoint=([x,y,z])=>({longitude:Math.atan2(y,x)/rad,latitude:Math.atan2(z,Math.hypot(x,y))/rad});
const distance=(a,b)=>2*Math.asin(Math.min(1,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2))*earthRadius;
const wet=(point,grid,model)=>heightAt(point,grid,model)<0;
function openRoute(site,target,kilometres,grid,model) {
 const count=Math.max(2,Math.ceil(kilometres/75));
 // Normalized chord interpolation follows the same shorter great-circle arc.
 for(let i=1;i<count;i++){
  const weight=i/count;
  const point=vectorPoint(target.map((value,k)=>site[k]*(1-weight)+value*weight));
  if(!wet(point,grid,model))return false;
 }
 return true;
}

function sourcesFor(records,age,environment) {
 const groups={marine:[],freshwater:[]},seen=new Set();
 for(const row of records){
  if(row.youngestMa>age||row.oldestMa<age||
   ![row.paleoLatitude,row.paleoLongitude].every(Number.isFinite))continue;
  const id=String(row.collectionId);
  if(seen.has(id))continue;
  const kind=environment.marine.has(id)?'marine':environment.freshwater.has(id)?'freshwater':null;
  if(!kind)continue;
  seen.add(id);
  const point={longitude:row.paleoLongitude,latitude:row.paleoLatitude};
  groups[kind].push({...point,direction:vector(point)});
 }
 return groups;
}

function scenePainter() {
 let canvas,signature,sourceGrid,sourceRecords;
 return (ctx,camera,scene,groups,enabled)=>{
  if(!scene.grid||!scene.model||scene.mode==='modern'||camera.detail)return;
  const selected=Object.keys(groups).filter(kind=>enabled[kind]&&groups[kind].length);
  if(!selected.length||!enabled.tiers.some(Boolean))return;
  const {width,height}=camera;
  const key=[width,height,camera.projection,camera.longitude,camera.latitude,camera.zoom,scene.age,
   selected.join(),enabled.tiers.join(),scene.model.blend].join('/');
  if(!canvas||key!==signature||sourceGrid!==scene.grid||sourceRecords!==scene.records) {
   signature=key;sourceGrid=scene.grid;sourceRecords=scene.records;
   canvas??=document.createElement('canvas');
   const w=canvas.width=Math.min(224,Math.max(60,Math.round(width/6)));
   const h=canvas.height=Math.min(150,Math.max(40,Math.round(w*height/width)));
   const pixels=canvas.getContext('2d');
   const image=pixels.createImageData(w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const point=locatePoint((x+.5)*width/w,(y+.5)*height/h,camera);
    if(!point)continue;
    const kind=wet(point,scene.grid,scene.model)?'marine':'freshwater';
    if(!selected.includes(kind))continue;
    const target=vector(point),limit=caps[kind].at(-1);
    let nearest=Infinity;
    for(const source of groups[kind]){
     const gap=distance(target,source.direction);
     if(gap>=nearest||gap>limit)continue;
     if(kind==='marine'&&!openRoute(source.direction,target,gap,scene.grid,scene.model))continue;
     nearest=gap;
    }
    const tier=caps[kind].findIndex((cap,i)=>enabled.tiers[i]&&nearest<=cap);
    if(tier>=0)image.data.set(palette[kind][tier],(y*w+x)*4);
   }
   pixels.putImageData(image,0,0);
  }
  ctx.drawImage(canvas,0,0,width,height);
 };
}

export function createHabitatScenarios(host,{requestDraw,onFocus}) {
 let lang='en',environment,failed=false,shownText;
 const make=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
 const title=make('h2'),choices=make('div'),status=make('p'),legend=make('div'),note=make('p'),focus=make('button');
 choices.className='habitat-options';status.setAttribute('role','status');focus.type='button';focus.hidden=true;
 const inputs=[];
 for(let i=0;i<5;i++){
  const label=make('label'),input=make('input'),caption=make('span');
  input.type='checkbox';input.checked=true;input.addEventListener('change',requestDraw);
  label.className='check';label.append(input,caption);choices.append(label);inputs.push({input,caption});
 }
 const citation=make('a','Paleobiology Database');citation.href='https://paleobiodb.org/data1.2/';citation.target='_blank';citation.rel='noopener';
 host.append(title,choices,legend,status,focus,note,citation);
 const copy=()=>words[lang]??words.en;
 const settings=()=>({marine:inputs[0].input.checked,freshwater:inputs[1].input.checked,tiers:inputs.slice(2).map(c=>c.input.checked)});
 function setLanguage(language){
  lang=language;
  const labels=copy();
  title.textContent=labels[0];
  inputs.forEach(({caption},i)=>{caption.textContent=labels[i+1];});
  focus.textContent=labels[6];note.textContent=labels[14];
  legend.replaceChildren(...Object.keys(caps).map((kind,i)=>{
   const label=make('p',labels[1+i]+' · ');
   label.style.borderInlineStartColor='rgba('+palette[kind][0].slice(0,3).join(',')+',.85)';
   for(const [tier,cap] of caps[kind].entries()){
    const distance=make('span',cap+' km');
    distance.title=labels[tier+3];
    distance.style.backgroundColor='rgba('+palette[kind][tier].slice(0,3).join(',')+',.23)';
    distance.className='habitat-distance';label.append(distance);
   }
   return label;
  }));
 }
 setLanguage(lang);
 fetch(new URL('./data/paleomap/habitat-environments.json',import.meta.url)).then(response=>{
  if(!response.ok)throw Error('Missing collection environments');
  return response.json();
 }).then(data=>{
  environment={marine:new Set(data.marine),freshwater:new Set(data.freshwater)};
  requestDraw();
 }).catch(()=>{failed=true;requestDraw();});
 let focusPoint;
 focus.addEventListener('click',()=>{if(focusPoint)onFocus(focusPoint);});
 const painter=scenePainter();
 function paint(ctx,camera,scene){
  const labels=copy();
  const groups=environment&&scene.taxon?sourcesFor(scene.records,scene.age,environment):null;
  const message=!scene.taxon?labels[7]:failed?labels[9]:!groups?labels[8]:scene.mode==='modern'?labels[10]:
   !groups.marine.length&&!groups.freshwater.length?labels[11]:
    labels[12]+' · '+groups.marine.length+'   |   '+labels[13]+' · '+groups.freshwater.length;
  if(shownText!==message){status.textContent=message;shownText=message;}
  focusPoint=scene.mode!=='modern'&&groups&&(groups.marine[0]??groups.freshwater[0]);
  const visible=focusPoint&&projectPoint(focusPoint.longitude,focusPoint.latitude,camera).visible;
  focus.hidden=!focusPoint||Boolean(visible&&!camera.detail);
  if(groups)painter(ctx,camera,scene,groups,settings());
 }
 function snapshot(){
  const data=environment,enabled=settings(),draw=scenePainter();
  return (ctx,camera,scene)=>{if(data&&scene.taxon)draw(ctx,camera,scene,sourcesFor(scene.records,scene.age,data),enabled);};
 }
 return {paint,snapshot,setLanguage};
}
