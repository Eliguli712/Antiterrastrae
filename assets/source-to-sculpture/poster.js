(() => {
  'use strict';
  const copy = {
    en: {
      skip:'Skip to the poster',kicker:'Fossil research / Hand-painted objects',title:'Source to<br>Sculpture.',tagline:'Original anatomy.<br>Computational craft.<br>Colour applied by hand.',
      affiliation:'New York University · Mathematics and Computer Science undergraduate',intro:'A continuous route from an original fossil specimen to a digital model, a physical replica and an individually hand-painted work.',size:'10 cm replica',price:'Artist’s retail price',download:'Download Chinese brochure · PDF',viewAll:'Read all four pages',studio:'Explore the sculpture gallery',coverCaption:'Cover · Open the image for a full-resolution view.',
      processKicker:'From the specimen',processTitle:'One continuous process.',step1Title:'Original specimen',step1:'The artist’s own fossil tooth provides the crown damage, root contours and surface features for reconstruction.',step2Title:'Micro-CT & reconstruction',step2:'Segmentation, surface extraction, topology repair and controlled smoothing prepare the digital geometry.',step3Title:'Three-dimensional replica',step3:'The model is scaled to 10 cm, checked for printing and fabricated in layers.',step4Title:'Colour applied by hand',step4:'Pearlescent acrylics bring blue and cyan to the crown and violet to the textured root.',scienceNote:'The scientific pseudocolour panel is shown as a visualization study; no quantitative colour scale is assigned to it.',
      pagesKicker:'The complete brochure',pagesTitle:'Process, related work and research.',pagesIntro:'The cover and the following three pages form the complete four-page edition. Select any page to open its larger image.',page2Title:'A specimen-led process',page3Title:'Anatomy in pearlescent light',page4Title:'Artistic practice and research',fullSize:'Open full size',whaleCredit:'Cynthiacetus peruvianus, MNHN.F.PRU10, Muséum national d’Histoire naturelle, Paris. Museum surface-scan anatomy; print preparation and hand painting by Astraeus Krystallisia.',back:'Return to the art portfolio',researchPortfolio:'Research portfolio',
      alt:['Source to Sculpture cover: a blue, cyan and violet megalodon tooth artwork','Four stages from original fossil and micro-CT to a hand-painted replica','Two views of the Cynthiacetus peruvianus skull-and-mandible artwork, with anatomical credit','Artist profile, megalodon tooth research, ongoing research directions and artwork reverse view'],open:'Open the poster page at full resolution',pageTitle:'Source to Sculpture · English / 中文 · LiveOrca',description:'Source to Sculpture: specimen-based fossil modelling, 3D replicas and individually hand-painted works. English and Chinese poster editions.'
    },
    zh: {
      skip:'跳至海报正文',kicker:'化石研究 / 手工上色作品',title:'从标本<br>到雕塑。',tagline:'原始解剖。<br>计算工艺。<br>手工赋色。',
      affiliation:'纽约大学 · 数学与计算机科学本科生',intro:'从原始化石标本出发，经过数字建模、实体复刻，最终成为逐件手工上色的作品。',size:'10 厘米复刻作品',price:'艺术家零售价',download:'下载完整中文版 PDF',viewAll:'阅读全部四页海报',studio:'进入雕塑作品展厅',coverCaption:'封面。点击图片可打开完整分辨率版本。',
      processKicker:'从标本出发',processTitle:'一条连续的制作路径。',step1Title:'原始标本',step1:'以艺术家自藏的化石牙齿为起点，保留牙冠缺损、牙根轮廓与表面特征，指导数字重建。',step2Title:'微米 CT 与重建',step2:'通过分割、表面提取、拓扑修复与受控平滑，为数字几何模型做好准备。',step3Title:'三维实体复刻',step3:'将模型缩放至 10 厘米，检查可打印性，再以逐层制造完成实体复刻。',step4Title:'手工赋色',step4:'珠光丙烯颜料为牙冠带来蓝与青的高光，并以紫色增加牙根纹理的层次。',scienceNote:'科学伪彩面板用于可视化研究，此处未赋予定量色标。',
      pagesKicker:'完整作品手册',pagesTitle:'制作流程、相关作品与研究。',pagesIntro:'上方封面与以下三页构成完整四页海报。点击任一页可打开大图。',page2Title:'以标本为起点',page3Title:'珠光中的解剖形态',page4Title:'艺术实践与研究',fullSize:'打开完整大图',whaleCredit:'秘鲁辛西娅鲸 Cynthiacetus peruvianus，MNHN.F.PRU10，巴黎法国国家自然历史博物馆（Muséum national d’Histoire naturelle）。解剖形态依据馆藏表面扫描模型；打印准备与手工上色：Astraeus Krystallisia。',back:'返回艺术作品区',researchPortfolio:'研究作品网站',
      alt:['《从标本到雕塑》中文版封面：蓝、青与紫色珠光的巨齿鲨牙齿作品','从原始化石、微米 CT 到手工上色复刻件的四步制作流程，中文版','秘鲁辛西娅鲸头骨与下颌作品的两个视角，含解剖来源说明，中文版','创作者介绍、巨齿鲨牙齿研究、持续研究方向与作品背面，中文版'],open:'打开此页完整分辨率海报',pageTitle:'从标本到雕塑 · 中文版 · Source to Sculpture · LiveOrca',description:'从标本到雕塑：以化石标本为依据的数字建模、三维实体复刻与手工上色作品。提供中英文海报预览及完整四页中文版 PDF。'
    }
  };
  const storageKey='liveorca-source-to-sculpture-language';
  function normalize(value){return typeof value==='string'&&value.toLowerCase().startsWith('zh')?'zh':value==='en'?'en':null;}
  function apply(language,updateURL=false){
    const lang=normalize(language)||'en',t=copy[lang];
    document.documentElement.lang=lang==='zh'?'zh-Hans':'en';
    document.title=t.pageTitle;
    document.querySelector('meta[name="description"]').content=t.description;
    for(const el of document.querySelectorAll('[data-copy]')){
      const key=el.dataset.copy;if(!(key in t))continue;
      // All strings are local fixed translations; only these two entries contain markup.
      if(key==='title'||key==='tagline')el.innerHTML=t[key];else el.textContent=t[key];
    }
    for(const el of document.querySelectorAll('[data-poster]')){
      const page=Number(el.dataset.poster);el.src=`../assets/source-to-sculpture/${lang}-${String(page).padStart(2,'0')}.webp`;el.alt=t.alt[page-1];
    }
    for(const el of document.querySelectorAll('[data-poster-link]')){
      const page=Number(el.dataset.posterLink);el.href=`../assets/source-to-sculpture/${lang}-${String(page).padStart(2,'0')}.webp`;el.setAttribute('aria-label',t.open);
    }
    for(const link of document.querySelectorAll('[data-language]')){
      if(link.dataset.language===lang)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    }
    try{localStorage.setItem(storageKey,lang);}catch{}
    if(updateURL){const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);}
  }
  let saved=null;try{saved=localStorage.getItem(storageKey);}catch{}
  const requested=normalize(new URLSearchParams(location.search).get('lang'));
  apply(requested||normalize(saved)||normalize(navigator.language)||'en');
  for(const link of document.querySelectorAll('[data-language]'))link.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
    event.preventDefault();apply(link.dataset.language,true);
  });
  window.addEventListener('popstate',()=>apply(normalize(new URLSearchParams(location.search).get('lang'))||'en'));
})();
