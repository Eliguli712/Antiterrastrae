import * as T from 'three';
// Body-local coordinates, normalised to shield length. Only the original
// shield is selectable for measurement. Limb phase and foraging are analogies.
const pi=Math.PI,{sin,cos}=Math;
const legMat=new T.MeshStandardMaterial({color:0xc78b60,roughness:.65,metalness:0});
const cornea=new T.MeshPhysicalMaterial({color:0x08212a,roughness:.17,clearcoat:1});
const ridge=new T.MeshStandardMaterial({color:0xd6995f,roughness:.51});
const lens=new T.MeshStandardMaterial({color:0x46afac,roughness:.24,emissive:0x1d645e,emissiveIntensity:.39});
const ellipsoid=new T.SphereGeometry(1,22,15);
const shank=new T.CylinderGeometry(.62,1,1,6);
const up=new T.Vector3(0,1,0);
export function walker(shell,length,x,z,angle,order){
 const axis=new T.Group(),skin=new T.Group(),parts=new T.Group();
 axis.add(skin);skin.add(shell,parts);parts.scale.setScalar(length*.001);
 function spot(mat,px,py,pz,w,h,d){
  const o=new T.Mesh(ellipsoid,mat);o.scale.set(w,h,d);o.position.set(px,py,pz);parts.add(o);return o;
 }
 for(const side of [-1,1]){
  const eye=.162*side;
  spot(ridge,.287,.098,eye,.059,.029,.041);
  spot(cornea,.292,.111,eye,.051,.033,.034);
  for(let i=0;i<6;i++)for(let j=0;j<3;j++){
   const a=(i-2.5+.38*(j%2))*.40,b=.19+j*.53;
   spot(lens,.292+.050*sin(a),.111+.032*cos(a)*cos(b),eye+side*.033*cos(a)*sin(b),.0058,.0042,.0049);
  }
 }
 const legs=new T.InstancedMesh(shank,legMat,2*(13*4+15+2*3));
 legs.frustumCulled=false;legs.instanceMatrix.setUsage(T.DynamicDrawUsage);parts.add(legs);
 const link=new T.Object3D(),dir=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
 let k=0;
 function segment(x,y,z,r){
  b.set(x,y,z);dir.subVectors(b,a);
  link.position.lerpVectors(a,b,.5);link.scale.set(r,dir.length()*1.06,r);
  link.quaternion.setFromUnitVectors(up,dir.normalize());
  link.updateMatrix();legs.setMatrixAt(k++,link.matrix);a.copy(b);
 }
 // Floc disperses at the anterior scrape. It remains above the sediment.
 const material=new T.PointsMaterial({color:0xf2c690,size:length*.000022,transparent:true,opacity:.56,depthWrite:false});
 const particles=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(144*3),3).setUsage(T.DynamicDrawUsage);
 particles.setAttribute('position',p);
 const plume=new T.Points(particles,material);plume.frustumCulled=false;axis.add(plume);plume.scale.copy(parts.scale);
 // Short curved patrols centred on the original locality, with a probing pause.
 const radius=.00046*length,rate=.15+.024*order;
 const cx=x-radius*sin(angle),cz=z-radius*cos(angle);
 let travel=0,phase=order*.93;
 function step(dt,visible){
  phase+=dt;
  const scrape=T.MathUtils.smoothstep(Math.sin(.96*phase),.43,.96);
  travel+=dt*rate*(1-.935*scrape);
  const yaw=angle+travel;
  axis.position.x=cx+radius*sin(yaw);axis.position.z=cz+radius*cos(yaw);
  axis.rotation.y=yaw;
  const lift=.068+.002*cos(phase*3.5);
  skin.position.y=lift*length*.001;
  skin.rotation.z=-scrape*(.052+.011*cos(8*phase));
  parts.visible=plume.visible=visible;
  if(!visible)return;
  k=0;
  for(const side of [-1,1]){
   for(let i=0;i<13;i++){
    const gait=travel*.46/.095*2*pi-i*.95+side*.34;
    const x0=.121-.038*i,reach=.40-.006*i;
    const swing=sin(gait)*.027;
    const down=-lift-x0*skin.rotation.z;
    const stepH=.029*Math.max(0,cos(gait));
    a.set(x0,.028,side*.079);
    segment(x0+swing*.22,.003,side*.247,.012);
    segment(x0+swing*.45,.011+stepH*.31,side*(reach-.035),.0095);
    segment(x0+swing,down+.018+stepH,side*(reach+.016),.007);
    segment(x0+swing+.017,down+.002+stepH,side*(reach+.031),.0046);
   }
   for(let i=0;i<2;i++){
    const t=phase*6+side*.4-i*.96;
    a.set(.31-i*.046,.021,side*.117);
    segment(.368-i*.065,.004,side*.264,.011);
    segment(.426-i*.047+.025*cos(t),-.008,side*(.23+.042*sin(t)),.008);
    segment(.45-i*.048+.025*cos(t),-lift-.45*skin.rotation.z+.005+.012*(1+sin(t)),side*(.161+.075*sin(t)),.005);
   }
   a.set(.377,.022,.118*side);
   for(let i=1;i<=15;i++){
    const u=i/15;
    segment(.377+.31*u-.038*u*u,.022-.026*sin(u*2.3)+.019*u*cos(phase*2.2+side),
     side*(.118+.22*u+.083*u*sin(phase*1.8+side+u*2)),.007-.005*u);
   }
  }
  legs.instanceMatrix.needsUpdate=true;
  for(let i=0;i<p.count;i++){
   const t=(phase*(.38+.15*sin(i*3))+.618*i)%1,spread=i*.618*2*pi;
   p.setXYZ(i,.45-.41*t+.05*cos(spread),.004+(.015+.094*scrape)*sin(t*pi)*(.53+.46*cos(i)),
     (i%2?1:-1)*(.19+.12*sin(i*5.1)+.27*t*sin(spread)));
  }
  material.opacity=.12+.50*scrape;p.needsUpdate=true;
 }
 step(0,true);return {axis,step};
}
