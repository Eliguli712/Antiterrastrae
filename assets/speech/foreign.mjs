const vocabulary = {"$": 0, ";": 1, ":": 2, ",": 3, ".": 4, "!": 5, "?": 6, "—": 9, "…": 10, "\"": 11, "(": 12, ")": 13, "“": 14, "”": 15, " ": 16, "̃": 17, "ʣ": 18, "ʥ": 19, "ʦ": 20, "ʨ": 21, "ᵝ": 22, "ꭧ": 23, "A": 24, "I": 25, "O": 31, "Q": 33, "S": 35, "T": 36, "W": 39, "Y": 41, "ᵊ": 42, "a": 43, "b": 44, "c": 45, "d": 46, "e": 47, "f": 48, "h": 50, "i": 51, "j": 52, "k": 53, "l": 54, "m": 55, "n": 56, "o": 57, "p": 58, "q": 59, "r": 60, "s": 61, "t": 62, "u": 63, "v": 64, "w": 65, "x": 66, "y": 67, "z": 68, "ɑ": 69, "ɐ": 70, "ɒ": 71, "æ": 72, "β": 75, "ɔ": 76, "ɕ": 77, "ç": 78, "ɖ": 80, "ð": 81, "ʤ": 82, "ə": 83, "ɚ": 85, "ɛ": 86, "ɜ": 87, "ɟ": 90, "ɡ": 92, "ɥ": 99, "ɨ": 101, "ɪ": 102, "ʝ": 103, "ɯ": 110, "ɰ": 111, "ŋ": 112, "ɳ": 113, "ɲ": 114, "ɴ": 115, "ø": 116, "ɸ": 118, "θ": 119, "œ": 120, "ɹ": 123, "ɾ": 125, "ɻ": 126, "ʁ": 128, "ɽ": 129, "ʂ": 130, "ʃ": 131, "ʈ": 132, "ʧ": 133, "ʊ": 135, "ʋ": 136, "ʌ": 138, "ɣ": 139, "ɤ": 140, "χ": 142, "ʎ": 143, "ʒ": 147, "ʔ": 148, "ˈ": 156, "ˌ": 157, "ː": 158, "ʰ": 162, "ʲ": 164, "↓": 169, "→": 171, "↗": 172, "↘": 173, "ᵻ": 177};
// ONNX Community Kokoro-82M v1.0. Load only the voice required by the current text.
const release = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/';
const files = {
  'model_quantized.onnx':[92361116,'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'],
  'jf_alpha.bin':[522240,'56b479360aad9f367aeb8cef908f9201cf48b4555e488c5f4590c9dfcd978bb6'],
  'if_sara.bin':[522240,'409b69248798fcdc2542330c76953d230710f19b057e59cb82fdc3c4cf71265c']
};
const kana = {};
for(const [letters,pronunciations] of [
 ['アイウエオ','a i ɯ e o'],['カキクケコ','ka kʲi kɯ ke ko'],['ガギグゲゴ','ɡa ɡʲi ɡɯ ɡe ɡo'],
 ['サシスセソ','sa ɕi sɨ se so'],['ザジズゼゾ','za ʥi zɨ ze zo'],['タチツテト','ta ʨi ʦɨ te to'],
 ['ダヂヅデド','da ʥi zɨ de do'],['ナニヌネノ','na ɲi nɯ ne no'],['ハヒフヘホ','ha çi ɸɯ he ho'],
 ['バビブベボ','ba bʲi bɯ be bo'],['パピプペポ','pa pʲi pɯ pe po'],['マミムメモ','ma mʲi mɯ me mo'],
 ['ヤユヨ','ja jɯ jo'],['ラリルレロ','ɾa ɾʲi ɾɯ ɾe ɾo'],['ワヰヱヲンッーヴ','wa i e o ɴ ʔ ː vɯ'],
 ['ァィゥェォャュョヮヵヶ','a i ɯ e o ja jɯ jo wa ka ke']
]){
 const phones=pronunciations.split(' ');
 Array.from(letters).forEach((letter,index)=>{kana[letter]=phones[index]});
}
const extended={ティ:'ti',ディ:'di',ファ:'ɸa',フィ:'ɸi',フェ:'ɸe',フォ:'ɸo',シェ:'ɕe',ジェ:'ʥe',チェ:'ʨe',ウィ:'wi',ウェ:'we',ウォ:'wo',トゥ:'tɯ',ドゥ:'dɯ'};
function kanaPhones(text) {
 const source=text.replace(/[ぁ-ゖ]/gu,c=>String.fromCodePoint(c.codePointAt(0)+96));
 let result='';
 for(let i=0;i<source.length;i++) {
  const char=source[i],next=source[i+1];
  const pair=extended[char+next];
  if(pair){result+=pair;i++;continue}
  let sound=kana[char];
  if(sound?.endsWith('i')&&['ャ','ュ','ョ'].includes(next)){
   sound=sound.slice(0,-1)+({ャ:'a',ュ:'ɨ',ョ:'o'})[next];i++;
  }
  if(!sound&&/[\p{Letter}\p{Number}]/u.test(char))throw Error('Japanese pronunciation: '+char);
  result+=sound??(vocabulary[char]!==undefined?char:' ');
 }
 return result.trim();
}
const cache=new Map();
export async function specialist(text,lang,io) {
 const isJapanese=lang==='ja';
 const filename=isJapanese?'jf_alpha.bin':'if_sara.bin';
 async function read(name) {
  const [size,sha]=files[name];
  let bytes;
  try {
   const paths=Array.from({length:Math.ceil(size/8000000)},(_,i)=>'runtime/kokoro-'+name+'.'+i);
   bytes=await io.collect(paths,size);
   if(await io.digest(bytes)!==sha)throw Error('Local checksum');
  }catch{
   bytes=await io.file(release+(name.endsWith('onnx')?'onnx/':'voices/')+name);
   if(await io.digest(bytes)!==sha)throw Error('Voice checksum');
  }
  return name.endsWith('onnx')?io.session(bytes):new Float32Array(bytes.buffer);
 }
 function load(name) {
  if(!cache.has(name))cache.set(name,read(name).catch(error=>{cache.delete(name);throw error}));
  return cache.get(name);
 }
 const [model,voices,phon]=await Promise.all([load('model_quantized.onnx'),load(filename),isJapanese?kanaPhones(text):io.phonetic??io.ipa(text,lang)]);
 const ids=Array.from(phon,c=>vocabulary[c]).filter(x=>x!==undefined);
 if(!ids.length||ids.length>509)throw Error('Missing pronunciation');
 const offset=ids.length*256;
 const output=await io.run(model,{
  input_ids:io.vec([0,...ids,0]),style:io.F(voices.slice(offset,offset+256),[1,256]),speed:io.F(Float32Array.of(io.speed||1),[1])
 });
 return {x:io.clean(output.data),phon,model:isJapanese?'Kokoro · jf_alpha':lang==='art'?'Aaineae · 近似':lang==='la'?'Latina · 试读':'Kokoro · if_sara'};
}
