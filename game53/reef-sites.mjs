// Modern habitat analogues on the 15 Ma world. Locations are references,
// never soundings: AIMS EcoRRAP SOP 14, Table 3 and UNESCO MAB Fuvahmulah.
export const reefSites={
 davies:{lon:147.653,lat:-18.831,depth:7,label:'大堡礁 · 戴维斯礁'},
 fuvahmulah:{lon:73.43,lat:-.30,depth:7,label:'赤道近海 · 富瓦穆拉礁'}
};
// Local east/north metres for habitat texture placement and blending only.
// Travel, player coordinates and kilometre totals remain in the WGS84 solver.
export function reefFrame(lon,lat){
 const davies=lat< -10,site=davies?reefSites.davies:reefSites.fuvahmulah;
 const dl=lon-site.lon,dp=lat-site.lat;
 if(!(Math.abs(dl)<.04&&Math.abs(dp)<.04))return null;
 const east=dl*(davies?105403:111318),north=dp*(davies?110690:110574);
 const d=Math.hypot(east,north);
 if(d>=4000)return null;
 const u=Math.max(0,(d-2000)/2000);
 return {east,north,davies,blend:1-u*u*(3-2*u)}
}
export function reefFloor(lon,lat,demDepth){
 const f=reefFrame(lon,lat);
 if(!f)return demDepth??null;
 const {east:x,north:y,davies,blend}=f;
 const z=(davies?13.5:14.5)-reefPatch(x,y,davies).height+1.25*Math.sin(x*.013+y*.008)+1.1*Math.cos(y*.021-x*.007)
         +3.5*Math.sin(.004*x+.009*y)**2;
 return z+(1-blend)*((demDepth??z)-z)
}

// The 64 m stochastic tile is evaluated by navigation, the shader's texture
// baker and the printable transect. Cross-shore ridges are separated by sand
// grooves. A shallow rim breaks up into buttresses on the fore-reef slope.
const clamp=x=>Math.min(1,Math.max(0,x)),ramp=(a,b,x)=>{let f=clamp((x-a)/(b-a));return f*f*(3-2*f)};
const salt=(a,b,n)=>{
 let h=Math.imul(a&(n-1),1597334677)^Math.imul(b&(n-1),3812015801);
 h=Math.imul(h^(h>>>16),0x7feb352d);return ((h^(h>>>15))>>>0)/4294967296
};
function sample(x,y,n){
 x*=n/64;y*=n/64;
 const a=Math.floor(x),b=Math.floor(y),u=ramp(0,1,x-a),v=ramp(0,1,y-b);
 return (1-v)*((1-u)*salt(a,b,n)+u*salt(a+1,b,n))+v*((1-u)*salt(a,b+1,n)+u*salt(a+1,b+1,n))
}
export function reefPatch(x,y,davies=true){
 const a=x*Math.PI/32,b=y*Math.PI/32;
 const warp=sample(x+43,y+3,8)-.5;
 const limestone=sample(x+3,y+31,16),cut=sample(x,y,32);
 const rubble=sample(x,y,64)*.66+sample(x+50,y+15,128)*.34;
 const curve=a+.13*Math.sin(b*3)+.17*warp;
 const terrace=ramp(.22,.83,-Math.sin(curve))*(davies?3.78:5.15);
 const spur=ramp(-.71,.61,Math.sin(6*b+.61*Math.sin(a*4)+1.4*warp)+.8*(limestone-.5));
 const rough=ramp(.19,.76,limestone*.64+cut*.36+.14*warp);
 const rock=clamp(.25*terrace+.46*spur+.42*rough-.18);
 const height=terrace+(davies?2.3:1.4)*spur*rough+1.35*rock*(.22*cut+.52*rubble+.26*limestone)
   +.51*rough+(1-rock)*.082*Math.cos(31*b+11*a+1.8*warp);
 return {height,rock,rubble}
}
