import './relay.mjs';
import {mountInterface} from './interface.mjs';
import {mountPrediction} from './predict54.mjs';
import {reader} from './reader.mjs';
import {pieces,churchSlavonic} from './language.mjs';
import {styles,shape,wav,nasalize} from './color.mjs';
const $=id=>document.getElementById(id), create=t=>document.createElement(t);
const base=new URL('./tests/',import.meta.url).href, initial=$('script').value;

const recent = new Map();
const fitted = engine => ['v55','v54','v53','v52','v51','v50'].includes(engine);
let raw,samples,hz=24000,position=0,playing=false,ctx,src,startTime,link,worker,generating=false,frame,newCount=0,primaryName='V55',activePrompt=initial;
const sliders=['speed','energy','electric'],osc=$('scope');
const preset=()=>sliders.map(s=>Number($(s).value));
function message(s){$('msg').textContent=s}
function defaults(){
 if(generating)return;
 const engine=$('engine').value;
 $('speak').textContent='生成并朗读';
 $('poemLabel').hidden=!['v53','v54','v55'].includes(engine);
 const cantonese=$('language').querySelector('[value=yue]');
 cantonese.disabled=engine==='v50';$('specialLabel').hidden=!['v51','v52'].includes(engine);$('expressionLabel').hidden=!['v52','v53','v54','v55'].includes(engine);$('qualityLabel').hidden=!fitted(engine);
 if(cantonese.disabled&&$('language').value==='yue'){$('language').value='zh';input()}
 const l=$('language').value;
 if(l==='art'&&!['v52','v53','v54','v55'].includes(engine)){$('engine').value='v55';return defaults()}
 if(['v53','v54','v55'].includes(engine)){message(l==='art'?'按原文试读，h 不发音。重音与语调尚待母语参考确认。':'每段均由 '+engine.toUpperCase()+' 声码器生成。缺少模型时会停止，不会切换到系统声音。');return}
 message('历史模型对照。不同语言可能使用不同声线。')
}
function input(){let n=[...$('script').value].length;$('count').textContent=n+' 字符';$('speak').disabled=!$('script').value.trim()||generating}
$('engine').onchange=defaults;
$('specialist').onchange=defaults;
reader({input,defaults,message});
$('language').value='auto';defaults();
$('hanGuide').addEventListener('toggle',async function openGuide(){
 if(!this.open)return;this.removeEventListener('toggle',openGuide);
 try{(await import('./han.mjs')).initHan();this.ontoggle()}catch{$('hanHint').textContent='未能载入笔顺工具。'}
});
function draw(){
 const c=osc.getContext('2d'),d=Math.min(2,window.devicePixelRatio||1),w=osc.clientWidth,h=osc.clientHeight;
 if(osc.width!==Math.round(w*d)||osc.height!==Math.round(h*d)){osc.width=Math.round(w*d);osc.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);
 if(playing)position=Math.min(samples.length/hz,ctx.currentTime-startTime);
 const duration=samples?samples.length/hz:0,ratio=duration?position/duration:0;
 const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#94f5df');g.addColorStop(.46,'#989dfa');g.addColorStop(1,'#fcc4e8');
 const bars=Math.floor(w/3.6);
 if(samples)for(let i=0;i<bars;i++){
  let a=Math.floor(i*samples.length/bars),b=Math.floor((i+1)*samples.length/bars),amp=0;
  for(let j=a;j<b;j+=Math.max(1,Math.floor((b-a)/150)))amp=Math.max(amp,Math.abs(samples[j]));
  let y=Math.max(1.5,Math.min(h-4,Math.pow(amp,.67)*h*1.12));c.fillStyle=i/bars<ratio?'#fff':g;
  c.fillRect(i*w/bars,(h-y)/2,2.15,y)
 }
 if(position>0){c.fillStyle='white';c.fillRect(ratio*(w-1),2,1,h-4)}
 $('time').textContent=position.toFixed(2)+' / '+duration.toFixed(2)+' s';osc.setAttribute('aria-valuenow',Math.round(ratio*100));
 $('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'暂停':'播放');
 cancelAnimationFrame(frame);if(playing)frame=requestAnimationFrame(draw)
}
new ResizeObserver(draw).observe(osc);
function unlock(){ctx??=new AudioContext();if(ctx.state!=='running')ctx.resume()}
function pause(){if(!playing)return;position=Math.max(0,ctx.currentTime-startTime);playing=false;if(src){src.onended=null;src.stop();src.disconnect();src=null}draw()}
function play(){
 if(!samples)return;unlock();pause();closeList();if(position>=samples.length/hz-.02)position=0;
 const buf=ctx.createBuffer(1,samples.length,hz);buf.copyToChannel(samples,0);
 src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);src.onended=()=>{playing=false;position=0;draw()};startTime=ctx.currentTime-position;src.start(0,position);playing=true;draw()
}
$('play').onclick=()=>{if(playing)pause();else play()};
function seek(r){if(!samples)return;let q=playing;pause();position=Math.max(0,Math.min(1,r))*samples.length/hz;if(q)play();else draw()}
osc.onclick=e=>seek(e.offsetX/osc.clientWidth);
osc.onkeydown=e=>{if(!samples)return;if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek((position+(e.key==='ArrowLeft'?-.2:.2))*hz/samples.length)}};
function refresh(){
 let p=preset(),z=[...(styles[$('finish').value]||p)];z[0]=p[0];
 sliders.forEach((s,j)=>{$(s).nextElementSibling.textContent=j===0?(p[j]/100).toFixed(2)+'×':p[j]+'%'});
 for(let b of $('presets').children)b.setAttribute('aria-pressed',String(styles[b.dataset.preset].every((x,i)=>i===0||p[i]===x)));
 if(!raw)return;
 let q=playing;pause();let relative=samples?position*hz/samples.length:0;
 samples=p.every((n,j)=>n===styles['自然'][j]&&n===z[j])?raw:shape(raw,hz,p,z);
 if($('nasal').checked) samples=nasalize(samples,hz);
 position=relative*samples.length/hz;
 if(link)URL.revokeObjectURL(link);link=URL.createObjectURL(wav(samples,hz));$('wavefile').href=link;$('wavefile').download=primaryName+'_'+activePrompt.replace(/[^\p{L}\p{N}]/gu,'').slice(0,16)+'.wav';$('wavefile').hidden=false;$('play').disabled=false;
 if(q)play();else draw();
}
for(const [k,v] of Object.entries(styles)){let b=create('button');b.dataset.preset=k;b.textContent=k;b.onclick=()=>{sliders.slice(1).forEach((s,j)=>$(s).value=v[j+1]);refresh()};$('presets').append(b);$('finish').add(new Option(k,k))}
const speedKey='liveorca.speech.speed';
try{const v=Number(localStorage.getItem(speedKey));if(v>=75&&v<=125)$('speed').value=v}catch{}
$('setDefault').onclick=()=>{try{localStorage.setItem(speedKey,$('speed').value);message('默认语速已保存为 '+(Number($('speed').value)/100).toFixed(2)+'×。')}catch{message('浏览器未开启本机存储，语速仅本次生效。')}};
$('nasal').onchange=refresh;
for(let s of sliders)$(s).oninput=refresh;$('finish').onchange=refresh;$('reset').onclick=()=>{$('speed').value=100;$('nasal').checked=false;$('finish').value='same';$('presets').firstElementChild.click()};refresh();
function setSound(x,t,name,label,rate=24000){
 pause();position=0;$('reuse').hidden=false;raw=x;hz=rate;activePrompt=t;primaryName=name.replace(/[^a-zA-Z0-9_.-]+/g,'_').slice(0,58);
 $('source').textContent=label;$('rate').textContent=(hz/1000)+' kHz';$('caption').textContent=t;$('playingtext').textContent=label;$('modelinfo').textContent=name+' · '+(x.length/hz).toFixed(2)+' 秒原声';refresh()
}
async function preview(){
 let r=await fetch(base+'mirror-v55.wav');if(!r.ok)throw Error('missing');
 let buf=await r.arrayBuffer();if(newCount)return;let v=new DataView(buf),p=12;
 while(p+8<buf.byteLength&&v.getUint32(p,false)!==0x64617461)p+=8+v.getUint32(p+4,true);
 const pcm=Float32Array.from(new Int16Array(buf,p+8),x=>x/32768);setSound(pcm,initial,'V55','预先生成 · 鏡塔残響 · V55')
}
preview().catch(()=>message('主句暂未加载。可直接输入文字生成。'));
$('reuse').onclick=()=>{$('script').value=activePrompt;input();$('script').focus()};
$('importButton').onclick=()=>$('importAudio').click();
$('importAudio').onchange=async event=>{
 const file=event.target.files?.[0];
 event.target.value='';
 if(!file||generating)return;
 const request=++newCount;
 try{
  unlock();
  const decoded=await ctx.decodeAudioData(await file.arrayBuffer());
  if(request!==newCount)return;
  const mono=new Float32Array(decoded.length);
  for(let i=0;i<decoded.numberOfChannels;i++){
   const channel=decoded.getChannelData(i);
   for(let j=0;j<mono.length;j++)mono[j]+=channel[j]/decoded.numberOfChannels;
  }
  closeList();
  setSound(mono,file.name,'Local','本机音频',decoded.sampleRate);
  $('reuse').hidden=true;
  $('pron').textContent='本机音频';
  message('已在本机载入。可调节音色并导出 WAV。');
 }catch{if(request===newCount)message('此音频无法解码，请选择本机支持的音频格式。')}
};
function busy(yes){generating=yes;for(const id of ['quality','poemReading','specialist','hesitate','expressive','workChoice','passage','nextPassage','importButton','reuse'])$(id).disabled=yes||(id==='nextPassage'&&$('passage').options.length<2);$('cancel').hidden=!yes;$('load').hidden=!yes;$('engine').disabled=yes;$('language').disabled=yes;$('script').readOnly=yes;for(let e of $('examples').children)e.disabled=yes;input()}
function progress(n){$('load').firstElementChild.style.width=(n*100)+'%';$('load').setAttribute('aria-valuenow',Math.round(n*100))}
function stop(){worker?.terminate();worker=null;pause();busy(false);message('已停止。可以重新生成。')}
$('cancel').onclick=stop;
function fail(msg){console.warn(msg);stop();
 if(msg.includes('Japanese pronunciation')){message('日语词典缺少此处读音，请将相应汉字改为假名。'+msg.split('pronunciation: ').at(-1));return}
 if(msg.includes('Unsupported script')){message('发现不支持的文字。'+msg.split('script: ').at(-1));return}
 message('合成未完成。请检查网络和所选语言。没有切换到设备声音。'+(msg.includes('pronunciation')?' 这段文字有未识别的读音。':''))}
$('speak').onclick=()=>{
 if(generating)return;const text=$('script').value.trim();if(!text)return;
 let engine=$('engine').value,lang=$('language').value;newCount++;closeList();pause();busy(true);progress(.01);
 const steps=Number($('quality').value);
 let spoken=text;
 if($('hesitate').checked){
  try{
   const primary=pieces(text,lang)[0]?.[1];
   const filler={zh:'嗯，',ja:'ええと、','en-us':'Um, ',de:'Ähm, ',ru:'Эм, ',it:'Ehm, ',el:'Εμ, ',grc:'Ὦ, ',la:'Ah, ',cu:'О, ',ar:'أمم، ',ko:'음, ',hi:'अम्, ',yue:'嗯，',art:'Ah, '}[primary]||'Hm, ';
   spoken=filler+spoken;
  }catch(error){fail(String(error));return}
 }
 const specialist=$('specialist').checked,expressive=['v55','v54','v53','v52'].includes(engine)&&$('expressive').checked;
 const caption=spoken;
 const key=JSON.stringify([engine,lang,spoken,steps,specialist,expressive]);
 function complete(m,reused){
   busy(false);
   const name=fitted(engine)?[...new Set(m.data.map(d=>d.model&&d.model!==engine?d.model:engine.toUpperCase()))].join(' + '):'eSpeak';
   setSound(m.y,caption,name,(reused?'本次缓存 · ':'刚刚生成 · ')+(name.length>30?engine.toUpperCase()+' · 多语混读':name),m.hz);
   window.dispatchEvent(new CustomEvent('liveorca-audio-ready',{detail:{url:link,name:$('wavefile').download}}));
   $('pron').textContent=m.data.map(d=>d.lang+' · '+d.model+' · '+({memory:'回想',contrast:'转折',question:'疑问',plain:'平叙',uncertain:'犹豫',joy:'喜悦'}[d.mood]||'原速')+'   '+d.phon).join(' / ');
   message((reused?'已复用':'已生成')+' '+m.data.length+' 段。可调整音色、试听或下载 WAV。');play();
 }
 if(!['v53','v54','v55'].includes(engine)&&recent.has(key)){complete(recent.get(key),true);return}
 try{unlock();worker??=new Worker(new URL('./engine.mjs',import.meta.url),{type:'module'});
 message('准备朗读…');worker.onerror=e=>fail(e.message||'worker');
 worker.onmessage=ev=>{
  const m=ev.data;
  if(m.stage==='error'){fail(m.message);return}
  if(m.stage==='done'){
   if(engine==='v55'&&(!m.data?.length||m.data.some(d=>d.trained!=='4539712562d1df0998dbaa954d2be8fb469e9262f48bab323f9c61d58bd6620e'))){fail('V55 voice mismatch');return}
   if(engine==='v54'&&(!m.data?.length||m.data.some(d=>d.trained!=='e4eabaf3af55c77e30e1e6c181e5324e08ea8afb269be7c9aa7cea265248d8b3'))){fail('V54 voice mismatch');return}
   if(engine==='v53'&&(!m.data?.length||m.data.some(d=>d.trained!=='a952263d1a6ff9489c3a2eadb9361a4f0f77e92a3c53f94aa4704e9b468658f6'))){fail('V53 voice mismatch');return}
   if(!['v53','v54','v55'].includes(engine)&&m.y.length<=24000*60){
    recent.set(key,m);
    if(recent.size>5)recent.delete(recent.keys().next().value);
   }
   complete(m,false);return
  }
  if(m.stage==='model'){progress(m.n*.55);message('正在载入语音模型 · '+Math.floor(100*m.n)+'%')}
  if(m.stage==='phonemes')message('正在载入多语种发音词典…');
  if(m.stage==='ready')progress(.55);
  if(m.stage==='render'){progress(.55+.445*(m.i+m.n)/m.count);message('正在合成第 '+(m.i+1)+' / '+m.count+' 段 · '+Math.round(m.n*100)+'%')}
 };
 if(fitted(engine)&&(lang==='zh'||(lang==='auto'&&/[一-鿿]/u.test(text)&&!/[ぁ-ヿ]/u.test(text)))){
  const num='零一二三四五六七八九';
  spoken=spoken.normalize('NFKC').replace(/([0-9]+(?:[.][0-9]+)?)%/g,'百分之$1')
   .replace(/([0-9]+)[.]([0-9]+)/g,(_,a,b)=>a+'点'+[...b].map(k=>num[k]).join(''));
 }
 worker.postMessage({engine,lang,poemReading:$('poemReading').value,specialist,expressive,text:spoken,rate:1,steps,seed:145})
 }catch(e){fail(String(e))}
};
let records=[],visible=[],currentPage=0,perPage=8,token=0,listLink,auto=false,current=-1;
const listener=$('listening');
function closeList(){
 token++;auto=false;listener.pause();listener.removeAttribute('src');listener.load();if(listLink)URL.revokeObjectURL(listLink);
 listLink=null;$('mini').hidden=true;current=-1;document.querySelectorAll('.clip.active').forEach(e=>e.classList.remove('active'))
}
$('stoplist').onclick=closeList;
async function listen(url,name,caption){
 pause();listener.pause();if(listLink)URL.revokeObjectURL(listLink);listLink=null;$('mini').hidden=false;
 $('miniTitle').textContent=name;$('miniCaption').textContent=caption;
 if(url instanceof Blob){listLink=URL.createObjectURL(url);url=listLink}
 listener.src=url;
 try{await listener.play()}catch(e){if(e.name!=='AbortError')$('miniTitle').textContent='请按播放键试听 · '+name}
}
function display(){
 let pages=Math.ceil(visible.length/perPage);currentPage=Math.max(0,Math.min(currentPage,Math.max(0,pages-1)));
 const n=currentPage*perPage;
 $('clips').replaceChildren();$('prev').disabled=!currentPage;$('next').disabled=currentPage+1>=pages;$('series').disabled=!visible.length;
 $('range').textContent=visible.length?(n+1)+' – '+Math.min(n+perPage,visible.length)+' / '+visible.length:'未找到匹配的句子';
 for(let [j,q] of visible.slice(n,n+perPage).entries()){
  const b=create('button');b.className='clip'+(current===j+n?' active':'');
  for(let [key,val] of [['span','▶'],['span',q[1]],['small',q[2]],['span',q[4].toFixed(2)+' s']]){
   const node=create(key);node.textContent=val;b.append(node)
  }
  b.lastElementChild.className='mono';b.title=q[3];
  b.onclick=()=>{auto=false;listenRow(j+n)};
  $('clips').append(b)
 }
}
let prevUrl,buffer;
async function listenRow(i){
 let q=visible[i];if(!q)return;
 let rev=++token;current=i;currentPage=Math.floor(i/perPage);display();
 try{
  let blob;
  if(typeof q[5]==='string'){await listen(base+q[5],q[2],q[1]);return}
  const url=base+'clips-'+String(q[5]).padStart(2,'0')+'.bin';
  if(url!==prevUrl){let res=await fetch(url);if(!res.ok)throw Error();let val=await res.arrayBuffer();if(rev!==token)return;prevUrl=url;buffer=val}
  blob=new Blob([buffer.slice(q[6],q[6]+q[7])],{type:'audio/mpeg'});
  if(rev===token)await listen(blob,q[2],q[1]);
 }catch{$('range').textContent='音频加载失败，请重试。'}
}
listener.onended=()=>{if(auto&&current>=0&&current+1<visible.length)listenRow(current+1);else auto=false};
$('series').onclick=()=>{auto=true;listenRow(currentPage*perPage)};
let perfect=new Set();$('perfect').onchange=filter;
function filter(){closeList();const s=$('search').value.trim().toLowerCase(),v=$('version').value;
 visible=records.filter(r=>(!$('perfect').checked||perfect.has(r[3]))&&(!v||v===r[0])&&r.slice(0,4).join(' ').toLowerCase().includes(s));currentPage=0;display()}
$('version').onchange=filter;$('search').oninput=filter;$('prev').onclick=()=>{currentPage--;display()};$('next').onclick=()=>{currentPage++;display()};
for(let [file,name,caption] of [
 ['switch-raw55.mp3','六语自动切换 · V54 → V55','夜明けに 東京，海风里 hello, κόσμε! Una voce in nocte'],
 ['switch55.mp3','日语合并与希腊语 · V54 → V55','同一段带语言标记的输入'],
 ['kitten55.mp3','小猫在追自己的影子。','V54 → V55 · 轻声复测'],
 ['swoosh55.mp3','嗖一下 · V54 → V55','对比“一”的音高变化'],
 ['anemo55.mp3','Arcaniaei Aaineae · V54 → V55','Cuius huius · 词间停顿'],
 ['orig-155.mp3','鏡塔残響 · V54 → V55','作品读法 · 囁者'],
 ['kosme55.mp3','κόσμε · 单词重音','V54 → V55 · 希腊语诊断'],
 ['eyes55.mp3','没睁眼 · 末字三声','V54 → V55 · 历史句复测'],
 ['switch-raw54.mp3','六语自动切换 · V53 → V54','夜明けに 東京，海风里 hello, κόσμε! Una voce in nocte'],
 ['switch54.mp3','日语合并与希腊语 · V53 → V54','同一段带语言标记的输入'],
 ['kitten54.mp3','小猫在追自己的影子。','V53 → V54 · 轻声复测'],
 ['swoosh54.mp3','嗖一下 · V53 → V54','对比“一”的音高变化'],
 ['anemo54.mp3','Arcaniaei Aaineae · V53 → V54','Cuius huius · 词间停顿'],
 ['orig-154.mp3','鏡塔残響 · V53 → V54','作品读法 · 囁者'],
 ['kosme54.mp3','κόσμε · 单词重音','V53 → V54 · 希腊语诊断'],
 ['switch-raw53.mp3','六语自动切换 · V52 → V53','夜明けに 東京，海风里 hello, κόσμε! Una voce in nocte'],
 ['switch53.mp3','日语合并与希腊语 · V52 → V53','同一段带语言标记的输入'],
 ['kitten53.mp3','小猫在追自己的影子。','V52 → V53 · 轻声复测'],
 ['swoosh53.mp3','嗖一下 · V52 → V53','对比“一”的音高变化'],
 ['anemo53.mp3','Arcaniaei Aaineae · V52 → V53','Cuius huius · 词间停顿'],
 ['orig-153.mp3','鏡塔残響 · V52 → V53','作品读法 · 囁者'],
 ['switch52.mp3','六语切换 · V51 与 V52','夜明けに 東京，海风里 hello, κόσμε! Una voce in nocte'],
 ['kitten52.mp3','小猫在追自己的影子。','V51 与 V52 · 轻声对照'],
 ['anemo52.mp3','Arcaniaei Aaineae','Anemo · 第 7 页序句试读'],
 ['swoosh52.mp3','嗖一下波动的多层协波','V51 与 V52 · 原句对照'],
 ['compare.mp3','我真的超级喜欢泠珞','V44 至 V50 · 同句七版'],
 ['endings.mp3','句尾修复前后','五组对照 · 每组先 V48 后 V49'],
 ['morph.mp3','从自然到活泼','同一段话 · 原声、渐变、微电流'],
 ['seven.mp3','V50 七句连播','普通话 · 历次测试句'],
 ['languages.mp3','多语种试读','中、英、希、俄、德、日'],
 ['mirror-v51.wav','鏡塔残響','风穿过镜塔。水晶鲸游过星海。'],
 ['ja-ab.mp3','日语汉字 · 修复前后','小さな灯りが海辺で揺れます。'],
 ['mixed-ab.mp3','中阿混读 · 修复前后','纸鹤 مرحبا 飞走了。']
]){
 const btn=create('button'),h=create('strong'),sub=create('span');h.textContent='▶　'+name;sub.textContent=caption;
 btn.append(h,sub);btn.onclick=()=>{closeList();listen(base+file,name,caption)};$('compare').append(btn)
}
Promise.all(['correct-v55.json','v55.json','v54.json','v53.json','v52.json','new.json','clips.json'].map(k=>fetch(base+k).then(r=>r.json()))).then(a=>{
 perfect=new Set(a.shift());records=a.flat();$('archivecount').textContent=records.length+' 条可试听记录';
 for(let v of new Set(records.map(x=>x[0])))$('version').add(new Option(v,v));
 filter()
}).catch(()=>{$('archivecount').textContent='请刷新页面以重新加载样例。'});
const pct=v=>Number.isFinite(v)?(v*100).toFixed(2)+'%':'—';
let groups=[];
function metrics(){
 const g=groups[Number($('dataset').value)],q=g.measures;const b=$('metrics');b.replaceChildren();$('context').textContent=g.note;
 for(let [name,v] of [['声调正确率',q.tone],['声调宏平均 F1',g.macro],['音节得分',q.pinyin_1_minus_SER],['带调拼音整句全对',q.exact_sentence]]){
  let el=create('div'),n=create('span'),a=create('strong');el.className='metric';n.textContent=name;a.textContent=pct(v);el.append(n,a);b.append(el)
 }
 $('tones').replaceChildren();
 for(const row of g.rows){
  const tr=create('tr');for(const val of [row.name,row.correct+' / '+row.n,pct(row.p),pct(row.r),pct(row.f),Number.isFinite(row.lo)?pct(row.lo)+' – '+pct(row.hi):'—']){const td=create('td');td.textContent=val;tr.append(td)}
  $('tones').append(tr)
 }
 $('measure').textContent='声母 '+pct(q.onset_aligned)+'　韵母 '+pct(q.rime_aligned)+(g.sense==null?'':'　SenseVoice 文字得分 '+pct(g.sense)+'　Paraformer 文字得分 '+pct(g.para))+'。'+(g.status||'')
}
fetch(base+'metrics.json').then(r=>r.json()).then(x=>{groups=x;for(let [i,g] of groups.entries())$('dataset').add(new Option(g.title,i));$('dataset').onchange=metrics;metrics()}).catch(()=>$('context').textContent='数据加载失败，可下载下方的逐项指标。');

mountPrediction(()=>samples?.length?{samples,hz}:null);

mountInterface();
