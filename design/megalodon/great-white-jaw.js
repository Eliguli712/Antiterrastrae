import {contactEstimate,fixedContactResponse} from './great-white-jaw-contact.js';

const section = document.querySelector('#great-white-jaw');
const model = section.querySelector('[data-jaw-model]');
const status = section.querySelector('[data-jaw-status]');
const opening = section.querySelector('#great-white-gape');
const insertion = section.querySelector('#great-white-insertion');
const load = section.querySelector('[data-jaw-load]');
const play = section.querySelector('[data-jaw-play]');
const reset = section.querySelector('[data-jaw-reset]');
const seat = section.querySelector('[data-jaw-seat]');
const gapeOutput = section.querySelector('[data-jaw-gape-output]');
const insertionOutput = section.querySelector('[data-jaw-insertion-output]');
const display = section.querySelector('[data-jaw-display]');
const field = section.querySelector('[data-jaw-stress]');
const scale = section.querySelector('[data-jaw-scale]');
const forceOutput = section.querySelector('[data-jaw-force]');
const pick=name=>section.querySelector('[data-jaw-'+name+']');
const camera=pick('camera'),detail=pick('detail'),input=pick('import'),unit=pick('unit'),alignment=pick('alignment');
const mass=pick('mass'),density=pick('density'),modulus=pick('modulus'),radius=pick('radius'),curve=pick('curve'),clear=pick('clear');
const capacity=pick('capacity'),gap=pick('gap'),pressure=pick('pressure'),weight=pick('weight');
const shear=pick('shear'),axial=pick('axial'),slide=pick('slide'),friction=pick('friction'),autoTest=pick('auto-test');
const cases=['anterior','posterior'];
const rangeNote=pick('range-note'),importNote=pick('import-note');
const copy = {
 en:{
  contactApproximation:'Elastic contact estimate. Reported pressures use an equivalent contact radius and the supplied modulus.',
  contactOutside:'The contact patch exceeds the small-contact regime. Peak pressure is outside the Hertz model’s stated range.',
  noContact:'The body does not contact both opposing surfaces at this gape and insertion.',
  shearSlip:'Shear reaches the friction limit at the selected displacement.',
  meshReading:'Reading local mesh…',meshUnavailable:'A closed single-shell volume is needed for a mass estimate.',
  fileLimit:'Local preview · up to 40 MiB and 500,000 triangles. Volume check up to 120,000 triangles.',
  stressLoading:'Loading archived finite-element stresses…' ,stressError:'The archived stress field could not load.',
  play:'Play insertion',pause:'Pause insertion',loading:'Loading the museum jaw surface and registered tooth…',
  unavailable:'Interactive 3D could not load. The bite-force references and registration paper remain available below.',
 },
 zh:{
  display:'显示内容',motion:'牙齿插入',vonMises:'10 kPa · 冯·米塞斯应力',s22:'10 kPa · 有符号 S22',
  stressScope:'预印本图 1(f) 的存档解，显示在未变形的颌骨表面。颜色取自 10 kPa 面力工况下的边界单元。',
  stressLoading:'正在加载存档有限元应力…',stressError:'有限元应力场加载失败。',
  jump:'查看大白鲨颌骨三维演示',title:'大白鲨颌骨与化石牙齿就位',
  intro:'使用复位后的上下颌选择前部或后部咬合位置。可调整张口角、放置模型和接触参数。',
  camera:'相机',oblique:'斜视',front:'正视',side:'侧视',detail:'显示网格',native:'存档网格 · 281,280',high:'插值网格 · 1,125,120',
  settings:'模型与接触设置',import:'导入本地 OBJ、3MF 或 STL',units:'导入单位',automatic:'自动',
  alignment:'试样方向',vertical:'竖轴沿咬合方向',transverse:'宽轴沿咬合方向',sharkMass:'鲨鱼体重（kg）',bodyDensity:'试样密度（g/cm³）',
  contactModulus:'等效接触模量（MPa）',contactRadius:'等效接触半径（mm）',muscleCurve:'张口角力曲线',
  lengthCurve:'力–长度响应',constantCurve:'恒定肌力',clear:'使用参考牙齿',contactForce:'就位后的估计接触反力',capacity:'闭颌力上限',
  gap:'两侧牙尖间距',contactPressure:'峰值接触压力',bodyWeight:'导入模型质量',
  contactApproximation:'弹性接触估计。压力采用等效接触半径和给定模量。',
  contactOutside:'接触斑超出小接触假设，峰值压力超出赫兹模型的适用范围。',
  noContact:'在当前张口角和插入进度下，模型尚未接触两侧。',
  shearSlip:'当前剪切位移下，接触切向力达到摩擦上限。',
  auto:'自动选位',autoTest:'就位并测试前后牙区',autoPosition:'自动选用',compare:'同一工况下的前部与后部',
  normalForce:'法向力',shearForce:'剪切力',axial:'轴线峰值等效应力',slide:'固定边界剪切位移（mm）',friction:'摩擦系数',
  contactModel:'固定牙尖的对称接触。切向位移、摩擦及法向压力为简化弹性模型，等效应力取接触轴线的法向应力解。',
  meshReading:'正在读取本地模型…',meshUnavailable:'质量估计需要可核验的封闭单壳体积。',
  fileLimit:'本地预览支持 40 MiB 与 50 万三角面以内的文件。体积核验上限为 12 万三角面。',
  gapePaper:'张口角测算 · Ferrara 等（2011）',
  opening:'示意张颌角',insertion:'化石牙齿插入',bite:'咬合位置',anterior:'前部',posterior:'后部',
  reference:'35° 张口时的参考值 · 2.5 米、240 千克大白鲨',
  scope:'演示将馆藏扫描中的两排牙齿复位为相向。Wroe 等提供 35° 前后闭颌力基准，Ferrara 等的 5–55° 相对曲线用于两处，体重按等比例缩放的 2/3 次方换算。存档应力场使用原有限元求解几何。',
  source:'奥克兰博物馆大白鲨颌骨（2016）',preprint:'牙齿配准 · 图 8',paper:'咬合力原论文 · Wroe 等（2008）',
  play:'播放插入',pause:'暂停插入',reset:'重置视图',seat:'查看牙根支撑区',
  loading:'正在加载博物馆颌骨表面与已配准牙齿…',
  unavailable:'三维演示加载失败。下方仍可查看参考咬合力和牙齿配准论文。',
 },
 de:{
  display:'Darstellung',motion:'Zahn einsetzen',vonMises:'10 kPa · von-Mises-Spannung',s22:'10 kPa · S22 mit Vorzeichen',
  stressScope:'Archivlösung aus Abb. 1(f) am unverformten Kiefer, mit Randspannungen bei 10 kPa Flächenlast.',
  stressLoading:'Archivierte Spannungen werden geladen…',stressError:'Das Spannungsfeld konnte nicht geladen werden.',
  jump:'Weißen Hai in 3D ansehen',title:'Kiefer eines Weißen Hais und Sitz des fossilen Zahns',
  intro:'Öffnen Sie den Kiefer des jungen Weißen Hais und führen Sie den fossilen Zahn entlang der im Preprint registrierten Bahn zu seinen beiden Wurzelauflagen.',
  opening:'Schematische Kieferöffnung',insertion:'Einsetzen des Fossilzahns',bite:'Publizierter Bisspunkt',anterior:'Vorne',posterior:'Hinten',
  reference:'Referenz bei 35° Kieferöffnung · 2,5 m, 240 kg',
  scope:'Öffnung und Einsetzen sind Bewegungsdemonstrationen auf der neu vernetzten Oberfläche des Auckland Museum. Der Zahnsitz folgt der Registrierung im Preprint. Wroe et al. berechneten die Referenzkraft bei 35° an einem anderen Exemplar. Der Pfeil markiert den gewählten Bissbereich.',
  source:'Kiefer des Weißen Hais · Auckland Museum (2016)',preprint:'Zahnregistrierung · Abb. 8',paper:'Publizierte Bisskraft · Wroe et al. (2008)',
  play:'Einsetzen abspielen',pause:'Einsetzen pausieren',reset:'Ansicht zurücksetzen',seat:'Wurzelauflagen ansehen',
  loading:'Museumsoberfläche und registrierter Zahn werden geladen…',
  unavailable:'Die 3D-Ansicht konnte nicht geladen werden. Die Quellen sind unten verfügbar.',
 },
 it:{
  display:'Vista',motion:'Inserimento del dente',vonMises:'10 kPa · tensione di von Mises',s22:'10 kPa · S22 con segno',
  stressScope:'Soluzione archiviata della fig. 1(f) sulla mascella indeformata, con tensioni al bordo per una trazione di 10 kPa.',
  stressLoading:'Caricamento delle tensioni archiviate…',stressError:'Impossibile caricare il campo di tensione.',
  jump:'Esplora la mascella dello squalo bianco in 3D',title:'Mascella dello squalo bianco e inserimento del dente fossile',
  intro:'Apri la mascella dello squalo bianco giovane e sposta il dente fossile lungo la traiettoria del preprint verso le due sedi radicolari.',
  opening:'Apertura illustrativa',insertion:'Inserimento del dente fossile',bite:'Posizione del morso pubblicata',anterior:'Anteriore',posterior:'Posteriore',
  reference:'Riferimento a 35° di apertura · 2,5 m, 240 kg',
  scope:'I movimenti sono dimostrativi sulla superficie rimagliata dell’Auckland Museum. La posizione del dente riprende la registrazione del preprint. Wroe et al. calcolarono la forza di riferimento a 35° su un altro esemplare. La freccia indica la zona di morso selezionata.',
  source:'Mascella di squalo bianco · Auckland Museum (2016)',preprint:'Registrazione del dente · fig. 8',paper:'Forza del morso pubblicata · Wroe et al. (2008)',
  play:'Riproduci inserimento',pause:'Pausa inserimento',reset:'Ripristina vista',seat:'Osserva le sedi radicolari',
  loading:'Caricamento della superficie museale e del dente registrato…',
  unavailable:'La vista 3D non è disponibile. Le fonti rimangono accessibili qui sotto.',
 },
};
for (const element of document.querySelectorAll('[data-jaw-copy]')) {
 element.dataset.jawEnglish = element.textContent;
}
let playing = false;
let loadState = 'loading';
let syncOutputs;
function language() {
 const locale = document.documentElement.lang.toLowerCase().split('-')[0];
 return Object.hasOwn(copy,locale) ? locale : 'en';
}
function syncLabels() {
 const locale = language();
 const strings = copy[locale];
 for (const element of document.querySelectorAll('[data-jaw-copy]')) {
  element.textContent = strings[element.dataset.jawCopy] ?? element.dataset.jawEnglish;
 }
 play.textContent = strings[playing ? 'pause' : 'play'];
 status.textContent = strings[loadState] ?? '';
 syncOutputs?.();
}
syncLabels();
new MutationObserver(syncLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

async function initialize() {
 const [{ default:createViewer },response] = await Promise.all([
  import('./great-white-jaw-viewer.js'),fetch(new URL('./great-white-jaw.bin',import.meta.url)),
 ]);
 if(!response.ok)throw new Error('Jaw geometry could not load');
 const viewer = createViewer(model,await response.arrayBuffer());
 let startFrame=0,startProgress=0,animationFrame;
 let imported,importRequest,importState='';
 function number(value,maximumFractionDigits=1){
  return new Intl.NumberFormat(language(),{maximumFractionDigits}).format(value);
 }
 function update(){
  const degrees=Number(opening.value),percent=Number(insertion.value);
  gapeOutput.value=degrees+'°';insertionOutput.value=percent+'%';
  if(display.value!=='motion')return;
  const modelCases=cases.map(position=>{
   const {gap,thickness}=viewer.contactGeometry(degrees,position,alignment.value,imported?.dimensionsM);
   const normal=contactEstimate({
    gape:degrees,position,mass:mass.valueAsNumber,curve:curve.value,gap,thickness,
    alignment:Math.max(0,(percent/100-.7)/.3),modulusMPa:modulus.valueAsNumber,radiusMm:radius.valueAsNumber,
   });
   const response=fixedContactResponse(normal,modulus.valueAsNumber,slide.valueAsNumber,friction.valueAsNumber);
   return {position,gap,normal,response};
  });
  const [front,back]=modelCases;
  const preferred=(front.normal?.force??0)===(back.normal?.force??0)?
   (front.gap<=back.gap?front:back):
   (front.normal?.force>back.normal?.force?front:back);
  const chosen=load.value==='auto'?preferred:modelCases.find(test=>test.position===load.value);
  const {position,gap:spacing,normal:estimate,response}=chosen;
  viewer.pose(degrees,percent/100,position,alignment.value,imported?.dimensionsM);
  forceOutput.value=estimate?number(estimate.force,0)+' N':'—';
  capacity.value=estimate?number(estimate.capacity,0)+' N':'—';
  gap.value=number(spacing*1000)+' mm';
  pressure.value=estimate&&(estimate.withinHertz||estimate.force===0)?number(estimate.pressure,2)+' MPa':'—';
  shear.value=response?number(response.shearForce,2)+' N':'—';
  axial.value=response?number(response.axialEquivalent,2)+' MPa':'—';
  for(const test of modelCases){
   pick(test.position+'-normal').value=test.normal?number(test.normal.force,1)+' N':'—';
   pick(test.position+'-shear').value=test.response?number(test.response.shearForce,2)+' N':'—';
   pick(test.position+'-row').classList.toggle('current',test===chosen);
  }
  const locale=copy[language()],en=copy.en;
  const message=estimate?.force===0?'noContact':response?.slip?'shearSlip':estimate?.withinHertz?'contactApproximation':estimate?'contactOutside':null;
  const selected=load.value==='auto'?' · '+(locale.autoPosition??'Auto-selected')+' '+(locale[position]??position):'';
  rangeNote.textContent=(message?(locale[message]??en[message]):'')+selected;
  viewer.showContact(estimate,estimate?.withinHertz);
  const modelMass=imported?.volumeM3!=null&&density.valueAsNumber>0?imported.volumeM3*density.valueAsNumber*1000:null;
  weight.value=modelMass!=null?number(modelMass*1000,2)+' g':'—';
  if(importState==='pending')importNote.textContent=locale.meshReading??en.meshReading;
  else if(importState)importNote.textContent=importState;
  else if(imported){
   const size=imported.dimensionsM.map(side=>number(side*1000,2)).join(' × ');
   importNote.textContent=imported.fileName+' · '+size+' mm · '+number(imported.triangleCount,0)+' '+(language()==='zh'?'三角面':'triangles')+
    (modelMass===null?' · '+(locale.meshUnavailable??en.meshUnavailable):'');
  }else importNote.textContent=locale.fileLimit??en.fileLimit;
 }
 syncOutputs=update;

 function stop(){
  playing = false;
  cancelAnimationFrame(animationFrame);
  syncLabels();
 }
 function animate(timestamp){
  startFrame ||= timestamp;
  const percent = Math.min(100,startProgress+(timestamp-startFrame)/24);
  insertion.value = String(Math.round(percent));
  update();
  if(percent<100)animationFrame=requestAnimationFrame(animate);
  else stop();
 }
 opening.addEventListener('input',update);
 load.addEventListener('change',()=>{update();viewer.view(true,camera.value);});
 for(const control of [mass,density,modulus,radius,slide,friction])control.addEventListener('input',update);
 for(const control of [alignment,curve])control.addEventListener('change',update);
 camera.addEventListener('change',()=>viewer.view(false,camera.value));
 detail.addEventListener('change',()=>viewer.setDetail(detail.value));
 async function importMesh(){
  const file=input.files?.[0];
  if(!file)return;
  importRequest?.abort();
  const ticket=new AbortController();
  importRequest=ticket;importState='pending';update();
  try{
   const {loadJawImport}=await import('./great-white-jaw-import.js');
   const next=await loadJawImport(file,{unit:unit.value,signal:ticket.signal});
   if(ticket!==importRequest||ticket.signal.aborted){next.dispose();return;}
   imported?.dispose();imported=next;
   viewer.setBody(imported.object);importState='';update();viewer.view(true,camera.value);
  }catch(error){
   if(ticket!==importRequest||ticket.signal.aborted)return;
   importState=String(error.message||error);update();
  }
 }
 input.addEventListener('change',importMesh);
 unit.addEventListener('change',importMesh);
 clear.addEventListener('click',()=>{
  importRequest?.abort();importRequest=null;imported?.dispose();imported=null;
  input.value='';importState='';viewer.setBody(null);update();
 });
 insertion.addEventListener('input',()=>{stop();update();});
 reset.addEventListener('click',()=>viewer.view(false,camera.value));
 seat.addEventListener('click',()=>viewer.view(true,camera.value));
 autoTest.addEventListener('click',()=>{
  stop();
  load.value='auto';
  insertion.value='100';
  update();
  viewer.view(true,camera.value);
 });
 play.addEventListener('click',()=>{
  if(playing){stop();return;}
  startProgress = Number(insertion.value)%100;
  startFrame = 0;
  playing = true;
  syncLabels();
  animationFrame=requestAnimationFrame(animate);
 });
 const motionControls=[opening,insertion,load,play,seat,autoTest,detail,input,unit,alignment,mass,density,modulus,radius,curve,slide,friction,clear];
 let request,viewVersion=0;
 display.addEventListener('change',async()=>{
  const version=++viewVersion,metric=display.value,stressMode=metric!=='motion';
  section.dataset.loadMode=stressMode?'archive':'motion';
  stop();
  for(const control of motionControls)control.disabled=stressMode;
  field.hidden=true;
  if(!stressMode){
   viewer.showStress('motion');viewer.view(false,camera.value);update();
   loadState='ready';status.hidden=true;syncLabels();
   return;
  }
  loadState='stressLoading';status.hidden=false;syncLabels();
  try {
   request??=fetch(new URL('./great-white-jaw-stress.f32',import.meta.url))
    .then(response=>{if(!response.ok)throw Error(String(response.status));return response.arrayBuffer();})
    .then(buffer=>new Float32Array(buffer))
    .catch(error=>{request=null;throw error;});
   const data=await request;
   if(version!==viewVersion)return;
   viewer.showStress(metric,data);
   viewer.view(false,camera.value);
   field.dataset.measure=metric;
   scale.value=metric==='s22'?'−22 · −4 · 0 · 4 · 22 MPa':'0 · 0.1 · 2 · 20 MPa';
   field.hidden=false;
   loadState='ready';status.hidden=true;syncLabels();
  }catch(error){
   if(version!==viewVersion)return;
   console.warn('Great white shark FEA',error);
   loadState='stressError';syncLabels();
  }
 });
 for(const control of [...motionControls,camera,reset,display])control.disabled=false;
 update();
 requestAnimationFrame(()=>viewer.setDetail(detail.value));
 loadState='ready';
 status.hidden=true;
}
const observer = new IntersectionObserver(entries=>{
 if(!entries.some(entry=>entry.isIntersecting))return;
 observer.disconnect();
 initialize().catch(error=>{
  console.warn('Great white shark view',error);
  loadState='unavailable';
  syncLabels();
 });
},{rootMargin:'180px'});
observer.observe(model);
