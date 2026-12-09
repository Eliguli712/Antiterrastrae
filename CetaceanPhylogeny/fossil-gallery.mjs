import {localTaxonName} from './taxon-zh.mjs';
const changjingyin='https://x.com/changjingyin';
const comparison=[
 {
  scientific:'Albicetus oxymycterus',file:'albicetus-changjingyin.webp',credit:changjingyin,
  paper:'https://doi.org/10.1371/journal.pone.0135551',
  enNote:'A Miocene stem sperm whale. Robust teeth in both jaws support raptorial feeding. The pale fossil inspired the name Albicetus and its connection to Melville’s white whale.',
  zhNote:'中新世抹香鲸总科干群成员。上下颌的粗壮牙齿支持捕捉猎物的推断。化石的浅色使命名者想起梅尔维尔笔下的白鲸。',
  detail:'albicetus-changjingyin-detail.png',
 },
 {
  scientific:'Livyatan melvillei',file:'livyatan-user.jpg',credit:'D. Barrera Guevara (2023)',
  paper:'https://doi.org/10.1038/nature09067',
  enNote:'A giant macroraptorial sperm whale from the Miocene of Peru. Its deep jaws, robust teeth and enlarged temporal fossae support powerful biting on large prey. The whole body is reconstructed from the known cranial material and teeth.',
  zhNote:'秘鲁中新世的大型捕食性抹香鲸类。深厚的颌骨、粗壮的牙齿和扩大的颞窝支持咬捕大型猎物的推断。图为结合已知颅骨材料和牙齿绘制的全身复原。',
 },
 {
  scientific:'Coronodon havensteini',file:'coronodon-changjingyin.webp',credit:changjingyin,
  paper:'https://doi.org/10.1016/j.cub.2017.06.003',
  enNote:'An early toothed mysticete from South Carolina. The front teeth support prey capture. The role of its broad, multicusped cheek teeth in filtering remains debated.',
  zhNote:'来自南卡罗来纳州的早期有齿须鲸。前牙形态支持抓捕猎物，宽阔的多尖颊齿是否参与滤食仍有争议。',
  study:'https://doi.org/10.3390/d16090549',
  legacy:{file:'coronodon-user.png',credit:'Robert W. Boessenecker',paper:'https://peerj.com/articles/14795/'},
 },
 {
  scientific:'Llanocetus denticrenatus',file:'llanocetus-coronodon-changjingyin.webp',credit:changjingyin,
  paper:'https://doi.org/10.1016/j.cub.2018.04.027',
  enNote:'A large early toothed mysticete from the late Eocene of Antarctica. Sharp, widely spaced teeth and wear support biting prey, possibly with suction. The drawing compares it with Coronodon and a human silhouette.',
  zhNote:'南极洲晚始新世的大型早期有齿须鲸。尖锐而疏列的牙齿及其磨耗支持咬捕猎物，也可能辅以吸食。图中并列冠齿鲸与人体剪影作为对照。',
 },
];
const records=[
 ['Cynthiacetus peruvianus','cynthiacetus-user.jpg','Robert W. Boessenecker (2011)','https://coastalpaleo.blogspot.com/2011/02/new-artwork-i-cynthiacetus.html','The original artwork is labelled cf. Cynthiacetus and draws on the Peruvian specimen.','原插画标作 cf. Cynthiacetus，与秘鲁标本相关。'],
 ['Albertocetus meffordorum','albertocetus-user.jpg','Boessenecker, Ahmed & Geisler (2017)','https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0186476','Skeletal reconstruction with preserved material marked in red.','骨架复原图，红色标示保存材料。'],
 ['Phiomicetus anubis','phiomicetus-user.webp','Skeletal illustration by Robert W. Boessenecker · Gohar et al. (2021)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8385364/','Reconstruction based on the partial Fayum specimen MUVP 500.','依据法尤姆的部分骨架 MUVP 500 复原。'],
 ['Ankylorhiza tiedemani','ankylorhiza-user.jpg','Boessenecker et al. (2020), Fig. 1','https://doi.org/10.1016/j.cub.2020.06.012','Specimen CCNHM 103. White bones are preserved. Pink or red bones are reconstructed.','标本 CCNHM 103。白色为保存骨骼，红色或粉色为重建部分。'],
];
const copy={en:['Fossil specimens and reconstructions','Research source'],de:['Fossilien und Rekonstruktionen','Forschungsquelle'],el:['Απολιθώματα και ανακατασκευές','Επιστημονική πηγή'],zh:['古鲸标本与骨架复原','研究出处']};
function element(tag,text=''){
 const item=document.createElement(tag);item.textContent=text;return item;
}
function externalLink(label,url){
 const link=element('a',label);
 link.href=url;link.target='_blank';link.rel='noopener';
 return link;
}
function cardFor(record,lang,source){
 const {scientific,file,credit,paper,enNote,zhNote,detail,study,legacy}=record;
 const zh=lang==='zh',label=localTaxonName(scientific,lang);
 const card=element('figure'),image=element('img'),photo=externalLink('','./media/'+file);
 card.dataset.taxon=scientific;
 image.src='./media/'+file;image.alt=label;
 image.loading='lazy';image.decoding='async';photo.append(image);
 const caption=element('figcaption'),heading=element('h3',label);
 if(label!==scientific)heading.append(' ',element('i',scientific));
 const attribution=element('small');
 if(credit===changjingyin){
  attribution.append(zh?'绘图 ':'Illustrated by ',externalLink(zh?'长鲸吟（@changjingyin）':'Changjingyin (长鲸吟)',changjingyin));
 }else attribution.textContent=credit;
 caption.append(heading,element('p',zh?zhNote:enNote),attribution,externalLink(source,paper));
 if(study)caption.append(' · ',externalLink(zh?'后续牙齿磨耗研究':'Follow-up tooth-wear study',study));
 if(detail){
  const more=element('p');
  more.append(externalLink(zh?'查看头骨复原细图':'View the skull reconstruction detail','./media/'+detail),
   ' · ',externalLink(zh?'长鲸吟（@changjingyin）':'Changjingyin (长鲸吟)',changjingyin));
  caption.append(more);
 }
 if(legacy){
  const more=element('p');
  more.append(externalLink(zh?'查看复合骨架复原':'View the composite skeleton','./media/'+legacy.file),
   ' · ',externalLink(legacy.credit,legacy.paper));
  caption.append(more);
 }
 card.append(photo,caption);
 return card;
}
function show(host){
 const lang=document.documentElement.lang.split('-')[0],zh=lang==='zh';
 const [title,source]=copy[lang]||copy.en,cards=element('div');
 const feature=element('section');
 feature.className='fossil-feeding-comparison';
 feature.append(element('h3',zh?'复仇的白鲸｜捕食与牙齿':'The vengeful white whale · Predation and teeth'),
  element('p',zh?'「复仇的白鲸」借用《白鲸》的文学意象。白诡鲸与梅尔维尔鲸属于化石抹香鲸总科，白色之名来自白诡鲸化石。冠齿鲸与阔野鲸代表早期仍保有牙齿的须鲸支系。':'“The vengeful white whale” is a literary reference to Moby-Dick. Albicetus and Livyatan are fossil relatives of living sperm whales. The name white whale refers to the pale Albicetus fossil. Coronodon and Llanocetus represent early toothed baleen-whale lineages.'));
 const featuredCards=element('div');
 featuredCards.className='fossil-illustrations-grid';
 for(const record of comparison)featuredCards.append(cardFor(record,lang,source));
 feature.append(featuredCards);
 cards.className='fossil-illustrations-grid';
 for(const [scientific,file,credit,paper,enNote,zhNote] of records){
  cards.append(cardFor({scientific,file,credit,paper,enNote,zhNote},lang,source));
 }
 host.replaceChildren(element('h2',title),feature,cards);
}
for(const host of document.querySelectorAll('[data-fossil-gallery]')){
 show(host);
 new MutationObserver(()=>show(host)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
