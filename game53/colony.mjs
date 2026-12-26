// Arclength-constrained siphonophore. The bell rows share the first eighth
// of the stem. Each feeding unit has a polyp, two bracts and a tentacle.
// Enlarged composite, informed by Dunn et al. 2005, Syst. Biol. fig. 1.
export const links=120;
export const bells=24,feeders=108;
export function bindColony(path,metres,t,current,echo){
 const ds=metres/links;
 let x=0,y=0,z=0;
 for(let i=0;i<=links;i++){
  path[i].set(x,y,z);
  if(i===links)break;
  // Integrate unit tangents at segment midpoints. Small head corrections
  // travel down the line more slowly than the local pumping cycle.
  const u=(i+.5)/links,lag=t-10.7*u;
  const steer=.21*Math.sin(lag*.49)+.087*Math.sin(lag*1.07)+.27*current;
  const jet=Math.sin(4.65*t-13*u)*Math.exp(-13*u);
  const az=-.49+u*6.93+.27*Math.sin(12*u-.39*t)+steer+.12*echo*Math.cos(17*u);
  const el=.13*Math.sin(12*u-.42*t)+.051*jet-.161+.09*steer;
  x+=ds*Math.cos(az)*Math.cos(el);z-=ds*Math.sin(az)*Math.cos(el);y+=ds*Math.sin(el);
 }
}
