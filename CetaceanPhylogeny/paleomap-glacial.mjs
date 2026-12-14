export const glacialWindow={younger:0,older:5.32};
export const deglacialWindow={younger:0,older:.040};

const copy={
 en:['Glacial–interglacial cycles','Chart span','Select a marine isotope stage','Marine isotope stage','Source age','Benthic δ¹⁸O','Global sea-level reconstruction','Published 95% interval','Outside this record','The LR04 stack reflects both global ice volume and deep-ocean temperature. Sea-level values are global model estimates. The dated local shorelines follow their own data.','Last 40 ka','Last 798 ka','Last 5.32 Ma','Event ages'],
 zh:['冰期—间冰期旋回','图表时间范围','选择海洋同位素阶段','海洋同位素阶段','源记录年代','底栖 δ¹⁸O','全球海平面重建','原始 95% 区间','超出记录范围','LR04 同时反映全球陆冰体积和深海温度。海平面曲线是全球重建值。区域古岸线仍以当地数据为准。','最近 4 万年','最近 79.8 万年','最近 532 万年','冰期事件'],
 de:['Glazial–interglaziale Zyklen','Zeitraum der Grafik','Marines Isotopenstadium wählen','Marines Isotopenstadium','Alter im Datensatz','Benthisches δ¹⁸O','Globale Meeresspiegelrekonstruktion','Publiziertes 95-%-Intervall','Außerhalb der Datenreihe','LR04 enthält Signale des globalen Eisvolumens und der Tiefseetemperatur. Die Meeresspiegelkurve ist eine globale Rekonstruktion. Regionale Küstenlinien folgen den lokalen Daten.','Letzte 40 ka','Letzte 798 ka','Letzte 5,32 Ma','Klimaphasen'],
 el:['Παγετώδεις καὶ μεσοπαγετώδεις κύκλοι','Χρονικὸ εὖρος','Ἐπιλέξτε θαλάσσιο ἰσοτοπικὸ στάδιο','Θαλάσσιο ἰσοτοπικὸ στάδιο','Ἡλικία καταγραφῆς','Βενθικὸ δ¹⁸O','Παγκόσμια ἀνασύσταση στάθμης θαλάσσης','Δημοσιευμένο διάστημα 95%','Ἐκτὸς καταγραφῆς','Ἡ σειρά LR04 ἀντανακλᾷ τὸν παγκόσμιο ὄγκο πάγου καὶ τὴ θερμοκρασία βαθέων ὑδάτων. Ἡ στάθμη προέρχεται ἀπὸ παγκόσμια ἀνασύσταση.','Τελευταῖα 40 ka','Τελευταῖα 798 ka','Τελευταῖα 5,32 Ma','Κλιματικὰ συμβάντα'],
};
const events=[
 {range:[19,26.5],name:['Last Glacial Maximum','末次盛冰期','Letztes glaziales Maximum','Μέγιστο τελευταίας παγετώσεως'],source:'https://doi.org/10.1126/science.1172873'},
 {range:[11.653,12.846],name:['Greenland Stadial 1 (Younger Dryas)','格陵兰冰阶 1（新仙女木期）','Grönland-Stadial 1 (Jüngere Dryas)','Στάδιο Γροιλανδίας 1'],source:'https://doi.org/10.1016/j.quascirev.2014.09.007'},
 {range:[700,1250],name:['Mid-Pleistocene Transition','中更新世转型','Mittelpleistozäner Übergang','Μετάβασις Μέσου Πλειστοκαίνου'],source:'https://doi.org/10.1016/j.quascirev.2006.07.008'},
];
const langIndex={en:0,zh:1,de:2,el:3};
const make=(type,value='')=>Object.assign(document.createElement(type),{textContent:value});
const anchor=(text,url)=>Object.assign(make('a',text),{href:url,target:'_blank',rel:'noopener'});
const file=new URL('./data/paleomap/glacial-cycles.json',import.meta.url);

function closest(records,age){
 if(age<records[0][0]||age>records.at(-1)[0])return null;
 let first=0,last=records.length-1;
 while(last-first>1){
  const mid=(first+last)>>1;
  if(records[mid][0]>age)last=mid;
  else first=mid;
 }
 return age-records[first][0]<=records[last][0]-age?records[first]:records[last];
}

function stageAt(stages,age){
 return stages.find(([name,younger,older])=>younger<=age&&age<older)??(age===5320?stages.at(-1):null);
}

function chart(canvas,points,span,age,{title,line,variation,values,language}){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height)return;
 const ratio=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
 const ctx=canvas.getContext('2d');
 ctx.scale(ratio,ratio);
 const left=41,right=width-13,top=21,bottom=height-25;
 const x=ka=>left+(1-ka/span)*(right-left);
 const visible=points.filter(([ka])=>ka<=span+5);
 if(visible.length<2)return;
 const [valuesMin,valuesMax]=values;
 const y=value=>bottom-(value-valuesMin)/(valuesMax-valuesMin)*(bottom-top);
 const number=new Intl.NumberFormat(language,{maximumFractionDigits:2});
 ctx.fillStyle='#bdd3d8';ctx.font='11px system-ui';
 ctx.fillText(title,left,13);
 for(const value of [valuesMin,(valuesMin+valuesMax)/2,valuesMax]){
  ctx.fillText(number.format(value),3,y(value)+3);
  ctx.strokeStyle='#31515d';ctx.beginPath();ctx.moveTo(left,y(value));ctx.lineTo(right,y(value));ctx.stroke();
 }
 for(const fraction of [0,.25,.5,.75,1]){
  const ka=span*fraction;
  ctx.textAlign=fraction===0?'right':fraction===1?'left':'center';
  ctx.fillText(number.format(ka)+(fraction===0?' ka':''),x(ka),height-7);
 }
 const edge=(series,read)=>{
  for(const row of series)ctx.lineTo(x(row[0]),y(read(row)));
 };
 ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
 const [start]=visible;
 ctx.beginPath();ctx.moveTo(x(start[0]),y(variation[0](start)));
 edge(visible,variation[0]);edge([...visible].reverse(),variation[1]);ctx.closePath();
 ctx.fillStyle=line+'39';ctx.fill();
 ctx.beginPath();ctx.moveTo(x(start[0]),y(start[1]));edge(visible,row=>row[1]);
 ctx.strokeStyle=line;ctx.lineWidth=1.6;ctx.stroke();
 if(age<=span){
  ctx.beginPath();ctx.moveTo(x(age),top);ctx.lineTo(x(age),bottom);ctx.strokeStyle='#ffd38b';ctx.lineWidth=1;ctx.stroke();
 }
 ctx.restore();
}

const iceCopy={
 en:['Show regional ice margins','Main · minimum · maximum outlines','Displayed ages are the nearest published slices (2.5 km display simplification).'],
 zh:['显示区域冰盖边界','主方案边界 · 最小范围 · 最大范围','显示最近的原始年代切片，地图线条简化容差为 2.5 公里。'],
 de:['Regionale Eisränder anzeigen','Haupt-, Minimal- und Maximalausdehnung','Angezeigt werden die nächstgelegenen veröffentlichten Zeitschnitte. Darstellungsvereinfachung 2,5 km.'],
 el:['Περιφερειακὰ ὅρια πάγου','Κύρια, ἐλάχιστα καὶ μέγιστα ὅρια','Προβάλλεται ἡ πλησιεστέρα δημοσιευμένη τομή.'],
};
export function mountGlacialCycles(host,{onPick,onWindow,onIceChange,iceInfo}){
 const details=make('details'),summary=make('summary'),panel=make('div');
 const spanText=make('span'),span=document.createElement('select'),spanLabel=make('label');
 const stageLabel=make('label'),stageText=make('span'),stage=document.createElement('select');
 const isotope=make('canvas'),sea=make('canvas'),readout=make('p'),note=make('p'),links=make('div');
 const milestones=make('div'),milestoneHeading=make('span');
 const quickAge=make('div');
 const iceInput=document.createElement('input'),iceLabel=make('label'),iceName=make('span');
 const iceStatus=make('p'),iceSources=make('p');
 iceInput.type='checkbox';iceInput.checked=true;iceInput.id='show-regional-ice';
 iceInput.setAttribute('aria-describedby','glacial-ice-availability');iceLabel.className='check';
 const iceUnavailable=make('p');iceUnavailable.className='muted fine layer-availability';iceUnavailable.id='glacial-ice-availability';iceUnavailable.hidden=true;
 iceLabel.append(iceInput,iceName);iceStatus.className='fine muted';iceSources.className='fine';
 iceInput.addEventListener('change',()=>{onIceChange();schedule();});
 for(const block of [isotope,sea])block.className='glacial-chart';
 readout.className='glacial-readout';note.className='fine muted';
 links.className='glacial-links';milestones.className='glacial-milestones';quickAge.className='glacial-quick';
 spanLabel.append(spanText,span);stageLabel.append(stageText,stage);
 panel.append(spanLabel,stageLabel,readout,isotope,sea,quickAge,milestoneHeading,milestones,iceLabel,iceUnavailable,iceSources,iceStatus,note,links);
 details.append(summary,panel);host.append(details);
 let data, request, active=false, language='en', age=0, limit=798, lastLanguage, redraw, lastWindow;
 let lastFocus=-1;
 const phrases=()=>copy[language]??copy.en;

 function makeOptions(){
  const locale=langIndex[language]??0;
  const words=phrases();
  summary.textContent=words[0];spanText.textContent=words[1];stageText.textContent=words[2];note.textContent=words[9];
  milestoneHeading.textContent=words[13];
  iceName.textContent=(iceCopy[language]??iceCopy.en)[0];
  span.replaceChildren(...[40,798,5320].map((value,i)=>new Option(words[10+i],String(value))));
  span.value=String(limit);
  const translate=value=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(value);
  stage.replaceChildren(new Option('—',''),...(data?.stages??[]).map(([name,young,old])=>
   new Option('MIS '+name+' · '+translate(young)+'–'+translate(old)+' ka',name)));
  quickAge.replaceChildren(...(data?.peaks??[]).map(([name,ka])=>{
   const button=make('button','MIS '+name+' · '+ka+' ka');
   button.type='button';button.addEventListener('click',()=>onPick(ka/1000));
   return button;
  }));
  milestones.replaceChildren(...events.map(({range,name,source})=>{
   const item=make('div');
   const button=make('button',name[locale]+' · '+range.map(translate).join('–')+' ka');
   button.type='button';button.addEventListener('click',()=>onPick((range[0]+range[1])/2000));
   item.append(button,anchor(language==='zh'?'原始研究':'DOI',source));
   return item;
  }));
  links.replaceChildren(anchor('LR04 δ¹⁸O',data?.sources.lr04.data??'https://www.ncei.noaa.gov/access/paleo-search/study/5847'),
   anchor('LR04 MIS',data?.sources.boundaries.data??'https://www.lorraine-lisiecki.com/stack.html'),
   anchor('Spratt & Lisiecki',data?.sources.seaLevel.paper??'https://doi.org/10.5194/cp-12-1079-2016'),
   anchor('NOAA',data?.sources.seaLevel.data??'https://www.ncei.noaa.gov/access/paleo-search/study/19982'));
  isotope.setAttribute('aria-label',words[5]);isotope.setAttribute('role','img');
  sea.setAttribute('aria-label',words[6]);sea.setAttribute('role','img');
  lastLanguage=language;
 }

 function draw(){
  redraw=undefined;
  if(!details.open||!data)return;
  const ka=1000*age, labels=phrases();
  const sample=closest(data.lr04,ka),level=closest(data.seaLevel,ka),period=stageAt(data.stages,ka);
  const number=new Intl.NumberFormat(language,{maximumFractionDigits:2});
  const format=value=>number.format(value);
  stage.value=period?.[0]??'';
  const line1=period?labels[3]+' · MIS '+period[0]+' · '+format(period[1])+'–'+format(period[2])+' ka':labels[8];
  const line2=sample?labels[5]+' · '+format(sample[1])+' ± '+format(sample[2])+' ‰ · '+labels[4]+' '+format(sample[0])+' ka':'';
  const [_,style,disclosure]=iceCopy[language]??iceCopy.en;
  const ice=iceInput.checked&&!iceInput.disabled?iceInfo(age):[];
  iceSources.replaceChildren(...ice.map(({id,url,ageKa,license})=>anchor(id+' · '+format(ageKa)+' ka · '+license,url)));
  iceStatus.textContent=ice.length?style+' · '+disclosure:'';
  const line3=level?labels[6]+' · '+format(level[1])+' m · '+labels[7]+' '+format(level[2])+'–'+format(level[3])+' m · '+format(level[0])+' ka':'';
  readout.replaceChildren(...[line1,line2,line3].filter(Boolean).map(value=>make('span',value)));
  chart(isotope,data.lr04,limit,ka,{language,title:labels[5]+' (‰)',line:'#a9def9',variation:[point=>point[1]-point[2],point=>point[1]+point[2]],values:[2,5.5]});
  sea.hidden=limit>798;
  if(!sea.hidden)chart(sea,data.seaLevel,limit,ka,{language,title:labels[6]+' (m)',line:'#84e6c9',variation:[point=>point[2],point=>point[3]],values:[-180,40]});
 }

 function schedule(){
  if(details.open&&!redraw)redraw=requestAnimationFrame(draw);
 }
 function update(newAge,lang,{windowActive=false,short=false}={}){
  windowActive=Boolean(windowActive);
  if(windowActive&&!active)details.open=true;
  if(short&&limit!==40){limit=40;span.value=String(limit);}
  active=windowActive;
  age=newAge;language=lang;
  const ka=age*1000;
  if(ka<=5320&&ka>limit){limit=ka>798?5320:798;span.value=String(limit);}
  if(lastLanguage!==language){makeOptions();schedule();}
  const bucket=Math.round(ka*2);
  if(bucket!==lastFocus||lastWindow!==limit){
   lastFocus=bucket;lastWindow=limit;
   schedule();
  }
 }
 details.addEventListener('toggle',()=>{
  if(!details.open)return;
  if(!request){
   request=fetch(file).then(response=>{
    if(!response.ok)throw Error(String(response.status));
    return response.json();
   }).then(value=>{data=value;makeOptions();schedule();}).catch(()=>{request=null;});
  }
  schedule();
 });
 span.addEventListener('change',()=>{
  limit=Number(span.value);
  onWindow(limit);schedule();
 });
 stage.addEventListener('change',()=>{
  const interval=data?.stages.find(([name])=>name===stage.value);
  if(interval)onPick((interval[1]+interval[2])/2000);
 });
 for(const surface of [isotope,sea]){
  surface.addEventListener('click',event=>{
   if(!data)return;
   const bounds=surface.getBoundingClientRect();
   const fraction=Math.max(0,Math.min(1,(event.clientX-bounds.left-41)/(bounds.width-54)));
   onPick((1-fraction)*limit/1000);
  });
 }
 new ResizeObserver(schedule).observe(panel);
 makeOptions();
 return {
  update,refresh:schedule,
  setIceAvailable(available,reason){
   const changed=iceInput.disabled===available;
   iceInput.disabled=!available;
   iceUnavailable.hidden=available;
   if(!available&&iceUnavailable.textContent!==reason)iceUnavailable.textContent=reason;
   if(changed)schedule();
  },
  setIceVisible(visible){
   iceInput.checked=Boolean(visible);
   onIceChange();
   schedule();
  },
  iceEnabled:()=>iceInput.checked,
 };
}
