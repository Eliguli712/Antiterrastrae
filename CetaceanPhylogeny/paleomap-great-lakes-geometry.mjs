import {greatLakesEvents} from './paleomap-great-lakes.mjs';
import {modernGreatLakeRings, modernGreatLakeChannels} from './paleomap-modern-great-lakes.mjs';

const chronological = new Map(greatLakesEvents.map(event => [event.id, event]));
const modernSources = [
  ['Natural Earth 1:10m · public-domain lake polygons', 'https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/'],
  ['NOAA and Canadian Hydrographic Service · lake bathymetry', 'https://www.ncei.noaa.gov/products/great-lakes-bathymetry'],
];
const networkSources = [
  ['Natural Earth 1:10m · public-domain river lines','https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/'],
  ['USGS · Great Lakes connecting channels','https://www.usgs.gov/centers/upper-midwest-water-science-center/science/connecting-channels'],
  ['NOAA · modern drainage network','https://ecowatch.noaa.gov/regions/great-lakes'],
];
const lakeLinework = [
  'Natural Earth supplies the geographic outline at 1:10 million scale. NOAA and the Canadian Hydrographic Service publish separate bathymetric measurements.',
  '湖岸轮廓来自 Natural Earth 的 1:1000 万比例尺数据。NOAA 与加拿大水文测绘部门另提供实测水深资料。',
  'Natural Earth liefert den geografischen Umriss im Maßstab 1:10 Millionen. NOAA und der Canadian Hydrographic Service veröffentlichen separate Tiefenmessungen.',
  'Το Natural Earth παρέχει το γεωγραφικό περίγραμμα σε κλίμακα 1:10 εκατομμυρίων. Η NOAA και η καναδική υδρογραφική υπηρεσία δημοσιεύουν χωριστές μετρήσεις βάθους.',
];
const routeLinework = [
  'The geometry is a generalized Natural Earth segment. The linked USGS and NOAA sources document the continuous modern connection.',
  '线条采用 Natural Earth 概化河段。USGS 和 NOAA 资料说明现代水道的完整连通关系。',
  'Die Geometrie stammt aus einem generalisierten Abschnitt von Natural Earth. USGS und NOAA dokumentieren die durchgehende heutige Verbindung.',
  'Η γεωμετρία προέρχεται από γενικευμένο τμήμα του Natural Earth. Οι πηγές USGS και NOAA τεκμηριώνουν τη συνεχή σύγχρονη σύνδεση.',
];
const schematic = [
  'The outline is generalized from the areas and outlets described in the linked studies. The displayed interval brackets the map phase approximately.',
  '示意范围依据原研究中的湖域与出水口位置概化，显示的时间范围是该阶段的大致窗口。',
  'Der Umriss ist aus den beschriebenen Becken und Abflüssen generalisiert. Das angezeigte Intervall gibt die Kartierungsphase ungefähr wieder.',
  'Το περίγραμμα γενικεύει τις λεκάνες και τις εκροές των πηγών. Το εμφανιζόμενο διάστημα ορίζει κατά προσέγγιση τη χαρτογραφημένη φάση.',
];
const schematicRoute = [
  'The line links the documented outlet and receiving drainage as a generalized route.',
  '线条以示意路径连结文献记录的出水口与下游水系。',
  'Die Linie verbindet den belegten Abfluss mit dem nachgelagerten Gewässer in generalisierter Form.',
  'Η γραμμή συνδέει την τεκμηριωμένη εκροή με το κατάντη δίκτυο σε γενικευμένη μορφή.',
];

function feature(id, age, older, younger, title, kind, certainty, geometry, sources, note = []) {
  const stage = age === 0 ? 'modern' : 'historical';
  return {type:'Feature', properties:{id,age,older,younger,title,kind,certainty,sources,note,stage}, geometry};
}

function historical(id, eventId, older, younger, geometry, title) {
  const event = chronological.get('great-lakes-' + eventId);
  const kind = geometry.type === 'Point' ? 'anchor' :
    geometry.type === 'LineString' || geometry.type === 'MultiLineString' ? 'outlet' : 'basin';
  const suffix = kind === 'outlet' ? schematicRoute : schematic;
  const note = kind === 'anchor' ? event.summary : event.summary.map((entry, i) => entry + ' ' + suffix[i]);
  const referenceAge = event.age >= younger && event.age <= older ? event.age : (older + younger) / 2;
  return feature('great-lakes-shape-' + id, referenceAge, older, younger, title ?? event.title,
    kind, kind === 'anchor' ? 'evidence' : 'inferred', geometry, event.sources, note);
}

const polygon = (...coordinates) => ({type:'Polygon', coordinates:coordinates.map(ring => [...ring,ring[0]])});
const line = coordinates => ({type:'LineString',coordinates});
const multiLine = (...coordinates) => ({type:'MultiLineString',coordinates});
const place = coordinates => ({type:'Point',coordinates});

// Generalized geographic footprints based on the stage maps and basin/outlet
// descriptions attached to each row. WGS84 positions use the modern frame.
// The age windows set visualization coverage around source reference ages.
const maumee = polygon([
  [-85.12,41.08],[-84.78,41.09],[-84.43,41.19],[-83.99,41.23],[-83.55,41.32],[-83.05,41.39],
  [-82.64,41.54],[-82.53,41.68],[-82.85,41.80],[-83.14,41.96],[-83.33,41.99],[-83.49,41.86],
  [-83.79,41.81],[-84.17,41.63],[-84.45,41.52],[-84.69,41.37],[-84.94,41.25],
]);
const whittlesey = polygon([
  [-84.08,41.48],[-83.86,41.31],[-83.42,41.31],[-82.95,41.37],[-82.43,41.48],[-81.92,41.48],
  [-81.48,41.58],[-80.96,41.82],[-80.40,42.02],[-79.74,42.27],[-79.15,42.58],[-78.90,42.80],
  [-79.35,43.01],[-80.00,42.96],[-80.57,42.79],[-81.22,42.68],[-81.80,42.68],[-82.22,42.71],
  [-82.51,42.93],[-82.86,43.03],[-83.14,42.84],[-83.30,42.56],[-83.49,42.20],[-83.87,41.87],
]);
const warren = polygon([
  [-83.79,41.56],[-83.57,41.43],[-83.13,41.48],[-82.54,41.51],[-82.12,41.53],[-81.66,41.62],
  [-81.13,41.79],[-80.71,41.93],[-80.16,42.14],[-79.61,42.36],[-79.12,42.70],[-79.10,42.87],
  [-79.57,42.95],[-80.12,42.79],[-80.52,42.76],[-80.77,42.65],[-81.33,42.63],[-81.98,42.50],
  [-82.35,42.51],[-82.70,42.64],[-83.00,42.59],[-83.21,42.30],[-83.35,42.01],[-83.65,41.77],
]);
const iroquois = polygon([
  [-79.92,43.25],[-79.69,43.06],[-79.22,43.10],[-78.83,43.16],[-78.16,43.17],[-77.61,43.15],
  [-76.93,43.23],[-76.51,43.25],[-76.15,43.36],[-75.63,43.21],[-75.48,43.32],[-75.66,43.53],
  [-76.02,43.82],[-76.16,44.15],[-76.54,44.37],[-77.10,44.25],[-77.68,44.09],[-78.12,44.06],
  [-78.52,44.00],[-79.02,43.89],[-79.44,43.76],[-79.71,43.53],[-79.84,43.42],
]);
const earlyOntario = polygon([
  [-79.58,43.38],[-79.31,43.25],[-78.85,43.26],[-78.10,43.28],[-77.52,43.31],[-77.03,43.32],
  [-76.68,43.56],[-76.80,43.79],[-77.24,43.87],[-77.72,43.84],[-78.29,43.74],[-78.84,43.68],
  [-79.21,43.61],[-79.51,43.49],
]);
const kirkfield = polygon([
  [-87.82,41.88],[-87.08,41.79],[-86.64,41.91],[-86.34,42.44],[-86.08,43.15],[-86.10,43.78],
  [-85.87,44.36],[-85.43,44.89],[-85.05,45.18],[-84.73,45.11],[-84.29,44.69],[-83.76,44.24],
  [-83.32,43.77],[-82.87,43.70],[-82.49,43.19],[-82.13,43.32],[-81.75,43.64],[-81.52,44.27],
  [-81.16,44.60],[-80.62,44.48],[-80.16,44.47],[-79.86,44.31],[-79.46,44.39],[-79.27,44.74],
  [-79.59,45.04],[-79.77,45.52],[-80.28,45.87],[-81.04,46.04],[-81.87,46.04],[-82.71,46.15],
  [-83.51,46.22],[-84.32,46.24],[-85.10,46.17],[-85.75,45.95],[-86.51,45.72],[-87.09,45.39],
  [-87.46,44.86],[-87.81,44.51],[-87.76,43.94],[-87.81,43.36],[-87.87,42.58],
]);
const algonquin = polygon([
  [-87.92,41.79],[-87.24,41.72],[-86.65,41.85],[-86.37,42.32],[-85.94,42.95],[-85.75,43.59],
  [-85.64,44.35],[-85.25,44.79],[-84.78,44.67],[-84.26,44.33],[-83.95,43.74],[-83.58,43.43],
  [-82.98,43.56],[-82.56,43.02],[-82.26,43.11],[-81.93,43.38],[-81.49,43.65],[-81.20,44.03],
  [-80.63,44.40],[-80.30,44.30],[-79.90,44.10],[-79.28,44.28],[-78.87,44.57],[-79.08,44.91],
  [-79.01,45.22],[-79.14,45.76],[-79.48,46.12],[-80.20,46.49],[-80.96,46.58],[-81.74,46.60],
  [-82.50,46.65],[-83.44,46.76],[-84.02,46.90],[-84.44,46.98],[-85.12,46.96],[-85.58,46.84],
  [-86.11,46.55],[-86.47,46.24],[-86.35,45.86],[-86.80,45.58],[-87.12,45.24],[-87.57,44.86],
  [-88.01,44.52],[-87.96,44.06],[-87.84,43.53],[-87.96,43.01],[-87.98,42.53],
]);
const postAlgonquin = polygon([
  [-87.62,41.90],[-86.94,41.91],[-86.53,42.32],[-86.13,43.04],[-86.11,43.68],[-86.16,44.33],
  [-85.73,44.96],[-85.05,45.21],[-84.62,45.18],[-84.17,44.69],[-83.66,44.12],[-83.22,43.73],
  [-82.84,43.79],[-82.49,43.17],[-82.17,43.31],[-81.77,43.68],[-81.57,44.20],[-81.13,44.58],
  [-80.61,44.60],[-80.13,44.66],[-79.70,44.94],[-79.77,45.38],[-79.47,45.98],[-79.53,46.40],
  [-80.35,46.26],[-81.18,46.38],[-82.13,46.30],[-82.94,46.25],[-83.75,46.30],[-84.48,46.24],
  [-85.12,46.19],[-85.77,45.98],[-86.73,45.79],[-87.22,45.24],[-87.62,44.55],[-87.74,44.01],
  [-87.78,43.36],[-87.84,42.77],
]);
const duluth = polygon([
  [-92.31,46.69],[-92.14,46.52],[-91.50,46.64],[-90.88,46.70],[-90.28,46.75],
  [-89.42,46.82],[-89.09,47.11],[-89.61,47.38],[-90.21,47.80],[-90.92,47.82],
  [-91.41,47.52],[-91.87,47.23],[-92.16,46.96],
]);
const minong = polygon([
  [-92.16,46.75],[-91.70,46.70],[-91.02,46.68],[-90.41,46.71],[-89.83,46.78],[-89.32,46.85],
  [-88.66,46.93],[-88.12,46.91],[-87.52,46.56],[-86.87,46.57],[-86.15,46.68],[-85.37,46.61],
  [-84.47,46.48],[-84.14,46.66],[-84.55,47.02],[-85.02,47.67],[-85.19,48.10],[-86.37,48.81],
  [-87.53,49.01],[-88.44,49.08],[-89.16,48.70],[-89.55,48.28],[-90.23,48.20],[-91.04,47.71],
  [-91.63,47.27],[-91.98,46.89],
]);
const stanley = polygon([
  [-83.74,44.47],[-83.51,44.07],[-82.97,43.96],[-82.57,44.19],[-82.33,44.62],[-82.04,45.06],
  [-82.25,45.40],[-82.73,45.54],[-83.21,45.38],[-83.52,45.01],
]);
const hough = polygon([
  [-81.09,44.78],[-80.73,44.83],[-80.46,45.07],[-80.37,45.42],[-80.71,45.61],[-81.05,45.39],
  [-81.21,45.08],
]);
const nipissing = polygon([
  [-87.89,41.78],[-87.23,41.77],[-86.66,41.89],[-86.44,42.33],[-86.11,42.99],[-86.09,43.56],
  [-86.21,44.13],[-86.03,44.73],[-85.71,45.13],[-85.12,45.81],[-84.73,45.80],[-84.18,45.52],
  [-83.73,44.91],[-83.43,44.24],[-83.03,43.72],[-82.62,43.67],[-82.40,42.98],[-82.11,43.13],
  [-81.73,43.53],[-81.56,44.16],[-81.24,44.54],[-80.56,44.45],[-80.08,44.58],[-79.72,44.77],
  [-79.82,45.10],[-80.03,45.68],[-80.62,46.03],[-81.27,46.14],[-82.03,46.18],[-82.85,46.16],
  [-83.53,46.15],[-84.21,46.16],[-84.89,46.13],[-85.37,46.11],[-86.12,45.96],[-86.74,45.94],
  [-87.15,45.45],[-87.49,44.89],[-87.95,44.58],[-87.84,43.94],[-87.86,43.30],[-87.96,42.61],
]);

const lakeNames = {
  Superior:['Lake Superior','苏必利尔湖','Oberer See','Άνω Λίμνη'],
  Michigan:['Lake Michigan','密歇根湖','Michigansee','Λίμνη Μίσιγκαν'],
  Huron:['Lake Huron','休伦湖','Huronsee','Λίμνη Χιούρον'],
  Erie:['Lake Erie','伊利湖','Eriesee','Λίμνη Έρι'],
  Ontario:['Lake Ontario','安大略湖','Ontariosee','Λίμνη Οντάριο'],
};
const surveyedChannelNames = {
  'St. Lawrence':['Upper St. Lawrence River','圣劳伦斯河上游','Oberer Sankt-Lorenz-Strom','Άνω ποταμός Αγίου Λαυρεντίου'],
  Niagara:['Niagara River','尼亚加拉河','Niagarafluss','Ποταμός Νιαγάρας'],
  'St. Clair':['St. Clair River','圣克莱尔河','St. Clair River','Ποταμός Σεντ Κλερ'],
};

export const greatLakesGeometry = {type:'FeatureCollection', features:[
  historical('precursors','first-precursors',.0188,.0174,place([-83.4,41.7])),
  historical('maumee','whittlesey',.0174,.0160,maumee,
    ['Lake Maumee · western Erie basin','莫米湖 · 伊利湖盆西部','Maumee-See · westliches Eriebecken','Λίμνη Maumee · δυτική λεκάνη Έρι']),
  historical('maumee-outlet','whittlesey',.0174,.0160,line([[-85.08,41.09],[-85.19,41.02],[-85.35,41.05],[-85.59,40.94],[-85.70,40.79]]),
    ['Fort Wayne outlet toward the Wabash','韦恩堡至沃巴什河出水口','Fort-Wayne-Abfluss zum Wabash','Εκροή Fort Wayne προς τον Wabash']),
  historical('whittlesey','whittlesey',.016,.0154,whittlesey,
    ['Lake Whittlesey','惠特尔西湖','Whittlesey-See','Λίμνη Whittlesey']),
  historical('warren','whittlesey',.0154,.0134,warren,
    ['Lake Warren · retreat-stage basin','沃伦湖 · 冰退阶段湖盆','Warren-See · Becken der Rückzugsphase','Λίμνη Warren · λεκάνη φάσης υποχώρησης']),
  historical('kirkfield-basin','kirkfield',.0134,.0129,kirkfield,
    ['Early Algonquin · Kirkfield phase','早期阿尔冈昆湖 · 柯克菲尔德阶段','Früher Algonquin-See · Kirkfield-Phase','Πρώιμη λίμνη Algonquin · φάση Kirkfield']),
  historical('kirkfield','kirkfield',.0134,.0126,line([[-80.26,44.48],[-79.78,44.44],[-79.21,44.60],[-78.97,44.57],[-78.74,44.51],[-78.45,44.31],[-77.98,44.30],[-77.60,44.11]])),
  historical('iroquois','iroquois',.0140,.0130,iroquois),
  historical('iroquois-outlet','iroquois',.0140,.0130,line([[-76.13,43.36],[-75.70,43.24],[-75.45,43.22],[-75.08,43.04],[-74.52,42.99],[-73.87,42.80]]),
    ['Iroquois outlet · Rome and the Mohawk Valley','易洛魁湖出水口 · 罗马与莫霍克河谷','Iroquois-Abfluss · Rome und das Mohawktal','Εκροή Iroquois · Rome και κοιλάδα Mohawk']),
  historical('early-ontario','early-ontario',.0128,.0125,earlyOntario),
  historical('ontario-barrier','early-ontario',.0128,.0125,place([-79.63,43.34]),
    ['Grimsby–Oakville submerged barrier beach','格里姆斯比—奥克维尔水下障壁海滩','Überfluteter Grimsby–Oakville-Strandwall','Βυθισμένος παράκτιος φραγμός Grimsby–Oakville']),
  historical('main-algonquin','main-algonquin',.0129,.0124,algonquin),
  historical('post-algonquin','north-bay',.0124,.0115,postAlgonquin,
    ['Post-Algonquin retreat waters','后阿尔冈昆期退水湖域','Gewässer nach der Algonquin-Hauptphase','Ύδατα μετά την κύρια φάση Algonquin']),
  historical('north-bay-outlet','north-bay',.0124,.0089,line([[-80.50,45.88],[-80.01,46.10],[-79.48,46.32],[-79.45,46.29],[-79.21,46.32],[-78.75,46.31],[-78.58,46.17],[-78.03,46.11],[-77.54,46.08],[-76.74,45.77]])),
  historical('duluth','superior-drawdown',.0128,.0106,duluth,
    ['Lake Duluth · western Superior basin','德卢斯湖 · 苏必利尔湖盆西部','Duluth-See · westliches Becken des Oberen Sees','Λίμνη Duluth · δυτική λεκάνη της Άνω Λίμνης']),
  historical('minong','superior-drawdown',.0106,.0093,minong,
    ['Lake Minong · reduced Superior stage','米农湖 · 苏必利尔湖盆退水阶段','Minong-See · abgesenkte Phase des Oberen Sees','Λίμνη Minong · χαμηλότερη φάση της Άνω Λίμνης']),
  historical('stanley','stanley-hough',.0095,.0084,stanley,
    ['Lake Stanley · Huron basin','斯坦利湖 · 休伦湖盆','Stanley-See · Huronbecken','Λίμνη Stanley · λεκάνη Χιούρον']),
  historical('hough','stanley-hough',.0095,.0084,hough,
    ['Lake Hough · Georgian Bay basin','霍夫湖 · 乔治亚湾盆地','Hough-See · Becken der Georgian Bay','Λίμνη Hough · λεκάνη του Γεωργιανού Κόλπου']),
  historical('nipissing','nipissing',.0064,.0041,nipissing,
    ['Nipissing upper-lake waters','尼皮辛期上游湖域','Obere Seen der Nipissing-Phase','Άνω λίμνες της φάσης Nipissing']),
  historical('nipissing-southern-outlets','nipissing',.00576,.0045,multiLine(
    [[-87.64,41.91],[-87.75,41.81],[-87.89,41.77],[-88.08,41.66],[-88.24,41.56]],
    [[-82.42,43.00],[-82.48,42.87],[-82.51,42.72],[-82.71,42.55],[-82.88,42.38],[-83.08,42.31],[-83.17,42.10]],
  )),
  historical('alpena','alpena-peak',.00455,.00445,place([-83.41,44.96])),
  ...Object.entries(modernGreatLakeRings).map(([name, coordinates]) =>
    feature('great-lakes-modern-'+name.toLowerCase(),0,0,0,lakeNames[name],'basin','evidence',
      {type:'Polygon',coordinates},modernSources,lakeLinework)),
  ...Object.entries(surveyedChannelNames).map(([name, title]) =>
    feature('great-lakes-current-'+name.toLowerCase().replaceAll(/[^a-z]+/g,'-'),0,0,0,title,'channel','evidence',
      modernGreatLakeChannels[name],networkSources,routeLinework)),
  feature('great-lakes-current-sainte-marys',0,0,0,
    ['St. Marys River connection','圣玛丽斯河连接水道','St.-Marys-Verbindung','Σύνδεση του ποταμού Σεντ Μέρις'],
    'channel','inferred',line([[-84.68,46.48],[-84.53,46.49],[-84.34,46.50],[-84.16,46.43],[-84.18,46.31],[-84.06,46.20],[-83.91,46.06]]),
    networkSources.slice(1),schematicRoute),
  feature('great-lakes-current-detroit',0,0,0,
    ['Detroit River connection','底特律河连接水道','Detroit-River-Verbindung','Σύνδεση του ποταμού Ντιτρόιτ'],
    'channel','inferred',line([[-82.85,42.41],[-82.98,42.34],[-83.10,42.31],[-83.13,42.21],[-83.13,42.16],[-83.15,42.06]]),
    networkSources.slice(1),schematicRoute),
  feature('great-lakes-current-mackinac',0,0,0,
    ['Straits of Mackinac connection','麦基诺水道','Verbindung über die Mackinacstraße','Σύνδεση μέσω των Στενών Mackinac'],
    'channel','inferred',line([[-84.99,45.82],[-84.84,45.81],[-84.72,45.80],[-84.57,45.82]]),
    networkSources.slice(1),schematicRoute),
]};
