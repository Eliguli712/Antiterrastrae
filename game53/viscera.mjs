// Comparative soft tissues in the C-301 display frame. No organ is a CT
// measurement of the mount or a preserved part of either fossil. +x rostral,
// +y dorsal, +z right. The two reconstructions follow the rig's proportions.
// Thorax doi:10.1002/ar.22900, heart PMC8833494, airway doi:10.1292/jvms.61.1137,
// abdomen NOAA Procedures for Sampling Dolphins, repository record 5763.
import * as T from '../design/megalodon/vendor/three.module.js';

const cache=new Map(),tau=2*Math.PI,ice=[.65,.975,1],coral=[1,.215,.12],
 blue=[.19,.44,1],cream=[1,.72,.405],rose=[1,.552,.39],gold=[1,.77,.28];
const sides=[-1,1];

// Combine independent closed surfaces with the same animation and opacity.
// The section names and ranges remain available for inspection without
// material groups, each of which would incur an additional GPU draw.
class Tissue {
 constructor(name,amp,alpha,circulation,reveal,pod=false,order=2,flow=false){
  Object.assign(this,{name,amp,alpha,circulation,reveal,pod,order,flow});
  this.p=[];this.dye=[];this.uv=[];this.faces=[];this.parts=[];
 }
 start(name){
  this.parts.push({name,first:this.faces.length});
 }
 vertex(x,y,z,c,shade=1,u=0){
  this.p.push(x,y,z);this.dye.push(c[0]*shade,c[1]*shade,c[2]*shade);
  this.uv.push(u,0);
 }
 // Close the first and last section at a single pole for smooth tip normals.
 bridge(a,b,m,first=false,last=false){
  for(let j=0;j<m;j++){
   const k=(j+1)%m;
   if(first)this.faces.push(a,b+k,b+j);
   else if(last)this.faces.push(a+j,a+k,b);
   else this.faces.push(a+j,a+k,b+j,a+k,b+k,b+j);
  }
 }
 // Row = axial position, centre height, offset, vertical and lateral radii.
 // The monotonic clamp prevents cubic spline overshoot at the narrow ends.
 volume(name,c,rows,m=18,fold=0,steps=4){
  this.start(name);
  const n=(rows.length-1)*steps;
  let prev=this.p.length/3;
  for(let i=0;i<=n;i++){
   const t=i/steps,k=Math.min(Math.floor(t),rows.length-2),s=t-k;
   const [x,y,z,ry,rz]=rows[k].map((b,j)=>{
    const a=rows[Math.max(0,k-1)][j],d=rows[Math.min(rows.length-1,k+2)][j],e=rows[k+1][j];
    const v=b+.5*s*(e-a+s*(2*a-5*b+4*e-d+s*(-a+3*b-3*e+d)));
    return Math.max(Math.min(b,e),Math.min(v,Math.max(b,e)));
   });
   const next=this.p.length/3;
   if(i===0||i===n)this.vertex(x,y,z,c,.83);
   else for(let j=0;j<m;j++){
    const a=j*tau/m,cs=Math.cos(a),sn=Math.sin(a);
    const ridge=fold?Math.cos(tau*i*fold/n+.96*Math.cos(3*a)+.31*Math.sin(5*a+t)):0;
    const f=1+ridge*.055;
    this.vertex(x,y+cs*ry*f,z+sn*rz*f,c,.91+.105*cs+.14*ridge);
   }
   if(i>0)this.bridge(prev,next,m,i===1,i===n);
   prev=next;
  }
 }
 ovoid(name,c,x,y,z,rx,ry,rz,m=12,n=7,curve=0){
  const start=this.p.length;
  const rows=[];
  for(let i=0;i<=n;i++){
   const a=Math.PI*i/n;
   rows.push([x-rx*Math.cos(a),y,z,ry*Math.sin(a),rz*Math.sin(a)]);
  }
  this.volume(name,c,rows,m,0,1);
  if(curve)for(let i=start;i<this.p.length;i+=3){
   const h=(this.p[i+1]-y)/ry,w=(this.p[i+2]-z)/rz;
   this.p[i]+=curve*(h*h+w*w-.52);
  }
 }
 // Parallel-transported tapered tubes. The distance coordinate lets the
 // regular pulse in the organ shader travel in the direction of the path.
 tube(name,c,r,points,end=r,steps=4,m=7){
  this.start(name);
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const n=(points.length-1)*steps,P=new T.Vector3(),last=P.clone(),tangent=P.clone();
  const normal=new T.Vector3(),binormal=normal.clone(),offset=normal.clone();
  let prev=this.p.length/3,u=0;
  this.vertex(...points[0],c);
  for(let i=0;i<=n;i++){
   const t=i/n;
   path.getPoint(t,P);
   path.getTangent(t,tangent);
   if(!i)normal.set(0,Math.abs(tangent.y)>.85?0:1,Math.abs(tangent.y)>.85?1:0);
   else u+=P.distanceTo(last)*1.62;
   binormal.crossVectors(tangent,normal).normalize();
   normal.crossVectors(binormal,tangent);
   const next=this.p.length/3;
   for(let j=0;j<m;j++){
    const a=j*tau/m;
    offset.copy(normal).multiplyScalar(Math.cos(a)).addScaledVector(binormal,Math.sin(a));
    const radius=r+(end-r)*t;
    this.vertex(P.x+radius*offset.x,P.y+radius*offset.y,P.z+radius*offset.z,c,1+.09*offset.y,u);
   }
   this.bridge(prev,next,m,!i);prev=next;last.copy(P);
  }
  this.bridge(prev,this.p.length/3,m,false,true);
  this.vertex(P.x,P.y,P.z,c,1,u);
 }
 bake(id){
  const g=new T.BufferGeometry(),p=new Float32Array(this.p);
  if(id)for(let i=0;i<p.length;i+=3){
   if(id===1)p[i+2]*=1.1;
   else p[i+1]*=.87;
  }
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('tissue',new T.Float32BufferAttribute(this.dye,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setIndex(this.faces);g.computeVertexNormals();
  g.name=this.name;g.userData.sections=this.parts;
  const {name,amp,alpha,circulation,reveal,pod,order,flow}=this;
  return {g,name,amp,alpha,circulation,reveal,pod,order,flow};
 }
}

function thorax(heart,lung,air,blood,fine){
 // The broad heart lies just dorsal to the sternum. The left ventricle
 // forms the caudoventral apex. Both atria and the coronaries beat with it.
 heart.volume('Left ventricle',[1,.065,.122],[[.854,-.494,-.059,0,0],[.906,-.48,-.061,.068,.095],
  [1.045,-.45,-.078,.112,.123],[1.18,-.429,-.068,.119,.118],
  [1.263,-.412,-.045,.094,.102],[1.3,-.407,-.04,0,0]],22);
 heart.volume('Right ventricle',[.85,.07,.211],[[.905,-.467,-.012,0,0],[.97,-.464,.052,.08,.086],
  [1.091,-.448,.082,.111,.107],[1.195,-.426,.077,.107,.124],
  [1.256,-.409,.061,.086,.102],[1.303,-.406,.045,0,0]],22);
 for(const s of sides){
  heart.volume(s>0?'Right atrium':'Left atrium',s>0?[.612,.094,.282]:[.976,.175,.224],[
   [1.16,-.382,s*.085,0,0],[1.241,-.365,s*.092,.08,.099],
   [1.305,-.368,s*.075,.061,.072],[1.346,-.373,s*.063,0,0]],16,2);
  heart.tube('Coronary artery',rose,.009,[[1.244,-.329,s*.071],[1.207,-.36,s*.155],
   [1.155,-.412,s*.195],[1.071,-.45,s*.199],[.986,-.49,s*.16],[.907,-.504,s*.086]],.0035);
  heart.tube('Coronary branch',rose,.006,[[1.156,-.41,s*.195],[1.136,-.471,s*.187],
   [1.093,-.531,s*.142],[1.045,-.555,s*.073]],.002,3,6);
 }
 heart.tube('Interventricular groove',[.51,.033,.116],.009,[[1.232,-.508,.004],
  [1.148,-.529,.011],[1.045,-.531,.003],[.937,-.518,-.035]],.005);
 blood.tube('Aortic arch',coral,.031,[[1.164,-.38,-.034],[1.313,-.26,-.034],[1.273,-.113,-.035],
  [1.15,.003,-.029],[.83,.045,-.027],[.18,.061,-.027],[-.62,.024,-.027],[-1.201,-.014,-.024],[-1.655,-.043,-.021]],.017,6,10);
 blood.tube('Caudal vena cava',blue,.017,[[-1.64,-.077,.035],[-1.2,-.055,.038],[-.62,-.012,.039],
  [-.08,.009,.044],[.42,-.029,.048],[.86,-.181,.058],[1.239,-.362,.069]],.028,6,10);
 blood.tube('Cranial vena cava',blue,.016,[[1.972,-.206,.102],[1.723,-.25,.103],
  [1.519,-.319,.101],[1.266,-.363,.086]],.023);
 // A tracheal bronchus supplies the right lung ahead of the bifurcation.
 air.tube('Trachea',[.251,.716,.771],.037,[[1.986,-.126,0],[1.74,-.158,0],[1.522,-.142,0],[1.386,-.127,0]],.03,6,12);
 air.tube('Right tracheal bronchus',ice,.016,[[1.541,-.143,0],[1.515,-.109,.106],[1.527,-.069,.175],[1.583,-.037,.192]],.006);
 for(let j=0;j<9;j++){
  const t=j/8,x=1.93-.486*t,y=-.132-.024*Math.sin(t*Math.PI);
  air.ovoid('Tracheal cartilage',ice,x,y,0,.013,.04-.004*t,.04-.004*t,10,4);
 }
 for(const s of sides){
  // Continuous, unlobed surface. Taper toward the oblique diaphragm.
  lung.volume(s>0?'Right lung':'Left lung',[.033,.733,.841],[
   [.154,.067,s*.173,0,0],[.246,.029,s*.19,.069,.11],
   [.47,-.022,s*.209,.146,.152],[.726,-.068,s*.217,.191,.151],
   [1.017,-.083,s*.201,.21,.14],[1.287,-.087,s*.182,.202,.125],
   [1.503,-.069,s*.161,.152,.104],[1.64,-.068,s*.14,.069,.072],[1.693,-.062,s*.117,0,0]
  ],24);
  air.tube('Principal bronchus',ice,.02,[[1.386,-.127,0],[1.254,-.102,s*.143],
   [1.12,-.072,s*.18],[.79,-.053,s*.21],[.408,.003,s*.201]],.009);
  for(let i=0;i<6;i++){
   const x=1.247-.143*i,y=-.099+.015*i,z=.144+.069*Math.sin(.44*i);
   for(const d of sides){
    const reach=(.83+.11*Math.sin(i*.92)+.06*Math.cos(2*i+d*s))*(d>0?.168:.144);
    const dx=.044-.03*i+.024*Math.cos(i*1.21+s*d);
    const fork=[x+dx*.54,y+d*reach*.54,s*(z+.05)];
    air.tube('Secondary bronchus',ice,.01,[[x,y,s*z],fork,[x+dx-.036,y+d*reach*.8,s*(z+.079)],
     [x+dx-.085,y+d*reach,s*(z+.063)]],.003,3,6);
    air.tube('Bronchiole',[.46,.957,.946],.005,[fork,[x+dx+.017,y+d*reach*.72,s*(z+.093)],
     [x+dx+.055,y+d*reach*.94,s*(z+.103)]],.002,3,5);
   }
  }
  blood.tube('Pulmonary artery',blue,.019,[[1.143,-.372,.055*s],[1.195,-.249,.147*s],
   [1.039,-.175,.191*s],[.807,-.116,.225*s],[.511,-.067,.21*s]],.007);
  blood.tube('Pulmonary vein',coral,.008,[[.72,-.105,s*.205],[.888,-.174,s*.21],[1.095,-.221,s*.15],
   [1.226,-.315,-.051],[1.252,-.368,-.08]],.017);
  blood.tube('Carotid artery',coral,.013,[[1.297,-.159,-.035],[1.451,-.186,s*.078],
   [1.718,-.197,s*.091],[2.021,-.156,s*.083],[2.103,.022,s*.078],
   [2.132,.055,s*.143],[2.211,.085,s*.174]],.003);
  // Intercostal feeders and a fine suggestion of the thoracic rete.
  for(let i=0;i<6;i++){
   const x=1.05-i*.154,y=.027+.035*Math.sin(i*.37);
   fine.tube('Intercostal artery',coral,.0065,[[x,y,-.027],[x-.013,y+.046,s*.097],
    [x-.04,y+.063,s*.185],[x-.101,y+.032,s*.254],[x-.135,y-.047,s*.323]],.0025,3,5);
  }
  for(let k=0;k<2;k++){
   const p=[];
   for(let j=0;j<11;j++)p.push([1.021-.077*j,.085+.028*Math.sin(j*.27)+.008*Math.cos(j*3.14+k*3.14),s*(.135+.018*k)]);
   fine.tube('Thoracic rete',[1,.365,.216],.0043,p,.0035,2,5);
  }
  air.tube('Diaphragmatic margin',[.689,.916,.816],.008,[[.127,.062,.17*s],[.296,-.105,.332*s],
   [.565,-.262,.356*s],[.746,-.435,.225*s],[.797,-.555,0]],.006);
 }
}

function abdomen(gut,renal,blood,fine){
 // Two liver lobes, three connected stomach compartments and no gallbladder.
 gut.volume('Liver · right lobe',[.95,.272,.073],[[-.24,-.262,.172,0,0],[-.071,-.259,.175,.123,.147],
  [.153,-.249,.157,.152,.176],[.36,-.336,.143,.168,.166],[.562,-.414,.116,.128,.142],[.714,-.469,.081,0,0]]);
 gut.volume('Liver · left lobe',[.99,.361,.077],[[.062,-.365,-.136,0,0],[.228,-.347,-.111,.116,.128],
  [.393,-.378,-.094,.142,.119],[.563,-.429,-.07,.109,.11],[.713,-.472,-.057,0,0]]);
 gut.tube('Oesophagus',cream,.024,[[1.979,-.046,-.022],[1.615,-.044,-.036],[1.339,-.048,-.04],
  [.92,-.056,-.03],[.402,-.057,-.035],[.182,-.078,-.087],[.055,-.144,-.165]],.03);
 gut.volume('Forestomach',cream,[[-.53,-.27,-.191,0,0],[-.425,-.24,-.195,.134,.111],
  [-.241,-.212,-.192,.169,.146],[-.068,-.207,-.199,.149,.128],
  [.093,-.155,-.165,.069,.079],[.16,-.116,-.122,0,0]],20);
 gut.volume('Main stomach',[.99,.562,.343],[[-.551,-.318,-.033,0,0],[-.448,-.317,-.026,.109,.109],
  [-.318,-.302,-.018,.121,.126],[-.205,-.309,-.051,0,0]]);
 gut.tube('Pyloric stomach',cream,.047,[[-.356,-.307,.022],[-.35,-.309,.119],
  [-.281,-.342,.139],[-.189,-.371,.088]],.039,6,10);
 gut.ovoid('Spleen',[.54,.11,.402],-.453,-.399,-.157,.079,.059,.069);
 gut.volume('Pancreas',[.942,.665,.22],[[-.55,-.228,.105,0,0],[-.45,-.205,.118,.045,.077],
  [-.316,-.218,.167,.063,.086],[-.252,-.27,.196,.046,.043],[-.218,-.317,.182,0,0]],12,3);
 // A continuous three-dimensional route with alternate folds in the left
 // and right abdomen. Loop counts, mesenteric arcades and reniculi are
 // schematic, never extrapolated measurements of intestine length.
 gut.tube('Duodenum',rose,.038,[[-.189,-.371,.088],[-.217,-.409,.158],
  [-.431,-.423,.179],[-.519,-.412,.1],[-.605,-.385,.092]],.033,5,10);
 const path=[[-.605,-.385,.092],[-.558,-.282,.119]];
 const bends=[[-.618,.023,.178,.065],[-.794,-.021,.196,-.05],[-.91,.026,.153,-.038],
  [-1.022,.045,.147,.037],[-1.197,.01,.115,.039]];
 for(let i=0;i<5;i++){
  const [x,h,l,lean]=bends[i];
  path.push([x,-.231+h,l*.37],[x-.026+lean*.6,-.316+h,-l],[x-.049+lean,-.412+h,-l*.76],
   [x-.077+lean,-.462+h,l*.28],[x-.094+lean*.7,-.349+h,l],[x-.102,-.255+h,l*.79]);
  fine.tube('Mesenteric arcade',coral,.0065,[[x,-.133,.019],[x-.024,-.211+h,.061],
   [x-.071,-.239+h,l*.764],[x-.09+lean*.52,-.305+h,l*.958]],.0025,3,5);
 }
 path.push([-1.301,-.243,.068],[-1.334,-.32,-.053],[-1.262,-.417,-.032]);
 gut.tube('Intestinal loops',[.945,.486,.313],.035,path,.035,4,9);
 gut.tube('Colon and rectum',[.802,.436,.288],.039,[[-1.262,-.417,-.032],[-1.181,-.321,.002],
  [-1.226,-.205,.037],[-1.421,-.187,.003],[-1.622,-.227,0],[-1.806,-.303,0]],.025,5,9);
 blood.tube('Hepatic vein',blue,.012,[[.238,-.269,.144],[.314,-.121,.083],[.349,-.013,.05]],.017);
 fine.tube('Hepatic portal vein',[.437,.341,.945],.009,[[-.532,-.218,.069],[-.331,-.179,.08],
  [-.149,-.209,.121],[.138,-.237,.17]],.016);
 fine.tube('Mesenteric artery',coral,.014,[[-.15,.046,-.027],[-.281,-.103,-.005],[-.619,-.133,.019],
  [-.951,-.13,.025],[-1.203,-.14,.007]],.005);
 fine.tube('Caudal artery',coral,.015,[[-1.655,-.043,-.021],[-1.971,-.071,-.016],
  [-2.414,-.096,-.012],[-2.929,-.119,-.013],[-3.545,-.093,-.009]],.003);
 fine.tube('Caudal vein',blue,.004,[[-3.543,-.105,.011],[-2.91,-.133,.014],[-2.41,-.117,.017],
  [-1.969,-.102,.026],[-1.64,-.077,.035]],.015);
 for(const s of sides){
  fine.tube('Hepatic artery',coral,.01,[[.061,.051,-.027],[.084,-.141,s*.055],
   [.226,-.271,s*.139],[.431,-.383,s*.153]],.004);
  const delta=s>0?.046:0;
  renal.volume(s>0?'Right kidney':'Left kidney',[.429,.179,.715],[
   [-1.307,-.114,.177*s,0,0],[-1.18,-.104,s*.196,.084,.083],[-.968,-.093,s*.209,.11,.108],
   [-.78,-.092,s*.215,.106,.11],[-.643,-.088,s*.214,.079,.092],[-.557,-.072,s*.195,0,0]
  ].map(([x,...p])=>[x+delta,...p]),16,5);
  // Packed lobules along the outer surface with a clear medial hilum.
  for(let i=0;i<8;i++)for(let j=-1;j<=1;j++){
   const k=i/7,a=j*1.07+.16*Math.sin(3*i),r=.053+.045*Math.sin(k*Math.PI);
   renal.ovoid('Reniculus',[.618+.079*Math.cos(i*2+j),.299,.935],
    -1.223+.083*i+delta+.019*j,-.105+.022*k+r*Math.sin(a),s*(.199+.019*k+r*Math.cos(a)),
    .056,.043,.043,7,4);
  }
  renal.tube('Ureter',[.724,.581,.953],.009,[[-.964+delta,-.114,s*.174],[-1.147,-.17,s*.119],
   [-1.365,-.237,s*.065],[-1.51,-.343,s*.041]],.006);
  blood.tube('Renal artery',coral,.012,[[-.746,.016,-.026],[-.811,-.031,s*.102],[-.887+delta,-.083,s*.171]],.009);
  blood.tube('Renal vein',blue,.009,[[-1.014+delta,-.095,s*.196],[-.973,-.079,s*.133],[-.928,-.039,.038]],.014);
 }
 renal.volume('Urinary bladder',[.83,.638,.901],[[-1.643,-.379,0,0,0],[-1.553,-.361,0,.055,.052],
  [-1.452,-.347,0,.069,.062],[-1.397,-.312,0,0,0]],12);
}

// Zygophyseter's rounded supracranial basin ends well behind the beak tip
// (Bianucci & Landini, doi:10.1111/j.1096-3642.2006.00228.x). The lens
// train, case, nasal passage and sacs below are a compact hypothesis based
// on living Physeter (doi:10.1007/s003590100205, doi:10.1111/mam.12017).
function physeteroid(core,sheath){
 const rows=[[2.273,.329,.013,0,0],[2.332,.324,.013,.044,.094],
  [2.427,.305,.015,.051,.127],[2.56,.286,.011,.045,.119],
  [2.653,.266,.008,.034,.085],[2.701,.253,.005,0,0]];
 core.volume('Spermaceti organ · inferred',gold,rows,22);
 sheath.volume('Spermaceti case',cream,rows.map(([x,y,z,h,w])=>[x,y,z,h*1.14,w*1.1]),22);
 core.ovoid('Frontal air sac',[.059,.512,.624],2.277,.321,.019,.023,.038,.083);
 core.ovoid('Distal air sac',[.128,.704,.741],2.691,.247,.009,.029,.035,.081);
 core.tube('Right nasal passage',ice,.014,[[2.325,.239,.056],[2.403,.24,.061],[2.491,.234,.047],
  [2.572,.219,.036],[2.656,.21,.025],[2.69,.226,.021]],.009);
 core.tube('Left nasal passage',ice,.015,[[2.333,.224,-.068],[2.426,.265,-.143],
  [2.507,.316,-.117],[2.56,.333,-.055]],.012);
 // A series of biconvex fat lenses in a separate ventral connective sheath.
 // Each successive plate is wider toward the anterior face of the junk.
 const lenses=[];
 for(let i=0;i<8;i++){
  const u=i/7,x=2.427+.046*u*7,y=.205-.074*u-.017*Math.sin(Math.PI*u);
  const ry=.018+.047*Math.sin(u*2.17),rz=.058+.082*Math.sin(u*2.17);
  const c=i%2?[1,.499,.089]:[1,.699,.202];
  core.ovoid('Junk · acoustic lens '+(i+1),c,x,y,0,.022,ry,rz,16,8,-.011*u);
  lenses.push([x,y,0,ry*1.15,rz*1.12]);
 }
 sheath.volume('Junk · connective sheath',[1,.592,.283],[[2.397,.215,0,0,0],
  ...lenses,[2.782,.124,0,0,0]],16,0,2);
}

// Density gradient from a soft core to a collagen-rich shell (McKenna
// et al., Marine Mammal Science 28, 690–713). The game's second fossil is
// a dolphin proxy, cf. Macrosqualodelphis, doi:10.1098/rsos.172302.
function dolphin(core,sheath,proxy){
 const rows=proxy?[[2.385,.293,0,0,0],[2.464,.281,0,.048,.076],[2.581,.24,0,.078,.131],
  [2.699,.192,0,.081,.119],[2.787,.165,0,.044,.079],[2.821,.155,0,0,0]]:
  [[2.378,.32,0,0,0],[2.505,.328,0,.108,.152],[2.679,.289,0,.145,.204],
   [2.852,.222,0,.125,.183],[2.979,.176,0,.074,.116],[3.054,.133,0,0,0]];
 const inner=rows.map(([x,y,z,h,w])=>[x,y,z,h*.604,w*.61]);
 core.volume('Melon · acoustic core',proxy?[.583,.995,.667]:gold,inner,22);
 sheath.volume('Melon · outer shell',proxy?[.098,.826,.693]:[1,.537,.118],rows,24);
 for(const s of sides){
  const h=proxy?.298:.364,w=proxy?.059:.078;
  core.tube('Nasal passage',ice,.019,[[2.32,.15,w*s],[2.341,.254,w*s],
   [2.343,h,w*s],[2.317,h+.076,w*.56*s]],.013);
  core.ovoid('Nasal air sac',[.156,.598,.738],2.304,h+.023,s*w,.043,.044,w*.74);
  core.ovoid('Phonic lip complex',[.986,.473,.196],2.371,h,s*w,.035,.023,w*.487);
  core.tube('Melon · caudal extension',cream,s>0?.027:.019,
   [[2.392,h,s*w],[2.462,h-.01,s*w*.71],[2.559,proxy?.25:.318,s*w*.27]],.032);
 }
}

function head(id,brain,core,sheath){
 // The rostrally extended larynx enters the nasopharynx, separating the
 // airway from the oesophagus. doi:10.1111/joa.13876
 core.tube('Larynx',[.405,.754,.814],.038,[[1.966,-.129,0],[2.035,-.122,0],
  [2.14,-.071,0],[2.243,-.016,0],[2.297,.055,0]],.027,5,10);
 core.ovoid('Laryngeal cartilage',[.484,.853,.834],2.045,-.118,0,.068,.051,.054);
 core.tube('Pharynx',cream,.024,[[1.965,-.046,-.022],[2.026,-.044,-.044],
  [2.121,-.039,-.066],[2.186,-.047,-.078]],.035);
 brain.tube('Brain stem',cream,.023,[[1.978,.166,0],[2.014,.168,0],[2.086,.172,0],[2.146,.181,0]],.041);
 for(const s of sides){
  const inlet=id===1?[2.331,.233,.064*s]:[2.32,.15,(id===2?.059:.078)*s];
  core.tube('Nasopharynx',ice,.021,[[2.287,.045,0],[2.309,.095,.038*s],inlet],.019);
  brain.ovoid('Inner ear · comparative',[.985,.666,.332],2.126,.019,s*.197,.038,.025,.028);
  brain.volume('Cerebral hemisphere',[.982,.595,.41],[[2.021,.196,.045*s,0,0],[2.082,.215,.062*s,.071,.069],
   [2.148,.231,.067*s,.085,.079],[2.219,.227,.054*s,.068,.066],[2.277,.207,.036*s,0,0]],18,6,7);
  brain.volume('Cerebellar hemisphere',[.905,.39,.335],[[1.98,.173,s*.044,0,0],[2.02,.168,s*.069,.046,.048],
   [2.068,.164,s*.077,.046,.059],[2.107,.164,s*.067,0,0]],14,4,5);
  brain.tube('Vestibulocochlear nerve',cream,.009,[[2.053,.158,s*.062],[2.085,.126,s*.127],
   [2.099,.06,s*.184],[2.126,.019,s*.197]],.005);
 }
 if(id===1)physeteroid(core,sheath);
 else dolphin(core,sheath,id===2);
}

function build(id){
 // Per batch: motion, opacity in organ, circulation and sonar views,
 // inclusion on distant pod members, render order, pulsatile flow.
 const heart=new Tissue('Heart · chambers and coronary vessels',2,1,1,.98,true);
 const lung=new Tissue('Lungs',1,.68,.28,.57,true);
 const gut=new Tissue('Liver, stomach and intestinal tract',0,1,.36,.79,true);
 const blood=new Tissue('Aortic arch, vena cava and major vessels',0,.92,.99,.91,true,3,true);
 const air=new Tissue('Trachea, bronchial tree and diaphragm',1,.87,.56,.81,false,3);
 const fine=new Tissue('Thoracic and abdominal vessels',0,.69,.96,.71,false,3,true);
 const renal=new Tissue('Kidneys and urinary tract',0,1,.48,.81);
 const brain=new Tissue('Brain · comparative',0,.96,.83,.88);
 const core=new Tissue(id===1?'Spermaceti organ and junk · inferred':'Melon and nasal complex',0,.985,.945,.985,false,3);
 const sheath=new Tissue(id===1?'Spermaceti case and junk sheath':'Melon shell',0,.317,.29,.29,false,4);
 thorax(heart,lung,air,blood,fine);
 abdomen(gut,renal,blood,fine);
 head(id,brain,core,sheath);
 return [heart,lung,gut,blood,air,fine,renal,brain,core,sheath].map(batch=>batch.bake(id));
}

export function organs(U,mode,id,element){
 const group=new T.Group(),reveal=mode==='reveal',circulation=mode===3;
 group.name='Comparative organs';
 if(!cache.has(id))cache.set(id,build(id));
 for(const part of cache.get(id)){
  const {name,g,amp,pod,order,flow}=part;
  const alpha=reveal?part.reveal:circulation?part.circulation:part.alpha;
  const obj=element(U,g,5,[1,1,1],alpha,0,amp,flow&&(circulation||reveal)?1:0,reveal);
  obj.material.defines.VISCERA=1;
  obj.material.side=T.FrontSide;
  obj.renderOrder=order;obj.name=name;obj.userData.pod=pod;
  group.add(obj);
 }
 return group;
}
