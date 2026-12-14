import {polytonicGreek} from './greek-polytonic.mjs';
import {projectPoint} from './paleomap-renderer.mjs';
import {reconstructPrecambrianPoint} from './paleomap-precambrian.mjs';

const tidePaper='https://doi.org/10.1038/s41467-020-20008-3';
const underIcePaper='https://doi.org/10.1038/nature11894';
const strataPaper='https://doi.org/10.1080/08120099.2023.2222795';
const meltwaterPaper='https://cp.copernicus.org/articles/18/759/2022/';
const chinaPaper='https://pmc.ncbi.nlm.nih.gov/articles/PMC11573649/';
const redoxPaper='https://pmc.ncbi.nlm.nih.gov/articles/PMC7010733/';

const copy={
 en:{
  evidence:'Marine evidence', find:'Locate evidence', field:'Field evidence', model:'Published model',
  region:'Position reconstructed by rotating the modern site with its host plate.',
  caution:'Labels identify approximate ocean basins. The circulation section is schematic. Its arrows show a mechanism under assumed ice cover and carry no speed scale.',
  section:'Equatorial overturning under sea ice', south:'South', equator:'Equator', north:'North', ice:'Sea ice',
  tides:'Lunar semidiurnal tide (M₂)', sturtian:'Sturtian experiment', gap:'Between glaciations', marinoan:'Marinoan experiment',
  sturtianNote:'Green et al. modelled stronger dissipation around glacial onset, followed by a decline. The study-wide Cryogenian mean amplitude was about 0.2 m.',
  gapNote:'At 655 Ma the model’s tide strengthened relative to the preceding glacial interval.',
  marinoanNote:'In the weakest Marinoan experiment, global tidal dissipation was about 10% of the modern comparison.',
  recovery:['Marinoan deglaciation','Around the Cryogenian–Ediacaran boundary, the model gives a buoyant surface meltwater lens. Strong salinity stratification breaks down on a timescale of roughly 1,000 years in those experiments.'],
  china:['Doushantuo cap dolostone · South China','Lithium isotope measurements across the shelf and slope support a transient meltwater plume at about 635 Ma.'],
  nama:['Nama Basin · Namibia','Iron speciation and phosphorus measurements from late Ediacaran shelf sections indicate spatial and temporal variation in bottom-water oxygenation.'],
  sturt:['Sturt Formation · South Australia','Tidal rhythmites were preserved during early glacial advance around 660 Ma. The laminae constrain tidal periodicity at the site.'],
  elatina:['Elatina Formation · Pichi Richi Pass','The approximately 635 Ma tidal rhythmite formed during a less glaciated interval of the Marinoan. It records local tides on the South Australian margin.'],
 },
 zh:{
  evidence:'海洋地质证据', find:'在球面定位', field:'地层实证', model:'发表的模拟',
  region:'图上位置由现代出露点随所属板块旋转推算。',
  caution:'海域名称表示近似位置。剖面展示冰盖假设下的环流机制，箭头无流速标尺。',
  section:'海冰下的赤道翻转环流', south:'南', equator:'赤道', north:'北', ice:'海冰',
  tides:'主要太阴半日潮（M₂）', sturtian:'斯图尔特冰期试验', gap:'两次冰期之间', marinoan:'马里诺冰期试验',
  sturtianNote:'Green 等的模拟显示，冰期开始附近的耗散增强，随后减弱。整组成冰纪试验的全球平均潮汐振幅约为 0.2 米。',
  gapNote:'655 Ma 模拟切片的潮汐强于前一冰期阶段。',
  marinoanNote:'潮汐最弱的马里诺冰期试验中，全球耗散约为现代对照的 10%。',
  recovery:['马里诺冰期消融','在成冰纪与埃迪卡拉纪交界附近，模型显示融水形成低盐表层。该组模拟中的强盐度分层约在千年尺度上瓦解。'],
  china:['华南 · 陡山沱组盖帽白云岩','陆棚至陆坡样本的锂同位素支持约 635 Ma 曾短暂出现融水羽状流。'],
  nama:['纳米比亚 · 纳马盆地','晚埃迪卡拉纪陆棚地层的铁组分与磷测量记录了底层水氧化状态的时空变化。'],
  sturt:['南澳大利亚 · 斯图尔特组','约 660 Ma 的冰川早期推进阶段保存了潮汐韵律层。沉积纹层约束了该地点的潮汐周期。'],
  elatina:['伊拉蒂纳组 · 皮奇里奇山口','约 635 Ma 的潮汐韵律层形成于马里诺冰期内较温和的阶段，记录了南澳边缘的局部潮汐。'],
 },
 de:{
  evidence:'Marine Befunde', find:'Auf dem Globus zeigen', field:'Geländebefund', model:'Publiziertes Modell',
  region:'Die Lage ergibt sich durch Rotation der heutigen Fundstelle mit ihrer Platte.',
  caution:'Die Namen markieren ungefähre Beckenlagen. Der Schnitt zeigt den Mechanismus unter angenommener Eisbedeckung. Die Pfeile haben keinen Geschwindigkeitsmaßstab.',
  section:'Äquatoriale Umwälzung unter Meereis', south:'Süd', equator:'Äquator', north:'Nord', ice:'Meereis',
  tides:'Halbtägige Mondtide (M₂)', sturtian:'Sturtische Vereisung', gap:'Zwischen den Vereisungen', marinoan:'Marinoische Vereisung',
  sturtianNote:'Green et al. simulierten zunächst stärkere Dissipation und anschließend einen Rückgang. Die mittlere Tideamplitude der kryogenischen Experimente lag global bei etwa 0,2 m.',
  gapNote:'Bei 655 Ma war die simulierte Tide stärker als im vorherigen glazialen Abschnitt.',
  marinoanNote:'Im marinoischen Experiment mit der schwächsten Tide lag die globale Dissipation bei rund 10 % des heutigen Vergleichswerts.',
  recovery:['Ende der marinoischen Vereisung','Am Übergang zum Ediacarium bildet Schmelzwasser im Modell eine leichte Oberflächenschicht. Die starke Salzschichtung löst sich in etwa tausend Jahren auf.'],
  china:['Doushantuo-Deckdolomit · Südchina','Lithiumisotope von Schelf und Hang stützen eine kurze Schmelzwasserfahne vor etwa 635 Ma.'],
  nama:['Nama-Becken · Namibia','Eisenspezies und Phosphor aus dem spätediacarischen Schelf belegen räumliche und zeitliche Unterschiede im Sauerstoffgehalt des Bodenwassers.'],
  sturt:['Sturt-Formation · Südaustralien','Gezeitenrhythmite aus dem frühen Gletschervorstoß um 660 Ma zeichnen die lokale Periodik auf.'],
  elatina:['Elatina-Formation · Pichi Richi Pass','Der rund 635 Ma alte Gezeitenrhythmit entstand in einer milderen Phase der marinoischen Vereisung am südaustralischen Rand.'],
 },
 el:{
  evidence:'Θαλάσσια τεκμήρια', find:'Ἐντοπισμὸς στὴ σφαῖρα', field:'Τεκμήριο πεδίου', model:'Δημοσιευμένο μοντέλο',
  region:'Ἡ θέση προκύπτει ἀπὸ περιστροφὴ τῆς σημερινῆς θέσης μὲ τὴν πλάκα της.',
  caution:'Τὰ ὀνόματα δηλώνουν προσεγγιστικὲς θέσεις λεκανῶν. Ἡ τομὴ δείχνει σχηματικὰ τὴ ῥοὴ ὑπὸ τὴν ὑπόθεση παγοκαλύμματος. Τὰ βέλη δὲν ἔχουν κλίμακα ταχύτητας.',
  section:'Ἰσημερινὴ ἀνατροπὴ κάτω ἀπὸ θαλάσσιο πάγο', south:'Νότος', equator:'Ἰσημερινός', north:'Βορρᾶς', ice:'Θαλάσσιος πάγος',
  tides:'Ἡμιημερήσια σεληνιακὴ παλίρροια (M₂)', sturtian:'Παγετώδης φάση Στοῦρτ', gap:'Μεταξὺ τῶν παγετώσεων', marinoan:'Παγετώδης φάση Μαρίνοαν',
  sturtianNote:'Οἱ Green κ.ἄ. προσομοίωσαν ἀρχικὴ ἐνίσχυση καὶ κατόπιν μείωση τῆς διάχυσης. Τὸ μέσο παγκόσμιο πλάτος στὰ πειράματα τοῦ Κρυογενίου ἦταν περὶ τὰ 0,2 m.',
  gapNote:'Στὰ 655 Ma ἡ προσομοιωμένη παλίρροια ἦταν ἰσχυρότερη ἀπὸ τὴν προηγούμενη παγετώδη φάση.',
  marinoanNote:'Στὸ ἀσθενέστερο πείραμα Μαρίνοαν ἡ παγκόσμια διάχυση ἔφθασε περίπου τὸ 10 % τῆς σύγχρονης τιμῆς.',
  recovery:['Τήξη τοῦ παγοκαλύμματος Μαρίνοαν','Κοντὰ στὸ ὅριο Κρυογενίου–Ἠδιακαρίου τὸ μοντέλο δίνει ἐλαφρὰ ἐπιφανειακὴ στοιβάδα τηγμάτων. Ἡ ἰσχυρὴ στρωμάτωση διαλύεται σὲ τάξη χιλίων ἐτῶν.'],
  china:['Δολομίτης Ντουσαντούο · Νότια Κίνα','Τὰ ἰσότοπα λιθίου τῆς ὑφαλοκρηπίδας καὶ τῆς κατωφέρειας στηρίζουν παροδικὴ ῥοὴ τηγμάτων περὶ τὰ 635 Ma.'],
  nama:['Λεκάνη Νάμα · Ναμίμπια','Οἱ μορφὲς σιδήρου καὶ ὁ φώσφορος στὸ ὕστερο Ἠδιακάριο δείχνουν χωρικὲς καὶ χρονικὲς διαφορὲς ὀξυγόνωσης.'],
  sturt:['Σχηματισμὸς Στοῦρτ · Νότια Αὐστραλία','Παλιρροιακὰ ῥυθμίδια ἀπὸ τὴν πρώιμη προέλαση τοῦ πάγου περὶ τὰ 660 Ma καταγράφουν τὴν τοπικὴ περιοδικότητα.'],
  elatina:['Σχηματισμὸς Ἐλατίνα · Πίτσι Ρίτσι','Τὸ παλιρροιακὸ ῥυθμίδιο περὶ τὰ 635 Ma σχηματίστηκε σὲ ἠπιότερη φάση τῆς Μαρίνοαν στὴν παρυφὴ τῆς Νότιας Αὐστραλίας.'],
 },
};

const evidence=[
 {key:'sturt',older:670,younger:658,reference:'≈660 Ma',href:strataPaper,point:[138.007778,-32.181944],plate:801},
 {key:'elatina',older:640,younger:635,reference:'≈635 Ma',href:strataPaper,point:[137.971667,-32.407222],plate:801},
 {key:'recovery',older:637,younger:630,reference:'≈635 Ma',href:meltwaterPaper,model:true},
 {key:'china',older:637,younger:631,reference:'≈635 Ma',href:chinaPaper},
 {key:'nama',older:550,younger:540,reference:'≈550–538 Ma',href:redoxPaper},
];

const add=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const cite=(title,href)=>Object.assign(add('a',title),{href,target:'_blank',rel:'noopener'});
const mapPopupType='precambrian-ocean';

function currentSection(labels,translate){
 const section=add('figure');section.className='deep-ocean-section';
 const canvas=add('canvas');canvas.width=540;canvas.height=177;
 const heading=translate(labels.section);
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',heading);
 const caption=add('figcaption',heading+' · ');
 caption.append(cite('Ashkenazy et al. (2013)',underIcePaper));
 section.append(canvas,caption);
 const ctx=canvas.getContext('2d');
 if(!ctx)return section;
 ctx.fillStyle='#113e56';ctx.fillRect(0,27,540,135);
 ctx.fillStyle='#c3e9ee';ctx.fillRect(0,24,540,8);
 ctx.fillStyle='#9b7964';ctx.fillRect(0,153,540,7);
 ctx.font='17px system-ui, sans-serif';ctx.fillStyle='#c3e9ee';ctx.textAlign='center';
 ctx.fillText(translate(labels.ice),270,17);
 ctx.fillText(translate(labels.south),84,175);ctx.fillText(translate(labels.equator),270,175);ctx.fillText(translate(labels.north),456,175);
 ctx.strokeStyle='#5fe3d7';ctx.lineWidth=3.5;ctx.lineCap='round';ctx.lineJoin='round';
 for(const side of [-1,1]){
  ctx.save();ctx.translate(270,0);ctx.scale(side,1);
  ctx.beginPath();ctx.moveTo(84,130);ctx.bezierCurveTo(38,129,13,106,13,86);
  ctx.bezierCurveTo(13,58,56,51,104,51);ctx.bezierCurveTo(163,51,179,64,179,88);
  ctx.bezierCurveTo(179,113,143,127,107,130);ctx.stroke();
  ctx.beginPath();ctx.moveTo(94,42);ctx.lineTo(108,51);ctx.lineTo(94,60);
  ctx.moveTo(118,121);ctx.lineTo(104,130);ctx.lineTo(118,138);ctx.stroke();
  ctx.restore();
 }
 return section;
}

export function mountPrecambrianOceanography(host,{language='en',popup,focus}){
 let displayKey;
 let markers=[];
 const words=()=>copy[language]??copy.en;
 const translate=text=>language==='el'?polytonicGreek(text):text;

 function detail(record){
  const labels=words();
  const box=add('div');
  const type=record.model?labels.model:labels.field;
  box.append(add('p',translate(type)+' · '+record.reference),add('p',translate(labels[record.key][1])));
  if(record.point)box.append(add('p',translate(labels.region)));
  box.append(cite(translate(record.model?labels.model:labels.field),record.href));
  return box;
 }

 function render(age){
  const phase=age>=660?'sturtian':age>650?'gap':'marinoan';
  const active=evidence.filter(item=>item.younger<=age&&age<=item.older);
  const key=[age>635?phase:'ediacaran',language,...active.map(item=>item.key)].join('|');
  if(displayKey===key)return;
  displayKey=key;
  const labels=words();
  host.replaceChildren();
  if(age>635){
   const summary=add('h3',translate(labels.tides)+' · '+translate(labels[phase]));
   const text=add('p',translate(labels[phase+'Note'])+' ');
   text.append(cite('Green et al. (2020)',tidePaper));
   host.append(summary,text);
   if(phase!=='gap')host.append(currentSection(labels,translate),add('p',translate(labels.caution)));
  }
  if(active.length)host.append(add('h3',translate(labels.evidence)));
  for(const record of active){
   const item=add('details');
   item.append(add('summary',translate(labels[record.key][0])+' · '+record.reference),detail(record));
   if(record.point){
    const button=add('button',translate(labels.find));
    button.type='button';
    button.addEventListener('click',()=>focus(record,button));
    item.append(button);
   }
   host.append(item);
  }
 }

 function paint(ctx,camera,age,plateModel){
  markers=[];
  for(const record of evidence){
   if(!record.point||age<record.younger||age>record.older)continue;
   const point=reconstructPrecambrianPoint(plateModel,age,record.plate,record.point);
   if(!point)continue;
   const dot=projectPoint(point.longitude,point.latitude,camera);
   if(!dot.visible)continue;
   markers.push({record,...dot});
   ctx.save();ctx.translate(dot.x,dot.y);ctx.rotate(Math.PI/4);
   ctx.fillStyle='#8fe8dd';ctx.strokeStyle='#11313d';ctx.lineWidth=1.5;
   ctx.fillRect(-4,-4,8,8);ctx.strokeRect(-4,-4,8,8);ctx.restore();
  }
 }

 function open(record,options){
  popup.present(mapPopupType,translate(words()[record.key][0]),detail(record),options);
 }
 function activate({x,y}){
  const hit=markers.find(dot=>Math.hypot(dot.x-x,dot.y-y)<=10);
  if(!hit)return false;
  open(hit.record,{at:{x,y}});
  return true;
 }
 return {render,paint,activate,open,reset(){markers=[];popup.close(mapPopupType);},setLanguage(value){language=value;}};
}
