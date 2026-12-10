import {projectPoint,wrapLongitude} from './paleomap-renderer.mjs';

const radians=Math.PI/180;
const tau=2*Math.PI;
const seasonalPhase={spring:0,summer:1,autumn:0,winter:-1};
const monsoonPhase={spring:.35,summer:1,autumn:-.35,winter:-.77};

export function tidalWind({longitude,latitude},hours=0) {
 const lat=latitude*radians;
 const localTime=hours*tau/24+longitude*radians;
 return {
  east:Math.cos(lat)**2*(.18*Math.sin(localTime)+.34*Math.sin(2*localTime)),
  north:.27*Math.sin(2*lat)*Math.cos(2*localTime),
 };
}

export function westerlyWind({latitude,longitude},season) {
 const localPhase=(seasonalPhase[season]??0)*Math.sign(latitude);
 const center=45+4*localPhase+2*Math.cos(3*longitude*radians);
 const distance=(Math.abs(latitude)-center)/17;
 const strength=Math.max(0,1-distance**2)**2*(.85-.18*localPhase);
 return {east:strength,north:strength*.16*Math.sign(latitude)};
}

// Idealized western tropical Pacific surface-wind episode. The playback loop
// compresses a transient event into seconds and uses relative wind strength.
export function equatorialWesterlyBurst({longitude,latitude},seconds=0) {
 const phase=((seconds%10)+10)%10;
 const pulse=Math.max(0,Math.cos(phase*tau/10))**1.6;
 if(!pulse)return null;
 const center=154+6.5*Math.sin(phase*tau/10);
 const distance=(wrapLongitude(longitude-center)/29)**2+(latitude/9)**2;
 if(distance>=1)return null;
 return {east:1.4*pulse*(1-distance)**2,north:0};
}

// Approximate modern regional envelopes and representative summer inflow.
// Longitude, latitude, longitudinal/latitudinal spread, eastward/northward flow.
const monsoonRegions=[
 [-109,25,19,13,.28,.97],   // North American monsoon
 [-62,-13,27,18,-.44,-.82], // South American monsoon
 [-2,11,25,13,.38,.98],     // West African monsoon
 [28,-16,19,14,-.58,-.79],  // Southern African summer monsoon
 [77,18,23,16,.73,.95],     // South Asian monsoon
 [123,27,23,17,.45,.98],    // East Asian monsoon
 [132,-12,27,15,.87,-.68],  // Australian and Maritime Continent monsoon
];

export function monsoonWind({longitude,latitude},season) {
 const phase=monsoonPhase[season]??1;
 const southernContrast=season==='winter'?1/.77:season==='summer'?.77:1;
 let east=0,north=0;
 for(const [lon,lat,width,height,summerEast,summerNorth] of monsoonRegions) {
  const squareDistance=(wrapLongitude(longitude-lon)/width)**2+((latitude-lat)/height)**2;
  const strength=Math.exp(-squareDistance)*phase*(lat<0?-southernContrast:1);
  east+=strength*summerEast;
  north+=strength*summerNorth;
 }
 return {east,north};
}

// Representative formation areas and seasons, based on modern basins. These
// points seed illustrations over a wet reconstruction cell, with no SST or shear test.
const cycloneBasins=[
 {name:'north-atlantic',longitude:-52,latitude:16,radius:5,seasons:['summer','autumn']},
 {name:'northeast-pacific',longitude:-109,latitude:15,radius:5,seasons:['summer','autumn']},
 {name:'north-central-pacific',longitude:-153,latitude:15,radius:5,seasons:['summer','autumn']},
 {name:'northwest-pacific',longitude:145,latitude:17,radius:6,seasons:['spring','summer','autumn','winter']},
 {name:'north-indian-arabian',longitude:66,latitude:15,radius:4,seasons:['spring','autumn']},
 {name:'north-indian-bengal',longitude:89,latitude:16,radius:4,seasons:['spring','autumn']},
 {name:'southwest-indian',longitude:63,latitude:-16,radius:6,seasons:['spring','winter']},
 {name:'australian-region',longitude:107,latitude:-15,radius:5,seasons:['autumn','winter']},
 {name:'south-pacific',longitude:178,latitude:-18,radius:6,seasons:['winter','spring']},
];
const nearbyWaterOffsets=[[0,0],[-4,0],[4,0],[0,-4],[0,4],[-6,-3],[6,3]];

export function cycloneScenarios(season,depth) {
 const vortices=[];
 for(const {name,longitude,latitude,radius,seasons} of cycloneBasins) {
  if(!seasons.includes(season))continue;
  for(const [lon,lat] of nearbyWaterOffsets) {
   const point={longitude:wrapLongitude(longitude+lon),latitude:latitude+lat};
   if(!(depth(point)>50))continue;
   vortices.push({...point,name,radius,direction:Math.sign(latitude)});
   break;
  }
 }
 return vortices;
}

export function paintCyclones(ctx,camera,cyclones,seconds,animated) {
 ctx.save();
 ctx.lineCap='round';
 ctx.lineJoin='round';
 for(const {longitude,latitude,radius,direction} of cyclones) {
  const center=projectPoint(longitude,latitude,camera);
  const maxExtent=(camera.projection==='flat'?camera.flatHeight:camera.radius)*radius*radians*1.2;
  if(center.x < -maxExtent||center.x > camera.width+maxExtent||
     center.y < -maxExtent||center.y > camera.height+maxExtent)continue;
  const angle=animated?seconds*.78*direction:0;
  const spread=Math.cos(latitude*radians);
  const point=(t,arm)=>{
   const a=arm*tau/3+angle-t*direction*tau*.67;
   const distance=radius*(.13+.87*t);
   return projectPoint(longitude+Math.cos(a)*distance/spread,latitude+Math.sin(a)*distance,camera);
  };
  const continuous=(p,q)=>p.front&&q?.front&&(camera.projection!=='flat'||Math.abs(p.x-q.x)<camera.flatWidth);
  for(let arm=0;arm<3;arm++) {
   let previous;
   for(let i=0;i<=28;i++) {
    const progress=i/28,p=point(progress,arm);
    if(continuous(p,previous)) {
     ctx.globalAlpha=.14+.78*(1-progress)**1.2;
     ctx.strokeStyle='#ff89bc';
     ctx.lineWidth=1.15+1.1*(1-progress);
     ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(p.x,p.y);ctx.stroke();
    }
    previous=p;
   }
   const progress=animated?.79-(seconds*.18+arm/3)%1*.52:.54;
   const from=point(progress+.018,arm),head=point(progress,arm);
   if(!continuous(head,from))continue;
   const length=Math.hypot(head.x-from.x,head.y-from.y);
   if(length<.1)continue;
   const dx=(head.x-from.x)/length,dy=(head.y-from.y)/length;
   ctx.globalAlpha=.92;ctx.strokeStyle='#ffe1ef';ctx.lineWidth=1.1;
   ctx.beginPath();ctx.moveTo(head.x-dx*4+dy*2,head.y-dy*4-dx*2);
   ctx.lineTo(head.x,head.y);ctx.lineTo(head.x-dx*4-dy*2,head.y-dy*4+dx*2);ctx.stroke();
  }
  if(center.visible) {
   ctx.globalAlpha=.8;ctx.fillStyle='#ffdeed';
   ctx.beginPath();ctx.arc(center.x,center.y,1.65,0,tau);ctx.fill();
  }
 }
 ctx.restore();
}
