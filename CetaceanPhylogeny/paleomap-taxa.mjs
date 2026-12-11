import {greekTaxonKey} from './taxon-labels.mjs';
import {projectPoint} from './paleomap-renderer.mjs';
import {localTaxonAliases} from './taxon-labels.mjs';

export const taxonKey=value=>/\p{Script=Greek}/u.test(value)?greekTaxonKey(value):String(value??'').normalize('NFKC').trim().toLowerCase();
const ranks=new Set(['genus','species','subspecies']);
const genusOf=name=>name.match(/^[A-Z][a-z-]+(?= |$)/)?.[0];
const point=(latitude,longitude)=>Number.isFinite(latitude)&&Number.isFinite(longitude);
export const overlapsAge=(row,age)=>row.youngestMa<=age&&age<=row.oldestMa;

export function distributionCenter(positions){
 const radians=Math.PI/180;
 const sum=[0,0,0],seen=new Set();
 let first;
 for(const [longitude,latitude] of positions){
  if(!point(latitude,longitude))continue;
  const key=longitude+':'+latitude;
  if(seen.has(key))continue;
  seen.add(key);
  first??={longitude,latitude};
  const lon=longitude*radians,lat=latitude*radians;
  sum[0]+=Math.cos(lat)*Math.cos(lon);
  sum[1]+=Math.cos(lat)*Math.sin(lon);
  sum[2]+=Math.sin(lat);
 }
 if(Math.hypot(...sum)<.001)return first??{longitude:0,latitude:0};
 return {longitude:Math.atan2(sum[1],sum[0])/radians,latitude:Math.atan2(sum[2],Math.hypot(sum[0],sum[1]))/radians};
}

const regionsZh={
 'Amazon Basin':'亚马孙河流域',Angola:'安哥拉','Arabian Sea':'阿拉伯海','Araguaia River':'阿拉瓜亚河',
 'Arctic Ocean':'北冰洋',Argentina:'阿根廷','Atlantic Florida':'佛罗里达大西洋沿岸','Atlantic Ocean':'大西洋',
 Australia:'澳大利亚','Ayeyarwady River':'伊洛瓦底江','Bay of Bengal':'孟加拉湾','Beas River':'比亚斯河',
 'Bering Sea':'白令海','Black Sea':'黑海','Bolivian Amazon':'玻利维亚亚马孙河流域','Brahmaputra Basin':'布拉马普特拉河流域',
 Brazil:'巴西',California:'加利福尼亚','Canadian Arctic':'加拿大北极地区','Caribbean Sea':'加勒比海',
 'Central America':'中美洲',Chile:'智利',China:'中国','East Asian seas':'东亚海域','East China Sea':'东海',
 'Eastern Africa':'东非','Eastern Atlantic':'东大西洋','Eastern Indian Ocean':'东印度洋','Eastern North America':'北美东部',
 'Eastern North Pacific':'东部北太平洋','Eastern Pacific':'东太平洋','Eastern United States':'美国东部',
 'Falkland Islands':'福克兰群岛','Ganges Basin':'恒河流域','Gippsland Lakes':'吉普斯兰湖群',Greenland:'格陵兰',
 'Gulf of Mexico':'墨西哥湾',India:'印度','Indian Ocean':'印度洋','Indo-Pacific':'印度洋—太平洋海域',
 'Indus Basin':'印度河流域',Japan:'日本','Kerguelen Islands':'凯尔盖朗群岛','Labrador Sea':'拉布拉多海',
 'Mahakam River':'马哈坎河','Mediterranean Sea':'地中海','Meghna Basin':'梅克纳河流域','Mekong River':'湄公河',
 Mexico:'墨西哥',Namibia:'纳米比亚','New York':'纽约','New Zealand':'新西兰',
 'North Atlantic':'北大西洋','North Pacific':'北太平洋','North Sea':'北海','Northern Australia':'澳大利亚北部',
 'Northern Gulf of California':'加利福尼亚湾北部','Norwegian Sea':'挪威海','Orinoco Basin':'奥里诺科河流域',
 'Pacific Ocean':'太平洋',Pakistan:'巴基斯坦',Patagonia:'巴塔哥尼亚',Peru:'秘鲁','Port Phillip':'菲利普港湾',
 'Sea of Okhotsk':'鄂霍次克海','South Africa':'南非','South America':'南美洲','South Asia':'南亚',
 'South Atlantic':'南大西洋','South Pacific':'南太平洋','Southeast Asia':'东南亚',
 'Southeastern Atlantic':'东南大西洋','Southeastern Australia':'澳大利亚东南部','Southeastern Pacific':'东南太平洋',
 'Southern Africa':'非洲南部','Southern Hemisphere':'南半球','Southern New Guinea':'新几内亚南部',
 'Southern Ocean':'南冰洋','Southern South America':'南美洲南部','Southwestern Atlantic':'西南大西洋',
 'Southwestern Pacific':'西南太平洋',Svalbard:'斯瓦尔巴群岛','Tierra del Fuego':'火地群岛',
 'Tocantins River':'托坎廷斯河','Upper Madeira Basin':'马代拉河上游流域',Uruguay:'乌拉圭',
 'Western Africa':'西非','Western Atlantic':'西大西洋','Western North Atlantic':'西部北大西洋',
 'Western Pacific':'西太平洋','Yangtze River':'长江','Yellow Sea':'黄海',
};
export const livingRegionName=(region,lang)=>lang==='zh'?(regionsZh[region]??region):region;

export function makeTaxonIndex(records,extantProfiles){
 const index=new Map();
 function entry(name,rank){
  const id=taxonKey(name);
  if(!index.has(id))index.set(id,{id,name,rank,fossils:[],living:[],terms:new Set()});
  const result=index.get(id);
  for(const term of [name,...localTaxonAliases(name)])result.terms.add(taxonKey(term));
  return result;
 }
 function entries(name,rank){
  const genus=genusOf(name);
  const taxon=entry(name,rank);
  return genus&&genus!==name?[taxon,entry(genus,'genus')]:[taxon];
 }
 for(const row of records){
  if(!ranks.has(row.taxonRank)||!Number.isFinite(row.oldestMa)||!Number.isFinite(row.youngestMa))continue;
  for(const taxon of entries(row.taxon,row.taxonRank))taxon.fossils.push(row);
  if(row.identifiedName)entry(row.taxon,row.taxonRank).terms.add(taxonKey(row.identifiedName));
 }
 for(const profile of extantProfiles){
  const name=profile.sourceName||profile.canonicalName;
  if(!genusOf(name??''))continue;
  const rank=name.trim().split(/\s+/).length>2?'subspecies':'species';
  for(const taxon of entries(name,rank))taxon.living.push(profile);
  if(profile.canonicalName)entry(name,rank).terms.add(taxonKey(profile.canonicalName));
 }
 return index;
}

export function findTaxa(index,value){
 const query=taxonKey(value);
 if(!query)return [];
 const hits=[];
 for(const taxon of index.values()){
  const words=[...taxon.terms];
  const score=taxon.id===query?0:taxon.terms.has(query)?1:words.some(word=>word.startsWith(query))?2:words.some(word=>word.includes(query))?3:4;
  if(score<4)hits.push({taxon,score});
 }
 return hits.sort((a,b)=>a.score-b.score||a.taxon.name.localeCompare(b.taxon.name)).map(({taxon})=>taxon);
}

export function bestFossil(rows,age,mode){
 const mappable=row=>mode==='modern'?point(row.latitude,row.longitude):
  point(row.paleoLatitude,row.paleoLongitude)||point(row.latitude,row.longitude);
 return [...rows].sort((a,b)=>Number(mappable(b))-Number(mappable(a))||
  Number(overlapsAge(b,age))-Number(overlapsAge(a,age))||
  Number(point(b.paleoLatitude,b.paleoLongitude))-Number(point(a.paleoLatitude,a.paleoLongitude))||
  (a.oldestMa-a.youngestMa)-(b.oldestMa-b.youngestMa)||String(a.occurrenceId).localeCompare(String(b.occurrenceId)))[0];
}

const obis=new URL('https://api.obis.org/v3/occurrence/grid/2');
const observationCache=new Map();
export const observationPeriods=Object.freeze({
 all:Object.freeze({}),
 through1999:Object.freeze({enddate:'1999-12-31'}),
 from2000:Object.freeze({startdate:'2000-01-01'}),
});
export const observationPeriod=value=>Object.hasOwn(observationPeriods,value)?value:'all';

export function observationGridURL(taxa,period='all'){
 const ids=[...new Set(taxa.map(row=>row.aphiaID).filter(Number.isInteger))].sort((a,b)=>a-b).join(',');
 if(!ids)return null;
 const url=new URL(obis);
 url.searchParams.set('taxonid',ids);
 url.searchParams.set('absence','false');
 for(const [name,date] of Object.entries(observationPeriods[observationPeriod(period)]))url.searchParams.set(name,date);
 return url;
}

export function observationGrid(taxa,period='all'){
 const url=observationGridURL(taxa,period);
 if(!url)return Promise.resolve([]);
 const key=url.href;
 if(!observationCache.has(key)){
  const task=fetch(url,{signal:AbortSignal.timeout(15000)}).then(response=>{
   if(!response.ok)throw Error('OBIS '+response.status);
   return response.json();
  }).then(data=>data.features.flatMap(feature=>{
   const ring=feature.geometry?.coordinates?.[0];
   const count=feature.properties?.n;
   if(feature.geometry?.type!=='Polygon'||!Array.isArray(ring)||ring.length<4||!Number.isFinite(count)||count<=0)return [];
   const x=ring.map(p=>p[0]),y=ring.map(p=>p[1]);
   if(!x.every(Number.isFinite)||!y.every(Number.isFinite))return [];
   return [{longitude:(Math.min(...x)+Math.max(...x))/2,latitude:(Math.min(...y)+Math.max(...y))/2,count}];
  })).catch(error=>{observationCache.delete(key);throw error;});
  observationCache.set(key,task);
 }
 return observationCache.get(key);
}

export function paintObservationGrid(ctx,camera,cells){
 ctx.save();
 ctx.fillStyle='#83eee1';
 ctx.strokeStyle='#073b4a';
 ctx.lineWidth=1;
 ctx.beginPath();
 for(const {longitude,latitude,count} of cells){
  const point=projectPoint(longitude,latitude,camera);
  if(!point.visible)continue;
  const radius=Math.min(6,2+Math.log10(count+1));
  ctx.moveTo(point.x+radius,point.y);
  ctx.arc(point.x,point.y,radius,0,2*Math.PI);
 }
 ctx.globalAlpha=.77;
 ctx.fill();
 ctx.stroke();
 ctx.restore();
}
