export const mapLocales = ['zh','en','de','el'];

const copy = {
 copyCoordinates:['复制经纬度','Copy coordinates','Koordinaten kopieren','Αντιγραφή συντεταγμένων'],
 arcgis:['在 ArcGIS 中定位','Open in ArcGIS','In ArcGIS öffnen','Άνοιγμα στο ArcGIS'],
 arcgisDiscovery:['在 ArcGIS 中查看现代发现地','Modern discovery site in ArcGIS','Heutiger Fundort in ArcGIS','Σημερινή θέση ευρήματος στο ArcGIS'],
 zoomLimit:['缩放会递归细化坐标网格。超深层使用局部坐标网格，地形原始格距为 0.1°。ArcGIS 使用现代底图。','Zoom recursively refines the coordinate grid. Deep levels use local map coordinates. Original terrain spacing is 0.1°. ArcGIS uses a modern basemap.','Zoomen verfeinert das Gradnetz. Das ursprüngliche Geländeraster beträgt 0,1°. ArcGIS zeigt eine moderne Grundkarte.','Η μεγέθυνση πυκνώνει το πλέγμα. Το αρχικό ανάγλυφο έχει βήμα 0,1°. Το ArcGIS χρησιμοποιεί σύγχρονο υπόβαθρο.'],
 coordinateGrid:['网格间距 · 经度 {longitude}° · 纬度 {latitude}°','Grid spacing · longitude {longitude}° · latitude {latitude}°','Gitterabstand · Länge {longitude}° · Breite {latitude}°','Βήμα πλέγματος · μήκος {longitude}° · πλάτος {latitude}°'],
 coordinateModern:['WGS84 · 经度 {longitude}° · 纬度 {latitude}°','WGS84 · longitude {longitude}° · latitude {latitude}°','WGS84 · Länge {longitude}° · Breite {latitude}°','WGS84 · μήκος {longitude}° · πλάτος {latitude}°'],
 coordinatePaleo:['古地理坐标 · 经度 {longitude}° · 纬度 {latitude}°','Paleo coordinates · longitude {longitude}° · latitude {latitude}°','Paläokoordinaten · Länge {longitude}° · Breite {latitude}°','Παλαιοσυντεταγμένες · μήκος {longitude}° · πλάτος {latitude}°'],
 coordinatesCopied:['已复制经度和纬度','Longitude and latitude copied','Längen- und Breitengrad kopiert','Το μήκος και το πλάτος αντιγράφηκαν'],
 copyUnavailable:['无法访问剪贴板，请选择显示的坐标。','Clipboard unavailable. Select the displayed coordinates to copy them.','Zwischenablage nicht verfügbar. Die angezeigten Koordinaten lassen sich markieren.','Το πρόχειρο δεν είναι διαθέσιμο. Επιλέξτε τις εμφανιζόμενες συντεταγμένες.'],
 findAndLocate:['定位','Locate','Orten','Εντοπισμός'],
 geologicalInterval:['定位年代所在的地质时段','Geological interval at mapped age','Geologischer Abschnitt am dargestellten Alter','Γεωλογικό διάστημα στη χαρτογραφημένη ηλικία'],
 speciesContext:['物种与演化证据','Species and evolutionary evidence','Art und Evolutionsevidenz','Είδος και εξελικτικά στοιχεία'],
 speciesSource:['物种资料来源','Species profile source','Quelle des Artprofils','Πηγή του προφίλ είδους'],
 tohoraonepuPlacement:['原论文将该物种归入凯克诺齿鲸科，位于所取样龙王鲸类的冠向一侧、现代鲸类冠群之外。该科的分支支持较弱。','The published trees place this species in Kekenodontidae, crownward of the sampled basilosaurids and outside Neoceti. Support for Kekenodontidae is weak.','In den publizierten Stammbäumen gehört die Art zu den Kekenodontidae, näher an der Kronengruppe als die untersuchten Basilosauriden und außerhalb der Neoceti. Die Kekenodontidae sind schwach gestützt.','Στα δημοσιευμένα δέντρα το είδος ανήκει στα Kekenodontidae, πιο κοντά στην ομάδα στέμματος από τους δειγματοληπτημένους βασιλοσαυρίδες και εκτός των Neoceti. Η υποστήριξη των Kekenodontidae είναι ασθενής.'],
 speciationAge:['化石年龄范围为已知记录。该物种分化的确切时间仍不确定。','The fossil interval dates the known record. The exact time of speciation remains uncertain.','Das Fossilintervall datiert den bekannten Fund. Die genaue Zeit der Artbildung bleibt unsicher.','Το διάστημα χρονολογεί το γνωστό απολίθωμα. Η ακριβής στιγμή ειδογένεσης παραμένει αβέβαιη.'],
 lineageInAtlas:['在图谱中查看演化位置','View evolutionary placement in the atlas','Position im Evolutionsatlas anzeigen','Προβολή εξελικτικής θέσης στον άτλαντα'],
 readFossil:['查看 {taxon} 化石与演化资料','View fossil and evolutionary details for {taxon}','Fossil- und Evolutionsdetails zu {taxon} anzeigen','Στοιχεία απολιθώματος και εξέλιξης για {taxon}'],
 closeFossil:['关闭','Close','Schließen','Κλείσιμο'],
 title:['新生代古地理重建','Cenozoic paleogeography','Paläogeografie des Känozoikums','Παλαιογεωγραφία του Καινοζωικού'],
 skip:['跳到交互地图','Skip to interactive map','Zur interaktiven Karte','Μετάβαση στον διαδραστικό χάρτη'],
 navigation:['页面导航','Page navigation','Seitennavigation','Πλοήγηση στη σελίδα'],
 language:['语言','Language','Sprache','Γλώσσα'],
 atlas:['演化图谱','Evolution atlas','Evolutionsatlas','Άτλαντας εξέλιξης'],
 score:['演化声谱','Evolution in sound','Evolution als Klang','Η εξέλιξη σε ήχους'],
 methods:['数据与方法','Data and methods','Daten und Methoden','Δεδομένα και μέθοδοι'],
 kicker:['始新世至今 · 古地理重建','Eocene to present · Paleogeography','Eozän bis heute · Paläogeografie','Ηώκαινο έως σήμερα · Παλαιογεωγραφία'],
 headline:['古海洋与化石发现地','Ancient oceans and fossil localities','Urmeere und Fossilfundorte','Αρχαίοι ωκεανοί και θέσεις απολιθωμάτων'],
 intro:['从距今 5500 万年至今，在古高程与海底深度上对照鲸类化石的古坐标和现代发现地。','Compare cetacean fossil paleocoordinates and modern discovery sites against reconstructed elevations and seafloor depths from 55 million years ago to the present.','Vergleichen Sie Paläokoordinaten und heutige Fundorte von Walfossilien mit der rekonstruierten Geländehöhe und Meeresbodentiefe von vor 55 Millionen Jahren bis heute.','Συγκρίνετε τις παλαιοσυντεταγμένες και τις σημερινές θέσεις ευρημάτων κητωδών με ανακατασκευές του υψομέτρου και του βάθους του πυθμένα από τα 55 εκατ. χρόνια έως σήμερα.'],
 map:['古地理地图','Paleogeographic map','Paläogeografische Karte','Παλαιογεωγραφικός χάρτης'],
 coordinates:['地图坐标','Map coordinates','Kartenkoordinaten','Συντεταγμένες χάρτη'],
 paleo:['古地理','Paleogeography','Paläogeografie','Παλαιογεωγραφία'],
 modern:['现代发现地','Modern localities','Heutige Fundorte','Σημερινές θέσεις'],
 projection:['地图投影','Map projection','Kartenprojektion','Προβολή χάρτη'],
 flat:['等面积地图','Equal-area map','Flächentreue Karte','Ισοεμβαδικός χάρτης'],
 globe:['三维球面','Spherical globe','3D-Globus','Τρισδιάστατη υδρόγειος'],
 reset:['重置视角','Reset view','Ansicht zurücksetzen','Επαναφορά προβολής'],
 interactive:['交互地图，方向键平移，正负号缩放','Interactive map. Use arrow keys to pan and plus or minus to zoom.','Interaktive Karte. Mit Pfeiltasten verschieben, mit Plus oder Minus zoomen.','Διαδραστικός χάρτης. Μετακίνηση με τα βέλη και μεγέθυνση με συν ή πλην.'],
 loadingGrid:['正在读取古地理网格…','Loading paleogeographic grids…','Paläogeografische Raster werden geladen…','Φόρτωση παλαιογεωγραφικών πλεγμάτων…'],
 zoom:['地图缩放','Map zoom','Kartenzoom','Μεγέθυνση χάρτη'],
 zoomIn:['放大','Zoom in','Vergrößern','Μεγέθυνση'],
 zoomOut:['缩小','Zoom out','Verkleinern','Σμίκρυνση'],
 relief:['高程与海深（米）','Elevation and depth (m)','Höhe und Tiefe (m)','Υψόμετρο και βάθος (μ.)'],
 fossil:['化石发现地','Fossil locality','Fossilfundort','Θέση απολιθώματος'],
 age:['重建年代','Reconstruction age','Rekonstruktionsalter','Ηλικία ανακατασκευής'],
 intervals:['地质年代区间','Geological intervals','Geologische Zeitintervalle','Γεωλογικά διαστήματα'],
 ageAria:['距今年代，以百万年为单位','Age in millions of years before present','Alter in Millionen Jahren vor heute','Ηλικία σε εκατομμύρια χρόνια πριν από σήμερα'],
 play:['播放','Play','Abspielen','Αναπαραγωγή'],
 pause:['暂停','Pause','Pause','Παύση'],
 loadingPlayback:['正在准备播放所需的切片…','Preparing map playback…','Wiedergabe wird vorbereitet…','Προετοιμασία αναπαραγωγής χάρτη…'],
 playbackError:['部分切片加载失败。请重新点击播放。','Some source maps could not load. Press Play to retry.','Einige Quellkarten konnten nicht geladen werden. Erneut auf Abspielen klicken.','Ορισμένοι χάρτες δεν φορτώθηκαν. Πατήστε Αναπαραγωγή για νέα προσπάθεια.'],
 step:['取样步长','Sampling step','Abtastschritt','Βήμα δειγματοληψίας'],
 step100k:['10 万年','100,000 years','100.000 Jahre','100.000 έτη'],
 step10k:['1 万年','10,000 years','10.000 Jahre','10.000 έτη'],
 step100:['100 年','100 years','100 Jahre','100 έτη'],
 ageMa:['距今年代（Ma）','Age (Ma)','Alter (Ma)','Ηλικία (Ma)'],
 extent:['时间范围','Time span','Zeitraum','Χρονικό εύρος'],
 miocene:['兰盖期至托尔托纳期','Langhian through Tortonian','Langhium bis Tortonium','Λάγγιο έως Τορτόνιο'],
 all:['完整范围 · 55 Ma 至今','Full range · 55 Ma to present','Gesamter Zeitraum · 55 Ma bis heute','Πλήρες εύρος · 55 Ma έως σήμερα'],
 sourceMaps:['官方原始切片','Original source maps','Originale Quellkarten','Αρχικοί χάρτες πηγής'],
 anchor:['官方原始切片','Original PALEOMAP slice','Originale PALEOMAP-Zeitscheibe','Αρχικό στιγμιότυπο PALEOMAP'],
 interpolation:['在 {older} 和 {younger} 之间插值','Interpolated between {older} and {younger}','Interpolation zwischen {older} und {younger}','Παρεμβολή μεταξύ {older} και {younger}'],
 awaiting:['等候原始切片','Waiting for source maps','Warte auf Quellkarten','Αναμονή χαρτών πηγής'],
 layers:['重建图层','Reconstruction layers','Rekonstruktionsebenen','Επίπεδα ανακατασκευής'],
 method:['时间插值','Time interpolation','Zeitliche Interpolation','Χρονική παρεμβολή'],
 variational:['约束变分插值','Constrained variational interpolation','Beschränkte Variationsinterpolation','Μεταβολική παρεμβολή με περιορισμούς'],
 linear:['线性插值','Linear interpolation','Lineare Interpolation','Γραμμική παρεμβολή'],
 terrainLayer:['地形显示','Terrain layer','Geländeebene','Επίπεδο αναγλύφου'],
 terrain:['高程与海深','Elevation and depth','Höhe und Tiefe','Υψόμετρο και βάθος'],
 difference:['变分与线性差值','Variational–linear difference','Differenz zwischen Variations- und linearer Interpolation','Διαφορά μεταβολικής και γραμμικής παρεμβολής'],
 differenceMetres:['两种插值的绝对差（米）','Absolute difference (m)','Absolute Differenz (m)','Απόλυτη διαφορά (μ.)'],
 graticule:['显示经纬网','Show graticule','Gradnetz anzeigen','Εμφάνιση καννάβου συντεταγμένων'],
 cadence:['官方切片间隔为 500 万年。较细步长细分插值画面，源资料决定地质年代的不确定性。','Source maps are 5 million years apart. Finer steps sample the interpolation. The source evidence still governs geological uncertainty.','Die Quellkarten liegen 5 Millionen Jahre auseinander. Feinere Schritte tasten die Interpolation ab. Die geologische Unsicherheit ergibt sich aus den Quelldaten.','Οι χάρτες πηγής απέχουν 5 εκατ. χρόνια. Τα μικρότερα βήματα δειγματοληπτούν την παρεμβολή. Τα δεδομένα πηγής καθορίζουν τη γεωλογική αβεβαιότητα.'],
 discoveries:['化石发现地区','Fossil discovery regions','Fossilfundregionen','Περιοχές εύρεσης απολιθωμάτων'],
 find:['查找物种或属','Find a species or genus','Art oder Gattung suchen','Αναζήτηση είδους ή γένους'],
 searchPlaceholder:['中文名或学名','Scientific or Chinese name','Wissenschaftlicher oder chinesischer Name','Επιστημονική ή κινεζική ονομασία'],
 country:['发现国家或地区','Discovery country or region','Fundland oder -region','Χώρα ή περιοχή εύρεσης'],
 allCountries:['全部国家或地区','All countries and regions','Alle Länder und Regionen','Όλες οι χώρες και περιοχές'],
 activeOnly:['仅显示所选年代相交的记录','Only records overlapping the selected age','Nur Funde, die das gewählte Alter einschließen','Μόνο ευρήματα που συμπίπτουν με την επιλεγμένη ηλικία'],
 loadingOccurrences:['正在读取化石记录…','Loading fossil records…','Fossilnachweise werden geladen…','Φόρτωση αρχείων απολιθωμάτων…'],
 discoveryList:['化石发现地列表','List of fossil localities','Liste der Fossilfundorte','Κατάλογος θέσεων απολιθωμάτων'],
 noCountry:['未提供国家或地区','Country or region unavailable','Land oder Region unbekannt','Μη διαθέσιμη χώρα ή περιοχή'],
 occurrences:['{count} 条化石记录','Fossil records: {count}','Fossilnachweise: {count}','Αρχεία απολιθωμάτων: {count}'],
 sites:['{count} 处发现地','Localities: {count}','Fundorte: {count}','Θέσεις: {count}'],
 plotted:['{count} 处可绘制','Mappable: {count}','Kartierbar: {count}','Χαρτογραφήσιμες: {count}'],
 missing:['{count} 处缺所选坐标','Missing selected coordinates: {count}','Ohne gewählte Koordinaten: {count}','Χωρίς τις επιλεγμένες συντεταγμένες: {count}'],
 count:['{count} 条记录','{count} records','{count} Nachweise','{count} αρχεία'],
 noMatches:['当前筛选无记录。可调整年代，或取消年代限制。','No matching records. Change the age or turn off the age filter.','Keine passenden Funde. Ändern Sie das Alter oder deaktivieren Sie den Altersfilter.','Δεν βρέθηκαν ευρήματα. Αλλάξτε την ηλικία ή απενεργοποιήστε το φίλτρο ηλικίας.'],
 listLimit:['列表显示记录最多的 22 处。地图包含全部可绘制发现地，可按国家或物种缩小范围。','The list shows the 22 localities with the most records. The map includes all mappable sites. Filter by country or taxon to narrow the view.','Die Liste zeigt die 22 Fundorte mit den meisten Nachweisen. Die Karte umfasst alle kartierbaren Orte. Filtern Sie nach Land oder Taxon.','Η λίστα δείχνει τις 22 θέσεις με τα περισσότερα αρχεία. Ο χάρτης περιλαμβάνει όλες τις χαρτογραφήσιμες θέσεις. Περιορίστε την προβολή ανά χώρα ή ταξινομική ομάδα.'],
 where:['发现洲、国家与地区','Continent, country and region','Kontinent, Land und Region','Ήπειρος, χώρα και περιοχή'],
 locality:['发现地点','Locality','Fundort','Θέση'],
 formation:['地层','Formation','Formation','Σχηματισμός'],
 recordAge:['记录年代','Record age','Fundalter','Ηλικία ευρήματος'],
 modernCoords:['现代坐标','Modern coordinates','Heutige Koordinaten','Σημερινές συντεταγμένες'],
 paleoCoords:['古坐标','Paleocoordinates','Paläokoordinaten','Παλαιοσυντεταγμένες'],
 coordinateModel:['古坐标模型','Paleocoordinate model','Paläokoordinatenmodell','Μοντέλο παλαιοσυντεταγμένων'],
 unavailable:['未提供','Unavailable','Nicht verfügbar','Μη διαθέσιμο'],
 noPaleo:['未提供适用的古坐标','No usable paleocoordinates','Keine nutzbaren Paläokoordinaten','Δεν υπάρχουν κατάλληλες παλαιοσυντεταγμένες'],
 openRecord:['查看化石源记录','Open source fossil record','Originalen Fossilnachweis öffnen','Άνοιγμα αρχικού αρχείου απολιθώματος'],
 modernLand:['现代陆地边界','Modern land outlines','Heutige Landumrisse','Σημερινά περιγράμματα ξηράς'],
 modernStatus:['现代陆地边界 · 发现地坐标','Modern land outlines · discovery coordinates','Heutige Landumrisse · Fundkoordinaten','Σημερινά περιγράμματα ξηράς · συντεταγμένες εύρεσης'],
 loadingModern:['正在读取现代陆地边界…','Loading modern land outlines…','Heutige Landumrisse werden geladen…','Φόρτωση σημερινών περιγραμμάτων ξηράς…'],
 modernError:['现代陆地边界未能载入。','Modern land outlines could not load.','Die heutigen Landumrisse konnten nicht geladen werden.','Δεν ήταν δυνατή η φόρτωση των σημερινών περιγραμμάτων ξηράς.'],
 fullGrid:['原始空间网格 · 0.1°','Original spatial grid · 0.1°','Originales räumliches Raster · 0,1°','Αρχικό χωρικό πλέγμα · 0,1°'],
 previewGrid:['浏览预览 · 0.5°','Interactive preview · 0.5°','Interaktive Vorschau · 0,5°','Διαδραστική προεπισκόπηση · 0,5°'],
 loadingFull:['正在载入 0.1° 网格','Loading the 0.1° grid','0,1°-Raster wird geladen','Φόρτωση πλέγματος 0,1°'],
 fullError:['完整网格未能载入','The full grid could not load','Das vollständige Raster konnte nicht geladen werden','Δεν ήταν δυνατή η φόρτωση του πλήρους πλέγματος'],
 gridError:['古地理网格未能载入。可尝试刷新页面。','Paleogeographic grids could not load. Try reloading the page.','Die paläogeografischen Raster konnten nicht geladen werden. Laden Sie die Seite neu.','Δεν ήταν δυνατή η φόρτωση των παλαιογεωγραφικών πλεγμάτων. Δοκιμάστε να ανανεώσετε τη σελίδα.'],
 occurrencesError:['化石记录未能载入。','Fossil records could not load.','Die Fossilnachweise konnten nicht geladen werden.','Δεν ήταν δυνατή η φόρτωση των αρχείων απολιθωμάτων.'],
 reliefMethod:['古地形与年代','Terrain and age','Relief und Alter','Ανάγλυφο και ηλικία'],
 terrainDescription:['Scotese 与 Wright 的 PALEOMAP PaleoDEM 提供从 55 Ma 至今每隔 5 Ma 的原始切片，格距为 0.1°。中间画面在同一经纬网格估算，原始年代的栅格值保持原样。','Scotese and Wright’s PALEOMAP PaleoDEM provides 0.1° grids every 5 Ma from 55 Ma to the present. Intermediate terrain is estimated on the same geographic grid. Source-age grid values are preserved.','Die PALEOMAP-PaläoDEM-Daten von Scotese und Wright liefern 0,1°-Raster in Schritten von 5 Ma zwischen 55 Ma und heute. Zwischenwerte werden auf demselben geografischen Raster geschätzt. Die Werte der Quellalter bleiben erhalten.','Τα PALEOMAP PaleoDEM των Scotese και Wright παρέχουν πλέγματα 0,1° ανά 5 Ma από τα 55 Ma έως σήμερα. Το ενδιάμεσο ανάγλυφο εκτιμάται στο ίδιο γεωγραφικό πλέγμα. Οι τιμές στις αρχικές ηλικίες διατηρούνται.'],
 sourceCredit:['PALEOMAP 数据、署名及许可','PALEOMAP data, credit, and license','PALEOMAP-Daten, Urheber und Lizenz','Δεδομένα PALEOMAP, δημιουργοί και άδεια'],
 archive:['下载完整官方 NetCDF ZIP','Download the official NetCDF archive','Offizielles NetCDF-Archiv herunterladen','Λήψη του επίσημου αρχείου NetCDF'],
 ics:['国际地层委员会年代图','International Chronostratigraphic Chart','Internationale Chronostratigrafische Tabelle','Διεθνής χρονοστρωματογραφικός πίνακας'],
 fitTitle:['拟合与验证','Model fit and validation','Modellanpassung und Validierung','Προσαρμογή και επικύρωση'],
 fitDescription:['变分插值约束相邻切片之间的时间曲率和斜率。留出切片与线性基准衡量模型差异。地形差值图显示两种模型的绝对差。','The variational model constrains temporal curvature and slopes between source maps. Omitted slices and a linear baseline measure model differences. The difference layer shows the absolute gap between the two methods.','Das Variationsmodell begrenzt zeitliche Krümmung und Steigungen zwischen den Quellkarten. Ausgelassene Zeitscheiben und ein lineares Referenzmodell messen die Unterschiede. Die Differenzebene zeigt die absolute Abweichung.','Το μεταβολικό μοντέλο περιορίζει τη χρονική καμπυλότητα και τις κλίσεις μεταξύ χαρτών. Στιγμιότυπα που παραλείπονται και μια γραμμική βάση μετρούν τις διαφορές. Το επίπεδο διαφορών δείχνει την απόλυτη απόκλιση.'],
 fossilCoords:['化石坐标','Fossil coordinates','Fossilkoordinaten','Συντεταγμένες απολιθωμάτων'],
 fossilDescription:['古生物数据库提供发现地区、地层及古坐标。古坐标对应化石年代区间的中点，采用与 PALEOMAP 不同的板块模型。现代地图采用 Natural Earth 陆地边界。','The Paleobiology Database provides discovery regions, formations, and paleocoordinates. Paleocoordinates use the midpoint of the fossil age range and a different plate model from the PALEOMAP terrain. Modern land outlines are from Natural Earth.','Die Paleobiology Database liefert Fundregionen, Formationen und Paläokoordinaten. Letztere beziehen sich auf die Mitte des Fundzeitraums und stammen aus einem anderen Plattenmodell als das PALEOMAP-Relief. Heutige Landumrisse stammen von Natural Earth.','Η Paleobiology Database παρέχει περιοχές εύρεσης, σχηματισμούς και παλαιοσυντεταγμένες. Οι τελευταίες αντιστοιχούν στο μέσο του ηλικιακού εύρους και χρησιμοποιούν διαφορετικό μοντέλο πλακών από το ανάγλυφο PALEOMAP. Τα σημερινά περιγράμματα προέρχονται από τη Natural Earth.'],
 naturalEarth:['Natural Earth 现代陆地','Natural Earth modern outlines','Heutige Landumrisse von Natural Earth','Σημερινά περιγράμματα από Natural Earth'],
 held:['留出年代','Omitted age','Ausgelassenes Alter','Ηλικία που παραλείφθηκε'],
 aggregate:['汇总','Aggregate','Gesamtwert','Συγκεντρωτικά'],
 linearError:['线性误差','Linear error','Linearer Fehler','Γραμμικό σφάλμα'],
 fitError:['拟合误差','Fitted error','Angepasster Fehler','Σφάλμα προσαρμογής'],
 transfer:['迁移检验','Transfer test','Transfertest','Έλεγχος μεταφοράς'],
 validationSummary:['表中为均方根误差。跨年代检验使用其他留出切片拟合的系数。其结果反映各切片之间的误差，精细时间取样不能缩小源资料的不确定性。','Values are root-mean-square errors. Transfer tests fit the coefficient on other omitted slices. The scores measure differences between source maps. Fine time sampling does not reduce source uncertainty.','Die Tabelle zeigt Wurzelmittelwerte quadratischer Fehler. Für den Transfertest wird der Koeffizient anhand anderer ausgelassener Scheiben bestimmt. Feine Zeitabtastung verringert die Unsicherheit der Quelldaten nicht.','Οι τιμές είναι ρίζες μέσου τετραγωνικού σφάλματος. Ο έλεγχος μεταφοράς προσαρμόζει τον συντελεστή σε άλλα στιγμιότυπα. Η λεπτή χρονική δειγματοληψία δεν μειώνει την αβεβαιότητα της πηγής.'],
 validationMissing:['拟合系数暂不可用，地图使用线性插值。','Fit coefficients are unavailable. The map uses linear interpolation.','Die Anpassungskoeffizienten sind nicht verfügbar. Die Karte interpoliert linear.','Οι συντελεστές προσαρμογής δεν είναι διαθέσιμοι. Ο χάρτης χρησιμοποιεί γραμμική παρεμβολή.'],
};

const continentNames={
 Africa:['非洲','Africa','Afrika','Αφρική'], Asia:['亚洲','Asia','Asien','Ασία'],
 Europe:['欧洲','Europe','Europa','Ευρώπη'], 'North America':['北美洲','North America','Nordamerika','Βόρεια Αμερική'],
 'South America':['南美洲','South America','Südamerika','Νότια Αμερική'],
 Oceania:['大洋洲','Oceania','Ozeanien','Ωκεανία'], Antarctica:['南极洲','Antarctica','Antarktika','Ανταρκτική'],
 Australasia:['澳大拉西亚','Australasia','Australasien','Αυστραλασία'],
};

export function mapLanguage(requested) {
 return mapLocales.includes(requested)?requested:'en';
}
export function mapCopy(key,lang,values={}) {
 return (copy[key]?.[mapLocales.indexOf(lang)]||copy[key]?.[1]||key)
  .replace(/\{(\w+)\}/g,(_,key)=>values[key]??'');
}
export function mapContinent(name,lang) {
 return continentNames[name]?.[mapLocales.indexOf(lang)]||name;
}
const ranks={
 species:['种','Species','Art','Είδος'],genus:['属','Genus','Gattung','Γένος'],family:['科','Family','Familie','Οικογένεια'],
 suborder:['亚目','Suborder','Unterordnung','Υπόταξη'],order:['目','Order','Ordnung','Τάξη'],
 subfamily:['亚科','Subfamily','Unterfamilie','Υποοικογένεια'],
 superfamily:['总科','Superfamily','Überfamilie','Υπεροικογένεια'],
 infraorder:['下目','Infraorder','Teilordnung','Ενδοτάξη'],
 subspecies:['亚种','Subspecies','Unterart','Υποείδος'],
 'unranked clade':['未定级支系','Unranked clade','Klade ohne Rang','Κλάδος χωρίς βαθμίδα'],
};
export function mapRank(rank,lang){
 return ranks[rank]?.[mapLocales.indexOf(lang)]||rank;
}
export const greekIntervals={
 Eocene:'Ηώκαινο',Oligocene:'Ολιγόκαινο',Miocene:'Μειόκαινο',Pliocene:'Πλειόκαινο',
 Pleistocene:'Πλειστόκαινο',Holocene:'Ολόκαινο',
 Langhian:'Λάγγιο',Serravallian:'Σερραβάλλιο',Tortonian:'Τορτόνιο',
};
export function localizeMapDocument(lang){
 const apply=(selector,prop)=>{
  for(const node of document.querySelectorAll(selector)){
   const value=mapCopy(node.getAttribute(selector.slice(1,-1)),lang);
   if(prop==='textContent')node.textContent=value;
   else node.setAttribute(prop,value);
  }
 };
 document.documentElement.lang=lang==='zh'?'zh-CN':lang;
 document.title=mapCopy('title',lang)+' · CetaceanPhylogeny';
 apply('[data-map-copy]','textContent');
 apply('[data-map-aria]','aria-label');
 apply('[data-map-placeholder]','placeholder');
}
