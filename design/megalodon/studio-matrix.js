// Display finish only. Units of the studio assembly are mm. Positions and normals in
// the original CAD buffers, joint clearances and the exported parts remain unchanged.
// The removable cap begins at z=88.259 mm. The socket sits over the 80.739 mm upper nodes.
export const seat = 86.6;
export const finishes = ['glass','cap','socket','rock'];

// Mesh-local coordinates keep the strata continuous across the seated joint, and
// attached to each part when the cap moves. No UV seams and no displacement.
const strata = `
 varying vec3 lcPoint;
 float lcHash(vec3 p){
   p=fract(p*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);
   return fract((p.x+p.y)*p.z);
 }
 float lcNoise(vec3 p){
   vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
   return mix(
    mix(mix(lcHash(i),lcHash(i+vec3(1,0,0)),f.x),mix(lcHash(i+vec3(0,1,0)),lcHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(lcHash(i+vec3(0,0,1)),lcHash(i+vec3(1,0,1)),f.x),mix(lcHash(i+vec3(0,1,1)),lcHash(i+vec3(1)),f.x),f.y),f.z);
 }
`;
const pigments = `
  vec3 lp=lcPoint;
  float footprint=max(length(dFdx(lp)),length(dFdy(lp)));
  float eroded=lcNoise(lp*.13)+.36*lcNoise(lp*.48)+.095*lcNoise(lp*1.76);
  float z=lp.z+.056*lp.x+.034*lp.y+2.05*eroded;
  float beds=lcNoise(vec3(lp.xy*.046,z*.38));
  float seams=lcNoise(vec3(lp.xy*.23,z*1.04));
  float gravel=lcNoise(vec3(lp.xy,z*.76)*1.31+.8*eroded);
  float grit=mix(lcNoise(lp*4.07),.5,smoothstep(.12,.6,footprint));
  float lightSand=smoothstep(.24,.84,.69*beds+.31*eroded);
  float dolomite=smoothstep(.60,.82,.66*seams+.34*beds);
  float nodules=smoothstep(.60,.75,gravel+.20*(grit-.5)+.14*(.55-beds));
  vec3 matrixColor=mix(vec3(.095,.077,.057),vec3(.46,.363,.236),lightSand);
  matrixColor=mix(matrixColor,vec3(.69,.58,.424),dolomite*.75);
  matrixColor*=.63+.32*grit+.22*seams+.25*eroded;
  matrixColor=mix(matrixColor,vec3(.035,.030,.024),nodules*.93);
  diffuseColor.rgb*=matrixColor;
  float lcHeight=.46*eroded+.13*seams+.062*grit+.085*nodules;
`;
// Surface gradient in the tangent plane, expressed in view space. The artist's
// relief is an optical cue only, so the original fit is preserved even on close-up.
const relief = `
  vec3 lcDx=dFdx(-vViewPosition),lcDy=dFdy(-vViewPosition);
  vec3 lcX=cross(lcDy,normal),lcY=cross(normal,lcDx);
  float lcDet=dot(lcDx,lcX);
  vec3 lcGrad=dFdx(lcHeight)*lcX+dFdy(lcHeight)*lcY;
  normal=normalize(normal-sign(lcDet)*lcGrad/max(abs(lcDet),1.e-8));
`;
export function supportMaterials(THREE,main,cap,glass){
 const rock=new THREE.MeshStandardMaterial({color:0xffffff,metalness:0,roughness:.91,envMapIntensity:.78,side:THREE.DoubleSide});
 const socket=rock.clone(),frame=glass.clone();
 const cut=seat.toFixed(2);
 function install(mat,kind){
  mat.customProgramCacheKey=()=> 'lee-creek-v1-'+kind;
  mat.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lcPoint;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nlcPoint=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+strata);
   if(kind==='frame'){
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(lcPoint.z>='+cut+')discard;');
   }else{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+pigments)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+relief+(kind==='socket'?'\nif(lcPoint.z<'+cut+')discard;':''));
   }
  };
 }
 install(rock,'rock');install(socket,'socket');install(frame,'frame');
 // The paired masks split the *same* triangles. No caps, holes or geometry edits.
 const exterior=new THREE.Mesh(main.geometry,socket);
 exterior.visible=false;main.add(exterior);
 return mode=>{
   if(!finishes.includes(mode))return;
   exterior.visible=mode==='socket';
   main.material=mode==='rock'?rock:mode==='socket'?frame:glass;
   cap.material=mode==='glass'?glass:rock;
 };
}

// Lower-cost painter used when WebGL is unavailable. All samples use the original
// mesh positions, so repainting / turning the camera cannot reseed the pattern.
export function faceStone(name,mode,points,stride,index,i){
 if(mode==='glass'||(mode==='cap'&&name!=='cap'))return null;
 const a=index[i]*stride,b=index[i+1]*stride,c=index[i+2]*stride;
 const center=k=>(points[a+k]+points[b+k]+points[c+k])/3;
 const z=center(2);
 if(mode==='socket'&&z<seat)return null;
 const x=center(0),y=center(1);
 const t=z+.056*x+.034*y+.54*Math.sin(.18*x+.2*y);
 const sand=.5+.29*Math.sin(.7*t)+.14*Math.sin(1.9*t)+.07*Math.cos(y+x);
 const grain=Math.sin(x*12.989+y*78.233+z*42.378)*43758.545;
 const fragment=grain-Math.floor(grain);
 const grade=fragment>.89?.42:.86+.25*fragment;
 return [(90+110*sand)*grade,(79+99*sand)*grade,(65+85*sand)*grade];
}
