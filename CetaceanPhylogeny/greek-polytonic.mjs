// Common Greek function words and historically aspirated roots in the interface.
// Publish the existing Greek wording with polytonic orthography, retaining any
// breathings and circumflexes already supplied by the source translation.
const words=new Map([
 ['η','ἡ'],['ο','ὁ'],['οι','οἱ'],['αι','αἱ'],['ή','ἢ'],['και','καὶ'],['κι','κὶ'],
 ['το','τὸ'],['τα','τὰ'],['τις','τὶς'],['την','τὴν'],['τον','τὸν'],['των','τῶν'],
 ['του','τοῦ'],['της','τῆς'],['τους','τοὺς'],['στο','στὸ'],['στα','στὰ'],
 ['στη','στὴ'],['στην','στὴν'],['στον','στὸν'],['στις','στὶς'],['στους','στοὺς'],
 ['στων','στῶν'],['στης','στῆς'],['από','ἀπὸ'],['για','γιὰ'],
 ['θα','θὰ'],['να','νὰ'],['με','μὲ'],['σε','σὲ'],['ως','ὡς'],
 ['που','ποὺ'],['πως','πὼς'],['πώς','πῶς'],['πού','ποῦ'],['εδώ','ἐδῶ'],['εκεί','ἐκεῖ'],
 ['πάνω','πάνω'],['κάτω','κάτω'],['όχι','ὄχι'],['ναι','ναί'],
 ['όπου','ὅπου'],['όταν','ὅταν'],['ότι','ὅτι'],['όπως','ὅπως'],['είναι','εἶναι'],
 ['σύνολο','σύνολο'],['ρήγμα','ῥῆγμα'],
]);
const aspirated=/^(?:ελ(?:λην|λαδ|λασ)|ευρισ|ευρεσ|ευρη|ελικ|εκατ|εβδομ|εξι|εξα|ενα$|ενασ$|ενοσ$|ενοτητ|ενοποι|ενωση|εσπερ|εστι|εωσ|ηλικ|ημε|ηλιο|ημισ|ηπειρ|ηττ|ιστορ|ιστι|ισορροπ|ιερο|ιππο|οδ(?:οσ|οιπ)|οδομετρ|οδευ|ολ(?:ο|η|α|ω)|ομαλ|ομο|οριζ|ορι(?:ο|α|ων)|ορο[σς]$|ορμη|ορμον|ορατ|ορασ|οιο|υ|ρ|ωρ|ωροσ)/u;
const initialGreek=/^[αεηιουωρ]/u;
const mark=/\p{Mark}/gu;

function keepCase(source,target){
 return /^\p{Uppercase_Letter}/u.test(source)?target[0].toUpperCase()+target.slice(1):target;
}

export function polytonicGreek(text){
 return String(text).replace(/[\p{Script=Greek}\p{Mark}]+/gu,word=>{
  const decomposed=word.normalize('NFD');
  if(/[\u0313\u0314\u0342\u0345]/u.test(decomposed))return word;
  const letters=decomposed.toLowerCase().replace(mark,'').replaceAll('ς','σ');
  const known=words.get(word.toLowerCase().normalize('NFC'));
  if(known)return keepCase(word,known);
  if(!initialGreek.test(letters))return word;
  const graphemes=decomposed.match(/\p{Script=Greek}\p{Mark}*/gu);
  if(!graphemes?.length)return word;
  const diphthong=/^(αι|αυ|ει|ευ|ηυ|οι|ου|υι)/u.test(letters)&&
   !/[\u0301\u0308]/u.test(graphemes[0])&&!graphemes[1]?.includes('\u0308');
  const index=Number(diphthong);
  const selected=graphemes[index];
  const breathing=aspirated.test(letters)?'\u0314':'\u0313';
  graphemes[index]=selected[0]+breathing+selected.slice(1);
  return graphemes.join('').normalize('NFC');
 });
}

export function polytonicLocale(value){
 if(typeof value==='string')return polytonicGreek(value);
 if(Array.isArray(value))return value.map(polytonicLocale);
 if(value&&typeof value==='object'){
  return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,polytonicLocale(item)]));
 }
 return value;
}
