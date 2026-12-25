// Relative to the actual emitter, in scene metres. A finite afterglow
// follows the light front so individual chambers remain readable.
export const sectionLight=`
 uniform vec3 sourceBuoy;
 uniform float scanRadius;
 float section(vec3 w){
  float d=distance(w,sourceBuoy);
  float age=scanRadius-d;
  return smoothstep(-1.1,.12,age)*(1.-smoothstep(6.2,12.8,age))*
   (1.-smoothstep(19.,24.,d))*smoothstep(0.,.3,depth-w.y);
 }
`;
