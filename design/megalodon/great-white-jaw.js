import {jawPaperLegend} from './great-white-jaw-palette.js';
import {contactEstimate,fixedContactResponse,fittedJawCapacity} from './great-white-jaw-contact.js?v=gape-fit-1';
import {isBilateralJawStress,loadBilateralJawStress,preloadJawArchiveStress,preloadJawReference,preloadJawTooth} from './great-white-jaw-assets.js?v=gape-fem-1';
import {loadJawGape} from './great-white-jaw-gape.js?v=1';

const section = document.querySelector('#great-white-jaw');
const model = section.querySelector('[data-jaw-model]');
const status = section.querySelector('[data-jaw-status]');
const opening = section.querySelector('#great-white-gape');
const solvedOpening = section.querySelector('#great-white-solved-gape');
const solvedControl = section.querySelector('[data-jaw-solved-angle-control]');
const solvedOutput = section.querySelector('[data-jaw-solved-angle]');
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
const archivedStressNote=field.querySelector('[data-jaw-copy="stressScope"]');
const motionStressNote=document.createElement('p');
motionStressNote.hidden=true;
field.insertBefore(motionStressNote,archivedStressNote);
const logStressScale='0.001 · 0.01 · 0.1 · 1 · 10 · 100 MPa · logarithmic';
const bilateralStressNote=document.createElement('p');
const bilateralDownload=document.createElement('a');
const solvedEvidence=document.createElement('a');
solvedEvidence.hidden=true;
bilateralStressNote.hidden=bilateralDownload.hidden=true;
field.insertBefore(bilateralStressNote,archivedStressNote);
field.append(bilateralDownload,document.createTextNode(' '),solvedEvidence);
field.style.setProperty('--jaw-paper-gradient',jawPaperLegend);
const forceOutput = section.querySelector('[data-jaw-force]');
const pick=name=>section.querySelector('[data-jaw-'+name+']');
const camera=pick('camera'),detail=pick('detail'),input=pick('import'),unit=pick('unit'),alignment=pick('alignment');
const mass=pick('mass'),density=pick('density'),modulus=pick('modulus'),radius=pick('radius'),curve=pick('curve'),clear=pick('clear');
const gap=pick('gap'),pressure=pick('pressure'),weight=pick('weight');
const anteriorCapacity=pick('fit-anterior'),posteriorCapacity=pick('fit-posterior'),quotient=pick('fit-quotient');
const shear=pick('shear'),axial=pick('axial'),slide=pick('slide'),friction=pick('friction'),autoTest=pick('auto-test');
const tensile=pick('tensile'),preset=pick('preset'),registration=pick('registration'),geometryNote=pick('geometry-note');
const seatSamples=pick('seat-samples');
const visualLimit=pick('view-limit');
const cases=['anterior','posterior'];
const comparison=Object.fromEntries(cases.map(site=>[site,{
 row:pick(site+'-row'),
 normal:pick(site+'-normal'),
 shear:pick(site+'-shear'),
 tensile:pick(site+'-tensile'),
}]));
const presets={
 anterior:{gape:5,site:'anterior',sideDisplacement:0},
 posterior:{gape:15,site:'posterior',sideDisplacement:.3},
 reference:{gape:35,site:'auto',sideDisplacement:.1},
};
const rangeNote=pick('range-note'),importNote=pick('import-note');
const copy = {
 en:{
  contactApproximation:'Results use a local elastic model and the selected contact properties.',
  contactOutside:'The ratio of patch radius to curvature radius exceeds 0.25. The local elastic stress and side force are unavailable.',
  noContact:'The body does not contact both opposing surfaces at this gape and insertion.',
  shearSlip:'The contact reaches the friction limit at the selected displacement.',
  invalidContact:'Enter valid contact properties to calculate the response.',
  visualClearance:'The fossil is hidden at this gape and seating position to avoid overlap with the opposing arch. Figure 8 shows the registered position on the lower arch.',
  detailedTooth:'CT-derived exterior',triangles:'triangles',
  meshFallback:'The archival tooth mesh is displayed. The high-resolution exterior could not load.',
  meshReading:'Reading local mesh…',meshUnavailable:'A closed single-shell volume is needed for a mass estimate.',
  fileLimit:'Local preview · up to 40 MiB and 500,000 triangles. Volume check up to 120,000 triangles.',
  motionStressScope:'Reference colours from the archived 10 kPa von Mises field in Fig. 1(f), averaged by surface area. The colours travel with the illustrative gape and stay fixed as the bite settings change.',
  motionStressUnavailable:'The archived 10 kPa reference colours could not load.',
  stressLoading:'Loading archived finite-element stresses…' ,stressError:'The archived stress field could not load.',
  bilateralLoading:'Verifying the selected 10 kPa bilateral stress field…',
  bilateralError:'The selected bilateral stress field could not load.',
  bilateralScope:'10 kPa static reference traction · rigid bilateral supports with basal release. Colours show the adjacent tetrahedron’s von Mises stress on the undeformed jaw.',
  bilateralQuantile:'Volume-weighted Q95',
  bilateralDownload:'Download this surface stress field (Float32, gzip)',
  solvedLoading:angle=>`Preparing the verified ${angle}° stress field and Taubin HD surface…`,
  solvedError:angle=>`The ${angle}° stress field could not load.`,
  solvedShowing:angle=>`Showing the last verified view at ${angle}°.`,
  solvedScope:'Linear FEM with both lateral patches fixed in each posed reference shape. Each solve uses the same 576.24 N dead load, corresponding to 10 kPa on the original footprint. The gape shapes use a prescribed affine transform.',
  solvedEvidence:'Download solver verification record',
  play:'Play seating',pause:'Pause seating',loading:'Loading the museum jaw surface and registered tooth…',
  unavailable:'Interactive 3D could not load. The bite-force references and registration paper remain available below.',
 },
 zh:{
  display:'显示内容',motion:'牙齿插入',vonMises:'10 kPa · 冯·米塞斯应力',s22:'10 kPa · 有符号 S22',
  stressScope:'预印本图 1(f) 的存档解，显示在未变形的颌骨表面。颜色取自 10 kPa 面力工况下的边界单元。',
  motionStressScope:'颜色来自图 1(f) 的 10 kPa 冯·米塞斯参考应力场，经表面积加权。颜色随示意张颌移动，并在咬合设置改变时保持固定。',
  motionStressUnavailable:'10 kPa 存档参考色无法加载。',
  stressLoading:'正在加载存档有限元应力…',stressError:'有限元应力场加载失败。',
  bilateralLoading:'正在核验所选 10 kPa 双侧固定应力场…',bilateralError:'所选双侧固定应力场加载失败。',
  bilateralScope:'10 kPa 静态参考牵引 · 双侧刚性固定，解除基底约束。未变形的颌骨表面以相邻四面体的冯·米塞斯应力着色。',
  bilateralQuantile:'体积加权 Q95',bilateralDownload:'下载当前表面应力场（Float32，gzip）',
  solvedGape:'双侧固定有限元 · 指定张角',solvedAngle:'求解参考张角',
  solvedLoading:angle=>`正在准备 ${angle}° 的已验收应力场和 Taubin HD 表面…`,
  solvedError:angle=>`${angle}° 的应力场加载失败。`,
  solvedShowing:angle=>`当前仍显示已验收的 ${angle}° 视图。`,
  solvedScope:'每个张角的线弹性有限元计算均固定两侧支撑区。各工况使用同一组总计 576.24 N 的恒定节点力，对应原始加载面上的 10 kPa。张角几何由预设仿射变换生成。',
  solvedEvidence:'下载求解验收记录',
  fitScope:'咬合力和 BFQ 估计来自下方的参考曲线。有限元颜色显示静态冯·米塞斯应力。',
  jump:'查看大白鲨颌骨三维演示',title:'大白鲨颌骨与化石牙齿就位',
  intro:'查看五个指定张角的双侧固定有限元应力。就位与咬合测试使用论文图 8 的化石配准，可调整试样和接触参数。',
  camera:'相机',oblique:'斜视',front:'正视',side:'侧视',detail:'显示网格',native:'存档网格 · 281,280',high:'Taubin · 1,125,120',
  settings:'模型与接触设置',import:'导入本地 OBJ、3MF 或 STL',units:'导入单位',automatic:'自动',
  alignment:'接触测试轴',vertical:'竖轴沿咬合方向',transverse:'宽轴沿咬合方向',longitudinal:'长轴沿咬合方向',sharkMass:'鲨鱼体重（kg）',bodyDensity:'试样密度（g/cm³）',
  contactModulus:'等效接触模量（MPa）',contactRadius:'等效接触半径（mm）',muscleCurve:'张口角力曲线',
  lengthCurve:'力–长度响应',constantCurve:'恒定肌力',clear:'移除导入试样',contactForce:'局部法向咬合力',capacity:'闭颌力上限',
  gap:'两侧牙尖间距',contactPressure:'峰值接触压力',bodyWeight:'导入模型质量',
  contactApproximation:'结果由局部弹性接触模型根据所选参数计算。',
  contactOutside:'接触斑半径与曲率半径之比超过 0.25。该工况无法给出局部应力和侧拉力。',
  noContact:'在当前张口角和插入进度下，模型尚未接触两侧。',
  shearSlip:'当前剪切位移下，接触切向力达到摩擦上限。',
  invalidContact:'请填写有效的接触参数以计算响应。',
  visualClearance:'为避免与对侧颌弓重叠，当前张角及就位进度下隐藏化石牙齿。图 8 显示其在下颌的配准位置。',
  detailedTooth:'CT 重建牙齿外表面',triangles:'个三角面',
  meshFallback:'高精度外表面加载失败，当前显示存档牙齿网格。',
  auto:'自动选位',autoTest:'就位并测试前后牙区',autoPosition:'自动选用',compare:'同一工况下的前部与后部',
  normalForce:'法向力',shearForce:'侧拉力',lateralTensile:'接触斑后缘侧向拉应力',lateralTensileShort:'侧向拉应力',
  axial:'轴线峰值等效应力',slide:'固定边界剪切位移（mm）',friction:'摩擦系数',
  modelPreset:'模型工况预设',presetAnterior:'前部咬合 · 5°',presetPosterior:'后部侧拉 · 15°',presetReference:'文献张角对照 · 35°',presetCustom:'自定义工况',
  contactModel:'模型采用两处相同的圆形接触，牙尖固定，泊松比取 0.30。先施加法向载荷，再单向增加侧移。侧向拉应力取接触斑后缘、沿侧移方向的应力，轴线等效应力取法向载荷解。各接触界面按弹性半空间处理。预设的模量、曲率半径和摩擦系数为示例参数。',
  meshReading:'正在读取本地模型…',meshUnavailable:'质量估计需要可核验的封闭单壳体积。',
  fileLimit:'本地预览支持 40 MiB 与 50 万三角面以内的文件。体积核验上限为 12 万三角面。',
  gapePaper:'张口角测算 · Ferrara 等（2011）',
  dispPaper:'切向加载 · Eriten 等（2010）',edgePaper:'接触边缘应力 · Hamilton 与 Goodman（1966）',
  opening:'示意张颌角',insertion:'就位进度',bite:'咬合测试位置',anterior:'前部',posterior:'后部',
  reference:'35° 张口时的参考值 · 2.5 米、240 千克大白鲨',
  scope:'馆藏扫描中的原有牙列仍连接于扫描表面。化石标本使用图 8 的前部配准位置。前后牙区工况通过局部牙尖测试点计算，测试位置可独立切换。Wroe 等提供 35° 前后闭颌力基准，Ferrara 等的 5–55° 相对曲线用于两处，体重按等比例缩放的 2/3 次方换算。存档应力场使用原有限元求解几何。',
  seatModel:'两片拟合支撑层填补牙根和颌面之间的实测间距。两处支撑之间可见的凹口是双叶牙根的形态。支撑层为模型结果，牙齿和颌骨使用原始扫描几何。',
  fitSamples:'显示配准采样点',geometryPaper:'大白鲨牙列位置 · Powlik',tissuePaper:'牙根与结缔组织 · Jambura 等',
  source:'奥克兰博物馆大白鲨颌骨（2016）',preprint:'牙齿配准 · 图 8',paper:'咬合力原论文 · Wroe 等（2008）',
  play:'播放就位',pause:'暂停就位',reset:'重置视图',seat:'聚焦当前咬合位置',registration:'图 8 牙根配准',
  registrationNote:'图 8 的两处牙根支撑间距为 26.453 毫米。支撑层拟合前的 222 个对应点均方根间距为 0.874 毫米，最大间距为 2.402 毫米。再次按图 8 按钮可返回咬合测试。',
  nativeMeshLink:'高精度牙齿网格数据与误差',
  loading:'正在加载博物馆颌骨表面与已配准牙齿…',
  unavailable:'三维演示加载失败。下方仍可查看参考咬合力和牙齿配准论文。',
 },
 de:{
  visualClearance:'Bei dieser Öffnung und Sitzposition ist der fossile Zahn ausgeblendet, um eine Überlappung mit dem gegenüberliegenden Zahnbogen zu vermeiden. Abb. 8 zeigt die registrierte Position am Unterkiefer.',
  display:'Darstellung',motion:'Zahn einsetzen',vonMises:'10 kPa · von-Mises-Spannung',s22:'10 kPa · S22 mit Vorzeichen',
  stressScope:'Archivlösung aus Abb. 1(f) am unverformten Kiefer, mit Randspannungen bei 10 kPa Flächenlast.',
  stressLoading:'Archivierte Spannungen werden geladen…',stressError:'Das Spannungsfeld konnte nicht geladen werden.',
  jump:'Weißen Hai in 3D ansehen',title:'Kiefer eines Weißen Hais und Sitz des fossilen Zahns',
  intro:'Der fossile Zahn sitzt in der Größe und Ausrichtung aus Abb. 8 an zwei vorderen Wurzelauflagen. Öffnungswinkel, Prüfkörper und Kontakteigenschaften sind einstellbar.',
  opening:'Schematische Kieferöffnung',insertion:'Einsetzen des Fossilzahns',bite:'Publizierter Bisspunkt',anterior:'Vorne',posterior:'Hinten',
  reference:'Referenz bei 35° Kieferöffnung · 2,5 m, 240 kg',
  modelPreset:'Lastfall wählen',presetAnterior:'Vorderer Biss · 5°',presetPosterior:'Hinterer Seitenzug · 15°',presetReference:'Publizierte Öffnung · 35°',presetCustom:'Eigene Einstellungen',
  normalForce:'Normalkraft',contactForce:'Lokale normale Bisskraft',shearForce:'Seitenzugkraft',lateralTensile:'Zugspannung am hinteren Kontaktrand',lateralTensileShort:'Zugspannung',
  longitudinal:'Längsachse in Bissrichtung',registration:'Zahnregistrierung in Abb. 8',
  registrationNote:'Der Abstand der Auflagen in Abb. 8 beträgt 26,453 mm. Vor der Modellierung der Auflagen betrug der RMS-Abstand der 222 Punkte 0,874 mm, der größte Abstand 2,402 mm. Drücken Sie die Taste erneut, um zur Bissprüfung zurückzukehren.',
  fitSamples:'Registrierungspunkte anzeigen',
  seatModel:'Zwei modellierte Auflagen überbrücken die gemessenen Abstände zwischen Zahnwurzel und Kiefer. Die gescannte Zahn- und Kiefergeometrie bleibt erhalten.',
  detailedTooth:'Mikro-CT-Oberfläche',triangles:'Dreiecke',nativeMeshLink:'Herkunft und Genauigkeit des hochauflösenden Zahnnetzes',
  dispPaper:'Tangentiallast · Eriten et al. (2010)',edgePaper:'Kontaktrandspannung · Hamilton und Goodman (1966)',
  scope:'Öffnung und Einsetzen sind Bewegungsdemonstrationen auf der neu vernetzten Oberfläche des Auckland Museum. Der Zahnsitz folgt der Registrierung im Preprint. Wroe et al. berechneten die Referenzkraft bei 35° an einem anderen Exemplar. Der Pfeil markiert den gewählten Bissbereich.',
  source:'Kiefer des Weißen Hais · Auckland Museum (2016)',preprint:'Zahnregistrierung · Abb. 8',paper:'Publizierte Bisskraft · Wroe et al. (2008)',
  play:'Einsetzen abspielen',pause:'Einsetzen pausieren',reset:'Ansicht zurücksetzen',seat:'Wurzelauflagen ansehen',
  loading:'Museumsoberfläche und registrierter Zahn werden geladen…',
  unavailable:'Die 3D-Ansicht konnte nicht geladen werden. Die Quellen sind unten verfügbar.',
 },
 it:{
  visualClearance:'Con questa apertura e posizione il dente fossile è nascosto per evitare sovrapposizioni con l’arcata opposta. La figura 8 mostra la posizione registrata sull’arcata inferiore.',
  display:'Vista',motion:'Inserimento del dente',vonMises:'10 kPa · tensione di von Mises',s22:'10 kPa · S22 con segno',
  stressScope:'Soluzione archiviata della fig. 1(f) sulla mascella indeformata, con tensioni al bordo per una trazione di 10 kPa.',
  stressLoading:'Caricamento delle tensioni archiviate…',stressError:'Impossibile caricare il campo di tensione.',
  jump:'Esplora la mascella dello squalo bianco in 3D',title:'Mascella dello squalo bianco e inserimento del dente fossile',
  intro:'Il dente fossile usa la scala e l’orientamento della fig. 8 e poggia su due sedi anteriori. Puoi cambiare apertura, provino e proprietà del contatto.',
  opening:'Apertura illustrativa',insertion:'Inserimento del dente fossile',bite:'Posizione del morso pubblicata',anterior:'Anteriore',posterior:'Posteriore',
  reference:'Riferimento a 35° di apertura · 2,5 m, 240 kg',
  modelPreset:'Configurazione di carico',presetAnterior:'Morso anteriore · 5°',presetPosterior:'Trazione laterale posteriore · 15°',presetReference:'Apertura di riferimento · 35°',presetCustom:'Configurazione personalizzata',
  normalForce:'Forza normale',contactForce:'Forza normale locale del morso',shearForce:'Forza laterale',lateralTensile:'Tensione al bordo posteriore del contatto',lateralTensileShort:'Tensione di trazione',
  longitudinal:'Lunghezza lungo il morso',registration:'Registrazione del dente nella fig. 8',
  registrationNote:'Le sedi radicolari della fig. 8 distano 26,453 mm. Prima di modellare gli appoggi, la distanza RMS su 222 punti era 0,874 mm e la distanza massima era 2,402 mm. Premi di nuovo per tornare alla prova di morso.',
  fitSamples:'Mostra i punti di registrazione',
  seatModel:'Due appoggi modellati colmano le distanze misurate tra la radice e la mascella. La geometria delle superfici acquisite resta intatta.',
  detailedTooth:'Superficie da micro-CT',triangles:'triangoli',nativeMeshLink:'Provenienza e precisione della mesh del dente',
  dispPaper:'Carico tangenziale · Eriten et al. (2010)',edgePaper:'Tensione al bordo · Hamilton e Goodman (1966)',
  scope:'I movimenti sono dimostrativi sulla superficie rimagliata dell’Auckland Museum. La posizione del dente riprende la registrazione del preprint. Wroe et al. calcolarono la forza di riferimento a 35° su un altro esemplare. La freccia indica la zona di morso selezionata.',
  source:'Mascella di squalo bianco · Auckland Museum (2016)',preprint:'Registrazione del dente · fig. 8',paper:'Forza del morso pubblicata · Wroe et al. (2008)',
  play:'Riproduci inserimento',pause:'Pausa inserimento',reset:'Ripristina vista',seat:'Osserva le sedi radicolari',
  loading:'Caricamento della superficie museale e del dente registrato…',
  unavailable:'La vista 3D non è disponibile. Le fonti rimangono accessibili qui sotto.',
 },
 el:{
  modelPreset:'Προκαθορισμένη φόρτιση',presetAnterior:'Πρόσθιο δάγκωμα · 5°',presetPosterior:'Οπίσθια πλευρική έλξη · 15°',presetReference:'Δημοσιευμένη γωνία αναφοράς · 35°',presetCustom:'Προσαρμοσμένες ρυθμίσεις',
  normalForce:'Κάθετη δύναμη',contactForce:'Τοπική κάθετη δύναμη δήξης',shearForce:'Πλευρική δύναμη',lateralTensile:'Εφελκυστική τάση στο πίσω άκρο επαφής',lateralTensileShort:'Εφελκυστική τάση',
  longitudinal:'Διαμήκης άξονας κατά τη δήξη',registration:'Ευθυγράμμιση οδόντος στο Σχ. 8',
  registrationNote:'Οἱ δύο ἕδρες τοῦ Σχ. 8 ἀπέχουν 26,453 mm. Πρὶν ἀπὸ τὴ μοντελοποίηση, ἡ RMS ἀπόσταση τῶν 222 σημείων ἦταν 0,874 mm καὶ ἡ μέγιστη 2,402 mm. Πατήστε ξανά για επιστροφή στη δοκιμή δήξης.',
  fitSamples:'Προβολὴ σημείων εὐθυγράμμισης',
  seatModel:'Δύο μοντελοποιημένες ἕδρες καλύπτουν τὰ μετρημένα κενὰ μεταξὺ ρίζας καὶ γνάθου. Οἱ σαρωμένες ἐπιφάνειες διατηροῦνται.',
  detailedTooth:'Επιφάνεια από μικροτομογραφία',triangles:'τρίγωνα',nativeMeshLink:'Προέλευση και ακρίβεια του πλέγματος',
  dispPaper:'Εφαπτομενική φόρτιση · Eriten κ.ά. (2010)',edgePaper:'Τάση στο άκρο επαφής · Hamilton και Goodman (1966)',
 },
};
for (const element of document.querySelectorAll('[data-jaw-copy]')) {
 element.dataset.jawEnglish = element.textContent;
}
let playing = false;
let loadState = 'loading';
let syncOutputs;
let lastFit;
let shownBilateral;
let shownGape;
function language() {
 const locale = document.documentElement.lang.toLowerCase().split('-')[0];
 return Object.hasOwn(copy,locale) ? locale : 'en';
}
function refreshFit(){
 const degrees=opening.valueAsNumber,sharkMass=mass.valueAsNumber;
 const key=[degrees,sharkMass,curve.value,language()].join('/');
 if(key===lastFit)return;
 lastFit=key;
 const estimate=fittedJawCapacity(degrees,sharkMass,curve.value);
 gapeOutput.value=`${degrees}°`;
 const force=new Intl.NumberFormat(language(),{maximumFractionDigits:0});
 const ratio=new Intl.NumberFormat(language(),{maximumFractionDigits:1});
 anteriorCapacity.value=estimate?`${force.format(estimate.anterior)} N`:'—';
 posteriorCapacity.value=estimate?`${force.format(estimate.posterior)} N`:'—';
 quotient.value=estimate?ratio.format(estimate.quotient):'—';
 section.dispatchEvent(new Event('jaw-fit-change'));
}
function syncLabels() {
 const locale = language();
 const strings = copy[locale];
 for (const element of document.querySelectorAll('[data-jaw-copy]')) {
  element.textContent = strings[element.dataset.jawCopy] ?? element.dataset.jawEnglish;
 }
 play.textContent = strings[playing ? 'pause' : 'play'] ?? copy.en[playing ? 'pause' : 'play'];
 const statusMessage=strings[loadState]??copy.en[loadState]??'';
 status.textContent=typeof statusMessage==='function'
  ?statusMessage(solvedOpening.value)+(shownGape?(' '+(strings.solvedShowing??copy.en.solvedShowing)(shownGape)):'')
  :statusMessage;
 motionStressNote.textContent = strings.motionStressScope ?? copy.en.motionStressScope;
 if(shownBilateral){
  const quantile=new Intl.NumberFormat(locale,{maximumFractionDigits:6}).format(shownBilateral.volume_weighted_von_mises_q95_mpa);
  const scope=shownBilateral.prescribed_gape_case?'solvedScope':'bilateralScope';
  bilateralStressNote.textContent=`${strings[scope]??copy.en[scope]} ${strings.bilateralQuantile??copy.en.bilateralQuantile} ${quantile} MPa.`;
  bilateralDownload.textContent=strings.bilateralDownload??copy.en.bilateralDownload;
  solvedEvidence.textContent=strings.solvedEvidence??copy.en.solvedEvidence;
 }
 refreshFit();
 syncOutputs?.();
}
syncLabels();
new MutationObserver(syncLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
opening.addEventListener('input',()=>{
 preset.value='custom';
 if(display.value!=='motion'){
  display.value='motion';
  display.dispatchEvent(new Event('change',{bubbles:true}));
 }else if(section.dataset.loadMode==='registration') registration.click();
 refreshFit();
 syncOutputs?.();
});

async function initialize() {
 const archiveStress=preloadJawArchiveStress().catch(()=>null);
 const loadStress=metric=>isBilateralJawStress(metric)?loadBilateralJawStress(metric):preloadJawArchiveStress();
 const initialMetric=display.value;
 if(initialMetric==='bilateral-gape')void loadJawGape(solvedOpening.valueAsNumber).catch(()=>{});
 const initialStress=isBilateralJawStress(initialMetric)?loadStress(initialMetric).catch(()=>null):archiveStress;
 const [{ default:createViewer },referenceBuffer,initialSamples,archiveSamples] = await Promise.all([
  import('./great-white-jaw-viewer.js?v=gape-fem-1'),preloadJawReference(),initialStress,archiveStress,
 ]);
 const viewer = createViewer(model,referenceBuffer,archiveSamples);
 let startFrame=0,startProgress=0,animationFrame;
 let imported,importRequest,importState='',specimenFailed=false,specimenRequest;
 const numberFormats=new Map();
 function number(value,maximumFractionDigits=1){
  const locale=language(),key=locale+':'+maximumFractionDigits;
  if(!numberFormats.has(key))numberFormats.set(key,new Intl.NumberFormat(locale,{maximumFractionDigits}));
  return numberFormats.get(key).format(value);
 }
 function update(){
  const degrees=Number(opening.value),percent=Number(insertion.value);
  refreshFit();
  insertionOutput.value=percent+'%';
  const locale=copy[language()],en=copy.en;
  if(model.dataset.specimenBytes){
   geometryNote.hidden=false;
   geometryNote.textContent=(locale.detailedTooth??en.detailedTooth)+' · '+number(Number(model.dataset.specimenTriangles),0)+
    ' '+(locale.triangles??en.triangles)+' · '+number(Number(model.dataset.specimenBytes)/1e6,2)+' MB';
  }else if(specimenFailed){
   geometryNote.hidden=false;
   geometryNote.textContent=locale.meshFallback??en.meshFallback;
  }
  if(display.value!=='motion'||section.dataset.loadMode==='registration')return;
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
  const specimenVisible=viewer.pose(degrees,percent/100,position,alignment.value,imported?.dimensionsM);
  visualLimit.hidden=specimenVisible;
  visualLimit.textContent=specimenVisible?'':locale.visualClearance??en.visualClearance;
  forceOutput.value=estimate?number(estimate.force,0)+' N':'—';
  gap.value=number(spacing*1000)+' mm';
  pressure.value=estimate&&(estimate.withinHertz||estimate.force===0)?number(estimate.pressure,2)+' MPa':'—';
  shear.value=response?number(response.shearForce,2)+' N':'—';
  tensile.value=response?number(response.lateralTensile,2)+' MPa':'—';
  axial.value=response?number(response.axialEquivalent,2)+' MPa':'—';
  for(const test of modelCases){
   const outputs=comparison[test.position];
   outputs.normal.value=test.normal?number(test.normal.force,1)+' N':'—';
   outputs.shear.value=test.response?number(test.response.shearForce,2)+' N':'—';
   outputs.tensile.value=test.response?number(test.response.lateralTensile,2)+' MPa':'—';
   outputs.row.classList.toggle('current',test===chosen);
  }
  let message='invalidContact';
  if(estimate?.force===0)message='noContact';
  else if(estimate&&!estimate.withinHertz)message='contactOutside';
  else if(response)message=response.slip?'shearSlip':'contactApproximation';
  const selected=load.value==='auto'?' · '+(locale.autoPosition??'Auto-selected')+' '+(locale[position]??position):'';
  rangeNote.textContent=(locale[message]??en[message])+selected;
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
 function usePreset(){
  const modelCase=presets[preset.value];
  if(!modelCase)return;
  stop();
  opening.value=modelCase.gape;
  load.value=modelCase.site;
  insertion.value=100;
  alignment.value='longitudinal';
  mass.value=240;
  density.value=1.8;
  modulus.value=80;
  radius.value=50;
  slide.value=modelCase.sideDisplacement;
  friction.value=.25;
  curve.value='length';
  update();
 }
 function updateCustom(){
  preset.value='custom';
  update();
 }
 function animate(timestamp){
  startFrame ||= timestamp;
  const percent = Math.min(100,startProgress+(timestamp-startFrame)/24);
  insertion.value = String(Math.round(percent));
  update();
  if(percent<100)animationFrame=requestAnimationFrame(animate);
  else stop();
 }
 preset.addEventListener('change',usePreset);
 load.addEventListener('change',()=>{updateCustom();viewer.view(true,camera.value);});
 for(const control of [mass,density,modulus,radius,slide,friction])control.addEventListener('input',updateCustom);
 for(const control of [alignment,curve])control.addEventListener('change',updateCustom);
 camera.addEventListener('change',()=>viewer.view(false,camera.value));
 let motionDetail=detail.value;
 detail.addEventListener('change',()=>{
  if(display.value!=='motion')return;
  motionDetail=detail.value;
  viewer.setDetail(motionDetail);
 });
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
   viewer.setBody(imported.object);importState='';update();
   if(display.value==='motion')viewer.view(true,camera.value);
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
 insertion.addEventListener('input',()=>{stop();updateCustom();});
 reset.addEventListener('click',()=>viewer.view(false,camera.value));
 seat.addEventListener('click',()=>viewer.view(true,camera.value));
 registration.addEventListener('click',()=>{
  stop();
  if(display.value!=='motion'){
   display.value='motion';
   void applyDisplay();
  }
  const active=section.dataset.loadMode!=='registration';
  section.dataset.loadMode=active?'registration':'motion';
  registration.setAttribute('aria-pressed',String(active));
  if(active)viewer.showRegistration();
  else{update();viewer.view(false,camera.value);}
 });
 seatSamples.addEventListener('change',()=>viewer.showSeatSamples(seatSamples.checked));
 autoTest.addEventListener('click',()=>{
  stop();
  load.value='auto';
  insertion.value='100';
  updateCustom();
  viewer.view(true,camera.value);
 });
 play.addEventListener('click',()=>{
  if(playing){stop();return;}
  preset.value='custom';
  startProgress = Number(insertion.value)%100;
  startFrame = 0;
  playing = true;
  syncLabels();
  animationFrame=requestAnimationFrame(animate);
 });
 const motionControls=[preset,insertion,load,play,seat,autoTest,detail,input,unit,alignment,mass,density,modulus,radius,curve,slide,friction,clear];
 let viewVersion=0;
 async function applyDisplay(initialData){
  const version=++viewVersion,metric=display.value,stressMode=metric!=='motion';
  const solved=metric==='bilateral-gape';
  const bilateral=isBilateralJawStress(metric);
  section.dataset.loadMode=solved?'solved-gape':stressMode?'archive':'motion';
  solvedControl.hidden=!solved;
  (solved?solvedControl:model).after(status);
  registration.setAttribute('aria-pressed','false');
  stop();
  for(const control of motionControls)control.disabled=stressMode;
  field.hidden=true;
  shownBilateral=undefined;
  motionStressNote.hidden=bilateralStressNote.hidden=bilateralDownload.hidden=solvedEvidence.hidden=true;
  detail.value=solved?'ultra':stressMode?'native':motionDetail;
  if(solved){
   const degrees=solvedOpening.valueAsNumber;
   loadState='solvedLoading';status.hidden=false;syncLabels();
   try{
    const data=await loadJawGape(degrees);
    if(version!==viewVersion)return;
    if(!await viewer.showGape(data.values,data.record.affine_rows,()=>version===viewVersion))return;
    if(version!==viewVersion)return;
    opening.value=String(degrees);
    shownGape=degrees;
    preset.value='custom';
    shownBilateral=data.record;
    bilateralDownload.href=data.url;
    bilateralDownload.download=data.record.file;
    solvedEvidence.href=data.receipt;
    solvedEvidence.download=data.receipt.pathname.split('/').pop();
    archivedStressNote.hidden=true;
    bilateralStressNote.hidden=bilateralDownload.hidden=solvedEvidence.hidden=false;
    field.dataset.measure='vonMises';
    scale.value=logStressScale;
    field.hidden=false;
    viewer.view(false,camera.value);
    loadState='ready';status.hidden=true;syncLabels();
   }catch(error){
    if(version!==viewVersion)return;
    console.warn('Prescribed-gape jaw FEM',error);
    loadState='solvedError';syncLabels();
   }
   return;
  }
  shownGape=undefined;
  if(!stressMode){
   viewer.showStress('motion');viewer.view(false,camera.value);update();
   void viewer.setDetail(motionDetail);
   archivedStressNote.hidden=true;
   motionStressNote.hidden=!archiveSamples;
   field.hidden=!archiveSamples;
   field.dataset.measure='vonMises';
   scale.value=logStressScale;
   loadState=archiveSamples?'ready':'motionStressUnavailable';status.hidden=Boolean(archiveSamples);syncLabels();
   specimenRequest??=preloadJawTooth().then(specimen=>{
    viewer.setSpecimen(specimen);
    if(section.dataset.loadMode==='registration')viewer.showRegistration();
    update();
   }).catch(error=>{
    specimenFailed=true;
    update();
    console.warn('High-resolution reference tooth',error);
   });
   return;
  }
  viewer.showStress('motion');
  loadState=bilateral?'bilateralLoading':'stressLoading';status.hidden=false;syncLabels();
  try {
   const data=initialData??await loadStress(metric);
   if(version!==viewVersion)return;
   viewer.showStress(bilateral?'vonMises':metric,bilateral?data.values:data);
   viewer.view(false,camera.value);
   field.dataset.measure=metric;
   scale.value=metric==='s22'?'−22 · −4 · 0 · 4 · 22 MPa':logStressScale;
   archivedStressNote.hidden=bilateral;
   if(bilateral){
    shownBilateral=data.record;
    bilateralStressNote.hidden=bilateralDownload.hidden=false;
    bilateralDownload.href=data.url;
    bilateralDownload.download=data.record.file;
   }
   field.hidden=false;
   loadState='ready';status.hidden=true;syncLabels();
  }catch(error){
   if(version!==viewVersion)return;
   console.warn('Great white shark FEA',error);
   loadState=bilateral?'bilateralError':'stressError';syncLabels();
  }
 }
 display.addEventListener('change',()=>{void applyDisplay();});
 solvedOpening.addEventListener('input',()=>{solvedOutput.value=solvedOpening.value+'°';});
 solvedOpening.addEventListener('change',()=>{void applyDisplay();});
 for(const control of [...motionControls,camera,reset,registration,display])control.disabled=false;
 usePreset();
 void applyDisplay(display.value===initialMetric?initialSamples:undefined);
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
