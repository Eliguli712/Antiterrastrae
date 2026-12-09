import {cetusPrefixes} from './cetus-prefix-zh.mjs';
import {cetusEpithets} from './cetus-epithet-zh.mjs';
import {nomenclatureLabels} from './nomenclature-display-zh.mjs';

// Chinese display names and search aliases. Scientific tree identities stay intact.
export const chineseTaxonSources = Object.freeze({
  preferred:{label:"指定译名"},primary:{label:"原始文献"},lexical:{label:"词义拟译"},conventional:{label:"中文通行名"},phonetic:{label:"音译暂名"},uncertain:{label:"旧译待考"},specimen:{label:"馆藏或未定标签"},
  "phonetic-genus":{"label":"按学名音译的图谱中文名"},"atlas-translation":{"label":"古鲸拟译名 · 依据学名及原始描述"},"modern-author": {"label": "作者用名《非滤食性海洋捕食者》第6版（2026-09-18）"}, "author": {"label": "《论利维坦鲸的本性》及修订版 De natura Livyatanis"}, "fisheries": {"label": "中国水产科学研究院黄海水产研究所鲸类识别与检索系统", "url": "https://www.ysfri.ac.cn/info/1108/60898.htm"}, "gazette": {"label": "《海洋保育类野生动物名录》", "url": "https://www.oca.gov.tw/ch/home.jsp?id=455&parentpath=0%2C296%2C354"}, "cites": {"label": "《濒危野生动植物种国际贸易公约》中文附录", "url": "https://www.forestry.gov.cn/u/cms/www/202603/07094239sawe.pdf"}, "smm-translation": {"label": "海洋哺乳动物学会英文俗名的中文译称", "url": "https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/"}, "edna": {"label": "《利用环境DNA揭示南海鲸类与鱼类资源的关系》", "url": "https://doi.org/10.15886/j.cnki.hdxbzkb.2024041601"}, "ivpp": {"label": "《基干鲸类的多样性及其与中兽和偶蹄类的系统关系》", "url": "https://www.vertpala.ac.cn/EN/Y2015/V53/I2/153"}, "synonym": {"label": "图谱资料中的历史异名或其他属组合"}, "atlas": {"label": "图谱既有中文名称"}, "scientific": {"label": "数据源学名", "url": "https://www.iczn.org/outreach/faqs/"}});

const entries = new Map(Object.entries({
  "aegyptocetus tarfa": ["atlas-translation", "塔尔法埃及鲸"],
  "albertocetus": ["atlas-translation", "阿尔伯特鲸属"],
  "albertocetus meffordorum": ["atlas-translation", "梅福德氏阿尔伯特鲸"],
  "ambulocetus natans": ["atlas-translation", "善泳游走鲸"],
  "ankylorhiza": ["atlas-translation", "固根鲸属"],
  "ankylorhiza tiedemani": ["atlas-translation", "蒂德曼固根鲸"],
  "basilosaurus cetoides": ["atlas-translation", "鲸形龙王鲸"],
  "basilosaurus isis": ["atlas-translation", "伊西斯龙王鲸"],
  "coronodon": ["atlas-translation", "冠齿鲸属"],
  "coronodon havensteini": ["atlas-translation", "海文斯坦冠齿鲸"],
  "coronodon newtonorum": ["atlas-translation", "牛顿氏冠齿鲸"],
  "coronodon planifrons": ["atlas-translation", "平额冠齿鲸"],
  "dorudon": ["atlas-translation", "矛齿鲸属"],
  "dorudon atrox": ["atlas-translation", "凶猛矛齿鲸"],
  "llanocetus": ["atlas-translation", "辽阔鲸属"],
  "llanocetus denticrenatus": ["atlas-translation", "锯齿辽阔鲸"],
  "mystacodon": ["atlas-translation", "须牙鲸属"],
  "mystacodon selenensis": ["atlas-translation", "塞莱内须牙鲸"],
  "pakicetus attocki": ["atlas-translation", "阿托克巴基鲸"],
  "pakicetus inachus": ["atlas-translation", "伊纳科斯巴基鲸"],
  "peregocetus": ["atlas-translation", "远行鲸属"],
  "peregocetus pacificus": ["atlas-translation", "太平洋远行鲸"],
  "perucetus colossus": ["atlas-translation", "巨像秘鲁鲸"],
  "phiomicetus": ["atlas-translation", "法尤姆鲸属"],
  "phiomicetus anubis": ["atlas-translation", "阿努比斯法尤姆鲸"],
  "rodhocetus kasranii": ["atlas-translation", "卡斯拉尼罗德鲸"],
  "saghacetus": ["atlas-translation", "萨赫鲸属"],
  "saghacetus osiris": ["atlas-translation", "奥西里斯萨赫鲸"],
  "tutcetus rayanensis": ["atlas-translation", "拉扬图特鲸"],

  "acrophyseter": ["author", "尖㐱鲸属", "尖㐱鲸", "尖抹香鲸", "尖喙鲸类"],
  "acrophyseter deinodon": ["author", "恐齿尖㐱鲸"],
  "acrophyseter robustus": ["author", "强健尖㐱鲸"],
  "agorophius pygmaeus": ["author", "蛇集侏㐱鲸"],
  "albicetus": ["author", "白诡鲸属"],
  "albicetus oxymycterus": ["author", "尖吻白诡鲸", "锐鼻白鲸"],
  "ambulocetidae": ["ivpp", "游走鲸科"],
  "ambulocetus": ["ivpp", "游走鲸属"],
  "aprixokogia kelloggi": ["author", "杀执短首鲸"],
  "archaeoceti": ["author", "古鲸类"],
  "artiodactyla": ["ivpp", "偶蹄目"],
  "aulophyseter": ["author", "金㐱鲸属", "金抹香鲸"],
  "aulophyseter morricei": ["author", "泽金㐱鲸", "豪勇·金㐱鲸"],
  "aulophyseter rionegrensis": ["author", "重边界·金㐱鲸"],
  "balaena": ["gazette", "弓头鲸属"],
  "balaena macrocephalus": ["modern-author", "抹香鲸", "巨头鲸", "真甲鲸", "卡切拉特鲸"],
  "balaena mysticetus": ["gazette", "弓头鲸", "北极鲸"],
  "balaenidae": ["fisheries", "露脊鲸科"],
  "balaenoptera": ["fisheries", "须鲸属"],
  "balaenoptera acutorostrata": ["fisheries", "小须鲸", "小鰛鲸", "明克鲸", "尖头鲸", "小鳁鲸", "尖喙须鲸", "尖嘴鲸", "侏儒鲸"],
  "balaenoptera bonaerensis": ["gazette", "南极小须鲸", "南极须鲸"],
  "balaenoptera borealis": ["fisheries", "鳁鲸", "塞鲸", "鳕鲸", "日本须鲸", "沙丁鲸", "北方鲸", "小鳁鲸"],
  "balaenoptera brydei": ["fisheries", "布氏鲸", "布赖德鲸", "热带须鲸"],
  "balaenoptera edeni": ["fisheries", "鳀鲸", "小布氏鲸", "伊登鲸"],
  "balaenoptera musculus": ["fisheries", "蓝鲸", "蓝鲲鲸", "硫底鲸", "蓝须鲸"],
  "balaenoptera musculus brevicauda": ["smm-translation", "侏儒蓝鲸", "短尾蓝鲸"],
  "balaenoptera musculus indica": ["smm-translation", "北印度洋蓝鲸"],
  "balaenoptera musculus intermedia": ["smm-translation", "南极蓝鲸"],
  "balaenoptera musculus musculus": ["smm-translation", "北方蓝鲸", "蓝鲸指名亚种"],
  "balaenoptera omurai": ["fisheries", "大村鲸", "大村须鲸", "角岛鲸", "侏儒布氏鲸", "侏儒长须鲸"],
  "balaenoptera physalus": ["fisheries", "长须鲸", "鳍鲸", "长笀鲸", "剃刀背鲸", "脊鳍鲸", "鲱鲸", "剃刀鲸"],
  "balaenoptera ricei": ["cites", "赖氏鲸"],
  "balaenopteridae": ["fisheries", "须鲸科"],
  "basilosauridae": ["ivpp", "龙王鲸科"],
  "basilosaurus": ["ivpp", "龙王鲸属"],
  "berardius": ["fisheries", "贝氏喙鲸属", "巨瓶鼻鲸属", "贝喙鲸属"],
  "berardius arnuxii": ["modern-author", "阿氏喙鲸"],
  "berardius bairdii": ["modern-author", "贝氏喙鲸", "巨齿喙鲸", "贝尔德喙鲸", "巨瓶鼻鲸", "巨喙鲸"],
  "berardius minimus": ["modern-author", "小贝氏喙鲸", "佐藤氏喙鲸"],
  "brygmophyseter": ["author", "恐鲸属", "大带喙鲸属"],
  "brygmophyseter shigensis": ["author", "繁城恐鲸", "大带喙鲸"],
  "caperea marginata": ["gazette", "小露脊鲸"],
  "cephalorhynchus commersoni": ["modern-author", "花斑海豚", "花斑喙头海豚", "康氏矮海豚"],
  "cephalorhynchus commersonii": ["modern-author", "花斑海豚", "花斑喙头海豚"],
  "cephalorhynchus eutropia": ["modern-author", "黑海豚", "智利矮海豚"],
  "cephalorhynchus heavisidii": ["modern-author", "海氏矮海豚"],
  "cephalorhynchus hectori": ["modern-author", "赫氏矮海豚", "贺氏矮海豚"],
  "cetacea": ["gazette", "鲸目", "鲸类"],
  "cetartiodactyla": ["ivpp", "鲸偶蹄目"],
  "chordata": ["gazette", "脊索动物门"],
  "cynthiacetus": ["author", "辛西娅鲸属"],
  "cynthiacetus maxwelli": ["phonetic-genus", "麦斯韦尔辛西娅鲸"],
  "cynthiacetus peruvianus": ["author", "秘鲁辛西娅鲸", "丰饶嫉世鲸"],
  "delphinapterus leucas": ["modern-author", "白鲸"],
  "delphinidae": ["fisheries", "海豚科"],
  "delphinus": ["fisheries", "真海豚属"],
  "delphinus capensis": ["fisheries", "长吻真海豚", "长嘴真海豚", "喙真海豚"],
  "delphinus delphis": ["modern-author", "真海豚", "短吻真海豚", "普通海豚", "短喙真海豚", "鞍背海豚"],
  "delphinus delphis bairdii": ["smm-translation", "东太平洋长吻真海豚"],
  "diaphorocetus": ["author", "异鲸"],
  "diaphorocetus poucheti": ["author", "袋异鲸"],
  "eschrichtiidae": ["fisheries", "灰鲸科"],
  "eschrichtius": ["fisheries", "灰鲸属"],
  "eschrichtius robustus": ["fisheries", "灰鲸", "灰色鲸", "灰背鲸", "恶魔鱼"],
  "eubalaena": ["fisheries", "露脊鲸属"],
  "eubalaena australis": ["gazette", "南露脊鲸"],
  "eubalaena glacialis": ["gazette", "北大西洋露脊鲸"],
  "eubalaena japonica": ["fisheries", "北太平洋露脊鲸", "北太露脊鲸", "黑露脊鲸", "柔鲸", "北露脊鲸"],
  "eudelphis": ["author", "真豚属"],
  "eudelphis mortezelensis": ["author", "真豚死求鲸"],
  "feresa": ["fisheries", "小虎鲸属"],
  "feresa attenuata": ["modern-author", "小虎鲸", "侏虎鲸", "矮虎鲸", "黑鲸", "海狼"],
  "globicephala": ["fisheries", "领航鲸属"],
  "globicephala macrorhynchus": ["modern-author", "短肢领航鲸", "短鳍领航鲸", "巨头鲸", "圆头鲸", "黑鲸", "领航鲸", "大吻领航鲸", "大吻巨头鲸"],
  "globicephala melas": ["modern-author", "长肢领航鲸"],
  "grampus": ["fisheries", "瑞氏海豚属"],
  "grampus griseus": ["modern-author", "里氏海豚", "瑞氏海豚", "花鲸", "灰海豚", "纹身鲸"],
  "halisaurus": ["author", "大洋蜥"],
  "heplocetus": ["author", "赫普洛鲸"],
  "himalayacetus subathuensis": ["atlas", "喜马拉雅鲸"],
  "hippopotamidae": ["ivpp", "河马科"],
  "hyperoodon": ["gazette", "瓶鼻鲸属"],
  "hyperoodon ampullatus": ["modern-author", "北瓶鼻鲸"],
  "hyperoodon planifrons": ["modern-author", "南瓶鼻鲸"],
  "huaridelphis raimondii": ["atlas", "雷蒙迪氏瓦里海豚"],
  "ichthyolestes pinfoldi": ["atlas", "鱼猎鲸"],
  "idiophyseter": ["author", "奇抹香鲸属", "奇㐱鲸"],
  "idiophyseter merriami": ["author", "挚怡奇抹香鲸", "挚怡奇㐱鲸"],
  "idiorophus": ["author", "奇鲸"],
  "idiorophus patagonicus": ["author", "边陲奇吸鲸"],
  "indopacetus": ["fisheries", "印太喙鲸属"],
  "indopacetus pacificus": ["modern-author", "郎氏喙鲸", "朗氏喙鲸", "太平洋喙鲸", "朗曼喙鲸", "印太喙鲸"],
  "inia geoffrensis": ["gazette", "亚马逊河豚", "亚河豚"],
  "inia geoffrensis boliviensis": ["smm-translation", "玻利维亚河豚"],
  "inia geoffrensis geoffrensis": ["smm-translation", "亚马逊河豚指名亚种"],
  "iniidae": ["author", "印豚科", "亚马逊河豚科", "亚河豚科"],
  "kentriodon": ["atlas", "肯氏海豚", "尖齿海豚"],
  "kogia": ["fisheries", "小抹香鲸属"],
  "kogia breviceps": ["modern-author", "小抹香鲸", "短头小抹香鲸", "短吻鲸", "侏儒抹香鲸"],
  "kogia sima": ["modern-author", "侏抹香鲸", "侏儒抹香鲸", "矮小抹香鲸"],
  "kogiidae": ["author", "小抹香鲸科", "短首鲸科"],
  "koristocetus": ["author", "饰益鲸属"],
  "koristocetus pescei": ["author", "食鱼饰益鲸"],
  "lagenodelphis": ["fisheries", "弗氏海豚属"],
  "lagenodelphis hosei": ["modern-author", "弗氏海豚", "沙捞越海豚", "霍氏海豚"],
  "lagenorhynchus": ["fisheries", "斑纹海豚属"],
  "lagenorhynchus acutus": ["modern-author", "大西洋白边海豚", "大西洋斑纹海豚"],
  "lagenorhynchus albirostris": ["modern-author", "白喙海豚", "白喙斑纹海豚"],
  "lagenorhynchus australis": ["modern-author", "派氏海豚"],
  "lagenorhynchus cruciger": ["modern-author", "沙漏斑纹海豚"],
  "lagenorhynchus obliquidens": ["modern-author", "太平洋斑纹海豚", "太平洋白侧海豚", "斜纹海豚", "镰鳍斑纹海豚"],
  "lagenorhynchus obscurus": ["modern-author", "暗色海豚", "暗色斑纹海豚"],
  "leucopleurus acutus": ["modern-author", "大西洋白边海豚", "大西洋斑纹海豚"],
  "lipotes": ["fisheries", "白鱀豚属"],
  "lipotes vexillifer": ["fisheries", "白鱀豚", "白鳍豚", "扬子江豚", "白旗", "水中大熊猫", "长江河豚", "中国河豚"],
  "lipotidae": ["author", "遗豚科", "白鱀豚科"],
  "lissodelphis borealis": ["modern-author", "北露脊海豚"],
  "lissodelphis peronii": ["modern-author", "南露脊海豚"],
  "livyatan": ["author", "利维坦鲸属"],
  "livyatan melvillei": ["author", "梅尔维尔利维坦鲸", "利维坦鲸"],
  "macrodelphinus": ["atlas", "巨海豚"],
  "macrodelphinus kelloggi": ["atlas", "巨海豚"],
  "macrokentriodon morani": ["atlas", "巨肯氏海豚"],
  "mammalia": ["gazette", "哺乳纲"],
  "megaptera": ["fisheries", "大翅鲸属"],
  "megaptera novaeangliae": ["fisheries", "大翅鲸", "座头鲸", "驼背鲸", "巨翅鲸"],
  "mesonychidae": ["ivpp", "中兽科"],
  "mesoplodon": ["fisheries", "中喙鲸属"],
  "mesoplodon bidens": ["modern-author", "梭氏中喙鲸"],
  "mesoplodon bowdoini": ["modern-author", "包氏中喙鲸", "安氏中喙鲸"],
  "mesoplodon carlhubbsi": ["modern-author", "哈氏中喙鲸"],
  "mesoplodon densirostris": ["modern-author", "柏氏中喙鲸", "布氏中喙鲸", "高密齿喙鲸", "长喙鲸", "钝喙鲸"],
  "mesoplodon eueu": ["modern-author", "拉马里喙鲸", "拉玛丽氏中喙鲸"],
  "mesoplodon europaeus": ["modern-author", "杰氏中喙鲸"],
  "mesoplodon ginkgodens": ["modern-author", "银杏齿喙鲸", "银杏齿中喙鲸", "银杏喙鲸", "日本喙鲸"],
  "mesoplodon grayi": ["modern-author", "格氏中喙鲸", "哥氏中喙鲸"],
  "mesoplodon hectori": ["modern-author", "赫氏中喙鲸", "贺氏中喙鲸"],
  "mesoplodon hotaula": ["modern-author", "德氏中喙鲸"],
  "mesoplodon layardii": ["modern-author", "长齿中喙鲸"],
  "mesoplodon mirus": ["modern-author", "真氏中喙鲸", "初氏中喙鲸"],
  "mesoplodon perrini": ["modern-author", "佩氏中喙鲸"],
  "mesoplodon peruvianus": ["modern-author", "小中喙鲸"],
  "mesoplodon stejnegeri": ["modern-author", "斯氏中喙鲸", "史氏中喙鲸"],
  "mesoplodon traversii": ["modern-author", "铲齿中喙鲸"],
  "monodon monoceros": ["modern-author", "独角鲸", "一角鲸"],
  "monodontidae": ["gazette", "一角鲸科"],
  "mysticeti": ["fisheries", "须鲸亚目", "须鲸"],
  "nalacetus ratimitus": ["atlas", "娜拉鲸", "纳拉鲸"],
  "nanokogia isthmia": ["author", "峡侏短首鲸"],
  "neobalaenidae": ["gazette", "小露脊鲸科", "侏露脊鲸科"],
  "neophocaena asiaeorientalis": ["modern-author", "窄脊江豚"],
  "neophocaena asiaeorientalis asiaeorientalis": ["fisheries", "长江江豚", "扬子江江豚", "窄脊江豚长江亚种", "江猪", "微笑天使"],
  "neophocaena asiaeorientalis sunameri": ["fisheries", "东亚江豚", "海江豚", "海猪", "窄脊江豚海洋亚种", "海和尚", "瓶鼻江豚", "磨砂江豚"],
  "neophocaena phocaenoides": ["modern-author", "印太江豚", "宽脊江豚", "江猪", "海猪"],
  "neophocaena sunameri": ["fisheries", "东亚江豚"],
  "notocetus": ["author", "南鲸"],
  "notocetus vanbenedeni": ["author", "南鲸"],
  "odontoceti": ["fisheries", "齿鲸亚目", "齿鲸"],
  "orcaella brevirostris": ["modern-author", "伊河海豚", "伊洛瓦底江豚"],
  "orcaella heinsohni": ["modern-author", "澳洲短吻海豚", "矮鳍海豚"],
  "orcinus": ["fisheries", "虎鲸属"],
  "orcinus orca": ["modern-author", "虎鲸", "虎鲸(广义)", "逆戟鲸", "杀人鲸", "杀手鲸"],
  "orcinus orca ater": ["modern-author", "定居型虎鲸", "居民型虎鲸"],
  "orcinus orca orca": ["smm-translation", "普通虎鲸亚种", "虎鲸指名亚种"],
  "orcinus orca rectipinnus": ["modern-author", "Bigg型虎鲸", "虎鲸 Bigg-Typ", "过客型虎鲸", "比格氏虎鲸"],
  "pakicetidae": ["ivpp", "巴基鲸科"],
  "pakicetus": ["ivpp", "巴基鲸属"],
  "peponocephala": ["fisheries", "瓜头鲸属"],
  "peponocephala electra": ["modern-author", "瓜头鲸", "瓜形头鲸", "甜瓜头豚", "黑鲸", "伊列特拉海豚", "多齿黑鲸", "夏威夷黑鲸", "夏威夷鼠海豚", "印度宽喙海豚"],
  "phocoena dioptrica": ["modern-author", "眼睛鼠海豚", "黑眶鼠海豚"],
  "phocoena phocoena": ["modern-author", "港湾鼠海豚"],
  "phocoena sinus": ["modern-author", "加湾鼠海豚"],
  "phocoena spinipinnis": ["modern-author", "棘鳍鼠海豚"],
  "phocoenidae": ["fisheries", "鼠海豚科"],
  "phocoenoides dalli": ["modern-author", "白腰鼠海豚"],
  "physeter": ["fisheries", "抹香鲸属"],
  "physeter macrocephalus": ["modern-author", "抹香鲸", "巨头鲸", "真甲鲸", "卡切拉特鲸"],
  "physeter vetus": ["modern-author", "抹香鲸", "巨头鲸", "真甲鲸", "卡切拉特鲸"],
  "physeteridae": ["author", "抹香鲸科"],
  "physeteroidea": ["author", "抹香鲸超科"],
  "physeterula": ["author", "拟抹香鲸"],
  "placoziphius": ["author", "平喙鲸属"],
  "placoziphius duboisi": ["author", "森林平喙鲸"],
  "platanista": ["gazette", "恒河豚属"],
  "platanista gangetica": ["gazette", "恒河豚"],
  "platanista minor": ["atlas", "印度河豚"],
  "platanistidae": ["gazette", "恒河豚科"],
  "platyplodon": ["author", "平齿鲸属", "平齿鲸"],
  "pontoporia blainvillei": ["modern-author", "拉普拉塔河海豚", "拉河豚"],
  "pontoporia blainvillii": ["modern-author", "拉普拉塔河海豚", "拉河豚"],
  "pontoporiidae": ["gazette", "拉河豚科"],
  "praekogia cedrosensis": ["author", "雪松·觉始短首鲸"],
  "protocetidae": ["ivpp", "原鲸科"],
  "protocetus": ["ivpp", "原鲸属"],
  "pseudorca": ["fisheries", "伪虎鲸属"],
  "pseudorca crassidens": ["modern-author", "伪虎鲸", "假虎鲸", "伪逆戟鲸", "黑鲸"],
  "remingtonocetidae": ["ivpp", "雷明顿鲸科"],
  "remingtonocetus": ["ivpp", "雷明顿鲸属"],
  "sagmatias amblodon": ["synonym", "皮氏斑纹海豚"],
  "sagmatias australis": ["modern-author", "派氏海豚"],
  "sagmatias cruciger": ["modern-author", "沙漏斑纹海豚"],
  "sagmatias obliquidens": ["modern-author", "太平洋斑纹海豚"],
  "sagmatias obscurus": ["modern-author", "暗色海豚"],
  "scaldicetus": ["author", "斯卡尔鲸属", "斯卡尔鲸", "斯卡尔迪鲸"],
  "scaldicetus caretti": ["phonetic-genus", "贾斯迪氏斯卡尔鲸", "贾斯迪斯卡尔鲸", "卡雷蒂斯卡尔迪鲸"],
  "scaphokogia cochlearis": ["author", "蜗船短首鲸"],
  "scaphokogia totajpe": ["author", "巨面船短首鲸", "巨面船首鲸"],
  "shigophyseter": ["author", "四贺噬抹香鲸"],
  "sotalia": ["gazette", "土库海豚属", "南美长吻海豚属"],
  "sotalia fluviatilis": ["gazette", "土库海豚"],
  "sotalia guianensis": ["modern-author", "圭亚那海豚", "圭那海豚"],
  "sousa": ["fisheries", "白海豚属"],
  "sousa chinensis": ["modern-author", "中华白海豚", "印度太平洋驼海豚", "妈祖鱼", "粉红海豚"],
  "sousa plumbea": ["modern-author", "印太驼海豚", "印度洋驼海豚"],
  "sousa sahulensis": ["modern-author", "澳洲驼海豚"],
  "sousa teuszii": ["modern-author", "西非驼海豚", "大西洋驼海豚"],
  "squalodelphinidae": ["author", "鲨豚科", "鲛豚科"],
  "squalodon": ["atlas", "鲨齿豚", "鲨齿鲸"],
  "stenella": ["fisheries", "细吻海豚属"],
  "stenella attenuata": ["modern-author", "热带点斑原海豚", "热带斑海豚", "花斑原海豚", "斑海豚", "白色斑点海豚", "白吻原海豚", "斑点原海豚", "弱原海豚"],
  "stenella clymene": ["modern-author", "细齿原海豚", "短吻飞旋海豚"],
  "stenella coeruleoalba": ["modern-author", "条纹原海豚", "条纹海豚", "蓝白海豚", "条纹鼠海豚"],
  "stenella frontalis": ["modern-author", "大西洋点斑原海豚", "大西洋斑海豚"],
  "stenella longirostris": ["modern-author", "飞旋海豚", "长吻飞旋海豚", "长吻原海豚", "旋转海豚", "长鼻海豚", "长吻海豚", "飞旋小海豚", "飞旋原海豚", "夏威夷飞旋海豚"],
  "steno": ["fisheries", "糙齿海豚属"],
  "steno bredanensis": ["modern-author", "糙齿海豚", "粗齿海豚", "布氏糙齿海豚", "皱齿海豚"],
  "tasmacetus shepherdi": ["modern-author", "谢氏塔喙鲸", "谢氏喙齿鲸"],
  "thalassocetus": ["author", "海鲸属"],
  "thalassocetus antwerpiensis": ["author", "双岸海鲸"],
  "tursiops": ["fisheries", "宽吻海豚属"],
  "tursiops aduncus": ["modern-author", "印太瓶鼻海豚", "印度洋瓶鼻海豚", "南方瓶鼻海豚", "近海瓶鼻海豚"],
  "tursiops australis": ["modern-author", "维多利亚港瓶鼻海豚"],
  "tursiops erebennus": ["modern-author", "塔曼德瓶鼻海豚"],
  "tursiops truncatus": ["modern-author", "宽吻海豚", "瓶鼻海豚", "大西洋瓶鼻海豚", "普通瓶鼻海豚"],
  "vertebrata": ["gazette", "脊椎动物亚门"],
  "ziphiidae": ["fisheries", "喙鲸科"],
  "ziphius": ["fisheries", "柯氏喙鲸属"],
  "ziphius cavirostris": ["modern-author", "柯氏喙鲸", "古氏喙鲸", "布氏喙鲸", "柯维叶喙鲸", "鹅喙鲸"],
  "zygophyseter": ["author", "轭根鲸属", "轭㐱鲸"],
  "zygophyseter varolai": ["author", "敬节轭根鲸", "瓦洛莱颧突抹香鲸"],
  "zygorhiza kochii": ["author", "厨轭根鲸"]
}));

const specimenTaxa = Object.freeze({
  aetiocetidae: '埃蒂奥鲸科',
  agorophiidae: '集蛇鲸科',
  agorophius: '集蛇鲸属',
  balaenula: '巴莱努拉鲸属',
  cetotheriidae: '鲸兽科',
  chaeomysticeti: '无齿须鲸类',
  delphinoidea: '海豚总科',
  kogiinae: '小抹香鲸亚科',
  papahu: '帕帕胡鲸属',
  parietobalaena: '顶露脊鲸属',
  patriocetidae: '帕特里奥鲸科',
  platanistinae: '恒河豚亚科',
  platanistoidea: '恒河豚总科',
  pomatodelphis: '波马托海豚属',
  scaphokogiinae: '船小抹香鲸亚科',
  squalodontidae: '鲨齿鲸科',
  thalassotherii: '海兽类',
  xenorophidae: '异顶鲸科',
  xenorophus: '异顶鲸属',
});

// Source trees sometimes use the museum ID as the entire tip label.
const serialOnly = Object.freeze({
  // Geisler et al. (2024), https://doi.org/10.3390/d16090549.
  'chm pv 5720': ['冠齿鲸科', 'ChM PV5720'],
  'chm pv5720': ['冠齿鲸科', 'ChM PV5720'],
  // The holotype identified by de Muizon et al. (2019), https://doi.org/10.5252/geodiversitas2019v41a11.
  'musm 1917': ['塞莱内须牙鲸', 'MUSM 1917'],
  // Marx et al. (2026), https://doi.org/10.1080/02724634.2026.2701156.
  'nhmw geo 2010 0187 0008': ['龙王鲸科', 'NHMW-GEO-2010-0187-0008'],
  // Corrie & Fordyce (2022), https://doi.org/10.1093/zoolinnean/zlac019, and Corrie et al. (2024).
  'ou 22100': ['轭根鲸属', 'OU 22100'],
  'ou 22023': ['凯克诺齿鲸科', 'OU 22023'],
  'ou 22294': ['凯克诺齿鲸科', 'OU 22294'],
});

function qualifierLabel(value) {
  return {cf:'近似', aff:'近缘', '?':'疑似'}[value?.replace('.', '').toLowerCase()] || '';
}

function specimenLabel(label, code) {
  return `${label} · ${code}`;
}

function formatAccession(value) {
  return value.replace(/\s+(slash|dash|dot)\s+/giu, (_, mark) => ({slash:'/',dash:'-',dot:'.'}[mark.toLowerCase()]))
    .replace(/\s+et\s+/giu, '、');
}

function indeterminateLabel(clean, key) {
  if (Object.hasOwn(serialOnly,key)) return specimenLabel(...serialOnly[key]);
  const match = clean.match(/^(?:(cf\.?|aff\.?|\?) )?([a-z]+) (indet\.?|spp?\.?)(?: (.*))?$/iu);
  if (match) {
    const [,qualifier,rawTaxon,,rawAccession=''] = match;
    const taxon = rawTaxon.toLowerCase();
    const base = Object.hasOwn(cetusPrefixes,taxon) ? cetusPrefixes[taxon]+'鲸' :
      specimenTaxa[taxon] || entries.get(taxon)?.[1] || rawTaxon;
    const archive = rawAccession.match(/^aka portisi (.+)$/iu);
    const label = qualifierLabel(qualifier)+base+(archive?'（旧称波尔蒂西）':'');
    const accession = archive?.[1] || rawAccession;
    if (/\d/u.test(accession)) return specimenLabel(label,formatAccession(accession));
    const source = accession.replace(/\bunreferred\b/giu,'').trim();
    return label + '（未定' + (source ? '，'+source : '') + '）';
  }
  const disputedSpecies = clean.match(/^(cf\.?|aff\.?|\?) ([a-z]+ [a-z]+) (.+\d.*)$/iu);
  if (disputedSpecies && entries.has(disputedSpecies[2].toLowerCase())) {
    const [,qualifier,species,accession]=disputedSpecies;
    return specimenLabel(qualifierLabel(qualifier)+entries.get(species.toLowerCase())[1],formatAccession(accession));
  }
  return null;
}

function legacyTaxon(scientific,clean,key) {
  const entry = entries.get(key);
  const specimen = indeterminateLabel(clean,key);
  if (specimen) return {label:specimen,scientific,source:'phonetic-genus',aliases:[scientific]};

  const cetus = key.match(/^(?:(cf\.?|aff\.?|\?) )?([a-z]+cetus)(?: ([a-z]+))?$/u);
  if (cetus && Object.hasOwn(cetusPrefixes,cetus[2])) {
    const [,qualifier,genus,epithet]=cetus;
    const genusLabel=cetusPrefixes[genus]+'鲸';
    const oldGenusLabel=genus==='scaldicetus'?'斯卡尔迪鲸':genusLabel;
    const phonetic=cetusEpithets[epithet];
    const label=qualifierLabel(qualifier)+(phonetic||'')+genusLabel;
    const aliases=[...new Set([...(entry?.slice(1)||[]),epithet?`${oldGenusLabel} ${epithet}`:oldGenusLabel])];
    if (epithet && !phonetic) return {label:entry?.[1]||scientific,scientific,source:entry?.[0]||'scientific',aliases};
    return {label,scientific,source:'phonetic-genus',aliases:aliases.filter(alias=>alias!==label)};
  }
  if (!entry) return {label:scientific,scientific,source:'scientific',aliases:[]};
  const [source,label,...aliases] = entry;
  return {label,scientific,source,aliases};
}

export function chineseTaxon(scientificName) {
  const scientific=String(scientificName??'').trim();
  const clean=scientific.normalize('NFKC').replace(/[_\s]+/gu,' ');
  const key=clean.toLowerCase();
  const old=legacyTaxon(scientific,clean,key);
  if(!Object.hasOwn(nomenclatureLabels,key))return old;
  const [label,source,...curatedAliases]=nomenclatureLabels[key];
  const aliases=[...new Set([...curatedAliases,old.label,...old.aliases])]
    .filter(alias=>alias!==label&&(source==='specimen'||alias!==scientific));
  return {label,scientific,source,aliases,nomenclature:true};
}

export function localTaxonName(name, lang) {
  return /^zh(?:-|$)/iu.test(lang) ? chineseTaxon(name).label : name;
}

export function chineseTaxonAliases(name) {
  const { label, source, aliases } = chineseTaxon(name);
  return source === 'scientific' ? [] : [label, ...aliases];
}
