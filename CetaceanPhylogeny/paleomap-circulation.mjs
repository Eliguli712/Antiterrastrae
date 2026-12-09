import {heightAt, locatePoint, projectPoint, wrapLongitude} from './paleomap-renderer.mjs';

const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = value => {
 const x=clamp(value,0,1);
 return x*x*(3-2*x);
};
const colours = [[30, 49, 98], [48, 91, 166], [25, 169, 172], [153, 211, 84], [250, 226, 111]];
const sources = [
 'https://doi.org/10.1175/MWR-D-14-00217.1',
 'https://tidesandcurrents.noaa.gov/publications/tidal_datums_and_their_applications.pdf#page=29',
 'https://www.aoml.noaa.gov/phod/docs/2019ENCYC.pdf',
 'https://doi.org/10.1029/2021JC017621',
];
const translations = {
 en: {
  title:'Atmosphere and ocean scenario', wind:'Atmospheric tidal winds', current:'Flowing surface currents and tides',
  productivity:'Ocean productivity proxy', animate:'Animate circulation', phase:'Tide phase',
  proxy:'Relative potential', low:'Low', high:'High', land:'Ocean layers are limited to water on the selected reconstruction.',
  modern:'The modern shoreline layer uses a uniform wet depth for the flow scenario.',
  method:'Idealised 24 h and 12 h atmospheric thermal tides and a 12.42 h ocean tide are superimposed on illustrative winds and surface flow. The 0–1 productivity proxy combines light, shelf depth and wind-driven upwelling. These are scenario outputs; wind and current speeds are uncalibrated and no ancient productivity observations are displayed.',
  sources:'Physical background', citations:['Atmospheric thermal tides','Ocean tide constituents','Wind-driven circulation and upwelling','Upwelling and primary productivity'],
 },
 zh: {
  title:'大气与海洋情景', wind:'大气潮汐风', current:'流动的表层洋流与潮汐',
  productivity:'海洋生产力代理指标', animate:'播放环流动画', phase:'潮汐相位',
  proxy:'相对潜力', low:'低', high:'高', land:'海洋图层仅显示在所选重建图的水域内。',
  modern:'现代海岸线模式以统一水深驱动环流情景。',
  method:'示意风场与表层流叠加了 24 小时和 12 小时的大气热潮，以及 12.42 小时的海洋潮汐。0–1 生产力代理指标综合光照、陆架深度与风成上升流。结果属于情景模拟，风速与流速未经校准，图中不含古海洋生产力观测值。',
  sources:'物理依据', citations:['大气热潮','海洋分潮','风成环流与上升流','上升流与初级生产力'],
 },
 de: {
  title:'Szenario für Atmosphäre und Ozean', wind:'Atmosphärische Gezeitenwinde', current:'Oberflächenströmungen und Gezeiten',
  productivity:'Indikator für Meeresproduktivität', animate:'Strömungen animieren', phase:'Gezeitenphase',
  proxy:'Relatives Potenzial', low:'Niedrig', high:'Hoch', land:'Ozeanebenen bleiben auf die Wasserflächen der gewählten Rekonstruktion beschränkt.',
  modern:'Das Strömungsszenario nutzt für die heutige Küstenlinie eine einheitliche Wassertiefe.',
  method:'Idealisierten Winden und Oberflächenströmungen sind thermische Luftgezeiten mit 24 und 12 Stunden sowie eine ozeanische Gezeit mit 12,42 Stunden überlagert. Der Produktivitätsindikator (0–1) kombiniert Licht, Schelftiefe und windgetriebenen Auftrieb. Die Szenarien verwenden unkalibrierte Wind- und Strömungsgeschwindigkeiten und stellen keine Messwerte aus der Erdgeschichte dar.',
  sources:'Physikalische Grundlagen', citations:['Thermische Luftgezeiten','Gezeitenkonstituenten','Windgetriebene Zirkulation und Auftrieb','Auftrieb und Primärproduktivität'],
 },
 el: {
  title:'Σενάριο ατμόσφαιρας και ωκεανού', wind:'Ατμοσφαιρικοί παλιρροϊκοί άνεμοι', current:'Επιφανειακά ρεύματα και παλίρροιες',
  productivity:'Δείκτης ωκεάνιας παραγωγικότητας', animate:'Κίνηση ρευμάτων', phase:'Παλιρροϊκή φάση',
  proxy:'Σχετικό δυναμικό', low:'Χαμηλό', high:'Υψηλό', land:'Τα ωκεάνια επίπεδα εμφανίζονται μόνο πάνω από τα ύδατα της επιλεγμένης αναπαράστασης.',
  modern:'Το σενάριο ροής στη σύγχρονη ακτογραμμή χρησιμοποιεί ομοιόμορφο βάθος νερού.',
  method:'Ενδεικτικοί άνεμοι και επιφανειακά ρεύματα συνδυάζονται με ατμοσφαιρικές θερμικές παλίρροιες περιόδου 24 και 12 ωρών και ωκεάνια παλίρροια 12,42 ωρών. Ο δείκτης 0–1 συνδυάζει φως, βάθος υφαλοκρηπίδας και ανάβλυση λόγω ανέμου. Οι ταχύτητες δεν έχουν βαθμονομηθεί και δεν προβάλλονται μετρήσεις αρχαίας παραγωγικότητας.',
  sources:'Φυσική τεκμηρίωση', citations:['Ατμοσφαιρικές θερμικές παλίρροιες','Συνιστώσες της ωκεάνιας παλίρροιας','Ανεμογενής κυκλοφορία και ανάβλυση','Ανάβλυση και πρωτογενής παραγωγικότητα'],
 },
};

function step(point, east, north) {
 return {longitude:wrapLongitude(point.longitude + east / Math.max(.15, Math.cos(point.latitude * rad))),
  latitude:clamp(point.latitude + north,-89.95,89.95)};
}

// The solar harmonic migrates in local solar time. Speeds here set the visual scale.
export function thermalWind(point, hours = 0) {
 const latitude = point.latitude * rad;
 const localTime = hours * tau / 24 + point.longitude * rad;
 const envelope = Math.cos(latitude) ** 2;
 return {
  east:-.9 * Math.cos(3.6 * latitude) * Math.cos(latitude) + envelope * (.18 * Math.sin(localTime) + .34 * Math.sin(2 * localTime)),
  north:-.26 * Math.sin(4.5 * latitude) + .27 * Math.sin(2 * latitude) * Math.cos(2 * localTime),
 };
}

function depthGradient(point, depth) {
 const delta = 1.35;
 const [east,west,north,south] = [[delta,0],[-delta,0],[0,delta],[0,-delta]].map(([x,y])=>depth(step(point,x,y)));
 return {east:(east-west)/(2*delta),north:(north-south)/(2*delta)};
}

export function oceanFlow(point, depth, hours = 0, age = 0) {
 const water = depth(point);
 if (!(water > 0)) return null;
 const latitude = point.latitude * rad;
 const wind = thermalWind(point,hours);
 const turn = .43 * Math.tanh(point.latitude/11);
 const wave = tau * hours/12.42 + 2 * point.longitude * rad;
 const shelfTide = .31 * Math.exp(-water/1100);
 const windEast = wind.east * Math.cos(turn) + wind.north * Math.sin(turn);
 const windNorth = wind.north * Math.cos(turn) - wind.east * Math.sin(turn);
 const circumpolarJet=.28*smooth((35-age)/8)*Math.exp(-(((point.latitude+58)/12)**2));
 let east = .8 * windEast + circumpolarJet + shelfTide * Math.sin(wave);
 let north = .55 * windNorth + .16 * Math.sin(2*point.longitude*rad) * Math.sin(3*latitude) + shelfTide * Math.cos(wave) * Math.sin(latitude);
 const slope = depthGradient(point,depth);
 const steepness = Math.hypot(slope.east,slope.north);
 // Near a shallow coast, project away the landward component of transport.
 if (steepness > 1 && water < 1800) {
  const ux = slope.east/steepness, uy = slope.north/steepness;
  const landward = Math.min(0,east*ux+north*uy) * (1-smooth(water/1800));
  east -= landward*ux;
  north -= landward*uy;
 }
 return {east,north};
}

function ekman(point, depth) {
 const water = depth(point);
 const wet = smooth(water/200);
 const turning = Math.tanh(point.latitude/10);
 const wind = thermalWind(point,0);
 return [wet * turning * wind.north,-wet * turning * wind.east];
}

export function productivityPotential(point,depth) {
 const water = depth(point);
 if (!(water > 0)) return null;
 const east = ekman(step(point,1.5,0),depth);
 const west = ekman(step(point,-1.5,0),depth);
 const north = ekman(step(point,0,1.5),depth);
 const south = ekman(step(point,0,-1.5),depth);
 const divergence = (east[0]-west[0]+north[1]-south[1])/3;
 const upwelling = clamp(Math.max(0,divergence)*11,0,1);
 const shelf = Math.exp(-water/450);
 const equatorial = Math.exp(-((point.latitude/10)**2));
 const light = .24 + .76 * Math.cos(point.latitude*rad);
 return clamp(light*(.09 + .37*shelf + .37*upwelling + .2*equatorial),0,1);
}

function makeCanvas() {
 const canvas = document.createElement('canvas');
 return {canvas,context:canvas.getContext('2d',{alpha:true})};
}

function createModernDepth() {
 let image, bytes, width = 0, height = 0;
 return (source,point) => {
  if (!source?.width || !source.height) return NaN;
  if (source !== image) {
   const {canvas,context} = makeCanvas();
   canvas.width = width = source.width;
   canvas.height = height = source.height;
   context.drawImage(source,0,0);
   bytes = context.getImageData(0,0,width,height).data;
   image = source;
  }
  const lon = wrapLongitude(point.longitude);
  const column = clamp(Math.floor((lon+180)/360*width),0,width-1);
  const row = clamp(Math.floor((90-point.latitude)/180*height),0,height-1);
  // Natural Earth modern land has no bathymetry. Use a constant wet depth for this mode.
  return bytes[(row*width+column)*4] > 127 ? 0 : 1600;
 };
}

function colourAt(value) {
 const position = clamp(value,0,1)*(colours.length-1);
 const index = Math.min(colours.length-2,Math.floor(position));
 const fraction = position-index;
 return colours[index].map((colour,i)=>colour+(colours[index+1][i]-colour)*fraction);
}

function rasterProductivity(layer,camera,depth) {
 const {canvas,context} = layer;
 canvas.width = Math.min(192,Math.max(50,Math.round(camera.width/6)));
 canvas.height = Math.min(128,Math.max(26,Math.round(canvas.width*camera.height/camera.width)));
 const {width,height} = canvas;
 const pixels = context.createImageData(width,height);
 for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
  const point = locatePoint((x+.5)*camera.width/width,(y+.5)*camera.height/height,camera);
  if (!point) continue;
  const value = productivityPotential(point,depth);
  if (value === null) continue;
  const offset = (y*width+x)*4;
  pixels.data.set([...colourAt(value),154],offset);
 }
 context.putImageData(pixels,0,0);
}

function strokeFlow(ctx,camera,field,{seconds,animated,depth,colour}) {
 const {width,height,radius,flatWidth} = camera;
 const angular = 180/Math.PI/Math.max(1,camera.projection==='globe'?radius:flatWidth);
 const water=Boolean(depth);
 const spacing = water ? 33 : 46;
 ctx.save();
 ctx.lineCap='round';
 ctx.lineWidth=water?1.1:1.35;
 for(let row=0,y=spacing/2;y<height;y+=spacing,row++) for(let col=0,x=spacing/2;x<width;x+=spacing,col++) {
  const hash=((row*137+col*83)%127)/127;
  const startX=x+(hash-.5)*spacing*.58;
  const startY=y+(((row*61+col*43)%89)/89-.5)*spacing*.55;
  let point=locatePoint(startX,startY,camera);
  if (!point) continue;
  const path=[{x:startX,y:startY}];
  const drift=animated?seconds*.82+hash:hash;
  // Midpoint integration in local east/north coordinates. Stop at seams and the horizon.
  for(let i=0;i<4;i++) {
   const at=field(point);
   if(!at)break;
   const length=Math.hypot(at.east,at.north);
   if(length<.045)break;
   const increment=angular*clamp(length*6,1.6,4.3)/length;
   const half=step(point,at.east*increment*.5,at.north*increment*.5);
   const middle=field(half);
   if(!middle)break;
   const next=step(point,middle.east*increment,middle.north*increment);
   if(water&&!(depth(next)>0))break;
   const p=projectPoint(next.longitude,next.latitude,camera);
   const last=path.at(-1);
   if(!p.visible||Math.hypot(p.x-last.x,p.y-last.y)>spacing)break;
   path.push(p);point=next;
  }
  if(path.length<2)continue;
  ctx.strokeStyle=colour;
  ctx.globalAlpha=water ? .4 : .42;
  ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);
  for(const p of path.slice(1))ctx.lineTo(p.x,p.y);
  ctx.stroke();
  const progress=drift%1;
  const position=progress*(path.length-1),part=Math.floor(position);
  const a=path[part],b=path[Math.min(part+1,path.length-1)],weight=position-part;
  const head={x:a.x+(b.x-a.x)*weight,y:a.y+(b.y-a.y)*weight};
  const tail=path[Math.max(0,part-1)];
  ctx.globalAlpha=(water ? .95 : .88)*smooth(progress*8)*smooth((1-progress)*7);
  ctx.lineWidth=water?1.7:1.8;
  ctx.beginPath();ctx.moveTo(tail.x,tail.y);
  ctx.lineTo(a.x,a.y);ctx.lineTo(head.x,head.y);ctx.stroke();
  ctx.lineWidth=water?1.1:1.35;
  ctx.fillStyle=colour;ctx.beginPath();ctx.arc(head.x,head.y,1.2,0,tau);ctx.fill();
 }
 ctx.restore();
}

function createScenarioPainter() {
 const modernDepth=createModernDepth();
 let raster, rasterKey='', previousView='', sourceGrid, sourceModern, rasterAt=0;
 return (ctx,camera,{age=0,grid,model,mode,modern},{wind,current,productivity,animate,hour,seconds,clock})=>{
  const modeValid=mode==='modern'?Boolean(modern?.width):Boolean(grid&&model);
  const depth=point=>mode==='modern'?modernDepth(modern,point):grid&&model?-heightAt(point,grid,model):NaN;
  if(productivity&&modeValid) {
   raster??=makeCanvas();
   const key=[camera.width,camera.height,camera.projection,camera.longitude,camera.latitude,camera.zoom,mode].join(':');
   const snapshot=key+':'+age;
   if(rasterKey!==snapshot&&(clock<rasterAt||clock-rasterAt>=100||previousView!==key||sourceGrid!==grid||sourceModern!==modern)) {
    rasterProductivity(raster,camera,depth);
    rasterKey=snapshot;previousView=key;rasterAt=clock;sourceGrid=grid;sourceModern=modern;
   }
   ctx.drawImage(raster.canvas,0,0,camera.width,camera.height);
  }
  if(current&&modeValid)strokeFlow(ctx,camera,point=>oceanFlow(point,depth,hour,age),{seconds,animated:animate,depth,colour:'#9cf4f2'});
  if(wind)strokeFlow(ctx,camera,point=>thermalWind(point,hour),{seconds,animated:animate,colour:'#ffd692'});
 };
}

export function createCirculationLayers(host,{requestDraw,language='en',currentVisible=false}={}) {
 if (!host) return {paint(){},setLanguage(){},snapshot:()=>()=>{}};
 const shell = document.createElement('details');
 shell.className='circulation-scenarios';
 shell.innerHTML='<summary data-circulation="title"></summary><div class="circulation-options"></div><div class="circulation-proxy" hidden><span data-circulation="proxy"></span><span data-circulation="low"></span><span class="circulation-ramp" aria-hidden="true"></span><span data-circulation="high"></span></div><p class="muted fine" data-circulation="land"></p><p class="muted fine" data-circulation="modern" hidden></p><p class="muted fine" data-circulation="method"></p><div class="circulation-sources"><span data-circulation="sources"></span></div>';
 host.append(shell);
 const controls=shell.querySelector('.circulation-options');
 const fields={};
 for (const name of ['wind','current','productivity','animate']) {
  const label=document.createElement('label');label.className='check';
  const input=document.createElement('input');
  input.type='checkbox';input.id='circulation-'+name;
  const caption=document.createElement('span');caption.dataset.circulation=name;
  label.append(input,caption);controls.append(label);fields[name]=input;
 }
 fields.current.checked=currentVisible;
 shell.open=currentVisible;
 fields.animate.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const phaseLabel=document.createElement('label');phaseLabel.className='circulation-phase';
 phaseLabel.innerHTML='<span data-circulation="phase"></span><input id="circulation-phase" type="range" min="0" max="24" step="0.25" value="0"><output for="circulation-phase">00:00</output>';
 controls.append(phaseLabel);
 const phase=phaseLabel.querySelector('input'),phaseReadout=phaseLabel.querySelector('output');
 const citations=shell.querySelector('.circulation-sources');
 const links=sources.map(href=>{
  const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noopener';citations.append(link);return link;
 });
 const proxy=shell.querySelector('.circulation-proxy');
 const modernNote=shell.querySelector('[data-circulation="modern"]');
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./paleomap-circulation.css',import.meta.url);document.head.append(style);
 const paintLive=createScenarioPainter();
 let paintExplicit, frame=0, start=performance.now(), activeHour=0;
 const selection=()=>Object.fromEntries(Object.entries(fields).map(([name,input])=>[name,input.checked]));
 function setLanguage(lang) {
  language=lang;
  const t=translations[language]??translations.en;
  for(const node of shell.querySelectorAll('[data-circulation]'))node.textContent=t[node.dataset.circulation];
  for(const [index,link] of links.entries())link.textContent=t.citations[index];
 }
 function clockText(hours) {
  const minutes=Math.floor((hours%24)*60);
  return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
 }
 function notify() {
  proxy.hidden=!fields.productivity.checked;
  const animate=fields.animate.checked;
  if(animate)start=performance.now()-activeHour/2.4*1000;
  else {phase.value=String(activeHour%24);phaseReadout.value=clockText(activeHour);}
  phase.disabled=animate;
  if(!animate&&frame){clearTimeout(frame);frame=0;}
  requestDraw?.();
 }
 for(const input of Object.values(fields))input.addEventListener('change',notify);
 phase.addEventListener('input',()=>{activeHour=Number(phase.value);phaseReadout.value=clockText(activeHour);requestDraw?.();});
 setLanguage(language);phase.disabled=fields.animate.checked;
 return {
  setLanguage,
  snapshot() {
   const selected=selection();
   const startHour=selected.animate?(performance.now()-start)*.0024:activeHour;
   const paintCaptured=createScenarioPainter();
   return (ctx,camera,options)=>{
    const elapsed=options.timeSeconds??0;
    const hour=startHour+(selected.animate?elapsed*2.4:0);
    paintCaptured(ctx,camera,options,{...selected,hour,seconds:hour/2.4,clock:elapsed*1000});
   };
  },
  paint(ctx,camera,options) {
   const selected=selection();
   const {wind,current,productivity,animate}=selected;
   if(Number.isFinite(options.timeSeconds)) {
    // Explicit times are render-only. The export's frozen snapshot is preferred
    // when controls and cached fields must also be isolated from live changes.
    if(!wind&&!current&&!productivity)return;
    paintExplicit??=createScenarioPainter();
    const elapsed=options.timeSeconds;
    const hour=animate?elapsed*2.4:activeHour;
    paintExplicit(ctx,camera,options,{...selected,hour,seconds:hour/2.4,clock:elapsed*1000});
    return;
   }
   modernNote.hidden=options.mode!=='modern';
   if(!wind&&!current&&!productivity)return;
   const now=performance.now();
   if(animate) {
    activeHour=(now-start)*.0024;
    const clock=clockText(activeHour);
    if(phaseReadout.value!==clock)phaseReadout.value=clock;
   }
   paintLive(ctx,camera,options,{...selected,hour:activeHour,seconds:activeHour/2.4,clock:now});
   if(animate&&(wind||current)&&!frame)frame=setTimeout(()=>{frame=0;requestDraw?.();},40);
  },
 };
}
