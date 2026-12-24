import {circulation,cyclones} from './ocean-circulation.mjs';
import {elevation} from './ocean.mjs';
const words=[
 ['洋流','季风演示','飓风演示','表层流向','气旋','风速','浪高','陆架','季风','模拟海况','查看洋流箭头与气旋，点海面可读数。'],
 ['Currents','Monsoon study','Hurricane study','Surface drift','Cyclone','Wind','Waves','Shelf','Monsoon','Simulated sea','Select water to read local conditions.'],
 ['Strömung','Monsunmodell','Hurrikanmodell','Oberflächenstrom','Zyklon','Wind','Wellen','Schelf','Monsun','Simulierte See','Für Messwerte auf das Wasser tippen.'],
 ['Ρεύματα','Μοντέλο μουσώνα','Μοντέλο τυφώνα','Επιφανειακό ρεύμα','Κυκλώνας','Άνεμος','Κύματα','Υφαλοκρηπίδα','Μουσώνας','Προσομοίωση','Επιλέξτε το νερό για τοπικές τιμές.'],
 ['Il cursus','Monsunus · figura','Typhon · figura','Il cursus','Typhon','Anemo','Undas','Platea','Monsunus','Mare · figura','Elige il punctum.']
];
// Localize before measuring, so the outline and the filled glyphs, label
// collision checks and selection readouts always use the same strings.
const regionNames={
 en:['Open sea','Vents','Kelp','NW Pacific','Southern Ridge','North Atlantic','Indian Ocean','Amazon','Yangtze','Nile'],
 de:['Hochsee','Thermalquellen','Seetang','Nordwestpazifik','Südrücken','Nordatlantik','Indischer Ozean','Amazonas','Jangtse','Nil'],
 el:['Πέλαγος','Θερμές πηγές','Φύκια','ΒΔ Ειρηνικός','Νότια ράχη','Βόρειος Ατλαντικός','Ινδικός Ωκεανός','Αμαζόνιος','Γιανγκτσέ','Νείλος'],
 nomoi:['Mare','Le fonte','Alga','Pacificus borealis','Dorsum australe','Atlanticus borealis','Indicus','Amazon','Yangtze','Nilus']
};
export function chartPlaces(places){
 const names=regionNames[document.getElementById('language')?.value];
 return names?places.map((p,i)=>({...p,name:names[i]||p.name})):places;
}
const clamp=x=>Math.max(0,Math.min(1,x));
export function chartClimate(controls,map,s,redraw){
 const button=document.createElement('button'),status=document.createElement('div'),weather=document.getElementById('weatherMode');
 const monsoon=new Option('','monsoon'),cyclone=new Option('','cyclone');
 if(weather)weather.append(monsoon,cyclone);
 button.id='mapCurrents';button.type='button';button.setAttribute('aria-pressed','false');controls.append(button);
 status.id='currentReading';status.hidden=true;status.style.cssText='font-size:12px;line-height:1.65;margin:.4em 0;color:#c6e8ea;font-variant-numeric:tabular-nums';
 const legend=document.createElement('span'),eye=document.createElement('span'),reading=document.createElement('span');
 legend.style.color='#81f7e3';eye.style.color='#ffbb85';status.append(legend,eye,reading);map.after(status);
 const translate=()=>{
  const lang=document.getElementById('language')?.value||'zh';
  const w=words[Math.max(0,['zh','en','de','el','nomoi'].indexOf(lang))];
  button.textContent=w[0];button.title=w[10];monsoon.textContent=w[1];cyclone.textContent=w[2];
  legend.textContent='↗ '+w[3]+'　';eye.textContent='◎ '+w[4]+'　';return w;
 };
 let w=translate();
 for(const id of ['language','guideLanguage'])document.getElementById(id)?.addEventListener('change',()=>{w=translate();redraw()});
 button.onclick=()=>{
  status.hidden=!status.hidden;
  button.setAttribute('aria-pressed',String(!status.hidden));
  button.style.background=status.hidden?'':'#a8e7de';button.style.color=status.hidden?'':'#042535';
  redraw();
 };
 return function layer(target){
  if(status.hidden)return null;
  const {lon,lat}=target??s,time=s.time,weatherMode=s.weatherMode;
  const storms=cyclones(time,weatherMode,s.stormAnchor);
  const sample=(lon,lat)=>circulation({lon,lat,time,weatherMode,epochShift:s.epochShift,depth:0},storms);
  const c=sample(lon,lat);
  const degrees=Math.round(Math.atan2(c.east,c.north)*180/Math.PI+360)%360;
  reading.textContent=w[9]+' · '+Math.hypot(c.east,c.north).toFixed(2)+' m/s '+degrees+'°  ·  '+w[5]+' '+c.wind.toFixed(1)+' m/s  ·  '+w[6]+' '+c.height.toFixed(1)+' m'+(c.shelf>.52?'  ·  '+w[7]:'')+(Math.abs(c.monsoon)>.4?'  ·  '+w[8]:'');
  return (g,point,geo,cw,ch)=>{
   g.save();g.lineJoin=g.lineCap='round';g.lineWidth=1.25;
   const step=Math.max(24,Math.round(Math.sqrt(cw*ch/475)));
   for(let j=0,y=step*.5;y<ch;j++,y+=step)for(let x=step*(j%2?.8:.3);x<cw;x+=step){
    const p=geo(x,y);if(!p||Math.abs(p[1])>85||elevation(...p)>-2)continue;
    const q=sample(...p),speed=Math.hypot(q.east,q.north);
    const end=point(p[0]+.02*q.east/Math.max(.08,Math.cos(p[1]*Math.PI/180)),p[1]+.02*q.north);
    const dx=end[0]-x,dy=end[1]-y,d=Math.hypot(dx,dy);
    if(!(d>.00001&&d<step)||speed<.035)continue;
    const length=Math.min(.68*step,5+15*speed);
    const coast=geo(x+length*dx/d,y+length*dy/d);
    if(!coast||elevation(...coast)>-1)continue;
    g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
    g.strokeStyle='#89ffef';g.globalAlpha=.36+.52*clamp(1.45*speed);
    g.beginPath();g.moveTo(0,0);g.lineTo(length,0);g.lineTo(length-3.2,-2.1);g.moveTo(length,0);g.lineTo(length-3.2,2.1);g.stroke();g.restore();
   }
   for(const storm of storms){
    const [x,y]=point(storm.lon,storm.lat);
    if(!Number.isFinite(x+y)||x<4||y<4||x>cw-4||y>ch-4||storm.peak<12)continue;
    const [u,v]=point(storm.lon,storm.lat+storm.radius);
    const size=Math.max(9,Math.min(60,Math.hypot(u-x,v-y)*3||9));
    g.strokeStyle='#ffbd80';g.lineWidth=1.55;g.globalAlpha=.6+.4*clamp(storm.peak/42);
    g.beginPath();g.arc(x,y,2.3,0,Math.PI*2);g.stroke();
    for(const sign of [-1,1]){
     g.beginPath();for(let i=0;i<32;i++){
      const r=3+(size-3)*i/31,a=storm.h*(i*.123+time*.026);
      g.lineTo(x+sign*r*Math.cos(a),y+sign*r*Math.sin(a));
     }g.stroke();
    }
   }
   g.restore();
  };
 };
}
