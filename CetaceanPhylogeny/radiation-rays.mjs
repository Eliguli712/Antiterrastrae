const TAU = Math.PI * 2;
const ART_SIZE = {width:192, height:48};
const SECTORS = 56;
const DATED_WINDOW = 5;
const DEPTH_WINDOW = .1;
const COLORS = {
 all:['16869e','6ed9df'],
 archaeocetes:['a87b4a','f4c991'],
 basilosaurids:['cd6844','f4b66e'],
 mysticetes:['167b8f','9af3d4'],
 odontocetes:['3d61ac','a5c7fb'],
 physeteroids:['6555aa','d8b6fd'],
 delphinoids:['176ca5','95e2ff'],
 ziphiids:['28845a','d1e78f'],
 other:['436a8d','a8d5e5'],
};
const COPY = {
 en:{
  toggle:'Clade radiation rays', legend:'Radiation layers and inferences', blend:'Color blending',
  overlap:'Superposition', layered:'Layered colors',
  method:'Each ray starts at a modeled split and follows the reached descendants of one branch. Light builds where rays overlap. The display counts forks in the visible tree, with one count per fork, including unresolved splits. The rate describes this model and sample. Estimating a historical diversification rate requires other evidence.',
  dated:(count,span,rate)=>`${count} modeled splits in the previous ${span} Ma · ${rate} splits per Ma`,
  relative:(count,span)=>`${count} modeled splits in the previous ${span} of topological depth`,
  start:'The playhead is at the source root.',
 },
 zh:{
  toggle:'演化辐射光束', legend:'辐射叠加与模型推断', blend:'颜色混合',
  overlap:'光束叠加', layered:'按层显示',
  method:'光束始于模型分叉，并沿相应分支已到达的后代延伸。光束重叠处更亮。统计只涉及当前显示的树，每个分叉计一次，包括未解析的多分叉。该速率描述当前模型和样本，估计历史多样化速率还需要其他证据。',
  dated:(count,span,rate)=>`之前 ${span} 百万年内有 ${count} 个模型分叉 · 每百万年 ${rate} 个分叉`,
  relative:(count,span)=>`此前 ${span} 的拓扑深度内有 ${count} 个模型分叉`,
  start:'播放位置位于来源树根。',
 },
 de:{
  toggle:'Strahlen der Kladen', legend:'Strahlen und Modellschlüsse', blend:'Farbmischung',
  overlap:'Überlagerung', layered:'Geschichtete Farben',
  method:'Jeder Strahl beginnt an einer modellierten Verzweigung und folgt den erreichten Nachfahren eines Astes. Überlappungen leuchten heller. Gezählt werden die Verzweigungen im angezeigten Baum, einschließlich unaufgelöster Mehrfachverzweigungen. Die Rate beschreibt dieses Modell und seine Stichprobe. Historische Diversifizierungsraten erfordern weitere Belege.',
  dated:(count,span,rate)=>`${count} modellierte Verzweigungen in den vergangenen ${span} Ma · ${rate} Verzweigungen pro Ma`,
  relative:(count,span)=>`${count} modellierte Verzweigungen in den letzten ${span} der topologischen Tiefe`,
  start:'Der Abspielkopf steht an der Wurzel des Quellenbaums.',
 },
 el:{
  toggle:'Ακτίνες των κλάδων', legend:'Ακτίνες και συμπεράσματα του μοντέλου', blend:'Ανάμειξη χρωμάτων',
  overlap:'Υπέρθεση', layered:'Χρώματα σε στρώσεις',
  method:'Κάθε ακτίνα ξεκινά σε μια διακλάδωση του μοντέλου και ακολουθεί τους απογόνους που έχουν εμφανιστεί σε έναν κλάδο. Οι επικαλύψεις φωτίζουν εντονότερα. Κάθε διακλάδωση του ορατού δέντρου μετρά μία φορά, ακόμη και αν παραμένει ανεπίλυτη. Ο ρυθμός αφορά το συγκεκριμένο μοντέλο και δείγμα. Η εκτίμηση ιστορικών ρυθμών διαφοροποίησης απαιτεί πρόσθετα στοιχεία.',
  dated:(count,span,rate)=>`${count} διακλαδώσεις του μοντέλου στα προηγούμενα ${span} Ma · ${rate} διακλαδώσεις ανά Ma`,
  relative:(count,span)=>`${count} διακλαδώσεις του μοντέλου στο προηγούμενο ${span} του τοπολογικού βάθους`,
  start:'Η αναπαραγωγή βρίσκεται στη ρίζα του αρχικού δέντρου.',
 },
};
const sprites = new Map();
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function spriteFor(group) {
 const key = COLORS[group] ? group : 'other';
 if (sprites.has(key)) return sprites.get(key);
 const channelValues = color => color.match(/../g).map(value => parseInt(value,16));
 const [origin,tip] = COLORS[key].map(channelValues);
 const sprite = document.createElement('canvas');
 const {width,height} = ART_SIZE;
 sprite.width = width;
 sprite.height = height;
 const context = sprite.getContext('2d');
 const image = context.createImageData(width,height);
 for(let x=0;x<width;x++){
  const t = x/(width-1);
  const outward = Math.min(t*9,1) * Math.pow(1-t,1.38);
  const spread = .38+.62*Math.sin(t*Math.PI/2);
  for(let y=0;y<height;y++){
   const side = Math.abs(2*y/(height-1)-1)/spread;
   if(side>=1)continue;
   const at = (y*width+x)*4;
   for(let channel=0;channel<3;channel++){
    image.data[at+channel] = origin[channel]+t*(tip[channel]-origin[channel]);
   }
   image.data[at+3] = 255*outward*Math.pow(Math.cos(side*Math.PI/2),2);
  }
 }
 context.putImageData(image,0,0);
 sprites.set(key,sprite);
 return sprite;
}

export function measureRadiationRays(view, palette) {
 if(view.kind!=='radial'||!view.root||view.leaves.length<2)return null;
 const candidates = [];
 const forks = [];
 const postorder = [];
 const sectorCounts = new Uint16Array(SECTORS);
 const normalizedRadius = view.radius || 300;
 function visit(node) {
  const children = node.children.map(visit);
  postorder.push(node);
  if(!node.children.length)return {left:node.angle,right:node.angle,end:node.radius};
  if(node.children.length>1){
   forks.push({age:node.data.age,depth:node.data.topoDepth});
   node.children.forEach((child,index)=>{
    const {left,right,end} = children[index];
    const length = end-node.radius;
    const count = palette.get(child.data.id)?.terminals || 1;
    if(length<=0)return;
    const spread = left===right ? TAU/view.leaves.length : right-left;
    const width = clamp((end+node.radius)*.5*spread*.7,normalizedRadius*.023,normalizedRadius*.12);
    const sector = Math.floor(((child.angle%TAU+TAU)%TAU)/TAU*SECTORS);
    sectorCounts[sector]++;
    candidates.push({
     branch:child.data.id,age:node.data.age,depth:node.data.topoDepth,
     angle:child.angle,start:node.radius,end,width,sector,
     group:child.data.group,weight:(.8+Math.log1p(count))*length,
     opacity:.19+.27*Math.min(1,Math.log1p(count)/Math.log1p(view.leaves.length)),
    });
   });
  }
  return {left:children[0].left,right:children.at(-1).right,end:Math.max(...children.map(child=>child.end))};
 }
 visit(view.root);
  for(const ray of candidates)ray.opacity/=Math.max(1,Math.sqrt(sectorCounts[ray.sector])*.26);
 return {
  rays:candidates.sort((a,b)=>b.weight-a.weight),forks,postorder,reach:new Map(),
  maxTopoDepth:Math.max(1,...view.leaves.map(leaf=>leaf.data.topoDepth)),
 };
}

function playheadElapsed(time){
 const elapsed = clamp(time.progress,0,1);
 return time.dated ? elapsed*time.rootAgeMa : elapsed;
}

function splitPosition(fork,time){
 return time.dated ? time.rootAgeMa-fork.age : fork.depth/time.maxTopoDepth;
}

export function summarizeRadiation(plan,time) {
 const elapsed = playheadElapsed(time);
 const span = Math.min(elapsed,time.dated?DATED_WINDOW:DEPTH_WINDOW);
 const count = span>0 ? plan.forks.filter(fork=>{
  const position = splitPosition(fork,time);
  return position>=elapsed-span-1e-8&&position<=elapsed+1e-8;
 }).length : 0;
 return {count,span,rate:time.dated&&span>0?count/span:null};
}

export function revealRadiationBranches(plan,states) {
 const {reach} = plan;
 reach.clear();
 for(const node of plan.postorder){
  const state = states.get(node.data.id);
  if(!state?.visible)continue;
  const parentRadius = node.parent?.radius ?? node.radius;
  let tip = parentRadius+(node.radius-parentRadius)*state.fraction;
  for(const child of node.children){
   const childTip = reach.get(child.data.id);
   if(childTip!==undefined)tip=Math.max(tip,childTip);
  }
  reach.set(node.data.id,tip);
 }
 return reach;
}

const layerByRenderer = new WeakMap();

function radiationLayer(renderer){
 let layer = layerByRenderer.get(renderer);
 if(!layer){
  const canvas = renderer.canvas.ownerDocument.createElement('canvas');
  layer={canvas,context:canvas.getContext('2d')};
  layerByRenderer.set(renderer,layer);
 }
 // The soft layer needs fewer pixels than the topology and text.
 const scale = Math.min(1.25,renderer.dpr);
 const width = Math.ceil(renderer.w*scale),height = Math.ceil(renderer.h*scale);
 if(layer.canvas.width!==width||layer.canvas.height!==height){
  layer.canvas.width=width;
  layer.canvas.height=height;
 }
 layer.context.setTransform(scale,0,0,scale,0,0);
 layer.context.clearRect(0,0,renderer.w,renderer.h);
 return layer;
}

export function drawRadiationRays(context, renderer, states, time, mix) {
 const {radiationRays:plan,camera} = renderer;
 if(!plan?.rays.length)return;
 const reach = revealRadiationBranches(plan,states);
 const elapsed = playheadElapsed(time);
 const pulseWindow = time.dated?DATED_WINDOW:DEPTH_WINDOW;
 const center = renderer.xy(0,0);
 const rotation = renderer.evolution?.rotation || 0;
 const layer = radiationLayer(renderer);
 const rays = layer.context;
 rays.save();
 rays.globalCompositeOperation=mix==='overlap'?'lighter':'source-over';
 rays.translate(center.x,center.y);
 for(const ray of plan.rays){
  const state = states.get(ray.branch);
  const span = (reach.get(ray.branch)??ray.start)-ray.start;
  const length = span*camera.k;
  if(!state?.visible||length<.7)continue;
  const age = Math.max(0,elapsed-splitPosition(ray,time));
  const growth = clamp(span/14,0,1);
  const amplitude = .53+.47*Math.exp(-age/pulseWindow);
  const width = ray.width*camera.k*(.28+.72*Math.sqrt(span/(ray.end-ray.start)));
  rays.save();
  rays.rotate(ray.angle+rotation);
  rays.globalAlpha=ray.opacity*state.alpha*growth*amplitude;
  rays.drawImage(spriteFor(ray.group),ray.start*camera.k,-width/2,length,width);
  rays.restore();
 }
 rays.restore();
 context.save();
 context.globalAlpha=mix==='overlap'?.66:.56;
 context.drawImage(layer.canvas,0,0,renderer.w,renderer.h);
 context.restore();
}

export function installRadiationControl(canvas, onChange) {
 if(canvas.id!=='treeCanvas')return null;
 const controls = canvas.closest('.workspace')?.querySelector('.placement-controls');
 if(!controls)return null;
 const label = document.createElement('label');
 const input = document.createElement('input');
 const title = document.createElement('span');
 label.className = 'check radiation-control';
 label.hidden = true;
 input.type = 'checkbox';
 input.id = 'showCladeRadiation';
 input.setAttribute('aria-controls',canvas.id);
 input.checked = new URLSearchParams(location.search).get('radiation')!=='hide';
 label.append(input,title);
 const legend = document.createElement('details');
 const summary = document.createElement('summary');
 const mixLabel = document.createElement('label');
 const mixTitle = document.createElement('span');
 const mix = document.createElement('select');
 const explanation = document.createElement('p');
 const inference = document.createElement('p');
 const options = ['overlap','layered'].map(value=>{
  const item = document.createElement('option');
  item.value=value;
  return item;
 });
 legend.className='radiation-legend';
 legend.hidden=true;
 mix.append(...options);
 mix.value=new URLSearchParams(location.search).get('radiationMix')==='layered'?'layered':'overlap';
 mix.setAttribute('aria-controls',canvas.id);
 mixLabel.append(mixTitle,mix);
 inference.className='radiation-inference';
 legend.append(summary,mixLabel,explanation,inference);
 controls.append(label,legend);
 let lastSummary=null;
 function renderInference(){
  const lang=document.documentElement.lang || 'en';
  const copy=COPY[lang]||COPY.en;
  if(!lastSummary||lastSummary.span===0){inference.textContent=copy.start;return;}
  const number=new Intl.NumberFormat(lang,{maximumFractionDigits:1});
  const {count,span,rate}=lastSummary;
  inference.textContent=rate===null
   ? copy.relative(number.format(count),new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:1}).format(span))
   : copy.dated(number.format(count),number.format(span),number.format(rate));
 }
 function localize(){
  const copy=COPY[document.documentElement.lang]||COPY.en;
  title.textContent=copy.toggle;
  summary.textContent=copy.legend;
  mixTitle.textContent=copy.blend;
  explanation.textContent=copy.method;
  options.forEach(option=>{option.textContent=copy[option.value];});
  renderInference();
 }
 localize();
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function save(){
  const url = new URL(location.href);
  if(input.checked)url.searchParams.delete('radiation');
  else url.searchParams.set('radiation','hide');
  if(mix.value==='layered')url.searchParams.set('radiationMix','layered');
  else url.searchParams.delete('radiationMix');
  history.replaceState(history.state,'',url);
  mix.disabled=!input.checked;
  onChange();
 }
 mix.disabled=!input.checked;
 input.addEventListener('change',save);
 mix.addEventListener('change',save);
 legend.addEventListener('toggle',()=>{if(legend.open)onChange();});
 return {
  enabled:()=>input.checked,mix:()=>mix.value,
  show:visible=>{label.hidden=!visible;legend.hidden=!visible;},
  update(plan,time){
   if(!legend.open)return;
   const next=summarizeRadiation(plan,time);
   if(lastSummary?.count===next.count&&lastSummary.span.toFixed(1)===next.span.toFixed(1)
      &&lastSummary.rate?.toFixed(1)===next.rate?.toFixed(1))return;
   lastSummary=next;
   renderInference();
  },
 };
}
