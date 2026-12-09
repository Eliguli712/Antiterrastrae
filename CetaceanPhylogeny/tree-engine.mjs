export const normalise = value => String(value || '').replaceAll('_', ' ').trim().toLowerCase();
export const displayName = value => String(value || '').replaceAll('_', ' ');
export const BASILO = new Set('Ancalecetus Basilosaurus Basiloterus Basilotritus Basilosauridae Cynthiacetus Chrysocetus Dorudon Eocetus Masracetus Ocucajea Pachycetus Platysosphys Pontogeneus Saghacetus Stromerius Supayacetus Zygorhiza Sulaimanitherium'.split(' '));
export const PHYSETER = new Set('Acrophyseter Albicetus Scaldicetus Livyatan Brygmophyseter Hoplocetus Preaulophyseter Zygophyseter Aprixokogia Kogia Kogiinae Praekogia Nanokogia Koristocetus Pliokogia Scaphokogia Scaphokogiinae Thalassocetus Aulophyseter Physeter Idiophyseter Physeteridae Diaphorocetus Kogiopsis Placoziphius Idiorophus Physeterula Orycterocetus Rhaphicetus Angelocetus Cozzuoliphyseter Miophyseter Eudelphis Platyscaphokogia Eophyseter'.split(' '));
export const RAPTORIAL = new Set(['Acrophyseter', 'Brygmophyseter', 'Zygophyseter', 'Livyatan']);
const DELPHINOID = new Set('Orcinus Tursiops Stenella Delphinus Sagmatias Lagenorhynchus Leucopleurus Cephalorhynchus Sousa Sotalia Lissodelphis Steno Lagenodelphis Globicephala Grampus Feresa Peponocephala Pseudorca Orcaella Phocoena Phocoenoides Neophocaena Monodon Delphinapterus Odobenocetops'.split(' '));
const ZIPHIID = new Set('Ziphius Mesoplodon Berardius Hyperoodon Indopacetus Tasmacetus Choneziphius Africanacetus Ihlengesi Izikoziphius Messapicetus Ninoziphius Tusciziphius Globicetus Imocetus Ziphirostrum Aporotus Beneziphius Caviziphius Dagonodum Chimuziphius Notoziphius Microberardius Archaeoziphius Khoikhoicetus'.split(' '));
const ARCHAEO = new Set('Pakicetus Pakicetidae Nalacetus Himalayacetus Ichthyolestes Ambulocetus Ambulocetidae Remingtonocetus Remingtonocetidae Andrewsiphius Kutchicetus Rayanistes Dalanistes Gandakasia Attockicetus Protocetus Protocetidae Rodhocetus Artiocetus Carolinacetus Qaisracetus Natchitochia Georgiacetus Babiacetus Aegyptocetus Aegicetus Gaviacetus Takracetus Indocetus Kharodacetus Dhedacetus Makaracetus Maiacetus Peregocetus Pappocetus Togocetus Crenatocetus Tupelocetus'.split(' '));
export const COLORS = {all:'#9cbdc8',basilosaurids:'#e9ae72',archaeocetes:'#c3b893',mysticetes:'#7dd1ca',odontocetes:'#b4c6e2',physeteroids:'#d8b6ee',delphinoids:'#81b9ee',ziphiids:'#99cba6',other:'#91acb7'};
export const genusOf = name => displayName(name).replace(/^cf /,'').split(' ')[0];

export function descendants(node) { return node.children?.length ? node.children.flatMap(descendants) : [node]; }
export function allNodes(root) { return [root,...(root.children||[]).flatMap(allNodes)]; }

export function prepareTree(root,meta) {
  const nodes=[], leaves=[], byId=new Map(), byName=new Map();
  function visit(n,parent=null,depth=0) {
    n.parent=parent;n.topoDepth=depth;n.display=displayName(n.name);n.age=meta.dated ? Math.max(0,meta.rootAgeMa-n.depthLength):null;
    nodes.push(n);byId.set(n.id,n);
    if(n.children?.length){for(const c of n.children) visit(c,n,depth+1);n.count=n.children.reduce((s,c)=>s+c.count,0);}
    else{n.count=1;leaves.push(n);byName.set(normalise(n.name),n);n.group='other';}
  }
  visit(root);
  const tree={root,nodes,leaves,byId,byName,meta};
  if(leaves.length>100){
    for(const [group,anchors] of [['mysticetes',['Mystacodon selenensis','Llanocetus denticrenatus','Balaenoptera musculus']],['odontocetes',['Simocetus rayi','Physeter macrocephalus','Tursiops truncatus']]]){
      const found=anchors.map(n=>byName.get(normalise(n))).filter(Boolean);
      if(found.length>=2){const node=mrca(found);for(const leaf of descendants(node))leaf.group=group;}
    }
  }
  for(const leaf of leaves){
    const g=genusOf(leaf.name);
    if(BASILO.has(g))leaf.group='basilosaurids';
    else if(PHYSETER.has(g))leaf.group='physeteroids';
    else if(DELPHINOID.has(g))leaf.group='delphinoids';
    else if(ZIPHIID.has(g))leaf.group='ziphiids';
    else if(ARCHAEO.has(g))leaf.group='archaeocetes';
    leaf.raptorial=RAPTORIAL.has(g);
  }
  function annotate(n){if(n.children?.length){n.children.forEach(annotate);const groups=new Set(n.children.map(c=>c.group));n.group=groups.size===1?[...groups][0]:'all';}return n;}
  annotate(root);
  const livingMysticete=['Balaenoptera musculus','Eubalaena glacialis'].map(name=>byName.get(normalise(name))).find(Boolean);
  const livingOdontocete=['Physeter macrocephalus','Tursiops truncatus'].map(name=>byName.get(normalise(name))).find(Boolean);
  if(livingMysticete&&livingOdontocete){
    tree.crownNode=mrca([livingMysticete,livingOdontocete]);
    for(const node of nodes)node.crownRole='stem';
    for(const node of allNodes(tree.crownNode))node.crownRole='crown';
    if(tree.crownNode.parent)tree.crownNode.crownRole='transition';
  }
  return tree;
}

export function mrca(nodes) {
  if(!nodes.length)return null;
  let cursor=nodes[0];
  while(cursor){if(nodes.every(n=>{let p=n;while(p){if(p===cursor)return true;p=p.parent;}return false;}))return cursor;cursor=cursor.parent;}
  return null;
}

export function inducedView(tree,group='all',branchId=null,scopeIds=null) {
  const focus=branchId?tree.byId.get(branchId):tree.root;
  if(!focus)return inducedView(tree,group,null);
  let permitted=null;
  if(group!=='all'){
    permitted=new Set(tree.leaves.filter(n=>group==='archaeocetes'?['archaeocetes','basilosaurids'].includes(n.group):group==='odontocetes'?['odontocetes','physeteroids','delphinoids','ziphiids'].includes(n.group):n.group===group).map(n=>n.id));
    if(group==='basilosaurids')for(const name of ['Georgiacetus vogtlensis','Physeter macrocephalus','Balaenoptera musculus']){const n=tree.byName.get(normalise(name));if(n)permitted.add(n.id);}
  }
  function keep(n){
    const children=(n.children||[]).map(keep).filter(Boolean);
    if(!n.children?.length && (permitted&&!permitted.has(n.id)||scopeIds&&!scopeIds.has(n.id)))return null;
    if(n.children?.length&&!children.length)return null;
    return {data:n,children};
  }
  let root=keep(focus);
  if(!root)return {root:null,nodes:[],leaves:[]};
  while(root.children.length===1)root=root.children[0];
  const nodes=[],leaves=[];
  function walk(n,parent=null){n.parent=parent;nodes.push(n);n.children.forEach(c=>walk(c,n));if(!n.children.length)leaves.push(n);}
  walk(root);return {root,nodes,leaves};
}

export function layoutTree(view,kind='radial',dated=false,options={}) {
  if(!view.root)return view;
  const radial=kind==='radial'; const maxX=options.width||950;const height=options.height||Math.max(400,view.leaves.length*16);
  const maxAge=dated?view.root.data.age:0;
  const startDepth=view.root.data.topoDepth;
  const maxDepth=Math.max(...view.nodes.map(n=>n.data.topoDepth-startDepth),1);
  view.leaves.forEach((n,i)=>{n.order=i;n.y=(i+.5)*height/view.leaves.length;n.angle=-Math.PI/2+(i+.5)*(Math.PI*2-.035)/view.leaves.length;});
  function locate(n){
    if(n.children.length){n.children.forEach(locate);n.y=(n.children[0].y+n.children.at(-1).y)/2;n.angle=(n.children[0].angle+n.children.at(-1).angle)/2;}
    const distance=dated?(maxAge-n.data.age)/Math.max(maxAge,.000001):(n.data.topoDepth-startDepth)/maxDepth;
    n.radius=Math.max(0,distance)*(options.radius||300);n.x=Math.max(0,distance)*maxX;
    n.px=radial?Math.cos(n.angle)*n.radius:n.x;
    n.py=radial?Math.sin(n.angle)*n.radius:n.y;
  }
  locate(view.root);
  view.kind=kind;view.width=maxX;view.height=height;view.maxAge=maxAge;view.radius=options.radius||300;
  return view;
}

export function phyloDistance(a,b,dated=true) {
  const ancestor=mrca([a,b]);if(!ancestor)return Infinity;
  return dated?a.depthLength+b.depthLength-2*ancestor.depthLength:a.topoDepth+b.topoDepth-2*ancestor.topoDepth;
}

export function nearestTaxa(tree,node,count=3) {
  const inside=new Set(descendants(node).map(n=>n.id));
  if(node.children?.length){return [...descendants(node)].sort((a,b)=>Number(b.raptorial)-Number(a.raptorial)||a.display.localeCompare(b.display)).filter((n,i,ar)=>i===ar.findIndex(v=>genusOf(v.name)===genusOf(n.name))).slice(0,count);}
  return tree.leaves.filter(n=>!inside.has(n.id)).map(n=>({n,d:phyloDistance(node,n,tree.meta.dated)})).sort((a,b)=>a.d-b.d||a.n.display.localeCompare(b.n.display)).slice(0,count).map(x=>x.n);
}

function quoteName(name){return /[\s(),'":;]/.test(name)?"'"+name.replaceAll("'","''")+"'":name;}
export function viewToNewick(view,dated=false) {
  function serial(n){const body=n.children.length?'('+n.children.map(serial).join(',')+')':quoteName(n.data.name);
    const length=dated&&n.parent?n.data.depthLength-n.parent.data.depthLength:null;
    return body+(length===null?'':':'+Number(length.toPrecision(12)));}
  return serial(view.root)+';\n';
}

export function pointSegmentDistance(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay;const den=dx*dx+dy*dy;const t=den?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/den)):0;return Math.hypot(px-ax-t*dx,py-ay-t*dy);}
