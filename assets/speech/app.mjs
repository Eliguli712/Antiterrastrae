import {styles,shape,wav} from './color.mjs';
const $=id=>document.getElementById(id), create=t=>document.createElement(t);
const base='/assets/speech/tests/', initial=$('script').value;
const examples=[['泠珞',initial,'zh'],['海风','你听，海上的风把浪花吹起来了。','zh'],['English','I like the sound of the ocean.','en-us'],['Ελληνικά','Καλημέρα, πώς είσαι;','el'],['Русский','Привет! Как у тебя дела?','ru'],['日本語','こんにちは。','ja']];
let raw,samples,hz=24000,position=0,playing=false,ctx,src,startTime,link,worker,generating=false,frame,newCount=0,primaryName='V50',activePrompt=initial;
const sliders=['speed','energy','electric'],osc=$('scope');
const preset=()=>sliders.map(s=>Number($(s).value));
function message(s){$('msg').textContent=s}
function defaults(){
 if(generating)return;
 const engine=$('engine').value;const nat=engine==='native';$('nativeOptions').hidden=!nat;$('stylepanel').hidden=nat;
 $('speak').textContent=nat?'使用设备朗读':'生成并朗读';
 const cantonese=$('language').querySelector('[value=yue]');
 cantonese.disabled=engine==='v50';
 if(cantonese.disabled&&$('language').value==='yue')$('language').value='zh';
 const l=$('language').value;
 let foreign=!['auto','zh','en-us'].includes(l);
 message(nat?'使用浏览器或系统声音，发音语言取决于设备的语音包。':engine==='quick'?'快速预读使用独立的 eSpeak 声音。首次加载约 24 MB。':foreign?'跨语种试读有口音，建议与设备语音对照。首次使用需加载模型。':'在设备上生成新声音。首次需下载约 155 MB，语速与效果可在生成后调整。')
}
function input(){let n=[...$('script').value].length;$('count').textContent=n+' 字符';$('speak').disabled=!$('script').value.trim()||generating}
for(const [name,text,lang] of examples){const btn=create('button');btn.textContent=name;btn.onclick=()=>{$('script').value=text;$('language').value=lang;input();defaults()};$('examples').append(btn)}
$('script').oninput=input;$('engine').onchange=defaults;$('language').onchange=defaults;input();defaults();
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
 let p=preset(),z=styles[$('finish').value]||p;
 sliders.forEach((s,j)=>{$(s).nextElementSibling.textContent=j===0?(p[j]/100).toFixed(2)+'×':p[j]+'%'});
 for(let b of $('presets').children)b.setAttribute('aria-pressed',String(styles[b.textContent].every((x,i)=>p[i]===x)));
 if(!raw)return;
 let q=playing;pause();let relative=samples?position*hz/samples.length:0;
 samples=p.every((n,j)=>n===styles['自然'][j]&&n===z[j])?raw:shape(raw,hz,p,z);
 position=relative*samples.length/hz;
 if(link)URL.revokeObjectURL(link);link=URL.createObjectURL(wav(samples,hz));$('wavefile').href=link;$('wavefile').download=primaryName+'_'+activePrompt.replace(/[^\p{L}\p{N}]/gu,'').slice(0,16)+'.wav';$('wavefile').hidden=false;$('play').disabled=false;
 if(q)play();else draw();
}
for(const [k,v] of Object.entries(styles)){let b=create('button');b.textContent=k;b.onclick=()=>{sliders.forEach((s,j)=>$(s).value=v[j]);refresh()};$('presets').append(b);$('finish').add(new Option(k,k))}
for(let s of sliders)$(s).oninput=refresh;$('finish').onchange=refresh;$('reset').onclick=()=>{$('finish').value='same';$('presets').firstElementChild.click()};refresh();
function setSound(x,t,name,label,rate=24000){
 pause();position=0;raw=x;hz=rate;activePrompt=t;primaryName=name;
 $('source').textContent=label;$('rate').textContent=(hz/1000)+' kHz';$('playingtext').textContent=t;$('modelinfo').textContent=name+' · '+(x.length/hz).toFixed(2)+' 秒原声';refresh()
}
async function preview(){
 let r=await fetch(base+'v50.wav');if(!r.ok)throw Error('missing');
 let buf=await r.arrayBuffer();if(newCount)return;let v=new DataView(buf),p=12;
 while(p+8<buf.byteLength&&v.getUint32(p,false)!==0x64617461)p+=8+v.getUint32(p+4,true);
 const pcm=Float32Array.from(new Int16Array(buf,p+8),x=>x/32768);setSound(pcm,initial,'V50','主句试听 · V50')
}
preview().catch(()=>message('主句暂未加载。可直接输入文字生成。'));
const speech=window.speechSynthesis;
function voices(){
 const keep=$('native').value;$('native').replaceChildren(new Option('按语言选择系统声音',''));
 for(let r of speech?.getVoices()||[])$('native').add(new Option(r.name+' · '+r.lang,r.voiceURI));
 if([...$('native').options].some(q=>q.value===keep))$('native').value=keep
}
voices();speech?.addEventListener?.('voiceschanged',voices);
function busy(yes){generating=yes;$('cancel').hidden=!yes;$('load').hidden=!yes;$('engine').disabled=yes;$('language').disabled=yes;$('script').readOnly=yes;for(let e of $('examples').children)e.disabled=yes;input()}
function progress(n){$('load').firstElementChild.style.width=(n*100)+'%';$('load').setAttribute('aria-valuenow',Math.round(n*100))}
let nativeToken=0;
function native(t,l){
 if(!speech||!window.SpeechSynthesisUtterance||!speech.getVoices().length){busy(false);message('设备没有可用语音。请选择拟合声线或快速预读。');return}
 const vt=++nativeToken;
 const code=l==='auto'?(/[ぁ-ヿ]/.test(t)?'ja':/[一-鿿]/.test(t)?'zh':/[а-яё]/i.test(t)?'ru':/[α-ω]/i.test(t)?'el':'en'):l;
 const all=speech.getVoices(),v=all.find(r=>r.voiceURI===$('native').value)||all.find(r=>r.lang.toLowerCase().startsWith(code.split('-')[0]));
 if(!v){busy(false);message('设备尚未安装此语言的语音包。可改用快速预读或拟合声线。');return}
 const lines=t.match(/[\s\S]{1,150}(?:[，。！？,.!?\s]|$)|[\s\S]{1,150}/gu)||[t];
 function next(i){if(vt!==nativeToken)return;if(i===lines.length){busy(false);message('设备朗读完成。');return}
 const u=new SpeechSynthesisUtterance(lines[i]);u.voice=v;u.lang=v.lang;u.rate=1;u.onend=()=>next(i+1);
 u.onerror=()=>{if(vt===nativeToken){busy(false);message('设备未能朗读。可改用快速预读。')}};progress((i+.1)/lines.length);message('设备朗读中 · '+v.name);speech.speak(u)}
 next(0)
}
function stop(){worker?.terminate();worker=null;nativeToken++;speech?.cancel();pause();busy(false);message('已停止。可以重新生成。')}
$('cancel').onclick=stop;
function fail(msg){console.warn(msg);stop();message('合成未完成。请检查网络或换用快速预读。'+(msg.includes('pronunciation')?' 这段文字有未识别的读音。':''))}
$('speak').onclick=()=>{
 if(generating)return;const text=$('script').value.trim();if(!text)return;
 let engine=$('engine').value,lang=$('language').value;newCount++;closeList();pause();busy(true);progress(.01);
 if(engine==='native'){native(text,lang);return}
 try{unlock();worker??=new Worker(new URL('./engine.mjs',import.meta.url),{type:'module'});
 message('准备朗读…');worker.onerror=e=>fail(e.message||'worker');
 worker.onmessage=ev=>{
  const m=ev.data;
  if(m.stage==='error'){fail(m.message);return}
  if(m.stage==='done'){
   busy(false);const n=engine==='v50'?'V50':'eSpeak';
   setSound(m.y,text,n,'刚刚生成 · '+n,m.hz);$('pron').textContent=m.data.map(d=>d.lang+'   '+d.phon).join(' / ');
   message('已生成 '+m.data.length+' 段。可调整音色、试听或下载 WAV。');play();return
  }
  if(m.stage==='model'){progress(m.n*.55);message('正在载入 V50 模型 · '+Math.floor(100*m.n)+'%')}
  if(m.stage==='phonemes')message('正在载入多语种发音词典…');
  if(m.stage==='ready')progress(.55);
  if(m.stage==='render'){progress(.55+.445*(m.i+m.n)/m.count);message('正在合成第 '+(m.i+1)+' / '+m.count+' 段 · '+Math.round(m.n*100)+'%')}
 };
 let spoken=text;
 if(engine==='v50'&&(lang==='zh'||(lang==='auto'&&/[一-鿿]/u.test(text)&&!/[ぁ-ヿ]/u.test(text)))){
  const num='零一二三四五六七八九';
  spoken=text.normalize('NFKC').replace(/([0-9]+(?:[.][0-9]+)?)%/g,'百分之$1')
   .replace(/([0-9]+)[.]([0-9]+)/g,(_,a,b)=>a+'点'+[...b].map(k=>num[k]).join(''));
 }
 worker.postMessage({engine,lang,text:spoken,rate:1,steps:8,seed:145})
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
function filter(){closeList();const s=$('search').value.trim().toLowerCase(),v=$('version').value;
 visible=records.filter(r=>(!v||v===r[0])&&r.slice(0,4).join(' ').toLowerCase().includes(s));currentPage=0;display()}
$('version').onchange=filter;$('search').oninput=filter;$('prev').onclick=()=>{currentPage--;display()};$('next').onclick=()=>{currentPage++;display()};
for(let [file,name,caption] of [
 ['compare.mp3','我真的超级喜欢泠珞','V44 至 V50 · 同句七版'],
 ['endings.mp3','句尾修复前后','五组对照 · 每组先 V48 后 V49'],
 ['morph.mp3','从自然到活泼','同一段话 · 原声、渐变、微电流'],
 ['seven.mp3','V50 七句连播','普通话 · 历次测试句'],
 ['languages.mp3','多语种试读','中、英、希、俄、德、日'],
 ['earlier.mp3','早期中文实验','含明显失真样本 · 建议降低音量']
]){
 const btn=create('button'),h=create('strong'),sub=create('span');h.textContent='▶　'+name;sub.textContent=caption;
 btn.append(h,sub);btn.onclick=()=>{closeList();listen(base+file,name,caption)};$('compare').append(btn)
}
Promise.all(['new.json','clips.json'].map(k=>fetch(base+k).then(r=>r.json()))).then(a=>{
 records=a.flat();$('archivecount').textContent=records.length+' 条可试听记录';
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
  const tr=create('tr');for(const val of [row.name,row.correct+' / '+row.n,pct(row.p),pct(row.r),pct(row.f),pct(row.lo)+' – '+pct(row.hi)]){const td=create('td');td.textContent=val;tr.append(td)}
  $('tones').append(tr)
 }
 $('measure').textContent='声母 '+pct(q.onset_aligned)+'　韵母 '+pct(q.rime_aligned)+(g.sense==null?'':'　SenseVoice 文字得分 '+pct(g.sense)+'　Paraformer 文字得分 '+pct(g.para))+'。'+(g.status||'')
}
fetch(base+'metrics.json').then(r=>r.json()).then(x=>{groups=x;for(let [i,g] of groups.entries())$('dataset').add(new Option(g.title,i));$('dataset').onchange=metrics;metrics()}).catch(()=>$('context').textContent='数据加载失败，可下载下方的逐项指标。');
