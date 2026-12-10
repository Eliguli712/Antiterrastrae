import {wrapLongitude} from './paleomap-renderer.mjs';

const rad=Math.PI/180,earthRadius=6371;
const steps=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];

function routeHeap(){
 const paths=[],distances=[];
 return {
  get size(){return paths.length;},
  push(index,distance){
   let at=paths.length;
   paths.push(index);distances.push(distance);
   while(at){
    const parent=(at-1)>>1;
    if(distances[parent]<=distance)break;
    paths[at]=paths[parent];distances[at]=distances[parent];at=parent;
   }
   paths[at]=index;distances[at]=distance;
  },
  pop(){
   const first=[paths[0],distances[0]];
   const index=paths.pop(),distance=distances.pop();
   if(!paths.length)return first;
   let at=0;
   while(at*2+1<paths.length){
    let child=at*2+1;
    if(child+1<paths.length&&distances[child+1]<distances[child])child++;
    if(distances[child]>=distance)break;
    paths[at]=paths[child];distances[at]=distances[child];at=child;
   }
   paths[at]=index;distances[at]=distance;
   return first;
  },
 };
}

function distanceKm(from,to){
 const latitude=(to.latitude-from.latitude)*rad;
 const longitude=wrapLongitude(to.longitude-from.longitude)*rad;
 const a=Math.sin(latitude/2)**2+Math.cos(from.latitude*rad)*Math.cos(to.latitude*rad)*Math.sin(longitude/2)**2;
 return earthRadius*2*Math.asin(Math.sqrt(Math.min(1,a)));
}

// The slope term describes a map-based scenario, with no species-specific depth
// preference. Straight links between nearby nodes are verified against native relief.
export function marineEdgeCost(kilometres,depthDifference){
 return kilometres?kilometres*(1+.2*Math.min(1,Math.abs(depthDifference)/(100*kilometres))):0;
}

export function createMarineRouteSolver(step=.25){
 const width=Math.round(360/step),height=Math.round(180/step);
 const depth=new Float32Array(width*height),depthStamp=new Uint32Array(width*height);
 const routes=new Float32Array(width*height),routeStamp=new Uint32Array(width*height);
 let generation=0;
 const rowDistances=Array.from({length:height},(_,row)=>{
  const latitude=-90+(row+.5)*step;
  return [
   distanceKm({longitude:0,latitude},{longitude:step,latitude}),
   distanceKm({longitude:0,latitude},{longitude:0,latitude:latitude+step}),
   distanceKm({longitude:0,latitude},{longitude:step,latitude:latitude-step}),
   distanceKm({longitude:0,latitude},{longitude:step,latitude:latitude+step}),
  ];
 });
 const indexAt=(x,y)=>y*width+(x+width)%width;
 const pointAt=index=>({longitude:-180+(index%width+.5)*step,latitude:-90+(Math.floor(index/width)+.5)*step});
 const nearby=({longitude,latitude},visit)=>{
  const x=Math.floor((wrapLongitude(longitude)+180)/step-.5);
  const y=Math.floor((latitude+90)/step-.5);
  for(let row=Math.max(0,y);row<=Math.min(height-1,y+1);row++){
   visit(indexAt(x,row));visit(indexAt(x+1,row));
  }
 };
 return (anchors,readDepth,limit)=>{
  generation++;
  const stamp=generation;
  function depthAt(index){
   if(depthStamp[index]!==stamp){depth[index]=readDepth(pointAt(index));depthStamp[index]=stamp;}
   return depth[index];
  }
  const heap=routeHeap();
  function push(index,value){
   if(value>limit||(routeStamp[index]===stamp&&routes[index]<=value))return;
   routeStamp[index]=stamp;
   routes[index]=value;
   heap.push(index,routes[index]);
  }
  function waterLink(a,b,kilometres){
   const divisions=Math.ceil(kilometres/8);
   const lon=wrapLongitude(b.longitude-a.longitude),lat=b.latitude-a.latitude;
   for(let i=1;i<divisions;i++){
    const t=i/divisions;
    if(!(readDepth({longitude:wrapLongitude(a.longitude+lon*t),latitude:a.latitude+lat*t})>0))return false;
   }
   return true;
  }
  for(const anchor of anchors){
   const fromDepth=readDepth(anchor);
   if(!(fromDepth>0))continue;
   nearby(anchor,index=>{
    const toDepth=depthAt(index);
    if(!(toDepth>0))return;
    const target=pointAt(index),km=distanceKm(anchor,target);
    if(waterLink(anchor,target,km))push(index,marineEdgeCost(km,toDepth-fromDepth));
   });
  }
  while(heap.size){
   const [index,cost]=heap.pop();
   if(routes[index]!==cost)continue;
   const origin=pointAt(index),x=index%width,y=Math.floor(index/width);
   const fromDepth=depth[index];
   for(const [dx,dy] of steps){
    if(y+dy<0||y+dy>=height)continue;
    const next=indexAt(x+dx,y+dy);
    const km=rowDistances[y][dy===0?0:dx===0?1:dy<0?2:3];
    if(cost+km>limit||(routeStamp[next]===stamp&&routes[next]<=cost+km))continue;
    const toDepth=depthAt(next);
    if(!(toDepth>0))continue;
    const total=cost+marineEdgeCost(km,toDepth-fromDepth);
    if(total<=limit&&waterLink(origin,pointAt(next),km))push(next,total);
   }
  }
  function distanceAt(point,pointDepth){
   let best=Infinity;
   nearby(point,index=>{
    if(routeStamp[index]!==stamp)return;
    const base=routes[index],node=pointAt(index),km=distanceKm(point,node);
    const estimate=base+marineEdgeCost(km,pointDepth-depth[index]);
    if(estimate<best&&estimate<=limit&&waterLink(node,point,km))best=estimate;
   });
   return best;
  }
  return distanceAt;
 };
}
