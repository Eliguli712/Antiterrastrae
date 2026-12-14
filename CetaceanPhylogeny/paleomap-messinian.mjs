import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {heightAt,locatePoint,projectPoint} from './paleomap-renderer.mjs';

export const messinianWindow={older:6.25,younger:5.25};
export const messinianRefloodAge=5.333;
const phases=[
 {older:6.25,younger:5.97,focus:6.1,name:['Atlantic restriction','大西洋交换受限','Eingeschränkter Atlantikaustausch','Περιορισμὸς ἀτλαντικῆς ἀνταλλαγῆς']},
 {older:5.97,younger:5.6,focus:5.97,name:['Primary Lower Gypsum','原生下部石膏','Primärer Unterer Gips','Πρωτογενὴς κατώτερος γύψος']},
 {older:5.6,younger:5.55,focus:5.6,name:['Deep-basin salt deposition','深盆岩盐沉积','Salzablagerung in Tiefbecken','Ἁλατούχος ἀπόθεσις βαθέων λεκανῶν'],level:-1500},
 {older:5.55,younger:5.42,focus:5.55,name:['Upper Gypsum','上部石膏','Oberer Gips','Ἀνώτερος γύψος'],level:-1100},
 {older:5.42,younger:messinianRefloodAge,focus:5.42,name:['Lago-Mare · brackish waters','湖海期 · 半咸水','Lago-Mare · Brackwasser','Lago-Mare · ὑφάλμυρα ὕδατα'],level:-1100},
 {older:messinianRefloodAge,younger:5.25,focus:messinianRefloodAge,name:['Zanclean · renewed Atlantic inflow','赞克尔期 · 大西洋恢复注入','Zancleum · erneuter Atlantikzufluss','Ζάγκλειον · ἀνανέωσις ἀτλαντικῆς εἰσροῆς']},
];
const copy={
 zh:['墨西拿盐度危机','显示西地中海古岸带情景','候选高程线','参考水位取自西地中海地震层序的复原估计。虚线以 PALEOMAP 重建地形绘制，表示候选岸带。两侧细线用于比较参考水位上下 50 米的情景，实际岸线和水位随盆地和年代变化。','点击地图上的地层、河道或入海口标记查看来源。各阶段和大西洋交换强度仍有不同解释。','估计参考水位','地震研究与水位复原','晚期河流与盆地水量模型','盐度危机起始定年','候选岸带 · 西地中海'],
 en:['Messinian salinity crisis','Show western Mediterranean shoreline scenarios','Candidate elevation contour','Reference levels come from seismic stratigraphy and restoration in the western Mediterranean. The dashed contours use PALEOMAP relief to show candidate shore belts. Outer contours test reference levels 50 m higher and lower. Actual positions and basin levels varied through time.','Select stratigraphic, river or gateway markers for their sources. Interpretations differ on when Atlantic exchange changed and by how much.','Estimated reference level','Seismic evidence and water-level reconstruction','Late-stage drainage and water balance','Dated onset of the salinity crisis','Candidate shore belt · Western Mediterranean'],
 de:['Messinische Salinitätskrise','Küstensaumszenarien im westlichen Mittelmeer anzeigen','Mögliche Höhenlinie','Die Referenzpegel beruhen auf restaurierten seismischen Horizonten im westlichen Mittelmeer. Gestrichelte Linien zeigen mögliche Küstensäume auf dem PALEOMAP-Relief. Die äußeren Linien prüfen Referenzpegel um 50 m höher oder tiefer. Pegel und Ufer lagen je nach Becken und Zeit unterschiedlich.','Schicht-, Fluss- und Meerengenmarker zeigen ihre Quellen beim Anklicken. Zeitpunkt und Stärke des Atlantikaustauschs werden unterschiedlich interpretiert.','Geschätzter Referenzpegel','Seismik und Wasserstandsrekonstruktion','Späte Flussnetze und Wasserbilanz','Datierter Beginn der Salinitätskrise','Möglicher Küstensaum · Westliches Mittelmeer'],
 el:['Μεσσήνιος κρίσις ἁλατότητος','Προβολὴ σεναρίων ἀκτῆς δυτικῆς Μεσογείου','Ὑποψήφια ἰσοϋψής','Οἱ στάθμες ἀναφορᾶς προέρχονται ἀπὸ σεισμικὴ στρωματογραφία στὴ δυτικὴ Μεσόγειο. Οἱ διακεκομμένες γραμμὲς δείχνουν πιθανὲς ἀκτὲς στὸ ἀνάγλυφο PALEOMAP. Οἱ ἐξωτερικὲς γραμμὲς δοκιμάζουν στάθμες ±50 m. Ἡ στάθμη ποικίλλει κατὰ λεκάνη καὶ ἐποχή.','Ἐπιλέξτε σημεῖα στρωμάτων, ποταμῶν ἢ στενῶν γιὰ τὶς πηγές. Ὑπάρχουν διάφορες ἑρμηνεῖες γιὰ τὶς ἀνταλλαγὲς μὲ τὸν Ἀτλαντικό.','Ἐκτιμώμενη στάθμη ἀναφορᾶς','Σεισμικὰ τεκμήρια καὶ ἀνασύσταση στάθμης','Ὕστερα ποτάμια καὶ ὑδατικὸ ἰσοζύγιο','Χρονολόγηση ἐνάρξεως τῆς κρίσεως','Πιθανὴ ἀκτὴ δυτικῆς Μεσογείου'],
};
const citations=['https://doi.org/10.1111/bre.12610','https://doi.org/10.1126/sciadv.ads9752','https://doi.org/10.1111/ter.12038'];
const palette=['#7be1ff','#ecc27c','#7be1ff'];
const thresholds=[-50,0,50];
const nodes=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value??''});
const sourceLinks=labels=>citations.map((href,i)=>Object.assign(nodes('a',labels[6+i]),{href,target:'_blank',rel:'noopener'}));
const phaseAt=age=>phases.find(({older,younger})=>older>=age&&(younger<age||younger===messinianWindow.younger&&age===younger));
const domain={west:-5.35,east:13.65,south:34,north:44.75};
const inDomain=({longitude,latitude})=>longitude>=domain.west&&longitude<=domain.east&&
 latitude>=domain.south&&latitude<=domain.north&&(longitude>=1.8||latitude<=42);
const domainSamples=[domain.west,(domain.west+domain.east)/2,domain.east].flatMap(longitude=>
 [domain.south,(domain.south+domain.north)/2,domain.north].map(latitude=>[longitude,latitude]));


function gridFor(scene){
 const step=Math.max(.1,Math.abs(scene.grid.spec.longitudeStep));
 const width=1+Math.floor((domain.east-domain.west)/step);
 const height=1+Math.floor((domain.north-domain.south)/step);
 const at=(x,y)=>[domain.west+x*step,domain.south+y*step];
 const elevations=new Float32Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const [longitude,latitude]=at(x,y);
  const point={longitude,latitude};
  elevations[y*width+x]=inDomain(point)?heightAt(point,scene.grid,scene.model):NaN;
 }
 return {width,height,at,elevations};
}

export function shorelineContour(grid,level){
 const {width,height,elevations,at}=grid;
 const junctions=new Map();
 const attach=(a,b)=>{a.links.push(b);b.links.push(a);};
 for(let y=0;y<height-1;y++)for(let x=0;x<width-1;x++){
  const index=y*width+x;
  const corners=[index,index+1,index+width+1,index+width];
  const values=corners.map(i=>elevations[i]);
  if(values.some(value=>!Number.isFinite(value))||values.every(v=>v>=level)||values.every(v=>v<level))continue;
  const hits=[];
  for(let a=0;a<4;a++){
   const b=(a+1)%4;
   if((values[a]>=level)===(values[b]>=level))continue;
   const key=[Math.min(corners[a],corners[b]),Math.max(corners[a],corners[b])].join('/');
   let junction=junctions.get(key);
   if(!junction){
    const from=at(corners[a]%width,Math.floor(corners[a]/width));
    const to=at(corners[b]%width,Math.floor(corners[b]/width));
    const t=(level-values[a])/(values[b]-values[a]);
    junction={point:from.map((n,i)=>n+t*(to[i]-n)),links:[],visited:false};
    junctions.set(key,junction);
   }
   hits.push(junction);
  }
  if(hits.length===2)attach(hits[0],hits[1]);
  if(hits.length===4){
   const above=values.reduce((sum,value)=>sum+value,0)/4>=level;
   if(above===(values[0]>=level)){attach(hits[0],hits[1]);attach(hits[2],hits[3]);}
   else{attach(hits[0],hits[3]);attach(hits[1],hits[2]);}
  }
 }
 const lines=[];
 function trace(start){
  const points=[];
  let current=start;
  while(current&&!current.visited){
   current.visited=true;
   points.push(current.point);
   const next=current.links.find(item=>!item.visited);
   if(!next&&points.length>2&&current.links.includes(start))points.push(start.point);
   current=next;
  }
  if(points.length>1)lines.push(points);
 }
 for(const item of junctions.values())if(item.links.length===1)trace(item);
 for(const item of junctions.values())if(!item.visited)trace(item);
 return {type:'MultiLineString',coordinates:lines};
}

function shorelinePainter(){
 let grid,model,level,geometries,projected,cameraKey;
 return (ctx,camera,scene)=>{
  const phase=phaseAt(scene.age);
  if(!scene.grid||!scene.model||scene.mode!=='paleo'||!Number.isFinite(phase?.level)||
   !inDomain(camera)&&!domainSamples.some(point=>projectPoint(...point,camera).visible))return [];
  if(grid!==scene.grid||model!==scene.model||level!==phase.level){
   const samples=gridFor(scene);
   geometries=thresholds.map(offset=>shorelineContour(samples,phase.level+offset));
   grid=scene.grid;model=scene.model;level=phase.level;cameraKey=null;
  }
  const key=[camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  if(key!==cameraKey){
   const view={...camera,reliefScale:0,reliefAt:null};
   projected=geometries.map(geometry=>geographicShape(geometry,view).path);
   cameraKey=key;
  }
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  for(const [index,path] of projected.entries()){
   ctx.setLineDash(index===1?[6,4]:[2,3]);
   if(index===1){ctx.strokeStyle='#193443';ctx.lineWidth=3.6;ctx.stroke(path);}
   ctx.strokeStyle=palette[index];ctx.lineWidth=index===1?2.0:1.0;ctx.stroke(path);
  }
  ctx.restore();
  return projected;
 };
}

export function mountMessinian(host,{language,requestDraw,popup,focus}){
 const toggle=Object.assign(nodes('input'),{type:'checkbox',checked:true,id:'show-messinian-shorelines'});
 const label=nodes('label'),labelText=nodes('span'),heading=nodes('h2'),steps=nodes('div'),status=nodes('p'),notes=nodes('p'),links=nodes('div');
 label.className='check';label.append(toggle,labelText);
 steps.className='igneous-actions messinian-stages';links.className='igneous-actions fine';
 notes.className='muted fine';notes.id='messinian-layer-note';status.className='fine';status.setAttribute('role','status');
 host.append(heading,steps,label,status,notes,links);
 const langIndex={en:0,zh:1,de:2,el:3};
 const messages=()=>copy[language()]??copy.en;
 const name=phase=>phase.name[langIndex[language()]??0];
 const format=value=>new Intl.NumberFormat(language(),{maximumFractionDigits:3}).format(value);
 const buttons=phases.map(phase=>{
  const button=Object.assign(nodes('button'),{type:'button',value:phase.focus});
  button.addEventListener('click',()=>focus(phase.focus));
  steps.append(button);
  return button;
 });
 let age,paths=[],hit;
 const paint=shorelinePainter();
 function notesAt(phase){
  const labels=messages();
  toggle.disabled=!Number.isFinite(phase?.level);
  toggle.setAttribute('aria-describedby','messinian-layer-note');
  const texts=phase?[name(phase)+' · '+format(phase.older)+'–'+format(phase.younger)+' Ma']:[];
  if(phase?.level&&toggle.checked)texts.push(labels[5]+' '+format(phase.level)+' m');
  const description=texts.join(' · ');
  if(status.textContent!==description)status.textContent=description;
  const inactive={
   zh:'古岸线情景随墨西拿盐度危机的研究阶段提供。点击上方年代跳转。',
   en:'Choose a crisis phase above to enable its reconstructed shorelines.',
   de:'Wählen Sie oben eine Krisenphase für die rekonstruierten Küstenlinien.',
   el:'Ἐπιλέξτε ἀνωτέρω φάση τῆς κρίσεως γιὰ τὶς ἀνασυσταθεῖσες ἀκτογραμμές.',
  };
  const note=toggle.disabled?inactive[language()]??inactive.en:toggle.checked?labels[3]+' '+labels[4]:labels[4];
  if(notes.textContent!==note)notes.textContent=note;
 }
 function localize(){
  const labels=messages();
  heading.textContent=labels[0];labelText.textContent=labels[1];
  for(const [i,button] of buttons.entries()){
   button.textContent=format(phases[i].focus)+' Ma';
   button.title=name(phases[i]);
   button.setAttribute('aria-label',name(phases[i])+' · '+button.textContent);
  }
  links.replaceChildren(...sourceLinks(labels));
  notesAt(phaseAt(age));
 }
 toggle.addEventListener('change',()=>{popup.close('messinian-shore');requestDraw();});
 localize();
 return {
  localize,
  showContours(){
   if(toggle.checked)return;
   toggle.checked=true;
   toggle.dispatchEvent(new Event('change'));
  },
  paint(ctx,camera,scene){
   const phase=scene.mode==='paleo'?phaseAt(scene.age):null;
   if(age!==(phase?scene.age:undefined)){age=phase?scene.age:undefined;popup.close('messinian-shore');}
   for(const [i,button] of buttons.entries())button.setAttribute('aria-pressed',String(phases[i]===phase));
   notesAt(phase);
   paths=phase&&toggle.checked?paint(ctx,camera,scene):[];
  },
  activate(point,camera){
   if(!paths.length||!camera)return false;
   const where=locatePoint(point.x,point.y,camera);
   if(!where||!inDomain(where))return false;
   hit??=document.createElement('canvas').getContext('2d');hit.lineWidth=10;
   const index=paths.findIndex(path=>hit.isPointInStroke(path,point.x,point.y));
   if(index<0)return false;
   const labels=messages(),phase=phaseAt(age),body=nodes('div');
   body.append(nodes('p',labels[2]+' · '+format(phase.level+thresholds[index])+' m'),nodes('p',labels[3]),...sourceLinks(labels).slice(0,1));
   popup.present('messinian-shore',labels[9],body,{at:point});
   return true;
  },
  snapshot(){
   const enabled=toggle.checked,draw=shorelinePainter();
   return (ctx,camera,scene)=>{if(enabled)draw(ctx,camera,scene);};
  },
 };
}
