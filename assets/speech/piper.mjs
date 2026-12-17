import {piperRoot,voices} from './piper-meta.mjs';
const recent=new Map();
async function load(meta,io){
 let b;
 try{
  b=await io.collect(Array.from({length:Math.ceil(meta.size/8000000)},(_,i)=>'runtime/piper-'+meta.name+'.'+i),meta.size);
  if(await io.digest(b)!==meta.sha)throw Error('checksum');
 }catch{
  b=await io.file(piperRoot+meta.path);
  if(await io.digest(b)!==meta.sha)throw Error('Voice checksum');
 }
 return io.session(b);
}
export async function sayPiper(text,lang,io){
 const cfg=voices[lang],map=cfg.ids;
 if(!recent.has(lang)){
  if(recent.size>=2){
   const old=recent.keys().next().value;
   const value=recent.get(old);recent.delete(old);
   await value.then(s=>s.release()).catch(()=>{});
  }
  recent.set(lang,load(cfg,io).catch(err=>{recent.delete(lang);throw err}));
 }
 const [model,ipa]=await Promise.all([recent.get(lang),io.ipa(text,lang,true)]);
 const greek=io.voicedGreek&&lang==='el';
 const phon=(greek?ipa.replace(/s(?=[mnlvrðɣβ])/gu,'z'):ipa).normalize('NFD').replace(/\s+/g,' ').trim();
 const ids=[...map['^'],...map['_']];
 for(const s of phon+(/[!?.]$/.test(phon)?'':text.match(/[!?.]$/)?.[0]||'.')){
  if(!map[s]){
   if(/\p{L}/u.test(s))throw Error('Missing pronunciation '+s);
   continue;
  }
  ids.push(...map[s],...map['_']);
 }
 if(ids.length<6)throw Error('Missing pronunciation');
 ids.push(...map['$']);
 const {noise_scale,length_scale,noise_w}=cfg.scales;
 const result=await io.run(model,{input:io.vec(ids),input_lengths:io.L([ids.length],[1]),scales:io.F(Float32Array.of(greek?.14:noise_scale,greek?length_scale*1.065:length_scale,greek?.15:noise_w),[3])});
 const ratio=cfg.rate/24000,a=result.data,x=new Float32Array(Math.floor((a.length-1)/ratio));
 for(let k=0;k<x.length;k++){const u=k*ratio,i=Math.floor(u);x[k]=a[i]+(a[i+1]-a[i])*(u-i)}
 return {x:io.clean(x),phon,model:'Piper · '+cfg.name};
}
