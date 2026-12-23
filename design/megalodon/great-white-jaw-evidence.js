import {closingCapacity} from './great-white-jaw-contact.js';

const panel=document.querySelector('[data-jaw-evidence]');
const massInput=document.querySelector('[data-jaw-mass]');
const curveInput=document.querySelector('[data-jaw-curve]');
const cases=[5,15,25,35,45,55];
const positions=['anterior','posterior'];
const colors=['#ffba72','#76decb'];
const quotientColor='#d5bdff';
const font='13px system-ui, sans-serif';
const integer=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const decimal=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});

function smoothCurve(xs,ys) {
 const secants=ys.slice(1).map((y,i)=>(y-ys[i])/(xs[i+1]-xs[i]));
 const tangents=[secants[0]];
 for(let i=1;i<xs.length-1;i++){
  const left=secants[i-1],right=secants[i];
  tangents.push(left*right>0?2*left*right/(left+right):0);
 }
 tangents.push(secants.at(-1));
 return x=>{
  const left=Math.min(xs.length-2,Math.max(0,xs.findIndex(bound=>bound>x)-1));
  if(x>=xs.at(-1))return ys.at(-1);
  const span=xs[left+1]-xs[left],t=(x-xs[left])/span,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*ys[left]+(t3-2*t2+t)*span*tangents[left]+
   (-2*t3+3*t2)*ys[left+1]+(t3-t2)*span*tangents[left+1];
 };
}

function scaleMax(value) {
 const step=10**Math.floor(Math.log10(value))/2;
 return Math.ceil(value/step)*step;
}

function plot(canvas,series,measure,limit,gape) {
 const {width,height}=canvas.getBoundingClientRect();
 if(!width||!height)return;
 const dpr=Math.min(window.devicePixelRatio||1,2),drawing=canvas.getContext('2d');
 canvas.width=Math.round(width*dpr);
 canvas.height=Math.round(height*dpr);
 drawing.scale(dpr,dpr);
 const left=53,right=width-17,top=15,bottom=height-41;
 const x=angle=>left+(right-left)*(angle-5)/50;
 const y=value=>bottom-(bottom-top)*value/limit;
 drawing.font=font;
 drawing.lineWidth=1;
 drawing.textAlign='right';
 for(let tick=0;tick<=5;tick++){
  const value=limit*tick/5,py=y(value);
  drawing.strokeStyle='#c0dce134';
  drawing.beginPath();drawing.moveTo(left,py);drawing.lineTo(right,py);drawing.stroke();
  drawing.fillStyle='#cee3e7';drawing.fillText(integer.format(value),left-7,py+4);
 }
 drawing.textAlign='center';
 for(const angle of cases) drawing.fillText(`${angle}°`,x(angle),bottom+21);
 drawing.fillText('Gape angle',left+(right-left)/2,height-3);
 drawing.textAlign='left';drawing.fillText(measure,5,top-4);
 drawing.setLineDash([4,5]);drawing.strokeStyle='#dfebed78';
 drawing.beginPath();drawing.moveTo(x(gape),top);drawing.lineTo(x(gape),bottom);drawing.stroke();
 drawing.setLineDash([]);
 for(const line of series){
  drawing.strokeStyle=line.color;drawing.fillStyle=line.color;drawing.lineWidth=2.5;
  drawing.beginPath();
  for(let i=0;i<=200;i++){
   const angle=5+i/4;
   if(i)drawing.lineTo(x(angle),y(line.fit(angle)));
   else drawing.moveTo(x(angle),y(line.fit(angle)));
  }
  drawing.stroke();
  for(const [i,angle] of cases.entries()){
   drawing.beginPath();drawing.arc(x(angle),y(line.values[i]),2.8,0,Math.PI*2);drawing.fill();
  }
  drawing.beginPath();drawing.arc(x(gape),y(line.fit(gape)),4.4,0,Math.PI*2);drawing.fill();
 }
}

if(panel){
 const slider=panel.querySelector('[data-evidence-angle]');
 const title=panel.querySelector('[data-evidence-angle-value]');
 const force=panel.querySelector('[data-evidence-force]');
 const quotient=panel.querySelector('[data-evidence-quotient]');
 const readout=panel.querySelector('[data-evidence-readout]');
 const table=panel.querySelector('tbody');
 const display=()=>document.querySelector('[data-jaw-display]');
 function draw(){
  const mass=massInput.valueAsNumber;
  if(!Number.isFinite(mass)||mass<=0){
   readout.textContent='Enter a positive shark mass in the jaw controls.';
   return;
  }
  const gape=slider.valueAsNumber,curve=curveInput.value;
  const series=positions.map((position,i)=>{
   const values=cases.map(angle=>closingCapacity(angle,position,mass,curve));
   return {values,color:colors[i],fit:smoothCurve(cases,values)};
  });
  const values=series[0].values.map(value=>100*value/series[0].values[3]);
  const quotientFit=smoothCurve(cases,values);
  title.value=`${gape}°`;
  const formulation=curve==='constant'?'constant muscle force':'force–length response';
  readout.textContent=`${decimal.format(mass)} kg · ${formulation}. Anterior ${integer.format(series[0].fit(gape))} N · posterior ${integer.format(series[1].fit(gape))} N · BFQ₃₅ ${decimal.format(quotientFit(gape))}.`;
  plot(force,series,'N',scaleMax(Math.max(...series[1].values)),gape);
  plot(quotient,[{values,color:quotientColor,fit:quotientFit}],'BFQ₃₅',110,gape);
  table.replaceChildren(...cases.map((angle,i)=>{
   const row=document.createElement('tr');
   const numbers=[`${angle}°`,integer.format(series[0].values[i]),integer.format(series[1].values[i]),decimal.format(values[i])];
   numbers.forEach((number,j)=>{
    const cell=document.createElement(j?'td':'th');
    if(!j)cell.scope='row';
    cell.textContent=number;row.append(cell);
   });
   return row;
  }));
 }
 const stressButton=panel.querySelector('[data-evidence-open-stress]');
 let stressRequested=false;
 function activateStress() {
  const select=display();
  if(!stressRequested||select.disabled)return;
  stressRequested=false;
  select.value='vonMises';
  select.dispatchEvent(new Event('change',{bubbles:true}));
  select.focus({preventScroll:true});
 }
 stressButton.disabled=false;
 stressButton.addEventListener('click',()=>{
  stressRequested=true;
  document.querySelector('#great-white-jaw').scrollIntoView({block:'start'});
  activateStress();
 });
 const waitForViewer=new MutationObserver(activateStress);
 waitForViewer.observe(display(),{attributes:true,attributeFilter:['disabled']});
 for(const control of [slider,massInput,curveInput])control.addEventListener('input',draw);
 new ResizeObserver(draw).observe(panel.querySelector('.jaw-evidence-plots'));
 draw();
}
