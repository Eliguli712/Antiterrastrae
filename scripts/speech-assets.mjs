// Static assets for the LiveOrca speech workstation. Only tagged, verified public graphs are used.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {piperRoot,voices} from '../assets/speech/piper-meta.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function speechAssets(root,out){
 const src=join(root,'scripts/voice-assets'),dir=join(out,'assets/speech/runtime');
 mkdirSync(dir,{recursive:true});
 const deps=JSON.parse(readFileSync(join(src,'manifest.json'),'utf8'));
 for(const [name,{parts,sha}] of Object.entries(deps)){
  const b=gunzipSync(Buffer.concat(parts.map(p=>readFileSync(join(src,p)))));
  if(hash(b)!==sha)throw Error('Voice dependency integrity failure '+name);
  writeFileSync(join(dir,name),b);
 }
 const dedicated={
  'model_quantized.onnx':'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
  'jf_alpha.bin':'56b479360aad9f367aeb8cef908f9201cf48b4555e488c5f4590c9dfcd978bb6',
  'if_sara.bin':'409b69248798fcdc2542330c76953d230710f19b057e59cb82fdc3c4cf71265c'
 };
 const specialty=Promise.all(Object.entries(dedicated).map(async ([key,h])=>{
  try{
   const base='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/';
   const r=await fetch(base+(key.endsWith('onnx')?'onnx/':'voices/')+key,{signal:AbortSignal.timeout(60000)});
   if(!r.ok)throw Error('Download returned '+r.status);
   const b=Buffer.from(await r.arrayBuffer());
   if(hash(b)!==h)throw Error('Specialist graph hash mismatch');
   for(let i=0;i<b.length;i+=8000000)writeFileSync(join(dir,'kokoro-'+key+'.'+i/8000000),b.subarray(i,i+8000000));
   console.log('Mirrored',key,b.length);
  }catch(e){console.warn('Browser will fetch pinned Kokoro asset',key,e.message)}
 }));
 const graphs={
 'text_encoder_int8.onnx':'f2de9a761a85e5ddd125dee6e05bad1c7ee92c11b83b4d775dab216a6aa41379',
 'fm_decoder_int8.onnx':'3cc2e08a96610d7ea1b227398e97cdbbe0414499741d3aec0b8113db2a2ab251'
 };
 await Promise.all(Object.entries(graphs).map(async ([key,h])=>{
  // The web client can also verify and fetch the same pinned public graph if mirroring is unavailable.
  for(const rev of ['889dd609a42f0de9cf9aac335eae42677becb1b9','main']){
   try{
    const r=await fetch('https://huggingface.co/k2-fsa/ZipVoice/resolve/'+rev+'/zipvoice_distill/'+key,{signal:AbortSignal.timeout(42000)});
    if(!r.ok)throw Error('Download returned '+r.status);
    let b=Buffer.from(await r.arrayBuffer());if(hash(b)!==h)throw Error('Voice graph hash mismatch');
    for(let i=0;i<b.length;i+=8000000)writeFileSync(join(dir,key+'.'+i/8000000),b.subarray(i,i+8000000));
    console.log('Mirrored',key,b.length);return;
   }catch(e){console.warn('Speech model mirror',key,e.message)}
  }
 }));
 await specialty;
 // Load the specialist graphs in pairs so the build stays within its memory budget.
 const queue=Object.values(voices);
 async function mirrorVoice(){
  while(queue.length){
   const item=queue.shift();
   try{
    const r=await fetch(piperRoot+item.path,{signal:AbortSignal.timeout(58000)});
    if(!r.ok)throw Error(String(r.status));
    const b=Buffer.from(await r.arrayBuffer());
    if(hash(b)!==item.sha)throw Error('checksum');
    for(let i=0;i<b.length;i+=8000000)writeFileSync(join(dir,'piper-'+item.name+'.'+i/8000000),b.subarray(i,i+8000000));
    console.log('Mirrored',item.name,b.length);
   }catch(e){console.warn('Pinned voice available through fallback',item.name,e.message)}
  }
 }
 await Promise.all([mirrorVoice(),mirrorVoice()]);
}
// A small uncompressed parameter bundle generated from the same assets actually used for inference.
export function releaseWeights(out) {
 for(const version of ['v50','v51','v52','v53','v54','v55']) {
 const filename = version==='v50'?'voice.json':'voice-'+version+'.json';
 const folder=join(out,'assets/speech'),meta=JSON.parse(readFileSync(join(folder,'model',filename),'utf8'));
 const entries=['voice.json','pace.onnx','prompt.f32',...meta.spec].map(n=>['model/'+n,readFileSync(join(folder,'model',n==='voice.json'?filename:n))]);
 if(version==='v55')for(const file of ['model/tone-v55.mjs','tone55.mjs','prosody55.mjs','refine55.mjs','model/tone-v54.mjs','model/tone-v53.mjs','model/tone-v52.mjs','tone54.mjs','tone53.mjs','tone.mjs','mandarin.mjs','mel53.mjs','yi53.mjs','yi54.mjs','phrasing.mjs','contour.mjs','piper.mjs','aaineae.mjs','engine.mjs','language.mjs','foreign.mjs','literary.mjs','japanese.mjs'])entries.push([file,readFileSync(join(folder,file))]);
 if(version==='v54')for(const file of ['model/tone-v54.mjs','model/tone-v53.mjs','model/tone-v52.mjs','tone54.mjs','tone53.mjs','tone.mjs','mandarin.mjs','mel53.mjs','yi53.mjs','yi54.mjs','phrasing.mjs','contour.mjs','piper.mjs','aaineae.mjs','engine.mjs','language.mjs','foreign.mjs','literary.mjs','japanese.mjs'])entries.push([file,readFileSync(join(folder,file))]);
 if(version==='v53')for(const file of ['model/tone-v53.mjs','model/tone-v52.mjs','tone53.mjs','mandarin.mjs','mel53.mjs','yi53.mjs','piper.mjs','aaineae.mjs','engine.mjs','language.mjs','foreign.mjs','literary.mjs'])entries.push([file,readFileSync(join(folder,file))]);
 if(version==='v52')for(const file of ['model/tone-v52.mjs','tone.mjs','mandarin.mjs'])entries.push([file,readFileSync(join(folder,file))]);
 entries.push(['README.txt',Buffer.from('LiveOrca '+version.toUpperCase()+' speech inference parameters\n24 kHz, mono. The prompt features are derived from synthetic V48 and V49 samples.\nConcatenate vNN.bin in the order specified by voice.json to recover the quantized Vocos graph.\nThe application also uses the public ZipVoice Distill INT8 encoder and decoder, which are distributed separately.\nSource: https://github.com/Eliguli712/Antiterrastrae/tree/main/assets/speech\n')]);
 const crcMap=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0});
 let items=[],index=[],offset=0;
 for(const [name,buf] of entries){
  let crc=-1;for(const a of buf)crc=crcMap[(crc^a)&255]^(crc>>>8);crc=(crc^-1)>>>0;
  const b=Buffer.from(name),header=Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x21,12);
  header.writeUInt32LE(crc,14);header.writeUInt32LE(buf.length,18);header.writeUInt32LE(buf.length,22);header.writeUInt16LE(b.length,26);
  let info=Buffer.alloc(46);info.writeUInt32LE(0x02014b50);info.writeUInt16LE(20,4);header.copy(info,6,4,30);info.writeUInt32LE(offset,42);items.push(header,b,buf);index.push(info,b);offset+=header.length+b.length+buf.length;
 }
 let tab=Buffer.concat(index);const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(tab.length,12);end.writeUInt32LE(offset,16);
 writeFileSync(join(folder,'tests/'+version+'-params.zip'),Buffer.concat([...items,tab,end]));
}
}
