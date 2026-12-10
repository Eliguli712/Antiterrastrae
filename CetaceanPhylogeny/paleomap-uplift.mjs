import {ageIndices,rotationMatrix} from './paleomap-precambrian.mjs';
import {geographicShape} from './paleomap-geographic-shapes.mjs';
import {mapCamera,projectPoint,wrapLongitude} from './paleomap-renderer.mjs';
import {upliftSource} from './paleomap-uplift-source.mjs';

const langIndex={en:0,zh:1,de:2,el:3};
const copy={
 title:['Uplift and structural fronts','地表隆升与构造前缘','Hebung und Strukturfronten','Ἀνύψωση καὶ τεκτονικὰ μέτωπα'],
 show:['Show uplift and structural fronts','显示隆升与构造前缘','Hebung und Strukturfronten anzeigen','Ἐμφάνιση ἀνυψώσεως καὶ τεκτονικῶν μετώπων'],
 date:['Evidence window','研究年代范围','Zeitfenster der Befunde','Χρονικὸ πλαίσιο τεκμηρίων'],
 current:['Present-day fault trace','现今断层线','Heutiger Störungsverlauf','Σύγχρονο ἴχνος ρήγματος'],
 inspect:['Inspect a feature','查看图层要素','Element untersuchen','Ἐξέταση στοιχείου'],
 focus:['Focus study on map','在地图上定位研究区','Studiengebiet auf der Karte anzeigen','Ἐστίαση στὴν περιοχὴ μελέτης'],
 empty:['No dated feature at this age.','此年代无已标注的研究要素。','Keine datierten Elemente für dieses Alter.','Δὲν ὑπάρχει χρονολογημένο στοιχεῖο.'],
 notes:[
  'Dashed outlines locate studies of elevation, exhumation, incision or buoyancy. Their age ranges and boundaries are approximate. In the paleomap, the study areas move with the rigid Merdith plate rotations. Solid lines show the modern mapped fault trace.',
  '虚线圈出古高程、岩石剥露、河谷下切或岩石圈浮力的研究区域，范围与年代均为概略值。古地图按 Merdith 刚性板块模型移动研究区。实线为现今测绘断层。',
  'Gestrichelte Umrisse zeigen Studiengebiete zu Höhe, Exhumierung, Einschneidung oder Auftrieb mit ungefähren Grenzen und Altersfenstern. Auf der Paläokarte folgen sie den starren Merdith-Plattenrotationen. Durchgezogene Linien zeigen heutige kartierte Störungen.',
  'Τὰ διακεκομμένα περιγράμματα δείχνουν περιοχὲς μελέτης ὑψομέτρου, ἐκταφῆς, ἐκβαθύνσεως ἢ ἄνωσης μὲ προσεγγιστικὰ ὅρια καὶ ἡλικίες. Στὸν παλαιοχάρτη κινοῦνται μὲ τὶς περιστροφὲς Merdith. Οἱ συνεχόμενες γραμμὲς δείχνουν σημερινὰ χαρτογραφημένα ρήγματα.',
 ],
 elevation:['Paleoelevation estimates','古高程推断','Paläohöhenabschätzungen','Ἐκτιμήσεις παλαιοϋψομέτρου'],
 incision:['Exhumation, incision or buoyancy evidence','剥露、下切或浮力证据','Befunde zu Exhumierung, Einschneidung oder Auftrieb','Τεκμήρια ἐκταφῆς, ἐκβαθύνσεως ἢ ἄνωσης'],
 fault:['Mapped modern structural front','测绘的现今构造前缘','Kartierte heutige Strukturfront','Χαρτογραφημένο σύγχρονο τεκτονικὸ μέτωπο'],
 sides:[
  'Arrows mark the geographic sides of the study outline.',
  '箭头仅标示研究范围的地理方位。',
  'Pfeile markieren die geografischen Seiten der Studienfläche.',
  'Τὰ βέλη δείχνουν τὶς γεωγραφικὲς πλευρὲς τῆς περιοχῆς.',
 ],
 rotation:['Merdith et al. · Plate model','Merdith 等 · 板块重建','Merdith et al. · Plattenmodell','Merdith κ.ά. · Πρότυπο πλακῶν'],
};

const colors={elevation:'#164cde',incision:'#2448ad',fault:'#9effba'};
const outlineHalo='#d5efff';
const dashPatterns={elevation:[6,4],incision:[3,3],fault:[]};
const directions=[
 {labels:['N','北','N','Β'],east:0,north:1},
 {labels:['E','东','O','Α'],east:1,north:0},
 {labels:['S','南','S','Ν'],east:0,north:-1},
 {labels:['W','西','W','Δ'],east:-1,north:0},
];
const radians=Math.PI/180;
const rotations=Object.fromEntries(Object.entries(upliftSource.rotations).map(([plate,rows])=>[plate,Float64Array.from(rows)]));
const polygon=ring=>({type:'Polygon',coordinates:[[...ring,ring[0]]]});
const study=(id,kind,older,younger,plate,ring,title,note,sources)=>({
 id,kind,older,younger,plate,geometry:polygon(ring),title,note,sources,
});

export const upliftStudies=[
 study('altiplano','elevation',10.3,6.8,201,[[-70.4,-15.3],[-68.2,-15.3],[-66.1,-16.9],[-66.5,-19.4],[-68.0,-20.0],[-70.0,-17.9]],
  ['Bolivian Altiplano · late Miocene rise','玻利维亚阿尔蒂普拉诺高原 · 晚中新世隆升','Bolivianischer Altiplano · spätmiozäner Anstieg','Βολιβιανὸ Ἀλτιπλάνο · ἀνύψωση ὕστερου Μειοκαίνου'],
  ['Dated northern Altiplano carbonate isotopes were interpreted as about 2.5–3.5 km of surface rise between 10.3 and 6.8 Ma, with ±0.4 Ma on the younger bound. Timing and magnitude can differ across the Andes.',
   '玻利维亚北部高原的碳酸盐同位素记录被解释为 10.3 至 6.8 Ma 间隆升约 2.5–3.5 千米，年轻端年龄误差约 ±0.4 Ma。安第斯不同地区的隆升时间和幅度各异。',
   'Karbonatisotope des nördlichen Altiplano deuten auf etwa 2,5–3,5 km Oberflächenanstieg zwischen 10,3 und 6,8 Ma. Die jüngere Grenze hat ±0,4 Ma Unsicherheit. Regionale Verläufe unterscheiden sich.',
   'Ἰσότοπα ἀνθρακικῶν στὸ βόρειο Ἀλτιπλάνο δείχνουν ἐκτιμώμενη ἄνοδο 2,5–3,5 km μεταξὺ 10,3 καὶ 6,8 Ma. Τὸ νεότερο ὅριο ἔχει ἀβεβαιότητα ±0,4 Ma.'],
  [['Garzione et al. (2006)','https://doi.org/10.1016/j.epsl.2005.11.026']]),
 study('gangdese','elevation',63,61,301,[[83,28.7],[88,28.1],[96,28.4],[95,31.2],[89,32.2],[84,31.0]],
  ['Southern Tibet · Gangdese Arc','藏南 · 冈底斯弧','Südtibet · Gangdese-Bogen','Νότιο Θιβέτ · τόξο Gangdese'],
  ['Triple oxygen isotopes give around 3.5 km elevation at the sampled Gangdese Arc by 63–61 Ma. The dates bracket sampled terrain and show that substantial elevation predates the continent–continent collision in this reconstruction.',
   '三氧同位素研究估计，冈底斯弧采样区在 63–61 Ma 已达到约 3.5 千米。该时间窗约束采样地古高程，表明按此重建，较高地形先于大陆碰撞形成。',
   'Dreifache Sauerstoffisotope ergeben für den beprobten Gangdese-Bogen um 63–61 Ma etwa 3,5 km Höhe. Die Altersgrenzen betreffen die Proben und dokumentieren frühe Hochlagen.',
   'Τριπλὰ ἰσότοπα ὀξυγόνου δίνουν ὑψόμετρο περίπου 3,5 km στὸ δειγματισμένο τόξο Gangdese κατὰ 63–61 Ma, πρὶν ἀπὸ τὴν ἠπειρωτικὴ σύγκρουση.'],
  [['Triple oxygen isotope study (2023)','https://doi.org/10.1038/s41561-023-01243-x']]),
 study('lunpola','elevation',39.5,26,301,[[87.8,31.1],[90.5,30.9],[92.3,31.1],[92.1,32.5],[89.3,32.8],[87.8,32.1]],
  ['Central Tibet · Lunpola Basin','藏中 · 伦坡拉盆地','Zentraltibet · Lunpola-Becken','Κεντρικὸ Θιβέτ · λεκάνη Lunpola'],
  ['Revised magnetostratigraphy and radiometric dates support below 2.3 km around 39.5 Ma and 3.5–4.5 km around 26 Ma. The interval brackets proxy estimates for the basin, with alternative early histories published.',
   '修订后的磁性地层与放射性测年支持约 39.5 Ma 时低于 2.3 千米，约 26 Ma 时达到 3.5–4.5 千米。区间由盆地代用指标估计约束，较早阶段仍有其他解释。',
   'Revidierte Magnetostratigraphie und radiometrische Daten stützen weniger als 2,3 km um 39,5 Ma und 3,5–4,5 km um 26 Ma. Für die frühe Phase existieren alternative Interpretationen.',
   'Ἀναθεωρημένη μαγνητοστρωματογραφία καὶ ραδιοχρονολόγηση στηρίζουν <2,3 km περὶ τὰ 39,5 Ma καὶ 3,5–4,5 km περὶ τὰ 26 Ma. Ὑπάρχουν καὶ ἄλλες ἐρμηνεῖες γιὰ τὴν πρώιμη φάση.'],
  [['Fang et al. (2020)','https://doi.org/10.1126/sciadv.aba7298'],['Ingalls et al. (2020)','https://doi.org/10.2475/06.2020.01']]),
 study('himalaya-rise','elevation',23,15,301,[[81.5,29.8],[87.0,28.2],[89.8,27.4],[89.0,26.9],[85.0,27.5],[82.4,28.7]],
  ['Central Himalaya · Miocene rise','喜马拉雅山脉中段 · 中新世隆升','Zentraler Himalaya · miozäner Anstieg','Κεντρικὰ Ἱμαλάια · μειοκαινικὴ ἀνύψωση'],
  ['Fossil floras and stable isotopes constrain about 2.3 km at the beginning of the Miocene and above 5 km in the Everest region by around 15 Ma. The region approximates the sampled part of the orogen.',
   '植物化石与稳定同位素把中新世初该区古高程约束在约 2.3 千米，珠峰地区约 15 Ma 时已超过 5 千米。轮廓约略标示研究涉及的造山带中段。',
   'Floren und stabile Isotope stützen etwa 2,3 km zu Beginn des Miozäns und über 5 km in der Everest-Region um 15 Ma. Die Fläche zeigt ungefähr das beprobte Gebiet.',
   'Ἀπολιθωμένη χλωρίδα καὶ σταθερὰ ἰσότοπα στηρίζουν περίπου 2,3 km στὴν ἀρχὴ τοῦ Μειοκαίνου καὶ πάνω ἀπὸ 5 km στὴν περιοχή τοῦ Ἔβερεστ περὶ τὰ 15 Ma.'],
  [['Ding et al. (2017)','https://doi.org/10.1130/G38583.1']]),
 study('ethiopia','incision',29,25,701,[[34.4,8.7],[36.4,7.7],[39.0,8.6],[39.8,11.1],[37.8,12.5],[35.5,11.7]],
  ['Ethiopian Plateau · Blue Nile incision','埃塞俄比亚高原 · 青尼罗河下切','Äthiopisches Hochland · Einschneidung des Blauen Nils','Αἰθιοπικὸ ὑψίπεδο · ἐκβάθυνση Κυανοῦ Νείλου'],
  ['Apatite helium thermochronology is consistent with gorge incision as early as 29–25 Ma. Erosion constrains the development of relief. Any corresponding change in mean surface elevation remains model-dependent.',
   '磷灰石氦热年代学与青尼罗河峡谷早至 29–25 Ma 已开始下切的解释相符。侵蚀测年约束地形起伏的形成，地表平均高度的变化仍依赖模型。',
   'Apatit-Helium-Thermochronologie ist mit Einschneidung vor 29–25 Ma vereinbar. Die Erosion begrenzt die Reliefentwicklung. Änderungen der mittleren Höhe bleiben modellabhängig.',
   'Ἡ θερμοχρονολόγηση ἡλίου ἀπατίτη συνάδει μὲ ἐκβάθυνση στὰ 29–25 Ma. Ἡ διάβρωση περιορίζει τὴν ἐξέλιξη τοῦ ἀναγλύφου, μὲ μοντελοεξαρτώμενη μεταβολὴ μέσου ὑψομέτρου.'],
  [['Pik et al. (2003)','https://doi.org/10.1016/S0012-821X(03)00457-6']]),
 study('antioqueno','incision',55,48,201,[[-75.98,6.49],[-75.60,6.36],[-75.35,6.55],[-75.37,7.06],[-75.69,7.23],[-75.95,6.94]],
  ['Antioqueño Plateau · early Eocene exhumation','安蒂奥基亚高原 · 早始新世剥露','Antioqueño-Plateau · früheozäne Exhumierung','Ὑψίπεδο Antioqueño · πρώιμη ἠωκαινικὴ ἐκταφή'],
  ['Zircon helium thermochronology and thermal models support early Eocene cooling and erosional exhumation. The 55–48 Ma window highlights one modeled interval in the San Andrés River catchment between the plateau and Cauca canyon in Colombia.',
   '锆石氦热年代学与热模型支持早始新世冷却与侵蚀剥露。55–48 Ma 表示哥伦比亚高原与考卡河峡谷之间、圣安德烈斯河流域的其中一个模型时间窗。',
   'Zirkon-Helium-Thermochronologie und thermische Modelle stützen früheozäne Abkühlung und erosive Exhumierung. Das Fenster 55–48 Ma zeigt ein Modellintervall im San-Andrés-Einzugsgebiet in Kolumbien.',
   'Ἡ θερμοχρονολόγηση ἡλίου ζιρκονίου καὶ θερμικὰ πρότυπα στηρίζουν πρώιμη ἠωκαινικὴ ψύξη καὶ διαβρωτικὴ ἐκταφή. Τὰ 55–48 Ma δείχνουν ἕνα μοντελοποιημένο διάστημα στὴ λεκάνη San Andrés τῆς Κολομβίας.'],
  [['Noriega-Londoño et al. (2020)','https://doi.org/10.1016/j.geomorph.2019.106890']]),
 study('wind-river','incision',65,50,101,[[-110.3,43.65],[-109.80,43.8],[-109.13,43.14],[-108.0,42.34],[-108.45,42.20],[-109.35,42.73]],
  ['Wind River Range · Laramide exhumation','怀俄明州风河山脉 · 拉拉米期剥露','Wind River Range · laramische Exhumierung','Ὄρη Wind River · ἐκταφὴ Λαραμίδων'],
  ['Apatite fission-track measurements and thermal models constrain episodic rock cooling and rapid exhumation around 65–50 Ma, including 51.8 Ma. The outline locates the Wyoming range. The measurements quantify cooling and inferred rock exhumation.',
   '磷灰石裂变径迹测量与热演化模型约束约 65–50 Ma 的阶段性冷却与快速剥露，涵盖 51.8 Ma。轮廓标示怀俄明州山脉的概略范围。实测数据用于推断冷却与岩石剥露。',
   'Apatit-Spaltspuren und thermische Modelle begrenzen Abkühlung und rasche Exhumierung auf etwa 65–50 Ma, einschließlich 51,8 Ma. Der Umriss verortet das Gebirge in Wyoming.',
   'Ἴχνη σχάσεως ἀπατίτη καὶ θερμικὰ πρότυπα περιορίζουν τὴν ψύξη καὶ ταχεῖα ἐκταφὴ περὶ τὰ 65–50 Ma, μὲ τὰ 51,8 Ma ἐντός. Τὸ περίγραμμα δείχνει τὰ ὄρη στὸ Wyoming.'],
  [['Stevens et al. (2016)','https://doi.org/10.1002/2016TC004126'],['Fan & Carrapa (2014)','https://doi.org/10.1002/2012TC003221']]),
 study('colorado','incision',80,60,101,[[-114.6,34.0],[-111.0,33.4],[-107.5,34.9],[-108.0,37.8],[-111.5,38.6],[-113.9,36.9]],
  ['Southwestern Colorado Plateau · relief and buoyancy','科罗拉多高原西南部 · 地形起伏与浮力','Südwestliches Colorado-Plateau · Relief und Auftrieb','Νοτιοδυτικὸ ὑψίπεδο Κολοράντο · ἀνάγλυφο καὶ ἄνωση'],
  ['Clumped isotopes and independent apatite thermochronology support acquisition of substantial lithospheric buoyancy around 80–60 Ma. This proxy window leaves uncertainty about the timing of surface elevation gain.',
   '团簇同位素结合独立的磷灰石热年代研究，支持约 80–60 Ma 获得显著的岩石圈浮力。代用指标给出的时间窗仍不能细分地表高度变化的过程。',
   'Isotopen-Thermometrie und Apatit-Thermochronologie stützen erheblichen lithosphärischen Auftrieb um 80–60 Ma. Der genaue Zeitpunkt des Höhengewinns bleibt unsicher.',
   'Ἡ ἰσοτοπικὴ θερμομετρία καὶ ἡ θερμοχρονολόγηση ἀπατίτη στηρίζουν λιθοσφαιρικὴ ἄνωση περὶ τὰ 80–60 Ma. Ὁ ἀκριβὴς χρόνος ἀνόδου παραμένει ἀβέβαιος.'],
  [['Huntington et al. (2010)','https://doi.org/10.1029/2009TC002449'],['Flowers et al. (2008)','https://doi.org/10.1130/B26231.1']]),
 {
  id:'himalaya-frontal-thrust',kind:'fault',older:0,younger:0,
  geometry:{type:'MultiLineString',coordinates:upliftSource.fronts.map(row=>row.coordinates)},
  title:['Main Frontal Thrust · Himalaya','喜马拉雅主前缘逆冲断层','Himalaya-Hauptfrontalüberschiebung','Κύρια μετωπικὴ ἐπώθηση Ἱμαλαΐων'],
  note:[
   'Modern segments mapped in HimaTibetMap and compiled by GEM. Geomorphic and trench studies examined surface ruptures in Nepal. The selected source includes 14 segments of an active structure and is shown at 0 Ma.',
   '现今断层段由 HimaTibetMap 测绘、GEM 汇编。尼泊尔地貌与探槽研究记录地表破裂。图层保留来源中 14 段活动构造线，显示于 0 Ma。',
   'Heutige HimaTibetMap-Segmente aus der GEM-Sammlung. Geländeaufnahmen und Grabungen untersuchten Oberflächenbrüche in Nepal. Die 14 Abschnitte erscheinen bei 0 Ma.',
   'Σύγχρονα τμήματα HimaTibetMap ἀπὸ τὴ συλλογὴ GEM. Γεωμορφολογικὲς ἔρευνες καὶ τομὲς μελέτησαν διαρρήξεις στὸ Νεπάλ. Τὰ 14 τμήματα ἐμφανίζονται στὰ 0 Ma.',
  ],
  sources:[['Styron & Pagani (2020)','https://doi.org/10.1177/8755293020944182'],
   ['Sapkota et al. (2013)','https://doi.org/10.1038/ngeo1669'],
   ['GEM source geometry · CC BY-SA 4.0',upliftSource.source.gem],
   ['CC BY-SA 4.0',upliftSource.source.gemLicense]],
 },
];

export function upliftGeometry(study,age,mode='paleo'){
 if(age<study.younger||age>study.older)return null;
 if(!study.plate||mode==='modern'||age===0)return study.geometry;
 const matrix=rotationMatrix(rotations[study.plate],0,ageIndices(upliftSource.ages,age));
 if(!matrix)return null;
 const coordinates=study.geometry.coordinates.map(ring=>ring.map(([longitude,latitude])=>{
  const x=Math.cos(latitude*radians)*Math.cos(longitude*radians);
  const y=Math.cos(latitude*radians)*Math.sin(longitude*radians);
  const z=Math.sin(latitude*radians);
  const a=matrix[0]*x+matrix[1]*y+matrix[2]*z;
  const b=matrix[3]*x+matrix[4]*y+matrix[5]*z;
  const c=matrix[6]*x+matrix[7]*y+matrix[8]*z;
  return [Math.atan2(b,a)/radians,Math.atan2(c,Math.hypot(a,b))/radians];
 }));
 return {type:'Polygon',coordinates};
}

function sideMarks(geometry,camera){
 const ring=geometry.coordinates[0];
 const unraised={...camera,reliefAt:null};
 const origin=ring[0][0];
 const marks=[];
 for(const {labels,east,north} of directions){
  const sideValue=([longitude,latitude])=>east*wrapLongitude(longitude-origin)+north*latitude;
  const edge=ring.reduce((best,point)=>sideValue(point)>sideValue(best)?point:best);
  const [longitude,latitude]=edge;
  const shifted=[longitude+east*.025,latitude+north*.025];
  const point=projectPoint(longitude,latitude,camera);
  const start=projectPoint(...edge,unraised);
  const aim=projectPoint(...shifted,unraised);
  const length=Math.hypot(aim.x-start.x,aim.y-start.y);
  if(!point.visible||!aim.front||length<1e-6)continue;
  const dx=(aim.x-start.x)/length,dy=(aim.y-start.y)/length;
  const x=point.x+dx*29,y=point.y+dy*29;
  if(x<10||x>camera.width-10||y<10||y>camera.height-10)continue;
  if(camera.projection==='globe'&&Math.hypot(x-camera.width/2,y-camera.height/2)>camera.radius-8)continue;
  if(marks.some(mark=>Math.hypot(mark.x-x,mark.y-y)<21))continue;
  marks.push({labels,x,y,point,dx,dy});
 }
 return marks;
}

function pathsFor(camera,age,mode){
 return upliftStudies.flatMap(study=>{
  const geometry=upliftGeometry(study,age,mode);
  if(!geometry)return [];
  const shape=geographicShape(geometry,camera);
  const sides=shape.filled&&camera.zoom>=2.5?sideMarks(geometry,camera):[];
  return [{study,...shape,sides}];
 });
}

function drawSideMarks(ctx,sides,language,color){
 ctx.setLineDash([]);
 ctx.textBaseline='middle';
 ctx.textAlign='center';
 ctx.font='700 12px system-ui, sans-serif';
 for(const {labels,x,y,point,dx,dy} of sides){
  const tip=[point.x+dx*16,point.y+dy*16];
  ctx.beginPath();
  ctx.moveTo(point.x+dx*3,point.y+dy*3);
  ctx.lineTo(...tip);
  ctx.moveTo(tip[0]-dx*6-dy*3,tip[1]-dy*6+dx*3);
  ctx.lineTo(...tip);
  ctx.lineTo(tip[0]-dx*6+dy*3,tip[1]-dy*6-dx*3);
  ctx.strokeStyle=outlineHalo;ctx.lineWidth=4.4;ctx.stroke();
  ctx.strokeStyle=color;ctx.lineWidth=1.9;ctx.stroke();
  ctx.strokeStyle=outlineHalo;ctx.lineWidth=3.3;
  ctx.strokeText(labels[langIndex[language]??0],x,y);
  ctx.fillStyle=color;
  ctx.fillText(labels[langIndex[language]??0],x,y);
 }
}

function draw(ctx,paths,picked,language){
 ctx.save();
 ctx.lineJoin=ctx.lineCap='round';
 for(const {study,path,filled,sides} of paths){
  const color=colors[study.kind],selected=study===picked;
  const width=selected?2.9:2.35;
  if(filled){
   ctx.fillStyle=color;
   ctx.globalAlpha=selected?.17:.085;
   ctx.fill(path,'evenodd');
   ctx.globalAlpha=selected?.96:.85;
   ctx.strokeStyle=outlineHalo;
   ctx.setLineDash(dashPatterns[study.kind]);
   ctx.lineWidth=width+2.5;
   ctx.stroke(path);
  }
  ctx.globalAlpha=.98;
  ctx.strokeStyle=color;
  ctx.setLineDash(dashPatterns[study.kind]);
  ctx.lineWidth=filled?width:selected?2.6:1.75;
  ctx.stroke(path);
  if(sides.length)drawSideMarks(ctx,sides,language,color);
 }
 ctx.restore();
}

export function createUpliftLayers(host,{requestDraw,popup,onFocus,language='en'}={}){
 if(!host)return {setLanguage(){},paint(){},activate:()=>false,snapshot:()=>()=>{}};
 let age=0,mode='paleo',picked,activeKey,lastCamera;
 const create=(tag,className='')=>Object.assign(document.createElement(tag),{className});
 const section=create('details','paleomap-tectonics paleomap-uplift');
 const heading=create('summary'),label=create('label','check'),toggle=create('input'),toggleText=create('span');
 toggle.type='checkbox';toggle.checked=true;
 toggle.id='show-uplift';
 label.append(toggle,toggleText);
 const legend=create('ul','paleomap-tectonic-legend');
 const items=Object.entries(colors).map(([kind,color])=>{
  const entry=create('li'),symbol=create('i'),text=create('span');
  symbol.style.setProperty('--uplift-color',color);
  symbol.dataset.kind=kind;
  entry.append(symbol,text);legend.append(entry);
  return [kind,text];
 });
 const notes=create('p','paleomap-tectonic-note'),sideNote=create('p','paleomap-tectonic-note'),selectLabel=create('label'),selectHeading=create('span'),select=create('select');
 selectLabel.append(selectHeading,select);
 const empty=create('p','paleomap-tectonic-note'),details=create('div','paleomap-tectonic-events');
 section.append(heading,label,legend,notes,sideNote,selectLabel,empty,details);
 host.append(section);

 const t=values=>values[langIndex[language]??0];
 function focusStudy(study){
  const geometry=upliftGeometry(study,age,mode);
  if(!geometry)return;
  const vertices=geometry.coordinates.flat();
  const origin=vertices[0][0];
  const offsets=vertices.map(([longitude])=>wrapLongitude(longitude-origin));
  const latitudes=vertices.map(([,latitude])=>latitude);
  const longitude=wrapLongitude(origin+(Math.min(...offsets)+Math.max(...offsets))/2);
  const latitude=(Math.min(...latitudes)+Math.max(...latitudes))/2;
  const {width,height,projection}=lastCamera??{width:800,height:600,projection:'globe'};
  const camera=mapCamera(width,height,{longitude,latitude,projection,zoom:1});
  let zoom=36;
  for(const vertex of vertices){
   const {x,y}=projectPoint(...vertex,camera);
   zoom=Math.min(zoom,width*.37/Math.max(1,Math.abs(x-width/2)),height*.37/Math.max(1,Math.abs(y-height/2)));
  }
  onFocus({longitude,latitude,zoom:Math.max(1,zoom),age,mode});
  popup?.close('uplift',{restoreFocus:true});
 }

 function content(study){
  const container=create('div');
  const chronology=create('p','muted fine'),note=create('p'),sources=create('div','lake-history-links');
  const format=new Intl.NumberFormat(language,{maximumFractionDigits:1});
  chronology.textContent=study.kind==='fault'?t(copy.current):t(copy.date)+' · '+format.format(study.older)+'–'+format.format(study.younger)+' Ma';
  note.textContent=t(study.note);
  const links=study.plate?[...study.sources,[t(copy.rotation),upliftSource.source.rotations]]:study.sources;
  for(const [name,href] of links){
   const a=create('a');
   Object.assign(a,{href,textContent:name,target:'_blank',rel:'noopener'});
   sources.append(a);
  }
  container.append(chronology,note);
  if(onFocus){
   const button=create('button');
   button.type='button';
   button.textContent=t(copy.focus);
   button.addEventListener('click',()=>focusStudy(study));
   container.append(button);
  }
  container.append(sources);
  return container;
 }

 function refresh(){
  const active=toggle.checked?upliftStudies.filter(study=>age>=study.younger&&age<=study.older):[];
  if(picked&&!active.includes(picked)){
   picked=undefined;
   details.replaceChildren();
   popup?.close('uplift');
  }
  const key=[language,toggle.checked,...active.map(study=>study.id)].join(':');
  if(key===activeKey)return;
  activeKey=key;
  select.replaceChildren(new Option(t(copy.inspect),''),...active.map(study=>new Option(t(study.title),study.id)));
  select.value=picked?.id??'';
  selectLabel.hidden=!active.length;
  empty.hidden=!toggle.checked||Boolean(active.length);
 }
 function setLanguage(lang){
  language=lang;
  heading.textContent=t(copy.title);toggleText.textContent=t(copy.show);
  notes.textContent=t(copy.notes);sideNote.textContent=t(copy.sides);empty.textContent=t(copy.empty);selectHeading.textContent=t(copy.inspect);
  for(const [kind,text] of items)text.textContent=t(copy[kind]);
  refresh();
  if(picked){
   details.replaceChildren(content(picked));
   if(popup?.isOpen('uplift'))popup.update('uplift',t(picked.title),content(picked));
  }
 }

 function open(study,at,from){
  picked=study;
  section.open=true;
  select.value=study.id;
  details.replaceChildren(content(study));
  popup?.present('uplift',t(study.title),content(study),{at,from});
  requestDraw?.();
 }

 let cacheKey,cache=[];
 function paths(camera,age,mode){
  const key=[camera.width,camera.height,camera.longitude,camera.latitude,camera.zoom,camera.projection,camera.reliefScale,age,mode].join(':');
  if(key!==cacheKey){
   cacheKey=key;cache=pathsFor(camera,age,mode);
  }
  return cache;
 }
 toggle.addEventListener('change',()=>{refresh();requestDraw?.();});
 select.addEventListener('change',()=>{
  const study=upliftStudies.find(study=>study.id===select.value);
  if(study)open(study,undefined,select);
  else{picked=undefined;details.replaceChildren();popup?.close('uplift');requestDraw?.();}
 });
 setLanguage(language);
 let hitContext;
 return {
  setLanguage,
  paint(ctx,camera,scene){
   age=scene.age;mode=scene.mode??mode;lastCamera=camera;
   refresh();
   if(toggle.checked)draw(ctx,paths(camera,age,mode),picked,language);
  },
  activate(point,camera,scene={}){
   if(!toggle.checked)return false;
   hitContext??=create('canvas').getContext('2d');
   hitContext.lineWidth=10;
   hitContext.lineJoin='round';
   for(const {study,path,filled} of paths(camera,scene.age??age,scene.mode??mode).toReversed()){
    if(hitContext.isPointInStroke(path,point.x,point.y)||filled&&hitContext.isPointInPath(path,point.x,point.y,'evenodd')){
     open(study,point);
     return true;
    }
   }
   return false;
  },
  snapshot(){
   const selected=picked,locale=language;
   if(!toggle.checked)return ()=>{};
   return (ctx,camera,{age,mode='paleo'})=>draw(ctx,paths(camera,age,mode),selected,locale);
  },
 };
}
