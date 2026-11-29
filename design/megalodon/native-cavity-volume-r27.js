import * as THREE from 'three';

const modeNumber = {volume:1,shape:2,depth:3};
const vertexShader = `
precision highp float;
precision highp int;
in vec3 position,metrics;
uniform mat4 projectionMatrix,modelViewMatrix;
uniform mat3 uR;
uniform vec3 uT,uOrigin,uPCACenter,uAxis;
uniform float uPitch,uCenter,uSize,uPixelSize,uSide,uClip;
uniform int uNativeClip,uClipEnabled,uMode;
uniform sampler2D uPalette;
out vec3 vColour;
void main(){
  vec3 source=uOrigin+position*uPitch;
  vec3 display=uR*source+uT-vec3(0.,0.,uCenter);
  float coordinate=uNativeClip==1?source.z:uNativeClip==2?dot(source-uPCACenter,uAxis):dot(display,uAxis);
  if(uClipEnabled==1&&(coordinate-uClip)*uSide>0.){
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
    uPixelSize:{value:1},uPalette:{value:texture},uMode:{value:1},
  };
  const material=new THREE.RawShaderMaterial({
    vertexShader,fragmentShader,uniforms,glslVersion:THREE.GLSL3,toneMapped:false,
  });
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
  const displayPitch=record.pitch_mm*new THREE.Vector3(1,0,0).applyMatrix3(source.uR.value).length();
  return {
    record,
    draw(renderer,view,viewportHeight){
      const camera=view.camera;
      const ratio=renderer.getPixelRatio();
      uniforms.uMode.value=modeNumber[view.cavityAtlasMode];
      const nativePixelSize=displayPitch*source.uSize.value*camera.zoom*viewportHeight/(camera.top-camera.bottom);
      uniforms.uPixelSize.value=Math.min(32,Math.max(1.4,nativePixelSize)*ratio);
      material.uniformsNeedUpdate=true;
      if(view.cavityAtlasThrough!==false)renderer.clearDepth();
      renderer.render(scene,camera);
      if(view.cavityAtlasThrough!==false)renderer.clearDepth();
    },
  };
}
