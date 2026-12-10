import {polytonicGreek} from './greek-polytonic.mjs';

const titles={
 blackSea:['Black Sea and Sea of Azov','黑海与亚速海','Schwarzes und Asowsches Meer','Εὔξεινος Πόντος καὶ Ἀζοφικὴ θάλασσα'],
 caspianSea:['Caspian Sea and Manych','里海与马内奇','Kaspisches Meer und Manytsch','Κασπία θάλασσα καὶ Μάνιτς'],
 aralSea:['Aral Sea and Central Asian rivers','咸海与中亚水系','Aralsee und zentralasiatische Flüsse','Ἀράλη καὶ ποταμοὶ τῆς Κεντρικῆς Ἀσίας'],
};

const fedorov=['Фёдоров (1978) · Плейстоцен Понто-Каспия','https://www.ginras.ru/library/pdf/310_1978_fedorov.pdf'];
const rubanov=['Рубанов и др. (1987) · Геология Аральского моря','https://search.rsl.ru/ru/record/01001371486'];
const sovietHydrology=['Kazhydromet · Soviet hydrological yearbooks (1936–1963)','https://www.kazhydromet.kz/en/gidrologiya/basseyny-aralskogo-morya-oz-issyk-kul-i-kaspiyskogo-morya-1936-1963-gg'];
const aralSatellite=['NASA Earth Observatory · World of Change: Shrinking Aral Sea','https://science.nasa.gov/earth/earth-observatory/shrinking-aral-sea/'];

export const eurasianSeaStudies=[
 {id:'nw-black-sea-shelf',layer:'blackSea',older:.018,younger:.0085,age:.0089,view:[30.85,45.55],zoom:14,
  title:['Ukraine · Northwestern Black Sea shelf','乌克兰 · 黑海西北陆架','Ukraine · nordwestlicher Schwarzmeerschelf','Οὐκρανία · βορειοδυτικὴ ὑφαλοκρηπὶς τοῦ Εὐξείνου Πόντου'],
  summary:[
   'Odesa researchers mapped submerged valley fills and coastal sediments from boreholes and cores. The early Holocene coastal deposits were traced near modern −25 to −35 m isobaths. Yanko-Hombach and colleagues inferred gradual flooding of the northwestern shelf. The publications use different horizons and radiocarbon conventions. The map marker locates the shelf study area.',
   '敖德萨研究团队依据钻孔与岩芯绘制了淹没河谷和沿岸沉积。早全新世沿岸沉积在现代约 −25 至 −35 米等深线附近得到追踪。扬科－洪巴赫团队提出西北陆架逐步淹没的解释。各论文采用的层位和放射性碳年代口径不同。地图点标示研究海域。',
   'Forschende aus Odesa kartierten anhand von Bohrungen und Kernen versunkene Täler und Küstensedimente des frühholozänen Schelfs. Die Sedimente liegen nahe heutigen Tiefenlinien von −25 bis −35 m. Yanko-Hombach et al. leiten eine schrittweise Überflutung ab. Die Arbeiten verwenden unterschiedliche Horizonte und Datierungskonventionen. Der Punkt markiert das Untersuchungsgebiet.',
   'Ἐρευνηταὶ τῆς Ὀδησσοῦ χαρτογράφησαν κατακλυσμένες κοιλάδες καὶ παράκτια ἱζήματα μὲ γεωτρήσεις καὶ πυρῆνες. Τὰ ἱζήματα τοῦ πρώιμου Ὁλοκαίνου ἐντοπίζονται κοντὰ στὶς σημερινὲς ἰσοβαθεῖς −25 ἕως −35 m. Ἡ ὁμάδα Yanko-Hombach πρότεινε σταδιακὴ κατάκλυση τοῦ βορειοδυτικοῦ ὑφαλοκρηπιδικοῦ χώρου. Τὸ σημεῖο δείχνει τὴν περιοχὴ μελέτης.'
  ],
  sources:[['Konikov, Likhodedova & Pedan (2007) · Dniester palaeoshorelines','https://doi.org/10.1016/j.quaint.2006.11.012'],
   ['Tyuleneva, Suchkov & Fedoronchuk (2014) · Odesa University','https://doi.org/10.1016/j.quaint.2013.07.041'],
   ['Yanko-Hombach et al. (2014) · shelf flooding','https://doi.org/10.1016/j.quaint.2013.07.027'],
   ['Ю. І. Іноземцев (NAS Ukraine) · Black Sea and Azov stratigraphy','https://gpimo.nas.gov.ua/en/node/1103']]},
 {id:'soviet-ponto-caspian',older:2.58,younger:.0117,age:.12,view:[35,44],zoom:8,
  title:['Soviet surveys · Ponto-Caspian stratigraphy','苏联调查 · 黑海—里海地层','Sowjetische Untersuchungen · pontokaspische Stratigraphie','Σοβιετικὲς ἔρευνες · στρωματογραφία Πόντου καὶ Κασπίας'],
  summary:[
   'Arkhangelsky and Strakhov synthesized the Soviet deep-water expeditions of 1928–1933. Fedorov correlated Pleistocene sediment and mollusc-bearing units across the Black Sea and Caspian basins. The original maps and correlations document the history of research. Modern calibrated ages are supplied by the dated field studies below.',
   '阿尔汉格尔斯基和斯特拉霍夫汇总了 1928–1933 年苏联深水调查。费奥多罗夫比较黑海与里海的更新世沉积和含软体动物地层。可阅读原始地图及地层对比。校准年代见后续测年研究。',
   'Arkhangelsky und Strakhov fassten die sowjetischen Tiefwasserexpeditionen 1928–1933 zusammen. Fedorov korrelierte pleistozäne Sedimente und molluskenführende Einheiten in beiden Becken. Datierte Feldstudien ergänzen die historischen Karten.',
   'Οἱ Arkhangelsky καὶ Strakhov συνέθεσαν τὶς σοβιετικὲς ἀποστολὲς βαθέων ὑδάτων τοῦ 1928–1933. Ὁ Fedorov συσχέτισε πλειστοκαινικὰ ἱζήματα καὶ στρώματα μαλακίων στὶς δύο λεκάνες. Οἱ μεταγενέστερες χρονολογήσεις συμπληρώνουν τοὺς ἱστορικοὺς χάρτες.'
  ],
  sources:[['Архангельский и Страхов (1938) · Геологическое строение и история развития Чёрного моря','https://www.ginras.ru/library/pdf/1939_arkhangelsky_strakhov_black_sea.pdf'],fedorov]},
 {id:'lower-volga-khvalynian',layer:'caspianSea',older:.017,younger:.0131,age:.016,view:[44.88,48.27],zoom:11,
  title:['Russia · Lower Volga and the Khvalynian transgression','俄罗斯 · 伏尔加河下游与赫瓦伦海侵','Russland · Untere Wolga und Chwalyn-Transgression','Ῥωσία · Κάτω Βόλγας καὶ Χβαλύνια ἐπίκλυση'],
  summary:[
   'Optical and infrared luminescence ages place the Lower Volga marine Chocolate Clays at roughly 17–13.1 ka. Separate dated terraces support stages near +35 and +22 m above present sea level around 16 and 14 calibrated ka BP. The maximum proposed +48–50 m highstand was not directly dated in that terrace study. The point marks the Lower Volga survey area.',
   '光释光与红外释光把伏尔加河下游的海相巧克力黏土定在约 17–13.1 千年前。阶地研究另记录了约 16 和 14 校准千年前、现今海平面以上约 +35 和 +22 米的阶段。该研究未直接测定约 +48–50 米最高阶段的年代。地图点标示伏尔加河下游研究区。',
   'Lumineszenzdatierungen setzen die marinen Schokoladentone der unteren Wolga auf etwa 17–13,1 ka. Datierte Terrassen stützen Stadien von etwa +35 und +22 m über dem Meeresspiegel bei ungefähr 16 und 14 kalibrierten ka BP. Der höchste postulierte Stand von +48 bis +50 m wurde in jener Studie nicht direkt datiert.',
   'Οἱ χρονολογήσεις φωταύγειας τοποθετοῦν τοὺς θαλάσσιους καστανοὺς ἀργίλους τοῦ Κάτω Βόλγα περὶ τὰ 17–13,1 ka. Χρονολογημένες ἀναβαθμίδες στηρίζουν στάθμες περίπου +35 καὶ +22 m στὰ 16 καὶ 14 βαθμονομημένα ka BP. Τὸ προτεινόμενο μέγιστο +48 ἕως +50 m δὲν χρονολογήθηκε ἀπευθείας.'
  ],
  sources:[['Kurbanov et al. (2021) · OSL and IRSL','https://doi.org/10.1111/bor.12478'],
   ['Arslanov et al. (2016) · dated Caspian terraces','https://doi.org/10.1016/j.quaint.2015.05.067'],
   ['Kurbanov et al. (2023) · Lower Volga chronology','https://doi.org/10.31857/S2587556623030081'],fedorov]},
 {id:'manych-overflow',layer:'caspianSea',older:.017,younger:.0145,age:.0145,view:[44.207778,45.598056],zoom:15,
  title:['Manych Depression · Caspian overflow','马内奇低地 · 里海外溢','Manytschniederung · Kaspischer Überlauf','Κοίλωμα Μάνιτς · Ὑπερχείλιση τῆς Κασπίας'],
  summary:[
   'Shell AMS radiocarbon dates compared with luminescence evidence place cessation of the last Caspian overflow through Manych near 14.5 calibrated ka BP. This constrains a sill and corridor event. The date does not define a simultaneous shoreline throughout either basin.',
   '贝壳 AMS 放射性碳和释光年代对比表明，里海最后一次经马内奇低地外溢约在 14.5 校准千年前结束。这个时点约束的是门槛和通道事件，两侧全盆岸线需分别重建。',
   'AMS-Radiokohlenstoffdaten an Schalen und Lumineszenzdaten datieren das Ende des letzten kaspischen Überlaufs durch die Manytschniederung auf etwa 14,5 kalibrierte ka BP. Dieses Datum kennzeichnet den Korridor.',
   'Χρονολογήσεις ραδιοάνθρακος AMS σὲ κελύφη καὶ χρονολογήσεις φωταύγειας τοποθετοῦν τὸ τέλος τῆς τελευταίας ὑπερχειλίσεως μέσω Μάνιτς περὶ τὰ 14,5 βαθμονομημένα ka BP. Ἡ χρονολόγηση ἀφορᾷ τὸ πέρασμα.'
  ],
  sources:[['Semikolennykh et al. · Manych AMS and OSL comparison','https://doi.org/10.1017/RDC.2024.135'],fedorov]},
 {id:'emba-delta-caspian',layer:'caspianSea',older:.012,younger:0,age:.006,view:[53.08,46.61],zoom:15,
  title:['Kazakhstan · Emba Delta, northeastern Caspian','哈萨克斯坦 · 里海东北部恩巴河三角洲','Kasachstan · Embadelta im nordöstlichen Kaspischen Meer','Καζακστάν · δέλτα τοῦ Ἔμπα στὴ βορειοανατολικὴ Κασπία'],
  summary:[
   'Six cores in the Emba Delta record changes in depositional environments and microfossil assemblages. The cores add an eastern-regional comparison to the Lower Volga and western coastal terraces. The point is a regional locator.',
   '恩巴河三角洲六支岩芯记录了沉积环境与微体化石组合变化，可与伏尔加河下游及里海西岸阶地记录对照。地图点标示研究区域。',
   'Sechs Bohrkerne im Embadelta erfassen Sedimentmilieus und Mikrofossilien. Sie ergänzen die westlichen Terrassen und die untere Wolga um einen Vergleich für den nordöstlichen Teil des Kaspischen Meeres.',
   'Ἓξ πυρῆνες τοῦ δέλτα Ἔμπα καταγράφουν μεταβολὲς στὰ ἱζηματογενῆ περιβάλλοντα καὶ στὰ μικροαπολιθώματα, προσφέροντας σύγκριση μὲ τὸν Κάτω Βόλγα καὶ τὶς δυτικὲς ἀναβαθμίδες.'
  ],
  sources:[['Richards et al. (2017) · Emba Delta cores','https://doi.org/10.1016/j.palaeo.2016.12.035'],sovietHydrology]},
 {id:'aral-late-pleistocene',layer:'aralSea',older:.0176,younger:.0001,age:.0176,view:[59.15,45.12],zoom:14,
  title:['Kazakhstan and Uzbekistan · Aral Sea sediment record','哈萨克斯坦与乌兹别克斯坦 · 咸海沉积记录','Kasachstan und Usbekistan · Sedimentchronik des Aralsees','Καζακστάν καὶ Οὐζμπεκιστάν · Ἰζήματα τῆς Ἀράλης'],
  summary:[
   'Microfauna and radiocarbon ages from core B-05-2009 extend the dated record to at least 17.6 calibrated ka BP. Holocene cores, trenches and archaeological sites show repeated lake-level changes. Soviet-era observations provide a separate historical baseline. The point locates the western basin, with exact core positions documented in the papers.',
   'B-05-2009 岩芯的微体动物与放射性碳年代把实测记录至少延伸到 17.6 校准千年前。全新世岩芯、探槽和考古点表明湖位多次波动。苏联时期的水文资料提供另一段独立的历史基线。地图点标示西部湖盆，精确钻孔位置见原文。',
   'Mikrofauna und Radiokohlenstoffalter aus Kern B-05-2009 reichen mindestens 17,6 kalibrierte ka BP zurück. Bohrkerne, Aufschlüsse und archäologische Funde belegen wiederholte holozäne Pegelwechsel. Der Punkt markiert das westliche Becken.',
   'Μικροπανίδα καὶ ραδιοχρονολογήσεις τοῦ πυρήνα B-05-2009 τεκμηριώνουν ἀρχείο τουλάχιστον 17,6 βαθμονομημένων ka BP. Πυρῆνες, τομὲς καὶ ἀρχαιολογικὲς θέσεις δείχνουν ἐπαναλαμβανόμενες στάθμες στὸ Ὁλόκαινο. Τὸ σημεῖο δείχνει τὴ δυτικὴ λεκάνη.'
  ],
  sources:[['A history of the modern Aral Sea since the Late Pleistocene (2019)','https://www.sciencedirect.com/science/article/pii/S0277379118307601'],
   ['Krivonogov et al. · dated sediment and levels','https://doi.org/10.1016/j.gr.2014.02.004'],
   ['Boroffka et al. (2006) · archaeology and lake levels','https://doi.org/10.1002/gea.20135'],rubanov]},
 {id:'aral-observations',layer:'aralSea',older:0,younger:0,age:0,view:[60,45.12],zoom:14,
  title:['Aral Sea · Soviet observations and satellite record','咸海 · 苏联水文档案与卫星记录','Aralsee · sowjetische Beobachtungen und Satellitenbilder','Ἀράλη · σοβιετικὲς παρατηρήσεις καὶ δορυφορικὸ ἀρχεῖο'],
  summary:[
   'The Soviet hydrological yearbooks and the Uzbek SSR geological survey document the earlier basin. Diversion of the Amu Darya and Syr Darya for irrigation accelerated shrinkage from the 1960s. Recent satellite observations document the changing branches of the lake, including recovery in the North Aral after water-control works.',
   '苏联水文年鉴和乌兹别克苏维埃社会主义共和国地质调查提供早期资料。20 世纪 60 年代起，大规模灌溉引走了阿姆河和锡尔河入湖水量，加速湖面萎缩。卫星记录显示各湖区变化，也记录了水利工程后北咸海的部分恢复。',
   'Sowjetische hydrologische Jahrbücher und die geologische Untersuchung der Usbekischen SSR dokumentieren das frühere Becken. Bewässerungsumleitungen von Amudarja und Syrdarja beschleunigten seit den 1960er-Jahren das Schrumpfen. Satelliten zeigen auch die Teilerholung des Nordaralsees.',
   'Τὰ σοβιετικὰ ὑδρολογικὰ χρονικὰ καὶ ἡ γεωλογικὴ ἔρευνα τοῦ σοβιετικοῦ Οὐζμπεκιστὰν τεκμηριώνουν τὴν παλαιότερη λεκάνη. Ἀπὸ τὴ δεκαετία τοῦ 1960 ἡ ἐκτροπὴ τοῦ Ἄμου Ντάρια καὶ τοῦ Σὶρ Ντάρια ἐπιτάχυνε τὴ συρρίκνωση. Οἱ δορυφόροι καταγράφουν καὶ μερικὴ ἀνάκαμψη τῆς βόρειας Ἀράλης.'
  ],
  sources:[rubanov,sovietHydrology,aralSatellite,['NASA/USGS Landsat · North–South Aral comparison','https://science.nasa.gov/earth/earth-observatory/aral-sea-3730/']]},
 {id:'late-miocene-paratethys',older:9.75,younger:7.65,age:9.75,view:[36.6,45.12],zoom:10,
  title:['Paratethys · late Miocene basin fragmentation','副特提斯海 · 晚中新世湖盆分割','Paratethys · spätmiozäne Fragmentierung','Παρατηθύς · Κατακερματισμὸς τοῦ ὕστερου Μειοκαίνου'],
  summary:[
   'The Taman Peninsula stratigraphic record constrains four major desiccation episodes between 9.75 and 7.65 Ma in the inferred Paratethys megalake. Compare the older paleogeographic atlas with the sediment and magnetic chronology. Their basin reconstructions describe regional stages and uncertainties.',
   '塔曼半岛的地层记录把副特提斯巨湖四次大规模干缩约束在 9.75–7.65 Ma。可以把原始古地理图集与沉积学和磁性地层年龄对照，查看不同地层阶段的湖盆解释与不确定性。',
   'Die Schichten auf der Halbinsel Taman stützen vier bedeutende Austrocknungsphasen zwischen 9,75 und 7,65 Ma. Der paläogeografische Atlas kann mit Sedimenten und Magnetostratigraphie verglichen werden.',
   'Ἡ στρωματογραφία τῆς χερσονήσου Ταμὰν στηρίζει τέσσερα μεγάλα ἐπεισόδια ὑποχωρήσεως μεταξὺ 9,75 καὶ 7,65 Ma. Ὁ παλαιογεωγραφικὸς ἄτλας συγκρίνεται μὲ τὰ ἱζήματα καὶ τὴ μαγνητοστρωματογραφία.'
  ],
  sources:[['Popov et al. (2004) · Paratethys atlas, Geological Institute RAS','https://neotec.ginras.ru/neomaps/M050_Euras-SW_2004_Paleogeography_Atlas-litologo-paleogeograficheskih-kart-paratetisa.html'],
   ['Palcu et al. (2021) · Taman magnetostratigraphy','https://doi.org/10.1038/s41598-021-91001-z']]},
];

const measuredSites=[
 ['blackSea','core-342',[30.574444,45.719167],.018,.0085,
  ['Core 342 · water depth 30.8 m','342 号岩芯 · 采样水深 30.8 米','Kern 342 · Wassertiefe 30,8 m','Πυρήνας 342 · βάθος 30,8 m'],
  ['Core coordinate and depth use Table 1. The age band is the shelf study window.','坐标与采样水深见表 1。年代带表示陆架研究时段。','Koordinate und Wassertiefe aus Tabelle 1. Das Band bezeichnet den Untersuchungszeitraum des Schelfs.','Οἱ συντεταγμένες καὶ τὸ βάθος προέρχονται ἀπὸ τὸν Πίνακα 1. Ἡ ζώνη ἡλικίας ἀφορᾷ τὴ μελέτη τῆς ὑφαλοκρηπίδας.'],
  ['Yanko-Hombach et al. (2014) · Table 1','https://sealevel.ca/petra/papers/Yanko-Mudie2013.pdf']],
 ['blackSea','core-45b',[31.291667,44.671111],.018,.0085,
  ['Core 45B · water depth 107 m','45B 号岩芯 · 采样水深 107 米','Kern 45B · Wassertiefe 107 m','Πυρήνας 45B · βάθος 107 m'],
  ['Core coordinate and depth use Table 1. The age band is the shelf study window.','坐标与采样水深见表 1。年代带表示陆架研究时段。','Koordinate und Wassertiefe aus Tabelle 1. Das Band bezeichnet den Untersuchungszeitraum des Schelfs.','Οἱ συντεταγμένες καὶ τὸ βάθος προέρχονται ἀπὸ τὸν Πίνακα 1. Ἡ ζώνη ἡλικίας ἀφορᾷ τὴ μελέτη τῆς ὑφαλοκρηπίδας.'],
  ['Yanko-Hombach et al. (2014) · Table 1','https://sealevel.ca/petra/papers/Yanko-Mudie2013.pdf']],
 ['caspianSea','akhtuba-chocolate-clays',[44.893611,48.700278],.015,.0131,
  ['Srednyaya Akhtuba · Chocolate Clays','中阿赫图巴剖面 · 巧克力黏土','Srednjaja Achtuba · Schokoladenton','Σρέντνιαγια Ἀχτούμπα · καστανοὶ ἄργιλοι'],
  ['Published section coordinates. The dated sample ages range from 15.0 ± 0.7 to 13.1 ± 0.6 ka.','坐标来自论文。样品年龄为 15.0 ± 0.7 至 13.1 ± 0.6 千年。','Publizierte Profilkoordinaten. Probenalter 15,0 ± 0,7 bis 13,1 ± 0,6 ka.','Δημοσιευμένες συντεταγμένες τομῆς. Ἡλικίες δειγμάτων 15,0 ± 0,7 ἕως 13,1 ± 0,6 ka.'],
  ['Kurbanov et al. (2021) · OSL and IRSL','https://doi.org/10.1111/bor.12478']],
 ['caspianSea','raygorod-chocolate-clays',[44.967222,48.431389],.0169,.0165,
  ['Raygorod · Chocolate Clays','赖戈罗德剖面 · 巧克力黏土','Raigorod · Schokoladenton','Ραϊγκορόντ · καστανοὶ ἄργιλοι'],
  ['Dated samples yielded 16.9 ± 1.0, 16.6 ± 1.1 and 16.5 ± 0.9 ka.','三个样品年龄为 16.9 ± 1.0、16.6 ± 1.1 和 16.5 ± 0.9 千年。','Datierte Proben ergaben 16,9 ± 1,0, 16,6 ± 1,1 und 16,5 ± 0,9 ka.','Χρονολογήσεις δειγμάτων 16,9 ± 1,0, 16,6 ± 1,1 καὶ 16,5 ± 0,9 ka.'],
  ['Kurbanov et al. (2021) · dated section','https://doi.org/10.1111/bor.12478']],
 ['caspianSea','leninsk-chocolate-clays',[45.158611,48.719167],.0158,.0134,
  ['Leninsk · Chocolate Clays','列宁斯克剖面 · 巧克力黏土','Leninsk · Schokoladenton','Λένινσκ · καστανοὶ ἄργιλοι'],
  ['Ages of the Chocolate Clay samples are 15.8 ± 0.8 to 13.4 ± 0.7 ka. Underlying grey marine sediments give 19.0 ± 1.4 ka.','巧克力黏土样品年龄为 15.8 ± 0.8 至 13.4 ± 0.7 千年。下伏灰色海相沉积为 19.0 ± 1.4 千年。','Schokoladentonproben: 15,8 ± 0,8 bis 13,4 ± 0,7 ka. Graue marine Sedimente darunter: 19,0 ± 1,4 ka.','Δείγματα καστανοῦ ἀργίλου 15,8 ± 0,8 ἕως 13,4 ± 0,7 ka. Ὑποκείμενα φαιὰ θαλάσσια ἱζήματα 19,0 ± 1,4 ka.'],
  ['Kurbanov et al. (2021) · dated section','https://doi.org/10.1111/bor.12478']],
];

const pointFeature=(id,coordinates,older,younger,title,note,sources)=>({
 type:'Feature',geometry:{type:'Point',coordinates},
 properties:{id,kind:'site',certainty:'evidence',older,younger,title,note,sources},
});

export const eurasianBasins=Object.fromEntries(Object.entries(titles).map(([layer,name])=>[layer,{
 name:name.map((title,index)=>index===3?polytonicGreek(title):title),
 data:{type:'FeatureCollection',features:[
  ...eurasianSeaStudies.filter(study=>study.layer===layer).map(study=>
   pointFeature(study.id,study.view,study.older,study.younger,study.title,study.summary,study.sources)),
  ...measuredSites.filter(site=>site[0]===layer).map(([,id,coordinates,older,younger,title,note,source])=>
   pointFeature(id,coordinates,older,younger,title,note,[source])),
 ]},
}]));
