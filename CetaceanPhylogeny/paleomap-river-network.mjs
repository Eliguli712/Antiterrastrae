import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {projectPoint,wrapLongitude} from './paleomap-renderer.mjs';

const dataFiles={50:'modern-rivers.json',10:'modern-rivers-10m.json'};
const sourceUrl=scale=>'https://www.naturalearthdata.com/downloads/'+scale+'m-physical-vectors/'+scale+'m-rivers-lake-centerlines/';
const fineZoom=4;
const copy = {
  en: ['Global river network','Show present-day rivers','Mapped river centre lines at 0 Ma. At close zoom, the 1:10 million dataset shows smaller rivers and more bends.','Natural Earth 1:50 million','Natural Earth 1:10 million','River data could not load. Toggle this layer to retry.'],
  zh: ['全球河网','显示现代河流','在 0 Ma 叠加有制图资料的河流中心线。放大后使用 1:1000 万资料，可查看较小的河流和更多弯道。','Natural Earth 1:5000 万','Natural Earth 1:1000 万','部分河网资料未能加载。请关闭再打开此图层重试。'],
  de: ['Globales Flussnetz','Heutige Flüsse anzeigen','Kartierte Flussmittellinien bei 0 Ma. Bei näherer Ansicht zeigt der Datensatz 1:10 Mio. kleinere Flüsse und mehr Mäander.','Natural Earth 1:50 Mio.','Natural Earth 1:10 Mio.','Flussdaten konnten nicht geladen werden. Aus- und wieder einschalten.'],
  el: ['Παγκόσμιο ποτάμιο δίκτυο','Εμφάνιση σημερινών ποταμών','Χαρτογραφημένοι άξονες ποταμών στα 0 Ma. Με τη μεγέθυνση, τα δεδομένα 1:10 εκατ. δείχνουν μικρότερους ποταμούς και περισσότερους μαιάνδρους.','Natural Earth 1:50 εκατ.','Natural Earth 1:10 εκατ.','Τα ποτάμια δεδομένα δεν φορτώθηκαν. Απενεργοποιήστε και ενεργοποιήστε ξανά το επίπεδο.'],
};
const radians=Math.PI/180;

function extent(points) {
  let west=180,east=-180,south=90,north=-90;
  for(const [longitude,latitude] of points) {
    west=Math.min(west,longitude);east=Math.max(east,longitude);
    south=Math.min(south,latitude);north=Math.max(north,latitude);
  }
  return {south,north,center:(west+east)*.5,halfWidth:(east-west)*.5};
}

const datasets=new Map();
function loadRivers(scale) {
  if(datasets.has(scale))return datasets.get(scale);
  const url=new URL('./data/paleomap/'+dataFiles[scale],import.meta.url);
  const request=fetch(url).then(response=>{
    if(!response.ok)throw new Error(`River data returned HTTP ${response.status}`);
    return response.json();
  }).then(data=>data.features.map(({rank,paths})=>({
    rank,paths:paths.map(line=>({line,bounds:extent(line)})),
  }))).catch(error=>{
    datasets.delete(scale);
    throw error;
  });
  datasets.set(scale,request);
  return request;
}

function visibleFilter(camera) {
  if(camera.zoom<3||Math.abs(camera.latitude)>75)return ()=>true;
  const globe=camera.projection!=='flat';
  const cosLatitude=Math.max(.15,Math.cos(camera.latitude*radians));
  const horizontal=globe?camera.radius*radians*cosLatitude:camera.flatWidth/180;
  const vertical=(globe?camera.radius:camera.flatHeight*cosLatitude)*radians;
  const longitudeMargin=camera.width/horizontal+1,latitudeMargin=camera.height/vertical+1;
  return ({south,north,center,halfWidth})=>
    north>=camera.latitude-latitudeMargin&&south<=camera.latitude+latitudeMargin&&
    (halfWidth>=90||Math.abs(wrapLongitude(center-camera.longitude))<=longitudeMargin+halfWidth);
}

function riverPainter() {
  let lastCamera,lastDataset,paths;
  return (ctx,camera,features)=>{
    const cameraKey=[camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection,camera.reliefScale].join(':');
    if(lastCamera!==cameraKey||lastDataset!==features){
      lastCamera=cameraKey;lastDataset=features;
      const main=[],tributaries=[];
      const maxRank=camera.zoom>=6?12:camera.zoom>=fineZoom?9:camera.zoom>=1.8?6:4;
      const potentiallyVisible=visibleFilter(camera);
      for(const {rank,paths:lines} of features){
        if(rank>maxRank)break;
        const target=rank<=2?main:tributaries;
        for(const {line,bounds} of lines)if(potentiallyVisible(bounds))target.push(line);
      }
      paths=[tributaries,main].map(coordinates=>geographicShape({type:'MultiLineString',coordinates},camera).path);
    }
    ctx.save();
    if(camera.projection==='flat'){
      const south=projectPoint(camera.longitude,-90,camera).y;
      const boundary=new Path2D();
      boundary.rect(camera.width/2-camera.flatWidth,south-2*camera.flatHeight,2*camera.flatWidth,2*camera.flatHeight);
      ctx.clip(boundary);
    }
    ctx.lineCap=ctx.lineJoin='round';
    ctx.strokeStyle='#253a64';
    ctx.lineWidth=2.4;
    ctx.globalAlpha=.6;
    ctx.stroke(paths[1]);
    ctx.strokeStyle='#58c9f1';
    ctx.lineWidth=.88;
    ctx.globalAlpha=.63;
    ctx.stroke(paths[0]);
    ctx.strokeStyle='#91e4fa';
    ctx.lineWidth=1.5;
    ctx.globalAlpha=.92;
    ctx.stroke(paths[1]);
    ctx.restore();
  };
}

export function createRiverNetwork(host,{requestDraw,language='en'}={}){
  if(!host)return {setLanguage(){},paint(){},snapshot:async()=>()=>{}};
  const panel=document.createElement('details');
  panel.className='lake-overlays';
  panel.innerHTML='<summary></summary><label class="check lake-overlay-toggle"><input id="modern-river-network" type="checkbox"><span></span></label><p class="muted fine"></p><div class="lake-history-links"><a target="_blank" rel="noopener"></a><a target="_blank" rel="noopener"></a></div><p class="muted fine" role="status" hidden></p>';
  host.append(panel);
  const status=panel.querySelector('[role=status]');
  const stringsAtLang=[panel.querySelector('summary'),panel.querySelector('label span'),panel.querySelector('p'),...panel.querySelectorAll('a'),status];
  const input=panel.querySelector('input');
  stringsAtLang[3].href=sourceUrl(50);
  stringsAtLang[4].href=sourceUrl(10);
  const draw=riverPainter();
  const loaded=new Map(),pending=new Set(),failed=new Set();

  function request(scale){
    if(loaded.has(scale)||pending.has(scale)||failed.has(scale))return;
    pending.add(scale);
    loadRivers(scale).then(data=>{
      loaded.set(scale,data);
      requestDraw?.();
    }).catch(()=>{
      failed.add(scale);
      status.hidden=!input.checked;
    }).finally(()=>pending.delete(scale));
  }
  function setLanguage(lang){
    const strings=copy[String(lang).split('-')[0]]??copy.en;
    stringsAtLang.forEach((element,index)=>{element.textContent=strings[index];});
  }
  input.addEventListener('change',()=>{
    status.hidden=true;
    failed.clear();
    if(input.checked)request(50);
    requestDraw?.();
  });
  setLanguage(language);
  return {
    setLanguage,
    paint(ctx,camera,{age}){
      if(!input.checked||age!==0)return;
      const scale=camera.zoom>=fineZoom?10:50;
      request(scale);
      const data=loaded.get(scale)??loaded.get(50);
      if(data)draw(ctx,camera,data);
    },
    async snapshot(){
      if(!input.checked)return ()=>{};
      const [coarse,fine]=await Promise.all([50,10].map(scale=>loadRivers(scale).catch(()=>loaded.get(scale))));
      const drawCaptured=riverPainter();
      return (ctx,camera,{age})=>{
        if(age!==0)return;
        const data=camera.zoom>=fineZoom?fine??coarse:coarse??fine;
        if(data)drawCaptured(ctx,camera,data);
      };
    },
  };
}
