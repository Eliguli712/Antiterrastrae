import forces from './forces.mjs';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const root='/design/giganimravus/',url=new URL(location.href);
let saved;try{saved=localStorage.getItem('liveorca.giganimravus')}catch{}
let lang=(url.searchParams.get('lang')||saved||navigator.language).toLowerCase().startsWith('de')?'de':'en';
const de={
 plates:'Skelett',skull:'Schädel',bite:'Biss',papers:'Publikationen',series:'Fossile Säugetiere',fiction:'Spekulative Anatomie',
 intro:'Eliguli Han erdachte ein riesiges katzenartiges Raubtier, das im Miozän durch das Tiefland Südamerikas streift. Das fiktive Tier misst von der Nase bis zur Schwanzspitze 7,2 Meter. Mehr als die Hälfte davon entfällt auf den Schwanz.',
 read:'Überarbeiteten Artikel lesen',body:'Skelettrekonstruktion',walk:'Schritt',reach:'Vorgreifen',leap:'Sprung',
 fur:'Fell',plain:'Einfarbig',mode1:'Exemplare',mode2:'Fehlende Knochen',mode3:'Skelett',silhouette:'Silhouette',original:'Original',revised:'Überarbeitet',
 originalOnly:'Nur Original',full:'Volle Auflösung',compare:'Skelette vergleichen',
 appendix:'Abbildung 3 zeigt die ursprünglichen Haltungen. Auf den Seiten 13 und 14 sind die überarbeiteten Skelette im Schritt und beim Vorgreifen im gleichen Maßstab dargestellt.',
 cranium:'Schädelanatomie',skullTitle:'Knochen für Knochen',skullNote:'Wähle eine Farbe am Schädel oder einen Namen in der Legende. Durchgezogene Linien zeigen die Nähte der Originalzeichnung. Gestrichelte Linien markieren ergänzte Nähte.',
 clear:'Alle Knochen zeigen',flat:'Zusammengesetzt',exploded:'Einzelteile',zoom:'Vergrößern',
 mechanics:'Wachstum und Kiefermechanik',jawTitle:'Bei welchem Winkel ist der Biss am stärksten?',jawText:'Im Modell erreicht die Beißkraft am Eckzahn bei 32° rund 2,57 kN. Vergleiche mit dem Regler die Kräfte an Eckzahn und Reißzahn bei verschiedenen Öffnungswinkeln.',
 gape:'Kieferöffnung',canine:'Eckzahn',molar:'Reißzahn',model:'Geschätzte Kraft beider Seiten zusammen in Kilonewton, berechnet am fiktiven Schädel.',
 gapeView:'Öffnungswinkel',dentition:'Gebiss',growth:'Wachstum',library:'Lesesaal',paperTitle:'Artikel und ergänzende Daten',
 sources:'Die Art, die Exemplare und ihre Fundgeschichte sind fiktiv. Der Artikel unterscheidet die Vorgaben des Autors von anatomischen Annahmen, Berechnungen und Vergleichen mit der Fachliteratur. Abschnitt 9 behandelt Widersprüche zum Fossilbericht.',
 credit:'Konzept und Originalzeichnungen von Eliguli Han. Claude unterstützte die Zusammenstellung, Abbildungen, Übersetzung und quantitativen Prüfungen.',back:'← Zurück zu LiveOrca'
};
const english=Object.fromEntries(all('[data-t]').map(n=>[n.dataset.t,n.textContent])),t=k=>(lang==='de'?de:english)[k],tr=(en,german)=>lang==='de'?german:en;
const state={pose:'walk',renderings:'mode1',edition:'revised',coat:'fur',bones:'flat',studies:'fig_gape'};
let selection=null,loadTicket=0;
const file=(name)=>root+name,body=$('#skeleton'),chart=$('#chart'),anatomy=$('#anatomy'),legend=$('#legend');
function plates(){
 const {pose,renderings,studies,edition}=state;
 const hasRevision=renderings==='silhouette'||(pose!=='leap'&&renderings!=='mode2');
 const revised=hasRevision&&edition==='revised';
 const fur=revised&&renderings==='silhouette'&&state.coat==='fur';
 $('#coat').hidden=!(revised&&renderings==='silhouette');
 $('#coat').setAttribute('aria-label',tr('Coat texture','Fellstruktur'));
 $('#edition').hidden=!hasRevision;
 $('.originalOnly').hidden=hasRevision;
 const comparison=$('#compareFile');
 comparison.hidden=pose==='leap';
 if(comparison.hidden)comparison.removeAttribute('href');
 else comparison.href=file('revision/'+pose+'-comparison-'+lang+'.png');
 const base=pose+'-'+(fur?'fur':renderings)+'-'+lang,chartName=studies+(studies==='skull'?'-':'_')+lang;
 const notes={
  mode1:tr('Red marks the fictional holotype NMHJ1143. Pink and blue mark material from four other individuals. White fills in the missing bones.','Rot kennzeichnet den fiktiven Holotypus NMHJ1143, Rosa und Blau das Material vier weiterer Individuen. Weiß ergänzt die fehlenden Knochen.'),
  mode2:tr('White marks elements described as preserved in the story. Pink fills the gaps. Follow the fine lines to the individual bones.','Weiß zeigt die in der Geschichte erhaltenen Elemente, Rosa die Ergänzungen. Die Linien führen zu den einzelnen Knochen.'),
  mode3:tr('The complete skeleton sits inside the body outline. Compare the change in posture at the shoulder and hip between poses.','Das vollständige Skelett liegt im Körperumriss. Vergleiche die Stellung von Schulter und Hüfte in den drei Haltungen.'),
  silhouette:tr('The silhouette makes the long tail and the flexion of the limbs easier to compare. Each plate includes a one-metre scale.','Die Silhouette betont den langen Schwanz und die Beugung der Gliedmaßen. Jede Tafel enthält einen Metermaßstab.')
 };
 const captions={
  fig_gape:tr('Four jaw angles and the muscle and force curves.','Vier Öffnungswinkel und die Muskel- und Kraftkurven.'),
  fig_partition:tr('Tooth positions and regions of the mandible.','Zahnpositionen und Regionen des Unterkiefers.'),
  skull:tr('Five proposed growth stages at the same scale.','Fünf angenommene Wachstumsstadien im gleichen Maßstab.')
 };
 if(revised){
  if(renderings==='mode1')notes.mode1=tr('Red marks the holotype, pink the skull roof and blue the other referred material. Darker colours indicate the far side.','Rot zeigt den Holotypus, Rosa das Schädeldach und Blau das übrige zugeordnete Material. Dunklere Farben kennzeichnen die abgewandte Seite.');
  if(renderings==='mode3')notes.mode3=tr('Both knees bend towards the head. Gold circles mark the reconstructed calcaneal tubers at the heels.','Beide Knie weisen nach vorn zum Kopf. Goldene Kreise markieren die rekonstruierten Fersenhöcker.');
  if(fur)notes.silhouette=tr('Fine black hairs follow the back, legs and tail. Choose Solid to see the smooth outline.','Feine schwarze Haare folgen Rücken, Beinen und Schwanz. Einfarbig zeigt die glatte Kontur.');
  if(pose!=='leap')notes[renderings]+=tr(' The walking and reaching poses use the same 7.2 m adult model.',' Schritt und Vorgreifen beruhen auf demselben 7,2 m langen Modell eines erwachsenen Tieres.');
 }else if(pose==='reach')notes[renderings]+=tr(' The original drawing in Figure 3B follows a 5.1 m body axis. The revised plates use the same 7.2 m adult in both poses.',' Die Körperachse der Originalzeichnung in Abb. 3B misst 5,1 m. Die neuen Tafeln zeigen in beiden Haltungen dasselbe 7,2 m lange Tier.');
 const version=t(revised?'revised':'original');
 body.src=file((revised?'revision/':'screen/')+base+'.webp');
 body.alt=[t(pose),t(renderings),version].join(' · ')+'. '+notes[renderings];
 $('#bodyNote').textContent=notes[renderings];$('#bodyFile').href=file((revised?'revision/':'')+base+'.png');
 chart.src=file('screen/'+chartName+'.webp');chart.alt=captions[studies];$('#chartCaption').textContent=chart.alt;$('#studyFile').href=file(chartName+'.png');
 $('#mainArt').setAttribute('aria-label',t('zoom')+' · '+body.alt);$('#chartArt').setAttribute('aria-label',t('zoom')+' · '+chart.alt);
}
function values(){
 const i=$('#gape').valueAsNumber,format=new Intl.NumberFormat(lang,{minimumFractionDigits:2,maximumFractionDigits:2});
 $('#angle').value=i+'°';['canine','molar'].forEach((id,k)=>$('#'+id).value=format.format(forces[i][k]/1000)+' kN');
}
$('#gape').oninput=values;
const vectors=new Map();
function getVector(type,language){
 const src=file('skull-'+type+'-'+language+'.svg');
 if(!vectors.has(src))vectors.set(src,fetch(src).then(async r=>{
  if(!r.ok)throw Error(r.status);
  const doc=new DOMParser().parseFromString(await r.text(),'image/svg+xml');
  if(doc.documentElement.localName!=='svg'||doc.querySelector('parsererror'))throw Error('Invalid SVG');
  return doc.documentElement;
 }).catch(e=>{vectors.delete(src);throw e}));
 return vectors.get(src);
}
function highlight(id){
 selection=id;
 for(const p of anatomy.querySelectorAll('[data-part]'))p.style.opacity=(!id||p.dataset.part===id)?'1':'.14';
 for(const item of legend.children)item.setAttribute('aria-pressed',String(item.dataset.part===id));
 const chosen=[...legend.children].find(n=>n.dataset.part===id);
 $('#selection').value=chosen?chosen.textContent:tr('All bones','Alle Knochen')+' · NMHJ1143';
 $('#clear').disabled=!id;
}
$('#clear').onclick=()=>highlight(null);
async function skull(){
 const ticket=++loadTicket,mode=state.bones,src=file('skull-'+mode+'-'+lang+'.svg');
 $('#vectorFile').href=src;
 try{
  const [flat,model]=await Promise.all([getVector('flat',lang),getVector(mode,lang)]);
  if(ticket!==loadTicket)return;
  const fills=[...flat.querySelectorAll('rect')].slice(1).map(x=>x.getAttribute('fill')),names=[...flat.querySelectorAll('text')].map(x=>x.textContent);
  const view=document.createElementNS('http://www.w3.org/2000/svg','svg');
  view.setAttribute('viewBox',mode==='flat'?'0 0 1890 1500':model.getAttribute('viewBox'));
  view.setAttribute('aria-label',t(mode)+' · NMHJ1143');view.setAttribute('role','img');
  // Rebuild only the plate's path geometry. Text, legend and controls are HTML.
  const used=new Set();
  for(const source of model.querySelectorAll('path')){
   const node=document.createElementNS(view.namespaceURI,'path');
   for(const attr of ['d','fill','fill-rule','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray']){
    const value=source.getAttribute(attr);if(value&&!value.includes('url('))node.setAttribute(attr,value);
   }
   const id=node.getAttribute('fill');
   if(fills.includes(id)){
    const label=document.createElementNS(view.namespaceURI,'title');label.textContent=names[fills.indexOf(id)];node.append(label);
    used.add(id);node.dataset.part=id;node.onclick=()=>highlight(selection===id?null:id);
   }
   view.append(node);
  }
  const key=document.createDocumentFragment();
  fills.forEach((id,i)=>{
   if(!used.has(id))return;
   const item=document.createElement('button'),color=document.createElement('i');
   color.style.background=id;item.dataset.part=id;item.append(color,names[i]);key.append(item);
   item.onclick=()=>highlight(selection===id?null:id);
  });
  anatomy.replaceChildren(view);legend.replaceChildren(key);highlight(used.has(selection)?selection:null);
 }catch{
  if(ticket!==loadTicket)return;
  const fallback=new Image();fallback.src=src;fallback.alt=t('skullTitle');anatomy.replaceChildren(fallback);legend.replaceChildren();highlight(null);
 }
}
for(const key of Object.keys(state)){
 const group=$('#'+key);
 for(const item of group.children)item.onclick=()=>{
  state[key]=item.dataset.val;
  for(const el of group.children)el.setAttribute('aria-pressed',String(item===el));
  if(key==='bones')skull();else plates();
 };
}
function language(){
 document.documentElement.lang=lang;
 const title=tr('Giganimravus kashirhnse · Fictional Miocene feliform','Giganimravus kashirhnse · Fiktives Raubtier des Miozäns');
 document.title=title+' | LiveOrca';
 for(const el of all('[data-t]'))el.textContent=t(el.dataset.t);
 for(const link of all('.back'))link.href=tr('/#giganimravus','/cv-de#giganimravus');
 for(const link of all('#language a')){
  if(link.lang===lang)link.setAttribute('aria-current','true');else link.removeAttribute('aria-current');
 }
 $('#read').href=file('Giganimravus_kashirhnse_'+lang.toUpperCase()+'_revised.pdf');
 for(const [selector,en,german] of [['#edition','Plate version','Fassung der Tafel'],['#renderings','Plate type','Tafeltyp'],['#less','Zoom out','Verkleinern'],['#more','Zoom in','Vergrößern'],['#close','Close','Schließen'],['#download','Download','Herunterladen'],['#reset','Fit to window','An Fenster anpassen']])$(selector).setAttribute('aria-label',tr(en,german));
 plates();values();skull();
}
for(const link of all('#language a'))link.onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.button||e.shiftKey)return;
 e.preventDefault();lang=link.lang;const next=new URL(location.href);next.searchParams.set('lang',lang);
 history.replaceState(null,'',next);try{localStorage.setItem('liveorca.giganimravus',lang)}catch{}language();
};
if(url.searchParams.get('view')==='silhouette'){
 for(const [id,k] of [['pose','pose'],['renderings','view'],['coat','coat']]){
  const item=[...$('#'+id).children].find(b=>b.dataset.val===url.searchParams.get(k));
  if(item)item.click();
 }
}
language();
const dialog=$('#viewer'),large=$('#large'),scroll=$('.scroller');
let factor=1,drag=null,serial=0;
function zoom(to,x=scroll.clientWidth/2,y=scroll.clientHeight/2){
 const old=large.getBoundingClientRect(),box=scroll.getBoundingClientRect();
 const u=(x+box.left-old.left)/(old.width||1),v=(y+box.top-old.top)/(old.height||1);
 factor=Math.max(1,Math.min(10,to));
 const ratio=Math.min((scroll.clientWidth-12)/large.naturalWidth,(scroll.clientHeight-12)/large.naturalHeight);
 if(!Number.isFinite(ratio))return;
 large.style.width=Math.round(large.naturalWidth*ratio*factor)+'px';
 large.style.height=Math.round(large.naturalHeight*ratio*factor)+'px';
 $('#less').disabled=factor<=1;$('#more').disabled=factor>=10;$('#reset').textContent=Math.round(factor*100)+'%';
 scroll.scrollLeft=u*large.clientWidth-x;scroll.scrollTop=v*large.clientHeight-y;
}
for(const el of all('[data-open]'))el.onclick=async e=>{
 if(el.tagName==='A'&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button))return;
 e.preventDefault();
 const id=el.dataset.open,token=++serial,src=$('#'+id+'File').href;
 const label=id==='body'?body.alt.split('. ')[0]:id==='compare'?t(state.pose)+' · '+t('compare'):id==='study'?t('mechanics'):t('skullTitle');
 $('#viewerTitle').textContent=label;$('#download').href=src;
 large.alt=id==='compare'?label+tr('. Original above, revised below at the same scale.','. Oben das Original, unten die überarbeitete Fassung im gleichen Maßstab.'):label;large.style.visibility='hidden';large.src=src;
 dialog.showModal();
 try{await large.decode()}catch{
  if(token!==serial)return;
  if(id==='body'||id==='study'){large.src=(id==='body'?body:chart).src;await large.decode().catch(()=>{})}
 }
 if(token!==serial)return;
 zoom(1);large.style.visibility='visible';
};
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>{serial++;large.removeAttribute('src');drag=null};
$('#more').onclick=()=>zoom(factor*1.5);$('#less').onclick=()=>zoom(factor/1.5);$('#reset').onclick=()=>zoom(1);
scroll.onwheel=e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();const r=scroll.getBoundingClientRect();zoom(factor*Math.exp(-e.deltaY*.002),e.clientX-r.left,e.clientY-r.top)};
scroll.onpointerdown=e=>{if(e.pointerType==='touch'||e.button)return;scroll.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,scroll.scrollLeft,scroll.scrollTop]};
scroll.onpointermove=e=>{if(!drag)return;scroll.scrollLeft=drag[2]+drag[0]-e.clientX;scroll.scrollTop=drag[3]+drag[1]-e.clientY};
scroll.onlostpointercapture=scroll.onpointercancel=scroll.onpointerup=()=>{drag=null};
scroll.ondblclick=e=>{const box=scroll.getBoundingClientRect();zoom(factor===1?2.5:1,e.clientX-box.left,e.clientY-box.top)};
dialog.onkeydown=e=>{if(['+','=','-','0'].includes(e.key)){e.preventDefault();zoom(e.key==='0'?1:factor*(e.key==='-'?1/1.5:1.5))}};
new ResizeObserver(()=>{if(dialog.open)zoom(factor)}).observe(scroll);
