// Display coordinates are longitude, latitude in the modern geographic frame.
// Precise coordinates are supplied for measured sites; regional views are approximate.
const names={
 sovietRift:['Logatchev & Florensov (1978) · USSR rift surveys','https://doi.org/10.1016/0040-1951(78)90218-4'],
 sovietStages:['Logatchev & Zorin (1987) · USSR two-stage rift model','https://doi.org/10.1016/0040-1951(87)90092-8'],
 russianStrata:['Kashik & Mazilov (1994) · Russian Academy of Sciences','https://www.africamuseum.be/publication_docs/Elf05-Kashik.pdf'],
 mats:['Mats (1993) · Baikal depression cross-sections','https://doi.org/10.1016/0012-8252(93)90028-6'],
 geodynamics:['Petit & Déverchère (2006) · basin development','https://doi.org/10.1029/2006GC001265'],
 onset:['Jolivet et al. (2009) · apatite fission-track data','https://doi.org/10.1029/2008TC002404'],
 seismic:['Hutchinson et al. (1992) · USGS and Russian Academy seismic data','https://pubs.geoscienceworld.org/gsa/geology/article/20/7/589/205738/Depositional-and-tectonic-framework-of-the-rift'],
 regionalSeismic:['Moore et al. (1997) · USGS seismic stratigraphy','https://pubs.usgs.gov/publication/70019799'],
 cruise:['USGS Open-File Report 93-201 · joint 1992 seismic survey','https://pubs.usgs.gov/publication/ofr93201'],
 core:['Antipin et al. (2001) · BDP-98 core and seismic tie','https://doi.org/10.1016/S1040-6182(01)00016-7'],
 coreDates:['Kravchinsky (2017) · revised magnetostratigraphy and data','https://doi.org/10.1016/j.gloplacha.2017.04.002'],
 coreData:['Kravchinsky · age and paleomagnetic data tables','https://sites.ualberta.ca/~vadim/Data_Repository_files/Data_Baikal.htm'],
 climate:['Williams et al. (1997) · BDP-96 biogenic silica','https://doi.org/10.1126/science.278.5340.1114'],
 silica:['NOAA/NCEI · BDP-96 biogenic silica dataset','https://doi.org/10.25921/23kk-bz56'],
 diatoms:['NOAA/NCEI · southern Baikal diatom dataset','https://doi.org/10.25921/q6v1-5q02'],
 glacial:['Back et al. (1999) · northern glacial and delta sediments','https://doi.org/10.1086/314328'],
 soundings:['Russian Academy of Sciences · history of the Soviet soundings','https://lin.irk.ru/en/news/2289-more-on-the-maximum-depth-of-lake-baikal'],
 morphometry:['ЛИН СО РАН · морфометрия Байкала','https://www.lin.irk.ru/intas/morphometry.htm'],
 bathymetry:['Sherstyankin et al. (2006) · surveyed basin morphometry','https://repository.geologyscience.ru/server/api/core/bitstreams/43c303bd-ce81-4273-baeb-a27f8676d649/content'],
 contourMaps:['INTAS 99-1669 · bathymetric charts','https://www.lin.irk.ru/intas_eng/maps.htm'],
 archive:['GFZ · Baikal bathymetric survey archive','https://datapub.gfz-potsdam.de/download/10.1594.GFZ.SDDB.1100/description.html'],
};

const academicianRidge=[108+24/60+34/3600,53+44/60+48/3600];
const deepest={depthM:1642,longitude:108+5/60+11/3600,latitude:53+14/60+59/3600};
export const baikalMap={
 center:[108,53.3],bounds:[103.6,51.35,110.1,55.9],modernAge:0,deepest,
 modernContoursURL:names.contourMaps[1],
 bathymetryArchiveURL:names.archive[1],
 notes:[
  'Past basin and water outlines are schematic. Markers use modern geographic coordinates as references for dated evidence. Present-day bathymetry is independently measured and published in the INTAS charts.',
  '古盆地与水域轮廓是示意重建。定位点以现代经纬度指示年代证据所在区域。现代湖底等深线来自独立测量，原图见 INTAS 图集。',
  'Frühere Becken- und Gewässerumrisse sind schematisch. Markierungen verwenden heutige Koordinaten zur Verortung datierter Belege. Die INTAS-Karten dokumentieren die separat vermessene heutige Bathymetrie.',
  'Τα παλαιά περιγράμματα λεκανών και υδάτων είναι σχηματικά. Οι δείκτες χρησιμοποιούν σύγχρονες συντεταγμένες για τη θέση των χρονολογημένων ενδείξεων. Οι χάρτες INTAS παρουσιάζουν ανεξάρτητες μετρήσεις της σύγχρονης βαθυμετρίας.',
 ],
 sources:[names.soundings,names.morphometry,names.bathymetry,names.contourMaps,names.archive,names.cruise],
};

export const baikalEvents=[
 {
  id:'baikal-eocene-depocentres',stage:'pre-rift',older:55,younger:33.9,age:45,
  view:[104.5,51.74],zoom:24,locationKind:'regional',
  title:['Eocene land surface and early depressions','始新世地表与早期洼地','Eozäne Landoberfläche und frühe Senken','Ηωκαινική χερσαία επιφάνεια και πρώιμες βυθίσεις'],
  summary:[
   'Weathering horizons and sediment-filled depressions predate widespread lake deposition. Field and thermochronological studies disagree on how early local deformation began and how directly it connects to the later Baikal rift. The view locates the southern sector of the future rift.',
   '风化层和被沉积物填充的洼地早于大范围湖相沉积。野外地层和热年代学研究对局部变形的起始时间，以及它与后期贝加尔裂谷的关系仍有不同解释。地图定位在后来裂谷的南段。',
   'Verwitterungshorizonte und sedimentgefüllte Senken entstanden vor der großflächigen Seeablagerung. Feldgeologie und Thermochronologie datieren den Beginn lokaler Deformation unterschiedlich und lassen ihren Zusammenhang mit dem späteren Rift offen. Die Karte zeigt den südlichen Teil des späteren Rifts.',
   'Ορίζοντες αποσάθρωσης και βυθίσεις γεμάτες ιζήματα προηγήθηκαν της εκτεταμένης λιμναίας απόθεσης. Οι γεωλογικές και θερμοχρονολογικές μελέτες διαφωνούν για την έναρξη της τοπικής παραμόρφωσης και τη σχέση της με τη μεταγενέστερη τάφρο. Ο χάρτης δείχνει τον μελλοντικό νότιο τομέα της τάφρου.',
  ],
  sources:[names.sovietRift,names.russianStrata,names.mats,names.onset],
 },
 {
  id:'baikal-oligocene-lakes',stage:'early-rift',older:30,younger:27,age:28.5,
  view:[105.4,51.76],zoom:23,locationKind:'regional',
  title:['Oligocene shallow lake basins','渐新世浅水湖盆','Flache Seebecken im Oligozän','Ρηχές λιμναίες λεκάνες του Ολιγοκαίνου'],
  summary:[
   'Fine-grained shallow-water deposits support widespread sedimentation in the southern and central basins by about 30–27 Ma. The interval dates the evidence for early lakes within the rift system. Their outlines, connectivity, and individual inception ages remain uncertain.',
   '细粒浅水沉积表明，约 3000 万至 2700 万年前，南部和中部盆地已有较广泛的湖相沉积。这个时间窗对应裂谷内早期湖泊的地层证据。各湖盆的岸线、连通性与起始年代仍不确定。',
   'Feinkörnige Flachwasserablagerungen belegen eine verbreitete Sedimentation in den südlichen und zentralen Becken vor etwa 30–27 Mio. Jahren. Uferverläufe, Verbindungen und individuelle Entstehungsalter der frühen Seen bleiben unsicher.',
   'Λεπτόκοκκα ιζήματα ρηχών υδάτων τεκμηριώνουν εκτεταμένη απόθεση στις νότιες και κεντρικές λεκάνες πριν από περίπου 30–27 εκατ. χρόνια. Οι ακτογραμμές, η μεταξύ τους σύνδεση και η ακριβής έναρξη κάθε πρώιμης λίμνης παραμένουν αβέβαιες.',
  ],
  sources:[names.sovietStages,names.russianStrata,names.geodynamics],
 },
 {
  id:'baikal-miocene-basins',stage:'basin-development',older:23.03,younger:10,age:14.9,
  view:[107.25,52.9],zoom:24,locationKind:'regional',
  title:['Miocene basin growth and changing sediment supply','中新世湖盆发育与沉积来源变化','Miozänes Beckenwachstum und wechselnde Sedimentzufuhr','Μειοκαινική ανάπτυξη των λεκανών και μεταβολές τροφοδοσίας'],
  summary:[
   'Onshore lake beds and seismic correlations show long-lived sedimentation and growing fault-bounded basins. Sedimentary packages differ across the rift. Inferences about the northward growth of the Central Basin are better constrained than the age of continuous sedimentation in the separate North Basin.',
   '岸边湖相地层与地震剖面对比表明，湖相沉积持续进行，受断层控制的湖盆逐步扩大。各盆地的沉积序列不同。中部盆地向北扩展的证据较明确，独立的北部盆地何时开始持续沉积仍有争议。',
   'Uferaufschlüsse und seismische Korrelationen zeigen lang anhaltende Sedimentation in wachsenden Störungsbecken. Die Sedimentpakete unterscheiden sich entlang des Rifts. Das Nordwachstum des Zentralbeckens ist besser belegt als der Beginn kontinuierlicher Ablagerung im Nordbecken.',
   'Παράκτιες λιμναίες αποθέσεις και σεισμικές συσχετίσεις δείχνουν μακρόχρονη ιζηματογένεση σε λεκάνες που επεκτείνονταν κατά μήκος ρηγμάτων. Η επέκταση της κεντρικής λεκάνης προς βορρά τεκμηριώνεται καλύτερα από την έναρξη συνεχούς απόθεσης στη βόρεια λεκάνη.',
  ],
  sources:[names.mats,names.regionalSeismic,names.cruise],
 },
 {
  id:'baikal-academician-ridge',stage:'ridge-deepening',older:10,younger:6,age:8.4,
  view:academicianRidge,zoom:30,locationKind:'drill-site',
  title:['Academician Ridge · BDP-98 record','科学院岭 · BDP-98 钻芯','Akademischer Rücken · BDP-98-Bohrkern','Ράχη Ακαδημαϊκών · πυρήνας BDP-98'],
  summary:[
   'A 600 m lacustrine drill core comes from a site with 333 m of modern water depth. The 2001 study interpreted a distal delta at around 10 Ma and basin widening and deepening at roughly 9–6 Ma. The revised 2017 magnetostratigraphy documents 8.4 Ma of continuous deposition. The marker is the measured borehole site.',
   '湖相钻芯长 600 米，钻孔处现代水深 333 米。2001 年研究将约 1000 万年前的沉积解释为远端三角洲环境，并推断湖盆在约 900 万至 600 万年前扩张加深。2017 年修订的磁性地层年代记录了过去 840 万年的连续沉积。标记是实测钻孔位置。',
   'Der 600 m lange lakustrine Bohrkern stammt aus 333 m heutiger Wassertiefe. Die Studie von 2001 deutete die ältesten Sedimente um 10 Mio. Jahre als distales Delta und rekonstruierte eine Beckenvertiefung und -weitung vor etwa 9–6 Mio. Jahren. Die revidierte Magnetostratigraphie von 2017 dokumentiert 8,4 Mio. Jahre kontinuierlicher Ablagerung.',
   'Ο λιμναίος πυρήνας μήκους 600 μ. προέρχεται από θέση με σύγχρονο βάθος 333 μ. Η μελέτη του 2001 ερμήνευσε τις αποθέσεις γύρω στα 10 εκατ. χρόνια ως περιφερειακό δέλτα και εκτίμησε διεύρυνση και εμβάθυνση της λεκάνης περίπου πριν από 9–6 εκατ. χρόνια. Η αναθεωρημένη μαγνητοστρωματογραφία του 2017 τεκμηριώνει 8,4 εκατ. χρόνια συνεχούς απόθεσης.',
  ],
  sources:[names.core,names.coreDates,names.coreData],
 },
 {
  id:'baikal-pliocene-rift',stage:'stronger-rifting',older:5.33,younger:2.58,age:4.4,
  view:[108.72,54.45],zoom:22,locationKind:'regional',
  title:['Pliocene faulting and subsidence','上新世断裂活动与湖盆沉降','Pliozäne Störungen und Absenkung','Πλειοκαινικά ρήγματα και καθίζηση'],
  summary:[
   'Profiles beneath the lake show three principal seismic units, totalling about 3.5–7.5 km of sediment in the imaged subbasins. Soviet field studies and joint seismic work connect a major change in faulting and deposition to stronger rifting around the early Pliocene. Reported transition ages vary by locality and by the seismic or onshore correlation used.',
   '湖底地震剖面识别出三套主要地层单元，所成像的次级盆地内沉积总厚约 3.5–7.5 公里。苏联野外调查与俄美联合地震研究将一次重要的断裂和沉积转变联系到上新世初期增强的裂谷活动。各地点的转变年代随地震和露头对比而异。',
   'Unter dem See zeigen die Profile drei Haupteinheiten mit insgesamt etwa 3,5–7,5 km Sediment in den erfassten Teilbecken. Sowjetische Feldbefunde und gemeinsame seismische Untersuchungen verbinden Änderungen der Störungsaktivität und Sedimentation mit stärkerer Riftbildung im frühen Pliozän. Die Übergangszeiten variieren nach Standort und Korrelation.',
   'Οι σεισμικές τομές δείχνουν τρεις κύριες ενότητες με συνολικό πάχος ιζημάτων περίπου 3,5–7,5 χλμ. στις λεκάνες που απεικονίστηκαν. Σοβιετικές έρευνες πεδίου και κοινές σεισμικές μελέτες συσχετίζουν μεταβολές στη ρηγμάτωση και την απόθεση με εντονότερη διάνοιξη της τάφρου στο πρώιμο Πλειόκαινο. Οι ηλικίες μετάβασης διαφέρουν ανά θέση και συσχέτιση.',
  ],
  sources:[names.sovietStages,names.seismic,names.cruise,names.onset],
 },
 {
  id:'baikal-pleistocene-climate',stage:'glacial-lake',older:2.8,younger:.0117,age:2.7,
  view:[108+21/60+6/3600,53+41/60+48/3600],zoom:26,locationKind:'drill-site',
  title:['Pliocene–Pleistocene cooling and the lake sediment archive','上新世至更新世降温及湖底沉积记录','Abkühlung im Pliozän–Pleistozän und Seesedimente','Ψύξη Πλειοκαίνου–Πλειστοκαίνου και λιμναία ιζήματα'],
  summary:[
   'The BDP-96 silica record suggests marked regional cooling at 2.8–2.6 Ma and 1.8–1.6 Ma. Later Pleistocene sediments and landforms at the northeastern margin record glaciers reaching the shore or basin. NOAA archives the BDP-96 silica series with its age model. These records establish local conditions at dated sites.',
   'BDP-96 的生物成因硅记录显示，贝加尔湖地区在约 280 万至 260 万年前和 180 万至 160 万年前明显降温。湖盆东北缘较晚的更新世沉积与地貌还记录了冰川进入湖岸或湖盆。NOAA 存档提供 BDP-96 生物成因硅序列及年代模型。这些记录用于了解已测点的局地环境。',
   'Die biogene Kieselsäure im BDP-96-Kern zeigt ausgeprägte regionale Abkühlung vor 2,8–2,6 und 1,8–1,6 Mio. Jahren. Jüngere Ablagerungen und Geländeformen am Nordostrand belegen Gletscher bis zum Ufer oder in das Becken. NOAA archiviert die BDP-96-Reihe samt Altersmodell.',
   'Το βιογενές πυρίτιο BDP-96 δείχνει έντονη περιφερειακή ψύξη πριν από 2,8–2,6 και 1,8–1,6 εκατ. χρόνια. Νεότερα ιζήματα και γεωμορφές στα βορειοανατολικά δείχνουν ότι παγετώνες έφτασαν στην ακτή ή στη λεκάνη. Η NOAA αρχειοθετεί τη σειρά BDP-96 μαζί με το μοντέλο ηλικίας.',
  ],
  sources:[names.climate,names.silica,names.glacial,names.diatoms],
 },
 {
  id:'baikal-present-soundings',stage:'modern',older:.0117,younger:0,age:0,
  view:[deepest.longitude,deepest.latitude],zoom:26,locationKind:'sounding',
  title:['Lake Baikal today · bathymetric survey','现代贝加尔湖 · 实测湖底地形','Der heutige Baikalsee · bathymetrische Vermessung','Η σημερινή Βαϊκάλη · βαθυμετρική αποτύπωση'],
  summary:[
   'Soviet hydrographic soundings published in 1992 measured a maximum water depth of 1,642 m in the Central Basin. Russian survey institutions and the international INTAS team recompiled the soundings and later measurements for the published modern charts. This point is an observed depth below the lake surface.',
   '苏联水文测绘资料于 1992 年出版，记录中部湖盆的最大实测水深为 1642 米。俄罗斯测绘机构与国际 INTAS 团队重新处理原始测深，并汇入后续观测，制成现代湖底图。标记点的深度以现代湖面为基准。',
   'Die 1992 veröffentlichten sowjetischen Lotungen ergaben im Zentralbecken eine maximale Wassertiefe von 1.642 m. Russische Vermessungsstellen und das internationale INTAS-Team überarbeiteten diese Lotungen und ergänzten spätere Messungen für die heutigen Karten. Die Tiefe bezieht sich auf den Seespiegel.',
   'Οι σοβιετικές βυθομετρήσεις που δημοσιεύθηκαν το 1992 κατέγραψαν μέγιστο βάθος 1.642 μ. στην κεντρική λεκάνη. Ρωσικοί οργανισμοί και η διεθνής ομάδα INTAS επανεπεξεργάστηκαν τα δεδομένα και πρόσθεσαν νεότερες μετρήσεις στους σύγχρονους χάρτες. Το βάθος μετριέται από την επιφάνεια της λίμνης.',
  ],
  sources:[names.soundings,names.morphometry,names.bathymetry,names.contourMaps,names.archive],
 },
];
