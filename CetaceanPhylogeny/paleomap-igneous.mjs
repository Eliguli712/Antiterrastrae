import {cenozoicLips,lipCatalogSources} from './paleomap-lip-cenozoic.mjs';
import {asthenosphereLegend,lithoCitation,loadAsthenosphere,makeAsthenospherePainter,sampleAsthenosphere} from './paleomap-asthenosphere.mjs';
import {createIgneousRotation,geometryBounds,igneousMatches,loadIgneousGeometry,mapBoundsCentre,sourceFootprints} from './paleomap-igneous-geometry.mjs';
import {geographicShape} from './paleomap-geographic-shapes.mjs';

import {projectPoint} from './paleomap-renderer.mjs';

const earthByte='https://www.earthbyte.org/gplates-2-3-software-and-data-sets/';
const archive='https://www.earthbyte.org/webdav/ftp/earthbyte/GPlates/GPlates2.3_GeoData/Individual/IgneousProvinces.zip';
const words={
 zh:['新生代火成岩省与软流圈','显示大型火成岩省','显示 EarthByte 其他火山产物','选择火成岩省','现代分布','主活动时点','可导入的 GeoJSON','原始 GPML 数据','现代软流圈','关闭','软流圈顶深度','软流圈顶部剪切波速度','现代经纬度外包框','发表的主岩浆中心','岩浆活动期','主峰期','体积及统计口径','地幔柱与海洋地球动力学','无可核实数值','可定位的研究点','正在加载地质数据…','未能载入数据，重新开启可重试。','活动时窗内','已形成的地质范围','图形保留 EarthByte 原始顶点。古位置随 GPlates 板块旋转；现代外包框描述图源覆盖范围。','软流圈图层为现代 LITHO1.0 的 1° 模型。选择 0 Ma 或现代视图查看。','返回现代软流圈','图源首次出现年代','原始图形顶点','地质面积','体积估计','关闭详情','数据覆盖与年代口径'],
 en:['Cenozoic igneous provinces and asthenosphere','Show large igneous provinces','Show other EarthByte volcanic products','Select an igneous province','Present-day footprint','Jump to main activity','Download importable GeoJSON','Original GPML data','Present-day asthenosphere','Off','Depth to the top of the asthenosphere','Shear-wave speed at asthenosphere top','Present-day footprint bounding box','Published main magma centre','Emplacement interval','Main pulse','Volume and definition','Mantle plumes and ocean geodynamics','No verified value','Published reference sites','Loading geology…','Data unavailable. Toggle the layer to retry.','During documented activity','Emplaced extent','EarthByte outline vertices are retained. GPlates rotations place them at past ages. The present bounding box describes the mapped source footprint.','Present-day LITHO1.0 grid at 1°. Choose 0 Ma or modern view to see this layer.','Go to modern asthenosphere','Source feature first appearance','Source vertices','Geological area','Volume estimate','Close details','Data coverage and age definitions'],
 de:['Känozoische Magmenprovinzen und Asthenosphäre','Große Magmenprovinzen anzeigen','Weitere Vulkanprodukte von EarthByte anzeigen','Magmenprovinz wählen','Heutige Verbreitung','Hauptaktivität anzeigen','Importierbare GeoJSON-Datei','Originale GPML-Daten','Heutige Asthenosphäre','Aus','Tiefe zur Oberkante der Asthenosphäre','S-Wellengeschwindigkeit an der Oberkante','Heutiger geografischer Begrenzungsrahmen','Publiziertes magmatisches Hauptzentrum','Magmatischer Zeitraum','Hauptimpuls','Volumen und Bezugsgröße','Mantelplumes und Ozeangeodynamik','Kein belegter Zahlenwert','Publizierte Referenzorte','Geodaten werden geladen…','Daten nicht verfügbar. Ebene erneut einschalten.','Belegter Aktivitätszeitraum','Bereits gebildete Ausdehnung','Originalpunkte von EarthByte. GPlates-Rotationen rekonstruieren ältere Stellungen.','Heutiges LITHO1.0-Raster von 1°. Für diese Ebene 0 Ma oder die moderne Ansicht wählen.','Heutige Asthenosphäre anzeigen','Erstes Auftreten im Quelldatensatz','Originale Stützpunkte','Geologische Fläche','Volumenschätzung','Details schließen','Datenlage und Zeitangaben'],
 el:['Μαγματικὲς ἐπαρχίες τοῦ Καινοζωικοῦ καὶ ἀσθενόσφαιρα','Μεγάλες μαγματικὲς ἐπαρχίες','Ἄλλα ἡφαιστειακὰ προϊόντα EarthByte','Ἐπιλογὴ μαγματικῆς ἐπαρχίας','Σημερινὴ ἔκταση','Μετάβαση στὴν κύρια δραστηριότητα','Λῆψη GeoJSON','Πρωτογενῆ δεδομένα GPML','Σύγχρονη ἀσθενόσφαιρα','Ἀνενεργό','Βάθος ὀροφῆς ἀσθενοσφαίρας','Ταχύτητα κυμάτων S στὴν ὀροφή','Σημερινὸ γεωγραφικὸ πλαίσιο','Δημοσιευμένο κύριο μαγματικὸ κέντρο','Περίοδος μαγματισμοῦ','Κύριος παλμός','Ὄγκος καὶ ὁρισμός','Μανδυακὰ πλοῦμια καὶ ὠκεάνια γεωδυναμική','Χωρὶς τεκμηριωμένη τιμή','Δημοσιευμένες θέσεις','Φόρτωση γεωλογικῶν δεδομένων…','Τὰ δεδομένα δὲν εἶναι διαθέσιμα.','Ἐντὸς περιόδου δραστηριότητας','Σχηματισμένη ἔκταση','Διατηροῦνται οἱ κορυφὲς EarthByte. Οἱ παλαιὲς θέσεις προκύπτουν ἀπὸ περιστροφὲς GPlates.','Σύγχρονο πλέγμα LITHO1.0 1°. Προβολὴ στὰ 0 Ma ἢ στὸν σημερινὸ χάρτη.','Προβολὴ σύγχρονης ἀσθενοσφαίρας','Πρώτη ἐμφάνιση στὴν πηγή','Κορυφὲς τῆς πηγῆς','Γεωλογικὸ ἐμβαδόν','Ἐκτίμηση ὄγκου','Κλεῖστε τὶς πληροφορίες','Κάλυψη καὶ χρονολογικὴ τεκμηρίωση'],
};

const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const hyperlink=(label,href)=>Object.assign(node('a',label),{href,target:'_blank',rel:'noopener'});
const isDuring=(row,age)=>row?.rangeMa&&row.rangeMa[0]>=age&&age>=row.rangeMa[1];
const nonEmpty=value=>value!=null?value:null;
const reference=(source)=>Object.assign(hyperlink(source.label,source.href),{title:source.locator??''});

export function mountIgneous(host,{language,requestDraw,popup,getState,focusModern,focusAge,focusPresent}){
 const heading=node('h2'),layer=node('input'),more=node('input'),layerText=node('span'),moreText=node('span');
 layer.id='igneous-provinces';more.id='igneous-volcanic-products';layer.type=more.type='checkbox';
 const labelled=(input,text)=>{
  const label=node('label');
  if(input.type==='checkbox'){label.className='check';label.append(input,text);}
  else label.append(text,input);
  return label;
 };
 const picker=node('select'),pickText=node('span');picker.id='igneous-province-select';
 const modern=node('button'),historical=node('button'),download=node('button'),raw=hyperlink('',archive);
 const actions=node('div');actions.className='igneous-actions';actions.append(modern,historical,download,raw);
 const status=node('p'),description=node('p'),legend=node('div'),legendLabel=node('span');
 const asthenosphere=node('select'),asthenosphereText=node('span'),explain=node('p'),present=node('button');
 const depthTitle=node('h3'),references=node('p');
 asthenosphere.id='asthenosphere-field';
 present.id='asthenosphere-present';
 present.className='asthenosphere-present';
 asthenosphere.setAttribute('aria-describedby','asthenosphere-note');
 explain.id='asthenosphere-note';
 for(const name of ['off','depth','speed'])asthenosphere.add(new Option('',name));
 references.className='igneous-actions fine';legend.className='igneous-legend';
 for(const element of [status,description,explain])element.className='fine muted';
 status.setAttribute('role','status');
 references.append(hyperlink('Ernst · Cambridge',lipCatalogSources.ernst.href),hyperlink('USGS',lipCatalogSources.usgsColumbia.href),
  hyperlink('EarthByte',earthByte),hyperlink('LITHO1.0',lithoCitation));
 for(const button of [modern,historical,download,present])button.type='button';
 host.append(heading,labelled(layer,layerText),labelled(more,moreText),labelled(picker,pickText),actions,status,description,
  depthTitle,labelled(asthenosphere,asthenosphereText),legend,legendLabel,explain,present,references);
 let data,litho,loading,lithoLoading,failed=false,selected,rendered=[],sites=[],frame,projection;
 const footprints=new Map(),otherFootprints=new Map(),paintLitho=makeAsthenospherePainter();
 const text=()=>words[language()]??words.en;
 const name=row=>row.name[language()]??row.name.en;
 const current=()=>cenozoicLips.find(row=>row.id===picker.value);
 const displayNumber=(n,digits=3)=>new Intl.NumberFormat(language(),{maximumFractionDigits:digits}).format(n);
 const frameAge=(state)=>state.mode==='modern'?0:state.age;
 const published=(row)=>footprints.get(row.id)??[];
 function referencesFor(row){
  return row.sources.map(id=>reference(lipCatalogSources[id]));
 }
 function load(){
  if(!data&&!loading){
   failed=false;
   loading=loadIgneousGeometry().then(value=>{
    data=value;
    for(const row of cenozoicLips){
     footprints.set(row.id,sourceFootprints(row,data));
     otherFootprints.set(row.id,data.volcanic.features.filter(feature=>igneousMatches(row,feature)));
    }
    requestDraw();
   }).catch(()=>{failed=true;}).finally(()=>{loading=null;refresh();});
  }
  if(asthenosphere.value!=='off'&&!litho&&!lithoLoading){
   failed=false;
   lithoLoading=loadAsthenosphere().then(value=>{litho=value;requestDraw();})
    .catch(()=>{failed=true;}).finally(()=>{lithoLoading=null;refresh();});
  }
  refresh();requestDraw();
 }
 function localize(){
  const copy=text(),prior=picker.value;
  heading.textContent=copy[0];layerText.textContent=copy[1];moreText.textContent=copy[2];pickText.textContent=copy[3];
  [modern.textContent,historical.textContent,download.textContent,raw.textContent]=copy.slice(4,8);
  depthTitle.textContent=copy[8];asthenosphereText.textContent=copy[8];
  [...asthenosphere.options].forEach((option,i)=>{option.textContent=copy[9+i];});
  picker.replaceChildren(new Option('—',''),...cenozoicLips.map(row=>new Option(name(row),row.id)));
  picker.value=prior||'';
  description.textContent=copy[24];explain.textContent=copy[25];present.textContent=copy[26];
  refresh();
 }
 function refresh(){
  const state=getState(),age=frameAge(state),copy=text(),field=asthenosphere.value;
  const row=current();
  modern.disabled=!row||!published(row).length&&!row.centre&&!row.localities?.length;
  historical.disabled=!row;
  download.disabled=!data;
  asthenosphere.disabled=age!==0;
  present.hidden=age===0;
  legend.hidden=legendLabel.hidden=field==='off'||age!==0;
  if(!legend.hidden){
   const settings=asthenosphereLegend(field);
   legend.style.background=settings.gradient;
   legendLabel.textContent=settings.values.map(value=>displayNumber(value)).join(' · ')+' '+settings.unit;
  }
  const next=loading||lithoLoading?copy[20]:failed?copy[21]:row&&state.age>0?
   (isDuring(row,state.age)?copy[22]:row.rangeMa&&state.age<row.rangeMa[1]?copy[23]:''):'';
  if(status.textContent!==next)status.textContent=next;
 }
 function rowPosition(row){
  const bbox=row.bounds??geometryBounds(published(row)),fitted=mapBoundsCentre(bbox);
  if(fitted)return fitted;
  const [longitude,latitude]=row.centre??row.localities?.[0]?.coordinates??[];
  return Number.isFinite(longitude)&&Number.isFinite(latitude)?{longitude,latitude,span:10}:null;
 }
 function buildRowInfo(row,newlyChosenShape){
  const copy=text(),body=node('div'),list=node('dl');
  list.className='igneous-metrics';
  const quantity=(value,unit='')=>value==null?copy[18]:displayNumber(value)+unit;
  const range=(values,unit)=>values?values.map(value=>quantity(value)).join('–')+' '+unit:copy[18];
  const add=(label,value)=>list.append(node('dt',label),node('dd',value));
  if(row){
   const bounds=nonEmpty(row.bounds??geometryBounds(published(row)));
   add(copy[12],bounds?[bounds[0],bounds[1],bounds[2],bounds[3]].map(n=>displayNumber(n,6)+'°').join(', '):copy[18]);
   add(copy[13],row.centre?row.centre.map(n=>displayNumber(n,6)+'°').join(', '):copy[18]);
   add(copy[14],range(row.rangeMa,'Ma'));
   const pulses=[row.pulseMa,...row.secondaryPulsesMa??[]].filter(Boolean);
   add(copy[15],pulses.length?pulses.map(pulse=>range(pulse,'Ma')).join(' · '):copy[18]);
   const volume=row.volumeRangeKm3?range(row.volumeRangeKm3,'km³'):quantity(row.volumeKm3,' km³');
   add(copy[16],volume);
   if(row.areaKm2!=null)add(copy[29],quantity(row.areaKm2,' km²'));
   body.append(list);
   if(row.pulseSummary)body.append(node('p',row.pulseSummary[language()]??row.pulseSummary.en));
   if(row.volumeScope)body.append(node('p',row.volumeScope));
   if(row.areaScope)body.append(node('p',row.areaScope));
   for(const part of row.localities??[]){
    const site=node('p',copy[19]+' · '+(part.label??part.name??''));
    const coordinates=part.coordinates??part.point;
    if(coordinates)site.append(' '+coordinates.map(n=>displayNumber(n,6)+'°').join(', '));
    body.append(site);
   }
   body.append(node('strong',copy[17]),node('p',row.geodynamics[language()]??row.geodynamics.en));
   const refs=node('div');refs.className='igneous-actions';refs.append(...referencesFor(row));body.append(refs);
  }
  if(newlyChosenShape){
   const {featureValidTimeMa,sourceDescription,nativeVertexCount,source}=newlyChosenShape.properties;
   if(!row)body.append(list);
   add(copy[27],quantity(featureValidTimeMa[0],' Ma'));add(copy[28],quantity(nativeVertexCount));
   if(sourceDescription)body.append(node('p',sourceDescription));
   body.append(hyperlink('EarthByte '+source,source==='whittaker'?data.primary.source.paper:data.volcanic.source.paper));
  }
  return body;
 }
 function show(row,feature,{at,from}={}){
  selected=row?.id;
  if(row)picker.value=row.id;
  popup.present('igneous',row?name(row):feature.properties.sourceName,buildRowInfo(row,feature),{at,from});
  refresh();requestDraw();
 }
 picker.addEventListener('change',()=>{
  const row=current();
  if(row){layer.checked=true;load();show(row,null,{from:picker});}
  else{selected=null;popup.close('igneous');requestDraw();}
 });
 modern.addEventListener('click',()=>{
  const row=current(),point=rowPosition(row);
  if(point){layer.checked=true;focusModern(point);show(row,null,{from:modern});}
 });
 historical.addEventListener('click',()=>{
  const row=current();if(!row)return;
  layer.checked=true;load();
  const mapped=data?shapesAt(row,createIgneousRotation(row.anchorMa,data.rotation)):[];
  focusAge(row.anchorMa,mapBoundsCentre(geometryBounds(mapped)));
  show(row,null,{from:historical});
 });
 present.addEventListener('click',()=>{
  if(asthenosphere.value==='off')asthenosphere.value='depth';
  focusPresent();
  load();
 });
 download.addEventListener('click',()=>{
  if(!data)return;
  const features=[];
  const catalog=cenozoicLips.map(row=>{
   const shapes=published(row);
   const bbox=row.bounds??geometryBounds(shapes);
   for(const shape of shapes)features.push({...shape,properties:{...shape.properties,provinceId:row.id}});
   return {...row,bounds:bbox,boundsProvenance:row.bounds?'catalogue source':bbox?'EarthByte unsimplified coordinates':null,
    boundsCrs:'OGC:CRS84',footprintIds:shapes.map(shape=>shape.id),units:{age:'Ma',volume:'km3',area:'km2'}};
  });
  const collection={type:'FeatureCollection',coordinateOrder:'longitude, latitude',features,catalogue:catalog,
   sources:{...lipCatalogSources,whittaker:data.primary.source,johansson:data.volcanic.source}};
  const href=URL.createObjectURL(new Blob([JSON.stringify(collection)],{type:'application/geo+json'}));
  const anchor=Object.assign(node('a'),{href,download:'liveorca-cenozoic-igneous-provinces.geojson'});
  anchor.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
 });
 for(const input of [layer,more,asthenosphere])input.addEventListener('change',load);

 function shapesAt(row,rotate){
  const atAge=features=>features.flatMap(feature=>{
   const geometry=rotate(feature);
   return geometry?[{row,feature,geometry}]:[];
  });
  const main=atAge(published(row));
  return main.length?main:atAge(otherFootprints.get(row.id)??[]);
 }
 function buildFrame(age,mapped,extras){
  const rotate=createIgneousRotation(age,data.rotation);
  const visible=new Map();
  if(mapped)for(const row of cenozoicLips)for(const item of shapesAt(row,rotate))visible.set(item.feature.id,item);
  const additional=[...(mapped?data.primary.features:[]),...(extras?data.volcanic.features:[])];
  for(const feature of additional){
   if(visible.has(feature.id))continue;
   const geometry=rotate(feature);
   if(geometry)visible.set(feature.id,{feature,geometry});
  }
  return [...visible.values()];
 }
 function paintLips(ctx,camera,age,mapped,extras,highlight){
  if(!data||!mapped&&!extras){rendered=[];sites=[];projection=null;return;}
  const key=[age,mapped,extras].join('/');
  if(frame?.key!==key){frame={key,items:buildFrame(age,mapped,extras)};projection=null;}
  const cameraKey=[camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  if(projection!==cameraKey){
   projection=cameraKey;
   const view={...camera,reliefScale:0,reliefAt:null};
   rendered=frame.items.map(item=>({...item,path:geographicShape(item.geometry,view).path}));
   sites=age===0&&mapped?cenozoicLips.flatMap(row=>(row.localities??[]).flatMap(site=>{
    if(!site.coordinates)return [];
    const p=projectPoint(...site.coordinates,view);
    return p.visible?[{row,p}]:[];
   })):[];
  }
  ctx.save();ctx.lineJoin='round';
  for(const {row,feature,path} of rendered){
   const emphasis=highlight&&row?.id===highlight;
   ctx.fillStyle=emphasis?'#ffe78066':row?'#ee935948':'#c39cd43d';
   ctx.strokeStyle=emphasis?'#ffe680':isDuring(row,age)?'#ffd388':feature.properties.source==='whittaker'?'#ed9870':'#bc95d6';
   ctx.lineWidth=emphasis?2.2:row?1.3:.75;
   ctx.fill(path,'evenodd');ctx.stroke(path);
  }
  for(const {row,p} of sites){
   ctx.beginPath();ctx.arc(p.x,p.y,highlight===row.id?5:3.5,0,Math.PI*2);
   ctx.fillStyle='#ffe6a4';ctx.fill();ctx.strokeStyle='#493525';ctx.lineWidth=1;ctx.stroke();
  }
  ctx.restore();
 }
 let hit;
 function activate(at){
  const site=sites.find(({p})=>Math.hypot(p.x-at.x,p.y-at.y)<=7);
  if(site){show(site.row,null,{at});return true;}
  if(!rendered.length)return false;
  hit??=document.createElement('canvas').getContext('2d');hit.lineWidth=8;
  const item=rendered.findLast(({path})=>hit.isPointInPath(path,at.x,at.y,'evenodd')||hit.isPointInStroke(path,at.x,at.y));
  if(!item)return false;
  show(item.row,item.feature,{at});return true;
 }
 localize();
 return {
  paint(ctx,camera,state){
   const age=frameAge(state);
   if(age===0)paintLitho(ctx,camera,litho,asthenosphere.value);
   paintLips(ctx,camera,age,layer.checked,more.checked,selected);
   refresh();
  },
  activate,localize,
  setAsthenosphere(value){
   asthenosphere.value=value;
   if(value==='off'){refresh();requestDraw();}
   else load();
  },
  sample(point,state){
   const field=asthenosphere.value;
   if(!litho||frameAge(state)!==0||field==='off')return null;
   return {value:sampleAsthenosphere(litho,point,field),unit:asthenosphereLegend(field).unit,label:text()[field==='depth'?10:11]};
  },
  snapshot(){
   const mapped=layer.checked,extras=more.checked,field=asthenosphere.value,highlight=selected,state=getState();
   return (ctx,camera,scenario)=>{
    const age=state.mode==='modern'?0:scenario.age;
    if(age===0)paintLitho(ctx,camera,litho,field);
    const displayed=[rendered,sites,frame,projection];
    paintLips(ctx,camera,age,mapped,extras,highlight);
    [rendered,sites,frame,projection]=displayed;
   };
  },
 };
}
