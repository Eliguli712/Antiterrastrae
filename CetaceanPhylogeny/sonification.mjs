import { COLORS, normalise, prepareTree } from './tree-engine.mjs';
import {localTaxonName} from './taxon-labels.mjs';
import { measureBranchPalette } from './branch-palette.mjs';
import {createSoundtrack,noteFrequency,SCORE_BPM} from './soundtrack.mjs';
import {branchPitch,playBranchMotif} from './branch-music.mjs';
import {playCoda} from './coda-music.mjs';
import {findGeologicalUnit,geologicalName,openGeologyContext} from './geology-context.mjs';
import {measureGhostLineages,ghostSpansOnPath,ghostBranchColour,GHOST_DASH,GHOST_COPY} from './ghost-lineages.mjs';

import {playLineageSweep,coexistingGroups,SWEEP_MS} from './lineage-sweep.mjs';

const MODES={
 en:['View','Tree and soundtrack','Tree focus','Soundtrack focus','Sound character','Ocean-inspired','Clear tones','Expanding arcs use moving pitches. Paired arcs mark overlapping fossil records from different displayed groups.'],
 de:['Ansicht','Baum und Musik','Baumansicht','Musikansicht','Klang','Ozeanisch','Klare Töne','Wachsende Bögen erklingen mit gleitenden Tonhöhen. Doppelbögen markieren zeitlich überlappende Fossilbefunde.'],
 el:['Προβολή','Δέντρο και μουσική','Δέντρο','Μουσική','Ήχος','Ωκεάνιος','Καθαροί τόνοι','Τα τόξα συνοδεύονται από κινούμενες συχνότητες. Τα ζεύγη δείχνουν επικαλυπτόμενες καταγραφές.'],
 zh:['显示','演化树与声轨','演化树','专注聆听','音色','海洋音色','清晰音符','弧线扩展时播放滑音。两道弧线对应不同显示支系的化石记录在时间上重叠。']
};
const MODE_KEYS=['displayMode','bothViews','treeView','soundView','character','ocean','clear','sweepNote'];
const LEGEND = {
 all:['Shared branch','Gemeinsamer Ast','Κοινός κλάδος','共同分支',45],
 archaeocetes:['Early whales','Frühe Wale','Πρώιμα κητώδη','早期鲸类',48],
 basilosaurids:['Basilosaurids','Basilosauriden','Βασιλοσαυρίδες','龙王鲸科',51],
 mysticetes:['Baleen whales','Bartenwale','Μυστακοκήτη','须鲸类',55],
 odontocetes:['Toothed whales','Zahnwale','Οδοντοκήτη','齿鲸类',57],
 physeteroids:['Sperm whales','Pottwale','Φυσητηροειδή','抹香鲸类',60],
 delphinoids:['Delphinoids','Delfinartige','Δελφινοειδή','海豚总科',64],
 ziphiids:['Beaked whales','Schnabelwale','Ζιφιοειδή','喙鲸科',62],
 other:['Other cetaceans','Weitere Wale','Άλλα κητώδη','其他鲸类',59],
};
const TAXA = [
 'Pakicetus attocki','Ambulocetus natans','Rodhocetus kasranii','Basilosaurus isis','Dorudon atrox',
 'Cynthiacetus peruvianus','Mystacodon selenensis','Coronodon havensteini','Simocetus rayi','Janjucetus hunderi',
 'Waipatia maerewhenua','Kentriodon pernix','Livyatan melvillei','Messapicetus gregarius',
 'Odobenocetops peruvianus','Orcinus citoniensis','Physeter macrocephalus','Ziphius cavirostris',
 'Orcinus orca','Balaenoptera musculus',
];
const LANGS=['en','de','el','zh'];
const COPY = {
 en:{skip:'Skip to the score',kicker:'CetaceanPhylogeny · Sonification',title:'Evolution in sound',intro:'Follow representative whale lineages from the Eocene to the present. Play the timeline or tap a branch, fossil-age bound or species name to hear its cue.',atlas:'Return to the phylogeny',cv:'Research CV',sourceTree:'Published tree',tips:'tips',scoreTime:'Deep time',score:'Phylogeny score',instructions:'The tree, fossil bounds and musical grid share the same time axis.',play:'Play score',pause:'Pause',reset:'Restart',sound:'Sound',scale:'Geological time per quarter note',division:'Beat division',quarter:'Quarter notes',eighth:'Eighth notes',sixteenth:'Sixteenth notes',timePosition:'Time position',loading:'Loading the dated tree…',failure:'The dated tree could not load. Try reloading.',chartTitle:'Dated whale branches and fossil occurrence bounds',chartDescription:'Older ages are at left. Branches use modeled node ages. Pale bars show fossil occurrence intervals and dots at the present mark living tips.',branchKey:'Modeled branch',earlyKey:'Older fossil bound',lateKey:'Younger fossil bound',livingKey:'Living tip',selection:'Selected cue',selectHint:'Select a branch or fossil marker to read its age and sound.',method:'From age to musical time',how:'At 90 BPM, the chosen number of million years maps to one quarter note. The subdivision snaps cue onsets to the nearest grid position. Branch length and fossil intervals remain at their original ages.',limits:'Pitches identify display lineages. Rising and falling cues mark the older and younger fossil bounds. Fossil bounds describe the published record. Actual appearances and extinctions can fall outside them.',recordings:'All cues are synthesized tones. The atlas provides the full tree and evidence records.',dataset:'Source tree data',strata:'ICS time scale',atAge:'Representatives recorded here',noActive:'No selected representative has a fossil interval at this position.',age:'Age',duration:'Displayed span',pitch:'Pitch',bar:'Bar',beat:'beat',unknown:'A living tip marks the present. The source does not give a first occurrence here.',selectedTree:'Tree path between displayed nodes',fossil:'Fossil age interval',openTaxon:'Open taxon in the full tree',audioError:'Audio is unavailable in this browser. The score can still play visually.',present:'Present'},
 de:{skip:'Zur Partitur springen',kicker:'CetaceanPhylogeny · Sonifikation',title:'Evolution als Klang',intro:'Verfolgen Sie ausgewählte Walstammlinien vom Eozän bis heute. Spielen Sie die Zeitachse ab oder tippen Sie auf einen Ast, eine Fossilgrenze oder einen Artnamen.',atlas:'Zurück zur Phylogenie',cv:'Forschungsprofil',sourceTree:'Publizierter Baum',tips:'Endtaxa',scoreTime:'Geologische Zeit',score:'Phylogenetische Partitur',instructions:'Der Stammbaum, die Fossilgrenzen und das metrische Raster teilen dieselbe Zeitachse.',play:'Partitur abspielen',pause:'Pause',reset:'Neustart',sound:'Ton',scale:'Geologische Zeit pro Viertelnote',division:'Unterteilung',quarter:'Viertelnoten',eighth:'Achtelnoten',sixteenth:'Sechzehntelnoten',timePosition:'Zeitposition',loading:'Datierter Stammbaum wird geladen…',failure:'Der datierte Baum konnte nicht geladen werden. Bitte laden Sie die Seite neu.',chartTitle:'Datierte Waläste und fossile Fundgrenzen',chartDescription:'Ältere Alter liegen links. Linien verwenden modellierte Knotenalter, helle Balken Fossilintervalle und Punkte rezente Taxa.',branchKey:'Modellierter Ast',earlyKey:'Ältere Fossilgrenze',lateKey:'Jüngere Fossilgrenze',livingKey:'Rezentes Endtaxon',selection:'Gewähltes Tonsignal',selectHint:'Ast oder Fossilmarker auswählen, um Alter und Ton abzurufen.',method:'Vom Alter zur musikalischen Zeit',how:'Bei 90 BPM entspricht die gewählte Anzahl Jahrmillionen einer Viertelnote. Die Unterteilung rückt Toneinsätze auf den nächsten Rasterpunkt. Äste und Fossilintervalle behalten ihre Originalalter.',limits:'Tonhöhen kennzeichnen die dargestellten Linien. Auf- und absteigende Töne markieren ältere und jüngere Fossilgrenzen. Sie beschreiben den publizierten Befund. Auftreten und Aussterben können außerhalb liegen.',recordings:'Alle Töne sind synthetisch. Der Atlas enthält den vollständigen Baum und die Belege.',dataset:'Stammbaumdaten',strata:'ICS-Zeitskala',atAge:'Hier belegte Vertreter',noActive:'Kein ausgewählter Vertreter hat hier ein Fossilintervall.',age:'Alter',duration:'Angezeigte Spanne',pitch:'Tonhöhe',bar:'Takt',beat:'Schlag',unknown:'Der rezente Endpunkt markiert die Gegenwart. Die Quelle gibt hier kein Erstauftreten an.',selectedTree:'Stammbaumpfad zwischen dargestellten Knoten',fossil:'Fossiles Altersintervall',openTaxon:'Taxon im vollständigen Baum öffnen',audioError:'Audio ist in diesem Browser nicht verfügbar. Die Partitur läuft weiterhin visuell.',present:'Heute'},
 el:{skip:'Μετάβαση στην παρτιτούρα',kicker:'CetaceanPhylogeny · Ηχοποίηση',title:'Η εξέλιξη σε ήχους',intro:'Ακολουθήστε αντιπροσωπευτικές γραμμές κητωδών από το Ηώκαινο έως σήμερα. Αναπαραγάγετε τον χρόνο ή πατήστε έναν κλάδο, ένα όριο απολιθώματος ή όνομα είδους.',atlas:'Επιστροφή στη φυλογένεση',cv:'Ερευνητικό βιογραφικό',sourceTree:'Δημοσιευμένο δέντρο',tips:'απολήξεις',scoreTime:'Γεωλογικός χρόνος',score:'Φυλογενετική παρτιτούρα',instructions:'Το δέντρο, τα όρια των απολιθωμάτων και το μουσικό πλέγμα έχουν κοινό χρονικό άξονα.',play:'Αναπαραγωγή',pause:'Παύση',reset:'Επανεκκίνηση',sound:'Ήχος',scale:'Γεωλογικός χρόνος ανά τέταρτο',division:'Υποδιαίρεση ρυθμού',quarter:'Τέταρτα',eighth:'Όγδοα',sixteenth:'Δέκατα έκτα',timePosition:'Χρονική θέση',loading:'Φόρτωση του χρονολογημένου δέντρου…',failure:'Το δέντρο δεν φορτώθηκε. Δοκιμάστε ανανέωση.',chartTitle:'Χρονολογημένοι κλάδοι και όρια απολιθωμάτων',chartDescription:'Οι παλαιότερες ηλικίες είναι αριστερά. Οι κλάδοι χρησιμοποιούν ηλικίες μοντέλου, οι φωτεινές γραμμές απολιθωματικά διαστήματα και οι τελείες ζώντα είδη.',branchKey:'Κλάδος μοντέλου',earlyKey:'Παλαιότερο απολιθωματικό όριο',lateKey:'Νεότερο απολιθωματικό όριο',livingKey:'Ζώσα απόληξη',selection:'Επιλεγμένο ηχητικό σήμα',selectHint:'Επιλέξτε κλάδο ή όριο για ηλικία και ήχο.',method:'Από ηλικία σε μουσικό χρόνο',how:'Στα 90 BPM, τα επιλεγμένα εκατομμύρια έτη αντιστοιχούν σε ένα τέταρτο. Η υποδιαίρεση μετακινεί τις ενάρξεις στο πλησιέστερο σημείο. Οι ηλικίες στο δέντρο και στα απολιθώματα διατηρούνται.',limits:'Οι νότες δηλώνουν τις γραμμές της προβολής. Οι ανοδικοί και καθοδικοί ήχοι σηματοδοτούν παλαιότερα και νεότερα όρια απολιθωμάτων. Η πραγματική εμφάνιση ή εξαφάνιση μπορεί να βρίσκεται εκτός αυτών.',recordings:'Όλοι οι τόνοι είναι συνθετικοί. Ο άτλαντας παρέχει το πλήρες δέντρο και τις πηγές.',dataset:'Δεδομένα δέντρου',strata:'Χρονική κλίμακα ICS',atAge:'Αντιπρόσωποι με καταγραφή εδώ',noActive:'Κανένας επιλεγμένος αντιπρόσωπος δεν έχει διάστημα απολιθωμάτων εδώ.',age:'Ηλικία',duration:'Εμφανιζόμενο διάστημα',pitch:'Ύψος',bar:'Μέτρο',beat:'χτύπος',unknown:'Η ζώσα απόληξη δείχνει το παρόν. Η πηγή δεν παρέχει εδώ πρώτη εμφάνιση.',selectedTree:'Διαδρομή μεταξύ εμφανιζόμενων κόμβων',fossil:'Ηλικιακό διάστημα απολιθωμάτων',openTaxon:'Άνοιγμα στο πλήρες δέντρο',audioError:'Ο ήχος δεν διατίθεται σε αυτό το πρόγραμμα. Η παρτιτούρα παίζει οπτικά.',present:'Σήμερα'},
 zh:{skip:'跳到演化声谱',kicker:'CetaceanPhylogeny · 数据声化',title:'聆听鲸类演化',intro:'从始新世到今天，探索代表性鲸类谱系。播放时间轴，或轻触分支、化石年代界限或物种名称，聆听对应提示音。',atlas:'返回系统发育树',cv:'研究简历',sourceTree:'已发表的演化树',tips:'个末端分类单元',scoreTime:'地质时间',score:'种系发生声谱',instructions:'分支、化石年代范围与音乐节拍共用一条时间轴。',play:'播放声谱',pause:'暂停',reset:'从头开始',sound:'声音',scale:'每个四分音符对应的地质时长',division:'音乐分度',quarter:'四分音符',eighth:'八分音符',sixteenth:'十六分音符',timePosition:'时间位置',loading:'正在加载具年代标定的演化树…',failure:'演化树加载失败，请刷新页面。',chartTitle:'鲸类演化分支与化石年代范围',chartDescription:'左侧为较早年代。树枝表示模型节点年龄，淡色线段表示化石年龄范围，现代端点以圆点标出。',branchKey:'模型分支',earlyKey:'化石记录较早界限',lateKey:'化石记录较晚界限',livingKey:'现生端点',selection:'所选提示音',selectHint:'轻触一条分支或一个化石标记，查看年代并播放声音。',method:'地质年代如何映射为音乐',how:'演奏速度为 90 BPM。所选的百万年数对应一个四分音符。提示音的起始位置吸附到最近的音乐分度，树枝长度与化石范围保持原始年代。',limits:'音高用于标识图中展示的谱系。升音与降音分别表示化石记录的较早与较晚界限。物种实际首次出现和灭绝的年代可能超出已发表记录的范围。',recordings:'所有提示音均为合成音。完整演化树与证据见图谱。',dataset:'演化树源数据',strata:'国际地层委员会时间表',atAge:'这个年代有记录的代表物种',noActive:'所选代表物种在这个位置没有对应的化石年代范围。',age:'年龄',duration:'图示时长',pitch:'音高',bar:'小节',beat:'拍',unknown:'现生端点位于现在，该记录没有提供物种首现时间。',selectedTree:'所展示节点之间的演化路径',fossil:'化石年代范围',openTaxon:'在完整演化树中查看物种',audioError:'当前浏览器无法播放声音，仍可查看时间轴动画。',present:'现在'},
};
const DETAILS = {
 en:{waveform:'Waveform', spectrum:'Frequency spectrum · 0–2 kHz', library:'Research library', splitKey:'Modeled split', near:'Nearest documented representatives', noActive:'No selected fossil range includes this age.',
 atAge:'Representatives recorded at this age', toneLibrary:'Lineage tones', toneLibraryIntro:'Tap a lineage to hear the pitch used in the score.',
 grid:'Each grid division', elapsed:'Playback duration', branchNote:'Branch lengths represent model time. Audible branch cue lengths are compressed.',
 soundtrackNote:'An instrumental score plays across the timeline. Lineage, depth and branch order shape the pitches. Branch splits and fossil bounds have distinct note patterns.',
 gradientKey:'Branch gradients encode distance from the root, the share of displayed descendant tips and distance to the youngest displayed descendant.'},
 de:{waveform:'Wellenform', spectrum:'Frequenzspektrum · 0–2 kHz', library:'Forschungsbibliothek', splitKey:'Modellierte Aufspaltung', near:'Zeitlich nächste belegte Vertreter', noActive:'Kein ausgewähltes Fossilintervall umfasst diesen Zeitpunkt.',
 atAge:'Für dieses Alter belegte Vertreter', toneLibrary:'Klangbibliothek', toneLibraryIntro:'Tippen Sie auf eine Linie, um ihren Ton in der Partitur zu hören.',
 grid:'Pro Rasterteilung', elapsed:'Spieldauer', branchNote:'Die Astlängen zeigen die Modellzeit. Die Astsignale werden hörbar verkürzt.',
 soundtrackNote:'Instrumentalmusik begleitet die Zeitleiste. Abstammungsgruppe, Tiefe und Astfolge prägen die Tonhöhen. Verzweigungen und Altersgrenzen von Fossilien haben eigene Tonfolgen.',
 gradientKey:'Astfarbverläufe zeigen Abstand zur Wurzel, den Anteil dargestellter Nachfahren und Abstand zum jüngsten dargestellten Endtaxon.'},
 el:{waveform:'Κυματομορφή', spectrum:'Φάσμα συχνοτήτων · 0–2 kHz', library:'Ερευνητική βιβλιοθήκη', splitKey:'Εκτιμώμενη διακλάδωση', near:'Χρονικά πλησιέστεροι τεκμηριωμένοι εκπρόσωποι', noActive:'Κανένα επιλεγμένο διάστημα δεν καλύπτει αυτή την ηλικία.',
 atAge:'Καταγεγραμμένοι εκπρόσωποι αυτής της ηλικίας', toneLibrary:'Βιβλιοθήκη ήχων', toneLibraryIntro:'Πατήστε μια γραμμή για να ακούσετε τον αντίστοιχο τόνο.',
 grid:'Ανά υποδιαίρεση', elapsed:'Διάρκεια αναπαραγωγής', branchNote:'Τα μήκη των κλάδων δείχνουν χρόνο του μοντέλου. Οι ήχοι των κλάδων έχουν συντομευμένη διάρκεια.',
 soundtrackNote:'Ορχηστρική μουσική συνοδεύει το χρονολόγιο. Η γενεαλογική ομάδα, το βάθος και η σειρά των κλάδων καθορίζουν τα ύψη των φθόγγων. Οι διακλαδώσεις και τα ηλικιακά όρια απολιθωμάτων έχουν διακριτά μοτίβα.',
 gradientKey:'Οι διαβαθμίσεις δείχνουν την απόσταση από τη ρίζα, το μερίδιο των εμφανιζόμενων απογόνων και την απόσταση από το νεότερο εμφανιζόμενο άκρο.'},
 zh:{waveform:'实时声轨波形', spectrum:'实时频谱 · 0–2 kHz', library:'研究资料库', splitKey:'模型分叉', near:'年代最接近的已记录代表物种', noActive:'所选代表物种的化石区间未覆盖此年代。',
 atAge:'此年代有记录的代表物种', toneLibrary:'支系音色库', toneLibraryIntro:'轻触支系即可试听演化声谱中的音高。',
 grid:'每格时值', elapsed:'完整播放时长', branchNote:'枝长表示模型时间，提示音时长经过压缩。',
 soundtrackNote:'器乐声轨贯穿时间轴。支系、分支深度和顺序影响音高。分叉与化石年代上下界各有不同音型。',
 gradientKey:'分支渐变编码距根节点的距离、显示样本中的后代比例，以及距最晚采样末端的距离。'},
};
const CUE_KEYS = {branch:'branchKey',split:'splitKey',early:'earlyKey',late:'lateKey',living:'livingKey'};
const extraKeys=['coda','scope','fullTree','representativeTree','customTree','chooseTaxa','speciesPick','addSpecies','displayLinks','treeOnly','coexistence','stem','transition','crown','interpretation','codaMethod','selectedCount','notFound','unchecked','recentFossil','rootDistance','crownAge','ageExact','overlapLegend'];
const extraCopy={
 en:['Coda clicks · 4:7','Taxa to play','Full dated tree','Representative taxa','Selected lineages and species','Choose lineages and species','Add a species','Add and listen','Relationships shown','Evolutionary tree','Tree with fossil coexistence','Cetacean stem','Edge entering crown','Cetacean crown','The dated tree keeps the published ancestry and calibrated branch lengths. The optional links show overlapping fossil records. A ladder-like reading obscures coexisting and extinct lineages.','Synthetic clicks vary rhythm, tempo, rubato, ornamentation and one or two resonant bands. The 4:7 tuning sets the musical tension layer. The clicks are a sonification inspired by Project CETI.','Source tips shown','No matching species. Try a scientific name.','Choose a lineage or add a species to build a selection.','Recent taxon from a separate study. Listen to the published occurrence without assigning a node age.','Source distance from root','Modeled age of the crown','Sound begins at the source’s age. The beat grid is a reading guide.','Dashed arcs connect overlapping fossil intervals at the same time position.'],
 zh:['咔嗒序列 · 4:7','播放范围','完整定年树','代表性物种','选定的支系与物种','选择支系与物种','添加物种','添加并试听','显示关系','演化树','演化树与化石共存连线','鲸类干群','进入冠群的分支','鲸类冠群','定年树保留论文的推定祖先关系和校准枝长。附加连线表示化石记录在时间上重叠。把演化读成一条直线，会掩盖并存支系和灭绝支系。','合成点击分别变化节律、速度、弹性时值、装饰点击及一组或两组共振频带。此处将“47 mid-ratio”解释为张力和声的 4:7 音程。声化参考 Project CETI。','显示的源树末端','找不到匹配的物种，请尝试学名。','请选择支系或添加物种。','该新种来自独立研究。试听使用已发表的产出资料，节点年龄另有待定。','距源树根节点','冠群节点的模型年龄','声音按来源年代起奏。节拍网格用于读图。','虚线弧把同一年代位置上有重叠化石记录的支系相连。'],
 de:['Coda-Klicks · 4:7','Taxa zur Wiedergabe','Vollständiger datierter Baum','Repräsentative Taxa','Gewählte Linien und Arten','Linien und Arten wählen','Art hinzufügen','Hinzufügen und anhören','Beziehungen anzeigen','Stammbaum','Stammbaum mit fossiler Koexistenz','Stammgruppe der Wale','Ast zur Kronengruppe','Kronengruppe der Wale'],
 el:['Κλικ coda · 4:7','Ταξινομικές μονάδες','Πλήρες χρονολογημένο δέντρο','Αντιπροσωπευτικά είδη','Επιλεγμένες γραμμές και είδη','Επιλογή γραμμών και ειδών','Προσθήκη είδους','Προσθήκη και ακρόαση','Προβολή σχέσεων','Εξελικτικό δέντρο','Δέντρο με χρονική συνύπαρξη','Ομάδα στελέχους','Κλάδος προς το στέμμα','Ομάδα στέμματος'],
};
const SVG='http://www.w3.org/2000/svg', BPM=SCORE_BPM, SECONDS_PER_BEAT=60/BPM;
const $=id=>document.getElementById(id);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const read=async path=>{const response=await fetch(path);if(!response.ok)throw Error(path);return response.json();};
function language() {
 const requested=new URLSearchParams(location.search).get('lang');
 if(LANGS.includes(requested)) return requested;
 return 'en';
}
const state={lang:language(),age:null,root:null,nodes:[],tips:[],units:[],selected:null,playing:false,
 scope:'full',groups:new Set(),picked:new Map(),scale:2,division:2,repeat:0,events:[],frame:0,lastCue:null};
let sourceTree;
const taxaByName=new Map();
const ghostText=()=>GHOST_COPY[state.lang]||GHOST_COPY.en;
function text(key){
 const extraIndex=extraKeys.indexOf(key);
 if(extraIndex>=0)return extraCopy[state.lang][extraIndex]??extraCopy.en[extraIndex];
 const modeIndex=MODE_KEYS.indexOf(key);
 if(modeIndex>=0)return MODES[state.lang][modeIndex];
 if(key==='ghostKey')return ghostText().label;
 if(key==='ghostMethod')return ghostText().detail;
 return DETAILS[state.lang][key]??COPY[state.lang][key]??COPY.en[key]??key;
}
const number=(n,d=2)=>new Intl.NumberFormat(state.lang,{maximumFractionDigits:d}).format(n);
const ma=(n,d)=>number(n,d)+' Ma';
const older=(a,b)=>Math.max(a,b), younger=(a,b)=>Math.min(a,b);
const groupName=group=>(LEGEND[group]||LEGEND.other)[LANGS.indexOf(state.lang)];
const midi=group=>(LEGEND[group]||LEGEND.other)[4];
const pitch=m=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][m%12]+(Math.floor(m/12)-1);
const boundSpan=r=>r&&[older(...r),younger(...r)];
function tag(name,attributes={},content='') {
 const element=document.createElementNS(SVG,name);
 for(const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
 if(content) element.textContent=content;
 return element;
}
function html(name,content) {const element=document.createElement(name);if(content)element.textContent=content;return element;}
function treeSubset(node,permitted) {
 const kids=(node.children||[]).map(child=>treeSubset(child,permitted)).filter(Boolean);
 if(!kids.length&&(node.children?.length||!permitted.has(node.id))) return null;
 return {data:node,children:kids,y:0};
}
function buildTree(tree) {
 const custom=state.scope==='custom';
 const names=new Set(TAXA.map(normalise));
 const allowed=tree.leaves.filter(node=>state.scope==='full'||
  (custom?state.groups.has(node.group)||state.picked.has(normalise(node.name)):names.has(normalise(node.name))));
 if(!allowed.length)return false;
 const permitted=new Set(allowed.map(node=>node.id));
 const fullGhostMap=measureGhostLineages(tree);
 state.nodes=[];state.tips=[];
 let row=0;
 const root=treeSubset(tree.root,permitted);
 function index(node,parent=null,sibling=0) {
  node.parent=parent;
  node.depth=parent?parent.depth+1:0;
  node.sibling=sibling;
  node.ghosts=parent?ghostSpansOnPath(parent.data,node.data,fullGhostMap):[];
  node.age=node.data.age<1e-7?0:node.data.age;
  node.range=boundSpan(node.data.occurrenceMa);
  node.group=node.data.group || 'other';
  state.nodes.push(node);
  if(node.children.length) {
   node.children.forEach((child,indexInClade)=>index(child,node,indexInClade));
   node.y=(node.children[0].y+node.children.at(-1).y)/2;
  } else {
   node.y=122+row++*rowHeight();
   state.tips.push(node);
  }
 }
 index(root);
 state.root=root;
 state.sampledGroups=state.tips.filter(node=>node.range).map(node=>({group:node.group,range:[node.range[1],node.range[0]],node}));
 return true;
}
const rowHeight=()=>state.scope==='full'?24:34;
function elapsed(age) {return state.root.age-age;}
function beatAt(age,subdivision=state.division) {
 return Math.round(elapsed(age)/state.scale*subdivision)/subdivision;
}
function cue(node,kind) {
 const start=kind==='branch'?node.parent.age:kind==='early'?node.range[0]:kind==='late'?node.range[1]:node.age;
 const end=kind==='branch'?node.age:start;
 return {node,kind,start,end,midi:branchPitch(midi(node.group),node.depth,node.sibling),id:node.data.id+':'+kind};
}
function cueLabel(data) {
 const name=data.node.children.length?groupName(data.node.group):localTaxonName(data.node.data.display,state.lang);
 const suffix=data.kind==='branch'&&data.node.ghosts.length?' · '+ghostText().label:'';
 return name+' · '+text(CUE_KEYS[data.kind])+suffix;
}
function createEvents() {
 const events=state.nodes.filter(n=>n.parent).map(n=>cue(n,'branch'));
 events.push(...state.nodes.filter(n=>n.children.length>1).map(n=>cue(n,'split')));
 for(const tip of state.tips) {
  if(!tip.range)continue;
  if(tip.range[0]===0)events.push(cue(tip,'living'));
  else {
   events.push(cue(tip,'early'));
   if(tip.range[0]!==tip.range[1])events.push(cue(tip,'late'));
  }
 }
 return events.map(event=>({...event,at:clamp(elapsed(event.start),0,state.root.age)}))
   .sort((a,b)=>a.at-b.at || b.start-a.start);
}
let chartMarks=[],treeMarks=[],splitMarks=[],branchElements=new Map(),cursor,cursorPoint,pixelAt,representativeKey='',sweepLayer,overlapLayer,overlapKey='',stopSweep;

function setTransport() {
 $('play').setAttribute('aria-pressed',String(state.playing));
 $('play-icon').textContent=state.playing?'Ⅱ':'▶';
 $('play-label').textContent=text(state.playing?'pause':'play');
}

function setCurrentCue(data) {
 state.lastCue=data;
 const output=$('current-cue');
 output.hidden=!data;
 output.textContent=data?cueLabel(data)+' · '+ma(data.start,3)+' · '+pitch(data.midi):'';
}
function marker(data,...parts) {
 const group=tag('g',{role:'button',tabindex:0,'aria-label':cueLabel(data),'aria-pressed':data.id===state.selected?.id,'data-cue-kind':data.kind});
 group.append(tag('title',{},cueLabel(data)+' · '+ma(data.start)),...parts);
 const activate=()=>{state.repeat++;pause();select(data,true);};
 group.addEventListener('click',activate);
 group.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key===' '){event.preventDefault();activate();}
 });
 if(!branchElements.has(data.id))branchElements.set(data.id,[]);
 branchElements.get(data.id).push(group);
 return group;
}
function bindGeology(element,unit,label) {
 element.setAttribute('aria-label',label);
 const activate=()=>openGeologyContext(unit,state.lang);
 element.addEventListener('click',activate);
 if(element.namespaceURI===SVG){
  element.setAttribute('tabindex','0');element.setAttribute('role','button');
  element.addEventListener('keydown',event=>{
   if(event.key==='Enter'||event.key===' '){event.preventDefault();activate();}
  });
 }
}
const geologyName=unit=>geologicalName(unit,state.lang);

function renderStrata() {
 const strip=$('score-strata');
 strip.replaceChildren();
 for(const rank of ['period','epoch','age']) {
  const row=html('div');row.className='score-strata-row';
  for(const unit of state.units.filter(u=>u.rank===rank&&u.younger<state.root.age).sort((a,b)=>b.older-a.older)){
   const label=geologyName(unit),button=html('button',label);
   button.type='button';button.dataset.unit=unit.id;
   button.title=label+' · '+ma(unit.older,3)+' → '+ma(unit.younger,3);
   bindGeology(button,unit,button.title);row.append(button);
  }
  if(row.childElementCount)strip.append(row);
 }
}
function renderChart() {
 const chart=$('chart'),age=state.root.age, left=35,right=870,height=148+state.tips.length*rowHeight();
 pixelAt=value=>left+(age-clamp(value,0,age))/age*(right-left);
 chart.setAttribute('viewBox','0 0 1120 '+height);
 chart.replaceChildren(tag('title',{id:'chart-title'},text('chartTitle')),tag('desc',{id:'chart-description'},text('chartDescription')));
 branchElements=new Map();
 chartMarks=[];
 treeMarks=[];
 splitMarks=[];
 representativeKey='';
 const bands=tag('g',{class:'epochs'});
 for(const epoch of state.units.filter(u=>u.rank==='epoch'&&u.younger<age)) {
  const x1=pixelAt(epoch.older),x2=pixelAt(epoch.younger),label=geologyName(epoch);
  const band=tag('g');
  band.append(tag('title',{},label+' · '+ma(epoch.older)+' – '+ma(epoch.younger)),
   tag('rect',{x:x1,y:14,width:Math.max(0,x2-x1),height:26,fill:epoch.color,'fill-opacity':.35}));
  if(x2-x1>42)band.append(tag('text',{x:(x1+x2)/2,y:31,'text-anchor':'middle',class:'epoch-label'},label));
  bindGeology(band,epoch,label);
  bands.append(band);
 }
 chart.append(bands);
 const grid=tag('g',{'aria-hidden':'true'});
 for(let i=0;i*state.scale/state.division<=age;i++){
  const value=age-i*state.scale/state.division,x=pixelAt(value),measure=i%(state.division*4)===0;
  grid.append(tag('line',{x1:x,x2:x,y1:44,y2:height-22,class:measure?'bar-grid':'vertical-grid'}));
  if(measure)grid.append(tag('text',{x:x+3,y:58,class:'time-label'},text('bar')+' '+number(i/(state.division*4)+1,0)));
 }
 chart.append(grid);
 const datedTicks=tag('g');
 for(let value=Math.floor(age/5)*5;value>=0;value-=5){
  const label=ma(value,0),tick=tag('text',{x:pixelAt(value),y:82,'text-anchor':'middle',class:'time-label'},label);
  const unit=findGeologicalUnit(state.units,value);
  if(unit)bindGeology(tick,unit,label+' · '+geologyName(unit));
  datedTicks.append(tick);
 }
 chart.append(datedTicks);
 const connections=tag('g',{'aria-hidden':'true'});
 for(const parent of state.nodes)if(parent.children.length>1) {
  const x=pixelAt(parent.age);
  connections.append(tag('line',{x1:x,x2:x,y1:parent.children[0].y,y2:parent.children.at(-1).y,stroke:'#4e7d84','stroke-width':1.6}));
 }
 chart.append(connections);
 const branches=measureBranchPalette(state.root,{dated:true,rootAge:age});
 const defs=tag('defs');
 const branchGroup=tag('g');
 for(const node of state.nodes)if(node.parent) {
  const data=cue(node,'branch'),y=node.y,x1=pixelAt(data.start),x2=pixelAt(data.end),col=COLORS[node.group]||COLORS.other;
  const line={x1,x2,y1:y,y2:y},palette=branches.get(node.data.id);
  const stops=[palette?.from||col,palette?.to||col];
  const gradientId='score-gradient-'+treeMarks.length;
  function gradient(id,colours){
   if(x2<=x1)return colours[1];
   const shape=tag('linearGradient',{id,gradientUnits:'userSpaceOnUse',...line});
   shape.append(...colours.map((stroke,i)=>tag('stop',{offset:i, 'stop-color':stroke})));
   defs.append(shape);
   return 'url(#'+id+')';
  }
  const stroke=gradient(gradientId,stops),parts=[];
  const ghostStroke=node.ghosts.length?gradient(gradientId+'-ghost',stops.map(ghostBranchColour)):null;
  const ordinary=(start,end)=>tag('line',{...line,x1:start,x2:end,class:'tree-line pick',stroke});
  let cursor=x1;
  for(const gap of node.ghosts){
   const start=pixelAt(gap.olderMa),end=pixelAt(gap.youngerMa);
   if(start>cursor)parts.push(ordinary(cursor,start));
   const mark=tag('line',{...line,x1:start,x2:end,class:'tree-line ghost-line',stroke:ghostStroke,'stroke-dasharray':GHOST_DASH.join(' ')});
   mark.append(tag('title',{},ghostText().label+' · '+ma(gap.olderMa,3)+' → '+ma(gap.youngerMa,3)));
   parts.push(mark);cursor=end;
  }
  if(cursor<x2||!parts.length)parts.push(ordinary(cursor,x2));
  const markerParts=x1===x2?[tag('circle',{cx:x1,cy:y,r:5,fill:stops[1],class:'pick'})]:parts;
  const element=marker(data,tag('line',{...line,class:'hit'}),...markerParts);
  element.classList.add('score-edge');
  if(palette?.role)element.dataset.crownRole=palette.role;
  branchGroup.append(element);
  treeMarks.push({element,start:data.start,end:data.end});
 }
 chart.append(defs,branchGroup);
 const splits=tag('g');
 for(const node of state.nodes.filter(item=>item.children.length>1)){
  const x=pixelAt(node.age),y=node.y;
  const element=marker(cue(node,'split'),tag('circle',{cx:x,cy:y,r:10,fill:'transparent'}),tag('rect',{
   x:x-3.6,y:y-3.6,width:7.2,height:7.2,transform:'rotate(45 '+x+' '+y+')',class:'split-point pick'
  }));
  splitMarks.push({element,age:node.age});splits.append(element);
 }
 chart.append(splits);
 for(const tip of state.tips) {
  const row=tag('g'), y=tip.y+9;
  let chosen=cue(tip,'branch'), highlight;
  if(tip.range&&tip.range[0]>0) {
   const x1=pixelAt(tip.range[0]),x2=pixelAt(tip.range[1]);
   highlight=tag('line',{x1,x2,y1:y,y2:y,class:'range'});
   row.append(highlight);
   const endpoint=(kind,x,fill)=>marker(cue(tip,kind),tag('circle',{cx:x,cy:y,r:10,fill:'transparent'}),tag('circle',{cx:x,cy:y,r:4,fill,class:'pick'}));
   row.append(endpoint('early',x1,'#f4cb92'));
   if(x2>x1)row.append(endpoint('late',x2,'#e98b74'));
   chosen=cue(tip,'early');
  } else if(tip.range&&tip.range[0]===0) {
   chosen=cue(tip,'living');
   row.append(marker(chosen,tag('circle',{cx:right,cy:y,r:10,fill:'transparent'}),tag('circle',{cx:right,cy:y,r:4,fill:'#e1faee',class:'pick'})));
  }
  const name=marker(chosen,tag('rect',{x:882,y:tip.y-12,width:232,height:24,fill:'transparent',class:'pick'}),tag('text',{x:891,y:tip.y+4,class:'taxon-label'},localTaxonName(tip.data.display,state.lang)));
  chartMarks.push({tip,name,highlight});
  row.append(name);chart.append(row);
 }
 cursor=tag('line',{x1:left,x2:left,y1:43,y2:height-19,class:'time-playhead'});
 cursorPoint=tag('circle',{cx:left,cy:43,r:4,class:'time-point'});
 chart.append(cursor,cursorPoint);
 overlapLayer=tag('g',{'aria-hidden':'true'});overlapKey='';
 sweepLayer=tag('g',{'aria-hidden':'true'});chart.append(overlapLayer,sweepLayer);
 chart.removeAttribute('hidden');
 updatePosition(state.age);
}
function nearestCue(tip,age) {
 if(!tip.range)return null;
 if(tip.range[0]===0)return cue(tip,'living');
 return cue(tip,Math.abs(age-tip.range[0])<=Math.abs(age-tip.range[1])?'early':'late');
}

function renderRepresentatives(active) {
 const label=$('live-taxa'),list=$('representatives');
 const shown=active.length?active.slice(0,8):state.tips.filter(tip=>tip.range).map(tip=>({
  tip,distance:Math.max(tip.range[1]-state.age,state.age-tip.range[0],0)
 })).sort((a,b)=>a.distance-b.distance||a.tip.y-b.tip.y).slice(0,3).map(row=>row.tip);
 const currentKey=[state.lang,Boolean(active.length),...shown.map(tip=>tip.data.id)].join('|');
 if(currentKey===representativeKey)return;
 representativeKey=currentKey;
 label.textContent=text(active.length?'atAge':shown.length?'near':'noActive')+(active.length>8?' · '+number(active.length,0):'');
 const nodes=shown.map(tip=>{
  const button=html('button');
  button.type='button';
  button.dataset.representative=tip.data.id;
  const name=html('i',localTaxonName(tip.data.display,state.lang));
  const age=html('small',tip.range[0]===0?text('present'):ma(tip.range[0],2)+' → '+ma(tip.range[1],2));
  button.append(name,age);
  button.addEventListener('click',()=>{state.repeat++;pause();select(nearestCue(tip,state.age),true);});
  return button;
 });
 list.replaceChildren(...nodes);
}

function followTimeCursor(x) {
 if(!state.playing)return;
 const view=$('chart-viewport'),chart=$('chart');
 const position=x*chart.getBoundingClientRect().width/1120;
 if(position>view.scrollLeft+view.clientWidth*.78) view.scrollLeft=position-view.clientWidth*.53;
}

function updatePosition(age) {
 if(!state.root)return;
 state.age=clamp(age,0,state.root.age);
 $('time-range').value=elapsed(state.age);
 $('play-age').textContent=state.age<1e-7?text('present'):ma(state.age);
 const beat=beatAt(state.age),bar=Math.floor(beat/4)+1;
 $('beat-readout').textContent=BPM+' BPM · 4/4 · '+text('bar')+' '+number(bar,0)+' · '+text('beat')+' '+number(1+beat%4);
 $('grid-readout').textContent=text('grid')+' · '+ma(state.scale/state.division,3)+' = '+number(SECONDS_PER_BEAT/state.division,3)+' s · '+text('elapsed')+' '+number(state.root.age/state.scale*SECONDS_PER_BEAT,1)+' s';
 const x=pixelAt(state.age);
 cursor?.setAttribute('x1',x);cursor?.setAttribute('x2',x);cursorPoint?.setAttribute('cx',x);
 const active=[];
 for(const {element,start,end} of treeMarks) {
  element.classList.toggle('tree-active',state.age<=start&&state.age>end);
  element.classList.toggle('tree-future',state.age>start);
  element.classList.toggle('tree-ended',state.age<=end);
 }
 for(const {element,age} of splitMarks)element.classList.toggle('split-past',state.age<=age);
 for(const {tip,name,highlight} of chartMarks){
  const on=Boolean(tip.range&&state.age<=tip.range[0]+1e-8&&state.age>=tip.range[1]-1e-8);
  name.classList.toggle('time-active',on);
  highlight?.classList.toggle('time-active',on);
  if(on)active.push(tip);
 }
 renderRepresentatives(active);
 renderCoexistence(active,x);
 followTimeCursor(x);
}
function renderCoexistence(active,x) {
 if(!overlapLayer)return;
 if($('relationship-view').value!=='overlap'){
  if(overlapLayer.firstChild)overlapLayer.replaceChildren();
  overlapKey='';return;
 }
 const lineages=new Map();
 for(const observed of active)if(observed.range[0]>0&&!lineages.has(observed.group))lineages.set(observed.group,observed);
 const rows=[...lineages.values()];
 const key=rows.map(row=>row.data.id).join('|')+'@'+Math.round(x/3);
 if(key===overlapKey)return;
 overlapKey=key;
 const arcs=[];
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1].y+9,b=rows[i].y+9;
  const bow=x+(x>790?-1:1)*Math.min(82,24+Math.abs(b-a)*0.06);
  const arc=tag('path',{d:`M${x} ${a} Q${bow} ${(a+b)/2} ${x} ${b}`,class:'overlap-link'});
  arc.append(tag('title',{},text('overlapLegend')));arcs.push(arc);
 }
 overlapLayer.replaceChildren(...arcs);
}
function showSelection(data) {
 const panel=$('selection');panel.replaceChildren(html('h2',text('selection')));
 if(!data){panel.append(html('p',text('selectHint')));return;}
 const heading=html('h3',cueLabel(data));panel.append(heading);
 const sourceName=data.node.data.display;
 if(!data.node.children.length&&localTaxonName(sourceName,state.lang)!==sourceName)panel.append(html('i',sourceName));
 if(data.kind==='branch'){
  const span=data.start-data.end;
  panel.append(html('p',text('selectedTree')+' · '+ma(data.start,3)+' → '+ma(data.end,3)),
   html('p',text('duration')+' · '+ma(span,3)+' · '+number(span/state.scale,3)+' ♩'),html('p',text('branchNote')));
  if(data.node.ghosts.length){
   const head=html('p'),list=html('ul');head.append(html('strong',ghostText().label));
   for(const gap of data.node.ghosts)list.append(html('li',ma(gap.olderMa,3)+' → '+ma(gap.youngerMa,3)));
   panel.append(head,list);
  }
 } else if(data.kind==='split')panel.append(html('p',text('age')+' · '+ma(data.start,3)));
 else if(data.kind==='living')panel.append(html('p',text('unknown')));
 else panel.append(html('p',text('age')+' · '+ma(data.start,3)),html('p',text('fossil')+' · '+ma(data.node.range[0],3)+' → '+ma(data.node.range[1],3)),html('p',text('duration')+' · '+ma(data.node.range[0]-data.node.range[1],3)));
 panel.append(html('p',text('pitch')+' · '+pitch(data.midi)+' · MIDI '+number(data.midi,0)+' · '+number(noteFrequency(data.midi),1)+' Hz'));
 if(data.node.data?.depthLength!=null)panel.append(html('p',text('rootDistance')+' · '+ma(data.node.data.depthLength,6)));
 const unit=findGeologicalUnit(state.units,data.start);
 if(unit){
  const stage=html('button',geologyName(unit)+' · '+ma(data.start,3));stage.type='button';
  bindGeology(stage,unit,stage.textContent);panel.append(stage);
 }
 if(!data.node.children.length){
  const link=html('a',text('openTaxon'));
  link.href='./atlas.html?lang='+state.lang+'&tree=cetacea-time&taxon='+encodeURIComponent(data.node.data.display);
  const paragraph=html('p');paragraph.append(link);panel.append(paragraph);
 }
}

function recentPreview(record,withAudio) {
 const panel=$('selection');
 const source=html('a',record.authors+' · '+record.year);source.href=record.sourceURL;
 const badge=html('span','new-species');badge.className='new-species';
 panel.replaceChildren(html('h2',record.latinName),badge,html('p',text('recentFossil')),
  html('p',record.placement),html('p',[record.age,record.locality].filter(Boolean).join(' · ')),source);
 if(withAudio){
  const ticket=state.repeat;
  void prepareAudio().then(()=>{
   if(ticket===state.repeat)playCue({kind:'early',midi:midi(record.group),
    node:{data:{id:record.latinName,display:record.latinName},y:0,group:record.group}}, {focused:true});
  });
 }
}

function renderScope() {
 const groups=$('filter-groups');
 groups.replaceChildren(...Object.keys(LEGEND).filter(key=>key!=='all').map(group=>{
  const label=html('label');
  const input=html('input');input.type='checkbox';input.dataset.group=group;input.checked=state.groups.has(group);
  label.append(input,html('span',groupName(group)));
  input.addEventListener('change',()=>{
   if(input.checked)state.groups.add(group);else state.groups.delete(group);
   applyScope('custom');
  });
  return label;
 }));
 $('picked-species').replaceChildren(...[...state.picked].map(([key,item])=>{
  const button=html('button',item.label+' ×');button.type='button';button.setAttribute('aria-label',item.label+' ×');
  button.addEventListener('click',()=>{state.picked.delete(key);applyScope('custom');});
  return button;
 }));
 if(state.root)$('scope-total').textContent=text('selectedCount')+' · '+number(state.tips.length,0)+' / '+number(sourceTree.leaves.length,0);
}

function applyScope(scope){
 if(!sourceTree)return;
 const previous=state.scope;
 state.repeat++;pause();state.scope=scope;
 if(!buildTree(sourceTree)){
  state.scope=previous;
  $('scope-message').textContent=text('unchecked');
  if(scope==='custom')$('choose-taxa').open=true;
 }else{
  $('scope-message').textContent='';
  state.selected=null;
  setCurrentCue(null);renderChart();showSelection(null);
 }
 $('scope').value=state.scope;
 renderScope();
}

function chooseSpecies(value,withAudio=true){
 const item=taxaByName.get(normalise(value));
 if(!item){$('scope-message').textContent=text('notFound');return false;}
 const key=normalise(item.label);
 state.picked.set(key,item);
 const requested=item.node?'custom':state.scope;
 applyScope(requested);
 if(item.node){
  const tip=state.tips.find(row=>row.data.id===item.node.id);
  if(tip){
   const data=nearestCue(tip,state.age)||cue(tip,'branch');
   select(data,withAudio);
   branchElements.get(data.id)?.at(-1)?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
 }else recentPreview(item.recent,withAudio);
 return true;
}
function sweepFor(node,overlap){
 if(!sweepLayer)return;
 stopSweep?.();
 const paired=Boolean(overlap),x=pixelAt(state.age),y=node.y;
 const arc=tag('g',{'data-kind':paired?'overlap':'split'});
 const colour=COLORS[node.group]||COLORS.all,direction=x>700?-1:1;
 const makePath=(x0,y0,sign,hue)=>{
  const end=x0+direction*132;
  return tag('path',{class:'score-sweep',stroke:hue,d:`M ${x0} ${y0} Q ${end} ${y0-125*sign} ${end+direction*98} ${y0-18*sign}`});
 };
 arc.append(makePath(x,y,1,colour));
 if(paired)arc.append(makePath(x,overlap.y,-1,COLORS[overlap.group]||COLORS.all));
 sweepLayer.replaceChildren(arc);
 setTimeout(()=>arc.remove(),SWEEP_MS+40);
 if($('sound').checked&&$('sound-character').value!=='coda')stopSweep=playLineageSweep(audio,master,{
  midi:midi(node.group),direction,paired,character:$('sound-character').value
 });
 wakeSoundtrack();
}

function select(data,withAudio) {
 if(state.selected)branchElements.get(state.selected.id)?.forEach(element=>element.setAttribute('aria-pressed','false'));
 state.selected=data;
 branchElements.get(data.id)?.forEach(element=>element.setAttribute('aria-pressed','true'));
 showSelection(data);
 if(withAudio){
  const ticket=state.repeat;
  setCurrentCue(data);updatePosition(data.start);
  if(data.kind==='split')sweepFor(data.node);
  void prepareAudio().then(()=>{if(ticket===state.repeat)playCue(data,{focused:true});});
 }
}
let audio,master,analyser,waveData,frequencyData,meterFrame,soundtrack;
const voices=new Set();
function renderToneLibrary(){
 const tones=$('tone-list');
 tones.replaceChildren(...Object.entries(LEGEND).map(([key])=>{
  const value=midi(key);
  const button=html('button');
  button.type='button';
  button.dataset.tone=key;
  button.append(html('span',groupName(key)),html('small',pitch(value)+' · MIDI '+number(value,0)));
  button.addEventListener('click',()=>{
   state.repeat++;pause();
   void prepareAudio().then(()=>playCue({kind:'tone',midi:value,node:{group:key,y:0,data:{id:key}}},{focused:true}));
  });
  return button;
 }));
}

function drawSoundtrack() {
 meterFrame=undefined;
 const wave=$('waveform'),spectrum=$('spectrum');
 const w=wave.getContext('2d'),f=spectrum.getContext('2d');
 const active=analyser&&$('sound').checked&&(state.playing||voices.size);
 if(active) {
  analyser.getByteTimeDomainData(waveData);
  analyser.getByteFrequencyData(frequencyData);
 }
 w.clearRect(0,0,wave.width,wave.height);
 f.clearRect(0,0,spectrum.width,spectrum.height);
 w.strokeStyle='#9ae8da';w.lineWidth=2;
 w.beginPath();
 for(let i=0;i<wave.width;i++) {
  const sample=active?waveData[Math.floor(i/wave.width*waveData.length)]:128;
  const y=wave.height/2+(sample-128)*wave.height/180;
  if(i===0)w.moveTo(i,y);else w.lineTo(i,y);
 }
 w.stroke();
 f.fillStyle='#efb887';
 const bands=32,width=spectrum.width/bands;
 const bins=active?Math.ceil(2000/audio.sampleRate*analyser.fftSize):0;
 for(let i=0;i<bands;i++) {
  const start=Math.floor(i* bins/bands),end=Math.ceil((i+1)*bins/bands);
  let strength=0;
  for(let bin=start;bin<end;bin++)strength=Math.max(strength,frequencyData[bin]||0);
  const h=Math.max(1,strength/255*(spectrum.height-8));
  f.fillRect(i*width,spectrum.height-h,Math.max(2,width-3),h);
 }
 if(active&&(state.playing||voices.size))wakeSoundtrack();
}

function wakeSoundtrack() {
 if(meterFrame===undefined)meterFrame=requestAnimationFrame(drawSoundtrack);
}

async function prepareAudio() {
 if(!$('sound').checked)return false;
 try{
  if(!audio){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)throw Error('Web Audio');
   audio=new Audio();
   master=audio.createGain();master.gain.value=.22;
   analyser=audio.createAnalyser();analyser.fftSize=2048;
   waveData=new Uint8Array(analyser.fftSize);
   frequencyData=new Uint8Array(analyser.frequencyBinCount);
   master.connect(analyser);analyser.connect(audio.destination);
   soundtrack=createSoundtrack(audio,master);
  }
  await audio.resume();
  return audio.state==='running';
 }catch{
  $('sound').checked=false;
  $('audio-status').textContent=text('audioError');
  return false;
 }
}
let codaVariation=0;
function playCue(data,{focused=false}={}) {
 if(!audio||audio.state!=='running'||!$('sound').checked)return;
 const duration=data.kind==='branch'?(data.start-data.end)/state.scale*SECONDS_PER_BEAT:.31;
 const bottom=state.tips.at(-1)?.y||1;
 const pan=1.32*(data.node.y/bottom-.5), character=$('sound-character').value;
 if(character==='coda'){
  const name=data.node.data.display||'',key=data.node.data.id||name;
  playCoda(audio,master,{midi:data.midi,kind:data.kind,key,depth:data.node.depth||0,variation:codaVariation++,
   physeter:normalise(name)==='physeter macrocephalus',pan,level:focused?1.25:.74},voices);
 } else playBranchMotif(audio,master,{midi:data.midi,group:data.node.group,kind:data.kind,duration,pan},voices);
 wakeSoundtrack();
}
function pause() {
 state.playing=false;cancelAnimationFrame(state.frame);
 soundtrack?.stop();
 stopSweep?.();
 setTransport();
 wakeSoundtrack();
 for(const voice of voices)try{voice.stop();}catch{}
}
async function play() {
 if(!state.root||state.playing)return;
 const ticket=++state.repeat;
 const soundReady=await prepareAudio();
 if(ticket!==state.repeat)return;
 const offset=state.age<=1e-7?0:elapsed(state.age), began=performance.now();
 state.events=createEvents();
 let overlapKey='',lastSweep=-Infinity;
 let index=state.events.findIndex(event=>event.at>=offset-.015);
 if(index<0)index=state.events.length;
 state.playing=true;setTransport();
 if(soundReady&&$('sound').checked&&$('sound-character').value!=='coda')soundtrack.start(offset/state.scale*SECONDS_PER_BEAT);
 wakeSoundtrack();
 function frame(now) {
  if(!state.playing)return;
  const elapsedMa=clamp(offset+(now-began)/1000/SECONDS_PER_BEAT*state.scale,0,state.root.age);
  soundtrack?.update(elapsedMa/state.scale*SECONDS_PER_BEAT);
  let split;
  while(index<state.events.length&&state.events[index].at<=elapsedMa+.001) {
   const event=state.events[index++];
   if(event.kind==='split')split=event.node;
   playCue(event);
   setCurrentCue(event);
  }
  updatePosition(state.root.age-elapsedMa);
  const groups=coexistingGroups(state.sampledGroups,state.age);
  const pair=[...groups.values()].slice(0,2);
  const key=pair.length===2?pair.map(item=>item.group).join('/'):'';
  if(now-lastSweep>=SWEEP_MS*.72){
   if(key&&key!==overlapKey){sweepFor(...pair);lastSweep=now;}
   else if(split){sweepFor(split);lastSweep=now;}
   overlapKey=key;
  }
  if(elapsedMa<state.root.age)state.frame=requestAnimationFrame(frame);
  else{
   state.playing=false;soundtrack?.stop();setTransport();wakeSoundtrack();
  }
 }
 state.frame=requestAnimationFrame(frame);
}
function localise(lang) {
 state.lang=lang;document.documentElement.lang=lang;
 document.title=text('title')+' | CetaceanPhylogeny';
 document.querySelectorAll('[data-copy]').forEach(element=>element.textContent=text(element.dataset.copy));
 document.querySelectorAll('[data-lang]').forEach(element=>element.setAttribute('aria-pressed',String(element.dataset.lang===lang)));
 $('atlas-link').href='./atlas.html?lang='+lang;
 $('score-library').href='./research-sources.html?lang='+lang;
 renderToneLibrary();
 renderScope();
 if(state.lastCue)setCurrentCue(state.lastCue);
 const p=new URLSearchParams(location.search);p.set('lang',lang);history.replaceState(null,'',location.pathname+'?'+p+location.hash);
 setTransport();
 if(state.root){renderStrata();renderChart();showSelection(state.selected);}
}
for(const button of document.querySelectorAll('[data-lang]'))button.addEventListener('click',()=>localise(button.dataset.lang));
$('play').addEventListener('click',()=>state.playing?(state.repeat++,pause()):void play());
$('reset').addEventListener('click',()=>{state.repeat++;pause();setCurrentCue(null);$('chart-viewport').scrollLeft=0;updatePosition(state.root.age);});
$('time-range').addEventListener('input',()=>{state.repeat++;pause();setCurrentCue(null);updatePosition(state.root.age-Number($('time-range').value));});
for(const [field,property] of [['pulse','scale'],['division','division']]){
 $(field).addEventListener('change',()=>{
  state.repeat++;pause();state[property]=Number($(field).value);
  if(state.root)renderChart();
 });
}
$('sound').addEventListener('change',async()=>{
 if(!$('sound').checked){
  soundtrack?.stop();
  stopSweep?.();
  for(const voice of voices)try{voice.stop();}catch{}
 }else if(state.playing&&await prepareAudio()&&state.playing&&$('sound').checked&&$('sound-character').value!=='coda'){
  soundtrack.start(elapsed(state.age)/state.scale*SECONDS_PER_BEAT);
 }
 wakeSoundtrack();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){state.repeat++;pause();}});
$('score-view').addEventListener('change',event=>$('score').dataset.view=event.target.value);
$('scope').addEventListener('change',event=>{
 if(event.target.value==='custom')$('choose-taxa').open=true;
 applyScope(event.target.value);
});
$('relationship-view').addEventListener('change',()=>updatePosition(state.age));
$('sound-character').addEventListener('change',()=>{if(state.playing){state.repeat++;pause();}});
$('species-form').addEventListener('submit',event=>{
 event.preventDefault();
 if(chooseSpecies($('species-pick').value))$('species-pick').value='';
});
localise(state.lang);
wakeSoundtrack();
try {
 const [raw,strata,recent]=await Promise.all([read('./data/cetacea-time.json'),read('./data/stratigraphy.json'),read('./data/new-species-2024-26.json')]);
 state.units=strata.units;
 sourceTree=prepareTree(raw.root,raw.meta);
 for(const node of sourceTree.leaves)taxaByName.set(normalise(node.name),{node,label:node.display});
 for(const row of recent.taxa){
  const key=normalise(row.latinName);
  if(!taxaByName.has(key))taxaByName.set(key,{recent:row,label:row.latinName});
 }
 const options=document.createDocumentFragment();
 for(const item of [...taxaByName.values()].sort((a,b)=>a.label.localeCompare(b.label))){
  const option=html('option');option.value=item.label;options.append(option);
 }
 $('species-options').append(options);
 buildTree(sourceTree);
 $('root-age').textContent=ma(state.root.age,6);
 if(sourceTree.crownNode)$('crown-age').textContent=ma(sourceTree.crownNode.age,6);
 $('time-range').max=state.root.age;
 $('play').disabled=$('reset').disabled=$('time-range').disabled=false;
 $('loading').hidden=true;
 state.age=state.root.age;
 renderStrata();renderChart();renderScope();
 const requested=new URLSearchParams(location.search).get('taxon');
 if(requested)chooseSpecies(requested,false);
} catch(error) {
 $('loading').textContent=text('failure');
 console.warn('Cetacean score',error);
}
