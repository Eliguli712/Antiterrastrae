import {projectPoint} from './paleomap-renderer.mjs';

export const iceMarginRange={younger:.001,older:.025};

const asset=new URL('./data/paleomap/glacial-ice-margins.json.gz',import.meta.url);
const paintOrder=[
 ['max','#8aaec6',1,[4,4]],
 ['min','#b6c3f0',1,[2,3]],
 ['main','#d6f7ff',1.9,[]],
];

export function createGlacialIceOverlay({onChange}){
 let data,pending,failed=false;
 function load(){
  pending??=fetch(asset).then(async response=>{
   if(!response.ok||!response.body)throw Error('Ice-margin data unavailable');
   data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
   onChange();
   return true;
  }).catch(()=>{failed=true;onChange();return false;});
  return pending;
 }
 function frames(age){
  const ka=age*1000;
  if(!data||age<iceMarginRange.younger||age>iceMarginRange.older)return [];
  return data.sources.flatMap(source=>{
   if(ka<source.frames[0][0]||ka>source.frames.at(-1)[0])return [];
   const [ageKa,variants]=source.frames.reduce((best,frame)=>
    Math.abs(frame[0]-ka)<Math.abs(best[0]-ka)?frame:best);
   return [{source,ageKa,variants}];
  });
 }
 function info(age){
  return frames(age).map(({source,ageKa})=>({id:source.id,url:source.url,license:source.license,ageKa}));
 }
 function draw(ctx,camera,age){
  for(const {variants} of frames(age)){
   ctx.save();
   for(const [variant,color,width,dash] of paintOrder){
    ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);
    for(const line of variants[variant]??[]){
     let before;
     for(let i=0;i<line.length;i+=2){
      const point=projectPoint(line[i],line[i+1],camera);
      if(!point.visible){before=null;continue;}
      if(!before||Math.abs(point.x-before.x)>camera.width*.48)ctx.moveTo(point.x,point.y);
      else ctx.lineTo(point.x,point.y);
      before=point;
     }
    }
    ctx.stroke();
   }
   ctx.restore();
  }
 }
 return {draw,load,info,isReady:()=>Boolean(data),failed:()=>failed};
}
