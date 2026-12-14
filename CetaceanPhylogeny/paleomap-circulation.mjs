import {polytonicLocale} from './greek-polytonic.mjs';

import {marineAt} from './paleomap-modern-water.mjs';
import {heightAt, locatePoint, projectPoint, wrapLongitude} from './paleomap-renderer.mjs';
import {cycloneScenarios, equatorialWesterlyBurst, monsoonWind, paintCyclones, tidalWind, westerlyWind} from './paleomap-atmosphere.mjs';

export {monsoonWind};

const rad = Math.PI / 180;
const tau = 2 * Math.PI;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = value => {
 const x=clamp(value,0,1);
 return x*x*(3-2*x);
};
const colours = [[30, 49, 98], [48, 91, 166], [25, 169, 172], [153, 211, 84], [250, 226, 111]];
const sources = [
 'https://staff.cgd.ucar.edu/cdeser/docs/dai.diurnalvariations_wind.jgr99.pdf',
 'https://tidesandcurrents.noaa.gov/publications/tidal_datums_and_their_applications.pdf#page=29',
 'https://www.aoml.noaa.gov/phod/docs/2019ENCYC.pdf',
 'https://doi.org/10.1029/2021JC017621',
 'https://doi.org/10.1016/j.dynatmoce.2007.05.002',
 'https://www.noaa.gov/jetstream/global/global-atmospheric-circulations',
 'https://www.noaa.gov/jetstream/tropical/tropical-cyclone-introduction',
 'https://doi.org/10.1029/90JC01775',
 'https://www.ncei.noaa.gov/products/international-best-track-archive',
];
const translations = {
 en: {
  title:'Atmosphere and ocean scenario', wind:'Atmospheric tidal winds', current:'Surface currents and tides',
  monsoon:'Global monsoons', westerlies:'Prevailing westerlies', cyclones:'Tropical cyclone scenarios',
  windBursts:'Equatorial westerly wind bursts',
  season:'Northern Hemisphere season', spring:'Spring', summer:'Summer', autumn:'Autumn', winter:'Winter',
  flowKey:'Arrowheads show direction. Brighter, longer traces indicate stronger relative flow.',
  productivity:'Ocean productivity proxy', animate:'Animate circulation', phase:'Tide phase',
  proxy:'Relative potential', low:'Low', high:'High', land:'Ocean layers are limited to water on the selected reconstruction.',
  modern:'The modern shoreline fallback assigns a uniform depth to water for the flow scenario.',
  modernBathymetry:'Present-day water boundaries and shelf gradients use NOAA ETOPO bathymetry. Flow speeds remain qualitative.',
  method:'Atmospheric thermal tides (24 h and 12 h) and a semidiurnal ocean tide (12.42 h) contribute to the illustrative flows. The westerlies run eastward across the midlatitudes of both hemispheres. The monsoon layer shows idealised seasonal reversals in the Americas, Africa, South and East Asia, and northern Australia and the Maritime Continent. The 0–1 productivity proxy combines light, shelf depth and wind-driven upwelling. Flow speeds are qualitative.',
  cycloneMethod:'Cyclone symbols use present-day basin and season analogues and appear over water on the selected reconstruction. They depict possible circulation geometry and hemispheric rotation without computing formation probability, intensity, or historical tracks.',
  burstMethod:'Modern island observations inform this idealised eastward wind pulse over the western equatorial Pacific. Animation compresses the event into seconds. A static map shows its peak. Wind strength is qualitative.',
  sources:'Physical background', citations:['Atmospheric thermal tides','Ocean tide constituents','Wind-driven circulation and upwelling','Upwelling and primary productivity','Global monsoons','Global atmospheric circulation','Tropical cyclone basins and formation','Observed western Pacific wind bursts (Harrison and Giese, 1991)','NOAA IBTrACS historical cyclone tracks'],
 },
 zh: {
  title:'大气与海洋情景', wind:'大气潮汐风', current:'表层洋流与潮汐',
  monsoon:'全球季风', westerlies:'盛行西风带', cyclones:'热带气旋情景',
  windBursts:'赤道西风爆发',
  season:'北半球季节', spring:'春季', summer:'夏季', autumn:'秋季', winter:'冬季',
  flowKey:'箭头表示流向，越亮、越长的轨迹代表相对越强的流动。',
  productivity:'海洋生产力代理指标', animate:'播放环流动画', phase:'潮汐相位',
  proxy:'相对潜力', low:'低', high:'高', land:'海洋图层仅显示在所选重建图的水域内。',
  modern:'仅有现代海岸线时，环流情景对水域使用统一水深。',
  modernBathymetry:'现代水域边界和陆架梯度采用 NOAA ETOPO 水深数据，流速仍为定性示意。',
  method:'示意风场和表层洋流包含 24 小时与 12 小时的大气热潮，以及 12.42 小时的半日海洋分潮。南北半球中纬度的盛行西风由西向东。季风层显示美洲、非洲、南亚、东亚及澳大利亚北部和海洋大陆的理想化季节性风向反转。0–1 生产力代理指标综合光照、陆架水深与风成上升流。图示流速为定性值。',
  cycloneMethod:'气旋符号借用现代海盆与季节分布，在所选重建切片的水域显示。图示表现涡旋形态及南北半球的旋转方向。生成概率、强度和历史路径均无计算值。',
  burstMethod:'以现代岛屿观测为依据，在西太平洋赤道海域示意一次向东的短时西风爆发。动画将过程压缩到数秒，静止地图显示峰值。风力为定性示意。',
  sources:'物理依据', citations:['大气热潮','海洋分潮','风成环流与上升流','上升流与初级生产力','全球季风','全球大气环流','热带气旋海盆与生成条件','西太平洋西风爆发观测（Harrison 和 Giese，1991）','NOAA IBTrACS 历史气旋路径'],
 },
 de: {
  title:'Szenario für Atmosphäre und Ozean', wind:'Atmosphärische Gezeitenwinde', current:'Oberflächenströmungen und Gezeiten',
  monsoon:'Globale Monsune', westerlies:'Vorherrschende Westwinde', cyclones:'Szenarien tropischer Wirbelstürme',
  windBursts:'Äquatoriale Westwindschübe',
  season:'Jahreszeit auf der Nordhalbkugel', spring:'Frühling', summer:'Sommer', autumn:'Herbst', winter:'Winter',
  flowKey:'Pfeilspitzen zeigen die Richtung. Hellere und längere Spuren zeigen relativ stärkere Strömungen.',
  productivity:'Indikator für Meeresproduktivität', animate:'Strömungen animieren', phase:'Gezeitenphase',
  proxy:'Relatives Potenzial', low:'Niedrig', high:'Hoch', land:'Ozeanebenen bleiben auf die Wasserflächen der gewählten Rekonstruktion beschränkt.',
  modern:'Wenn nur die heutige Küstenlinie verfügbar ist, setzt das Szenario eine einheitliche Wassertiefe an.',
  modernBathymetry:'Heutige Wassergrenzen und Schelfgradienten nutzen die Bathymetrie von NOAA ETOPO. Die Strömungsgeschwindigkeiten sind qualitativ.',
  method:'Thermische Luftgezeiten (24 und 12 Stunden) und eine halbtägige Meeresgezeit (12,42 Stunden) tragen zu den Modellströmungen bei. Westwinde wehen in den mittleren Breiten beider Halbkugeln nach Osten. Die Monsunebene zeigt die idealisierte saisonale Windumkehr in Amerika, Afrika, Süd- und Ostasien sowie in Nordaustralien und im Maritimen Kontinent. Der Produktivitätsindikator (0–1) kombiniert Licht, Schelftiefe und windgetriebenen Auftrieb. Die Geschwindigkeiten sind qualitativ.',
  cycloneMethod:'Die Wirbelsymbole orientieren sich an heutigen Meeresbecken und Jahreszeiten und erscheinen über Wasser in der gewählten Rekonstruktion. Sie zeigen die Wirbelform und den Drehsinn auf beiden Halbkugeln. Entstehungswahrscheinlichkeit, Intensität und historische Zugbahnen werden nicht berechnet.',
  burstMethod:'Heutige Inselbeobachtungen dienen als Grundlage für diesen idealisierten ostwärts gerichteten Windstoß im äquatorialen Westpazifik. Die Animation zeigt den Vorgang im Zeitraffer. Die statische Karte zeigt den Höhepunkt. Die Windstärke ist qualitativ.',
  sources:'Physikalische Grundlagen', citations:['Thermische Luftgezeiten','Gezeitenkonstituenten','Windgetriebene Zirkulation und Auftrieb','Auftrieb und Primärproduktivität','Globale Monsune','Globale atmosphärische Zirkulation','Meeresbecken und Entstehung tropischer Wirbelstürme','Beobachtete Westwindschübe im Westpazifik (Harrison und Giese, 1991)','Historische Zugbahnen tropischer Wirbelstürme aus NOAA IBTrACS'],
 },
 el: {
  title:'Σενάριο ατμόσφαιρας και ωκεανού', wind:'Ατμοσφαιρικοί παλιρροϊκοί άνεμοι', current:'Επιφανειακά ρεύματα και παλίρροιες',
  monsoon:'Παγκόσμιοι μουσώνες', westerlies:'Επικρατούντες δυτικοί άνεμοι', cyclones:'Σενάρια τροπικών κυκλώνων',
  windBursts:'Εξάρσεις δυτικών ανέμων στον Ισημερινό',
  season:'Εποχή στο βόρειο ημισφαίριο', spring:'Άνοιξη', summer:'Καλοκαίρι', autumn:'Φθινόπωρο', winter:'Χειμώνας',
  flowKey:'Τα βέλη δείχνουν τη διεύθυνση. Ίχνη μεγαλύτερου μήκους και φωτεινότητας δείχνουν σχετικά ισχυρότερη ροή.',
  productivity:'Δείκτης ωκεάνιας παραγωγικότητας', animate:'Κίνηση ρευμάτων', phase:'Παλιρροϊκή φάση',
  proxy:'Σχετικό δυναμικό', low:'Χαμηλό', high:'Υψηλό', land:'Τα ωκεάνια επίπεδα εμφανίζονται μόνο πάνω από τα ύδατα της επιλεγμένης αναπαράστασης.',
  modern:'Όταν είναι διαθέσιμη μόνο η σημερινή ακτογραμμή, το σενάριο χρησιμοποιεί ομοιόμορφο βάθος νερού.',
  modernBathymetry:'Τα σημερινά όρια των υδάτων και οι κλίσεις της υφαλοκρηπίδας προέρχονται από τη βαθυμετρία NOAA ETOPO. Οι ταχύτητες είναι ποιοτικές.',
  method:'Οι ενδεικτικές ροές περιλαμβάνουν ατμοσφαιρικές θερμικές παλίρροιες (24 και 12 ώρες) και ημιημερήσια ωκεάνια παλίρροια (12,42 ώρες). Στα μέσα πλάτη και των δύο ημισφαιρίων οι δυτικοί άνεμοι πνέουν προς ανατολάς. Οι μουσώνες απεικονίζουν την εξιδανικευμένη εποχική αντιστροφή στην Αμερική, την Αφρική, τη Νότια και Ανατολική Ασία, τη Βόρεια Αυστραλία και τη Θαλάσσια Ήπειρο. Ο δείκτης 0–1 συνδυάζει φως, βάθος υφαλοκρηπίδας και ανάβλυση. Οι ταχύτητες είναι ποιοτικές.',
  cycloneMethod:'Τα σύμβολα κυκλώνων βασίζονται στις σημερινές λεκάνες και εποχές και εμφανίζονται πάνω από τα ύδατα της επιλεγμένης αναπαράστασης. Δείχνουν τη μορφή και τη φορά περιστροφής στα δύο ημισφαίρια. Η πιθανότητα σχηματισμού, η ένταση και οι ιστορικές τροχιές δεν υπολογίζονται.',
  burstMethod:'Σύγχρονες παρατηρήσεις από νησιά τεκμηριώνουν αυτό το ενδεικτικό επεισόδιο ανέμων προς ανατολάς στον δυτικό ισημερινό Ειρηνικό. Η κίνηση συμπυκνώνει το επεισόδιο σε λίγα δευτερόλεπτα. Ο στατικός χάρτης δείχνει τη μέγιστη ένταση. Η ένταση του ανέμου είναι ποιοτική.',
  sources:'Φυσική τεκμηρίωση', citations:['Ατμοσφαιρικές θερμικές παλίρροιες','Συνιστώσες της ωκεάνιας παλίρροιας','Ανεμογενής κυκλοφορία και ανάβλυση','Ανάβλυση και πρωτογενής παραγωγικότητα','Παγκόσμιοι μουσώνες','Παγκόσμια ατμοσφαιρική κυκλοφορία','Λεκάνες και σχηματισμός τροπικών κυκλώνων','Παρατηρήσεις εξάρσεων δυτικών ανέμων (Harrison και Giese, 1991)','Ιστορικές τροχιές τροπικών κυκλώνων NOAA IBTrACS'],
 },
};

function step(point, east, north) {
 return {longitude:wrapLongitude(point.longitude + east / Math.max(.15, Math.cos(point.latitude * rad))),
  latitude:clamp(point.latitude + north,-89.95,89.95)};
}

// Preserve the mean winds used by the ocean scenario and add the local solar tide.
export function thermalWind(point, hours = 0) {
 const latitude = point.latitude * rad;
 const tide=tidalWind(point,hours);
 return {
  east:-.9 * Math.cos(3.6 * latitude) * Math.cos(latitude) + tide.east,
  north:-.26 * Math.sin(4.5 * latitude) + tide.north,
 };
}

function depthGradient(point, depth, delta) {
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
 // Near a shelf edge, use local relief to guide the near-shore flow.
 if (water < 1800) {
  const slope = depthGradient(point,depth,.6);
  const steepness = Math.hypot(slope.east,slope.north);
  if (steepness > 1) {
   const ux = slope.east/steepness, uy = slope.north/steepness;
   const landward = Math.min(0,east*ux+north*uy) * (1-smooth(water/1800));
   east -= landward*ux;
   north -= landward*uy;
  }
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

const flowStyle={
 current:{spacing:24,budget:1550,colors:['#87b8f1','#70e8e3','#d1fff3'],speed:.72,stroke:.94},
 monsoon:{spacing:35,budget:800,colors:['#ebaf63','#ffc978','#fff2c7'],speed:.88,stroke:1.04},
 wind:{spacing:41,budget:650,colors:['#a99ee8','#c9b5ff','#eee8ff'],speed:.98,stroke:.98},
 westerlies:{spacing:34,budget:730,colors:['#a8d7a7','#bdf2b9','#efffd8'],speed:.82,stroke:1.04},
 windBursts:{spacing:18,budget:1500,colors:['#e78755','#ffa76c','#ffe5c8'],speed:.91,stroke:1.1},
};

function flowGeometry(camera,field,style,depth) {
 const {width,height,radius,flatWidth,projection}=camera;
 const angular=(projection==='globe'?1/(radius*rad):180/flatWidth);
 const spacing=Math.max(style.spacing,Math.sqrt(width*height/style.budget));
 const buckets=style.colors.map(()=>({paths:new Path2D(),trails:[]}));
 for(let row=0,y=spacing/2;y<height;y+=spacing,row++) for(let col=0,x=spacing/2;x<width;x+=spacing,col++) {
  const offset=((row*137+col*83)%127)/127;
  const startX=x+(offset-.5)*spacing*.58;
  const startY=y+(((row*61+col*43)%89)/89-.5)*spacing*.55;
  let point=locatePoint(startX,startY,camera);
  if(!point)continue;
  const first=field(point);
  const strength=first&&Math.hypot(first.east,first.north);
  if(!(strength>.09))continue;
  const steps=Math.floor(4+4*smooth(strength));
  const path=[{x:startX,y:startY,distance:0}];
  // Integrate in local east/north coordinates and keep geometry away from
  // land, projection seams and the hidden side of the globe.
  for(let i=0;i<steps;i++) {
   const at=i?field(point):first;
   if(!at)break;
   const norm=Math.hypot(at.east,at.north);
   if(norm<.06)break;
   const increment=angular*clamp(norm*6,2.1,4.6)/norm;
   const half=step(point,at.east*increment*.5,at.north*increment*.5);
   const middle=field(half);
   if(!middle)break;
   const next=step(point,middle.east*increment,middle.north*increment);
   if(depth&&!(depth(next)>0))break;
   const placed=projectPoint(next.longitude,next.latitude,camera);
   const last=path.at(-1);
   const distance=Math.hypot(placed.x-last.x,placed.y-last.y);
   if(!placed.visible||distance>spacing||distance<.04)break;
   path.push({...placed,distance:last.distance+distance});
   point=next;
  }
  const length=path.at(-1).distance;
  if(length<2)continue;
  const bucket=buckets[Math.min(buckets.length-1,Math.floor(strength*3))];
  bucket.paths.moveTo(startX,startY);
  for(const next of path.slice(1))bucket.paths.lineTo(next.x,next.y);
  bucket.trails.push({path,length,offset,strength});
 }
 return buckets;
}

function strokeFlow(ctx,geometry,style,seconds,animated) {
 ctx.save();
 ctx.lineCap='round';
 ctx.lineJoin='round';
 for(const [bucket,group] of geometry.entries()) {
  ctx.strokeStyle=style.colors[bucket];
  ctx.lineWidth=style.stroke+bucket*.09;
  ctx.globalAlpha=.29+bucket*.14;
  ctx.stroke(group.paths);
  ctx.globalAlpha=.85+bucket*.07;
  ctx.lineWidth=style.stroke+bucket*.15;
  ctx.beginPath();
  for(const {path,length,offset,strength} of group.trails) {
   const progress=animated?(offset+seconds*style.speed*(.65+strength*.55))%1:.74;
   if(progress<.07||progress>.98)continue;
   const dist=length*progress;
   const index=path.findIndex(point=>point.distance>=dist);
   if(index<1)continue;
   const a=path[index-1],b=path[index];
   const segment=b.distance-a.distance;
   const dx=(b.x-a.x)/segment,dy=(b.y-a.y)/segment;
   const x=a.x+dx*(dist-a.distance),y=a.y+dy*(dist-a.distance);
   const wing=Math.min(3.5+bucket*.45,dist*.33);
   const left=dy*wing*.64,up=-dx*wing*.64;
   ctx.moveTo(x-dx*wing+left,y-dy*wing+up);
   ctx.lineTo(x,y);
   ctx.lineTo(x-dx*wing-left,y-dy*wing-up);
  }
  ctx.stroke();
 }
 ctx.restore();
}

function createScenarioPainter() {
 const modernDepth=createModernDepth();
 let raster, rasterKey='', previousView='', sourceGrid, sourceModel, sourceModern, sourceOcean, rasterAt=0;
 const trailCache={};
 return (ctx,camera,{age=0,grid,model,mode,modern,ocean},{wind,current,monsoon,westerlies,windBursts,cyclones,season,productivity,animate,hour,seconds,burstSeconds,clock})=>{
  const viewKey=[camera.width,camera.height,camera.projection,camera.longitude,camera.latitude,camera.zoom,mode].join(':');
  const hasBathymetry=Boolean(grid&&model);
  const modeValid=hasBathymetry||(mode==='modern'&&Boolean(modern?.width));
  const depth=point=>age===0&&ocean&&!marineAt(ocean,point)?0:
   hasBathymetry?-heightAt(point,grid,model):modernDepth(modern,point);
  if(productivity&&modeValid) {
   raster??=makeCanvas();
   const snapshot=viewKey+':'+age;
   const sourceChanged=sourceGrid!==grid||sourceModern!==modern||sourceOcean!==ocean||rasterKey===snapshot&&sourceModel!==model;
   const viewChanged=rasterKey!==snapshot&&(clock<rasterAt||clock-rasterAt>=100||previousView!==viewKey);
   if(sourceChanged||viewChanged) {
    rasterProductivity(raster,camera,depth);
    rasterKey=snapshot;previousView=viewKey;rasterAt=clock;sourceGrid=grid;sourceModel=model;sourceModern=modern;sourceOcean=ocean;
   }
   ctx.drawImage(raster.canvas,0,0,camera.width,camera.height);
  }
  // Animate the arrowheads at display cadence while rebuilding the underlying
  // tidal geometry on a coarser phase clock. Frozen views use the exact phase.
  const tidalHour=animate?Math.floor(hour*2)/2:hour;
  function paint(key,phase,field,water) {
   const cacheKey=viewKey+':'+phase;
   const previous=trailCache[key];
   const reuse=previous?.key===cacheKey&&(!water||previous.grid===grid&&previous.model===model&&previous.modern===modern&&previous.ocean===ocean);
   const style=flowStyle[key];
   const geometry=reuse?previous.geometry:flowGeometry(camera,field,style,water);
   if(!reuse)trailCache[key]={key:cacheKey,grid,model,modern,ocean,geometry};
   strokeFlow(ctx,geometry,style,seconds,animate);
  }
  if(current&&modeValid)paint('current',age+':'+tidalHour,point=>oceanFlow(point,depth,tidalHour,age),depth);
  if(wind)paint('wind',tidalHour,point=>tidalWind(point,tidalHour));
  if(westerlies)paint('westerlies',season,point=>westerlyWind(point,season));
  if(monsoon)paint('monsoon',season,point=>monsoonWind(point,season));
  if(windBursts) {
   const phase=animate?Math.floor(burstSeconds*4)/4%10:0;
   paint('windBursts',phase,point=>equatorialWesterlyBurst(point,phase));
  }
  if(cyclones&&modeValid)paintCyclones(ctx,camera,cycloneScenarios(season,depth),seconds,animate);
 };
}

export function createCirculationLayers(host,{requestDraw,language='en',currentVisible=false,monsoonVisible=currentVisible}={}) {
 if (!host) return {paint(){},setLanguage(){},snapshot:()=>()=>{}};
 const shell = document.createElement('details');
 shell.className='circulation-scenarios';
 shell.innerHTML='<summary data-circulation="title"></summary><p class="muted fine layer-availability" hidden></p><fieldset class="circulation-options layer-control-group"></fieldset><p class="muted fine" data-circulation="flowKey"></p><div class="circulation-proxy" hidden><span data-circulation="proxy"></span><span data-circulation="low"></span><span class="circulation-ramp" aria-hidden="true"></span><span data-circulation="high"></span></div><p class="muted fine" data-circulation="land"></p><p class="muted fine" data-circulation="modern" hidden></p><p class="muted fine" data-circulation="modernBathymetry" hidden></p><p class="muted fine" data-circulation="method"></p><p class="muted fine" data-circulation="burstMethod" hidden></p><p class="muted fine" data-circulation="cycloneMethod" hidden></p><div class="circulation-sources"><span data-circulation="sources"></span></div>';
 host.append(shell);
 const controls=shell.querySelector('.circulation-options');
 const unavailable=shell.querySelector('.layer-availability');
 unavailable.id='circulation-availability';
 controls.setAttribute('aria-describedby',unavailable.id);
 const fields={};
 for (const name of ['current','wind','westerlies','windBursts','monsoon','cyclones','productivity','animate']) {
  const label=document.createElement('label');label.className='check';
  if(flowStyle[name]||name==='cyclones')label.dataset.flow=name;
  const input=document.createElement('input');
  input.type='checkbox';input.id='circulation-'+name;
  const caption=document.createElement('span');caption.dataset.circulation=name;
  label.append(input,caption);controls.append(label);fields[name]=input;
 }
 fields.current.checked=currentVisible;
 fields.monsoon.checked=monsoonVisible;
 shell.open=currentVisible||monsoonVisible;
 fields.animate.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const seasonLabel=document.createElement('label');
 seasonLabel.className='circulation-season';
 seasonLabel.innerHTML='<span data-circulation="season"></span><select id="circulation-season"><option value="spring" data-circulation="spring"></option><option value="summer" data-circulation="summer" selected></option><option value="autumn" data-circulation="autumn"></option><option value="winter" data-circulation="winter"></option></select>';
 fields.cyclones.parentElement.after(seasonLabel);
 const season=seasonLabel.querySelector('select');
 const phaseLabel=document.createElement('label');phaseLabel.className='circulation-phase';
 phaseLabel.innerHTML='<span data-circulation="phase"></span><input id="circulation-phase" type="range" min="0" max="24" step="0.25" value="0"><output for="circulation-phase">00:00</output>';
 controls.append(phaseLabel);
 const phase=phaseLabel.querySelector('input'),phaseReadout=phaseLabel.querySelector('output');
 const citations=shell.querySelector('.circulation-sources');
 const links=sources.map(href=>{
  const link=document.createElement('a');link.href=href;link.target='_blank';link.rel='noopener';citations.append(link);return link;
 });
 const proxy=shell.querySelector('.circulation-proxy');
 const flowKey=shell.querySelector('[data-circulation="flowKey"]');
 const burstNote=shell.querySelector('[data-circulation="burstMethod"]');
 const cycloneNote=shell.querySelector('[data-circulation="cycloneMethod"]');
 const modernNote=shell.querySelector('[data-circulation="modern"]');
 const bathymetryNote=shell.querySelector('[data-circulation="modernBathymetry"]');
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./paleomap-circulation.css',import.meta.url);document.head.append(style);
 const paintLive=createScenarioPainter();
 let paintExplicit, frame=0, start=performance.now(), activeHour=0, burstStartHour=0;
 const selection=()=>({...Object.fromEntries(Object.entries(fields).map(([name,input])=>[name,input.checked])),season:season.value});
 function setLanguage(lang) {
  language=lang;
  const t=language==='el'?polytonicLocale(translations.el):translations[language]??translations.en;
  for(const node of shell.querySelectorAll('[data-circulation]'))node.textContent=t[node.dataset.circulation];
  for(const [index,link] of links.entries())link.textContent=t.citations[index];
 }
 function clockText(hours) {
  const minutes=Math.floor((hours%24)*60);
  return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
 }
 function notify(event) {
  proxy.hidden=!fields.productivity.checked;
  flowKey.hidden=!(fields.current.checked||fields.monsoon.checked||fields.wind.checked||fields.westerlies.checked||fields.windBursts.checked);
  burstNote.hidden=!fields.windBursts.checked;
  if(event?.target===fields.windBursts&&fields.windBursts.checked)burstStartHour=activeHour;
  cycloneNote.hidden=!fields.cyclones.checked;
  season.disabled=!(fields.monsoon.checked||fields.westerlies.checked||fields.cyclones.checked);
  const animate=fields.animate.checked;
  if(animate)start=performance.now()-activeHour/2.4*1000;
  else {phase.value=String(activeHour%24);phaseReadout.value=clockText(activeHour);}
  phase.disabled=animate;
  if(!animate&&frame){clearTimeout(frame);frame=0;}
  requestDraw?.();
 }
 for(const input of Object.values(fields))input.addEventListener('change',notify);
 season.addEventListener('change',()=>requestDraw?.());
 phase.addEventListener('input',()=>{activeHour=Number(phase.value);burstStartHour=activeHour;phaseReadout.value=clockText(activeHour);requestDraw?.();});
 setLanguage(language);notify();
 return {
  setLanguage,
  setAvailable(available,reason){
   controls.disabled=!available;
   unavailable.hidden=available;
   if(!available&&unavailable.textContent!==reason)unavailable.textContent=reason;
   if(!available&&frame){clearTimeout(frame);frame=0;}
  },
  setLayers({current=false,monsoon=false}){
   fields.current.checked=current;
   fields.monsoon.checked=monsoon;
   for(const name of ['wind','westerlies','windBursts','cyclones','productivity'])fields[name].checked=false;
   notify();
  },
  snapshot() {
   const selected=selection();
   const startHour=selected.animate?(performance.now()-start)*.0024:activeHour;
   const startBurstSeconds=Math.max(0,(startHour-burstStartHour)/2.4);
   const paintCaptured=createScenarioPainter();
   return (ctx,camera,options)=>{
    const elapsed=options.timeSeconds??0;
    const hour=startHour+(selected.animate?elapsed*2.4:0);
    paintCaptured(ctx,camera,options,{...selected,hour,seconds:hour/2.4,burstSeconds:startBurstSeconds+elapsed,clock:elapsed*1000});
   };
  },
  paint(ctx,camera,options) {
   const selected=selection();
   const {wind,current,monsoon,westerlies,windBursts,cyclones,productivity,animate}=selected;
   const showsFlow=wind||current||monsoon||westerlies||windBursts||cyclones;
   if(Number.isFinite(options.timeSeconds)) {
    // Explicit times are render-only. The export's frozen snapshot is preferred
    // when controls and cached fields must also be isolated from live changes.
    if(!showsFlow&&!productivity)return;
    paintExplicit??=createScenarioPainter();
    const elapsed=options.timeSeconds;
    const hour=animate?elapsed*2.4:activeHour;
    paintExplicit(ctx,camera,options,{...selected,hour,seconds:hour/2.4,burstSeconds:elapsed,clock:elapsed*1000});
    return;
   }
   modernNote.hidden=options.mode!=='modern'||Boolean(options.grid&&options.model);
   bathymetryNote.hidden=options.mode!=='modern'||!options.grid||!options.model;
   if(!showsFlow&&!productivity)return;
   const now=performance.now();
   if(animate) {
    activeHour=(now-start)*.0024;
    const clock=clockText(activeHour);
    if(phaseReadout.value!==clock)phaseReadout.value=clock;
   }
   const burstSeconds=Math.max(0,(activeHour-burstStartHour)/2.4);
   paintLive(ctx,camera,options,{...selected,hour:activeHour,seconds:activeHour/2.4,burstSeconds,clock:now});
   if(animate&&showsFlow&&!frame)frame=setTimeout(()=>{frame=0;requestDraw?.();},40);
  },
 };
}
