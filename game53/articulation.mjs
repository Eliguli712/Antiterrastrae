import * as T from '../design/megalodon/vendor/three.module.js';
import {axial} from './stations.mjs';
export function axialX(x){
 const a=3.18-7.25*Math.max(0,Math.min(1,(x+5.01)/10.014));
 return a>=2.025?1.88+1.35*(a-2.025)/1.155:a-.145*Math.max(0,Math.min(1,(a-.45)/1.575))
}
const pivots=axial.map(axialX);
export function bind(g,labels){
 const x=g.attributes.position.array,fix=new Float32Array(x.length/3);
 for(let i=0;i<fix.length;i++){
  const k=labels[i]&63;
  fix[i]=k<2?2.14:k<4?x[3*i]:pivots[k]
 }
 g.setAttribute('station',new T.BufferAttribute(fix,1));return g
}
// Comparative additions, kept separate from the original C-301 faces.
const parts=[];
export function articulation(id){
 if(parts[id])return parts[id];
 const pieces=[];
 let pos=[],idx=[],jaw=[],anchor=[];
 function flush(label){
  const g=new T.BufferGeometry();
  for(const [name,source,n] of [['position',pos,3],['mandible',jaw,1],['station',anchor,1]])g.setAttribute(name,new T.Float32BufferAttribute(source,n));
  g.setIndex(idx);g.computeVertexNormals();g.userData.part=label;pieces.push(g);
  pos=[];idx=[];jaw=[];anchor=[]
 }
 function rod(a,b,r,start=a[0],end=b[0],type=0,lower=0){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A).normalize();
  const X=new T.Vector3().crossVectors(D,Math.abs(D.y)>.92?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize(),Y=D.clone().cross(X);
  const shape=type===1?[.03,.86,1,.99,.92,.78,.65,.51,.37,.24,.05]:type===2?[1,1,1]:[.02,.9,1.09,.89,.7,.73,.91,1,.9,.02];
  const count=type===1?14:9;
  for(let k=0;k<shape.length;k++){
   const u=k/(shape.length-1),P=A.clone().lerp(B,u);
   if(type===1)P.x+=.019*u*(1-u);
   for(let j=0;j<count;j++){
    const f=j*2*Math.PI/count,t=pos.length/3,m=t+(j===count-1?1-count:1);
    const V=P.clone().addScaledVector(X,Math.cos(f)*r*shape[k]).addScaledVector(Y,Math.sin(f)*r*shape[k]);
    pos.push(...V.toArray());jaw.push(lower);anchor.push(start+(end-start)*u);
    if(k)idx.push(t-count,m-count,t,m-count,m,t)
   }
  }
 }
 const cord=[[1.99,.167,0],...pivots.slice(4).map(x=>[x,.238-.102*Math.max(0,(.49-x)/2.4)-.074*Math.max(0,(-x-1.95)/2),0])];
 for(let i=1;i<cord.length;i++){
  const p=cord[i],q=cord[i-1],r=.018*(1-.68*(i/cord.length)**2);
  rod(q,p,r,q[0],p[0],2);
  if(i<37)for(const sign of [-1,1])rod(p,[p[0]-.048,p[1]-.026,sign*.089],r*.36,p[0],p[0],2)
 }
 flush('Spinal cord and paired roots');
 for(let i=2;i<cord.length-1;i++){
  const [x,y]=cord[i],r=.058*(1-.74*(i/cord.length)**3);
  const mid=.5*(x+cord[i-1][0]);
  rod([mid-.011,y-.052,0],[mid+.011,y-.052,0],r,x,cord[i-1][0])
 }
 flush('Intervertebral discs');
 const hand=(t,d,side)=>{
  const X=id?1.38-1.07*t:1.62-1.41*t;
  const Y=id?-.18-(id===2?.72:.61)*t:-.32-1.03*t-.12*Math.sin(t*3.14);
  return [X+d,Y,side*(id?.51+(id===2?.92:1.12)*t:.455+1.513*t)]
 };
 for(const s of [-1,1]){
  rod([1.49,-.08,s*.35],hand(.13,0,s),.069);
  for(const d of [-1,1])rod(hand(.13,d*.035,s),hand(.31,d*.092,s),d<0?.033:.041);
  for(let j=-2;j<=2;j++){
   const u=.35-Math.abs(j)*.008,d=j*.079;
   rod(hand(u-.029,d,s),hand(u+.028,d,s),.037);
   let prev=hand(u+.03,d,s);
   const n=[3,6,8,7,4][j+2],stop=[.57,.82,.94,.86,.66][j+2];
   for(let i=1;i<=n;i++){
    const a=i/n,next=hand(u+.03+(stop-u-.03)*a,d*(1+.64*a),s);
    rod(prev,next,.026-.013*a);prev=next
   }
  }
 }
 flush('Pectoral girdle · radius, ulna, carpals and five digital rays');
 if(id){
  for(const lower of [0,1])for(const s of [-1,1]){
   const count=id===1?13+lower:15;
   for(let j=0;j<count;j++){
    const u=(j+lower*.44)/count,x=2.596+.565*u;
    const seam=-.047-.20*(x-2.68),z=s*(.14-.076*u*u-.011*lower);
    const sign=lower?1:-1,L=(id===1?.111:.078)*(1-.23*u);
    const base=[x,seam-sign*(L*.75+.012),z];
    rod(base,[x-.012+.024*u,base[1]+sign*L,z+.003*s],id===1?.022:.016,2.14,2.14,1,lower)
   }
  }
  flush('Paired upper and mandibular tooth rows')
 }
 return parts[id]=pieces
}
