import {polytonicLocale} from './greek-polytonic.mjs';

import {messinianStudies} from './paleomap-messinian-evidence.mjs';
import {eurasianSeaStudies} from './paleomap-eurasian-seas.mjs';
import {bindGeologyContext, geologyBrowseHTML} from './geology-context.mjs';

const studies=[
 ...eurasianSeaStudies,
 ...messinianStudies,
 {title:['Pebas Formation and wetland system','佩巴斯组与古湿地','Pebas-Formation und Feuchtgebiet','Σχηματισμός και υγρότοπος Πέμπας'],
  older:18,younger:10,age:14.9,outcrop:[-72.15,-3.32],view:[-72.15,-3.32],layer:'pebas',
  summary:['Miocene western Amazonia held lakes, swamps and rivers. Sediment, vertebrates and geochemistry show local episodes of brackish or shallow-marine influence amid widespread freshwater settings. The Pebas Formation and the broader wetland system represent different stratigraphic and geographic scales.',
   '中新世的亚马孙西部由湖泊、沼泽与河道构成。沉积、脊椎动物及地球化学记录显示，以淡水为主的环境中曾局部出现半咸水和短期海侵。佩巴斯组与广义佩巴斯湿地系统在地层和空间上尺度不同。'],
  sources:[['Carrillo-Briceño et al. 2021','https://doi.org/10.1186/s13358-021-00239-7'],['Jaramillo et al. 2017','https://doi.org/10.1126/sciadv.1601693']]},
 {title:['La Meseta Formation','拉梅赛塔组','La-Meseta-Formation','Σχηματισμός Λα Μεσέτα'],
  older:56,younger:33.9,age:49.5,outcrop:[-56.73,-64.26],
  summary:['Marine beds preserved at Seymour Island document Eocene Antarctic cetaceans within La Meseta and the overlying Submeseta. The early basilosaurid record is from La Meseta. Llanocetus denticrenatus is from the younger Submeseta. The date button shows the reported older archaeocete horizon, and the Eocene bar is context for both formations.',
   '南极西摩岛的海相地层保存了始新世鲸类记录。拉梅赛塔组记录了较早的龙王鲸类，上覆的次梅赛塔组保存了锐齿阔野鲸。跳转年代使用较早古鲸层位的文献值，两组以始新世作为年代背景。'],
  sources:[['Reguero et al. 2012','https://www.scielo.org.pe/scielo.php?script=sci_arttext&pid=S1727-99332012000300007&lng=en'],['Buono et al. 2019','https://doi.org/10.13679/j.advps.2019.0005']]},
 {title:['Antarctic Circumpolar Current · late Pliocene and Pleistocene','南极绕极环流 · 晚上新世至更新世','Antarktischer Zirkumpolarstrom · Pliozän und Pleistozän','Ανταρκτικό Περιπολικό Ρεύμα · Πλειόκαινο–Πλειστόκαινο'],
  older:3.6,younger:.0117,age:3,view:[-110,-56],
  summary:['South Pacific sediment records show strengthening into the late Pliocene, a maximum around 3 Ma, and subsequent weakening into the early Pleistocene as cooling and ice growth continued. The link between current strength, heat transport and Antarctic ice changed with circulation regime and differed across ocean sectors.',
   '南太平洋沉积记录显示，环流在晚上新世增强，约 300 万年前达到高值，随后在气候继续降温和冰量增长的早更新世减弱。流强、热输送与南极冰盖的关系随环流状态和洋区变化。'],
  sources:[['Lamy et al. 2024','https://doi.org/10.1038/s41586-024-07143-3']]},
 {title:['Antarctic Circumpolar Current · modern climate','南极绕极环流 · 现代气候','Antarktischer Zirkumpolarstrom · heutiges Klima','Ανταρκτικό Περιπολικό Ρεύμα · σύγχρονο κλίμα'],
  older:0,younger:0,age:0,view:[-65,-56],
  summary:['The Southern Ocean exchanges heat and carbon with the atmosphere and other basins. Satellite altimetry and Argo observations identified acceleration in the zonally averaged surface flow between 48° S and 58° S. This latitudinal result does not quantify a uniform trend in total deep circumpolar transport.',
   '南大洋与大气及其他洋盆交换热量和碳。卫星测高和 Argo 浮标显示，南纬 48°–58° 的纬向平均表层流增强。该结果描述特定纬带与观测量，整体深层输运仍需独立观测。'],
  sources:[['Shi et al. 2021','https://doi.org/10.1038/s41558-021-01212-5']]},
 {title:['Little Ice Age · ocean and sea-ice feedbacks','小冰期 · 海洋与海冰反馈','Kleine Eiszeit · Ozean und Meereis','Μικρή Παγετώδης Περίοδος · ωκεανός και θαλάσσιος πάγος'],
  older:.0008,younger:.0001,age:.0005,
  summary:['Centennial Little Ice Age records are geographically uneven. Volcanic forcing and North Atlantic sea-ice feedbacks have explicit support in one proxy-and-model study. Southern Ocean variability belongs in the broader climate context, while direct attribution to the circumpolar current remains unresolved.',
   '不同地区的小冰期冷期并不同步。火山强迫及北大西洋海冰与海洋反馈获得了代用指标和模式结果的支持。南大洋变率属于更广泛的气候背景，现有证据尚不足以把小冰期直接归因于南极绕极环流。'],
  sources:[['Miller et al. 2012','https://doi.org/10.1029/2011GL050168'],['Neukom et al. 2019','https://doi.org/10.1038/s41586-019-1401-2']]},
];
const languageOrder=['en','zh','de','el'];
const words={
 en:['Geological periods and regional strata','International chronostratigraphy','Regional fossil strata','Formations and climate evidence','Show age','Modern outcrop area','Overlaps the selected age'],
 zh:['国际年代与区域地层','国际年代地层表','区域化石地层','经典地层与气候证据','查看对应年代','查看现代露头地区','与当前年代重叠'],
 de:['Internationale und regionale Stratigraphie','Internationale Chronostratigraphie','Regionale Fossilschichten','Formationen und Klimabelege','Alter anzeigen','Heutiges Aufschlussgebiet','Überlappt das gewählte Alter'],
 el:['Διεθνής και περιφερειακή στρωματογραφία','Διεθνής χρονοστρωματογραφία','Περιφερειακά απολιθωματοφόρα στρώματα','Σχηματισμοί και κλιματικές ενδείξεις','Προβολή ηλικίας','Σημερινή περιοχή εμφάνισης','Επικάλυψη με την επιλεγμένη ηλικία'],
};

export function mountRegionalContext(host,{onJump}) {
 let lang='en', catalogue, drawnLanguage;
 const heading=document.createElement('h2');
 const global=document.createElement('section'),regional=document.createElement('section'),cards=document.createElement('section');
 global.className=regional.className='paleomap-strata-catalogue';
 cards.className='paleomap-studies';
 host.append(heading,global,regional,cards);
 bindGeologyContext(host,()=>lang);
 const cardsHeader=document.createElement('h3');cards.append(cardsHeader);
 const views=studies.map(record=>{
  const card=document.createElement('details'),summary=document.createElement('summary');
  const overlap=document.createElement('small'),body=document.createElement('p'),nav=document.createElement('nav');
  const button=(fn)=>{
   const node=document.createElement('button');node.type='button';node.addEventListener('click',()=>onJump({...fn(),from:node}));
   nav.append(node);return node;
  };
  const age=button(()=>({age:record.age,longitude:record.view?.[0],latitude:record.view?.[1],layer:record.layer,zoom:record.zoom,featureId:record.id}));
  const outcrop=record.outcrop&&button(()=>({longitude:record.outcrop[0],latitude:record.outcrop[1]}));
  for(const [label,href] of record.sources){
   const a=document.createElement('a');a.textContent=label;a.href=href;a.target='_blank';a.rel='noopener';nav.append(a);
  }
  card.append(summary,overlap,body,nav);cards.append(card);
  return {record,summary,overlap,body,age,outcrop};
 });
 function browse(host,caption,records,regional){
  const opened=host.querySelector('details')?.open;
  const title=document.createElement('h3');title.textContent=caption;
  host.innerHTML=geologyBrowseHTML(records,lang,{regional});
  host.prepend(title);
  if(opened&&host.querySelector('details'))host.querySelector('details').open=true;
 }
 function setData(data){catalogue=data;drawnLanguage=null;}
 function refresh(ageValue,language){
  lang=language;
  const [title,international,local,studiesTitle,ageLabel,areaLabel,overlapLabel]=(lang==='el'?polytonicLocale(words.el):words[lang]??words.en);
  if(drawnLanguage!==lang){
   drawnLanguage=lang;
   heading.textContent=title;cardsHeader.textContent=studiesTitle;
   if(catalogue){
    browse(global,international,[...catalogue.units].sort((a,b)=>b.older-a.older),false);
    browse(regional,local,catalogue.regions,true);
   }
   const translated=languageOrder.indexOf(lang);
   for(const view of views){
    const {record}=view;
    view.summary.textContent=record.title[translated]??record.title[0];
    view.body.textContent=record.summary[translated]??record.summary[0];
    const isRecent=record.age>0&&record.age<1;
    const age=new Intl.NumberFormat(lang,{maximumFractionDigits:3}).format(record.age*(isRecent?1000:1));
    view.age.textContent=ageLabel+' · '+age+(isRecent?' ka':' Ma');
    if(view.outcrop)view.outcrop.textContent=areaLabel;
   }
  }
  for(const {record,overlap} of views){
   overlap.textContent=overlapLabel;
   overlap.hidden=ageValue>record.older||ageValue<record.younger;
  }
 }
 return {refresh,setData};
}
