// Encounter windows are for play. The station-M and Enigma morphs are
// restricted local populations, not depth limits for their entire genera.
export const forms=[
 // name, min/max centre depth, minimum clearance below bell in model radii,
 // base radius (enlarged for visibility), pulse rate, probability per drift window
 ['Stygiomedusa',740,5500,7.1,.64,1.45,.022],
 ['Atolla',500,5000,8.6,.29,2.56,.15],
 ['Ctenophora',6,1600,1.3,.27,1.87,.116],
 ['Siphonophora',200,2400,5.8,.36,1.94,.006],
 ['Planula',3,35,1.3,.073,4.5,.037],
 ['Ephyra',4,68,1.4,.18,3.86,.059],
 ['Aurelia',4,90,1.4,.34,2.42,.076],
 ['Crossota',3500,4000,3.2,.32,1.88,.116],
 ['Benthocodon',4000,5600,1.9,.29,2.5,.25]
];
const hash=x=>{x=Math.imul(x^x>>>16,0x7feb352d);x=Math.imul(x^x>>>15,0x846ca68b);return ((x^x>>>16)>>>0)/4294967296};
const sat=x=>Math.max(0,Math.min(1,x));
export function allowed(i,s,z){
 const f=forms[i],gap=s.bottom-z;
 return z>=f[1]&&z<=f[2]&&gap>1&&!s.river&&!s.crawling&&!s.beachRun&&!s.encounter&&
  (i!==0||s.lat<66)&&(i<4||i>6||s.bottom<180)&&(i!==8||gap<=23);
}
// The snapshot holds an immutable cohort so rewind restores the same birth,
// drift, pulse phase and velocity. Never roll the dice per frame.
export function driftStep(s,dt){
 const epoch=Math.floor(s.seconds/17);
 if(s.jellyShow&&s.seconds-s.jellyStart>=42)s.jellyShow=false;
 if(s.river||s.crawling||s.encounter||s.jellyShow||s.beachRun){s.drifters=null;return}
 const prev=s.drifters;
 if(prev?.epoch===epoch){
  if(!prev.items.length)return;
  const h=s.heading,dl=dt*((s.driftAlong||0)-s.speed)*.45,dc=(s.driftAcross||0)*dt*.65;
  s.drifters={...prev,east:prev.east+dl*Math.sin(h)+dc*Math.cos(h),north:prev.north+dl*Math.cos(h)-dc*Math.sin(h)};
  return
 }
 const key=epoch*1163+Math.round(s.lon*17)*2311+Math.round(s.lat*17)*257;
 const r=n=>hash(key+n*7477),items=[];
 s.drifters={epoch,items,east:0,north:0};
 if(s.seconds-epoch*17>.25||s.depth<2)return;
 let p=r(0);
 for(let i=0;i<forms.length;i++){
  if(!allowed(i,s,s.depth))continue;
  const rate=forms[i][6]*(i===8?1/(1+Math.abs(s.flow)*2):i===0&&s.depth<1000?.34:1);
  p-=rate;if(p>=0)continue;
  const n=i===4||i===5?1+Math.floor(3*r(1)):i===8&&r(1)<.25?2:1;
  for(let j=0;j<n;j++){
   const a=2+7*j,depth=s.depth+(r(a)-.5)*4;
   if(!allowed(i,s,depth))continue;
   const radius=(.65+.67*r(a+1))*forms[i][4];
   items.push({i,depth,radius,start:s.seconds+j*.6,life:9+5*r(a+2),phase:6.283*r(a+3),
    shape:.78+.46*r(a+4),x:5+r(a+5)*5,z:-3.1-r(a+6)*4,heading:s.heading});
  }
  break
 }
}
export function position(item,s){
 const {i,start,life,phase,shape,heading,radius}=item,age=s.seconds-start,c=s.drifters;
 if(age<=0||age>=life||!allowed(i,s,s.depth))return;
 const beat=phase+age*forms[i][5]/Math.sqrt(shape),yaw=heading-s.heading;
 // A short power stroke and longer glide. Crossota drifts motionless
 // between short bouts. Comb plates and planula cilia propel continuously.
 const coast=i===7?sat((Math.cos(phase+age*.87)-.5)*4):1;
 const drive=i===4?.045:i===2?.16:(.11-.085*Math.cos(beat))*coast;
 const thrust=age*(i===4?.035:i===2?.18:i===7?.038:.085)-.08*Math.sin(beat)*coast;
 const a=phase+.46*age;
 const x0=item.x+Math.cos(phase)*thrust+.16*Math.sin(a);
 const z0=item.z+Math.sin(phase)*thrust;
 const x=x0*Math.cos(yaw)-z0*Math.sin(yaw)+c.east*Math.sin(s.heading)+c.north*Math.cos(s.heading);
 const z=x0*Math.sin(yaw)+z0*Math.cos(yaw)+c.east*Math.cos(s.heading)-c.north*Math.sin(s.heading);
 const depth=item.depth+.24*Math.sin(a)-.4*thrust+drive*.26;
 const y=s.depth-depth;
 if(!allowed(i,s,depth))return;
 const fade=sat(Math.min(age*1.2,(life-age)*.9,9-Math.abs(y),(18-Math.hypot(x,z))*.5));
 if(fade>0)return {i,x,y,z,fade,radius,shape,beat,tilt:.22*Math.sin(a)+.06*Math.sin(beat),yaw:phase+.4*Math.sin(a),coast};
}
