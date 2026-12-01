import * as THREE from 'three';

const modeNumber = {volume:1,shape:2,depth:3};
const vertexShader = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 position,metrics;
uniform mat4 projectionMatrix,modelViewMatrix;
uniform mat3 uR;
uniform vec3 uT,uOrigin,uPCACenter,uAxis;
uniform float uPitch,uCenter,uSize,uPixelSize,uSide,uClip,uSlabHalf;
uniform int uNativeClip,uClipEnabled,uMode;
uniform sampler2D uPalette;
out vec3 vColour;
flat out vec3 vMetrics;
flat out int vSlice;
void main(){
  vec3 source=uOrigin+position*uPitch;
  vec3 display=uR*source+uT-vec3(0.,0.,uCenter);
  float coordinate=uNativeClip==1?source.z:uNativeClip==2?dot(source-uPCACenter,uAxis):dot(display,uAxis);
  float signedOffset=coordinate-uClip;
  bool outsideSlab=uSlabHalf>0.&&(signedOffset < -uSlabHalf || signedOffset >= uSlabHalf);
  if(outsideSlab||(uSlabHalf==0.&&uClipEnabled==1&&signedOffset*uSide>0.)){
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    return;
  }
  if(uMode==2){
    int shape=int(metrics.y);
    if(shape==0)vColour=vec3(121.,112.,146.)/255.;
    else if(shape==1)vColour=vec3(81.,162.,162.)/255.;
    else if(shape==2)vColour=vec3(114.,204.,242.)/255.;
    else vColour=vec3(240.,160.,96.)/255.;
  }else{
    ivec2 index=uMode==1?ivec2(int(metrics.x),0):ivec2(int(metrics.z),1);
    vColour=texelFetch(uPalette,index,0).rgb;
  }
  vMetrics=metrics;
  vSlice=int(position.z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(display*uSize,1.);
  gl_PointSize=uPixelSize;
}`;
const fragmentShader = `
precision highp float;
in vec3 vColour;
out vec4 fragColour;
void main(){
  if(length(gl_PointCoord-vec2(.5))>.5)discard;
  fragColour=vec4(vColour,1.);
}`;

const crispShader = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec3 vColour;
flat in int vSlice;
uniform float uPixelSize;
uniform sampler2D uSliceWeight;
out vec4 fragColour;
void main(){
  // Preserve the source centre and a fully resolved point core. The
  // antialias ramp occupies one raster pixel and never spreads along z.
  float distancePx=length(gl_PointCoord-vec2(.5))*uPixelSize;
  float radiusPx=.5*(uPixelSize-1.);
  float coverage=1.-smoothstep(radiusPx-.4,radiusPx+.4,distancePx);
  if(coverage<=0.)discard;
  // Optional documented scan-band correction is a visibility weight only.
  float balance=clamp(sqrt(texelFetch(uSliceWeight,ivec2(vSlice,0),0).r),.72,1.);
  fragColour=vec4(vColour,coverage*balance);
}`;

const accumulationShader = `
precision highp float;
precision highp int;
precision highp sampler2D;
flat in vec3 vMetrics;
flat in int vSlice;
uniform sampler2D uSliceWeight;
uniform int uMode;
out vec4 fragColour;
void main(){
  vec2 displacement=gl_PointCoord-vec2(.5);
  float radiusSquared=dot(displacement,displacement)*16.;
  if(radiusSquared>4.)discard;
  float weight=texelFetch(uSliceWeight,ivec2(vSlice,0),0).r*exp(-.5*radiusSquared);
  if(uMode==2){
    vec4 channels=vec4(0.);
    channels[int(vMetrics.y)]=weight;
    fragColour=channels;
  }else{
    float value=uMode==1?vMetrics.x:vMetrics.z;
    fragColour=vec4(weight*value/255.,weight,0.,0.);
  }
}`;
const compositeVertex = `
precision highp float;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const compositeShader = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uAccumulated,uPalette;
uniform int uMode;
out vec4 fragColour;

void main(){
  vec4 accumulation=texture(uAccumulated,vUv);
  vec3 colour;
  float density;
  if(uMode==2){
    density=dot(accumulation,vec4(1.));
    int k=accumulation.x>=accumulation.y?0:1;
    if(accumulation.z>accumulation[k])k=2;
    if(accumulation.w>accumulation[k])k=3;
    if(k==0)colour=vec3(121.,112.,146.)/255.;
    else if(k==1)colour=vec3(81.,162.,162.)/255.;
    else if(k==2)colour=vec3(114.,204.,242.)/255.;
    else colour=vec3(240.,160.,96.)/255.;
  }else{
    density=accumulation.g;
    int index=int(clamp(round(255.*accumulation.r/max(density,1e-5)),0.,255.));
    colour=texelFetch(uPalette,ivec2(index,uMode==1?0:1),0).rgb;
  }
  if(density<.01)discard;
  float opacity=.97*(1.-exp(-.16*density));
  fragColour=vec4(colour,opacity);
}`;

async function loadDisplayWeights(record){
  try {
    const path=new URL('./assets/ct-atlas-r26/native-cavity-display-r28.json',import.meta.url);
    const response=await fetch(path);
    if(!response.ok)return null;
    const config=await response.json();
    const z=record.shape_zyx[0];
    if(config.schema!=='native-cavity-display-band-weights-r28' ||
       config.source_cavity_data_sha256!==record.sha256 ||
       config.weights_z.length!==z ||
       config.weights_z.some(value=>!Number.isFinite(value)||value<=0||value>3))return null;
    const weights=new THREE.DataTexture(Float32Array.from(config.weights_z),z,1,THREE.RedFormat,THREE.FloatType);
    weights.minFilter=weights.magFilter=THREE.NearestFilter;
    weights.needsUpdate=true;
    return {texture:weights,sigmaMm:config.render_sigma_mm};
  }catch {return null;}
}

function makeAccumulator(geometry,uniforms,weights){
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const blendModel={
    vertexShader,fragmentShader:accumulationShader,glslVersion:THREE.GLSL3,
    uniforms:{...uniforms,uSliceWeight:{value:weights.texture}},
    transparent:true, depthTest:false, depthWrite:false,
    blending:THREE.CustomBlending, blendEquation:THREE.AddEquation,
    blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, toneMapped:false,
  };
  const material=new THREE.RawShaderMaterial(blendModel);
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  const scene=new THREE.Scene();
  scene.add(points);
  const target=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter,
    depthBuffer:false, stencilBuffer:false, generateMipmaps:false,
  });
  const compositeMaterial=new THREE.RawShaderMaterial({
    vertexShader:compositeVertex, fragmentShader:compositeShader, glslVersion:THREE.GLSL3,
    uniforms:{uMode:uniforms.uMode,uPalette:uniforms.uPalette,uAccumulated:{value:target.texture}},
    transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),compositeMaterial);
  quad.frustumCulled=false;
  const composite=new THREE.Scene();
  composite.add(quad);
  const viewport=new THREE.Vector4(), scissor=new THREE.Vector4(), clear=new THREE.Color();
  return {
    draw(renderer,view,pixelsPerMm){
      renderer.getViewport(viewport);
      renderer.getScissor(scissor);
      renderer.getClearColor(clear);
      const clearAlpha=renderer.getClearAlpha();
      const scissorTest=renderer.getScissorTest();
      const savedTarget=renderer.getRenderTarget();
      const width=Math.max(1,Math.ceil(viewport.z));
      const height=Math.max(1,Math.ceil(viewport.w));
      if(target.width!==width||target.height!==height)target.setSize(width,height);
      uniforms.uPixelSize.value=Math.min(28,Math.max(3.,4*weights.sigmaMm*pixelsPerMm));
      material.uniformsNeedUpdate=true;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0,0);
      renderer.clear(true,false,false);
      renderer.render(scene,view.camera);
      renderer.setRenderTarget(savedTarget);
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.setClearColor(clear,clearAlpha);
      compositeMaterial.uniformsNeedUpdate=true;
      renderer.render(composite,camera);
    },
  };
}

function loadBytes(persistent) {
  return new Promise((resolve,reject)=>{
    const worker = new Worker(new URL('./native-cavity-worker-r27.js?v=1',import.meta.url),{type:'module'});
    worker.onmessage = ({data})=>{
      worker.terminate();
      if(data.error) reject(Error(data.error));
      else resolve(data);
    };
    worker.onerror = ()=>{
      worker.terminate();
      reject(Error('The native cavity atlas loader stopped'));
    };
    worker.postMessage({persistent});
  });
}
function releaseArray(array) {
  const attribute = new THREE.BufferAttribute(array,3);
  attribute.onUpload(()=>{attribute.array=null;});
  return attribute;
}

export async function createCavityVolume(engine, center) {
  const {position,metrics,palette,record}=await loadBytes(engine.config.persistent);
  const mask=engine.config.mask;
  if (record.shape_zyx.some((value,i)=>value!==mask.native_shape_zyx[i]) ||
      record.registered_origin_xyz_mm.some((value,i)=>Math.abs(value-mask.scanner_origin_xyz_mm[i])>1e-8)) {
    throw Error('The native cavity atlas and tooth registration differ');
  }
  const scene=new THREE.Scene();
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',releaseArray(position));
  geometry.setAttribute('metrics',releaseArray(metrics));
  const texture=new THREE.DataTexture(palette,256,2,THREE.RGBAFormat);
  texture.minFilter=texture.magFilter=THREE.NearestFilter;
  texture.needsUpdate=true;
  const source=engine.uniforms;
  const uniforms={
    uR:source.uR,uT:source.uT,uPCACenter:source.uPCACenter,uAxis:source.uAxis,uSize:source.uSize,
    uSide:source.uSide,uClip:source.uClip,uNativeClip:source.uNativeClip,uClipEnabled:source.uClipEnabled,
    uOrigin:{value:new THREE.Vector3(...record.registered_origin_xyz_mm)},
    uPitch:{value:record.pitch_mm},uCenter:{value:center},
    uPixelSize:{value:1},uPalette:{value:texture},uMode:{value:1},uSlabHalf:{value:0},
  };
  const material=new THREE.RawShaderMaterial({
    vertexShader,fragmentShader,uniforms,glslVersion:THREE.GLSL3,toneMapped:false,
  });
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
  const transformScale=new THREE.Vector3(1,0,0).applyMatrix3(source.uR.value).length();
  const displayWeights=await loadDisplayWeights(record);
  const uniformWeights=new THREE.DataTexture(new Float32Array(record.shape_zyx[0]).fill(1),record.shape_zyx[0],1,THREE.RedFormat,THREE.FloatType);
  uniformWeights.needsUpdate=true;
  const crispMaterial=new THREE.RawShaderMaterial({
    vertexShader,fragmentShader:crispShader,glslVersion:THREE.GLSL3,toneMapped:false,
    uniforms:{...uniforms,uSliceWeight:{value:uniformWeights}},
    transparent:true,depthWrite:true,alphaToCoverage:true,
  });
  let accumulator;
  return {
    record,
    draw(renderer,view,viewportHeight){
      const camera=view.camera;
      const ratio=renderer.getPixelRatio();
      uniforms.uMode.value=modeNumber[view.cavityAtlasMode];
      const pixelsPerMm=transformScale*source.uSize.value*camera.zoom*viewportHeight/(camera.top-camera.bottom);
      const section=view.sectionOnly&&view.cut!=='none';
      const cutFrame=engine.motionFrames[view.cut];
      uniforms.uSlabHalf.value=section?record.pitch_mm/(2*(cutFrame?.canonical?cutFrame.scale:1)):0;
      const through=section||view.cavityAtlasThrough!==false;
      if(view.cavityDisplay==='inward'){
        view.element.dataset.cavityAtlasDisplay=section?'native-slab-edge-aa':'native-voxels-edge-aa';
        uniforms.uPixelSize.value=Math.min(32,Math.max(1.5,record.pitch_mm*pixelsPerMm*ratio)+1);
        crispMaterial.uniforms.uSliceWeight.value=through&&!section&&!view.cavityAtlasSourceMarks
          ?displayWeights?.texture||uniformWeights:uniformWeights;
        crispMaterial.uniformsNeedUpdate=true;
        points.material=crispMaterial;
        if(through)renderer.clearDepth();
        renderer.render(scene,camera);
        if(through)renderer.clearDepth();
        points.material=material;
        return;
      }
      const smooth=through&&!section&&view.cavityAtlasSourceMarks!==true&&displayWeights&&
        renderer.extensions.has('EXT_color_buffer_float');
      if(smooth){
        accumulator??=makeAccumulator(geometry,uniforms,displayWeights);
        view.element.dataset.cavityAtlasDisplay='band-balanced';
        accumulator.draw(renderer,view,pixelsPerMm);
        return;
      }
      view.element.dataset.cavityAtlasDisplay=section?'source-slab':'source-voxels';
      uniforms.uPixelSize.value=Math.min(32,Math.max(1.4,record.pitch_mm*pixelsPerMm)*ratio);
      material.uniformsNeedUpdate=true;
      if(through)renderer.clearDepth();
      renderer.render(scene,camera);
      if(through)renderer.clearDepth();
    },
  };
}
