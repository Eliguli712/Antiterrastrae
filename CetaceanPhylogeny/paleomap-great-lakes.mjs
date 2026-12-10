const h = ['Lewis et al. (2008) · Geological Survey of Canada', 'https://doi.org/10.1080/14634980802095263'];
const ohio = ['Ohio Division of Geological Survey · ancestral Lake Erie', 'https://ohiodnr.gov/discover-and-learn/safety-conservation/about-odnr/geologic-survey/glacial-geology/ice-age-in-ohio'];
const erieMaps = ['Leverett & Taylor · USGS maps of glacial lake stages', 'https://pubs.usgs.gov/gf/205/text.pdf#page=15'];
const algonquin = ['Schaetzl et al. (2016) · reconstructed shorelines, Fig. 1', 'https://people.geo.msu.edu/schaetzl/PDFs/Algonquin%20spits.pdf'];
const bay = ['Rabett et al. (2019) · sediments and dated North Bay outlet', 'https://doi.org/10.5334/oq.54'];
const ontario = ['Lewis & Anderson (2020) · revised Iroquois dating', 'https://pubs.geoscienceworld.org/csp/cjes/article-abstract/57/4/453/583417/A-younger-glacial-Lake-Iroquois-in-the-Lake'];
const earlyOntario = ['Lewis et al. (2019) · barrier beach and bathymetric profiles', 'https://doi.org/10.1111/bor.12351'];
const superior = ['Breckenridge (2013) · raised shorelines and elevation models', 'https://doi.org/10.1016/j.yqres.2013.09.001'];
const minnesota = ['Minnesota Geological Survey · Duluth and Agassiz maps', 'https://cse.umn.edu/mgs/glacial-geology'];
const nipissing = ['Thompson et al. (2011) · USGS field study at Alpena', 'https://www.usgs.gov/publications/mid-holocene-lake-level-and-shoreline-behavior-during-nipissing-phase-upper-great'];
const bathymetry = ['NOAA NCEI / Canadian Hydrographic Service · modern bathymetry', 'https://www.ncei.noaa.gov/products/great-lakes-bathymetry'];
const shoreline = ['NOAA GLERL · modern shorelines and water levels', 'https://www.glerl.noaa.gov/data/'];

function event(id, age, view, title, summary, sources, options = {}) {
  return {id, age, older:age, younger:age, view, zoom:8, stage:'historical',
    locationKind:'regional', title, summary, sources, ...options};
}

export const greatLakesEvents = [
  event('great-lakes-first-precursors', .0188, [-83.4, 41.7],
    ['First southern proglacial lakes', '南部最早的冰缘湖', 'Erste südliche Eisrandseen', 'Οι πρώτες νότιες προπαγετωνικές λίμνες'],
    ['Dated southern-basin deposits record ancestral lakes during retreat of the Laurentide Ice Sheet. The 18.8 ka estimate is calibrated and refers to early southern waters rather than the present five-lake system.',
      '南部盆地的测年沉积记录了劳伦泰德冰盖退缩期间出现的早期冰缘湖。约 18.8 ka 是校准年代，代表早期南部水体。',
      'Datierte Ablagerungen in den südlichen Becken dokumentieren frühe Seen am Rand des Laurentidischen Eisschilds während seines Rückzugs. Das kalibrierte Alter von ca. 18,8 ka gilt für diese frühen Gewässer.',
      'Χρονολογημένα ιζήματα στις νότιες λεκάνες τεκμηριώνουν πρόδρομες λίμνες κατά την υποχώρηση του Λαυρεντίδειου παγοκαλύμματος. Η βαθμονομημένη ηλικία περίπου 18,8 ka αφορά αυτά τα πρώιμα ύδατα.'],
    [h, ohio]),
  event('great-lakes-whittlesey', .016, [-82.4, 41.85],
    ['Maumee, Whittlesey and Warren stages', '莫米湖、惠特尔西湖与沃伦湖阶段', 'Maumee-, Whittlesey- und Warren-Phasen', 'Στάδια Maumee, Whittlesey και Warren'],
    ['Successive ice margins and outlets produced several predecessor lakes in the Erie basin. Ohio dates an ice readvance and the Whittlesey highstand to roughly 16 ka. Earlier Maumee and Arkona and later Warren had different outlines and elevations.',
      '伊利湖盆地随冰缘和出水口变化，先后出现多期古湖。俄亥俄州地质调查将冰缘短期再推进与惠特尔西湖高水位约定在 16 ka。较早的莫米湖、阿科纳湖和较晚的沃伦湖范围与水位各异。',
      'Wechselnde Eisränder und Abflüsse schufen mehrere Vorläuferseen im Eriebecken. Ohio datiert einen Eisvorstoß und den Whittlesey-Hochstand auf etwa 16 ka. Maumee, Arkona und der jüngere Warren-See hatten andere Ausdehnungen und Wasserstände.',
      'Οι αλλαγές στο μέτωπο του πάγου και στις εκροές σχημάτισαν διαδοχικές λίμνες στη λεκάνη της Έρι. Η γεωλογική υπηρεσία του Οχάιο τοποθετεί μια επαναπροέλαση του πάγου και την υψηλή στάθμη Whittlesey περίπου στα 16 ka. Οι λίμνες Maumee, Arkona και Warren είχαν διαφορετική έκταση και στάθμη.'],
    [ohio, erieMaps]),
  event('great-lakes-kirkfield', .0132, [-78.98, 44.57],
    ['Early Algonquin and the Kirkfield outlet', '早期阿尔冈昆湖与柯克菲尔德出水口', 'Früher Algonquin-See und Kirkfield-Abfluss', 'Πρώιμη λίμνη Algonquin και εκροή Kirkfield'],
    ['Retreating ice opened a connection across the Michigan and Huron–Georgian Bay basins. An early Algonquin phase is placed near 13.2 calibrated ka, with drainage eastward through Kirkfield toward the Ontario basin.',
      '冰退后，密歇根湖盆与休伦湖—乔治亚湾水系开始连通。早期阿尔冈昆湖约为 13.2 校准 ka，经柯克菲尔德向东排水至安大略湖盆地。',
      'Mit dem Eisrückzug verbanden sich die Becken Michigan und Huron–Georgian Bay. Eine frühe Algonquin-Phase um 13,2 kalibrierte ka entwässerte ostwärts über Kirkfield zum Ontariobecken.',
      'Η υποχώρηση του πάγου συνέδεσε τις λεκάνες Μίσιγκαν και Χιούρον–Γεωργιανού Κόλπου. Μια πρώιμη φάση Algonquin περίπου στα 13,2 βαθμονομημένα ka αποστραγγιζόταν ανατολικά μέσω Kirkfield προς τη λεκάνη του Οντάριο.'],
    [algonquin]),
  event('great-lakes-iroquois', .013, [-77.8, 43.6],
    ['Glacial Lake Iroquois drains', '冰缘易洛魁湖退水', 'Abfluss des eiszeitlichen Iroquois-Sees', 'Αποστράγγιση της παγετωνικής λίμνης Iroquois'],
    ['Revised pollen and radiocarbon evidence places the end of Glacial Lake Iroquois near 13.0 calibrated ka. The large ice-dammed predecessor occupied the Ontario basin. The point locates the basin.',
      '修订后的花粉地层与放射性碳证据将冰缘易洛魁湖的消退定在约 13.0 校准 ka。这座冰坝湖是安大略湖盆地的前身。标记显示盆地位置。',
      'Neu bewertete Pollen- und Radiokarbondaten datieren das Ende des eisgestauten Iroquois-Sees auf ca. 13,0 kalibrierte ka. Der Punkt verortet sein Becken, das heutige Ontariobecken.',
      'Αναθεωρημένα δεδομένα γύρης και ραδιοάνθρακα τοποθετούν το τέλος της παγοφραγμένης λίμνης Iroquois περίπου στα 13,0 βαθμονομημένα ka. Το σημείο εντοπίζει τη λεκάνη του σημερινού Οντάριο.'],
    [ontario, earlyOntario]),
  event('great-lakes-early-ontario', .0126, [-79.63, 43.34],
    ['Early Lake Ontario barrier beach', '早期安大略湖障壁海滩遗迹', 'Barrierenstrand des frühen Ontariosees', 'Παράκτιος φραγμός της πρώιμης λίμνης Οντάριο'],
    ['A submerged barrier beach in western Lake Ontario records a former water level dated to about 12.8–12.5 calibrated ka. Its surviving ridge is local evidence of a former shore.',
      '安大略湖西部的水下障壁海滩留下了约 12.8–12.5 校准 ka 的古湖位记录。这段幸存沙脊是局部古岸线证据。',
      'Ein überfluteter Barrierenstrand im westlichen Ontariosee belegt einen früheren Wasserstand vor ca. 12,8–12,5 kalibrierten ka. Der erhaltene Strandwall ist ein lokaler Beleg für das ehemalige Ufer.',
      'Ένας βυθισμένος παράκτιος φραγμός στο δυτικό Οντάριο τεκμηριώνει παλαιότερη στάθμη περίπου 12,8–12,5 βαθμονομημένα ka. Η σωζόμενη ράχη αποτελεί τοπικό ίχνος της παλιάς ακτής.'],
    [earlyOntario], {older:.0128, younger:.0125, zoom:12}),
  event('great-lakes-main-algonquin', .0125, [-84.35, 45.8],
    ['Main Lake Algonquin highstand', '阿尔冈昆湖主期高水位', 'Hochstand des Haupt-Algonquin-Sees', 'Υψηλή στάθμη της κύριας λίμνης Algonquin'],
    ['Published shoreline mapping places the Main phase around 12.5 calibrated ka. Water occupied connected portions of the Michigan, Huron and southeastern Superior basins. The source maps distinguish successive shorelines and the uncertain ice margin.',
      '已发表的古岸线测绘将主期定为约 12.5 校准 ka。湖水连通了密歇根、休伦和苏必利尔湖东南部的部分湖盆。原图区分了各期岸线及位置仍不确定的冰缘。',
      'Kartierte Ufer datieren die Hauptphase auf etwa 12,5 kalibrierte ka. Wasser verband Teile der Becken Michigan, Huron und des südöstlichen Oberen Sees. Die Originalkarten unterscheiden aufeinanderfolgende Uferlinien und den unsicheren Eisrand.',
      'Οι χαρτογραφημένες ακτές τοποθετούν την κύρια φάση περίπου στα 12,5 βαθμονομημένα ka. Το νερό συνέδεε τμήματα των λεκανών Μίσιγκαν, Χιούρον και της νοτιοανατολικής Άνω Λίμνης. Οι χάρτες διακρίνουν διαδοχικές ακτές και το αβέβαιο μέτωπο πάγου.'],
    [algonquin, bay]),
  event('great-lakes-north-bay', .0115, [-79.47, 46.32],
    ['North Bay outlet and falling lake levels', '北湾出水口与湖面下降', 'North-Bay-Abfluss und sinkende Pegel', 'Εκροή North Bay και πτώση της στάθμης'],
    ['As ice receded, successively lower outlets dropped lake levels in steps. Drainage through the North Bay outlet marks the end of the post-Algonquin series near 11.5 calibrated ka.',
      '随着冰盖后退，较低的出水口相继打开，水位阶梯式下降。约 11.5 校准 ka，经北湾出水口的排水标志着后阿尔冈昆湖系列结束。',
      'Beim Eisrückzug senkten immer tiefere Abflüsse den Pegel stufenweise. Um 11,5 kalibrierte ka markiert der Abfluss über North Bay das Ende der postalgonquinischen Abfolge.',
      'Καθώς υποχωρούσε ο πάγος, διαδοχικές χαμηλότερες εκροές μείωσαν σταδιακά τη στάθμη. Η αποστράγγιση μέσω North Bay περίπου στα 11,5 βαθμονομημένα ka σηματοδοτεί το τέλος της μετα-Algonquin ακολουθίας.'],
    [algonquin, bay], {zoom:12}),
  event('great-lakes-superior-drawdown', .0106, [-90.45, 47.63],
    ['Duluth–Minong succession in the Superior basin', '苏必利尔湖盆的德卢斯湖至米农湖序列', 'Duluth–Minong-Abfolge im Becken des Oberen Sees', 'Διαδοχή Duluth–Minong στη λεκάνη της Άνω Λίμνης'],
    ['Raised beaches and elevation models trace former glacial lakes in the western Superior basin. By 10.6 calibrated ka water levels had dropped by almost 200 m from earlier high stands. The sequence was influenced by ice retreat, changing outlets and Lake Agassiz overflow.',
      '抬升古海滩与高程模型记录了苏必利尔湖西部的冰缘古湖。到 10.6 校准 ka，湖面已较早期高水位下降近 200 米。冰退、出水口变化与阿加西湖溢流影响了这一过程。',
      'Gehobene Strände und Höhenmodelle dokumentieren Eisrandseen im westlichen Becken des Oberen Sees. Bis 10,6 kalibrierte ka war der Pegel gegenüber früheren Hochständen um fast 200 m gefallen. Eisrückzug, Abflüsse und der Überlauf des Agassiz-Sees beeinflussten die Abfolge.',
      'Ανυψωμένες παραλίες και υψομετρικά μοντέλα τεκμηριώνουν προπαγετωνικές λίμνες στη δυτική λεκάνη της Άνω Λίμνης. Έως τα 10,6 βαθμονομημένα ka η στάθμη είχε πέσει σχεδόν 200 m από παλαιότερα υψηλά επίπεδα. Η υποχώρηση του πάγου, οι εκροές και η υπερχείλιση της λίμνης Agassiz επηρέασαν τη διαδοχή.'],
    [superior, minnesota]),
  event('great-lakes-stanley-hough', .0089, [-82.5, 44.65],
    ['Stanley and Hough lowstands', '斯坦利湖与霍夫湖低水位', 'Niedrigstände von Stanley und Hough', 'Χαμηλές στάθμες Stanley και Hough'],
    ['Sediment, shore and outlet evidence describes early-Holocene lowstands named Stanley in the Huron basin and Hough in Georgian Bay. The estimate spans roughly 9.5–8.4 calibrated ka. Huron lost external overflow near 8.9 ka in one Geological Survey of Canada reconstruction.',
      '沉积物、岸线与出水口证据记录了全新世早期低水位，对应休伦湖盆的斯坦利湖与乔治亚湾的霍夫湖，约 9.5–8.4 校准 ka。加拿大地质调查局的一项重建将休伦湖盆停止外溢定在约 8.9 ka。',
      'Sedimente, Ufer und Abflüsse belegen frühholozäne Niedrigstände im Huronbecken (Stanley) und in der Georgian Bay (Hough), etwa 9,5–8,4 kalibrierte ka. Eine Rekonstruktion des Geological Survey of Canada datiert den Verlust des externen Abflusses bei Huron auf etwa 8,9 ka.',
      'Ιζήματα, ακτές και εκροές τεκμηριώνουν τις χαμηλές στάθμες Stanley στη λεκάνη Χιούρον και Hough στον Γεωργιανό Κόλπο, περίπου 9,5–8,4 βαθμονομημένα ka. Μία καναδική αναπαράσταση τοποθετεί την παύση της εξωτερικής εκροής του Χιούρον περίπου στα 8,9 ka.'],
    [h, bay], {older:.0095, younger:.0084}),
  event('great-lakes-nipissing', .00576, [-82.44, 43.02],
    ['Nipissing highstand and southern outlets', '尼皮辛湖高水位与南部出水口', 'Nipissing-Hochstand und südliche Abflüsse', 'Υψηλή στάθμη Nipissing και νότιες εκροές'],
    ['As the land rebounded after ice loss, outlets shifted. The interconnected upper Great Lakes reached southern outlets at Chicago and Port Huron–Sarnia by about 5.76 calibrated ka in the Huron-basin reconstruction. Local beach ages track a later peak and subsequent fall.',
      '冰盖消退后的地壳回弹改变了排水路径。休伦湖盆重建显示，到约 5.76 校准 ka，相连的上游诸湖已向芝加哥和休伦港—萨尼亚的南部出水口溢流。局地海滩测年记录了稍晚的水位峰值与之后的下降。',
      'Nach dem Eisverlust veränderte die Landhebung die Abflüsse. Rekonstruktionen für das Huronbecken zeigen, dass die verbundenen oberen Seen bis etwa 5,76 kalibrierte ka die südlichen Abflüsse bei Chicago und Port Huron–Sarnia erreichten. Lokale Stranddatierungen dokumentieren einen späteren Höchststand und den folgenden Rückgang.',
      'Μετά την τήξη του πάγου η ανύψωση του εδάφους άλλαξε τις εκροές. Αναπαράσταση του Χιούρον δείχνει ότι οι άνω λίμνες έφτασαν στις νότιες εκροές του Σικάγου και του Port Huron–Sarnia έως περίπου 5,76 βαθμονομημένα ka. Τοπικές χρονολογήσεις ακτών καταγράφουν μεταγενέστερο μέγιστο και τη μετέπειτα πτώση.'],
    [h, nipissing], {zoom:10}),
  event('great-lakes-alpena-peak', .0045, [-83.41, 44.96],
    ['Nipissing peak near Alpena', '阿尔皮纳附近的尼皮辛湖峰值', 'Nipissing-Höchststand bei Alpena', 'Μέγιστη στάθμη Nipissing κοντά στην Alpena'],
    ['Dated beach ridges near Alpena, Michigan, record a local Nipissing peak near 4.5 ka and a fall of more than 4 m over the next 0.5 ka. The USGS study distinguishes the peak from earlier shoreline advance.',
      '密歇根州阿尔皮纳附近的滩脊年代显示，尼皮辛湖的局地水位约在 4.5 ka 达峰，随后约 0.5 ka 内下降超过 4 米。USGS 研究区分了先前的湖岸推进与这一水位峰值。',
      'Datierte Strandwälle bei Alpena in Michigan belegen einen lokalen Nipissing-Höchststand um 4,5 ka und danach einen Rückgang um mehr als 4 m innerhalb von 0,5 ka. Die USGS-Studie trennt den Höchststand von der früheren Uferverlagerung.',
      'Χρονολογημένες παράκτιες ράχες κοντά στην Alpena του Μίσιγκαν καταγράφουν τοπικό μέγιστο Nipissing γύρω στα 4,5 ka και πτώση μεγαλύτερη από 4 m στα επόμενα 0,5 ka. Η μελέτη του USGS διακρίνει το μέγιστο από την προηγούμενη μετατόπιση της ακτής.'],
    [nipissing], {zoom:14}),
  event('great-lakes-modern', 0, [-84, 45],
    ['Present-day Great Lakes', '现代北美五大湖', 'Heutige Große Seen', 'Σημερινές Μεγάλες Λίμνες'],
    ['The five modern lakes span the United States and Canada. Their present-day shorelines and depths are documented by NOAA and Canadian hydrographic surveys. The symbols locate each named lake.',
      '现代五大湖位于美国和加拿大。NOAA 和加拿大水文测绘部门提供现今湖岸及水深资料。符号标出五座湖泊的位置。',
      'Die fünf heutigen Seen liegen in den USA und in Kanada. NOAA und kanadische hydrographische Vermessungen dokumentieren ihre heutigen Uferlinien und Tiefen. Die Symbole verorten die fünf Seen.',
      'Οι πέντε σημερινές λίμνες εκτείνονται στις ΗΠΑ και τον Καναδά. Η NOAA και καναδικές υδρογραφικές υπηρεσίες τεκμηριώνουν τις ακτές και τα βάθη τους. Τα σύμβολα εντοπίζουν τις πέντε λίμνες.'],
    [bathymetry, shoreline], {stage:'modern', locationKind:'modern', markers:[
      [[-87.5, 47.7], ['Lake Superior', '苏必利尔湖', 'Oberer See', 'Άνω Λίμνη']],
      [[-87, 44.0], ['Lake Michigan', '密歇根湖', 'Michigansee', 'Λίμνη Μίσιγκαν']],
      [[-82.55, 44.8], ['Lake Huron', '休伦湖', 'Huronsee', 'Λίμνη Χιούρον']],
      [[-81.2, 42.2], ['Lake Erie', '伊利湖', 'Eriesee', 'Λίμνη Έρι']],
      [[-77.9, 43.65], ['Lake Ontario', '安大略湖', 'Ontariosee', 'Λίμνη Οντάριο']],
    ]}),
];

export const greatLakesMap = {
  notes: [
    'Ice-dammed lakes evolved as the Laurentide Ice Sheet retreated, outlets opened and glacial isostatic rebound changed drainage and uplifted old beaches. The links include surveyed shorelines, reconstructed lake stages and modern depth grids.',
    '劳伦泰德冰盖退缩、出水口开启与冰后均衡回弹共同改变了排水路径，并抬升了古岸线。原资料包含实测岸线、古湖阶段重建与现代水深网格。',
    'Der Rückzug des Laurentidischen Eisschilds, sich öffnende Abflüsse und die glazialisostatische Landhebung formten Eisrandseen und hoben alte Ufer an. Die Quellen umfassen vermessene Ufer, rekonstruierte Seestadien und heutige Tiefenraster.',
    'Η υποχώρηση του Λαυρεντίδειου παγοκαλύμματος, το άνοιγμα εκροών και η μεταπαγετωνική ισοστατική ανύψωση διαμόρφωσαν λίμνες και ανύψωσαν παλιές ακτές. Οι πηγές περιέχουν μετρημένες ακτές, αναπαραστάσεις λιμναίων φάσεων και σύγχρονα πλέγματα βαθών.',
  ],
  sources:[algonquin, erieMaps, bathymetry],
};
