const rad=Math.PI/180, degrees=1/rad, earth=6371.0088;
const oldest=55, youngest=0;
const paleomapData=new URL('./data/paleomap/',import.meta.url);
const palettes=[[84,103,82],[35,107,138],[26,78,112],[15,50,83]];
const copy={
 en:{
  title:'Marine habitat scenario',area:'Ocean-connected candidate area',globe:'Spherical globe',equal:'Equal-area view',
  cap:'Marine distance cap',anchors:'Anchor sites',age:'Map age',timeline:'Map time from 55 Ma to the present',
  layers:'Coordinate frame',paleo:'Paleogeographic reconstruction',modern:'Modern discovery sites',reset:'Fossil midpoint',
  play:'Play to present',pause:'Pause',source:'PaleoDEM source',openMap:'Open paleogeography and fossil localities',
  slice:'PALEOMAP source slice',interpolation:'Linear relief interpolation',nearest:'Nearest source slice',
  ancientPoints:'dated fossil sites with paleocoordinates',modernPoints:'dated fossil sites with modern coordinates',
  noAgeMatch:'No fossil age range includes the selected time.',noCoords:'Matching fossils have no coordinates in this frame.',
  noMarine:'No matching marine sites have paleocoordinates.',noWater:'No water cell lies within 350 km of a dated paleopoint.',
  fresh:'Freshwater taxon. Land and fossil locations can still be explored.',
  note:'Drag or use the arrow keys to rotate. Gold marks fossil localities. Cyan estimates water reachable from marine paleopoints after snapping up to 350 km to a water cell. This scenario uses equal-area cells and does not model currents, climate, salinity or habitat preference.',
  caveat:'PBDB paleopoints retain their source model and age. Moving the timeline tests overlap with published fossil age ranges and changes the terrain.',
  missing:'Unable to load the ocean grid.',
 },
 zh:{
  title:'海洋栖息区情景',area:'相连海域候选面积',globe:'三维球面',equal:'等面积视图',
  cap:'海域距离上限',anchors:'锚定产地',age:'地图年代',timeline:'从 5500 万年前到现今的地图时间轴',
  layers:'坐标框架',paleo:'古地理重建',modern:'现代发现地',reset:'化石年代中点',
  play:'播放到现今',pause:'暂停',source:'PaleoDEM 数据来源',openMap:'打开古地理重建与发现地地图',
  slice:'PALEOMAP 原始切片',interpolation:'地形线性插值',nearest:'最接近的原始切片',
  ancientPoints:'处有古坐标的定年化石地点',modernPoints:'处有现代坐标的定年化石地点',
  noAgeMatch:'没有已知化石的年代范围覆盖所选时点。',noCoords:'年代相符的化石缺少此坐标框架中的坐标。',
  noMarine:'年代相符的海相化石缺少古坐标。',noWater:'定年古坐标周围 350 公里内未找到水域网格。',
  fresh:'该物种属于淡水类群。仍可查看地形和化石发现地。',
  note:'拖动或按方向键旋转。金色是化石产地。海相化石的古坐标可与 350 公里内的水域网格对齐，青色表示推算的可达水域。面积采用等面积网格，情景未纳入洋流、气候、盐度或栖息地偏好。',
  caveat:'PBDB 古坐标保留原始重建模型及年代。时间轴改变地形，并按已发表的化石年代范围筛选记录。',
  missing:'暂时无法加载海洋网格。',
 },
 de:{
  title:'Szenario für Meereshabitat',area:'Zusammenhängende mögliche Wasserfläche',globe:'Kugelansicht',equal:'Flächentreue Ansicht',
  cap:'Maximaler Meeresradius',anchors:'Ankerfundorte',age:'Kartenalter',timeline:'Kartenzeit von 55 Ma bis heute',
  layers:'Koordinatenrahmen',paleo:'Paläogeografische Rekonstruktion',modern:'Heutige Fundorte',reset:'Mitte des Fossilalters',
  play:'Bis heute abspielen',pause:'Pause',source:'PaleoDEM-Quelle',openMap:'Paläogeografie und Fundorte öffnen',
  slice:'PALEOMAP-Quellzeitscheibe',interpolation:'Lineare Reliefinterpolation',nearest:'Nächstgelegene Quellzeitscheibe',
  ancientPoints:'datierte Fundorte mit Paläokoordinaten',modernPoints:'datierte Fundorte mit heutigen Koordinaten',
  noAgeMatch:'Kein bekanntes Fossilalter umfasst die ausgewählte Zeit.',noCoords:'Für passende Fossilien fehlen Koordinaten in diesem Rahmen.',
  noMarine:'Für passende marine Fundorte fehlen Paläokoordinaten.',noWater:'Im Umkreis von 350 km um die datierten Paläopunkte liegt keine Wasserzelle.',
  fresh:'Ein Süßwassertaxon. Relief und Fundorte lassen sich weiterhin erkunden.',
  note:'Ziehen oder Pfeiltasten nutzen. Gold markiert Fundorte. Türkis zeigt Wasserflächen, die von marinen Paläopunkten aus erreichbar sein könnten. Der Abgleich mit Wasserzellen reicht bis 350 km. Das Modell verwendet flächentreue Zellen ohne Strömung, Klima, Salzgehalt oder Habitatpräferenz.',
  caveat:'PBDB-Paläopunkte behalten Modell und Alter der Quelle bei. Die Zeitleiste ändert das Relief und filtert Funde anhand der veröffentlichten Altersintervalle.',
  missing:'Das Meeresgitter konnte nicht geladen werden.',
 },
 el:{
  title:'Σενάριο θαλάσσιου ενδιαιτήματος',area:'Συνεχής υποψήφια θαλάσσια έκταση',globe:'Σφαιρική προβολή',equal:'Ισοδύναμη προβολή',
  cap:'Μέγιστη θαλάσσια ακτίνα',anchors:'Θέσεις αναφοράς',age:'Ηλικία χάρτη',timeline:'Χρονογραμμή χάρτη από 55 Ma έως σήμερα',
  layers:'Πλαίσιο συντεταγμένων',paleo:'Παλαιογεωγραφική ανακατασκευή',modern:'Σύγχρονες θέσεις εύρεσης',reset:'Μέση ηλικία απολιθωμάτων',
  play:'Αναπαραγωγή έως σήμερα',pause:'Παύση',source:'Πηγή PaleoDEM',openMap:'Άνοιγμα παλαιογεωγραφίας και θέσεων ευρημάτων',
  slice:'Χρονοτομή πηγής PALEOMAP',interpolation:'Γραμμική παρεμβολή αναγλύφου',nearest:'Πλησιέστερη χρονοτομή πηγής',
  ancientPoints:'χρονολογημένες θέσεις με παλαιοσυντεταγμένες',modernPoints:'χρονολογημένες θέσεις με σύγχρονες συντεταγμένες',
  noAgeMatch:'Κανένα γνωστό εύρος ηλικίας απολιθώματος δεν καλύπτει την επιλεγμένη στιγμή.',
  noCoords:'Λείπουν συντεταγμένες σε αυτό το πλαίσιο για τα αντίστοιχα απολιθώματα.',
  noMarine:'Οι αντίστοιχες θαλάσσιες θέσεις δεν διαθέτουν παλαιοσυντεταγμένες.',
  noWater:'Δεν υπάρχει υδάτινο κελί σε απόσταση 350 χλμ. από χρονολογημένο παλαιοσημείο.',
  fresh:'Είδος γλυκού νερού. Μπορείτε να εξερευνήσετε το ανάγλυφο και τις θέσεις ευρημάτων.',
  note:'Σύρετε ή χρησιμοποιήστε τα βέλη. Χρυσό: θέσεις ευρημάτων. Κυανό: δυνητικά προσβάσιμα ύδατα από θαλάσσια παλαιοσημεία, με αντιστοίχιση σε υδάτινο κελί έως 350 χλμ. Χρησιμοποιούνται ισοδύναμα κελιά χωρίς δεδομένα για ρεύματα, κλίμα, αλατότητα ή προτίμηση ενδιαιτήματος.',
  caveat:'Τα παλαιοσημεία PBDB διατηρούν το μοντέλο και την ηλικία της πηγής. Η χρονογραμμή αλλάζει το ανάγλυφο και φιλτράρει τα ευρήματα βάσει των δημοσιευμένων ηλικιακών διαστημάτων.',
  missing:'Αδυναμία φόρτωσης του θαλάσσιου πλέγματος.',
 },
};
const continents={
 Africa:['非洲','Afrika','Αφρική'],Antarctica:['南极洲','Antarktika','Ανταρκτική'],Asia:['亚洲','Asien','Ασία'],
 Europe:['欧洲','Europa','Ευρώπη'],Oceania:['大洋洲','Ozeanien','Ωκεανία'],
 'North America':['北美洲','Nordamerika','Βόρεια Αμερική'],'South America':['南美洲','Südamerika','Νότια Αμερική'],
};
const fallbackCodes={NZ:'Oceania',AQ:'Antarctica',UM:'Oceania',NC:'Oceania',PF:'Oceania',FO:'Europe',GI:'Europe',GF:'South America'};
let resources;
export function loadHabitatGrids(){
 return resources??=fetch(new URL('./data/habitat-grids.json',import.meta.url)).then(r=>{
  if(!r.ok)throw new Error('PALEOMAP');
  return r.json();
 }).catch(e=>{resources=undefined;throw e;});
}
export function discoveryPlace(row,resource,lang){
 const code=row.country;
 const continent=code==='ES'&&row.landAreas?.includes('Canary Islands')?'Africa':resource?.continents?.[code]||fallbackCodes[code];
 const localized=continents[continent]?.[({zh:0,de:1,el:2})[lang]]||continent;
 let country;
 if(/^[A-Z]{2}$/.test(code||'')){
  country=new Intl.DisplayNames([lang],{type:'region'}).of(code);
 }
 return [localized,country,...(row.landAreas||[])].filter(Boolean);
}
const vector=(lon,lat)=>[Math.cos(lat*rad)*Math.cos(lon*rad),Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const taxaFreshwater=/^(Pebanista|Lipotes|Inia|Platanista|Isthminia)(?: |$)/i;

const closestSlice=(resource,age)=>Object.keys(resource.slices).map(Number)
 .reduce((best,value)=>Math.abs(value-age)<Math.abs(best-age)?value:best);

const cellLongitude=(column,width)=>-180+(column+.5)*360/width;
const cellLatitude=(row,height)=>Math.asin(-1+(row+.5)*2/height)*degrees;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

function oceanGeometry(width,height){
 const centers=Array.from({length:width*height},(_,i)=>
  vector(cellLongitude(i%width,width),cellLatitude(Math.floor(i/width),height)));
 return {width,height,centers,cellArea:4*Math.PI*earth**2/(width*height)};
}

export function oceanGrid(resource,age,geometry=oceanGeometry(resource.width,resource.height)){
 const index=closestSlice(resource,age);
 const {width,height}=geometry;
 const packed=atob(resource.slices[index].data);
 const codes=Uint8Array.from({length:width*height},(_,i)=>(packed.charCodeAt(i>>2)>>(2*(i&3)))&3);
 return {...geometry,index,from:index,to:index,quality:'overview',codes};
}

export function habitatBrackets(ages,age){
 const to=ages.find(value=>value>=age);
 if(to===undefined||age<ages[0])return null;
 return [to===age?to:ages[ages.indexOf(to)-1],to];
}

function pixelSamples(length,coordinate,origin,step,count){
 return Array.from({length},(_,i)=>{
  const sample=clamp((coordinate(i,length)-origin)/step,0,count-1);
  const lo=Math.floor(sample);
  return [lo,Math.min(lo+1,count-1),sample-lo];
 });
}

export function previewOceanGrid(geometry,spec,first,second,from,to,age){
 const {width,height}=geometry;
 const columns=pixelSamples(width,cellLongitude,spec.longitudeStart,spec.longitudeStep,spec.width);
 const rows=pixelSamples(height,cellLatitude,spec.latitudeStart,spec.latitudeStep,spec.height);
 const blend=from===to?0:(age-from)/(to-from);
 const codes=new Uint8Array(width*height);
 for(let y=0;y<height;y++){
  const [top,bottom,fy]=rows[y];
  for(let x=0;x<width;x++){
   const [left,right,fx]=columns[x];
   const a=top*spec.width+left,b=top*spec.width+right,c=bottom*spec.width+left,d=bottom*spec.width+right;
   const elevation=sample=>{
    const upper=sample[a]*(1-fx)+sample[b]*fx;
    const lower=sample[c]*(1-fx)+sample[d]*fx;
    return upper*(1-fy)+lower*fy;
   };
   const young=elevation(first);
   const heightMetres=blend===0?young:young*(1-blend)+elevation(second)*blend;
   codes[y*width+x]=heightMetres>=0?0:heightMetres>=-200?1:heightMetres>=-1500?2:3;
  }
 }
 return {...geometry,index:age,from,to,quality:'preview',codes};
}

const littleEndian=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
let previewManifest;
const previews=new Map();
function loadPreviewManifest(){
 return previewManifest??=fetch(new URL('manifest.json',paleomapData)).then(response=>{
  if(!response.ok)throw Error('PALEOMAP manifest');
  return response.json();
 }).catch(error=>{previewManifest=undefined;throw error;});
}
function loadPreview(manifest,age){
 if(!previews.has(age)){
  const preview=manifest.slices[age].previewFile;
  const loading=fetch(new URL(preview,paleomapData)).then(async response=>{
   if(!response.ok||!response.body)throw Error('PALEOMAP preview');
   const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const count=manifest.previewGrid.width*manifest.previewGrid.height;
   if(bytes.byteLength!==count*2)throw Error('Unexpected PALEOMAP preview size');
   if(littleEndian)return new Int16Array(bytes);
   const view=new DataView(bytes);
   return Int16Array.from({length:count},(_,i)=>view.getInt16(i*2,true));
  }).catch(error=>{previews.delete(age);throw error;});
  previews.set(age,loading);
 }
 return previews.get(age);
}

export function marineHabitat(grid,sites,radius){
 const {width,height,codes,centers}=grid;
 const starts=new Set(), eligible=sites.map(s=>vector(...s));
 const snap=Math.cos(350/earth);
 for(const site of eligible){
  let best=snap, found=-1;
  for(let i=0;i<codes.length;i++){
   if(!codes[i])continue;
   const score=dot(centers[i],site);
   if(score>=best){best=score;found=i;}
  }
  if(found!==-1)starts.add(found);
 }
 const origin=[...starts].map(i=>centers[i]);
 const limit=Math.cos(radius/earth);
 const queue=[...starts], inRange=new Uint8Array(codes.length);
 for(const i of queue)inRange[i]=1;
 for(let at=0;at<queue.length;at++){
  const i=queue[at], x=i%width, y=Math.floor(i/width);
  const nearby=[y*width+(x+width-1)%width,y*width+(x+1)%width];
  if(y)nearby.push(i-width);
  if(y<height-1)nearby.push(i+width);
  for(const next of nearby){
   if(!codes[next]||inRange[next]||!origin.some(site=>dot(centers[next],site)>=limit))continue;
   inRange[next]=1;
   queue.push(next);
  }
 }
 return {mask:inRange,anchors:starts.size,area:queue.length*grid.cellArea,cells:queue.length};
}

const marineRecord=row=>(!row.archive||Boolean(row.environment))&&
 !/lacustrine|fluvial|freshwater|terrestrial/i.test(row.environment||'');
const coordinatePair=pair=>Array.isArray(pair)&&pair.length===2&&pair.every((value,index)=>Number.isFinite(value)&&Math.abs(value)<=[180,90][index]);

export function fossilMidpoint(rows){
 const ages=rows.filter(row=>Number.isFinite(row.older)&&Number.isFinite(row.younger))
  .map(row=>(row.older+row.younger)/2).sort((a,b)=>a-b);
 if(!ages.length)return null;
 const middle=Math.floor(ages.length/2);
 return ages.length%2?ages[middle]:(ages[middle-1]+ages[middle])/2;
}

export function habitatSites(rows,age,frame){
 const dated=rows.filter(row=>Number.isFinite(row.older)&&Number.isFinite(row.younger)&&row.younger<=age&&age<=row.older);
 const pairs=new Map(),marine=new Map();
 for(const row of dated){
  const pair=row[frame==='modern'?'coordinates':'paleo'];
  if(!coordinatePair(pair))continue;
  const key=pair.join(',');
  pairs.set(key,pair);
  if(frame==='paleo'&&marineRecord(row))marine.set(key,pair);
 }
 return {matched:dated.length,pairs:[...pairs.values()],marine:[...marine.values()]};
}

export function mountHabitatGlobe(host,{lang,name,preferences={}}){
 const t=copy[lang]||copy.en;
 const number=new Intl.NumberFormat(lang,{maximumFractionDigits:3});
 const integer=new Intl.NumberFormat(lang,{maximumFractionDigits:0});
 const ma=age=>number.format(age)+' Ma';
 const details=document.createElement('details');
 details.className='habitat-globe';
 const summary=document.createElement('summary');
 summary.textContent=t.title;
 details.append(summary);
 const content=document.createElement('div');
 details.append(content);
 details.open=Boolean(preferences.open);
 host.append(details);
 let rows=[],midpoint=null,externalAge=null,resource,geometry,canvas,report,slider,settings,raf,drag;
 let age=preferences.age??0,lon=preferences.longitude??0,lat=preferences.latitude??0;
 let grid,scenario,projection=preferences.projection??0,sites=[],frame=preferences.frame??'paleo';
 let timeline,ageInput,capText,resetButton,playButton,reconstruction,playing=0,requestVersion=0;
 let playbackStart,playbackAge,paintStamp=0;
 const fresh=taxaFreshwater.test(name);

 function save(){
  Object.assign(preferences,{open:details.open,longitude:lon,latitude:lat,projection,frame});
 }
 function mapHref(){
  if(reconstruction)reconstruction.href='./paleomap.html?'+new URLSearchParams({lang,taxon:name,age:String(age),mode:frame,projection:projection?'flat':'globe'});
 }
 function draw(){
  const ctx=canvas.getContext('2d'), size=canvas.width, half=size/2, im=ctx.createImageData(size,size);
  const center=vector(lon,lat),right=vector(lon+90,0),up=vector(lon,lat+90);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
   const x=(px+.5-half)/(half-3), y=(half-py-.5)/(half-3), rr=x*x+y*y;
   if(rr>1)continue;
   const z=projection?1-rr:Math.sqrt(1-rr), k=projection?Math.sqrt(2-rr):1;
   const wx=z*center[0]+k*(x*right[0]+y*up[0]), wy=z*center[1]+k*(x*right[1]+y*up[1]);
   const wz=clamp(z*center[2]+k*(x*right[2]+y*up[2]),-1,1);
   const u=Math.min(grid.width-1,Math.floor((Math.atan2(wy,wx)+Math.PI)/(2*Math.PI)*grid.width));
   const v=Math.min(grid.height-1,Math.floor((wz+1)*grid.height/2));
   const cell=v*grid.width+u, color=scenario?.mask[cell]?[103,232,226]:palettes[grid.codes[cell]];
   const shade=projection?1:.65+.35*z, j=4*(py*size+px);
   im.data[j]=color[0]*shade;im.data[j+1]=color[1]*shade;im.data[j+2]=color[2]*shade;im.data[j+3]=255;
  }
  ctx.putImageData(im,0,0);
  for(const site of sites){
   const point=vector(...site), z=dot(center,point);
   if(z<0)continue;
   const p=projection?1/Math.sqrt(1+z):1;
   ctx.beginPath();ctx.arc(half+dot(right,point)*p*(half-3),half-dot(up,point)*p*(half-3),3.5,0,Math.PI*2);
   ctx.fillStyle='#ffc174';ctx.strokeStyle='#0a2231';ctx.fill();ctx.stroke();
  }
 }
 function repaint(){
  if(raf||!grid||!details.open)return;
  raf=requestAnimationFrame(()=>{raf=0;if(canvas.isConnected)draw();});
 }
 function useGrid(nextGrid,matching){
  grid=nextGrid;
  scenario=frame==='paleo'&&!fresh&&matching.marine.length
   ?marineHabitat(grid,matching.marine,Number(slider.value)):null;
  const source=grid.from!==grid.to
   ?`${t.interpolation} · ${ma(grid.from)}–${ma(grid.to)}`
   :`${grid.quality==='overview'&&grid.index!==(frame==='modern'?0:age)?t.nearest:t.slice} ${ma(grid.index)}`;
  const lines=[source];
  if(!matching.matched)lines.push(t.noAgeMatch);
  else if(!matching.pairs.length)lines.push(t.noCoords);
  else lines.push(integer.format(matching.pairs.length)+' '+(frame==='modern'?t.modernPoints:t.ancientPoints));
  if(fresh&&frame==='paleo')lines.push(t.fresh);
  else if(frame==='paleo'&&matching.pairs.length){
   if(!matching.marine.length)lines.push(t.noMarine);
   else if(!scenario.cells)lines.push(t.noWater);
   else lines.push(`${t.anchors} ${integer.format(scenario.anchors)} · ${t.area} ${integer.format(scenario.area)} km²`);
  }
  report.textContent=lines.join(' · ');
  report.dataset.areaKm2=String(scenario?.area??0);
  report.dataset.mapFrame=frame;
  report.dataset.mapAge=String(age);
  report.dataset.gridAge=String(nextGrid.index);
  repaint();
 }
 function update(orient=false){
  if(!resource||!details.open)return;
  timeline.value=age;
  timeline.setAttribute('aria-valuetext',ma(age));
  ageInput.value=age;
  resetButton.disabled=midpoint==null||midpoint<youngest||midpoint>oldest;
  mapHref();
  const matching=habitatSites(rows,age,frame);
  sites=matching.pairs;
  if(orient&&sites.length){[lon,lat]=sites[0];save();}
  const terrainAge=frame==='modern'?0:age;
  if(grid?.quality==='preview'&&grid.index===terrainAge){
   useGrid(grid,matching);
   return;
  }
  const ticket=++requestVersion;
  useGrid(oceanGrid(resource,terrainAge,geometry),matching);
  loadPreviewManifest().then(async manifest=>{
   const brackets=habitatBrackets(manifest.agesMa,terrainAge);
   if(!brackets)return;
   const [from,to]=brackets;
   const [first,second]=await Promise.all([loadPreview(manifest,from),loadPreview(manifest,to)]);
   if(ticket!==requestVersion||!details.open||!details.isConnected)return;
   useGrid(previewOceanGrid(geometry,manifest.previewGrid,first,second,from,to,terrainAge),matching);
  }).catch(()=>{});
 }
 function move(dx,dy){lon=(lon+dx+540)%360-180;lat=clamp(lat+dy,-85,85);save();repaint();}
 function stop(){
  cancelAnimationFrame(playing);playing=0;playbackStart=undefined;
  if(playButton){playButton.textContent=t.play;playButton.setAttribute('aria-pressed','false');}
  report?.removeAttribute('aria-live');
 }
 function changeAge(next,keepPlaying=false){
  if(!Number.isFinite(next))return;
  if(!keepPlaying)stop();
  age=clamp(next,youngest,oldest);
  preferences.age=age;
  update();
 }
 function animate(now){
  if(!canvas.isConnected||!details.open){stop();return;}
  playbackStart??=now;
  const next=Math.max(0,playbackAge-(now-playbackStart)*.006);
  if(now-paintStamp>=80||next===0){paintStamp=now;changeAge(Math.round(next*10)/10,true);}
  if(next===0){stop();return;}
  playing=requestAnimationFrame(animate);
 }
 function makeLabel(caption,element){
  const label=document.createElement('label');label.append(caption,element);return label;
 }
 function makeButton(caption){
  const button=document.createElement('button');button.type='button';button.textContent=caption;return button;
 }
 function init(){
  canvas=document.createElement('canvas');
  canvas.width=canvas.height=320;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',t.title);
  const controls=document.createElement('div');controls.className='pbdb-controls';
  const timeControls=document.createElement('div');timeControls.className='pbdb-controls habitat-time-controls';
  timeline=document.createElement('input');timeline.type='range';timeline.min=youngest;timeline.max=oldest;timeline.step=.1;
  timeline.dir='rtl';
  timeline.dataset.habitatTimeline='';
  const rangeLabel=makeLabel(t.timeline,timeline);
  rangeLabel.className='habitat-range';
  ageInput=document.createElement('input');ageInput.type='number';ageInput.min=youngest;ageInput.max=oldest;ageInput.step='any';
  ageInput.dataset.habitatAge='';
  resetButton=makeButton(t.reset);
  playButton=makeButton(t.play);playButton.setAttribute('aria-pressed','false');
  timeControls.append(rangeLabel,makeLabel(t.age+' (Ma)',ageInput),resetButton,playButton);
  const distance=document.createElement('output');
  distance.textContent='600 km';
  slider=document.createElement('input');slider.type='range';slider.min=250;slider.max=1500;slider.step=50;slider.value=600;
  capText=makeLabel('',slider);
  capText.prepend(t.cap+' · ',distance);
  settings=document.createElement('select');settings.setAttribute('aria-label',t.title);
  settings.add(new Option(t.globe,'0'));settings.add(new Option(t.equal,'1'));settings.value=projection;
  const coordinates=document.createElement('select');coordinates.dataset.habitatFrame='';
  coordinates.add(new Option(t.paleo,'paleo'));coordinates.add(new Option(t.modern,'modern'));coordinates.value=frame;
  capText.hidden=frame==='modern'||fresh;
  controls.append(makeLabel(t.layers,coordinates),settings,capText);
  report=document.createElement('p');report.className='pbdb-note';report.setAttribute('role','status');
  const note=document.createElement('p');note.className='pbdb-note';note.textContent=t.note+' '+t.caveat+' ';
  const source=document.createElement('a');source.href='https://doi.org/10.5281/zenodo.5460860';source.textContent=t.source;
  note.append(source);
  reconstruction=document.createElement('a');reconstruction.textContent=t.openMap;
  const mapLink=document.createElement('p');mapLink.className='pbdb-note';mapLink.append(reconstruction);
  content.replaceChildren(timeControls,controls,canvas,report,note,mapLink);

  timeline.addEventListener('input',()=>changeAge(timeline.valueAsNumber));
  ageInput.addEventListener('change',()=>{
   changeAge(ageInput.valueAsNumber);
   ageInput.value=age;
  });
  resetButton.addEventListener('click',()=>{
   if(midpoint==null)return;
   changeAge(midpoint);
   delete preferences.age;
   update(true);
  });
  playButton.addEventListener('click',()=>{
   if(playing){stop();return;}
   playbackAge=age>0?age:oldest;
   playButton.textContent=t.pause;playButton.setAttribute('aria-pressed','true');
   report.setAttribute('aria-live','off');
   playing=requestAnimationFrame(animate);
  });
  slider.addEventListener('input',()=>{distance.textContent=integer.format(Number(slider.value))+' km';update();});
  settings.addEventListener('change',()=>{projection=Number(settings.value);save();mapHref();repaint();});
  coordinates.addEventListener('change',()=>{frame=coordinates.value;capText.hidden=frame==='modern'||fresh;save();update(true);});
  canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
   if(!drag)return;
   move((drag[0]-e.clientX)*.65,(e.clientY-drag[1])*.65);
   drag=[e.clientX,e.clientY];
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('keydown',e=>{
   const keys={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,10],ArrowDown:[0,-10]};
   if(keys[e.key]){e.preventDefault();move(...keys[e.key]);}
  });
 }
 async function open(){
  try{
   resource??=await loadHabitatGrids();
   if(!details.open||!details.isConnected)return;
   geometry??=oceanGeometry(resource.width,resource.height);
   if(!canvas)init();
   update(preferences.longitude===undefined);
  }catch{content.textContent=t.missing;}
 }
 details.addEventListener('toggle',()=>{
  if(!details.isConnected)return;
  if(details.open)open();
  else {requestVersion++;stop();}
  preferences.open=details.open;
 });
 if(details.open)open();
 return (nextRows,nextAge)=>{
  rows=nextRows;
  midpoint=fossilMidpoint(rows);
  if(nextAge!==externalAge){
   externalAge=nextAge;
   if(nextAge!=null){stop();delete preferences.age;}
  }
  if(preferences.age==null)age=clamp(nextAge??midpoint??youngest,youngest,oldest);
  update(midpoint!==null&&preferences.longitude===undefined);
 };
}
