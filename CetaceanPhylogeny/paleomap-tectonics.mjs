import {projectPoint,wrapLongitude} from './paleomap-renderer.mjs';

const dataRoot=new URL('./data/paleomap/tectonics/',import.meta.url);
const modelSource='https://doi.org/10.1029/2018TC005462';
const serviceSource='https://gwsdoc.gplates.org/topology/';
const dataLicense='https://www.earthbyte.org/gplates-2-3-software-and-data-sets/';
const colors={ridge:'#79e9c6',subduction:'#f9a575',transform:'#e9b6fa',rift:'#f6db85',other:'#a0b8d5'};
const plateNames={
 101:['North America','北美'],102:['Greenland','格陵兰'],201:['South America','南美'],
 224:['Caribbean','加勒比'],301:['Eurasia','欧亚'],501:['India','印度'],503:['Arabia','阿拉伯'],
 511:['Capricorn','摩羯'],608:['Philippine Sea','菲律宾海'],701:['Africa','非洲'],709:['Somalia','索马里'],
 801:['Australia','澳大利亚'],802:['Antarctica','南极洲'],804:['West Antarctica','西南极洲'],
 815:['South Sandwich','南桑威奇'],818:['Scotia','斯科舍'],901:['Pacific','太平洋'],902:['Farallon','法拉隆'],
 903:['Juan de Fuca','胡安·德富卡'],904:['Aluk','阿卢克'],909:['Cocos','科科斯'],
 911:['Nazca','纳斯卡'],918:['Kula','库拉']
};
const oceanic=new Set([224,511,608,815,818,901,902,903,904,909,911,918]);
const copy={
 en:{title:'Plate tectonics',boundaries:'Plate boundaries',labels:'Named plates',category:'Plate label filter',events:'Tectonic events and whale evolution',
  all:'All named plates',continental:'Mainly continental plates',oceanic:'Mainly oceanic plates',
  ridge:'Mid-ocean ridge',subduction:'Subduction',transform:'Transform',rift:'Continental margin and rift features',
  other:'Other or unclassified',status:'Source snapshot',loading:'Loading plate snapshot…',error:'Plate snapshot unavailable.',
  description:'Müller et al. (2019) via GPlates. Boundaries use the closest 5 Ma source snapshot. Terrain and plates use independent reconstruction models.',
  licenses:'EarthByte attribution',studies:'Sources',now:'Overlaps map age',marker:'Regional context markers show approximate locations. These selected studies illustrate environmental pathways alongside the fossil record.',
  mechanism:'Ridges form at spreading boundaries where rising mantle can melt by decompression. Collision, crustal thickening and regional uplift have distinct mechanisms.'},
 zh:{title:'板块构造',boundaries:'显示板块边界',labels:'显示板块名称',category:'板块名称筛选',events:'构造事件与鲸类演化',
  all:'全部已标注板块',continental:'以大陆地壳为主的板块',oceanic:'以海洋地壳为主的板块',
  ridge:'洋中脊',subduction:'俯冲带',transform:'转换边界',rift:'大陆边缘与裂谷构造',
  other:'其他或未分类',status:'源切片年代',loading:'正在载入板块切片…',error:'板块切片无法载入。',
  description:'Müller 等（2019），由 GPlates 提供。板块边界显示最接近当前时间的 5 Ma 源切片。地形和板块采用不同的重建模型。',
  licenses:'EarthByte 数据署名',studies:'文献来源',now:'与地图年代重叠',marker:'构造事件标记仅指示研究区域的大致位置。文献所述环境路径可与化石记录对照。',
  mechanism:'洋中脊位于板块扩张区，上升的地幔可发生减压熔融。板块碰撞、地壳增厚及区域抬升对应不同的构造机制。'},
 de:{title:'Plattentektonik',boundaries:'Plattengrenzen',labels:'Plattennamen',category:'Plattennamen filtern',events:'Tektonische Ereignisse und Walevolution',
  all:'Alle benannten Platten',continental:'Überwiegend kontinentale Platten',oceanic:'Überwiegend ozeanische Platten',
  ridge:'Mittelozeanischer Rücken',subduction:'Subduktion',transform:'Transformgrenze',rift:'Kontinentalrand und Rift',
  other:'Andere oder unklassifiziert',status:'Quellzeitschnitt',loading:'Plattenrekonstruktion wird geladen…',error:'Quellzeitschnitt nicht verfügbar.',
  description:'Müller et al. (2019) über GPlates. Angezeigt wird der nächstgelegene 5-Ma-Quellzeitschnitt. Relief und Platten stammen aus getrennten Modellen.',
  licenses:'EarthByte-Lizenz und Quellenangabe',studies:'Quellen',now:'Überlappt mit dem Kartenalter',
  marker:'Die Markierungen geben ungefähre Untersuchungsregionen an. Die Studien zeigen Umweltzusammenhänge neben dem Fossilbefund.',
  mechanism:'Mittelozeanische Rücken entstehen an Spreizungszonen, wo aufsteigender Mantel durch Druckentlastung schmelzen kann. Kollision und Krustenverdickung gehören zu anderen Hebungsprozessen.'},
 el:{title:'Τεκτονικές πλάκες',boundaries:'Όρια πλακών',labels:'Ονομασίες πλακών',category:'Φίλτρο ονομασιών πλακών',events:'Τεκτονικά γεγονότα και εξέλιξη κητωδών',
  all:'Όλες οι επισημασμένες πλάκες',continental:'Κυρίως ηπειρωτικές πλάκες',oceanic:'Κυρίως ωκεάνιες πλάκες',
  ridge:'Μεσοωκεάνια ράχη',subduction:'Καταβύθιση',transform:'Όριο μετασχηματισμού',rift:'Ηπειρωτικά περιθώρια και ρήγματα',
  other:'Άλλο ή αταξινόμητο',status:'Χρονοτομή πηγής',loading:'Φόρτωση τεκτονικής ανακατασκευής…',error:'Η χρονοτομή δεν είναι διαθέσιμη.',
  description:'Müller κ.ά. (2019), μέσω GPlates. Προβάλλεται η πλησιέστερη χρονοτομή των 5 Ma. Το ανάγλυφο και οι πλάκες προέρχονται από ανεξάρτητα μοντέλα.',
  licenses:'Αναφορά δεδομένων EarthByte',studies:'Πηγές',now:'Επικαλύπτει την ηλικία του χάρτη',
  marker:'Οι δείκτες δείχνουν κατά προσέγγιση τις περιοχές έρευνας. Οι μελέτες δίνουν περιβαλλοντικό πλαίσιο στα απολιθώματα.',
  mechanism:'Οι μεσοωκεάνιες ράχες σχηματίζονται σε όρια εξάπλωσης, όπου η άνοδος του μανδύα μπορεί να προκαλέσει τήξη λόγω αποσυμπίεσης. Η σύγκρουση και η πάχυνση του φλοιού είναι διαφορετικές διεργασίες ανύψωσης.'}
};
const events=[
 {title:['India–Asia collision and the northern Indian margin','印度—亚洲碰撞与印度北缘','Indien–Asien-Kollision','Σύγκρουση Ινδίας–Ασίας'],
  older:60,younger:50,point:[65,15],date:'55 ± 5 Ma',
  description:['One plate-motion reconstruction dates initial collision to 55 ± 5 Ma. Early whale fossils from the Indian subcontinent provide a nearby record of the land-to-water transition, without resolving a tectonic cause.',
   '一项板块运动研究把初始碰撞估为 55 ± 5 Ma。印度次大陆的早期鲸类化石记录了邻近地区由陆栖走向水栖的过渡。构造事件为化石提供地理背景，因果联系仍待验证。'],
  sources:[['Paleogene India–Eurasia collision','https://doi.org/10.1038/s41467-023-42920-0'],['Terrestrial cetacean skeletons','https://doi.org/10.1038/35095005']]},
 {title:['Drake Passage and Scotia Sea spreading','德雷克海峡与斯科舍海扩张','Drake-Passage und Scotia-Meer','Πέρασμα Ντρέικ και Θάλασσα Σκότια'],
  older:45,younger:32,point:[-55,-63],date:'45–32 Ma',
  description:['Plate reconstructions and ocean geochemistry place stages of gateway opening in the Eocene. A deep, modern-style current developed through multiple changes. The sequence provides circulation context for early Southern Hemisphere mysticetes.',
   '板块重建和海洋地球化学将海峡早期开放阶段置于始新世。深水贯通与现代式环流经历了多个阶段。这一过程为南半球早期须鲸类提供海洋环流背景。'],
  sources:[['Drake Passage timing','https://doi.org/10.1126/science.1120044'],['Scotia Sea plate reconstruction','https://doi.org/10.1029/2005GC001224']]},
 {title:['Tasman Gateway deepening','塔斯曼海峡深水贯通','Vertiefung der Tasman-Passage','Εμβάθυνση του Περάσματος Τασμανίας'],
  older:35,younger:30,point:[151,-60],date:'~32 Ma',
  description:['Seafloor-spreading constraints place unrestricted deep flow across this gateway near 32 Ma. Southern Ocean connections are relevant when comparing the age and distribution of early baleen whale fossils.',
   '海底扩张证据将这一海峡不受阻碍的深层贯通估为约 32 Ma。南大洋的相互连通可用于对照早期须鲸化石的年代和分布。'],
  sources:[['Circum-Antarctic seaways','https://doi.org/10.1016/S0031-0182(03)00392-4']]},
 {title:['Himalaya–Tibet topography and monsoon winds','喜马拉雅—青藏地形与季风','Himalaya–Tibet und Monsunwinde','Ιμαλάια–Θιβέτ και μουσώνες'],
  older:23,younger:10,point:[79,25],date:'23–10 Ma',
  description:['Neogene evidence separates early Miocene rainfall changes from later changes in monsoon winds and Arabian Sea productivity. Upwelling changes are ecological context for marine feeding habitats.',
   '新近纪记录区分了中新世早期降雨变化与稍晚的季风和阿拉伯海生产力变化。上升流的变化为研究海洋觅食生境提供背景。'],
  sources:[['Neogene South Asian monsoon','https://doi.org/10.1038/s41561-022-00919-0']]},
 {title:['Central Andean uplift and volcanic ocean fertilization','中安第斯山抬升与火山物质入海','Andenhebung und vulkanische Düngung','Ανύψωση Άνδεων και ηφαιστειακή λίπανση'],
  older:10,younger:6,point:[-70,-18],date:'~10–6 Ma',
  description:['Altiplano paleosurfaces constrain a late Miocene uplift phase. A separate study models an ash-driven nutrient pathway and proposes a connection with changing marine productivity and faunas. A single uplift date cannot account for that turnover.',
   '高原古地表记录约束了晚中新世的一次抬升。另项研究模拟火山灰向海洋输送养分，并提出其可能与生产力变化及海洋动物群更替有关。此处分别展示抬升证据和火山施肥假说。'],
  sources:[['Altiplano paleosurfaces','https://doi.org/10.1016/j.epsl.2008.04.008'],['Andean volcanic fertilization','https://doi.org/10.1038/s43247-026-03457-4']]},
 {title:['Panama gateway restriction and surface circulation','巴拿马海道收缩与表层环流','Verengung der Panama-Passage','Περιορισμός του Περάσματος Παναμά'],
  older:5,younger:2.5,point:[-80,9],date:'Isthmus ~2.8 Ma',
  description:['One synthesis places final land connection near 2.8 Ma following gradual restriction. Changes to ocean exchange and coastal productivity can be compared with cetacean ecological shifts, with fossil sampling and chronology treated separately.',
   '一项综合研究提出，海道逐步收缩后，陆地约在 2.8 Ma 最终连通。洋盆间交换与沿岸生产力的变化可与鲸类生态演变对照，同时需独立审视化石采样与年代。'],
  sources:[['Isthmus of Panama','https://doi.org/10.1126/sciadv.1600883'],['Independent evolution of whale gigantism','https://doi.org/10.1098/rspb.2017.0546']]}
];
const cache=new Map();
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const link=(label,href)=>Object.assign(element('a',label),{href,target:'_blank',rel:'noopener'});
export const tectonicAnchorAge=age=>Math.max(0,Math.min(55,Math.round(age/5)*5));

async function load(age) {
 if(!cache.has(age)){
  cache.set(age,fetch(new URL(age+'.json',dataRoot)).then(response=>{
   if(!response.ok)throw Error('GPlates snapshot: '+response.status);
   return response.json();
  }).then(snapshot=>{
   if(snapshot.age!==age||!snapshot.boundaries||!Array.isArray(snapshot.labels))throw Error('Invalid GPlates snapshot');
   return snapshot;
  }).catch(error=>{cache.delete(age);throw error;}));
 }
 return cache.get(age);
}

function check(container){
 const label=element('label',''), input=element('input',''), content=element('span','');
 label.className='check';
 input.type='checkbox';
 label.append(input,content);
 container.append(label);
 return {input,content};
}

function traceLines(ctx,camera,lines){
 for(const row of lines){
  let active=false,prior;
  for(const [lon,lat] of row){
   const p=projectPoint(lon,lat,camera);
   const local=wrapLongitude(lon-camera.longitude);
   if(!p.front){active=false;continue;}
   if(!active||camera.projection==='flat'&&Math.abs(local-prior)>180)ctx.moveTo(p.x,p.y);
   else ctx.lineTo(p.x,p.y);
   active=true;prior=local;
  }
 }
}

function plotText(ctx,point,name,color){
 ctx.strokeStyle='#061622';
 ctx.lineWidth=3.3;
 ctx.strokeText(name,point.x,point.y);
 ctx.fillStyle=color;
 ctx.fillText(name,point.x,point.y);
}

function paintNamedPlates(ctx,camera,labels,category,lang){
 const taken=[];
 ctx.font='600 11px system-ui, sans-serif';
 ctx.textAlign='center';ctx.textBaseline='middle';
 for(const [id,lon,lat] of labels){
  if(category==='oceanic'&&!oceanic.has(id)||category==='continental'&&oceanic.has(id))continue;
  const p=projectPoint(lon,lat,camera);
  const name=plateNames[id]?.[lang==='zh'?1:0];
  if(!name||!p.visible)continue;
  const half=ctx.measureText(name).width/2+4;
  if(p.x<half||p.x>camera.width-half||p.y<10||p.y>camera.height-10)continue;
  if(taken.some(item=>Math.abs(p.x-item.x)<half+item.half&&Math.abs(p.y-item.y)<16))continue;
  taken.push({...p,half});
  plotText(ctx,p,name,oceanic.has(id)?'#bde5ff':'#ffedac');
 }
}

function paintLayers(ctx,camera,age,lang,options,topology){
 if(!options.boundary&&!options.names&&!options.context)return;
 ctx.save();
 if(topology?.age===tectonicAnchorAge(age)){
  if(options.boundary){
   for(const [key,color] of Object.entries(colors)){
    ctx.beginPath();
    traceLines(ctx,camera,topology.boundaries[key]);
    ctx.strokeStyle=color;ctx.globalAlpha=key==='other'?.6:.93;ctx.lineWidth=key==='other'?1:1.5;
    ctx.stroke();
   }
   ctx.globalAlpha=1;
  }
  if(options.names)paintNamedPlates(ctx,camera,topology.labels,options.category,lang);
 }
 if(options.context){
  ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='700 11px system-ui, sans-serif';
  for(const event of events){
   if(age>event.older||age<event.younger)continue;
   const p=projectPoint(...event.point,camera);
   if(!p.visible)continue;
   ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle='#ffd879';ctx.fill();
   const label=event.title[{en:0,zh:1,de:2,el:3}[lang]||0];
   if(p.x+7+ctx.measureText(label).width<camera.width)plotText(ctx,{x:p.x+7,y:p.y},label,'#ffdd8a');
  }
 }
 ctx.restore();
}

export function mountTectonics(host,{getState,scheduleDraw}){
 const title=element('h2',''), toggles=element('fieldset','');
 toggles.className='layer-control-group';
 const unavailable=element('p','');unavailable.className='muted fine layer-availability';unavailable.hidden=true;
 unavailable.id='tectonics-availability';toggles.setAttribute('aria-describedby',unavailable.id);
 const boundary=check(toggles),names=check(toggles),context=check(toggles);
 const categoryLabel=element('label',''),categoryText=element('span',''),category=element('select','');
 const categories=new Map(['all','continental','oceanic'].map(value=>{
  const option=element('option','');option.value=value;category.append(option);return [value,option];
 }));
 categoryLabel.append(categoryText,category);toggles.insertBefore(categoryLabel,context.input.parentElement);
 const status=element('p','');status.className='paleomap-tectonic-status';status.setAttribute('role','status');
 const legend=element('ul','');legend.className='paleomap-tectonic-legend';
 const description=element('p',''),mechanism=element('p',''),markerNote=element('p','');
 for(const node of [description,mechanism,markerNote])node.className='fine paleomap-tectonic-note';
 const citations=element('p',''),modelLink=link('Müller et al. (2019)',modelSource),serviceLink=link('GPlates',serviceSource),licenseLink=link('',dataLicense);
 citations.className='fine';
 citations.append(modelLink,' · ',serviceLink,' · ',licenseLink);
 const eventList=element('div','');eventList.className='paleomap-tectonic-events';
 host.classList.add('paleomap-tectonics');
 host.append(title,unavailable,toggles,status,legend,description,citations,mechanism,markerNote,eventList);
 let currentTopology,sourceAge,lastLang,lastActive,lastRequested,failed=false;
 const selected=()=>!toggles.disabled&&(boundary.input.checked||names.input.checked);
 const showContext=()=>!toggles.disabled&&context.input.checked;
 const visibleLayers=()=>({boundary:boundary.input.checked,names:names.input.checked,
  context:showContext(),category:category.value});
 const copyFor=lang=>copy[lang]||copy.en;
 const installEvents=lang=>{
  const t=copyFor(lang),langIndex={en:0,zh:1,de:2,el:3}[lang]||0;
  eventList.replaceChildren(...events.map((event,index)=>{
   const details=element('details','');details.dataset.event=index;
   const summary=element('summary',event.title[langIndex]);
   summary.append(element('small',event.date));
   const about=element('p',event.description[lang==='zh'?1:0]);
   const refs=element('p','');refs.className='fine';refs.append(t.studies+' ');
   for(const [i,[label,url]] of event.sources.entries()){
    if(i)refs.append(' · ');refs.append(link(label,url));
   }
   details.append(summary,about,refs);
   return details;
  }));
 };
 function localize(lang){
  const t=copyFor(lang);
  title.textContent=t.title;boundary.content.textContent=t.boundaries;names.content.textContent=t.labels;
  context.content.textContent=t.events;categoryText.textContent=t.category;
  description.textContent=t.description;licenseLink.textContent=t.licenses;
  mechanism.textContent=t.mechanism;markerNote.textContent=t.marker;
  for(const [value,option] of categories)option.textContent=t[value];
  legend.replaceChildren(...Object.keys(colors).map(key=>{
   const li=element('li',t[key]), swatch=element('i','');
   swatch.style.backgroundColor=colors[key];swatch.setAttribute('aria-hidden','true');li.prepend(swatch);
   return li;
  }));
  installEvents(lang);lastActive=undefined;
 }
 function refresh(age,lang){
  const t=copyFor(lang);
  if(lastLang!==lang){lastLang=lang;localize(lang);}
  categoryLabel.hidden=!names.input.checked;
  status.hidden=!selected();
  legend.hidden=toggles.disabled||!boundary.input.checked;
  description.hidden=citations.hidden=!selected();
  eventList.hidden=mechanism.hidden=markerNote.hidden=!showContext();
  if(showContext()){
   const active=events.map(({older,younger})=>age<=older&&age>=younger).join(',');
   if(active!==lastActive){
    [...eventList.children].forEach((details,i)=>{
     const {older,younger}=events[i];
     const current=age<=older&&age>=younger;
     details.classList.toggle('relevant',current);
     details.querySelector('summary').title=current?t.now:'';
    });
    lastActive=active;
   }
  }
  if(!selected()){lastRequested=undefined;return;}
  const target=tectonicAnchorAge(age);
  if(target!==lastRequested){
   lastRequested=target;failed=false;
   load(target).then(next=>{
    if(lastRequested!==target)return;
    currentTopology=next;sourceAge=target;scheduleDraw();
   }).catch(()=>{
    if(lastRequested===target){failed=true;scheduleDraw();}
   });
  }
  const label=sourceAge===target?t.status+' · '+sourceAge+' Ma':failed?t.error:t.loading;
  if(status.textContent!==label)status.textContent=label;
 }
 function paint(ctx,camera,age,lang){
  paintLayers(ctx,camera,age,lang,visibleLayers(),currentTopology);
 }
 async function snapshot(ages,lang){
  const options=visibleLayers();
  const hasTopology=options.boundary||options.names;
  if(!hasTopology&&!options.context)return;
  const anchors=hasTopology?[...new Set(ages.map(tectonicAnchorAge))]:[];
  const topologies=new Map((await Promise.all(anchors.map(load))).map(topology=>[topology.age,topology]));
  return (ctx,camera,age)=>paintLayers(ctx,camera,age,lang,options,topologies.get(tectonicAnchorAge(age)));
 }
 for(const control of [boundary.input,names.input,context.input,category]){
  control.addEventListener('change',()=>{
   lastRequested=undefined;
   const {age,lang}=getState();refresh(age,lang);scheduleDraw();
  });
 }
 const {age,lang}=getState();refresh(age,lang);
 function setAvailable(available,reason){
  const changed=toggles.disabled===available;
  toggles.disabled=!available;
  unavailable.hidden=available;
  if(!available&&unavailable.textContent!==reason)unavailable.textContent=reason;
  if(changed){const {age,lang,mode}=getState();refresh(mode==='modern'?0:age,lang);}
 }
 return {paint,refresh,setAvailable,snapshot};
}
