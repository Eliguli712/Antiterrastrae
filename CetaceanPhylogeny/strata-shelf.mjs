import {polytonicGreek} from './greek-polytonic.mjs';
import {geologicalAge,geologicalName} from './geology-context.mjs';

const words = {
  en:['Show all stratigraphic labels','Periods','Epochs','Stages'],
  zh:['显示全部年代地层标签','纪','世','阶'],
  de:['Alle stratigrafischen Bezeichnungen anzeigen','Perioden','Epochen','Stufen'],
  el:['Εμφάνιση όλων των στρωματογραφικών ονομάτων','Περίοδοι','Εποχές','Βαθμίδες'],
};
words.el=words.el.map(polytonicGreek);
const ranks=['period','epoch','age'];

export function renderStrataShelf(host,{units,language,older,younger=0,onSelect}) {
  const details=host.querySelector('details')??document.createElement('details');
  const [label,...headings]=words[language]??words.en;
  const summary=document.createElement('summary');
  summary.textContent=label;
  details.replaceChildren(summary);
  for(const [index,rank] of ranks.entries()) {
    const included=units.filter(unit=>unit.rank===rank&&unit.younger<older&&unit.older>younger)
      .sort((a,b)=>b.older-a.older);
    if(!included.length)continue;
    const group=document.createElement('div');group.className='strata-shelf-group';
    const heading=document.createElement('h3');heading.textContent=headings[index];group.append(heading);
    const buttons=document.createElement('div');
    for(const unit of included) {
      const button=document.createElement('button');button.type='button';
      button.textContent=geologicalName(unit,language);
      button.dataset.stratum=unit.id;
      const age=geologicalAge(unit,language);
      button.title=age;
      const lifespan=document.createElement('small');lifespan.textContent=age;button.append(lifespan);
      button.style.borderInlineStartColor=unit.color;
      button.addEventListener('click',()=>onSelect(unit));
      buttons.append(button);
    }
    group.append(buttons);details.append(group);
  }
  if(!details.isConnected)host.append(details);
}

const standard = {
 en:{heading:'International chronostratigraphy',ranks:['System / Period','Series / Epoch','Stage / Age'],
  overview:'Full span',time:'Geological time',chart:'ICS standard chart'},
 zh:{heading:'全球年代地层',ranks:['系／纪','统／世','阶／期'],overview:'完整年代',time:'地质年代',chart:'ICS 国际标准表'},
 de:{heading:'Internationale Chronostratigraphie',ranks:['System / Periode','Serie / Epoche','Stufe / Alter'],
  overview:'Gesamter Zeitraum',time:'Geologische Zeit',chart:'Internationale ICS-Tabelle'},
 el:{heading:'Διεθνής χρονοστρωματογραφία',ranks:['Σύστημα / Περίοδος','Σειρά / Εποχή','Βαθμίδα / Ηλικία'],
  overview:'Πλήρες διάστημα',time:'Γεωλογικός χρόνος',chart:'Διεθνής πίνακας ICS'},
};
standard.el=Object.fromEntries(Object.entries(standard.el).map(([key,value])=>[
 key,Array.isArray(value)?value.map(polytonicGreek):polytonicGreek(value),
]));
const chartLink='https://stratigraphy.org/ICSchart/ChronostratChart2026-06.pdf';
const axes=new WeakMap();
const element=(tag,text,className)=>{
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 if(className)node.className=className;
 return node;
};
const covers=(unit,age)=>age<=unit.older&&(age>unit.younger||(age===0&&unit.younger===0));
const numericalAge=(value,language,scale)=>new Intl.NumberFormat(language,{maximumFractionDigits:4}).format(value*scale);
const intervalName=(unit,language)=>geologicalName(unit,language);

export function standardBandGeometry(unit,older,younger){
 const start=Math.min(older,unit.older),end=Math.max(younger,unit.younger);
 if(!(start>end))return null;
 const span=older-younger;
 return {start,end,left:100*(older-start)/span,right:100*(end-younger)/span};
}

export function renderStandardStrata(host,{units,language,older,younger=0,onSelect}){
 if(!host)return;
 const previous=axes.get(host);
 const model={age:previous?.age,view:previous?.view??'full'};
 axes.set(host,model);
 if(!units.length||!(older>younger)){host.replaceChildren();return;}

 const labels=standard[language]??standard.en;
 const exterior=element('section',null,'standard-strata');
 const header=element('header');
 const heading=element('h3',labels.heading);
 const source=element('a',labels.chart);
 source.href=chartLink;source.target='_blank';source.rel='noopener';
 const detailOptions=units.filter(unit=>['Quaternary','Holocene'].includes(unit.id)&&unit.younger===younger&&unit.older<older);
 header.append(heading,source);
 const view=element('select');
 view.setAttribute('aria-label',labels.time);
 view.add(new Option(labels.overview,'full'));
 for(const unit of detailOptions)view.add(new Option(intervalName(unit,language)+' · '+geologicalAge(unit,language),unit.id));
 view.value=detailOptions.some(unit=>unit.id===model.view)?model.view:'full';
 if(detailOptions.length)header.append(view);
 const scroll=element('div',null,'standard-strata-scroll');
 const body=element('div',null,'standard-strata-body');
 const selected=element('p',null,'standard-strata-current');
 selected.hidden=true;
 scroll.append(body);
 exterior.append(header,scroll,selected);
 host.replaceChildren(exterior);

 function draw(){
  model.view=view.value;
  const viewOlder=detailOptions.find(unit=>unit.id===model.view)?.older??older;
  const span=viewOlder-younger;
  const scale=viewOlder<=.1?1000:1;
  const displayUnit=scale===1000?'ka':'Ma';
  const axisPosition=value=>100*(viewOlder-value)/span;
  const rows=[],buttons=[],tracks=[];
  for(const [index,rank] of ranks.entries()){
   const intervals=units.filter(unit=>unit.rank===rank&&unit.younger<viewOlder&&unit.older>younger)
    .sort((a,b)=>b.older-a.older);
   if(!intervals.length)continue;
   const row=element('div',null,'standard-strata-row');
   const title=element('span',labels.ranks[index],'standard-strata-label');
   const track=element('div',null,'standard-strata-track');
   track.setAttribute('role','group');
   track.setAttribute('aria-label',labels.ranks[index]);
   const line=element('i',null,'standard-strata-marker');
   line.setAttribute('aria-hidden','true');
   tracks.push(line);
   for(const unit of intervals){
    const geometry=standardBandGeometry(unit,viewOlder,younger);
    const label=intervalName(unit,language),bounds=geologicalAge(unit,language);
    const button=element('button',null,'standard-strata-band');
    button.type='button';button.dataset.unit=unit.id;button.title=label+' · '+bounds;
    button.setAttribute('aria-label',labels.ranks[index]+' · '+button.title);
    button.style.setProperty('--offset',geometry.left+'%');
    button.style.setProperty('--remaining',geometry.right+'%');
    button.style.setProperty('--stratum-color',unit.color);
    button.append(element('span',label),element('small',bounds));
    button.addEventListener('click',()=>onSelect?.(unit,{midpoint:(geometry.start+geometry.end)/2,older:geometry.start,younger:geometry.end}));
    track.append(button);
    buttons.push([unit,button]);
   }
   track.append(line);
   row.append(title,track);rows.push(row);
  }
  const footer=element('div',null,'standard-strata-row standard-strata-axis');
  footer.append(element('span',displayUnit,'standard-strata-label'));
  const ticks=element('div',null,'standard-strata-ticks');
  const increment=span>40?5:span>15?2.5:span>5?1:span>1?.5:span>.1?.1:.002;
  const ages=[viewOlder];
  for(let n=Math.floor((viewOlder+1e-12)/increment);n*increment>younger;n--){
   const age=n*increment;
   if(viewOlder-age>span*.04&&age-younger>span*.04)ages.push(age);
  }
  ages.push(younger);
  for(const [index,age] of ages.entries()){
   const tick=element('span',numericalAge(age,language,scale));
   tick.style.insetInlineStart=axisPosition(age)+'%';
   if(index===0)tick.className='first';
   if(index===ages.length-1)tick.className='last';
   ticks.append(tick);
  }
  footer.append(ticks);rows.push(footer);
  body.replaceChildren(...rows);
  Object.assign(model,{buttons,tracks,viewOlder,younger,selected,language});
  markStandardStrata(host,model.age);
 }
 view.addEventListener('change',draw);
 draw();
}

export function markStandardStrata(host,age){
 const model=axes.get(host);
 if(!model?.tracks)return;
 model.age=age;
 const visible=Number.isFinite(age)&&age<=model.viewOlder&&age>=model.younger;
 const fraction=visible?(model.viewOlder-age)/(model.viewOlder-model.younger):0;
 for(const line of model.tracks){
  line.hidden=!visible;
  if(visible)line.style.insetInlineStart='clamp(1px, '+(100*fraction)+'%, calc(100% - 1px))';
 }
 const active=[];
 for(const [unit,button] of model.buttons){
  const current=visible&&covers(unit,age);
  if(current){
   if(!button.hasAttribute('aria-current'))button.setAttribute('aria-current','true');
   active.push(unit);
  }else if(button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
 }
 model.selected.hidden=!visible;
 if(visible){
  const scale=model.viewOlder<=.1?1000:1;
  const summary=[numericalAge(age,model.language,scale)+(scale===1000?' ka':' Ma'),
   ...active.map(unit=>intervalName(unit,model.language))].join(' · ');
  if(model.selected.textContent!==summary)model.selected.textContent=summary;
 }
}
