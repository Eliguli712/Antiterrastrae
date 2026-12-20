import {tr} from './interface.mjs';
// All user text stays local. The prediction model learns only adjacent, confirmed
// lines and the supplied editions. ASR hypotheses are drafts, never labels.
import {works} from './originals.mjs';
import {excerptsAA} from './aaineae.mjs';

const TRANSFORMERS='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js';
const WHISPER='onnx-community/whisper-tiny';
const REVISION='ff4177021cc41f7db950912b73ea4fdf7d01d8e7';
const KEY='liveorca.dialogue.v54', LIMIT=24000;

// Reuse this module as a dedicated, interruptible worker. Only a click starts
// the worker. Termination after each run releases its WASM buffers and audio.
if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
 self.onmessage=async ({data})=>{
  try{
   const {pipeline,env}=await import(TRANSFORMERS);
   env.allowLocalModels=false;
   env.backends.onnx.wasm.numThreads=1;
   env.backends.onnx.wasm.proxy=false;
   const asr=await pipeline('automatic-speech-recognition',WHISPER,{
    revision:REVISION,device:'wasm',dtype:'q8',
    progress_callback:e=>{
     if(e.status==='progress'&&e.file?.endsWith('.onnx')&&Number.isFinite(e.progress))
      postMessage({status:(e.file.includes('encoder')?'加载编码器 ':'加载解码器 ')+Math.round(e.progress)+'%'});
    }
   });
   postMessage({status:'正在本机转写…'});
   const options={task:'transcribe',chunk_length_s:30,stride_length_s:5};
   if(data.language)options.language=data.language;
   const result=await asr(data.audio,options);
   postMessage({text:result.text.trim()});
  }catch(error){postMessage({error:String(error.message||error).slice(0,180)})}
 };
}

const lines=text=>text.normalize('NFC').split(/(?:\r?\n)+|(?<=[。！？!?])|(?<=\.)\s+/u).map(x=>x.trim()).filter(x=>/[\p{L}\p{N}]/u.test(x));
const key=text=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
function tokens(line){
 // Keep accented letters, CJK and words in mixed-script queries. N-grams also
 // match the two differently spaced editions of the same work.
 const chars=Array.from(key(line)),tf=new Map();
 const add=(x,w)=>tf.set(x,Math.max(tf.get(x)||0,w));
 for(let i=0;i<chars.length;i++){
  if(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(chars[i]))add(chars[i],.55);
  if(i>0)add(chars[i-1]+chars[i],.72);
  if(i>1)add(chars[i-2]+chars[i-1]+chars[i],1);
 }
 for(const word of line.toLowerCase().match(/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\p{N}]+/gu)||[])add('#'+word,1.6);
 return tf;
}

// TF-IDF nearest contexts plus empirical next-line transition probabilities.
// No transitions cross from a work into another work or into a user's dialogue.
export function trainLocal(records=[]){
 const contexts=new Map(),df=new Map();
 function addDoc(name,group,rows){
  for(let i=0;i+1<rows.length;i++){
   const a=rows[i],b=rows[i+1],k=group+'/'+key(a);
   if(!key(a)||!key(b))continue;
   if(!contexts.has(k)){
    const tf=tokens(a);for(const t of tf.keys())df.set(t,(df.get(t)||0)+1);
    contexts.set(k,{group,tf,total:0,next:new Map(),prefix:key(a)});
   }
   const row=contexts.get(k),tail=key(b);
   if(!row.next.has(tail))row.next.set(tail,{line:b,name,count:0});
   row.next.get(tail).count++;row.total++;
  }
 }
 for(const [name,body] of works)addDoc(name,'work',lines(body));
 for(const [name,body] of excerptsAA)addDoc('Aaineae · '+name,'art',lines(body));
 addDoc('已确认的对话','mine',records.flatMap(lines));
 const idf=t=>1+Math.log((1+contexts.size)/(1+(df.get(t)||0)));
 function vector(tf){
  let sq=0;for(const [t,n] of tf){const v=n*idf(t);tf.set(t,v);sq+=v*v}
  for(const [t,n] of tf)tf.set(t,n/Math.sqrt(sq));
  return tf;
 }
 for(const row of contexts.values())vector(row.tf);
 return {size:contexts.size,predict(text,source='all'){
  const last=lines(text).at(-1);if(!last)return [];
  const q=vector(tokens(last)),match=key(last),out=new Map();
  for(const row of contexts.values()){
   if(source!=='all'&&source!==row.group)continue;
   let sim=0;for(const [t,w] of q)sim+=w*(row.tf.get(t)||0);
   if(match===row.prefix)sim=1;
   if(sim<.105)continue;
   for(const [k,next] of row.next){
    const score=sim*(.65+.35*next.count/row.total)*(row.group==='mine'?1.16:1);
    if(score>(out.get(k)?.score||0))out.set(k,{...next,group:row.group,score,exact:match===row.prefix});
   }
  }
  return [...out.values()].sort((a,b)=>b.score-a.score).slice(0,3);
 }};
}

async function mono16({samples,hz}){
 if(!samples?.length||!Number.isFinite(hz)||hz<=0)throw Error('请先导入音频，或在合成区生成声音。');
 if(samples.length>hz*180)throw Error('为控制内存，请选择 3 分钟以内的音频。原录音未改动。');
 if(hz===16000)return samples.slice();
 const ctx=new OfflineAudioContext(1,Math.ceil(samples.length*16000/hz),16000);
 const src=ctx.createBufferSource();src.buffer=ctx.createBuffer(1,samples.length,hz);
 src.buffer.copyToChannel(samples,0);src.connect(ctx.destination);src.start();
 return (await ctx.startRendering()).getChannelData(0).slice();
}

export function mountPrediction(getAudio){
 const anchor=document.getElementById('archive'),script=document.getElementById('script');
 if(!anchor||!script||document.getElementById('prediction'))return;
 const style=document.createElement('link');style.rel='stylesheet';
 style.href=new URL('./predict54.css',import.meta.url).href;document.head.append(style);
 const panel=document.createElement('section');panel.id='prediction';panel.setAttribute('aria-labelledby','p54-heading');
 panel.innerHTML=`
  <div class="kicker">NLP &nbsp; / &nbsp; LOCAL DIALOGUE</div>
  <div class="sectiontitle"><h2 id="p54-heading">从声音到下一句</h2><span id="p54-stats"></span></div>
  <div class="p54-grid">
   <div class="p54-col">
    <div class="p54-row"><label for="p54-text">核对转写或输入对话</label><button id="p54-copy" class="link">取当前文稿</button></div>
    <textarea id="p54-text" dir="auto" rows="4" maxlength="6000" placeholder="每行一句，确认前可以修改。也可以只用最后一句做预测。"></textarea>
    <div class="p54-tools">
     <select id="p54-lang" aria-label="转写语言"><option value="">自动识别</option><option value="chinese">中文</option><option value="japanese">日本語</option><option value="english">English</option><option value="greek">Ελληνικά</option><option value="german">Deutsch</option><option value="italian">Italiano</option><option value="russian">Русский</option><option value="french">Français</option><option value="latin">Latina</option></select>
     <button id="p54-asr">转写当前音频</button><button id="p54-stop" hidden>取消转写</button>
    </div>
    <p class="p54-note">首次转写需从 jsDelivr 和 Hugging Face 下载程序及 Whisper Tiny 权重，权重约 41 MB。音频仅在本机处理，单次最长 3 分钟。混读、人造语和古语请手动校对。</p>
   </div>
   <div class="p54-col p54-nlp">
    <div class="p54-row"><label for="p54-corpus">预测语料</label><select id="p54-corpus"><option value="all">全部语料</option><option value="work">鏡塔残響与诗稿</option><option value="art">Arcaniaei Aaineae</option><option value="mine">已确认的对话</option></select></div>
    <div class="p54-tools"><button class="primary" id="p54-go">预测下一句</button><button id="p54-fit">确认文本并训练</button></div>
    <div id="p54-results" aria-live="polite"></div>
    <p class="p54-note">模型按字词相似度和相邻句出现次数排序。连续确认的内容会按顺序组成一段对话。转写草稿不会自动加入训练。</p>
    <div class="p54-row"><label><input type="checkbox" id="p54-keep"> 在此浏览器保存已确认文本</label><button id="p54-clear" class="link">清空对话</button></div>
   </div>
  </div>
  <p role="status" id="p54-msg"></p>`;
 anchor.before(panel);
 const $=id=>panel.querySelector('#p54-'+id),draft=$('text'),msg=$('msg'),results=$('results'),keep=$('keep');
 let saved=[],worker=null,run=0,model,busy=false;
 try{
  const raw=localStorage.getItem(KEY),stored=raw&&JSON.parse(raw);
  if(Array.isArray(stored)&&stored.every(x=>typeof x==='string'&&x.length<=6000)&&stored.join('').length<=LIMIT){
   saved=stored;keep.checked=true;
  }
 }catch{}
 function write(){
  try{
   if(keep.checked&&saved.length)localStorage.setItem(KEY,JSON.stringify(saved));else localStorage.removeItem(KEY);
  }catch{keep.checked=false;msg.textContent='浏览器存储不可用，请检查站点数据设置。当前会话仍可使用。'}
 }
 function resetResults(){
  results.textContent='输入上文，或试试下面的开头。';
  for(const text of ['鏡塔残響','Anemo.']){
   const b=document.createElement('button');b.textContent=text;b.onclick=()=>{draft.value=text;$('corpus').value='all';predict()};results.append(b);
  }
 }
 function fit(){
  model=trainLocal(saved);
  $('stats').textContent=model.size+' 组上文 · 已确认 '+saved.flatMap(lines).length+' 句';
  resetResults();
 }
 function predict(){
  const answers=model.predict(draft.value,$('corpus').value);
  results.replaceChildren();
  if(!answers.length){
   results.textContent=key(draft.value)?'没有足够相似的上文。试试其他语料，或先确认一组问答。':'请输入上文，或从左侧取当前文稿。';return;
  }
  for(const item of answers){
   const row=document.createElement('div'),line=document.createElement('p'),cite=document.createElement('small'),send=document.createElement('button');
   line.textContent=item.line;line.dir='auto';cite.textContent=item.name+(item.exact?' · 上文一致':' · 相似上文');
   send.textContent='送到输入框';
   send.onclick=()=>{
    const language=document.getElementById('language');
    if(language&&item.group!=='mine')language.value=item.group==='art'?'art':'zh';
    script.value=item.line;script.dispatchEvent(new Event('input',{bubbles:true}));
    if(language&&item.group!=='mine')language.dispatchEvent(new Event('change',{bubbles:true}));
    script.focus();
   };
   row.append(line,cite,send);results.append(row);
  }
 }
 function setBusy(v){
  busy=v;$('stop').hidden=!v;draft.readOnly=v;
  for(const id of ['lang','copy','asr','go','fit','corpus'])$(id).disabled=v;
  for(const el of results.querySelectorAll('button'))el.disabled=v;
 }
 function stop(message){
  run++;worker?.terminate();worker=null;setBusy(false);msg.textContent=message;
 }
 $('asr').onclick=async()=>{
  if(busy)return;
  const id=++run;setBusy(true);msg.textContent='正在准备音频…';
  try{
   const audio=await mono16(getAudio()||{});
   if(id!==run)return;
   msg.textContent='正在载入多语种 Whisper Tiny…';
   worker=new Worker(import.meta.url,{type:'module'});
   worker.onerror=()=>{if(id===run)stop('本机识别器加载失败。可以重试或手动录入文本。')};
   worker.onmessage=({data})=>{
    if(id!==run)return;
    if(data.status){msg.textContent=data.status;return}
    if(data.error){stop('转写失败，请检查网络和浏览器内存，或手动输入文本。');return}
    if(!data.text){stop('未识别出清晰语音，草稿已保留。');return}
    draft.value=data.text;resetResults();stop('已转写。请先核对文字，再决定是否加入训练。');
   };
   worker.postMessage({audio,language:$('lang').value},[audio.buffer]);
  }catch(error){if(id===run)stop(error.message||'音频处理失败。')}
 };
 $('stop').onclick=()=>stop('已取消转写，当前草稿已保留。');
 $('copy').onclick=()=>{draft.value=script.value;resetResults();draft.focus()};
 $('go').onclick=predict;$('corpus').onchange=predict;
 draft.oninput=()=>{if(!busy)resetResults()};
 $('fit').onclick=()=>{
  const text=draft.value.trim();
  if(!lines(text).length){msg.textContent='请先输入或核对文本。';return}
  if(text.length>6000||saved.join('').length+text.length>LIMIT){msg.textContent='单次最多 6,000 字符，本机对话共可保存 24,000 字符。请缩短文本或清空旧对话。';return}
  saved.push(text);fit();msg.textContent='已重新训练对话模型。'+(saved.flatMap(lines).length===1?'再确认一句即可学到第一组对话。':'');write();
 };
 keep.onchange=()=>{msg.textContent=keep.checked?'已确认的文字将保存在这个浏览器。':'已关闭持久保存，本页仍可使用。';write()};
 $('clear').onclick=()=>{
  if(saved.length&&!confirm(tr('清空全部已确认的对话和当前草稿？作品原文和音频会保留。')))return;
  stop('对话和草稿已清空。');saved=[];draft.value='';keep.checked=false;fit();write();
 };
 fit();
}
