// A compressed IPADIC surface/reading lexicon and its bigram costs, loaded only for Japanese.
const checksum = '2d50354534012a873d2d1aee6e6881cde8eda6f96e199203500174767aacf45d';
let dictionary;
async function load() {
  const parts = await Promise.all(Array.from({length:12}, async (_,index) => {
    const url = new URL('./ja/ipadic-' + String(index).padStart(2,'0') + '.bin',import.meta.url);
    const response = await fetch(url);
    if (!response.ok) throw Error('Japanese dictionary ' + response.status);
    return response.arrayBuffer();
  }));
  const compressed = new Blob(parts);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',await compressed.arrayBuffer()));
  if (Array.from(hash, x => x.toString(16).padStart(2,'0')).join('') !== checksum) throw Error('Japanese dictionary integrity');
  const bytes = await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new DataView(bytes).getUint32(0,true);
  const costs = new Int16Array(bytes,4,length / 2);
  const words = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4 + length)));
  const cache = new Map();
  function candidates(character) {
    if (!cache.has(character)) {
      const entries = words[character]?.split('\n').map(row => {
        const [surface,kana,group,cost] = row.split('\t');
        return {surface,kana,group:Number(group),cost:Number(cost)};
      }) || [];
      cache.set(character,entries);
    }
    return cache.get(character);
  }
  return {candidates, join:(left,right) => costs[2 + left * costs[1] + right]};
}

function readRun(text,lexicon) {
  const nodes = Array.from({length:text.length + 1}, () => new Map());
  nodes[0].set(0,{cost:0,kana:''});
  for (let i=0; i<text.length; i++) {
    if (!nodes[i].size) continue;
    const candidates = lexicon.candidates(text[i]).filter(item => text.startsWith(item.surface,i));
    if (!/\p{Script=Han}/u.test(text[i])) {
      candidates.push({surface:text[i],kana:text[i],group:1285,cost:15000});
    }
    for (const word of candidates) {
      const targets = nodes[i + word.surface.length];
      for (const [group,previous] of nodes[i]) {
        const cost = previous.cost + lexicon.join(group,word.group) + word.cost;
        if (cost < (targets.get(word.group)?.cost ?? Infinity)) {
          targets.set(word.group,{cost,kana:previous.kana + word.kana});
        }
      }
    }
  }
  const paths = Array.from(nodes.at(-1), ([group,item]) => ({...item, cost:item.cost + lexicon.join(group,0)}));
  if (!paths.length) throw Error('Japanese pronunciation: ' + text);
  return paths.sort((a,b) => a.cost - b.cost)[0].kana;
}

export async function japaneseReading(text) {
  if (!/\p{Script=Han}/u.test(text)) return text;
  dictionary ??= load().catch(error => {dictionary = undefined; throw error});
  const lexicon = await dictionary;
  const result = text.replace(/[ぁ-ヺ一-鿿々ー]+/gu, part => readRun(part,lexicon));
  if (/\p{Script=Han}/u.test(result)) throw Error('Japanese pronunciation: ' + text);
  return result;
}
