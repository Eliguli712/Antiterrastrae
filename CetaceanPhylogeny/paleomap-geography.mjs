import {locatePoint,mapCamera,projectPoint,wrapLongitude} from './paleomap-renderer.mjs';
import {detailGraticule, mapProjectionZoom, moveDetail, paintDetailGraticule, readDetail} from './paleomap-coordinate-detail.mjs';

const radians=Math.PI/180;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
export const maximumMapZoom=mapProjectionZoom;

export function readMapView(params) {
 const value=(name,defaultValue)=>params.has(name)&&Number.isFinite(Number(params.get(name)))?Number(params.get(name)):defaultValue;
 const view={
  longitude:wrapLongitude(value('lon',0)),
  latitude:clamp(value('lat',0),-90,90),
  zoom:clamp(value('zoom',1),1,maximumMapZoom),
 };
 return {...view,detail:readDetail(params,view)};
}

export function writeMapView(params,view) {
 for(const [name,value,initial] of [['lon',view.longitude,0],['lat',view.latitude,0],['zoom',view.zoom,1]]){
  if(value===initial)params.delete(name);
  else params.set(name,String(value));
 }
 for(const [name,value] of [['detail',view.detail?.level],['exactLon',view.detail?.coordinates[0]],['exactLat',view.detail?.coordinates[1]]]){
  if(value==null)params.delete(name);
  else params.set(name,String(value));
 }
}

/** Keep the geographic point at `from` below `to` while panning or zooming. */
export function moveMapView(view,width,height,from,to,factor) {
 const level=Math.max(0,Math.log2(view.zoom)+(view.detail?.level??0)+Math.log2(factor));
 const zoom=clamp(view.zoom*factor,1,maximumMapZoom);
 const camera=mapCamera(width,height,view);
 const point=locatePoint(from.x,from.y,camera);
 const detail=moveDetail(view,camera,point??view,from,to,maximumMapZoom,level-Math.log2(maximumMapZoom));
 if(detail)return {longitude:Number(detail.coordinates[0]),latitude:Number(detail.coordinates[1]),zoom:maximumMapZoom,detail};
 const ordinaryZoom=view.detail?2**level:zoom;
 if(!point)return {longitude:view.longitude,latitude:view.latitude,zoom:ordinaryZoom,detail:null};
 const resized=mapCamera(width,height,{...view,zoom:ordinaryZoom});
 const dx=to.x-width/2,dy=height/2-to.y;
 if(view.projection==='flat') {
  const southNorth=Math.sin(point.latitude*radians)-dy/resized.flatHeight;
  return {longitude:wrapLongitude(point.longitude-180*dx/resized.flatWidth),
   latitude:Math.asin(clamp(southNorth,-1,1))/radians,zoom:ordinaryZoom,detail:null};
 }

 const x=dx/resized.radius,y=dy/resized.radius;
 if(x*x+y*y>=1)return {longitude:view.longitude,latitude:view.latitude,zoom:ordinaryZoom,detail:null};
 const z=Math.sqrt(1-x*x-y*y);
 const offset=Math.atan2(y,z);
 const main=Math.asin(clamp(Math.sin(point.latitude*radians)/Math.hypot(y,z),-1,1));
 const current=view.latitude*radians;
 const latitudes=[main-offset,Math.PI-main-offset,-Math.PI-main-offset]
  .filter(latitude=>Math.abs(latitude)<=Math.PI/2);
 const latitude=latitudes.reduce((best,item)=>Math.abs(item-current)<Math.abs(best-current)?item:best,
  latitudes[0]??clamp(main-offset,-Math.PI/2,Math.PI/2));
 const radial=z*Math.cos(latitude)-y*Math.sin(latitude);
 return {longitude:wrapLongitude(point.longitude-Math.atan2(x,radial)/radians),latitude:latitude/radians,zoom:ordinaryZoom,detail:null};
}

function roundStep(target) {
 const decimal=10**Math.floor(Math.log10(target));
 return ([1,2,5,10].find(step=>step*decimal>=target)??10)*decimal;
}

export function mapGraticule(camera) {
 if(camera.detail)return detailGraticule(camera);
 const {width,height,flatWidth,flatHeight,radius,latitude,longitude,projection}=camera;
 const sin=Math.sin(latitude*radians);
 const latitudeAt=value=>Math.asin(clamp(value,-1,1))/radians;
 const latitudeRadius=height/(2*radius*radians);
 const south=projection==='flat'?latitudeAt(sin-height/(2*flatHeight)):Math.max(-90,latitude-latitudeRadius*1.35);
 const north=projection==='flat'?latitudeAt(sin+height/(2*flatHeight)):Math.min(90,latitude+latitudeRadius*1.35);
 const polar=90-Math.max(Math.abs(south),Math.abs(north));
 const eastWest=projection==='flat'?90*width/flatWidth:width/(2*radius*radians*Math.max(.005,Math.sin(polar*radians)))*1.25;
 const halfSpan=Math.min(180,eastWest);
 const west=longitude-halfSpan,east=longitude+halfSpan;
 const lonStep=roundStep((east-west)/Math.max(4,Math.min(9,width/110)));
 const latStep=roundStep((north-south)/Math.max(4,Math.min(7,height/80)));
 return {south,north,west,east,lonStep,latStep};
}

export function paintGraticule(overlay,camera,grid) {
 if(camera.detail){paintDetailGraticule(overlay,camera,grid);return;}
 const {west,east,south,north,lonStep,latStep}=grid;
 function line(a,b,pointAt) {
  let previous=null;
  for(let index=0;index<=32;index++) {
   const point=pointAt(a+(b-a)*index/32);
   if(!point.front){previous=null;continue;}
   if(!previous||Math.abs(point.x-previous.x)>camera.width*.55)overlay.moveTo(point.x,point.y);
   else overlay.lineTo(point.x,point.y);
   previous=point;
  }
 }
 for(const divisions of [5,1]){
  overlay.beginPath();
  const dx=lonStep/divisions,dy=latStep/divisions;
  for(let index=Math.ceil(west/dx),last=Math.floor(east/dx);index<=last;index++) {
   line(south,north,latitude=>projectPoint(index*dx,latitude,camera));
  }
  for(let index=Math.ceil(south/dy),last=Math.floor(north/dy);index<=last;index++) {
   line(west,east,longitude=>projectPoint(longitude,index*dy,camera));
  }
  overlay.strokeStyle=divisions===1?'#a4c8d155':'#a4c8d11f';
  overlay.lineWidth=1;
  overlay.stroke();
 }
}

export function coordinateText(point,zoom) {
 if(point.detail){const [longitude,latitude]=point.detail.coordinates;return {longitude,latitude};}
 const decimals=clamp(Math.ceil(Math.log10(zoom))+4,6,11);
 const fixed=value=>Number(value.toFixed(decimals)).toString();
 return {longitude:fixed(point.longitude),latitude:fixed(point.latitude)};
}

export function arcgisHref(point,zoom) {
 const coordinates=point.detail?{longitude:Number(point.detail.coordinates[0]),latitude:Number(point.detail.coordinates[1])}:coordinateText(point,zoom);
 const url=new URL('https://www.arcgis.com/apps/mapviewer/index.html');
 url.searchParams.set('center',coordinates.longitude+','+coordinates.latitude);
 url.searchParams.set('level',String(clamp(Math.round(Math.log2(zoom)+1),1,23)));
 return url.href;
}
