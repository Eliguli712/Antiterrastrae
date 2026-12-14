import * as THREE from './vendor/three.module.js';

function smoothDisplaySurface(original,indices,anchors){
 let current=original.slice(),next=new Float32Array(original.length);
 const sum=new Float32Array(original.length),degree=new Uint16Array(original.length/3);
 for(const index of indices)degree[index]+=2;
 function addEdge(a,b){
  for(let axis=0;axis<3;axis++){
   sum[3*a+axis]+=current[3*b+axis];
   sum[3*b+axis]+=current[3*a+axis];
  }
 }
 for(const weight of [.5,-.53,.5,-.53]){
  sum.fill(0);
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   addEdge(a,b);addEdge(b,c);addEdge(c,a);
  }
  for(let i=0;i<current.length;i++){
   const count=degree[Math.floor(i/3)];
   next[i]=count?current[i]+weight*(sum[i]/count-current[i]):current[i];
  }
  [current,next]=[next,current];
 }
 // Hold sampled cusp neighbourhoods in the original scan coordinates.
 // The rest of the visible jaw may move by at most half a 0.9 mm source voxel.
 for(let i=0;i<current.length;i+=3){
  const x=current[i]-original[i],y=current[i+1]-original[i+1],z=current[i+2]-original[i+2];
  const protectedPoint=anchors.some(a=>Math.hypot(original[i]-a.x,original[i+1]-a.y,original[i+2]-a.z)<.00135);
  const ratio=protectedPoint?0:Math.min(1,.00045/Math.hypot(x,y,z));
  current[i]=original[i]+ratio*x;
  current[i+1]=original[i+1]+ratio*y;
  current[i+2]=original[i+2]+ratio*z;
 }
 return current;
}

// This display mesh is separate from the original contact reference and FEA.
export function subdivideJaw(geometry,anchors=[]){
 const input=geometry.getAttribute('position');
 const source=geometry.index.array;
 const points=new Float32Array((input.count+source.length)*3);
 points.set(smoothDisplaySurface(input.array,source,anchors));
 const faces=new Uint32Array(source.length*4);
 const edges=new Map();
 let count=input.count;
 function midpoint(a,b){
  const key=Math.min(a,b)*input.count+Math.max(a,b);
  const found=edges.get(key);
  if(found!==undefined)return found;
  const id=count++;
  for(let axis=0;axis<3;axis++)points[id*3+axis]=(points[a*3+axis]+points[b*3+axis])/2;
  edges.set(key,id);
  return id;
 }
 for(let i=0;i<source.length;i+=3){
  const a=source[i],b=source[i+1],c=source[i+2];
  const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);
  faces.set([a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca],i*4);
 }
 const high=new THREE.BufferGeometry();
 high.setAttribute('position',new THREE.BufferAttribute(points.slice(0,count*3),3));
 high.setIndex(new THREE.BufferAttribute(faces,1));
 high.computeVertexNormals();
 return high;
}
