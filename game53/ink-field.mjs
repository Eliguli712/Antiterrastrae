// Unbounded axial coordinates, ten bits of local state per visited cell.
// Entries equal to the deterministic initial field require no storage.
// Stepping never iterates this sparse map — only the active aperture.
export function createField(width){
 const r=(width-1)/2,store=new Map();
 let A=BigInt(0),B=BigInt(0);
 function seed(a,b){
  if(a>=-r&&a<=r&&b>=-r&&b<=r)return 0;
  const x=Number(BigInt.asIntN(32,a)),y=Number(BigInt.asIntN(32,b));
  let h=Math.imul(x,374761393)+Math.imul(y,668265263);
  h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;
  return (h&31)<6?1+((h>>>8)&1):0
 }
 function traverse(m,save){
  for(let i=0;i<width*width;i++){
   if(!m.active[i])continue;
   const a=A+BigInt(i%width-r),b=B+BigInt((i/width|0)-r),key=a+','+b,initial=seed(a,b);
   if(save){
    const v=m.board[i]+m.trail[i]*4;
    if(v===initial)store.delete(key);else store.set(key,v)
   }else{
    const v=store.get(key)??initial;
    m.board[i]=v&3;m.trail[i]=v>>>2
   }
  }
 }
 return {
  reset(){A=B=BigInt(0);store.clear()},
  move(m,dx,dy,radius,mode){
   traverse(m,true);A+=BigInt(dx);B+=BigInt(dy);
   m.mode=mode;m.radius=Math.max(5,Math.min(r,Math.round(radius)));
   m.coords=[String(A),String(B)];
   // Keep shader coordinates local even on very distant pages.
   m.origin=[Number(BigInt.asIntN(20,A)),Number(BigInt.asIntN(20,B))];
   m.board.fill(0);m.next.fill(0);m.trail.fill(0);
   for(let i=0;i<width*width;i++){
    const a=i%width-r,b=(i/width|0)-r;
    m.active[i]=+(mode!==1||Math.max(Math.abs(a),Math.abs(b),Math.abs(a-b))<=m.radius)
   }
   traverse(m,false)
  }
 }
}
// E, NE, NW, W, SW, SE. Increasing b projects upwards on the dial.
export const hexDirections=[[1,0],[1,1],[0,1],[-1,0],[-1,-1],[0,-1]];
// Project a pointer displacement back onto two oblique integer axes.
function axial(x,y){
 const b=-y/Math.sqrt(.75),a=x+b*.5;
 let i=Math.round(a),j=Math.round(b),d=Infinity;
 for(let u=Math.floor(a);u<=Math.ceil(a);u++)for(let v=Math.floor(b);v<=Math.ceil(b);v++){
  const dist=(u-a-.5*(v-b))**2+.75*(v-b)**2;
  if(dist<d){d=dist;i=u;j=v}
 }
 return [i,j]
}
export function gestures(el,m,show){
 const down=new Map();
 let dragging=false,pinch=0,time=-Infinity,rad=11;
 function move(x,y,r=m.radius){m.shift(x,y,r);show()}
 const space=()=>el.clientWidth*228.8/(600*m.radius);
 const gap=()=>{const [a,b]=down.values();return Math.hypot(b.x-a.x,b.y-a.y)};
 el.addEventListener('pointerdown',e=>{
  if(m.mode!==1)return;
  el.setPointerCapture(e.pointerId);down.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(down.size===1)dragging=false;
  if(down.size===2){pinch=gap();rad=m.radius;dragging=true}
 });
 el.addEventListener('pointermove',e=>{
  const d=down.get(e.pointerId);if(!d||m.mode!==1)return;
  if(down.size===2){
   d.x=e.clientX;d.y=e.clientY;
   const r=Math.max(5,Math.min(11,Math.round(rad*pinch/Math.max(1,gap()))));
   if(r!==m.radius)move(0,0,r);return
  }
  const u=space(),[a,b]=axial((d.x-e.clientX)/u,(d.y-e.clientY)/u);
  if(a||b){
   dragging=true;move(a,b);d.x-=u*(a-b*.5);d.y+=u*b*Math.sqrt(.75)
  }
 });
 function end(e){if(down.delete(e.pointerId)&&dragging)time=performance.now()}
 for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,end);
 el.addEventListener('click',e=>{if(performance.now()-time<160)e.stopImmediatePropagation()},true);
 el.addEventListener('wheel',e=>{
  if(m.mode!==1)return;e.preventDefault();
  if(Math.abs(e.deltaY)>1)move(0,0,m.radius+Math.sign(e.deltaY));
 },{passive:false});
 const buttons=document.querySelectorAll('#inkPad button');
 buttons.forEach((btn,i)=>btn.onclick=()=>{
  if(i<6)move(...hexDirections[i]);
  else if(i===6)move(0,0,m.radius-1);
  else if(i===7)move(0,0,m.radius+1);
  else move(-BigInt(m.coords[0]),-BigInt(m.coords[1]),11)
 });
}
// Coarse average before the HUD is composited. Ignore the animal-dominated
// centre. One read every two seconds, never a read of the full frame.
export function waterTone(){
 const sample=document.createElement('canvas');sample.width=16;sample.height=10;
 const c=sample.getContext('2d',{willReadFrequently:true});
 let last=-Infinity,tone=null;
 return (canvas,now)=>{
  if(now-last>2000){
   last=now;
   try{
    c.drawImage(canvas,0,0,16,10);
    const data=c.getImageData(0,0,16,10).data,sum=[0,0,0];let n=0;
    for(let i=0;i<160;i++){
     if(i%16>3&&i%16<12&&i>=48&&i<112)continue;
     n++;for(let j=0;j<3;j++)sum[j]+=data[4*i+j]
    }
    if(sum.some(x=>x))tone=sum.map((x,i)=>tone?.[i]*.52+x/(255*n)*.48||x/(255*n))
   }catch{}
  }
  return tone||[.046,.19,.25]
 }
}
