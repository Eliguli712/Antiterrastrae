// Fictional profiles, with metre-scale length, fin height and local coordinates.
export const captain={name:'星澜',sex:'雄',age:26,length:7.8,fin:1.47};
export const profiles=[
 ['叶','雌',23,5.8,.76,5,1.2,-7],['潮','雄',31,7.3,1.66,11,-.8,4],
 ['微光','雌',6,4.3,.42,-5,-1.1,-9],['雾','雌',47,6.5,.87,-1,1,-14],
 ['南星','雄',13,5.9,.98,13,.6,-11],['弦','雌',15,5.4,.59,-11,.2,-5],
 ['远岸','雄',20,6.9,1.32,7,-1,-17],['初雪','雄',3,3.7,.34,-4,-1.5,-16],
 ['月轮','雌',38,6.2,.81,16,-1,-5],['弧','雄',34,8.1,1.78,-12,-1,-14],
 ['墨雨','雌',11,5.1,.58,1,-.6,-21]
].map(([name,sex,age,length,fin,x,y,z])=>({name,sex,age,length,fin,x,y,z}));
export const formation=profiles.map(p=>[p.x,p.y,p.z]);
export const sizes=profiles.map(p=>p.length/7.8);
export function member(i){
 const {x,y,z}=profiles[i];
 return {x,y,z,vx:0,vy:0,vz:0,role:['scout','flank','herd'][i%3],leap:0,flight:null,launches:0,jumpAt:null,oxygen:100,energy:100,prey:-1,speed:2.9,activity:'巡游'};
}
export function count(s){
 if(s.river||s.crawling||s.beachRun||s.reserve||s.oxygen<15)return 6;
 if(s.hunt)return 12;
 if(s.collect)return 11;
 if(s.depth>=2300)return 6;
 if(s.depth>=780)return 7;
 if(Math.abs(s.lat)>60)return 8;
 return s.bottom<200?10:9;
}
export function regroup(s,old){
 const n=count(s)-1;
 if(s.targetMember>=n){s.targetMember=-1;s.follow=false}
 const resting={...old.resting};
 for(let i=n;i<old.pod.length;i++)resting[i]={...old.pod[i],flight:null,leap:0,arc:0,jumpAt:null};
 const pod=Array.from({length:n},(_,j)=>{
   const p=old.pod[j]||resting[j]||member(j);delete resting[j];return {...p};
 });
 return {pod,resting};
}
export function describe(s,j){
 return j<0?(profiles[s.controlled]||captain):j===s.controlled?captain:profiles[j];
}
const titles={scout:'前探',flank:'侧翼',herd:'合围'};
export function roster(s){
 const wrap=document.querySelector('#podList'),rows=[];
 for(let j=-1;j<s.eco.pod.length;j++){
  const p=s.eco.pod[j],a=describe(s,j),me=j===-1,reply=s.eco.speech?.last;
  const action=me?s.airHeight>0?'腾跃':s.crawling?'挪动':s.breathing?'换气':s.reserve?'紧急上浮':s.burst?'冲刺':s.charge?'蓄力':s.hunt?'围猎':s.collect?'采集':s.auto?'自动巡游':s.follow?'跟随':'巡游':p.activity;
  const z=me?s.depth:Math.max(0,s.depth-p.y-p.leap),speed=me?s.speed:p.speed;
  const stats=[me?'主控':titles[p.role],action,(me?s.oxygen:p.oxygen).toFixed(0)+'% 氧气',z.toFixed(1)+' m 深',speed.toFixed(1)+' m/s'];
  if(s.readings?.[j+1])stats.push('R '+s.readings[j+1].red+' / 100');
  if(p?.leapChoice)stats.push(p.leapChoice);
  const arc=me?s.flight:p.flight,previous=me?s.lastArc:p.lastArc;
  stats.push('跃出 '+(me?s.pilotLaunches||0:p.launches||0)+' 次');
  if(arc)stats.push('离水 '+arc.y.toFixed(1)+' m','航向 '+Math.round(arc.heading*180/Math.PI)%360+'°');
  if(previous)stats.push('上次跃距 '+previous.range.toFixed(1)+' m');
  if(!me){
   stats.push('体能 '+Math.round(p.energy)+'%', '距离 '+Math.hypot(p.x,p.y,p.z).toFixed(1)+' m');
   if(s.targetMember===j)stats.push(s.follow?'跟随中':'已选定');
   if(reply?.member===j)stats.push(reply.result);
   if(p.prey>=0)stats.push('猎物 #'+(p.prey+1));
  }
  const row=document.createElement('div'),title=document.createElement('strong'),line=document.createElement('span');
  title.textContent=a.name+'　'+a.sex+' · '+a.age+' 岁　'+a.length.toFixed(1)+' m　背鳍 '+a.fin.toFixed(2)+' m';
  line.textContent=stats.join('  /  ');row.append(title,line);rows.push(row);
 }
 wrap.replaceChildren(...rows);
 document.querySelector('#podSummary').textContent='鲸群成员　'+rows.length+' 只　·　查看全部状态';
}
