// Chart coordinates are degrees, courses clockwise radians from true north.
// Horizontal distances follow WGS84 at the reference surface. Depth is an
// independent game coordinate. Generalised shorelines are far coarser than
// the numerical precision of the ellipsoid solver.
// https://geographiclib.sourceforge.io/scripts/geod-calc.html
import {ellipsoid} from './geographiclib-geodesic.mjs';
const rad=Math.PI/180;
export function direct(lon,lat,bearing,metres){
 if(!metres)return {lon,lat,bearing};
 const point=ellipsoid.Direct(lat,lon,bearing/rad,metres);
 return {lon:point.lon2===180?-180:point.lon2,lat:point.lat2,bearing:point.azi2*rad};
}
export function inverse(lon,lat,toLon,toLat){
 const path=ellipsoid.Inverse(lat,lon,toLat,toLon);
 return {metres:path.s12,bearing:path.azi1*rad,endBearing:path.azi2*rad};
}
// Compensate each odometer rather than rounding per substep, including the
// signed local path used by the terrain. Remainders are rewindable state.
export function integrate(s,key,ds){
 const sum=s[key]??0,carry=key+'Carry';
 const y=ds-(s[carry]||0),next=sum+y;
 s[carry]=(next-sum)-y;
 s[key]=next;
 return next;
}
export function addTravel(s,metres,local=metres){
 integrate(s,'distance',metres);
 integrate(s,'localTravel',local);
}
// Sample the same shortest geodesic the autopilot measures, including
// polar routes and nearly antipodal endpoints.
export function routeArc(lon,lat,target,count=100){
 const {metres,bearing}=inverse(lon,lat,target.lon,target.lat);
 return Array.from({length:count+1},(_,i)=>{
  const p=direct(lon,lat,bearing,metres*i/count);
  return [p.lon,p.lat]
 });
}
