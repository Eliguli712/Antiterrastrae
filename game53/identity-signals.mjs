export const signals=`
开始下潜|Dive in|Abtauchen|Κατάδυση|Tangens, intrent
准备下潜|Preparing to dive|Tauchgang vorbereiten|Προετοιμασία|Parant ad il descensus
继续游动|Resume|Weiterschwimmen|Συνέχεια|Continuent
正在形成记忆|Forming a memory|Erinnerung entsteht|Δημιουργία μνήμης|La memoria formant
空格呼吸　·　方向键游动　·　联络后双击回溯|Space to breathe · Arrows to swim · After a reply, double-tap to rewind|Leertaste zum Atmen · Pfeile zum Schwimmen · Nach der Antwort zweimal tippen für Rücklauf|Κενό για ανάσα · Βέλη για κίνηση · Διπλό πάτημα μετά την απάντηση για αναδρομή|Space breathent · ↑ ↓ swiment · Post la responsa bis tangens redent
已载入|Loaded|Geladen|Φορτώθηκαν|Loadunt
个古地形节点|terrain points|Geländepunkte|σημεία αναγλύφου|punti di il fundus
轻量游动视图 · 下潜后可重试 3D|Lite view · Retry 3D after diving|Einfache Ansicht · Nach dem Start 3D erneut versuchen|Απλή προβολή · Δοκίμασε ξανά 3D μετά την κατάδυση|Visus levis · post il descensus retryent 3D
未能加载古海地形，请检查网络后重试。|Could not load the seabed. Check your connection and try again.|Meeresboden konnte nicht geladen werden. Prüfe die Verbindung und versuche es erneut.|Η φόρτωση του βυθού απέτυχε. Έλεγξε τη σύνδεση και δοκίμασε ξανά.|Il fundus non loadunt. Checkent la rete e retryent.
重新加载|Retry|Neu laden|Επανάληψη|Retryent
点中央或呼吸孔换气|Tap the center or blowhole to breathe|Mitte oder Blasloch zum Atmen antippen|Άγγιξε το κέντρο ή τον φυσητήρα για ανάσα|Tangens il centrum o il spiraculus, breathent
上浮换气|Surface to breathe|Zum Atmen auftauchen|Ανάδυση για αναπνοή|Ascendent, breathent
换气中|Breathing|Atmen|Αναπνοή|Breathent
换气|Breathe|Atmen|Ανάσα|Breathent
回溯中|Rewinding|Rücklauf|Αναδρομή|Redent
跃出水面|Breaching|Sprung|Άλμα|Leapent
岸上挪动|Crawling|An Land|Στη στεριά|Crawlent
自动巡游|Auto swim|Autopilot|Αυτόματη πλεύση|Spontuns
上浮中|Ascending|Aufstieg|Ανάδυση|Ascendent
冲刺中|Dashing|Sprint|Επιτάχυνση|Dashent
年|yr|Jahren|έτη|anni
开|on|an|ναι|+
关|off|aus|όχι|−
海声|Sound|Ton|Ήχος|Sonus
思 想 回 溯|Memory rewind|Gedächtnisrücklauf|Αναδρομή μνήμης|Il reditus di la memoria
轻按空格|Tap Space|Leertaste antippen|Πάτησε το κενό|Tapent Space
点击联络，等待同伴回应|Select Contact and wait for a reply|Kontakt wählen und auf Antwort warten|Επίλεξε Επαφή και περίμενε απάντηση|Callent e attendent la responsa
再点一次回溯|Tap again to rewind|Zum Rücklauf erneut antippen|Πάτησε ξανά για αναδρομή|Tangens iterum, redent
已切换到轻量游动视图|Switched to lite view|Einfache Ansicht aktiviert|Ενεργή απλή προβολή|Visus levis
`.trim().split('\n').map(row=>row.split('|'));
