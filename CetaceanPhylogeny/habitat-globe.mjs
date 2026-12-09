const rad=Math.PI/180, degrees=1/rad, earth=6371.0088;
const palettes=[[84,103,82],[35,107,138],[26,78,112],[15,50,83]];
const habitats={
 en:['Marine habitat scenario','Ocean-connected candidate area','Spherical globe','Equal-area view','Marine distance cap','Grid age','Anchor sites','Explore by dragging or using the arrow keys. Cyan shows candidate water cells. Gold shows fossil localities.','No age-matched paleocoordinates or water cells support this scenario.','Freshwater taxon. The marine reconstruction is inapplicable.','PBDB paleocoordinates and the closest 5 Ma PALEOMAP slice use different reconstruction inputs. The overlay allows up to 350 km to reach a nearby water cell. Area is computed from equal-area spherical cells. This scenario estimates reachable space within the chosen cap, without currents, climate, salinity or ecological calibration.','PaleoDEM source','Unable to load the ocean grid.','Discovery continent and country','marine sites'],
 zh:['海洋栖息区情景','相连海域候选面积','三维球面','等面积视图','海域距离上限','重建切片','锚定产地','拖动或按方向键旋转。青色是候选水域，金色是化石产地。','缺少与年代相符的古坐标，或附近水域不足以建立情景。','该物种属于淡水类群，海洋重建不适用。','PBDB 古坐标与最近的 5 Ma PALEOMAP 切片采用不同的重建输入。叠加时允许在 350 公里内对齐水域网格。面积以球面等面积网格计算。结果是给定距离下的候选空间，未纳入洋流、气候、盐度或生态校准。','PaleoDEM 数据来源','暂时无法加载海洋网格。','发现地所在洲和国家','海相产地'],
 de:['Szenario für Meereshabitat','Zusammenhängende mögliche Wasserfläche','Kugelansicht','Flächentreue Ansicht','Maximaler Meeresradius','Zeitscheibe','Ankerfundorte','Ziehen oder Pfeiltasten nutzen. Türkis zeigt mögliche Wasserzellen, Gold Fundorte.','Für diese Zeit fehlen passende Paläokoordinaten oder Wasserzellen.','Ein Süßwassertaxon. Das Meeresszenario ist nicht anwendbar.','PBDB-Paläokoordinaten und die nächste PALEOMAP-Zeitscheibe beruhen auf unterschiedlichen Rekonstruktionen. Wasserzellen innerhalb von 350 km können als Anker dienen. Die Fläche wird flächentreu berechnet. Strömung, Klima, Salzgehalt und ökologische Kalibrierung fehlen.','PaleoDEM-Quelle','Das Meeresgitter konnte nicht geladen werden.','Fundkontinent und Land','marine Fundorte'],
 el:['Σενάριο θαλάσσιου ενδιαιτήματος','Συνεχής υποψήφια θαλάσσια έκταση','Σφαιρική προβολή','Ισοδύναμη προβολή','Μέγιστη θαλάσσια ακτίνα','Χρονοτομή','Θέσεις αναφοράς','Σύρετε ή χρησιμοποιήστε τα βέλη. Κυανό: υποψήφια ύδατα. Χρυσό: ευρήματα.','Δεν υπάρχουν κατάλληλες παλαιοσυντεταγμένες ή θαλάσσια κελιά.','Είδος γλυκού νερού. Το θαλάσσιο σενάριο δεν εφαρμόζεται.','Οι παλαιοσυντεταγμένες PBDB και η χρονοτομή PALEOMAP χρησιμοποιούν διαφορετικές ανακατασκευές. Επιτρέπεται αντιστοίχιση σε νερό μέχρι 350 χλμ. Το εμβαδόν υπολογίζεται σε ισοδύναμα σφαιρικά κελιά. Δεν ενσωματώνονται ρεύματα, κλίμα, αλατότητα ή οικολογική βαθμονόμηση.','Πηγή PaleoDEM','Αδυναμία φόρτωσης του θαλάσσιου πλέγματος.','Ήπειρος και χώρα εύρεσης','θαλάσσιες θέσεις'],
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
 .reduce((best,value)=>Math.abs(value-age)<Math.abs(best-age)?value:best,0);

export function oceanGrid(resource,age){
 const index=closestSlice(resource,age);
 const {width,height}=resource;
 const packed=atob(resource.slices[index].data);
 const codes=Uint8Array.from({length:width*height},(_,i)=>(packed.charCodeAt(i>>2)>>(2*(i&3)))&3);
 const centers=Array.from(codes,(_,i)=>vector(-180+(i%width+.5)*360/width,
    Math.asin(-1+(Math.floor(i/width)+.5)*2/height)*degrees));
 return {width,height,index,codes,centers,cellArea:4*Math.PI*earth**2/(width*height)};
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

function ageWindow(rows,age){
 const dated=rows.filter(r=>r.older!=null&&r.paleo.every((value,index)=>Number.isFinite(value)&&Math.abs(value)<=[180,90][index])&&
   !/lacustrine|fluvial|freshwater|terrestrial/i.test(r.environment||''));
 const ages=dated.map(r=>(r.older+r.younger)/2).sort((a,b)=>a-b);
 return {dated,at:age??ages[Math.floor(ages.length/2)]};
}

export function mountHabitatGlobe(host,{lang,name}){
 const l=habitats[lang]||habitats.en, fmt=value=>new Intl.NumberFormat(lang,{maximumFractionDigits:0}).format(value);
 const details=document.createElement('details');
 details.className='habitat-globe';
 const summary=document.createElement('summary');
 summary.textContent=l[0];
 details.append(summary);
 const content=document.createElement('div');
 details.append(content);
 host.append(details);
 let rows=[],age=null,resource,canvas,report,slider,settings,raf,drag;
 let lon=0,lat=0,grid,scenario,projection=0,sites=[];
 if(taxaFreshwater.test(name)) {
  content.textContent=l[9];
  return ()=>{};
 }
 function draw(){
  const ctx=canvas.getContext('2d'), size=canvas.width, half=size/2, im=ctx.createImageData(size,size);
  const center=vector(lon,lat),right=vector(lon+90,0),up=vector(lon,lat+90);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
   const x=(px+.5-half)/(half-3), y=(half-py-.5)/(half-3), rr=x*x+y*y;
   if(rr>1)continue;
   const z=projection?1-rr:Math.sqrt(1-rr), k=projection?Math.sqrt(2-rr):1;
   const wx=z*center[0]+k*(x*right[0]+y*up[0]), wy=z*center[1]+k*(x*right[1]+y*up[1]);
   const wz=Math.max(-1,Math.min(1,z*center[2]+k*(x*right[2]+y*up[2])));
   const u=Math.min(grid.width-1,Math.floor((Math.atan2(wy,wx)+Math.PI)/(2*Math.PI)*grid.width));
   const v=Math.min(grid.height-1,Math.floor((wz+1)*grid.height/2));
   const cell=v*grid.width+u, color=scenario.mask[cell]?[103,232,226]:palettes[grid.codes[cell]];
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
 function update(orient=false){
  if(!resource||!details.open)return;
  const {dated,at}=ageWindow(rows,age);
  canvas.hidden=!Number.isFinite(at)||at>60;
  if(canvas.hidden){report.textContent=l[8];report.dataset.areaKm2='0';return;}
  if(grid?.index!==closestSlice(resource,at))grid=oceanGrid(resource,at);
  sites=dated.filter(r=>r.younger<=grid.index+2.5&&r.older>=grid.index-2.5).map(r=>r.paleo);
  if(orient&&sites.length){[lon,lat]=sites[0];}
  scenario=marineHabitat(grid,sites,Number(slider.value));
  report.textContent=scenario.cells?`${l[5]} ${grid.index} Ma · ${l[6]} ${fmt(scenario.anchors)} · ${l[1]} ${fmt(scenario.area)} km²`:
   `${l[5]} ${grid.index} Ma · ${l[8]}`;
  report.dataset.areaKm2=String(scenario.area);
  repaint();
 }
 function move(dx,dy){lon=(lon+dx+540)%360-180;lat=Math.max(-85,Math.min(85,lat+dy));repaint();}
 function init(){
  canvas=document.createElement('canvas');
  canvas.width=canvas.height=320;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',l[0]);
  const controls=document.createElement('div');controls.className='pbdb-controls';
  const label=document.createElement('label');label.textContent=l[4]+' · ';
  const distance=document.createElement('output');distance.textContent='600 km';
  slider=document.createElement('input');slider.type='range';slider.min=250;slider.max=1500;slider.step=50;slider.value=600;
  label.append(distance,slider);
  settings=document.createElement('select');
  settings.setAttribute('aria-label',l[0]);
  settings.add(new Option(l[2],'0'));settings.add(new Option(l[3],'1'));
  controls.append(label,settings);
  report=document.createElement('p');report.className='pbdb-note';report.setAttribute('role','status');
  const note=document.createElement('p');note.className='pbdb-note';note.textContent=l[7]+' '+l[10]+' ';
  const source=document.createElement('a');source.href='https://doi.org/10.5281/zenodo.5460860';source.textContent=l[11];
  note.append(source);
  const reconstruction=document.createElement('a');
  reconstruction.href='./paleomap.html?'+new URLSearchParams({taxon:name});
  reconstruction.textContent=({zh:'打开古地理重建与发现地地图',de:'Paläogeografie und Fundorte öffnen',el:'Άνοιγμα παλαιογεωγραφίας και θέσεων ευρημάτων'})[lang]||'Open paleogeography and fossil localities';
  const mapLink=document.createElement('p');
  mapLink.className='pbdb-note';
  mapLink.append(reconstruction);
  content.replaceChildren(controls,canvas,report,note,mapLink);
  slider.addEventListener('input',()=>{distance.textContent=slider.value+' km';update();});
  settings.addEventListener('change',()=>{projection=Number(settings.value);repaint();});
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
 details.addEventListener('toggle',async ()=>{
  if(!details.open)return;
  try{
   resource??=await loadHabitatGrids();
   if(!details.isConnected)return;
   if(!canvas)init();
   update(true);
  }catch{content.textContent=l[12];}
 });
 return (nextRows,nextAge)=>{rows=nextRows;age=nextAge;update(true);};
}
