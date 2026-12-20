import * as T from '../design/megalodon/vendor/three.module.js';
import {iceAt,iceEdge} from './ice.mjs';

// A local, compressed view of the chart's ice margin. A single draw call for
// the shelf, crevasses, submerged keels and the broken pack at its outer face.
export function createIce(scene){
 let seed=34421;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const positions=[],tri=(a,b,c)=>positions.push(...a,...b,...c);
 function berg(x,z,rx,rz,h,d,n){
  const rumple=.6+random()*.42;
  const ring=Array.from({length:n},(_,i)=>{
   const a=2*Math.PI*(i+.24*random())/n,u=Math.cos(a)*rx,v=Math.sin(a)*rz;
   const f=.78+.26*random(),k=.48+.48*random();
   return [[x+u*f*.53,-d*(.7+.3*random()),z+v*f*.55],
    [x+u*f,-.65*d*random(),z+v*f],
    [x+u,-.05+.11*random(),z+v],
    [x+u*(.8+.18*random()),h*(.26+.45*random()),z+v*.87],
    [x+u*k,h*(.6+.42*random()),z+v*k]];
  });
  const top=[x+.14*rx,h*rumple,z-.1*rz],bottom=[x,-d,z];
  for(let i=0;i<n;i++){
   const a=ring[i],b=ring[(i+1)%n];tri(top,b[4],a[4]);tri(bottom,a[0],b[0]);
   for(let j=0;j<4;j++){tri(a[j],b[j+1],b[j]);tri(a[j],a[j+1],b[j+1])}
  }
 }
 for(let j=-12;j<=12;j++){
  const z=j*5.7;
  berg(15+random()*5,z,9+4*random(),5.8,2.5+5*random(),8+12*random(),11);
  berg(28+random()*7,z,13,9,5+9*random(),13,9);
  berg(4+random()*2,z+1,1+1.4*random(),1.9+2*random(),.26+1.38*random(),1+4*random(),9);
 }
 for(let j=0;j<30;j++){
  const z=(j%2?1:-1)*(14+random()*27),r=.4+random()*2.2;
  berg(-random()*17,z,r*1.4,r,.56*r,r*1.9,7);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 const uniforms={sun:{value:0},time:{value:0},visibility:{value:1},ping:{value:0}};
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
  vertexShader:`
   varying vec3 p,n,ray;
   void main(){
    p=position;n=mat3(modelMatrix)*normal;
    vec4 w=modelMatrix*vec4(position,1.0);
    ray=cameraPosition-w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   uniform float sun,time,visibility,ping;
   varying vec3 p,n,ray;
   void main(){
    vec3 V=normalize(ray),N=normalize(n);
    N=dot(V,N)<0.0?-N:N;
    float f=pow(1.0-max(0.0,dot(N,V)),3.0);
    float lit=max(0.0,dot(N,normalize(vec3(-.37,.8,-.48))));
    float strata=p.y+.2*sin(p.z*.51+p.x*.66)+.14*cos(p.z*.23+p.y*.12);
    float vein=pow(.5+.5*cos(strata*8.0+.31*sin(6.0*p.z)),10.0);
    float melt=.55+.45*sin(time*.41+p.x+.3*p.y);
    float surf=smoothstep(-.08,.07,p.y+.032*sin(p.z*2.1+time));
    vec3 ice=mix(vec3(.065,.35,.45),vec3(.83,.96,1.),.31+.58*lit+.095*vein);
    vec3 keel=mix(vec3(.011,.064,.123),vec3(.04,.57,.71),exp(min(p.y,0.)*.18)*(.56+.4*lit+.04*melt));
    vec3 col=mix(keel,ice,surf)*(.53+.47*sun);
    col+=vec3(.28,.82,.97)*(.16*f+.33*exp(-abs(p.y)*10.)+.18*ping);
    col=mix(vec3(.028,.096,.16),col,visibility*exp(-.012*length(ray)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(geometry,material);mesh.name='Glacial shelf · terminus';mesh.visible=false;
 scene.add(mesh);
 return {mesh,update(s){
  const t=s.time||0;
  if(Math.abs(s.lat)<58||s.crawling||s.river||s.depth>82){mesh.visible=false;return}
  const {gap,extent}=iceAt(s.lon,s.lat,t);
  mesh.visible=gap<2.7;
  if(!mesh.visible)return;
  // Account for the local tangent and for longitude convergence at high latitudes.
  const slope=(iceEdge(s.lon+.05,s.lat,t)-iceEdge(s.lon-.05,s.lat,t))/(.1*Math.max(.1,Math.cos(s.lat*Math.PI/180)));
  mesh.rotation.y=s.heading-(s.lat>0?0:Math.PI)+(s.lat>0?1:-1)*Math.atan(slope);
  const range=8+Math.max(0,gap)*25/Math.hypot(1,slope);
  mesh.position.set(Math.cos(mesh.rotation.y)*range,s.depth+.16+.035*Math.sin(t*.75),-Math.sin(mesh.rotation.y)*range);
  mesh.scale.y=.85+extent*.42;
  uniforms.sun.value=s.sun??1;uniforms.time.value=t;
  uniforms.visibility.value=Math.min(1,(2.7-gap)*1.8)*Math.exp(-.012*s.depth);
  uniforms.ping.value=Math.exp(-2*(s.sonar??99));
 },dispose(){scene.remove(mesh);geometry.dispose();material.dispose()}};
}
