import {works,specialLines} from './originals.mjs';
import {excerptsAA} from './aaineae.mjs';
import {compose,excerpts} from './poems.mjs';
const $=id=>document.getElementById(id);
const editions=[...works,...specialLines,...excerptsAA.map(([name,text])=>['Aaineae · '+name,text,'art'])];
const openings={
 'fr-fr':'Le vent est le plus ancien murmure de ce monde aux multiples strates. Il gronde dans les gorges des confins, traverse des centaines de couches de montagnes flottantes et de citadelles renversées, puis atteint la tour de verre où elle vit.',
 es:'El viento es la voz más antigua que susurra en este mundo de múltiples capas. Ruge desde los desfiladeros fronterizos, atraviesa cientos de estratos de montañas flotantes y fortalezas invertidas y llega a la torre de cristal donde ella vive.',
 ko:'바람은 이 겹겹의 세계에서 가장 오래된 속삭임이다. 변방의 협곡에서 포효하며 수백 겹의 떠 있는 산과 거꾸로 매달린 성채를 지나 마침내 그녀가 사는 유리 탑에 이른다.',
 'pt-br':'O vento é o sussurro mais antigo deste mundo de muitas camadas. Ele ruge nos desfiladeiros da fronteira, atravessa centenas de camadas de montanhas flutuantes e fortalezas invertidas e chega à torre de vidro onde ela vive.',
 hi:'इस बहुस्तरीय संसार में हवा सबसे पुरानी फुसफुसाहट है। वह सीमांत की घाटियों से गरजती हुई तैरते पहाड़ों और उलटे किलों की सैकड़ों परतों को पार कर उस काँच की मीनार तक पहुँचती है जहाँ वह रहती है।',
 ar:'الريح أقدم من يهمس في هذا العالم المتعدد الطبقات. تزأر من أخاديد الحدود وتخترق مئات الطبقات من الجبال العائمة والقلاع المقلوبة حتى تبلغ البرج الزجاجي الذي تسكنه.',
 tr:'Bu kat kat dünyanın en eski fısıltısı rüzgârdır. Sınırdaki kanyonlardan uğuldayarak gelir, havada süzülen dağların ve baş aşağı kalelerin yüzlerce katmanını aşar ve sonunda onun yaşadığı cam kuleye varır.',
 nl:'De wind is de oudste fluisteraar van deze gelaagde wereld. Hij raast door de kloven aan de grens, dwars door honderden lagen zwevende bergen en omgekeerde burchten, tot hij de glazen toren bereikt waar zij woont.',
 sv:'Vinden är den äldsta viskaren i denna mångskiktade värld. Den dånar från gränslandets raviner genom hundratals lager av svävande berg och uppochnedvända borgar och når glastornet där hon bor.',
 pl:'Wiatr jest najstarszym szeptem tego wielowarstwowego świata. Huczy w przygranicznych wąwozach, przenika setki warstw unoszących się gór i odwróconych warowni, aż dociera do szklanej wieży, w której ona mieszka.',
 uk:'Вітер — найдавніший шепіт цього багатошарового світу. Він реве в прикордонних ущелинах, пронизує сотні ярусів летючих гір і перевернутих фортець і досягає скляної вежі, де вона живе.',
 yue:'風係呢個層層疊疊嘅世界最古老嘅低語者。佢由邊境峽谷呼嘯而嚟，穿過幾百層浮山同倒懸嘅城堡，最後去到佢住嘅玻璃塔。',
 'en-us':'The wind is the oldest whisperer in this many-layered world. It roars from the frontier canyons, pierces hundreds of layers of floating mountains and inverted citadels, and finally reaches the glass tower where she lives.',
 ja:'風は、この幾重にも重なる世界で最も古い囁き手だ。辺境の峡谷から轟き、幾百層もの浮山と逆さの城塞を吹き抜け、ついに彼女の住む硝子の塔に至る。',
 de:'Der Wind flüstert in dieser vielschichtigen Welt seit Urzeiten. Er braust aus den Schluchten der Grenzlande durch Hunderte von Schichten schwebender Berge und kopfüber hängender Burgen bis zum Glasturm, in dem sie wohnt.',
 ru:'Ветер — древнейший шёпот этого многослойного мира. Он с рёвом вырывается из пограничных ущелий, проносится сквозь сотни ярусов парящих гор и перевёрнутых крепостей и достигает стеклянной башни, где она живёт.',
 el:'Ο άνεμος είναι η αρχαιότερη φωνή που ψιθυρίζει σε αυτόν τον πολυεπίπεδο κόσμο. Βουίζει στα φαράγγια των συνόρων, περνά από εκατοντάδες στρώματα αιωρούμενων βουνών και ανάποδων κάστρων και φτάνει στον γυάλινο πύργο όπου ζει εκείνη.',
 it:'Il vento è la voce più antica che sussurra in questo mondo a strati. Ruggisce dalle gole di confine, attraversa centinaia di strati di montagne sospese e fortezze capovolte e raggiunge la torre di vetro dove lei vive.',
 la:'Ventus antiquissimus huius mundi multiplicis susurrator est. Ex ultimis vallibus fremens per centena montium pendentium et arcium inversarum strata ad turrim vitream tandem pervenit, in qua illa habitat.',
 grc:'Ὁ ἄνεμος πρεσβύτατος τοῦ πολυπτύχου κόσμου ψιθυριστής ἐστιν. Ἐκ τῶν φαράγγων διὰ τῶν μετεώρων ὀρῶν καὶ τῶν ἀνεστραμμένων φρουρίων πρὸς τὸν ὑάλινον πύργον ἀφικνεῖται, ἐν ᾧ ἐκείνη οἰκεῖ.',
 cu:'Вѣтръ издревле шьпътатъ въ мирѣ семь. Сквозѣ горы и грады доходитъ до стлъпа стькльна, идѣже она живетъ.'
};
const kitten={'en-us':'The kitten is chasing its own shadow.',de:'Das Kätzchen jagt seinen eigenen Schatten.',ru:'Котёнок гонится за своей тенью.',it:'Il gattino rincorre la propria ombra.',ja:'子猫は自分の影を追いかけています。',el:'Το γατάκι κυνηγά τη σκιά του.',la:'Catulus felis umbram suam persequitur.'};
export function reader({input,defaults,message}){
 const work=$('workChoice'),part=$('passage'),lang=$('language'),field=$('script');
 let revision=0,source='',sourceLang='zh',last='',theme=0,variant=0,mode='work',lastEdition=1,lastPage=1;
 const set=(text)=>{last=field.value=text;input()};
 const show=(value)=>{$('translationInfo').textContent=value};
 const assign=(text,code)=>{revision++;source=text;sourceLang=code;lang.value=code;show('');set(text);defaults()};
 function changePage(){
  const n=+work.value,[,full,code='zh']=editions[n];
  mode='work';
  if(n<works.length){lastEdition=n;lastPage=+part.value}
  if(code==='art')$('engine').value='v52';
  assign(+part.value===-1?full:full.split(/\n\n/)[+part.value],code);
 }
 function choose(n,i){
  work.value=n;
  const lines=editions[n][1].split(/\n\n/);
  part.replaceChildren();
  if(lines.length>1)part.add(new Option('全文 · '+lines.length+' 段',-1));
  lines.forEach((text,j)=>part.add(new Option((j+1)+'　'+[...text].slice(0,14).join('')+(text.length>14?'…':''),j)));
  part.value=i??(n<2?1:0);$('nextPassage').disabled=lines.length<2;
  changePage();
 }
 editions.forEach(([name],i)=>work.add(new Option(name,i)));
 work.onchange=()=>choose(+work.value);part.onchange=changePage;
 $('nextPassage').onclick=()=>{part.value=(+part.value+1)%editions[+work.value][1].split(/\n\n/).length;changePage()};
 function themeExample(){
  if(lang.value==='art'){choose(works.length+specialLines.length+(theme+variant)%excerptsAA.length);return}
  mode='theme';revision++;show('作品意象改写');set(compose(lang.value,theme,variant));defaults();
 }
 [...excerpts,'换一句 ↻'].forEach((title,i)=>{
  const b=document.createElement('button');b.textContent=title;
  b.onclick=()=>{
   if(i===excerpts.length){variant=(variant+1)%6;if(mode==='work'&&['auto','zh'].includes(lang.value)&&!$('nextPassage').disabled){$('nextPassage').click();return}}
   else {theme=i;variant=0;if(['auto','zh'].includes(lang.value)){choose([1,2,4][i],[1,17,1][i]);return}}
   themeExample()
  };$('examples').append(b)
 });
 field.oninput=()=>{revision++;last=source=field.value;mode='custom';sourceLang=/[\u3040-\u30ff]/u.test(source)?'ja':/\p{Script=Han}/u.test(source)?'zh':lang.value==='auto'?'en-us':lang.value;show('');input()};
 lang.onchange=async()=>{
  const to=lang.value;
  if(field.value!==last)field.oninput();
  const token=++revision;
  if(mode==='theme'){themeExample();return}
  if(mode==='work'&&to==='art'){choose(works.length+specialLines.length+(lastEdition<2&&lastPage===1?1:0));return}
  if(mode==='work'&&sourceLang==='art'&&!['auto','art'].includes(to)){choose(lastEdition,lastPage);lang.value=to;return lang.onchange()}
  defaults();show('');
  if(to==='auto'||to===sourceLang){set(source);return}
  if(mode==='work'&&+work.value<2&&+part.value===1&&openings[to]){set(openings[to]);show('《鏡塔残響》首段译文');return}
  if(source===specialLines[0][1]&&kitten[to]){set(kitten[to]);show('例句译文');return}
  const from=sourceLang.split('-')[0],target=to.split('-')[0];
  if(from===target){set(source);return}
  if(globalThis.Translator&&![from,target].some(x=>['auto','cu','art','grc','la'].includes(x))){
   const pair={sourceLanguage:from,targetLanguage:target};
   try{
    if(await Translator.availability(pair)!=='unavailable'&&revision===token){
     show('正在准备设备翻译…');const tx=await Translator.create(pair);
     try{const result=await tx.translate(source);if(token===revision&&!field.readOnly){set(result);show('设备翻译 · 切回原语言可还原')}}finally{tx.destroy()}
     return
    }
   }catch{}
  }
  if(token!==revision)return;
  if(mode==='work'&&+work.value<2&&+part.value===1){set(compose(to,0,0));show('此语种提供同主题改写，切回中文可恢复原段。');return}
  set(source);show('本机暂无这组译文。已保留原文，可以选择上方主题试读对应语种。');
 };
 choose(1,1);
}
