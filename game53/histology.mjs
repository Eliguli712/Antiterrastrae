// A navigable viewport onto the original published figures. No recolouring,
// synthetic detail or resampling is stored with the source images.
const doi='https://doi.org/10.1038/s41598-017-01926-7';
const views=[
 {label:'外周骨小梁',panel:'3a',box:[241,30,211,199],scale:'100 µm',stain:'Masson–Goldner · 50×',text:'观察青绿色骨小梁之间的间隙。与同一图版的中心区域比较，外周骨小梁较细、较分散。'},
 {label:'椎体中心',panel:'3b',box:[241,240,211,209],scale:'100 µm',stain:'Masson–Goldner · 50×',text:'中央的骨小梁汇合成较致密的结构。注意其中环绕血管通道排列的骨组织。'},
 {label:'骨细胞',panel:'5d',box:[242,211,212,146],scale:'10 µm',stain:'甲苯胺蓝 · 400×',text:'未脱钙的切片中可以看到骨细胞和深蓝色的细胞核。此处的比例尺只有前两幅的十分之一。'}
];
export function setupHistology(){
 const root=document.querySelector('#evolution'),panel=document.createElement('dialog');
 panel.id='orcaSections';panel.setAttribute('aria-labelledby','sliceHeading');
 panel.innerHTML=`<button type="button" class="x" aria-label="返回演化树">×</button>
 <div class="era">ORCINUS ORCA　 /　 L1</div><h2 id="sliceHeading">虎鲸的第一腰椎</h2>
 <nav aria-label="切片区域"></nav>
 <figure><div class="slide"><img alt=""></div>
 <figcaption><span></span><button class="sourcePlate">查看完整图版</button></figcaption></figure>
 <p class="finding" aria-live="polite"></p>
 <p class="citation">实物组织切片　·　图 3 与图 5d 中列<br>Tim Rolvien 等，<a href="${doi}" target="_blank" rel="noopener">Scientific Reports 7, 1604 (2017)</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>。保留原图，局部视窗聚焦虎鲸。切片来自文献，与游戏中的装架骨骼分属不同样本。</p>`;
 document.body.append(panel);
 const q=s=>panel.querySelector(s),img=q('img'),slide=q('.slide');
 const button=(label,where)=>{const b=document.createElement('button');b.type='button';b.textContent=label;where.append(b);return b};
 let idx=0,all=false,plates;
 const tabs=views.map((v,i)=>{const b=button(v.label,q('nav'));b.onclick=()=>{idx=i;all=false;show()};return b});
 function show(){
  const v=views[idx],f=idx===2?5:3,W=675,H=f===3?450:596;
  const [x,y,w,h]=all?[0,0,W,H]:v.box;
  if(img.dataset.figure!==String(f)){img.src=plates[f];img.dataset.figure=f}
  img.alt=all?'原论文图 '+f+'，虎鲸位于中列，左侧为港湾鼠海豚，右侧为抹香鲸。':'虎鲸第一腰椎 · '+v.label+'，右下角标尺 '+v.scale;
  slide.style.aspectRatio=w+'/'+h;slide.style.width='min(100%, '+(all?'650px':'365px')+', '+(w/h*42)+'dvh)';
  img.style.width=(W/w*100)+'%';img.style.left=(-x/w*100)+'%';img.style.top=(-y/h*100)+'%';
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)));
  q('figcaption span').textContent=all?'图 '+f+'　·　虎鲸在中列':'图 '+v.panel+'　·　'+v.stain+'　·　'+v.scale;
  q('.sourcePlate').textContent=all?'返回虎鲸切片':'查看完整图版';
  q('.finding').textContent=v.text;
 }
 q('.sourcePlate').onclick=()=>{all=!all;show()};
 q('.x').onclick=()=>panel.close();
 function entrance(where,id,label){
  const b=button(label,where);b.id=id;b.className='sliceAccess';b.setAttribute('aria-haspopup','dialog');
  b.onclick=async()=>{
   b.disabled=true;
   try{plates??=(await import('./histology-plates.mjs')).plates;show();panel.showModal();panel.scrollTop=0}
   catch{b.textContent='切片载入失败，点击重试'}
   finally{b.disabled=false}
  };return b;
 }
 document.querySelector('#crystal').after(entrance(root,'boneSections','虎鲸骨组织切片　·　L1　↗'));
 const inner=document.getElementById('evoHistology');if(inner)entrance(inner,'labSections','对照虎鲸组织切片　↗');
}
