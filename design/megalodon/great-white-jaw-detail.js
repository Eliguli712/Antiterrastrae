import * as THREE from './vendor/three.module.js';
import {refine} from './great-white-jaw-refine.js?v=reference-colour-1';
export function subdivideJaw(geometry,anchors=[],level=1){
 const p=geometry.getAttribute('position').array,f=geometry.index.array;
 const stress=geometry.getAttribute('jawReferenceStress')?.array;
 const data={p,f,stress,anchors:anchors.map(({x,y,z})=>({x,y,z})),level};
 return new Promise((resolve,reject)=>{
  let worker;
  function finish({points,faces,info,normals,stress:refinedStress}){
   const g=new THREE.BufferGeometry();
   g.setAttribute('position',new THREE.BufferAttribute(points,3));
   g.setIndex(new THREE.BufferAttribute(faces,1));g.setAttribute('normal',new THREE.BufferAttribute(normals,3));g.userData.refinement=info;
   if(refinedStress)g.setAttribute('jawReferenceStress',new THREE.BufferAttribute(refinedStress,1));
   resolve(g);
  }
  function local(){
   worker?.terminate();
   try{finish(refine(p,f,anchors,level,stress))}catch(e){reject(e)}
  }
  try{
   worker=new Worker(new URL('./great-white-jaw-worker.js?v=reference-colour-1',import.meta.url),{type:'module'});
   worker.onmessage=e=>{worker.terminate();finish(e.data)};
   worker.onerror=e=>{e.preventDefault();local()};
   worker.postMessage(data);
  }catch{local()}
 });
}
