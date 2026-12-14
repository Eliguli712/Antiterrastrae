import {polytonicGreek} from './greek-polytonic.mjs';
import {cryogenianBasins} from './paleomap-cryogenian-basins.mjs';
import {mountPrecambrianOceanography} from './paleomap-precambrian-oceanography.mjs';
import {heightAt,projectPoint} from './paleomap-renderer.mjs';

const study='https://doi.org/10.1038/s41586-022-05018-z';
const dataset='https://doi.org/10.5281/zenodo.5780097';
const plateStudy='https://doi.org/10.1016/j.earscirev.2020.103477';
const iapetusStudy='https://doi.org/10.1016/j.earscirev.2021.103791';
const scoteseAtlas='https://studio.m-anage.com/gsa/2018AM/webprogram/Handout/Paper320136/2017%20Scotese%20Atlas%20of%20Ancient%20Oceans%20%26%20Continentsv7r.pdf#page=34';
const melroseStudy='https://www.cambridge.org/core/journals/paleobiology/article/frond-orientations-with-independent-current-indicators-demonstrate-the-reclining-rheotropic-mode-of-life-of-several-ediacaran-rangeomorph-taxa/E671AB583D4A1AA5C371FFDA3FDC3543';
const asset=new URL('./data/paleomap/foam-cambrian-currents.json',import.meta.url);
const radians=Math.PI/180;
const fields={
 en:{
  title:'Ediacaran and early Cambrian oceans', cryogenian:'Cryogenian oceanography',
  basins:'Label reconstructed oceans', currents:'Show FOAM currents',
  ediacaran:'Basin labels are approximate placements in the plate model. The published FOAM series starts at 540 Ma.',
  melrose:'Newfoundland · Fermeuse Formation. Climbing ripples at Melrose indicate a local ancient flow azimuth of 102° in the source’s frame. The bedding surface has no direct numerical age.',
  melroseLink:'Melrose field study, Fig. 3',
  foam:'{age} Ma FOAM slice · annual mean at {depth} m. Each arrow follows the modelled surface flow. Longer arrows indicate faster flow. The study holds CO₂, sunlight and orbital parameters fixed. PBDB collections are fossil evidence.',
  loading:'Loading the published current vectors…', failed:'The published current vectors could not be loaded.',
  plate:'Merdith plate reconstruction', iapetus:'Iapetus opening evidence', atlas:'Scotese atlas',
  names:['Proto-Pacific Ocean','Iapetus Ocean','Mirovoi Ocean','Mozambique Ocean','Adamastor Ocean','Panthalassic Ocean','Mawson Sea'],
 },
 zh:{
  title:'埃迪卡拉纪与早寒武纪海洋', cryogenian:'成冰纪古海洋',
  basins:'标注重建海域', currents:'显示 FOAM 模拟洋流',
  ediacaran:'海域名称标在板块重建的近似位置。公开的 FOAM 序列始于 540 Ma。',
  melrose:'纽芬兰费尔默斯组梅尔罗斯剖面。攀升波痕显示原论文坐标系中的局部古水流方位为 102°。该层面缺少直接数值测年。',
  melroseLink:'梅尔罗斯地层研究，图 3',
  foam:'{age} Ma FOAM 切片 · 水深 {depth} 米处年平均流场。箭头指向模拟流向，较长箭头表示较快流速。研究固定了二氧化碳浓度、太阳辐照度与轨道参数。PBDB 采集地提供化石证据。',
  loading:'正在载入公开的洋流矢量…', failed:'暂时无法载入公开的洋流矢量。',
  plate:'Merdith 板块重建', iapetus:'伊阿珀托斯洋张开证据', atlas:'Scotese 古地理图集',
  names:['原始太平洋','伊阿珀托斯洋','米罗沃伊洋','莫桑比克洋','阿达马斯托尔洋','泛大洋','莫森海'],
 },
 de:{
  title:'Ozeane des Ediacariums und frühen Kambriums', cryogenian:'Ozeanographie des Kryogeniums',
  basins:'Rekonstruierte Ozeane beschriften', currents:'FOAM-Strömungen anzeigen',
  ediacaran:'Die Beckenbeschriftungen zeigen ungefähre Positionen im Plattenmodell. Die veröffentlichte FOAM-Reihe beginnt bei 540 Ma.',
  melrose:'Neufundland · Fermeuse-Formation. Steigende Rippeln bei Melrose zeigen einen lokalen Paläoströmungsazimut von 102° im Bezugssystem der Studie. Die Schichtfläche ist nicht direkt datiert.',
  melroseLink:'Geländestudie zu Melrose, Abb. 3',
  foam:'FOAM-Zeitschnitt {age} Ma · Jahresmittel in {depth} m Tiefe. Die Pfeile folgen der modellierten Oberflächenströmung. Längere Pfeile zeigen schnellere Strömung. CO₂, Sonneneinstrahlung und Bahndaten sind fest vorgegeben. PBDB dokumentiert Fossilfunde.',
  loading:'Veröffentlichte Strömungsvektoren werden geladen…', failed:'Die veröffentlichten Strömungsvektoren konnten nicht geladen werden.',
  plate:'Plattenrekonstruktion von Merdith', iapetus:'Belege zur Öffnung des Iapetus', atlas:'Scotese-Atlas',
  names:['Proto-Pazifik','Iapetus-Ozean','Mirovoi-Ozean','Mosambik-Ozean','Adamastor-Ozean','Panthalassa','Mawson-Meer'],
 },
 el:{
  title:'Θάλασσαι τοῦ Ἠδιακαρίου καὶ τοῦ πρώιμου Καμβρίου', cryogenian:'Ὠκεανογραφία τοῦ Κρυογενίου',
  basins:'Ὀνόματα ἀνακατασκευασμένων ὠκεανῶν', currents:'Ἐμφάνιση ῥευμάτων FOAM',
  ediacaran:'Οἱ ἐτικέτες δείχνουν κατά προσέγγιση θέσεις στὸ μοντέλο τῶν πλακῶν. Ἡ δημοσιευμένη σειρὰ FOAM ἀρχίζει στὰ 540 Ma.',
  melrose:'Νέα Γῆ · Σχηματισμὸς Φερμέζ. Οἱ ῥυτιδώσεις στὸ Μέλροουζ δείχνουν τοπικὴ παλαιοῥοὴ μὲ ἀζιμούθιο 102° στὸ σύστημα τῆς μελέτης. Ἡ ἐπιφάνεια δὲν ἔχει χρονολογηθεῖ ἄμεσα.',
  melroseLink:'Μελέτη πεδίου Μέλροουζ, εἰκ. 3',
  foam:'Τομὴ FOAM {age} Ma · ἐτήσιος μέσος ὅρος σὲ βάθος {depth} m. Τὰ βέλη δείχνουν τὴν προσομοιωμένη ἐπιφανειακὴ ῥοή. Τὰ μακρύτερα βέλη δηλώνουν ταχύτερη ῥοή. Τὸ CO₂, ἡ ἡλιακὴ ἀκτινοβολία καὶ οἱ τροχιακὲς παράμετροι παραμένουν σταθερά. Ἡ PBDB καταγράφει ἀπολιθώματα.',
  loading:'Φόρτωση δημοσιευμένων διανυσμάτων ῥοῆς…', failed:'Ἡ φόρτωση τῶν δημοσιευμένων διανυσμάτων ἀπέτυχε.',
  plate:'Ἀνακατασκευὴ πλακῶν Merdith', iapetus:'Τεκμήρια διάνοιξης τοῦ Ἰαπετοῦ', atlas:'Ἄτλας Scotese',
  names:['Πρωτοειρηνικὸς Ὠκεανός','Ἰαπετὸς Ὠκεανός','Ὠκεανὸς Μιροβόι','Ὠκεανὸς Μοζαμβίκης','Ὠκεανὸς Ἀδαμάστορ','Πανθάλασσα','Θάλασσα Μόουσον'],
 },
};

// Label anchors approximate the basins described by Merdith et al. section 6.1
// and by the Scotese atlas. These are display positions, not basin boundaries.
const olderBasins=[
 {name:0,older:635,younger:540,positions:[[540,150,21],[575,148,26],[625,158,26],[635,150,23]]},
 {name:1,older:590,younger:540,positions:[[540,-132,-30],[575,-134,-34],[590,-140,-38]]},
 {name:2,older:635,younger:540,positions:[[540,-50,-12],[575,-63,-11],[625,-29,-17],[635,-32.1,-16.7]]},
 {name:3,older:635,younger:550,positions:[[550,110,-51],[575,91,-37],[625,58,-3],[635,57,-3]]},
 {name:4,older:635,younger:550,positions:[[550,152,-57],[575,134,-53],[625,86,-47],[635,86,-46]]},
 {name:6,older:635,younger:625,positions:[[625,92,15],[635,87,15]]},
];
const youngerBasins=[
 {name:1,older:540,younger:506.5,positions:[[506.5,-54,-30],[520,-51,-41],[540,-55,-51]]},
 {name:5,older:540,younger:506.5,positions:[[506.5,-140,20],[520,-140,22],[540,-143,19]]},
];

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const link=(text,href)=>Object.assign(element('a',text),{href,rel:'noopener',target:'_blank'});
const wrap=lon=>((lon+540)%360)-180;

function labelPosition({positions},age){
 const right=positions.findIndex(row=>row[0]>=age);
 if(right<=0)return positions[Math.max(0,right)].slice(1);
 const [younger,leftX,leftY]=positions[right-1];
 const [older,rightX,rightY]=positions[right];
 const t=(age-younger)/(older-younger);
 return [wrap(leftX+wrap(rightX-leftX)*t),leftY+(rightY-leftY)*t];
}

function paintCurrents(ctx,camera,frame,isWater){
 const markers=[];
 ctx.save();
 ctx.lineWidth=1.1;
 ctx.lineCap='round';
 const used=new Set();
 for(const [longitude,latitude,east,north] of frame.vectors){
  const speed=Math.hypot(east,north);
  if(speed<.009||Math.abs(latitude)>82)continue;
  const start=projectPoint(longitude,latitude,camera);
  if(!start.visible)continue;
  const cell=Math.floor(start.x/15)+':'+Math.floor(start.y/15);
  if(used.has(cell)||!isWater({longitude,latitude}))continue;
  const dx=.85*east/(speed*Math.cos(latitude*radians)),dy=.85*north/speed;
  const next={longitude:wrap(longitude+dx),latitude:latitude+dy};
  if(!isWater(next))continue;
  const direction=projectPoint(next.longitude,next.latitude,camera);
  const x=direction.x-start.x,y=direction.y-start.y;
  const length=Math.hypot(x,y);
  if(!direction.visible||length<.1||length>camera.width/3)continue;
  used.add(cell);
  const scale=Math.min(length*4,5+Math.sqrt(speed)*17)/length;
  const endX=start.x+x*scale,endY=start.y+y*scale;
  const angle=Math.atan2(y,x);
  const head=3.1;
  ctx.strokeStyle='rgba(103,233,228,'+Math.min(.89,.42+speed*1.8)+')';
  ctx.beginPath();
  ctx.moveTo(start.x,start.y);ctx.lineTo(endX,endY);
  ctx.lineTo(endX-head*Math.cos(angle-.57),endY-head*Math.sin(angle-.57));
  ctx.moveTo(endX,endY);
  ctx.lineTo(endX-head*Math.cos(angle+.57),endY-head*Math.sin(angle+.57));
  ctx.stroke();
  markers.push({x:(start.x+endX)/2,y:(start.y+endY)/2,speed});
 }
 ctx.restore();
 return markers;
}

export function createDeepOceans(host,{language='en',requestDraw,popup,focusEvidence}){
 const heading=element('h2');
 const labels=element('input'),currents=element('input');
 const labelsText=element('span'),currentsText=element('span');
 const check=(input,text)=>{
  input.type='checkbox';
  input.checked=true;
  const label=element('label');label.className='check';label.append(input,' ',text);
  input.addEventListener('change',requestDraw);
  return label;
 };
 const status=element('p');status.className='fine muted';
 const sources=element('p');sources.className='fine';
 const names=element('ul');names.className='fine deep-ocean-list';
 const evidence=element('div');evidence.className='fine precambrian-ocean-evidence';
 const archaeology=mountPrecambrianOceanography(evidence,{
  language,popup,focus(record,button){focusEvidence(record,button);archaeology.open(record,{from:button});},
 });
 host.append(heading,check(labels,labelsText),check(currents,currentsText),names,status,sources,evidence);
 let data,loading,failed,displayKey;
 let scenario,visibleCurrents=[];
 const words=()=>fields[language]??fields.en;
 const localized=text=>language==='el'?polytonicGreek(text):text;

 function oceanFrame(age){
  if(age>540||!data)return null;
  return data.snapshots.reduce((best,frame)=>Math.abs(frame.ageMa-age)<Math.abs(best.ageMa-age)?frame:best);
 }

 function render(active,basins,frame){
  const key=[active,basins.map(item=>item.name).join(','),frame?.ageMa,failed,language,scenario?.age>540,scenario?.age>635,scenario?.age<=565].join('|');
  if(key===displayKey)return;
  displayKey=key;
  host.hidden=!active;
  if(!active)return;
  const copy=words();
  heading.textContent=localized(scenario.age>635?copy.cryogenian:copy.title);
  labelsText.textContent=localized(copy.basins);
  currentsText.textContent=localized(copy.currents);
  const ediacaran=scenario.age>540;
  currents.disabled=ediacaran||failed;
  names.replaceChildren(...basins.map(({name})=>element('li',localized(copy.names[name]))));
  status.textContent=localized(ediacaran?copy.ediacaran:frame?
   copy.foam.replace('{age}',frame.ageMa).replace('{depth}',frame.depthM):failed?copy.failed:copy.loading);
  sources.replaceChildren(...(ediacaran?
   [link(localized(copy.plate),plateStudy),' · ',link(localized(copy.iapetus),iapetusStudy)]:
   [link('Pohl et al. (2022)',study),' · ',link('FOAM · CC BY 4.0',dataset),' · ',link(localized(copy.atlas),scoteseAtlas)]));
  if(ediacaran&&scenario.age<=565){
   const detail=element('span',localized(copy.melrose)+' ');
   detail.append(link(localized(copy.melroseLink),melroseStudy));
   status.append(document.createElement('br'),detail);
  }
 }

 function paint(ctx,camera,state){
  scenario=state;visibleCurrents=[];
  const {age,mode,grid,model,precambrian}=state;
  const active=mode==='paleo'&&age>=506.5&&age<=690;
  const anchors=age>635?cryogenianBasins:age>540?olderBasins:youngerBasins;
  const basins=active?anchors
   .filter(record=>age>=record.younger&&age<=record.older):[];
  const frame=active?oceanFrame(age):null;
  render(active,basins,frame);
  evidence.hidden=!active||age<538.8;
  if(!evidence.hidden)archaeology.render(age);
  if(!active||age<=540)archaeology.reset();
  if(!active)return;
  if(!data&&!loading&&!failed&&age<=540){
   loading=fetch(asset).then(response=>{
    if(!response.ok)throw Error('FOAM vectors · HTTP '+response.status);
    return response.json();
   }).then(value=>{data=value;}).catch(()=>{failed=true;}).finally(requestDraw);
  }
  const isWater=point=>grid&&model&&heightAt(point,grid,model)<0;
  if(frame&&currents.checked&&grid&&model)visibleCurrents=paintCurrents(ctx,camera,frame,isWater);
  if(state.nativeReference){archaeology.reset();return;}
  if(age>540)archaeology.paint(ctx,camera,age,state.plateModel);
  if(!labels.checked||age>540&&!precambrian||age<=540&&!model)return;
  const names=words().names;
  ctx.save();
  ctx.font='650 '+(camera.width<550?11:14)+'px system-ui, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.lineWidth=3.4;ctx.strokeStyle='#0a212c';ctx.fillStyle='#c1f1ec';
  const placed=[];
  for(const basin of basins){
   const [longitude,latitude]=labelPosition(basin,age);
   if(age<=540&&!isWater({longitude,latitude}))continue;
   const dot=projectPoint(longitude,latitude,camera);
   const name=localized(names[basin.name]);
   const half=ctx.measureText(name).width/2;
   if(!dot.visible||dot.x<half+6||dot.x>camera.width-half-6||dot.y<12||dot.y>camera.height-12)continue;
   if(placed.some(other=>Math.abs(dot.y-other.y)<17&&Math.abs(dot.x-other.x)<half+other.half+6))continue;
   placed.push({...dot,half});
   ctx.strokeText(name,dot.x,dot.y);ctx.fillText(name,dot.x,dot.y);
  }
  ctx.restore();
 }
 function activate(at){
  if(archaeology.activate(at))return true;
  const match=visibleCurrents.find(mark=>Math.hypot(at.x-mark.x,at.y-mark.y)<8);
  if(!match)return false;
  const frame=oceanFrame(scenario.age);
  const format=new Intl.NumberFormat(language,{maximumFractionDigits:3});
  const paragraph=element('p',format.format(match.speed)+' m/s · '+frame.ageMa+' Ma · '+frame.depthM+' m');
  const content=element('div');content.append(paragraph,link('Pohl et al. (2022)',study),' · ',link('FOAM · CC BY 4.0',dataset));
  popup.present('deep-foam',localized(words().currents),content,{at});
  return true;
 }
 return {
  paint,activate,
  setLanguage(value){language=value;archaeology.setLanguage(value);displayKey=undefined;requestDraw();},
 };
}
