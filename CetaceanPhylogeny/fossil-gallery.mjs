import {localTaxonName} from './taxon-zh.mjs';
const records=[
 ['Coronodon havensteini','coronodon-user.png','Robert W. Boessenecker','https://peerj.com/articles/14795/','Composite skeletal reconstruction. Some lumbar and tail detail draws on C. planifrons.','复合骨架复原，部分腰椎与尾椎细节参照平额冠齿鲸。'],
 ['Cynthiacetus peruvianus','cynthiacetus-user.jpg','Robert W. Boessenecker (2011)','https://coastalpaleo.blogspot.com/2011/02/new-artwork-i-cynthiacetus.html','The original artwork is labelled cf. Cynthiacetus and draws on the Peruvian specimen.','原插画标作 cf. Cynthiacetus，与秘鲁标本相关。'],
 ['Livyatan melvillei','livyatan-user.jpg','D. Barrera Guevara (2023)','https://www.nature.com/articles/nature09381','Whole-body reconstruction. The published holotype preserves cranial material and teeth.','全身复原图。发表的正模保存了颅骨相关材料及牙齿。'],
 ['Albertocetus meffordorum','albertocetus-user.jpg','Boessenecker, Ahmed & Geisler (2017)','https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0186476','Skeletal reconstruction with preserved material marked in red.','骨架复原图，红色标示保存材料。'],
 ['Phiomicetus anubis','phiomicetus-user.webp','Skeletal illustration by Robert W. Boessenecker · Gohar et al. (2021)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8385364/','Reconstruction based on the partial Fayum specimen MUVP 500.','依据法尤姆的部分骨架 MUVP 500 复原。'],
 ['Ankylorhiza tiedemani','ankylorhiza-user.jpg','Boessenecker et al. (2020), Fig. 1','https://doi.org/10.1016/j.cub.2020.06.012','Specimen CCNHM 103. White bones are preserved. Pink or red bones are reconstructed.','标本 CCNHM 103。白色为保存骨骼，红色或粉色为重建部分。'],
];
const copy={en:['Fossil specimens and reconstructions','Research source'],de:['Fossilien und Rekonstruktionen','Forschungsquelle'],el:['Απολιθώματα και ανακατασκευές','Επιστημονική πηγή'],zh:['古鲸标本与骨架复原','研究出处']};
function element(tag,text=''){
 const item=document.createElement(tag);item.textContent=text;return item;
}
function show(host){
 const lang=document.documentElement.lang.split('-')[0],zh=lang==='zh';
 const [title,source]=copy[lang]||copy.en,cards=element('div');
 cards.className='fossil-illustrations-grid';
 for(const [scientific,file,credit,paper,enNote,zhNote] of records){
  const label=localTaxonName(scientific,lang);
  const card=element('figure'),image=element('img'),photo=element('a');
  image.src='./media/'+file;image.alt=label;
  image.loading='lazy';image.decoding='async';photo.href=image.src;photo.target='_blank';photo.rel='noopener';photo.append(image);
  const caption=element('figcaption'),heading=element('h3',label),link=element('a',source);
  if(label!==scientific)heading.append(' ',element('i',scientific));
  link.href=paper;link.target='_blank';link.rel='noopener';
  caption.append(heading,element('p',zh?zhNote:enNote),element('small',credit),link);
  card.append(photo,caption);cards.append(card);
 }
 host.replaceChildren(element('h2',title),cards);
}
for(const host of document.querySelectorAll('[data-fossil-gallery]')){
 show(host);
 new MutationObserver(()=>show(host)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
