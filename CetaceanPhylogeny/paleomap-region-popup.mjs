const closeText={en:'Close region details',zh:'关闭区域详情',de:'Gebietsdetails schließen',el:'Κλεῖστε τὶς πληροφορίες περιοχῆς'};

export function createMapRegionPopup(map,{language}){
 const popup=document.createElement('section');
 popup.className='map-region-popup';
 popup.hidden=true;
 popup.setAttribute('role','dialog');
 popup.setAttribute('aria-labelledby','map-region-popup-title');
 const header=document.createElement('header'),title=document.createElement('h3');
 title.id='map-region-popup-title';
 const dismiss=document.createElement('button');
 dismiss.type='button';dismiss.textContent='×';
 const body=document.createElement('div');
 header.append(title,dismiss);
 popup.append(header,body);
 map.append(popup);
 let selected,anchor,trigger;

 function reposition(){
  if(popup.hidden)return;
  const {width,height}=map.getBoundingClientRect();
  const x=anchor?anchor.x+14:(width-popup.offsetWidth)/2;
  const y=anchor?anchor.y+14:Math.min(22,(height-popup.offsetHeight)/2);
  popup.style.left=Math.max(8,Math.min(x,width-popup.offsetWidth-8))+'px';
  popup.style.top=Math.max(8,Math.min(y,height-popup.offsetHeight-8))+'px';
 }
 function close(type,{restoreFocus=false}={}){
  if(popup.hidden||type&&selected!==type)return;
  popup.hidden=true;selected=undefined;
  if(restoreFocus)trigger?.focus({preventScroll:true});
  trigger=null;
 }
 function present(type,titleText,content,{at,from=map}={}){
  selected=type;anchor=at;trigger=from;
  update(type,titleText,content);
  popup.hidden=false;
  if(!at)map.scrollIntoView({block:'nearest'});
  reposition();
  dismiss.focus({preventScroll:true});
 }
 function update(type,titleText,content){
  if(selected!==type)return;
  title.textContent=titleText;
  const closing=closeText[language()]??closeText.en;
  dismiss.setAttribute('aria-label',closing);dismiss.title=closing;
  if(body.firstChild!==content||body.childNodes.length!==1)body.replaceChildren(content);
  reposition();
 }
 dismiss.addEventListener('click',()=>close(null,{restoreFocus:true}));
 document.addEventListener('pointerdown',event=>{
  if(!popup.hidden&&!popup.contains(event.target))close();
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!popup.hidden){event.preventDefault();close(null,{restoreFocus:true});}
 });
 for(const type of ['pointerdown','pointerup','wheel','dblclick']){
  popup.addEventListener(type,event=>event.stopPropagation());
 }
 new ResizeObserver(reposition).observe(map);
 return {present,update,close,isOpen:type=>!popup.hidden&&selected===type};
}
