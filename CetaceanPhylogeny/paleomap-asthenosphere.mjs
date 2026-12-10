import {locatePoint} from './paleomap-renderer.mjs';

export const igneousData=new URL('./data/paleomap/igneous/',import.meta.url);
export const lithoCitation='https://doi.org/10.17611/DP/emc.2020.litho102nc.1';
const fields={
 depth:{offset:0,domain:[10,55,120,220,320],colors:[[249,127,77],[253,190,105],[109,211,183],[65,143,209],[72,70,153]],unit:'km'},
 speed:{offset:1,domain:[3.57,3.85,4.1,4.35,4.7],colors:[[251,117,112],[249,181,91],[129,211,193],[83,156,218],[82,74,156]],unit:'km/s'},
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
let pending;
export async function fetchIgneous(name){
 const response=await fetch(new URL(name,igneousData));
 if(!response.ok)throw Error(name+' · HTTP '+response.status);
 return name.endsWith('.gz')
   ?new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
   :response;
}
export function loadAsthenosphere(){
 pending??=Promise.all([
  fetchIgneous('litho10.json').then(response=>response.json()),
  fetchIgneous('litho10.f32.gz').then(response=>response.arrayBuffer()),
 ]).then(([metadata,bytes])=>{
  const {width,height,latitudes}=metadata.grid;
  const values=new Float32Array(bytes);
  if(values.length!==width*height*2||latitudes.length!==height)throw Error('LITHO1.0 model size');
  return {metadata,values};
 }).catch(error=>{pending=null;throw error;});
 return pending;
}

export function sampleAsthenosphere(model,{longitude,latitude},field='depth'){
 const {width,height,latitudes,longitudeStart,longitudeStep}=model.metadata.grid;
 const rowLatitude=clamp(latitude,latitudes[0],latitudes.at(-1));
 let low=0,high=height-1;
 while(high-low>1){
  const middle=(low+high)>>1;
  if(latitudes[middle]<=rowLatitude)low=middle;
  else high=middle;
 }
 const x=((longitude-longitudeStart)/longitudeStep%width+width)%width;
 const col=Math.floor(x),next=(col+1)%width,dx=x-col;
 const dy=(rowLatitude-latitudes[low])/(latitudes[high]-latitudes[low]);
 const offset=fields[field].offset*width*height;
 const read=(i,j)=>model.values[offset+j*width+i];
 return mix(mix(read(col,low),read(next,low),dx),mix(read(col,high),read(next,high),dx),dy);
}

function color(value,{domain,colors}){
 const limit=domain.length-1;
 const i=Math.min(limit-1,Math.max(0,domain.findLastIndex(k=>k<=value)));
 const weight=clamp((value-domain[i])/(domain[i+1]-domain[i]),0,1);
 return colors[i].map((from,j)=>mix(from,colors[i+1][j],weight));
}

export function asthenosphereLegend(field){
 return {values:fields[field].domain,unit:fields[field].unit,
  gradient:'linear-gradient(90deg,'+fields[field].colors.map(c=>'rgb('+c.join(',')+')').join(',')+')'};
}

export function makeAsthenospherePainter(){
 let image,context,key;
 return (ctx,camera,model,field)=>{
  if(!model||!fields[field])return;
  const signature=[field,camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection].join(':');
  if(signature!==key){
   key=signature;
   image??=document.createElement('canvas');
   context??=image.getContext('2d');
   const scale=Math.min(.85,390/camera.width,300/camera.height);
   image.width=Math.max(1,Math.round(camera.width*scale));
   image.height=Math.max(1,Math.round(camera.height*scale));
   const pixels=context.createImageData(image.width,image.height);
   const base={...camera,reliefScale:0,reliefAt:null};
   for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
    const point=locatePoint((x+.5)/scale,(y+.5)/scale,base);
    if(!point)continue;
    const value=sampleAsthenosphere(model,point,field),offset=(y*image.width+x)*4;
    pixels.data.set([...color(value,fields[field]),166],offset);
   }
   context.putImageData(pixels,0,0);
  }
  ctx.drawImage(image,0,0,camera.width,camera.height);
 };
}
