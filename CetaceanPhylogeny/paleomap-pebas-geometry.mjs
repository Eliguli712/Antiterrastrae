import {modernAmazonRivers} from './data/paleomap/amazon-rivers-ne10m.mjs';

const wetland=['Wesselingh & Hoorn (2011) · Miocene megawetland stages','https://doi.org/10.1002/9781444306408.ch8'];
const sediments=['Jaramillo et al. (2017) · Saltarín and 105-AM cores, Figs. 1–3','https://doi.org/10.1126/sciadv.1601693'];
const molluscs=['Vonhof et al. (2003) · mollusc isotope transect and Fig. 1','https://doi.org/10.1130/B25058.1'];
const pebas=['Carrillo-Briceño et al. (2021) · Pebas Formation field and fossil record','https://doi.org/10.1186/s13358-021-00239-7'];
const acre=['Latrubesse et al. (2010) · Late Miocene Amazonian floodplains','https://doi.org/10.1016/j.earscirev.2010.02.005'];
const fan=['Figueiredo et al. (2009) · Amazon Fan provenance','https://doi.org/10.1130/G25567A.1'];
const naturalEarth=['Natural Earth · 1:10m rivers and lake centerlines, public domain','https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/'];

const phases={
 early:[24,16],
 pebas:[16,11.3],
 acre:[11.3,7],
 integrated:[7,.0001],
 modern:[0,0],
};

function feature(id,stage,kind,certainty,type,coordinates,title,note,sources,ageWindow=phases[stage]){
 const [older,younger]=ageWindow;
 return {type:'Feature',geometry:{type,coordinates},properties:{id,stage,kind,certainty,older,younger,title,note,sources}};
}
function basin(id,stage,ring,title,note,sources){
 return feature(id,stage,'basin','inferred','Polygon',[[...ring,ring[0]]],title,note,sources);
}
function network(id,stage,lines,title,note,sources){
 return feature(id,stage,'channel','inferred','MultiLineString',lines,title,note,sources);
}
const schematic=[
 'Illustrative connectivity among sedimentary basins. Channel locations, branching and bank positions are schematic. The lines use the modern geographic frame as a reference.',
 '按沉积盆地之间的可能连通关系绘制。河道走向、分汊和河岸位置均为推测，以现代经纬度为参照。',
 'Schematische Verbindungen zwischen Sedimentbecken. Verläufe, Verzweigungen und Ufer sind hypothetisch und in heutigen Koordinaten verortet.',
 'Σχηματικές συνδέσεις μεταξύ ιζηματογενών λεκανών. Οι διαδρομές, οι διακλαδώσεις και οι όχθες είναι υποθετικές και χρησιμοποιούν σύγχρονες συντεταγμένες.',
];
const coreEvidence=[
 'The 105-AM borehole records short local marine influence in western Amazonia during this interval. The station is measured. The spatial extent of the incursion is not established by this point alone.',
 '巴西亚马孙—索利蒙伊斯盆地 105-AM 钻孔记录了这一时段的短暂局地海水影响。点位来自原始研究，海侵范围须结合其他资料判断。',
 'Der Kern 105-AM belegt einen kurzen lokalen Meereseinfluss im westlichen Amazonasgebiet. Der Bohrpunkt ist dokumentiert. Die Ausdehnung der Überflutung erfordert weitere Belege.',
 'Ο πυρήνας 105-AM τεκμηριώνει σύντομη τοπική θαλάσσια επίδραση στη δυτική Αμαζονία. Η θέση γεώτρησης είναι καταγεγραμμένη. Η έκταση απαιτεί πρόσθετα δεδομένα.',
];
const features=[
 basin('pebas-foreland-basins','early',[[-77,2],[-74.3,3.8],[-70.3,2.6],[-67.8,-.9],[-67.6,-5.5],[-70,-9.8],[-73.6,-11.3],[-76,-6.8],[-77.4,-2]],
  ['Early foreland lakes and wetlands','早中新世前陆湖泊与湿地','Frühe Vorlandseen und Feuchtgebiete','Πρώιμες λίμνες και υγρότοποι προχώρας'],
  ['Approximate envelope for alternating lacustrine and fluvial deposits in the sub-Andean foreland and Solimões Basin. The outline generalizes uneven evidence over a multi-million-year interval.',
   '依据安第斯前陆区和索利蒙伊斯盆地的湖相与河相交替沉积绘制大致范围。边界概括了数百万年间分布不均的证据。',
   'Ungefähre Hülle für wechselnde See- und Flussablagerungen im Vorland und im Solimões-Becken.',
   'Κατά προσέγγιση περίγραμμα λιμναίων και ποτάμιων αποθέσεων στην προχώρα και στη λεκάνη Σολιμόες。'],[wetland,sediments]),
 network('pebas-early-network','early',[
  [[-75.9,-9.1],[-74.2,-7],[-73.8,-4.9],[-71.7,-3.2],[-70.5,-1.4],[-70.1,1.9]],
  [[-76.7,-.3],[-75.2,-1.4],[-73.8,-2.6],[-71.7,-3.2]],
  [[-67.9,-4.6],[-69.8,-3.7],[-71.7,-3.2]],
 ],['Early freshwater connections','早期淡水连通走廊','Frühe Süßwasserverbindungen','Πρώιμες συνδέσεις γλυκού νερού'],schematic,[wetland,molluscs]),
 basin('pebas-maximum-wetland','pebas',[[-76.6,2.8],[-73.1,5.1],[-70,3],[-66.5,1.9],[-63.4,-2.3],[-64.5,-6.2],[-66.1,-9.2],[-68.9,-13],[-72.1,-13.9],[-74.5,-9],[-76.5,-4.1]],
  ['Pebas lake–wetland complex','佩巴斯湖泊—湿地复合体','Pebas-See- und Feuchtgebietskomplex','Σύμπλεγμα λιμνών και υγροτόπων Πέμπας'],
  ['Regional scenario for the middle Miocene mosaic of lakes, swamps and low-gradient channels. Fossils, sediment and isotopes constrain conditions at sampled sites. The outer outline is an inferred wetland envelope.',
   '中新世中期的湖泊、沼泽与低坡度河道组成湿地镶嵌体。化石、沉积与同位素约束了采样点的环境。外缘表示推测的湿地范围。',
   'Regionales Szenario für ein Mosaik aus Seen, Sümpfen und flachen Gerinnen. Die Außengrenze ist eine abgeleitete Feuchtgebietshülle.',
   'Περιφερειακό σενάριο λιμνών, ελών και καναλιών μικρής κλίσης. Το εξωτερικό περίγραμμα είναι εκτιμώμενο.'],[wetland,molluscs,pebas]),
 network('pebas-labyrinth','pebas',[
  [[-73.2,-11.7],[-72.1,-9.3],[-73.3,-7.1],[-72.2,-4.6],[-70,-3.4],[-70.4,-.5],[-70.2,2.2]],
  [[-76.2,-2.3],[-74.8,-3.6],[-72.2,-4.6],[-70.8,-6.1],[-69,-6.8],[-66.9,-6.2]],
  [[-75.1,1.7],[-73.6,.4],[-72.3,-.9],[-70.4,-.5],[-67.6,-1.2],[-65.1,-3.2]],
  [[-68.7,-11.5],[-69.2,-9.4],[-70.6,-8.1],[-69,-6.8],[-68.8,-4.2],[-70,-3.4]],
  [[-73.6,.4],[-73.5,-2],[-72.2,-4.6]], [[-70.8,-6.1],[-70.6,-8.1]],
  [[-68.8,-4.2],[-67.1,-3.7],[-67.6,-1.2]], [[-71.6,2.7],[-70.2,2.2],[-69.3,4.1]],
 ],['Pebas freshwater channel labyrinth','佩巴斯淡水河道迷宫','Gewässernetz der Pebas-Feuchtgebiete','Δίκτυο καναλιών γλυκού νερού του Πέμπας'],schematic,[wetland,molluscs,pebas]),
 feature('pebas-105am-early','early','anchor','evidence','Point',[-69.93,-4.25],
  ['105-AM · early marine interlude','105-AM · 早期海水影响','105-AM · früher Meereseinfluss','105-AM · πρώιμη θαλάσσια επίδραση'],
  coreEvidence,[sediments],[18,17.8]),
 feature('pebas-105am-middle','pebas','anchor','evidence','Point',[-69.93,-4.25],
  ['105-AM · middle Miocene marine interlude','105-AM · 中中新世短期海水影响','105-AM · mittel-miozäner Meereseinfluss','105-AM · μέση μειοκαινική θαλάσσια επίδραση'],
  coreEvidence,[sediments],[14.1,13.7]),
 feature('pebas-saltarin','pebas','anchor','evidence','Point',[-70.495,4.612],
  ['Saltarín core in the Llanos Basin','利亚诺斯盆地 Saltarín 钻孔','Saltarín-Kern im Llanos-Becken','Πυρήνας Saltarín στη λεκάνη Λιάνος'],
  ['The Colombian core records the longer middle Miocene marine interval. Correlation with the much shorter 105-AM interval does not locate a continuous seaway.',
   '哥伦比亚钻孔记录了更长的中新世中期海水影响时段。与 105-AM 钻孔的短时段对比，可检验海侵假说；连续水道位置仍待更多证据。',
   'Der kolumbianische Kern zeigt das längere mittelmiozäne marine Intervall. Die Korrelation zeigt keinen durchgehenden Wasserweg.',
   'Ο κολομβιανός πυρήνας καταγράφει το μεγαλύτερο θαλάσσιο διάστημα. Η συσχέτιση δεν καθορίζει συνεχές πέρασμα.'],[sediments],[16.1,12.4]),
 basin('pebas-acre-floodplains','acre',[[-76.2,-1],[-72.2,1],[-69.2,-.2],[-65,-2.6],[-61.8,-5],[-63.2,-8.8],[-66.5,-11.3],[-69,-14.2],[-73,-12],[-75.2,-6]],
  ['Acre phase floodplains and tidal wetlands','阿克里阶段河漫滩与潮汐湿地','Auen und Gezeitenfeuchtgebiete der Acre-Phase','Πλημμυρικές πεδιάδες και παλιρροϊκοί υγρότοποι Άκρε'],
  ['Generalized late Miocene floodplain and wetland envelope. Sedimentary and fossil records indicate a reorganized drainage system with regional differences and possible tidal influence.',
   '晚中新世河漫滩与湿地概略范围。沉积与化石记录显示水系重组，各地环境不同，局部可能受潮汐影响。',
   'Generalisierte spätmiozäne Auen und Feuchtgebiete mit regional unterschiedlicher Entwässerung und möglichem Gezeiteneinfluss.',
   'Γενικευμένο περίγραμμα πεδιάδων και υγροτόπων του ύστερου Μειοκαίνου. Η αποστράγγιση διέφερε ανά περιοχή.'],[wetland,acre]),
 network('pebas-acre-drainage','acre',[
  [[-74.5,-8.9],[-73,-6.7],[-71.5,-4.5],[-68.6,-3.2],[-65.3,-2.6],[-62.8,-2.8],[-59.5,-2.7],[-56,-1.9],[-51.6,-.6]],
  [[-68.5,-12.8],[-66.5,-10.1],[-64.6,-7.5],[-62.8,-2.8]],
  [[-75,-1.8],[-72.7,-2.8],[-71.5,-4.5]],
 ],['Acre phase and inferred eastward connection','阿克里阶段与推测的东向连通','Acre-Phase und mögliche Ostverbindung','Φάση Άκρε και πιθανή ανατολική σύνδεση'],schematic,[wetland,acre,fan]),
 network('pebas-later-network','integrated',[
  [[-75,-5.2],[-72.3,-4.4],[-68.9,-3.6],[-65,-2.9],[-61.2,-3.1],[-57.5,-2.4],[-54.3,-1.7],[-51.3,-.6]],
  [[-67.5,-11.7],[-65.2,-9.1],[-62.7,-6.4],[-60,-3.1]],
  [[-70.2,1.1],[-67.2,-1.4],[-64.4,-2.2],[-61.2,-3.1]],
 ],['Later transcontinental drainage corridor','后期横贯大陆的排水走廊','Späterer transkontinentaler Entwässerungskorridor','Μεταγενέστερος διηπειρωτικός διάδρομος απορροής'],schematic,[fan,acre]),
];

for(const [name,zh,lines] of modernAmazonRivers){
 features.push(feature('amazon-modern-'+name.toLowerCase(),'modern','channel','evidence','MultiLineString',lines,
  [name,zh,name,name],
  ['Modern mapped centerline from Natural Earth. This is the present-day river network.',
   'Natural Earth 测绘资料的现代河流中心线，可作为现今水系参照。',
   'Kartierte heutige Flussmittellinie aus Natural Earth.',
   'Σύγχρονη χαρτογραφημένη κεντρική γραμμή από το Natural Earth.'],[naturalEarth]));
}

export const pebasGeometry={type:'FeatureCollection',features};
