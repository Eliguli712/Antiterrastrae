// Local coordinates on a 1590-unit proof of the walking master. Positive angles
// turn clockwise, as in the author's poses.py. Every transform is an isometry.
const D=Math.PI/180,cos=Math.cos,sin=Math.sin,sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],plus=(a,b)=>[a[0]+b[0],a[1]+b[1]],mag=a=>Math.hypot(...a),angle=a=>Math.atan2(a[1],a[0])/D;
const wrap=a=>a-360*Math.floor((a+180)/360);
const dir=(a,r)=>[cos(a*D)*r,sin(a*D)*r];
function rigid(from,to,deg){
 const a=deg*D,c=cos(a),s=sin(a),tx=to[0]-from[0]*c+from[1]*s,ty=to[1]-from[0]*s-from[1]*c;
 return {a,c,s,tx,ty,point:([x,y])=>[tx+x*c-y*s,ty+x*s+y*c]};
}
// Solve the two rigid links with a clamped reach envelope and a prescribed
// flexion branch. The target is a toe, so first subtract both distal vectors.
function solve(P,base,goal,bend,meta,toe){
 const L=P.slice(1).map((p,j)=>mag(sub(p,P[j])));
 const q=sub(sub(goal,dir(meta,L[2])),dir(toe,L[3])),delta=sub(q,base);
 const r=Math.max(Math.abs(L[0]-L[1])+.02,Math.min(L[0]+L[1]-.01,mag(delta)));
 const A=angle(delta),alpha=Math.acos((r*r+L[0]**2-L[1]**2)/(2*r*L[0]))/D;
 const a=A+bend*alpha,b=angle(sub(dir(A,r),dir(a,L[0])));
 return [a,b,meta,toe]
}
const hip=[742,298],atlas=[239,193],chin=[232,193];
const shoulders={nf:[385,237],ff:[359,247]};
const hindStrike=[77,40,64,180];
// The plate rig's absolute angles are defined in an arched axial frame.
// Resolve forelimb angles into the rigid thorax frame before applying FK.
const local=(a,x)=>a.map((v,i)=>v-x[i]);
const strike={nf:local([203,224,238,222],[27,21,18,18]),ff:local([214,240,252,236],[24,23,22,22]),nh:hindStrike};
// Targets are distal joints, not deformed contours. The limb plane uses
// the forward (cranial) knee and the opposite elbow branch at all times.
const walkTarget={nf:[386,479],ff:[210,440],nh:[671,481],fh:[865,460]};
const reachTarget={nf:[319,482],ff:[237,457],nh:[704,481],fh:[860,457]};
const blade={nf:[20,38],ff:[16,44]};
function chain(P,name,from,angles,T){
 let pivot=from;
 angles.forEach((a,j)=>{const r=T[name+j]=rigid(P[j],pivot,a-angle(sub(P[j+1],P[j])));pivot=r.point(P[j+1])});
 return pivot
}
function back(P,name,from,A,T){
 let p=from;
 for(let j=P.length-2;j>=0;j--){const tr=T[name+j]=rigid(P[j+1],p,A(j));p=tr.point(P[j])}
 return p
}
function body(data,r,l,T){
 const base=-5*r+11*l,torso=-5*r+26*l;
 T.hip=T.sac=rigid(hip,hip,base);
 const q=back(data.lum,'l',T.sac.point(data.lum.at(-1)),j=>base+(torso-base)*(6.5-j)/7,T);
 T.chest=rigid(data.thor.at(-1),q,torso);
 for(let j=0;j<data.thor.length-1;j++)T['t'+j]=T.chest;
 const head=back(data.neck,'c',T.chest.point(data.neck.at(-1)),j=>torso+l*(3-j*1.6),T);
 T.head=rigid(atlas,head,torso+7*r+3*l);T.jaw=rigid(chin,T.head.point(chin),torso+r+l*3-28*l);
 for(const [k,p] of Object.entries(shoulders))T[k+'sc']=rigid(p,T.chest.point(p),torso+blade[k][0]*r+blade[k][1]*l);
 let root=T.sac.point(data.tail[0]);
 for(let j=0;j<data.tail.length-1;j++){
  const p=data.tail[j],next=data.tail[j+1],f=j/(data.tail.length-2);
  const a=angle(sub(next,p)),target=f<.16?35-156*f:f<.57?10-18*(f-.16):2.62-41*(f-.57)/.43;
  const tr=T['a'+j]=rigid(p,root,r*(-5+8*sin(f*6.3))+l*wrap(target-a));root=tr.point(next)
 }
}
export function makeRig(data){
 const R={},L={};body(data,1,0,R);body(data,0,1,L);
 const configs={};
 const first=(t,k)=>k.endsWith('f')?t[k+'sc']:t.hip;
 const plant=chain(data.legs.nh,'nh',L.hip.point(data.legs.nh[0]),hindStrike,{});
 for(const [key,P] of Object.entries(data.legs)){
  const initial=P.slice(1).map((p,j)=>angle(sub(p,P[j])));
  function stance(t,goal,shift){
   const [m,z]=[initial[2]+shift,initial[3]+shift];
   const tip=plus(plus(goal,dir(m,mag(sub(P[3],P[2])))),dir(z,mag(sub(P[4],P[3]))));
   return solve(P,first(t,key).point(P[0]),tip,key[1]==='f'?-1:1,m,z);
  }
  const rest={};body(data,0,0,rest);
  const walk=stance(rest,walkTarget[key],0);
  const reach=stance(R,reachTarget[key],key==='ff'?-18:0);
  const leap=strike[key]||solve(P,L.hip.point(P[0]),[plant[0]-44,plant[1]],1,initial[2]-10,initial[3]+4);
  configs[key]=walk.map((a,j)=>[a,wrap(reach[j]-a),wrap(leap[j]-a)]);
 }
 return (r,l)=>{
  const T={};body(data,r,l,T);
  for(const [key,P] of Object.entries(data.legs)){
   const angles=configs[key].map(([a,ar,al])=>a+r*ar+l*al);
   chain(P,key,first(T,key).point(P[0]),angles,T)
  }
  return T;
 }
}
