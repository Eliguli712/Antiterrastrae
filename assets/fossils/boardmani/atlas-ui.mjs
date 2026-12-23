const codes=['zh','en','de','it','el'];
const requested=new URLSearchParams(location.search).get('lang')?.toLowerCase();
const preferred=navigator.language.split('-')[0].toLowerCase();
export const lang=codes.includes(requested)?requested:codes.includes(preferred)?preferred:'en';
const idx=codes.indexOf(lang);
const words=`3D 模型|3D model|3D-Modell|Modello 3D|Τρισδιάστατο μοντέλο
正在载入模型……|Loading model…|Modell wird geladen…|Caricamento del modello…|Φόρτωση μοντέλου…
显示风格|Rendering style|Darstellung|Stile|Απεικόνιση
写实|Life|Lebendbild|Realistico|Ζωντανό
插画|Illustration|Illustration|Illustrazione|Εικονογράφηση
声呐|Sonar|Sonar|Sonar|Σόναρ
依据|Evidence|Belege|Evidenze|Τεκμήρια
打印体|Print|Druck|Stampa|Εκτύπωση
游动|Swim|Schwimmen|Nuoto|Κολύμβηση
同层生物|Fauna|Fauna|Fauna|Πανίδα
尺寸|Dimensions|Maße|Dimensioni|Διαστάσεις
测量|Measure|Messen|Misura|Μέτρηση
正交|Orthographic|Orthogonal|Ortogonale|Ορθογραφική
高画质|High quality|Hohe Qualität|Alta qualità|Υψηλή ποιότητα
物种标签|Labels|Beschriftungen|Etichette|Ετικέτες
标尺|Scale|Maßstab|Scala|Κλίμακα
视角|Viewpoint|Blickwinkel|Vista|Όψη
斜视|Oblique|Schräg|Obliqua|Λοξή
侧视|Side|Seite|Laterale|Πλάγια
背视|Dorsal|Rücken|Dorsale|Ραχιαία
腹视|Ventral|Bauch|Ventrale|Κοιλιακή
正面|Front|Vorne|Frontale|Μετωπική
生活复原，游泳；成体，全长约 173 mm（推算）|Life reconstruction · estimated adult length 173 mm|Lebendrekonstruktion · geschätzte Länge 173 mm|Ricostruzione in vita · lunghezza stimata 173 mm|Αποκατάσταση εν ζωή · εκτιμώμενο μήκος 173 mm
白色细环是一次声呐脉冲的波阵，扫过时勾出动物和海底生物的轮廓；轻点画面可从该处发出一次。|Tap to send a pulse. A passing ring reveals the outlines of the animals.|Antippen sendet einen Impuls. Der Ring zeichnet die Umrisse der Tiere nach.|Tocca per inviare un impulso. L’onda rivela i profili degli animali.|Αγγίξτε για εκπομπή παλμού. Το κύμα αποκαλύπτει τα περιγράμματα των ζώων.
插画复原；成体，全长约 173 mm（推算）|Illustration · estimated adult length 173 mm|Illustration · geschätzte Länge 173 mm|Illustrazione · lunghezza stimata 173 mm|Εικονογράφηση · εκτιμώμενο μήκος 173 mm
蓝紫渐变、黑白相间的刺、红眼。|Blue to violet, banded spines and red eyes.|Blauviolett, gebänderte Dornen und rote Augen.|Gradiente blu-viola, spine a bande e occhi rossi.|Κυανό και ιώδες, ριγωτά αγκάθια και κόκκινα μάτια.
声呐成像；成体，全长约 173 mm（推算）|Sonar · estimated adult length 173 mm|Sonar · geschätzte Länge 173 mm|Sonar · lunghezza stimata 173 mm|Σόναρ · εκτιμώμενο μήκος 173 mm
只有被波阵扫到的地方才显形，边界最亮，扫过后余辉慢慢褪去。脉冲从镜头位置发出；轻点画面可换发射点。|The pulse starts at the camera. Edges light up and fade as the wave passes. Tap to move its origin.|Der Impuls beginnt an der Kamera. Konturen leuchten auf und verblassen. Antippen verlegt die Quelle.|L’impulso parte dalla camera. I bordi si illuminano e svaniscono. Tocca per cambiare l’origine.|Ο παλμός ξεκινά από την κάμερα. Τα άκρα φωτίζονται και σβήνουν. Αγγίξτε για αλλαγή της πηγής.
依据分区；成体，全长约 173 mm（推算）|Evidence · estimated adult length 173 mm|Belege · geschätzte Länge 173 mm|Evidenze · lunghezza stimata 173 mm|Τεκμήρια · εκτιμώμενο μήκος 173 mm
金色＝标本实测（前刺复原段为斜线），青色＝推断，粉色＝按参考图。|Gold marks the fossil, hatching the restored tip, teal the inferences and pink the illustration.|Gold zeigt das Fossil, Schraffur die ergänzte Spitze, Türkis die Annahmen und Rosa die Bildvorlage.|Oro per il fossile, tratteggio per l’apice integrato, verde acqua per le ipotesi e rosa per l’illustrazione.|Χρυσό για το απολίθωμα, διαγράμμιση για το συμπλήρωμα, κυανό για τις υποθέσεις και ροζ για την εικόνα.
打印实体，1:1；173.8 × 34.9 × 28.2 mm|Print model · 1:1 · 173.8 × 34.9 × 28.2 mm|Druckmodell · 1:1 · 173,8 × 34,9 × 28,2 mm|Modello di stampa · 1:1 · 173,8 × 34,9 × 28,2 mm|Μοντέλο εκτύπωσης · 1:1 · 173,8 × 34,9 × 28,2 mm
STL / 3MF 实体的简化预览（0.4 mm 体素），单一水密外壳。|Simplified STL / 3MF preview at 0.4 mm voxel resolution. One closed shell.|Vereinfachte STL-/3MF-Vorschau mit 0,4-mm-Voxeln. Eine geschlossene Hülle.|Anteprima semplificata STL / 3MF con voxel di 0,4 mm. Un guscio chiuso.|Απλοποιημένη προεπισκόπηση STL / 3MF με στοιχεία όγκου 0,4 mm. Ένα κλειστό κέλυφος.
标本实测：中央头甲|Fossil · central shield|Fossil · Mittelschild|Fossile · scudo centrale|Απολίθωμα · κεντρικός θυρεός
前刺复原段（保存长 ×2）|Spine restored ×2|Dorn ergänzt ×2|Spina integrata ×2|Αποκατάσταση ×2
后侧延伸：大小按标本，后掠为复原姿态|Measured span, inferred sweep|Breite belegt, Winkel geschätzt|Larghezza nota, angolo ipotetico|Γνωστό πλάτος, υποθετική κλίση
颈区后缘：一对分开的尖刺|Paired rear spines|Hinteres Dornenpaar|Spine posteriori|Πίσω αγκάθια
P 元素前端接点（推断）|P joint · inferred|P-Verbindung · vermutet|Giunto P · ipotesi|Σύνδεση P · υπόθεση
赫德虾科推断|Hurdiid comparison|Hurdiidenvergleich|Confronto con gli hurdiidi|Σύγκριση με ουρδιίδες
文献推断：背腹两组桨叶|Inferred dorsal and ventral flaps|Vermutete Rücken- und Bauchlappen|Lobi dorsali e ventrali ipotetici|Υποθετικοί ραχιαίοι και κοιλιακοί λοβοί
按参考图：尾叶形状|Tail shape · illustration|Schwanzform · Bildvorlage|Coda · illustrazione|Ουρά · εικονογράφηση
头甲复原长 78.8 mm|Restored shield 78.8 mm|Schild ergänzt 78,8 mm|Scudo ricostruito 78,8 mm|Πλήρης θυρεός 78,8 mm
保存长 63 mm|Preserved 63 mm|Erhalten 63 mm|Conservato 63 mm|Σωζόμενο 63 mm
最大宽 34 mm|Width 34 mm|Breite 34 mm|Larghezza 34 mm|Πλάτος 34 mm
全长约 173 mm（推算）|Total length ≈173 mm|Gesamtlänge ≈173 mm|Lunghezza totale ≈173 mm|Ολικό μήκος ≈173 mm
三叶虫；成体，39 mm|Adult trilobite · 39 mm|Adulter Trilobit · 39 mm|Trilobite adulto · 39 mm|Ενήλικος τριλοβίτης · 39 mm
球接子；8 mm|Agnostid · 8 mm|Agnostide · 8 mm|Agnostide · 8 mm|Αγνωστίδιο · 8 mm
海绵；体盘 28 mm|Sponge · disc 28 mm|Schwamm · 28 mm|Spugna · disco 28 mm|Σπόγγος · δίσκος 28 mm
始海百合；约 35 mm|Eocrinoid · ≈35 mm|Eocrinoide · ≈35 mm|Eocrinoide · ≈35 mm|Ηωκρινοειδές · ≈35 mm
模型载入失败，请刷新页面再试。|Model unavailable. Reload to retry.|Modell nicht verfügbar. Bitte neu laden.|Modello non disponibile. Ricarica la pagina.|Το μοντέλο δεν φορτώθηκε. Ανανεώστε τη σελίδα.
正在载入打印体……|Loading the print preview…|Druckvorschau wird geladen…|Caricamento anteprima…|Φόρτωση προεπισκόπησης…
打印体载入失败，请刷新再试。|Print preview failed. Reload to retry.|Druckvorschau fehlgeschlagen. Bitte neu laden.|Anteprima non disponibile. Ricarica la pagina.|Αδυναμία προεπισκόπησης. Ανανεώστε τη σελίδα.
测量：在模型或海底生物上依次点两点，读数为三维直线距离（mm）。再点开始新的一次。|Select two surface points for their 3D distance in mm. Tap again to start over.|Zwei Punkte für die 3D-Distanz in mm wählen. Erneut tippen für eine neue Messung.|Scegli due punti per la distanza 3D in mm. Tocca di nuovo per ricominciare.|Επιλέξτε δύο σημεία για την τρισδιάστατη απόσταση σε mm. Αγγίξτε ξανά για νέα μέτρηση.
两点距离|3D distance|3D-Abstand|Distanza 3D|Απόσταση 3D
已选第 1 点，再点第 2 点。|Select the second point.|Zweiten Punkt wählen.|Scegli il secondo punto.|Επιλέξτε το δεύτερο σημείο.
正交：全画面比例一致|Uniform scale|Einheitlicher Maßstab|Scala uniforme|Ενιαία κλίμακα
透视：按旋转中心所在深度|At the pivot depth|In der Drehtiefe|Al centro di rotazione|Στο βάθος του κέντρου
测量已开启：点第 1 点。|Select the first point.|Ersten Punkt wählen.|Scegli il primo punto.|Επιλέξτε το πρώτο σημείο.
这台设备的着色器编译失败，已切换到简化材质。|Using simplified materials on this device.|Vereinfachte Materialien auf diesem Gerät.|Materiali semplificati su questo dispositivo.|Απλοποιημένα υλικά σε αυτή τη συσκευή.
帧率偏低，已自动关闭高画质。|High quality paused to improve frame rate.|Hohe Qualität für flüssigere Wiedergabe deaktiviert.|Alta qualità disattivata per maggiore fluidità.|Απενεργοποίηση υψηλής ποιότητας για ομαλή κίνηση.
图集|Gallery|Galerie|Galleria|Συλλογή
语言|Language|Sprache|Lingua|Γλώσσα
下载|Download|Download|Scarica|Λήψη
博氏棘帕温特虾 3D 复原|Acanthopahvantia boardmani in 3D|Acanthopahvantia boardmani in 3D|Acanthopahvantia boardmani in 3D|Acanthopahvantia boardmani σε 3D
Wheeler Formation · Drumian · 约 5.07 亿年前|Wheeler Formation · Drumian · 507 million years ago|Wheeler-Formation · Drumium · vor 507 Millionen Jahren|Formazione Wheeler · Drumiano · 507 milioni di anni fa|Σχηματισμός Wheeler · Δρούμιο · πριν από 507 εκατομμύρια χρόνια
博氏棘帕温特虾|Acanthopahvantia boardmani|Acanthopahvantia boardmani|Acanthopahvantia boardmani|Acanthopahvantia boardmani
模型简介|The holotype is a single central shield (MCZ.IP.206009). Its outline follows figure 1A3. The trunk, oral cone and frontal appendages are inferred from related hurdiids. The seafloor animals share the same scale. Compare the original limbs with a moving filter-feeding hypothesis.|Der Holotypus besteht aus einem zentralen Kopfschild (MCZ.IP.206009). Sein Umriss folgt Abb. 1A3. Rumpf, Mundkegel und Frontalanhänge sind nach verwandten Hurdiiden ergänzt. Die Bodentiere haben denselben Maßstab. Vergleichen Sie die ursprünglichen Anhänge mit einer animierten Filtrationshypothese.|L’olotipo è uno scudo centrale isolato (MCZ.IP.206009). Il profilo segue la fig. 1A3. Tronco, cono orale e appendici frontali derivano dal confronto con altri hurdiidi. Gli animali del fondale sono in scala. Confronta le appendici originali con un’ipotesi animata di filtrazione.|Ο ολότυπος είναι ένας κεντρικός θυρεός (MCZ.IP.206009). Το περίγραμμα ακολουθεί την εικ. 1A3. Κορμός, στοματικός κώνος και πρόσθια εξαρτήματα βασίζονται σε συγγενικά είδη. Τα ζώα του βυθού έχουν την ίδια κλίμακα. Συγκρίνετε τα αρχικά εξαρτήματα με μια πιθανή λειτουργία διήθησης.
3D 脚本库没能载入，请检查网络后刷新。|Check your connection and reload the model.|Verbindung prüfen und Modell neu laden.|Controlla la connessione e ricarica il modello.|Ελέγξτε τη σύνδεση και επαναφορτώστε το μοντέλο.`;
const lexicon=new Map(words.split('\n').map(row=>{const cols=row.split('|');return [cols[0],cols[idx]]}));
export const tr=word=>lexicon.get(word)??word;
export function header(){
 const $=id=>document.getElementById(id);
 document.documentElement.lang=lang==='zh'?'zh-Hans':lang;
 document.title=tr(document.title);
 $('atlas-gallery').href='../gallery.html?lang='+lang;
 $('atlas-gallery').textContent=tr('图集');
 $('atlas-lang').value=lang;
 $('atlas-lang').setAttribute('aria-label',tr('语言'));
 $('atlas-lang').onchange=e=>{const url=new URL(location.href);url.searchParams.set('lang',e.target.value);location.assign(url)};
 $('atlas-download').textContent=tr('下载')+' GLB · 6.5 MiB';
 document.querySelectorAll('header .eyebrow,header h1,#stage .bar button,#status,#plate-cap').forEach(el=>{el.textContent=tr(el.textContent)});
 document.querySelectorAll('#stage[aria-label],#stage [aria-label]').forEach(el=>el.setAttribute('aria-label',tr(el.getAttribute('aria-label'))));
 if(lang!=='zh'){
  document.querySelector('header .sub').textContent=tr('模型简介');
  document.querySelector('header .lat').textContent='Lerosey-Aubril & Ortega-Hernández, 2026';
 }
 const status=$('status');
 setTimeout(()=>{if(status?.isConnected&&status.textContent===tr('正在载入模型……'))status.textContent=tr('3D 脚本库没能载入，请检查网络后刷新。')},25000);
}
