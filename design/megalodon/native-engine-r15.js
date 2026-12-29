import {lapisShader,makeStarlight,makePathGuide} from './native-lapis.js?v=1';
import*as THREE from'three';
import{OrbitControls}from'./vendor/OrbitControls.js?v=cursor-1';
import{arrays,setPersistence}from'./native-store-r15.js?v=2';
import{packNativeGrid}from'./native-packed-gpu-r18.js?v=1';
import{cadRuler,prepareCadRulerSupport,projectCadTooth,fitCadProjection,placeCadRuler}from'./cad-palaeo-ruler-r14.js?v=2';
import{loadMicrotubes}from'./native-microtubes.js?v=5';
import{createCavityVolume}from'./native-cavity-volume-r27.js?v=3';
export const NATIVE_FACES=74293846;
const CENTRE=136.73910524340096;
const GRAPHICS_CHECKPOINT='megalodon-native-graphics-r18';
const sectionAppearance = (view) => {
 if(view.exteriorSection||view.cavityDisplay==='inward'||view.mode===13)return view.mode;
 return [2,3,4,5,6,7].includes(view.mode)?view.mode:8;
};
function graphicsCheckpoint(value){
 try{
  if(value===undefined)return sessionStorage.getItem(GRAPHICS_CHECKPOINT);
  if(value===null)sessionStorage.removeItem(GRAPHICS_CHECKPOINT);
  else sessionStorage.setItem(GRAPHICS_CHECKPOINT,value);
 }catch{}
}
function isConstrainedDevice(){
 const mobile=Boolean(navigator.userAgentData?.mobile)||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
 const handheld=matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
 const appleTablet=navigator.maxTouchPoints>1&&navigator.platform==='MacIntel';
 return mobile||handheld||appleTablet||navigator.connection?.saveData||(navigator.deviceMemory>0&&navigator.deviceMemory<8);
}
const VERT=`precision highp float;precision highp int;
in vec3 position;in vec3 color;in vec3 photoColour;in vec3 color100;in float archiveStress;
uniform float uPointSize;uniform mat4 projectionMatrix,modelViewMatrix;uniform mat3 uR,uInvR;uniform vec3 uT,uOffset,uMotionOrigin,uMotionHalfExtent,uMaskU,uMaskV;uniform float uSize;uniform int uGrid,uAppearance,uPalette100,uTubeOverlay,uPlane,uRefineSurface;uniform vec3 uPackOrigin,uPackShift;
out vec3 vC,vSource,vColour,vPhoto,vView;out float vRough,vArchiveVM;
vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
void main(){vec3 d;float rough=0.;if(uGrid==1){
 uint word=uint(position.x)|(uint(position.y)<<16u);
 uvec3 shift=uvec3(uPackShift);
 uint yBits=shift.y-shift.x,zBits=shift.z-shift.y;
 vec3 local=vec3(word&((1u<<shift.x)-1u),(word>>shift.x)&((1u<<yBits)-1u),(word>>shift.y)&((1u<<zBits)-1u));
 rough=float(word>>shift.z);
 vSource=(local+uPackOrigin)*.009;d=uR*vSource+uT;}else if(uGrid==2){vSource=uMotionOrigin+position.x*uMotionHalfExtent.x*uMaskU+position.y*uMotionHalfExtent.y*uMaskV;d=uR*vSource+uT;}else{d=position;vSource=uInvR*(d-uT);}vC=d-vec3(0.,0.,136.73910524340096);
 // Bounded display-only crown projection correction. Original sampling coordinates stay in vSource.
 if(uRefineSurface==1&&uPlane==0&&uTubeOverlay==0&&vC.z>13.9&&vC.z<15.0&&vC.x>-1.60&&vC.x<1.68){
  float x=vC.x,z=vC.z+50.,offset=z-64.3;
  float width=smoothstep(-1.60,-.60,x)*(1.-smoothstep(1.33,1.68,x));
  float band=1.-smoothstep(.095,.28,abs(z-(64.455-.132*x)));
  float wall=6.40303-.091134*x-.192182*offset-.014200*x*x-.0077515*offset*offset+.000688*x*offset;
  float excess=max(vC.y-wall,0.);
  vC.y-=.96*width*band*excess*excess/(excess+.025);
 }
 vArchiveVM=archiveStress;vColour=uTubeOverlay>0?toLinear(color):(uAppearance==0?toLinear(uPalette100==1?color100:color):vec3(0.));vPhoto=uAppearance==11?toLinear(photoColour):vec3(0.);vRough=.22+.05*rough;vec4 p=modelViewMatrix*vec4(vC*uSize+uOffset,1.);vView=p.xyz;gl_Position=projectionMatrix*p;gl_PointSize=uPointSize;}`;
const FRAG=`precision highp float;precision highp int;precision highp sampler3D;
in vec3 vC,vSource,vColour,vPhoto,vView;in float vRough,vArchiveVM;
uniform sampler3D uVolume,uFossilArchive;uniform sampler2D uMask,uNeckGuide,uCTSliceBias,uFigurePhoto,uFigureDepth,uArchivePalette;
uniform int uFigurePhotoReady,uFossilArchiveReady,uPhotoReady,uGrid,uCavityInward;
uniform vec3 uFossilArchiveOrigin,uFossilArchiveExtent;
uniform vec4 uFigurePhotoBounds;
uniform vec3 uT;
uniform mat4 viewMatrix;uniform mat3 uR;
uniform vec3 uVolumeOrigin,uVolumeExtent,uTexel,uAxis,uMaskOrigin,uMaskExtent,uMaskU,uMaskV,uPCACenter;
uniform float uClip,uSide,uRoot,uTransition,uCurvature,uMaskSpacing,uContourCoverage,uTubeSlab;uniform int uClipEnabled,uNativeClip,uPart,uAppearance,uVolumeReady,uPlane,uMaskBefore,uPoints,uContour,uTubeOverlay;
out vec4 result;
vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
float channel(vec4 s){if(uAppearance==3)return s.g;if(uAppearance==4||uAppearance==5||uAppearance==7)return s.b;return s.r;}
bool inCT(vec3 uvw){
 return all(greaterThanEqual(uvw,vec3(0.)))&&all(lessThan(uvw,vec3(1.)));
}
float ctValue(vec4 density,vec3 uvw,bool valid){
 float value=density.r+clamp(channel(density)-density.r,-12./255.,12./255.);
 if(!valid)return value;
 int rows=textureSize(uCTSliceBias,0).y;
 float z=clamp(uvw.z*float(rows)-.5,0.,float(rows-1));
 int low=int(floor(z));
 float bias=mix(texelFetch(uCTSliceBias,ivec2(0,low),0).r,texelFetch(uCTSliceBias,ivec2(0,min(low+1,rows-1)),0).r,fract(z));
 return clamp(value-bias/255.,0.,1.);
}
vec3 ctTone(float value,vec4 density){
 if(uAppearance==2||uAppearance==7)return vec3(value);
 if(uAppearance==4)return vec3(.20,.57,.70);
 if(uAppearance==5){
  float delta=clamp((density.b-density.r)*255./12.,-1.,1.);
  return mix(vec3(.97),delta<0.?vec3(.14,.37,.83):vec3(.88,.22,.12),abs(delta));
 }
 float t=clamp((value-.25)/.75,0.,1.);
 return mix(vec3(.055,.12,.27),vec3(.25,.78,.88),t);
}
bool intensityMode(){
 return uAppearance==2||uAppearance==3||uAppearance==4||uAppearance==5||uAppearance==7;
}
${lapisShader}
vec4 pooledSlice(vec3 p){
 vec3 uvw=(p-uVolumeOrigin)/uVolumeExtent;
 bool valid=inCT(uvw);
 vec4 density=valid?texture(uVolume,uvw):vec4(0.);
 // The alpha channel is material fraction, pooled over an 8 × 8 × 8 native voxel block.
 float fill=smoothstep(.18,.79,density.a);
 if(uMaskBefore==1&&density.a<.16)discard;
 vec3 colour=uAppearance==13?mineral(vec3(0.,0.,1.),4.*density.a*(1.-density.a)):intensityMode()?ctTone(ctValue(density,uvw,valid),density):vec3(.85);
 return vec4(colour*fill,1.);
}
vec2 maskUV(vec3 vector){
 return vec2(dot(vector,uMaskU),dot(vector,uMaskV))/uMaskExtent.xy;
}
vec4 maskCell(ivec2 cell){
 ivec2 limit=textureSize(uMask,0);
 if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,limit)))return vec4(0.);
 return texelFetch(uMask,cell,0);
}
float materialBoundaryWeight(vec2 uv){
 // Interpolate the display scalar only over material neighbours. The
 // original binary membership is always fetched independently at nearest.
 vec2 pos=uv*vec2(textureSize(uMask,0))-.5;
 ivec2 cell=ivec2(floor(pos));
 vec2 f=fract(pos);
 vec4 a=maskCell(cell),b=maskCell(cell+ivec2(1,0));
 vec4 c=maskCell(cell+ivec2(0,1)),d=maskCell(cell+ivec2(1,1));
 vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)*vec4(a.r,b.r,c.r,d.r);
 return dot(w,vec4(a.a,b.a,c.a,d.a))/max(dot(w,vec4(1.)),1e-6);
}
float materialCoverage(vec2 uv){
 // Four taps within one screen pixel. Never draw into a void-centred pixel.
 vec2 dx=dFdx(uv)*.35,dy=dFdy(uv)*.35;
 vec2 dims=vec2(textureSize(uMask,0));
 float inside=maskCell(ivec2(floor((uv+dx+dy)*dims))).r
  +maskCell(ivec2(floor((uv+dx-dy)*dims))).r
  +maskCell(ivec2(floor((uv-dx+dy)*dims))).r
  +maskCell(ivec2(floor((uv-dx-dy)*dims))).r;
 return .32+.17*inside;
}
vec3 boundaryTint(vec3 colour,float weight,float line){
 if(uCavityInward==1){
  float w=smoothstep(0.,1.,weight);
  vec3 cavityWall=mix(colour*.47,vec3(.22,.66,.57),.32);
  if(uContour!=0)cavityWall*=mix(1.,.79,line);
  return mix(colour,cavityWall,w);
 }
 if(uContour==0)return colour;
 float t=mix(.22,.46,line)*weight;
 // A small luminance/chroma shift preserves the current appearance.
 vec3 edge=colour*.72+.28*vec3(colour.r*.70,colour.g*.87,colour.b);
 return mix(colour,edge,t)*mix(1.,.76,line*weight);
}
void main(){
 if(uPoints==1&&length(gl_PointCoord-vec2(.5))>.5)discard;
 float coordinate=uNativeClip==1?vSource.z:uNativeClip==2?dot(vSource-uPCACenter,uAxis):dot(vC,uAxis);
 if(uTubeOverlay==0&&uPlane==0&&uClipEnabled==1&&(coordinate-uClip)*uSide>0.)discard;
 float upperDistance=1e4,lowerDistance=1e4;
 if(uTubeOverlay==0&&(uPlane==0||uPlane==1&&uCavityInward==1&&uAppearance==10)&&(uPart!=0||uAppearance==10)){
  int last=textureSize(uNeckGuide,0).x-1;
  float node=float(last)*(.5+.5*clamp(vC.x/34.5,-1.,1.));
  int left=min(int(floor(node)),last-1);
  float f=node-float(left);
  vec4 profile=mix(texelFetch(uNeckGuide,ivec2(left,0),0),texelFetch(uNeckGuide,ivec2(left+1,0),0),f);
  vec4 channel=mix(texelFetch(uNeckGuide,ivec2(left,1),0),texelFetch(uNeckGuide,ivec2(left+1,1),0),f);
  float front=smoothstep(0.,1.,(vC.y-channel.x)/max(.15,channel.y-channel.x));
  vec2 centre=texelFetch(uNeckGuide,ivec2(last/2,0),0).xy;
  vec2 contact=centre+(profile.xy-centre)*(uCurvature/8.);
  float upper=uRoot-1.3+mix(contact.x,contact.y,front);
  float width=max(.55,mix(profile.z,profile.w,front)*uTransition/10.);
  upperDistance=vC.z-upper;
  lowerDistance=upperDistance+width;

 }
 float ink=0.;
 if(uPart!=0&&uPlane==0&&uTubeOverlay==0){
  float edge=uPart==1?abs(upperDistance):uPart==-1?abs(lowerDistance):min(abs(upperDistance),abs(lowerDistance));
  ink=1.-smoothstep(.055,max(.15,.52*fwidth(edge)),edge);
 }
 if(uTubeOverlay>0){
  if(uTubeOverlay==1&&abs(coordinate-uClip)>uTubeSlab)discard;
  vec3 n=normalize(cross(dFdx(vView),dFdy(vView)));
  float light=abs(dot(n,normalize(vec3(-.35,.5,1.))));
  if(uTubeOverlay==2)result=vec4(vec3(.54,.57,.59)*(.72+.28*light),.16);
  else if(uAppearance==13)result=vec4(mix(vec3(.82,.43,.085),vec3(1.,.94,.62),light*light),1.);
  else if(uTubeOverlay==1)result=vec4(vec3(.92,.73,.40)*(.78+.22*light),1.);
  else result=vec4(toSRGB(vColour*(.7+.3*light)),1.);
  return;
 }
 if(uPlane==2){result=pooledSlice(vSource);return;}
 float mask=1.,boundaryWeight=0.,boundaryLine=0.,coverage=1.;
 if(uPlane==1){
  vec2 uv=maskUV(vSource-uMaskOrigin);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))discard;
  vec4 sectionSample=texture(uMask,uv);
  mask=sectionSample.r;boundaryWeight=sectionSample.a;boundaryLine=sectionSample.g;
  if(uCavityInward==1){
   // Compute derivatives before divergent discard.
   coverage=materialCoverage(uv);
   boundaryWeight=materialBoundaryWeight(uv);
   if(mask<.5)discard;
  }else if(uMaskBefore==1&&mask<.5)discard;
 }
 if(uAppearance==13){
  vec3 n=uPoints==1?vec3(0.,0.,1.):normalize(cross(dFdx(vView),dFdy(vView)));
  vec3 stone=mineral(n,max(ink,uPlane==1?boundaryWeight:0.));
  result=vec4(stone,uPlane==1?coverage:1.);return;
 }
 if(uAppearance==9&&(uPlane==0||uPlane==1&&uCavityInward==1)){
  // The photographed face retains its RGB in the registered depth band.
  vec2 uv=(vC.xz-uFigurePhotoBounds.xy)/uFigurePhotoBounds.zw;
  vec3 sourcePhoto=vec3(0.);
  float photoWeight=0.;
  if(uFigurePhotoReady==1&&all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
   vec4 specimen=texture(uFigurePhoto,uv);
   float surfaceDepth=texture(uFigureDepth,uv).r;
   float sourceDepth=(uR*vSource+uT).y;
   if(specimen.a>.98){
    sourcePhoto=specimen.rgb;
    photoWeight=smoothstep(-1.15,-.36,sourceDepth-surfaceDepth);
   }
  }
  vec3 appearance=sourcePhoto;
  if(photoWeight<1.){
   vec3 archiveUV=clamp((vSource-uFossilArchiveOrigin)/uFossilArchiveExtent,0.,1.);
   vec3 palette=mix(vec3(.205,.172,.139),vec3(.252,.249,.218),smoothstep(-6.,6.,vC.z));
   vec4 coat=uFossilArchiveReady==1?texture(uFossilArchive,archiveUV):vec4(palette,.56);
   vec3 normal=uPoints==1?vec3(0.,0.,1.):normalize(cross(dFdx(vView),dFdy(vView)));
   if(!gl_FrontFacing)normal=-normal;
   vec3 key=normalize(vec3(-.26,.4,1.));
   float lambert=max(0.,dot(normal,key));
   // Matte fossil continuation: diffuse relief only, with no moving specular hotspot.
   // The budget preview has larger facets. Keep its lighting gentle until native faces are resident.
   float relief=uGrid==1?1.:.18;
   vec3 archival=clamp(toLinear(coat.rgb)*mix(.94,.84+.16*lambert,relief),0.,1.);
   appearance=toSRGB(mix(archival,toLinear(sourcePhoto),photoWeight));
  }
  result=uPlane==1?vec4(boundaryTint(appearance,boundaryWeight,boundaryLine),coverage):vec4(mix(appearance,vec3(.048),ink*.94),1.);
  return;
 }
 if(uAppearance==11&&uPlane==1&&uCavityInward==1){
  vec3 uv=clamp((vSource-uFossilArchiveOrigin)/uFossilArchiveExtent,0.,1.);
  vec3 c=uFossilArchiveReady==1?texture(uFossilArchive,uv).rgb:vec3(.69);
  result=vec4(boundaryTint(c,boundaryWeight,boundaryLine),coverage);
  return;
 }
 if(uAppearance==11&&uPlane==0){
  vec3 uv=clamp((vSource-uFossilArchiveOrigin)/uFossilArchiveExtent,0.,1.);
  vec3 c=vec3(.69);
  if(uGrid==1&&uPhotoReady==1)c=toSRGB(vPhoto);
  else if(uFossilArchiveReady==1)c=texture(uFossilArchive,uv).rgb;
  result=vec4(mix(c,vec3(.048),ink*.94),1.);
  return;
 }
 if(uAppearance==12&&uPlane==0){
  vec3 c=texture(uArchivePalette,vec2((255.*vArchiveVM+.5)/256.,.5)).rgb;
  result=vec4(mix(c,vec3(.048),ink*.93),1.);
  return;
 }
 if(uAppearance==0&&uPlane==0){result=vec4(mix(toSRGB(vColour),vec3(.048),ink*.93),1.);return;}
 if(uPlane==1&&(uAppearance==0||uAppearance==1||uAppearance==6||uAppearance==8||uAppearance==9||uAppearance==12)){vec3 c=vec3(mask);if(uAppearance==6){vec3 dd=vSource-uMaskOrigin;vec2 cell=vec2(dot(dd,uMaskU),dot(dd,uMaskV))/uMaskSpacing,edge=min(fract(cell),1.-fract(cell));vec2 pixel=max(fwidth(cell),vec2(.0001));float zoomed=1.-smoothstep(.5,1.2,max(pixel.x,pixel.y));float grid=1.-smoothstep(.02,.075,min(edge.x,edge.y));c=mix(c,vec3(.23,.46,.52),grid*zoomed*.65);}result=vec4(boundaryTint(c,boundaryWeight,boundaryLine),coverage);return;}
 vec3 uvw=(vSource-uVolumeOrigin)/uVolumeExtent;bool inVolume=inCT(uvw);
 vec4 density=uVolumeReady==1&&inVolume&&intensityMode()?texture(uVolume,uvw):vec4(.72,.72,.72,1.);
 float value=ctValue(density,uvw,uVolumeReady==1&&inVolume);
 vec3 n=uPoints==1?vec3(0.,0.,1.):normalize(cross(dFdx(vView),dFdy(vView)));if(!gl_FrontFacing)n=-n;
 if(uVolumeReady==1&&inVolume&&(uAppearance==3)){
  vec3 grad=vec3(channel(texture(uVolume,uvw+vec3(uTexel.x,0.,0.)))-channel(texture(uVolume,uvw-vec3(uTexel.x,0.,0.))),channel(texture(uVolume,uvw+vec3(0.,uTexel.y,0.)))-channel(texture(uVolume,uvw-vec3(0.,uTexel.y,0.))),channel(texture(uVolume,uvw+vec3(0.,0.,uTexel.z)))-channel(texture(uVolume,uvw-vec3(0.,0.,uTexel.z))));
  if(length(grad)>.001){vec3 q=normalize(mat3(viewMatrix)*uR*grad);if(dot(q,n)<0.)q=-q;n=normalize(mix(n,q,.62));}
 }
 float light=uPlane==1?1.:.63+.37*abs(dot(n,normalize(vec3(-.35,.55,1.))));vec3 c;
 if(uAppearance==10&&(uPlane==0||uPlane==1&&uCavityInward==1)){
  vec3 crown=vec3(233.,224.,201.)/255.,neck=vec3(199.,174.,118.)/255.,root=vec3(82.,124.,130.)/255.;
  c=toLinear(mix(mix(root,neck,smoothstep(-.55,.55,lowerDistance)),crown,smoothstep(-.55,.55,upperDistance)))*(.85+.15*light);
 }
 else if(uAppearance==0||uAppearance==1||uAppearance==6||uAppearance==8||uAppearance==9||uAppearance==10)c=vec3(.89,.91,.88)*light;
 else if(uAppearance==2||uAppearance==7)c=toLinear(vec3(value))*(uPlane==1?1.:.93+.07*light);
 else if(uAppearance==4)c=toLinear(vec3(.20,.57,.70))*(.95+.05*light)*(.985+.03*value);
 else if(uAppearance==5){float delta=clamp((density.b-density.r)*255./12.,-1.,1.);c=toLinear(mix(vec3(.97),delta<0.?vec3(.14,.37,.83):vec3(.88,.22,.12),abs(delta)));}
 else{float t=clamp((value-.25)/.75,0.,1.);c=toLinear(mix(vec3(.055,.12,.27),vec3(.25,.78,.88),t))*light;if(uPlane==0)c+=vec3(.04)*pow(max(0.,dot(n,normalize(vec3(.3,.45,1.)))),mix(90.,15.,vRough));}
 vec3 colour=uPlane==1&&intensityMode()?ctTone(value,density):mix(toSRGB(clamp(c,0.,1.)),vec3(.048),ink*.92);
 result=vec4(uPlane==1?boundaryTint(colour,boundaryWeight,boundaryLine):colour,coverage);
}`;
function released(array,size,normal=false){const a=new THREE.BufferAttribute(array,size,normal);a.onUpload(()=>{a.array=null;});return a;}
function readonlyGeometry(position,index,colour,positionSize=3){
 const g=new THREE.BufferGeometry();g.setAttribute('position',released(position,positionSize));g.setAttribute('color',released(colour,3,true));g.setAttribute('photoColour',g.getAttribute('color'));g.setIndex(released(index,1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1);return g;
}

export class NativeEngine{
 constructor(config,hooks={}){
  this.config=config;setPersistence(config.persistent);this.hooks=hooks;this.size=50;this.rootLevel=1.3;this.transition=10;this.curvature=8;this.part='whole';this.gap=6;this.nav='rotate';this.sync=true;this.rulerFixed=true;this.rulerOffset={x:0,z:0};this.views=[];this.bundles=[];this.faces=0;this.ready=false;this.active=true;this.uploadQueue=[];this.photoQueue=[];this.photoReady=false;this.photoVertices=0;this.playing=false;this.dirty=true;this.lastFrame=performance.now();
  const checkpoint=graphicsCheckpoint();
  this.recovering=checkpoint==='allocating'||checkpoint==='interrupted';
  this.constrained=isConstrainedDevice();
  this.graphicsStarted=false;
  this.fullLoading=false;
  this.canvas=document.createElement('canvas');this.canvas.className='native-shared-canvas';this.canvas.hidden=true;this.canvas.setAttribute('aria-hidden','true');document.body.append(this.canvas);
  this.pointScene=new THREE.Scene();this.pointGroups=[];this.pointCount=0;this.scene=new THREE.Scene();this.rulerScene=new THREE.Scene();this.scale=cadRuler(config.ruler);this.rulerSupport=prepareCadRulerSupport(config.rulerMeasurement,config.geometry);this.rulerScene.add(this.scale);this.configureWood();this.planeScene=new THREE.Scene();this.motionScene=new THREE.Scene();
  const r=new THREE.Matrix3().set(...config.geometry.display_affine_R.flat()),inverse=r.clone().invert(),v=config.volume;
  const stub=new THREE.Data3DTexture(new Uint8Array([180,180,180,255]),1,1,1);stub.format=THREE.RGBAFormat;stub.type=THREE.UnsignedByteType;stub.needsUpdate=true;
  const mask=new THREE.DataTexture(new Uint8Array([255]),1,1,THREE.RedFormat);mask.needsUpdate=true;this.stubMask=mask;
  const guide=config.neckGuide;
  const depth=guide.depth_mm.map((row,i)=>[row[0],row[1],...(guide.original_contact_mm?.[i]||guide.heights_mm[i].slice(0,2))]);
  const neckTexture=new THREE.DataTexture(
   Float32Array.from([...guide.heights_mm,...depth].flat()),
   guide.heights_mm.length,2,THREE.RGBAFormat,THREE.FloatType
  );
  neckTexture.minFilter=neckTexture.magFilter=THREE.NearestFilter;
  neckTexture.needsUpdate=true;
  const bias=Array.isArray(v.scanSliceBias)&&v.scanSliceBias.length===v.shape_xyz[2]?v.scanSliceBias:[0];
  const sliceBias=new THREE.DataTexture(new Float32Array(bias),1,bias.length,THREE.RedFormat,THREE.FloatType);
  sliceBias.needsUpdate=true;
  const rgba=new THREE.DataTexture(new Uint8Array(4),1,1,THREE.RGBAFormat);
  rgba.needsUpdate=true;
  const depthMap=new THREE.DataTexture(new Float32Array([1e3]),1,1,THREE.RedFormat,THREE.FloatType);
  depthMap.needsUpdate=true;
  const archivePalette=config.archive?.turbo||Array.from({length:256},()=>[0,0,0]);
  const archiveTexture=new THREE.DataTexture(Uint8Array.from(archivePalette.flatMap(rgb=>[...rgb,255])),256,1,THREE.RGBAFormat);
  archiveTexture.minFilter=archiveTexture.magFilter=THREE.LinearFilter;
  archiveTexture.needsUpdate=true;
  this.uniforms={uArchivePalette:{value:archiveTexture},uFigurePhoto:{value:rgba},uFigureDepth:{value:depthMap},uFigurePhotoReady:{value:0},
   uFossilArchive:{value:stub.clone()},uFossilArchiveReady:{value:0},uPhotoReady:{value:0},uFossilArchiveOrigin:{value:new THREE.Vector3()},uFossilArchiveExtent:{value:new THREE.Vector3(1,1,1)},
   uFigurePhotoBounds:{value:new THREE.Vector4(0,0,1,1)},uCTSliceBias:{value:sliceBias},uRefineSurface:{value:1},uNeckGuide:{value:neckTexture},uPointSize:{value:2},uPoints:{value:0},uContour:{value:0},uTubeOverlay:{value:0},uTubeSlab:{value:0},uPalette100:{value:0},uContourCoverage:{value:1},uCavityInward:{value:0},uR:{value:r},uInvR:{value:inverse},uT:{value:new THREE.Vector3(...config.geometry.display_affine_T)},uOffset:{value:new THREE.Vector3()},uMotionOrigin:{value:new THREE.Vector3()},uMotionHalfExtent:{value:new THREE.Vector3()},uSize:{value:.5},uGrid:{value:0},uPackOrigin:{value:new THREE.Vector3()},uPackShift:{value:new THREE.Vector3()},uVolume:{value:stub},uMask:{value:mask},uVolumeOrigin:{value:new THREE.Vector3(...v.source_edge_origin_xyz_mm)},uVolumeExtent:{value:new THREE.Vector3(...v.shape_xyz.map(n=>n*v.display_spacing_mm))},uTexel:{value:new THREE.Vector3(...v.shape_xyz.map(n=>1/n))},uVolumeReady:{value:0},uAxis:{value:new THREE.Vector3(0,1,0)},uClip:{value:0},uSide:{value:1},uRoot:{value:1.3},uTransition:{value:10},uCurvature:{value:8},uMaskSpacing:{value:.018},uMaskU:{value:new THREE.Vector3(1,0,0)},uMaskV:{value:new THREE.Vector3(0,1,0)},uPCACenter:{value:new THREE.Vector3(...config.pca.center_scanner_mm)},uClipEnabled:{value:0},uNativeClip:{value:0},uPart:{value:0},uAppearance:{value:0},uPlane:{value:0},uMaskBefore:{value:1},uMaskOrigin:{value:new THREE.Vector3(...config.mask.scanner_origin_xyz_mm.map(x=>x-.009))},uMaskExtent:{value:new THREE.Vector3(config.mask.native_shape_zyx[2]*.018,config.mask.native_shape_zyx[1]*.018,.018)}};
  this.material=new THREE.RawShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:this.uniforms,glslVersion:THREE.GLSL3,side:THREE.DoubleSide,toneMapped:false,alphaToCoverage:true});
  this.configureMotionPlanes();
  try{
   this.worker=new Worker(new URL('./native-stream-r15.js?v=14',import.meta.url),{type:'module'});
   this.worker.onmessage=e=>{try{this.message(e.data);}catch(error){this.fail(error.message);}};
   this.worker.onerror=()=>this.fail('The native data worker stopped. Static renders and cavity videos remain available.');
  }catch{
   this.worker=null;
  }
  if(!this.worker||typeof DecompressionStream!=='function'||!globalThis.crypto?.subtle){
   this.unavailable='The browser lacks a required native data feature. Static renders and cavity videos remain available.';
  }else if(typeof WebGL2RenderingContext==='undefined'){
   this.unavailable='The browser lacks WebGL 2. Static renders and cavity videos remain available.';
  }else if(navigator.deviceMemory>0&&navigator.deviceMemory<=4){
   this.fullUnavailable='The complete mesh exceeds this device’s reported memory. The lighter 3D preview and CT videos remain available.';
  }
  this.canvas.addEventListener('webglcontextlost',e=>{
   if(this.unavailable)return;
   e.preventDefault();
   this.lost=true;
   this.fail('Graphics memory was released. The complete static images and CT videos remain available. A fresh 3D attempt can reuse the local source cache.');
  });
  this.resize=()=>{
   if(!this.renderer||this.failed)return;
   const w=innerWidth,h=innerHeight,dpr=Math.min(
    devicePixelRatio||1,this.constrained||this.quality==='balanced'?1.25:2,
    4096/Math.max(1,w),2160/Math.max(1,h));
   this.renderer.setPixelRatio(dpr);
   this.uniforms.uContourCoverage.value=Math.min(2.5,1.1*dpr);
   this.renderer.setSize(w,h,false);
   this.dirty=true;
  };
  window.addEventListener('resize',this.resize);
  window.addEventListener('scroll',()=>{this.dirty=true;},{passive:true});
  document.addEventListener('visibilitychange',()=>{
   this.active=!document.hidden;
   if(this.active){this.lastFrame=performance.now();this.dirty=true;}
  });
  window.addEventListener('pagehide',event=>{if(!event.persisted&&(this.fullLoading||this.ready)&&!this.failed&&!this.restartingStatic)graphicsCheckpoint(null);});
 }
 start(){
  this.worker?.postMessage({type:'init',config:{...this.config,constrained:this.constrained}});
  this.worker?.postMessage({type:'cache-status'});
  if(this.unavailable){
   this.hooks.graphicsState?.('unavailable');
   this.hooks.note?.(this.unavailable);
   return;
  }
  this.hooks.graphicsState?.('waiting');
  if(typeof IntersectionObserver==='function'){
   this.previewObserver=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))this.loadPreview();
   },{rootMargin:'400px'});
   this.views.filter(v=>!v.requiresFullSurface).forEach(v=>this.previewObserver.observe(v.element));
  }else{
   this.loadPreview();
  }
 }
 prepareCache(){this.worker?.postMessage({type:'cache-only'});}
 returnToStatic(){this.restartingStatic=true;graphicsCheckpoint(null);location.reload();}
 startGraphics(){
  if(this.graphicsStarted)return true;
  if(this.failed||this.lost||this.unavailable)return false;
  try{
   const options={alpha:true,antialias:!this.constrained,powerPreference:'default'};
   const gl=this.canvas.getContext('webgl2',options);
   if(!gl){
    this.unavailable='WebGL 2 is unavailable. Reference images and CT videos can still be used.';
    this.hooks.graphicsState?.('unavailable');
    this.hooks.note?.(this.unavailable);
    return false;
   }
   const debugInfo=gl.getExtension('WEBGL_debug_renderer_info');
   const rendererName=debugInfo?gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL):'';
   if(/swiftshader|llvmpipe|software rasterizer/i.test(rendererName))this.fullUnavailable='This browser uses software 3D rendering. Use the lighter preview to rotate the tooth.';
   this.sectionVolumeUnavailable=gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)<Math.max(...this.config.volume.shape_xyz);
   this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,context:gl,...options});
   this.renderer.autoClear=false;this.renderer.sortObjects=false;
   this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;this.renderer.info.autoReset=false;
   this.renderer.debug.onShaderError=(gl,p,vs,fs)=>this.fail('Graphics shader: '+[gl.getProgramInfoLog(p),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join(' '));
   this.graphicsStarted=true;
   this.canvas.hidden=false;
   this.resize();
   this.tick();
   return true;
  }catch(error){
   this.fail(error.message);
   return false;
  }
 }
 loadPreview(){
  this.previewObserver?.disconnect();
  if(this.preview||this.previewLoading||this.fullLoading||this.ready||!this.startGraphics())return;
  this.previewLoading=true;
  this.hooks.graphicsState?.('preview-loading');
  this.worker.postMessage({type:'load-preview'});
 }
 loadSectionVolume(){
  if(!this.worker||this.failed||this.lost||!this.startGraphics()||this.sectionVolumeUnavailable)return false;
  if(!this.uniforms.uVolumeReady.value&&!this.sectionVolumeLoading){
   this.sectionVolumeError=null;
   this.sectionVolumeLoading=true;
   this.worker.postMessage({type:'load-volume'});
  }
  return true;
 }
 loadFull3D(){
  if(this.failed||this.lost){this.returnToStatic();return;}
  if(this.ready||this.fullLoading||!this.startGraphics())return;
  if(this.fullUnavailable){
   this.loadPreview();
   this.hooks.note?.(this.fullUnavailable);
   return;
  }
  this.previewObserver?.disconnect();
  this.fullLoading=true;
  graphicsCheckpoint('allocating');
  this.hooks.graphicsState?.('loading');
  this.worker.postMessage({type:'load-geometry',sectionVolumeAvailable:!this.sectionVolumeUnavailable});
 }
 addView(element,options={}){
  const view={element,mode:options.mode??0,cut:options.cut??'none',cutValue:0,flip:1,showPlane:false,maskBefore:true,contours:true,peakRule:'tail99',mesh:'surface',static:false,requiresFullSurface:options.requiresFullSurface??false};
  view.camera=new THREE.OrthographicCamera(-60,60,60,-60,.01,3000);view.camera.up.set(0,0,1);
  const hit=element.querySelector('.native-hit-area');
  view.controls=new OrbitControls(view.camera,hit);
  view.controls.enableDamping=true;view.controls.dampingFactor=.14;
  view.controls.screenSpacePanning=true;view.controls.minZoom=.4;
  view.controls.zoomToCursor=true;
  // Leave room below the float32 projection's precision limit.
  view.controls.maxZoom=2**22;
  view.controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
  view.controls.addEventListener('change',()=>{this.dirty=true;if(this.sync&&!this.syncing&&!view.sectionOnly)this.synchronize(view);});
  view.fallback=on=>{
   const showing=Boolean(on||(!this.ready&&(!this.preview||view.requiresFullSurface))||this.failed||this.lost||view.appearancePending);
   view.posterVisible=showing;
   if(showing)view.stars?.(false,this.uniforms,false);
   element.classList.toggle('native-poster-visible',showing);
   for(const layer of element.querySelectorAll('.native-stage-poster,.native-stage-ruler')){
    if(showing)layer.style.removeProperty('display');
    else layer.style.setProperty('display','none','important');
   }
   hit.tabIndex=showing?-1:0;
   view.controls.enabled=!showing&&this.nav!=='slice';
  };
  if(typeof ResizeObserver==='function'){
   view.observer=new ResizeObserver(()=>{this.fit(view);this.dirty=true;});
   view.observer.observe(element);
  }
  this.views.push(view);this.navigation(this.nav);view.fallback(true);this.camera(view,'front');this.bindRulerDrag(view);this.bindSliceDrag(view);
  if(typeof IntersectionObserver==='function'){
   view.intersection=new IntersectionObserver(()=>this.dirty=true);
   view.intersection.observe(element);
  }
  return view;
 }
 alignSection(v){
  const frame=this.motionFrames[v.cut];
  if(!frame)return;
  const {uR,uT}=this.uniforms;
  const center=frame.origin.clone().applyMatrix3(uR.value).add(uT.value);
  center.z-=CENTRE;
  center.multiplyScalar(this.size/100);
  const normal=frame.normal.clone().applyMatrix3(uR.value).normalize();
  v.camera.up.copy(frame.up).applyMatrix3(uR.value).normalize();
  v.controls.target.copy(center);
  v.camera.position.copy(center).addScaledVector(normal,350);
  v.camera.zoom=1;
  v.controls.update();
  this.fit(v);
  this.dirty=true;
 }
 setObliqueFrame(frame){
  const vector=values=>new THREE.Vector3(...values);
  this.motionFrames.oblique={origin:this.uniforms.uPCACenter.value.clone(),
      normal:vector(frame.normal),side:vector(frame.u),up:vector(frame.v),
      half:[Math.max(...frame.u_range_mm.map(Math.abs)),Math.max(...frame.v_range_mm.map(Math.abs)),0],scale:1,canonical:false};
 }
 fit(v){
  const bounds=v.element.getBoundingClientRect();
  if(bounds.width<1||bounds.height<1)return;
  const aspect=bounds.width/bounds.height;
  const size=this.size;
  const frame=v.sectionOnly&&this.motionFrames[v.cut];
  const rulerBounds=v.sectionOnly?null:projectCadTooth(v.camera,v.controls.target,size,this.rulerSupport);
  let height=Math.max(size*1.26,(size*.9+20)/aspect,fitCadProjection(rulerBounds,aspect));
  if(frame){
   const transform=this.uniforms.uR.value;
   const side=frame.side.clone().applyMatrix3(transform).length()*frame.half[0];
   const up=frame.up.clone().applyMatrix3(transform).length()*frame.half[1];
   height=Math.max(size*.61,2.18*(size/100)*Math.max(side/aspect,up));
  }
  v.camera.left=-height*aspect/2;
  v.camera.right=-v.camera.left;
  v.camera.top=height/2;
  v.camera.bottom=-height/2;
  v.camera.updateProjectionMatrix();
 }
 camera(v,pose){if(v.sectionOnly&&this.motionFrames[v.cut]){this.alignSection(v);return;}v.camera.up.set(0,0,1);const yaw=pose==='front'?Math.PI:pose==='reverse'?0:Math.PI-.49,pitch=pose==='oblique'?.2:0;v.controls.target.set(0,0,0);v.camera.position.set(Math.sin(yaw)*Math.cos(pitch)*350,-Math.cos(yaw)*Math.cos(pitch)*350,Math.sin(pitch)*350);v.camera.zoom=1;v.controls.update();this.fit(v);this.dirty=true;}
 synchronize(v){this.syncing=true;for(const o of this.views){if(o===v||o.sectionOnly)continue;o.camera.position.copy(v.camera.position);o.camera.quaternion.copy(v.camera.quaternion);o.camera.zoom=v.camera.zoom;o.controls.target.copy(v.controls.target);o.camera.updateProjectionMatrix();o.controls.update();}this.syncing=false;}
 navigation(mode){this.nav=mode;for(const v of this.views){v.controls.enabled=mode!=='slice'&&!v.element.classList.contains('native-poster-visible');v.controls.mouseButtons.LEFT=mode==='pan'?THREE.MOUSE.PAN:THREE.MOUSE.ROTATE;v.controls.touches.ONE=mode==='pan'?THREE.TOUCH.PAN:THREE.TOUCH.ROTATE;}}
 ruler(v){
  const bounds=projectCadTooth(v.camera,v.controls.target,this.size,this.rulerSupport);
  placeCadRuler(this.scale,v.camera,v.controls.target,bounds,this.size,this.rulerOffset);
 }
 bindRulerDrag(v){
  const hit=v.element.querySelector('.native-hit-area'),ray=new THREE.Raycaster();let drag=null;
  const cast=e=>{const r=hit.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),v.camera);};
  hit.addEventListener('pointerdown',e=>{if(v.sectionOnly||this.rulerFixed||e.button!==0)return;v.camera.updateMatrixWorld();
   this.ruler(v);cast(e);
   const rulerPoint=this.scale.worldToLocal(ray.ray.intersectPlane(
    new THREE.Plane().setFromNormalAndCoplanarPoint(v.camera.getWorldDirection(new THREE.Vector3()),this.scale.position),
    new THREE.Vector3())||new THREE.Vector3(1e9,1e9,1e9));
   const rulerMargin=3/v.camera.zoom;
   if(rulerPoint.x< -5-rulerMargin||rulerPoint.x>5+rulerMargin||rulerPoint.z< -5-rulerMargin||rulerPoint.z>55+rulerMargin)return;const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(v.camera.getWorldDirection(new THREE.Vector3()),this.scale.position),point=ray.ray.intersectPlane(plane,new THREE.Vector3());if(!point)return;drag={id:e.pointerId,plane,point,offset:{...this.rulerOffset},right:new THREE.Vector3().setFromMatrixColumn(v.camera.matrixWorld,0),up:new THREE.Vector3().setFromMatrixColumn(v.camera.matrixWorld,1)};v.controls.enabled=false;hit.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();},true);
  hit.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;cast(e);const q=ray.ray.intersectPlane(drag.plane,new THREE.Vector3());if(q){q.sub(drag.point);this.rulerOffset.x=drag.offset.x+q.dot(drag.right);this.rulerOffset.z=drag.offset.z+q.dot(drag.up);this.hooks.rulerMoved?.({...this.rulerOffset});this.dirty=true;}e.preventDefault();e.stopImmediatePropagation();},true);
  const end=e=>{if(drag?.id!==e.pointerId)return;drag=null;v.controls.enabled=this.nav!=='slice';e.stopImmediatePropagation();};
  for(const event of ['pointerup','pointercancel','lostpointercapture'])hit.addEventListener(event,end,true);
 }
 setPart(part,level=this.rootLevel,gap=this.gap,transition=this.transition,curvature=this.curvature){this.part=part;this.rootLevel=level;this.gap=gap;this.transition=transition;this.curvature=curvature;this.views.forEach(v=>this.fit(v));this.dirty=true;}
 setSize(size, usePaperColours=false){
  const palette100=size===100&&!usePaperColours?1:0;
  if(size===this.size&&this.uniforms.uPalette100.value===palette100)return;
  this.size=size;
  this.uniforms.uSize.value=size/100;
  this.uniforms.uPalette100.value=palette100;
  this.views.forEach(view=>this.fit(view));
  this.dirty=true;
  if(this.ready)this.hooks.colourComplete?.();
 }
 message(d){
  if(this.failed&&['preview','bundle','photo-bundle','photo-complete','volume','progress','geometry-complete'].includes(d.type))return;
  if(d.type==='preview'){
   this.previewLoading=false;
   if(!this.ready&&!this.preview)this.makePreview(d.buffer,d.archive);
  }
  else if(d.type==='preview-error'){
   this.previewLoading=false;
   if(!this.fullLoading&&!this.ready)this.hooks.graphicsState?.('preview-error');
   this.hooks.note?.('The light 3D preview could not be loaded. Reload to try again.');
  }
  else if(d.type==='bundle'){const p=arrays(d.buffer),group=new THREE.Group();group.visible=false;let count=0,archiveOffset=0;
   const archive=d.archive?new Uint8Array(d.archive):null;
   if(this.config.archive&&(!archive||archive.length!==p.header.meshlets.reduce((sum,m)=>sum+m.vertices,0)))throw Error('Archive stress coverage does not match the native meshlets');
   for(const m of p.header.meshlets){const prefix=m.prefix,position=p.out[prefix+'_grid'],index=p.out[prefix+'_index'],colour=p.out[prefix+'_c50'],colour100=p.out[prefix+'_c100'],rough=p.out[prefix+'_rough'];if(position.length!==m.vertices*3||index.length!==m.triangles*3||m.source_first_face!==p.header.source_first_face+count)throw Error('Native meshlet coverage mismatch');if(colour.length!==m.vertices*3||colour100.length!==m.vertices*3||rough.length!==m.vertices)throw Error('Native meshlet attribute length mismatch');const grid=packNativeGrid(position,rough),geometry=readonlyGeometry(grid.packed,index,colour,2),mesh=new THREE.Mesh(geometry,this.material);geometry.setAttribute('color100',released(new Uint8Array(colour100),3,true));if(archive){geometry.setAttribute('archiveStress',released(archive.subarray(archiveOffset,archiveOffset+m.vertices),1,true));archiveOffset+=m.vertices;}this.bindPackedGrid(mesh,grid);mesh.frustumCulled=false;mesh.userData.nativeFaceCount=m.triangles;group.add(mesh);count+=m.triangles;}
   if(count!==p.header.triangles)throw Error('Native bundle face count mismatch');this.scene.add(group);const points=new THREE.Group();points.visible=false;for(const mesh of group.children){const g=new THREE.BufferGeometry();for(const name of['position','color','photoColour','color100','archiveStress']){const attr=mesh.geometry.getAttribute(name);if(attr)g.setAttribute(name,attr);};g.boundingSphere=mesh.geometry.boundingSphere;const point=new THREE.Points(g,this.material);point.onBeforeRender=mesh.onBeforeRender;point.frustumCulled=false;points.add(point);this.pointCount+=mesh.geometry.getAttribute('position').count;}this.pointGroups[d.id]=points;this.pointScene.add(points);this.bundles[d.id]=group;this.uploadQueue.push({group,id:d.id,faces:count});this.dirty=true;
  }else if(d.type==='photo-bundle'){const p=arrays(d.buffer),group=this.bundles[d.id],points=this.pointGroups[d.id];if(!group)throw Error('Photo field has no native geometry');for(let j=0;j<p.header.meshlets.length;j++){const m=p.header.meshlets[j],rgb=p.out[m.prefix+'_cnatural'];if(!rgb||rgb.length!==group.children[j].geometry.getAttribute('position').count*3)throw Error('Photo colour correspondence mismatch');let a=group.children[j].geometry.getAttribute('photoColour');if(a===group.children[j].geometry.getAttribute('color'))a=released(new Uint8Array(rgb),3,true);else{a.array=new Uint8Array(rgb);a.needsUpdate=true;}group.children[j].geometry.setAttribute('photoColour',a);points.children[j].geometry.setAttribute('photoColour',a);this.photoVertices+=a.count;}this.photoQueue.push({group,id:d.id});this.dirty=true;}
  else if(d.type==='photo-complete'){if(this.photoVertices!==this.pointCount)return this.fail('Photo vertex coverage mismatch');this.photoReady=true;this.uniforms.uPhotoReady.value=1;this.resolvePhoto?.();this.hooks.photoReady?.();this.dirty=true;}
  else if(d.type==='volume')this.setVolume(d.buffer);
  else if(d.type==='volume-error'){this.sectionVolumeLoading=false;this.sectionVolumeError=d.message;this.hooks.volumeError?.();this.hooks.note?.('CT intensity preview: '+d.message);}
  else if(d.type==='mask')this.setMask(d);
  else if(d.type==='mask-error'){this.hooks.maskError?.(d);}
  else if(d.type==='progress')this.hooks.progress?.(d);
  else if(d.type==='geometry-complete'){
   if(this.faces!==NATIVE_FACES)return this.fail('Complete native face count mismatch');
   this.ready=true;
   this.fullLoading=false;
   this.bundles.forEach(g=>g.visible=true);
   this.pointGroups.forEach(g=>g.visible=true);
   if(this.preview){
    this.scene.remove(this.preview);
    this.preview.geometry.dispose();
    this.preview=null;
   }
   this.views.forEach(view=>view.fallback(view.static));
   graphicsCheckpoint('active');
   this.hooks.graphicsState?.('ready');
   this.hooks.ready?.(d);
   this.dirty=true;
  }
  else if(d.type==='cache-progress'||d.type==='cache-ready'){this.cacheReport=d;this.hooks.cache?.(d);}
  else if(d.type==='cache-warning')this.hooks.cacheWarning?.(d.message);
  else if(d.type==='natural-error'){this.rejectPhoto?.(Error(d.message));this.photoPromise=null;this.hooks.note?.('Natural colour source unavailable: '+d.message);}
  else if(d.type==='error')this.fail(d.message);else if(d.type.endsWith('-error'))this.hooks.note?.(d.message);
 }
 bindPackedGrid(object,{origin,shifts}){
  object.onBeforeRender=()=>{
   this.uniforms.uPackOrigin.value.fromArray(origin);
   this.uniforms.uPackShift.value.fromArray(shifts);
   this.material.uniformsNeedUpdate=true;
  };
 }
 makePreview(buffer,archive){
  const {header,out}=arrays(buffer);
  const geometry=readonlyGeometry(new Float32Array(out.positions),new Uint32Array(out.indices),new Uint8Array(out.colors50));
  geometry.setAttribute('color100',released(new Uint8Array(out.colors100),3,true));
  if(this.config.archive){
   if(!archive||archive.byteLength!==geometry.getAttribute('position').count)throw Error('Archive stress preview coverage mismatch');
   geometry.setAttribute('archiveStress',released(new Uint8Array(archive),1,true));
  }
  this.preview=new THREE.Mesh(geometry,this.material);
  this.preview.frustumCulled=false;
  this.preview.userData.faces=header.triangles;
  this.scene.add(this.preview);
  this.views.forEach(view=>view.fallback(view.static));
  if(!this.fullLoading)this.hooks.graphicsState?.('preview');
  this.hooks.preview?.(header.triangles);
  this.dirty=true;
 }
 setVolume(buffer){
  const {out}=arrays(buffer),shape=this.config.volume.shape_xyz;
  if(out.rgba?.byteLength!==4*shape[0]*shape[1]*shape[2])throw Error('Incorrect registered CT intensity dimensions');
  const texture=new THREE.Data3DTexture(out.rgba,...shape);
  texture.format=THREE.RGBAFormat;
  texture.type=THREE.UnsignedByteType;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.unpackAlignment=1;
  texture.needsUpdate=true;
  texture.onUpdate=()=>{texture.image.data=null;};
  this.uniforms.uVolume.value.dispose();
  this.uniforms.uVolume.value=texture;
  this.uniforms.uVolumeReady.value=1;
  this.sectionVolumeLoading=false;
  this.hooks.volumeReady?.();
  this.dirty=true;
 }
 setMask(d){
  const view=this.views.find(v=>v.element.id===d.target);if(!view||!this.graphicsStarted||this.failed){this.hooks.mask?.(d);return;}if(d.request_id!==undefined&&d.request_id!==view.maskTicket)return;
  view.maskTexture?.dispose();const rgba=new Uint8Array(d.data.length*4);for(let i=0;i<d.data.length;i++){const k=i*4,flags=d.overlay?.[i]||0;rgba[k]=d.data[i];rgba[k+1]=(flags&2)?255:0;rgba[k+2]=(flags&4)?255:0;rgba[k+3]=d.blend?.[i]||0;}const texture=new THREE.DataTexture(rgba,d.width,d.height,THREE.RGBAFormat);texture.minFilter=texture.magFilter=THREE.NearestFilter;texture.unpackAlignment=1;texture.needsUpdate=true;texture.onUpdate=()=>{texture.image.data=null;};view.maskTexture=texture;view.maskRecord={...d,data:null,overlay:null,blend:null};view.maskKey=view.sectionKey;
  if(view.nativePlane){this.planeScene.remove(view.nativePlane);view.nativePlane.geometry.dispose();}
  const origin=d.plane_origin_mm,u=d.u,v=d.v,ww=d.width*d.sampling_mm,hh=d.height*d.sampling_mm,R=this.uniforms.uR.value,T=this.uniforms.uT.value;
  const points=[[0,0],[ww,0],[ww,hh],[0,hh]].flatMap(([x,y])=>new THREE.Vector3(...origin.map((p,i)=>p+u[i]*x+v[i]*y)).applyMatrix3(R).add(T).toArray()),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setAttribute('color',new THREE.Uint8BufferAttribute(new Uint8Array(12).fill(255),3,true));geometry.setAttribute('photoColour',geometry.getAttribute('color'));geometry.setAttribute('nativeRoughness',new THREE.Uint8BufferAttribute(new Uint8Array(4),1));geometry.setIndex([0,1,2,0,2,3]);view.nativePlane=new THREE.Mesh(geometry,this.material);view.nativePlane.frustumCulled=false;view.nativePlane.visible=false;this.planeScene.add(view.nativePlane);this.hooks.mask?.(d);this.dirty=true;
 }
 bindSliceDrag(view){
  const hit=view.element.querySelector('.native-hit-area');let drag=null;
  hit.addEventListener('pointerdown',e=>{
   if(drag||this.nav!=='slice'||e.button!==0||view.cut==='none')return;
   drag={id:e.pointerId,y:e.clientY};hit.setPointerCapture(e.pointerId);
   this.hooks.cutStart?.(view);
   e.preventDefault();e.stopImmediatePropagation();
  },true);
  hit.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   const delta=(drag.y-e.clientY)/Math.max(1,hit.clientHeight);drag.y=e.clientY;
   this.hooks.cutMoved?.(view,delta);
   e.preventDefault();e.stopImmediatePropagation();
  },true);
  const end=e=>{
   if(drag?.id!==e.pointerId)return;
   drag=null;this.hooks.cutEnd?.(view);
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])hit.addEventListener(event,end,true);
 }
 configureMotionPlanes(){
  const u=this.uniforms;
  const half=u.uVolumeExtent.value.clone().multiplyScalar(.5);
  const centre=u.uVolumeOrigin.value.clone().add(half);
  const makeFrame=(origin,normal,side,up,scale=1,canonical=false)=>{
   const delta=centre.clone().sub(origin);
   const extent=d=>Math.abs(delta.dot(d))+Math.abs(d.x)*half.x+Math.abs(d.y)*half.y+Math.abs(d.z)*half.z;
   return {origin,normal,side,up,half:[extent(side),extent(up),0],scale,canonical};
  };
  const vector=xyz=>new THREE.Vector3(...xyz);
  this.motionFrames={};
  for(const frame of this.config.pca.axes){
   this.motionFrames['pca'+frame.axis]=makeFrame(u.uPCACenter.value.clone(),vector(frame.normal),vector(frame.u),vector(frame.v));
  }
  const scannerZ=this.config.mask.scanner_origin_xyz_mm[2];
  this.motionFrames.native=makeFrame(new THREE.Vector3(centre.x,centre.y,scannerZ),
   new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),.018);
  // Match the canonical clip equations when a physical X/Y/Z cut is selected.
  const inverse=u.uInvR.value;
  const canonicalOrigin=new THREE.Vector3(0,0,CENTRE).sub(u.uT.value).applyMatrix3(inverse);
  const scannerAxes=[[1,0,0],[0,1,0],[0,0,1]].map(d=>vector(d).applyMatrix3(inverse));
  for(const [i,key] of ['x','y','z'].entries()){
   const axis=scannerAxes[i],side=scannerAxes[(i+1)%3],up=scannerAxes[(i+2)%3];
   this.motionFrames[key]=makeFrame(canonicalOrigin,axis.clone().normalize(),
    side.clone().normalize(),up.clone().normalize(),axis.length(),true);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  const colour=new THREE.Uint8BufferAttribute(new Uint8Array(12).fill(255),3,true);
  geometry.setAttribute('color',colour);
  geometry.setAttribute('photoColour',colour);
  geometry.setAttribute('nativeRoughness',new THREE.Uint8BufferAttribute(new Uint8Array(4),1));
  geometry.setIndex([0,1,2,0,2,3]);
  const plane=new THREE.Mesh(geometry,this.material);
  plane.frustumCulled=false;
  this.motionScene.add(plane);
 }
 drawMotionPlane(view,passes){
  const frame=this.motionFrames[view.cut],u=this.uniforms;
  const offset=view.cutValue*frame.scale/(frame.canonical?this.size/100:1);
  u.uMotionOrigin.value.copy(frame.origin).addScaledVector(frame.normal,offset);
  u.uMotionHalfExtent.value.set(...frame.half);
  for(const [part,z] of passes){
   this.configure(view,part,z);
   u.uAppearance.value=sectionAppearance(view);
   u.uMaskU.value.copy(frame.side);
   u.uMaskV.value.copy(frame.up);
   u.uPlane.value=2;
   u.uPoints.value=0;
   u.uGrid.value=2;
   this.material.uniformsNeedUpdate=true;
   this.renderer.render(this.motionScene,view.camera);
  }
 }
 configureWood(){
  const board=this.scale.children.find(m=>m.name==='Warm white scale board');this.scaleBoard=board;this.whiteMaterial=board.material;this.woodMaterial=board.material.clone();this.woodMaterial.color.set('#ffffff');
  this.woodMaterial.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 vWoodP;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWoodP=position;');shader.fragmentShader='varying vec3 vWoodP;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float bend=sin(vWoodP.z*.29)*.55+sin(vWoodP.z*.071+2.)*1.6;float knot=exp(-pow((vWoodP.z-17.)/4.,2.))*sin(vWoodP.x*1.2)*2.1;float grain=sin((vWoodP.x+bend+knot)*9.+sin(vWoodP.z*2.7)*.4);float fine=sin(vWoodP.x*63.+sin(vWoodP.z*4.1)*.7);float stain=.5+.5*sin(vWoodP.z*.16+sin(vWoodP.x*.43));vec3 oak=mix(vec3(.56,.35,.16),vec3(.91,.78,.53),.63+.13*grain+.035*fine+.09*stain);diffuseColor.rgb*=pow(oak,vec3(2.2));`);};this.woodMaterial.customProgramCacheKey=()=> 'megalodon-cad-uneven-oak-r15';
 }
 setWood(enabled){this.scaleBoard.material=enabled?this.woodMaterial:this.whiteMaterial;this.dirty=true;}
 zoom(v,level){v.camera.zoom=level;v.camera.updateProjectionMatrix();v.controls.update();if(this.sync)this.synchronize(v);this.dirty=true;}
 setFigurePhoto(size,bounds,rgba,depth){
  const colour=new THREE.DataTexture(rgba,...size,THREE.RGBAFormat);
  colour.needsUpdate=true;
  const distance=new THREE.DataTexture(depth,...size,THREE.RedFormat,THREE.FloatType);
  distance.needsUpdate=true;
  const uniforms=this.uniforms;
  uniforms.uFigurePhoto.value.dispose();
  uniforms.uFigureDepth.value.dispose();
  uniforms.uFigurePhoto.value=colour;
  uniforms.uFigureDepth.value=distance;
  uniforms.uFigurePhotoBounds.value.fromArray(bounds);
  uniforms.uFigurePhotoReady.value=1;
  this.dirty=true;
 }
 setFossilArchive(record,rgba){
  const texture=new THREE.Data3DTexture(rgba,...record.size);
  texture.format=THREE.RGBAFormat;
  texture.type=THREE.UnsignedByteType;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.unpackAlignment=1;
  texture.needsUpdate=true;
  texture.onUpdate=()=>{texture.image.data=null;};
  this.uniforms.uFossilArchive.value.dispose();
  this.uniforms.uFossilArchive.value=texture;
  this.uniforms.uFossilArchiveOrigin.value.fromArray(record.origin_mm_xyz);
  this.uniforms.uFossilArchiveExtent.value.fromArray(record.extent_mm_xyz);
  this.uniforms.uFossilArchiveReady.value=1;
  this.dirty=true;
 }
 ensureNatural(){if(this.photoReady)return Promise.resolve();if(!this.ready)return Promise.reject(Error('Complete native geometry is still preparing'));if(!this.photoPromise){this.photoVertices=0;this.photoPromise=new Promise((resolve,reject)=>{this.resolvePhoto=resolve;this.rejectPhoto=reject;this.worker.postMessage({type:'natural'});});}return this.photoPromise;}
 requestMask(z,view){if(!view.exteriorSection&&(view.sectionOnly||view.showPlane))this.loadSectionVolume();view.maskTicket=(view.maskTicket||0)+1;this.worker.postMessage({type:'mask',axis:'native',z,target:view.element.id,peak_rule:view.peakRule,request_id:view.maskTicket});}
 requestSection(axis,offset_mm,sampling_mm,view,frame){if(!view.exteriorSection&&(view.sectionOnly||view.showPlane))this.loadSectionVolume();view.maskTicket=(view.maskTicket||0)+1;this.worker.postMessage({type:'section',axis,offset_mm,sampling_mm,frame,target:view.element.id,peak_rule:view.peakRule,request_id:view.maskTicket});}
 configure(v,part=0,offset=0){const u=this.uniforms;u.uTubeOverlay.value=0;u.uTubeSlab.value=0;u.uCavityInward.value=v.cavityDisplay==='inward'?1:0;u.uContour.value=!v.contours?0:v.peakRule==='conservative6MAD'?2:1;u.uPoints.value=v.mesh==='vertices'&&this.ready?1:0;u.uAppearance.value=v.mode;u.uPart.value=part;u.uRoot.value=this.rootLevel;u.uTransition.value=this.transition;u.uCurvature.value=this.curvature;const m=v.maskRecord;u.uMask.value=v.maskTexture||this.stubMask;if(m){u.uMaskOrigin.value.set(...m.plane_origin_mm);u.uMaskU.value.set(...m.u);u.uMaskV.value.set(...m.v);u.uMaskExtent.value.set(m.width*m.sampling_mm,m.height*m.sampling_mm,m.sampling_mm);u.uMaskSpacing.value=m.sampling_mm;}u.uOffset.value.set(0,0,offset);u.uPlane.value=0;u.uGrid.value=this.ready?1:0;u.uSize.value=this.size/100;u.uMaskBefore.value=v.maskBefore?1:0;u.uClipEnabled.value=v.cut==='none'?0:1;const pca=v.cut==='oblique'?v.userFrame:v.cut.startsWith('pca')?this.config.pca.axes[Number(v.cut.slice(3))-1]:null;u.uNativeClip.value=pca?2:v.cut==='native'?1:0;if(pca)u.uAxis.value.set(...pca.normal);else u.uAxis.value.set(v.cut==='x'?1:0,v.cut==='y'?1:0,v.cut==='z'?1:0);u.uClip.value=pca?v.cutValue:v.cut==='native'?this.config.mask.scanner_origin_xyz_mm[2]+v.cutValue*.018:v.cutValue/(this.size/100);u.uSide.value=v.flip;this.material.uniformsNeedUpdate=true;}
 upload(group){
  const visible=this.bundles.map(g=>g.visible);this.bundles.forEach(g=>g.visible=false);const priorPreview=this.preview?.visible;if(this.preview)this.preview.visible=false;group.visible=true;
  const v=this.views[0];this.configure({...v,mode:0,cut:'none'});this.uniforms.uGrid.value=1;this.uniforms.uPart.value=0;this.uniforms.uOffset.value.set(0,0,0);this.renderer.setScissorTest(true);this.renderer.setViewport(0,0,1,1);this.renderer.setScissor(0,0,1,1);this.renderer.setClearColor(0,0);this.renderer.clear(true,true,true);this.renderer.render(this.scene,v.camera);
  this.bundles.forEach((g,i)=>g.visible=visible[i]);group.visible=this.ready;if(this.preview)this.preview.visible=priorPreview;
  if(this.renderer.getContext().getError()!==0)throw Error('Graphics buffer allocation failed');
 }
 async setMicrotubes(view,visible){
  view.microtubesRequested=Boolean(visible);
  if(!visible){
   view.microtubes=false;
   view.element.dataset.microtubes='off';
   delete view.element.dataset.microtubeCount;
   this.dirty=true;
   return null;
  }
  this.microtubePromise??=loadMicrotubes(this.uniforms.uR.value,this.uniforms.uT.value,this.material)
   .catch(error=>{this.microtubePromise=null;throw error;});
  const asset=await this.microtubePromise;
  if(!view.microtubesRequested)return null;
  this.microtubeScene=asset.scene;this.tubeCatalogue=asset.record;
  view.microtubes=true;
  view.element.dataset.microtubes='on';
  view.element.dataset.microtubeCount=String(asset.record.survey.traces_displayed);
  this.dirty=true;
  return asset.record;
 }
 async setCavityAtlas(view,mode){
  if(!['off','volume','shape','depth'].includes(mode))throw Error('Unknown native cavity atlas mode');
  view.cavityAtlasRequested=mode;
  if(mode==='off'){
   view.cavityAtlasMode=null;
   this.dirty=true;
   return null;
  }
  if(this.failed||this.lost||!this.startGraphics())throw Error('Native 3D is unavailable on this device');
  this.loadPreview();
  try{
   this.cavityAtlasPromise??=createCavityVolume(this,CENTRE)
    .catch(error=>{this.cavityAtlasPromise=null;throw error;});
   const atlas=await this.cavityAtlasPromise;
   if(view.cavityAtlasRequested!==mode)return null;
   this.cavityAtlas=atlas;
   view.cavityAtlasMode=mode;
   this.dirty=true;
   return atlas.record;
  }catch(error){
   if(view.cavityAtlasRequested===mode)view.cavityAtlasMode=null;
   this.dirty=true;
   throw error;
  }
 }
 render(v){
  if(v.element.closest('details:not([open])'))return;
  const r=v.element.getBoundingClientRect();if(v.posterVisible||r.width<1||r.height<1||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return;
  this.renderer.setViewport(r.left,innerHeight-r.bottom,r.width,r.height);this.renderer.setScissor(Math.max(0,r.left),Math.max(0,innerHeight-r.bottom),Math.min(r.right,innerWidth)-Math.max(0,r.left),Math.min(r.bottom,innerHeight)-Math.max(0,r.top));this.renderer.setScissorTest(true);this.renderer.setClearColor(v.sectionOnly?0x0b1921:0,v.sectionOnly?1:0);
  this.renderer.clear(true,true,true);this.renderer.info.reset();
  v.element.dataset.nativeLayer=v.sectionOnly?'section':'surface';
  const outline={whole:0,root:-1,crown:1,transition:2,split:2}[this.part]??0;
  const passes=[[v.sectionOnly?0:outline,0]];
  const atlas=v.cavityAtlasMode&&(!v.sectionOnly||v.cut!=='none')?this.cavityAtlas:null;
  const tubes=Boolean(v.microtubes&&this.microtubeScene);
  const ghostTubes=tubes&&v.tubeGhost;
  const finalTubes=tubes&&v.tubeSlice!==false&&!ghostTubes&&(v.tubeFinal||v.cut==='none');
  const localTubes=tubes&&v.tubeSlice!==false&&!finalTubes&&v.cut!=='none';
  const isolated=(finalTubes||localTubes||ghostTubes)&&v.microtubesOnly===true;
  const planeOnly=v.sectionOnly&&!isolated;
  const nativePasses=isolated||planeOnly?0:passes.length;
  if(nativePasses){
   for(const [part,offset] of passes){
    this.configure(v,part,offset);
    this.renderer.render(v.mesh==='vertices'&&this.ready?this.pointScene:this.scene,v.camera);
   }
  }
  const actual=this.renderer.info.render.triangles;
  const points=this.renderer.info.render.points;
  v.element.dataset.previewSubmittedTriangles=String(this.ready?0:actual);
  v.element.dataset.cutAxis=v.cut;
  v.element.dataset.cutPosition=String(v.cutValue);
  v.element.dataset.cutMoving=String(Boolean(v.cutMoving));
  v.element.dataset.microtubeRenderMode=finalTubes?'complete':ghostTubes?'ghost':localTubes?'slab':'off';
  if(this.ready){
   const expectedTriangles=v.mesh==='vertices'?0:NATIVE_FACES*nativePasses;
   const expectedPoints=v.mesh==='vertices'?this.pointCount*nativePasses:0;
   if(actual!==expectedTriangles)return this.fail('Native submitted-triangle validation failed');
   if(points!==expectedPoints)return this.fail('Native submitted-vertex validation failed');
   v.element.dataset.nativeSubmittedPoints=String(points);
   v.element.dataset.nativeSurfaceMode=planeOnly?'section':isolated?'hidden':v.mesh;
   v.element.dataset.nativeResidentFaces=String(NATIVE_FACES);
   v.element.dataset.nativeSubmittedTriangles=String(actual);
   v.element.dataset.nativeRenderPasses=String(nativePasses);
  }
  if(!isolated&&(planeOnly||v.showPlane)&&v.nativePlane&&!v.cutMoving&&v.maskKey===v.sectionKey){
   v.nativePlane.visible=true;
   for(const [part,z] of passes){
    this.configure(v,part,z);
    this.uniforms.uAppearance.value=sectionAppearance(v);
    if(v.exteriorSection&&v.mode===1)this.uniforms.uContour.value=0;
    this.uniforms.uPlane.value=1;
    this.uniforms.uPoints.value=0;
    this.uniforms.uGrid.value=0;
    this.material.uniformsNeedUpdate=true;
    this.renderer.render(this.planeScene,v.camera);
   }
   v.nativePlane.visible=false;
   v.element.dataset.cutContours='native-mask';
  }else if(!isolated&&(planeOnly||v.showPlane&&v.mode===8)&&this.uniforms.uVolumeReady.value&&this.motionFrames[v.cut]){
   this.drawMotionPlane(v,passes);
   v.element.dataset.cutContours='pooled-144um';
  }else{
   v.element.dataset.cutContours='hidden';
  }
  v.element.dataset.cavityAtlasMode=atlas&&!isolated?v.cavityAtlasMode:'off';
  if(atlas&&!isolated){
   this.configure(v,0,0);
   const before=this.renderer.info.render.points;
   atlas.draw(this.renderer,v,r.height);
   v.element.dataset.cavityAtlasSubmittedVoxels=String(this.renderer.info.render.points-before);
  }else delete v.element.dataset.cavityAtlasSubmittedVoxels;
  v.element.dataset.surfaceHidden=String(isolated);
  v.element.dataset.tubeSlice=String(Boolean(localTubes));
  v.element.dataset.tubeGhost=String(Boolean(ghostTubes));
  if(finalTubes||localTubes||ghostTubes){
   this.renderer.clearDepth();
   for(const [part,offset] of passes){
    this.configure(v,part,offset);
    this.uniforms.uPoints.value=0;
    this.uniforms.uGrid.value=0;
    const scannerScale=this.motionFrames[v.cut]?.scale??1;
    const half=v.cutMoving?.072:v.tubeSlabMm??.009;
    this.uniforms.uTubeSlab.value=this.motionFrames[v.cut]?.canonical?half/scannerScale:half;
    if(ghostTubes){
     this.material.transparent=true;
     this.material.depthWrite=false;
     this.uniforms.uTubeOverlay.value=2;
     this.material.uniformsNeedUpdate=true;
     this.renderer.render(this.microtubeScene,v.camera);
     this.material.transparent=false;
     this.material.depthWrite=true;
    }
    if(finalTubes||localTubes){
     this.uniforms.uTubeOverlay.value=finalTubes?3:1;
     this.material.uniformsNeedUpdate=true;
     this.renderer.render(this.microtubeScene,v.camera);
    }
   }
   this.renderer.clearDepth();
  }
  if(ghostTubes||localTubes){
   this.pathGuide??=makePathGuide(this.tubeCatalogue,this.uniforms);
   this.pathGuide(this.renderer,v.camera,ghostTubes,localTubes);
  }
  if(v.glint&&tubes&&!v.stars&&!v.starFailure){
   try{v.stars=makeStarlight(v,this.tubeCatalogue,this.uniforms.uR.value,this.uniforms.uT.value)}
   catch(e){v.starFailure=true;this.hooks.note?.('Starlight unavailable. The CT paths remain visible.');}
  }
  v.stars?.(Boolean(v.glint&&tubes),this.uniforms,Boolean(finalTubes||ghostTubes));
  if(!v.sectionOnly){this.ruler(v);this.renderer.render(this.rulerScene,v.camera);}
 }
 tick(){if(this.lost||this.failed)return;this.frame=requestAnimationFrame(()=>this.tick());const now=performance.now(),dt=Math.min(.06,(now-this.lastFrame)/1000);this.lastFrame=now;if(!this.renderer||this.lost||this.failed||!this.active||!this.views.length)return;let changed=false;
  this.hooks.beforeFrame?.(now);
  for(const v of this.views)if(v.controls.update())changed=true;
  if(this.playing){
   const visible=v=>!v.sectionOnly&&!v.static&&!v.element.closest('details:not([open])')&&v.element.getBoundingClientRect().bottom>0&&v.element.getBoundingClientRect().top<innerHeight;
   const v=this.sync?this.views.find(visible):this.playingView;
   if(v&&visible(v)){
    const p=v.camera.position.clone().sub(v.controls.target),theta=dt*.22,c=Math.cos(theta),s=Math.sin(theta);
    v.camera.position.copy(v.controls.target).add(new THREE.Vector3(p.x*c-p.y*s,p.x*s+p.y*c,p.z));
    v.controls.update();
    changed=true;
   }
  }
  if(this.uploadQueue.length){const q=this.uploadQueue.shift();try{this.upload(q.group);this.faces+=q.faces;this.worker.postMessage({type:'ack',id:q.id});}catch(e){this.fail(e.message);}changed=true;}
  if(this.photoQueue.length){const q=this.photoQueue.shift();try{this.upload(q.group);this.worker.postMessage({type:'ack',id:1000+q.id});}catch(e){this.fail(e.message);}changed=true;}
  if(this.failed||(!changed&&!this.dirty))return;
  try{
   this.renderer.setScissorTest(false);
   this.renderer.setClearColor(0,0);
   this.renderer.clear(true,true,true);
   if(this.preview||this.ready)this.views.forEach(v=>this.render(v));
   this.hooks.afterFrame?.(this);
   this.dirty=false;
  }catch(error){
   this.fail('The 3D frame could not be drawn. '+error.message);
  }
 }
 fail(message){
  if(this.failed)return;
  const exact=Boolean(this.fullLoading||this.ready);
  this.failed=true;
  this.ready=false;
  this.fullLoading=false;
  this.playing=false;
  graphicsCheckpoint(exact?'interrupted':null);
  this.worker?.postMessage({type:'stop-geometry'});

  this.uploadQueue=[];this.photoQueue=[];
  this.rejectPhoto?.(Error(message));
  this.views.forEach(v=>{
   v.fallback(true);
   for(const key of ['nativeResidentFaces','nativeSubmittedTriangles','nativeSubmittedPoints','nativeRenderPasses'])delete v.element.dataset[key];
  });
  this.canvas.hidden=true;
  cancelAnimationFrame(this.frame);
  this.hooks.graphicsState?.('error');
  this.hooks.error?.(String(message));
  // Attributes are released after upload. Discard this context and keep the
  // page lightweight; a reload restores 3D from the checked, compressed data.
  setTimeout(()=>{
   this.renderer?.dispose();
   if(!this.lost)this.renderer?.forceContextLoss();
   this.scene.clear();this.pointScene.clear();
   this.bundles=[];this.pointGroups=[];this.preview=null;
  },0);
 }
}
