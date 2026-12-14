import {polytonicLocale} from './greek-polytonic.mjs';

import {locatePoint} from './paleomap-renderer.mjs';
import {stageProfiles,temperatureCache} from './paleomap-climate-data.mjs';
import {deepStageProfiles} from './paleomap-deep-climate-data.mjs';

const profiles=[...stageProfiles,...deepStageProfiles];
export const OLD_CLIMATE_LIMIT=profiles.at(-1)[2];

const {ages,months,latitude,longitude,scale:quantisation}=temperatureCache;
const gridSize=latitude*longitude;
const rasterURL=new URL('./data/paleomap-hadcm3l-temperature-offsets.bin',import.meta.url);
const climatePaper='https://doi.org/10.1126/science.adk3705';
const climateData='https://github.com/EJJudd/PhanDA/tree/9f06c0d9764f3da77cb0819e0ac87c01182ba341/5_Outputs';
const monthlyData='https://danlunt1976.github.io/UM_Bristol/Accessing_scotese.html#climate-variables';
const deepMessage={
 zh:['古气候梯度为 PhanDA 的纬带年均近地面气温。55 Ma 以前不显示逐月区域气温。','PhanDA 年均气温梯度最早覆盖 486.85 Ma。'],
 en:['Deep-time colors show the PhanDA zonal annual near-surface air temperature. Monthly regional temperatures are available from 55 Ma.','PhanDA annual temperatures extend back to 486.85 Ma.'],
 de:['Die Farben zeigen zonale Jahresmittel der bodennahen PhanDA-Lufttemperatur. Regionale Monatswerte beginnen bei 55 Ma.','PhanDA-Jahrestemperaturen reichen bis 486,85 Ma zurück.'],
 el:['Τὰ χρώματα δείχνουν ζωνικὰ ἐτήσια μέσα τῆς θερμοκρασίας ἀέρος PhanDA. Οἱ περιφερειακὲς μηνιαῖες τιμὲς ἀρχίζουν στὰ 55 Ma.','Οἱ ἐτήσιες θερμοκρασίες PhanDA φθάνουν ἕως τὰ 486,85 Ma.'],
};
const clamp=(value,low,high)=>Math.max(low,Math.min(value,high));
const lerp=(a,b,t)=>a+(b-a)*t;
const monthDuration=0.72;

const palette=[
 [-80,30,11,58],[-60,57,35,131],[-40,44,99,191],[-20,66,180,226],
 [0,119,227,213],[10,191,231,126],[20,255,235,137],[30,255,166,79],
 [40,221,81,68],[50,125,11,46],
];
const ticks=[-80,-60,-40,-20,0,20,35,50];
const position=value=>(value-palette[0][0])/(palette.at(-1)[0]-palette[0][0]);
const rgb=([,r,g,b])=>'rgb('+r+' '+g+' '+b+')';
const gradient='linear-gradient(90deg,'+palette.map(stop=>rgb(stop)+' '+(100*position(stop[0]))+'%').join(',')+')';
const colours=Array.from({length:521},(_,i)=>{
 const value=i/4+palette[0][0];
 const next=palette.findIndex(([limit])=>limit>value);
 if(next<0)return palette.at(-1).slice(1);
 const low=palette[next-1],high=palette[next];
 const fraction=(value-low[0])/(high[0]-low[0]);
 return low.slice(1).map((part,k)=>Math.round(lerp(part,high[k+1],fraction)));
});
const langDate=language=>new Intl.DateTimeFormat(language,{month:'long',timeZone:'UTC'});
const dateFor=month=>new Date(Date.UTC(2000,month,1));

const strings={
 zh:{
  label:'古气候 · 近地面气温', display:'气温图层', off:'关闭', annual:'年平均气温', monthly:'月平均气温',
  extent:'气温平均时间窗', instant:'当前地图年代', month:'月份', play:'播放全年', pause:'暂停月份',
  scale:'近地面气温（°C）', loading:'正在读取 HadCM3L 区域气温…', unavailable:'区域气温暂不可用。年均图可显示纬带基准。',
  retry:'重试', actualWindow:'所用年代范围', globalMean:'PhanDA 全球均温中位数', percentile:'第 5–95 百分位',
  early:'0 Ma 使用全新世基准和工业化前模式气候。',
  window:'时间窗按各地质阶落入窗口的时长加权。地图底图采用当前选定年代。',
  method:'年均纬带采用 PhanDA 同化重建。区域差异与各月变化来自 HadCM3L 的月平均近地面气温。模拟在 12 个年代上取样（5° × 7.5°），相邻切片间平滑过渡。图层表达长期气候情景，色标适用于所有年代。全球分位数由论文提供，仅在选定单个地质阶时显示。',
  phanda:'PhanDA 原始数据', had:'HadCM3L 月气候资料',
 },
 en:{
  label:'Paleoclimate · near-surface air temperature', display:'Temperature layer', off:'Off', annual:'Annual mean', monthly:'Monthly mean',
  extent:'Temperature averaging window', instant:'Current map age', month:'Month', play:'Play the year', pause:'Pause months',
  scale:'Near-surface air temperature (°C)', loading:'Loading regional HadCM3L temperatures…', unavailable:'Regional temperatures are unavailable. The annual layer can show the latitude baseline.',
  retry:'Retry', actualWindow:'Age range used', globalMean:'PhanDA median global temperature', percentile:'5th–95th percentile',
  early:'At 0 Ma the layer uses the Holocene baseline and preindustrial model climate.',
  window:'The window weights each geological stage by its overlap duration. The basemap keeps the currently selected age.',
  method:'PhanDA data assimilation provides the annual latitude bands. HadCM3L monthly near-surface air temperatures supply regional and seasonal differences. Model output uses 12 snapshot ages at 5° × 7.5°, with smooth transitions between ages. The layer represents long-term climate scenarios on a shared scale. Published global percentiles are shown for individual stages.',
  phanda:'PhanDA source data', had:'HadCM3L monthly climatologies',
 },
 de:{
  label:'Paläoklima · bodennahe Lufttemperatur', display:'Temperaturkarte', off:'Aus', annual:'Jahresmittel', monthly:'Monatsmittel',
  extent:'Zeitfenster der Temperaturmittelung', instant:'Aktuelles Kartenalter', month:'Monat', play:'Jahreslauf starten', pause:'Monatsfolge pausieren',
  scale:'Bodennahe Lufttemperatur (°C)', loading:'Regionale HadCM3L-Temperaturen werden geladen…', unavailable:'Regionale Temperaturen sind derzeit nicht verfügbar. Das Jahresmittel kann die Breitenzonen zeigen.',
  retry:'Erneut versuchen', actualWindow:'Verwendeter Altersbereich', globalMean:'PhanDA-Median der globalen Temperatur', percentile:'5.–95. Perzentil',
  early:'Bei 0 Ma zeigt die Ebene die Holozän-Referenz und ein vorindustrielles Modellklima.',
  window:'Die Mittelung gewichtet jede geologische Stufe nach ihrem Anteil am Zeitfenster. Die Grundkarte zeigt das gewählte Alter.',
  method:'PhanDA liefert durch Datenassimilation die Jahresmittel nach Breitengraden. HadCM3L-Monatsmittel der bodennahen Lufttemperatur liefern regionale und saisonale Unterschiede. Die Karte verbindet zwölf Zeitschnitte bei 5° × 7,5°. Alle langfristigen Klimaszenarien verwenden dieselbe Farbskala. Die veröffentlichten globalen Perzentile werden für einzelne Stufen angezeigt.',
  phanda:'PhanDA-Quelldaten', had:'Monatsklimatologie HadCM3L',
 },
 el:{
  label:'Παλαιοκλίμα · θερμοκρασία αέρα κοντά στην επιφάνεια', display:'Επίπεδο θερμοκρασίας', off:'Ανενεργό', annual:'Ετήσιος μέσος όρος', monthly:'Μηνιαίος μέσος όρος',
  extent:'Χρονικό παράθυρο μέσης θερμοκρασίας', instant:'Τρέχουσα ηλικία του χάρτη', month:'Μήνας', play:'Αναπαραγωγή έτους', pause:'Παύση μηνών',
  scale:'Θερμοκρασία αέρα κοντά στην επιφάνεια (°C)', loading:'Φόρτωση περιφερειακών θερμοκρασιών HadCM3L…', unavailable:'Οι περιφερειακές θερμοκρασίες δεν είναι διαθέσιμες. Το ετήσιο επίπεδο μπορεί να δείξει τις τιμές ανά ζώνη γεωγραφικού πλάτους.',
  retry:'Δοκιμάστε ξανά', actualWindow:'Εύρος ηλικίας που χρησιμοποιήθηκε', globalMean:'Διάμεση παγκόσμια θερμοκρασία PhanDA', percentile:'5ο–95ο εκατοστημόριο',
  early:'Στα 0 Ma χρησιμοποιούνται η ολοκαινική τιμή αναφοράς και το προβιομηχανικό κλίμα του μοντέλου.',
  window:'Η χρονική στάθμιση κάθε γεωλογικής βαθμίδας αντιστοιχεί στη διάρκειά της μέσα στο παράθυρο. Ο βασικός χάρτης διατηρεί την επιλεγμένη ηλικία.',
  method:'Η αφομοίωση δεδομένων PhanDA δίνει τις ετήσιες ζώνες θερμοκρασίας ανά γεωγραφικό πλάτος. Οι μηνιαίες θερμοκρασίες αέρα HadCM3L δίνουν εποχικές και περιφερειακές διαφορές. Η απεικόνιση συνδέει δώδεκα χρονικές τομές ανάλυσης 5° × 7,5°. Όλα τα μακροχρόνια κλιματικά σενάρια χρησιμοποιούν κοινή κλίμακα. Τα δημοσιευμένα παγκόσμια εκατοστημόρια εμφανίζονται ανά γεωλογική βαθμίδα.',
  phanda:'Δεδομένα PhanDA', had:'Μηνιαίες κλιματολογίες HadCM3L',
 },
};

export function temperatureWindow(age,windowMa=0,extent='all'){
 const center=clamp(age,0,OLD_CLIMATE_LIMIT);
 const miocene=extent==='miocene'&&center>=7.246&&center<=15.98;
 const youngerLimit=miocene?7.246:0,olderLimit=miocene?15.98:center>55?OLD_CLIMATE_LIMIT:55;
 return {younger:Math.max(youngerLimit,center-windowMa/2),older:Math.min(olderLimit,center+windowMa/2)};
}

function stageWeights({younger,older}){
 if(younger===older){
  const profile=profiles.find(([,start,end])=>younger>=start&&younger<end)??profiles.at(-1);
  return [[profile,1]];
 }
 const duration=older-younger;
 return profiles.flatMap(profile=>{
  const [,start,end]=profile;
  const overlap=Math.min(end,older)-Math.max(start,younger);
  return overlap>0?[[profile,overlap/duration]]:[];
 });
}

function ageWeights({younger,older}){
 const indices=new Float64Array(ages.length);
 const add=(age,weight)=>{
  const right=ages.findIndex(anchor=>anchor>=age);
  if(right===0){indices[0]+=weight;return;}
  const fraction=(age-ages[right-1])/(ages[right]-ages[right-1]);
  indices[right-1]+=(1-fraction)*weight;
  indices[right]+=fraction*weight;
 };
 const duration=older-younger;
 if(!duration){add(younger,1);return indices;}
 const ends=[younger,...ages.filter(age=>age>younger&&age<older),older];
 for(let i=1;i<ends.length;i++){
  const weight=(ends[i]-ends[i-1])/(2*duration);
  add(ends[i-1],weight);
  add(ends[i],weight);
 }
 return indices;
}

export function prepareTemperature(window,month,regional){
 const stages=stageWeights(window);
 const latitudeBands=new Float32Array(stageProfiles[0][6].length);
 let globalMean=0;
 for(const [[,,,median,,,data],weight] of stages){
  globalMean+=median*weight;
  for(let i=0;i<data.length;i++)latitudeBands[i]+=data[i]*weight/10;
 }
 if(!regional||window.older>temperatureCache.ages.at(-1))return {latitudeBands,globalMean,regional:null};
 const offsets=new Float32Array(gridSize);
 ageWeights(window).forEach((weight,index)=>{
  if(!weight)return;
  const values=month===null?regional.annual[index]:regional.monthly[index*months+month];
  for(let i=0;i<offsets.length;i++)offsets[i]+=values[i]*weight/quantisation;
 });
 return {latitudeBands,globalMean,regional:offsets};
}

export function decodeRegionalTemperature(buffer){
 if(buffer.byteLength!==ages.length*months*gridSize)throw Error('Unexpected climate cache size');
 const monthly=Array.from({length:ages.length*months},(_,index)=>new Int8Array(buffer,index*gridSize,gridSize));
 const annual=ages.map((_,ageIndex)=>{
  const field=new Float32Array(gridSize);
  for(let month=0;month<months;month++){
   const offset=monthly[ageIndex*months+month];
   for(let i=0;i<gridSize;i++)field[i]+=offset[i];
  }
  for(let i=0;i<gridSize;i++)field[i]/=months;
  return field;
 });
 return {monthly,annual};
}

export function temperatureAt(point,{latitudeBands,regional}){
 const position=clamp((point.latitude+90)/2.5,0,latitudeBands.length-1);
 const lower=Math.min(Math.floor(position),latitudeBands.length-2);
 const zonal=lerp(latitudeBands[lower],latitudeBands[lower+1],position-lower);
 if(!regional)return zonal;
 const y=clamp((point.latitude+90)/5,0,latitude-1);
 const x=((point.longitude%360+360)%360)/7.5;
 const j=Math.min(Math.floor(y),latitude-2),i=Math.floor(x);
 const next=(i+1)%longitude;
 const row=j*longitude,nextRow=row+longitude;
 const down=lerp(regional[row+i],regional[row+next],x-i);
 const up=lerp(regional[nextRow+i],regional[nextRow+next],x-i);
 return zonal+lerp(down,up,y-j);
}

function createTemperaturePainter(){
 const layer=document.createElement('canvas');
 const context=layer.getContext('2d');
 let previousField,previousView;
 return (target,camera,field)=>{
  if(!context||!camera.width||!camera.height)return;
  const view=[camera.width,camera.height,camera.projection,camera.longitude,camera.latitude,camera.zoom].join('/');
  if(previousField!==field||previousView!==view){
   const reduction=Math.min(1,500/Math.max(camera.width,camera.height));
   layer.width=Math.max(1,Math.round(camera.width*reduction));
   layer.height=Math.max(1,Math.round(camera.height*reduction));
   const image=context.createImageData(layer.width,layer.height);
   const xStep=camera.width/layer.width,yStep=camera.height/layer.height;
   for(let y=0;y<layer.height;y++){
    for(let x=0;x<layer.width;x++){
     const point=locatePoint((x+.5)*xStep,(y+.5)*yStep,camera);
     if(!point)continue;
     const value=temperatureAt(point,field);
     const color=colours[clamp(Math.round((value-palette[0][0])*4),0,colours.length-1)];
     const index=(y*layer.width+x)*4;
     image.data[index]=color[0];
     image.data[index+1]=color[1];
     image.data[index+2]=color[2];
     image.data[index+3]=195;
    }
   }
   context.putImageData(image,0,0);
   previousField=field;
   previousView=view;
  }
  target.save();
  if(camera.projection==='globe'){
   target.beginPath();
   target.arc(camera.width/2,camera.height/2,camera.radius,0,2*Math.PI);
   target.clip();
  }else{
   const top=camera.height/2-(1-Math.sin(camera.latitude*Math.PI/180))*camera.flatHeight;
   target.beginPath();
   target.rect(camera.width/2-camera.flatWidth,top,2*camera.flatWidth,2*camera.flatHeight);
   target.clip();
  }
  target.imageSmoothingEnabled=true;
  target.drawImage(layer,0,0,camera.width,camera.height);
  target.restore();
 };
}

function drawScale(ctx,camera,label,language){
 const unit=camera.height/1080;
 const width=Math.min(camera.width*.38,440*unit),padding=13*unit;
 const x=camera.width-width-2*padding,y=camera.height-145*unit;
 const ramp=ctx.createLinearGradient(x,y,x+width,y);
 palette.forEach(stop=>ramp.addColorStop(position(stop[0]),rgb(stop)));
 ctx.save();
 ctx.fillStyle='#071c2be8';
 ctx.fillRect(x-padding,y-49*unit,width+2*padding,89*unit);
 ctx.fillStyle='#e9f7f7';
 ctx.font='600 '+(18*unit)+'px system-ui, sans-serif';
 ctx.fillText(label+' · °C',x,y-25*unit,width);
 ctx.font=(14*unit)+'px system-ui, sans-serif';
 ctx.fillText('PhanDA / HadCM3L',x,y-8*unit,width);
 ctx.fillStyle=ramp;
 ctx.fillRect(x,y,width,12*unit);
 ctx.fillStyle='#e9f7f7';
 ctx.textAlign='center';
 const formatter=new Intl.NumberFormat(language);
 ticks.forEach(tick=>ctx.fillText(formatter.format(tick),x+width*position(tick),y+30*unit));
 ctx.restore();
}

export function createClimateLayers(host,{requestDraw=()=>{},language:initialLanguage='en'}={}){
 if(!host)return {paint(){},sample(){},setLanguage(){},snapshot(){return ()=>{};}};
 const el=(tag,className='')=>Object.assign(document.createElement(tag),{className});
 const panel=el('details','climate-layers');
 const summary=el('summary');
 const options=el('div','climate-options');
 const legend=el('div','climate-scale');
 const rampTitle=el('div');
 const ramp=el('div','climate-ramp');
 const report=el('p','climate-readout');
 const context=el('p','climate-readout');
 const indicator=el('p','climate-readout');
 const deepNote=el('p','climate-readout');
 const method=el('p');
 const windowNote=el('p');
 const sources=el('div','climate-sources');
 const article=Object.assign(el('a'),{href:climatePaper,target:'_blank',rel:'noopener',textContent:'Judd et al. (2024)'});
 const phanda=Object.assign(el('a'),{href:climateData,target:'_blank',rel:'noopener'});
 const model=Object.assign(el('a'),{href:monthlyData,target:'_blank',rel:'noopener'});
 const retry=Object.assign(el('button'),{type:'button'});
 const play=Object.assign(el('button'),{type:'button'});
 const slider=Object.assign(el('input'),{type:'range',min:1,max:12,step:1,value:1});
 const monthLabel=el('span');
 const monthText=el('output');
 const month=el('div','climate-month');
 const mode=el('select');
 mode.setAttribute('aria-describedby','paleomap-climate-availability');
 deepNote.id='paleomap-climate-availability';
 const timeWindow=el('select');
 const selectLabel=(control)=>{
  const label=el('label');
  const caption=el('span');
  label.append(caption,control);
  options.append(label);
  return caption;
 };
 const modeLabel=selectLabel(mode),windowLabel=selectLabel(timeWindow);
 const modes=['off','annual','monthly'].map(value=>Object.assign(el('option'),{value}));
 const windows=[0,1,5,10].map(value=>Object.assign(el('option'),{value:String(value)}));
 mode.append(...modes);
 timeWindow.append(...windows);
 monthLabel.id='paleomap-climate-month';
 slider.setAttribute('aria-labelledby',monthLabel.id);
 month.append(monthLabel,slider,monthText,play);
 ramp.style.background=gradient;
 for(const number of ticks){
  const mark=el('span');
  mark.style.left=(100*position(number))+'%';
  mark.textContent=number===ticks[0]?'≤'+number:number===ticks.at(-1)?'≥'+number:String(number);
  ramp.append(mark);
 }
 legend.append(rampTitle,ramp);
 sources.append(article,phanda,model);
 panel.append(summary,options,month,legend,report,context,indicator,retry,method,deepNote,windowNote,sources);
 host.replaceChildren(panel);
 let language,text,date,number,cache,pending,error,timer;
 let age=0,extent='all',lastReport;
 let hasRegional=true;
 const painter=createTemperaturePainter();
 let lastRangeKey,lastField;
 const monthIndex=()=>Number(slider.value)-1;
 const elapsedMonth=(start,elapsed)=>((start+Math.floor(elapsed/monthDuration))%months+months)%months;

 function loadCache(){
  if(cache)return Promise.resolve(cache);
  if(pending)return pending;
  error=false;
  pending=fetch(rasterURL).then(response=>{
   if(!response.ok)throw Error('Regional climate data unavailable');
   return response.arrayBuffer();
  }).then(buffer=>{cache=decodeRegionalTemperature(buffer);})
   .catch(()=>{error=true;})
   .finally(()=>{pending=null;refresh();requestDraw();});
  return pending;
 }

 function refresh(){
  const supported=age<=OLD_CLIMATE_LIMIT;
  const deep=age>55;
  hasRegional=!deep;
  modes[2].disabled=deep;
  mode.disabled=!supported;
  if(!supported)lastField=null;
  const enabled=supported&&mode.value!=='off';
  deepNote.hidden=!deep;
  deepNote.textContent=(deepMessage[language]??deepMessage.en)[Number(!supported)];
  month.hidden=!enabled||deep||mode.value!=='monthly';
  legend.hidden=!enabled;
  timeWindow.disabled=!enabled;
  indicator.hidden=!enabled||deep||Boolean(cache);
  indicator.textContent=error?text.unavailable:text.loading;
  retry.hidden=!enabled||deep||!error;
  play.disabled=!cache;
  slider.disabled=!cache;
  method.hidden=!enabled||deep;
  windowNote.hidden=!enabled||timeWindow.value==='0';
  play.textContent=timer?text.pause:text.play;
  monthText.textContent=date.format(dateFor(monthIndex()));
  slider.setAttribute('aria-valuetext',monthText.textContent);
  context.hidden=!enabled||age!==0;
  report.hidden=!enabled;
  if(!enabled)return;
  const range=temperatureWindow(age,Number(timeWindow.value),extent);
  const key=[language,range.younger,range.older].join('/');
  if(key===lastReport)return;
  lastReport=key;
  const stage=stageWeights(range);
  const globalMean=stage.reduce((sum,[[,,,median],weight])=>sum+median*weight,0);
  const dates=range.younger===range.older?number.format(age)+' Ma':
   number.format(range.older)+'–'+number.format(range.younger)+' Ma';
  const [, , , ,low,high]=stage[0][0];
  const spread=stage.length===1?' ('+text.percentile+' '+number.format(low)+'–'+number.format(high)+' °C)':'';
  report.textContent=text.actualWindow+' · '+dates+' · '+text.globalMean+' '+number.format(globalMean)+' °C'+spread;
 }

 function setLanguage(value){
  language=Object.hasOwn(strings,value)?value:'en';
  text=language==='el'?polytonicLocale(strings.el):strings[language];
  date=langDate(language);
  number=new Intl.NumberFormat(language,{maximumFractionDigits:2});
  summary.textContent=text.label;
  modeLabel.textContent=text.display;
  modes.forEach(option=>option.textContent=text[option.value]);
  windowLabel.textContent=text.extent;
  windows.forEach(option=>option.textContent=Number(option.value)?option.value+' Ma':text.instant);
  monthLabel.textContent=text.month;
  rampTitle.textContent=text.scale;
  method.textContent=text.method;
  context.textContent=text.early;
  windowNote.textContent=text.window;
  retry.textContent=text.retry;
  phanda.textContent=text.phanda;
  model.textContent=text.had;
  refresh();
 }

 function stop(){
  clearInterval(timer);
  timer=null;
 }
 function setFrame(selectedAge,selectedExtent){
  if(age===selectedAge&&extent===selectedExtent)return;
  age=selectedAge;
  extent=selectedExtent;
  if(age>55)stop();
  refresh();
  if(mode.value!=='off'&&hasRegional&&!cache&&!error)void loadCache();
 }
 function change(){
  if(mode.value!=='monthly')stop();
  if(mode.value!=='off'&&hasRegional)loadCache();
  refresh();
  requestDraw();
 }

 mode.addEventListener('change',change);
 timeWindow.addEventListener('change',change);
 slider.addEventListener('input',()=>{stop();refresh();requestDraw();});
 retry.addEventListener('click',()=>{loadCache();refresh();});
 play.addEventListener('click',()=>{
  if(timer)stop();
  else timer=setInterval(()=>{
   slider.value=String((monthIndex()+1)%months+1);
   refresh();
   requestDraw();
  },monthDuration*1000);
  refresh();
 });
 setLanguage(initialLanguage);

 return {
  setLanguage,setFrame,
  setMode(value){
   mode.value=value;
   change();
  },
  sample(point){
   if(lastField&&mode.value!=='off'&&(!hasRegional||mode.value!=='monthly'||cache))return temperatureAt(point,lastField);
  },
  paint(ctx,camera,options){
   const selectedAge=Math.max(0,options.age??0);
   const selectedExtent=options.extent??'all';
   setFrame(selectedAge,selectedExtent);
   if(age>OLD_CLIMATE_LIMIT||mode.value==='off'||hasRegional&&mode.value==='monthly'&&!cache)return;
   const range=temperatureWindow(age,Number(timeWindow.value),extent);
   const month=mode.value==='annual'||!hasRegional?null:monthIndex();
   const key=[range.younger,range.older,month,Boolean(cache)].join('/');
   if(key!==lastRangeKey){
    lastRangeKey=key;
    lastField=prepareTemperature(range,month,hasRegional?cache:null);
   }
   painter(ctx,camera,lastField);
  },
  async snapshot(){
   const chosenMode=mode.value;
   if(chosenMode==='off')return ()=>{};
   const chosenWindow=Number(timeWindow.value),chosenMonth=monthIndex();
   const selectedLanguage=language,copy=text,formatMonth=date,animate=Boolean(timer);
   await loadCache();
   const fieldCache=cache;
   if(chosenMode==='monthly'&&!fieldCache)throw Error(copy.unavailable);
   const draw=createTemperaturePainter();
   return (ctx,camera,{age,elapsed=0,extent})=>{
    if(age>OLD_CLIMATE_LIMIT)return;
    const activeMonth=chosenMode==='annual'||age>55?null:elapsedMonth(chosenMonth,animate?elapsed:0);
    const field=prepareTemperature(temperatureWindow(age,chosenWindow,extent),activeMonth,age>55?null:fieldCache);
    draw(ctx,camera,field);
    const label=activeMonth===null?copy.annual:formatMonth.format(dateFor(activeMonth));
    drawScale(ctx,camera,label,selectedLanguage);
   };
  },
 };
}
