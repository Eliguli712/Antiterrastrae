export const labWords=`
虎鲸骨组织切片|Orca bone sections|Orca-Knochenschnitte|Τομές οστού όρκας|Le sectione di la orca
牙齿、下颌与微 CT　·　拓扑重组　↗|Tooth, jaw and micro-CT · Topology ↗|Zahn, Unterkiefer und Mikro-CT · Topologie ↗|Δόντι, γνάθος και μικρο-CT · Τοπολογία ↗|Dente, mandibula e micro-CT · Topologia ↗
形态与拓扑|Form and topology|Form und Topologie|Μορφή και τοπολογία|La forma e la topologia
微 CT|Micro-CT|Mikro-CT|Μικρο-CT|Micro-CT
牙齿|Tooth|Zahn|Δόντι|Dente
下颌|Jaw|Unterkiefer|Κάτω γνάθος|Mandibula
离散模型|Discrete model|Diskretes Modell|Διακριτό μοντέλο|Il modelus discretus
初态 A|Start A|Start A|Αρχή A|Initium A
末态 B|End B|Ende B|Τέλος B|Finis B
保留|Kept|Beibehalten|Διατηρούνται|Restanti
新增|Added|Hinzugefügt|Προσθήκη|Additi
去除|Removed|Entfernt|Αφαίρεση|Remoti
端点显示实测切面|Endpoints show measured sections|Endpunkte zeigen gemessene Schnitte|Τα άκρα δείχνουν πραγματικές τομές|Le sectione misurate ad i termini
逐步播放|Play steps|Abspielen|Αναπαραγωγή|Playent
暂停|Pause|Pause|Παύση|Pausent
编辑顺序分区|Group edits by|Gruppierung|Ομαδοποίηση|I gruppi
横向分区|Rows|Zeilen|Γραμμές|Righe
纵向分区|Columns|Spalten|Στήλες|Colonne
优化目标|Objective|Ziel|Στόχος|Il objectus
连通与孔洞优先|Components and holes first|Komponenten und Löcher zuerst|Πρώτα συνιστώσες και οπές|Prima le componente e i fori
边界长度优先|Perimeter first|Umfang zuerst|Πρώτα περίμετρος|Primo il perimetro
分割阈值|Threshold|Schwellenwert|Κατώφλι|La soglia
同代价最优路径|Tied optimal path|Gleichwertiger Pfad|Ισότιστη βέλτιστη διαδρομή|Il percorso optimo
初末态是不同空间位置的截面。中间步骤是可复算的结构假设，不能据此推断真实祖先或生物演化的先后。|The endpoints are sections at different positions. Intermediate steps are reproducible structural hypotheses. They provide no evidence of ancestry or evolutionary order.|Die Endpunkte sind Schnitte an verschiedenen Stellen. Zwischenschritte sind nachrechenbare Strukturhypothesen. Sie lassen keine Aussagen über Abstammung oder Evolutionsfolge zu.|Τα άκρα είναι τομές σε διαφορετικές θέσεις. Τα ενδιάμεσα βήματα είναι αναπαραγώγιμες δομικές υποθέσεις. Δεν τεκμηριώνουν καταγωγή ή εξελικτική σειρά.|Le sectione in locis diversi. I passi intermedi son hypothese calculabili, sine evidentia di antenati o ordine evolutivo.
路径和计算方法|Paths and method|Pfade und Verfahren|Διαδρομές και μέθοδος|I percorsi e il methodus
将不同的格点按所选方向排序，划为最多 8 组。每步只把一组切换为末态的占据值，每组恰好改变一次。以四邻域计算连通分量和孔洞数，以暴露格边计周长。每步的拓扑偏差是这两个计数与目标值的绝对差之和。|Sort differing cells by the chosen axis into at most eight groups. Each step switches one group to its final occupancy, once per group. Count components and holes with four neighbors, and perimeter in exposed edges. Topological error sums the absolute differences from both target counts.|Abweichende Zellen werden entlang der gewählten Achse in bis zu acht Gruppen sortiert. Jeder Schritt setzt genau eine Gruppe einmal auf den Endwert. Komponenten und Löcher werden mit vier Nachbarn gezählt, der Umfang in freien Kanten. Der Topologiefehler summiert die absoluten Abweichungen von beiden Zielzahlen.|Τα διαφορετικά κελιά ταξινομούνται στον επιλεγμένο άξονα σε έως οκτώ ομάδες. Κάθε βήμα αλλάζει μία ομάδα στην τελική της κατάσταση, μία φορά ανά ομάδα. Οι συνιστώσες και οι οπές μετρώνται με τέσσερις γείτονες και η περίμετρος με ακάλυπτες ακμές. Το σφάλμα αθροίζει τις απόλυτες αποκλίσεις από τους δύο στόχους.|I punti diversi in 8 gruppi al massimo, secondo il axis. Ogni passo muta un gruppo una volta. Quattro vicini per le componente e i fori, lati esposti per il perimetro. La somma di le due differenze assolute da il objectus da il error.
在面积约束内，动态规划按字典序先最小化首要指标的累计值，再用另一个指标打破平局。可按编号查看全部并列最优路径。有限空间只包含上述分组的单调编辑，不涵盖任意体素编辑。|Within the area limits, dynamic programming minimizes the cumulative primary metric, then breaks ties with the other metric. Browse all tied optima by number. The finite search covers only monotone changes of these groups. Arbitrary voxel edits lie outside the model.|Bei begrenzter Fläche minimiert dynamische Programmierung zuerst die Summe der Hauptgröße. Bei Gleichstand entscheidet die zweite Größe. Alle optimalen Pfade sind nach Nummer abrufbar. Die Suche umfasst nur monotone Gruppenänderungen. Beliebige Voxeländerungen liegen außerhalb des Modells.|Με περιορισμένη επιφάνεια ο δυναμικός προγραμματισμός ελαχιστοποιεί πρώτα το άθροισμα του κύριου δείκτη. Σε ισοπαλία αποφασίζει ο δεύτερος δείκτης. Δες τις ισότιμες λύσεις ανά αριθμό. Η αναζήτηση καλύπτει μόνο μονότονες αλλαγές ομάδων. Αυθαίρετες αλλαγές voxel μένουν εκτός μοντέλου.|Cum i limiti di la area, la programmatio dinamica minimiza la somma primaria, poi la seconda. I percorsi optimi per numero. Solo le mutatione monotone di i gruppi, non ogni editus di voxeli.
。此处为平面截取的衍生轮廓，适用相同许可。|. Derived planar outlines use the same license.|. Die abgeleiteten Schnittkonturen stehen unter derselben Lizenz.|. Τα παράγωγα επίπεδα περιγράμματα έχουν την ίδια άδεια.|. I contorni derivati cum la stessa licentia.
对照虎鲸组织切片|Compare orca sections|Orca-Schnitte vergleichen|Σύγκριση τομών όρκας|Comparent le sectione
虎鲸的第一腰椎|First lumbar vertebra of an orca|Erster Lendenwirbel eines Orcas|Πρώτος οσφυϊκός σπόνδυλος όρκας|La prima vertebra lumbale di la orca
外周骨小梁|Peripheral trabeculae|Periphere Trabekel|Περιφερικές δοκίδες|Trabeculae periferiche
椎体中心|Vertebral center|Wirbelkörperzentrum|Κέντρο σπονδύλου|Centrum vertebrale
骨细胞|Osteocytes|Osteozyten|Οστεοκύτταρα|Osteocyti
查看完整图版|View full plate|Ganze Tafel|Πλήρης εικόνα|Vident la tavola
实物组织切片　·　图 3 与图 5d 中列|Histology · Middle column of Figs. 3 and 5d|Gewebeschnitte · Mittlere Spalte in Abb. 3 und 5d|Ιστολογία · Μεσαία στήλη εικ. 3 και 5d|Histologia · Colonna centrale di Fig. 3 e 5d
Tim Rolvien 等，|Tim Rolvien et al., |Tim Rolvien et al., |Tim Rolvien κ.ά., |Tim Rolvien et al.,
。保留原图，局部视窗聚焦虎鲸。切片来自文献，与游戏中的装架骨骼分属不同样本。|. The viewport isolates the orca in the unaltered figures. These published sections come from a different specimen than the mounted skeleton in the game.|. Das Sichtfenster zeigt den Orca in den unveränderten Abbildungen. Die publizierten Schnitte und das montierte Skelett im Spiel stammen von verschiedenen Tieren.|. Το πλαίσιο εστιάζει στην όρκα των αμετάβλητων εικόνων. Οι δημοσιευμένες τομές και ο σκελετός στο παιχνίδι προέρχονται από διαφορετικά δείγματα.|. Il visus di la orca in le figure originali. Le sectione e il skeleton di il ludus ab esemplari diversi.
观察青绿色骨小梁之间的间隙。与同一图版的中心区域比较，外周骨小梁较细、较分散。|Look at the spaces between the blue-green trabeculae. At the edge they are thinner and more widely spaced than at the center of this plate.|Beachte die Lücken zwischen den blaugrünen Trabekeln. Am Rand sind sie dünner und weiter voneinander entfernt als im Zentrum dieser Tafel.|Παρατήρησε τα κενά ανάμεσα στις κυανοπράσινες δοκίδες. Στην περιφέρεια είναι λεπτότερες και πιο αραιές από ό,τι στο κέντρο.|Vident le trabeculae verdi, piu sottili e distanti ad la periferia di la sectione.
中央的骨小梁汇合成较致密的结构。注意其中环绕血管通道排列的骨组织。|Central trabeculae join into a denser structure. Notice the bone around the vascular channels.|Im Zentrum bilden die Trabekel ein dichteres Gefüge. Achte auf das Knochengewebe um die Gefäßkanäle.|Στο κέντρο οι δοκίδες σχηματίζουν πυκνότερη δομή. Πρόσεξε τον ιστό γύρω από τα αγγειακά κανάλια.|Le trabeculae dense in il centrum. Vident il tessuto circum i canali vascolari.
未脱钙的切片中可以看到骨细胞和深蓝色的细胞核。此处的比例尺只有前两幅的十分之一。|This undecalcified section shows osteocytes with dark blue nuclei. Its scale bar represents one tenth of the length in the first two views.|Der unentkalkte Schnitt zeigt Osteozyten mit dunkelblauen Kernen. Der Maßstab entspricht einem Zehntel der Länge in den ersten beiden Ansichten.|Η μη απασβεστιωμένη τομή δείχνει οστεοκύτταρα με σκούρους μπλε πυρήνες. Η κλίμακα αντιστοιχεί στο ένα δέκατο του μήκους των δύο πρώτων όψεων.|Osteocyti cum nuclei blu in la sectione non decalcificata. La scala 1/10 di le prime due.
返回虎鲸切片|Back to orca|Zurück zum Orca|Πίσω στην όρκα|Redent ad la orca
图|Fig.|Abb.|Εικ.|Fig.
甲苯胺蓝|Toluidine blue|Toluidinblau|Κυανό τολουιδίνης|Toluidina blu
虎鲸在中列|Orca in center column|Orca in mittlerer Spalte|Όρκα στη μεσαία στήλη|Orca in il centrum
返回演化树|Back to evolution|Zurück zur Evolution|Πίσω στην εξέλιξη|Redent ad la evolutio
切片区域|Section region|Schnittbereich|Περιοχή τομής|La regio
层|Slice|Schicht|Τομή|Stratum
巨齿鲨牙齿|Megalodon tooth|Megalodon-Zahn|Δόντι μεγαλόδοντα|Dente di Megalodon
局部孔隙|Local porosity|Lokale Porosität|Τοπικό πορώδες|Porosita
断面|Cross section|Querschnitt|Εγκάρσια τομή|Sectio
虎鲸|Orca|Orca|Όρκα|Orca
第|Step|Schritt|Βήμα|Passus
步|steps|Schritte|βήματα|passi
连通分量|Components|Komponenten|Συνιστώσες|Componente
孔洞|Holes|Löcher|Οπές|Fori
边界|Boundary|Rand|Όριο|Limite
格边|edges|Kanten|ακμές|lati
占据|Occupied|Belegt|Κατειλημμένα|Occupati
格|cells|Zellen|κελιά|celle
上一步|Previous step|Vorheriger Schritt|Προηγούμενο βήμα|Ante
下一步|Next step|Nächster Schritt|Επόμενο βήμα|Post
拓扑步骤|Topology step|Topologieschritt|Βήμα τοπολογίας|Passus
Scanco 扫描。每格 18 µm，视野宽 1.44 mm。21 张相邻原始断面，阈值使用扫描仪原始数值。|Scanco scan. Cells measure 18 µm across a 1.44 mm field. The 21 adjacent sections use raw scanner values for thresholding.|Scanco-Scan. 18 µm pro Zelle, 1,44 mm Bildbreite. Die 21 benachbarten Schnitte verwenden Rohwerte als Schwelle.|Σάρωση Scanco, 18 µm ανά κελί σε πεδίο 1,44 mm. Οι 21 γειτονικές τομές χρησιμοποιούν τις αρχικές τιμές του σαρωτή για το κατώφλι.|Scanco, 18 µm per cella, 1.44 mm. 21 sectione contigue, soglia in valori originali.
同一扫描的 13 张代表性断面。每 12 个体素取一个样本，每格 216 µm。|Thirteen sections from the same scan. Every twelfth voxel is sampled, giving 216 µm per cell.|13 Schnitte desselben Scans. Jedes zwölfte Voxel wird erfasst, 216 µm pro Zelle.|13 τομές από την ίδια σάρωση. Δείγμα ανά 12 voxel, 216 µm ανά κελί.|13 sectione di il stesso scanus. Ogni 12 voxeli, 216 µm per cella.
比萨大学自然历史博物馆的装架扫描。剖切外表面后按闭合轮廓填充。可见轮廓与装架结构，无法分辨内部骨质。坐标为 1∶10 模型上的毫米数。|University of Pisa Natural History Museum mount. Closed surface contours are filled. The outlines and supports are visible, but internal bone tissue cannot be resolved. Coordinates are in millimeters on the 1∶10 model.|Montage des Naturkundemuseums der Universität Pisa. Geschlossene Oberflächenkonturen sind gefüllt. Umrisse und Halterungen sind sichtbar, inneres Knochengewebe ist nicht erkennbar. Koordinaten in Millimetern am Modell 1∶10.|Σκελετός του Μουσείου Φυσικής Ιστορίας του Πανεπιστημίου της Πίζας. Τα κλειστά περιγράμματα γεμίζουν. Φαίνονται περιγράμματα και στηρίγματα, αλλά δεν διακρίνεται ο εσωτερικός ιστός. Συντεταγμένες σε mm στο μοντέλο 1∶10.|Museo di Pisa. I contorni chiusi pieni. Visibili i contorni e i supporti, invisibile il tessuto interno. Coordinate in mm, modelus 1∶10.
`.trim().split('\n').map(line=>line.split('|'));
