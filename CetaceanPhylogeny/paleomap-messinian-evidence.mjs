import {polytonicGreek} from './greek-polytonic.mjs';

const chronology=['Krijgsman et al. (1999) · astronomical chronology','https://doi.org/10.1038/23231'];
const sorbas=['Manzi et al. (2013) · gypsum onset at Perales','https://doi.org/10.1111/ter.12038'];
const rhone=['Do Couto et al. (2024) · lower Rhône boreholes and seismic profiles','https://doi.org/10.1051/bsgf/2024015'];
const nile=['Barber (1981) · Proto-Nile seismic and well sections','https://doi.org/10.1016/0025-3227(81)90053-0'];
const rivers=['Madof et al. (2026) · Fig. 1, Fig. 4 and geomorphic analysis','https://doi.org/10.1038/s41561-026-01962-x'];
const riverData=['Madof et al. (2026) · original Fig. 1 orthoreferenced map','https://doi.org/10.6084/m9.figshare.31382929'];
const riverLicense=['Madof et al. (2026) · CC BY 4.0 license for Fig. 1 adaptation','https://creativecommons.org/licenses/by/4.0/'];
const menashe=['Madof, Bertoni & Lofi (2019) · seismic discovery of the Nahr Menashe','https://doi.org/10.1130/G45873.1'];
const sicily=['Londeix et al. (2007) · Eraclea Minoa and Capodarso dinocysts','https://doi.org/10.1016/j.geobios.2006.12.001'];
const dinocysts=['Grothe et al. (2018) · Paratethyan dinocyst migration','https://doi.org/10.1127/nos/2016/0340'];
const lions=['Bache et al. (2012) · Gulf of Lions seismic stratigraphy','https://doi.org/10.1111/j.1365-2117.2011.00521.x'];
const halite=['Aloisi et al. (2024) · chlorine isotopes in halite','https://doi.org/10.1038/s41467-024-53781-6'];
const dsdp374=['Deep Sea Drilling Project · Leg 42, Site 374 drilling report','https://deepseadrilling.org/42_1/volume/dsdp42pt1_05.pdf'];
const earlySea=['Popescu et al. (2021) · marine microfossils within Lago-Mare successions','https://cris.unibo.it/handle/11585/869835'];
const gssp=['International Commission on Stratigraphy · Zanclean GSSP','https://stratigraphy.org/gssps/zanclean'];
const icsChart=['International Commission on Stratigraphy · International Chronostratigraphic Chart','https://stratigraphy.org/chart/'];
const flood=['García-Castellanos et al. (2009) · Gibraltar seismic channel and flow model','https://doi.org/10.1038/nature08555'];
const noto=['Micallef et al. (2018) · Ionian seismic deposit and Noto Canyon','https://doi.org/10.1038/s41598-018-19446-3'];

const records=[
 {
  id:'messinian-sorbas',kind:'evaporite',older:5.971,younger:5.60,age:5.969,view:[-2.12,37.10],zoom:13,
  title:['Perales, Sorbas Basin · first gypsum','索尔瓦斯盆地佩拉莱斯剖面 · 首批石膏','Perales, Sorbas-Becken · erster Gips','Περάλες, λεκάνη Σόρβας · πρῶτος γύψος'],
  summary:[
   'The astronomical tie at Perales places initial sedimentary changes at 5.971 Ma and the first gypsum at 5.969 Ma. This marker locates the study basin. The display window represents the early gypsum phase, with later units and local gaps varying across the Mediterranean.',
   '佩拉莱斯剖面的天文调谐把沉积环境开始变化定在 5.971 Ma，首层石膏定在 5.969 Ma。标记定位研究盆地。年代带表示早期石膏阶段，地中海各地后续层序及局部沉积间断有所不同。',
   'Die astronomische Kalibrierung in Perales datiert die ersten Sedimentänderungen auf 5,971 Ma und den ersten Gips auf 5,969 Ma. Der Punkt markiert das Becken. Das Fenster bezeichnet die frühe Gipsphase; spätere Einheiten und Schichtlücken variieren regional.',
   'Ἡ ἀστρονομικὴ βαθμονόμηση στὸ Περάλες θέτει τὶς πρῶτες ἱζηματολογικὲς ἀλλαγὲς στὰ 5,971 Ma καὶ τὸν πρῶτο γύψο στὰ 5,969 Ma. Τὸ σημεῖο δείχνει τὴ λεκάνη. Τὸ διάστημα ἀντιστοιχεῖ στὴν πρώιμη φάση τοῦ γύψου.'
  ],
  sources:[sorbas,chronology],
 },
 {
  id:'messinian-ionian-halite',kind:'evaporite',older:5.60,younger:5.55,age:5.575,view:[18.196333,35.847833],zoom:12,
  coordinateBasis:'published-drill-site',
  title:['Ionian Abyssal Plain, Site 374 · deep-basin halite','爱奥尼亚深海平原 374 号钻孔 · 深海盆岩盐','Ionische Tiefseeebene, Site 374 · Tiefbecken-Halit','Ἰόνιο ἀβυσσικὸ πεδίο, Θέση 374 · ἁλίτης βαθείας λεκάνης'],
  summary:[
   'Drill cores contain halite from the top of the Ionian salt layer. Chlorine isotope comparisons across basins support a two-phase model, with eastern halite first accumulating under restricted exchange in a brine-filled basin, followed by major drawdown. The map date is the commonly used 5.60–5.55 Ma stage bracket for halite accumulation. Core and model constrain the change without fixing a uniquely dated shoreline.',
   '该钻孔穿过爱奥尼亚盐层顶部并取得岩盐岩芯。跨海盆氯同位素对比支持两阶段模型：东部海盆最初仍有卤水，在交换受限时积累岩盐，之后水位显著下降。地图使用岩盐沉积阶段常用的 5.60–5.55 Ma 地层范围。岩芯和模型联合约束水位变化，具体岸线位置与年代仍有不确定性。',
   'Bohrkerne enthalten Halit von der Oberseite des ionischen Salzlagers. Chlorisotope stützen ein zweiphasiges Modell: frühe Salzbildung in einem mit Sole gefüllten Ostbecken bei eingeschränktem Austausch, dann starke Absenkung. 5,60–5,55 Ma bezeichnet den üblichen Altersrahmen der Salzbildung.',
   'Οἱ πυρῆνες περιέχουν ἁλίτη ἀπὸ τὴν κορυφὴ τοῦ ἰονίου στρώματος ἅλατος. Τὰ ἰσότοπα χλωρίου στηρίζουν δύο φάσεις, πρώτα ἀπόθεση σὲ λεκάνη γεμάτη ἅλμη μὲ περιορισμένη ἀνταλλαγὴ καὶ ὕστερα μεγάλη πτῶση στάθμης. Τὰ 5,60–5,55 Ma ἀποτελοῦν τὸ συνήθως χρησιμοποιούμενο στρωματογραφικὸ πλαίσιο.'
  ],
  sources:[halite,dsdp374],
 },
 {
  id:'messinian-rhone',kind:'incision',older:5.60,younger:5.333,age:5.56,view:[4.69,44.32],zoom:12,
  title:['Tricastin · Rhône palaeocanyon','特里卡斯坦 · 罗讷河古峡谷','Tricastin · Rhône-Paläoschlucht','Τρικαστέν · παλαιοφαράγγι τοῦ Ῥοδανοῦ'],
  summary:[
   'Seismic profiles and boreholes near the lower Rhône trace a buried late Messinian canyon beneath Zanclean infill. Its incised floor is a geological surface. Measured burial depths also reflect later tectonics and sedimentation; a basin-wide sea-level curve cannot be recovered from them alone. The marker locates the Tricastin study area.',
   '罗讷河下游的地震剖面和钻孔追踪到赞克尔期充填层下的晚墨西拿期古峡谷。峡谷底是实测侵蚀面。埋深还受后续构造和沉积影响，不能单凭埋深推算全盆海平面。该点标示特里卡斯坦研究区。',
   'Seismische Profile und Bohrungen an der unteren Rhône zeigen eine spätmessinische Schlucht unter zancleischer Füllung. Ihre heutige Tiefe spiegelt auch spätere Tektonik und Sedimentation wider. Der Punkt markiert das Untersuchungsgebiet im Tricastin.',
   'Σεισμικὲς τομὲς καὶ γεωτρήσεις στὸν κάτω Ῥοδανὸ δείχνουν ὑστερομεσσήνιο φαράγγι κάτω ἀπὸ ζάνκλεια πλήρωση. Τὸ σημερινὸ βάθος ἐπηρεάζεται καὶ ἀπὸ μεταγενέστερη τεκτονικὴ καὶ ἱζηματογένεση. Τὸ σημεῖο δείχνει τὸ Τρικαστέν.'
  ],
  sources:[rhone,chronology],
 },
 {
  id:'messinian-nile',kind:'incision',older:5.59,younger:5.333,age:5.50,view:[31.28,31.55],zoom:12,
  title:['Nile Delta · buried Proto-Nile valley','尼罗河三角洲 · 埋藏的古尼罗河河谷','Nildelta · verschüttetes Proto-Niltal','Δέλτα τοῦ Νείλου · θαμμένη κοιλάδα τοῦ πρωτο-Νείλου'],
  summary:[
   'Seismic profiles and wells constrain a late Messinian erosion surface and buried river meanders. The dates on the map are a regional stratigraphic bracket for the valley record. Present burial depth and river alignment do not date the incision or set a Mediterranean-wide shoreline.',
   '地震剖面和钻孔约束了晚墨西拿期侵蚀面和埋藏河曲。地图年代带是此河谷记录的区域地层约束。今日的埋深与河道走向不足以定出下切日期或地中海统一岸线。',
   'Seismik und Bohrungen belegen eine spätmessinische Erosionsfläche und verschüttete Flussmäander. Die Altersangaben sind ein regionaler stratigraphischer Rahmen. Heutige Grabentiefe und Flusslauf liefern allein kein genaues Alter und keine mediterranweite Küstenlinie.',
   'Σεισμικὲς τομὲς καὶ γεωτρήσεις τεκμηριώνουν ὑστερομεσσήνια ἐπιφάνεια διαβρώσεως καὶ θαμμένους μαιάνδρους. Οἱ ἡλικίες ἀποτελοῦν περιφερειακὸ στρωματογραφικὸ πλαίσιο. Τὸ σημερινὸ βάθος καὶ ἡ κοίτη δὲν ὁρίζουν ἡλικία ἢ ἀκτογραμμὴ ὅλης τῆς Μεσογείου.'
  ],
  sources:[nile,chronology,rivers],
 },
 {
  id:'messinian-handere',kind:'freshwater',older:5.45,younger:5.333,age:5.35,view:[34.53,36.22],zoom:12,
  title:['Adana–Cilicia · Handere sediment sink','阿达纳—奇里乞亚 · 汉代雷沉积汇','Adana–Kilikien · Handere-Sedimentsenke','Ἄδανα–Κιλικία · καταβόθρα ἱζημάτων Χαντερέ'],
  summary:[
   'The Handere accumulation constrains late Messinian sediment delivery north of Cyprus. Madof and colleagues infer a palaeo-Karasu catchment draining toward Adana and Cilicia during the 5.45–5.33 Ma interval. The deposit is a study constraint, and the alternative upstream routes in the authors’ Fig. 1 are model interpretations.',
   '汉代雷堆积体约束了塞浦路斯以北的晚墨西拿期沉积物输入。Madof 等推断，约 5.45–5.33 Ma，古卡拉苏流域向阿达纳和奇里乞亚排水。沉积体提供实物约束，原论文图 1 中的上游路线是多种模型解释。',
   'Die Handere-Ablagerung belegt spätmessinischen Sedimenteintrag nördlich von Zypern. Madof et al. rekonstruieren für 5,45–5,33 Ma ein Paläo-Karasu-Einzugsgebiet nach Adana und Kilikien. Die alternativen Oberläufe in Abb. 1 sind Modellinterpretationen.',
   'Τὰ ἱζήματα Χαντερὲ τεκμηριώνουν ὑστερομεσσήνια τροφοδοσία βορείως τῆς Κύπρου. Οἱ Madof κ.ά. ἀνασυνθέτουν λεκάνη τοῦ παλαιο-Καρασοῦ πρὸς τὰ Ἄδανα καὶ τὴν Κιλικία κατὰ τὰ 5,45–5,33 Ma. Οἱ ἐναλλακτικὲς διαδρομὲς τῆς Εἰκ. 1 εἶναι ἑρμηνεῖες μοντέλου.'
  ],
  sources:[rivers,riverData],
 },
 {
  id:'messinian-nahr-menashe',kind:'freshwater',older:5.45,younger:5.333,age:5.35,view:[34.72,33.95],zoom:12,
  title:['Levant Basin · Nahr Menashe sediment sink','黎凡特海盆 · 纳赫尔梅纳舍沉积汇','Levantebecken · Nahr-Menashe-Sedimentsenke','Λεκάνη Λεβάντε · καταβόθρα ἱζημάτων Ναχρ Μενασέ'],
  summary:[
   'Seismic mapping traces offshore erosional channels and deposits south of Cyprus. Madof and colleagues infer a palaeo-Murat source routed through several possible southern Anatolian corridors before the end of the crisis. The marker locates the offshore study area. Fig. 1 shows the route uncertainty and Fig. 4 distinguishes the sediment sinks.',
   '地震资料在塞浦路斯以南追踪到海底侵蚀河道与沉积体。Madof 等推断，危机末期古穆拉特源区经安纳托利亚南部若干可能通道输送沉积物。该点定位外海研究区。原论文图 1 显示河道不确定性，图 4 区分各沉积汇。',
   'Seismische Kartierung zeigt Erosionsrinnen und Ablagerungen südlich von Zypern. Madof et al. leiten einen Paläo-Murat-Abfluss über mehrere mögliche Korridore Südanatoliens ab. Der Punkt markiert das Offshore-Untersuchungsgebiet. Abb. 1 zeigt die Unsicherheit.',
   'Ἡ σεισμικὴ χαρτογράφηση δείχνει διαβρωτικὲς κοίτες καὶ ἱζήματα νοτίως τῆς Κύπρου. Οἱ Madof κ.ά. συνδέουν τὴν τροφοδοσία μὲ τὸν παλαιο-Μουράτ, διὰ ἐναλλακτικῶν διαδρομῶν στὴ νότια Ἀνατολία. Τὸ σημεῖο δείχνει τὴ θαλάσσια περιοχὴ μελέτης.'
  ],
  sources:[menashe,rivers,riverData],
 },
 {
  id:'messinian-gulf-of-lions',kind:'shoreline',older:5.56,younger:5.46,age:5.46,view:[4.22,42.60],zoom:12,
  title:['Gulf of Lions · drowned shelf margin','利翁湾 · 淹没的陆架边缘','Golfe du Lion · überfluteter Schelfrand','Κόλπος τοῦ Λέοντος · κατακλυσμένο ὅριο τῆς ὑφαλοκρηπίδας'],
  summary:[
   'Mapping of seismic surfaces distinguishes erosion from transgressive deposits. The two-step reflooding interpretation assigns an uncertain start near 5.56 Ma and dates its second step to about 5.46 Ma. A local transgressive surface admits earlier marine ingress. The marker locates the survey region and has no shoreline width.',
   '地震界面制图区分了侵蚀面与海侵沉积。原研究的两阶段回灌解释把第一阶段的推测起点定在约 5.56 Ma，第二阶段定在约 5.46 Ma。局部海侵面支持较早的海水进入。地图点标示调查区，无岸线宽度含义。',
   'Seismische Kartierung unterscheidet Erosion und Transgressionsablagerungen. Die zweistufige Deutung setzt den unsicheren Beginn bei etwa 5,56 Ma und den zweiten Schritt bei etwa 5,46 Ma an. Der Punkt markiert das Untersuchungsgebiet.',
   'Ἡ σεισμικὴ χαρτογράφηση διακρίνει τὴ διάβρωση ἀπὸ τὴν ἐπίκλυση. Ἡ διφασικὴ ἑρμηνεία θέτει ἀβέβαιη ἀρχὴ περὶ τὰ 5,56 Ma καὶ δεύτερο στάδιο περὶ τὰ 5,46 Ma. Τὸ σημεῖο δηλοῖ τὴν περιοχὴ μελέτης.'
  ],
  sources:[lions,earlySea,flood],
 },
 {
  id:'messinian-lago-mare',kind:'freshwater',older:5.42,younger:5.333,age:5.38,view:[13.31,37.42],zoom:13,
  title:['Southern Sicily · Lago-Mare facies','西西里岛南部 · 湖海相','Südsizilien · Lago-Mare-Fazies','Νότια Σικελία · φάσεις Lago-Mare'],
  summary:[
   'Fossil dinoflagellate assemblages and facies in Sicilian sections record variable salinity and restricted or brackish episodes toward the end of the Messinian. Other assemblages support marine incursions. The regional display window combines those observations with terminal Messinian stratigraphy. The location is a study locator, and individual facies are site-specific.',
   '西西里地层的甲藻化石组合和沉积相显示，墨西拿期末存在盐度波动与受限或半咸水阶段。另一些组合支持海水间歇进入。年代带结合这些记录和墨西拿期末地层序列，具体沉积相以各剖面为准。',
   'Dinoflagellaten und Fazies in sizilianischen Profilen belegen wechselnde Salinität und zeitweise brackische oder eingeschränkte Verhältnisse. Andere Vergesellschaftungen stützen marine Vorstöße. Das Zeitfenster folgt der regionalen Stratigraphie am Ende des Messiniums.',
   'Στρωματογραφικὲς τομὲς τῆς Σικελίας περιέχουν δινομαστιγωτὰ καὶ φάσεις ποικίλης ἁλμυρότητος, καὶ κατά τόπους ὑφάλμυρα περιβάλλοντα. Ἄλλες συναθροίσεις στηρίζουν θαλάσσιες διεισδύσεις. Τὸ χρονικὸ διάστημα ἀκολουθεῖ τὴν περιφερειακὴ στρωματογραφία.'
  ],
  sources:[sicily,dinocysts,earlySea,chronology],
 },
 {
  id:'messinian-gibraltar-reconnection',kind:'gateway',certainty:'inferred',older:5.333,younger:5.333,age:5.333,view:[-5.67,35.98],zoom:13,
  title:['Gibraltar · rapid Atlantic reflooding hypothesis','直布罗陀 · 大西洋快速回灌假说','Gibraltar · Hypothese einer raschen Atlantikflutung','Γιβραλτάρ · ὑπόθεση ταχείας κατακλύσεως ἀπὸ τὸν Ἀτλαντικό'],
  summary:[
   'A buried channel across the strait and a flow model support a possible rapid terminal Atlantic inflow at the Miocene–Pliocene transition. The age shown is the 5.333 Ma stage boundary. Seismic and microfossil records also admit earlier exchange. Proposed water levels, the inflow sequence and the flood volume remain model-dependent.',
   '海峡下的埋藏水道与流动模型支持中新世—上新世之交可能发生一次快速的大西洋末期回灌。图示年龄是 5.333 Ma 地层界线。地震与微体化石资料也容许更早的海水交换。水位、回灌顺序和洪流规模仍取决于模型。',
   'Eine verschüttete Rinne und ein Strömungsmodell stützen einen möglichen raschen Atlantikeinstrom am Miozän–Pliozän-Übergang. Angezeigt wird die Stufengrenze bei 5,333 Ma. Seismik und Mikrofossilien lassen früheren Austausch zu. Wasserstand, Abfolge und Volumen bleiben modellabhängig.',
   'Μία θαμμένη κοίτη καὶ ἕνα ὁμοίωμα ῥοῆς στηρίζουν πιθανὴ ταχεῖα εἰσροὴ ἀπὸ τὸν Ἀτλαντικό. Τὸ ὅριο Μειοκαίνου–Πλειοκαίνου τίθεται στὰ 5,333 Ma. Σεισμικὰ καὶ μικροπαλαιοντολογικὰ δεδομένα ἐπιτρέπουν προγενέστερη ἀνταλλαγή.'
  ],
  sources:[flood,icsChart,lions,earlySea,halite],
 },
 {
  id:'messinian-noto',kind:'gateway',certainty:'inferred',older:5.333,younger:5.333,age:5.333,view:[15.30,36.77],zoom:13,
  title:['Noto Canyon · eastern basin reflooding evidence','诺托海底峡谷 · 东地中海回灌证据','Noto-Canyon · Hinweise auf die Flutung des Ostbeckens','Φαράγγι Νότο · τεκμήρια κατακλύσεως τῆς ἀνατολικῆς λεκάνης'],
  summary:[
   'Seismic profiles show a reworked sediment body offshore southeastern Sicily. Its position and geometry support an interpretation as a flood deposit downstream of the Sicily sill. The exact lag relative to the Gibraltar inflow and the contemporaneous extent of water are model-dependent.',
   '西西里岛东南外海地震剖面揭示再搬运沉积体。位置及形态支持其为西西里海槛下游洪流沉积的解释。与直布罗陀入流的时差和同期水域范围仍取决于模型。',
   'Seismik zeigt einen umgelagerten Sedimentkörper südöstlich Siziliens. Lage und Geometrie stützen die Deutung als Flutablagerung unterhalb der Sizilienschwelle. Zeitabstand zum Einstrom bei Gibraltar und Wasserausdehnung sind modellabhängig.',
   'Σεισμικὲς τομὲς δείχνουν μεταφερμένο ἱζηματογενὲς σῶμα νοτιοανατολικὰ τῆς Σικελίας. Ἡ θέση καὶ ἡ γεωμετρία στηρίζουν ἑρμηνεία ἀποθέσεως ἀπὸ κατακλυσμὸ πέρα ἀπὸ τὸ κατώφλι τῆς Σικελίας.'
  ],
  sources:[noto,icsChart],
 },
 {
  id:'messinian-zanclean-gssp',kind:'boundary',older:5.333,younger:5.333,age:5.333,view:[13.280556,37.391667],zoom:14,
  coordinateBasis:'published-section',
  title:['Eraclea Minoa · Zanclean GSSP','埃拉克莱阿米诺阿 · 赞克尔阶界线层型','Eraclea Minoa · GSSP des Zancleums','Ἡράκλεια Μινῴα · διεθνὲς ὅριο τοῦ Ζανκλείου'],
  summary:[
   'The official Zanclean boundary point lies at the base of the Trubi Formation at 5.333 Ma. This coordinate locates a published section and anchors a stratigraphic age. Timing and duration of individual reconnection processes are established from independent evidence.',
   '国际标准赞克尔阶底界位于特鲁比组底部，年龄 5.333 Ma。坐标指向正式层型剖面，用于锚定地层年代。各地海域重新连通过程的时间和历时，需结合独立记录。',
   'Der internationale Grenzpunkt des Zancleums liegt an der Basis der Trubi-Formation bei 5,333 Ma. Die Koordinate gibt das publizierte Referenzprofil an. Dauer und Abfolge der einzelnen Verbindungsereignisse folgen aus unabhängigen Belegen.',
   'Τὸ διεθνὲς ὅριο τοῦ Ζανκλείου βρίσκεται στὴ βάση τοῦ σχηματισμοῦ Trubi στὰ 5,333 Ma. Οἱ συντεταγμένες δείχνουν τὴν ἐπίσημη τομή. Ἡ διάρκεια τῶν ἐπεισοδίων ἐπανασυνδέσεως ἐκτιμᾶται ἀπὸ ἀνεξάρτητα τεκμήρια.'
  ],
  sources:[gssp,icsChart,chronology],
 },
 {
  id:'messinian-karasu-corridor',kind:'channel',certainty:'inferred',older:5.45,younger:5.333,age:5.35,view:[37.70,38.65],zoom:8,
  coordinateBasis:'digitized-study-map',
  coordinates:[
   [41.53,40.26],[41.37,40.11],[41.24,40.00],[40.73,39.92],[40.59,39.94],[40.28,39.93],
   [40.14,39.86],[40.26,39.72],[40.11,39.56],[39.80,39.60],[39.52,39.69],[39.17,39.64],
   [38.80,39.54],[38.43,39.43],[38.28,39.36],[37.99,39.40],[37.74,39.32],[37.46,39.21],
   [37.17,39.04],[36.79,39.08],[36.59,39.00],[36.46,39.00],[36.46,38.77],[36.23,38.66],
   [36.04,38.54],[35.90,38.23],[35.63,38.23],[35.53,38.02],[35.44,37.76],[35.57,37.63],
   [35.48,37.37],[35.26,37.19],[35.31,36.88],[35.01,36.77],[34.80,36.69],[34.54,36.49],
   [34.67,36.36],[34.41,36.23],[34.23,36.11]
  ],
  title:['Palaeo-Karasu · inferred river corridor','古卡拉苏河 · 推测河道廊道','Paläo-Karasu · rekonstruierter Flusskorridor','Παλαιο-Καρασοῦ · ἑρμηνευμένη ποτάμια διαδρομή'],
  summary:[
   'The proposed corridor fed the Handere accumulation from about 5.45 to 5.33 Ma. The displayed line simplifies the centre route of Madof et al. (2026), Fig. 1a, in the study’s modern geographic frame. The original map includes a wider lateral uncertainty zone and documents the structural constraints.',
   '推测河道约在 5.45–5.33 Ma 向汉代雷沉积汇输送物质。虚线从 Madof 等（2026）图 1a 的中心线路简化描绘，沿用论文的现代地理坐标框架。横向不确定区和构造约束见原图。',
   'Der vorgeschlagene Korridor speiste von etwa 5,45 bis 5,33 Ma die Handere-Ablagerung. Die Linie vereinfacht die Mittelroute aus Madof et al. (2026), Abb. 1a, in heutigen geografischen Koordinaten. Die Originalkarte zeigt den breiteren Unsicherheitsbereich.',
   'Ἡ προτεινόμενη διαδρομὴ τροφοδοτοῦσε τὰ ἱζήματα Χαντερὲ περὶ τὰ 5,45–5,33 Ma. Ἡ γραμμὴ ἁπλοποιεῖ τὴν κεντρικὴ διαδρομὴ τῆς Εἰκ. 1a τῶν Madof κ.ά. (2026) σὲ σημερινὲς συντεταγμένες. Ὁ ἀρχικὸς χάρτης δείχνει τὴ ζώνη ἀβεβαιότητος.'
  ],
  sources:[rivers,riverData,riverLicense],
 },
 {
  id:'messinian-murat-corridor',kind:'channel',certainty:'inferred',older:5.43,younger:5.333,age:5.35,view:[38.45,37.65],zoom:8,
  coordinateBasis:'digitized-study-map',
  coordinates:[
   [43.52,39.36],[43.68,39.54],[43.31,39.67],[43.04,39.70],[42.84,39.53],[42.63,39.44],
   [42.53,39.18],[42.23,39.14],[41.79,39.02],[41.57,39.07],[41.50,38.87],[41.16,38.86],
   [40.97,38.90],[40.74,38.86],[40.43,38.71],[40.11,38.76],[39.86,38.69],[39.53,38.64],
   [39.39,38.82],[39.03,38.90],[38.74,38.83],[38.39,38.73],[38.34,38.50],[38.19,38.49],
   [37.94,38.18],[37.69,38.00],[37.68,37.84],[37.41,37.62],[37.10,37.37],[36.84,37.37],
   [36.62,36.86],[36.61,36.72],[36.41,36.50],[36.23,36.27],[36.38,36.19],[36.36,35.92],
   [36.03,35.68],[35.84,35.47],[35.73,35.26],[35.71,35.03],[35.60,34.84],[35.54,34.59],
   [35.36,34.33]
  ],
  title:['Palaeo-Murat · inferred route to the Levant','古穆拉特河 · 通向黎凡特的推测河道','Paläo-Murat · rekonstruierter Abfluss in die Levante','Παλαιο-Μουράτ · ἑρμηνευμένη διαδρομὴ πρὸς τὴ Λεβάντε'],
  summary:[
   'The authors infer redirection onto the African Plate around 5.43 Ma and continued discharge until about 5.33 Ma. The line simplifies their Fig. 1a route in modern geographic coordinates and ends at the edge of the source map. The original map and article give alternative routes and earlier discharge constraints.',
   '原研究推断，河流在约 5.43 Ma 改道进入非洲板块，持续排水至约 5.33 Ma。虚线按该论文图 1a 的现代地理坐标简化，终点止于原图边界。其他可能路线与更早的排水约束见原图及正文。',
   'Die Autoren erschließen eine Umlenkung auf die Afrikanische Platte um 5,43 Ma und Abfluss bis etwa 5,33 Ma. Die Linie vereinfacht Abb. 1a in heutigen geografischen Koordinaten und endet am Kartenrand. Die Originalstudie beschreibt alternative Routen.',
   'Οἱ συγγραφεῖς συμπεραίνουν ἐκτροπὴ πρὸς τὴν Ἀφρικανικὴ πλάκα περὶ τὰ 5,43 Ma καὶ ἀπορροὴ ἕως περὶ τὰ 5,33 Ma. Ἡ γραμμὴ ἁπλοποιεῖ τὴν Εἰκ. 1a σὲ σημερινὲς συντεταγμένες καὶ τελειώνει στὸ ὅριο τοῦ χάρτου.'
  ],
  sources:[rivers,riverData,riverLicense],
 },
];

function localized([en,zh,de,el]){
 return [en,zh,de,polytonicGreek(el)];
}

const localizedRecords=records.map(({title,summary,certainty='evidence',coordinateBasis='study-area',...record})=>({
 ...record,layer:'messinian',certainty,coordinateBasis,title:localized(title),summary:localized(summary),
}));

export const messinianStudies=localizedRecords.map(({coordinates,...study})=>study);

export const messinianGeometry={
 type:'FeatureCollection',
 features:localizedRecords.map(({id,view,coordinates,kind,certainty,coordinateBasis,older,younger,title,summary,sources})=>({
   type:'Feature',geometry:coordinates?{type:'LineString',coordinates}:{type:'Point',coordinates:view},
   properties:{id,kind,certainty,coordinateBasis,older,younger,title,note:summary,sources},
 })),
};

export const messinianRegion={
 name:localized(['Messinian Mediterranean','墨西拿期地中海','Messinisches Mittelmeer','Μεσσήνιος Μεσόγειος']),
 data:messinianGeometry,
};
