const $=id=>document.getElementById(id),W=40,H=20,c=document.querySelector('canvas'),g=c.getContext('2d');
let pending,frames=[],config;
function labels(){['volume','angle','modulus'].forEach((id,i)=>$(id).previousElementSibling.textContent=$(id).value+['%','°','×'][i])}
function outline(i){
 return Array.from({length:W*H},(_,k)=>{
  const x=(k%W+.5)/W,y=((k/W|0)+.5)/H;
  return +(i===0?Math.abs(y-.5+.07*Math.sin(x*5))<.16+.24*(Math.exp(-((x-.1)**2)/.012)+Math.exp(-((x-.9)**2)/.012)):i===1?Math.abs(y-.72+.45*Math.sin(x*3.14))<.19:true)
 })
}
async function mask(){
 const i=$('shape').selectedIndex;
 if(i!==3)return outline(i);
 const f=$('mask').files[0];if(!f)throw Error('请选择轮廓图。');
 const im=await createImageBitmap(f),b=document.createElement('canvas'),ctx=b.getContext('2d');
 b.width=W;b.height=H;const scale=Math.min(W/im.width,H/im.height);
 ctx.drawImage(im,(W-im.width*scale)/2,(H-im.height*scale)/2,im.width*scale,im.height*scale);im.close();
 const a=ctx.getImageData(0,0,W,H).data;
 return Array.from({length:W*H},(_,k)=>+(a[k*4+3]>100&&(a[k*4]+a[k*4+1]+a[k*4+2])<400))
}
function draw(){
 const a=frames[+$('history').value];if(!a)return;
 g.fillStyle='#071d29';g.fillRect(0,0,c.width,c.height);
 const energy=$('mode').selectedIndex,peak=Math.max(...a.energy),d=24;
 g.save();g.translate(76,72);
 for(let k=0;k<W*H;k++){
  const x=k%W*d,y=(k/W|0)*d,v=energy?Math.pow(a.energy[k]/peak,.33):a.density[k];
  g.fillStyle=!config.mask[k]?'#0c2633':energy?'hsl('+(187-165*v)+' 78% '+(12+60*v)+'%)':'rgb('+[19+216*v**1.55,59+184*v,74+151*Math.sqrt(v)]+')';
  g.fillRect(x,y,d-.8,d-.8)
 }
 g.fillStyle='#6cf5d2';for(const [x,y] of a.supports)g.fillRect(x*d-2,y*d-2,5,5);
 const x=a.hi*d,y=a.load.reduce((n,v)=>n+v[1]*d,0)/a.load.length;
 g.translate(x,y);g.rotate(-config.angle);g.fillStyle='#ffcc73';g.beginPath();g.moveTo(0,0);g.lineTo(-11,-20);g.lineTo(-3,-20);g.lineTo(-3,-63);g.lineTo(3,-63);g.lineTo(3,-20);g.lineTo(11,-20);g.fill();g.restore();
 g.fillStyle='#a5c7cb';g.font='18px monospace';g.fillText(energy?'STRAIN ENERGY   /   relative scale':'MATERIAL DENSITY   /   0.01 – 1.00',76,594);
 $('numbers').innerHTML='<span>柔度 <b>'+a.compliance.toFixed(3)+'</b></span><span>材料 <b>'+(100*a.mean).toFixed(1)+'%</b></span><span>相对残差 '+a.res.toExponential(1)+'</span>';
 $('step').textContent=a.step+' / 42';$('save').disabled=false
}
let token=0;
async function run(){
 const id=++token;pending?.terminate();frames=[];$('save').disabled=true;$('history').value=0;$('history').max=0;
 $('status').textContent='正在计算初值…';g.clearRect(0,0,c.width,c.height);$('numbers').textContent='';$('step').textContent='0 / 42';
 try{
  const cells=await mask();if(id!==token)return;
  config={mask:cells,width:W,height:H,angle:+$('angle').value*Math.PI/180,volume:+$('volume').value/100,modulus:+$('modulus').value};
  pending=new Worker('./bone-worker.mjs',{type:'module'});
  pending.onmessage=({data:a})=>{
   if(id!==token)return;if(a.error){$('status').textContent=a.error;return}
   const follow=+$('history').value===frames.length-1||!frames.length;frames.push(a);$('history').max=a.step;
   if(follow){$('history').value=a.step;draw()}
   $('status').textContent=a.step<42?'求解中 · '+a.step+' / 42':'完成 · 初始柔度 '+frames[0].compliance.toFixed(3)+'，最终柔度 '+a.compliance.toFixed(3)
  };
  pending.onerror=()=>{$('status').textContent='未能启动求解器。请重新加载。'};pending.postMessage(config)
 }catch(e){if(id===token)$('status').textContent=e.message}
}
$('shape').onchange=()=>{$('upload').hidden=$('shape').selectedIndex!==3;run()};$('mask').onchange=run;
$('history').oninput=$('mode').onchange=draw;$('run').onclick=run;
for(const id of ['volume','angle','modulus']){$(id).oninput=labels;$(id).onchange=run}
$('save').onclick=()=>{
 const a=frames[+$('history').value],csv=['step,x,y,inside,density,compliance_contribution,modulus,angle_rad,volume',...a.density.map((v,k)=>[a.step,k%W,k/W|0,config.mask[k],v,a.energy[k],config.modulus,config.angle,config.volume].join(','))].join('\n');
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));el.download='bone-'+a.step+'.csv';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),2000)
};
labels();run()
