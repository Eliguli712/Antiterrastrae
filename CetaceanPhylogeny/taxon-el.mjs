// Established Greek vernacular names are distinguished from editorial Greek forms.
// Greek legislation and the Cetaceans of the Greek Seas monograph support the
// living species names. Fossil names keep their nomenclatural Latin identifier.
export const greekTaxonSources = [
 ['Κητώδη τῶν Ἑλληνικῶν Θαλασσῶν', 'https://epublishing.ekt.gr/sites/ektpublishing/files/ebooks/Monograph_06_Cetaceans_of_the_Greek_Seas.pdf'],
 ['Ἐθνικὸ σχέδιο δράσεως γιὰ τὰ κητώδη', 'https://ypen.gov.gr/wp-content/uploads/2024/07/1.-FEK-2023-Tefxos-B-03376-downloaded-22_05_2023.pdf'],
];

const vernacular = new Map(Object.entries({
 'balaenoptera acutorostrata':'Ῥυγχοφάλαινα',
 'balaenoptera bonaerensis':'Ἀνταρκτικὴ ῥυγχοφάλαινα',
 'balaenoptera borealis':'Βόρεια φάλαινα',
 'balaenoptera musculus':'Γαλάζια φάλαινα',
 'balaenoptera physalus':'Πτεροφάλαινα',
 'delphinus delphis':'Κοινὸ δελφίνι',
 'eubalaena glacialis':'Δεξιὰ φάλαινα τοῦ Βορείου Ἀτλαντικοῦ',
 'globicephala melas':'Μαυροδέλφινο',
 'grampus griseus':'Σταχτοδέλφινο',
 'kogia breviceps':'Μικρὸς φυσητήρας',
 'megaptera novaeangliae':'Μεγάπτερη φάλαινα',
 'mesoplodon bidens':'Δίδους μεσοπλόδων',
 'mesoplodon densirostris':'Πυκνόρρυγχος μεσοπλόδων',
 'orcinus orca':'Ὄρκα',
 'phocoena phocoena':'Φώκαινα',
 'physeter macrocephalus':'Φυσητήρας',
 'pseudorca crassidens':'Ψευδόρκα',
 'stenella coeruleoalba':'Ζωνοδέλφινο',
 'stenella frontalis':'Κηλιδωτὸ δελφίνι τοῦ Ἀτλαντικοῦ',
 'steno bredanensis':'Στενόρρυγχον δελφίνι',
 'tursiops truncatus':'Ῥινοδέλφινο',
 'ziphius cavirostris':'Ζιφιός',
}));

const compounds = new Map(Object.entries({
 cetacea:'Κητώδη', neoceti:'Νεοκήτη', mysticeti:'Μυστακοκήτη',
 odontoceti:'Ὀδοντοκήτη', archaeoceti:'Ἀρχαιοκήτη', physeteroidea:'Φυσητηροειδῆ',
 delphinoidea:'Δελφινοειδῆ', synrhina:'Σύνρρινα', artiodactyla:'Ἀρτιοδάκτυλα',
 mammalia:'Θηλαστικά', cetartiodactyla:'Κηταρτιοδάκτυλα',
 cetotherium:'Κητοθήριον', delphinus:'Δελφῖνος', balaenoptera:'Φαλαινόπτερα',
 balaena:'Φάλαινα', megaptera:'Μεγάπτερος', mesoplodon:'Μεσοπλόδων',
 physeter:'Φυσητήρ', acrophyseter:'Ἀκροφυσητήρ', eophyseter:'Ἠωφυσητήρ',
 zygophyseter:'Ζυγοφυσητήρ', brygmophyseter:'Βρυγμοφυσητήρ', aulophyseter:'Αὐλοφυσητήρ',
 basilosaurus:'Βασιλόσαυρος', coronodon:'Κορωνόδων', cynthiacetus:'Κυνθιακήτης',
 llanocetus:'Λιανοκήτης', albicetus:'Ἀλβικήτης', mystacodon:'Μυστακόδων',
 kekenodon:'Κεκενόδων', hoplocetus:'Ὁπλοκήτης', amphicetus:'Ἀμφικήτης',
 scaldicetus:'Σκαλδικήτης', squalodon:'Σκουαλόδων', orcinus:'Ὀρκῖνος',
 phocoena:'Φώκαινα', ziphius:'Ζιφιός', tursiops:'Τουρσίωψ',
 eubalaena:'Εὐφάλαινα', delphinidae:'Δελφινίδες', physeteridae:'Φυσητηρίδες',
 balaenopteridae:'Φαλαινοπτερίδες', ziphiidae:'Ζιφιίδες', balaenidae:'Φαλαινίδες',
 basilosauridae:'Βασιλοσαυρίδες', protocetidae:'Πρωτοκητίδες',
}));

const epithets = new Map(Object.entries({
 antiquus:'ἀρχαῖος', robustus:'ῥωμαλέος', deinodon:'δεινόδων',
 peruvianus:'περουβιανός', antarcticus:'ἀνταρκτικός', australis:'νότιος', borealis:'βόρειος',
 japonicus:'ἰαπωνικός', chinensis:'σινικός', africanus:'ἀφρικανός', mediterraneus:'μεσογειακός',
 mediatlanticus:'μεσοατλαντικός', minor:'ἐλάσσων', maximus:'μέγιστος', parvus:'μικρός',
 longirostris:'μακρόρρυγχος', tumidirostris:'οἰδηρόρρυγχος', densirostris:'πυκνόρρυγχος',
 cavirostris:'κοιλόρρυγχος', oxymycterus:'ὀξυμύκτηρος', macrocephalus:'μακροκέφαλος',
 denticrenatus:'ὀδοντοπρίων', rectipinnus:'ὀρθόπτερος', ginkgodens:'γιγκγόδων',
 eueu:'Εὐεῦ', blasiusi:'τοῦ Βλασίου', maxwelli:'τοῦ Μάξγουελ', havensteini:'τοῦ Χάβενσταϊν',
 meffordorum:'τῶν Μέφφορντ', shigensis:'τῆς Σίγας', melvillei:'τοῦ Μέλβιλ',
 varolai:'τοῦ Βαρόλα', damarcoi:'τοῦ Νταμάρκο',
}));
const clusters = new Map(Object.entries({
 sch:'σχ',ph:'φ',th:'θ',ch:'χ',rh:'ρ',kh:'χ',ps:'ψ',qu:'κου',ae:'αι',oe:'οι',oo:'ου',sh:'σ',
}));
const alphabet = {
 a:'α',b:'β',c:'κ',d:'δ',e:'ε',f:'φ',g:'γ',h:'χ',i:'ι',j:'ι',k:'κ',l:'λ',m:'μ',n:'ν',
 o:'ο',p:'π',q:'κ',r:'ρ',s:'σ',t:'τ',u:'υ',v:'β',w:'ου',x:'ξ',y:'υ',z:'ζ',
};
const suffixes = [
 ['rhynchus','ρρύγχος'],['rhynchops','ρρύγχωψ'],['delphinus','δελφῖνος'],
 ['delphis','δέλφις'],['physeter','φυσητήρ'],['saurus','σαῦρος'],
 ['odontidae','οδοντίδες'],['delphinidae','δελφινίδες'],['cetidae','κητίδες'],
 ['idae','ίδες'],['oidea','οειδῆ'],['ceti','κήτη'],['cetus','κήτης'],['odon','όδων'],
];

const acute='\u0301',smooth='\u0313',rough='\u0314';
const vowel=/[αεηιουω]/u;
const latinToken=/[a-z]+/giu;
const macrons=/\p{M}/gu;

function transliterate(word){
 return word.toLowerCase().normalize('NFD').replace(macrons,'')
  .replace(/sch|ph|th|ch|rh|kh|ps|qu|ae|oe|oo|sh|[a-z]/g,token=>clusters.get(token)??alphabet[token])
  .replace(/σ$/u,'ς');
}

function inflect(word,{capital=false,initialH=false,stress=true}={}){
 const letters=[...word.normalize('NFD')];
 const nuclei=[];
 for(let i=0;i<letters.length;i++){
  if(!vowel.test(letters[i]))continue;
  if(/^(αι|ει|οι|υι|αυ|ευ|ηυ|ου)$/u.test(letters[i]+letters[i+1]))i++;
  nuclei.push(i);
 }
 const initial=nuclei[0];
 const hasStress=letters.some(letter=>letter===acute||letter==='\u0342'||letter==='\u0300');
 const accentIndex=stress&&!hasStress?nuclei.at(Math.max(0,nuclei.length-2)):undefined;
 let breathingIndex;
 if(letters[0]==='ρ')breathingIndex=0;
 else if(vowel.test(letters[0]))breathingIndex=initial;
 if(capital&&letters.length)letters[0]=letters[0].toUpperCase();
 return letters.map((letter,index)=>{
  const roughBreathing=initialH||letters[0]?.toLowerCase()==='ρ'||letters[0]?.toLowerCase()==='υ';
  return letter+(index===breathingIndex?(roughBreathing?rough:smooth):'')+(index===accentIndex?acute:'');
 }).join('').normalize('NFC');
}

function adaptedWord(raw,capital,useSuffix=true){
 const key=raw.toLowerCase().normalize('NFD').replace(macrons,'');
 const selected=useSuffix?suffixes.find(([from])=>key.endsWith(from)&&key.length>from.length):null;
 const initialH=/^h[aeiouy]/u.test(key);
 const bare=initialH?key.slice(1):key;
 if(!selected)return inflect(transliterate(bare),{initialH,capital});
 const [latin,greek]=selected;
 const stem=transliterate(bare.slice(0,-latin.length)).replace(/ς$/u,'σ');
 return inflect(stem+greek,{initialH,capital,stress:false});
}

function genusName(raw){
 const key=raw.toLowerCase();
 return compounds.get(key)??raw.replace(latinToken,word=>adaptedWord(word,true));
}

const qualifiers=new Map([
 ['cf','πρβλ.'],['aff','συγγενές'],['?','ἀβέβαιον'],['sp','ἀκαθόριστον εἶδος'],
 ['spp','ἀκαθόριστα εἴδη'],['indet','ἀπροσδιόριστον'],
 ['incertae','ἀβέβαιος'],['sedis','κατάταξις'],
]);
const foldId=value=>String(value??'').trim().replace(/[_\s]+/gu,' ');
const specimenPattern=/\b(?:[A-Z]{2,}|[A-Z][a-z][A-Z])(?:\s+[A-Za-z]+)?[\s#\-.:]*[A-Z]*(?:-)?\d/u;

export function greekTaxon(scientificName){
 const scientific=foldId(scientificName);
 const key=scientific.toLowerCase();
 const attested=vernacular.get(key);
 if(attested)return {label:attested,source:'vernacular'};
 if(!scientific)return {label:'',source:'adapted'};
 if(compounds.has(key))return {label:compounds.get(key),source:'adapted'};

 const accession=scientific.match(specimenPattern);
 const taxon=accession?scientific.slice(0,accession.index).trim():scientific;
 const serial=accession?scientific.slice(accession.index).replace(/\s+(slash|dash|dot)\s+/giu,(_,mark)=>({slash:'/',dash:'-',dot:'.'}[mark.toLowerCase()])):'';
 let genusSeen=false;
 const words=taxon.split(' ').filter(Boolean).map(token=>{
  const qualifier=qualifiers.get(token.toLowerCase().replace(/\.$/u,''));
  if(qualifier)return qualifier;
  if(!genusSeen){genusSeen=true;return genusName(token);}
  return epithets.get(token.toLowerCase())??token.replace(latinToken,word=>adaptedWord(word,false,false));
 });
 if(!words.length)words.push('Δεῖγμα');
 if(serial)words.push(serial);
 return {label:words.join(' '),source:'adapted'};
}

export function greekTaxonKey(value){
 return foldId(value).normalize('NFD').replace(macrons,'').toLowerCase().replaceAll('ς','σ');
}

export function greekTaxonAliases(name){
 const label=greekTaxon(name).label;
 if(!label)return [];
 const unaccented=label.normalize('NFD').replace(macrons,'');
 return [...new Set([label,unaccented,greekTaxonKey(label)])];
}
