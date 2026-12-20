// Compressed, fictional glacial cycles over the 15 Ma DEM, not historical ice limits.
// Pure functions of voyage time, so rewind, charts and collisions share one front.
const rad=Math.PI/180;
export const ICE_PERIOD=420;
export function icePhase(time=0){
 const angle=time*2*Math.PI/ICE_PERIOD-.6;
 return {extent:(1+Math.sin(angle))/2,advancing:Math.cos(angle)>=0};
}
export function iceEdge(lon,side,time=0){
 const x=lon*rad,hem=side<0?-1:1,{extent}=icePhase(time);
 // Southern continental ice has an outer shelf. North is navigable farther poleward.
 return (hem>0?79:71.5)-7.5*extent+1.54*Math.sin(3*x+.7*hem)
   +1.16*Math.cos(6*x-.41*hem)+.54*Math.sin(13*x+hem)+.26*Math.sin(22*x+2*hem)
   +hem*.36*Math.sin(time*Math.PI*8/ICE_PERIOD+2*x);
}
export function iceGap(lon,lat,time=0){
 return iceEdge(lon,lat,time)-Math.abs(lat);
}
export function iceAt(lon,lat,time=0){
 const {extent,advancing}=icePhase(time);
 const gap=iceGap(lon,lat,time),blocked=gap<=0,km=gap*111.195;
 const label=(advancing?'冰进':'冰退')+' '+Math.round(extent*100)+'%'+
    (blocked?' · 冰盖封航':Math.abs(lat)>55?' · 沿经线距冰缘 '+Math.round(km)+' km':'');
 return {gap,km,blocked,extent,advancing,label};
}
