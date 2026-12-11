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
const forces = { anterior:1602, posterior:3131 };
const copy = {
 en:{
  stressLoading:'Loading archived finite-element stresses…',stressError:'The archived stress field could not load.',
  play:'Play insertion',pause:'Pause insertion',loading:'Loading the museum jaw surface and registered tooth…',
  unavailable:'Interactive 3D could not load. The bite-force references and registration paper remain available below.',
 },
 zh:{
  display:'显示内容',motion:'牙齿插入',vonMises:'10 kPa · 冯·米塞斯应力',s22:'10 kPa · 有符号 S22',
  stressScope:'预印本图 1(f) 的存档解，显示在未变形的颌骨表面。颜色取自 10 kPa 面力工况下的边界单元。',
  stressLoading:'正在加载存档有限元应力…',stressError:'有限元应力场加载失败。',
  jump:'查看大白鲨颌骨三维演示',title:'大白鲨颌骨与化石牙齿就位',
  intro:'张开幼年大白鲨的颌骨，沿预印本设定的路径，将化石牙齿移向两个牙根支撑区。',
  opening:'示意张颌角',insertion:'化石牙齿插入',bite:'论文所用咬合位置',anterior:'前部',posterior:'后部',
  reference:'35° 张口时的参考值 · 2.5 米、240 千克大白鲨',
  scope:'张颌和插入为基于奥克兰博物馆幼体重网格表面的运动演示。牙齿就位采用预印本的配准位置。参考咬合力来自 Wroe 等对另一标本所做的有限元分析，对应该研究的 35° 张口。箭头标示所选的咬合区域。',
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
 forceOutput.value = new Intl.NumberFormat(locale).format(forces[load.value]) + ' N';
}
syncLabels();
new MutationObserver(syncLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

async function initialize() {
 const [{ default:createViewer },response] = await Promise.all([
  import('./great-white-jaw-viewer.js'),fetch(new URL('./great-white-jaw.bin',import.meta.url)),
 ]);
 if(!response.ok)throw new Error('Jaw geometry could not load');
 const viewer = createViewer(model,await response.arrayBuffer());
 let startFrame = 0;
 let startProgress = 0;
 let animationFrame;
 function update(){
  const degrees = Number(opening.value);
  const percent = Number(insertion.value);
  gapeOutput.value = degrees + '°';
  insertionOutput.value = percent + '%';
  viewer.pose(degrees,percent/100,load.value);
  forceOutput.value = new Intl.NumberFormat(language()).format(forces[load.value]) + ' N';
 }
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
 load.addEventListener('change',update);
 insertion.addEventListener('input',()=>{stop();update();});
 reset.addEventListener('click',()=>viewer.view(false));
 seat.addEventListener('click',()=>viewer.view(true));
 play.addEventListener('click',()=>{
  if(playing){stop();return;}
  startProgress = Number(insertion.value)%100;
  startFrame = 0;
  playing = true;
  syncLabels();
  animationFrame=requestAnimationFrame(animate);
 });
 const motionControls=[opening,insertion,load,play,seat];
 let request,viewVersion=0;
 display.addEventListener('change',async()=>{
  const version=++viewVersion,metric=display.value,stressMode=metric!=='motion';
  stop();
  for(const control of motionControls)control.disabled=stressMode;
  field.hidden=true;
  if(!stressMode){
   viewer.showStress('motion');viewer.view(false);update();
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
   viewer.view(false);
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
 for(const control of [...motionControls,reset,display])control.disabled=false;
 update();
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
