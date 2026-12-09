import {prepareTemporalModel} from './paleomap-model.mjs';
import {selectTemporalWindow} from './paleomap-window.mjs';
import {makeReliefRenderer,mapCamera,projectPoint,locatePoint,heightAt,wrapLongitude} from './paleomap-renderer.mjs';
import {chineseTaxonAliases,localTaxonName} from './taxon-labels.mjs';
import {geologicalName} from './geology-context.mjs';
import {mapLanguage,mapCopy,mapContinent,mapRank,greekIntervals,localizeMapDocument} from './paleomap-i18n.mjs';

const $=id=>document.getElementById(id);
const root=new URL('./data/paleomap/',import.meta.url);
const params=new URLSearchParams(location.search);
const midMiocene=new Set(['Langhian','Serravallian','Tortonian']);
const span={miocene:{younger:7.246,older:15.98},all:{younger:0,older:55}};
const state={
 lang:mapLanguage(params.get('lang')),age:13.8,precision:.1,extent:'all',method:'variational',field:'terrain',mode:'paleo',
 projection:params.get('projection')==='globe'?'globe':'flat',longitude:0,latitude:0,zoom:1,graticule:true,grid:null,modern:null,
 training:null,records:[],filtered:[],groups:[],markerZones:[],selected:null,taxon:params.get('taxon')||'',
 country:'',activeOnly:true,playing:false,frame:0,camera:null,
};
if(params.get('mode')==='modern')state.mode='modern';
const initialize=Number(params.get('age'));
if(params.has('age')&&Number.isFinite(initialize))state.age=Math.max(0,Math.min(55,initialize));
const t=(key,values)=>mapCopy(key,state.lang,values);
let namesByRegion,numbers;
const format=(value,max=2)=>{
 if(!numbers.has(max))numbers.set(max,new Intl.NumberFormat(state.lang,{maximumFractionDigits:max}));
 return numbers.get(max).format(value);
};
const date=(value, max=4)=>format(value,max)+' Ma';
const text=(type,value)=>Object.assign(document.createElement(type),{textContent:value});
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const key=value=>String(value??'').normalize('NFKC').replaceAll('_',' ').trim().toLowerCase();
const sourcePath=file=>new URL(file,root).href;
const countryName=code=>namesByRegion.of(code)||code;
const region=row=>row.countryCode?countryName(row.countryCode):row.marineRegion||t('noCountry');
const local=name=>localTaxonName(name,state.lang);
const modelName=name=>/^scotese/i.test(name||'')?'Scotese 2021':/^gplates/i.test(name||'')?'GPlates 2013':name||t('unavailable');
const precisionDigits=()=>state.precision===.0001?4:state.precision===.01?2:1;
const axes={zh:['北','南','东','西'],en:['N','S','E','W'],de:['N','S','O','W'],el:['Β','Ν','Α','Δ']};
const coordinate=(latitude,longitude)=>{
 const cardinals=axes[state.lang];
 return format(Math.abs(latitude),3)+'° '+cardinals[latitude<0?1:0]+' · '+format(Math.abs(longitude),3)+'° '+cardinals[longitude<0?3:2];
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
const renderer=makeReliefRenderer($('relief'));
const overlay=$('points').getContext('2d');
let manifest,gridIssue='',probe=null,queued=0,lastSize='',seekPosition,playStart,playOrigin;
let clockStamp=0;
let intervals=[],windowAges=[],windowKey='',fullTimer=0,selectedModel;
const previewRasters=new Map(),fullRasters=new Map();

function snap(value) {
 const {younger,older}=span[state.extent];
 const snapped=Math.round(value/state.precision)*state.precision;
 return clamp(Number(snapped.toFixed(precisionDigits())),younger,older);
}

function setAge(value,{exact=false,refresh=true}={}){
 const {younger,older}=span[state.extent];
 if(!Number.isFinite(value))return;
 const age=exact?clamp(value,younger,older):snap(value);
 if(age===state.age)return;
 state.age=age;
 updateGridWindow();
 updateTimeline();
 if(refresh)refreshDiscoveries();
 scheduleDraw();
}

function updateTimeline(){
 const {younger,older}=span[state.extent];
 const age=state.age;
 $('age').min=younger;$('age').max=older;$('age').value=age;
 $('age').setAttribute('aria-valuetext',date(age,4));
 $('time-number').min=younger;$('time-number').max=older;
 if(document.activeElement!==$('time-number'))$('time-number').value=age;
 $('range-older').textContent=date(older);$('range-younger').textContent=date(younger);
 $('age-display').textContent=date(age,Math.max(precisionDigits(),Number.isInteger(age*100)?2:4));
 for(const button of $('stages').children){
  const younger=Number(button.dataset.younger),older=Number(button.dataset.older);
  button.setAttribute('aria-pressed',String(age<=older&&(age>younger||age===0&&younger===0)));
 }
 for(const button of $('source-slices').querySelectorAll('button'))button.setAttribute('aria-pressed',String(Number(button.value)===age));
 const index=manifest?.agesMa.findIndex(anchor=>anchor>=age)??-1;
 $('generation').textContent=index<0?t('awaiting'):manifest.agesMa[index]===age?t('anchor')
  :t('interpolation',{older:date(manifest.agesMa[index]),younger:date(manifest.agesMa[index-1])});
}

function paintIntervals(){
 const {younger,older}=span[state.extent];
 const matches=intervals.filter(unit=>state.extent==='all'?unit.rank==='epoch':midMiocene.has(unit.id));
 const buttons=matches.filter(unit=>unit.older>younger&&unit.younger<older).sort((a,b)=>b.older-a.older).map(unit=>{
  const oldest=Math.min(older,unit.older),youngest=Math.max(younger,unit.younger);
  const name=state.lang==='el'&&greekIntervals[unit.id]||geologicalName(unit,state.lang);
  const button=text('button',name);button.type='button';
  button.title=name+' · '+date(oldest)+' – '+date(youngest);
  button.setAttribute('aria-label',button.title);
  button.style.flexGrow=oldest-youngest;
  button.dataset.older=oldest;button.dataset.younger=youngest;
  button.addEventListener('click',()=>{stopPlayback();setAge((oldest+youngest)/2);persist();});
  return button;
 });
 $('stages').replaceChildren(...buttons);
}

function updateExtent(value){
 state.extent=value;
 $('extent').value=value;
 const bounds=span[value];
 state.age=clamp(state.age,bounds.younger,bounds.older);
 paintIntervals();
 updateGridWindow();
 updateTimeline();
 refreshDiscoveries();
 scheduleDraw();
}

function persist(){
 const url=new URL(location.href);
 url.searchParams.set('lang',state.lang);
 url.searchParams.set('age',state.age);
 if(state.taxon)url.searchParams.set('taxon',state.taxon);else url.searchParams.delete('taxon');
 history.replaceState(null,'',url);
}

function match(record){
 const query=key(state.taxon);
 return (!state.country||record.countryCode===state.country)&&
  (!state.activeOnly||(record.oldestMa>=state.age&&record.youngestMa<=state.age))&&
  (!query||record.search.includes(query));
}

function discoveryHeading(row){
 return row.locality||row.formation||[row.region,region(row)].filter(Boolean).join(' · ');
}

function refreshDiscoveries(){
 if(!state.records.length)return;
 state.filtered=state.records.filter(match);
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
  : t('noMatches');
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
  button.addEventListener('click',()=>selectSite(item, true));
  return button;
 });
 list.replaceChildren(...buttons);
 if(state.groups.length>22)list.append(text('small',t('listLimit')));
}

function renderSite(){
 const panel=$('site-detail');
 panel.hidden=!state.selected;
 if(!state.selected)return;
 const row=state.selected.record;
 const lines=[
  ['where',[mapContinent(row.continent,state.lang),region(row),row.region,row.county].filter(Boolean).join(' · ')],
  ['locality',row.locality],
  ['formation',row.formation],
  ['recordAge',rangeLabel(row)],
  ['modernCoords',Number.isFinite(row.latitude)?coordinate(row.latitude,row.longitude):t('unavailable')],
  ['paleoCoords',Number.isFinite(row.paleoLatitude)?coordinate(row.paleoLatitude,row.paleoLongitude):t('noPaleo')],
  ['coordinateModel',Number.isFinite(row.paleoLatitude)?[modelName(row.paleoModel),Number.isFinite(row.paleoAgeMa)?date(row.paleoAgeMa):''].filter(Boolean).join(' · '):''],
 ];
 const facts=text('dl','');
 for(const [label,value] of lines)if(value)facts.append(text('dt',t(label)),text('dd',value));
 const name=local(row.taxon);
 const rank=mapRank(row.taxonRank,state.lang);
 panel.replaceChildren(text('h3',name),text('p',[name!==row.taxon?row.taxon:'',rank].filter(Boolean).join(' · ')),
  facts,sourceLink(t('openRecord'),row.sourceUrl));
}

function selectSite(item,center){
 state.selected=item;
 if(center&&item.mappable){
  const [latitude,longitude]=pointFor(item.record);
  state.longitude=longitude;
  state.latitude=state.projection==='globe'?latitude:Math.abs(latitude)>48?Math.sign(latitude)*35:0;
  state.zoom=Math.max(state.zoom,state.projection==='flat'?1.3:1);
 }
 paintList();
 renderSite();
 scheduleDraw();
}

function resizeCanvas(canvas,w,h,ratio){
 canvas.width=Math.max(1,Math.round(w*ratio));
 canvas.height=Math.max(1,Math.round(h*ratio));
}

function modelForGrid(){
 const grid=state.grid;
 if(!grid||grid.key!==windowKey)return null;
 const method=state.field==='difference'?'variational':state.method;
 const blend=state.training?.defaultBlend??0;
 const signature=[grid.key,state.age,method,blend].join(':');
 if(selectedModel?.signature!==signature){
  selectedModel={signature,model:prepareTemporalModel(grid.ages,state.age,{method,blend})};
 }
 return selectedModel.model;
}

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
 const model=modelForGrid();
 const mode=state.mode==='modern'?'modern':state.field;
 renderer.draw(camera,{grid:state.grid,model,modern:state.modern,mode,graticule:state.graticule});
 paintPoints(camera);
 if(probe){
  const point=locatePoint(probe.x,probe.y,camera);
  $('probe').textContent=!point?'':coordinate(point.latitude,point.longitude)+(state.mode==='paleo'&&model
   ?' · '+format(Math.round(mode==='difference'?Math.abs(heightAt(point,state.grid,model)-heightAt(point,state.grid,model,true)):heightAt(point,state.grid,model)),0)+' m':'');
 }
}

function scheduleDraw(){if(!queued)queued=requestAnimationFrame(draw);}

function paintPoints(camera){
 const {width,height}=camera,scale=overlay.canvas.width/width;
 overlay.setTransform(scale,0,0,scale,0,0);
 overlay.clearRect(0,0,width,height);
 const cells=new Map();
 for(const item of state.groups){
  if(!item.mappable)continue;
  const [latitude,longitude]=pointFor(item.record);
  const p=projectPoint(longitude,latitude,camera);
  if(!p.visible)continue;
  const cell=Math.floor(p.x/20)+':'+Math.floor(p.y/20);
  const previous=cells.get(cell);
  if(previous){
   previous.count++;
   if(item.id===state.selected?.id){previous.item=item;previous.x=p.x;previous.y=p.y;previous.selected=true;}
  }else cells.set(cell,{item,x:p.x,y:p.y,count:1,selected:item.id===state.selected?.id});
 }
 state.markerZones=[...cells.values()].sort((a,b)=>Number(a.selected)-Number(b.selected));
 for(const point of state.markerZones){
  const radius=point.selected?8:point.count===1?3.8:clamp(5.5+Math.log2(point.count)*1.2,6,13);
  point.radius=radius;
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

function mapStatus(){
 const mode=state.mode==='modern';
 $('map-status').textContent=mode
  ? state.modern?t('modernStatus'):t(state.modernError?'modernError':'loadingModern')
  : state.grid?(state.grid.spec.longitudeStep===.1?t('fullGrid'):[t('previewGrid'),gridIssue?t(gridIssue):state.playing?'':t('loadingFull')].filter(Boolean).join(' · '))
   :t(gridIssue||'loadingGrid');
 $('scale-caption').textContent=t(mode?'modernLand':state.field==='difference'?'differenceMetres':'relief');
 $('scale-range').textContent=mode?'':state.field==='difference'?'0 · 32 · 511+':'−6000 · 0 · +4000';
 $('ramp').hidden=mode;
 $('ramp').classList.toggle('difference',state.field==='difference');
 $('method-select').disabled=mode;
 $('field').disabled=mode;
}

function setMode(mode){
 state.mode=mode;
 $('paleo-mode').setAttribute('aria-pressed',String(mode==='paleo'));
 $('modern-mode').setAttribute('aria-pressed',String(mode==='modern'));
 mapStatus();
 refreshDiscoveries();
 scheduleDraw();
}

function setProjection(projection){
 state.projection=projection;
 $('flat').setAttribute('aria-pressed',String(projection==='flat'));
 $('globe').setAttribute('aria-pressed',String(projection==='globe'));
 scheduleDraw();
}

function loadRaster(age,preview){
 const cache=preview?previewRasters:fullRasters;
 if(cache.has(age)){
  const promise=cache.get(age);
  cache.delete(age);cache.set(age,promise);
  return promise;
 }
 const spec=preview?manifest.previewGrid:manifest.grid;
 const file=manifest.slices[age][preview?'previewFile':'file'];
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
 if(!preview&&cache.size>7)cache.delete(cache.keys().next().value);
 return promise;
}

async function showGrid(ages,key,preview){
 try{
  const values=await Promise.all(ages.map(age=>loadRaster(age,preview)));
  if(key!==windowKey||(preview&&state.grid?.spec===manifest.grid))return;
  state.grid={ages,key,values,spec:preview?manifest.previewGrid:manifest.grid};
  gridIssue='';
 }catch{
  if(key!==windowKey)return;
  gridIssue=state.grid?'fullError':'gridError';
 }
 mapStatus();
 scheduleDraw();
}

function queueFullGrid(){
 clearTimeout(fullTimer);
 if(!manifest||state.playing||state.grid?.spec===manifest.grid)return;
 const key=windowKey,ages=windowAges;
 fullTimer=setTimeout(()=>void showGrid(ages,key,false),210);
}

function updateGridWindow(){
 if(!manifest)return;
 const ages=selectTemporalWindow(manifest.agesMa,state.age);
 const key=ages.join(',');
 if(key===windowKey)return;
 windowAges=ages;windowKey=key;
 state.grid=null;gridIssue='';
 mapStatus();
 void showGrid(ages,key,true);
 queueFullGrid();
}

function renderValidation(){
 const result=state.training;
 if(!result){
  if(state.trainingError)$('validation').replaceChildren(text('p',t('validationMissing')));
  return;
 }
 const table=text('table','');
 const head=text('tr','');
 for(const key of ['held','linearError','fitError','transfer'])head.append(text('th',t(key)));
 const header=text('thead','');header.append(head);table.append(header);
 const body=text('tbody','');
 for(const row of result.validation){
  const item=text('tr','');
  for(const label of [date(row.heldMa),...[row.linear,row.calibrated,row.transfer].map(metric=>format(metric.rmseM,1)+' m')])item.append(text('td',label));
  body.append(item);
 }
 table.append(body);
 if(result.summary){
  const footer=text('tfoot',''),row=text('tr','');
  row.append(text('th',t('aggregate')));
  for(const metric of [result.summary.linear,result.summary.calibrated,result.summary.transfer]){
   row.append(text('td',format(metric.rmseM,1)+' m'));
  }
  footer.append(row);table.append(footer);
 }
 $('validation').replaceChildren(table,text('p',t('validationSummary')));
}

function paintSourceSlices(){
 if(!manifest)return;
 const buttons=[...manifest.agesMa].reverse().map(age=>{
  const button=text('button',date(age));button.type='button';button.value=age;
  button.addEventListener('click',()=>{
   stopPlayback();
   if(age<span[state.extent].younger||age>span[state.extent].older)updateExtent('all');
   setAge(age,{exact:true});
   persist();
  });
  return button;
 });
 $('source-slices').replaceChildren(text('span',t('sourceMaps')),...buttons);
}

function paintDiscoveryFilters(){
 if(!state.records.length)return;
 const names=[...new Set(state.records.map(row=>row.taxon))].sort((a,b)=>local(a).localeCompare(local(b),state.lang));
 $('taxa').replaceChildren(...names.map(name=>new Option(name,local(name))));
 const codes=[...new Set(state.records.map(row=>row.countryCode).filter(Boolean))].sort((a,b)=>countryName(a).localeCompare(countryName(b),state.lang));
 $('country').replaceChildren(new Option(t('allCountries'),''),...codes.map(code=>new Option(countryName(code),code)));
 $('country').value=state.country;
}

function applyLanguage(){
 namesByRegion=new Intl.DisplayNames([state.lang],{type:'region',fallback:'none'});
 numbers=new Map();
 localizeMapDocument(state.lang);
 $('map-language').value=state.lang;
 $('play').textContent=t(state.playing?'pause':'play');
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
 paintDiscoveryFilters();
 refreshDiscoveries();
 if(state.occurrenceError)$('occurrence-count').textContent=t('occurrencesError');
}

function buildControls(){
 $('map-language').addEventListener('change',event=>{state.lang=mapLanguage(event.target.value);applyLanguage();persist();});
 $('age').addEventListener('input',event=>{stopPlayback();setAge(Number(event.target.value));});
 $('age').addEventListener('change',persist);
 $('age').addEventListener('keydown',event=>{
  const direction={ArrowLeft:1,ArrowRight:-1,ArrowUp:1,ArrowDown:-1}[event.key];
  if(!direction)return;
  event.preventDefault();stopPlayback();setAge(state.age+direction*state.precision);persist();
 });
 $('time-number').addEventListener('change',event=>{
  stopPlayback();setAge(Number(event.target.value),{exact:true});event.target.value=state.age;persist();
 });
 $('precision').addEventListener('change',event=>{state.precision=Number(event.target.value);stopPlayback();setAge(state.age);updateTimeline();});
 $('extent').addEventListener('change',event=>{stopPlayback();updateExtent(event.target.value);persist();});
 $('method-select').addEventListener('change',event=>{state.method=event.target.value;scheduleDraw();});
 $('field').addEventListener('change',event=>{state.field=event.target.value;mapStatus();scheduleDraw();});
 $('graticule').addEventListener('change',event=>{state.graticule=event.target.checked;scheduleDraw();});
 $('taxon').value=state.taxon;
 $('taxon').addEventListener('input',event=>{state.taxon=event.target.value;refreshDiscoveries();persist();});
 $('country').addEventListener('change',event=>{state.country=event.target.value;refreshDiscoveries();});
 $('active-only').addEventListener('change',event=>{state.activeOnly=event.target.checked;refreshDiscoveries();});
 $('modern-mode').addEventListener('click',()=>setMode('modern'));
 $('paleo-mode').addEventListener('click',()=>setMode('paleo'));
 $('flat').addEventListener('click',()=>setProjection('flat'));
 $('globe').addEventListener('click',()=>setProjection('globe'));
 $('fit').addEventListener('click',()=>{state.longitude=state.latitude=0;state.zoom=1;scheduleDraw();});
 $('zoom-in').addEventListener('click',()=>zoomBy(1.3));
 $('zoom-out').addEventListener('click',()=>zoomBy(1/1.3));
 $('play').addEventListener('click',()=>state.playing?stopPlayback():startPlayback());
}

function playbackFrame(stamp){
 if(!state.playing)return;
 if(!playStart)playStart=stamp;
 const age=playOrigin-(stamp-playStart)*(state.extent==='all'?.0022:.00055);
 if(age<=span[state.extent].younger){setAge(span[state.extent].younger,{exact:true});stopPlayback();return;}
 if(stamp-clockStamp>(renderer.fallback?90:45)){setAge(age);clockStamp=stamp;}
 state.frame=requestAnimationFrame(playbackFrame);
}
function startPlayback(){
 const {older,younger}=span[state.extent];
 playStart=0;clockStamp=0;playOrigin=state.age<=younger+.00001?older:state.age;
 state.playing=true;clearTimeout(fullTimer);
 $('play').textContent=t('pause');$('play').setAttribute('aria-pressed','true');mapStatus();
 if(manifest)for(const age of manifest.agesMa)void loadRaster(age,true).catch(()=>{});
 state.frame=requestAnimationFrame(playbackFrame);
}
function stopPlayback(){
 if(!state.playing)return;
 state.playing=false;cancelAnimationFrame(state.frame);
 $('play').textContent=t('play');$('play').setAttribute('aria-pressed','false');
 queueFullGrid();
 persist();
}

function zoomBy(factor){state.zoom=clamp(state.zoom*factor,1,6);scheduleDraw();}
function shift(dx,dy){
 if(!state.camera)return;
 const {radius,flatWidth,flatHeight}=state.camera;
 if(state.projection==='globe'){
  state.longitude=wrapLongitude(state.longitude-60*dx/radius);
  state.latitude=clamp(state.latitude+60*dy/radius,-85,85);
 }else{
  state.longitude=wrapLongitude(state.longitude-180*dx/flatWidth);
  const bound=Math.max(0,1-1/state.zoom);
  const sin=Math.sin(state.latitude*Math.PI/180);
  state.latitude=Math.asin(clamp(sin+dy/flatHeight,-bound,bound))*180/Math.PI;
 }
 scheduleDraw();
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
   if(before>4)zoomBy(Math.hypot(event.clientX-other.x,event.clientY-other.y)/before);
  } else shift(event.clientX-previous.x,event.clientY-previous.y);
  pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  if(seekPosition&&Math.hypot(event.clientX-seekPosition.x,event.clientY-seekPosition.y)>5)seekPosition.tap=false;
 }else{
  probe=point;
  const p=state.camera&&locatePoint(point.x,point.y,state.camera);
  const m=modelForGrid();
  $('probe').textContent=p?coordinate(p.latitude,p.longitude)+(m&&state.mode==='paleo'
   ?' · '+format(Math.round(state.field==='difference'?Math.abs(heightAt(p,state.grid,m)-heightAt(p,state.grid,m,true)):heightAt(p,state.grid,m)),0)+' m':''):'';
 }
});
map.addEventListener('pointerleave',()=>{probe=null;$('probe').textContent='';});
map.addEventListener('pointerup',event=>{
 if(!pointers.has(event.pointerId))return;
 pointers.delete(event.pointerId);
 if(!seekPosition?.tap||pointers.size)return;
 const bounds=map.getBoundingClientRect(),x=event.clientX-bounds.left,y=event.clientY-bounds.top;
 const hit=state.markerZones.findLast(item=>Math.hypot(item.x-x,item.y-y)<=item.radius+6);
 if(hit)selectSite(hit.item,false);
});
map.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);seekPosition=null;});
map.addEventListener('wheel',event=>{
 if(!event.ctrlKey&&!event.metaKey&&document.activeElement!==map)return;
 event.preventDefault();zoomBy(Math.exp(-event.deltaY*.0015));
},{passive:false});
map.addEventListener('keydown',event=>{
 if(event.target!==map)return;
 const offset={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,-35],ArrowDown:[0,35]}[event.key];
 if(offset){event.preventDefault();shift(...offset);}
 else if(['=','+','-'].includes(event.key)){event.preventDefault();zoomBy(event.key==='-'?1/1.25:1.25);}
});
new ResizeObserver(scheduleDraw).observe(map);
buildControls();applyLanguage();updateExtent(state.extent);setMode(state.mode);setProjection(state.projection);scheduleDraw();

fetchJSON('manifest.json').then(value=>{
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
}).catch(()=>{
 gridIssue='gridError';
 mapStatus();
});
fetchJSON('model-validation.json').then(value=>{state.training=value;renderValidation();scheduleDraw();})
 .catch(()=>{state.trainingError=true;renderValidation();});
fetchJSON('occurrences.json').then(data=>{
 state.records=data.records.map(row=>({...row,search:key([row.taxon,local(row.taxon),...chineseTaxonAliases(row.taxon)].join(' '))}));
 paintDiscoveryFilters();
 if(state.taxon&&!params.has('age')){
  const taxa=state.records.filter(row=>key(row.taxon)===key(state.taxon));
  const midpoints=taxa.map(row=>(row.youngestMa+row.oldestMa)/2).sort((a,b)=>a-b);
  if(midpoints.length)setAge(midpoints[Math.floor(midpoints.length/2)],{exact:true});
 }
 refreshDiscoveries();
}).catch(()=>{state.occurrenceError=true;$('occurrence-count').textContent=t('occurrencesError');});
fetch(new URL('./data/stratigraphy.json',import.meta.url)).then(response=>{
 if(!response.ok)throw Error('HTTP '+response.status);
 return response.json();
}).then(data=>{intervals=data.units;paintIntervals();updateTimeline();}).catch(()=>{});
const modern=new Image();
modern.onload=()=>{state.modern=modern;mapStatus();scheduleDraw();};
modern.onerror=()=>{state.modernError=true;mapStatus();};
modern.src=sourcePath('modern-land.png');
