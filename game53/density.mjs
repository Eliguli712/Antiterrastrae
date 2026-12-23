// An active sweep samples the simulated wet entities, never map destinations.
// Local +X is ahead. Azimuth is clockwise towards +Z; the bearing of the
// selected ray is drawn in gold. Returns are binned equally by solid azimuth.
import {fishPose,fishWater} from './ecology.mjs';
import {fishKind,zone} from './forage.mjs';
const radians=Math.PI/180;
const labels={
 zh:['鱼群回波','按 F 选水域，再回来查看分布。','全部鱼类','最近','相对方位','围猎','沙丁鱼','鲭形鱼','灯笼鱼','褶胸鱼','深海鳕','长尾鳕','深海鳗形鱼','未检出','上次探测','每扇区平均尾数'],
 en:['Shoal echoes','Press F, sound the water, then return here.','All fish','Nearest','Relative bearing','Hunt','Sardines','Mackerel','Lanternfish','Hatchetfish','Deep cod','Grenadiers','Deep eels','No returns','Last sweep','Mean count per sector'],
 de:['Schwarmechos','F drücken, ins Wasser klicken und hier auswerten.','Alle Fische','Nächster','Relativpeilung','Jagen','Sardinen','Makrelen','Laternenfische','Beilfische','Tiefseekabeljau','Grenadierfische','Tiefseeaale','Kein Echo','Letzte Ortung','Mittel je Sektor'],
 el:['Ηχώ κοπαδιού','Πάτησε F, επίλεξε νερό και επέστρεψε εδώ.','Όλα τα ψάρια','Πλησιέστερο','Σχετική διόπτευση','Κυνήγι','Σαρδέλες','Σκουμπριά','Μυκτοφίδες','Πελεκόψαρα','Γάδοι','Μακρουρίδες','Βαθύβια χέλια','Χωρίς ηχώ','Σάρωση','Μέσο πλήθος ανά τομέα'],
 nomoi:['Resonantias · Pisces','F · aqua · V','Omnes pisces','Proximus','Angulus','Venatio','Sardina','Scomber','Myctophidae','Sternoptychidae','Gadidae','Macrouridae','Anguilliformes','Nihil','Sonus','μ / sector']
};
export function sweep(s,origin,to){
 const w=fishWater(s),az=Math.atan2(to.z-origin.z,to.x-origin.x),hits=[];
 if(w.wet&&s.airHeight<=.1)for(let i=0;i<s.eco.absent.length;i++){
  const f=fishPose(s.eco,i,w);if(!f)continue;
  const x=f.x-origin.x,y=f.y-origin.y,z=f.z-origin.z,d=Math.hypot(x,y,z),angle=Math.atan2(z,x);
  // Broad listening lobe, longest range on the actual outgoing axis.
  if(d>12+15*((1+Math.cos(angle-az))/2)**2)continue;
  hits.push({id:i,x,y,z,d,angle,kind:fishKind(i,s),group:i%4})
 }
 return {hits:hits.sort((a,b)=>a.d-b.d),az,time:s.time,depth:s.depth,river:!!s.river}
}
// A sweep refers to one habitat and its local live IDs. A depth-band
// transition must never relabel the same returns as a different fish.
export function validScan(s){
 const scan=s.fishScan;
 return !!scan&&scan.river===!!s.river&&!s.crawling&&scan.time<=s.time&&
  zone(scan.depth)===zone(s.depth);
}
export function installDensity(s,active){
 const $=id=>document.getElementById(id),box=document.createElement('section');
 box.id='density';box.style.cssText='border-block:1px solid #86bbb855;padding:13px 0;margin:15px 0';
 box.innerHTML='<strong></strong><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><canvas width="300" height="300" style="width:min(144px,100%);height:auto"></canvas><div style="flex:1;min-width:132px"><p style="font-size:13px;white-space:pre-line"></p><select id="fishFocus" style="max-width:100%;background:#042431;color:#c5eae6;font:inherit;padding:6px;border:1px solid #638482;border-radius:8px"></select> <button id="fishHunt" type="button" style="margin:6px 0 0 5px;padding:8px 16px;background:#aff0dc;color:#032029;border-radius:18px;font:500 13px system-ui"></button></div></div>';
 const plan=$('plan'),dlg=$('channel');$('podState').before(box);
 const choice=$('fishFocus'),hunt=$('fishHunt'),c=box.querySelector('canvas'),g=c.getContext('2d');
 const words=()=>labels[$('language')?.value]||labels.en;
 function draw(data){
  const t=words(),f=Number(choice.value||-1),a=data?.hits.filter(v=>f<0||v.kind===f)||[],near=a[0],bins=new Uint16Array(12);
  g.clearRect(0,0,300,300);g.save();g.translate(150,150);g.strokeStyle='#74bac44d';
  for(let i=1;i<=3;i++){g.beginPath();g.arc(0,0,45*i,0,2*Math.PI);g.stroke()}
  for(const p of a)bins[Math.floor(((p.angle/radians+375)%360)/30)]++;
  const max=Math.max(1,...bins);
  for(let i=0;i<12;i++){
   let th=i*Math.PI/6-Math.PI/2;
   const r=134*Math.sqrt(bins[i]/max);
   g.beginPath();g.moveTo(0,0);g.arc(0,0,r,th-.245,th+.245);g.closePath();
   g.fillStyle='hsla('+(195-42*bins[i]/max)+',82%,60%,.35)';g.fill();
   g.beginPath();g.moveTo(0,0);g.lineTo(135*Math.cos(th-.262),135*Math.sin(th-.262));g.stroke()
  }
  if(data){g.strokeStyle='#f6d587';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(136*Math.sin(data.az),-136*Math.cos(data.az));g.stroke()}
  for(const p of a){g.fillStyle=p===near?'#ffd479':'#c8fffa';g.beginPath();g.arc(5*p.z,-5*p.x,p===near?6:2.3,0,2*Math.PI);g.fill()}
  g.fillStyle='#fff';g.beginPath();g.moveTo(0,-10);g.lineTo(6,6);g.lineTo(-6,6);g.fill();g.restore();
  box.querySelector('strong').textContent=t[0];
  box.querySelector('p').textContent=!data?t[1]:!near?t[13]:t[14]+' · '+a.length+'\n'+t[3]+' '+near.d.toFixed(1)+' m\n'+t[4]+' '+(near.angle/radians+360).toFixed(0)%360+'°\nμ '+(a.length/12).toFixed(2)+' · '+t[15];
  choice.hidden=hunt.hidden=!data;hunt.disabled=!near;hunt.textContent=t[5];c.setAttribute('aria-label',box.querySelector('p').textContent)
 }
 function update(){
  const data=validScan(s)?s.fishScan:null,t=words(),kinds=[...new Set(data?.hits.map(a=>a.kind))].sort();
  choice.replaceChildren(new Option(t[2],'-1'),...kinds.map(i=>new Option(t[6+i],String(i))));
  choice.value=String(kinds.includes(s.preyKind)?s.preyKind:-1);draw(data)
 }
 choice.onchange=()=>{s.preyKind=Number(choice.value);draw(s.fishScan);active()};
 hunt.onclick=()=>{s.preyKind=Number(choice.value);plan.value='hunt';plan.dispatchEvent(new Event('change'));dlg.close();active()};
 new MutationObserver(()=>{if(dlg.open)update()}).observe(dlg,{attributes:true,attributeFilter:['open']});
 for(const id of ['language','guideLanguage'])$(id)?.addEventListener('change',update);update();
 return (from,echo)=>{
  s.fishScan=sweep(s,from,echo.p);
  const t=words(),near=s.fishScan.hits[0],row=document.createElement('div');row.className='echo-data';
  row.textContent=t[0]+' '+s.fishScan.hits.length+' · '+(near?near.d.toFixed(1)+' m / '+(Math.round(near.angle/radians)+360)%360+'°':t[13])+' · V';
  $('echo-card').append(row);update()
 }
}
