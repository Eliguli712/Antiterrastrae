import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {join,relative} from 'node:path';
const hash=data=>createHash('sha256').update(data).digest('hex');
const pages=[
 ['fossils','#fossils','assets/fossils'],
 ['rig','/design/giganimravus#assembly','design/giganimravus'],
 ['breath','/antiterrastrae#antiterrastrae','antiterrastrae.html'],
 ['whale','/cynthiacetus-body#section-lab','assets/cynthiacetus/section*','cynthiacetus-body.html'],
 ['bone','/assets/portfolio-lab/bone.html','assets/portfolio-lab/bone*'],
 ['voice','/special-projects/speech','special-projects/speech.html','assets/speech/*.mjs','assets/speech/Voice-Relay.zip'],
 ['game','https://antiterrastrae.app/','play.html','game53'],
 ['print','/orca/gallery#print','orca/print'],
 ['cv','#cv','cv*.html','assets/portfolio-lab/ledger*','assets/portfolio/penrose*']
];
const files=['assets/fossils/boardmani/models/Acanthopahvantia_boardmani_v3.glb','assets/fossils/habelia.jpg','design/giganimravus/Giganimravus_kashirhnse_EN_revised.pdf','design/giganimravus/Giganimravus_kashirhnse_DE_revised.pdf','design/giganimravus/revision/audit.json','assets/cynthiacetus/section-skull.bin','assets/cynthiacetus/section-thorax.bin','game53/Antiterrastrae-PC.zip','game53/field-guide.pdf','game53/score.pdf','assets/speech/Voice-Relay.zip','orca/print/orca-printfiles.zip'];
export function ledger(out){
 const items=[],cache=new Map();
 const digest=key=>{
  const p=join(out,key);
  if(!cache.has(key))cache.set(key,hash(readFileSync(p)));
  return cache.get(key)
 };
 function paths(key){
  const p=join(out,key);
  if(key.includes('*')){
   const [a,b]=key.split('*'),dir=a.slice(0,a.lastIndexOf('/')+1);
   if(!existsSync(join(out,dir)))return [];
   return readdirSync(join(out,dir)).map(n=>dir+n).filter(n=>n.startsWith(a)&&n.endsWith(b)).flatMap(paths)
  }
  if(!existsSync(p))return [];
  return statSync(p).isDirectory()?readdirSync(p).flatMap(n=>paths(join(key,n))):[key]
 }
 for(const [id,href,...src] of pages){
  const keys=src.flatMap(paths).filter(k=>!k.endsWith('.DS_Store')).sort();
  if(keys.length)items.push({id,href,rev:hash(keys.map(k=>k+' '+digest(k)).join('\n'))});
 }
 const checks=files.filter(n=>existsSync(join(out,n))).map(n=>({url:'/'+n,sha:digest(n),size:statSync(join(out,n)).size}));
 const dst=join(out,'assets/portfolio-lab');
 writeFileSync(join(dst,'releases.json'),JSON.stringify({items,checks},null,2));
 writeFileSync(join(dst,'SHA256SUMS.txt'),checks.map(f=>f.sha+'  '+f.url.slice(1)).join('\n')+'\n')
}
