const api = 'https://paleobiodb.org/data1.2/occs/single.json';
const taxonKey = name => String(name ?? '').normalize('NFKC').replaceAll('_', ' ').toLowerCase().trim();
let occurrenceIndex;

export function pbdbOccurrenceURL(id) {
  if (!/^\d+$/.test(String(id))) return '';
  return `${api}?id=occ:${id}&show=coords,loc,paleoloc,strat&vocab=pbdb`;
}

export function pbdbOccurrenceLabel(id, language) {
  const label = {en:'PBDB occurrence', zh:'PBDB 化石产出记录', de:'PBDB-Fund', el:'Εύρημα PBDB'}[language] ?? 'PBDB occurrence';
  return `${label} ${id}`;
}

export function loadPbdbLinks() {
  return occurrenceIndex ??= fetch(new URL('./data/paleomap/occurrences.json', import.meta.url)).then(response => {
    if (!response.ok) throw new Error('PBDB occurrence snapshot unavailable');
    return response.json();
  }).then(({records}) => {
    const index = new Map();
    for (const {taxon, occurrenceId:id, oldestMa:older, youngestMa:younger} of records) {
      if (!pbdbOccurrenceURL(id)) continue;
      const key = taxonKey(taxon);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push({id, older, younger});
    }
    return index;
  }).catch(error => { occurrenceIndex = undefined; throw error; });
}

export function occurrenceNear(index, name, age) {
  const records = index?.get(taxonKey(name));
  if (!records?.length) return null;
  if (!Number.isFinite(age)) return records[0];
  const distance = record => Math.max(record.younger - age, age - record.older, 0);
  return records.reduce((closest, record) => distance(record) < distance(closest) ? record : closest);
}
