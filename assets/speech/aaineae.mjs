// Arcaniaei Aaineae, Nomoi §B (p.3), §H (p.5). The document explicitly
// excludes final stress. Penultimate stress and other unspecified details
// below are a reading convention for this player, not a reconstructed standard.
const phones={a:'a',e:'e',i:'i',o:'o',u:'u',b:'b',c:'k',d:'d',f:'f',g:'ɡ',h:'',j:'j',k:'k',l:'l',m:'m',n:'n',p:'p',q:'k',r:'ɾ',s:'s',t:'t',v:'v',w:'w',x:'ks',y:'j',z:'z'};
export function arcanian(text){
 return text.normalize('NFC').toLowerCase().replace(/[a-z]+/g,word=>{
  const sounds=[...word].map(c=>phones[c]);
  const nuclei=[...word].flatMap((c,i)=>'aeiou'.includes(c)?[i]:[]);
  if(nuclei.length>1){const k=nuclei.at(-2);sounds[k]='ˈ'+sounds[k]}
  const out=sounds.join('');
  if(!out)throw Error('Missing pronunciation '+word);
  return out;
 }).replace(/[—;:]/g,',').replace(/\s+/g,' ').trim();
}
export const excerptsAA=[
 ['序句 · 第 7 页','Anemo. Cuius huius multiversi ea multias antiquatias suspensias.'],
 ['第一篇 · 第 7 页','Anemo. Cuius huius multiversi ea multias antiquatias suspensias. Ex ubi le frontieroie di le gorgioie euggunt, atretchgent ab il centralum stratum di i suppressi montie, le rovesciatoie fortressoie irafiqugens sibilantuns, donec quando ie stainaie glassie di la turris — il recessus di Suus nido — appropriund.'],
 ['第二篇 · 第 8 页','Floatens anemus, astreoie ombroie iterrgunt ea candelias; ie sparroie coniunctie, florias lanternias circum le rubrias anelloie eruotgent.'],
 ['词首变化 · 第 5 页','euggunt, eruggunt. atretchgent, astretchgent. irafiqugens, itrafiqugens. ierrgunt, iterrgunt.'],
 ['IL RECEPTACULUS · 第 11 页','In ea tenebrias sempiternias, il receptaculus incorporeus nictitent. Non corporeitas, non volitias; solum ea percipientias attenuatias. Il vigilent, sed non cogitent; il perdurent, sed non volent. Ea reminiscentias marcescentias ab il profunditas ascendunt.'],
 ['IL SILENTIUM ULTIMUS · 第 11 页','Donec quando ea obmutescentias il receptaculus occupent, il sonus ultimus — susurrans, vix perceptibilis — evanescent. Et in ea profunditias, ubi non lumen, non sonoritas, non temporalitas, il vigil incorporeus, sempiternuns, appropriund.']
];
