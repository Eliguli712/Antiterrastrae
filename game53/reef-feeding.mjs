// A local suspension-feeding model for the reef study. Flow coefficients and
// display scale are illustrative. Qualitative shape informed by
// doi:10.1007/s00338-022-02310-2 and doi:10.1007/s00338-023-02385-5.
const clamp=x=>Math.max(0,Math.min(1,x));
export function captureRate(speed,kind,food=1){
 const optimum=[.085,.113,.13][kind],u=Math.abs(speed)/optimum;
 return clamp(food)*u*Math.exp(1-u)
}
export function feed(colony,current,t,sun,dt){
 const {east=0,north=0,vertical=0,rough=0}=current;
 const a=.31*t+colony.angle,drag=.38+.22*colony.color;
 const x=east*drag+.064*Math.cos(a)*rough,z=north*drag+.079*Math.sin(a*.78)*rough;
 const speed=Math.hypot(x,z,vertical*drag);
 const light=1-.48*sun,food=clamp(.57+.21*Math.sin(.4*t+colony.x)+.18*Math.sin(.16*t-colony.y)+rough*.1);
 const polyps=colony.buds;
 let amount=0;
 for(let k=0;k<polyps.length;k++){
  const bud=polyps[k],v=speed*(1+.23*Math.sin(a+k*2.4));
  bud.speed=v;
  const target=light*(.32+.68*food)/(1+Math.pow(v/.34,3));
  const h=Math.min(.18,Math.max(0,dt));
  bud.extension+=(target-bud.extension)*(1-Math.exp(-h*2.6));
  // Independent delivery, retraction at capture, then release. Each particle
  // reaches the disc before the tentacles fold inward.
  const rate=captureRate(v,colony.kind,food)*(.61+.39*bud.extension);
  bud.rate=rate;
  bud.phase=(bud.phase+h*rate*(.37+.2*Math.cos(k*8)))%1;
  bud.capture=clamp(1-bud.phase*12)*clamp(rate*4);
  bud.opening=bud.extension*(.23+.77*clamp((1-bud.phase)*14)*clamp(bud.phase*8));
  amount+=bud.opening
 }
 return {speed,food,x,z,polyps:polyps.length,extension:amount/polyps.length}
}
