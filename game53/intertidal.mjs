// A metre-scale beach profile inside the much coarser global coastal cell.
// The normal points inland. +x is forward and +z is starboard in the scene.
import {direct,inverse,addTravel} from './geodesy.mjs';

export const swimLine=-2;
export function shorePoint(crossing,inland,along){
 return direct(crossing.lon,crossing.lat,crossing.heading+Math.atan2(along,inland),Math.hypot(inland,along))
}

export function walkBeach(s,h,input){
 const angle=s.heading-s.coast.heading;
 const stride=(input.dash?2.4:1.36)*h*(1+.11*Math.sin(2*s.phase));
 // W crawls in the direction of the head. S is a retreat down the slope,
 // even when the pod has turned parallel to the waterline.
 const retreat=input.down&&!input.up;
 const forward=input.up&&!input.down?stride:0;
 const normal=retreat?-stride:forward*Math.cos(angle);
 const along=forward*Math.sin(angle);
 const inland=Math.max(swimLine,Math.min(s.beachRun?4:48,s.playa+normal));
 const distance=Math.hypot(inland-s.playa,along);
 s.playa=inland;s.shoreAlong+=along;
 const {lon,lat}=shorePoint(s.coast,inland,s.shoreAlong);
 addTravel(s,distance);
 s.landTravelM+=distance;
 Object.assign(s,{lon,lat,terrainHeight:.066*inland,speed:distance/h,depth:0,bottom:0,
  shore:1,oxygen:100,airSeconds:s.breathMinutes*60,diveSeconds:0,pressure:1,pitch:0,blur:0,
  breathing:false,breathTimer:0,breathRequest:false,reserve:false,kelp:0});
 return inland<=swimLine
}

// Keep swimming locally rather than jumping back to a distant chart origin.
// Hand off to the global depth grid as soon as it provides safe clearance.
export function beachWater(coast,lon,lat,chartDepth){
 const path=inverse(coast.lon,coast.lat,lon,lat),angle=path.bearing-coast.heading;
 const playa=Math.cos(angle)*path.metres,shoreAlong=Math.sin(angle)*path.metres;
 const outside=playa< -32||Math.abs(shoreAlong)>120;
 const offshore=playa<=swimLine+.001;
 const ramp=2+Math.min(6,Math.max(0,-playa-2)*.17);
 const clear=outside&&chartDepth>=ramp;
 const bottom=clear?chartDepth:offshore&&(!outside||chartDepth>-.5)?Math.max(ramp,chartDepth):0;
 return {playa,shoreAlong,bottom,clear}
}
