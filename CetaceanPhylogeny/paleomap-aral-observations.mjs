import {aralShorelines} from './paleomap-aral-shorelines.mjs';
import {geographicShape} from './paleomap-geographic-shapes.mjs';

const frames=[...aralShorelines.features].sort((a,b)=>a.properties.year-b.properties.year);
const sourceLinks=[
 ['NASA Earth Observatory','https://science.nasa.gov/earth/earth-observatory/shrinking-aral-sea/'],
 ['SIC–ICWC','https://www.cawater-info.net/aral/data/satellite.htm'],
 ['NASA · 1964 Argon image','https://science.nasa.gov/earth/earth-observatory/the-aral-sea-before-the-streams-ran-dry-77193/'],
 ['Kazhydromet','https://www.kazhydromet.kz/en/gidrologiya/basseyny-aralskogo-morya-oz-issyk-kul-i-kaspiyskogo-morya-1936-1963-gg'],
];
const copy={
 en:['Aral Sea · satellite shoreline','Observation date','Compare with August 2000','Play observations','Pause','View present-day map','Estimated open water','View the source scene','Water outlines are classified from NASA Terra MODIS false-color imagery. Seasonal water, clouds and mixed pixels affect estimates. The year selector compares dated scenes.','Select 0 Ma to view the satellite layer.'],
 zh:['咸海 · 卫星岸线','观测日期','叠加 2000 年 8 月岸线','播放观测','暂停','切换到现代视图','估算开阔水域','查看原始影像','岸线取自 NASA Terra MODIS 假彩色影像的水体识别。季节性积水、云和混合像元均会影响估值。日期选择器比较实际取得的影像。','切换到 0 Ma 可显示卫星岸线。'],
 de:['Aralsee · Satelliten-Uferlinien','Aufnahmedatum','Mit August 2000 vergleichen','Aufnahmen abspielen','Pause','Heutige Karte öffnen','Geschätzte offene Wasserfläche','Originalaufnahme öffnen','Die Wassergrenzen wurden aus Falschfarbenaufnahmen des NASA-Terra-MODIS abgeleitet. Saisonale Wasserflächen, Wolken und Mischpixel beeinflussen die Schätzwerte.','Die Satellitenschicht bei 0 Ma anzeigen.'],
 el:['Ἀράλη · Δορυφορικὴ ἀκτογραμμή','Ἡμερομηνία παρατηρήσεως','Σύγκριση μὲ τὸν Αὔγουστο τοῦ 2000','Ἀναπαραγωγὴ παρατηρήσεων','Παῦση','Σημερινὸς χάρτης','Ἐκτιμώμενη ἔκταση ἀνοικτοῦ νεροῦ','Προβολὴ πρωτογενοῦς εἰκόνας','Τὰ ὅρια τοῦ νεροῦ προέρχονται ἀπὸ ψευδοχρωματικὲς εἰκόνες Terra MODIS τῆς NASA. Ἡ ἐποχικότητα, τὰ νέφη καὶ τὰ μικτὰ εἰκονοστοιχεῖα ἐπηρεάζουν τὴν ἐκτίμηση.','Ἐπιλέξτε 0 Ma γιὰ νὰ προβληθῇ ἡ δορυφορικὴ στρώση.'],
};
const element=(tag,label)=>Object.assign(document.createElement(tag),{textContent:label??''});
const link=(label,href)=>Object.assign(element('a',label),{href,target:'_blank',rel:'noopener'});

function paintFrame(ctx,camera,active,compare){
 ctx.save();
 for(const frame of compare&&active!==frames[0]?[frames[0],active]:[active]){
  const current=frame===active,{path}=geographicShape(frame.geometry,camera);
  if(current){ctx.fillStyle='#56e5ba65';ctx.fill(path,'evenodd');}
  ctx.strokeStyle=current?'#77ffdb':'#ffd06c';
  ctx.lineWidth=current?1.65:1.25;
  ctx.stroke(path);
 }
 ctx.restore();
}

export function mountAralObservations(host,{language,requestDraw,revealPresent,popup}){
 const header=element('h2'),note=element('p'),status=element('small'),source=link('','');
 const dateLabel=element('label'),dateText=element('span'),dates=element('select');
 const compareLabel=element('label'),checkbox=element('input'),compareText=element('span');
 checkbox.type='checkbox';compareLabel.className='check';
 const play=element('button'),present=element('button'),links=element('p');
 play.type=present.type='button';
 dateLabel.append(dateText,dates);compareLabel.append(checkbox,compareText);
 status.className='aral-measured-area';
 for(const [index,[title,href]] of sourceLinks.entries()){
  if(index)links.append(' · ');
  links.append(link(title,href));
 }
 for(const item of [note,links])item.className='fine';
 const currentNotice=element('p');
 currentNotice.className='fine';
 dates.replaceChildren(...frames.map((frame,index)=>new Option(frame.properties.date,String(index))));
 dates.value=String(frames.length-1);
 host.append(header,dateLabel,compareLabel,play,present,currentNotice,note,status,source,links);
 const words=()=>copy[language()]??copy.en;
 const active=()=>frames[Number(dates.value)];
 let lastAge,lastExtent,timer,hit,hitContext;

 function display(){
  const text=words(),{areaKm2,source:href}=active().properties;
  header.textContent=text[0];dateText.textContent=text[1];compareText.textContent=text[2];
  play.textContent=text[timer?4:3];present.textContent=text[5];
  status.textContent=text[6]+' · '+new Intl.NumberFormat(language(),{maximumFractionDigits:0}).format(areaKm2)+' km²';
  source.textContent=text[7];source.href=href;
  note.textContent=text[8];currentNotice.textContent=text[9];
 }
 function pause(){
  clearInterval(timer);
  timer=null;
  display();
 }
 function pick(){
  popup.close('aral-shoreline');
  display();requestDraw();
 }
 play.addEventListener('click',()=>{
  if(timer){pause();return;}
  if(Number(dates.value)===frames.length-1){dates.value='0';pick();}
  timer=setInterval(()=>{
   const index=Number(dates.value)+1;
   if(index>=frames.length){pause();return;}
   dates.value=String(index);pick();
  },1100);
  display();
 });
 dates.addEventListener('change',()=>{pause();pick();});
 checkbox.addEventListener('change',requestDraw);
 present.addEventListener('click',revealPresent);
 display();
 return {
  paint(ctx,camera,{age,extent}){
   const showing=extent==='aralSea';
   if(age!==lastAge||extent!==lastExtent){
    host.hidden=!showing;
    for(const node of [dateLabel,compareLabel,play,status,source])node.hidden=age!==0;
    present.hidden=currentNotice.hidden=age===0;
    if((!showing||age!==0)&&timer)pause();
    if(!showing||age!==0)popup.close('aral-shoreline');
    lastAge=age;lastExtent=extent;
   }
   hit=null;
   if(!showing||age!==0)return;
   const frame=active();
   paintFrame(ctx,camera,frame,checkbox.checked);
   hit=geographicShape(frame.geometry,camera).path;
  },
  activate(at){
   if(!hit)return false;
   hitContext??=document.createElement('canvas').getContext('2d');
   hitContext.lineWidth=10;
   if(!hitContext.isPointInPath(hit,at.x,at.y,'evenodd')&&!hitContext.isPointInStroke(hit,at.x,at.y))return false;
   const text=words(),{date}=active().properties,body=element('div');
   body.append(element('p',status.textContent),element('p',text[8]),link(text[7],source.href));
   popup.present('aral-shoreline',text[0]+' · '+date,body,{at});
   return true;
  },
  localize:display,
  snapshot(){
   const frame=active(),compare=checkbox.checked,extent=lastExtent;
   return (ctx,camera,{age})=>{
    if(extent==='aralSea'&&age===0)paintFrame(ctx,camera,frame,compare);
   };
  },
 };
}
