import {markStandardStrata,renderStandardStrata,renderStrataShelf} from './strata-shelf.mjs';
import {createGlacialIceOverlay,iceMarginRange} from './paleomap-glacial-ice.mjs';
import {deglacialWindow,glacialWindow,mountGlacialCycles} from './paleomap-glacial.mjs';
import {mountHoloceneValidation} from './paleomap-holocene-validation.mjs';
import {mountModernWeather} from './paleomap-weather.mjs';
import {mountTectonics} from './paleomap-tectonics.mjs';
import {mountAralObservations} from './paleomap-aral-observations.mjs';
import {createMapRegionPopup} from './paleomap-region-popup.mjs';
import {mountIgneous} from './paleomap-igneous.mjs';
import {createUpliftLayers} from './paleomap-uplift.mjs';
import {messinianRefloodAge,messinianWindow,mountMessinian} from './paleomap-messinian.mjs';
import {mountCoastalEcology} from './paleomap-coastal-ecology.mjs';
import {mountPlateModel} from './paleomap-plate-model.mjs';
import {createSphericalCurrents} from './paleomap-spherical-currents.mjs';
import {mountNeoproterozoicGlaciations} from './paleomap-neoproterozoic-glaciations.mjs';
import {mountNeoproterozoicOceans} from './paleomap-neoproterozoic.mjs';
import {createDeepOceans} from './paleomap-deep-oceans.mjs';
import {createDeepFossils} from './paleomap-deep-fossils.mjs';
import {deepPeriods} from './paleomap-deep-geology.mjs';
import {createRiverNetwork} from './paleomap-river-network.mjs';
import {createCirculationLayers} from './paleomap-circulation.mjs';
import {createClimateLayers,OLD_CLIMATE_LIMIT} from './paleomap-climate.mjs';
import {bestFossil,distributionCenter,findTaxa,livingRegionName,makeTaxonIndex,observationGrid,observationGridURL,observationPeriod,observationPeriods,overlapsAge,paintObservationGrid,taxonKey} from './paleomap-taxa.mjs';
import {correctFossilLocalities} from './paleomap-locality-corrections.mjs';
import {createHabitatScenarios} from './paleomap-scenarios.mjs';
import {mountRegionalContext} from './paleomap-regional-context.mjs';
import {createLakeHistory} from './paleomap-lake-history.mjs';
import {createLakeOverlays} from './paleomap-lake-overlays.mjs';
import {mountPaleomapExport} from './paleomap-export.mjs';
import {mountWhaleFeedback} from './whale-feedback.mjs';
import {prepareTemporalModel} from './paleomap-model.mjs';
import {learnedFit} from './paleomap-ml-fit.mjs';
import {deepLearnedFit} from './paleomap-ml-deep-fit.mjs';
import {loadPrecambrianModel,reconstructPrecambrian,reconstructPrecambrianPoint,paintPrecambrian,precambrianSource} from './paleomap-precambrian.mjs';
import {loadModernSatellite,MODERN_SATELLITE} from './modern-satellite.mjs';
import {marineAt} from './paleomap-modern-water.mjs';
import {selectTemporalWindow} from './paleomap-window.mjs';
import {bindGlobeRelief,makeReliefRenderer,mapCamera,projectPoint,locatePoint,heightAt} from './paleomap-renderer.mjs';
import {pressureAtDepth,pressureGradient,pressureTicks} from './paleomap-pressure.mjs';
import {arcgisHref,coordinateText,mapGraticule,moveMapView,paintGraticule,readMapView,writeMapView} from './paleomap-geography.mjs';
import {detailPoint} from './paleomap-coordinate-detail.mjs';
import {localTaxonAliases,localTaxonName,greekTaxonKey} from './taxon-labels.mjs';
import {geologicalName,openGeologyContext} from './geology-context.mjs';
import {mapLanguage,mapCopy,mapContinent,mapRank,localizeMapDocument} from './paleomap-i18n.mjs';

const $=id=>document.getElementById(id);
const root=new URL('./data/paleomap/',import.meta.url);
const params=new URLSearchParams(location.search);
const chronologyRanks=[['period','chronoPeriod'],['epoch','chronoEpoch'],['age','chronoStage']];
const span={
 ice:deglacialWindow,glacial:glacialWindow,deep:{younger:0,older:precambrianSource.older},miocene:{younger:7.246,older:15.98},all:{younger:0,older:55},messinian:messinianWindow,
 baikal:{younger:0,older:34},greatLakes:{younger:0,older:.022},pebas:{younger:0,older:24},
 blackSea:{younger:0,older:.020},caspianSea:{younger:0,older:.036},aralSea:{younger:0,older:.018},
};
const lakeViews={
 baikal:{longitude:108,latitude:53.4,zoom:13,age:25},
 greatLakes:{longitude:-84,latitude:44.7,zoom:6,age:.0125},
 pebas:{longitude:-71,latitude:-4,zoom:5,age:14.9},
 messinian:{longitude:15,latitude:38,zoom:4.4,age:5.55},
 blackSea:{longitude:30.85,latitude:45.55,zoom:14,age:.0089},
 caspianSea:{longitude:44.88,latitude:48.27,zoom:11,age:.016},
 aralSea:{longitude:60,latitude:45.12,zoom:13,age:0},
};
const scenes={
 cryogenian:{extent:'deep',age:690,longitude:52,latitude:-14,zoom:1.18,key:'presetCryogenian',plates:true},
 messinian:{extent:'messinian',...lakeViews.messinian,longitude:4,key:'presetMessinian'},
 glacial:{extent:'ice',age:.021,longitude:-42,latitude:60,zoom:1.52,key:'presetGlacial'},
 present:{extent:'all',age:0,longitude:-143,latitude:38,zoom:1.26,key:'presetPresent'},
};
const requestedScene=params.get('preset');
const preset=Object.hasOwn(scenes,requestedScene)?scenes[requestedScene]:null;
const requestedExtent=params.get('extent');
const initialExtent=Object.hasOwn(span,requestedExtent)?requestedExtent:preset?.extent??(
 Number(params.get('age'))>55||!params.has('age')&&!params.has('taxon')?'deep':'all');
const requestedAge=params.get('age');
const initialPreset=preset?.extent===initialExtent&&(requestedAge===null||Number(requestedAge)===preset.age)?preset:null;
const initialLake=lakeViews[initialExtent];
const iceExtent=value=>value==='ice'||value==='glacial';
const defaultProjection=(extent,taxon)=>taxon||lakeViews[extent]||extent==='deep'||iceExtent(extent)?'globe':'flat';
const initialView=readMapView(params);
const initialCamera=initialPreset??initialLake;
if(initialCamera&&!params.has('lon')&&!params.has('lat'))Object.assign(initialView,{
 longitude:initialCamera.longitude,latitude:initialCamera.latitude,zoom:initialCamera.zoom,
});
const defaultField='pressure';
const requestedField=params.get('field');
const defaultMethod='learned';
const requestedMethod=params.get('method');
const state={
 lang:mapLanguage(params.get('lang')),age:initialPreset?.age??initialLake?.age??(initialExtent==='deep'?0:initialExtent==='ice'?.021:span[initialExtent].older),precision:['glacial','messinian'].includes(initialExtent)?.001:span[initialExtent].older<.1?.0001:.1,extent:initialExtent,method:['linear','variational','learned'].includes(requestedMethod)?requestedMethod:defaultMethod,
 field:['terrain','difference','pressure','basin'].includes(requestedField)?requestedField:initialPreset?'terrain':defaultField,mode:'paleo',
 projection:params.get('projection')==='flat'?'flat':params.get('projection')==='globe'||initialPreset?'globe':defaultProjection(initialExtent,params.has('taxon')),...initialView,graticule:true,grid:null,modern:null,
 scene:initialPreset?requestedScene:null,
 training:null,records:[],filtered:[],groups:[],markerZones:[],selected:null,taxon:params.get('taxon')||'',
 country:'',activeOnly:params.get('scope')!=='world',taxonView:params.get('taxonView')==='living'?'living':'fossils',
 playing:false,frame:0,camera:null,reliefScale:[1,12,30].includes(Number(params.get('relief')))?Number(params.get('relief')):12,
};
if(params.get('mode')==='modern')state.mode='modern';
const initialize=Number(params.get('age'));
if(params.has('age')&&Number.isFinite(initialize))state.age=Math.max(span[state.extent].younger,Math.min(span[state.extent].older,initialize));
const t=(key,values)=>mapCopy(key,state.lang,values);
let namesByRegion,numbers;
const format=(value,max=2)=>{
 if(!numbers.has(max))numbers.set(max,new Intl.NumberFormat(state.lang,{maximumFractionDigits:max}));
 return numbers.get(max).format(value);
};
const date=(value, max=4)=>format(value,max)+' Ma';
const text=(type,value)=>Object.assign(document.createElement(type),{textContent:value});
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const key=value=>/\p{Script=Greek}/u.test(value)?greekTaxonKey(value):String(value??'').normalize('NFKC').replaceAll('_',' ').trim().toLowerCase();
const sourcePath=file=>new URL(file,root).href;
const countryName=code=>namesByRegion.of(code)||code;
const region=row=>row.countryCode?countryName(row.countryCode):row.marineRegion||t('noCountry');
const local=name=>localTaxonName(name,state.lang);
const modelName=name=>/^scotese/i.test(name||'')?'Scotese 2021':/^gplates/i.test(name||'')?'GPlates 2013':name||t('unavailable');
const precisionDigits=()=>Math.round(-Math.log10(state.precision));
const axes={zh:['北','南','东','西'],en:['N','S','E','W'],de:['N','S','O','W'],el:['Β','Ν','Α','Δ']};
const coordinate=(latitude,longitude)=>{
 const cardinals=axes[state.lang];
 return format(Math.abs(latitude),6)+'° '+cardinals[latitude<0?1:0]+' · '+format(Math.abs(longitude),6)+'° '+cardinals[longitude<0?3:2];
};
const pointFor=row=>state.mode==='modern'?[row.latitude,row.longitude]:[row.paleoLatitude,row.paleoLongitude];
const rangeLabel=row=>date(row.oldestMa)+' – '+date(row.youngestMa);
const hasPoint=row=>pointFor(row).every(Number.isFinite);
const sourceLink=(label,href)=>{
 const a=text('a',label);a.href=href;a.target='_blank';a.rel='noopener';return a;
};
const fetchJSON=async file=>{
 const response=await fetch(sourcePath(file));
 if(!response.ok)throw Error('HTTP '+response.status+' · '+file);
 return response.json();
};

const map=$('map-stage');
const weather=mountModernWeather($('modern-weather'),{
 getPoint:()=>pinnedPoint??state,
 getLanguage:()=>state.lang,
 isModern:()=>state.mode==='modern'||state.age===0,
});
const glacialIce=createGlacialIceOverlay({onChange(){glacial.refresh();scheduleDraw();}});
const glacial=mountGlacialCycles($('glacial-cycles'),{
 iceInfo:age=>state.mode==='paleo'?glacialIce.info(age):[],
 onIceChange(){scheduleDraw();},
 onWindow(limit){
  stopPlayback();
  const desired=limit===40?'ice':'glacial';
  if(state.extent!==desired)updateExtent(desired);
  persist();
 },
 onPick(age){
  stopPlayback();
  if(!iceExtent(state.extent)||state.extent==='ice'&&age>.04)updateExtent(age<=.04?'ice':'glacial');
  setMode('paleo');
  setAge(age,{exact:true});
  persist();
 },
});
const paintHoloceneValidation=mountHoloceneValidation($('holocene-validation'),()=>state.lang);
const regionPopup=createMapRegionPopup(map,{language:()=>state.lang});
const renderer=makeReliefRenderer($('relief'));
const overlay=$('points').getContext('2d');
const modernCredit=sourceLink('',MODERN_SATELLITE.href);modernCredit.className='modern-credit';modernCredit.hidden=true;
$('ramp').after(modernCredit);
const pressureScale=text('div','');pressureScale.className='pressure-scale';
const pressureBar=text('div','');pressureBar.className='pressure-bar';pressureBar.style.background=pressureGradient;
const pressureMarks=pressureTicks.map(value=>{
 const mark=text('span','');mark.style.setProperty('--position',100*value/pressureTicks.at(-1)+'%');
 pressureBar.append(mark);return mark;
});
const pressureNote=text('small','');pressureNote.className='pressure-note';
const pressureSource=sourceLink('','https://oceanservice.noaa.gov/facts/pressure.html');
pressureScale.append(pressureBar,pressureNote,pressureSource);
$('ramp').after(pressureScale);
const presentModel=prepareTemporalModel([0,1],0);
let presentGrid,presentLoad;
let manifest,deepManifest,precambrianModel,precambrianLoad,precambrianFrame,cratonModel,cratonLoad,cratonFrame,gridIssue='',probe=null,pinnedPoint=null,queued=0,lastSize='',seekPosition;
let viewTimer=0,profiles,recentSpecies,profileRequest,bubbleOpen=false,bubbleSites=[],bubbleTrigger=null;
let ageInteracted=false,playbackRequest=0,playbackRasters,playbackError=false,playAge,playStamp,clockStamp,playStarted,playMarkerUntil=0;
let intervals=[],windowAges=[],windowKey='',fullTimer=0,selectedModel;
const previewRasters=new Map(),fullRasters=new Map(),deepRasters=new Map();
const tectonics=mountTectonics($('tectonics-panel'),{getState:()=>state,scheduleDraw});
const circulation=createCirculationLayers($('circulation-layers'),{requestDraw:scheduleDraw,currentVisible:true});
const climate=createClimateLayers($('climate-layers'),{requestDraw:scheduleDraw,language:state.lang});
const currentParticles=createSphericalCurrents($('deep-current-particles'));
const neoGlaciations=mountNeoproterozoicGlaciations($('neoproterozoic-glaciations'),{
 language:state.lang,setAge(age){stopPlayback();setAge(age,{exact:true});persist();},
});
const earlyOceans=mountNeoproterozoicOceans($('neoproterozoic-ocean-layers'),$('deep-ocean-layer-badge'),{
 requestDraw:scheduleDraw,language:state.lang,popup:regionPopup,preferences:params,onPreferenceChange:persist,pickCurrent:currentParticles.pick,
});
const deepOceans=createDeepOceans($('deep-oceans'),{
 requestDraw:scheduleDraw,language:state.lang,popup:regionPopup,pickCurrent:currentParticles.pick,
 focusEvidence(record){
  const center=reconstructPrecambrianPoint(precambrianModel,state.age,record.plate,record.point);
  if(center){earlyOceans.showPlates();stopPlayback();setProjection('globe');centerRegion(center,2.15);}
 },
});
const deepFossils=createDeepFossils($('deep-fossils'),{requestDraw:scheduleDraw,language:state.lang});
const plates=mountPlateModel($('plate-model'),{
 language:()=>state.lang,requestDraw:scheduleDraw,popup:regionPopup,temperature:point=>climate.sample(point),
 showClimate:()=>{
  const controls=$('climate-layers').querySelector('details');
  if(!controls)return;
  controls.open=true;
  const select=controls.querySelector('select');
  if(select.value==='off'){select.value='annual';select.dispatchEvent(new Event('change'));}
  controls.scrollIntoView({block:'nearest'});
 },
});
const igneous=mountIgneous($('igneous-geology'),{
 language:()=>state.lang,requestDraw:scheduleDraw,popup:regionPopup,getState:()=>state,
 focusModern(point){
  stopPlayback();setAge(0,{exact:true});setMode('modern');setProjection('globe');
  if(point)centerRegion(point,clamp(38/Math.max(1,point.span),1.4,16));
 },
 focusAge(age,point){
  stopPlayback();
  if(age>span[state.extent].older||age<span[state.extent].younger)updateExtent(age>55?'deep':'all');
  setMode('paleo');setProjection('globe');setAge(age,{exact:true});
  if(point)centerRegion(point,clamp(38/Math.max(1,point.span),1.4,16));
  else persist();
 },
 focusPresent(){stopPlayback();setAge(0,{exact:true});setMode('modern');persist();},
});
const uplift=createUpliftLayers($('uplift-geology'),{
 requestDraw:scheduleDraw,popup:regionPopup,language:state.lang,
 onFocus({longitude,latitude,zoom}){stopPlayback();centerRegion({longitude,latitude},zoom);},
});
const messinian=mountMessinian($('messinian-crisis'),{
 language:()=>state.lang,requestDraw:scheduleDraw,popup:regionPopup,
 focus(age){
  stopPlayback();
  if(state.extent!=='messinian'){
   updateExtent('messinian');
   lakeOverlays.show('messinian');
   setMode('paleo');setProjection('globe');
   centerRegion(lakeViews.messinian,lakeViews.messinian.zoom);
  }
  setAge(age,{exact:true});persist();
 },
});
const ecology=mountCoastalEcology($('coastal-ecology'),{
 language:()=>state.lang,requestDraw:scheduleDraw,popup:regionPopup,
 onFossilAge(age,point){
  stopPlayback();
  if(age>span[state.extent].older||age<span[state.extent].younger)updateExtent(age>55?'deep':'all');
  setMode('paleo');setProjection('globe');setAge(age,{exact:true});centerRegion(point,8);
 },
});
const habitat=createHabitatScenarios($('habitat-scenarios'),{requestDraw:scheduleDraw,onFocus:point=>centerRegion(point,8)});
const lakeOverlays=createLakeOverlays($('lake-overlays'),{requestDraw:scheduleDraw,popup:regionPopup,language:state.lang});
const aralObservations=mountAralObservations($('aral-observations'),{
 language:()=>state.lang,requestDraw:scheduleDraw,popup:regionPopup,
 revealPresent:()=>{stopPlayback();setAge(0,{exact:true});setMode('modern');persist();},
});
const rivers=createRiverNetwork($('lake-overlays'),{requestDraw:scheduleDraw,language:state.lang});
if(lakeViews[state.extent])lakeOverlays.show(state.extent);
const regional=mountRegionalContext($('regional-context'),{onJump({age,longitude,latitude,layer,zoom,featureId,from}){
 stopPlayback();
 if(layer&&lakeViews[layer]){
  updateExtent(layer);
  lakeOverlays.show(layer);
  setProjection('globe');
 }
 if(age!==undefined){
  if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent(age>55?'deep':'all');
  setMode('paleo');setAge(age,{exact:true});
  if(longitude!==undefined)centerRegion({longitude,latitude},zoom??2.35);
  else persist();
  if(featureId)lakeOverlays.inspectFeature(featureId,state.age,from);
 }else{setMode('modern');centerRegion({longitude,latitude},7);}
}});
const lakeHistory=createLakeHistory($('lake-history'),{requestDraw:scheduleDraw,language:state.lang,focus({age,longitude,latitude,zoom}){
 stopPlayback();
 const region=longitude>0?'baikal':'greatLakes';
 if(age<=span[region].older)updateExtent(region);
 if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent('all');
 lakeOverlays.show(region);
 setAge(age,{exact:true});
 setMode(age===0?'modern':'paleo');
 setProjection('globe');
 centerRegion({longitude,latitude},zoom);
}});
const feedback=mountWhaleFeedback($('map-whale-feedback'),{language:()=>state.lang});
const movie=mountPaleomapExport($('paleomap-export'),{language:()=>state.lang,snapshot:exportSnapshot});

function snap(value) {
 const {younger,older}=span[state.extent];
 const snapped=Math.round(value/state.precision)*state.precision;
 return clamp(Number(snapped.toFixed(precisionDigits())),younger,older);
}

function setAge(value,{exact=false,refresh=true}={}){
 const {younger,older}=span[state.extent];
 if(!Number.isFinite(value))return;
 ageInteracted=true;
 if(playbackError){playbackError=false;mapStatus();}
 const age=exact?clamp(value,younger,older):snap(value);
 if(age===state.age)return;
 state.age=age;
 updateGridWindow();
 updateTimeline();
 if(refresh)refreshDiscoveries();
 scheduleDraw();
}

function updateTimeline(){
 weather.sync();
 syncLayerAvailability();
 const {younger,older}=span[state.extent];
 $('map-kicker').textContent=t(state.extent==='deep'?'deepKicker':'kicker');
 $('map-intro').textContent=t(state.extent==='deep'?'deepIntro':'intro');
 const activeScene=selectedScene();
 for(const button of $('map-presets').querySelectorAll('button'))button.setAttribute('aria-pressed',String(activeScene===button.dataset.preset));
 const age=state.age;
 neoGlaciations.update({age,mode:state.mode,extent:state.extent,language:state.lang});
 glacial.update(age,state.lang,{windowActive:iceExtent(state.extent),short:state.extent==='ice'});
 $('age').min=younger;$('age').max=older;$('age').value=age;
 const currentUnits=chronologyAt(age);
 const interval=currentUnits.map(localInterval).join(' · ');
 $('age').setAttribute('aria-valuetext',[date(age,12),interval].filter(Boolean).join(' · '));
 $('time-number').min=younger;$('time-number').max=older;
 if(document.activeElement!==$('time-number'))$('time-number').value=age;
 $('range-older').textContent=date(older);$('range-younger').textContent=date(younger);
 $('age-display').textContent=date(age,12);
 $('map-age-tag').textContent=format(age,12)+' Mya';
 showChronology(currentUnits);
 $('stage-select').value=currentUnits.find(unit=>unit.rank==='age')?.id??'';
 regional.refresh(age,state.lang);
 lakeHistory.update(age);
 markStandardStrata($('stages'),age);
 for(const button of $('source-slices').querySelectorAll('button'))button.setAttribute('aria-pressed',String(Number(button.value)===age));
 const ages=age>55?deepAges():manifest?.agesMa;
 const index=ages?.findIndex(anchor=>anchor>=age)??-1;
 $('generation').textContent=age>540?t('plateGeneration'):index<0?t('awaiting'):
  ages[index]===age?t(age===0&&manifest?.modernAnchor?'presentAnchor':'anchor'):
  t(state.method==='learned'||state.field==='difference'?'learnedBetween':'interpolation',{older:date(ages[index]),younger:date(ages[index-1])});
}

function showChronology(units){
 const group=$('map-chronostratigraphy');
 const signature=[state.lang,...units.map(unit=>unit.id)].join(':');
 if(group.dataset.units===signature)return;
 group.dataset.units=signature;
 group.replaceChildren(...units.map(unit=>{
  const entry=text('div',''),label=chronologyRanks.find(([rank])=>rank===unit.rank)[1];
  const value=text('dd',''),name=text('button',localInterval(unit));
  name.type='button';name.setAttribute('aria-haspopup','dialog');name.title=intervalRange(unit);
  name.addEventListener('click',()=>openGeologyContext(unit,state.lang));
  value.append(name);
  if(unit.rank==='age')value.append(text('small',intervalRange(unit)));
  entry.append(text('dt',t(label)),value);
  return entry;
 }));
}

function paintIntervals(){
 const {younger,older}=span[state.extent];
 renderStrataShelf($('all-map-strata'),{units:intervals,language:state.lang,older,younger,onSelect:unit=>{
  jumpIntoInterval(unit);
 }});
 renderStandardStrata($('stages'),{units:intervals,language:state.lang,older,younger,onSelect:jumpIntoInterval});
 const stageSelect=$('stage-select');
 const stages=intervals.filter(unit=>unit.rank==='age'&&unit.younger<older&&unit.older>younger)
  .sort((a,b)=>b.older-a.older);
 stageSelect.disabled=!stages.length;
 stageSelect.replaceChildren(new Option('—',''),...stages.map(unit=>new Option(localInterval(unit)+' · '+intervalRange(unit),unit.id)));
}

function jumpIntoInterval(unit,{midpoint}={}){
 const {younger,older}=span[state.extent];
 stopPlayback();
 setAge(midpoint??(Math.min(unit.older,older)+Math.max(unit.younger,younger))/2,{exact:true});
 persist();
}

function updateExtent(value){
 const previous=state.extent;
 const returning=previous==='deep'&&value!=='deep';
 if(previous!==value&&value==='ice')state.precision=.0001;
 else if(previous!==value&&['glacial','messinian'].includes(value))state.precision=.001;
 else if(previous!==value&&['ice','glacial','messinian'].includes(previous)&&span[value].older>=1)state.precision=.1;
 if(returning){
  state.field='terrain';
  $('field').value=state.field;
 }
 if(previous!==value)state.scene=null;
 state.extent=value;
 $('extent').value=value;
 const bounds=span[value];
 const precision=$('precision');
 for(const option of precision.options)option.disabled=Number(option.value)>=(bounds.older-bounds.younger)/5;
 if([...precision.options].some(option=>option.disabled&&Number(option.value)===state.precision))state.precision=.0001;
 precision.value=String(state.precision);
 state.age=clamp(state.age,bounds.younger,bounds.older);
 if(returning&&state.mode==='modern')setMode('paleo');
 paintIntervals();
 paintSourceSlices();
 updateGridWindow();
 updateTimeline();
 refreshDiscoveries();
 scheduleDraw();
}

function persist(){
 weather.sync();
 const url=new URL(location.href);
 url.searchParams.set('lang',state.lang);
 url.searchParams.set('age',state.age);
 writeMapView(url.searchParams,state);
 for(const [name,defaultValue] of [['projection',defaultProjection(state.extent,state.taxon)],['mode','paleo'],['field',defaultField],['method',defaultMethod]]){
  if(state[name]===defaultValue)url.searchParams.delete(name);else url.searchParams.set(name,state[name]);
 }
 if(state.taxon)url.searchParams.set('taxon',state.taxon);else url.searchParams.delete('taxon');
 if(state.taxon&&state.taxonView==='living')url.searchParams.set('taxonView','living');else url.searchParams.delete('taxonView');
 if(state.taxon&&state.taxonView==='living'&&livingPeriod!=='all')url.searchParams.set('observationPeriod',livingPeriod);
 else url.searchParams.delete('observationPeriod');
 if(!state.activeOnly)url.searchParams.set('scope','world');else url.searchParams.delete('scope');
 url.searchParams.set('extent',state.extent);
 const scene=selectedScene();
 if(scene)url.searchParams.set('preset',scene);else url.searchParams.delete('preset');
 if(state.reliefScale===12)url.searchParams.delete('relief');else url.searchParams.set('relief',state.reliefScale);
 earlyOceans.writePreferences(url.searchParams);
 history.replaceState(null,'',url);
}

function matchingTaxa(records){
 const query=key(state.taxon);
 const taxon=taxonIndex.get(taxonKey(state.taxon));
 const matched=taxon?.fossils??records.filter(record=>!query||taxonAliases(record).some(name=>name.includes(query)));
 return state.taxonView==='living'?[]:matched.filter(record=>!state.country||record.countryCode===state.country);
}

function taxonAliases(row){
 return row.mapAliases??=[row.taxon,localTaxonName(row.taxon,'zh'),...localTaxonAliases(row.taxon)].map(key);
}

function discoveryHeading(row){
 return row.locality||row.formation||[row.region,region(row)].filter(Boolean).join(' · ');
}

function refreshDiscoveries(){
 if(!state.records.length)return;
 const criteria=[state.taxon,state.country,state.taxonView].join('|');
 if(state.scenarioCriteria!==criteria){state.scenarioCriteria=criteria;state.scenarioMatches=matchingTaxa(state.records);}
 const matches=state.scenarioMatches;
 state.filtered=state.activeOnly?matches.filter(record=>record.oldestMa>=state.age&&record.youngestMa<=state.age):matches;
 const bySite=new Map();
 for(const row of state.filtered){
  const id=row.collectionId||row.occurrenceId;
  if(!bySite.has(id))bySite.set(id,{id,record:row,count:0,mappable:false});
  const item=bySite.get(id);
  item.count++;
  if(!item.mappable&&hasPoint(row)){item.record=row;item.mappable=true;}
 }
 state.groups=[...bySite.values()].sort((a,b)=>b.count-a.count||discoveryHeading(a.record).localeCompare(discoveryHeading(b.record),'zh'));
 if(state.selected&&!bySite.has(state.selected.id))state.selected=null;
 const mapped=state.groups.filter(item=>item.mappable).length;
 const missing=state.groups.length-mapped;
 $('occurrence-count').textContent=state.groups.length
  ? [t('occurrences',{count:format(state.filtered.length,0)}),t('sites',{count:format(state.groups.length,0)}),
     t('plotted',{count:format(mapped,0)}),missing?t('missing',{count:format(missing,0)}):''].filter(Boolean).join(' · ')
  : state.taxonView==='living'?t('taxonLiving'):t('noMatches');
 paintList();
 renderSite();
 scheduleDraw();
}

function paintList(){
 const list=$('discovery-list');
 const head=state.groups.slice(0,22);
 if(state.selected&&!head.some(item=>item.id===state.selected.id))head.unshift(state.selected);
 const buttons=head.map(item=>{
  const {record}=item;
  const button=text('button',discoveryHeading(record));
  button.type='button';
  button.dataset.site=item.id;
  button.setAttribute('aria-pressed',String(item.id===state.selected?.id));
  button.append(text('small',[region(record),local(record.taxon),item.count>1?t('count',{count:format(item.count,0)}):''].filter(Boolean).join(' · ')));
  button.addEventListener('click',()=>{
   locateRecord(item.record);
   if(state.selected)openFossil(state.selected,[state.selected],button);
  });
  return button;
 });
 list.replaceChildren(...buttons);
 if(state.groups.length>22)list.append(text('small',t('listLimit')));
}

function renderSite(){
 const panel=$('site-detail'),bubble=$('map-fossil-detail');
 panel.hidden=!state.selected;
 bubble.hidden=!state.selected||!bubbleOpen;
 if(!state.selected){bubbleOpen=false;return;}
 panel.replaceChildren(...siteContent());
 if(bubbleOpen)bubble.replaceChildren(...siteContent(true));
}

function siteContent(extended=false){
 const row=state.selected.record;
 const lines=[
  ['where',[mapContinent(row.continent,state.lang),region(row),row.region,row.county].filter(Boolean).join(' · ')],
  ['locality',row.locality],
  ['formation',row.formation||t('unavailable')],
  ['recordedAs',row.identifiedName!==row.taxon?row.identifiedName:''],
  ['recordAge',rangeLabel(row)],
  ['geologicalInterval',geologicalContext(row)],
  ['modernCoords',Number.isFinite(row.latitude)?coordinate(row.latitude,row.longitude):t('unavailable')],
  ['paleoCoords',Number.isFinite(row.paleoLatitude)?coordinate(row.paleoLatitude,row.paleoLongitude):t('noPaleo')],
  ['coordinateModel',Number.isFinite(row.paleoLatitude)?[modelName(row.paleoModel),Number.isFinite(row.paleoAgeMa)?date(row.paleoAgeMa):''].filter(Boolean).join(' · '):''],
 ];
 const facts=text('dl','');
 for(const [label,value] of lines)if(value)facts.append(text('dt',t(label)),text('dd',value));
 const name=local(row.taxon);
 const rank=mapRank(row.taxonRank,state.lang);
 const content=[text('h3',name),text('p',[name!==row.taxon?row.taxon:'',rank].filter(Boolean).join(' · ')),
  facts,sourceLink(t('openRecord'),row.sourceUrl)];
 if(row.locationNote){
  content.push(text('p',row.locationNote[state.lang]||row.locationNote.en),sourceLink(t('localityReference'),row.locationSource));
  if(row.coordinateSource)content.push(' · ',sourceLink(t('approximateCoordinates'),row.coordinateSource));
 }
 if(extended){
  const close=text('button',t('closeFossil'));close.type='button';close.className='close-fossil';
  close.addEventListener('click',()=>{
   bubbleOpen=false;renderSite();
   const marker=$('selected-map-marker');
   const listItem=[...$('discovery-list').children].find(button=>button.dataset.site===state.selected?.id);
   (bubbleTrigger?.isConnected?bubbleTrigger:!marker.hidden?marker:listItem||map).focus();
  });
  if(bubbleSites.length>1){
   const cluster=text('div','');cluster.className='fossil-cluster';
   cluster.setAttribute('aria-label',t('overlappingSites'));
   for(const item of bubbleSites){
    const button=text('button',discoveryHeading(item.record));
    button.type='button';
    button.setAttribute('aria-pressed',String(item.id===state.selected.id));
    button.addEventListener('click',()=>openFossil(item,bubbleSites,bubbleTrigger));
    cluster.append(button);
   }
   content.push(cluster);
  }
  const profile=profiles?.[key(row.taxon)];
  const evidence=text('div','');evidence.className='species-context';
  evidence.append(text('h4',t('speciesContext')));
  const classification=profile?.classification?.filter(node=>node.rank!=='species').map(node=>local(node.name)).join(' › ');
  if(classification)evidence.append(text('p',classification));
  const description=profile?.importance?.[state.lang]||profile?.importance?.en;
  if(description)evidence.append(text('p',description));
  const recent=recentSpecies?.get(key(row.taxon));
  const placement=key(row.taxon)==='tohoraonepu nihokaiwaiu'?t('tohoraonepuPlacement'):recent?.placement||profile?.placement;
  if(typeof placement==='string')evidence.append(text('p',placement));
  if(row.publication)evidence.append(text('p',row.publication));
  const evidenceSource=recent?.sourceURL||profile?.profileSource;
  if(evidenceSource)evidence.append(sourceLink(t('speciesSource'),evidenceSource));
  const atlas=new URL('./atlas.html',location.href);
  atlas.search=new URLSearchParams({lang:state.lang,tree:'cetacea-time',view:'radial',taxon:row.taxon});
  evidence.append(text('p',t('speciationAge')),sourceLink(t('lineageInAtlas'),atlas));
  const modern={latitude:row.latitude,longitude:row.longitude};
  if(Object.values(modern).every(Number.isFinite))evidence.append(sourceLink(t('arcgisDiscovery'),arcgisHref(modern,state.zoom)));
  content.unshift(close);content.push(evidence);
 }
 return content;
}

function recordAge(row){
 const coordinateAge=state.mode==='paleo'?row.paleoAgeMa:null;
 return Number.isFinite(coordinateAge)&&coordinateAge>=row.youngestMa&&coordinateAge<=row.oldestMa
  ?coordinateAge:(row.youngestMa+row.oldestMa)/2;
}

function geologicalContext(row){return intervalAt(recordAge(row));}

const localInterval=unit=>geologicalName(unit,state.lang);
const intervalRange=unit=>format(unit.older,5)+'–'+format(unit.younger,5)+' Ma';
function chronologyAt(age){
 return chronologyRanks.map(([rank])=>intervals.find(unit=>unit.rank===rank&&age<=unit.older&&
  (age>unit.younger||age===0&&unit.younger===0))).filter(Boolean);
}
function intervalAt(age){return chronologyAt(age).map(localInterval).join(' · ');}

function openFossil(item,sites=[item],trigger=map){
 void feedback.arm().then(()=>feedback.emit(item.id,{focused:true}));
 selectSite(item,false);
 bubbleSites=sites;
 bubbleTrigger=trigger;
 bubbleOpen=true;
 renderSite();
 const bubble=$('map-fossil-detail');
 bubble.focus({preventScroll:true});
 bubble.scrollIntoView({block:'nearest'});
 const read=async file=>{
  const response=await fetch(new URL('./data/'+file,import.meta.url));
  if(!response.ok)throw Error('Unavailable: '+file);
  return response.json();
 };
 profileRequest??=Promise.allSettled([
  read('taxon-profiles.json').then(data=>{profiles=data.profiles;renderSite();}),
  read('new-species-2024-26.json').then(data=>{
   recentSpecies=new Map(data.taxa.map(taxon=>[key(taxon.latinName),taxon]));renderSite();
  }),
 ]).then(results=>{if(results.some(result=>result.status==='rejected'))profileRequest=undefined;});
}

function selectSite(item,center){
 state.selected=item;
 if(center&&item.mappable){
  const [latitude,longitude]=pointFor(item.record);
  state.longitude=longitude;
  state.latitude=latitude;
  state.zoom=clamp(state.zoom,2.5,12);
  state.detail=null;
  pinnedPoint={longitude,latitude};
  persist();
 }
 paintList();
 renderSite();
 scheduleDraw();
}

function centerRegion({longitude,latitude},zoom){
 Object.assign(state,{longitude,latitude,zoom,detail:null});
 pinnedPoint={longitude,latitude};probe=null;
 scheduleDraw();persist();
}

let taxonSuggestions=[],taxonIndex=new Map(),taxaReady=false;
let observationState=null;
let livingPeriod=observationPeriod(params.get('observationPeriod'));
let datedLineages;
function loadDatedLineages(){
 if(datedLineages)return;
 datedLineages=new Map();
 const input=new URL('./data/cetacea-time.json',import.meta.url);
 void fetch(input).then(response=>response.ok?response.json():null).then(data=>{
  if(!data?.root)return;
  const pending=[data.root];
  while(pending.length){
   const node=pending.pop();
   if(node.children?.length){pending.push(...node.children);continue;}
   if(!Number.isFinite(node.treeAgeMa)||!Number.isFinite(node.length)||node.treeAgeMa>.0001)continue;
   const name=node.name.replaceAll('_',' ');
   datedLineages.set(taxonKey(name),{name,older:node.treeAgeMa+node.length});
  }
  renderDistribution();
 }).catch(()=>{});
}


const selectedTaxon=()=>taxonIndex.get(taxonKey(state.taxon));
const taxonTitle=taxon=>{
 const name=local(taxon.name);
 return name===taxon.name?name:name+' · '+taxon.name;
};
function paintTaxonChoice(){
 const select=$('taxon-choice');
 const species=document.createElement('optgroup'),genera=document.createElement('optgroup');
 species.label=t('speciesChoices');genera.label=t('genusChoices');
 const sorted=[...taxonIndex.values()].sort((a,b)=>taxonTitle(a).localeCompare(taxonTitle(b),state.lang));
 for(const taxon of sorted){
  const group=taxon.rank==='genus'?genera:species;
  group.append(new Option(taxonTitle(taxon),taxon.id));
 }
 select.replaceChildren(new Option(t('choosePlaceholder'),''),species,genera);
 select.value=selectedTaxon()?.id||'';
 select.disabled=!sorted.length;
}

function paintTaxonSearch(){
 const input=$('taxon'),results=$('taxon-results'),status=$('taxon-search-status');
 const query=input.value.trim();
 taxonSuggestions=findTaxa(taxonIndex,query);
 status.hidden=!query;
 if(query)status.textContent=!taxaReady?t('loadingOccurrences'):state.occurrenceError&&!taxonIndex.size?t('occurrencesError'):
  taxonSuggestions.length?t('taxonFound',{count:format(taxonSuggestions.length,0)}):t('taxonNoMatches',{query});
 results.hidden=!taxonSuggestions.length;
 results.replaceChildren(...taxonSuggestions.slice(0,8).map(taxon=>{
  const entry=text('li',''),button=text('button','');
  const row=bestFossil(taxon.fossils,state.age,state.mode);
  button.type='button';
  button.append(text('strong',taxonTitle(taxon)),text('small',[
   mapRank(taxon.rank,state.lang),taxon.living.length?t('taxonLiving'):'',
   row?[rangeLabel(row),region(row)].filter(Boolean).join(' · '):'',
  ].filter(Boolean).join(' · ')));
  button.addEventListener('click',()=>{input.focus({preventScroll:true});locateSuggestion(taxon);});
  entry.append(button);return entry;
 }));
}

function setActiveOnly(value){
 state.activeOnly=value;$('active-only').checked=value;
}
function clearSelectedTaxon(){
 state.taxon='';state.taxonView='fossils';
 state.selected=null;bubbleOpen=false;
 $('taxon').value='';$('taxon-choice').value='';
 paintTaxonSearch();
 refreshDiscoveries();
 renderDistribution();
 persist();
}
function locateSuggestion(taxon,view=taxon.living.length?'living':'fossils'){
 stopPlayback();
 state.country='';$('country').value='';
 state.selected=null;bubbleOpen=false;
 state.taxon=taxon.name;
 state.taxonView=view;
 $('taxon-choice').value=taxon.id;
 $('taxon').value=local(taxon.name);
 $('taxon-results').hidden=true;
 $('taxon-search-status').hidden=false;
 setActiveOnly(true);
 if(view==='living'){
  if(state.extent!=='all')updateExtent('all');
  setAge(0,{exact:true});
  setMode('modern');
  viewLivingGlobe(taxon);
 }else{
  const current=taxon.fossils.filter(row=>overlapsAge(row,state.age));
  const row=bestFossil(current.length?current:taxon.fossils,state.age,'paleo');
  if(row){
   if(!current.length){
    const age=Number.isFinite(row.paleoAgeMa)&&overlapsAge(row,row.paleoAgeMa)?row.paleoAgeMa:(row.youngestMa+row.oldestMa)/2;
    if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent(age>55?'deep':'all');
    setAge(age,{exact:true,refresh:false});
   }
   const dated=taxon.fossils.filter(record=>overlapsAge(record,state.age));
   setMode('paleo');
   if(!dated.some(hasPoint)&&dated.some(record=>Number.isFinite(record.latitude)&&Number.isFinite(record.longitude))){
    setMode('modern');
   }
   worldCamera(dated.map(record=>pointFor(record).reverse()));
   const representative=state.groups.find(item=>item.id===(row.collectionId||row.occurrenceId));
   if(representative)selectSite(representative,false);
  }
 }
 const status=view==='fossils'&&state.mode==='modern'?'fossilModernFallback':'taxonLocated';
 $('taxon-search-status').textContent=t(status,{taxon:local(taxon.name),age:date(state.age,12)});
 renderDistribution();
 persist();
}

function worldCamera(points=[]){
 setProjection('globe');
 Object.assign(state,distributionCenter(points),{zoom:1,detail:null});
 pinnedPoint=null;probe=null;
 scheduleDraw();
}
function viewLivingGlobe(taxon){
 const cells=currentObservations(taxon)?.cells??[];
 worldCamera(cells.map(cell=>[cell.longitude,cell.latitude]));
 void loadObservations(taxon,{orient:true});
}
function showWorldFossils(){
 stopPlayback();
 setActiveOnly(false);
 state.country='';$('country').value='';
 setMode('modern');
 worldCamera(state.groups.map(item=>pointFor(item.record).reverse()));
 persist();
}
function currentObservations(taxon){
 return observationState?.id===taxon?.id&&observationState?.period===livingPeriod?observationState:null;
}

async function loadObservations(taxon,{orient=false}={}){
 if(['loading','ready'].includes(currentObservations(taxon)?.status))return;
 const request={id:taxon.id,period:livingPeriod,status:'loading',cells:[]};
 const camera=[state.longitude,state.latitude,state.zoom];
 observationState=request;
 renderDistribution();
 scheduleDraw();
 try{
  request.cells=await observationGrid(taxon.living,request.period);
  request.status='ready';
 }catch{
  request.status='failed';
 }
 if(currentObservations(selectedTaxon())!==request||state.taxonView!=='living')return;
 if(orient&&request.cells.length&&state.mode==='modern'&&state.projection==='globe'&&
  camera.every((value,index)=>value===[state.longitude,state.latitude,state.zoom][index])){
  worldCamera(request.cells.map(cell=>[cell.longitude,cell.latitude]));
  persist();
 }
 renderDistribution();
 scheduleDraw();
}

function fossilEvidence(taxon){
 const sites=new Set(),regionalRecords=new Map();
 let oldest=-Infinity,youngest=Infinity;
 for(const row of taxon.fossils){
  oldest=Math.max(oldest,row.oldestMa);youngest=Math.min(youngest,row.youngestMa);
  const id=row.collectionId||row.occurrenceId;
  sites.add(id);
  const place=[mapContinent(row.continent,state.lang),region(row)].filter(Boolean).join(' / ');
  if(!regionalRecords.has(place))regionalRecords.set(place,{sites:new Map(),oldest:-Infinity,youngest:Infinity});
  const local=regionalRecords.get(place);
  local.sites.set(id,row);
  local.oldest=Math.max(local.oldest,row.oldestMa);
  local.youngest=Math.min(local.youngest,row.youngestMa);
 }
 const ageSpan=(older,younger)=>date(older)+'–'+date(younger);
 const summary=text('p',[t('sites',{count:format(sites.size,0)}),t('fossilSpan')+' '+ageSpan(oldest,youngest)].join(' · '));
 const details=text('details',''),list=text('ul','');list.className='taxon-distribution-regions';
 for(const [place,local] of [...regionalRecords].sort(([a],[b])=>a.localeCompare(b,state.lang))){
  const row=bestFossil(local.sites.values(),state.age,'modern');
  const entry=text('li',''),caption=place+' · '+format(local.sites.size,0)+' · '+ageSpan(local.oldest,local.youngest);
  const regionalButton=text('button',caption);regionalButton.type='button';
  regionalButton.addEventListener('click',()=>{
   if(state.taxonView!=='fossils')locateSuggestion(taxon,'fossils');
   setMode('modern');locateRecord(row);
  });
  entry.append(regionalButton);list.append(entry);
 }
 details.append(text('summary',t('fossilDiscoveryRegions')),list);
 return [summary,details];
}

function renderDistribution(){
 const host=$('taxon-distribution'),taxon=selectedTaxon();
 const periodFocused=document.activeElement?.id==='taxon-observation-period';
 $('habitat-scenarios').hidden=!taxon||state.taxonView==='living';
 host.hidden=!taxon;
 if(!taxon){host.replaceChildren();return;}
 const heading=text('h3',taxonTitle(taxon));
 heading.id='taxon-distribution-title';
 const actions=text('div','');actions.className='taxon-distribution-actions';
 const links=text('div','');links.className='taxon-distribution-links';
 const button=(label,action)=>{
  const control=text('button',t(label));control.type='button';
  control.addEventListener('click',action);
  actions.append(control);
 };
 const children=[heading,actions];
 if(state.taxonView==='living'){
  button('globalLiving',()=>{setMode('modern');viewLivingGlobe(taxon);persist();});
  if(taxon.fossils.length)button('taxonFossils',()=>locateSuggestion(taxon,'fossils'));
  const regions=[...new Set(taxon.living.flatMap(profile=>profile.regions||[]))].map(region=>livingRegionName(region,state.lang));
  if(regions.length)children.push(text('p',t('livingRegions')+' · '+regions.join(' · ')));
  const picker=text('label','');picker.className='taxon-picker';
  const periodSelect=$('taxon-observation-period')||document.createElement('select');
  periodSelect.id='taxon-observation-period';
  periodSelect.replaceChildren(...Object.keys(observationPeriods).map(value=>new Option(t('observationPeriod_'+value),value)));
  periodSelect.value=livingPeriod;
  periodSelect.onchange=()=>{
   livingPeriod=observationPeriod(periodSelect.value);
   void loadObservations(taxon);
   persist();
  };
  picker.append(text('span',t('observationPeriodLabel')),periodSelect);
  const observations=currentObservations(taxon);
  const status=!observations||observations.status==='loading'?t('observationLoading'):
   observations.status==='failed'?t('observationFailed'):
   observations.cells.length?t('observationCount',{
    count:format(observations.cells.length,0),records:format(observations.cells.reduce((sum,cell)=>sum+cell.count,0),0),
   }):t('observationEmpty');
  const readout=text('p',status);readout.setAttribute('role','status');
  if(observations?.cells.length)readout.className='taxon-observation-key';
  if(observations?.status==='failed')button('observationRetry',()=>void loadObservations(taxon));
  children.push(picker,readout,text('p',t('observationEvidence')));
  if(taxon.fossils.length){
   const fossilContext=text('details','');
   fossilContext.append(text('summary',t('relatedFossilEvidence')),...fossilEvidence(taxon));
   children.push(fossilContext);
  }
  const raw=observationGridURL(taxon.living,livingPeriod);
  if(raw)links.append(sourceLink(t('filteredOBIS'),raw));
  const profiles=taxon.living.filter(profile=>profile.aphiaID);
  for(const profile of profiles){
   const caption=t('openOBIS')+(profiles.length>1?' · '+profile.canonicalName:'');
   links.append(sourceLink(caption,'https://obis.org/taxon/'+profile.aphiaID));
  }
  if(taxon.living.length===1&&taxon.rank!=='genus'){
   const {noaaURL,noaaVerified,sourceURL,canonicalName,sourceName}=taxon.living[0];
   loadDatedLineages();
   const lineage=[canonicalName,sourceName,taxon.name].map(key=>datedLineages.get(taxonKey(key))).find(Boolean);
   children.push(text('p',lineage?t('datedLivingLineage',{age:date(lineage.older,3),name:lineage.name}):t('datedLivingUnavailable')));
   if(lineage)links.append(sourceLink('Lloyd & Slater (2021)','https://doi.org/10.1093/sysbio/syab002'));
   if(noaaVerified&&noaaURL)links.append(sourceLink(t('noaaProfile'),noaaURL));
   if(sourceURL&&(!noaaVerified||sourceURL!==noaaURL))links.append(sourceLink(t('speciesSource'),sourceURL));
  }
 }else{
  button('focusFossil',()=>{
   setMode('paleo');
   locateRecord(bestFossil(taxon.fossils,state.age,'paleo'));
   if(state.selected)openFossil(state.selected);
  });
  button('globalFossils',showWorldFossils);
  if(taxon.living.length)button('taxonLiving',()=>locateSuggestion(taxon,'living'));
  if(taxon.fossils.length)children.push(...fossilEvidence(taxon));
  children.push(text('p',t('fossilRangeEvidence')));
  const source=new URL('https://paleobiodb.org/data1.2/occs/list.json');
  source.searchParams.set('base_name',taxon.name);
  source.searchParams.set('show','coords,loc,paleoloc,strat');
  links.append(Object.assign(text('a',t('candidateHabitat')),{href:'#habitat-scenarios'}),sourceLink('Paleobiology Database',source));
 }
 host.replaceChildren(...children,links);
 if(periodFocused)$('taxon-observation-period')?.focus({preventScroll:true});
}

function locateRecord(row){
 stopPlayback();
 bubbleOpen=false;
 if(!hasPoint(row)&&state.mode==='paleo'&&Number.isFinite(row.latitude)&&Number.isFinite(row.longitude))setMode('modern');
 const age=clamp(recordAge(row),0,55);
 if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent('all');
 setAge(age,{exact:true});
 refreshDiscoveries();
 const id=row.collectionId||row.occurrenceId;
 const item=state.groups.find(candidate=>candidate.id===id);
 if(item)selectSite({...item,record:row,mappable:hasPoint(row)},true);
 persist();
}

function resizeCanvas(canvas,w,h,ratio){
 canvas.width=Math.max(1,Math.round(w*ratio));
 canvas.height=Math.max(1,Math.round(h*ratio));
}

function modelForGrid(){
 const grid=state.grid;
 if(!grid||grid.key!==windowKey&&(state.age<grid.ages[0]||state.age>grid.ages.at(-1)))return null;
 const method=state.field==='difference'?'learned':state.method;
 const blend=state.training?.defaultBlend??0;
 const signature=[grid.key,state.age,method,blend].join(':');
 if(selectedModel?.signature!==signature){
  selectedModel={signature,model:prepareTemporalModel(grid.ages,state.age,{method,blend,fit:grid.fit??learnedFit})};
 }
 return selectedModel.model;
}

let reliefFrame,usingNativeOceanMap=false;
function draw(){
 queued=0;
 const {width,height}=map.getBoundingClientRect();
 if(!width||!height)return;
 const ratio=Math.min(renderer.fallback?1:1.35,devicePixelRatio||1,(renderer.fallback?760:1600)/width);
 const size=[width,height,ratio].join(':');
 if(size!==lastSize){
  resizeCanvas(renderer.canvas,width,height,ratio);
  resizeCanvas(overlay.canvas,width,height,Math.min(devicePixelRatio||1,2));
  lastSize=size;
 }
 const camera=state.camera=mapCamera(width,height,state);
 map.classList.toggle('globe-overview',camera.projection==='globe'&&camera.zoom<=1.2);
 const model=modelForGrid();
 const mode=state.mode==='modern'?'modern':state.field;
 bindGlobeRelief(camera,mode==='modern'?presentGrid:state.grid,mode==='modern'?presentModel:model,state.reliefScale);
 const reliefKey=[size,camera.projection,camera.longitude,camera.latitude,camera.zoom,mode,state.age===0,camera.reliefScale].join('/');
 if(reliefFrame?.key!==reliefKey||reliefFrame.model!==model||reliefFrame.grid!==state.grid||reliefFrame.modern!==state.modern||reliefFrame.satellite!==state.satellite||reliefFrame.ocean!==state.ocean||reliefFrame.presentGrid!==presentGrid){
  renderer.draw(camera,{grid:mode==='modern'?presentGrid:state.grid,model:mode==='modern'?(presentGrid?presentModel:null):model,modern:state.modern,satellite:state.satellite,ocean:state.ocean,present:state.age===0,mode,graticule:false});
  reliefFrame={key:reliefKey,model,grid:state.grid,presentGrid,modern:state.modern,satellite:state.satellite,ocean:state.ocean};
 }
 const graticule=mapGraticule(camera);
 const layerAge=mode==='modern'?0:state.age;
 if(layerAge<=55)tectonics.refresh(layerAge,state.lang);
 paintPoints(camera,state.graticule?graticule:null,{grid:mode==='modern'?presentGrid:state.grid,model:mode==='modern'?(presentGrid?presentModel:null):model,mode:state.mode,modern:state.modern,ocean:state.ocean,age:layerAge,extent:state.extent});
 currentParticles.update(camera,earlyOceans.particleField()??deepOceans.particleField());
 if(earlyOceans.isNative()){
  $('map-status').textContent=earlyOceans.frameLabel();
  usingNativeOceanMap=true;
 }else if(usingNativeOceanMap){
  usingNativeOceanMap=false;
  mapStatus();
 }
 const gridSpacing=value=>value<1e-6?value.toExponential(2):format(value,10);
 $('graticule-scale').textContent=t('coordinateGrid',{longitude:graticule.lonLabel??gridSpacing(graticule.lonStep),latitude:graticule.latLabel??gridSpacing(graticule.latStep)});
 $('map-stage').classList.toggle('coordinate-detail',Boolean(camera.detail));
 updateCoordinateReadout();
 updateProbe(camera,model);
}

function updateProbe(camera=state.camera,model=modelForGrid(),position=probe){
 if(!camera||!position)return;
 const point=locatePoint(position.x,position.y,camera);
 if(!point){$('probe').textContent='';return;}
 const values=[coordinate(point.latitude,point.longitude)];
 if(earlyOceans.isNative()){
  $('probe').textContent=earlyOceans.coordinateLabel()+' · '+values[0];
  return;
 }
 if(state.mode==='paleo'&&model){
  const height=heightAt(point,state.grid,model);
  if(state.field==='difference')values.push(format(Math.round(Math.abs(height-heightAt(point,state.grid,model,true))),0)+' m');
  else if(state.field==='pressure'&&height<0&&(state.age!==0||marineAt(state.ocean,point))){
   values.push(format(Math.round(-height),0)+' m',format(pressureAtDepth(-height,point.latitude),2)+' MPa');
  }else values.push(format(Math.round(height),0)+' m');
 }
 const temperature=state.mode==='modern'||state.age<=OLD_CLIMATE_LIMIT?climate.sample(point):null;
 if(Number.isFinite(temperature))values.push(format(temperature,1)+' °C');
 const mantle=igneous.sample(point,state);
 if(mantle)values.push(mantle.label+' '+format(mantle.value,2)+' '+mantle.unit);
 $('probe').textContent=values.join(' · ');
}

function scheduleDraw(){if(!queued)queued=requestAnimationFrame(draw);}

function paintPoints(camera,grid,scenario){
 const {width,height}=camera,scale=overlay.canvas.width/width;
 overlay.setTransform(scale,0,0,scale,0,0);
 overlay.clearRect(0,0,width,height);
 const ecologyScene={...scenario,taxon:state.taxon,records:state.scenarioMatches};
 if(scenario.age>540){
  messinian.paint(overlay,camera,scenario);
  ecology.paint(overlay,camera,ecologyScene,state.playing);
  uplift.paint(overlay,camera,scenario);
  aralObservations.paint(overlay,camera,state);
  const selectingCratons=earlyOceans.basemap()==='cratons';
  if(selectingCratons&&!cratonLoad)cratonLoad=loadPrecambrianModel('cratons')
   .then(model=>{cratonModel=model;}).catch(()=>{cratonModel=false;}).finally(scheduleDraw);
  if(precambrianModel){
   if(precambrianFrame?.age!==scenario.age)precambrianFrame=reconstructPrecambrian(precambrianModel,scenario.age);
   if(selectingCratons&&cratonModel&&cratonFrame?.age!==scenario.age)cratonFrame=reconstructPrecambrian(cratonModel,scenario.age);
   paintPrecambrian(overlay,camera,precambrianFrame,selectingCratons?cratonFrame:null);
  }
  const nativeReference=earlyOceans.paint(overlay,camera,{...scenario,precambrian:precambrianFrame,cratonsReady:Boolean(cratonModel),cratonsFailed:cratonModel===false});
  if(grid)paintGraticule(overlay,camera,grid);
  if(!nativeReference){
   igneous.paint(overlay,camera,state);
   plates.paint(overlay,camera,scenario.age);
  }
  deepOceans.paint(overlay,camera,{...scenario,precambrian:precambrianFrame,plateModel:precambrianModel,nativeReference});
  deepFossils.paint(overlay,camera,{age:state.age,playing:state.playing,mode:state.mode});
  state.markerZones=[];
  $('selected-map-marker').hidden=true;
  return;
 }
 earlyOceans.paint(overlay,camera,scenario);
 igneous.paint(overlay,camera,state);
 climate.paint(overlay,camera,scenario);
 if(state.mode==='paleo'&&glacial.iceEnabled()&&hasIceMargins(state.age)){
  if(glacialIce.isReady())glacialIce.draw(overlay,camera,state.age);
  else void glacialIce.load();
 }
 ecology.paint(overlay,camera,ecologyScene,state.playing);
 deepOceans.paint(overlay,camera,scenario);
 const habitatScene={...scenario,age:state.age,taxon:state.taxon,records:state.scenarioMatches??[],maskMarine:ecology.layerSelected()};
 if(camera.detail){
  uplift.paint(overlay,camera,scenario);
  habitat.paint(overlay,camera,habitatScene);
  messinian.paint(overlay,camera,scenario);
  if(state.extent==='messinian')lakeOverlays.paint(overlay,camera,{age:state.age});
  rivers.paint(overlay,camera,{age:state.age});
  aralObservations.paint(overlay,camera,state);
  deepFossils.paint(overlay,camera,{age:state.age,playing:state.playing,mode:state.mode});
  if(grid)paintGraticule(overlay,camera,grid);
  state.markerZones=[];
  $('selected-map-marker').hidden=true;
  return;
 }
 circulation.paint(overlay,camera,scenario);
 habitat.paint(overlay,camera,habitatScene);
 messinian.paint(overlay,camera,scenario);
 lakeOverlays.paint(overlay,camera,{age:state.age});
 rivers.paint(overlay,camera,{age:state.age});
 aralObservations.paint(overlay,camera,state);
 if(grid)paintGraticule(overlay,camera,grid);
 if(scenario.age<=55)tectonics.paint(overlay,camera,scenario.age,state.lang);
 plates.paint(overlay,camera,scenario.age);
 uplift.paint(overlay,camera,scenario);
 deepFossils.paint(overlay,camera,{age:state.age,playing:state.playing,mode:state.mode});
 lakeHistory.paint(overlay,camera,{age:state.age});
 const observations=state.taxonView==='living'?currentObservations(selectedTaxon()):null;
 if(state.mode==='modern'&&observations){
  paintObservationGrid(overlay,camera,observations.cells);
 }
 const cells=new Map();
 const marker=$('selected-map-marker');
 marker.hidden=true;
 for(const item of state.groups){
  if(!item.mappable)continue;
  const [latitude,longitude]=pointFor(item.id===state.selected?.id?state.selected.record:item.record);
  const p=projectPoint(longitude,latitude,camera);
  if(!p.visible)continue;
  const cell=Math.floor(p.x/20)+':'+Math.floor(p.y/20);
  const previous=cells.get(cell);
  if(previous){
   previous.count++;
   previous.items.push(item);
   if(item.id===state.selected?.id){previous.item=item;previous.x=p.x;previous.y=p.y;previous.selected=true;}
  }else cells.set(cell,{item,items:[item],x:p.x,y:p.y,count:1,selected:item.id===state.selected?.id});
 }
 state.markerZones=[...cells.values()].sort((a,b)=>Number(a.selected)-Number(b.selected));
 for(const point of state.markerZones){
  const radius=point.selected?(camera.projection==='globe'&&camera.zoom<=1.2?4.8:8):point.count===1?3.8:clamp(5.5+Math.log2(point.count)*1.2,6,13);
  point.radius=radius;
  if(point.selected){
   marker.hidden=false;marker.style.left=point.x+'px';marker.style.top=point.y+'px';
   marker.setAttribute('aria-label',t('readFossil',{taxon:local(state.selected.record.taxon)}));
  }
  overlay.beginPath();overlay.arc(point.x,point.y,radius,0,Math.PI*2);
  overlay.fillStyle=point.selected?'#aef5ce':point.count===1?'#fed08b':'#e4a960';
  overlay.fill();
  overlay.strokeStyle=point.selected?'#e7fff3':'#432f22';
  overlay.lineWidth=point.selected?2:1;overlay.stroke();
  if(point.count>1){
   overlay.fillStyle='#221a15';overlay.textAlign='center';overlay.textBaseline='middle';overlay.font='bold 10px system-ui';
   overlay.fillText(point.count,point.x,point.y);
  }
 }
}

const hasIceMargins=age=>age>=iceMarginRange.younger&&age<=iceMarginRange.older;

function syncLayerAvailability(){
 const modern=state.mode==='modern';
 const age=modern?0:state.age;
 const plateOnly=age>540;
 const unavailable=$('base-layer-availability');
 unavailable.hidden=!modern&&!plateOnly;
 if(!unavailable.hidden){
  const reason=t(modern?'reliefUnavailableModern':'reliefUnavailablePlates');
  if(unavailable.textContent!==reason)unavailable.textContent=reason;
 }
 $('method-select').disabled=modern||plateOnly;
 $('field').disabled=modern||plateOnly;
 circulation.setAvailable(!plateOnly,t('circulationUnavailable'));
 tectonics.setAvailable(age<=55,t('tectonicsUnavailable'));
 climate.setFrame(age,state.extent);
 glacial.setIceAvailable(!modern&&hasIceMargins(age),t('iceUnavailable'));
}

function mapStatus(){
 const mode=state.mode==='modern';
 const plates=!mode&&state.age>540;
 const pressure=!mode&&!plates&&state.field==='pressure';
 const basin=!mode&&!plates&&state.field==='basin';
 $('map-status').textContent=playbackError?t('playbackError'):state.playing&&playStamp===undefined&&!playbackRasters&&!state.grid&&!plates?t('loadingPlayback'):mode
  ? state.satellite?t('satelliteStatus'):state.modern?t('modernStatus'):t(state.modernError?'modernError':'loadingModern')
  : plates?t(precambrianModel===false?'gridError':precambrianModel?'plateStatus':'loadingGrid')
   :state.grid?.fit?t('deepGrid')
   : state.grid?(state.grid.spec.longitudeStep===.1?t(state.age===0&&manifest?.modernAnchor?'modernGrid':'fullGrid'):[t('previewGrid'),gridIssue?t(gridIssue):state.playing?'':t('loadingFull')].filter(Boolean).join(' · '))
   :t(gridIssue||'loadingGrid');
 modernCredit.hidden=!(mode&&state.satellite);
 modernCredit.textContent=t('satelliteCredit');
 $('scale-caption').textContent=t(plates?'plateLegend':mode?(state.satellite?'satelliteLayer':'modernLand'):pressure?'pressureLegend':basin?'basinLegend':state.field==='difference'?'differenceMetres':'relief');
 $('scale-range').textContent=mode||pressure||plates?'':basin?'0 · 200 · 2,000 · 6,000+ m':state.field==='difference'?'0 · 32 · 511+':'−6000 · 0 · +4000';
 $('ramp').hidden=mode||pressure||plates;
 pressureScale.hidden=!pressure;
 if(pressure){
  for(const [i,value] of pressureTicks.entries())pressureMarks[i].textContent=format(value,0)+(i===pressureTicks.length-1?'+':'');
  pressureNote.textContent=t('pressureMethod');pressureSource.textContent=t('pressureSource');
 }
 $('ramp').classList.toggle('difference',state.field==='difference');
 $('ramp').classList.toggle('ocean-basin',basin);
 $('globe-relief').disabled=plates||state.projection!=='globe';
 syncLayerAvailability();
 const sources=$('deep-sources');
 sources.hidden=mode||state.age<=55;
 if(!sources.hidden&&sources.dataset.key!==state.lang+':'+plates){
  sources.dataset.key=state.lang+':'+plates;
  sources.replaceChildren(document.createTextNode(t(plates?'plateNotes':'deepNotes')+' '),
   sourceLink(plates?'Merdith et al. (2021)':'Scotese & Wright (2018)',
    plates?precambrianSource.paper:'https://zenodo.org/records/5460860'));
 }
}

function setMode(mode){
 state.mode=mode;
 weather.sync();
 if(mode==='modern'){
  if(!state.satellite)void loadModernSatellite().then(image=>{state.satellite=image;mapStatus();scheduleDraw();});
  void loadPresentTerrain();
 }
 $('paleo-mode').setAttribute('aria-pressed',String(mode==='paleo'));
 $('modern-mode').setAttribute('aria-pressed',String(mode==='modern'));
 mapStatus();
 refreshDiscoveries();
 scheduleDraw();
}

function setProjection(projection){
 state.projection=projection;
 $('workspace').dataset.projection=projection;
 $('flat').setAttribute('aria-pressed',String(projection==='flat'));
 $('globe').setAttribute('aria-pressed',String(projection==='globe'));
 $('opposite-hemisphere').hidden=projection!=='globe';
 mapStatus();
 scheduleDraw();
}

function deepAges(){
 return deepManifest?[50,55,...deepManifest.agesMa]:null;
}

function loadRaster(age,preview){
 const deep=age>55;
 const cache=deep?deepRasters:preview?previewRasters:fullRasters;
 const data=deep?deepManifest:manifest;
 if(cache.has(age)){
  const promise=cache.get(age);
  cache.delete(age);cache.set(age,promise);
  return promise;
 }
 const spec=preview?data.previewGrid:data.grid;
 const anchor=age===0&&data.modernAnchor?data.modernAnchor:data.slices[age];
 const file=(deep?'deep/':'')+anchor[preview?'previewFile':'file'];
 const promise=fetch(sourcePath(file)).then(async response=>{
  if(!response.ok||!response.body)throw Error('HTTP '+response.status+' · '+file);
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(bytes.byteLength!==spec.width*spec.height*2)throw Error('Unexpected raster size · '+file);
  if(new Uint8Array(new Uint16Array([256]).buffer)[0]===0)return new Int16Array(bytes);
  const source=new DataView(bytes);
  return Int16Array.from({length:bytes.byteLength/2},(_,i)=>source.getInt16(i*2,true));
 }).catch(error=>{
  if(cache.get(age)===promise)cache.delete(age);
  throw error;
 });
 cache.set(age,promise);
 if(cache.size>(deep?12:preview?12:7))cache.delete(cache.keys().next().value);
 return promise;
}

function loadPresentTerrain(){
 if(presentLoad)return presentLoad;
 presentLoad=Promise.resolve(manifest??manifestReady).then(async data=>{
  if(!data?.modernAnchor)return null;
  presentGrid={spec:data.grid,values:[await loadRaster(0,false)]};
  scheduleDraw();
  return presentGrid;
 }).catch(()=>{presentLoad=undefined;return null;});
 return presentLoad;
}

async function showGrid(ages,key,preview){
 const obsolete=()=>key!==windowKey||playbackRasters||!preview&&state.playing;
 try{
  const values=await Promise.all(ages.map(age=>loadRaster(age,preview)));
  if(obsolete()||(preview&&state.grid?.spec===manifest.grid))return;
  state.grid={ages,key,values,spec:preview?manifest.previewGrid:manifest.grid};
  gridIssue='';
 }catch{
  if(obsolete())return;
  gridIssue=state.grid?'fullError':'gridError';
 }
 mapStatus();
 scheduleDraw();
}

function queueFullGrid(){
 clearTimeout(fullTimer);
 if(!manifest||state.age>55||state.playing||state.grid?.spec===manifest.grid)return;
 const key=windowKey,ages=windowAges;
 fullTimer=setTimeout(()=>void showGrid(ages,key,false),210);
}

function setDeepGrid(ages,key){
 void Promise.all(ages.map(age=>loadRaster(age,true))).then(values=>{
  if(key!==windowKey)return;
  state.grid={ages,key,values,spec:deepManifest.grid,fit:deepLearnedFit};
  mapStatus();
  scheduleDraw();
 }).catch(()=>{
  if(key!==windowKey)return;
  windowKey='';
  gridIssue='gridError';
  mapStatus();
 });
 if(state.playing){
  const next=selectTemporalWindow(deepAges(),state.age-10);
  for(const age of next)if(!ages.includes(age))void loadRaster(age,true).catch(()=>{});
 }
}

function updateGridWindow(refresh=false){
 if(!manifest)return;
 if(state.age>540){
  windowKey='plates';state.grid=null;gridIssue='';
  if(!precambrianLoad)precambrianLoad=loadPrecambrianModel().then(model=>{
   precambrianModel=model;mapStatus();scheduleDraw();return model;
  }).catch(()=>{precambrianModel=false;precambrianLoad=undefined;mapStatus();});
  mapStatus();
  return;
 }
 const deep=state.age>55;
 const sourceAges=deep?deepAges():manifest.agesMa;
 if(!sourceAges){windowKey='waiting';state.grid=null;mapStatus();return;}
 const ages=selectTemporalWindow(sourceAges,state.age);
 const key=(deep?'D:':'')+ages.join(',');
 if(key===windowKey&&!refresh)return;
 windowAges=ages;windowKey=key;
 if(deep){
  if(!state.grid?.fit)state.grid=null;
  gridIssue='';
  mapStatus();
  setDeepGrid(ages,key);
  return;
 }
 state.grid=playbackRasters?{ages,key,values:ages.map(age=>playbackRasters.get(age)),spec:manifest.previewGrid}:null;
 gridIssue='';
 mapStatus();
 if(playbackRasters)return;
 void showGrid(ages,key,true);
 queueFullGrid();
}

function coastalValidationTable(band){
 const slices=[
  [t('coastCenozoic'),learnedFit.summary['nearshore'+band]],
  [t('coastOlder'),deepLearnedFit.summary['nearshore'+band]],
 ];
 if(slices.some(([,result])=>!result))return null;
 const table=text('table',''),header=text('tr',''),body=text('tbody','');
 table.className='coastal-validation';
 table.dataset.band=String(band);
 const agreementChange=({previousAgreement,agreement}={})=>[previousAgreement,agreement].every(Number.isFinite)?
  format(100*previousAgreement,2)+'% → '+format(100*agreement,2)+'%':t('coastNotMeasurable');
 for(const label of ['coastSliceGroup','coastPrimary','coastComplementary']){
  header.append(Object.assign(text('th',t(label)),{scope:'col'}));
 }
 for(const [label,result] of slices){
  const row=text('tr','');
  row.append(Object.assign(text('th',label),{scope:'row'}));
  for(const sample of [result,result.complementary]){
   const cell=text('td','');
   cell.append(text('strong',agreementChange(sample)),
    text('small',t('coastSampleCount',{count:format(sample.sampleCount,0)})));
   if(Number.isFinite(sample.zeroCount)){
    cell.append(text('small',t('coastZeroCount',{count:format(sample.zeroCount,0)})));
    if(sample.nonzero?.sampleCount){
     cell.append(text('small',t('coastNonzero')+' · '+agreementChange(sample.nonzero)),
      text('small',t('coastBalanced')+' · '+agreementChange(sample.balancedSign??undefined)));
    }else cell.append(text('small',t('coastNotMeasurable')));
   }
   row.append(cell);
  }
  body.append(row);
 }
 const head=text('thead','');head.append(header);
 table.append(text('caption',t('coastNarrowTitle',{band})),head,body);
 return table;
}

function coastalValidationByStage(){
 const details=text('details','');
 details.id='coastal-validation-by-stage';
 details.open=$('coastal-validation-by-stage')?.open??false;
 details.append(text('summary',t('coastByStage')));
 for(const [key,fit] of [['coastCenozoic',learnedFit],['coastOlder',deepLearnedFit]]){
  const curriculum=fit.coastalCurriculum;
  if(!curriculum)continue;
  const table=text('table',''),head=text('thead',''),heading=text('tr',''),body=text('tbody','');
  table.className='coastal-validation';
  for(const label of [t('coastTrainingBand'),'±50 m',t('coastZeroAgreement')]){
   heading.append(Object.assign(text('th',label),{scope:'col'}));
  }
  head.append(heading);
  for(const stage of curriculum.stages){
   const row=text('tr','');
   row.append(Object.assign(text('th','±'+stage.bandMetres+' m'),{scope:'row'}));
   for(const value of [stage.nearshore50.agreement,stage.narrow10.agreement]){
    row.append(text('td',Number.isFinite(value)?format(value*100,2)+'%':'—'));
   }
   body.append(row);
  }
  table.append(text('caption',t(key)+' · '+t('coastPrimary')),head,body);
  details.append(table,text('p',t(curriculum.selectedStageMetres?'coastStageUsed':'coastStageRetained')));
 }
 return details;
}

function coastalValidationByAge(){
 const blocks=text('details','');
 blocks.id='coastal-validation-by-age';
 blocks.open=$('coastal-validation-by-age')?.open??false;
 blocks.append(text('summary',t('coastByAge')));
 for(const [key,fit] of [['coastCenozoic',learnedFit],['coastOlder',deepLearnedFit]]){
  const table=text('table',''),head=text('thead',''),row=text('tr',''),body=text('tbody','');
  const bands=[50,10].filter(band=>fit.summary['nearshore'+band]);
  row.append(Object.assign(text('th',t('held')),{scope:'col'}),...bands.map(band=>
   Object.assign(text('th','±'+band+' m'),{scope:'col'})));
  head.append(row);
  for(const fold of fit.validation){
   const record=text('tr','');
   record.append(Object.assign(text('th',date(fold.age)),{scope:'row'}));
   for(const band of bands){
    const before=fold['previousCoastal'+band+'Agreement'],after=fold['learnedCoastal'+band+'Agreement'];
    const count=fold['coastal'+band+'Samples'];
    const cell=text('td',Number.isFinite(after)?format(before*100,2)+'% → '+format(after*100,2)+'%':'—');
    if(Number.isFinite(count))cell.append(text('small',t('coastSampleCount',{count:format(count,0)})));
    record.append(cell);
   }
   body.append(record);
  }
  table.className='coastal-validation';
  table.append(text('caption',t(key)),head,body);
  blocks.append(table);
 }
 return blocks;
}

function olderCoastalCalibration(){
 const report=deepLearnedFit.coastalBroadValidation;
 if(!report)return null;
 const details=text('details','');
 details.id='older-coastal-calibration';
 details.open=$('older-coastal-calibration')?.open??false;
 const table=text('table',''),head=text('thead',''),row=text('tr',''),body=text('tbody','');
 table.className='coastal-validation';
 row.append(...[t('coastSplit'),'±200 m','±50 m',t('coastNonzero')+' · ±50 m']
  .map(label=>Object.assign(text('th',label),{scope:'col'})));
 head.append(row);
 const pct=value=>format(value*100,3)+'%';
 for(const [key,label] of [
  ['primary',t('coastPrimary')],['complementary',t('coastComplementary')],
  ['blindLongitude2',t('coastLongitude',{number:2})],['blindLongitude3',t('coastLongitude',{number:3})],
  ['tuningLongitude4',t('coastLongitude',{number:4})],['tuningLongitude5',t('coastLongitude',{number:5})],
  ['confirmationLongitude6',t('coastFrozenLongitude',{number:6})],
 ]){
  const sample=report[key];
  if(!sample)continue;
  const entry=text('tr','');
  entry.append(Object.assign(text('th',label),{scope:'row'}),
   ...[sample.nearshore200,sample.nearshore50,sample.nearshore50.nonzero].map(grade=>
    text('td',pct(grade.previousAgreement)+' → '+pct(grade.agreement))));
  body.append(entry);
 }
 table.append(head,body);
 details.append(text('summary',t('coastOlderCalibration')),text('p',t('coastSplitNotes')),table);
 return details;
}

function cenoTransferCalibration(){
 const report=learnedFit.coastalTransferValidation;
 if(!report?.accepted)return null;
 const details=text('details','');
 details.id='ceno-transfer-calibration';
 details.open=$('ceno-transfer-calibration')?.open??false;
 const table=text('table',''),head=text('thead',''),row=text('tr',''),body=text('tbody','');
 table.className='coastal-validation';
 const pct=value=>format(value*100,3)+'%';
 row.append(...['coastSplit','coastTransferResult','coastNoTransfer'].map(key=>Object.assign(text('th',t(key)),{scope:'col'})));
 head.append(row);
 for(const [key,label] of [
  ['primary',t('coastPrimary')],['complementary',t('coastComplementary')],
  ['extraLongitudeA',t('coastFrozenLongitude',{number:2})],['extraLongitudeB',t('coastFrozenLongitude',{number:3})],
 ]){
  const group=report.phases[key],near=group.nearshore50,tr=text('tr','');
  tr.append(Object.assign(text('th',label),{scope:'row'}),
   text('td',pct(near.previousAgreement)+' → '+pct(near.agreement)),text('td',pct(group.cenoOnly50.agreement)));
  body.append(tr);
 }
 table.append(head,body);
 details.append(text('summary',t('coastTransferTitle')),text('p',t('coastTransferNotes',{
  count:report.archiveFrameCount,ages:report.archiveAgeRangeMa.join('–'),
 })),table,text('p',t('coastTransferAblation')));
 return details;
}

function renderValidation(){
 const table=text('table',''),head=text('tr',''),body=text('tbody','');
 for(const key of ['held','linearError','priorLearned','learnedError'])head.append(text('th',t(key)));
 table.append(head,body);
 for(const {age,linearRMSE,legacyRMSE,learnedRMSE} of learnedFit.validation){
  const row=text('tr','');
  for(const value of [date(age),...([linearRMSE,legacyRMSE,learnedRMSE].map(value=>format(value,1)+' m'))])row.append(text('td',value));
  body.append(row);
 }
 const footer=text('tfoot',''),row=text('tr','');
 const {linearRMSE,legacyRMSE,learnedRMSE,legacyMSE,learnedMSE,legacyCoastalAgreement,learnedCoastalAgreement,bracketCoastalLimit}=learnedFit.summary;
 row.append(text('th',t('aggregate')),...[linearRMSE,legacyRMSE,learnedRMSE].map(value=>text('td',format(value,1)+' m')));
 footer.append(row);table.append(footer);
 const coastTables=[coastalValidationTable(50),coastalValidationTable(10)].filter(Boolean);
 const coastalNotes=coastTables.length?[text('p',t('coastNarrowNotes'))]:[];
 const olderCalibration=olderCoastalCalibration();
 if(olderCalibration)coastalNotes.push(olderCalibration);
 const transferCalibration=cenoTransferCalibration();
 if(transferCalibration)coastalNotes.push(transferCalibration);
 if(coastTables.length===2){
  coastalNotes.push(text('p',t('coastInnerNotes')));
  if([learnedFit,deepLearnedFit].every(fit=>fit.summary.nearshore10.sampleCount===fit.summary.nearshore10.zeroCount)){
   coastalNotes.push(text('p',t('coastQuantized')));
  }
  coastalNotes.push(text('p',t('coastBatchNotes')),coastalValidationByStage(),coastalValidationByAge());
 }
 $('validation').replaceChildren(...coastTables,...coastalNotes,table,text('p',t('holdoutMse',{
  prior:format(legacyMSE,0),current:format(learnedMSE,0),gain:format((1-learnedMSE/legacyMSE)*100,2),
  coastPrior:format(legacyCoastalAgreement*100,2),coast:format(learnedCoastalAgreement*100,2),
 })),text('p',t('learnedValidation')),
 text('p',t('coastNeighbourhood',{
  previous:format(learnedFit.summary.previousCoastalAgreement*100,2),current:format(learnedCoastalAgreement*100,2),
  deepPrevious:format(deepLearnedFit.summary.previousCoastalAgreement*100,2),deepCurrent:format(deepLearnedFit.summary.learnedCoastalAgreement*100,2),
 })),text('p',t('deepValidation',{
  rmse:format(deepLearnedFit.summary.learnedRMSE,1),
  linear:format(deepLearnedFit.summary.linearRMSE,1),
  coast:format(deepLearnedFit.summary.learnedCoastalAgreement*100,2),
  limit:format(bracketCoastalLimit*100,2),
 })));
}

async function exportSnapshot(){
 const data=manifest??await manifestReady;
 if(!data)throw Error('Missing source-map manifest');
 const {older,younger}=span[state.extent];
 const {longitude,latitude,projection,zoom,detail,graticule,modern,lang,method}=state;
 const mode=state.mode==='modern'?'modern':state.field;
 const taxon=state.taxon,records=state.scenarioMatches??matchingTaxa(state.records);
 const currentOnly=state.activeOnly;
 const observations=state.taxonView==='living'?currentObservations(selectedTaxon())?.cells:null;
 const extent=state.extent;
 const withIce=mode!=='modern'&&younger<.04&&glacial.iceEnabled();
 if(withIce)await glacialIce.load();
 const paintClimate=await climate.snapshot();
 const paintCirculation=circulation.snapshot();
 const paintHabitat=habitat.snapshot();
 const paintLakes=lakeHistory.snapshot();
 const paintLakeOverlays=lakeOverlays.snapshot();
 const paintRivers=await rivers.snapshot();
 const paintAral=aralObservations.snapshot();
 const paintPlates=plates.snapshot();
 const paintIgneous=igneous.snapshot();
 const paintUplift=uplift.snapshot();
 const paintMessinian=messinian.snapshot();
 const paintEcology=ecology.snapshot();
 const maskMarine=ecology.layerSelected();
 const tectonicPaint=await tectonics.snapshot(data.agesMa,lang);
 const deepData=older>55?deepManifest??await deepReady:null;
 const olderPlates=older>540&&mode!=='modern'?await loadPrecambrianModel():null;
 const satellite=mode==='modern'?await loadModernSatellite():null;
 const ocean=await oceanReady;
 const present=mode==='modern'?await loadPresentTerrain():null;
 let currentGrid;
 return {view:{longitude,latitude,projection,zoom,detail},exaggeration:state.reliefScale,whaleMode:feedback.selectedMode(),mode,method,blend:state.training?.defaultBlend??0,pressureLabel:mode==='pressure'?t('pressureLegend'):null,
  modern,satellite,ocean,presentTerrain:present,older,younger,graticule,title:t('title'),
  async gridAt(age){
   if(age>540)return null;
   const deep=age>55;
   const ages=selectTemporalWindow(deep?deepAges():data.agesMa,age);
   const key=(deep?'D:':'')+ages.join(',');
   if(currentGrid?.key!==key){
    currentGrid={key,ages,spec:deep?deepData.grid:data.grid,fit:deep?deepLearnedFit:undefined,values:await Promise.all(ages.map(anchor=>loadRaster(anchor,deep)))};
   }
   return currentGrid;
  },
  async paintOverlay(ctx,{camera,age,grid,model,elapsed}){
   const scenario={age:mode==='modern'?0:age,grid:mode==='modern'?present:grid,model:mode==='modern'?(present?presentModel:null):model,mode:mode==='modern'?'modern':'paleo',modern,ocean,extent,elapsed,timeSeconds:elapsed};
   if(scenario.age>540){
    if(olderPlates)paintPrecambrian(ctx,camera,reconstructPrecambrian(olderPlates,scenario.age));
    if(graticule)paintGraticule(ctx,camera,mapGraticule(camera));
    await paintPlates?.(ctx,camera,scenario.age);
    return;
   }
   paintIgneous(ctx,camera,scenario);
   paintClimate?.(ctx,camera,scenario);
   if(withIce)glacialIce.draw(ctx,camera,age);
   paintEcology(ctx,camera,{...scenario,taxon,records});
   if(camera.detail){
    paintUplift(ctx,camera,scenario);
    paintMessinian(ctx,camera,scenario);
    if(extent==='messinian')paintLakeOverlays(ctx,camera,{age});
    return;
   }
   paintCirculation(ctx,camera,scenario);
   paintHabitat(ctx,camera,{age,grid,model,ocean,mode:mode==='modern'?'modern':'paleo',taxon,records,maskMarine});
   paintMessinian(ctx,camera,scenario);
   paintLakeOverlays(ctx,camera,{age});
   paintRivers?.(ctx,camera,{age});
   paintAral(ctx,camera,{age});
   if(scenario.age<=55)tectonicPaint?.(ctx,camera,scenario.age);
   paintLakes?.(ctx,camera,{age});
   await paintPlates?.(ctx,camera,scenario.age);
   paintUplift(ctx,camera,scenario);
   if(mode==='modern'&&observations)paintObservationGrid(ctx,camera,observations);
   const locations=new Set();
   ctx.beginPath();
   for(const row of records){
    if(currentOnly&&(row.youngestMa>age||row.oldestMa<age))continue;
    const id=row.collectionId||row.occurrenceId;
    if(locations.has(id))continue;
    const [lat,lon]=mode==='modern'?[row.latitude,row.longitude]:[row.paleoLatitude,row.paleoLongitude];
    if(!Number.isFinite(lon)||!Number.isFinite(lat))continue;
    locations.add(id);
    const dot=projectPoint(lon,lat,camera);
    if(dot.visible){ctx.moveTo(dot.x+3,dot.y);ctx.arc(dot.x,dot.y,3,0,2*Math.PI);}
   }
   ctx.fillStyle='#fed08b';ctx.fill();
  },
 };
}

function paintSourceSlices(){
 if(!manifest)return;
 const ages=state.extent==='deep'?[0,5,15,25,35,45,55,...(deepManifest?.agesMa.filter(age=>age%25===0||age===540)??[]),550,600,650,690,717,720]:manifest.agesMa;
 const buttons=[...ages].reverse().map(age=>{
  const button=text('button',date(age)+(age===0&&manifest.modernAnchor?' · ETOPO 2022':''));button.type='button';button.value=age;
  button.addEventListener('click',()=>{
   stopPlayback();
   if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent(age>55?'deep':'all');
   setAge(age,{exact:true});
   persist();
  });
  return button;
 });
 $('source-slices').replaceChildren(text('span',t('sourceMaps')),...buttons);
}

function paintDiscoveryFilters(){
 if(!state.records.length)return;
 const codes=[...new Set(state.records.map(row=>row.countryCode).filter(Boolean))].sort((a,b)=>countryName(a).localeCompare(countryName(b),state.lang));
 $('country').replaceChildren(new Option(t('allCountries'),''),...codes.map(code=>new Option(countryName(code),code)));
 $('country').value=state.country;
}

function applyLanguage(){
 climate.setLanguage(state.lang);circulation.setLanguage(state.lang);habitat.setLanguage(state.lang);movie.updateLanguage();tectonics.refresh(state.age,state.lang);
 lakeHistory.setLanguage(state.lang);
 lakeOverlays.setLanguage(state.lang);rivers.setLanguage(state.lang);aralObservations.localize();
 deepFossils.setLanguage(state.lang);deepOceans.setLanguage(state.lang);earlyOceans.setLanguage(state.lang);plates.localize();igneous.localize();uplift.setLanguage(state.lang);ecology.localize();messinian.localize();
 namesByRegion=new Intl.DisplayNames([state.lang],{type:'region',fallback:'none'});
 numbers=new Map();
 localizeMapDocument(state.lang);
 const register=$('specimen-register');
 register.href='./specimens?lang='+state.lang;
 register.textContent=({zh:'化石标本登记',de:'Fossilregister',el:'Μητρώο απολιθωμάτων'})[state.lang]||'Fossil specimen register';
 $('map-language').value=state.lang;
 updatePlayControls();
 feedback.updateLanguage();
 for(const link of document.querySelectorAll('.masthead a[href*=".html"]')){
  const url=new URL(link.href);
  url.searchParams.set('lang',state.lang);
  if(state.taxon)url.searchParams.set('taxon',state.taxon);
  link.href=url;
 }
 paintSourceSlices();
 paintIntervals();
 updateTimeline();
 mapStatus();
 renderValidation();
 paintHoloceneValidation();
 paintDiscoveryFilters();
 refreshDiscoveries();
 paintTaxonChoice();
 paintTaxonSearch();
 if(selectedTaxon())$('taxon-results').hidden=true;
 renderDistribution();
 if(state.occurrenceError)$('occurrence-count').textContent=t('occurrencesError');
}

function selectedScene(){
 const scene=scenes[state.scene];
 return scene?.extent===state.extent&&scene.age===state.age?state.scene:null;
}

function configureSceneLayers(id,preview=false){
 plates.setVisible(Boolean(scenes[id].plates));
 circulation.setLayers({});
 climate.setMode('off');
 igneous.setAsthenosphere(id==='present'?'depth':'off');
 feedback.setMode(id==='present'?'orca':'default',{preview:id==='present'&&preview});
 if(id==='messinian'){
  messinian.showContours();
  lakeOverlays.show('messinian');
 }
 if(id==='glacial')glacial.setIceVisible(true);
}

function selectScene(id){
 const scene=scenes[id];
 stopPlayback();
 updateExtent(scene.extent);
 state.scene=id;
 state.field='terrain';
 $('field').value=state.field;
 setMode('paleo');
 setProjection('globe');
 setAge(scene.age,{exact:true});
 configureSceneLayers(id,true);
 updateTimeline();
 centerRegion(scene,scene.zoom);
 $('map-preset-status').textContent=t('presetSelected',{scene:t(scene.key)});
}

function buildControls(){
 for(const button of $('map-presets').querySelectorAll('button')){
  button.addEventListener('click',()=>selectScene(button.dataset.preset));
 }
 $('map-language').addEventListener('change',event=>{state.lang=mapLanguage(event.target.value);applyLanguage();persist();});
 $('age').addEventListener('input',event=>{stopPlayback();setAge(Number(event.target.value));});
 $('age').addEventListener('change',persist);
 $('age').addEventListener('keydown',event=>{
  const direction={ArrowLeft:1,ArrowRight:-1,ArrowUp:1,ArrowDown:-1}[event.key];
  if(!direction)return;
  event.preventDefault();stopPlayback();setAge(state.age+direction*state.precision);persist();
 });
 $('time-number').addEventListener('change',event=>{
  stopPlayback();setAge(event.target.valueAsNumber,{exact:true});event.target.value=state.age;persist();
 });
 $('stage-select').addEventListener('change',event=>{
  const unit=intervals.find(item=>item.id===event.target.value);
  if(unit)jumpIntoInterval(unit);else updateTimeline();
 });
 $('precision').addEventListener('change',event=>{state.precision=Number(event.target.value);stopPlayback();updateTimeline();});
 $('extent').addEventListener('change',event=>{
  ageInteracted=true;stopPlayback();
  const extent=event.target.value,view=lakeViews[extent];
  updateExtent(extent);
  if(extent==='glacial'&&state.age===span[extent].older)setAge(.0265,{exact:true});
  if(extent==='ice')setMode('paleo');
  if(view){
   lakeOverlays.show(extent);
   setMode('paleo');
   setAge(view.age,{exact:true});
   setProjection('globe');
   centerRegion(view,view.zoom);
  }
  persist();
 });
 $('method-select').value=state.method;
 $('method-select').addEventListener('change',event=>{state.method=event.target.value;updateTimeline();scheduleDraw();persist();});
 $('field').value=state.field;
 $('field').addEventListener('change',event=>{state.field=event.target.value;updateTimeline();mapStatus();scheduleDraw();persist();});
 $('globe-relief').value=String(state.reliefScale);
 $('globe-relief').addEventListener('change',event=>{
  state.reliefScale=Number(event.target.value);
  scheduleDraw();persist();
 });
 $('graticule').addEventListener('change',event=>{state.graticule=event.target.checked;scheduleDraw();});
 $('taxon').value=state.taxon;
 $('active-only').checked=state.activeOnly;
 $('taxon').addEventListener('input',paintTaxonSearch);
 $('taxon-search').addEventListener('submit',event=>{
  event.preventDefault();
  paintTaxonSearch();
  if(!$('taxon').value.trim()){
   clearSelectedTaxon();
  }else if(taxonSuggestions[0])locateSuggestion(taxonSuggestions[0]);
 });
 $('taxon-choice').addEventListener('change',event=>{
  const taxon=taxonIndex.get(event.target.value);
  if(taxon)locateSuggestion(taxon);else clearSelectedTaxon();
 });
 $('selected-map-marker').addEventListener('click',event=>{
  const sites=state.markerZones.find(zone=>zone.selected)?.items;
  if(state.selected)openFossil(state.selected,sites,event.currentTarget);
 });
 $('copy-coordinates').addEventListener('click',async()=>{
  if(earlyOceans.isNative())return;
  const point=coordinateText(currentPoint(),state.zoom);
  try{await navigator.clipboard.writeText(point.longitude+', '+point.latitude);$('copy-status').textContent=t('coordinatesCopied');}
  catch{$('copy-status').textContent=t('copyUnavailable');}
 });
 $('country').addEventListener('change',event=>{state.country=event.target.value;refreshDiscoveries();});
 $('active-only').addEventListener('change',event=>{setActiveOnly(event.target.checked);refreshDiscoveries();persist();});
 $('modern-mode').addEventListener('click',()=>{setMode('modern');persist();});
 $('paleo-mode').addEventListener('click',()=>{setMode('paleo');persist();});
 $('flat').addEventListener('click',()=>{setProjection('flat');persist();});
 $('globe').addEventListener('click',()=>{setProjection('globe');persist();});
 $('opposite-hemisphere').addEventListener('click',()=>{
  const longitude=state.longitude>=0?state.longitude-180:state.longitude+180;
  centerRegion({longitude,latitude:-state.latitude},1);
 });
 $('fit').addEventListener('click',()=>{state.longitude=state.latitude=0;state.zoom=1;state.detail=null;pinnedPoint=null;scheduleDraw();persist();});
 $('zoom-in').addEventListener('click',()=>zoomBy(1.3));
 $('zoom-out').addEventListener('click',()=>zoomBy(1/1.3));
 for(const id of ['map-play','play']){
  $(id).addEventListener('click',()=>state.playing?stopPlayback():startPlayback());
 }
}

function updatePlayControls(){
 const title=t(state.playing?'pause':'play');
 $('play').textContent=title;
 $('map-play').firstElementChild.textContent=state.playing?'Ⅱ':'▶';
 $('map-play').title=title;
 $('map-play').setAttribute('aria-label',title);
 for(const id of ['map-play','play'])$(id).setAttribute('aria-pressed',String(state.playing));
}

function playbackFrame(stamp){
 if(!state.playing)return;
 playStarted??=stamp;
 feedback.tick((stamp-playStarted)/1000);
 const {older,younger}=span[state.extent];
 // A suspended or overloaded tab should resume from the displayed age.
 const speed=state.extent==='deep'?55/25000:(older-younger)/25000;
 const priorAge=playAge;
 if(playStamp!==undefined&&stamp>=playMarkerUntil)playAge-=Math.min(200,stamp-playStamp)*speed;
 playStamp=stamp;
 if(state.extent==='messinian'&&priorAge>messinianRefloodAge&&playAge<=messinianRefloodAge){
  playAge=messinianRefloodAge;
  playMarkerUntil=stamp+650;
  setAge(playAge,{exact:true});
 }
 if(playAge<=younger){setAge(younger,{exact:true});stopPlayback();return;}
 if(stamp-clockStamp>=(renderer.fallback?90:45)){setAge(playAge);clockStamp=stamp;}
 state.frame=requestAnimationFrame(playbackFrame);
}
async function startPlayback(){
 void feedback.arm();
 ageInteracted=true;
 const {older,younger}=span[state.extent];
 const origin=state.age<=younger+.00001?older:state.age;
 const request=++playbackRequest;
 playbackError=false;
 state.playing=true;clearTimeout(fullTimer);
 if(state.mode!=='paleo')setMode('paleo');
 updatePlayControls();mapStatus();
 try{
  const data=manifest??await manifestReady;
  if(request!==playbackRequest)return;
  if(!data)throw Error('Missing source-map manifest');
  const first=selectTemporalWindow(data.agesMa,younger)[0];
  const last=selectTemporalWindow(data.agesMa,Math.min(55,origin)).at(-1);
  const ages=data.agesMa.filter(age=>age>=first&&age<=last);
  const preload=Promise.all(ages.map(age=>loadRaster(age,true)));
  if(origin>55){
   void preload.then(rasters=>{
    if(request===playbackRequest)playbackRasters=new Map(ages.map((age,index)=>[age,rasters[index]]));
   }).catch(()=>{});
  }else{
   const rasters=await preload;
   if(request!==playbackRequest)return;
   playbackRasters=new Map(ages.map((age,index)=>[age,rasters[index]]));
  }
 }catch{
  if(request!==playbackRequest)return;
  stopPlayback();playbackError=true;mapStatus();return;
 }
 if(origin>55&&state.age<=55)state.selected=null;
 if(origin!==state.age)setAge(origin,{exact:true});
 else updateGridWindow(true);
 playAge=origin;playStamp=undefined;playStarted=undefined;clockStamp=0;playMarkerUntil=0;
 scheduleDraw();
 state.frame=requestAnimationFrame(playbackFrame);
}
function stopPlayback(){
 if(!state.playing)return;
 state.playing=false;cancelAnimationFrame(state.frame);
 feedback.stop();
 ++playbackRequest;playbackRasters=undefined;
 updatePlayControls();
 mapStatus();
 queueFullGrid();
 refreshDiscoveries();
 scheduleDraw();
 persist();
}

function currentPoint(){
 if(state.detail&&state.camera?.detail)return probe?detailPoint(state.camera,probe.x,probe.y):state;
 return probe&&state.camera&&locatePoint(probe.x,probe.y,state.camera)||pinnedPoint||state;
}

function updateCoordinateReadout(){
 const point=currentPoint();
 const {longitude,latitude}=coordinateText(point,state.zoom);
 const native=earlyOceans.isNative();
 $('coordinate-value').textContent=native?earlyOceans.coordinateLabel()+' · '+longitude+', '+latitude:
  t(state.mode==='modern'?'coordinateModern':'coordinatePaleo',{longitude,latitude});
 $('coordinate-value').title=longitude+', '+latitude;
 $('copy-coordinates').hidden=$('arcgis-coordinates').hidden=$('map-zoom-limit').hidden=native;
 $('arcgis-coordinates').href=arcgisHref(point,state.zoom);
}

function moveView(from,to,factor=1){
 const camera=state.camera;
 if(!camera)return;
 pinnedPoint=null;
 Object.assign(state,moveMapView(state,camera.width,camera.height,from,to,factor));
 scheduleDraw();
 clearTimeout(viewTimer);
 viewTimer=setTimeout(persist,250);
}

function zoomBy(factor,point){
 if(!state.camera)return;
 const anchor=point||{x:state.camera.width/2,y:state.camera.height/2};
 moveView(anchor,anchor,factor);
}

function shift(dx,dy){
 if(!state.camera)return;
 const center={x:state.camera.width/2,y:state.camera.height/2};
 moveView(center,{x:center.x+dx,y:center.y+dy});
}

const pointers=new Map();
map.addEventListener('pointerdown',event=>{
 if(event.target.closest('button'))return;
 map.focus({preventScroll:true});
 map.setPointerCapture(event.pointerId);
 pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
 seekPosition={x:event.clientX,y:event.clientY,tap:pointers.size===1};
});
map.addEventListener('pointermove',event=>{
 const bounds=map.getBoundingClientRect(),point={x:event.clientX-bounds.left,y:event.clientY-bounds.top};
 const previous=pointers.get(event.pointerId);
 if(previous){
  const other=[...pointers.entries()].find(([id])=>id!==event.pointerId)?.[1];
  if(other){
   const before=Math.hypot(previous.x-other.x,previous.y-other.y);
   if(before>4)moveView({x:(previous.x+other.x)/2-bounds.left,y:(previous.y+other.y)/2-bounds.top},
    {x:(event.clientX+other.x)/2-bounds.left,y:(event.clientY+other.y)/2-bounds.top},
    Math.hypot(event.clientX-other.x,event.clientY-other.y)/before);
  } else shift(event.clientX-previous.x,event.clientY-previous.y);
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(seekPosition&&Math.hypot(event.clientX-seekPosition.x,event.clientY-seekPosition.y)>5)seekPosition.tap=false;
 }else{
  probe=point;updateCoordinateReadout();
  updateProbe();
 }
});
map.addEventListener('pointerleave',()=>{probe=null;$('probe').textContent='';updateCoordinateReadout();});
map.addEventListener('pointerup',event=>{
 if(!pointers.has(event.pointerId))return;
 pointers.delete(event.pointerId);
 if(!seekPosition?.tap||pointers.size)return;
 const bounds=map.getBoundingClientRect(),x=event.clientX-bounds.left,y=event.clientY-bounds.top;
 if((state.mode==='modern'||state.age===0)&&state.camera){
  const point=locatePoint(x,y,state.camera);
  if(point){pinnedPoint=point;weather.sync({open:true});}
 }
 if(ecology.armed()&&state.camera&&ecology.activate({x,y},state.camera))return;
 if(earlyOceans.activate({x,y})||earlyOceans.isNative())return;
 if(deepOceans.activate({x,y})||deepFossils.activate({x,y}))return;
 const hit=state.markerZones.findLast(item=>Math.hypot(item.x-x,item.y-y)<=item.radius+6);
 if(hit)openFossil(hit.selected&&state.selected?state.selected:hit.item,hit.items);
 else if(state.camera){
  const feature=(!state.camera.detail||state.extent==='messinian')&&lakeOverlays.hit({x,y},state.camera,{age:state.age});
  if(feature){
   lakeOverlays.open(feature,{at:{x,y},from:map});
   return;
  }
  if(aralObservations.activate({x,y}))return;
  if(igneous.activate({x,y}))return;
  if(uplift.activate({x,y},state.camera,{age:state.mode==='modern'?0:state.age,mode:state.mode}))return;
  if(ecology.activate({x,y},state.camera))return;
  if(messinian.activate({x,y},state.camera))return;
  if(!state.camera.detail&&plates.activate({x,y},state.camera))return;
  pinnedPoint=locatePoint(x,y,state.camera);updateCoordinateReadout();updateProbe(state.camera,modelForGrid(),{x,y});
 }
});
map.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);seekPosition=null;});
map.addEventListener('wheel',event=>{
 const bounds=map.getBoundingClientRect();
 const units=event.deltaMode===1?16:event.deltaMode===2?bounds.height:1;
 event.preventDefault();zoomBy(Math.exp(-event.deltaY*units*.0015),{x:event.clientX-bounds.left,y:event.clientY-bounds.top});
},{passive:false});
map.addEventListener('keydown',event=>{
 if(event.target!==map)return;
 const offset={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,-35],ArrowDown:[0,35]}[event.key];
 if(offset){event.preventDefault();shift(...offset);}
 else if(['=','+','-'].includes(event.key)){event.preventDefault();zoomBy(event.key==='-'?1/1.25:1.25);}
});
new ResizeObserver(scheduleDraw).observe(map);
const manifestReady=fetchJSON('manifest.json').then(value=>{
 manifest=value;
 paintSourceSlices();
 const downloads=text('div','');downloads.className='source-downloads';
 for(const age of [...manifest.agesMa].reverse()){
  if(!manifest.slices[age].sourceFile)continue;
  const a=text('a',date(age)+' NetCDF');
  a.href=sourcePath(manifest.slices[age].sourceFile);a.download='';
  downloads.append(a);
 }
 $('method').querySelector('.source-links').append(downloads);
 updateTimeline();
 updateGridWindow();
 return value;
}).catch(()=>{
 gridIssue='gridError';
 mapStatus();
 return null;
});
const deepReady=fetchJSON('deep/manifest.json').then(value=>{
 deepManifest=value;
 paintSourceSlices();
 updateTimeline();
 if(state.age>55)updateGridWindow(true);
 return value;
}).catch(()=>{
 if(state.age>55&&state.age<=540){gridIssue='gridError';mapStatus();}
 return null;
});
buildControls();applyLanguage();updateExtent(state.extent);setMode(state.mode);setProjection(state.projection);
if(initialPreset)configureSceneLayers(requestedScene);
scheduleDraw();
fetchJSON('model-validation.json').then(value=>{state.training=value;scheduleDraw();}).catch(()=>{});
const fossilReady=fetchJSON('occurrences.json').then(data=>correctFossilLocalities(data.records)).catch(()=>{
 state.occurrenceError=true;
 return [];
});
const extantReady=fetch(new URL('./content/research/extant_ranges_2026.json',import.meta.url)).then(response=>{
 if(!response.ok)throw Error('Living species distributions unavailable');
 return response.json();
}).then(data=>Object.values({...data.profiles,...data.additionalProfiles})).catch(()=>[]);
Promise.all([fossilReady,extantReady]).then(([records,extant])=>{
 state.records=records;
 taxonIndex=makeTaxonIndex(records,extant);
 taxaReady=true;
 const sharedTaxon=findTaxa(taxonIndex,state.taxon).find(taxon=>taxon.terms.has(taxonKey(state.taxon)));
 if(sharedTaxon)state.taxon=sharedTaxon.name;
 if(state.occurrenceError)$('occurrence-count').textContent=t('occurrencesError');
 paintDiscoveryFilters();
 refreshDiscoveries();
 paintTaxonChoice();
 paintTaxonSearch();
 if(sharedTaxon){
  $('taxon-results').hidden=true;
  if(!params.has('age')&&!ageInteracted)locateSuggestion(sharedTaxon);
  else{
   if(state.taxonView==='living'&&sharedTaxon.living.length)void loadObservations(sharedTaxon);
   else if(state.groups.length){
    const row=bestFossil(state.groups.map(item=>item.record),state.age,state.mode);
    const item=state.groups.find(group=>group.record===row);
    if(item)selectSite(item,false);
   }
   renderDistribution();
  }
 }
});
fetch(new URL('./data/stratigraphy.json',import.meta.url)).then(response=>{
 if(!response.ok)throw Error('HTTP '+response.status);
 return response.json();
}).then(data=>{intervals=[...deepPeriods,...data.units];regional.setData({...data,units:intervals});paintIntervals();updateTimeline();renderSite();}).catch(()=>{});
const modern=new Image();
modern.onload=()=>{state.modern=modern;mapStatus();scheduleDraw();};
modern.onerror=()=>{state.modernError=true;mapStatus();};
modern.src=sourcePath('modern-land.png');

const oceanReady=new Promise(resolve=>{
 const ocean=new Image();
 ocean.onload=()=>{state.ocean=ocean;scheduleDraw();resolve(ocean);};
 ocean.onerror=()=>resolve(null);
 ocean.src=sourcePath('modern-ocean.png');
});
