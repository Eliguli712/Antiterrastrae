import {pressureAtDepth,pressureGLSL,pressureRGB} from './paleomap-pressure.mjs';
import {learnedReliefGLSL} from './paleomap-ml.mjs';
import {fitModernSatellite} from './modern-satellite.mjs';
import {marineAt} from './paleomap-modern-water.mjs';
import {dryPixelCoverage,reliefCoverageGLSL,relativeReliefScale} from './paleomap-relief-detail.mjs';

const radians = Math.PI / 180;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export function wrapLongitude(longitude) {
 const wrapped=longitude%360;
 return wrapped>=180?wrapped-360:wrapped< -180?wrapped+360:wrapped;
}

export function mapCamera(width, height, view) {
 const lon = view.longitude * radians;
 const lat = view.latitude * radians;
 const cosLat = Math.cos(lat);
 const sinLat = Math.sin(lat);
 const right = [-Math.sin(lon), Math.cos(lon), 0];
 const up = [-sinLat * Math.cos(lon), -sinLat * Math.sin(lon), cosLat];
 const center = [cosLat * Math.cos(lon), cosLat * Math.sin(lon), sinLat];
 const radius = Math.min(width, height) * .47 * view.zoom;
 const flatWidth = Math.min(width * .484, height * .934) * view.zoom;
 const flatHeight = flatWidth / 2;
 return {width,height,right,up,center,radius,flatWidth,flatHeight,zoom:view.zoom,
  projection:view.projection,longitude:view.longitude,latitude:view.latitude,detail:view.detail};
}

const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function projectPoint(longitude, latitude, camera) {
 const {width,height,projection,radius,flatWidth,flatHeight}=camera;
 if (projection==='flat') {
  const x=width/2+wrapLongitude(longitude-camera.longitude)/180*flatWidth;
  const y=height/2-(Math.sin(latitude*radians)-Math.sin(camera.latitude*radians))*flatHeight;
  return {x,y,front:true,visible:x>=0&&x<=width&&y>=0&&y<=height};
 }
 const lon=longitude*radians,lat=latitude*radians;
 const v=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];
 const distance=radius*(1+(camera.reliefAt?.({longitude,latitude})??0)*(camera.reliefScale??0));
 const x=width/2+dot(v,camera.right)*distance,y=height/2-dot(v,camera.up)*distance;
 const front=dot(v,camera.center)>=0;
 return {x,y,front,visible:front&&x>=0&&x<=width&&y>=0&&y<=height};
}

export function locatePoint(x,y,camera) {
 const dx=x-camera.width/2,dy=camera.height/2-y;
 if (camera.projection==='flat') {
  const fx=dx/camera.flatWidth;
  const sy=dy/camera.flatHeight+Math.sin(camera.latitude*radians);
  if(Math.abs(fx)>1||Math.abs(sy)>1)return null;
  return {longitude:wrapLongitude(camera.longitude+180*fx),latitude:Math.asin(sy)/radians};
 }
 const sx=dx/camera.radius,sy=dy/camera.radius;
 const length=sx*sx+sy*sy;
 if(length>(1+9000*(camera.reliefScale??0))**2)return null;
 const sample=shell=>{
  const z=Math.sqrt(Math.max(0,shell*shell-length));
  const v=camera.right.map((axis,index)=>axis*sx+camera.up[index]*sy+camera.center[index]*z);
  return {longitude:Math.atan2(v[1],v[0])/radians,latitude:Math.atan2(v[2],Math.hypot(v[0],v[1]))/radians};
 };
 let shell=1,point=sample(shell);
 if(camera.reliefAt){
  for(let j=0;j<2;j++){
   shell=1+camera.reliefScale*camera.reliefAt(point);
   point=sample(shell);
  }
 }
 return length<=shell*shell?point:null;
}

function interpolateGrid(point,spec,sample) {
 const x=clamp((point.longitude-spec.longitudeStart)/spec.longitudeStep,0,spec.width-1);
 const y=clamp((point.latitude-spec.latitudeStart)/spec.latitudeStep,0,spec.height-1);
 const i=Math.min(Math.floor(x),spec.width-2),j=Math.min(Math.floor(y),spec.height-2);
 const a=x-i,b=y-j;
 const p=j*spec.width+i;
 const lower=sample(p)*(1-a)+sample(p+1)*a;
 const upper=sample(p+spec.width)*(1-a)+sample(p+spec.width+1)*a;
 return lower*(1-b)+upper*b;
}
export function heightAt(point, grid, model, linear=false) {
 const sample=linear?model.linearSample:model.sample;
 return interpolateGrid(point,grid.spec,index=>sample(grid.values,index,grid.spec));
}

const vertex = `#version 300 es
void main(){
 vec2 p=vec2(gl_VertexID==1 ? 3. : -1.,gl_VertexID==2 ? 3. : -1.);
 gl_Position=vec4(p,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
precision highp isampler2DArray;
uniform isampler2DArray u_raster;
uniform sampler2D u_modern;
uniform sampler2D u_satellite;
uniform vec2 u_size, u_flat, u_gap;
uniform float u_radius, u_longitude, u_latitude, u_t, u_h, u_blend, u_reliefScale;
uniform int u_projection, u_mode, u_hasRaster, u_hasSatellite, u_hasOcean;
uniform vec3 u_right, u_up, u_center;
uniform vec4 u_grid, u_derivYoung, u_derivOld;
uniform ivec4 u_indices;
uniform ivec2 u_cells;
out vec4 color;
const float PI=3.141592653589793;

vec4 source(ivec2 p) {
 return vec4(texelFetch(u_raster,ivec3(p,0),0).r,texelFetch(u_raster,ivec3(p,1),0).r,
             texelFetch(u_raster,ivec3(p,2),0).r,texelFetch(u_raster,ivec3(p,3),0).r);
}
float limitSlope(float m,float s,float adjacent) {
 if(m*s<=0. || adjacent*s<=0.)return 0.;
 return sign(s)*min(abs(m),1.5*min(abs(s),abs(adjacent)));
}
${learnedReliefGLSL}
vec2 temporal(ivec2 p) {
 vec4 v=source(p);
 float a=v[u_indices.y],b=v[u_indices.z];
 float linear=mix(a,b,u_t);
 if(u_h==0. || a==b)return vec2(linear);
 if(u_learned==1)return vec2(learnedHeight(p,v,a,b,linear),linear);
 if(u_blend==0.)return vec2(linear);
 float s=(b-a)/u_h;
 float before=u_indices.x<0?s:(a-v[clamp(u_indices.x,0,3)])/u_gap.x;
 float after=u_indices.w<0?s:(v[clamp(u_indices.w,0,3)]-b)/u_gap.y;
 float m0=limitSlope(dot(u_derivYoung,v-vec4(a)),s,before);
 float m1=limitSlope(dot(u_derivOld,v-vec4(a)),s,after);
 float t2=u_t*u_t, t3=t2*u_t;
 float cubic=(2.*t3-3.*t2+1.)*a+(t3-2.*t2+u_t)*u_h*m0+(-2.*t3+3.*t2)*b+(t3-t2)*u_h*m1;
 return vec2(mix(linear,cubic,u_blend),linear);
}
vec2 reliefWithBounds(vec2 coordinate, out vec2 bounds) {
 vec2 g=clamp((coordinate-u_grid.xy)/u_grid.zw,vec2(0.),vec2(u_cells-1));
 ivec2 p=min(ivec2(floor(g)),u_cells-2);
 vec2 f=g-vec2(p);
 vec2 ll=temporal(p),lr=temporal(p+ivec2(1,0)),ul=temporal(p+ivec2(0,1)),ur=temporal(p+ivec2(1,1));
 bounds=vec2(min(min(ll.x,lr.x),min(ul.x,ur.x)),max(max(ll.x,lr.x),max(ul.x,ur.x)));
 return mix(mix(ll,lr,f.x),mix(ul,ur,f.x),f.y);
}
vec2 relief(vec2 coordinate) {
 vec2 unused;
 return reliefWithBounds(coordinate,unused);
}
vec3 terrain(float h) {
 vec3 abyss=vec3(.056,.145,.267),ocean=vec3(.087,.302,.451),shelf=vec3(.35,.73,.71);
 vec3 low=vec3(.44,.60,.344),mid=vec3(.73,.60,.366),high=vec3(.96,.89,.77);
 if(h<0.)return mix(mix(abyss,ocean,smoothstep(-7000.,-2100.,h)),shelf,smoothstep(-1150.,0.,h));
 return mix(mix(low,mid,smoothstep(0.,1450.,h)),high,smoothstep(1050.,4900.,h));
}
${pressureGLSL}
${reliefCoverageGLSL}
vec2 globeCoord(vec2 p,float z){
 vec3 v=normalize(u_right*p.x+u_up*p.y+u_center*z);
 return vec2(atan(v.y,v.x),asin(clamp(v.z,-1.,1.)))*180./PI;
}
void main(){
 vec2 pixel=gl_FragCoord.xy-u_size/2.;
 vec2 coord;
 float shade=1.,coverage=1.;
 if(u_projection==0){
  vec2 p=pixel/u_flat;
  p.y+=sin(u_latitude);
  vec2 inset=(1.-abs(p))*u_flat;
  coverage=clamp(.5+min(inset.x,inset.y),0.,1.);
  if(coverage<=0.)discard;
  coord=vec2(mod(u_longitude*180./PI+180.*p.x+180.,360.)-180.,asin(clamp(p.y,-1.,1.))*180./PI);
 }else{
  vec2 p=pixel/u_radius;
  float r=dot(p,p);
  float outer=1.+9000.*u_reliefScale+.5/u_radius;
  if(r>outer*outer)discard;
  float shell=1.;
  float z=sqrt(max(0.,1.-r));
  coord=globeCoord(p,z);
  if(u_reliefScale>0.){
   for(int i=0;i<2;i++){
    shell=1.+u_reliefScale*relief(coord).x;
    z=sqrt(max(0.,shell*shell-r));
    coord=globeCoord(p,z);
   }
  }
  coverage=clamp(.5+(shell-sqrt(r))*u_radius,0.,1.);
  if(coverage<=0.)discard;
  shade=.57+.34*z+.09*dot(p,vec2(-.38,.92));
 }
 vec3 result;
 if(u_mode==2){
  vec2 uv=vec2((coord.x+180.)/360.,(90.-coord.y)/180.);
  float land=texture(u_modern,uv).r;
  vec2 horizontal=dFdx(uv),vertical=dFdy(uv);
  horizontal.x-=round(horizontal.x);
  vertical.x-=round(vertical.x);
  result=u_hasSatellite==1?textureGrad(u_satellite,uv,horizontal,vertical).rgb:mix(vec3(.077,.218,.352),vec3(.35,.54,.43),land);
 } else if(u_hasRaster==1) {
  vec2 bounds;
  vec2 v=reliefWithBounds(coord,bounds);
  float dry=dryPixelCoverage(v.x,fwidth(v.x),bounds);
  vec3 surface=mix(terrain(min(-1.,v.x)),terrain(max(0.,v.x)),dry);
  if(u_mode==1) {
   float d=clamp(log2(1.+abs(v.x-v.y))/9.,0.,1.);
   result=mix(mix(vec3(.071,.205,.33),vec3(.159,.523,.53),d*1.4),vec3(.992,.704,.297),smoothstep(.44,1.,d));
  }else if(u_mode==3){
   float p=seafloorPressure(max(0.,-v.x),coord.y);
   float minor=isobar(p,2.), major=isobar(p,10.);
   result=surface;
   vec2 uv=vec2((coord.x+180.)/360.,(90.-coord.y)/180.);
   ivec2 size=textureSize(u_modern,0);
   ivec2 cell=clamp(ivec2(uv*vec2(size)),ivec2(0),size-1);
   if(p>.02&&(u_hasOcean==0||texelFetch(u_modern,cell,0).r>.5)){
    vec3 water=mix(pressureColour(p),vec3(.90,.98,1.),clamp(.14*minor+.25*major,0.,.4));
    result=mix(result,water,(1.-dry)*smoothstep(.025,.6,p));
   }
  }else if(u_mode==4){
   float basin=max(0.,-v.x);
   vec2 uv=vec2((coord.x+180.)/360.,(90.-coord.y)/180.);
   ivec2 size=textureSize(u_modern,0);
   ivec2 cell=clamp(ivec2(uv*vec2(size)),ivec2(0),size-1);
   vec3 land=mix(terrain(max(0.,v.x)),vec3(.23,.30,.27),.47);
   if(u_hasOcean==0||texelFetch(u_modern,cell,0).r>.5){
    vec3 margin=mix(vec3(.50,.89,.76),vec3(.07,.53,.64),smoothstep(0.,200.,basin));
    vec3 bathyal=mix(margin,vec3(.07,.27,.57),smoothstep(200.,2000.,basin));
    vec3 water=mix(bathyal,vec3(.16,.07,.32),smoothstep(2000.,9000.,basin));
    result=mix(water,land,dry);
   }else result=land;
  }else{
   result=surface;
  }
  if(u_mode!=1){
   float metersPerPixel=6371008.8/max(1.,u_projection==1?u_radius:u_flat.x/PI);
   vec2 slope=clamp(vec2(dFdx(v.x),dFdy(v.x))/metersPerPixel,-1.5,1.5);
   vec3 normal=normalize(vec3(-slope*min(8.,max(1.,u_reliefScale*6371008.8)),1.));
   float reliefLighting=dot(normal,normalize(vec3(-.42,.55,.72)));
   result*=.90+.13*reliefLighting;
  }
 }else result=vec3(.087,.20,.28);
 color=vec4(mix(vec3(.025,.071,.102),result*shade,coverage),1.);
}`;

class WebGLMap {
 constructor(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
  if(!gl)throw Error('WebGL2');
  this.gl=gl;
  const makeShader=(type,source)=>{
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   return shader;
  };
  const program=gl.createProgram();
  gl.attachShader(program,makeShader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,makeShader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  this.program=program;
  this.locations=new Map();
  this.dataTexture=gl.createTexture();
  this.modernTexture=gl.createTexture();
  this.satelliteTexture=gl.createTexture();
  this.coastalTexture=gl.createTexture();
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.dataTexture);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R16I,2,2,4,0,gl.RED_INTEGER,gl.SHORT,null);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,this.modernTexture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([0]));
  this.uniform('u_raster','1i',0);
  this.uniform('u_modern','1i',1);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,this.satelliteTexture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.generateMipmap(gl.TEXTURE_2D);
  this.uniform('u_satellite','1i',2);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,this.coastalTexture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,1,1,0,gl.RGBA,gl.FLOAT,null);
  this.uniform('u_broadNodes','1i',3);
 }
 uniform(name,kind,...args) {
  if(!this.locations.has(name))this.locations.set(name,this.gl.getUniformLocation(this.program,name));
  this.gl['uniform'+kind](this.locations.get(name),...args);
 }
 setGrid(grid){
  if(grid===this.grid)return;
  const {gl}=this;
  const {width,height}=grid.spec;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.dataTexture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R16I,width,height,4,0,gl.RED_INTEGER,gl.SHORT,null);
  grid.values.forEach((raster,i)=>gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,width,height,1,gl.RED_INTEGER,gl.SHORT,raster));
  if(gl.getError()!==gl.NO_ERROR)throw Error('Raster texture upload failed');
  this.grid=grid;
 }
 setModern(image){
  if(image===this.modern||!image)return;
  const gl=this.gl;
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,this.modernTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  this.modern=image;
 }
 setSatellite(image){
  if(!image||image===this.satellite)return;
  const {gl}=this;
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,this.satelliteTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fitModernSatellite(image,gl.getParameter(gl.MAX_TEXTURE_SIZE)));
  gl.generateMipmap(gl.TEXTURE_2D);
  this.satellite=image;
 }
 setBroadCoast(fit){
  this.uniform('u_broadTreeCount','1i',fit?.roots.length??0);
  if(!fit||fit===this.broadCoastalFit)return;
  const {gl}=this;
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,this.coastalTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,fit.nodes.length/4,1,0,gl.RGBA,gl.FLOAT,Float32Array.from(fit.nodes));
  if(gl.getError()!==gl.NO_ERROR)throw Error('Coastal calibration texture upload failed');
  this.uniform('u_broadRoots[0]','1iv',fit.roots);
  this.uniform('u_broadWeights[0]','4fv',fit.weights.slice(0,28));
  this.uniform('u_broadTail','2fv',fit.weights.slice(28));
  this.uniform('u_broadSettings','4f',fit.gateStart,fit.gateSpan,fit.amplitude,fit.shift);
  const shallow=fit.shallow??fit;
  this.uniform('u_broadShallowSettings','4f',shallow.gateStart,shallow.gateSpan,shallow.amplitude,shallow.shift);
  this.uniform('u_broadShallowLimit','1f',fit.shallow?.limit??-1);
  this.uniform('u_broadQuality','4f',fit.intercept,fit.priorAmplitude,fit.retention,fit.productScale);
  this.broadCoastalFit=fit;
 }
 draw(camera,options){
  const gl=this.gl,{canvas}=gl;
  const {grid,model,modern,satellite,ocean,present,mode}=options;
  if(grid)this.setGrid(grid);
  const oceanMask=present&&(mode==='pressure'||mode==='basin')?ocean:null;
  this.setModern(oceanMask||modern);
  if(mode==='modern')this.setSatellite(satellite);
  this.setBroadCoast(model?.broadCoastalFit);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(.025,.071,.102,1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const uniform=this.uniform.bind(this);
  const ratio=canvas.width/camera.width;
  uniform('u_size','2f',canvas.width,canvas.height);
  uniform('u_projection','1i',Number(camera.projection==='globe'));
  uniform('u_flat','2f',camera.flatWidth*ratio,camera.flatHeight*ratio);
  uniform('u_radius','1f',camera.radius*ratio);
  uniform('u_reliefScale','1f',camera.reliefScale??0);
  uniform('u_longitude','1f',camera.longitude*radians);
  uniform('u_latitude','1f',camera.latitude*radians);
  uniform('u_right','3fv',camera.right);
  uniform('u_up','3fv',camera.up);
  uniform('u_center','3fv',camera.center);
  uniform('u_mode','1i',mode==='modern'?2:mode==='difference'?1:mode==='pressure'?3:mode==='basin'?4:0);
  uniform('u_hasRaster','1i',Number(Boolean(grid&&model)));
  uniform('u_hasSatellite','1i',Number(Boolean(satellite&&mode==='modern')));
  uniform('u_hasOcean','1i',Number(Boolean(oceanMask)));
  uniform('u_learned','1i',Number(Boolean(model?.learnedWeights)));
  uniform('u_coastal','1i',model?.coastalSpatialWeights?2:Number(Boolean(model?.coastalWeights)));
  uniform('u_hasCoastalSection','1i',Number(Boolean(model?.coastalSectionWeights)));
  if(grid&&model){
   const s=grid.spec,{before,younger,older,after}=model.neighborIndices;
   uniform('u_grid','4f',s.longitudeStart,s.latitudeStart,s.longitudeStep,s.latitudeStep);
   uniform('u_cells','2i',s.width,s.height);
   uniform('u_indices','4i',before,younger,older,after);
   uniform('u_t','1f',model.t);
   uniform('u_h','1f',model.intervalMa);
   uniform('u_blend','1f',model.blend);
   uniform('u_gap','2f',model.neighborGaps.before,model.neighborGaps.after);
   uniform('u_derivYoung','4fv',Array.from(model.derivativeWeights.younger));
   uniform('u_derivOld','4fv',Array.from(model.derivativeWeights.older));
   if(model.learnedWeights)uniform('u_learnedWeights[0]','4fv',model.learnedWeights);
   if(model.coastalWeights){
    uniform('u_coastalA','4fv',model.coastalWeights.slice(0,4));
    uniform('u_coastalB','2fv',model.coastalWeights.slice(4));
   }
   if(model.coastalSpatialWeights){
    uniform('u_coastalSpatial[0]','4fv',model.coastalSpatialWeights.slice(0,28));
    uniform('u_coastalSpatialTail','2fv',model.coastalSpatialWeights.slice(28));
    uniform('u_coastalSpatialAmplitude','1f',model.coastalSpatialAmplitude);
   }
   if(model.coastalSectionWeights){
    uniform('u_coastalSection[0]','4fv',model.coastalSectionWeights.slice(0,28));
    uniform('u_coastalSectionTail','2fv',model.coastalSectionWeights.slice(28));
   }
  }
  gl.drawArrays(gl.TRIANGLES,0,3);
 }
}

const stops=[[-9000,12,39,74],[-4000,21,69,110],[-600,47,139,153],[-1,96,183,176],[0,104,150,91],[1500,184,154,93],[5000,240,225,200]];
function gradient(stops,value,output,index){
 let hi=stops.findIndex(([limit])=>limit>=value);
 if(hi===0)hi=1;
 if(hi<0)hi=stops.length-1;
 const lo=stops[hi-1],up=stops[hi],t=clamp((value-lo[0])/(up[0]-lo[0]),0,1);
 for(let k=1;k<=3;k++)output[index+k-1]=lo[k]+(up[k]-lo[k])*t;
}

function blendCoast(pixels, heights, width, height, wetEdge, dryEdge) {
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++) {
  const i=y*width+x, h=heights[i];
  const left=heights[i-1],right=heights[i+1],above=heights[i-width],below=heights[i+width];
  const low=Math.min(h,left,right,above,below), high=Math.max(h,left,right,above,below);
  if(!(low<0&&high>=0))continue;
  const derivative=.5*(Math.abs(right-left)+Math.abs(below-above));
  const dry=dryPixelCoverage(h,derivative,low,high);
  const tint=h>=0?wetEdge:dryEdge, fraction=h>=0?1-dry:dry;
  for(let channel=0;channel<3;channel++){
   const offset=4*i+channel;
   pixels[offset]+=(tint[channel]-pixels[offset])*fraction;
  }
 }
}

function sampleSatellite({width,height,data},point,output,index){
 const x=(point.longitude+180)*width/360-.5;
 const y=clamp((90-point.latitude)*height/180-.5,0,height-1);
 const left=Math.floor(x),top=Math.floor(y);
 const a=x-left,b=y-top;
 const x0=(left+width)%width,x1=(x0+1)%width,y1=Math.min(top+1,height-1);
 for(let channel=0;channel<3;channel++){
  const above=data[(top*width+x0)*4+channel]*(1-a)+data[(top*width+x1)*4+channel]*a;
  const below=data[(y1*width+x0)*4+channel]*(1-a)+data[(y1*width+x1)*4+channel]*a;
  output[index+channel]=above*(1-b)+below*b;
 }
}

class CanvasMap {
 constructor(canvas){this.ctx=canvas.getContext('2d',{alpha:false});}
 draw(camera,{grid,model,modern,satellite,ocean,present,mode}) {
  const canvas=this.ctx.canvas,scale=canvas.width/camera.width;
  if(modern&&modern!==this.modern){
   const raster=document.createElement('canvas');
   raster.width=modern.width;raster.height=modern.height;
   const ctx=raster.getContext('2d');ctx.drawImage(modern,0,0);
   this.land=ctx.getImageData(0,0,raster.width,raster.height);
   this.modern=modern;
  }
  if(mode==='modern'&&satellite){
   const projected=scale*(camera.projection==='globe'?camera.radius*4:camera.flatWidth*2);
   const limit=Math.min(satellite.width,2**Math.ceil(Math.log2(Math.max(32,projected))));
   const fitted=fitModernSatellite(satellite,limit);
   if(fitted!==this.satellite){
    const raster=document.createElement('canvas');
    raster.width=fitted.width;raster.height=fitted.height;
    const ctx=raster.getContext('2d');ctx.drawImage(fitted,0,0);
    this.satellitePixels=ctx.getImageData(0,0,raster.width,raster.height);
    this.satellite=fitted;
   }
  }
  const {width,height}=canvas;
  const image=this.ctx.createImageData(width,height);
  const data=image.data;
  const pressures=mode==='pressure'?new Float32Array(width*height):null;
  const heights=grid&&model&&mode!=='modern'&&mode!=='difference'?new Float32Array(width*height).fill(NaN):null;
  const basin=[[0,128,227,194],[200,18,135,163],[2000,18,69,145],[9000,41,18,82]];
  const difference=[[0,15,47,76],[55,46,126,134],[300,243,177,76],[900,255,214,132]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const index=(y*width+x)*4,point=locatePoint((x+.5)/scale,(y+.5)/scale,camera);
   data[index]=7;data[index+1]=22;data[index+2]=32;data[index+3]=255;
   if(!point)continue;
   const image=mode==='modern'&&(satellite?this.satellitePixels:this.land);
   if(image){
    if(satellite)sampleSatellite(image,point,data,index);
    else{
     const {width:w,height:h,data:mask}=image;
     const px=clamp(Math.floor((point.longitude+180)*w/360),0,w-1),py=clamp(Math.floor((90-point.latitude)*h/180),0,h-1);
     const texel=(py*w+px)*4;
     const land=mask[texel]/255;
     data[index]=20+68*land;data[index+1]=55+81*land;data[index+2]=90+21*land;
    }
   }else if(grid&&model){
    const value=heightAt(point,grid,model);
    if(heights)heights[index/4]=value;
    if(pressures&&value<0&&(!present||marineAt(ocean,point))){
     const pressure=pressureAtDepth(-value,point.latitude);
     pressures[index/4]=pressure;
     data.set(pressureRGB(pressure),index);
    }else if(mode==='basin'&&value<0&&(!present||marineAt(ocean,point)))gradient(basin,-value,data,index);
    else if(mode==='difference')gradient(difference,Math.abs(value-heightAt(point,grid,model,true)),data,index);
    else gradient(stops,value,data,index);
   }
  }
  if(pressures)for(let y=1;y<height;y++)for(let x=1;x<width;x++){
   const i=y*width+x, p=pressures[i],left=pressures[i-1],above=pressures[i-width];
   if(Math.min(p,left,above)<.02||Math.max(Math.abs(p-left),Math.abs(p-above))>.45)continue;
   const crossed=interval=>[left,above].some(other=>Math.floor(p/interval)!==Math.floor(other/interval));
   const alpha=crossed(10) ? .43 : crossed(2) ? .20 : 0;
   if(alpha)for(let k=0;k<3;k++)data[4*i+k]=data[4*i+k]*(1-alpha)+245*alpha;
  }
  if(heights&&!present){
   const wetEdge=mode==='pressure'?pressureRGB(0):mode==='basin'?basin[0].slice(1):stops[3].slice(1);
   blendCoast(data,heights,width,height,wetEdge,stops[4].slice(1));
  }
  this.ctx.putImageData(image,0,0);
 }
}

export function bindGlobeRelief(camera, grid, model, exaggeration){
 if(camera.projection==='globe'&&grid&&model&&exaggeration>0){
  camera.reliefScale=relativeReliefScale(exaggeration);
  camera.reliefAt=point=>heightAt(point,grid,model);
 }else{
  camera.reliefScale=0;
  camera.reliefAt=null;
 }
 return camera;
}

export function makeReliefRenderer(canvas) {
 let painter,precisionPainter;
 function activateFallback(){
  const replacement=canvas.cloneNode();
  canvas.replaceWith(replacement);
  canvas=replacement;
  painter=new CanvasMap(canvas);
 }
 try {painter=new WebGLMap(canvas);}
 catch {activateFallback();}
 return {
  get canvas(){return canvas;},
  get fallback(){return painter instanceof CanvasMap||Boolean(precisionPainter&&!precisionPainter.ctx.canvas.hidden);},
  draw(camera,options){
   // A small double-precision raster preserves local relief gradients after
   // global coordinates exceed the precision of the WebGL fragment shader.
   if(camera.zoom>2**15&&painter instanceof WebGLMap) {
    if(!precisionPainter) {
     const detail=canvas.cloneNode();
     detail.removeAttribute('id');
     canvas.after(detail);
     precisionPainter=new CanvasMap(detail);
    }
    const detail=precisionPainter.ctx.canvas;
    const scale=Math.min(192/camera.width,144/camera.height);
    detail.width=Math.max(1,Math.round(camera.width*scale));
    detail.height=Math.max(1,Math.round(camera.height*scale));
    detail.hidden=false;
    canvas.hidden=true;
    precisionPainter.draw(camera,options);
    return;
   }
   canvas.hidden=false;
   if(precisionPainter)precisionPainter.ctx.canvas.hidden=true;
   try {
    if(painter instanceof WebGLMap&&painter.gl.isContextLost())activateFallback();
    painter.draw(camera,options);
   }catch(error){
    if(painter instanceof CanvasMap)throw error;
    activateFallback();
    painter.draw(camera,options);
   }
  },
 };
}
