const TAU = Math.PI * 2;
const ART_SIZE = {width:192, height:48};
const SECTORS = 56;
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
 en:['Clade radiation rays','Clade colors fade along the sides and tips of the rays.'],
 zh:['演化辐射光束','光束按支系着色，沿两侧和末端渐隐。'],
 de:['Strahlen der Kladen','Die Farben der Kladen verblassen zu den Seiten und Spitzen.'],
 el:['Ακτίνες των κλάδων','Τα χρώματα των κλάδων σβήνουν στις πλευρές και τις άκρες.'],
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
 if(view.kind!=='radial'||!view.root||view.leaves.length<3)return [];
 const candidates = [];
 const normalizedRadius = view.radius || 300;
 function visit(node) {
  if(!node.children.length)return {left:node.angle,right:node.angle,end:node.radius};
  const children = node.children.map(visit);
  if(node.children.length>1)node.children.forEach((child,index)=>{
   const {left,right,end} = children[index];
   const length = end-node.radius;
   const count = palette.get(child.data.id)?.terminals || 1;
   if(length<normalizedRadius*.095)return;
   const spread = left===right ? TAU/view.leaves.length : right-left;
   const width = clamp((end+node.radius)*.5*spread*.65,normalizedRadius*.029,normalizedRadius*.106);
   candidates.push({
    anchor:node.data.id,angle:child.angle,start:node.radius,end,width,
    group:child.data.group,weight:(.8+Math.log1p(count))*length,
    opacity:.12+.18*Math.min(1,Math.log1p(count)/Math.log1p(view.leaves.length*.32)),
   });
  });
  return {left:children[0].left,right:children.at(-1).right,end:Math.max(...children.map(child=>child.end))};
 }
 visit(view.root);
 const sectors = new Map();
 for(const ray of candidates.sort((a,b)=>b.weight-a.weight)){
  const sector = Math.floor(((ray.angle%TAU+TAU)%TAU)/TAU*SECTORS);
  if(!sectors.has(sector))sectors.set(sector,ray);
 }
 return [...sectors.values()].reverse();
}

export function drawRadiationRays(context, renderer, states, activeEvolution) {
 const {radiationRays,view,camera} = renderer;
 if(!radiationRays?.length)return 0;
 let revealed = view.radius;
 if(activeEvolution){
  revealed = 0;
  for(const node of view.nodes){
   const state = states.get(node.data.id);
   if(!state.visible)continue;
   const origin = node.parent?.radius || 0;
   revealed = Math.max(revealed,origin+(node.radius-origin)*state.fraction);
  }
 }
 const center = renderer.xy(0,0);
 const rotation = renderer.evolution?.rotation || 0;
 let drawn = 0;
 context.save();
 context.translate(center.x,center.y);
 for(const ray of radiationRays){
  const state = states.get(ray.anchor);
  const span = Math.min(ray.end,revealed)-ray.start;
  if(!state?.visible||state.fraction<.999||span*camera.k<3)continue;
  const length = span*camera.k;
  const width = ray.width*camera.k;
  context.save();
  context.rotate(ray.angle+rotation);
  context.globalAlpha = ray.opacity*state.alpha*Math.min(1,length/24);
  context.drawImage(spriteFor(ray.group),ray.start*camera.k,-width/2,length,width);
  context.restore();
  drawn++;
 }
 context.restore();
 return drawn;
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
 controls.append(label);
 function localize(){
  const copy = COPY[document.documentElement.lang] || COPY.en;
  title.textContent = copy[0];
  label.title = copy[1];
 }
 localize();
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 input.addEventListener('change',()=>{
  const url = new URL(location.href);
  if(input.checked)url.searchParams.delete('radiation');
  else url.searchParams.set('radiation','hide');
  history.replaceState(history.state,'',url);
  onChange();
 });
 return {enabled:()=>input.checked,show: visible=>{label.hidden=!visible;}};
}
