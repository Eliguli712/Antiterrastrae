// A local, arbitrary-precision coordinate grid beneath the spherical projection's
// floating-point resolution. The base relief still comes from the published DEM.
const radians=Math.PI/180;
const logTwo=Math.log10(2);
export const mapProjectionZoom=2**38;
// A bounded URL keeps browser history portable. Interactive use spans >1,000 decades.
const maxDetail=3600;
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const placesFor=level=>18+Math.floor(level*logTwo);

function toUnits(value,places) {
 const decimal=String(value).match(/^(-?)(\d{1,3})(?:\.(\d{1,1200}))?$/);
 if(!decimal)return 0n;
 const [,,whole,fraction='']=decimal;
 const units=BigInt(whole+fraction.slice(0,places).padEnd(places,'0'));
 return decimal[1]? -units:units;
}

function toDecimal(units,places) {
 const digits=(units<0n?-units:units).toString().padStart(places+1,'0');
 const fraction=digits.slice(-places).replace(/0+$/,'');
 return (units<0n?'-':'')+digits.slice(0,-places)+(fraction?'.'+fraction:'');
}

function atUnits(units,places) {
 const scale=10n**BigInt(places),half=180n*scale,full=2n*half,polar=90n*scale;
 const longitude=((units[0]+half)%full+full)%full-half;
 const latitude=units[1]>polar?polar:units[1]<-polar?-polar:units[1];
 return [toDecimal(longitude,places),toDecimal(latitude,places)];
}

export function readDetail(params,view) {
 const level=Number(params.get('detail'));
 if(!(level>0&&level<=maxDetail)||view.zoom!==mapProjectionZoom)return null;
 const coordinates=[['exactLon',view.longitude],['exactLat',view.latitude]].map(([name,base])=>{
  const value=params.get(name);
  return value&&Number(value)===base?value:base.toFixed(18);
 });
 const places=placesFor(level);
 return {level,coordinates:atUnits(coordinates.map(value=>toUnits(value,places)),places)};
}

function coordinateScale(camera) {
 const cos=Math.max(1e-6,Math.cos(camera.latitude*radians));
 return camera.projection==='flat'
  ? [180/camera.flatWidth,1/(radians*camera.flatHeight*cos)]
  : [1/(radians*camera.radius*cos),1/(radians*camera.radius)];
}

function unitsPerPixel(camera,level,places) {
 const scale=10**(places-level*logTwo);
 return coordinateScale(camera).map(value=>Math.max(1,Math.round(value*scale)));
}

export function moveDetail(view,camera,point,from,to,zoom,level) {
 if(!(level>0))return null;
 level=Math.min(level,maxDetail);
 const oldLevel=view.detail?.level??0;
 const places=placesFor(level);
 const center=(view.detail?.coordinates??[point.longitude.toFixed(18),point.latitude.toFixed(18)])
  .map(value=>toUnits(value,places));
 const baseRatio=zoom/camera.zoom;
 const base={...camera,radius:camera.radius*baseRatio,flatWidth:camera.flatWidth*baseRatio,flatHeight:camera.flatHeight*baseRatio};
 const nextPixels=unitsPerPixel(base,level,places);
 const oldPixels=view.detail?unitsPerPixel(base,oldLevel,places):[0,0];
 // Resizing normally changes the exact precision by at most a few decimal places.
 // A very large one-step zoom is centered on the existing anchor.
 const usable=oldPixels.every(Number.isSafeInteger);
 const centerX=camera.width/2,centerY=camera.height/2;
 const offsets=[center[0]+BigInt(Math.round((usable?(from.x-centerX)*oldPixels[0]:0)-(to.x-centerX)*nextPixels[0])),
  center[1]+BigInt(Math.round((usable?(centerY-from.y)*oldPixels[1]:0)-(centerY-to.y)*nextPixels[1]))];
 return {level,coordinates:atUnits(offsets,places)};
}

export function detailPoint(camera,x,y) {
 const {detail}=camera;
 if(!detail)return null;
 const places=placesFor(detail.level);
 const [lonUnit,latUnit]=unitsPerPixel(camera,detail.level,places);
 const longitude=toUnits(detail.coordinates[0],places)+BigInt(Math.round((x-camera.width/2)*lonUnit));
 const latitude=toUnits(detail.coordinates[1],places)+BigInt(Math.round((camera.height/2-y)*latUnit));
 return {detail:{coordinates:atUnits([longitude,latitude],places)}};
}

function axis(center,unit,places,extent,flip=false) {
 const target=unit*Math.max(56,Math.min(120,extent/6));
 const decimal=10**Math.floor(Math.log10(target));
 const gap=BigInt(decimal*([1,2,5,10].find(n=>n*decimal>=target)??10));
 const coordinate=toUnits(center,places);
 const remainder=((coordinate%gap)+gap)%gap;
 const pixels=Number(gap)/unit;
 const start=extent/2+(flip?1:-1)*Number(remainder)/unit;
 const [mantissa,exponent]=Number(gap).toExponential().split('e');
 return {start,pixels,label:mantissa+'e−'+(places-Number(exponent))};
}

export function detailGraticule(camera) {
 const {level,coordinates}=camera.detail;
 const places=placesFor(level);
 const [lonUnit,latUnit]=unitsPerPixel(camera,level,places);
 const x=axis(coordinates[0],lonUnit,places,camera.width);
 const y=axis(coordinates[1],latUnit,places,camera.height,true);
 return {x,y,lonLabel:x.label,latLabel:y.label};
}

export function paintDetailGraticule(ctx,camera,{x,y}) {
 for(const divisions of [5,1]){
  ctx.beginPath();
  const xStep=x.pixels/divisions,yStep=y.pixels/divisions;
  for(let p=((x.start%xStep)+xStep)%xStep;p<camera.width;p+=xStep){ctx.moveTo(p,0);ctx.lineTo(p,camera.height);}
  for(let p=((y.start%yStep)+yStep)%yStep;p<camera.height;p+=yStep){ctx.moveTo(0,p);ctx.lineTo(camera.width,p);}
  ctx.strokeStyle=divisions===1?'#badee067':'#86acbb21';
  ctx.lineWidth=1;
  ctx.stroke();
 }
}
