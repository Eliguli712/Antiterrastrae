import {polytonicGreek} from './greek-polytonic.mjs';
import {projectPoint} from './paleomap-renderer.mjs';
import {curatedDeepCollections} from './paleomap-deep-fossil-examples.mjs';

const limit=250;
const api='https://paleobiodb.org/data1.2/colls/';
const translations={
 en:['PBDB fossil collections','Open PBDB Navigator','View PBDB query','Loading collections…','Collections will update after playback pauses.',
  'PBDB collection service unavailable. Move to another age and return to retry.','No returned collections overlap this age.',
  'Collections overlap the selected age.','Returned / total in the five-million-year query window','Plotted',
  'PBDB paleocoordinates are used as published. Plate reconstruction inputs can differ from the map.',
  'This tectonic reconstruction uses a different reference frame. Collection details remain available here and modern coordinates can be viewed in modern mode.',
  'Choose a collection','Age','Formation','Source','Open PBDB collection','Modern discovery coordinates'],
 zh:['PBDB 化石采集地','打开 PBDB 导航','查看 PBDB 查询','正在载入采集地…','播放暂停后更新化石采集地。',
  '暂时无法连接 PBDB。切换年代后可返回重试。','返回的采集地中，暂无记录的年代覆盖所选时点。',
  '处采集地的年代覆盖所选时点。','五百万年查询窗口内返回数／总数','已绘点',
  '古坐标沿用 PBDB 发布值，板块重建输入可能与底图不同。',
  '这段构造重建使用另一套坐标框架。此处仍可查看采集记录，切换到现代视图可查看现代出土地坐标。',
  '选择采集地','年代','地层组','来源','打开 PBDB 采集记录','现代出土地坐标'],
 de:['PBDB-Fossilfundstellen','PBDB-Navigator öffnen','PBDB-Abfrage ansehen','Fundstellen werden geladen…','Die Fundstellen werden nach dem Anhalten aktualisiert.',
  'PBDB ist zurzeit nicht erreichbar. Wechseln Sie das Alter und kehren Sie zurück.','Keine der zurückgegebenen Fundstellen deckt dieses Alter ab.',
  'Fundstellen decken das gewählte Alter ab.','Ergebnisse / Gesamtzahl im Fünf-Millionen-Jahre-Fenster','Kartiert',
  'PBDB-Paläokoordinaten werden wie veröffentlicht angezeigt. Die Plattenrekonstruktion kann von der Karte abweichen.',
  'Dieses tektonische Modell verwendet einen anderen Bezugsrahmen. Fundstellendetails bleiben verfügbar. Heutige Fundkoordinaten erscheinen in der modernen Ansicht.',
  'Fundstelle auswählen','Alter','Formation','Quelle','PBDB-Fundstelle öffnen','Moderne Fundkoordinaten'],
 el:['Απολιθωματοφόρες θέσεις PBDB','Άνοιγμα PBDB Navigator','Προβολή ερωτήματος PBDB','Φόρτωση θέσεων…','Οι θέσεις ανανεώνονται όταν σταματήσει η αναπαραγωγή.',
  'Το PBDB δεν είναι διαθέσιμο. Αλλάξτε ηλικία και επιστρέψτε για νέα προσπάθεια.','Καμία θέση του ερωτήματος δεν καλύπτει αυτήν την ηλικία.',
  'θέσεις καλύπτουν την επιλεγμένη ηλικία.','Αποτελέσματα / σύνολο στο παράθυρο πέντε εκατομμυρίων ετών','Στον χάρτη',
  'Χρησιμοποιούνται οι δημοσιευμένες παλαιοσυντεταγμένες του PBDB. Η τεκτονική ανακατασκευή μπορεί να διαφέρει από τον χάρτη.',
  'Το τεκτονικό μοντέλο χρησιμοποιεί διαφορετικό σύστημα αναφοράς. Τα στοιχεία παραμένουν εδώ και οι σύγχρονες συντεταγμένες εμφανίζονται στη σύγχρονη προβολή.',
  'Επιλογή θέσης','Ηλικία','Σχηματισμός','Πηγή','Άνοιγμα εγγραφής PBDB','Σύγχρονες συντεταγμένες θέσης'],
};

const exampleNames={
 en:'Selected Ediacaran and early Cambrian records',
 zh:'埃迪卡拉纪与早寒武纪代表性记录',
 de:'Ausgewählte Funde aus dem Ediacarium und frühen Kambrium',
 el:'Ἐπιλεγμένες θέσεις τοῦ Ἠδιακαρίου καὶ τοῦ πρώιμου Καμβρίου',
};
const polytonicCopy=translations.el.map(polytonicGreek);
const textElement=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const link=(title,href)=>Object.assign(textElement('a',title),{href,target:'_blank',rel:'noopener'});

export function deepCollectionQuery(age){
 const younger=Math.floor(age/5)*5;
 return api+'list.json?'+new URLSearchParams({
  min_ma:String(younger),max_ma:String(younger+5),show:'loc,strat,paleoloc,ref',
  limit:String(limit),rowcount:'',vocab:'pbdb',pgm:'scotese',order:'formation',
 });
}

export function createDeepFossils(host,{requestDraw,language='en'}){
 const container=textElement('details');
 container.open=true;
 const heading=textElement('summary'), status=textElement('p'), frame=textElement('p');
 const list=textElement('select'), listLabel=textElement('label'), listTitle=textElement('span');
 const recordDetail=textElement('div'), links=textElement('p'), nav=link('','https://paleobiodb.org/navigator/'), queryLink=link('','');
 host.classList.add('controls-panel');
 for(const node of [status,frame,recordDetail,links])node.className='fine';
 status.setAttribute('role','status');
 listLabel.append(listTitle,list);
 links.append(nav,' · ',queryLink);
 container.append(heading,status,frame,listLabel,recordDetail,links);
 host.replaceChildren(container);
 host.hidden=true;
 const cache=new Map();
 let query,key,activeAge,activeMode,isPlaying,markers=[],shown=[],selectedId,epoch=0,result;
 const words=()=>language==='el'?polytonicCopy:translations[language]??translations.en;
 const readable=row=>row.names?.[language]||row.collection_name||'PBDB '+row.collection_no;
 const supportsMap=()=>activeMode==='modern'||activeAge<=540;
 const position=row=>activeMode==='modern'?[row.lng,row.lat]:row.paleomodel==='scotese'?[row.paleolng,row.paleolat]:[];
 const points=row=>{
  const [lon,lat]=position(row);
  return Number.isFinite(lon)&&Number.isFinite(lat);
 };
 const resultFor=new Intl.NumberFormat('en');

 function renderDetails(row){
  if(!row){recordDetail.replaceChildren();return;}
  const labels=words();
  const age=row.min_ma===row.max_ma?row.max_ma:row.max_ma+'–'+row.min_ma;
  const stage=[row.early_interval,row.late_interval===row.early_interval?null:row.late_interval].filter(Boolean).join(' – ');
  const region=[row.state,row.cc].filter(Boolean).join(', ');
  recordDetail.replaceChildren(textElement('strong',readable(row)),
   textElement('p',[age+' Ma',stage,region].filter(Boolean).join(' · ')));
  if(row.formation)recordDetail.append(textElement('p',labels[14]+' · '+row.formation));
  if(row.primary_reference){
   const source=textElement('p',labels[15]+' · ');
   source.append(row.referenceURL?link(row.primary_reference,row.referenceURL):row.primary_reference);
   recordDetail.append(source);
  }
  recordDetail.append(link(labels[16],api+'single.json?'+new URLSearchParams({
   id:'col:'+row.collection_no,show:'loc,strat,paleoloc,ref',vocab:'pbdb',pgm:'scotese',
  })));
 }

 function render(){
  const labels=words();
  heading.textContent=labels[0];nav.textContent=labels[1];queryLink.textContent=labels[2];
  listTitle.textContent=labels[12];
  queryLink.href=query??'https://paleobiodb.org/navigator/';
  if(!host.hidden){
   const format=language==='en'?resultFor:new Intl.NumberFormat(language);
   const overlaps=row=>row.max_ma>=activeAge&&row.min_ma<=activeAge;
   const examples=isPlaying?[]:curatedDeepCollections.filter(overlaps);
   const featuredIds=new Set(examples.map(row=>String(row.collection_no)));
   const returned=isPlaying?[]:(result?.records??[]).filter(row=>overlaps(row)&&!featuredIds.has(String(row.collection_no)));
   shown=[...examples,...returned];
   const projected=supportsMap()?shown.filter(points).length:0;
   const count=result?.records_found??0;
   const queryCount=(result?.records?.length??0);
   const queryStatus=result?.error?labels[5]:!result?labels[3]:
    labels[8]+' '+format.format(queryCount)+' / '+format.format(count);
   status.textContent=isPlaying?labels[4]:[
    shown.length?format.format(shown.length)+' '+labels[7]:result&&!result.error?labels[6]:'',
    queryStatus,labels[9]+' '+format.format(projected),
   ].filter(Boolean).join(' · ');
   frame.textContent=activeMode==='modern'?labels[17]:supportsMap()?labels[10]:labels[11];
   listLabel.hidden=!shown.length;
   list.replaceChildren(new Option('—',''));
   if(examples.length){
    const group=document.createElement('optgroup');
    group.label=exampleNames[language]??exampleNames.en;
    group.append(...examples.map(row=>new Option(readable(row),row.collection_no)));
    list.append(group);
   }
   list.append(...returned.map(row=>new Option(readable(row),row.collection_no)));
   const previous=shown.find(row=>String(row.collection_no)===selectedId);
   list.value=previous?.collection_no??'';
   renderDetails(previous);
  }
 }

 function refresh(age,playing,mode){
  const nextKey=age<=55?'closed':[age,playing,mode].join('|');
  if(key===nextKey)return;
  key=nextKey;
  host.hidden=age<=55;
  activeAge=age;activeMode=mode;isPlaying=playing;
  const ticket=++epoch;
  if(host.hidden){query=undefined;return;}
  const previous=query;
  query=deepCollectionQuery(age);
  if(query!==previous){selectedId=undefined;result=undefined;}
  if(!playing){
   const cached=cache.get(query);
   if(cached)result=cached;
   if(!result){
    const path=query;
    setTimeout(async()=>{
     if(ticket!==epoch)return;
     try{
      const response=await fetch(path,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=await response.json();
      if(!Array.isArray(data.records))throw Error('Unexpected PBDB response');
      cache.set(path,data);
      if(cache.size>10)cache.delete(cache.keys().next().value);
      if(query===path&&!host.hidden){result=data;render();requestDraw();}
     }catch{
      if(ticket===epoch){result={error:true};render();}
     }
    },160);
   }
  }
  render();
 }

 function paint(ctx,camera,{age,playing,mode}){
  refresh(age,playing,mode);
  markers=[];
  if(host.hidden||playing||!supportsMap())return;
  const cells=new Set();
  ctx.save();
  ctx.fillStyle='#f4bb71';
  ctx.strokeStyle='#402c21';ctx.lineWidth=1;
  for(const row of shown){
   if(!points(row))continue;
   const [lon,lat]=position(row);
   const dot=projectPoint(lon,lat,camera);
   if(!dot.visible||dot.x<-5||dot.x>camera.width+5||dot.y<-5||dot.y>camera.height+5)continue;
   const cell=Math.floor(dot.x/12)+':'+Math.floor(dot.y/12),selected=String(row.collection_no)===selectedId;
   if(cells.has(cell)&&!selected)continue;
   cells.add(cell);
   ctx.beginPath();ctx.arc(dot.x,dot.y,selected?5.5:3.4,0,Math.PI*2);ctx.fill();ctx.stroke();
   markers.push({...dot,row});
  }
  ctx.restore();
 }
 function activate({x,y}){
  let chosen,distance=11;
  for(const marker of markers){
   const next=Math.hypot(x-marker.x,y-marker.y);
   if(next<distance){chosen=marker.row;distance=next;}
  }
  if(!chosen)return false;
  selectedId=String(chosen.collection_no);
  list.value=selectedId;container.open=true;
  renderDetails(chosen);host.scrollIntoView({block:'nearest'});requestDraw();
  return true;
 }
 list.addEventListener('change',()=>{
  selectedId=list.value;
  renderDetails(shown.find(row=>String(row.collection_no)===selectedId));
  requestDraw();
 });
 render();
 return {paint,activate,setLanguage(value){language=value;render();}};
}
