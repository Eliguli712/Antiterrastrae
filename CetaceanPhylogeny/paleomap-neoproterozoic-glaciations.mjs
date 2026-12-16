import {polytonicGreek} from './greek-polytonic.mjs';

const olderLimit=720,youngerLimit=538.8;
const papers={
 onset:['Macdonald et al. (2018)','https://doi.org/10.1016/j.precamres.2018.08.015'],
 cryogenian:['Rooney et al. (2015)','https://doi.org/10.1130/G36511.1'],
 china:['Bao et al. (2018)','https://doi.org/10.1016/j.epsl.2017.12.001'],
 namibia:['Prave et al. (2016)','https://doi.org/10.1130/G38089.1'],
 gaskiers:['Pu et al. (2016)','https://doi.org/10.1130/G38284.1'],
 mallBay:['Fitzgerald et al. (2024)','https://doi.org/10.1016/j.precamres.2024.107369'],
 tasmania:['Calver et al. (2026)','https://doi.org/10.1016/j.precamres.2025.107958'],
};
const intervals=[
 {id:'sturtian',older:717,younger:659,at:688,kind:'global',sources:['onset','cryogenian']},
 {id:'cryogenianInterglacial',older:659,younger:649.9,at:654.5,kind:'interglacial',sources:['cryogenian','china']},
 {id:'marinoanOnset',older:649.9,younger:639.29,at:645,kind:'uncertain',sources:['china','namibia']},
 {id:'marinoan',older:639.29,younger:635,at:637,kind:'global',sources:['namibia','cryogenian']},
 {id:'gaskiers',older:580.90,younger:579.88,at:580.39,kind:'regional',sources:['gaskiers','mallBay']},
 {id:'trinity',older:579.63,younger:579.24,at:579.44,kind:'regional',sources:['gaskiers']},
 {id:'crolesHill',older:579.20,younger:578.86,at:578.86,kind:'tentative',sources:['tasmania','gaskiers']},
];

export function neoproterozoicGlacialContext(age){
 return intervals.findLast(({older,younger})=>age<=older&&age>=younger)?.id??null;
}

const copy={
 en:{
  title:'Glaciations in the geological record',
  gap:'Outside the dated intervals shown',
  present:'Selected age',
  source:'Research sources',
  jump:'Go to {age} Ma',
  global:'Globally correlated',interglacial:'Interglacial',uncertain:'Onset interval',regional:'Regional strata',tentative:'Regional evidence · interpretation',
  sturtian:['Sturtian glaciation','The onset is bracketed at 717.4 ± 0.2 to 716.9 ± 0.4 Ma by volcanic beds in northwestern Canada. Radiometric constraints place the termination approximately 660–659 Ma.'],
  cryogenianInterglacial:['Cryogenian interglacial','This band shows the securely interglacial part of the interval between the two Cryogenian glaciations. Nonglacial Datangpo strata in South China help constrain the interval.'],
  marinoanOnset:['Marinoan onset uncertainty','Cyclostratigraphy in South China puts the local onset near 650 Ma. Ash dated to 639.29 ± 0.26 Ma occurs within glacial deposits in Namibia. The band shows an approximate bracket for onset.'],
  marinoan:['Marinoan glaciation','Ash beds within the Ghaub Formation, Namibia, date to 639.29 ± 0.26 Ma and 635.21 ± 0.59 Ma. Deglaciation near 635 Ma marks the transition to the Ediacaran. The preceding band shows the uncertain onset.'],
  gaskiers:['Gaskiers glaciation · Avalon','Zircon ages bracket deposition of the diamictite on Newfoundland’s Avalon Peninsula between 580.90 ± 0.40 and 579.88 ± 0.44 Ma. Older strata at Mall Bay carry cold-water and ice-rafted indicators. Global sea-ice extent remains uncertain.'],
  trinity:['Trinity Diamictite','Volcanic ash beds bracket deposition on Newfoundland’s Bonavista Peninsula between 579.63 ± 0.15 and 579.24 ± 0.17 Ma. This is a local constraint on mid-Ediacaran glaciation.'],
  crolesHill:['Croles Hill Diamictite','In northwestern Tasmania, volcanic rock below the diamictite dates to 579.20 ± 0.09 Ma and volcanic rock within it dates to 578.86 ± 0.23 Ma. Rare dropstones support a glacial influence. The correlation with Newfoundland remains provisional.'],
 },
 zh:{
  title:'地质记录中的冰期',
  gap:'所选年代在图示测年区间之外',
  present:'地图年代',
  source:'研究文献',
  jump:'跳转至 {age} Ma',
  global:'全球地层对比',interglacial:'间冰期',uncertain:'开始年代待定',regional:'区域地层',tentative:'区域证据 · 解释待定',
  sturtian:['斯图尔特冰期','加拿大西北部火山岩层把冰期开始约束在 717.4 ± 0.2 至 716.9 ± 0.4 Ma。放射性同位素测年将退冰时间约束在约 660–659 Ma。'],
  cryogenianInterglacial:['成冰纪间冰期','色带标出两次成冰纪冰期之间证据较明确的间冰期。华南大塘坡组的非冰川沉积为这一间隔提供了年代约束。'],
  marinoanOnset:['马里诺冰期开始年代','华南旋回地层研究推定当地约 650 Ma 开始进入冰期。纳米比亚冰川沉积中的火山灰测年为 639.29 ± 0.26 Ma。色带表示开始年代的大致约束。'],
  marinoan:['马里诺冰期','纳米比亚加乌布组冰川沉积内两层火山灰分别测得 639.29 ± 0.26 Ma 和 635.21 ± 0.59 Ma。约 635 Ma 的退冰标志着向埃迪卡拉纪过渡。前一条阴影色带表示冰期开始年代的不确定性。'],
  gaskiers:['加斯基尔斯冰期 · 阿瓦隆','纽芬兰阿瓦隆半岛的锆石测年将杂砾岩沉积约束在 580.90 ± 0.40 至 579.88 ± 0.44 Ma。更老的莫尔湾组还保存了冷水和冰筏搬运的证据。同期全球海冰范围仍不确定。'],
  trinity:['特里尼蒂杂砾岩','纽芬兰博纳维斯塔半岛火山灰层将当地杂砾岩沉积约束在 579.63 ± 0.15 至 579.24 ± 0.17 Ma，为埃迪卡拉纪中期冰川活动提供区域测年。'],
  crolesHill:['克罗尔斯山杂砾岩','塔斯马尼亚西北部杂砾岩下方的火山岩测得 579.20 ± 0.09 Ma，层内火山岩测得 578.86 ± 0.23 Ma。少量坠石支持冰川影响的解释，与纽芬兰地层的对比仍属暂定。'],
 },
 de:{
  title:'Vereisungen im geologischen Befund',
  gap:'Außerhalb der dargestellten datierten Intervalle',
  present:'Gewähltes Alter',
  source:'Fachpublikationen',
  jump:'Zu {age} Ma springen',
  global:'Weltweit korreliert',interglacial:'Zwischeneiszeit',uncertain:'Zeitfenster des Beginns',regional:'Regionale Schichten',tentative:'Regionaler Befund · Deutung',
  sturtian:['Sturtische Vereisung','Vulkanische Schichten im Nordwesten Kanadas grenzen den Beginn auf 717,4 ± 0,2 bis 716,9 ± 0,4 Ma ein. Radiometrische Altersdaten legen das Ende bei etwa 660–659 Ma fest.'],
  cryogenianInterglacial:['Kryogenische Zwischeneiszeit','Das Band zeigt den gut belegten eiszeitfreien Teil des Intervalls zwischen den beiden kryogenischen Vereisungen. Nichtglaziale Datangpo-Schichten in Südchina liefern Altersgrenzen.'],
  marinoanOnset:['Unsicherer Beginn der Marinoischen Vereisung','Die Zyklostratigraphie setzt den lokalen Beginn in Südchina bei etwa 650 Ma an. Eine Ascheschicht in glazialen Ablagerungen Namibias wurde auf 639,29 ± 0,26 Ma datiert. Das Band zeigt das ungefähre Zeitfenster des Beginns.'],
  marinoan:['Marinoische Vereisung','Zwei Ascheschichten aus der Ghaub-Formation in Namibia wurden auf 639,29 ± 0,26 Ma und 635,21 ± 0,59 Ma datiert. Das Abschmelzen des Eises vor etwa 635 Ma markiert den Übergang zum Ediacarium. Das vorherige Band zeigt den unsicheren Beginn.'],
  gaskiers:['Gaskiers-Vereisung · Avalon','Zirkondatierungen grenzen die Ablagerung des Diamiktits auf Neufundlands Avalon-Halbinsel auf 580,90 ± 0,40 bis 579,88 ± 0,44 Ma ein. Ältere Mall-Bay-Schichten zeigen Anzeichen für Kaltwasser und Eistransport. Die weltweite Meereisausdehnung bleibt ungewiss.'],
  trinity:['Trinity-Diamiktit','Vulkanische Ascheschichten grenzen die Ablagerung auf Neufundlands Bonavista-Halbinsel auf 579,63 ± 0,15 bis 579,24 ± 0,17 Ma ein. Es handelt sich um eine regionale Datierung der Vereisung im mittleren Ediacarium.'],
  crolesHill:['Croles-Hill-Diamiktit','Im Nordwesten Tasmaniens ergaben Vulkanite unter und in der Schicht Alter von 579,20 ± 0,09 Ma beziehungsweise 578,86 ± 0,23 Ma. Seltene Fallsteine deuten auf glazialen Einfluss. Die Korrelation mit Neufundland bleibt vorläufig.'],
 },
 el:{
  title:'Παγετώσεις στὸ γεωλογικὸ ἀρχεῖο',
  gap:'Ἐκτὸς τῶν χρονολογημένων διαστημάτων',
  present:'Ἐπιλεγμένη ἡλικία',
  source:'Ἐπιστημονικὲς δημοσιεύσεις',
  jump:'Μετάβαση στὰ {age} Ma',
  global:'Παγκόσμια συσχέτιση',interglacial:'Μεσοπαγετώδες διάστημα',uncertain:'Χρονικὸ διάστημα ἔναρξης',regional:'Περιφερειακὰ στρώματα',tentative:'Περιφερειακὴ ἔνδειξη · ἑρμηνεία',
  sturtian:['Παγετώνωση Στουρτίας','Ἡφαιστειακὰ στρώματα τοῦ βορειοδυτικοῦ Καναδᾶ ὁριοθετοῦν τὴν ἔναρξη μεταξὺ 717,4 ± 0,2 καὶ 716,9 ± 0,4 Ma. Ραδιομετρικὲς ἡλικίες τοποθετοῦν τὸ τέλος περὶ τὰ 660–659 Ma.'],
  cryogenianInterglacial:['Μεσοπαγετώδες τοῦ Κρυογενίου','Ἡ ζώνη δείχνει τὸ τεκμηριωμένο μεσοπαγετώδες τμῆμα μεταξὺ τῶν δύο παγετώσεων. Τὰ μὴ παγετώδη στρώματα Ντατανγκπὸ στὴ νότια Κίνα παρέχουν ὅρια ἡλικίας.'],
  marinoanOnset:['Ἀβέβαιη ἔναρξη τῆς Μαρίνοαν','Ἡ κυκλοστρωματογραφία τοποθετεῖ τὴν τοπικὴ ἔναρξη στὴ νότια Κίνα περὶ τὰ 650 Ma. Τέφρα μέσα σὲ παγετώδεις ἀποθέσεις τῆς Ναμίμπια χρονολογεῖται στὰ 639,29 ± 0,26 Ma. Ἡ ζώνη δείχνει προσεγγιστικὸ διάστημα ἔναρξης.'],
  marinoan:['Παγετώνωση Μαρίνοαν','Δύο στρώματα τέφρας στὸν σχηματισμὸ Γκαούμπ τῆς Ναμίμπια χρονολογοῦνται στὰ 639,29 ± 0,26 Ma καὶ στὰ 635,21 ± 0,59 Ma. Ἡ τήξη περὶ τὰ 635 Ma σηματοδοτεῖ τὴ μετάβαση στὸ Ἠδιακάριο. Ἡ προηγούμενη ζώνη δείχνει τὴν ἀβέβαιη ἔναρξη.'],
  gaskiers:['Παγετώνωση Γκάσκιερς · Ἄβαλον','Χρονολογήσεις ζιρκονίου ὁριοθετοῦν τὴν ἀπόθεση τοῦ διαμικτίτη τῆς χερσονήσου Ἄβαλον στὴ Νέα Γῆ μεταξὺ 580,90 ± 0,40 καὶ 579,88 ± 0,44 Ma. Παλαιότερα στρώματα Μὰλλ Μπέι δίνουν ἐνδείξεις ψυχροῦ νεροῦ καὶ μεταφορᾶς ὑλικοῦ μὲ πάγο. Ἡ παγκόσμια ἔκταση παραμένει ἀβέβαιη.'],
  trinity:['Διαμικτίτης Τρίνιτι','Στρώματα τέφρας ὁριοθετοῦν τὴν ἀπόθεση στὴ χερσόνησο Μποναβίστα τῆς Νέας Γῆς μεταξὺ 579,63 ± 0,15 καὶ 579,24 ± 0,17 Ma. Πρόκειται γιὰ περιφερειακὴ χρονολόγηση τῆς μέσης Ἠδιακάριας παγετώσεως.'],
  crolesHill:['Διαμικτίτης Κρόουλς Χίλλ','Στὴ βορειοδυτικὴ Τασμανία τὰ ἡφαιστειακὰ πετρώματα κάτω καὶ μέσα στὸν διαμικτίτη χρονολογοῦνται ἀντίστοιχα στὰ 579,20 ± 0,09 Ma καὶ 578,86 ± 0,23 Ma. Σπάνιοι λίθοι ἀποθέσεως ἀπὸ πάγο στηρίζουν τὴν παγετώδη ἑρμηνεία. Ἡ συσχέτιση μὲ τὴ Νέα Γῆ παραμένει προσωρινή.'],
 },
};

const el=(name,text)=>Object.assign(document.createElement(name),text===undefined?{}:{textContent:text});
const position=age=>(olderLimit-age)/(olderLimit-youngerLimit)*100+'%';

export function mountNeoproterozoicGlaciations(host,{setAge,language='en'}){
 const heading=el('h3'),current=el('p'),track=el('div'),marker=el('i'),choices=el('div'),detail=el('div');
 heading.id='neoproterozoic-glaciations-title';
 host.setAttribute('aria-labelledby',heading.id);
 const bounds=el('div');
 bounds.className='time-boundaries';
 bounds.setAttribute('aria-hidden','true');
 current.className='fine neo-ice-current';
 track.className='neo-ice-track';
 track.setAttribute('aria-hidden','true');
 marker.className='neo-ice-marker';
 choices.className='neo-ice-choices';
 detail.className='neo-ice-detail';
 detail.id='neoproterozoic-glacial-detail';
 const buttons=new Map();
 let selection,previousLanguage,previousContext,previousAge;
 const t=value=>language==='el'?polytonicGreek(value):value;
 const words=()=>copy[language]??copy.en;
 const formatter=()=>new Intl.NumberFormat(language,{maximumFractionDigits:2});

 function renderDetail(){
  detail.hidden=!selection;
  for(const {id} of intervals)buttons.get(id).setAttribute('aria-expanded',String(selection?.id===id));
  if(!selection)return;
  const {id,kind,at,sources}=selection;
  const strings=words();
  const [name,body]=strings[id];
  const summary=el('p',t(strings[kind])+' · '+t(body));
  const references=el('div');
  references.className='neo-ice-references';
  references.setAttribute('aria-label',t(strings.source));
  for(const key of sources){
   const [label,href]=papers[key];
   references.append(Object.assign(el('a',label),{href,target:'_blank',rel:'noopener'}));
  }
  const jump=el('button',t(strings.jump).replace('{age}',formatter().format(at)));
  jump.type='button';
  jump.addEventListener('click',()=>setAge(at));
  detail.replaceChildren(el('strong',t(name)),summary,references,jump);
 }

 for(const interval of intervals){
  const {id,older,younger,kind}=interval;
  const part=el('i');
  part.className='neo-ice-band '+kind;
  part.style.insetInlineStart=position(older);
  part.style.insetInlineEnd='calc(100% - '+position(younger)+')';
  track.append(part);
  const button=el('button');
  button.type='button';
  button.className=kind;
  button.setAttribute('aria-controls',detail.id);
  button.addEventListener('click',()=>{
   selection=selection===interval?undefined:interval;
   renderDetail();
  });
  buttons.set(id,button);
  choices.append(button);
 }
 track.append(marker);
 detail.hidden=true;
 host.append(heading,current,track,bounds,choices,detail);

 return {
  update({age,mode,extent,language:lang=language}){
   host.hidden=extent!=='deep'||mode!=='paleo'||age<youngerLimit||age>olderLimit;
   if(host.hidden)return;
   language=lang;
   const strings=words();
   const localeChanged=previousLanguage!==language;
   if(localeChanged){
    previousLanguage=language;
    heading.textContent=t(strings.title);
    const number=formatter();
    bounds.replaceChildren(...[olderLimit,youngerLimit].map(limit=>el('span',number.format(limit)+' Ma')));
    for(const {id,older,younger,kind} of intervals){
     const button=buttons.get(id);
     const approximate=['global','interglacial','uncertain'].includes(kind);
     const range=(approximate?'≈':'')+number.format(older)+'–'+number.format(younger)+' Ma';
     button.replaceChildren(el('span',t(strings[id][0])),el('small',range));
     button.title=t(strings[kind]);
    }
    renderDetail();
   }
   const context=neoproterozoicGlacialContext(age);
   if(localeChanged||context!==previousContext){
    previousContext=context;
    current.textContent=t(strings.present)+' · '+(context?t(strings[context][0]):t(strings.gap));
    for(const [id,button] of buttons){
     if(id===context)button.setAttribute('aria-current','time');
     else button.removeAttribute('aria-current');
    }
   }
   if(age!==previousAge){
    previousAge=age;
    marker.style.insetInlineStart=position(age);
   }
  },
 };
}
