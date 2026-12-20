// The two sites are illustrative facing-surface samples, in the metre frame of
// great-white-jaw.bin. Scan indices are shared by the support study and viewer.
// Candidate pairs were screened for positive facing cosines on both surfaces,
// monotonic gap and a clear centre line at each integer angle from 5 to 55°.
import * as THREE from './vendor/three.module.js';
export const sites={
 anterior:{ids:[80512,80297],fixed:new THREE.Vector3(.05040000379085541,.2241000086069107,.09539999812841415),
  moving:new THREE.Vector3(.05040000379085541,-.22860001027584076,.044099997729063034)},
 posterior:{ids:[126741,119598],fixed:new THREE.Vector3(0.12959998846054077,0.08100000023841858,-0.013500002212822437),
  moving:new THREE.Vector3(0.11340001225471497,-0.10260000824928284,0.0044999984093010426)}
};

// Imported bodies approach along a tangent to the midplane. Keep both
// support-plane clearances equal for the whole approach, including side tests.
export function insertionAxis(position,normal){
 const path=position==='posterior'?new THREE.Vector3(.075,.021,0):new THREE.Vector3(0,.087,0);
 const span=path.length();
 path.addScaledVector(normal,-path.dot(normal));
 if(path.lengthSq()<1e-12)path.crossVectors(normal,new THREE.Vector3(0,0,1));
 return path.setLength(span);
}

// J0–J2 are existing independent 1 kPa linear tests on this same 589,700-tet
// reference domain. Keep these controls entirely separate from the 10 kPa
// stress textures and from the interactive two-contact approximation.
const centres=[[-.168,.105,-.029099997838338217],[.17070000712076824,.0995999959309896,-.020999999364217124]];
export function boundaryIndices(coords,triangles){
 const held=[],lateral=[],side=[new Set(),new Set()],counts=[0,0];
 // All 15,559 fixed boundary vertices are separated by the gap between
 // y = −189.0 and −188.1 mm. Interior constrained nodes are not drawn.
 for(let p=1;p<coords.length;p+=3)if(coords[p]<-.1885)held.push((p-1)/3);
 for(let p=0;p<triangles.length;p+=3){
  const a=3*triangles[p],b=3*triangles[p+1],c=3*triangles[p+2];
  const x=(coords[a]+coords[b]+coords[c])/3;
  if(Math.abs(x)<.132)continue;
  const j=Number(x>0),o=centres[j],dx=x-o[0];
  const dy=(coords[a+1]+coords[b+1]+coords[c+1])/3-o[1];
  const dz=(coords[a+2]+coords[b+2]+coords[c+2])/3-o[2];
  if(dx*dx+dy*dy+dz*dz>.035**2)continue;
  counts[j]++;side[j].add(triangles[p]).add(triangles[p+1]).add(triangles[p+2]);
 }
 lateral.push(...side[0],...side[1]);
 if(held.length!==15559||counts[0]!==6465||counts[1]!==6484||side[0].size!==3389||side[1].size!==3391)
  throw Error('Jaw boundary reference mismatch');
 return {held,lateral,counts};
}
const copy={
 en:['Boundary study','Hide supports','End restraint','Paired fixed supports','Paired elastic supports','Archived · 1 kPa','fixed nodes','spring nodes','peak displacement','Independent test. Only the support locations follow the moving jaw.'],
 zh:['边界条件对照','隐藏支撑','端部固定','双侧固定支撑','双侧弹性支撑','存档工况 · 1 kPa','固定节点','弹簧节点','最大位移','独立对照实验。运动时仅显示支撑位置随颌骨移动。'],
 de:['Lagerungsstudie','Lager ausblenden','Endfixierung','Beidseitig fixiert','Beidseitig elastisch','Archiv · 1 kPa','fixierte Knoten','Federknoten','max. Verschiebung','Separater Versuch. Nur die Lagerorte folgen der Bewegung.'],
 it:['Vincoli','Nascondi appoggi','Estremità bloccata','Vincoli laterali fissi','Appoggi elastici laterali','Archivio · 1 kPa','nodi fissi','nodi elastici','spostamento massimo','Prova distinta. Soltanto gli appoggi seguono il movimento.'],
 el:['Στηρίξεις','Απόκρυψη','Πάκτωση άκρου','Πλευρικές πακτώσεις','Ελαστικές στηρίξεις','Αρχείο · 1 kPa','σταθεροί κόμβοι','ελαστικοί κόμβοι','μέγ. μετατόπιση','Ξεχωριστή δοκιμή. Μόνο οι θέσεις στήριξης ακολουθούν την κίνηση.'],
 ru:['Граничные условия','Скрыть опоры','Заделка конца','Жёсткие боковые опоры','Упругие боковые опоры','Архив · 1 кПа','закреплённых узлов','упругих узлов','макс. смещение','Отдельное испытание. При движении показаны только места опор.'],
 la:['Fulcra','Occulta fulcra','Extremum fixum','Latera fixa','Latera elastica','Archivum · 1 kPa','nodi fixi','nodi elastici','motus maximus','Experimentum separatum. Sola loca fulcrorum maxillam sequuntur.'],
};
export function installBoundaryStudy(host,scene,jaw,geometry,gape,hinge,draw){
 const controls=host.closest('#great-white-jaw')?.querySelector('.great-white-jaw-controls');
 if(!controls)return;
 const label=document.createElement('label'),title=document.createElement('span'),select=document.createElement('select');
 const text=document.createElement('p');text.className='caption';text.setAttribute('role','status');
 select.dataset.jawBoundary='';
 for(const v of ['off','J0','J1','J2'])select.add(new Option('',v));
 label.append(title,select);
 const display=controls.querySelector('[data-jaw-display]');
 display.closest('label').after(label,text);
 let markers,indices;
 function setup(){
  const attr=geometry.getAttribute('position');indices=boundaryIndices(attr.array,geometry.index.array);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',attr);
  const mat=new THREE.ShaderMaterial({
   uniforms:{angle:gape,hinge:{value:hinge},shade:{value:new THREE.Color()},scale:{value:Math.min(2,window.devicePixelRatio||1)}},
   transparent:true,depthWrite:false,depthTest:false,
   vertexShader:`uniform float angle,scale;uniform vec2 hinge;
   void main(){
    vec3 p=position;
    float a=(1.0-smoothstep(-.065,.022,p.y))*angle;
    vec2 v=p.yz-hinge;float s=sin(a),c=cos(a);
    p.yz=hinge+vec2(c*v.x-s*v.y,s*v.x+c*v.y);
    vec4 eye=modelViewMatrix*vec4(p,1.0);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=scale*clamp(.94/max(-eye.z,.01),1.4,5.4);
   }`,
   fragmentShader:`uniform vec3 shade;
   void main(){
    float w=1.0-smoothstep(.22,.5,length(gl_PointCoord-vec2(.5)));
    gl_FragColor=vec4(shade,.62*w);
    #include <colorspace_fragment>
   }`
  });
  markers=new THREE.Points(geo,mat);markers.frustumCulled=false;markers.renderOrder=5;
  // Inherit the parent's visibility. Stress mode hides this entire layer.
  jaw.add(markers);
 }
 function sync(){
  const {lang}=document.documentElement,c=copy[lang.toLowerCase().split('-')[0]]||copy.en;
  title.textContent=c[0];Array.from(select.options).forEach((op,i)=>op.textContent=(i?op.value+' · ':'')+c[i+1]);
  const archive=display.value!=='motion',id=select.selectedIndex-1,enabled=id>=0&&!archive;
  select.disabled=archive;text.hidden=!enabled;
  if(enabled){
   if(!markers)setup();
   const selected=id?indices.lateral:indices.held;
   if(markers.userData.nodes!==selected){
    markers.geometry.setIndex(selected);markers.userData.nodes=selected;
   }
   markers.material.uniforms.shade.value.set([0xffb265,0x52edfe,0x6bffac][id]);
   host.dataset.supportNodes=String(selected.length);
   const peak=[19.970,3.028,3.437][id].toFixed(3);
   text.textContent=c[5]+' · '+[20025,6780,6780][id]+' '+c[id===2?7:6]+' · '+c[8]+' '+peak+' mm. '+c[9];
  }else{delete host.dataset.supportNodes;text.textContent=''}
  if(markers)markers.visible=enabled;
  draw();
 }
 select.addEventListener('change',sync);display.addEventListener('change',sync);
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 sync();
}
