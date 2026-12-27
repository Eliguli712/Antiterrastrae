import * as T from '../design/megalodon/vendor/three.module.js';
import {icePerlin} from './ice.mjs';

// One mesh plus a sparse, emissive surface cloud. Each face remembers which
// sheet owns it, so echo returns and fractures can be rewound independently.
function build(f){
 const positions=[],parameters=[],corners=[],shards=[],pieces=[],dots=[],dotIds=[];
 for(const p of f.pieces){
  const flat=!!p.strength,n=flat?14:18,seed=f.seed+p.id;
  const noise=(x,z)=>icePerlin(x,z,seed)+.4*icePerlin(2.8*x,2.8*z,seed+7);
  const ring=[];
  for(let i=0;i<n;i++){
   const a=2*Math.PI*i/n,c=Math.cos(a),s=Math.sin(a);
   const warp=noise(c*1.7,s*1.7),ridge=noise(c*3.4+6,s*2.2);
   const x=c*p.rx,z=s*p.rz;
   const vertex=(r,y)=>[p.x+x*r,y,p.z+z*r];
   const shoulder=flat?.95:.84+.12*warp;
   ring.push([
    vertex((flat?.76:.47)+.23*warp,-p.depth*(.73+.22*ridge)),
    vertex(.92+.09*ridge,-p.depth*(.34+.17*warp)),
    vertex(1,0),
    vertex(.98+(flat?.02:.11)*warp,p.h*(.21+.18*ridge)),
    vertex(shoulder,p.h*(flat?.82+.09*ridge:.63+.28*ridge)),
    vertex((flat?.79:.54)+.14*ridge,p.h*(flat?.98+.02*warp:.83+.2*warp))
   ]);
  }
  const top=[p.x,p.h,p.z],base=[p.x,-p.depth,p.z];
  function face(a,b,c){
   const centre=a.map((x,i)=>(x+b[i]+c[i])/3);
   const v=noise(centre[0]*7.1,centre[2]*2.8);
   const crack=p.weak?1:p.strength?.5:0;
   for(const vertex of [a,b,c]){
    positions.push(...vertex);parameters.push(crack,0,-1);
    shards.push(...centre,v);pieces.push(p.id);
   }
   corners.push(1,0,0,0,1,0,0,0,1);
   // Barycentric samples, independently scrambled for each face.
   const count=flat?3:2;
   for(let i=0;i<count;i++){
    const u=Math.sqrt((i+.53)/count),w=(v*3+i*.618+8)%1;
    for(let j=0;j<3;j++)dots.push(a[j]*(1-u)+u*(b[j]*w+c[j]*(1-w)));
    dotIds.push(p.id);
   }
  }
  for(let i=0;i<n;i++){
   const a=ring[i],b=ring[(i+1)%n];
   face(top,b[5],a[5]);face(base,a[0],b[0]);
   for(let j=0;j<5;j++){face(a[j],b[j+1],b[j]);face(a[j],a[j+1],b[j+1])}
  }
 }
 const geometry=new T.BufferGeometry(),cloud=new T.BufferGeometry();
 const attribute=(g,name,values,size=3)=>g.setAttribute(name,new T.Float32BufferAttribute(values,size));
 attribute(geometry,'position',positions);attribute(geometry,'corners',corners);
 attribute(geometry,'properties',parameters);attribute(geometry,'shard',shards,4);
 geometry.computeVertexNormals();
 attribute(cloud,'position',dots);attribute(cloud,'echo',new Float32Array(dotIds.length),1);
 let priorScan,priorBroken;
 function update(f){
  if(f.scan===priorScan&&f.broken===priorBroken)return;
  priorScan=f.scan;priorBroken=f.broken;
  const signal=f.pieces.map(p=>(p.id in f.broken||!f.scan?.echoes[p.id])?0:1);
  const props=geometry.attributes.properties,echo=cloud.attributes.echo;
  for(let i=0;i<pieces.length;i++){
   const id=pieces[i];props.setY(i,signal[id]);props.setZ(i,f.broken[id]??-1);
  }
  for(let i=0;i<dotIds.length;i++)echo.setX(i,signal[dotIds[i]]);
  props.needsUpdate=echo.needsUpdate=true;
 }
 return {geometry,cloud,update};
}

export function createIce(scene){
 const uniforms={sun:{value:0},time:{value:0},age:{value:99}};
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
  vertexShader:`
   uniform float time;
   attribute vec3 corners,properties;
   attribute vec4 shard;
   varying vec3 p,n,ray,bary;
   varying vec2 echo;
   void main(){
    p=position;n=mat3(modelMatrix)*normal;
    bary=corners;echo=properties.xy;
    if(properties.z>=0.){
     float t=time-properties.z;
     if(t>1.35){gl_Position=vec4(2.,2.,2.,1.);return;}
     vec3 r=p-shard.xyz;
     float a=t*(4.+7.*shard.w);
     r.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*r.xy;
     p=shard.xyz+r*(1.-smoothstep(.28,1.35,t));
     p+=vec3(1.+3.*shard.w,2.7+2.*shard.w-4.9*t,5.*shard.w)*t;
    }
    vec4 w=modelMatrix*vec4(p,1.0);
    ray=cameraPosition-w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   uniform float sun,time,age;
   varying vec3 p,n,ray,bary;
   varying vec2 echo;
   void main(){
    vec3 V=normalize(ray),N=normalize(n);
    N=dot(V,N)<0.0?-N:N;
    float f=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float lit=max(0.,dot(N,normalize(vec3(-.37,.8,-.48))));
    float strata=p.y+.37*sin(p.z*.51+p.x*.66)+.21*cos(p.z*.23+p.y*.12);
    float vein=pow(.5+.5*cos(strata*4.+.31*sin(6.*p.z)),10.);
    float melt=.55+.45*sin(time*.41+p.x+.3*p.y);
    float surf=smoothstep(-.08,.07,p.y+.032*sin(p.z*2.1+time));
    vec3 ice=mix(vec3(.045,.23,.35),vec3(.84,.96,1.),.25+.65*lit+.09*vein);
    vec3 keel=mix(vec3(.011,.064,.123),vec3(.04,.57,.71),exp(min(p.y,0.)*.12)*(.54+.38*lit+.08*melt));
    vec3 col=mix(keel,ice,surf)*(.46+.54*sun);
    col+=vec3(.28,.82,.97)*(.16*f+.33*exp(-abs(p.y)*10.));
    col=mix(vec3(.021,.07,.12),col,exp(-.009*length(ray)));
    // Filaments and a one-metre depth graticule crystallize after the points.
    vec3 delta=bary/max(fwidth(bary),vec3(.0001));
    float edge=1.-smoothstep(.15,1.05,min(min(delta.x,delta.y),delta.z));
    float grid=1.-smoothstep(.0,.045+fwidth(p.y),abs(fract(p.y+.5)-.5));
    float pulse=echo.y*smoothstep(.62,1.1,age)*(1.-smoothstep(3.1,4.,age));
    vec3 tint=echo.x>.75?vec3(1.,.29,.064):echo.x>.25?vec3(.028,.94,.67):vec3(.075,.42,1.);
    col=mix(col,.25*col+tint*(.17+.32*lit+.39*edge+.11*grid+.35*f),pulse);
    col+=pulse*tint*exp(-abs(p.y+mod(age*12.,44.)-10.)*1.8);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`});
 const pointMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,
  vertexShader:`
   uniform float age;
   attribute float echo;
   varying float alpha;
   void main(){
    float phase=fract(dot(position,vec3(.967,.651,2.372)));
    float d=age-.37*phase;
    alpha=echo*smoothstep(0.,.2,d)*(1.-.91*smoothstep(.51,.98,d))*(1.-smoothstep(3.1,4.,age));
    alpha*=.42+.58*pow(.5+.5*cos(age*8.+phase*28.),4.);
    vec4 q=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*q;
    gl_Position.z-=.00018;
    gl_PointSize=clamp((145.+110.*phase)/max(.1,-q.z),2.,14.);
   }`,
  fragmentShader:`
   varying float alpha;
   void main(){
    vec2 uv=abs(gl_PointCoord-.5)*2.;
    float star=exp(-length(uv)*5.)+.44*exp(-18.*min(uv.x,uv.y)-2.*max(uv.x,uv.y));
    gl_FragColor=vec4(.53,.94,1.,star*alpha);
   }`});
 const mesh=new T.Mesh(new T.BufferGeometry(),material),points=new T.Points(new T.BufferGeometry(),pointMat);
 mesh.name='Glacial shelf · terminus';points.name='Ice echoes · sonar';mesh.visible=false;
 mesh.add(points);scene.add(mesh);
 let patch,seed;
 return {mesh,update(s){
  const f=s.iceField;
  mesh.visible=!!f;
  if(!f)return;
  if(!patch||seed!==f.seed){
   mesh.geometry.dispose();points.geometry.dispose();
   seed=f.seed;patch=build(f);mesh.geometry=patch.geometry;points.geometry=patch.cloud;
  }
  patch.update(f);
  const a=s.heading-f.axis,c=Math.cos(a),sn=Math.sin(a);
  mesh.rotation.y=a;
  mesh.position.set(-f.x*c-f.z*sn,s.depth+.16+.029*Math.sin(s.time*.75),f.x*sn-f.z*c);
  points.visible=!!f.scan;
  uniforms.sun.value=s.sun??1;uniforms.time.value=s.time;
  uniforms.age.value=f.scan?s.time-f.scan.time:99;
 },dispose(){
  scene.remove(mesh);mesh.geometry.dispose();points.geometry.dispose();material.dispose();pointMat.dispose();
 }};
}
