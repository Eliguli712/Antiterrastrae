// Display-only mesh processing. All distances in metres, in the museum frame.
// Two-pass low-pass filter after Taubin (1995). No change to the solver mesh.
function connectivity(f,n){
 const first=new Int32Array(n).fill(-1),after=new Int32Array(f.length),end=new Uint32Array(f.length);
 const start=new Uint32Array(f.length),uses=new Uint8Array(f.length),edge=new Uint32Array(f.length);
 let size=0;
 for(let i=0;i<f.length;i++){
  const x=f[i],y=f[i%3===2?i-2:i+1],a=Math.min(x,y),b=Math.max(x,y);
  let k=first[a];
  while(k!==-1&&end[k]!==b)k=after[k];
  if(k<0){
   k=size++;start[k]=a;end[k]=b;after[k]=first[a];first[a]=k;
  }
  uses[k]++;edge[i]=k;
 }
 const fixed=new Uint8Array(n);
 for(let k=0;k<size;k++)if(uses[k]!==2)fixed[start[k]]=fixed[end[k]]=1;
 return {start,end,uses,size,edge,fixed};
}
function normal(p,a,b,c,v){
 a*=3;b*=3;c*=3;
 const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
 const u=p[c]-p[a],w=p[c+1]-p[a+1],t=p[c+2]-p[a+2];
 v[0]=y*t-z*w;v[1]=z*u-x*t;v[2]=x*w-y*u;
}
// Both sources store one von Mises value per triangle. The archive also
// supplies a signed stress channel, which is separate from this projection.
export function jawStressAtVertices(positions,faces,samples){
 const count=faces.length/3;
 if(samples.length!==count&&samples.length!==2*count)throw Error('Stress and boundary face counts differ');
 const areas=new Float64Array(positions.length/3),total=new Float64Array(areas.length);
 const values=new Float32Array(areas.length),cross=[0,0,0];
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i],b=faces[i+1],c=faces[i+2],stress=samples[i/3];
  if(!Number.isFinite(stress)||stress<0)throw Error('Invalid von Mises stress');
  normal(positions,a,b,c,cross);
  const twiceArea=Math.hypot(...cross),weighted=stress*twiceArea;
  areas[a]+=twiceArea;areas[b]+=twiceArea;areas[c]+=twiceArea;
  total[a]+=weighted;total[b]+=weighted;total[c]+=weighted;
 }
 for(let i=0;i<values.length;i++)values[i]=areas[i]?total[i]/areas[i]:0;
 return values;
}
function protect(p,f,g,anchors){
 const {edge,fixed,size,start,end}=g;
 const normals=new Float32Array(f.length),seen=new Int32Array(size).fill(-1),v=[0,0,0];
 for(let i=0;i<f.length;i+=3){
  normal(p,f[i],f[i+1],f[i+2],v);
  const h=Math.hypot(...v);
  if(h<1e-15){fixed[f[i]]=fixed[f[i+1]]=fixed[f[i+2]]=1;continue}
  for(let j=0;j<3;j++)normals[i+j]=v[j]/h;
  for(let j=i;j<i+3;j++){
   const k=edge[j],r=seen[k];
   if(r<0)seen[k]=i;
   else if(normals[i]*normals[r]+normals[i+1]*normals[r+1]+normals[i+2]*normals[r+2]<.24)fixed[start[k]]=fixed[end[k]]=1;
  }
 }
 // Protect measured contact patches, not just the two support centroids.
 for(const {x,y,z} of anchors)for(let i=0;i<p.length;i+=3){
  if(Math.abs(p[i]-x)>.0015||Math.abs(p[i+1]-y)>.0015)continue;
  if((p[i]-x)**2+(p[i+1]-y)**2+(p[i+2]-z)**2<=.0015**2)fixed[i/3]=1;
 }
}
// A moved vertex can affect several triangles. Recheck neighbours after each rollback.
function guard(original,p,f){
 const u=[0,0,0],v=[0,0,0];
 let reverted=0;
 for(let pass=0;pass<12;pass++){
  let changed=false;
  for(let i=0;i<f.length;i+=3){
   const a=f[i],b=f[i+1],c=f[i+2];normal(original,a,b,c,u);normal(p,a,b,c,v);
   if(u[0]*v[0]+u[1]*v[1]+u[2]*v[2]>=.14*(u[0]**2+u[1]**2+u[2]**2))continue;
   for(let j=i;j<i+3;j++)for(let k=3*f[j];k<3*f[j]+3;k++)p[k]=original[k];
   changed=true;reverted++;
  }
  if(!changed)return reverted;
 }
 throw Error('Unable to preserve oriented triangles');
}
function filter(original,f,g,pairs,limit,hold=0){
 const {start,end,size,fixed}=g;
 const degree=new Uint16Array(original.length/3);
 for(let k=0;k<size;k++){degree[start[k]]++;degree[end[k]]++}
 let p=original.slice(),q=new Float32Array(p.length);
 for(let step=0;step<2*pairs;step++){
  q.fill(0);
  for(let k=0;k<size;k++){
   const a=start[k]*3,b=end[k]*3;
   for(let d=0;d<3;d++){q[a+d]+=p[b+d];q[b+d]+=p[a+d]}
  }
  const factor=step%2?-.505:.48;
  for(let j=0;j<degree.length;j++){
   const a=3*j;
   if(j<hold||fixed[j]||!degree[j]){
    q[a]=original[a];q[a+1]=original[a+1];q[a+2]=original[a+2];continue;
   }
   let dd=0;
   for(let d=a;d<a+3;d++){
    q[d]=p[d]+factor*(q[d]/degree[j]-p[d]);dd+=(q[d]-original[d])**2;
   }
   if(dd>limit*limit){
    const k=limit/Math.sqrt(dd);
    for(let d=a;d<a+3;d++)q[d]=original[d]+k*(q[d]-original[d]);
   }
  }
  [p,q]=[q,p];
 }
 return {points:p,rolledBack:guard(original,p,f)};
}
function split(p,f,g,stress){
 const n=p.length/3,h=new Float32Array(p.length+3*g.size),faces=new Uint32Array(4*f.length);
 h.set(p);
 const refinedStress=stress?new Float32Array(n+g.size):undefined;
 if(refinedStress)refinedStress.set(stress);
 for(let k=0;k<g.size;k++){
  const a=3*g.start[k],b=3*g.end[k],m=3*(n+k);
  for(let d=0;d<3;d++)h[m+d]=.5*(p[a+d]+p[b+d]);
  if(refinedStress)refinedStress[n+k]=.5*(stress[g.start[k]]+stress[g.end[k]]);
 }
 for(let i=0;i<f.length;i+=3){
  const a=f[i],b=f[i+1],c=f[i+2],ab=n+g.edge[i],bc=n+g.edge[i+1],ca=n+g.edge[i+2];
  let k=i*4;faces[k++]=a;faces[k++]=ab;faces[k++]=ca;faces[k++]=ab;faces[k++]=b;faces[k++]=bc;
  faces[k++]=ca;faces[k++]=bc;faces[k++]=c;faces[k++]=ab;faces[k++]=bc;faces[k]=ca;
 }
 return {points:h,faces,stress:refinedStress};
}
// Suppress voxel stair-step lighting without moving additional surface points.
// Each iteration stays on the same connected sheet and respects sharp changes.
function fairNormals(p,f,g){
 let a=new Float32Array(p.length),b=new Float32Array(p.length);
 const v=[0,0,0];
 for(let i=0;i<f.length;i+=3){
  normal(p,f[i],f[i+1],f[i+2],v);
  for(let k=i;k<i+3;k++)for(let j=0;j<3;j++)a[f[k]*3+j]+=v[j];
 }
 function normalize(arr){
  for(let i=0;i<arr.length;i+=3){
   const inv=1/(Math.sqrt(arr[i]**2+arr[i+1]**2+arr[i+2]**2)||1);
   arr[i]*=inv;arr[i+1]*=inv;arr[i+2]*=inv;
  }
 }
 normalize(a);
 for(let pass=0;pass<6;pass++){
  b.set(a);
  for(let k=0;k<g.size;k++){
   const l=3*g.start[k],r=3*g.end[k];
   const w=Math.min(1,1.45*(a[l]*a[r]+a[l+1]*a[r+1]+a[l+2]*a[r+2]-.12));
   if(w<=0)continue;
   for(let j=0;j<3;j++){b[l+j]+=a[r+j]*w;b[r+j]+=a[l+j]*w}
  }
  normalize(b);[a,b]=[b,a];
 }
 return a;
}
export function refine(p,f,anchors,level,stress){
 const n=p.length/3,g=connectivity(f,n);
 const boundary=g.fixed.reduce((a,b)=>a+b,0);
 protect(p,f,g,anchors);
 const base=filter(p,f,g,5,.000396);
 // Only new edge midpoints may move on the refined grid. Old seats stay pinned.
 const first=split(base.points,f,g,stress),m=first.points.length/3,g1=connectivity(first.faces,m);
 for(let k=0;k<g.size;k++)if(g.fixed[g.start[k]]||g.fixed[g.end[k]])g1.fixed[n+k]=1;
 const fair=filter(first.points,first.faces,g1,2,.000045,n);
 // Diffuse lighting on the measured one-ring before prolongating to the
 // finer grid. This suppresses alternating slice ridges at their native scale.
 const coarse=fairNormals(base.points,f,g),normals=new Float32Array(fair.points.length);
 normals.set(coarse);
 for(let k=0;k<g.size;k++){
  const a=g.start[k]*3,b=g.end[k]*3,d=(n+k)*3;
  let len=0;
  for(let j=0;j<3;j++){normals[d+j]=coarse[a+j]+coarse[b+j];len+=normals[d+j]**2}
  const inv=1/Math.sqrt(len||1);
  for(let j=0;j<3;j++)normals[d+j]*=inv;
 }
 let out={points:fair.points,faces:first.faces,normals,stress:first.stress};
 if(level===2){
  out=split(fair.points,first.faces,g1,first.stress);
  out.normals=new Float32Array(out.points.length);out.normals.set(normals);
  for(let i=0;i<g1.size;i++){
   const a=3*g1.start[i],b=3*g1.end[i];
   for(let j=0;j<3;j++)out.normals[(m+i)*3+j]=.5*(normals[a+j]+normals[b+j]);
  }
  // Cubic Hermite midpoints with tangent-plane endpoint derivatives.
  // The combined displacement budget is 0.396 + 0.045 + 0.008 mm.
  const q=fair.points,norm=new Float32Array(q.length),v=[0,0,0],idx=first.faces;
  for(let i=0;i<idx.length;i+=3){
   normal(q,idx[i],idx[i+1],idx[i+2],v);
   for(let k=i;k<i+3;k++)for(let j=0;j<3;j++)norm[idx[k]*3+j]+=v[j];
  }
  for(let i=0;i<norm.length;i+=3){
   const len=Math.hypot(norm[i],norm[i+1],norm[i+2])||1;
   for(let j=0;j<3;j++)norm[i+j]/=len;
  }
  const source=out.points.slice();
  for(let k=0;k<g1.size;k++){
   if(g1.fixed[g1.start[k]]||g1.fixed[g1.end[k]])continue;
   const a=3*g1.start[k],b=3*g1.end[k];let l=0,r=0;
   for(let j=0;j<3;j++){const d=q[b+j]-q[a+j];l+=d*norm[a+j];r+=d*norm[b+j]}
   for(let j=0;j<3;j++)v[j]=.125*(r*norm[b+j]-l*norm[a+j]);
   const scale=Math.min(1,.000008/(Math.hypot(...v)||1));
   for(let j=0;j<3;j++)out.points[3*(m+k)+j]+=scale*v[j];
  }
  fair.rolledBack+=guard(source,out.points,out.faces);
 }
 out.info={base:n,locked:g.fixed.reduce((a,b)=>a+b,0),boundary,rolledBack:base.rolledBack+fair.rolledBack};
 return out;
}
