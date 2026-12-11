export const spatialCoastalFeatureCount=30;
const norm=value=>Math.max(-4,Math.min(4,value));
const radians=Math.PI/180;

export function coastalNeighborhood(spec,index){
 const {width,height,longitudeStep,latitudeStep,latitudeStart}=spec;
 const y=Math.floor(index/width),period=width-1,x=(index%width)%period;
 const dx=Math.max(1,Math.round(.5/longitudeStep)),dy=Math.max(1,Math.round(.5/Math.abs(latitudeStep)));
 return {
  latitude:latitudeStart+y*latitudeStep,
  indices:[y*width+(x+period-dx)%period,y*width+(x+dx)%period,
   Math.max(0,y-dy)*width+x,Math.min(height-1,y+dy)*width+x],
 };
}

export function spatialCoastalFeatures(base,values,grids,indices,latitude,t){
 const [before,younger,older,after]=values;
 const baseline=(1-t)*younger+t*older,previous=before-younger,following=after-older;
 const context=grids.map((frame,i)=>{
  const [west,east,south,north]=indices.map(index=>frame[index]);
  const value=values[i],slope=Math.abs(north-south)+Math.abs(east-west);
  const land=(Number(west>=0)+Number(east>=0)+Number(south>=0)+Number(north>=0))*.25;
  return [norm(value/(80+slope)),land,norm(((west+east+south+north)*.25-value)/200)];
 });
 return [...base,norm(younger/200),norm(older/200),norm(before/200),norm(after/200),
  Math.asinh(younger/200),Math.asinh(older/200),Math.asinh(baseline/200),norm((younger+older)/400),
  norm((previous-following)/400),norm((t*previous+(1-t)*following)/200),
  ...context.flat(),norm(4*((1-t)*context[1][1]+t*context[2][1]-.5)),Math.cos(latitude*radians)];
}

export const spatialCoastalGLSL=`
uniform vec4 u_coastalSpatial[7];
uniform vec2 u_coastalSpatialTail;
uniform int u_hasCoastalSection;
uniform vec4 u_coastalSection[7];
uniform vec2 u_coastalSectionTail;

vec4 coastalWeight(int index,bool section) {
 return section?u_coastalSection[index]:u_coastalSpatial[index];
}

vec3 coastalNeighborFeatures(float value,vec4 nearby) {
 float slope=abs(nearby.x-nearby.y)+abs(nearby.z-nearby.w);
 float land=dot(step(vec4(0.),nearby),vec4(.25));
 return vec3(clamp(value/(80.+slope),-4.,4.),land,clamp((dot(nearby,vec4(.25))-value)/200.,-4.,4.));
}
void coastSpatialFeatures(ivec2 p,vec4 v,float a,float b,float baseline,float previous,float following,out vec4 features[8]) {
 int dx=max(1,int(round(.5/u_grid.z))),dy=max(1,int(round(.5/abs(u_grid.w))));
 int period=u_cells.x-1,x=p.x%period;
 vec4 west=source(ivec2((x+period-dx)%period,p.y));
 vec4 east=source(ivec2((x+dx)%period,p.y));
 vec4 south=source(ivec2(x,max(0,p.y-dy)));
 vec4 north=source(ivec2(x,min(u_cells.y-1,p.y+dy)));
 int left=u_indices.x<0?u_indices.y:u_indices.x,right=u_indices.w<0?u_indices.z:u_indices.w;
 vec3 c0=coastalNeighborFeatures(v[left],vec4(west[left],east[left],south[left],north[left]));
 vec3 c1=coastalNeighborFeatures(a,vec4(west[u_indices.y],east[u_indices.y],south[u_indices.y],north[u_indices.y]));
 vec3 c2=coastalNeighborFeatures(b,vec4(west[u_indices.z],east[u_indices.z],south[u_indices.z],north[u_indices.z]));
 vec3 c3=coastalNeighborFeatures(v[right],vec4(west[right],east[right],south[right],north[right]));
 features[0]=vec4(1.,clamp(baseline/200.,-4.,4.),baseline/(abs(a)+abs(b)+1.),clamp((previous+following)/400.,-4.,4.));
 features[1]=vec4(clamp(mix(a+previous,b+following,u_t)/200.,-4.,4.),sign(b-a),clamp(a/200.,-4.,4.),clamp(b/200.,-4.,4.));
 features[2]=vec4(clamp(v[left]/200.,-4.,4.),clamp(v[right]/200.,-4.,4.),asinh(a/200.),asinh(b/200.));
 features[3]=vec4(asinh(baseline/200.),clamp((a+b)/400.,-4.,4.),clamp((previous-following)/400.,-4.,4.),clamp(mix(following,previous,u_t)/200.,-4.,4.));
 features[4]=vec4(c0,c1.x);
 features[5]=vec4(c1.yz,c2.xy);
 features[6]=vec4(c2.z,c3);
 features[7]=vec4(clamp(4.*(mix(c1.y,c2.y,u_t)-.5),-4.,4.),cos((u_grid.y+float(p.y)*u_grid.w)*.0174532925199433),0.,0.);
}
float coastSpatialScore(vec4 features[8],float a,float b) {
 bool section=u_hasCoastalSection==1&&(a==0.||b==0.);
 vec2 tail=section?u_coastalSectionTail:u_coastalSpatialTail;
 float score=0.;
 for(int i=0;i<7;i++)score+=dot(coastalWeight(i,section),features[i]);
 return score+dot(tail,features[7].xy);
}
`;
