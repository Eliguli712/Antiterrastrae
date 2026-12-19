// A small shared intent model. Words and Han bigrams vote for a common
// intent, which supplies a contour independent of the selected reader.
const examples={
 question:'为什么|何故|怎么|是否|吗|哪里|何処|なぜ|ですか|why|where|how|warum|wo|почему|где|γιατί|πού|perché|dove|cur|ubi|πῶς|quid|pourquoi|cómo|لماذا|क्यों',
 contrast:'可是|然而|但是|偏偏|唯|然今|但是我|却|卻|ただ|しかし|but|yet|instead|aber|doch|однако|но|όμως|αλλά|ma|invece|sed|mais|pero|لكن|पर',
 memory:'还记得|回想|记忆|記憶|想起|昔日|星海|长夜|長夜|彼女|思い出|remember|once|memory|erinnerung|помню|μνήμη|ricordo|memoria|souvenir|recuerdo|silentium',
 joy:'开心|快看|太好了|嗖|哇|嬉しい|hooray|great|look|freude|ура|χαρά|gioia|gaudium|bravo|anemo',
 uncertain:'大概|也许|好像|似乎|犹豫|不知|或许|我想|たぶん|maybe|perhaps|vielleicht|наверное|ίσως|forse|fortasse|peut-être|quizás'
};
const wordify=s=>s.toLowerCase().normalize('NFC').match(/[\p{L}\p{M}]+/gu)||[];
const terms=s=>wordify(s).flatMap(w=>/\p{Script=Han}|\p{Script=Hiragana}/u.test(w)?[...w].flatMap((c,i)=>[c,w.slice(i,i+2),w.slice(i,i+3)]):[w]);
const vocab={};
for(const [k,v] of Object.entries(examples)){
 const weights=new Map();
 for(const ex of v.split('|'))for(const f of new Set(terms(ex)))weights.set(f,(weights.get(f)||0)+1);
 vocab[k]=weights;
}
export function intent(s){
 const scores=Object.entries(vocab).map(([k,w])=>[k,terms(s).reduce((sum,f)=>sum+(w.has(f)?(f.length>1?1:.22)*Math.log1p(w.get(f)):0),0)]);
 if(/[？?;؟]/u.test(s))return 'question';
 scores.sort((a,b)=>b[1]-a[1]);
 return scores[0][1]>.37?scores[0][0]:/[！!]/.test(s)?'joy':'plain';
}
export function phrases(arr){
 return arr.flatMap(([p,l])=>{
  const parts=p.split(/(?=但[是愿]|然而|可是|或许|偏偏|唯風|彼女頓悟|しかし)|(?<=\s)(?=(?:but|yet|perhaps|aber|однако|όμως|αλλά|però|invece|sed|mais|pero)\s)/iu);
  if(parts.some(t=>t.trim().length<3))return [[p,l]];
  return parts.map(t=>[t.trim(),l]);
 });
}
export const effects={
 plain:[1,1,1,0],memory:[.94,1.26,.94,-.04],question:[.976,1.18,1.08,.068],
 joy:[1.045,.93,1.14,.042],contrast:[.964,1.24,1.18,-.025],uncertain:[.925,1.43,.98,.02]
};
