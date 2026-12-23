const vertexCountLimit=1_500_000;
const faceCountLimit=500_000;

export function indexSurface(object,point) {
 const points=[],indices=[],vertices=new Map();
 object.updateMatrixWorld(true);
 object.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const pos=mesh.geometry.getAttribute('position');
  const index=mesh.geometry.index;
  const length=index?.count??pos.count;
  if(length%3)throw new Error('The source mesh is not triangular.');
  for(let i=0;i<length;i++){
   point.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);
   const xyz=[Math.fround(point.x),Math.fround(point.y),Math.fround(point.z)];
   if(!xyz.every(Number.isFinite))throw new Error('The mesh has a non-finite point.');
   const key=xyz.join(',');
   let vertex=vertices.get(key);
   if(vertex==null){vertex=points.length/3;vertices.set(key,vertex);points.push(...xyz);}
   indices.push(vertex);
  }
 });
 if(!indices.length||indices.length/3>faceCountLimit||points.length/3>vertexCountLimit){
  throw new Error('Select a non-empty surface with at most 500,000 triangles.');
 }
 return {points:Float32Array.from(points),indices:Uint32Array.from(indices)};
}

/** Share an edge only where exactly two consistently oriented faces meet. */
export function surfaceTopology({points,indices}) {
 const vertices=points.length/3,faces=indices.length/3,edges=new Map();
 const adjacent=new Int32Array(indices.length).fill(-1);
 const normals=new Float32Array(indices.length),centers=new Float32Array(indices.length);
 const areas=new Float64Array(faces);
 let degenerateFaces=0,openEdges=0,nonManifoldEdges=0,orientationConflicts=0;
 for(let face=0;face<faces;face++){
  const k=face*3;
  const [a,b,c]=[indices[k]*3,indices[k+1]*3,indices[k+2]*3];
  const [ux,uy,uz]=[points[b]-points[a],points[b+1]-points[a+1],points[b+2]-points[a+2]];
  const [vx,vy,vz]=[points[c]-points[a],points[c+1]-points[a+1],points[c+2]-points[a+2]];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,n=Math.hypot(x,y,z);
  if(n===0){degenerateFaces++;continue;}
  areas[face]=n/2;
  normals.set([x/n,y/n,z/n],k);
  for(let i=0;i<3;i++){
   centers[k+i]=(points[a+i]+points[b+i]+points[c+i])/3;
   const from=indices[k+i],to=indices[k+(i+1)%3];
   const ascending=from<to,key=Math.min(from,to)*vertices+Math.max(from,to);
   const previous=edges.get(key);
   if(previous===undefined){
    edges.set(key,ascending?k+i+1:-k-i-1);
    openEdges++;
   }else if(Number.isNaN(previous)){
    continue;
   }else if(previous!==0){
    openEdges--;
    edges.set(key,0);
    const side=Math.abs(previous)-1;
    if((previous>0)===ascending){
     orientationConflicts++;
     adjacent[side]=-2;
    }else{
     adjacent[side]=k+i;adjacent[k+i]=side;
    }
   }else{
    edges.set(key,Number.NaN);
    nonManifoldEdges++;
    // A third face invalidates the earlier pair. Store the edge key for a second pass.
   }
  }
 }
 if(nonManifoldEdges){
  for(let side=0;side<indices.length;side++){
   const from=indices[side],to=indices[side-side%3+(side%3+1)%3];
   if(Number.isNaN(edges.get(Math.min(from,to)*vertices+Math.max(from,to)))) adjacent[side]=-1;
  }
 }
 return {adjacent,normals,centers,areas,audit:{faces,vertices,openEdges,nonManifoldEdges,orientationConflicts,degenerateFaces}};
}

/** A conservative connected patch near the clicked seed, without crossing creases. */
export function selectSurfacePatch(topology,face,point,radiusM,maxNormalChangeDeg=40) {
 const {adjacent,normals,centers,areas}=topology;
 if(!Number.isInteger(face)||!areas[face]||!(radiusM>0))return [];
 const cosine=Math.cos(maxNormalChangeDeg*Math.PI/180);
 const picked=[face],seen=new Uint8Array(areas.length);
 seen[face]=1;
 for(let i=0;i<picked.length;i++){
  const row=picked[i]*3;
  for(let edge=row;edge<row+3;edge++){
   const side=adjacent[edge];
   if(side<0)continue;
   const other=Math.floor(side/3),k=other*3;
   if(seen[other])continue;
   seen[other]=1;
   const direction=normals[face*3]*normals[k]+normals[face*3+1]*normals[k+1]+normals[face*3+2]*normals[k+2];
   const distance=Math.hypot(centers[k]-point[0],centers[k+1]-point[1],centers[k+2]-point[2]);
   if(direction>=cosine&&distance<=radiusM)picked.push(other);
  }
 }
 return picked.sort((a,b)=>a-b);
}
