import {locatePoint,projectPoint} from './paleomap-renderer.mjs';

const radians=Math.PI/180;
const stepMs=1000/30;
const noRelief=Object.freeze({reliefAt:null,reliefScale:0});

// Follow the tangent vector through a great-circle step. Keeping the sphere
// itself as the integration surface avoids a longitude singularity at the poles.
function positionAfter({longitude,latitude},east,north,distance){
 const λ=longitude*radians,φ=latitude*radians;
 const sinλ=Math.sin(λ),cosλ=Math.cos(λ),sinφ=Math.sin(φ),cosφ=Math.cos(φ);
 const u=Math.cos(distance),v=Math.sin(distance)/Math.hypot(east,north);
 const x=u*cosφ*cosλ+v*(-east*sinλ-north*sinφ*cosλ);
 const y=u*cosφ*sinλ+v*(east*cosλ-north*sinφ*sinλ);
 const z=u*sinφ+v*north*cosφ;
 return {longitude:Math.atan2(y,x)/radians,latitude:Math.atan2(z,Math.hypot(x,y))/radians};
}

function seededRandom(key){
 let seed=2166136261;
 for(const char of String(key))seed=Math.imul(seed^char.charCodeAt(0),16777619);
 return ()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
 };
}

/**
 * Render surface flow on a transparent overlay. A field has a stable key and
 * sample(lon,lat) returns [east,north], or null outside its supported domain.
 * speedScale converts field units to degrees per visual second. These particles
 * are a display of the field, not elapsed physical trajectories through deep time.
 */
export function createSphericalCurrents(canvas){
 const ctx=canvas.getContext('2d');
 const motionPreference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let camera,field,viewKey,fieldKey,particles=[],heads=[],random,drawnAt=0,frame=0;
 let receivedVisibility=true;

 const vector=point=>{
  const components=field.sample(point.longitude,point.latitude);
  return components?.every(Number.isFinite)&&Math.hypot(...components)>1e-8?components:null;
 };
 const wet=point=>field.wet?field.wet(point.longitude,point.latitude):Boolean(vector(point));

 function spawn(attempts=1){
  for(let i=0;i<attempts;i++){
   const point=field.seed?.(camera,random)??locatePoint(random()*camera.width,random()*camera.height,camera);
   if(!point||!wet(point)||!vector(point))continue;
   if(projectPoint(point.longitude,point.latitude,camera).visible){
    return {point,life:1.5+random()*4};
   }
  }
  return null;
 }

 function render(dt,replace=false){
  const {width,height,zoom}=camera;
  const sx=canvas.width/width,sy=canvas.height/height;
  ctx.setTransform(sx,0,0,sy,0,0);
  if(replace)ctx.clearRect(0,0,width,height);
  else{
   ctx.globalCompositeOperation='destination-out';
   ctx.fillStyle='rgba(0,0,0,'+(1-Math.exp(-dt/.28))+')';
   ctx.fillRect(0,0,width,height);
   ctx.globalCompositeOperation='source-over';
  }
  ctx.strokeStyle='rgba('+(field.colour??[114,239,243]).join(',')+',.87)';
  ctx.lineWidth=1.55;
  ctx.lineCap='round';
  ctx.beginPath();
  heads=[];
  const maxSegment=Math.max(16,Math.min(width,height)*.15);
  const speedScale=field.speedScale??18;
  const zoomScale=Math.max(1,Math.pow(zoom,.84));
  for(let i=0;i<particles.length;i++){
   let particle=particles[i];
   if(!particle||particle.life<=0)particle=particles[i]=spawn(replace?8:1);
   if(!particle)continue;
   const {point}=particle;
   const start=projectPoint(point.longitude,point.latitude,camera);
   const motion=vector(point);
   if(!start.visible||!motion){particles[i]=null;continue;}
   const [east,north]=motion;
   const degrees=Math.min(Math.hypot(east,north)*speedScale,field.maxAngularSpeed??20);
   const distance=degrees*dt*radians/zoomScale;
   const mid=positionAfter(point,east,north,distance/2);
   const end=positionAfter(point,east,north,distance);
   const finish=projectPoint(end.longitude,end.latitude,camera);
   if(!finish.visible||!wet(mid)||!wet(end)||Math.hypot(start.x-finish.x,start.y-finish.y)>maxSegment){
    particles[i]=null;
    continue;
   }
   ctx.moveTo(start.x,start.y);
   ctx.lineTo(finish.x,finish.y);
   heads.push({x:finish.x,y:finish.y,point:end,motion});
   if(!replace||isAnimated()){
    particle.point=end;
    particle.life-=dt;
   }
  }
  ctx.stroke();
  if(field.clip){
   ctx.save();
   field.clip(ctx,camera);
   ctx.restore();
  }
 }

 const isAnimated=()=>Boolean(field)&&field.animate!==false&&!(field.reducedMotion??motionPreference?.matches);

 function schedule(){
  if(!frame&&ctx&&field&&isAnimated()&&receivedVisibility)frame=requestAnimationFrame(next);
 }

 function next(now){
  frame=0;
  if(!field||!isAnimated()||!receivedVisibility)return;
  if(!drawnAt||now-drawnAt>=stepMs-2){
   const dt=drawnAt?Math.min((now-drawnAt)/1000,.06):stepMs/1000;
   drawnAt=now;
   render(dt);
  }
  schedule();
 }

 function clear(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;drawnAt=0;viewKey=undefined;fieldKey=undefined;
  camera=null;field=null;particles=[];heads=[];
  canvas.hidden=true;
  if(ctx){
   ctx.setTransform(1,0,0,1,0,0);
   ctx.clearRect(0,0,canvas.width,canvas.height);
  }
 }

 function update(view,source){
  if(!ctx||!view?.width||!view.height||!source?.sample){
   if(field)clear();
   return;
  }
  const newField=fieldKey!==source.key||!field;
  const nextView=[view.width,view.height,view.projection,view.longitude,view.latitude,view.zoom].join('|');
  const changedView=viewKey!==nextView;
  const wasAnimated=isAnimated();
  field=source;fieldKey=source.key;
  if(changedView){
   camera={...view,...noRelief};
   viewKey=nextView;
   const pixelRatio=Math.min(globalThis.devicePixelRatio||1,1.5,1440/Math.max(view.width,view.height));
   const w=Math.max(1,Math.round(view.width*pixelRatio)),h=Math.max(1,Math.round(view.height*pixelRatio));
   if(canvas.width!==w||canvas.height!==h)Object.assign(canvas,{width:w,height:h});
  }
  if(newField||changedView){
   const count=Math.min(560,Math.max(160,Math.round(view.width*view.height/1550)));
   if(newField){
    random=seededRandom(fieldKey);
    particles=Array(count).fill(null);
   }else{
    particles=Array.from({length:count},(_,i)=>{
     const particle=particles[i];
     return particle&&projectPoint(particle.point.longitude,particle.point.latitude,camera).visible?particle:null;
    });
   }
   drawnAt=0;
  }
  canvas.hidden=false;
  if(newField||changedView||wasAnimated!==isAnimated())render(isAnimated()?stepMs/1000:.22,true);
  schedule();
 }

 function pick(x,y){
  let closest,distance=9;
  for(const head of heads){
   const d=Math.hypot(head.x-x,head.y-y);
   if(d>=distance)continue;
   if(field.clip){
    const px=Math.min(canvas.width-1,Math.max(0,Math.floor(head.x*canvas.width/camera.width)));
    const py=Math.min(canvas.height-1,Math.max(0,Math.floor(head.y*canvas.height/camera.height)));
    if(ctx.getImageData(px,py,1,1).data[3]===0)continue;
   }
   closest=head;distance=d;
  }
  if(!closest)return null;
  const motion=vector(closest.point)??closest.motion;
  return {...closest.point,east:motion[0],north:motion[1],motion};
 }

 const observer=globalThis.IntersectionObserver&&new IntersectionObserver(([entry])=>{
  receivedVisibility=entry.isIntersecting;
  if(receivedVisibility){drawnAt=0;schedule();}
 });
 observer?.observe(canvas.parentElement??canvas);
 const onMotionPreference=()=>{
  if(field){render(isAnimated()?stepMs/1000:.22,true);schedule();}
 };
 motionPreference?.addEventListener('change',onMotionPreference);
 canvas.hidden=true;
 return {update,clear,pick,destroy(){observer?.disconnect();motionPreference?.removeEventListener('change',onMotionPreference);clear();}};
}
