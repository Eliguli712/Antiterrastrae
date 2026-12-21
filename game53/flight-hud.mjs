import {forecast,launch} from './flight.mjs';
import {describe} from './pod.mjs';

// Elevation along the flight and a plan view of its heading share a scale.
// Predictions assume the current keys stay down. No mutation of simulation state.
export function flightHud(s){
 const el=document.getElementById('flightHud'),c=document.getElementById('flightPath');
 if(!el)return;
 const f=s.flight||(!s.iceBlocked&&s.dashing&&s.elevator>0?launch(describe(s,-1),1,s.heading,s.turn):null);
 const data=el.dataset;
 data.launches=s.breachCount;data.air=String(s.airHeight>0);data.height=s.airHeight.toFixed(2);
 data.dash=String(s.dashing);data.pod=s.eco.pod.map(p=>p.launches||0).join(',');
 data.yaw=s.heading.toFixed(3);
 el.hidden=!f||s.crawling||s.rewind;
 if(el.hidden){data.range=0;data.time=0;return}
 const {points,range,time,peak}=forecast(f,s.elevator,s.rudder);
 data.range=range.toFixed(2);data.time=time.toFixed(2);
 const g=c.getContext('2d');
 g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,246,77);
 const ink='#a0fce6',gold='#ffdc94',muted='rgba(198,239,243,.38)';
 const dot=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
 function line(points,color,width,pattern){
  g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.lineWidth=width;g.strokeStyle=color;g.setLineDash(pattern);g.stroke();g.setLineDash([]);
 }
 const total=Math.max(.01,f.time+time),max=Math.max(7,peak);
 const altitude=points.map(p=>[4+151*p.time/total,60-49*p.y/max]);
 for(let i=0;i<4;i++)line([[4,60-16*i],[155,60-16*i]],muted,.6,i?[1,5]:[]);
 line(altitude,ink,1.5,[4,3]);dot(...altitude[0],3,ink);dot(...altitude.at(-1),2.6,gold);
 g.strokeStyle=muted;g.lineWidth=.7;g.beginPath();g.arc(205,37,31,0,2*Math.PI);g.stroke();
 line([[174,37],[236,37]],muted,.6,[2,3]);line([[205,6],[205,68]],muted,.6,[2,3]);
 const scale=29/Math.max(1,...points.map(p=>p.range)),plan=points.map(p=>[205+p.z*scale,37-p.x*scale]);
 line(plan,ink,1.25,[]);dot(...plan[0],2.5,ink);dot(...plan.at(-1),2.5,gold);
 g.fillStyle=gold;g.font='9px ui-monospace,monospace';g.fillText('N',202,8);
 g.fillStyle='#c6ebe9';g.fillText('↑ '+f.y.toFixed(1)+' m',5,74);g.fillText('峰值 '+peak.toFixed(1)+' m',89,74);
 document.getElementById('flightReadout').textContent=(s.flight?'预计跃距 ':'出水预演 ')+range.toFixed(1)+' m  ·  '+time.toFixed(2)+' s';
}
