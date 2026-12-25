// Arclength-constrained siphonophore. Positions are shared by every zooid
// and its tentacle. The colony is a stylized composite, not one measured taxon.
export const links=120;
export function bindColony(path,metres,t,current,echo){
 const ds=metres/links;
 let x=0,y=0,z=0;
 for(let i=0;i<=links;i++){
  const u=i/links,lag=t-7.6*u;
  const steer=.7*Math.sin(lag*.85)+.26*Math.sin(lag*1.74)+.34*current;
  const jet=Math.sin(4.3*t-17*u)*Math.exp(-11*u);
  const az=.56+u*7.55+.42*Math.sin(11*u-.53*t)+.52*steer+.24*echo*Math.cos(17*u);
  const el=.17*Math.sin(11*u-.62*t)+.095*jet-.15+.19*steer;
  path[i].set(x,y,z);
  x+=ds*Math.cos(az)*Math.cos(el);z-=ds*Math.sin(az)*Math.cos(el);y+=ds*Math.sin(el);
 }
}
