import {refine55,repair55} from './refine55.mjs';
import {intent,phrases,effects} from './phrasing.mjs';
import {contour} from './contour.mjs';
import {contextual55} from './tone55.mjs';
import {contextual54} from './tone54.mjs';
import {readHan,literary} from './literary.mjs';
import {arcanian} from './aaineae.mjs';
import {contextual} from './tone.mjs';
import {refine} from './mandarin.mjs';
import {pieces,churchSlavonic} from './language.mjs';
import {japaneseReading} from './japanese.mjs';
import {contextual53} from './tone53.mjs';
import {logMel53} from './mel53.mjs';
// LiveOrca V53. Inference runs in a dedicated worker with local text and no recordings.
import * as ort from './runtime/ort.wasm.min.mjs';
import './runtime/pinyin.js';
ort.env.wasm.wasmPaths=new URL('./runtime/',import.meta.url).href;
ort.env.wasm.numThreads=1;
ort.env.wasm.proxy=false;
ort.env.logLevel='error';
let shared, phoneEngine, M, downloaded=0;
const vocoders = new Map();
const hz=24000, sheet='v50.3', base=new URL('./',import.meta.url);
const post=d=>self.postMessage(d);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const digest=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',x))].map(n=>n.toString(16).padStart(2,'0')).join('');
const manifest={
  'text_encoder_int8.onnx':[5570211,'f2de9a761a85e5ddd125dee6e05bad1c7ee92c11b83b4d775dab216a6aa41379'],
  'fm_decoder_int8.onnx':[124657100,'3cc2e08a96610d7ea1b227398e97cdbbe0414499741d3aec0b8113db2a2ab251']
};
const status=(name,n=0)=>post({stage:name,n});
async function file(path,cache=true) {
 const url=new URL(path,base);let db,res;
 if(cache)try{db=await caches.open('liveorca-speech-'+sheet);res=await db.match(url.href)}catch{}
 if(!res) {
   res=await fetch(url,{credentials:'omit'});
   if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('Missing '+path+' '+res.status);
   if(db)try{await db.put(url.href,res.clone())}catch{}
 }
 const a=new Uint8Array(await res.arrayBuffer());downloaded+=a.length;
 status('model',Math.min(.96,downloaded/145000000));return a;
}
async function collect(urls,size=0) {
 const pieces=[]; let j=0;
 const next=async()=>{while(j<urls.length){let k=j++;pieces[k]=await file(urls[k])}};
 await Promise.all(Array.from({length:Math.min(4,urls.length)},next));
 const z=new Uint8Array(size||pieces.reduce((n,a)=>n+a.length,0));let i=0;for(let a of pieces){z.set(a,i);i+=a.length}
 return z;
}
async function graph(key) {
 const [size,hash]=manifest[key];let data;
 try{
  data=await collect(Array.from({length:Math.ceil(size/8000000)},(_,i)=>'runtime/'+key+'.'+i),size);
  if((await digest(data))!==hash)throw Error('checksum')
 }catch{
  data=await file('https://huggingface.co/k2-fsa/ZipVoice/resolve/889dd609a42f0de9cf9aac335eae42677becb1b9/zipvoice_distill/'+key);
  if(await digest(data)!==hash)throw Error('Cannot verify '+key)
 }
 return session(data);
}
async function session(data){return ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:true,enableMemPattern:false})}
async function sharedModels() {
 const [enc,dec,pace,promptBytes]=await Promise.all([
   graph('text_encoder_int8.onnx'), graph('fm_decoder_int8.onnx'),
   file('model/pace.onnx').then(session), file('model/prompt.f32')
 ]);
 return {enc,dec,pace,prompt:new Float32Array(promptBytes.buffer)};
}
async function loadVocoder(version) {
 const path = version==='v50'?'model/voice.json':'model/voice-'+version+'.json';
 const meta=JSON.parse(new TextDecoder().decode(await file(path,false)));
 if(meta.synthesis.toLowerCase()!==version) throw Error('Voice manifest mismatch');
 const bytes=await collect(meta.spec.map(name=>'model/'+name));
 if(await digest(bytes)!==meta.sha) throw Error('Voice checksum');
 return {meta,voc:await session(bytes)};
}
async function models(version) {
 status('model');
 shared??=sharedModels().catch(error=>{shared=null;throw error});
 if(!vocoders.has(version)) {
  vocoders.set(version,loadVocoder(version).catch(error=>{vocoders.delete(version);throw error}));
 }
 const [common,{meta,voc}]=await Promise.all([shared,vocoders.get(version)]);
 M=meta;
 status('ready',1);
 return {...common,voc};
}
async function phones(){
 if(phoneEngine)return phoneEngine;
 status('phonemes');const factory=(await import('./runtime/espeak-ng.mjs')).default;
 const module=await factory({locateFile:s=>new URL('runtime/'+s,base).href});
 const s=new module.eSpeakNGWorker();
 phoneEngine={s,module,names:s.list_voices().flatMap(q=>q.languages.map(l=>l.name))};return phoneEngine
}
async function ipa(t,l,original=false) {
 const {s}=await phones();
 let name=l==='zh'?'cmn':l;
 if(s.set_voice(name)!==0)throw Error('Language unavailable: '+name);
 if(original)return s.synthesize_ipa(t).ipa.trim().replace(/_/gu,'').replace(/\([a-z-]+\)/g,'').replace(/g/g,'ɡ');
 let v=s.synthesize_ipa(t).ipa.trim().replace(/_/gu,'').replace(/\n+/g,', ').replace(/\([a-z-]+\)/g,'').replace(/g/g,'ɡ').replace(/ä/g,'a').replace(/ɫ/g,'l').replace(/ɝ/g,'ɜɹ').replace(/ɽ/g,'ɾ').replace(/ɯ/g,'u');
 return v;
}
const digits='零一二三四五六七八九';
function zhNumber(t){
 return t.replace(/\d+/g,(v,i,s)=>{
  if(v.length>4||v[0]==='0'||s[i+v.length]==='年'||s[i-1]==='.')return [...v].map(c=>digits[c]).join('');
  let q='';for(let k=0;k<v.length;k++){
   let n=Number(v[k]),order=v.length-1-k;
   if(n)q+=(n===1&&order===1&&!q?'':digits[n])+['','十','百','千'][order];
   else if(+v.slice(k+1)&&!q.endsWith('零'))q+='零';
  }return q
 })
}
const neutralMap={欢:'huan1',歡:'huan1',友:'you3',睛:'jing1',服:'fu2',事:'shi4',爸:'ba4',妈:'ma1',媽:'ma1',哥:'ge1',姐:'jie3',妹:'mei4',弟:'di4'};
function splitpy(py){const u=py.slice(0,-1),init=u.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/i)?.[0]||'';return [init,u.slice(init.length),Number(py.at(-1))]}
function chinese(txt) {
 const a=globalThis.pinyinPro.pinyin(txt,{toneType:'num',type:'array',v:true,nonZh:'consecutive',toneSandhi:true}).map(x=>x.replace(/0$/,'5'));
 if(M.synthesis==='V55'){
  const best=refine55(txt,literary(txt,contextual55(txt,a)));
  return [best,best,a];
 }
 if(M.synthesis==='V54'){
  const best=literary(txt,contextual54(txt,a));
  return [best,best,a];
 }
 if(M.synthesis==='V53'){
  const best=literary(txt,contextual53(txt,a));
  return [best,best,a];
 }
 if(M.synthesis==='V52'){
  const best=literary(txt,contextual(txt,a));
  return [best,best,a];
 }
 const chars=[...txt];const base=M.synthesis==='V51'?refine(txt,a):a.slice(),light=base.slice();
 for(let j=0;j<a.length;j++){
   const c=chars[j],b=chars[j-1];
   if(c==='欢'||c==='歡'){if(b==='喜'){base[j]='huan1';light[j]='huan5'}}
   if(neutralMap[c]&&a[j].endsWith('5'))base[j]=neutralMap[c];
   if(c===b&&/爸爸|妈妈|哥哥|姐姐|弟弟|妹妹|奶奶|爷爷|爺爺|媽媽/.test(c+c))light[j]=a[j].slice(0,-1)+'5';
   if(c==='地'&&b&&chars[j-2]===b){light[j]=base[j]='de5'}
 }
 for(const list of [base,light])for(let j=0;j<list.length-1;j++)if(list[j].endsWith('3')&&list[j+1].endsWith('3'))list[j]=list[j].slice(0,-1)+'2';
 return [base,light,a];
}
function encode(p,tokens){
 if(!/^[a-zü]+[12345]$/.test(p))throw Error('Missing pronunciation '+p);
 if(/^ng[1-5]$/.test(p)){tokens.push(M.vocab.ng5);return}
 let [i,f,k]=splitpy(p);const v=M.vocab;
 if(i&&v[i+'0']!==undefined)tokens.push(v[i+'0']);
 let x=v[f+k]??v[f+'3']??v[f+'1']??v[f+'4']??v[f.replace('ve','ue')+k];
 if(x===undefined)throw Error('Unrecognized syllable '+p);tokens.push(x)
}
const F=(v,dims=[])=>new ort.Tensor('float32',v instanceof Float32Array?v:Float32Array.of(v),dims);
const L=(v,dims)=>new ort.Tensor('int64',BigInt64Array.from(v,BigInt),dims);
const vec=q=>L(q,[1,q.length]);
const run=async (session,x)=>(await session.run(x))[session.outputNames[0]];
async function front(text,lang){
 let v=M.vocab,a=[],b=[],r=[],en=0,phon=[],sil=(text.match(/[,;:]/g)||[]).length;
 const add=(key)=>{if(v[key]!==undefined){a.push(v[key]);b.push(v[key])}};
 const latin=async(t,l)=>{const ip=await ipa(t,l);if(!ip.trim()||!Array.from(ip).some(c=>v[c]!==undefined&&/\p{L}/u.test(c)))throw Error('Missing pronunciation '+t);phon.push(ip);for(const c of ip)if(v[c]!==undefined){add(c);if(!/[ ,ˈˌː]/.test(c))en++}};
 if(lang==='zh'){
   const source=zhNumber(readHan(text).replace(/泠珞/g,'灵洛').replace(/([0-9])\.([0-9])/g,'$1点$2'));
   for(const token of source.match(/[\p{Script=Han}]+|[a-zA-ZÀ-žΑ-ωἀ-῾А-яЁё]+|./gu)||[]){
    if(/^\p{Script=Han}/u.test(token)){
     let [normal,candidate,raw]=chinese(token);
     for(let i=0;i<raw.length;i++){
      if(!/[1-5]$/.test(raw[i]))throw Error('Missing pronunciation '+raw[i]);
      const [on,fy,n]=splitpy(raw[i]);let vi=M.final.indexOf(fy);
      if(vi<0)vi=M.final.indexOf(fy==='ve'?'ue':'a');
      r.push(Math.max(0,M.initial.indexOf(on)),vi,n,Number(normal[i].at(-1)));
      encode(normal[i],a);encode(candidate[i],b);phon.push(candidate[i])
     }
    }else if(/[a-zA-ZÀ-žΑ-ωἀ-῾А-яЁё]/.test(token))await latin(token,'en-us');
    else if(/[,.:;!?]/.test(token))add(token)
   }
 }else{await latin(text,lang);if(/[?!.,]$/.test(text))add(text.at(-1))}
 if(!a.length)throw Error('No pronounceable symbols');
 if(!/[!?.,;:]$/.test(text))add('.');
 return {a,b,r,en,sil,phon:phon.join(' ')};
}
function noise(n,seed){
 let c=seed|0;const rand=()=>{c^=c<<13;c^=c>>>17;c^=c<<5;return ((c>>>0)+1)/4294967297};
 let x=new Float32Array(n);for(let i=0;i<n;i+=2){let r=Math.sqrt(-2*Math.log(rand())),a=rand()*Math.PI*2;x[i]=r*Math.cos(a);x[i+1]=r*Math.sin(a)}
 return x
}
const twopi=2*Math.PI,nn=1024,windowH=Float64Array.from({length:nn},(_,i)=>(1-Math.cos(twopi*i/nn))/2);
function inverse(re,im) {
 for(let i=1,j=0;i<nn;i++){let bit=nn>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){let x=re[i];re[i]=re[j];re[j]=x; x=im[i];im[i]=im[j];im[j]=x}}
 for(let len=2;len<=nn;len*=2){let wr=Math.cos(twopi/len),wi=Math.sin(twopi/len);
  for(let i=0;i<nn;i+=len){let ur=1,ui=0;for(let j=i;j<i+len/2;j++){
    let k=j+len/2,vr=re[k]*ur-im[k]*ui,vi=re[k]*ui+im[k]*ur;
    re[k]=re[j]-vr;im[k]=im[j]-vi;re[j]+=vr;im[j]+=vi;
    let nt=ur*wr-ui*wi;ui=ur*wi+ui*wr;ur=nt;
  }}
 }
}
function istft(spec) {
 const frames=spec.length/1026,len=(frames-1)*256+nn;
 let y=new Float32Array(len),weight=new Float32Array(len),re=new Float64Array(nn),im=new Float64Array(nn);
 for(let t=0;t<frames;t++){
  for(let k=0;k<=512;k++){
   let j=t*1026+k,amp=Math.min(Math.exp(spec[j]),100),p=spec[j+513];
   re[k]=amp*Math.cos(p);im[k]=k===0||k===512?0:amp*Math.sin(p);
   if(k&&k<512){re[nn-k]=re[k];im[nn-k]=-im[k]}
  }
  inverse(re,im);for(let i=0;i<nn;i++){let j=256*t+i;y[j]+=re[i]*windowH[i]/nn;weight[j]+=windowH[i]*windowH[i]}
 }
 y=y.subarray(512,len-512);for(let i=0;i<y.length;i++)y[i]/=weight[i+512];
 return y
}
function clean(x) {
 let mu=0,peak=0,rms=0;for(let z of x)mu+=z/x.length;
 for(let j=0;j<x.length;j++){x[j]-=mu;peak=Math.max(peak,Math.abs(x[j]));rms+=x[j]**2}
 if(!Number.isFinite(peak)||peak<.00002)throw Error('Silent inference');
 const gain=Math.min(.88/peak,.106/Math.sqrt(rms/x.length));let begin=0,end=x.length;
 for(let j=0;j<x.length;j++)x[j]*=gain;
 while(begin<end&&Math.abs(x[begin])<.008)begin++;
 while(end>begin&&Math.abs(x[end-1])<.004)end--;
 let y=x.slice(Math.max(0,begin-1320),Math.min(x.length,end+2400));
 for(let i=0;i<y.length;i++)y[i]*=Math.min(1,i/200,(y.length-i-1)/330);return y
}
async function neural(model,t,l,config,id,total){
 let {enc,dec,voc,pace,prompt}=model,{a,b,r,en,sil,phon}=await front(t,l);
 let pt=vec(M.prompt),n=M.frames,plen=L([n],[]),ta=vec(a),tb=vec(b);
 const read=(tok,rate)=>run(enc,{tokens:tok,prompt_tokens:pt,prompt_features_len:plen,speed:F(rate)});
 let tc=await read(ta,1),base=tc.dims[1]-n,syl=r.length/4;
 let targetTime=base*256/hz;
 if(syl){
  const pred=(await run(pace,{phones:L(r,[syl,4])})).data.reduce((t,v)=>t+v,0);
  let q=syl*.22,k=M.coef,z=k[0]+k[1]*q+k[2]*(pred*.01-q);
  targetTime=Math.max(.48*base*256/hz+.52*(z+.08*en),syl*M.mean+en*.073)+.105+.125*sil
 }else targetTime=clamp(base*256/hz,en*.054+.13,en*.105+.33);
 const seconds=clamp(targetTime/config.rate,.55,10.5);
 let target=Math.round(seconds*hz/256);
 let speed=clamp((base+n)/(target+n),.48,1.5);tc=await read(ta,speed);
 let frames=tc.dims[1];
 if(Math.abs(frames-n-target)>2){let lo=.48,hi=1.50;for(let j=0;j<7;j++){
  let rate=(lo+hi)/2,c=await read(ta,rate),k=c.dims[1];
  if(Math.abs(k-n-target)<Math.abs(frames-n-target)){tc=c;frames=k;speed=rate}
  if(Math.abs(frames-n-target)<2)break;
  if(k-n>target)lo=rate;else hi=rate
 }}
 if(a.some((v,j)=>v!==b[j])){const alt=await read(tb,speed);if(tc.data.length===alt.data.length)for(let j=0;j<tc.data.length;j++)tc.data[j]=tc.data[j]*.52+alt.data[j]*.48}
 const size=[1,frames,100],s=new Float32Array(frames*100);s.set(prompt);
 const wave=noise(s.length,config.seed+id*733);
 const xx=F(wave,size),sp=F(s,size),g=F(config.guide);
 const steps=config.steps;
 for(let k=0;k<steps;k++){
  const t=k/(2*steps-k),u=(k+1)/(2*steps-k-1);
  const res=await run(dec,{t:F(t),x:xx,text_condition:tc,speech_condition:sp,guidance_scale:g});
  for(let j=0;j<wave.length;j++)wave[j]+=(u-t)*res.data[j];
  post({stage:'render',i:id,count:total,n:(k+1)/steps})
 }
 const spec=await run(voc,{mel:F(wave.slice(100*n),[1,frames-n,100])});
 return {x:clean(istft(spec.data)),phon}
}
async function simple(t,l,opt) {
 const {s}=await phones();let voice=l==='zh'?'cmn':l;if(s.set_voice(voice)!==0)throw Error('Unsupported '+l);
 s.set_rate(Math.round(157*opt.rate));s.set_pitch(56);s.set_range(59);
 let parts=[],len=0;s.synthesize(t,a=>{if(a?.length){parts.push(a.slice());len+=a.length}return 0});
 let input=new Int16Array(len),j=0;for(const a of parts){input.set(a,j);j+=a.length}
 let ratio=s.get_samplerate()/hz;let x=new Float32Array(Math.floor((len-1)/ratio));for(let j=0;j<x.length;j++){let k=j*ratio,i=Math.floor(k);x[j]=(input[i]*(i+1-k)+input[i+1]*(k-i))/32768}
 return {x:clean(x),phon:await ipa(t,l)}
}
function join(parts){
 let y=new Float32Array(parts.reduce((n,z)=>n+z.length,0));let j=0;
 for(let z of parts){y.set(z,j);j+=z.length}return y
}
self.onmessage=async e=>{
 try{
  const {text,lang,engine}=e.data,config={rate:1,steps:8,guide:3,seed:145,...e.data};
  const trainedSession=['v53','v54','v55'].includes(engine);
  let arr=pieces(text,lang);
  const prosody=['v54','v55'].includes(engine)&&config.expressive;
  if(trainedSession){
    for(let j=arr.length-1;j>=0;j--){
     const [t,l]=arr[j];
     if(l==='ja'&&j&&arr[j-1][1]==='ja'&&!/[.?!,、。？！]$/.test(arr[j-1][0])&&arr[j-1][0].length+t.length<=24)
       arr.splice(j-1,2,[arr[j-1][0]+' '+t,'ja']);
     if(l==='art'){
      const chunks=t.split(/(?<=s)\s+(?=h[aeiou])/iu);
      if(chunks.length>1)arr.splice(j,1,...chunks.map(c=>[c,l]));
     }
    }
  }
  if(config.expressive && ['v52','v53','v54','v55'].includes(engine)){
   for(let j=arr.length-1;j>=0;j--){
    const [sentence,code]=arr[j];
    const clauses=sentence.split(/(?<=[,;:…])(?=.{3})|(?=但是|可是|不过|然而|然今|或许|忽然|彼女頓悟|而我)/u).filter(x=>x.trim());
    if(clauses.length>1&&clauses.every(x=>x.trim().length>2))arr.splice(j,1,...clauses.map(x=>[x.trim(),code]));
   }
  }
  if(prosody)arr=phrases(arr);
  const mixed=['v54','v55'].includes(engine)&&new Set(arr.map(r=>r[1])).size>1;
  if(!arr.length)throw Error('No words');
  const neuralVoice=['v50','v51','v52','v53','v54','v55'].includes(engine);
  const prepared=Promise.all(arr.map(async ([part,language])=>{
    let spoken=part;
    if(trainedSession&&language==='zh'&&config.poemReading!=='nie')spoken=spoken.replace(/囁(?=者)/gu,'摄');
    if(config.expressive&&language==='zh'){
      spoken=spoken.replace(/(似乎|好像|我想|也许|大概|其实|我记得)(?![,.:;?!])/g,'$1,');
    }
    if(language==='ja'){
      const digits='ゼロ イチ ニ サン ヨン ゴ ロク ナナ ハチ キュウ'.split(' ');
      spoken=await japaneseReading(part.replace(/[0-9]/g,n=>digits[Number(n)]));
    }
    if(language==='cu')spoken=churchSlavonic(part);
    if(language==='ar')spoken=part.replace(/(?<!\p{L})مرحبا(?!\p{L})/gu,'مَرْحَبًا');
    const voice = ({cu:'ru','fr-fr':'fr'})[language] || language;
    return {part,spoken,language,voice};
  }));
  const isPiper=lang=>['de','ru','el','ar','cu'].includes(lang);
  const specialized=lang=>lang==='art'||((trainedSession||config.specialist!==false)&&(
    (['v51','v52','v53','v54','v55'].includes(engine)&&['ja','it'].includes(lang))||
    (['v52','v53','v54','v55'].includes(engine)&&(isPiper(lang)||lang==='la'))
  ));
  const needsBase=neuralVoice&&arr.some(([,language])=>!specialized(language));
  async function trainedOnly(){
    if(!vocoders.has(engine))vocoders.set(engine,loadVocoder(engine).catch(err=>{vocoders.delete(engine);throw err}));
    const {meta,voc}=await vocoders.get(engine);M=meta;
    return {voc};
  }
  const [model,segments]=await Promise.all([needsBase?models(engine):trainedSession?trainedOnly():null,prepared]);
  let ys=[new Float32Array(600)],data=[];
  for(let i=0;i<arr.length;i++){
   const {part,spoken:t,language,voice:l}=segments[i];post({stage:'render',i,count:arr.length,n:0});
   const mood=prosody?intent(part):'plain';
   const [pace,pause]=effects[mood];
   let result;
   if(specialized(language)){
    const io={collect,digest,file,session,ipa,run,vec,F,L,clean,voicedGreek:trainedSession,speed:trainedSession&&language==='art'?(/[.!?]$/.test(t)?.966:1.018):1};
    io.speed*=pace;
    if(['v54','v55'].includes(engine)&&language==='el'&&/^κόσμε[.!,;?]?$/iu.test(t.trim())){
      const {specialist}=await import('./foreign.mjs');
      io.phonetic='kˈozme'+(t.trim().endsWith('!')?'!':'.');
      io.speed=.88;
      if(engine==='v55')Object.assign(io,(await import('./prosody55.mjs')).greek55(t));
      result=await specialist(t,l,io);
    }else if(isPiper(language)){
      try{
        const {sayPiper}=await import('./piper.mjs');
        result=await sayPiper(t,l,io);
      }catch(err){
        if(trainedSession)throw err;
        // Retain a complete audible phrase when a heavyweight voice cannot load.
        result=await simple(t,l,config);result.model='eSpeak · 备用';
      }
    }else{
      const {specialist}=await import('./foreign.mjs');
      if(language==='art')io.phonetic=arcanian(t);
      if(language==='la')io.phonetic=(await ipa(t,l)).replace(/w/g,'w').replace(/ʊ/g,'u').replace(/ɪ/g,'i').replace(/r/g,'ɾ').replace(/ɐ/g,'a').replace(/ɛ/g,'e');
      result=await specialist(t,l,io);
    }
   }else{
    const thoughtful=/[?]|想|犹豫|記憶|回想|不知|其实/.test(t);
    const lively=/[!]|开心|快看|欢笑|太好了/.test(t);
    const local=prosody?{...config,rate:config.rate*pace}:config.expressive?{...config,rate:config.rate*(thoughtful?.947:lively?1.045:.985)}:config;
    result=neuralVoice?await neural(model,t,l,local,i,arr.length):await simple(t,l,local);
   }
   if(trainedSession){
    if(specialized(language)){
     const mel=logMel53(result.x,inverse,windowH);
     const spec=await run(model.voc,{mel:F(mel,[1,mel.length/100,100])});
     result.x=clean(istft(spec.data));
    }
    if(engine==='v55'){
     const {accent55}=await import('./prosody55.mjs');
     result.x=accent55(result.x,t,language,result.phon);
    }else if(language==='zh'&&/^嗖\s*一\s*下/u.test(t)){
     const {shapeYi53}=await import(engine==='v54'?'./yi54.mjs':'./yi53.mjs');
     result.x=shapeYi53(result.x,t);
    }
    result.model=engine.toUpperCase()+' · '+(result.model||'ZipVoice');
   }
   if(mixed||prosody)result.x=contour(result.x,mixed,mood,['zh','yue'].includes(language));
   if(engine==='v55')result.x=repair55(result.x,t,language,result.phon,mixed);
   const {x,phon}=result;
   let gap=i===arr.length-1?.16:/[.!?]$/.test(t)?.24:.105;
   if(['v52','v53','v54','v55'].includes(engine)&&i+1<arr.length){
    const switchLang=segments[i+1].language!==language;
    gap=/[!?]$/.test(t)?.32:/[.]$/.test(t)?.24:/[;:]$/.test(t)?.21:/[,]$/.test(t)?.145:switchLang?.083:.046;
    if(trainedSession&&language==='art'&&/s$/i.test(t)&&/^h[aeiou]/i.test(segments[i+1].spoken))gap=.068;
    if(prosody)gap*=pause;else if(config.expressive)gap*=1.16;
   }
   if(!x.length||!phon.trim())throw Error('Missing pronunciation '+part);
   ys.push(x,new Float32Array(Math.round(hz*gap)));
   data.push({part,mood,lang:language,trained:trainedSession?M.sha:undefined,model:result.model||engine,gap,phon:part===t?phon:t+' · '+phon,sec:x.length/hz})
  }
  let y=join(ys);self.postMessage({stage:'done',data,y,hz},[y.buffer]);
 }catch(error){post({stage:'error',message:String(error),detail:error.stack?.slice(0,640)})}
}
