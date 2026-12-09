import {getFossilRange,placementKey} from './recent-placement.mjs';
import {localTaxonName} from './taxon-labels.mjs';

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export class PlacementLayer {
 constructor(host,onSelect){
  this.host=host;
  this.onSelect=onSelect;
  this.rows=[];
 }

 set(rows,view,copy){
  const nodes=new Map(view.nodes.map(node=>[node.data.id,node]));
  this.rows=rows.flatMap(row=>{
   const anchor=nodes.get(row.anchorId);
   if(!anchor)return [];
   const name=row.record.latinName;
   const button=document.createElement('button');
   button.type='button';
   button.textContent=row.status==='native'?'◆':row.index;
   button.hidden=true;
   button.dataset.placementMarker=name;
   button.dataset.placementStatus=row.status;
   button.dataset.placementRelation=row.relation;
   button.dataset.anchor=anchor.data.id;
   button.title=`${localTaxonName(name,document.documentElement.lang)} · ${copy[row.relation]}`;
   button.setAttribute('aria-label',button.title);
   button.addEventListener('click',()=>this.onSelect(row));
   return [{row,anchor,button}];
  });
  this.host.replaceChildren(...this.rows.map(item=>item.button));
 }

 select(name){
  this.selected=placementKey(name);
  for(const {row,button} of this.rows)button.setAttribute('aria-pressed',String(placementKey(row.record.latinName)===this.selected));
 }

 draw(renderer){
  if(!this.rows.length)return;
  const {ctx:c,view,w,h}=renderer;
  const placed=[];
  const sorted=[...this.rows].sort((a,b)=>Number(b.button.getAttribute('aria-pressed')==='true')-Number(a.button.getAttribute('aria-pressed')==='true'));
  c.save();
  c.globalAlpha=1;
  for(const item of sorted){
   const {row,anchor,button}=item;
   const p=row.incoming&&anchor.parent?renderer.frontier(anchor,.8):renderer.point(anchor);
   if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>w||p.y<106||p.y>h-48){button.hidden=true;continue;}
   const range=renderer.meta.dated?getFossilRange(row):null;
   const agePoint=age=>{
    const progress=clamp(1-age/view.maxAge,0,1);
    if(view.kind==='radial')return renderer.xy(Math.cos(anchor.angle)*view.radius*progress,Math.sin(anchor.angle)*view.radius*progress);
    return renderer.xy(view.width*progress,anchor.py);
   };
   const known=range&&row.status!=='native'&&view.maxAge>0&&range[1]<=view.maxAge;
   const center=known?agePoint((range[0]+range[1])/2):p;
   const q=collisionFree(placed,center,w,h);
   placed.push(q);
   button.style.left=q.x+'px';button.style.top=q.y+'px';button.hidden=false;
   const selected=button.getAttribute('aria-pressed')==='true';
   c.strokeStyle=selected?'#ffd890':'#cda368';c.lineWidth=selected?1.85:1;
   c.setLineDash(row.status==='native'?[]:[3,3]);
   c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.stroke();
   if(known){
    const a=agePoint(range[0]),b=agePoint(range[1]);
    c.setLineDash([]);c.lineWidth=selected?4:2.25;c.lineCap='round';
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
   }
  }
  c.restore();
 }
}

function collisionFree(placed,center,width,height){
 const pos=(x,y)=>({x:clamp(x,16,width-16),y:clamp(y,124,height-65)});
 const first=pos(center.x+13,center.y-16);
 if(placed.every(p=>Math.hypot(first.x-p.x,first.y-p.y)>28))return first;
 for(const step of [31,55,79,104,130]){
  for(let slot=0;slot<12;slot++){
   const angle=slot*Math.PI/6-Math.PI/2;
   const option=pos(center.x+step*Math.cos(angle),center.y+step*Math.sin(angle));
   if(placed.every(p=>Math.hypot(option.x-p.x,option.y-p.y)>28))return option;
  }
 }
 return first;
}
