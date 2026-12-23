// Interface language never changes the input, phonemes, model selection or audio.
// The original text is the key, so the existing Chinese page also works without JS.
const languages=['zh','en','de','it','ru','el','la'];
const lexicon=new Map();
function add(rows){
 for(const row of rows.trim().split('\n')){
  const cols=row.split('|');
  if(cols.length!==languages.length)throw new Error('Speech translation row: '+cols[0]);
  lexicon.set(cols[0],cols);
 }
}
add(`
朗读与转交|Read and send|Vorlesen und übergeben|Lettura e invio|Чтение и передача|Ανάγνωση και αποστολή|Lectio et traditio
按 Ctrl / ⌘ + Enter 生成并朗读。分享时可选择接收应用。|Press Ctrl / ⌘ + Enter to generate and play. Choose a receiving app when sharing.|Mit Strg / ⌘ + Eingabe erzeugen und abspielen. Wähle beim Teilen die Ziel-App.|Premi Ctrl / ⌘ + Invio per generare e ascoltare. Scegli l’app quando condividi.|Нажмите Ctrl / ⌘ + Enter для синтеза и воспроизведения. При отправке выберите приложение.|Πατήστε Ctrl / ⌘ + Enter για σύνθεση και ακρόαση. Επιλέξτε εφαρμογή κατά την κοινοποίηση.|Preme Ctrl / ⌘ + Enter ut vocem generes et audias. Elige programma cui mittas.
分享当前 WAV|Share current WAV|WAV teilen|Condividi WAV|Поделиться WAV|Κοινοποίηση WAV|Communica WAV
选择输出文件夹|Choose output folder|Ausgabeordner wählen|Scegli la cartella|Выбрать папку|Επιλογή φακέλου|Elige directorium
本次自动保存新生成的语音|Auto-save new speech this session|Neue Aufnahmen in dieser Sitzung automatisch sichern|Salva le nuove sintesi in questa sessione|Автосохранение новой речи в этом сеансе|Αυτόματη αποθήκευση νέας ομιλίας σε αυτή τη συνεδρία|Serva novas voces sponte hac sessione
下载 macOS 语音转交窗口|Download Voice Relay for macOS|Voice Relay für macOS laden|Scarica Voice Relay per macOS|Скачать Voice Relay для macOS|Λήψη Voice Relay για macOS|Recipe Voice Relay pro macOS
界面语言|Interface language|Anzeigesprache|Lingua dell’interfaccia|Язык интерфейса|Γλώσσα διεπαφής|Lingua paginae
LiveOrca 首页|LiveOrca home|LiveOrca-Startseite|Home LiveOrca|Главная LiveOrca|Αρχική LiveOrca|Pagina prima LiveOrca
合成|Studio|Studio|Studio|Студия|Στούντιο|Officina
样例|Samples|Hörproben|Esempi|Примеры|Δείγματα|Exempla
评测|Scores|Messwerte|Risultati|Оценка|Μετρήσεις|Probationes
返回主页 ↗|Home ↗|Startseite ↗|Home ↗|На главную ↗|Αρχική ↗|Initium ↗
語音擬合|Voice fitting|Stimmanpassung|Adattamento vocale|Настройка голоса|Προσαρμογή ομιλίας|Aptatio vocis
输入文本|Text to read|Lesetext|Testo da leggere|Текст для чтения|Κείμενο ανάγνωσης|Textus legendus
作品与版本|Work and edition|Werk und Fassung|Opera ed edizione|Текст и редакция|Έργο και έκδοση|Opus et editio
原文段落|Passage|Abschnitt|Passo|Отрывок|Απόσπασμα|Locus
下一段 →|Next →|Weiter →|Avanti →|Далее →|Επόμενο →|Sequens →
输入想听的内容|Text to synthesize|Zu lesender Text|Testo da sintetizzare|Текст для озвучивания|Κείμενο για σύνθεση|Textus pronuntiandus
输入一句话，也可以粘贴一段文字。|Type a sentence or paste a passage.|Satz eingeben oder Text einfügen.|Scrivi una frase o incolla un brano.|Введите фразу или вставьте текст.|Γράψτε μια πρόταση ή επικολλήστε κείμενο.|Sententiam scribe vel locum insere.
选取作品意象|Choose a theme|Motiv wählen|Scegli un tema|Выбор темы|Επιλογή θέματος|Argumentum elige
换一句 ↻|Another line ↻|Anderer Satz ↻|Altra frase ↻|Ещё фраза ↻|Άλλη πρόταση ↻|Alia sententia ↻
语言|Speech language|Sprechsprache|Lingua della voce|Язык речи|Γλώσσα ομιλίας|Lingua vocis
自动识别|Detect language|Automatisch|Automatica|Автоопределение|Αυτόματη ανίχνευση|Sponte agnosce
中文 · 普通话|Mandarin Chinese|Mandarin|Cinese mandarino|Китайский · путунхуа|Μανδαρινικά|Sinice · Mandarinice
中文|Chinese|Chinesisch|Cinese|Китайский|Κινεζικά|Sinice
粵語|Cantonese|Kantonesisch|Cantonese|Кантонский|Καντονέζικα|Cantonice
试读|Preview|Vorschau|Anteprima|Проба|Δοκιμή|Specimen
Latina · 拉丁语|Latin|Latein|Latino|Латынь|Λατινικά|Latine
古希腊语|Ancient Greek|Altgriechisch|Greco antico|Древнегреческий|Αρχαία ελληνικά|Graece antiquo more
古教会斯拉夫语|Old Church Slavonic|Altkirchenslawisch|Slavo ecclesiastico antico|Старославянский|Παλαιοσλαβικά|Slavonice ecclesiastice
近似|Approximation|Annäherung|Approssimazione|Приблизительно|Προσέγγιση|Fere
合成方式|Voice model|Sprachmodell|Modello vocale|Модель голоса|Μοντέλο φωνής|Exemplar vocis
智能合成|Synthesis|Synthese|Sintesi|Синтез|Σύνθεση|Synthesis
对照声线|Reference|Vergleich|Confronto|Сравнение|Σύγκριση|Comparatio
推理速度|Inference|Berechnung|Elaborazione|Вычисление|Επεξεργασία|Computatio
精细 · 8 步|Fine · 8 steps|Fein · 8 Schritte|Fine · 8 passi|Точно · 8 шагов|Ακριβής · 8 βήματα|Accurate · 8 gradus
加速 · 4 步|Fast · 4 steps|Schnell · 4 Schritte|Rapida · 4 passi|Быстро · 4 шага|Γρήγορη · 4 βήματα|Celeriter · 4 gradus
语义断句与重读|Phrasing and emphasis|Pausen und Betonung|Pause e accenti|Паузы и акценты|Παύσεις και έμφαση|Intervalla et accentus
犹豫语气|Hesitation|Zögern|Esitazione|Заминки|Δισταγμός|Haesitatio
优先使用对应语言的专用声线|Prefer language-specific voices|Sprachspezifische Stimmen bevorzugen|Preferisci voci specifiche per lingua|Предпочитать голос для выбранного языка|Προτίμηση φωνής ανά γλώσσα|Vocem cuique linguae propriam antepone
《鏡塔残響》囁者|囁者 in 鏡塔残響|囁者 in 鏡塔残響|囁者 in 鏡塔残響|囁者 в 鏡塔残響|囁者 στο 鏡塔残響|囁者 in 鏡塔残響
作品读法|Literary reading|Werkfassung|Lettura letteraria|Авторское чтение|Λογοτεχνική ανάγνωση|Lectio auctoris
普通话|Mandarin|Mandarin|Mandarino|Путунхуа|Μανδαρινικά|Mandarinice
生成并朗读|Generate and play|Erzeugen und abspielen|Genera e riproduci|Создать и прослушать|Σύνθεση και ακρόαση|Crea et recita
停止|Stop|Stopp|Ferma|Стоп|Διακοπή|Siste
合成进度|Synthesis progress|Synthesefortschritt|Avanzamento sintesi|Ход синтеза|Πρόοδος σύνθεσης|Progressus synthesis
播放进度|Playback position|Wiedergabeposition|Posizione di ascolto|Позиция воспроизведения|Θέση αναπαραγωγής|Locus recitationis
播放|Play|Abspielen|Riproduci|Слушать|Αναπαραγωγή|Recita
暂停|Pause|Pause|Pausa|Пауза|Παύση|Intermitte
下载 WAV ↓|Save WAV ↓|WAV speichern ↓|Scarica WAV ↓|Скачать WAV ↓|Λήψη WAV ↓|Serva WAV ↓
用这句|Use this text|Text einsetzen|Usa il testo|Вставить текст|Χρήση κειμένου|Hoc utere
声音表现|Voice style|Stimmklang|Stile vocale|Характер голоса|Ύφος φωνής|Modus vocis
恢复原声|Reset voice|Zurücksetzen|Voce originale|Сбросить|Επαναφορά|Restitue
语速|Speed|Tempo|Velocità|Скорость|Ταχύτητα|Celeritas
变速保留音高|Pitch stays constant|Tonhöhe bleibt gleich|Altezza invariata|Тон не меняется|Σταθερό ύψος φωνής|Altitudo manet
设为默认语速|Save speed|Tempo speichern|Salva velocità|Сохранить скорость|Αποθήκευση ταχύτητας|Serva celeritatem
活力|Energy|Energie|Energia|Энергия|Ενέργεια|Vigor
电流音|Electric tone|Elektroklang|Effetto elettrico|Электротон|Ηλεκτρικός ήχος|Sonus electricus
轻鼻音|Soft nasal tone|Leicht nasal|Tono nasale lieve|Лёгкая гнусавость|Ελαφρά ρινικότητα|Vox leviter nasalis
导入音频 ↗|Import audio ↗|Audio laden ↗|Importa audio ↗|Загрузить аудио ↗|Εισαγωγή ήχου ↗|Sonum importa ↗
句尾渐变到|Fade ending to|Ausklang|Sfuma verso|В конце перейти к|Μετάβαση στο τέλος|Vox in fine
保持当前音色|Keep voice|Unverändert|Mantieni la voce|Без изменений|Ίδια φωνή|Vox eadem
自然|Natural|Natürlich|Naturale|Естественно|Φυσική|Naturalis
清甜|Sweet|Sanft|Dolce|Нежно|Γλυκιά|Dulcis
软萌|Soft|Zart|Morbida|Мягко|Απαλή|Mollis
活泼|Lively|Lebhaft|Vivace|Живо|Ζωηρή|Alacris
微电流|Subtle buzz|Leichtes Surren|Ronzio lieve|Лёгкий гул|Ήπιος βόμβος|Susurrus levis
浏览器本地推理|Local inference|Lokale Berechnung|Calcolo locale|Локальный синтез|Τοπική επεξεργασία|Computatio localis
预先生成|Preview|Vorschau|Anteprima|Предпросмотр|Προεπισκόπηση|Specimen
汉字笔顺、字形与读音|Chinese characters, strokes and readings|Schriftzeichen, Striche und Aussprache|Caratteri cinesi, tratti e pronuncia|Иероглифы, черты и чтение|Ιδεογράμματα, γραμμές και προφορά|Notae Sinicae, ductus et pronuntiatio
正在加载字库…|Loading characters…|Zeichen werden geladen…|Caricamento caratteri…|Загрузка знаков…|Φόρτωση χαρακτήρων…|Notae leguntur…
笔顺示意|Stroke order|Strichfolge|Ordine dei tratti|Порядок черт|Σειρά γραμμών|Ordo ductuum
播放笔顺|Animate strokes|Striche zeigen|Mostra tratti|Показать черты|Προβολή γραμμών|Ductus monstra
下一笔|Next stroke|Nächster Strich|Tratto seguente|Следующая черта|Επόμενη γραμμή|Ductus proximus
字库来源与许可 ↗|Character data and license ↗|Zeichendaten und Lizenz ↗|Dati e licenza ↗|Источник и лицензия ↗|Πηγές και άδεια ↗|Fontes et licentia ↗
读音、下载与隐私|Pronunciation, downloads and privacy|Aussprache, Downloads und Datenschutz|Pronuncia, download e privacy|Произношение, загрузки и приватность|Προφορά, λήψεις και απόρρητο|Pronuntiatio, receptio et tutela datorum
查看最近一次合成读音|Last pronunciation|Letzte Aussprache|Ultima pronuncia|Последнее произношение|Τελευταία προφορά|Pronuntiatio proxima
合成后显示。|Available after synthesis.|Nach der Synthese sichtbar.|Visibile dopo la sintesi.|Появится после синтеза.|Μετά τη σύνθεση.|Post synthesin apparebit.
`)
add(`
听见每次变化|Listen across versions|Versionen im Vergleich|Ascolta le versioni|Сравнение версий|Ακρόαση εκδόσεων|Versiones audi
查找一句话或文件名|Find text or a file|Satz oder Datei suchen|Cerca testo o file|Поиск текста или файла|Αναζήτηση κειμένου ή αρχείου|Textum vel nomen quaere
搜索所有测试样例|Search all samples|Alle Proben durchsuchen|Cerca in tutti gli esempi|Поиск по примерам|Αναζήτηση δειγμάτων|Exempla quaere
按实验版本筛选|Filter by version|Nach Version filtern|Filtra per versione|Фильтр версий|Φίλτρο έκδοσης|Elige versionem
全部版本|All versions|Alle Versionen|Tutte le versioni|Все версии|Όλες οι εκδόσεις|Omnes versiones
按序播放|Play in order|Nacheinander abspielen|Riproduci in ordine|Слушать по порядку|Ακρόαση στη σειρά|Ordine recita
只听带调拼音整句全对的样例|Only complete pinyin matches, including tones|Nur vollständig korrektes Pinyin mit Tönen|Solo pinyin esatto, toni inclusi|Только точное совпадение пиньиня с тонами|Μόνο πλήρως σωστό πινγίν με τόνους|Solum pinyin totius sententiae cum tonis rectis
← 上一页|← Previous|← Zurück|← Indietro|← Назад|← Πίσω|← Prior
下一页 →|Next →|Weiter →|Avanti →|Далее →|Επόμενη →|Proxima →
关闭试听|Close player|Player schließen|Chiudi lettore|Закрыть плеер|Κλείσιμο ήχου|Claude
发音评测|Pronunciation scores|Aussprachetest|Valutazione della pronuncia|Оценка произношения|Αξιολόγηση προφοράς|Examen pronuntiationis
选择评测组|Test set|Testgruppe|Gruppo di prova|Набор тестов|Ομάδα δοκιμής|Grex probationis
声调|Tone|Ton|Tono|Тон|Τόνος|Tonus
命中 / 总数|Correct / Total|Richtig / Gesamt|Esatti / Totale|Верно / Всего|Σωστά / Σύνολο|Recta / Omnia
精确率|Precision|Präzision|Precisione|Точность|Ακρίβεια|Praecisio
召回率|Recall|Sensitivität|Richiamo|Полнота|Ανάκληση|Sensibilitas
F1 的 95% 区间|95% interval for F1|95%-Intervall für F1|Intervallo al 95% per F1|95% интервал F1|Διάστημα 95% του F1|Intervallum 95% indicis F1
怎样看这些数字|How to read the scores|Hinweise zur Auswertung|Come leggere i risultati|Как читать результаты|Ερμηνεία αποτελεσμάτων|De interpretatione numerorum
声调正确率|Tone accuracy|Tongenauigkeit|Accuratezza tonale|Точность тонов|Ορθοί τόνοι|Toni recti
声调宏平均 F1|Macro F1 for tones|Makro-F1 der Töne|F1 macro dei toni|Макро-F1 тонов|Μακρομέσο F1 τόνων|F1 medium tonorum
音节得分|Syllable score|Silbenwert|Punteggio sillabico|Оценка слогов|Βαθμός συλλαβών|Syllabae
带调拼音整句全对|Exact pinyin with tones|Sätze mit korrektem Pinyin|Pinyin esatto con toni|Точный пиньинь с тонами|Πλήρες πινγίν με τόνους|Pinyin integrum cum tonis
一声|Tone 1|1. Ton|Tono 1|1-й тон|1ος τόνος|Tonus I
二声|Tone 2|2. Ton|Tono 2|2-й тон|2ος τόνος|Tonus II
三声|Tone 3|3. Ton|Tono 3|3-й тон|3ος τόνος|Tonus III
四声|Tone 4|4. Ton|Tono 4|4-й тон|4ος τόνος|Tonus IV
轻声|Neutral tone|Neutralton|Tono neutro|Нейтральный тон|Ουδέτερος τόνος|Tonus neuter
声母|Initial|Anlaut|Iniziale|Инициаль|Αρχικό|Initium
韵母|Final|Auslaut|Finale|Финаль|Τελικό|Exitus
文字得分|Text score|Textwert|Testo|Текст|Κείμενο|Textus
部署参数|Parameters|Parameter|Parametri|Параметры|Παράμετροι|Parametri
历史参数|Archived parameters|Frühere Parameter|Parametri storici|Архив параметров|Παλιές παράμετροι|Parametri priores
训练与验证|Training and validation|Training und Validierung|Addestramento e verifica|Обучение и проверка|Εκπαίδευση και έλεγχος|Exercitatio et probatio
分类指标|Per-class scores|Klassenwerte|Indici per classe|Оценки по классам|Μετρήσεις ανά κλάση|Indices per genera
逐句对照|Sentence comparison|Satzvergleich|Confronto per frase|Сравнение по фразам|Σύγκριση προτάσεων|Comparatio sententiarum
逐音节分歧|Syllable disagreements|Abweichungen je Silbe|Divergenze per sillaba|Расхождения по слогам|Διαφορές ανά συλλαβή|Discrepantiae syllabarum
报告|Report|Bericht|Rapporto|Отчёт|Αναφορά|Relatio
历史报告|Previous reports|Frühere Berichte|Rapporti precedenti|Архив отчётов|Παλαιές αναφορές|Relationes priores
逐项指标 CSV|Score details CSV|Messwerte CSV|Indici CSV|Показатели CSV|Μετρήσεις CSV|Indices CSV
样例与转写 CSV|Samples and transcripts CSV|Proben und Transkripte CSV|Esempi e trascrizioni CSV|Примеры и расшифровки CSV|Δείγματα και μεταγραφές CSV|Exempla et transcriptiones CSV
声韵母与声调 F1|Initial, final and tone F1|F1 für Anlaut, Auslaut und Ton|F1 per iniziali, finali e toni|F1 инициалей, финалей и тонов|F1 αρχικών, τελικών και τόνων|F1 initiorum, exituum et tonorum
模型与依赖|Models and dependencies|Modelle und Bibliotheken|Modelli e dipendenze|Модели и зависимости|Μοντέλα και εξαρτήσεις|Exemplaria et subsidia
从声音到下一句|From voice to dialogue|Von der Stimme zum Dialog|Dalla voce al dialogo|От голоса к диалогу|Από τη φωνή στον διάλογο|A voce ad colloquium
核对转写或输入对话|Review or type dialogue|Dialog prüfen oder eingeben|Verifica o scrivi il dialogo|Проверьте или введите диалог|Έλεγχος ή εισαγωγή διαλόγου|Colloquium recense vel scribe
取当前文稿|Copy script|Text übernehmen|Copia testo|Взять текст|Αντιγραφή κειμένου|Textum sume
每行一句，确认前可以修改。也可以只用最后一句做预测。|One sentence per line. Edit before confirming, or predict from the last line.|Ein Satz je Zeile. Vor dem Bestätigen bearbeiten oder nur die letzte Zeile nutzen.|Una frase per riga. Correggi prima di confermare o usa solo l’ultima riga.|По фразе на строку. Проверьте текст или используйте последнюю строку.|Μία πρόταση ανά γραμμή. Διορθώστε το κείμενο ή χρησιμοποιήστε την τελευταία γραμμή.|Singulas sententias singulis versibus scribe. Corrige vel solo ultimo utere.
转写语言|Transcription language|Transkriptionssprache|Lingua di trascrizione|Язык расшифровки|Γλώσσα μεταγραφής|Lingua transcriptionis
转写当前音频|Transcribe audio|Audio transkribieren|Trascrivi audio|Расшифровать аудио|Μεταγραφή ήχου|Sonum transcribe
取消转写|Cancel|Abbrechen|Annulla|Отмена|Ακύρωση|Desine
预测语料|Corpus|Textkorpus|Corpus|Корпус|Σώμα κειμένων|Corpus
全部语料|All texts|Alle Texte|Tutti i testi|Все тексты|Όλα τα κείμενα|Omnia scripta
鏡塔残響与诗稿|鏡塔残響 and poems|鏡塔残響 und Gedichte|鏡塔残響 e poesie|鏡塔残響 и стихи|鏡塔残響 και ποιήματα|鏡塔残響 et carmina
已确认的对话|Confirmed dialogue|Bestätigter Dialog|Dialogo confermato|Проверенный диалог|Ελεγμένος διάλογος|Colloquium probatum
预测下一句|Predict next line|Fortsetzung|Prevedi la frase|Продолжить|Πρόβλεψη συνέχειας|Proxima conice
确认文本并训练|Confirm and train|Bestätigen und trainieren|Conferma e addestra|Подтвердить и обучить|Επιβεβαίωση και εκπαίδευση|Confirma et exerce
在此浏览器保存已确认文本|Save confirmed text in this browser|Bestätigten Text im Browser speichern|Salva il testo confermato nel browser|Сохранить текст в браузере|Αποθήκευση κειμένου στο πρόγραμμα περιήγησης|Textum probatum hic serva
清空对话|Clear dialogue|Dialog löschen|Cancella dialogo|Очистить диалог|Εκκαθάριση|Colloquium dele
输入上文，或试试下面的开头。|Enter context or try an opening below.|Kontext eingeben oder Anfang wählen.|Inserisci il contesto o scegli un inizio.|Введите контекст или выберите начало.|Δώστε κείμενο ή επιλέξτε αρχή.|Initium scribe vel elige.
上文一致|Exact context|Gleicher Kontext|Contesto identico|Точное совпадение|Ίδιο κείμενο|Contextus idem
相似上文|Similar context|Ähnlicher Kontext|Contesto simile|Похожий контекст|Παρόμοιο κείμενο|Contextus similis
送到输入框|Use in studio|Ins Studio|Usa nello studio|В студию|Στο στούντιο|In officinam
清空全部已确认的对话和当前草稿？作品原文和音频会保留。|Clear saved dialogue and the draft? Source texts and audio will remain.|Dialoge und Entwurf löschen? Originaltexte und Audio bleiben erhalten.|Cancellare dialoghi e bozza? Testi e audio rimarranno.|Удалить диалоги и черновик? Тексты и аудио сохранятся.|Διαγραφή διαλόγων και προσχεδίου; Τα κείμενα και ο ήχος παραμένουν.|Colloquia et schedam delere vis? Textus et soni manebunt.
`)
add(`
{0} 字符|{0} chars|{0} Zeichen|{0} caratteri|Знаков {0}|{0} χαρακτήρες|{0} litterae
{0} 秒原声|{0} s original audio|{0} s Originalton|{0} s originali|{0} с исходного звука|{0} s αρχικός ήχος|{0} s vocis primae
{0} 条可试听记录|{0} recordings|{0} Aufnahmen|{0} registrazioni|Записей {0}|{0} ηχογραφήσεις|{0} exempla
{0} 组上文 · 已确认 {1} 句|{0} contexts · {1} confirmed lines|{0} Kontexte · {1} bestätigte Sätze|{0} contesti · {1} frasi confermate|Контекстов {0} · Подтверждено {1}|{0} συμφραζόμενα · {1} προτάσεις|{0} contextus · {1} sententiae probatae
全文 · {0} 段|Full text · {0} passages|Gesamttext · {0} Abschnitte|Testo intero · {0} passi|Весь текст · {0} частей|Πλήρες κείμενο · {0} μέρη|Totum opus · {0} loci
每段均由 {0} 声码器生成。缺少模型时会停止，不会切换到系统声音。|Every segment uses the {0} vocoder. If a model is unavailable, synthesis stops without using a system voice.|Jeder Abschnitt nutzt den {0}-Vocoder. Fehlt ein Modell, stoppt die Synthese ohne Systemstimme.|Ogni segmento usa il vocoder {0}. Se manca un modello, la sintesi si ferma senza usare la voce di sistema.|Все фрагменты проходят через вокодер {0}. Если модель недоступна, синтез прекращается без перехода на системный голос.|Κάθε τμήμα χρησιμοποιεί τον κωδικοποιητή {0}. Αν λείπει μοντέλο, η σύνθεση σταματά χωρίς φωνή συστήματος.|Omnes partes per {0} fiunt. Si exemplar deest, synthesis sistitur nec vox systematis adhibetur.
历史模型对照。不同语言可能使用不同声线。|Earlier model. Voices may vary by language.|Älteres Modell. Je nach Sprache variiert der Klang.|Modello precedente. La voce può variare per lingua.|Ранняя модель. Голос зависит от языка.|Παλαιότερο μοντέλο. Η φωνή διαφέρει ανά γλώσσα.|Exemplar prius. Vox pro lingua variat.
按原文试读，h 不发音。重音与语调尚待母语参考确认。|Experimental reading with silent h. Stress and intonation remain unverified.|Versuch mit stummem h. Akzent und Intonation sind ungeprüft.|Lettura sperimentale con h muta. Accento e intonazione da verificare.|Пробное чтение с немой h. Ударение и интонация не проверены.|Δοκιμή με άφωνο h. Τόνος και επιτονισμός δεν έχουν επαληθευτεί.|Littera h tacet. Accentus et modulationes nondum probati sunt.
已保留你的原文，只切换发音语言。|Your text is unchanged. Only the speech language changed.|Der Text bleibt erhalten. Nur die Sprechsprache wurde geändert.|Il testo rimane invariato. È cambiata solo la lingua parlata.|Текст сохранён. Изменён только язык речи.|Το κείμενο διατηρήθηκε. Άλλαξε μόνο η γλώσσα ομιλίας.|Textus manet. Sola lingua vocis mutata est.
《鏡塔残響》首段译文|Translated opening of 鏡塔残響|Übersetzter Anfang von 鏡塔残響|Apertura tradotta di 鏡塔残響|Перевод начала 鏡塔残響|Μετάφραση αρχής του 鏡塔残響|Initium operis 鏡塔残響 conversum
例句译文|Translated example|Übersetztes Beispiel|Esempio tradotto|Перевод примера|Μετάφραση παραδείγματος|Exemplum conversum
作品意象改写|Thematic adaptation|Freie Bearbeitung|Adattamento tematico|Тематическая версия|Θεματική διασκευή|Imitatio operis
已停止。可以重新生成。|Stopped. Ready to try again.|Gestoppt. Neuer Versuch möglich.|Interrotto. Puoi riprovare.|Остановлено. Можно повторить.|Διακοπή. Δοκιμάστε ξανά.|Sistit. Iterum conari potes.
准备朗读…|Preparing audio…|Audio wird vorbereitet…|Preparazione audio…|Подготовка звука…|Προετοιμασία ήχου…|Sonus paratur…
正在载入语音模型|Loading voice model|Lade Sprachmodell|Caricamento modello vocale|Загрузка модели|Φόρτωση μοντέλου|Exemplar legitur
正在载入多语种发音词典…|Loading dictionaries…|Wörterbücher werden geladen…|Caricamento dizionari…|Загрузка словарей…|Φόρτωση λεξικών…|Lexica leguntur…
正在合成第 {0} / {1} 段|Rendering {0} / {1}|Erzeuge {0} / {1}|Sintesi {0} / {1}|Синтез {0} / {1}|Σύνθεση {0} / {1}|Synthesis {0} / {1}
已生成 {0} 段。可调整音色、试听或下载 WAV。|Rendered {0} segments. Adjust, play or save the WAV.|{0} Abschnitte erzeugt. Klang anpassen, anhören oder WAV speichern.|Creati {0} segmenti. Modifica, ascolta o salva il WAV.|Создано фрагментов {0}. Настройте, послушайте или сохраните WAV.|Δημιουργήθηκαν {0} τμήματα. Αλλαγή, ακρόαση ή λήψη WAV.|Partes creatae {0}. Muta, audi vel serva WAV.
刚刚生成|New audio|Neu erzeugt|Nuovo audio|Новая запись|Νέος ήχος|Vox nova
本次缓存|Cached audio|Zwischenspeicher|Audio in memoria|Из памяти|Από τη μνήμη|Vox servata
本机音频|Local audio|Lokale Aufnahme|Audio locale|Локальный файл|Τοπικός ήχος|Sonus localis
已在本机载入。可调节音色并导出 WAV。|Loaded locally. Adjust the voice and export WAV.|Lokal geladen. Stimme anpassen und WAV exportieren.|Audio locale caricato. Modifica ed esporta WAV.|Загружено локально. Измените голос и сохраните WAV.|Τοπική φόρτωση. Αλλάξτε τη φωνή και κάντε εξαγωγή WAV.|Sonus hic receptus est. Muta vocem et serva WAV.
默认语速已保存为 {0}×。|Default speed saved at {0}×.|Tempo {0}× gespeichert.|Velocità salvata a {0}×.|Скорость сохранена {0}×.|Η ταχύτητα ορίστηκε σε {0}×.|Celeritas {0}× servata est.
未找到匹配的句子|No matches|Keine Treffer|Nessun risultato|Нет совпадений|Χωρίς αποτέλεσμα|Nihil inventum
未参与调参的短句|Held-out sentences|Prüfsätze|Frasi di verifica|Проверочные фразы|Προτάσεις ελέγχου|Sententiae probationis
新留出|New holdout|Neuer Testsatz|Nuovo test|Новая выборка|Νέα δοκιμή|Nova probatio
日常对话|Conversation|Alltagsdialog|Dialogo|Разговор|Διάλογος|Colloquium
小猫|Kitten|Kätzchen|Gattino|Котёнок|Γατάκι|Catulus
变调|Tone sandhi|Tonwechsel|Sandhi tonale|Сандхи тонов|Αλλαγή τόνων|Mutatio toni
分词版|Segmented|Segmentiert|Segmentato|С разбиением|Με κατάτμηση|Divisum
标点版|Punctuated|Mit Satzzeichen|Con punteggiatura|С пунктуацией|Με στίξη|Cum interpunctione
多语混读|Mixed languages|Sprachwechsel|Più lingue|Разные языки|Πολλές γλώσσες|Linguae variae
波动与字形|Waves and glyphs|Wellen und Zeichen|Onde e caratteri|Волны и знаки|Κύματα και σύμβολα|Undae et notae
混读|Mixed speech|Sprachwechsel|Lettura mista|Смешанная речь|Μικτή ανάγνωση|Lectio mixta
自动分段|Auto segments|Automatisch|Automatica|Автоделение|Αυτόματος χωρισμός|Divisio automatica
标明语种|Language tags|Sprachmarken|Tag di lingua|Метки языка|Ετικέτες γλώσσας|Signa linguarum
整段日语和希腊语标记|Japanese and Greek tags|Japanisch und Griechisch markiert|Tag giapponesi e greci|Японские и греческие метки|Ιαπωνικά και ελληνικά με ετικέτες|Signa Iaponica et Graeca
六语自动切换|Six languages, automatic|Sechs Sprachen, automatisch|Sei lingue, automatico|Шесть языков, авто|Έξι γλώσσες, αυτόματα|Sex linguae sponte
日语合并与希腊语|Japanese phrasing and Greek|Japanische Phrasierung und Griechisch|Fraseggio giapponese e greco|Японские фразы и греческий|Ιαπωνική φράση και ελληνικά|Locutio Iaponica et Graeca
同一段带语言标记的输入|Same passage with language tags|Derselbe Text mit Sprachmarken|Stesso testo con tag|Тот же текст с метками|Ίδιο κείμενο με ετικέτες|Idem locus cum signis
轻声复测|Neutral tone retest|Neutralton erneut geprüft|Nuova prova del tono neutro|Повторная проверка нейтрального тона|Επανέλεγχος ουδέτερου τόνου|Iteratio toni neutri
对比“一”的音高变化|Compare the pitch of 一|Tonhöhe von 一 vergleichen|Confronta l’altezza di 一|Сравните высоту тона 一|Σύγκριση ύψους του 一|Altitudinem 一 compara
词间停顿|Word breaks|Wortpausen|Pause fra parole|Паузы между словами|Παύσεις λέξεων|Intervalla verborum
单词重音|Word stress|Wortakzent|Accento|Ударение|Τονισμός|Accentus
希腊语诊断|Greek test|Griechischtest|Prova di greco|Проверка греческого|Έλεγχος ελληνικών|Examen Graecum
末字三声|Final third tone|Dritter Ton am Ende|Terzo tono finale|Третий тон в конце|Τρίτος τόνος στο τέλος|Tonus tertius finalis
历史句复测|Earlier example retested|Früheren Satz nachgetestet|Nuova prova storica|Повторный тест|Επανέλεγχος|Probatio iterata
`)
add(`
32 句新留出录音|32 new held-out recordings|32 neue Prüfaufnahmen|32 nuove registrazioni di verifica|32 новые контрольные записи|32 νέες ηχογραφήσεις ελέγχου|32 voces ad probationem reservatae
同一批 32 句|Same 32 sentences|Dieselben 32 Sätze|Stesse 32 frasi|Те же 32 фразы|Ίδιες 32 προτάσεις|Eaedem 32 sententiae
真人对照|Human control|Menschliche Stimme|Controllo umano|Голос человека|Ανθρώπινη φωνή|Vox humana
仅文字注音|Text to pinyin only|Nur Text zu Pinyin|Solo testo in pinyin|Только пиньинь|Μόνο πινγίν|Solum pinyin
同一批留出短句，识别器只接收 24 kHz 原始音频。|Only the raw 24 kHz recordings of the same held-out sentences went to the recognizer.|Die Erkennung erhielt nur die unbearbeiteten Aufnahmen derselben Prüfsätze mit 24 kHz.|Il riconoscitore ha ricevuto solo l’audio originale a 24 kHz delle stesse frasi di verifica.|Распознаватель получил только исходные записи 24 кГц одних и тех же проверочных фраз.|Η αναγνώριση έλαβε μόνο τον αρχικό ήχο 24 kHz των ίδιων προτάσεων ελέγχου.|Agnitor easdem sententias probationis solo sono integro 24 kHz accepit.
同句真人录音，用于观察识别器偏差。|Human readings of the same text test recognition errors.|Menschliche Aufnahmen zeigen mögliche Erkennungsfehler.|Le stesse frasi lette da persone servono a verificare gli errori di riconoscimento.|Записи тех же фраз людьми показывают ошибки распознавания.|Ανθρώπινες αναγνώσεις του ίδιου κειμένου ελέγχουν σφάλματα αναγνώρισης.|Voces humanae errores agnitoris ostendunt.
只评文字到拼音的转换，不含音频。|Text to pinyin only. No audio measured.|Nur Text in Pinyin. Kein Audiotest.|Solo conversione in pinyin, senza audio.|Только транскрипция в пиньинь без аудио.|Μετατροπή σε πινγίν χωρίς ήχο.|Solum pinyin sine sono probatur.
共 {0} 个音节，声调命中 {1} 个，整句全对 {2} / {3}。|{1} of {0} tones correct. Exact sentences {2} / {3}.|{1} von {0} Tönen richtig. Ganze Sätze {2} / {3}.|Toni corretti {1} su {0}. Frasi esatte {2} / {3}.|Верных тонов {1} из {0}. Точных фраз {2} / {3}.|Σωστοί τόνοι {1} από {0}. Πλήρεις προτάσεις {2} / {3}.|Toni recti {1} ex {0}. Sententiae rectae {2} / {3}.
新留出 {0} 句|{0} held-out sentences|{0} neue Prüfsätze|{0} frasi di verifica|Новая выборка из {0} фраз|{0} νέες προτάσεις ελέγχου|{0} sententiae reservatae
同句复测 {0} 句|{0} sentences retested|{0} Sätze nachgetestet|Ripetizione di {0} frasi|Повторный тест · {0} фраз|Επανέλεγχος {0} προτάσεων|{0} sententiae iterum probatae
新句 {0} 句|{0} new sentences|{0} neue Sätze|{0} nuove frasi|Новые фразы · {0}|{0} νέες προτάσεις|{0} sententiae novae
日常对照 {0} 句|{0} everyday sentences|{0} Alltagssätze|{0} frasi quotidiane|Бытовые фразы · {0}|{0} καθημερινές προτάσεις|{0} sententiae cotidianae
整句全对 {0} / {1}。|Exact sentences {0} / {1}.|Ganze Sätze {0} / {1}.|Frasi esatte {0} / {1}.|Точные фразы {0} / {1}.|Σωστές προτάσεις {0} / {1}.|Sententiae rectae {0} / {1}.
`)
add(`
第 {0} 页|p. {0}|S. {0}|p. {0}|стр. {0}|σ. {0}|p. {0}
序句|Opening|Anfang|Inizio|Вступление|Αρχή|Initium
第一篇|Part I|Teil I|Parte I|Часть I|Μέρος Α|Pars I
第二篇|Part II|Teil II|Parte II|Часть II|Μέρος Β|Pars II
词首变化|Initial mutation|Anlautwechsel|Mutazione iniziale|Чередование в начале слова|Αρχική μεταβολή|Mutatio initialis
六语切换|Six languages|Sechs Sprachen|Sei lingue|Шесть языков|Έξι γλώσσες|Sex linguae
V51 与 V52|V51 / V52|V51 / V52|V51 / V52|V51 / V52|V51 / V52|V51 / V52
V44 至 V50|V44–V50|V44–V50|V44–V50|V44–V50|V44–V50|V44–V50
轻声对照|Neutral tone comparison|Neutralton-Vergleich|Confronto del tono neutro|Сравнение нейтрального тона|Σύγκριση ουδέτερου τόνου|Comparatio toni neutri
第 7 页序句试读|Opening on p. 7|Anfang auf S. 7|Inizio a p. 7|Начало на стр. 7|Αρχή στη σ. 7|Initium p. 7
原句对照|Original sentence|Originalsatz|Frase originale|Исходная фраза|Αρχική πρόταση|Sententia originalis
同句七版|Seven versions|Sieben Fassungen|Sette versioni|Семь версий|Επτά εκδόσεις|Septem versiones
句尾修复前后|Sentence endings before and after|Satzenden vorher und nachher|Finali prima e dopo|Концовки до и после|Καταλήξεις πριν και μετά|Fines ante et post
五组对照|Five pairs|Fünf Paare|Cinque coppie|Пять пар|Πέντε ζεύγη|Quinque paria
每组先 V48 后 V49|V48 then V49|V48, dann V49|V48 poi V49|V48, затем V49|V48 και μετά V49|V48 tum V49
从自然到活泼|Natural to lively|Natürlich bis lebhaft|Da naturale a vivace|От спокойного к живому|Από φυσική σε ζωηρή|A naturali ad alacrem
同一段话|Same text|Gleicher Text|Stesso testo|Тот же текст|Ίδιο κείμενο|Textus idem
原声、渐变、微电流|Original, fade, subtle buzz|Original, Übergang, Surren|Originale, sfumatura, ronzio|Исходный звук, переход, гул|Αρχικό, μετάβαση, βόμβος|Vox prima, transitus, susurrus
七句连播|Seven lines|Sieben Sätze|Sette frasi|Семь фраз|Επτά προτάσεις|Septem sententiae
历次测试句|Earlier tests|Frühere Tests|Prove precedenti|Прошлые тесты|Παλιές δοκιμές|Probationes priores
多语种试读|Multilingual preview|Mehrsprachige Probe|Anteprima multilingue|Многоязычная проба|Πολύγλωσσο δείγμα|Specimen multilingue
中、英、希、俄、德、日|ZH / EN / EL / RU / DE / JA|ZH / EN / EL / RU / DE / JA|ZH / EN / EL / RU / DE / JA|ZH / EN / EL / RU / DE / JA|ZH / EN / EL / RU / DE / JA|ZH / EN / EL / RU / DE / JA
日语汉字|Japanese kanji|Japanische Kanji|Kanji giapponesi|Японские кандзи|Ιαπωνικά κάντζι|Notae Iaponicae
修复前后|Before and after|Vorher und nachher|Prima e dopo|До и после|Πριν και μετά|Ante et post
中阿混读|Chinese and Arabic|Chinesisch und Arabisch|Cinese e arabo|Китайский и арабский|Κινεζικά και αραβικά|Sinice et Arabice
早期俄语 {0}|Early Russian {0}|Frühes Russisch {0}|Russo antico {0}|Ранний русский {0}|Παλιά ρωσικά {0}|Russice olim {0}
六语自动识别|Six languages, automatic|Sechs Sprachen, automatisch|Sei lingue, automatico|Шесть языков, авто|Έξι γλώσσες, αυτόματα|Sex linguae sponte
六语部分标记|Partial language tags|Teilweise markiert|Tag parziali|Частичная разметка|Μερική σήμανση|Signa pauca
六语完整标记|Full language tags|Vollständig markiert|Tag completi|Полная разметка|Πλήρης σήμανση|Signa omnia
希腊语|Greek|Griechisch|Greco|Греческий|Ελληνικά|Graece
独立测试|Isolated test|Einzeltest|Test isolato|Отдельный тест|Χωριστή δοκιμή|Examen separatum
32 句新录音|32 new recordings|32 neue Aufnahmen|32 nuove registrazioni|32 новые записи|32 νέες ηχογραφήσεις|32 novae voces
{0} 句|{0} sentences|{0} Sätze|{0} frasi|{0} фраз|{0} προτάσεις|{0} sententiae
同批 12 句|Same 12 sentences|Dieselben 12 Sätze|Stesse 12 frasi|Те же 12 фраз|Ίδιες 12 προτάσεις|Eaedem 12 sententiae
历史 V46 评分 72 句|72 sentences scored by V46|72 Sätze mit V46 bewertet|72 frasi valutate da V46|72 фразы с оценкой V46|72 προτάσεις με βαθμολογία V46|72 sententiae per V46 probatae
短句 36 句|36 short lines|36 kurze Sätze|36 frasi brevi|36 коротких фраз|36 σύντομες προτάσεις|36 sententiae breves
V46 识别器|V46 recognizer|V46-Erkennung|Riconoscitore V46|Распознаватель V46|Αναγνωριστής V46|Agnitor V46
真人 600 句|600 human recordings|600 Sprachaufnahmen|600 voci umane|600 записей людей|600 ανθρώπινες ηχογραφήσεις|600 voces humanae
同句对照|Paired examples|Satzpaare|Confronto frasi|Сравнение фраз|Ζεύγη προτάσεων|Comparatio sententiarum
已重新训练对话模型。|Dialogue model updated.|Dialogmodell aktualisiert.|Modello aggiornato.|Модель обновлена.|Το μοντέλο ενημερώθηκε.|Exemplar renovatum est.
再确认一句即可学到第一组对话。|Confirm one more line to learn the first pair.|Noch einen Satz für das erste Paar bestätigen.|Conferma un’altra frase per la prima coppia.|Подтвердите ещё одну фразу для первой пары.|Επιβεβαιώστε άλλη μία πρόταση για το πρώτο ζεύγος.|Alteram sententiam confirma ad primum par.
请先输入或核对文本。|Enter or review the text first.|Zuerst Text eingeben oder prüfen.|Prima inserisci o controlla il testo.|Сначала проверьте текст.|Δώστε ή ελέγξτε το κείμενο.|Primum textum recense.
没有足够相似的上文。试试其他语料，或先确认一组问答。|No similar context. Try another corpus or confirm a pair of lines.|Kein ähnlicher Kontext. Anderes Korpus wählen oder ein Satzpaar bestätigen.|Contesto non trovato. Cambia corpus o conferma due frasi.|Нет похожего контекста. Смените корпус или подтвердите две фразы.|Δεν βρέθηκε παρόμοιο κείμενο. Επιλέξτε άλλο σώμα ή επιβεβαιώστε δύο προτάσεις.|Nihil simile. Aliud corpus elige aut duas sententias confirma.
请输入上文，或从左侧取当前文稿。|Enter context or copy the script.|Kontext eingeben oder Text übernehmen.|Inserisci il contesto o copia il testo.|Введите контекст или скопируйте текст.|Δώστε κείμενο ή αντιγράψτε το.|Scribe vel insere textum.
正在准备音频…|Preparing audio…|Audio wird vorbereitet…|Preparazione audio…|Подготовка звука…|Προετοιμασία ήχου…|Sonus paratur…
正在载入多语种 Whisper Tiny…|Loading Whisper Tiny…|Whisper Tiny wird geladen…|Caricamento Whisper Tiny…|Загрузка Whisper Tiny…|Φόρτωση Whisper Tiny…|Whisper Tiny legitur…
正在本机转写…|Transcribing locally…|Lokale Transkription…|Trascrizione locale…|Локальная расшифровка…|Τοπική μεταγραφή…|Hic transcribitur…
加载编码器 {0}%|Loading encoder {0}%|Lade Encoder {0}%|Codificatore {0}%|Загрузка кодировщика {0}%|Φόρτωση κωδικοποιητή {0}%|Codificator {0}%
加载解码器 {0}%|Loading decoder {0}%|Lade Decoder {0}%|Decodificatore {0}%|Загрузка декодера {0}%|Φόρτωση αποκωδικοποιητή {0}%|Decodificator {0}%
已取消转写，当前草稿已保留。|Cancelled. Draft retained.|Abgebrochen. Entwurf behalten.|Annullato. Bozza mantenuta.|Отмена. Черновик сохранён.|Ακύρωση. Το προσχέδιο διατηρήθηκε.|Sistit. Scheda manet.
已转写。请先核对文字，再决定是否加入训练。|Check the transcript before adding it to training.|Transkript vor dem Training prüfen.|Verifica la trascrizione prima di usarla.|Проверьте текст до обучения.|Ελέγξτε τη μεταγραφή πριν την εκπαίδευση.|Textum ante exercitationem recense.
已确认的文字将保存在这个浏览器。|Confirmed text will be saved here.|Bestätigte Texte werden hier gespeichert.|Il testo confermato sarà salvato qui.|Подтверждённый текст сохранится здесь.|Το κείμενο θα αποθηκευτεί εδώ.|Textus probatus hic servabitur.
已关闭持久保存，本页仍可使用。|Saving is off. This page still works.|Speicherung aus. Diese Seite bleibt verfügbar.|Salvataggio disattivato. La pagina rimane attiva.|Сохранение отключено. Страница работает.|Χωρίς αποθήκευση. Η σελίδα λειτουργεί.|Textus non servatur. Pagina manet.
对话和草稿已清空。|Dialogue and draft cleared.|Dialog und Entwurf gelöscht.|Dialogo e bozza cancellati.|Диалог и черновик удалены.|Διάλογος και προσχέδιο διαγράφηκαν.|Colloquium et scheda deleta sunt.
点选任一汉字，查看普通话读音与书写顺序。|Select a character to see its Mandarin reading and stroke order.|Zeichen für Aussprache und Strichfolge auswählen.|Seleziona un carattere per pronuncia e tratti.|Выберите знак для чтения и порядка черт.|Επιλέξτε χαρακτήρα για προφορά και σειρά γραμμών.|Notam elige ut sonum et ductus videas.
在上方输入汉字后可查看笔顺。|Enter Chinese characters to see stroke order.|Chinesische Zeichen eingeben, um Striche zu sehen.|Inserisci caratteri cinesi per vedere i tratti.|Введите иероглифы для просмотра черт.|Δώστε ιδεογράμματα για να δείτε τις γραμμές.|Notas Sinicas insere ut ductus videas.
第 {0} / {1} 笔|Stroke {0} / {1}|Strich {0} / {1}|Tratto {0} / {1}|Черта {0} / {1}|Γραμμή {0} / {1}|Ductus {0} / {1}
字形拆分|Components|Bestandteile|Componenti|Компоненты|Συστατικά|Partes
字典读音|Dictionary readings|Wörterbuch|Dizionario|Чтения по словарю|Λεξικό|Lexicon
部首|Radical|Radikal|Radicale|Ключ|Ρίζα|Radix
{0} 画|{0} strokes|{0} Striche|{0} tratti|Черт {0}|{0} γραμμές|{0} ductus
暂无|Unavailable|Nicht verfügbar|Non disponibile|Нет данных|Μη διαθέσιμο|Deest
暂无笔顺数据|Stroke order unavailable|Strichfolge fehlt|Ordine non disponibile|Нет данных о чертах|Δεν υπάρχουν γραμμές|Ductus desunt
`)
const patterns=[...lexicon].filter(([key])=>key.includes('{')).map(([key,row])=>[
 new RegExp('^'+key.replace(/\{\d\}/gu,'([V0-9.]+)')+'$','u'),row
]);
let index=0;
const label=k=>lexicon.get(k)?.[index]||k;
function part(s){
 if(lexicon.has(s))return label(s);
 for(const [re,row] of patterns){const m=s.match(re);if(m)return row[index].replace(/\{(\d)\}/g,(_,n)=>m[1+Number(n)])}
 if(s.startsWith('已重新训练对话模型。再'))return s.split(/(?<=。)/).map(part).join(' ');
 if(/^(普通话　|字形拆分　|字典读音　|.　部首 )/u.test(s))return s.split('　').map(x=>x.replace(/^(部首|声母|韵母) /,(_,k)=>label(k)+' ')).map(part).join(' · ');
 if(s.includes(' · '))return s.split(' · ').map(part).join(' · ');
 if(s.startsWith('▶　'))return '▶　'+part(s.slice(2));
 if(s.endsWith(' ↓'))return part(s.slice(0,-2))+' ↓';
 if(/^V\d+ /.test(s)){const i=s.indexOf(' ');return s.slice(0,i+1)+part(s.slice(i+1))}
 if(s.includes('。共 ')){const i=s.indexOf('。共 ')+1;return part(s.slice(0,i))+' '+part(s.slice(i))}
 if(s.startsWith('声母 '))return s.replace(/声母|韵母|文字得分/g,label).split('。').filter(Boolean).map(part).join('. ');
 return s;
}
export function tr(s){return index&&s?s.replace(/\S.*\S|\S/s,m=>part(m)):s}
const protectedText='textarea,#uiLanguage option,#script,#caption,#miniCaption,#hanzis,.clip span,#p54-results p,#passage option:not([value="-1"]),[translate="no"]';
const originals=new WeakMap();
function translate(node){
 const el=node.nodeType===3?node.parentElement:node;
 if(!el||el.nodeType!==1||el.closest(protectedText))return;
 const record=originals.get(node)||{};
 for(const attr of node.nodeType===3?['text']:['aria-label','placeholder']){
  const raw=attr==='text'?node.data:node.getAttribute(attr);
  if(!raw||!raw.trim())continue;
  let pair=record[attr];
  if(!pair||pair.value!==raw){
   if(!/[\u3400-\u9fff]/u.test(raw))continue;
   pair=record[attr]={source:raw};originals.set(node,record)
  }
  const next=pair.value=tr(pair.source);
  if(next===raw)continue;
  if(attr==='text')node.data=next;else node.setAttribute(attr,next);
 }
}
function walk(root){
 translate(root);
 if(root.nodeType!==1)return;
 const scan=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
 while(scan.nextNode())translate(scan.currentNode);
}
export function mountInterface(){
 registerGuides();
 const selector=document.getElementById('uiLanguage'),key='liveorca.speech.ui';
 const query=new URL(location.href).searchParams.get('ui');
 let stored='zh';try{stored=localStorage.getItem(key)||stored}catch{}
 function choose(language,save){
  index=Math.max(0,languages.indexOf(language));selector.value=languages[index];
  document.documentElement.lang=index?selector.value:'zh-Hans';
  document.title=label('語音擬合')+' — LiveOrca';
  document.querySelector('.intro h1').lang=index?selector.value:'zh-Hant';
  const secondary=document.querySelector('.intro .greek');
  secondary.lang=index?'zh-Hant':'el';secondary.textContent=index?'語音擬合':'Προσαρμογή ομιλίας';
  walk(document.body);
  if(save){
   try{localStorage.setItem(key,selector.value)}catch{}
   try{const u=new URL(location.href);u.searchParams.set('ui',selector.value);history.replaceState(history.state,'',u)}catch{}
  }
 }
 choose(languages.includes(query)?query:stored,false);
 selector.onchange=()=>choose(selector.value,true);
 new MutationObserver(records=>{
  for(const {type,target,addedNodes} of records){
   if(type==='childList'){for(const node of addedNodes)walk(node)}
   else translate(target);
  }
 }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','placeholder']});
}
// The long notes stay coupled to their original paragraphs, including the
// statements about model provenance, recognition errors and local processing.
const guideRows=[
 ['#studio details.guide:not(#hanGuide)>p',`
Choose a segmented or punctuated edition of 鏡塔残響 or a poem. Read a passage or the whole text. Speech language changes the supplied samples only. Your own text stays intact. Speed is saved locally.|Wähle eine Fassung von 鏡塔残響 oder ein Gedicht und lies einen Abschnitt oder das ganze Werk. Die Sprechsprache ändert nur Beispieltexte. Eigene Texte bleiben erhalten. Das Tempo wird lokal gespeichert.|Scegli una versione di 鏡塔残響 o una poesia e leggila in parte o per intero. La lingua parlata modifica solo gli esempi. I testi personali restano invariati. La velocità si salva in locale.|Выберите версию 鏡塔残響 или стихи и читайте отрывок или весь текст. Язык речи меняет только встроенные примеры. Ваш текст сохраняется, скорость хранится на устройстве.|Επιλέξτε έκδοση του 鏡塔残響 ή ποίημα και ακούστε απόσπασμα ή ολόκληρο το έργο. Η γλώσσα ομιλίας αλλάζει μόνο τα δείγματα. Το κείμενό σας διατηρείται και η ταχύτητα αποθηκεύεται τοπικά.|Editionem operis 鏡塔残響 vel carmen elige. Audi locum aut totum opus. Lingua vocis sola exempla mutat. Textus tuus manet, celeritas hic servatur.
The six Aaineae excerpts on pages 5, 7, 8 and 11 use five vowels and initial alternations. Penultimate stress is provisional. Both spellings are available. No reference audio confirms this reading.|Die sechs Aaineae-Auszüge von S. 5, 7, 8 und 11 verwenden fünf Vokale und Anlautwechsel. Der Akzent auf der vorletzten Silbe ist vorläufig. Beide Schreibweisen sind verfügbar. Referenzaufnahmen fehlen.|I sei brani Aaineae alle pagine 5, 7, 8 e 11 usano cinque vocali e alternanze iniziali. L’accento sulla penultima è provvisorio. Sono disponibili due grafie, senza audio di riferimento.|В шести отрывках Aaineae со страниц 5, 7, 8 и 11 использованы пять гласных и чередования начальных звуков. Ударение на предпоследнем слоге условное. Два написания, эталонных записей нет.|Τα έξι αποσπάσματα Aaineae στις σελίδες 5, 7, 8 και 11 έχουν πέντε φωνήεντα και αρχικές εναλλαγές. Ο τονισμός στην παραλήγουσα είναι προσωρινός. Υπάρχουν δύο γραφές χωρίς ηχογράφηση αναφοράς.|Sex loci Aaineae ex paginis 5, 7, 8, 11 quinque vocales et mutationes initiales habent. Accentus paenultimae incertus est. Duae scripturae praebentur, sed vox exemplaris deest.
V55 loads on demand. Chinese and English need about 155 MB initially. Other voices may require extra downloads. Imported audio is decoded locally for transcription, review and dialogue prediction.|V55 lädt bei Bedarf. Chinesisch und Englisch brauchen zunächst etwa 155 MB. Weitere Stimmen erfordern zusätzliche Downloads. Importierte Aufnahmen werden lokal für Transkription, Prüfung und Vorhersage verarbeitet.|V55 si carica su richiesta. Cinese e inglese richiedono inizialmente circa 155 MB. Altre voci possono richiedere ulteriori dati. L’audio importato viene decodificato in locale per trascrizione, verifica e previsione.|V55 загружается по мере необходимости. Китайский и английский требуют около 155 МБ при первом запуске. Для других голосов могут потребоваться дополнительные файлы. Импортированное аудио обрабатывается локально.|Το V55 φορτώνεται κατά ζήτηση. Κινεζικά και αγγλικά απαιτούν αρχικά περίπου 155 MB. Άλλες φωνές ίσως χρειαστούν επιπλέον λήψεις. Ο ήχος αποκωδικοποιείται τοπικά για μεταγραφή και πρόβλεψη διαλόγου.|V55 cum opus est recipitur. Linguae Sinica et Anglica circiter 155 MB primo requirunt. Aliae voces plura requirere possunt. Sonus hic solvitur ad transcribendum et colloquium praedicendum.
All segments use the V55 vocoder. Kokoro provides Japanese, Italian, Latin, Aaineae and isolated κόσμε. Piper provides German, Russian, Greek, Old Church Slavonic and Arabic. Accents vary. Missing models stop synthesis.|Alle Abschnitte nutzen den V55-Vocoder. Kokoro liefert Japanisch, Italienisch, Latein, Aaineae und isoliertes κόσμε. Piper liefert Deutsch, Russisch, Griechisch, Altkirchenslawisch und Arabisch. Akzente variieren. Bei fehlenden Modellen stoppt die Synthese.|Tutti i segmenti usano il vocoder V55. Kokoro gestisce giapponese, italiano, latino, Aaineae e κόσμε isolato. Piper gestisce tedesco, russo, greco, slavo ecclesiastico antico e arabo. Gli accenti variano. Se manca un modello la sintesi si ferma.|Все фрагменты проходят через вокодер V55. Kokoro обеспечивает японский, итальянский, латынь, Aaineae и отдельное κόσμε. Piper обеспечивает немецкий, русский, греческий, старославянский и арабский. Акценты различаются. Без модели синтез прекращается.|Όλα τα τμήματα περνούν από το V55. Το Kokoro δίνει ιαπωνικά, ιταλικά, λατινικά, Aaineae και μεμονωμένο κόσμε. Το Piper δίνει γερμανικά, ρωσικά, ελληνικά, παλαιοσλαβικά και αραβικά. Η προφορά διαφέρει. Η έλλειψη μοντέλου διακόπτει τη σύνθεση.|Omnes partes per V55 fiunt. Kokoro voces Iaponicas, Italicas, Latinas, Aaineae et solum κόσμε praebet. Piper Germanicas, Russicas, Graecas, Slavonicas ecclesiasticas et Arabicas praebet. Accentus variant. Si exemplar deest, synthesis sistitur.
Choose Japanese for kanji-only text. Old Church Slavonic approximates Russian sounds. Ancient Greek uses grc. Tag shared scripts as [ja]東京[/ja] or [it]Una voce[/it] [la]in nocte[/la].|Für reine Kanji-Texte Japanisch wählen. Altkirchenslawisch nutzt eine russische Näherung, Altgriechisch grc. Markiere Sprachen mit [ja]東京[/ja] oder [it]Una voce[/it] [la]in nocte[/la].|Se il testo contiene solo kanji, scegli giapponese. Lo slavo antico si basa sul russo, il greco antico su grc. Indica le lingue con [ja]東京[/ja] o [it]Una voce[/it] [la]in nocte[/la].|Для текста только из кандзи выберите японский. Старославянский использует приближённое русское чтение, древнегреческий использует grc. Примеры меток [ja]東京[/ja] и [it]Una voce[/it] [la]in nocte[/la].|Για κείμενα μόνο με κάντζι επιλέξτε ιαπωνικά. Τα παλαιοσλαβικά προσεγγίζονται με ρωσική προφορά και τα αρχαία ελληνικά με grc. Ετικέτες [ja]東京[/ja] ή [it]Una voce[/it] [la]in nocte[/la].|Si solae notae kanji sunt, linguam Iaponicam elige. Slavonica antiqua more Russico, Graeca antiqua per grc leguntur. Exempla [ja]東京[/ja] et [it]Una voce[/it] [la]in nocte[/la].
Phrasing uses limited word lists. Hesitation adds a filler. Fine and fast modes use eight and four steps. Preview plays a stored WAV. Generate runs the model again. Effects are included in downloads and excluded from evaluation.|Betonung nutzt begrenzte Wortlisten. Zögern fügt ein Füllwort ein. Fein und Schnell nutzen acht bzw. vier Schritte. Die Vorschau spielt eine gespeicherte WAV-Datei. Erzeugen startet das Modell neu. Effekte gelten für Downloads, nicht für Messungen.|La prosodia usa un lessico limitato. L’esitazione aggiunge un intercalare. I modi fine e rapido usano otto e quattro passi. L’anteprima usa un WAV salvato. Genera avvia il modello. Gli effetti si esportano e si escludono dai test.|Просодия использует небольшой словарь. Заминки добавляют междометие. Точный и быстрый режимы занимают восемь и четыре шага. Предпросмотр воспроизводит готовый WAV. Генерация запускает модель заново. Эффекты входят в файл, но исключены из оценки.|Η προσωδία βασίζεται σε μικρό λεξικό. Ο δισταγμός προσθέτει επιφώνημα. Οι δύο λειτουργίες έχουν οκτώ ή τέσσερα βήματα. Η προεπισκόπηση παίζει αποθηκευμένο WAV. Η σύνθεση εκτελεί ξανά το μοντέλο. Τα εφέ εξάγονται αλλά εξαιρούνται από τις μετρήσεις.|Prosodia paucis vocabulis regitur. Haesitatio interiectionem addit. Modi octo vel quattuor gradibus utuntur. Specimen WAV servatum reddit. Synthesis vocem denuo creat. Effectus in sono servato adsunt, a probatione absunt.
`],
 ['#prediction .p54-note',`
First use downloads code and Whisper Tiny weights (about 41 MB) from jsDelivr and Hugging Face. Audio stays on this device. Limit three minutes. Check mixed and historical languages manually.|Beim ersten Mal kommen Programm und Whisper Tiny (ca. 41 MB) von jsDelivr und Hugging Face. Audio bleibt lokal. Höchstens drei Minuten. Sprachwechsel und alte Sprachen manuell prüfen.|Al primo avvio si scaricano codice e Whisper Tiny (circa 41 MB) da jsDelivr e Hugging Face. Audio locale, massimo tre minuti. Verifica le lingue miste e antiche.|При первом запуске загружаются код и Whisper Tiny (около 41 МБ) с jsDelivr и Hugging Face. Аудио остаётся на устройстве. До трёх минут. Смешанные и древние языки проверьте вручную.|Αρχική λήψη κώδικα και Whisper Tiny (περίπου 41 MB) από jsDelivr και Hugging Face. Τοπικός ήχος έως τρία λεπτά. Ελέγξτε μικτές και αρχαίες γλώσσες.|Primum ex jsDelivr et Hugging Face programma et Whisper Tiny (circiter 41 MB) accipiuntur. Sonus hic manet ad tria minuta. Linguas mixtas et antiquas ipse recense.
Predictions use word similarity and sentence adjacency. Confirmed lines form a dialogue in order. Drafts stay out of training.|Die Vorhersage nutzt Wortähnlichkeit und Satzfolge. Bestätigte Zeilen bilden einen Dialog. Entwürfe bleiben vom Training ausgeschlossen.|La previsione usa somiglianza e successione delle frasi. Le frasi confermate formano un dialogo in ordine. Le bozze sono escluse.|Прогноз основан на сходстве слов и соседстве фраз. Подтверждённые строки образуют диалог по порядку. Черновики исключены из обучения.|Η πρόβλεψη βασίζεται σε ομοιότητα λέξεων και διαδοχή προτάσεων. Οι επιβεβαιωμένες γραμμές σχηματίζουν διάλογο. Τα προσχέδια εξαιρούνται.|Coniectura similitudine verborum et serie sententiarum nititur. Soli versus probati ordine colloquium faciunt.
`],
 ['#scores details.guide>p',`
V55 and V54 share 32 independently verified sentences with 350 syllables. Human recordings check recognizer error. Automatic scores fall short of the four 99% targets. Another 32 sentences used for development are excluded. Text-only tests do not measure speech.|V55 und V54 teilen 32 unabhängig geprüfte Sätze mit 350 Silben. Menschliche Aufnahmen prüfen die Erkennung. Die vier 99-%-Ziele wurden verfehlt. 32 Entwicklungssätze sind ausgeschlossen. Texttests messen keine Sprache.|V55 e V54 usano le stesse 32 frasi verificate indipendentemente, 350 sillabe. Registrazioni umane verificano il riconoscimento. I quattro obiettivi del 99% non sono raggiunti. Escluse 32 frasi di sviluppo. I test testuali non misurano l’audio.|V55 и V54 оценены на одних и тех же 32 независимо проверенных фразах, 350 слогов. Голоса людей проверяют ошибки распознавания. Четыре цели в 99% не достигнуты. Исключены 32 фразы разработки. Текстовые тесты не измеряют звук.|Τα V55 και V54 δοκιμάστηκαν στις ίδιες 32 ανεξάρτητα ελεγμένες προτάσεις με 350 συλλαβές. Ανθρώπινες ηχογραφήσεις ελέγχουν τον αναγνωριστή. Οι τέσσερις στόχοι 99% δεν επιτεύχθηκαν. Εξαιρέθηκαν 32 προτάσεις ανάπτυξης. Η δοκιμή κειμένου δεν μετρά ήχο.|V55 et V54 iisdem 32 sententiis separatim probatis cum 350 syllabis examinantur. Voces humanae errores agnitoris monstrant. Quattuor fines 99% nondum attigimus. Aliae 32 sententiae exercitii exclusae sunt. Examen textus sonum non metitur.
Exact means every pinyin syllable and tone matches the reference. Accent and emotion still need listening checks. Reconstruction errors are in the training report.|Exakt bedeutet vollständige Übereinstimmung aller Silben und Töne. Akzent und Ausdruck müssen separat gehört werden. Rekonstruktionsfehler stehen im Trainingsbericht.|Una corrispondenza esatta richiede sillabe e toni identici al riferimento. Accento ed emozione richiedono ascolto. Gli errori di ricostruzione sono nel rapporto.|Точное совпадение означает одинаковые слоги пиньиня и тоны. Акцент и эмоции нужно оценивать на слух. Ошибки реконструкции приведены в отчёте.|Πλήρης ταύτιση σημαίνει ίδιες συλλαβές και τόνους με το πρότυπο. Η προφορά και το συναίσθημα απαιτούν ακρόαση. Τα σφάλματα ανακατασκευής αναφέρονται στην έκθεση.|Omnes syllabae et toni cum exemplo congruere debent. Accentus et affectus auditu probandi sunt. Errores reconstructionis in relatione leguntur.
`]
];
function registerGuides(){
 for(const [selector,rows] of guideRows){
  const pages=document.querySelectorAll(selector),translations=rows.trim().split('\n');
  pages.forEach((p,i)=>{if(translations[i])add(p.textContent.trim()+'|'+translations[i])})
 }
}
