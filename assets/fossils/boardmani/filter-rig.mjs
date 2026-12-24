// Filter-feeding hypothesis. All coordinates below are millimetres in the GLB rest frame.
// The shield is the only known element. No change is made to the reference or print meshes.
import * as T from 'three';
import {feedingField} from './feeding-field.mjs';
import {feedingPanel} from './filter-panel.mjs';
const pi=Math.PI, TAU=2*pi, {sin,cos}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), C=c=>new T.Color(c);
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b);
const oral=V(35.125,-9.9,0);
const rest=[[41,-6.45,2.78],[42.48,-8.72,3],[43.95,-10.9,3.39],[44.8,-12.8,3.65],[45.1,-14.8,3.85],[44.85,-16.85,4],[44.1,-18.86,4.15],[42.84,-20.67,4.31],[41.23,-22.04,4.42],[39.24,-22.96,4.47],[37.13,-23.40,4.51],[34.08,-23,4.52]].map(p=>V(...p));
const links=rest.slice(1).map((p,i)=>p.clone().sub(rest[i]));

// Reused, tapered cross-sections, with a continuously oriented normal frame.
// The skin interpolates neighbouring tangents. Joint positions themselves are rigid.
function mantle(parent,steps,sides,material,pigment){
  const geo=new T.BufferGeometry(), n=(steps+1)*sides;
  const pos=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(3*n),3), faces=[];
  const phases=Array.from({length:sides},(_,i)=>i*TAU/sides);
  for(let i=0;i<=steps;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j, b=i*sides+(j+1)%sides, c=pigment(i/steps,phases[j]);
    col.setXYZ(a,c.r,c.g,c.b);
    if(i<steps)faces.push(a,b,b+sides,a,b+sides,a+sides);
  }
  geo.setAttribute('position',pos);geo.setAttribute('color',col);geo.setIndex(faces);
  const mesh=new T.Mesh(geo,material);parent.add(mesh);mesh.frustumCulled=false;
  const tangent=V(),x=V(),y=V(),point=V(),pole=V(0,0,1);
  const path=Array.from({length:steps+1},()=>V());
  function update(radius,flatten) {
    for(let i=0;i<=steps;i++){
      tangent.subVectors(path[Math.min(i+1,steps)],path[Math.max(0,i-1)]).normalize();
      x.crossVectors(pole,tangent).normalize(); y.crossVectors(tangent,x);
      const r=radius(i/steps);
      for(let j=0;j<sides;j++){
        const a=phases[j];
        point.copy(path[i]).addScaledVector(x,cos(a)*r).addScaledVector(y,sin(a)*r*flatten);
        pos.setXYZ(i*sides+j,point.x,point.y,point.z);
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();
  }
  return {path,update,mesh};
}
function armColour(u,a){
  const band=sin(u*11*pi), freckle=.5+.5*sin(183*u+7*a+2*sin(3*a+u*61));
  const colour=C(0x125155).lerp(C(0x55b5a2),.26+.24*cos(a)+.25*freckle);
  colour.lerp(C(0xf5a05c),.83*smooth(u,.53,.99)+.11*(1+cos(5*a+u*28)));
  colour.lerp(C(0x522d3c),.77*(1-smooth(Math.abs(band),0,.48)));
  return colour.lerp(C(0xf7d497),.6*smooth(freckle,.89,1)*smooth(sin(a*3.0+u*11),.27,1));
}
function bladeColour(u,a){
  return C(0x97443c).lerp(C(0xffc36a),.22+.63*u+.15*cos(a+u*4)).lerp(C(0xffefd1),.45*smooth(u,.68,1));
}
const bodyRadius=u=>(1.53-.81*u-.70*smooth(u,.81,1))*(.83+.17*Math.abs(sin(11*pi*u))**.55);
const plateRadius=u=>.045+.45*(1-u)**.7*(.85+.15*sin(pi*u));
const NP=54, RAKES=5, STEPS=4, N=2*RAKES*2*NP*STEPS*2;
function filterFans(parent){
  const mesh=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(3*N),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(3*N),3);
  for(let i=0;i<N;i++){
    const t=(Math.floor((i/2)%STEPS)+i%2)/STEPS;
    const c=C(0xe89450).lerp(C(0xffedba),.26+.66*t).multiplyScalar(.64+.31*sin(i*.004)**2);
    col.setXYZ(i,c.r,c.g,c.b);
  }
  mesh.setAttribute('position',points);mesh.setAttribute('color',col);
  const lines=new T.LineSegments(mesh,new T.LineBasicMaterial({transparent:true,opacity:.34,vertexColors:true,depthWrite:false}));
  lines.frustumCulled=false;lines.renderOrder=3;parent.add(lines);
  return points;
}
const radiusV=V(),temp=V(),point=V(),bent=V(),edge=V();
function makeArm(parent,skin,side) {
  const trunk=mantle(parent,88,18,skin,armColour);
  const joints=rest.map(p=>p.clone()), curve=new T.CatmullRomCurve3(joints,false,'centripetal');
  const blades=Array.from({length:RAKES},(_,i)=>{
    const branch=mantle(parent,20,10,skin,bladeColour);
    // A few spanwise stations on each animated fan provide the contact surface.
    const ribs=Array.from({length:9},()=>({base:V(),tip:V()}));
    return {branch,ribs,side,distal:i,base:V(),dist:V(),ridge:V(),axis:V(),along:V()};
  });
  const spurs=Array.from({length:5},()=>mantle(parent,7,7,skin,bladeColour));
  return {trunk,joints,curve,blades,spurs,side};
}
function pose(a,seconds,filaments,start){
  const {side,joints,trunk,curve}=a;
  const phase=seconds*1.88+.15*sin(.87*seconds)+side*(.14+.07*cos(seconds*.93));
  joints[0].copy(rest[0]);joints[0].z*=side;
  for(let i=0;i<11;i++){
    const d=links[i], t=i/10;
    const wave=phase-.87*t, sweep=.26*sin(wave)+.07*sin(2*wave-.29)+.07*t*sin(wave-.61);
    const curl=.39*t*t*sin(wave-.96), azimuth=Math.atan2(d.y,d.x)+sweep+curl;
    const opening=.105+.20*cos(wave-.23)+.055*sin(2*wave-.7)+Math.asin(d.z/d.length());
    radiusV.set(cos(azimuth)*cos(opening),sin(azimuth)*cos(opening),side*sin(opening));
    joints[i+1].copy(joints[i]).addScaledVector(radiusV,d.length());
  }
  trunk.path.forEach((p,i)=>curve.getPoint(i/88,p));trunk.update(bodyRadius,.86);
  // The five distal spurs follow the dorsal margin, away from the filter.
  a.spurs.forEach((spur,j)=>{
    const t=6.7+j*.89;
    curve.getPoint(t/11,temp);curve.getTangent(t/11,point);
    edge.set(-point.y,point.x,.06*side).normalize();
    const L=bodyRadius(t/11)+.78-j*.026;
    spur.path.forEach((p,k)=>{
      const u=k/7;
      p.copy(temp).addScaledVector(edge,u*L).addScaledVector(point,.74*u*u);
    });
    spur.update(u=>.27*(1-u)+.012,.64);
  });
  let cursor=start;
  for(const blade of a.blades){
    blade.phase=phase;
    const i=blade.distal,{branch,base,axis,along,ribs}=blade;
    curve.getPoint((i+2.87)/11,base);
    along.subVectors(joints[i+3],joints[i+2]).normalize();
    axis.set(along.y,-along.x,-side*.065).normalize();
    const reach=6.28-.24*i, swing=.20+.2*sin(phase-.21*i-.53);
    const fan=.23+.17*cos(phase-.12*i);
    blade.dist.copy(base).addScaledVector(axis,reach).addScaledVector(along,reach*swing);
    blade.dist.z+=side*(.44+.71*cos(phase-.3*i));
    blade.ridge.copy(base).lerp(blade.dist,.5).addScaledVector(along,.80-.08*i);
    blade.ridge.z+=side*.34;
    branch.path.forEach((p,j)=>{
      const u=j/20;
      p.copy(base).multiplyScalar((1-u)**2).addScaledVector(blade.ridge,2*u*(1-u)).addScaledVector(blade.dist,u*u);
    });
    branch.update(plateRadius,.57);
    for(let row=0;row<2;row++) for(let j=0;j<NP;j++){
      const u=.13+.855*(j+.39*row)/NP, k=Math.floor(20*u);
      temp.copy(branch.path[k]).lerp(branch.path[k+1],20*u-k);
      temp.z+=side*(row-.5)*.28;
      const L=(3.55-1.95*u)*(.98+.035*sin(j*9+i*19+row));
      edge.copy(temp).addScaledVector(along,L).addScaledVector(axis,L*(.28+.22*u));
      edge.z+=L*side*(fan+.27*(row-.5)+.055*sin(phase+u*5));
      if(!row&&j%7===0){const s=ribs[j/7];s.base.copy(temp);s.tip.copy(edge)}
      if(!row&&j===NP-1){ribs[8].base.copy(temp);ribs[8].tip.copy(edge)}
      bent.copy(temp);
      for(let step=1;step<=STEPS;step++){
        const v=step/STEPS;
        point.copy(temp).lerp(edge,v).addScaledVector(axis,.52*sin(pi*v));
        point.z+=.15*sin(pi*v)*sin(phase*1.5+u*2.4+i);
        filaments.setXYZ(cursor++,bent.x,bent.y,bent.z);
        filaments.setXYZ(cursor++,point.x,point.y,point.z);
        bent.copy(point);
      }
    }
  }
  return cursor;
}

// Capture is spatial. The same floating particle has to hit a moving filter,
// ride the raking endite, then reach the oral cone for the intake to increment.
function plankton(parent,blades){
  const count=420,field=feedingField(parent,blades);let active=168;
  const cloud=new T.BufferGeometry();
  const loc=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const hue=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const sizes=new T.BufferAttribute(new Float32Array(count),1);
  cloud.setAttribute('position',loc);cloud.setAttribute('color',hue);cloud.setAttribute('radius',sizes);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,
    uniforms:{scale:{value:720}},
    vertexShader:`attribute float radius;uniform float scale;varying vec3 tint;
      void main(){tint=color;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(radius*.001*projectionMatrix[1][1]*scale/gl_Position.w,1.2,16.);}`,
    fragmentShader:`varying vec3 tint;void main(){
      float d=length(gl_PointCoord-.5)*2.; if(d>=1.)discard;
      float cell=1.-smoothstep(.14,.42,d),rim=exp(-145.*(d-.55)*(d-.55));
      gl_FragColor=vec4(tint*(.69+cell+.32*rim),(.29+.48*rim+.53*cell)*(1.-smoothstep(.61,1.,d)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const cells=new T.Points(cloud,mat);cells.frustumCulled=false;cells.renderOrder=4;parent.add(cells);
  const stats={captured:0,intake:0};
  const tint=[0x94d485,0xeace62,0x76ced3,0xdca154].map(C);
  const gold=C(0xffab30).multiplyScalar(2.45), warm=C(0xffdf95).multiplyScalar(2.9);
  function respawn(p,burst=false){
    const r=Math.random();
    p.blade=null;p.age=0;p.rib=0;p.gain=.65+.75*r;
    p.p.set(burst?49+Math.random()*6:58+Math.random()*11,-11-Math.random()*(burst?11:17),(Math.random()<.5?1:-1)*(1+Math.random()*(burst?7.4:13)));
    p.start.copy(p.p);
    p.base=tint[Math.floor(Math.random()*tint.length)];
  }
  const particles=Array.from({length:count},(_,i)=>{
    const p={p:V(),start:V(),phase:Math.random()*TAU};respawn(p);
    p.p.x-=i/count*44;sizes.setX(i,.11+.15*Math.random());return p;
  });
  function advance(dt,t,speed,pix,density,mode){
    active=Math.round(density*168);cloud.setDrawRange(0,active);
    field.sample(dt,t,speed,mode);
    mat.uniforms.scale.value=pix;
    for(let i=0;i<active;i++){
      const p=particles[i],v=p.p;
      if(!p.blade&&dt>0){
        v.x+=dt*(field.vx(v.x,v.y)+.93*sin(t*1.07+p.phase)*speed);
        v.y+=dt*(field.vy(v.x,v.y)+.88*sin(v.x*.37+p.phase+t*1.6)+.36*cos(p.phase+t*1.7));
        v.z+=dt*(.76*cos(v.x*.34+1.51*t+p.phase)+Math.sign(v.z)*.17);
        if(v.x<18||v.y>1||v.y< -40||Math.abs(v.z)>24)respawn(p);
        if(v.x<53&&v.x>28){
          let dmin=.52*.52;
          for(const blade of blades){
            if(v.z*blade.side<0||v.distanceToSquared(blade.base)>95)continue;
            for(const rib of blade.ribs){
              edge.subVectors(rib.tip,rib.base);
              const u=T.MathUtils.clamp(temp.subVectors(v,rib.base).dot(edge)/edge.lengthSq(),0,1);
              const d=temp.addScaledVector(edge,-u).lengthSq();
              if(d<dmin){dmin=d;p.rib=rib;p.u=u;p.blade=blade}
            }
          }
          if(p.blade){p.start.copy(v);stats.captured++}
        }
      }else if(p.blade){
        // Retained particles travel with a deployed fan until the return stroke.
        if(p.age<.25)p.age=Math.min(.25,p.age+dt);
        else if(p.age>.25||cos(p.blade.phase)<.12)p.age+=dt;
        const t=p.age, b=p.blade;
        temp.copy(p.rib.base).lerp(p.rib.tip,p.u*(1-smooth(t,.06,.57)));
        v.copy(p.start).lerp(temp,smooth(t,0,.18)).lerp(b.ridge,smooth(t,.47,.84));
        const slide=smooth(t,.78,1.52);
        v.lerp(oral,slide);v.y-=1.95*sin(pi*slide);
        if(t>=1.52){stats.intake++;respawn(p)}
      }
      const c=p.blade?(p.age<.8?gold:warm):p.base;
      loc.setXYZ(i,v.x,v.y,v.z);hue.setXYZ(i,c.r*p.gain,c.g*p.gain,c.b*p.gain);
    }
    loc.needsUpdate=hue.needsUpdate=true;
  }
  function release(){
    let n=0;
    for(let i=0;i<active;i++)if(!particles[i].blade){respawn(particles[i],true);if(++n>=56)break}
  }
  return {advance,release,stats};
}
export function mountFeeding({scene,root,view,state,applyMode,focus,uniform,renderer}){
  const group=new T.Group();scene.add(group);group.scale.setScalar(.001);
  const originals=[root.getObjectByName('frontal_appendages'),root.getObjectByName('appendage_endites')];
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:0,side:T.DoubleSide,envMapIntensity:.22});
  const arms=[makeArm(group,skin,-1),makeArm(group,skin,1)];
  const strands=filterFans(group),water=plankton(group,arms.flatMap(a=>a.blades));
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,enabled=true,seconds=.14,wasActive=false;
  const panel=feedingPanel(view,{toggle(){
      enabled=!enabled;
      if(enabled){state.mode='real';state.dims=false;state.measure=false}
      applyMode();
    },pause(){paused=!paused;sync()},
    focus(){
      const exit=group.visible&&state.view==='feed';
      enabled=true;state.mode='real';state.measure=state.dims=false;applyMode();focus(exit?'obl':'feed');
    },
    release(){paused=false;water.release();sync()}
  });
  function sync(){
    const allowed=state.mode==='real'&&!state.dims&&!state.measure;
    group.visible=enabled&&allowed;
    for(const o of originals)o.visible=!group.visible;
    uniform.value=group.visible?1:0;
    scene.environmentIntensity=group.visible?.33:1;
    if(group.visible)renderer.toneMappingExposure=.9;
    panel.sync(group.visible,paused,allowed);
  }
  let changed='';
  function tick(dt){
    if(!group.visible){wasActive=false;return}
    group.position.copy(root.position);group.quaternion.copy(root.quaternion);
    const key=[state.density,state.field,panel.flow(),renderer.domElement.height].join('_');
    if(paused&&wasActive&&key===changed)return;changed=key;
    const step=paused?0:dt;seconds+=step;
    const pos=pose(arms[0],seconds,strands,0);
    pose(arms[1],seconds,strands,pos);strands.needsUpdate=true;
    water.advance(step,seconds,panel.flow(),renderer.domElement.height,state.density??1,state.field||0);
    panel.update(water.stats,seconds);
    wasActive=true;
  }
  return {tick,sync,enable(){enabled=true},view:panel.view,visible:()=>group.visible};
}
