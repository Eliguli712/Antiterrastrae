// Each column is an aligned image from 鏡塔残響, the poems, or 燭.
// A language can reuse the same scene even when its word order is different.
const lines = {
  'zh': ['风穿过镜塔。','水晶鲸游过星海。','月光落在帆上。','远处传来一支歌。','潮水涌入大江。','晨星照亮归舟。'],
  'en-us': ['Wind passes through the tower of mirrors.','Crystal whales swim through a sea of stars.','Moonlight falls on the sails.','A song drifts in from afar.','The tide flows into the great river.','The morning star lights the boat home.'],
  'de': ['Der Wind zieht durch den Spiegelturm.','Kristallwale schwimmen durch das Sternenmeer.','Mondlicht fällt auf die Segel.','Aus der Ferne klingt ein Lied.','Die Flut strömt in den großen Fluss.','Der Morgenstern leuchtet dem heimkehrenden Boot.'],
  'ru': ['Ветер проходит сквозь зеркальную башню.','Хрустальные киты плывут по звёздному морю.','Лунный свет падает на паруса.','Издалека доносится песня.','Прилив устремляется в реку.','Утренняя звезда освещает лодке путь домой.'],
  'el': ['Ο άνεμος περνά μέσα από τον πύργο των καθρεφτών.','Κρυστάλλινες φάλαινες κολυμπούν στη θάλασσα των άστρων.','Το φεγγαρόφωτο πέφτει στα πανιά.','Ένα τραγούδι ακούγεται από μακριά.','Η παλίρροια μπαίνει στο μεγάλο ποτάμι.','Το πρωινό αστέρι φωτίζει τη βάρκα που γυρίζει.'],
  'it': ['Il vento attraversa la torre degli specchi.','Balene di cristallo nuotano in un mare di stelle.','La luce della luna cade sulle vele.','Da lontano arriva un canto.','La marea risale il grande fiume.','La stella del mattino illumina la barca che torna a casa.'],
  'la': ['Ventus per turrim speculorum spirat.','Ceti crystallini per mare stellarum natant.','Lux lunae in vela cadit.','Procul cantus auditur.','Aestus in magnum flumen influit.','Stella matutina navem redeuntem illuminat.'],
  'ja': ['風が鏡の塔を吹き抜ける。','水晶の鯨が星の海を泳ぐ。','月の光が帆に降り注ぐ。','遠くから歌が聞こえる。','潮が大河に流れ込む。','明けの明星が帰りの舟を照らす。'],
  'grc': ['Ἄνεμος διὰ τοῦ πύργου πνεῖ.','Κήτη ἐν τῇ τῶν ἄστρων θαλάττῃ νεῖ.','Τὸ τῆς σελήνης φῶς ἐπὶ τὰ ἱστία πίπτει.','Πόρρωθεν ᾠδὴ ἀκούεται.','Τὸ ῥεῦμα εἰς τὸν ποταμὸν ῥεῖ.','Ὁ ἑωσφόρος τὴν ναῦν φωτίζει.'],
  'cu': ['Вѣтръ вѣетъ сквозѣ стлъпъ.','Кити въ мори звѣздъ плаваютъ.','Свѣтъ лѹны на вѣтрила падаетъ.','Издалеча пѣснь слышитъ сѧ.','Вода въ рѣкѫ течетъ.','Звѣзда ѹтрьнꙗ корабль освѣщаетъ.'],
  'ar': ['تهب الريح عبر برج المرايا.','تسبح حيتان من بلور في بحر النجوم.','يسقط ضوء القمر على الأشرعة.','تأتي أغنية من بعيد.','يدخل المد في النهر الكبير.','تضيء نجمة الصباح طريق القارب العائد.'],
  'fr-fr': ['Le vent traverse la tour des miroirs.','Des baleines de cristal nagent dans une mer d’étoiles.','La lune éclaire les voiles.','Un chant vient de loin.','La marée remonte le fleuve.','L’étoile du matin éclaire la barque.'],
  'es': ['El viento atraviesa la torre de los espejos.','Ballenas de cristal nadan en un mar de estrellas.','La luz de la luna cae sobre las velas.','Se oye un canto lejano.','La marea sube por el río.','El lucero del alba ilumina la barca.'],
  'ko': ['바람이 거울 탑을 지나갑니다.','수정 고래가 별의 바다를 헤엄칩니다.','달빛이 돛에 내립니다.','멀리서 노래가 들립니다.','밀물이 강으로 들어옵니다.','샛별이 돌아오는 배를 비춥니다.'],
  'pt-br': ['O vento atravessa a torre dos espelhos.','Baleias de cristal nadam no mar de estrelas.','A lua ilumina as velas.','Uma canção vem de longe.','A maré sobe o rio.','A estrela da manhã ilumina o barco.'],
  'hi': ['हवा शीशों की मीनार से गुज़रती है।','सितारों के समुद्र में स्फटिक की व्हेल तैरती हैं।','पालों पर चाँदनी पड़ती है।','दूर से गीत सुनाई देता है।','ज्वार नदी में आता है।','सुबह का तारा नाव पर चमकता है।'],
  'tr': ['Rüzgâr aynalı kuleden geçiyor.','Kristal balinalar yıldız denizinde yüzüyor.','Ay ışığı yelkenlere düşüyor.','Uzaktan bir şarkı geliyor.','Gelgit nehre ulaşıyor.','Sabah yıldızı tekneyi aydınlatıyor.'],
  'nl': ['De wind waait door de spiegel toren.','Kristallen walvissen zwemmen in een zee van sterren.','Maanlicht valt op de zeilen.','In de verte klinkt een lied.','Het tij stroomt de rivier in.','De morgenster verlicht de boot.'],
  'sv': ['Vinden blåser genom spegeltornet.','Valar av kristall simmar i ett hav av stjärnor.','Månsken faller på seglen.','En sång hörs i fjärran.','Tidvattnet går upp i floden.','Morgonstjärnan lyser på båten.'],
  'pl': ['Wiatr wieje przez wieżę luster.','Kryształowe wieloryby płyną przez morze gwiazd.','Światło księżyca pada na żagle.','Z daleka słychać pieśń.','Przypływ dociera do rzeki.','Gwiazda poranna oświetla łódź.'],
  'uk': ['Вітер проходить крізь дзеркальну вежу.','Кришталеві кити пливуть морем зірок.','Місячне світло падає на вітрила.','Здалеку лунає пісня.','Приплив іде в річку.','Ранкова зоря освітлює човен.'],
  'yue': ['風吹過鏡塔。','水晶鯨游過星海。','月光照喺船帆上。','遠處傳嚟一首歌。','潮水湧入大江。','晨星照亮返屋企嘅船。']
};
const themes = [
  ['鏡塔残響', [0, 1, 3]],
  ['千帆', [2, 4, 5]],
  ['燭', [5, 3, 2]]
];
export const excerpts = themes.map(([title]) => title);
export function compose(language, theme, variant = 0) {
  const corpus = lines[language === 'auto' ? 'zh' : language];
  const ids = themes[theme][1];
  const first = ids[variant % ids.length];
  const second = ids[(variant + 1 + Math.floor(variant / ids.length) % 2) % ids.length];
  return [corpus[first],corpus[second]].join(['auto','zh','ja','yue'].includes(language) ? '' : ' ');
}
