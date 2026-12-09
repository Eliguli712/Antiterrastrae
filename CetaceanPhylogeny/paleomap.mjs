import {prepareTemporalModel} from './paleomap-model.mjs';
import {makeReliefRenderer,mapCamera,projectPoint,locatePoint,heightAt,wrapLongitude} from './paleomap-renderer.mjs';
import {chineseTaxonAliases,localTaxonName,localTaxonRank} from './taxon-labels.mjs';

const $=id=>document.getElementById(id);
const root=new URL('./data/paleomap/',import.meta.url);
const params=new URLSearchParams(location.search);
const stages=[
 {name:'兰盖期',older:15.98,younger:13.82},
 {name:'塞拉瓦尔期',older:13.82,younger:11.63},
 {name:'托尔托纳期',older:11.63,younger:7.246},
];
const span={miocene:{younger:7.246,older:15.98},all:{younger:5,older:20}};
const state={
 age:13.8,precision:.1,extent:'miocene',method:'variational',field:'terrain',mode:'paleo',
 projection:'flat',longitude:0,latitude:0,zoom:1,graticule:true,grid:null,modern:null,
 training:null,records:[],filtered:[],groups:[],markerZones:[],selected:null,taxon:params.get('taxon')||'',
 country:'',activeOnly:true,playing:false,frame:0,camera:null,
};
const modernNames=new Intl.DisplayNames(['zh-CN'],{type:'region',fallback:'none'});
const continents={Africa:'非洲',Asia:'亚洲',Europe:'欧洲','North America':'北美洲','South America':'南美洲',Oceania:'大洋洲',Antarctica:'南极洲',Australasia:'澳大拉西亚'};
const initialize=Number(params.get('age'));
if(params.has('age')&&initialize>=5&&initialize<=20){
 state.age=initialize;
 if(initialize<span.miocene.younger||initialize>span.miocene.older)state.extent='all';
}
const format=(value,max=2)=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:max}).format(value);
const date=(value, max=4)=>format(value,max)+' Ma';
const text=(type,value)=>Object.assign(document.createElement(type),{textContent:value});
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const key=value=>String(value??'').normalize('NFKC').replaceAll('_',' ').trim().toLowerCase();
const sourcePath=file=>new URL(file,root).href;
const region=row=>row.countryCode ? modernNames.of(row.countryCode)||row.countryCode : row.marineRegion||'未提供国家或地区';
const local=name=>localTaxonName(name,'zh');
const modelName=name=>/^scotese/i.test(name||'')?'Scotese 2021':/^gplates/i.test(name||'')?'GPlates 2013':name||'未提供';
const precisionDigits=()=>state.precision===.0001?4:state.precision===.01?2:1;
const coordinate=(latitude,longitude)=>format(Math.abs(latitude),3)+'°'+(latitude<0?'南':'北')+'，'+format(Math.abs(longitude),3)+'°'+(longitude<0?'西':'东');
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
let ready=false;

function snap(value) {
 const {younger,older}=span[state.extent];
 const snapped=Math.round(value/state.precision)*state.precision;
 return clamp(Number(snapped.toFixed(precisionDigits())),younger,older);
}

function setAge(value,{exact=false,refresh=true}={}){
 const {younger,older}=span[state.extent];
 if(!Number.isFinite(value))return;
 const age=exact?clamp(value,younger,older):snap(value);
 if(age===state.age&&ready)return;
 state.age=age;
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
 for(const [index,button] of [...$('stages').children].entries()){
  const stage=stages[index];
  button.setAttribute('aria-pressed',String(age<=stage.older&&age>stage.younger));
 }
 for(const button of $('source-slices').querySelectorAll('button'))button.setAttribute('aria-pressed',String(Number(button.value)===age));
 const m=manifest&&prepareTemporalModel(manifest.agesMa,age);
 $('generation').textContent=m?.isAnchor?'官方原始切片':m?`${m.olderMa} 与 ${m.youngerMa} Ma 之间的插值`:'等候原始切片';
}

function updateExtent(value){
 state.extent=value;
 $('extent').value=value;
 const bounds=span[value];
 state.age=clamp(state.age,bounds.younger,bounds.older);
 updateTimeline();
 refreshDiscoveries();
 scheduleDraw();
}

function persist(){
 const url=new URL(location.href);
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
  ? `${format(state.filtered.length,0)} 条化石记录 · ${format(state.groups.length,0)} 处发现地 · ${format(mapped,0)} 处可绘制${missing?' · '+format(missing,0)+' 处缺所选坐标':''}`
  : '当前筛选无记录。可调整年代，或取消「仅显示所选年代相交的记录」。';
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
  button.append(text('small',[region(record),local(record.taxon),item.count>1?`${item.count} 条记录`:''].filter(Boolean).join(' · ')));
  button.addEventListener('click',()=>selectSite(item, true));
  return button;
 });
 list.replaceChildren(...buttons);
 if(state.groups.length>22)list.append(text('small','列表显示记录最多的 22 处。地图包含全部可绘制发现地，可按国家或物种缩小范围。'));
}

function renderSite(){
 const panel=$('site-detail');
 panel.hidden=!state.selected;
 if(!state.selected)return;
 const row=state.selected.record;
 const lines=[
  ['发现洲、国家与地区',[continents[row.continent]||row.continent,region(row),row.region,row.county].filter(Boolean).join(' · ')],
  ['发现地点',row.locality],
  ['地层',row.formation],
  ['记录年代',rangeLabel(row)],
  ['现代坐标',Number.isFinite(row.latitude)?coordinate(row.latitude,row.longitude):'未提供'],
  ['古坐标',Number.isFinite(row.paleoLatitude)?coordinate(row.paleoLatitude,row.paleoLongitude):'未提供适用的古坐标'],
  ['古坐标模型',Number.isFinite(row.paleoLatitude)?[modelName(row.paleoModel),Number.isFinite(row.paleoAgeMa)?date(row.paleoAgeMa):''].filter(Boolean).join(' · '):''],
 ];
 const facts=text('dl','');
 for(const [label,value] of lines)if(value)facts.append(text('dt',label),text('dd',value));
 const name=local(row.taxon);
 panel.replaceChildren(text('h3',name),text('p',name===row.taxon?localTaxonRank(row.taxonRank,'zh'):row.taxon+' · '+localTaxonRank(row.taxonRank,'zh')),
  facts,sourceLink('查看化石源记录',row.sourceUrl));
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
 const model=state.grid&&manifest?prepareTemporalModel(manifest.agesMa,state.age,{
  method:state.field==='difference'?'variational':state.method,
  blend:state.training?.defaultBlend??0,
 }):null;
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
  ? state.modern?'现代陆地边界 · 发现地坐标':'正在读取现代陆地边界…'
  : state.grid?(state.grid.spec.longitudeStep===.1?'0.1° 原始空间网格':'0.5° 预览网格 · '+(gridIssue||'正在载入 0.1° 网格'))
   :gridIssue||'正在读取古地理网格…';
 $('scale-caption').textContent=mode?'现代陆地边界':state.field==='difference'?'两种插值的绝对差（米）':'高程与海深（米）';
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

async function gridAt(spec,field){
 const values=await Promise.all(manifest.agesMa.map(async age=>{
  const response=await fetch(sourcePath(manifest.slices[age][field]));
  if(!response.ok||!response.body)throw Error('HTTP '+response.status);
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(bytes.byteLength!==spec.width*spec.height*2)throw Error('栅格字节数不符');
  if(new Uint8Array(new Uint16Array([256]).buffer)[0]===0)return new Int16Array(bytes);
  const source=new DataView(bytes);
  return Int16Array.from({length:bytes.byteLength/2},(_,i)=>source.getInt16(i*2,true));
 }));
 return {spec,values};
}

function renderValidation(){
 const result=state.training;
 if(!result)return;
 const table=text('table','');
 const head=text('tr','');
 for(const label of ['留出年代','线性误差','变分拟合误差','跨年代检验'])head.append(text('th',label));
 const header=text('thead','');header.append(head);table.append(header);
 const body=text('tbody','');
 for(const row of result.validation){
  const item=text('tr','');
  for(const label of [date(row.heldMa),...[row.linear,row.calibrated,row.transfer].map(metric=>format(metric.rmseM,1)+' m')])item.append(text('td',label));
  body.append(item);
 }
 table.append(body);
 $('validation').replaceChildren(table,text('p','表中为均方根误差。跨年代检验使用另一个留出切片拟合的系数，10 Ma 的误差略降，15 Ma 升高。两次拟合的沿岸海陆判别率均未提高。'));
}

function buildControls(){
 for(const stage of stages){
  const button=text('button',stage.name);
  button.type='button';button.style.flexGrow=stage.older-stage.younger;
  button.title=date(stage.older)+' – '+date(stage.younger);
  button.addEventListener('click',()=>{stopPlayback();setAge((stage.older+stage.younger)/2);persist();});
  $('stages').append(button);
 }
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
 const age=playOrigin-(stamp-playStart)*.00055;
 if(age<=span[state.extent].younger){setAge(span[state.extent].younger,{exact:true});stopPlayback();return;}
 if(stamp-clockStamp>(renderer.fallback?90:45)){setAge(age);clockStamp=stamp;}
 state.frame=requestAnimationFrame(playbackFrame);
}
function startPlayback(){
 const {older,younger}=span[state.extent];
 playStart=0;clockStamp=0;playOrigin=state.age<=younger+.00001?older:state.age;
 state.playing=true;$('play').textContent='暂停';$('play').setAttribute('aria-pressed','true');
 state.frame=requestAnimationFrame(playbackFrame);
}
function stopPlayback(){
 if(!state.playing)return;
 state.playing=false;cancelAnimationFrame(state.frame);
 $('play').textContent='播放';$('play').setAttribute('aria-pressed','false');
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
  const m=state.grid&&manifest&&prepareTemporalModel(manifest.agesMa,state.age,{
   method:state.field==='difference'?'variational':state.method,blend:state.training?.defaultBlend??0,
  });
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
buildControls();updateExtent(state.extent);mapStatus();scheduleDraw();

fetchJSON('manifest.json').then(async value=>{
 manifest=value;
 $('source-slices').append(text('span','官方切片'));
 for(const age of [...manifest.agesMa].reverse()){
  const button=text('button',date(age));button.type='button';button.value=age;
  button.addEventListener('click',()=>{stopPlayback();updateExtent('all');setAge(age,{exact:true});persist();});
  $('source-slices').append(button);
 }
 const downloads=text('div','');downloads.className='source-downloads';
 for(const age of [...manifest.agesMa].reverse()){
  const a=text('a',date(age)+' NetCDF');
  a.href=sourcePath(manifest.slices[age].sourceFile);a.download='';
  downloads.append(a);
 }
 $('method').querySelector('.source-links').append(downloads);
 updateTimeline();
 state.grid=await gridAt(manifest.previewGrid,'previewFile');
 ready=true;mapStatus();scheduleDraw();
 try {state.grid=await gridAt(manifest.grid,'file');}
 catch {gridIssue='完整网格未能载入';}
 mapStatus();scheduleDraw();
}).catch(()=>{
 gridIssue='古地理网格未能载入。可尝试刷新页面。';
 mapStatus();
});
fetchJSON('model-validation.json').then(value=>{state.training=value;renderValidation();scheduleDraw();})
 .catch(()=>{$('validation').append(text('p','拟合系数暂不可用，地图使用线性插值。'));});
fetchJSON('occurrences.json').then(data=>{
 state.records=data.records.map(row=>({...row,search:key([row.taxon,local(row.taxon),...chineseTaxonAliases(row.taxon)].join(' '))}));
 const names=[...new Set(state.records.map(row=>row.taxon))].sort((a,b)=>local(a).localeCompare(local(b),'zh'));
 for(const name of names){
  const option=text('option',name);
  option.value=local(name);$('taxa').append(option);
 }
 const countryName=code=>modernNames.of(code)||code;
 const codes=[...new Set(state.records.map(row=>row.countryCode).filter(Boolean))].sort((a,b)=>countryName(a).localeCompare(countryName(b),'zh'));
 for(const code of codes)$('country').add(new Option(countryName(code),code));
 if(state.taxon&&!params.has('age')){
  const taxa=state.records.filter(row=>key(row.taxon)===key(state.taxon));
  const earliest=taxa[0];
  if(earliest){
   const age=(earliest.youngestMa+earliest.oldestMa)/2;
   if(age>=5&&age<=20){if(age<span.miocene.younger||age>span.miocene.older)updateExtent('all');setAge(age,{exact:true});}
  }
 }
 refreshDiscoveries();
}).catch(()=>{$('occurrence-count').textContent='化石记录未能载入。';});
const modern=new Image();
modern.onload=()=>{state.modern=modern;mapStatus();scheduleDraw();};
modern.onerror=()=>{if(state.mode==='modern')$('map-status').textContent='现代陆地边界未能载入。';};
modern.src=sourcePath('modern-land.png');
