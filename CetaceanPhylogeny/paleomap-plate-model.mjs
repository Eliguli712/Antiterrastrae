import {polytonicGreek} from './greek-polytonic.mjs';
import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {locatePoint,projectPoint} from './paleomap-renderer.mjs';

const root=new URL('./data/paleomap/plate-model/',import.meta.url);
const model='https://doi.org/10.1016/j.earscirev.2020.103477';
const dataset='https://doi.org/10.5281/zenodo.13382092';
const radians=Math.PI/180;
const cache=new Map();
const geometryCopy={
 en:['Surface area in model','Adjacent polygons in this snapshot','Area measured on the source spherical polygon. The model resolves plates at 5 Ma intervals.'],
 zh:['模型球面面积','该切片中的相邻板块','面积取自源模型的球面多边形。板块以 5 Ma 为间隔解算。'],
 de:['Oberfläche im Modell','Benachbarte Polygone im Zeitschnitt','Fläche des sphärischen Quellpolygons. Das Modell löst die Platten in 5-Ma-Schritten auf.'],
 el:['Επιφάνεια στο μοντέλο','Γειτονικά πολύγωνα στην τεκτονική τομή','Εμβαδόν του σφαιρικού πολυγώνου πηγής. Το μοντέλο επιλύει τις πλάκες ανά 5 Ma.'].map(polytonicGreek),
};
const words={
 en:['Tectonic plates and subduction','Show plate polygons and subduction teeth','Choose a plate or click inside it on the map','Plate','Source snapshot','Subduction','Loading the tectonic reconstruction…','Tectonic snapshot unavailable.','Merdith plate kinematics use a separate reference frame from PaleoDEM relief. Teeth point toward the overriding side where polarity is known.','Temperature model','Select annual or monthly temperature to inspect the climate gradient.','No regional temperature grid is available at this age.'],
 zh:['板块与俯冲带','显示板块范围和俯冲锯齿','选择板块，或直接点击地图内的板块','板块','构造模型切片','俯冲带','正在载入板块构造重建…','无法载入板块切片。','Merdith 板块运动模型与 PaleoDEM 古地形使用各自的参考框架。有俯冲方向记录时，锯齿指向上覆板块。','气温模型','开启年均或月均气温图层，即可查看气候梯度。','这个年代没有可用的区域气温网格。'],
 de:['Tektonische Platten und Subduktion','Plattenflächen und Subduktionszähne anzeigen','Platte auswählen oder in die Karte klicken','Platte','Tektonischer Zeitschnitt','Subduktion','Tektonische Rekonstruktion wird geladen…','Tektonischer Zeitschnitt nicht verfügbar.','Das Merdith-Modell und PaleoDEM verwenden verschiedene Bezugsrahmen. Die Zähne zeigen bei bekannter Polarität zur Oberplatte.','Temperaturmodell','Jahres- oder Monatstemperatur für den Klimagradienten auswählen.','Kein regionales Temperaturraster für dieses Alter.'],
 el:['Τεκτονικές πλάκες και καταβύθιση','Εμφάνιση περιγραμμάτων και δοντιών καταβύθισης','Επιλέξτε πλάκα ή πατήστε πάνω της στον χάρτη','Πλάκα','Τεκτονική τομή','Καταβύθιση','Φόρτωση τεκτονικής ανακατασκευής…','Η τεκτονική τομή δεν είναι διαθέσιμη.','Το μοντέλο Merdith και το PaleoDEM έχουν διαφορετικά συστήματα αναφοράς. Τα δόντια δείχνουν προς την υπερκείμενη πλάκα όταν είναι γνωστή η πολικότητα.','Μοντέλο θερμοκρασίας','Επιλέξτε ετήσια ή μηνιαία θερμοκρασία για τη διαβάθμιση.','Δεν υπάρχει περιφερειακό πλέγμα θερμοκρασίας για αυτή την εποχή.'],
};
const polytonicCopy=words.el.map(polytonicGreek);
const label=(tag,content)=>Object.assign(document.createElement(tag),{textContent:content??''});
const vector=([lon,lat])=>[Math.cos(lat*radians)*Math.cos(lon*radians),Math.cos(lat*radians)*Math.sin(lon*radians),Math.sin(lat*radians)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function insideRing(point,ring,orientation){
 let angle=0,previous=ring.at(-1);
 for(const next of ring){
  const cross=[
   previous[1]*next[2]-previous[2]*next[1],
   previous[2]*next[0]-previous[0]*next[2],
   previous[0]*next[1]-previous[1]*next[0],
  ];
  angle+=Math.atan2(dot(point,cross),dot(previous,next)-dot(previous,point)*dot(next,point));
  previous=next;
 }
 return angle*orientation>Math.PI;
}

const atAge=age=>Math.round(age/5)*5;
async function loadFrame(age){
 if(!cache.has(age)){
  const promise=fetch(new URL(age+'.json',root)).then(response=>{
   if(!response.ok)throw Error('Missing plate snapshot');
   return response.json();
  }).then(frame=>{
   if(frame.age!==age)throw Error('Wrong plate snapshot');
   frame.plates=frame.plates.map(([id,name,orientation,rings],index)=>({
    id,name,orientation,rings,index,vectors:rings.map(ring=>ring.map(vector)),
   }));
   return frame;
  }).catch(error=>{cache.delete(age);throw error;});
  cache.set(age,promise);
  if(cache.size>10)cache.delete(cache.keys().next().value);
 }
 return cache.get(age);
}

function modelArea(plate){
 const ringArea=ring=>{
  const origin=ring[0];
  let area=0;
  for(let i=1;i<ring.length-1;i++){
   const a=ring[i],b=ring[i+1];
   const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   area+=2*Math.atan2(dot(origin,cross),1+dot(origin,a)+dot(a,b)+dot(b,origin));
  }
  const size=Math.abs(area)%(4*Math.PI);
  return Math.min(size,4*Math.PI-size)*6371.0088**2;
 };
 return ringArea(plate.vectors[0])-plate.vectors.slice(1).reduce((sum,ring)=>sum+ringArea(ring),0);
}

function adjacentPlates(plate,frame){
 const vertex=([lon,lat])=>[Math.abs(lon)===180?-180:lon,lat].join(',');
 const own=new Set(plate.rings.flat().map(vertex));
 return frame.plates.filter(other=>{
  if(other.id===plate.id)return false;
  const shared=new Set(other.rings.flat().map(vertex).filter(point=>own.has(point)));
  return shared.size>=2;
 });
}

export function containingPlate(plates,point){
 const xyz=vector([point.longitude,point.latitude]);
 return plates.find(plate=>insideRing(xyz,plate.vectors[0],plate.orientation)&&
  plate.vectors.slice(1).every(ring=>!insideRing(xyz,ring,-plate.orientation)));
}

function paintTeeth(ctx,camera,lines){
 ctx.save();
 ctx.lineWidth=1.35;ctx.strokeStyle='#ffa676';ctx.fillStyle='#ffa676';
 for(const [,polarity,coordinates] of lines){
  ctx.stroke(geographicShape({type:'LineString',coordinates},camera).path);
  if(!polarity)continue;
  let previous,remaining=9;
  for(const coordinate of coordinates){
   const point=projectPoint(...coordinate,camera);
   if(!point.front){previous=null;remaining=9;continue;}
   if(previous){
    const dx=point.x-previous.x,dy=point.y-previous.y,length=Math.hypot(dx,dy);
    if(length>0&&length<camera.width/2){
     const x=dx/length,y=dy/length,side=polarity==='Right'?1:-1;
     for(;remaining<=length;remaining+=20){
      const px=previous.x+x*remaining,py=previous.y+y*remaining;
      if(px<0||px>camera.width||py<0||py>camera.height)continue;
      ctx.beginPath();ctx.moveTo(px-3.6*x,py-3.6*y);
      ctx.lineTo(px+3.6*x,py+3.6*y);ctx.lineTo(px-y*side*5.5,py+x*side*5.5);
      ctx.closePath();ctx.fill();
     }
     remaining-=length;
    }
   }
   previous=point;
  }
 }
 ctx.restore();
}

function paintFrame(ctx,camera,frame,highlight){
 if(!frame)return;
 ctx.save();
 for(const plate of frame.plates){
  const {path}=geographicShape({type:'Polygon',coordinates:plate.rings},camera);
  ctx.strokeStyle=plate===highlight?'#eae478':'#ade4d967';
  ctx.lineWidth=plate===highlight?2:0.65;
  // A light fill only on the selected plate keeps the terrain visible.
  if(plate===highlight){ctx.fillStyle='#eae47820';ctx.fill(path,'evenodd');}
  ctx.stroke(path);
 }
 ctx.restore();
 paintTeeth(ctx,camera,frame.subduction);
}

export function mountPlateModel(host,{language,requestDraw,temperature,showClimate,popup,climateLimit=486.85}){
 const title=label('h2'), toggle=label('input'), toggleText=label('span'), check=label('label');
 toggle.type='checkbox';toggle.checked=true;check.className='check';check.append(toggle,toggleText);
 const picker=label('label'),pickerText=label('span'),choice=label('select');picker.append(pickerText,choice);
 const status=label('small'),note=label('p'),details=label('div'),links=label('p'),
  climateLink=label('button');
 climateLink.type='button';climateLink.addEventListener('click',showClimate);
 const publisher=Object.assign(label('a','Merdith et al. (2021)'),{href:model,target:'_blank',rel:'noopener'});
 const sourceLink=()=>Object.assign(label('a','GPlates · Zenodo'),{href:dataset,target:'_blank',rel:'noopener'});
 links.append(publisher,' · ',sourceLink());for(const node of [note,details,links])node.className='fine';
 host.append(title,check,status,picker,climateLink,note,links);
 let requested,frame,selected,selectedPoint,failed,selectedClimate;
 const copy=()=>language()==='el'?polytonicCopy:words[language()]??words.en;
 const titleFor=plate=>plate.name||copy()[3]+' '+plate.id;
 function show(plate,point,{at,from}={}){
  selected=plate;selectedPoint=point;
  choice.value=plate?String(plate.index):'';
  refreshDetails();
  if(selected)popup.present('plate',titleFor(selected),details,{at,from});
  else popup.close('plate');
  requestDraw();
 }
 function refreshDetails(){
  const text=copy();
  let value;
  if(selectedPoint&&frame?.age<=climateLimit)value=temperature(selectedPoint);
  const signature=[selected?.index,selected?.id,selected?.name,value,frame?.age,language()].join('/');
  if(signature===selectedClimate)return;
  selectedClimate=signature;details.replaceChildren();
  if(!selected)return;
  const [surface,neighbors,source]=geometryCopy[language()]??geometryCopy.en;
  const number=new Intl.NumberFormat(language(),{maximumFractionDigits:1});
  details.append(label('strong',titleFor(selected)),label('p',text[3]+' '+selected.id+' · '+text[4]+' '+frame.age+' Ma'),
   label('p',surface+' · '+number.format(modelArea(selected)/1e6)+' × 10⁶ km²'),
   label('p',Number.isFinite(value)?text[9]+' · '+number.format(value)+' °C':text[frame.age<=climateLimit?10:11]));
  const adjacent=adjacentPlates(selected,frame);
  if(adjacent.length)details.append(label('p',neighbors+' · '+[...new Set(adjacent.map(titleFor))].join(' · ')));
  const attribution=label('p');
  attribution.append(publisher.cloneNode(true),' · ',sourceLink());
  details.append(label('p',source),attribution);
  if(popup.isOpen('plate'))popup.update('plate',titleFor(selected),details);
 }
 function localize(){
  const text=copy();
  title.textContent=text[0];toggleText.textContent=text[1];pickerText.textContent=text[2];
  note.textContent=text[8];climateLink.textContent=text[9];refreshDetails();
 }
 function update(age){
  if(!toggle.checked)return;
  const target=atAge(age);
  climateLink.hidden=age>climateLimit;
  if(requested!==target){
   requested=target;failed=false;
   const selectedId=selected?.id;
   frame=null;selected=null;selectedClimate=undefined;
   void loadFrame(target).then(data=>{
    if(requested!==target)return;
    frame=data;
    choice.replaceChildren(new Option('—',''),...data.plates.map(plate=>new Option(titleFor(plate),plate.index)));
    selected=data.plates.find(plate=>plate.id===selectedId);
    choice.value=selected?String(selected.index):'';
    if(!selected)popup.close('plate');
    requestDraw();
   }).catch(()=>{if(requested===target){failed=true;requestDraw();}});
  }
  choice.disabled=!frame;
  const text=copy(),newStatus=failed?text[7]:frame?text[4]+' · '+frame.age+' Ma · '+text[5]+' '+frame.subduction.length:text[6];
  if(status.textContent!==newStatus)status.textContent=newStatus;
  refreshDetails();
 }
 function paint(ctx,camera,age){
  update(age);
  if(toggle.checked&&frame)paintFrame(ctx,camera,frame,selected);
 }
 function activate(pixel,camera){
  if(!toggle.checked||!frame)return false;
  const point=locatePoint(pixel.x,pixel.y,camera);
  const plate=point&&containingPlate(frame.plates,point);
  if(!plate)return false;
  show(plate,point,{at:pixel});
  return true;
 }
 choice.addEventListener('change',()=>{
  const plate=choice.value!==''?frame?.plates[Number(choice.value)]:null;
  const [longitude,latitude]=plate?.rings[0][0]??[];
  show(plate,plate?{longitude,latitude}:null,{from:choice});
 });
 toggle.addEventListener('change',()=>{picker.hidden=status.hidden=!toggle.checked;if(!toggle.checked)popup.close('plate');requestDraw();});
 localize();
 const snapshot=()=>toggle.checked?async(ctx,camera,age)=>paintFrame(ctx,camera,await loadFrame(atAge(age))):null;
 function setVisible(visible){
  if(toggle.checked===visible)return;
  toggle.checked=visible;
  toggle.dispatchEvent(new Event('change'));
 }
 return {paint,activate,localize,setVisible,snapshot};
}
