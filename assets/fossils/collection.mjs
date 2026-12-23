// Coordinates on the unmodified 2880 × 1716 illustration, independent of its viewport.
const regions=[[.5,.5,1],[.195,.397,2.65],[.293,.667,2.5],[.819,.30,2.6]];
const locales={en:'English',zh:'中文',de:'Deutsch',it:'Italiano',el:'Ελληνικά'};
const text={
 lang:['Language','语言','Sprache','Lingua','Γλώσσα'],
 era:['Cambrian · Arthropods','寒武纪 · 节肢动物','Kambrium · Gliederfüßer','Cambriano · Artropodi','Κάμβρια περίοδος · Αρθρόποδα'],
 gallery:['Fossil gallery','化石复原图集','Fossiliengalerie','Galleria dei fossili','Πινακοθήκη απολιθωμάτων'],
 choose:['Choose an animal to explore its reconstruction.','选择一种动物，查看它的复原细节。','Wähle ein Tier und erkunde seine Rekonstruktion.','Scegli un animale per esplorarne la ricostruzione.','Διάλεξε ένα ζώο για να εξερευνήσεις την αναπαράστασή του.'],
 aLoc:['01 / Wheeler Formation · Utah','01 / 惠勒组 · 犹他州','01 / Wheeler-Formation · Utah','01 / Formazione Wheeler · Utah','01 / Σχηματισμός Wheeler · Γιούτα'],
 hLoc:['02 / Burgess Shale · Canada','02 / 伯吉斯页岩 · 加拿大','02 / Burgess-Schiefer · Kanada','02 / Argilliti di Burgess · Canada','02 / Σχιστόλιθος Burgess · Καναδάς'],
 aText:['The fossil preserves a spiny head shield. Watch a possible feeding motion based on the related Pahvantia hastata.','化石保存了带刺的中央头甲。动态前附肢参考近缘种 Pahvantia hastata，演示一种可能的滤食方式。','Erhalten ist ein stacheliger Kopfschild. Das verwandte Pahvantia hastata dient als Vorbild für die mögliche Filterbewegung.','Del fossile resta lo scudo cefalico spinoso. Il movimento di filtrazione è un’ipotesi basata sulla specie affine Pahvantia hastata.','Σώζεται η αγκαθωτή κεφαλική ασπίδα. Η κίνηση διήθησης αποτελεί υπόθεση βασισμένη στο συγγενικό είδος Pahvantia hastata.'],
 hText:['Follow the blue appendages under the head shield, then trace the long tail to its tip.','沿头甲下的蓝色附肢观察，再顺着细长的尾部追踪到末端。','Betrachte die blauen Anhänge unter dem Kopfschild und folge dem langen Schwanz bis zur Spitze.','Osserva le appendici blu sotto lo scudo cefalico e segui la lunga coda fino alla punta.','Παρατήρησε τα γαλάζια εξαρτήματα κάτω από την ασπίδα και ακολούθησε την ουρά ως την άκρη.'],
 aOpen:['Explore in 3D','进入三维复原','In 3D erkunden','Esplora in 3D','Εξερεύνηση σε 3D'],
 hOpen:['Examine illustration','查看复原画','Illustration erkunden','Esamina la tavola','Μελέτη της εικόνας'],
 back:['All animals','全部动物','Alle Tiere','Tutti gli animali','Όλα τα ζώα'],
 whole:['Whole animal','全身','Gesamtansicht','Animale intero','Ολόκληρο το ζώο'],
 head:['Head shield','头甲','Kopfschild','Scudo cefalico','Κεφαλική ασπίδα'],
 legs:['Appendages','附肢','Gliedmaßen','Appendici','Εξαρτήματα'],
 tail:['Tail','尾部','Schwanz','Coda','Ουρά'],
 full:['Full resolution','查看原图','Volle Auflösung','Risoluzione originale','Πλήρης ανάλυση'],
 plus:['Zoom in','放大','Vergrößern','Ingrandisci','Μεγέθυνση'],
 minus:['Zoom out','缩小','Verkleinern','Riduci','Σμίκρυνση'],
 view0:['Select a detail or tap the illustration to zoom. Drag to pan.','选择部位或轻点图像放大，再拖动查看细节。','Wähle einen Ausschnitt oder tippe zum Vergrößern auf das Bild. Ziehe zum Verschieben.','Scegli un dettaglio o tocca la tavola per ingrandirla. Trascina per spostarti.','Διάλεξε μια λεπτομέρεια ή πάτησε την εικόνα για μεγέθυνση. Σύρε για μετακίνηση.'],
 view1:['The spiny shield projects over the bases of the feeding appendages. Look for the eyes under its front edge.','头甲上的棘向上伸出，附肢基部藏在头甲下方。沿头甲前缘寻找两只眼睛。','Der bestachelte Schild überdeckt die Ansätze der Mundwerkzeuge. Die Augen liegen unter seinem Vorderrand.','Lo scudo spinoso copre la base delle appendici alimentari. Cerca gli occhi sotto il margine anteriore.','Η αγκαθωτή ασπίδα καλύπτει τη βάση των στοματικών εξαρτημάτων. Τα μάτια βρίσκονται κάτω από το πρόσθιο χείλος.'],
 view2:['Compare the toothed inner edges of the front appendages with the long, jointed walking legs behind them.','比较头部附肢内侧的齿状边缘和后方细长分节的步足。','Vergleiche die gezähnten Innenränder der vorderen Anhänge mit den langen, gegliederten Laufbeinen dahinter.','Confronta i margini dentellati delle appendici anteriori con le lunghe zampe articolate retrostanti.','Σύγκρινε τις οδοντωτές ακμές των πρόσθιων εξαρτημάτων με τα μακριά αρθρωτά πόδια πίσω τους.'],
 view3:['A long spine extends beyond the last trunk segment. The illustration marks its slender tip in red.','末端体节后方伸出一根细长尾刺，画中以红色标出尖端。','Ein langer Stachel ragt über das letzte Rumpfsegment hinaus. Seine schlanke Spitze ist rot dargestellt.','Una lunga spina si estende oltre l’ultimo segmento del tronco. La punta sottile è raffigurata in rosso.','Μια μακριά άκανθα προεξέχει από το τελευταίο τμήμα του κορμού. Η λεπτή άκρη αποδίδεται με κόκκινο.']
};
const $=id=>document.getElementById(id), language=$('language'),sheet=$('sheet'),art=sheet.querySelector('img');
const buttons=[...document.querySelectorAll('[data-view]')];
let locale,region=0,scale=1,cx=.5,cy=.5,drag=null,pinned=true;
const get=k=>text[k][Object.keys(locales).indexOf(locale)];
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function resize(){
 if($('specimen').hidden)return;
 const w=sheet.clientWidth,h=sheet.clientHeight,fit=Math.min(w/2880,h/1716);
 if(pinned){
  const [x,y,zoom]=regions[region];
  cx=x;cy=y;scale=zoom;
 }
 const W=2880*fit*scale,H=1716*fit*scale;
 const limit=(v,span,display)=>span<=display ? .5 : clamp(v,display/(2*span),1-display/(2*span));
 cx=limit(cx,W,w);cy=limit(cy,H,h);
 art.style.transform='translate('+((.5-cx)*W)+'px,'+((.5-cy)*H)+'px) scale('+scale+')';
 sheet.classList.toggle('zoomed',scale>1);
 $('zoom').value=Number(scale.toFixed(1)).toLocaleString(locale)+'×';
 document.querySelector('[data-step="-1"]').disabled=scale<=1;
 document.querySelector('[data-step="1"]').disabled=scale>=8;
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(pinned&&region===i)));
}
function show(i){
 region=i;pinned=true;
 $('context').textContent=get('view'+region);resize();
}
function change(factor,px,py){
 const box=sheet.getBoundingClientRect(),fit=Math.min(box.width/2880,box.height/1716);
 const old=scale;scale=clamp(scale*factor,1,8);if(scale===1)return show(0);
 pinned=false;
 if(px!==undefined){
  cx+=(px-box.left-box.width/2)/fit/2880*(1/old-1/scale);
  cy+=(py-box.top-box.height/2)/fit/1716*(1/old-1/scale);
 }
 resize();
}
function translate(l){
 locale=Object.hasOwn(locales,l)?l:'en';language.value=locale;document.documentElement.lang=locale;
 document.querySelectorAll('[data-word]').forEach(el=>el.textContent=get(el.dataset.word));
 $('a').href=$('next').href='./boardmani/atlas.html?lang='+locale;
 document.querySelector('[data-home]').href='/cv'+(['de','el','zh'].includes(locale)?'-'+locale:'')+'#fossils';
 language.setAttribute('aria-label',get('lang'));
 sheet.setAttribute('aria-label','Habelia optata · '+get('hOpen'));
 document.querySelectorAll('[data-step]').forEach(b=>b.setAttribute('aria-label',get(b.dataset.step==='1'?'plus':'minus')));
 $('context').textContent=get('view'+region);
 document.title=($('specimen').hidden?get('gallery'):'Habelia optata')+' · LiveOrca';
 resize();
}
function route(focus=false){
 const showArt=location.hash==='#habelia';
 $('chooser').hidden=showArt;$('specimen').hidden=!showArt;
 translate(new URL(location.href).searchParams.get('lang')||navigator.language.split('-')[0]);
 if(showArt)show(0);
 if(focus){
  (showArt?$('specimen').querySelector('h1'):$('h')).focus({preventScroll:true});
  if(showArt)window.scrollTo(0,0);else $('h').scrollIntoView({block:'nearest'});
 }
}
for(const [code,label] of Object.entries(locales))language.add(new Option(label,code));
language.onchange=()=>{
 const url=new URL(location.href);url.searchParams.set('lang',language.value);
 history.replaceState(history.state,'',url);translate(language.value);
};
buttons.forEach((b,i)=>b.onclick=()=>show(i));
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>change(1.5**Number(b.dataset.step)));
sheet.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 sheet.setPointerCapture(e.pointerId);
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy,moved:false};
};
sheet.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)<4&&!drag.moved)return;
 drag.moved=true;if(scale===1)return;
 pinned=false;sheet.classList.add('drag');
 const fit=Math.min(sheet.clientWidth/2880,sheet.clientHeight/1716);
 cx=drag.cx-dx/(2880*fit*scale);cy=drag.cy-dy/(1716*fit*scale);resize();
};
sheet.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 if(!drag.moved)change(scale>=8?1/8:1.75,e.clientX,e.clientY);
 drag=null;sheet.classList.remove('drag');
};
sheet.onpointercancel=sheet.onlostpointercapture=()=>{drag=null;sheet.classList.remove('drag')};
sheet.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey||scale===1&&e.deltaY>0)return;
 e.preventDefault();change(Math.exp(-clamp(e.deltaY,-120,120)*.002),e.clientX,e.clientY);
},{passive:false});
sheet.onkeydown=e=>{
 const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
 if(dir){e.preventDefault();pinned=false;cx+=dir[0]*.16/scale;cy+=dir[1]*.16/scale;resize()}
 if(['+','=','Enter','-','0','Escape'].includes(e.key)){
  e.preventDefault();if(['0','Escape'].includes(e.key))show(0);else change(e.key==='-'?1/1.5:1.5);
 }
};
addEventListener('hashchange',()=>route(true));
new ResizeObserver(resize).observe(sheet);
route();
