// Plane stress on a regular Q4 mesh. Each unit square is integrated at four Gauss points.
function stiffness(nu){
 const K=new Float64Array(64),g=1/Math.sqrt(3),a=[-1,1,1,-1],b=[-1,-1,1,1];
 for(const x of [-g,g])for(const y of [-g,g]){
  const B=[];
  for(let i=0;i<4;i++){
   const u=a[i]*(1+b[i]*y)/2,v=b[i]*(1+a[i]*x)/2;
   B.push([u,0,v],[0,v,u]);
  }
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
   const [u,v,w]=B[i],[r,s,t]=B[j];
   K[i*8+j]+=.25*(u*r+v*s+nu*(u*s+v*r)+(1-nu)*w*t/2)/(1-nu*nu)
  }
 }
 return K
}
export function run({width:W,height:H,mask,volume,angle,modulus,steps=42},output){
 const count=W*H,N=(W+1)*(H+1)*2,vec=()=>new Float64Array(N),grid=()=>new Float64Array(count),elements=[],support=new Set(),dof=[],cell=grid(),K=stiffness(.3);
 const L=[],R=[],T=[],bottom=[],all=[];
 for(let i=0;i<count;i++)if(mask[i]){
  const x=i%W,y=i/W|0,n=y*(W+1)+x;
  const ids=[n,n+1,n+W+2,n+W+1].flatMap(j=>[2*j,2*j+1]);
  elements.push(i);dof.push(ids);all.push(...ids.filter(j=>j%2===0));
  cell[i]=volume;
 }
 if(elements.length<30)throw Error('请使用填满的深色轮廓。至少需要 30 个有效单元。');
 const visited=new Set([elements[0]]);
 for(const j of visited)for(const i of [j-W,j+W,j-1,j+1])if(mask[i]&&Math.abs(j%W-i%W)<=1)visited.add(i);
 if(visited.size!==elements.length)throw Error('请使用一个连通的轮廓，去掉背景色点和独立小岛。');
 const X=j=>j/2%(W+1),Y=j=>Math.floor(j/2/(W+1));
 const lo=Math.min(...all.map(X)),hi=Math.max(...all.map(X));
 if(hi-lo<6)throw Error('轮廓过窄。');
 for(const n of new Set(all)){if(X(n)<=lo+1){support.add(n);support.add(n+1);L.push(n)}else if(X(n)===hi)R.push(n)}
 const f=vec(),u=vec(),Ap=vec(),z=vec(),r=vec(),p=vec(),diag=vec(),st=grid(),ce=grid(),sens=grid();
 for(const j of R){f[j]=Math.sin(angle)/R.length;f[j+1]=Math.cos(angle)/R.length}
 const dot=(x,y)=>{let sum=0;for(let i=0;i<N;i++)sum+=x[i]*y[i];return sum};
 function mul(x,v){
  v.fill(0);
  for(let m=0;m<elements.length;m++){
   const ids=dof[m],e=st[elements[m]];
   for(let i=0;i<8;i++){
    let s=0;for(let j=0;j<8;j++)s+=K[8*i+j]*x[ids[j]];
    v[ids[i]]+=s*e;
   }
  }
  for(const j of support)v[j]=0
 }
 const neighbors=elements.map(k=>{
  const a=[];
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
   const i=k+y*W+x,w=2.05-Math.hypot(x,y);
   if(w>0&&k%W+x>=0&&k%W+x<W&&mask[i])a.push([i,w])
  }return a
 });
 const fNorm=Math.sqrt(dot(f,f));
 for(let step=0;step<=steps;step++){
  diag.fill(0);
  for(let m=0;m<elements.length;m++){
   const k=elements[m],e=st[k]=modulus*(.001+.999*cell[k]**3);
   for(let j=0;j<8;j++)diag[dof[m][j]]+=K[8*j+j]*e
  }
  mul(u,Ap);
  for(let i=0;i<N;i++){r[i]=f[i]-Ap[i];z[i]=p[i]=diag[i]?r[i]/diag[i]:0}
  let rz=dot(r,z),res=Math.sqrt(dot(r,r))/fNorm;
  for(let iter=0;iter<1400&&res>1e-6;iter++){
   mul(p,Ap);const alpha=rz/dot(p,Ap);
   for(let i=0;i<N;i++){u[i]+=alpha*p[i];r[i]-=alpha*Ap[i];z[i]=diag[i]?r[i]/diag[i]:0}
   let next=dot(r,z);for(let i=0;i<N;i++)p[i]=z[i]+next/rz*p[i];rz=next;res=Math.sqrt(dot(r,r))/fNorm
  }
  if(!Number.isFinite(res)||res>1e-4)throw Error('力学平衡未收敛，请检查狭窄连接或修改边界。');
  for(let m=0;m<elements.length;m++){
   const ids=dof[m];let strain=0;
   for(let i=0;i<8;i++)for(let j=0;j<8;j++)strain+=u[ids[i]]*K[8*i+j]*u[ids[j]];
   ce[elements[m]]=Math.max(0,strain)
  }
  const compliance=dot(u,f);
  output({step,compliance,res,mean:cell.reduce((a,b)=>a+b)/elements.length,density:Array.from(cell),energy:Array.from(ce,(v,i)=>v*st[i]),lo,hi,load:R.map(j=>[X(j),Y(j)]),supports:L.map(j=>[X(j),Y(j)])});
  if(step===steps)break;
  for(let m=0;m<elements.length;m++){
   const k=elements[m];let num=0,den=0;
   for(const [j,w] of neighbors[m]){num+=w*cell[j]*3*.999*modulus*cell[j]**2*ce[j];den+=w}
   sens[k]=num/(den*Math.max(.01,cell[k]))
  }
  let low=0,high=Math.max(...sens)*1e5;
  const next=grid();
  for(let t=0;t<66;t++){
   const l=(low+high)/2;let sum=0;
   for(const k of elements)sum+=next[k]=Math.min(1,cell[k]+.16,Math.max(.01,cell[k]-.16,cell[k]*Math.sqrt(sens[k]/l)));
   if(sum>volume*elements.length)low=l;else high=l
  }
  cell.set(next)
 }
}
if(typeof self!=='undefined')self.onmessage=e=>{try{run(e.data,v=>self.postMessage(v))}catch(e){self.postMessage({error:e.message})}};
