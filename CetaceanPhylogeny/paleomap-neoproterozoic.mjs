import {polytonicGreek} from './greek-polytonic.mjs';
import {maskPrecambrianLand} from './paleomap-precambrian.mjs';
import {locatePoint,projectPoint} from './paleomap-renderer.mjs';
import {earlyOceanCopy} from './paleomap-neoproterozoic-copy.mjs';

const tideStudy='https://doi.org/10.1038/s41467-020-20008-3';
const tideFigure='https://www.nature.com/articles/s41467-020-20008-3/figures/1';
const iceStudy='https://doi.org/10.1038/s41467-025-58936-7';
const iceArchive='https://doi.org/10.5281/zenodo.14828797';
const snowStudy='https://doi.org/10.1175/JPO-D-13-086.1';
const deglacialStudy='https://doi.org/10.5194/cp-18-759-2022';
const ekmanStudy='https://www.nature.com/articles/srep28842';
const ccBy='https://creativecommons.org/licenses/by/4.0/';

const tideAges=[680,660,655,650,635,630,600];
const iceAges=[580,575,570,565,560];
const landColor=[139,128,99];
const tideLand=[163,152,117];
const noDataColor=[22,48,61];
const oceanColor=[13,47,69];
const iceColor=[205,245,251];
const radians=Math.PI/180;
const nearest=(ages,age)=>ages.reduce((best,value)=>Math.abs(value-age)<Math.abs(best-age)?value:best);
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const citation=(text,href)=>Object.assign(node('a',text),{href,target:'_blank',rel:'noopener'});

function decodingCanvas(){
 const canvas=node('canvas');
 return {canvas,context:canvas.getContext('2d',{willReadFrequently:true})};
}

function pixels(image){
 const {canvas,context}=decodingCanvas();
 canvas.width=image.width;canvas.height=image.height;
 context.drawImage(image,0,0);
 return context.getImageData(0,0,canvas.width,canvas.height);
}

function imageAt(url){
 const image=new Image();
 image.src=url.href;
 return image.decode().then(()=>pixels(image));
}

function fractions(encoded,size){
 const decoded=atob(encoded);
 if(decoded.length!==size*4)throw Error('Unexpected CESM grid size');
 const bytes=Uint8Array.from(decoded,byte=>byte.charCodeAt(0));
 return new DataView(bytes.buffer);
}

function iceCell(grid,point){
 const longitude=(point.longitude+360+grid.longitudeStep/2)%360;
 const x=Math.floor(longitude/grid.longitudeStep)%grid.width;
 const edges=grid.latitudeEdges;
 let lo=0,hi=edges.length-1;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(point.latitude>=edges[mid])lo=mid;
  else hi=mid;
 }
 return (lo*grid.width+x)*4;
}

function tideCell(raster,{longitude,latitude}){
 const {width,height,data}=raster;
 const x=clamp(Math.floor((longitude+180)*width/360),0,width-1);
 const y=clamp(Math.floor((90-latitude)*height/180),0,height-1);
 const i=(y*width+x)*4;
 return {index:i,valid:data[i+3]>128,
  ocean:data[i+3]>128&&(data[i]!==tideLand[0]||data[i+1]!==tideLand[1]||data[i+2]!==tideLand[2])};
}

function projectedSamples(camera,canvas,context){
 const ratio=Math.min(1,680/Math.max(camera.width,camera.height));
 canvas.width=Math.max(1,Math.round(camera.width*ratio));
 canvas.height=Math.max(1,Math.round(camera.height*ratio));
 const {width,height}=canvas,num=width*height;
 const longitude=new Float32Array(num),latitude=new Float32Array(num);
 const valid=new Uint8Array(num);
 const horizontal=camera.width/width,vertical=camera.height/height;
 const {right,up,center,radius,projection}=camera;
 const shift=Math.sin(camera.latitude*radians);
 let i=0;
 for(let y=0;y<height;y++){
  const dy=camera.height/2-(y+.5)*vertical;
  for(let x=0;x<width;x++,i++){
   const dx=(x+.5)*horizontal-camera.width/2;
   if(projection==='flat'){
    const fx=dx/camera.flatWidth,fy=dy/camera.flatHeight+shift;
    if(Math.abs(fx)>1||Math.abs(fy)>1)continue;
    longitude[i]=((camera.longitude+180*fx+540)%360)-180;
    latitude[i]=Math.asin(fy)/radians;
   }else{
    const sx=dx/radius,sy=dy/radius,z2=1-sx*sx-sy*sy;
    if(z2<=0)continue;
    const z=Math.sqrt(z2);
    const vx=right[0]*sx+up[0]*sy+center[0]*z;
    const vy=right[1]*sx+up[1]*sy+center[1]*z;
    const vz=right[2]*sx+up[2]*sy+center[2]*z;
    longitude[i]=Math.atan2(vy,vx)/radians;
    latitude[i]=Math.atan2(vz,Math.hypot(vx,vy))/radians;
   }
   valid[i]=1;
  }
 }
 return {longitude,latitude,valid,image:context.createImageData(width,height)};
}

function fillNativeImage(samples,type,frame,mask){
 const {longitude,latitude,valid,image}=samples;
 const data=image.data,point={longitude:0,latitude:0};
 for(let i=0,j=0;i<valid.length;i++,j+=4){
  if(!valid[i])continue;
  point.longitude=longitude[i];point.latitude=latitude[i];
  if(type==='tide'){
   const cell=tideCell(frame.raster,point);
   const source=frame.raster.data;
   if(cell.valid){
    data[j]=source[cell.index];data[j+1]=source[cell.index+1];data[j+2]=source[cell.index+2];
   }else data.set(noDataColor,j);
   if(!cell.ocean)mask.data[j+3]=255;
  }else{
   const index=iceCell(frame.grid,point);
   const land=frame.land.getFloat32(index,true);
   const open=frame.ocean.getFloat32(index,true);
   const ice=frame.ice.getFloat32(index,true);
   const total=land+open+ice||1;
   for(let channel=0;channel<3;channel++){
    data[j+channel]=(land*landColor[channel]+open*oceanColor[channel]+ice*iceColor[channel])/total;
   }
  }
  data[j+3]=255;
 }
}

function ekmanArrows(frame,eastStress,northStress){
 const {grid,ocean}=frame;
 const arrows=[];
 for(let y=1;y<grid.height;y+=3){
  const latitude=grid.latitude[y];
  if(Math.abs(latitude)<10||Math.abs(latitude)>80)continue;
  const hemisphere=Math.sign(latitude);
  for(let x=1;x<grid.width;x+=3){
   const index=(y*grid.width+x)*4;
   if(ocean.getFloat32(index,true)<.8)continue;
   // The direction of depth-integrated Ekman transport is (τ_N, −τ_E) / f.
   const east=hemisphere*northStress.getFloat32(index,true);
   const north=-hemisphere*eastStress.getFloat32(index,true);
   if(Math.hypot(east,north)<1e-6)continue;
   const longitude=grid.longitude[x];
   const bearing=Math.atan2(east,north);
   const φ=latitude*radians;
   const arc=7*radians;
   const path=[.25,.5,.75,1].map(fraction=>{
    const s=arc*fraction;
    const target=Math.asin(Math.sin(φ)*Math.cos(s)+Math.cos(φ)*Math.sin(s)*Math.cos(bearing));
    return {latitude:target/radians,longitude:longitude+Math.atan2(Math.sin(bearing)*Math.sin(s)*Math.cos(φ),
     Math.cos(s)-Math.sin(φ)*Math.sin(target))/radians};
   });
   if(path.some(point=>ocean.getFloat32(iceCell(grid,point),true)<.8))continue;
   const mid=path[1],end=path[3];
   const northOffset=end.latitude-latitude;
   arrows.push([longitude,latitude,end.longitude-longitude,2*(mid.latitude-latitude)-northOffset,northOffset]);
  }
 }
 return arrows;
}

function paintScenarioLine(ctx,camera,longitude,latitude,length,bend,northOffset=0){
 const from=projectPoint(longitude,latitude,camera);
 const mid=projectPoint(longitude+length/2,latitude+northOffset/2+bend,camera);
 const end=projectPoint(longitude+length,latitude+northOffset,camera);
 const width=Math.hypot(end.x-from.x,end.y-from.y);
 if(!from.visible||!mid.visible||!end.visible||width<6||width>camera.width*.32)return null;
 ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.quadraticCurveTo(mid.x,mid.y,end.x,end.y);ctx.stroke();
 const angle=Math.atan2(end.y-mid.y,end.x-mid.x);
 ctx.setLineDash([]);
 ctx.beginPath();
 ctx.moveTo(end.x-4.6*Math.cos(angle-.55),end.y-4.6*Math.sin(angle-.55));ctx.lineTo(end.x,end.y);
 ctx.lineTo(end.x-4.6*Math.cos(angle+.55),end.y-4.6*Math.sin(angle+.55));ctx.stroke();
 ctx.setLineDash([4,3]);
 return {x:(from.x+2*mid.x+end.x)/4,y:(from.y+2*mid.y+end.y)/4};
}

export function mountNeoproterozoicOceans(host,badge,{requestDraw,popup,language='en'}){
 const title=node('strong');
 const controls=node('div');controls.className='neoproterozoic-controls';
 const chosen=node('select'),current=node('input'),iceScenario=node('select');
 chosen.id='neoproterozoic-published';current.id='neoproterozoic-current';iceScenario.id='neoproterozoic-ice-scenario';
 current.type='checkbox';
 const modelCaption=node('span'),currentCaption=node('span'),scenarioCaption=node('span');
 const labelled=(caption,input)=>{
  const label=node('label');
  caption.id=input.id+'-label';
  input.setAttribute('aria-labelledby',caption.id);
  label.append(caption,input);
  return label;
 };
 const currentLabel=labelled(currentCaption,current);
 currentLabel.className='check';
 currentLabel.prepend(current);
 controls.append(labelled(modelCaption,chosen),currentLabel,labelled(scenarioCaption,iceScenario));
 const result=node('p');result.className='fine neoproterozoic-status';
 const legend=node('div');legend.className='neoproterozoic-legend';
 host.append(title,controls,result,legend);
 const landCanvas=decodingCanvas(),nativeCanvas=decodingCanvas(),wetMask=decodingCanvas();
 const nativeCache=new Map();
 let cesmPromise,view,cameraForHit,visibleNative,scenarioActive,hits=[],sampleKey,renderKey,samples,lastStatus;
 let canMask=false,iceTint,iceTintKey;
 const vocab=()=>earlyOceanCopy[language]??earlyOceanCopy.en;
 const t=key=>language==='el'?polytonicGreek(vocab()[key]):vocab()[key];
 const num=(value,opts)=>new Intl.NumberFormat(language,opts).format(value);
 const localizeControl=(input,keys)=>{
  const selection=input.value;
  input.replaceChildren(...keys.map(key=>new Option(t(key),key)));
  if(keys.includes(selection))input.value=selection;
 };
 function localize(){
  title.textContent=t('title');modelCaption.textContent=t('published');
  currentCaption.textContent=t('current');scenarioCaption.textContent=t('scenarioIce');
  localizeControl(chosen,['auto','tide','ice','off']);
  localizeControl(iceScenario,['noIce','hard','belt']);
  lastStatus=undefined;
 }
 for(const control of [chosen,current,iceScenario]){
  control.addEventListener('change',()=>{
   popup.close('neoproterozoic');
   requestDraw();
  });
 }
 localize();

 function cesm(){
  cesmPromise??=fetch(new URL('./data/paleomap/ediacaran-cesm-sea-ice.json',import.meta.url)).then(response=>{
   if(!response.ok)throw Error('CESM source unavailable');
   return response.json();
  });
  return cesmPromise;
 }
 function loading(type,age){
  const key=type+age;
  if(!nativeCache.has(key)){
   const pending={};
   nativeCache.set(key,pending);
   const load=type==='tide'?
    imageAt(new URL('./data/paleomap/precambrian-tides/'+age+'ma.png',import.meta.url)).then(raster=>({age,raster})):
    cesm().then(({grid,frames})=>{
     const raw=frames.find(item=>item.age===age);
     if(!raw)throw Error('CESM source age unavailable');
     const size=grid.width*grid.height;
     const frame={age,grid,ice:fractions(raw.ice,size),land:fractions(raw.land,size),ocean:fractions(raw.ocean,size)};
     frame.ekman=ekmanArrows(frame,fractions(raw.stressEast,size),fractions(raw.stressNorth,size));
     return frame;
    });
   load.then(value=>{pending.frame=value;}).catch(()=>{pending.failed=true;}).finally(requestDraw);
  }
  return nativeCache.get(key);
 }
 function nativeSource(type){
  return type==='tide'?{paper:tideStudy,data:tideFigure,name:'tideName',details:'tideInfo',format:'derived',assetTitle:'figure'}:
   {paper:iceStudy,data:iceArchive,name:'iceName',details:'iceInfo',format:'raw',assetTitle:'grid'};
 }
 function scenarioSource(key){
  if(key!=='current')return {paper:tideStudy,name:iceScenario.value,details:'iceScenarioInfo'};
  if(scenarioActive.ekman)return {paper:iceStudy,data:iceArchive,method:ekmanStudy,assetTitle:'grid',name:'ekman',details:'ekmanInfo'};
  if(scenarioActive.wind)return {paper:deglacialStudy,name:'wind',details:'windInfo'};
  return {paper:snowStudy,name:'snow',details:'snowInfo'};
 }
 function describe(source,frame,point){
  const content=node('div');
  if(frame){
   content.append(node('p',t('frameAge')+' · '+num(frame.age)+' Ma · '+t(source.format)));
  }
  content.append(node('p',t(source.details)));
  if(frame)content.append(node('p',t('unclear')));
  if(point&&frame){
   if(frame.grid){
    const i=iceCell(frame.grid,point);
    const ocean=frame.ocean.getFloat32(i,true),ice=frame.ice.getFloat32(i,true);
    const reading=ocean+ice<.01?t('unknownCell'):
     t('iceUnits')+' · '+num(ice,{style:'percent',maximumFractionDigits:1});
    content.append(node('p',reading));
   }else if(!tideCell(frame.raster,point).ocean){
    content.append(node('p',t('unknownCell')));
   }
  }
  content.append(citation(t('source'),source.paper));
  if(source.data)content.append(' · ',citation(t(source.assetTitle),source.data));
  if(frame)content.append(' · ',citation('CC BY 4.0',ccBy));
  if(source.method)content.append(' · ',citation(t('method'),source.method));
  return content;
 }
 function show(key,point,options){
  const native=key==='native'&&visibleNative;
  const source=native?nativeSource(native.type):scenarioSource(key);
  popup.present('neoproterozoic',t(source.name),describe(source,native?.frame,point),options);
 }
 badge.addEventListener('click',()=>{
  if(visibleNative)show('native',null,{from:badge});
  else if(scenarioActive?.current)show('current',null,{from:badge});
  else if(scenarioActive?.ice)show('ice',null,{from:badge});
 });

 function status(type,frame,targetAge,failed){
  const {age}=view;
  const availability=[type,frame?.age,targetAge,failed,scenarioActive.current,scenarioActive.ice,scenarioActive.wind,scenarioActive.ekman,
   chosen.value,current.disabled,iceScenario.disabled,language,frame?.age===age].join('|');
  if(lastStatus===availability)return;
  if(lastStatus!==undefined)popup.close('neoproterozoic');
  lastStatus=availability;
  legend.replaceChildren();
  if(frame){
   const source=nativeSource(type);
   const scale=node('span');scale.className='neoproterozoic-ramp '+type;scale.setAttribute('aria-hidden','true');
   const text=type==='tide'?'0–1.5 m · M₂':'0–100% · '+t('iceUnits');
   const line=node('div');line.append(scale,node('span',text),' · ',citation(t('source'),source.paper));
   if(type==='tide'){
    const overflow=node('span');overflow.className='neoproterozoic-swatch overflow';overflow.setAttribute('aria-hidden','true');
    const swatch=node('span');swatch.className='neoproterozoic-swatch';swatch.setAttribute('aria-hidden','true');
    line.append(' · ',overflow,'>1.5 m',' · ',swatch,t('noCoverage'));
   }
   legend.append(line);
  }
  for(const key of ['current','ice']){
   if(scenarioActive[key]){
    const source=scenarioSource(key);
    const line=node('div');
    line.className='neoproterozoic-scenario-key '+key;
    const detail=node('button',t(source.name));detail.type='button';
    detail.addEventListener('click',()=>show(key,null,{from:detail}));
    line.append(detail,' · ',citation(t('source'),source.paper));
    legend.append(line);
   }
  }
  const nativeText=frame?[t('frameAge')+' '+num(frame.age)+' Ma',t(nativeSource(type).format),
   frame.age!==targetAge?(failed?t('missing'):t('loading')):frame.age===age?'':t('closest'),t('unclear')].filter(Boolean).join(' · '):
   type?(failed?t('missing'):t('loading')):chosen.value!=='off'?t('noData'):'';
  result.textContent=[nativeText,scenarioActive.current||scenarioActive.ice?t('schematic'):'',
   current.checked&&current.disabled?t('noCurrent'):'',
   iceScenario.value!=='noIce'&&iceScenario.disabled?t('noScenarioIce'):''].filter(Boolean).join(' · ');
  badge.hidden=!frame&&!scenarioActive.current&&!scenarioActive.ice;
  if(!badge.hidden){
   badge.textContent=frame?t(nativeSource(type).name)+' · '+num(frame.age)+' Ma'+
    (scenarioActive.current||scenarioActive.ice?' · '+t('schematic'):''):t('schematic');
  }
 }

 function cameraSamples(camera){
  const key=[camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  if(key!==sampleKey||!samples){
   sampleKey=key;renderKey=undefined;iceTintKey=undefined;
   samples=projectedSamples(camera,nativeCanvas.canvas,nativeCanvas.context);
  }
  return samples;
 }
 function paintNative(ctx,camera,type,frame){
  cameraSamples(camera);
  const layerKey=type+frame.age;
  if(layerKey!==renderKey){
   const {width,height}=samples.image;
   wetMask.canvas.width=width;wetMask.canvas.height=height;
   const mask=wetMask.context.createImageData(width,height);
   fillNativeImage(samples,type,frame,mask);
   if(type==='tide')wetMask.context.putImageData(mask,0,0);
   nativeCanvas.context.putImageData(samples.image,0,0);
   renderKey=layerKey;
  }
  ctx.drawImage(nativeCanvas.canvas,0,0,camera.width,camera.height);
 }

 function paintScenario(ctx,camera,state,native){
  const {canvas,context}=landCanvas;
  const {width,height}=cameraSamples(camera).image;
  if(canvas.width!==width||canvas.height!==height)Object.assign(canvas,{width,height});
  context.setTransform(width/camera.width,0,0,height/camera.height,0,0);
  context.clearRect(0,0,camera.width,camera.height);
  const iceMode=iceScenario.value;
  if(scenarioActive.ice){
   if(iceTintKey!==iceMode){
    iceTint=context.createImageData(width,height);
    const {valid,latitude}=samples;
    for(let i=0;i<valid.length;i++){
     if(valid[i]&&(iceMode==='hard'||Math.abs(latitude[i])>=10)){
      iceTint.data.set([153,218,239,123],i*4);
     }
    }
    iceTintKey=iceMode;
   }
   context.putImageData(iceTint,0,0);
  }
  if(scenarioActive.current){
   context.strokeStyle='#ffd899';context.lineWidth=1.6;context.lineCap='round';context.setLineDash([4,3]);
   if(scenarioActive.ekman){
    for(const arrow of native.frame.ekman){
     const hit=paintScenarioLine(context,camera,...arrow);
     if(hit)hits.push(hit);
    }
   }else{
    const rows=scenarioActive.wind?[[64,19],[72,23]]:[[-3.4,8],[-1.5,8],[1.5,-8],[3.4,-8]];
    const spacing=scenarioActive.wind?31:17;
    for(const [lat,length] of rows){
     for(let lon=-172;lon<180;lon+=spacing){
      const hit=paintScenarioLine(context,camera,lon,lat,length,.45);
      if(hit)hits.push(hit);
     }
    }
   }
   context.setLineDash([]);
  }
  if(native?.type==='tide'){
   context.globalCompositeOperation='destination-out';
   context.drawImage(wetMask.canvas,0,0,camera.width,camera.height);
   context.globalCompositeOperation='source-over';
  }else if(!native&&state.precambrian){
   maskPrecambrianLand(context,camera,state.precambrian);
  }
  if(scenarioActive.current){
   const {data}=context.getImageData(0,0,canvas.width,canvas.height);
   hits=hits.filter(({x,y})=>{
    const j=Math.floor(y*canvas.height/camera.height)*canvas.width+Math.floor(x*canvas.width/camera.width);
    return j>=0&&j*4+3<data.length&&data[j*4+3]>0;
   });
  }
  ctx.drawImage(canvas,0,0,camera.width,camera.height);
  canMask=true;
 }

 function paint(ctx,camera,state){
  const previous=visibleNative;
  view=state;cameraForHit=camera;hits=[];canMask=false;visibleNative=null;
  const {age,mode}=state;
  host.hidden=mode!=='paleo'||age<=540||age>690;
  if(host.hidden){
   badge.hidden=true;lastStatus=undefined;popup.close('neoproterozoic');
   return false;
  }
  const tideAvailable=age>=600&&age<=690;
  const iceAvailable=age>=560&&age<=580;
  const available=tideAvailable?'tide':iceAvailable?'ice':'';
  const type=chosen.value==='auto'||chosen.value===available?available:'';
  const ages=type==='tide'?tideAges:iceAges;
  const targetAge=type?nearest(ages,age):null;
  const pending=type?loading(type,targetAge):null;
  const frame=pending?.frame??(type&&previous?.type===type?previous.frame:null);
  if(pending?.frame){
   const index=ages.indexOf(targetAge);
   for(const adjacent of [ages[index-1],ages[index+1]])if(adjacent!==undefined)loading(type,adjacent);
  }
  const glaciation=age>=660&&age<=690||age>=635&&age<=650;
  const wind=age>=632.5&&age<635;
  const ekman=type==='ice'&&Boolean(frame?.ekman?.length);
  current.disabled=!glaciation&&!wind&&!ekman;
  iceScenario.disabled=!glaciation;
  scenarioActive={current:current.checked&&!current.disabled,ice:iceScenario.value!=='noIce'&&!iceScenario.disabled,wind,ekman};
  if(frame){
   visibleNative={type,frame};
   paintNative(ctx,camera,type,frame);
  }
  if((scenarioActive.current||scenarioActive.ice)&&(frame||state.precambrian)){
   paintScenario(ctx,camera,state,visibleNative);
  }
  status(type,frame,targetAge,pending?.failed);
  return Boolean(frame);
 }
 function activate(at){
  if(host.hidden)return false;
  const hit=hits.some(point=>Math.hypot(at.x-point.x,at.y-point.y)<9);
  const point=locatePoint(at.x,at.y,cameraForHit);
  if(!point)return false;
  if(hit)show('current',point,{at});
  else if(visibleNative)show('native',point,{at});
  else if(scenarioActive.ice&&canMask){
   const {canvas,context}=landCanvas;
   const x=clamp(Math.floor(at.x*canvas.width/cameraForHit.width),0,canvas.width-1);
   const y=clamp(Math.floor(at.y*canvas.height/cameraForHit.height),0,canvas.height-1);
   if(context.getImageData(x,y,1,1).data[3]===0)return false;
   show('ice',point,{at});
  }else return false;
  return true;
 }
 return {
  paint,activate,isNative:()=>Boolean(visibleNative),
  coordinateLabel:()=>t('modelCoordinates'),
  frameLabel:()=>visibleNative?t(nativeSource(visibleNative.type).name)+' · '+num(visibleNative.frame.age)+' Ma':'',
  showPlates(){chosen.value='off';requestDraw();},
  setLanguage(value){language=value;localize();requestDraw();},
 };
}
