// Script boundaries survive even when the selector supplies a preferred language.
// A preference disambiguates scripts shared by several supported languages.
const latinLanguages = new Set(['art','en-us','en','de','it','la','fr-fr','fr','es','pt-br','tr','nl','sv','pl']);
const scriptRules = [
  [/\p{Script=Latin}/u, 'latin'],
  [/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]/u, 'cjk'],
  [/\p{Script=Greek}/u, 'greek'],
  [/\p{Script=Cyrillic}/u, 'cyrillic'],
  [/\p{Script=Arabic}/u, 'ar'],
  [/\p{Script=Hangul}/u, 'ko'],
  [/\p{Script=Hebrew}/u, 'he'],
  [/\p{Script=Devanagari}/u, 'hi'],
  [/\p{Script=Thai}/u, 'th']
];

function scriptOf(character) {
  if (!/\p{Letter}/u.test(character)) return '';
  for (const [pattern, script] of scriptRules) {
    if (pattern.test(character)) return script;
  }
  throw Error('Unsupported script: ' + character);
}

// Short phrases written entirely in the Latin alphabet can be ambiguous.
// Prioritize common function words and distinctive orthography over names.
const languageHints = [
  ['de', /[äöüß]|\b(der|die|das|ein|eine|einen|einem|einer|und|mit|durch|ist|von|wir|ich|am|heute|guten|danke|hallo|nicht|auf|über|zum|zur)\b/iu],
  ['es', /[¿¡ñ]|\b(los|las|hola|gracias|buenos|estoy|una vez|del mar)\b/iu],
  ['fr-fr', /[êëœç]|\b(je|bonjour|merci|avec|vous|nous|les|une|dans|est-ce|lumière)\b/iu],
  ['la', /[āēīōūȳ]|\b(salve|ave|lux|ventus|non|sum|sumus|est|sunt|atque|per|caelum|aqua|mare|luna|nocte|stellas|turri|turris|lucet|vobis)\b/iu],
  ['it', /[àèìòù]|\b(il|lo|gli|delle|della|sul|è|nel|nella|una|un|ciao|buongiorno|grazie|amo|luce|vento|sulla|brilla|canta)\b/iu],
  ['pt-br', /[ãõ]|\b(obrigado|obrigada|bom dia)\b/iu],
  ['pl', /[ąćęłńśźż]/iu],
  ['tr', /[ıİşğ]/u],
  ['sv', /[å]/iu]
];

function languageOf(script, text, preferred) {
  switch (script) {
    case 'latin': {
      if (latinLanguages.has(preferred)) return preferred;
      if (/\b(?:anemo|iterrgunt|rovesciatoie|euggunt|candelias|aaineae|suspensias|arcaniaei|atretchgent|lanternias|receptaculus)\b/i.test(text)) return 'art';
      if (/\b(the|this|there|to|for|my|your|is|are|was|hello|and|a)\b/i.test(text)) return 'en-us';
      const match = languageHints.find(([, pattern]) => pattern.test(text));
      return match?.[0] || 'en-us';
    }
    case 'cjk':
      if (preferred === 'ja' || /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return 'ja';
      return preferred === 'yue' ? 'yue' : 'zh';
    case 'greek':
      if (preferred === 'el' || preferred === 'grc') return preferred;
      return /[ἀ-῾]/u.test(text) ? 'grc' : 'el';
    case 'cyrillic':
      if (preferred === 'cu' || preferred === 'ru' || preferred === 'uk') return preferred;
      if (/[ѣѥѫѭѧѩѯѱѡѻѹѵꙑꙗꙋ]/iu.test(text)) return 'cu';
      return /[іїєґ]/iu.test(text) ? 'uk' : 'ru';
    default:
      return script || (preferred === 'auto' ? 'en-us' : preferred);
  }
}

function chunks(text, lang) {
  const max = ['zh','ja','ko','yue'].includes(lang) ? 24 : 90;
  const parts = [];
  let line = '';
  function push() {
    const value = line.trim();
    if (value) parts.push([value, lang]);
    line = '';
  }
  const words = text.match(/[\p{L}\p{M}\p{N}]+|./gu) || [];
  for (let word of words) {
    if (line.length + word.length > max && /[\p{L}\p{N}]/u.test(word)) push();
    while (word.length > max) {
      const characters = Array.from(word);
      if (characters.length <= max) break;
      line = characters.slice(0, max).join('');
      push();
      word = characters.slice(max).join('');
    }
    line += word;
    if (line.length > max / 2 && /[,;:]/.test(word)) push();
  }
  push();
  return parts;
}

const explicitLanguages = new Set(['art','en-us','zh','de','ru','it','el','grc','cu','la','ja','yue','fr-fr','es','ko','pt-br','hi','ar','tr','nl','sv','pl','uk']);
export function pieces(raw, lang = 'auto') {
  // A Chinese transliteration in the author's editions ends with a single katakana.
  if(lang==='zh'||lang==='auto')raw=raw.replace(/伊卡洛ス/g,'伊卡洛斯');
  const result=[];
  let cursor=0;
  for(const match of raw.matchAll(/\[([a-z]{2,3}(?:-[a-z]{2})?)\]([\s\S]*?)\[\/\1\]/gi)){
    const code=match[1].toLowerCase();
    const pref=({en:'en-us',fr:'fr-fr',pt:'pt-br'})[code] || code;
    if(!explicitLanguages.has(pref))throw Error('Unsupported script: '+code);
    result.push(...splitScripts(raw.slice(cursor,match.index),lang), ...splitScripts(match[2],pref));
    cursor=match.index+match[0].length;
  }
  result.push(...splitScripts(raw.slice(cursor),lang));
  // Preserve punctuation just outside closing tags as a phrase boundary.
  for(let i=1;i<result.length;i++){
    const lead=result[i][0].match(/^[,.!?;:]+/);
    if(lead){result[i-1][0]+=lead[0];result[i][0]=result[i][0].slice(lead[0].length).trim()}
  }
  return result;
}
function splitScripts(raw, lang) {
  const cleaned = raw.normalize('NFKC')
    .replace(/[\u0000-\u0008\u000b-\u001F]/g, ' ')
    .replace(/[。！？，、：；]/g, mark => '.!?,,:;'['。！？，、：；'.indexOf(mark)])
    .trim();
  const result = [];
  // Keep uncovered punctuation on an adjacent segment. Never discard the last
  // words before a quote or a sentence whose text starts with punctuation.
  let current = '';
  let script = '';
  const flush = () => {
    const text = current.trim();
    if (text) {
      const language = languageOf(script, text, lang);
      if(script==='latin'&&!latinLanguages.has(lang)){
        // Anchor distinctive short phrases even when two Latin scripts meet.
        const runs=text.split(/(?=\b(?:in (?:nocte|caelo|terra|aeternum)|ad astra|per aspera|lux (?:lunae|aeterna)|una voce|guten (?:tag|morgen)|ciao|hello|bonsoir|salve)\b)/iu);
        for(const run of runs)if(run.trim())result.push(...chunks(run,languageOf('latin',run,lang)));
      }else result.push(...chunks(text,language));
    }
    script = '';
    current = '';
  };
  const chars = Array.from(cleaned);
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const next = scriptOf(char);
    if(script==='cjk'&&next==='cjk'&&/[,;:]\s*$/.test(current)&&lang==='auto'){
      const following=chars.slice(i).join('').split(/[,;:.!?\s]/)[0];
      if(/[ぁ-ヿ]/u.test(current)!==/[ぁ-ヿ]/u.test(following))flush();
    }
    if(script==='cjk'&&next==='cjk'&&lang==='auto'&&/\s$/.test(current)&&/[ぁ-ヿ]/u.test(current)){
      const following=chars.slice(i).join('').split(/[,;:.!?\s]/)[0];
      if(/[风里说这会对来见听国发门语汉书车么多层]/u.test(following)&&!/[ぁ-ヿ]/u.test(following))flush();
    }
    if (next && script && next !== script) flush();
    if (next) script = next;
    current += char;
    const decimal = char === '.' && /\d/.test(chars[i-1]) && /\d/.test(chars[i+1]);
    if (!decimal && /[.!?;\n؟؛]/u.test(char) && !/[.!?;؟؛]/u.test(chars[i+1] || '')) {
      if (/[\p{L}\p{N}\p{S}]/u.test(current)) flush();
    }
  }
  flush();
  return result.filter(([text]) => /[\p{L}\p{N}\p{S}]/u.test(text));
}

// eSpeak has a dedicated grc voice. The distributed runtime lacks cu.
// Normalize historic Cyrillic for its Russian voice as an explicit approximation.
const oldCyrillic = {
  'ѣ':'е','є':'е','ѥ':'е','ѧ':'я','ѩ':'я','ѫ':'у','ѭ':'ю','ѡ':'о','ѻ':'о','ѽ':'о',
  'ꙋ':'у','ѹ':'у','ꙑ':'ы','ꙗ':'я','і':'и','ї':'и','ѵ':'и','ѯ':'кс','ѱ':'пс',
  'ѳ':'ф','ѕ':'з','ѿ':'от','ꙍ':'о','ѷ':'и','ꙁ':'з','ҁ':'с','ѝ':'и','ѐ':'е','ћ':'ть'
};

export function churchSlavonic(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/оу/g, 'у').replace(/ъ(?!\p{L})/gu,'').replace(/ъ/g,'о').replace(/ь(?=\p{L})/gu,'е').replace(/\p{L}/gu, ch => oldCyrillic[ch] || ch);
}
