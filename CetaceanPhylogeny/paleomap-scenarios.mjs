import {heightAt,locatePoint,projectPoint,wrapLongitude} from './paleomap-renderer.mjs';
import {marineAt} from './paleomap-modern-water.mjs';
import {createMarineRouteSolver} from './paleomap-marine-routes.mjs';

const rad=Math.PI/180,earthRadius=6371;
const caps={marine:[250,600,1200],freshwater:[50,150,350]};
const palette={marine:[[82,235,232,205],[113,132,255,186],[250,128,195,164]],freshwater:[[236,242,139,211],[156,211,101,190],[66,184,145,174]]};
const alignmentLimit=350;
const depthCopy={
 en:'Marine bands measure water-connected travel cost on a 0.25° routing grid (0.5° preview). Edges sample relief every 8 km or less. Rapid depth changes add up to 20% to the horizontal distance. Freshwater proximity and reconstructed river lines are separate layers.',
 zh:'海相色带采用连通水域的成本距离，正式路径网格为 0.25°，预览为 0.5°。沿边每隔不超过 8 公里检查一次海底地形；水深变化大的边最多增加 20% 的水平距离成本。淡水邻域与重建河网是独立图层。',
 de:'Marine Zonen zeigen zusammenhängende Wasserwege auf einem Raster von 0,25° (Vorschau 0,5°). Das Relief wird entlang der Kanten spätestens alle 8 km geprüft. Starke Tiefenänderungen erhöhen die horizontale Distanz um bis zu 20%. Süßwassernähe und rekonstruierte Flüsse sind getrennte Ebenen.',
 el:'Οι θαλάσσιες ζώνες ακολουθούν συνδεδεμένο νερό σε πλέγμα 0,25° (προεπισκόπηση 0,5°), με έλεγχο αναγλύφου ανά 8 χλμ. ή λιγότερο. Οι απότομες μεταβολές βάθους αυξάνουν έως 20% το οριζόντιο κόστος. Η εγγύτητα γλυκού νερού και οι ανακατασκευασμένοι ποταμοί είναι χωριστά επίπεδα.',
};
const alignmentCopy={
 en:['Marine anchors may align to the nearest sampled water cell within 350 km. Rings measure from those anchors. Hollow cyan dots show shifted anchors.','Shifted to water','Outside the modeled environment','Zoom out to see the range bands.','Loading terrain for the selected age…'],
 zh:['海相点可与 350 公里内最近采样到的水域对齐，距离带以对齐点为起点。青色空心点标记移位后的锚点。','对齐到水域','超出模型环境','缩小地图可查看范围色带。','正在载入当前年代地形…'],
 de:['Marine Punkte können zur nächsten beprobten Wasserzelle in bis zu 350 km Entfernung verschoben werden. Hohle türkise Punkte zeigen verschobene Anker.','An Wasser angepasst','Außerhalb der modellierten Umgebung','Für die Reichweiten verkleinern.','Gelände für das gewählte Alter wird geladen…'],
 el:['Θαλάσσια σημεία ευθυγραμμίζονται με το πλησιέστερο δειγματισμένο νερό έως 350 χλμ. Κενοί κυανοί κύκλοι δείχνουν μετατοπισμένα σημεία.','Ευθυγράμμιση με νερό','Εκτός του μοντελοποιημένου περιβάλλοντος','Σμίκρυνση για εμφάνιση των ζωνών.','Φόρτωση αναγλύφου για την επιλεγμένη ηλικία…'],
};
const words={
 en:['Candidate habitat range','Marine','Freshwater','Conservative','Low estimate','High estimate','Locate a supported fossil','Select a taxon to explore three nested distance scenarios.','Loading collection environments…','Collection environments could not be loaded.','Switch to paleogeography to display the range overlay.','No age-matched fossil has both a reconstructed location and a classified environment.','Marine fossil sites','Freshwater fossil sites','Ranges are sensitivity scenarios, not recorded distributions. Marine routes sample water along shortest paths. Freshwater shading marks proximity on land: the global grid does not resolve ancient river or lake boundaries. The three cutoffs are shown in kilometres.'],
 zh:['候选栖息范围','古海洋','古淡水','保守','低估','高估','定位有证据的化石点','选定一个分类单元以查看三层嵌套距离情景。','正在载入采集地点的沉积环境…','无法载入采集地点的沉积环境。','切换到古地理模式以绘制分布范围。','当前年代缺少同时具备重建坐标和环境分类的化石记录。','海相化石点','淡水化石点','距离带用于比较情景敏感性。海域沿最短路径抽样，排除经过陆地的路径。淡水范围显示陆地上的距离邻域，全球格网无法识别古河湖边界。三个距离上限以公里计。'],
 de:['Möglicher Lebensraum','Meer','Süßwasser','Konservativ','Untere Schätzung','Obere Schätzung','Belegten Fossilfund zentrieren','Taxon zur Anzeige der drei verschachtelten Distanzen wählen.','Fundumgebungen werden geladen…','Fundumgebungen nicht verfügbar.','Für das Areal zur Paläogeografie wechseln.','Keine zeitlich passenden Funde mit rekonstruierten Koordinaten und klassifizierter Umwelt.','Marine Fundorte','Süßwasserfundorte','Die Entfernungen sind Szenarien. Meeresszenarien folgen einer über Wasser geprüften kürzesten Route. Süßwasser zeigt Nähe auf Land. Das globale Raster löst Flüsse und Seen nicht auf.'],
 el:['Πιθανή περιοχή ενδιαιτήματος','Θαλάσσια','Γλυκά νερά','Συντηρητικό','Χαμηλή εκτίμηση','Υψηλή εκτίμηση','Εστίαση σε τεκμηριωμένο εύρημα','Επιλέξτε ταξινομική μονάδα για τα τρία σενάρια απόστασης.','Φόρτωση περιβαλλόντων συλλογών…','Μη διαθέσιμα περιβάλλοντα συλλογών.','Επιλέξτε παλαιογεωγραφία για την κατανομή.','Δεν υπάρχουν ευρήματα κατάλληλης ηλικίας με συντεταγμένες και ταξινομημένο περιβάλλον.','Θαλάσσια ευρήματα','Ευρήματα γλυκών νερών','Οι αποστάσεις αποτελούν σενάρια. Οι θαλάσσιες διαδρομές ελέγχονται ως προς την παρουσία νερού. Η χερσαία εγγύτητα δεν αναπαριστά ποτάμια και λίμνες.'],
};

const vector=({longitude,latitude})=>{const lon=longitude*rad,lat=latitude*rad,cos=Math.cos(lat);return [cos*Math.cos(lon),cos*Math.sin(lon),Math.sin(lat)];};
const distance=(a,b)=>2*Math.asin(Math.min(1,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/2))*earthRadius;

function sourcesFor(records,age,environment) {
 const groups={marine:[],freshwater:[]},seen=new Set();
 for(const row of records){
  if(!Number.isFinite(row.youngestMa)||!Number.isFinite(row.oldestMa)||row.youngestMa>age||row.oldestMa<age||
   ![row.paleoLatitude,row.paleoLongitude].every(Number.isFinite))continue;
  const id=String(row.collectionId||row.occurrenceId);
  if(seen.has(id))continue;
  const kind=environment.marine.has(id)?'marine':environment.freshwater.has(id)?'freshwater':null;
  if(!kind)continue;
  seen.add(id);
  const point={longitude:row.paleoLongitude,latitude:row.paleoLatitude};
  groups[kind].push({...point,direction:vector(point)});
 }
 return groups;
}

function offsetPoint(point,kilometres,bearing){
 const lat=point.latitude*rad,lon=point.longitude*rad,offset=kilometres/earthRadius;
 const movedLat=Math.asin(Math.sin(lat)*Math.cos(offset)+Math.cos(lat)*Math.sin(offset)*Math.cos(bearing));
 const movedLon=lon+Math.atan2(Math.sin(bearing)*Math.sin(offset)*Math.cos(lat),Math.cos(offset)-Math.sin(lat)*Math.sin(movedLat));
 return {latitude:movedLat/rad,longitude:wrapLongitude(movedLon/rad)};
}

function marineAnchor(point,readDepth){
 if(readDepth(point)>0)return point;
 for(let kilometres=25;kilometres<=alignmentLimit;kilometres+=25){
  for(let spoke=0;spoke<24;spoke++){
   const candidate=offsetPoint(point,kilometres,spoke*Math.PI/12);
   if(readDepth(candidate)>0)return candidate;
  }
 }
 return null;
}

function resolveSources(){
 let previous,previousRecords,previousGrid,previousModel,previousEnvironment,previousAge,previousOcean;
 let solver,solverStep;
 return (scene,environment)=>{
  if(previous&&previousRecords===scene.records&&previousGrid===scene.grid&&previousModel===scene.model&&
   previousEnvironment===environment&&previousAge===scene.age&&previous.mode===scene.mode&&previousOcean===scene.ocean)return previous;
  previousRecords=scene.records;previousGrid=scene.grid;previousModel=scene.model;
  previousEnvironment=environment;previousAge=scene.age;previousOcean=scene.ocean;
  const raw=sourcesFor(scene.records,scene.age,environment);
  const groups={marine:[],freshwater:[]},shifted=[];
  const readDepth=point=>scene.age===0&&scene.ocean&&!marineAt(scene.ocean,point)?0:-heightAt(point,scene.grid,scene.model);
  let excluded=0;
  let marineDistance;
  if(scene.grid&&scene.model&&scene.mode!=='modern'){
   for(const source of raw.marine){
    const anchor=marineAnchor(source,readDepth);
    if(!anchor){excluded++;continue;}
    if(anchor!==source)shifted.push(anchor);
    groups.marine.push(anchor);
   }
   for(const source of raw.freshwater){
    if(readDepth(source)>0){excluded++;continue;}
    groups.freshwater.push(source);
   }
   if(groups.marine.length){
    const step=scene.grid.spec.longitudeStep>.10001?.5:.25;
    if(solverStep!==step){solver=createMarineRouteSolver(step);solverStep=step;}
    marineDistance=solver(groups.marine,readDepth,caps.marine.at(-1));
   }
  }
  previous={raw,groups,shifted,excluded,readDepth,marineDistance,mode:scene.mode};
  return previous;
 };
}

function scenePainter() {
 let canvas,signature,sourceGrid,sourceGroups;
 return (ctx,camera,scene,{groups,shifted,readDepth,marineDistance},enabled)=>{
  if(!scene.grid||!scene.model||scene.mode==='modern'||camera.detail)return;
  const selected=Object.keys(groups).filter(kind=>enabled[kind]&&groups[kind].length);
  if(!selected.length||!enabled.tiers.some(Boolean))return;
  const {width,height}=camera;
  const key=[width,height,camera.projection,camera.longitude,camera.latitude,camera.zoom,scene.age,
   selected.join(),enabled.tiers.join(),scene.model.blend].join('/');
  if(!canvas||key!==signature||sourceGrid!==scene.grid||sourceGroups!==groups) {
   signature=key;sourceGrid=scene.grid;sourceGroups=groups;
   canvas??=document.createElement('canvas');
   const factor=scene.grid.spec.longitudeStep>.10001?3:2;
   const w=canvas.width=Math.min(560,Math.max(160,Math.round(width/factor)));
   const h=canvas.height=Math.min(360,Math.max(80,Math.round(w*height/width)));
   const pixels=canvas.getContext('2d');
   const image=pixels.createImageData(w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const point=locatePoint((x+.5)*width/w,(y+.5)*height/h,camera);
    if(!point)continue;
    const depth=readDepth(point);
    const kind=depth>0?'marine':'freshwater';
    if(!selected.includes(kind))continue;
    let nearest;
    if(kind==='marine')nearest=marineDistance(point,depth);
    else{
     nearest=Infinity;
     const target=vector(point);
     for(const source of groups.freshwater)nearest=Math.min(nearest,distance(target,source.direction));
    }
    const tier=caps[kind].findIndex(cap=>nearest<=cap);
    if(tier>=0&&enabled.tiers[tier])image.data.set(palette[kind][tier],(y*w+x)*4);
   }
   pixels.putImageData(image,0,0);
  }
  ctx.drawImage(canvas,0,0,width,height);
  if(enabled.marine){
   ctx.save();
   ctx.strokeStyle='#8ff9ef';ctx.lineWidth=1.5;
   ctx.beginPath();
   for(const anchor of shifted){
    const point=projectPoint(anchor.longitude,anchor.latitude,camera);
    if(point.visible){ctx.moveTo(point.x+3,point.y);ctx.arc(point.x,point.y,3,0,Math.PI*2);}
   }
   ctx.stroke();
   ctx.restore();
  }
 };
}

export function createHabitatScenarios(host,{requestDraw,onFocus}) {
 let lang='en',environment,failed=false,shownText;
 const make=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
 const title=make('h3'),choices=make('div'),status=make('p'),legend=make('div'),note=make('p'),alignment=make('p'),focus=make('button');
 choices.className='habitat-options';status.setAttribute('role','status');focus.type='button';focus.hidden=true;
 const inputs=[];
 for(let i=0;i<5;i++){
  const label=make('label'),input=make('input'),caption=make('span');
  input.type='checkbox';input.checked=true;input.addEventListener('change',requestDraw);
  label.className='check';label.append(input,caption);choices.append(label);inputs.push({input,caption});
 }
 const citation=make('a','Paleobiology Database');citation.href='https://paleobiodb.org/data1.2/';citation.target='_blank';citation.rel='noopener';
 host.append(title,choices,legend,status,focus,note,alignment,citation);
 const copy=()=>words[lang]??words.en;
 const settings=()=>({marine:inputs[0].input.checked,freshwater:inputs[1].input.checked,tiers:inputs.slice(2).map(c=>c.input.checked)});
 function setLanguage(language){
  lang=language;
  const labels=copy();
  title.textContent=labels[0];
  inputs.forEach(({caption},i)=>{caption.textContent=labels[i+1];});
  focus.textContent=labels[6];note.textContent=depthCopy[lang]??depthCopy.en;
  alignment.textContent=(alignmentCopy[lang]??alignmentCopy.en)[0];
  legend.replaceChildren(...Object.keys(caps).map((kind,i)=>{
   const label=make('p',labels[1+i]+' · ');
   label.style.borderInlineStartColor='rgba('+palette[kind][0].slice(0,3).join(',')+',.85)';
   for(const [tier,cap] of caps[kind].entries()){
    const distance=make('span',labels[tier+3]+' '+(tier?caps[kind][tier-1]+'–':'≤')+cap+' km');
    distance.title=labels[tier+3];
    distance.style.backgroundColor='rgba('+palette[kind][tier].slice(0,3).join(',')+',.36)';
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
 const resolve=resolveSources();
 function paint(ctx,camera,scene){
  const labels=copy();
  const aligned=environment&&scene.taxon?resolve(scene,environment):null;
  const extra=alignmentCopy[lang]??alignmentCopy.en;
  const message=!scene.taxon?labels[7]:failed?labels[9]:!aligned?labels[8]:
   !aligned.raw.marine.length&&!aligned.raw.freshwater.length?labels[11]:scene.mode==='modern'?labels[10]:
   camera.detail?extra[3]:!scene.model?extra[4]:
   [labels[12]+' · '+aligned.groups.marine.length,labels[13]+' · '+aligned.groups.freshwater.length,
    aligned.shifted.length?extra[1]+' · '+aligned.shifted.length:'',aligned.excluded?extra[2]+' · '+aligned.excluded:''].filter(Boolean).join(' · ');
  if(shownText!==message){status.textContent=message;shownText=message;}
  focusPoint=scene.mode!=='modern'&&aligned&&(aligned.raw.marine[0]??aligned.raw.freshwater[0]);
  const visible=focusPoint&&projectPoint(focusPoint.longitude,focusPoint.latitude,camera).visible;
  focus.hidden=!focusPoint||Boolean(visible&&!camera.detail);
  if(aligned)painter(ctx,camera,scene,aligned,settings());
 }
 function snapshot(){
  const data=environment,enabled=settings(),draw=scenePainter(),sources=resolveSources();
  return (ctx,camera,scene)=>{if(data&&scene.taxon)draw(ctx,camera,scene,sources(scene,data),enabled);};
 }
 return {paint,snapshot,setLanguage};
}
