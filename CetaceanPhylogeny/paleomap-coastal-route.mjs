import {wrapLongitude} from './paleomap-renderer.mjs';

const radians=Math.PI/180;
const earthRadiusKm=6371.0088;
const kmPerDegree=earthRadiusKm*radians;
const maxNodes=32000;
const maxReadings=1150000;
const directions=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
const unit=value=>Math.max(0,Math.min(1,value));
const numberInRange=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const validPoint=point=>point&&numberInRange(point.latitude,-90,90)&&Number.isFinite(point.longitude);

function riskSettings(options){
 const {tideLoss=0,clearance=5,probeKm=2,shoalDepth=40}=options;
 if(!numberInRange(tideLoss,0,100)||!numberInRange(clearance,0,1000)||
  !numberInRange(probeKm,.05,25)||!numberInRange(shoalDepth,.1,2000))return null;
 return {tideLoss,clearance,probeKm,shoalDepth};
}

function evaluateRisk(point,readDepth,{tideLoss,clearance,probeKm,shoalDepth},depth=readDepth(point)){
 const lowTideDepth=Number.isFinite(depth)?depth-tideLoss:null;
 const clearanceBuffer=lowTideDepth===null?null:lowTideDepth-clearance;
 const passable=lowTideDepth>0&&clearanceBuffer>=0;
 if(!passable)return {depth:Number.isFinite(depth)?depth:null,lowTideDepth,clearanceBuffer,passable,
  score:1,shallow:1,gentle:null,gradient:null,nearDry:1};
 const shallow=1-unit(clearanceBuffer/shoalDepth);
 if(clearanceBuffer>=2*shoalDepth)return {depth,lowTideDepth,clearanceBuffer,passable,
  score:0,shallow:0,gentle:0,gradient:null,nearDry:0};

 const lat=probeKm/kmPerDegree;
 const lon=lat/Math.max(.02,Math.cos(point.latitude*radians));
 const samples=[
  {longitude:wrapLongitude(point.longitude-lon),latitude:point.latitude},
  {longitude:wrapLongitude(point.longitude+lon),latitude:point.latitude},
  {longitude:point.longitude,latitude:Math.max(-90,point.latitude-lat)},
  {longitude:point.longitude,latitude:Math.min(90,point.latitude+lat)},
 ].map(readDepth);
 const limit=tideLoss+clearance;
 const nearDry=samples.filter(sample=>!Number.isFinite(sample)||sample<=tideLoss||sample<limit).length/4;
 const [west,east,south,north]=samples.map(sample=>Number.isFinite(sample)?sample:depth);
 const gradient=Math.hypot(east-west,north-south)/(2*probeKm);
 const gentle=1-unit(gradient/12);
 const steep=unit(gradient/70);
 const score=unit(shallow*(.48+.33*gentle+.19*steep)+.28*nearDry);
 return {depth,lowTideDepth,clearanceBuffer,passable,score,shallow,gentle,gradient,nearDry};
}

// Positive depth is water. Clearance is a user-defined depth, with no species-
// specific behavior, tide predictions, measured intertidal mask or chart error model.
export function nearshoreRisk(point,readDepth,options={}){
 const settings=riskSettings(options);
 if(!settings||!validPoint(point)||typeof readDepth!=='function')return null;
 return evaluateRisk({...point,longitude:wrapLongitude(point.longitude)},readDepth,settings);
}

function sphericalVector({longitude,latitude}){
 const lon=longitude*radians,lat=latitude*radians;
 return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
}

function distanceKm(a,b){
 const lat=(b.latitude-a.latitude)*radians;
 const lon=wrapLongitude(b.longitude-a.longitude)*radians;
 const chord=Math.sin(lat/2)**2+Math.cos(a.latitude*radians)*Math.cos(b.latitude*radians)*Math.sin(lon/2)**2;
 return 2*earthRadiusKm*Math.asin(Math.sqrt(unit(chord)));
}

function traceLink(start,end,startRisk,endRisk,settings,readDepth,collect=false){
 if(!startRisk.passable||!endRisk.passable)return null;
 const length=distanceKm(start,end);
 const segments=length?Math.max(2,Math.ceil(length/settings.sampleSpacingKm)):1;
 const angular=length/earthRadiusKm;
 const a=sphericalVector(start),b=sphericalVector(end);
 const points=collect?[start]:null;
 let previousScore=startRisk.score,totalScore=0,minClearance=Math.min(startRisk.clearanceBuffer,endRisk.clearanceBuffer);
 for(let i=1;i<=segments;i++){
  let point=end,risk=endRisk;
  if(i<segments){
   const t=i/segments;
   const nearWeight=Math.sin((1-t)*angular),farWeight=Math.sin(t*angular);
   const x=nearWeight*a[0]+farWeight*b[0],y=nearWeight*a[1]+farWeight*b[1],z=nearWeight*a[2]+farWeight*b[2];
   point={longitude:Math.atan2(y,x)/radians,latitude:Math.atan2(z,Math.hypot(x,y))/radians};
   risk=evaluateRisk(point,readDepth,settings);
   if(!risk.passable)return null;
   minClearance=Math.min(minClearance,risk.clearanceBuffer);
  }
  totalScore+=(previousScore+risk.score)*.5;
  previousScore=risk.score;
  if(collect)points.push(point);
 }
 const riskKm=length*totalScore/segments;
 return {length,riskKm,minClearance,weight:length+settings.riskWeight*riskKm,points};
}

function priorityQueue(){
 const values=[];
 return {
  get size(){return values.length;},
  add(index,score){
   let position=values.length;
   const item={index,score};
   values.push(item);
   while(position){
    const parent=(position-1)>>1;
    if(values[parent].score<=score)break;
    values[position]=values[parent];position=parent;
   }
   values[position]=item;
  },
  take(){
   const first=values[0],item=values.pop();
   if(!values.length)return first.index;
   let position=0;
   while(position*2+1<values.length){
    let child=position*2+1;
    if(child+1<values.length&&values[child+1].score<values[child].score)child++;
    if(item.score<=values[child].score)break;
    values[position]=values[child];position=child;
   }
   values[position]=item;
   return first.index;
  },
 };
}

function routingGrid(start,end,step,margin){
 const endLon=start.longitude+wrapLongitude(end.longitude-start.longitude);
 const west=Math.min(start.longitude,endLon)-margin;
 const east=Math.max(start.longitude,endLon)+margin;
 const south=Math.max(-90,Math.min(start.latitude,end.latitude)-margin);
 const north=Math.min(90,Math.max(start.latitude,end.latitude)+margin);
 const width=Math.ceil((east-west)/step)+1,height=Math.ceil((north-south)/step)+1;
 if(width*height>maxNodes)return null;
 const dx=(east-west)/(width-1),dy=(north-south)/(height-1);
 return {
  width,height,count:width*height,
  point:index=>({longitude:wrapLongitude(west+(index%width)*dx),latitude:south+Math.floor(index/width)*dy}),
  nearby(point){
   const x=Math.round((start.longitude+wrapLongitude(point.longitude-start.longitude)-west)/dx);
   const y=Math.round((point.latitude-south)/dy);
   const indices=[];
   for(let row=Math.max(0,y-1);row<=Math.min(height-1,y+1);row++){
    for(let col=Math.max(0,x-1);col<=Math.min(width-1,x+1);col++)indices.push(row*width+col);
   }
   return indices;
  },
 };
}

function neighbors(grid,index,passable){
 const {width,height}=grid,x=index%width,y=Math.floor(index/width);
 const indices=[];
 for(const [dx,dy] of directions){
  if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
  // Require both orthogonal contacts as well as the diagonal link itself.
  if(dx&&dy&&(!passable(y*width+x+dx)||!passable((y+dy)*width+x)))continue;
  indices.push((y+dy)*width+x+dx);
 }
 return indices;
}

function simplifyRoute(indices,edge){
 const segments=[];
 let position=0;
 while(position<indices.length-1){
  let best=position+1,originalCost=0;
  for(let target=position+1;target<Math.min(indices.length,position+9);target++){
   const current=edge(indices[target-1],indices[target]);
   if(!current)return null;
   originalCost+=current.weight;
   if(target===position+1)continue;
   const direct=edge(indices[position],indices[target]);
   if(direct&&direct.weight<=originalCost+1e-6)best=target;
  }
  const segment=edge(indices[position],indices[best],true);
  if(!segment)return null;
  segments.push(segment);
  position=best;
 }
 return segments;
}

/** Bounded regional route through sampled tidal depths, for scenario visualization. */
export function solveCoastalRoute(start,end,readDepth,options={}){
 const risk=riskSettings(options);
 const {step=.1,margin=.6,sampleKm=1,riskWeight=2}=options;
 if(!risk||!validPoint(start)||!validPoint(end)||typeof readDepth!=='function'||
  !numberInRange(step,.005,1)||!numberInRange(margin,.01,5)||
  !numberInRange(sampleKm,.05,8)||!numberInRange(riskWeight,0,10))return null;
 start={longitude:wrapLongitude(start.longitude),latitude:start.latitude};
 end={longitude:wrapLongitude(end.longitude),latitude:end.latitude};
 if(distanceKm(start,end)>1200)return null;
 const grid=routingGrid(start,end,step,margin);
 if(!grid)return null;
 const sampleSpacingKm=Math.min(sampleKm,Math.max(.05,step*kmPerDegree*.24*
  Math.cos(Math.max(Math.abs(start.latitude),Math.abs(end.latitude))*radians)));
 const settings={...risk,riskWeight,sampleSpacingKm};
 let readings=0;
 const cappedDepth=point=>++readings<=maxReadings?readDepth(point):NaN;
 const startIndex=grid.count,endIndex=startIndex+1;
 const pointCache=new Array(grid.count),riskCache=new Array(grid.count+2);
 const checkedLinks=new Map();
 const pointAt=index=>index===startIndex?start:index===endIndex?end:(pointCache[index]??=grid.point(index));
 const riskAt=index=>riskCache[index]??=evaluateRisk(pointAt(index),cappedDepth,settings);
 const passable=index=>riskAt(index).passable;
 const edge=(a,b,collect=false)=>{
  const key=Math.min(a,b)*(endIndex+1)+Math.max(a,b);
  if(!collect&&checkedLinks.has(key))return checkedLinks.get(key);
  const result=traceLink(pointAt(a),pointAt(b),riskAt(a),riskAt(b),settings,cappedDepth,collect);
  if(!collect)checkedLinks.set(key,result);
  return result;
 };
 if(!passable(startIndex)||!passable(endIndex))return null;
 const toEnd=new Set(grid.nearby(end));
 const queue=priorityQueue(),distance=new Float64Array(grid.count+2).fill(Infinity);
 const parent=new Int32Array(grid.count+2).fill(-1),closed=new Uint8Array(grid.count+2);
 distance[startIndex]=0;queue.add(startIndex,distanceKm(start,end));
 let visited=0;
 while(queue.size&&readings<maxReadings){
  const current=queue.take();
  if(closed[current])continue;
  if(current===endIndex)break;
  closed[current]=1;visited++;
  const next=current===startIndex?[endIndex,...grid.nearby(start)]:neighbors(grid,current,passable);
  if(toEnd.has(current))next.push(endIndex);
  const origin=pointAt(current);
  for(const index of next){
   if(closed[index]||!passable(index))continue;
   const point=pointAt(index);
   const known=distance[current];
   if(known+distanceKm(origin,point)>=distance[index])continue;
   const link=edge(current,index);
   if(!link||known+link.weight>=distance[index])continue;
   distance[index]=known+link.weight;
   parent[index]=current;
   queue.add(index,distance[index]+distanceKm(point,end));
  }
 }
 if(parent[endIndex]<0||readings>=maxReadings)return null;
 const path=[endIndex];
 for(let index=parent[endIndex];index>=0;index=parent[index])path.push(index);
 const segments=simplifyRoute(path.reverse(),edge);
 if(!segments||readings>=maxReadings)return null;
 const points=[start];
 let pathKm=0,minClearance=Infinity,weightedCost=0,riskKm=0;
 for(const segment of segments){
  points.push(...segment.points.slice(1));
  pathKm+=segment.length;weightedCost+=segment.weight;riskKm+=segment.riskKm;
  minClearance=Math.min(minClearance,segment.minClearance);
 }
 return {points,pathKm,minClearance,minimumLowTideDepth:minClearance+settings.clearance,weightedCost,
  meanRisk:pathKm?riskKm/pathKm:riskAt(startIndex).score,sampleSpacingKm,visited};
}
