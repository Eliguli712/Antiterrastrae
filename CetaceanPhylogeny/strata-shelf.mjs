import {geologicalName} from './geology-context.mjs';

const words = {
  en:['Show all stratigraphic labels','Periods','Epochs','Stages'],
  zh:['显示全部年代地层标签','纪','世','阶'],
  de:['Alle stratigrafischen Bezeichnungen anzeigen','Perioden','Epochen','Stufen'],
  el:['Εμφάνιση όλων των στρωματογραφικών ονομάτων','Περίοδοι','Εποχές','Βαθμίδες'],
};
const ranks=['period','epoch','age'];

export function renderStrataShelf(host,{units,language,older,younger=0,onSelect}) {
  const details=host.querySelector('details')??document.createElement('details');
  const [label,...headings]=words[language]??words.en;
  const summary=document.createElement('summary');
  summary.textContent=label;
  details.replaceChildren(summary);
  const number=new Intl.NumberFormat(language,{maximumFractionDigits:4});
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
      const age=`${number.format(unit.older)}–${number.format(unit.younger)} Ma`;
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
