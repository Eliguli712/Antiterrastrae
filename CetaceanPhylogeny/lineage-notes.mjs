import {localTaxonName} from './taxon-labels.mjs';

const $=id=>document.getElementById(id);
const zh=new URLSearchParams(location.search).get('lang')==='zh';
const pick=(en,cn)=>zh?cn:en;
const title=pick('Cetacean lineages and published names','鲸类演化支与命名文献');
document.documentElement.lang=zh?'zh':'en';
document.title=title+' | CetaceanPhylogeny';
const element=(tag,value='')=>Object.assign(document.createElement(tag),{textContent:value});
const link=(label,href)=>Object.assign(element('a',label),{href});
const names=name=>localTaxonName(name,'zh');
const local={atlas:'鲸类系统发育图谱',specimens:'标本登记',title,
 'dolphin-title':'泛海豚类与其他齿鲸演化支','basilosaur-title':'龙王鲸科及比较名称',
 'literature-title':'2020–2023 年命名文献','filter-label':'搜索物种或科'};
for(const [key,label] of Object.entries(local))if(zh||key==='title')$(key).textContent=label;
for(const id of ['atlas','specimens'])$(id).href+='?lang='+document.documentElement.lang;

const families=[
 ['Delphinida','泛海豚类',
  'Delphinida includes the crown Delphinoidea (Delphinidae, Monodontidae and Phocoenidae) and inioid lineages. Guo and Kohno recovered stem delphinoids in Kentriodontoidea as the sister group to the living superfamily.',
  '泛海豚类包括海豚总科冠群（海豚科、一角鲸科、鼠海豚科）及河豚总科支系。Guo 与 Kohno 将棘海豚总科恢复为现生海豚总科的姐妹群。',
  'https://doi.org/10.1371/journal.pone.0280218'],
 ['Allodelphinidae','异豚科',
  'A platanistoid group. Bianucci and colleagues recovered it as the sister lineage to Platanidelphidi in their analysis of Early Miocene dolphins.',
  '恒河豚总科的一支。Bianucci 等对早中新世长吻齿鲸的分析将异豚科恢复为 Platanidelphidi 的姐妹群。',
  'https://doi.org/10.3390/life10030027'],
 ['Eurhinodelphinidae','真鼻海豚科',
  'Extinct long-snouted odontocetes. One broad analysis recovered the sampled Xiphiacetus near Ziphiidae. The position depends on sampling and the character matrix.',
  '已灭绝的长吻齿鲸。较广泛的一项分析将所抽样的剑鲸属恢复至喙鲸科附近。位置会随取样和性状矩阵而变。',
  'https://www.paleoitalia.it/wp-content/uploads/2022/09/06_Citron_et_al_2022_BSPI_612.pdf'],
 ['Kentriodontidae','棘海豚科',
  'Under Guo and Kohno’s 2023 definition, the narrower Kentriodontidae and Lophocetidae comprise Kentriodontoidea. Earlier matrices support other placements for several historically included taxa.',
  '按 Guo 与 Kohno 2023 年的范围，狭义棘海豚科与 Lophocetidae 构成棘海豚总科。部分曾纳入广义棘海豚科的类群在其他矩阵中的位置有变化。',
  'https://doi.org/10.1371/journal.pone.0280218'],
 ['Squalodelphinidae','鲨齿豚科',
  'A platanistoid family distinct from the shark-toothed whale family Squalodontidae. Bianucci and colleagues recovered Macrosqualodelphis as its earliest-branching member in 2018.',
  '恒河豚总科的一科，与鲨齿鲸科（Squalodontidae）各有独立模式属。Bianucci 等 2018 年的分析将巨鲨齿豚属恢复为该科最早分出的一支。',
  'https://pmc.ncbi.nlm.nih.gov/articles/PMC5936943/'],
];
for(const [name,label,en,cn,source] of families){
 const card=element('article');
 card.className='card';
 card.append(element('h3',pick(name,label+'（'+name+'）')),element('p',pick(en,cn)),link(pick('Primary study','原始研究'),source));
 $('families').append(card);
}
const crown=element('article');
crown.className='card';
const sisterFamilies=element('ul');
for(const family of [pick('Monodontidae','一角鲸科（Monodontidae）'),pick('Phocoenidae','鼠海豚科（Phocoenidae）')]){
 sisterFamilies.append(element('li',family));
}
const sisterLineage=element('li',pick('Sister families','姐妹科'));
sisterLineage.append(sisterFamilies);
const topology=element('ul');
topology.append(element('li',pick('Delphinidae','海豚科（Delphinidae）')),sisterLineage);
crown.append(element('h3',pick('Crown Delphinoidea','海豚总科冠群（Delphinoidea）')),topology,
 link(pick('Phylogenomic analysis','系统基因组研究'),'https://doi.org/10.1093/sysbio/syz068'));
$('families').append(crown);
$('nickname').textContent=pick(
 'Community nickname inspired by Hai Hu. “基头四” groups the four fossil families for comparison, and “白次男” is the nickname for Orcinus citoniensis.',
 '《海虎》彩蛋。古虎鲸（Orcinus citoniensis）是白次男。异豚科、真鼻海豚科、棘海豚科和鲨齿豚科合称「基头四」。这是对照用的昵称。'
);

const patch='https://doi.org/10.1371/journal.pone.0276110';
const basil=[
 ['Basilosaurus cetoides','似鲸帝王蜥','帝王、蜥蜴、似鲸'],
 ['Basilosaurus isis','伊西斯帝王蜥','伊西斯献名'],
 ['Basilosaurus drazindai','德拉津达帝王蜥','Drazinda 地名'],
 ['Basiloterus hussaini','侯赛因氏王友鲸','Hussain 献名'],
 ['Pontogeneus brachyspondylus','短椎海生鲸','海生、短椎。系统诊断取决于所用修订'],
 ['Dorudon atrox','残暴矛齿鲸','矛齿、凶猛'],
 ['Dorudon serratus','锯齿矛齿鲸','矛齿、锯齿状'],
 ['Zygorhiza kochii','科赫氏轭根鲸','轭、根、Koch 献名'],
 ['Cynthiacetus peruvianus','秘鲁月神鲸','Cynthia、鲸、秘鲁'],
 ['Cynthiacetus maxwelli','麦氏月神鲸','Cynthia、鲸、Maxwell 献名'],
 ['Saghacetus osiris','奥西里斯萨哈鲸','Qasr el-Sagha、鲸、奥西里斯'],
 ['Chrysocetus healyorum','希利氏黄金鲸','黄金、鲸、Healy 夫妇献名'],
 ['Chrysocetus fouadassii','富阿达西氏黄金鲸','黄金、鲸、Fouadassi 献名'],
 ['Tutcetus rayanensis','拉扬图坦卡蒙鲸','图坦卡蒙、鲸、拉扬'],
 ['Stromerius nidensis','尼达斯特罗默鲸','Stromer 献名。种加词原义待核'],
 ['Ancalecetus simonsi','西蒙斯氏弯臂鲸','弯臂、鲸、Simons 献名'],
 ['Ocucajea picklingi','皮克林氏奥库卡赫鲸','Ocucaje 地名、Pickling 献名'],
 ['Supayacetus muizoni','穆伊宗氏死神鲸','Supay、鲸、Muizon 献名'],
 ['Masracetus markgrafi','马克格拉夫氏埃及鲸','埃及、鲸、Markgraf 献名'],
 ['Pachycetus wardii','沃德氏宽椎鲸','属名字根有厚之意。图谱沿用宽椎鲸'],
 ['Pachycetus paulsonii','保尔松氏宽椎鲸','Paulson 献名。包含历史组合 Platyosphys paulsonii'],
 ['Basilotritus uheni','尤恩氏帝王第三鲸','属名有帝王与第三之意。另有宽椎鲸属组合'],
 ['Basilotritus wardii','沃德氏宽椎鲸','Pachycetus wardii 的历史属名组合'],
 ['Perucetus colossus','巨像秘鲁鲸','秘鲁、鲸、巨像'],
 ['Kekenodon onamata','远古咬齿鲸','毛利语词源。再分析中属凯肯鲸科'],
 ['Antarctic La Meseta Basilosauridae indet.','南极拉梅塞塔龙王鲸科未定','未定馆藏材料'],
 ['Tethyan / Eastern European pachycetines','特提斯—东欧宽椎鲸亚科材料','区域内未定材料的比较标签'],
];

function table(headers,rows){
 const output=element('table'),thead=element('thead'),tbody=element('tbody');
 const build=(kind,fields)=>{
  const tr=element('tr');
  tr.append(...fields.map(value=>{
   const cell=element(kind);
   if(kind==='th')cell.scope='col';
   cell.append(value);
   return cell;
  }));
  return tr;
 };
 thead.append(build('th',headers));
 tbody.append(...rows.map(fields=>build('td',fields)));
 output.append(thead,tbody);
 return output;
}

$('basilosaur-scope').textContent=pick(
 'The naming comparison includes historical combinations and indeterminate material. Corrie and Fordyce (2024) recover Kekenodon within Kekenodontidae. The Chinese glosses supplement the atlas display names.',
 '名称对照包括历史组合、未定材料和外部比较类群。Corrie 与 Fordyce 2024 年的分析将远古咬齿鲸置于凯肯鲸科。表中文字释义可与图谱名称对照。');
$('basilosaur-table').append(table(pick(['Scientific label','Chinese display and etymology'],
 ['科学名称','图谱译名','字面释义或备注']),basil.map(([name,label,gloss])=>zh?
 [element('i',name),names(name),label+' · '+gloss]:[element('i',name),label+' · '+gloss])));
$('basilosaur-sources').append(
 link('Gingerich et al. (2022)',patch),' · ',
 link('Gol’din & Zvonok (2013)','https://www.cambridge.org/core/journals/journal-of-paleontology/article/abs/basilotritus-uheni-a-new-cetacean-cetacea-basilosauridae-from-the-late-middle-eocene-of-eastern-europe/291BF670BF4B3D57664D25C9CBDC8E79'),' · ',
 link('Corrie & Fordyce (2024)','https://doi.org/10.1080/03036758.2023.2297696'));

$('literature-scope').textContent=pick(
 'This literature register records comparison placements and sources. Published source-tree tips retain their original sampling.',
 '逐条列出文献中的比较位置、地层年代和论文。已发表系统树保留原始抽样范围。');
const response=await fetch('./data/literature-2020-23.json');
if(response.ok){
 const register=await response.json();
 const entries=register.map(record=>({...record,label:names(record.name)}));
 const render=()=>{
  const query=$('search').value.trim().toLowerCase();
  const matched=entries.filter(record=>[record.name,record.label,record.contextZh,...record.placement].join(' ').toLowerCase().includes(query));
  const rows=matched.map(record=>[
   element('i',record.name+(zh&&record.label!==record.name?' · '+record.label:'')),
   record.placement[zh?1:0],...(zh?[record.contextZh]:[]),
   link(record.author+' ('+record.year+')','https://doi.org/'+record.doi),
  ]);
  $('literature').replaceChildren(element('p',matched.length+' / '+entries.length),
   table(pick(['Taxon','Published affinity or comparison','Source'],['类群','发表位置或对照位置','产地与年代','原始文献']),rows));
 };
 $('search').addEventListener('input',render);
 render();
}else $('literature').textContent=pick('Literature records unavailable.','暂时无法加载文献记录。');
