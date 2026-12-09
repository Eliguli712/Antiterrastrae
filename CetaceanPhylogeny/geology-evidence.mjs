const refs = {
  climate: ['Westerhold et al. (2020)', 'https://doi.org/10.1126/science.aba6853'],
  eot: ['Hutchinson et al. (2021)', 'https://doi.org/10.5194/cp-17-269-2021'],
  pakicetus: ['Gingerich et al. (1983)', 'https://doi.org/10.1126/science.220.4595.403'],
  protocetid: ['Lambert et al. (2019)', 'https://doi.org/10.1016/j.cub.2019.02.050'],
  tutcetus: ['Antar et al. (2023)', 'https://doi.org/10.1038/s42003-023-04986-w'],
  fucaia: ['Tsai et al. (2024)', 'https://pubmed.ncbi.nlm.nih.gov/38552627/'],
  kekenodont: ['Corrie & Fordyce (2024)', 'https://doi.org/10.1080/03036758.2023.2297696'],
  kekenodon: ['Corrie & Fordyce (2022)', 'https://doi.org/10.1093/zoolinnean/zlac019'],
  echericetus: ['Hernández-Cisneros et al. (2023)', 'https://doi.org/10.1017/jpa.2023.80'],
  aureia: ['Meekin et al. (2024)', 'https://doi.org/10.1080/03036758.2024.2314505'],
  janjucetus: ['Duncan et al. (2025)', 'https://doi.org/10.1093/zoolinnean/zlaf090'],
  diversity: ['Bisconti et al. (2023)', 'https://www.sciencedirect.com/science/article/pii/S0012825223000624'],
  pebanista: ['Benites-Palomino et al. (2024)', 'https://doi.org/10.1126/sciadv.adk6320'],
  solimoes: ['Late Miocene sedimentation in southwestern Amazonia', 'https://www.sciencedirect.com/science/article/pii/S0895981106001003'],
  pisco: ['Bosio et al. (2021)', 'https://doi.org/10.1371/journal.pone.0254395'],
  gigantism: ['Slater et al. (2017)', 'https://doi.org/10.1098/rspb.2017.0546'],
  holocene: ['Alter et al. (2015)', 'https://doi.org/10.1111/mec.13121'],
  glacialCycles: ['IPCC 第六次评估报告术语表', 'https://www.ipcc.ch/report/ar6/wg1/downloads/report/IPCC_AR6_WGI_Glossary_Chinese.pdf#page=17'],
  mediterranean: ['Hsu et al. (1973)', 'https://doi.org/10.1038/242240a0'],
  otuma: ['Martínez-Cáceres & de Muizon (2011)', 'https://doi.org/10.1016/j.crpv.2011.03.006'],
  ics: ['International Commission on Stratigraphy', 'https://stratigraphy.org/chart/'],
};

// Independent descriptions of the atlas's formal intervals, followed by the evidence each interval helps interpret.
const stages = {
  Paleogene: ['The first Cenozoic period spans the Paleocene, Eocene and Oligocene.', 'This interval contains the earliest whale fossils, the transition to fully marine habits and the appearance of early baleen and toothed whale lineages.', '古近纪是新生代的第一个纪，包含古新世、始新世和渐新世。', '这一时期记录了鲸类的早期化石、适应完全水生生活的过程，以及早期须鲸与齿鲸支系的出现。', ['pakicetus','kekenodont']],
  Neogene: ['The Neogene spans the Miocene and Pliocene, with large changes in marine temperature and circulation.', 'Its fossil assemblages reveal diverse toothed and baleen whale communities as many modern lineages took shape.', '新近纪包含中新世和上新世，海洋温度及环流发生了显著变化。', '这一时期的化石群保存了多样的齿鲸和须鲸，可以用来追踪众多现代支系的形成。', ['climate','diversity']],
  Quaternary: ['The Quaternary consists of the Pleistocene and Holocene, including repeated glacial cycles.', 'Young fossils, ancient DNA and modern observations can be compared to assess whale distribution and population history.', '第四纪包含更新世和全新世，经历了多次冰期与间冰期。', '可以结合晚期化石、古 DNA 和现代观察，考察鲸类分布和种群历史。', ['gigantism','holocene']],
  Paleocene: ['This first Cenozoic epoch begins at the Cretaceous–Paleogene boundary.', 'It establishes the mammalian context before the earliest documented whales appear in the Eocene.', '古新世始于白垩纪与古近纪界线，是新生代的第一个世。', '它提供了始新世最早已知鲸类出现前的哺乳动物演化背景。', ['climate','pakicetus']],
  Eocene: ['The Eocene spans early greenhouse conditions, later cooling and the approach to the Oligocene glaciation.', 'It captures the stepwise acquisition of aquatic traits, the appearance of fully marine basilosaurids and early toothed mysticetes.', '始新世从早期温暖气候延续到后期降温，接近渐新世冰盖扩张事件。', '这一时期保存了鲸类水生性状逐步形成、完全水生的龙王鲸类及早期有齿须鲸的证据。', ['climate','pakicetus','tutcetus','fucaia']],
  Oligocene: ['The Oligocene begins after the major Eocene–Oligocene climatic transition.', 'Early baleen-bearing lineages, toothed mysticetes and diverse odontocetes are known from this epoch. New Zealand fossils also show late persistence of kekenodontids.', '渐新世始于始新世至渐新世的重要气候过渡之后。', '这一时期有早期须鲸、有齿须鲸和多样齿鲸的化石。新西兰化石还表明海狗齿鲸类延续至渐新世晚期。', ['eot','echericetus','aureia','kekenodont']],
  Miocene: ['The Miocene is the longer of the two Neogene epochs. An early-to-middle warm interval was followed by substantial cooling.', 'Well-sampled localities record varied marine and freshwater toothed whales, fossil sperm whales and diverse baleen whales.', '中新世是新近纪两个世中较长的一个，早中期暖期后发生明显降温。', '保存良好的化石地点记录了海生与淡水齿鲸、化石抹香鲸和多样的须鲸。', ['climate','pebanista','pisco']],
  Pliocene: ['The Pliocene follows the Miocene and precedes the Pleistocene. Climate and ocean circulation continued to reorganize.', 'Late Pliocene changes have been proposed as one ecological pathway to large size in multiple baleen whale lineages.', '上新世介于中新世与更新世之间，气候及海洋环流继续变化。', '有研究提出，上新世晚期海洋变化可能为多个须鲸支系独立演化出大型体型提供了生态条件。', ['climate','gigantism']],
  Pleistocene: ['The Pleistocene contains repeated swings between glacial and interglacial conditions.', 'It gives a recent fossil and paleoenvironmental comparison for species whose modern distributions can also be observed.', '更新世经历了反复的冰期与间冰期交替。', '更新世化石及古环境资料可与现生鲸类的分布对照。', ['gigantism','holocene']],
  Holocene: ['The Holocene is the current interglacial and the youngest formal epoch.', 'Subfossils and genetic data can resolve relatively recent changes in whale populations and ranges, including changes during human use of the oceans.', '全新世是目前的间冰期，也是最新的正式地质世。', '亚化石和遗传资料有助于研究包括人类利用海洋时期在内的近期鲸类种群及分布变化。', ['holocene']],
  Danian: ['The Danian begins at the Cretaceous–Paleogene boundary and is the first Paleocene age.', 'It provides a post-extinction mammalian baseline before the confirmed cetacean fossil record.', '达宁期始于白垩纪与古近纪界线，是古新世最早的期。', '它提供了已确认鲸类化石记录之前、灭绝事件后哺乳动物演化的时间背景。', ['ics','pakicetus']],
  Selandian: ['The Selandian is the middle age of the Paleocene.', 'It predates accepted whale fossils and helps frame the duration between the end-Cretaceous extinction and the first whale record.', '塞兰特期是古新世中期。', '它早于已确认的鲸类化石，可用于理解白垩纪末灭绝事件与最早鲸类化石之间的时间间隔。', ['ics','pakicetus']],
  Thanetian: ['The Thanetian is the final Paleocene age before the Eocene.', 'It immediately precedes the geological epoch that preserves the earliest accepted whales.', '坦尼特期是古新世最后一个期，之后进入始新世。', '它紧接着最早已确认鲸类化石所在的地质世。', ['ics','pakicetus']],
  Ypresian: ['The Ypresian is the first Eocene age and includes early Eocene warmth.', 'Early whales from the eastern Tethys region, such as Pakicetus, document the land-to-water transition.', '伊普雷斯期是始新世最早的期，包含始新世早期的温暖阶段。', '原鲸等东特提斯海周缘早期鲸类记录了由陆地向水域适应的过程。', ['climate','pakicetus']],
  Lutetian: ['The Lutetian begins the middle Eocene.', 'Protocetid fossils, including the amphibious Peregocetus from Peru, record expanding early-whale distributions and a mixture of swimming and terrestrial traits.', '卢台特期是始新世中期的开端。', '秘鲁两栖型 Peregocetus 等原鲸类化石记录了早期鲸类分布扩展，以及游泳与陆地活动性状的并存。', ['protocetid']],
  Bartonian: ['The Bartonian is the younger middle Eocene age, before the Priabonian.', 'The Egyptian basilosaurid Tutcetus illustrates the small-bodied diversity of already fully aquatic whales near the beginning of this age.', '巴顿期是始新世中期较晚的一个期，早于普里阿邦期。', '埃及 Tutcetus 表明，这一时期初期已完全水生的鲸类中也存在小体型分支。', ['tutcetus']],
  Priabonian: ['The Priabonian is the latest Eocene age.', 'Late Eocene basilosaurids and the oldest known toothed mysticetes anchor comparison across the transition toward modern whale lineages.', '普里阿邦期是始新世最后一个期。', '晚始新世龙王鲸类和极早期有齿须鲸为研究现代鲸类支系的出现提供了时间锚点。', ['fucaia','tutcetus']],
  Rupelian: ['The Rupelian is the first Oligocene age, following the main Eocene–Oligocene transition.', 'The near-end-Rupelian Echericetus shows that eomysticetid baleen whales were already present in the eastern North Pacific.', '鲁培尔期是渐新世第一个期，位于始新世—渐新世主要过渡之后。', '接近鲁培尔期末的 Echericetus 说明，当时东部北太平洋已有始须鲸科成员。', ['eot','echericetus']],
  Chattian: ['The Chattian is the final Oligocene age before the Miocene.', 'Kekenodontids survived into this interval in the southwest Pacific alongside early toothed- and baleen-whale relatives.', '夏特期是中新世之前、渐新世最后一个期。', '海狗齿鲸类延续至这一时期，与西南太平洋早期齿鲸和须鲸的亲缘类群并存。', ['kekenodont','aureia','janjucetus']],
  Aquitanian: ['The Aquitanian is the first Miocene age.', 'Formation ranges near the Oligocene–Miocene boundary bracket the emergence and early diversification of several neocete lineages, with some local ages spanning the boundary.', '阿基坦期是中新世第一个期。', '渐新世—中新世界线附近的地层，可约束若干新鲸类支系的早期多样化。部分区域化石的年代范围跨越界线。', ['diversity','aureia']],
  Burdigalian: ['The Burdigalian is the later of the two early Miocene ages.', 'Early Miocene cetacean sites document expanding feeding and habitat diversity, including platanistid relatives later known from freshwater settings.', '布尔迪加尔期是早中新世较晚的一个期。', '早中新世鲸类化石地点记录了取食与栖息环境的多样化，其中包括后来出现在淡水环境中的恒河豚亲缘类群。', ['diversity','pebanista']],
  Langhian: ['The Langhian begins the middle Miocene and overlaps the later part of the Miocene climatic optimum.', 'Middle Miocene fossil faunas provide a baseline for comparing baleen whale diversification and ecological turnover across subsequent cooling.', '兰盖期是中中新世的开端，与中新世气候最适期后段重叠。', '中中新世化石群可用于比较其后降温过程中须鲸的多样化与生态变化。', ['climate','diversity']],
  Serravallian: ['The Serravallian is the later middle Miocene age, after the major mid-Miocene cooling transition.', 'Diverse regional cetacean assemblages provide a baseline for comparing changes in faunal composition before the late Miocene.', '塞拉瓦尔期是中中新世较晚的一个期，位于主要中中新世降温过渡之后。', '各地鲸类化石群为比较晚中新世以前的区系变化提供了基线。', ['climate','diversity']],
  Tortonian: ['The Tortonian is the first late Miocene age.', 'Fossil-rich marine basins such as Pisco preserve diverse toothed and baleen whales, enabling comparison of co-occurring feeding specializations.', '托尔托纳期是晚中新世第一个期。', '皮斯科等富含化石的海相盆地记录了多样的齿鲸和须鲸，可用于比较共同出现的摄食特化。', ['pisco','diversity']],
  Messinian: ['The Messinian is the final Miocene age. The Mediterranean salinity crisis occurred within its late part.', 'Late Miocene mammal assemblages, especially from the Pacific, give an independent record for comparing basin-specific ecological change.', '墨西拿期是中新世最后一个期，后期发生了地中海盐度危机。', '太平洋等地的晚中新世海生哺乳动物化石群，可为比较各盆地的生态变化提供独立记录。', ['mediterranean','pisco']],
  Zanclean: ['The Zanclean is the first Pliocene age and begins near the end of the Mediterranean salinity crisis.', 'Its fossil record helps bracket whale faunal change between late Miocene assemblages and younger Pliocene communities.', '赞克尔期是上新世第一个期，起点接近地中海盐度危机的结束。', '这一时期的化石有助于确定晚中新世与较年轻上新世鲸类群落之间的区系变化。', ['mediterranean','diversity']],
  Piacenzian: ['The Piacenzian is the later of the two Pliocene ages.', 'Reconstructions of late Pliocene prey concentration and upwelling have been used to test explanations for repeated baleen-whale gigantism.', '皮亚琴察期是上新世较晚的一个期。', '上新世晚期猎物聚集与上升流的重建可用于检验多个须鲸支系独立演化出巨型体型的假说。', ['gigantism']],
  Gelasian: ['The Gelasian is the first Pleistocene age and begins at the Quaternary boundary.', 'This interval helps locate the Plio-Pleistocene shift in size distributions inferred from fossil and living baleen whales.', '格拉斯期是更新世最早的期，与第四纪同时开始。', '它有助于确定化石和现生须鲸所显示的上新世—更新世体型分布变化。', ['ics','gigantism']],
  Calabrian: ['The Calabrian is the younger early Pleistocene age.', 'Dated coastal fossil localities can help track late whale distributions through glacially modulated sea-level changes.', '卡拉布里亚期是更新世早期较晚的一个期。', '有年代约束的沿海化石地点可帮助追踪受冰期海平面变化影响的鲸类分布。', ['ics','gigantism']],
  Chibanian: ['The Chibanian is the middle Pleistocene age, beginning near the Matuyama–Brunhes magnetic reversal.', 'Middle Pleistocene observations provide temporal checks between older fossil ranges and the late Quaternary population record.', '千叶期是更新世中期，开始于松山—布容地磁倒转附近。', '中更新世记录可为较早化石范围与晚第四纪种群记录之间的对照提供时间约束。', ['ics','holocene']],
  UpperPleistocene: ['The Late Pleistocene spans the youngest Pleistocene deposits before the Holocene boundary.', 'Fossils and genetic evidence can be compared to study population turnover and distribution changes toward the end of the last glacial cycle.', '晚更新世涵盖全新世界线之前最新的更新世沉积。', '可结合化石及遗传证据，研究末次冰期末段鲸类种群和分布的变化。', ['ics','holocene']],
  Greenlandian: ['The Greenlandian is the earliest Holocene age and starts near the end of the Younger Dryas cooling.', 'It supplies a time frame for comparing whale populations and local occurrences before and after postglacial ocean changes.', '格陵兰期是全新世最早的期，起点接近新仙女木降温事件结束。', '它为比较冰后海洋变化前后的鲸类种群及局地记录提供了时间框架。', ['ics','holocene']],
  Northgrippian: ['The Northgrippian is the middle Holocene age, beginning at the 8.2 ka event.', 'Subfossil and ancient-DNA evidence can be set against this continued postglacial dispersal and population history.', '诺斯格里皮安期是全新世中期，始于约 8200 年前的气候事件。', '这一时间框架可用于比较亚化石、古 DNA 及冰后鲸类扩散和种群历史。', ['ics','holocene']],
  Meghalayan: ['The Meghalayan is the youngest Holocene age and extends to the present.', 'Modern surveys, historical records and genetic evidence describe whale populations during recent climate and human impacts.', '梅加拉亚期是全新世最晚的期，一直延续至今。', '现代调查、历史记录和遗传证据可用于研究近期气候及人类活动影响下的鲸类种群。', ['ics','holocene']],
};

const events = {
  'Early Eocene climatic optimum': ['A prolonged warm climate interval in the early Eocene. The atlas shows its broad age range.', 'It overlaps the earliest whale record around the Tethys. Temporal overlap alone establishes no causal link.', '始新世早期持续较长的温暖气候阶段。图谱显示其宽泛时间范围。', '它与特提斯海一带最早的鲸类化石记录在时间上重叠，时间重叠本身无法建立因果关系。', ['climate','pakicetus']],
  'Eocene–Oligocene transition': ['Global cooling across the Eocene–Oligocene boundary coincided with major Antarctic ice expansion.', 'The transition provides context for the turnover between late archaeocete assemblages and early neocetes. Some archaic lineages persisted for millions of years.', '始新世—渐新世界线附近出现全球降温，并伴随南极冰盖显著扩张。', '这一事件为古鲸类化石群与早期新鲸类的更替提供背景。部分古老支系在此后仍延续了数百万年。', ['eot','kekenodont','fucaia']],
  'Miocene climatic optimum': ['A broad warm interval spanning parts of the early and middle Miocene.', 'It is a time reference for contrasting the composition of fossil whale assemblages before and after the mid-Miocene cooling.', '这一温暖时期横跨早中新世和中中新世的部分阶段。', '可用于对照中中新世降温前后各地鲸类化石群的组成。', ['climate','diversity']],
  'Middle Miocene climate transition': ['This interval records cooling and growth of land ice following Miocene warmth.', 'Whale fossil change around the interval can be evaluated against oceanography and differences in preservation and sampling.', '这一时期记录了中新世暖期之后的降温和陆地冰盖扩张。', '可结合海洋环境变化与保存、采样差异，评估这一时期前后的鲸类化石变化。', ['climate','diversity']],
  'Messinian basin isolation phase': ['Restricted exchanges between the Mediterranean and adjacent ocean basins caused intense regional salinity changes.', 'It is relevant to the Mediterranean fossil record. Whale occurrence changes elsewhere require separate evidence.', '地中海与邻近海盆之间的水体交换受限，导致该区域盐度剧烈变化。', '该事件可用于解读地中海化石记录，其他海盆的鲸类记录变化需要结合当地证据。', ['mediterranean','diversity']],
  Quaternary: ['During the Quaternary, colder glacial intervals alternated with warmer interglacials. Ice-sheet growth and retreat drove large changes in global sea level.', 'Comparing dated fossils and ancient DNA across these cycles can help reconstruct changes in whale ranges and populations.', '第四纪的寒冷冰期和温暖间冰期反复交替。冰盖随之扩张或消退，全球海平面大幅升降。', '比较不同时段的化石年代和古 DNA，可帮助重建鲸类分布与种群的变化。', ['glacialCycles','holocene']],
};

const formations = {
  'kokoamu greensand': ['Marine glauconitic beds in the Waitaki–North Otago area of New Zealand preserve late Oligocene vertebrates.', 'The Awamoko Valley occurrence of Tohoraonepu anchors the persistence of archaic kekenodontids, near early neocete radiations.', '新西兰怀塔基—北奥塔哥的海相海绿石沉积保存了晚渐新世脊椎动物化石。', 'Awamoko Valley 的 Tohoraonepu 化石记录为古老海狗齿鲸类延续到早期新鲸类辐射阶段提供证据。', ['kekenodont']],
  'mahurangi limestone': ['Marine limestone in northern New Zealand preserves Oligocene cetacean material.', 'Published Kekenodon material from the region adds geographic and geological context to the kekenodontid record. Specimen assignments and individual collection ages are kept separate.', '新西兰北部的海相石灰岩保存了渐新世鲸类化石。', '当地发表的 Kekenodon 材料为海狗齿鲸类提供了地域与地质背景。各标本的鉴定和各采集点年代分别记录。', ['kekenodon']],
  'otekaike limestone': ['Marine limestone of the South Island, New Zealand, spans local horizons near the Oligocene–Miocene transition.', 'Aureia and other early toothed whales in this unit document contrasting feeding adaptations near the origin of modern odontocete diversity.', '新西兰南岛海相石灰岩的一些层位接近渐新世—中新世过渡。', 'Aureia 等早期齿鲸记录了现代齿鲸多样化初期的不同摄食适应。', ['aureia']],
  'lincoln creek': ['North Pacific marine beds in Washington State include latest Eocene strata.', 'Fucaia humilis from the lower formation is among the earliest records of toothed mysticetes and the oldest documented in the Northern Hemisphere in its describing study.', '华盛顿州的北太平洋海相沉积包含最晚始新世层位。', '该组下部的 Fucaia humilis 是很早的有齿须鲸记录，原始描述将其列为北半球已记录年代最早的须鲸。', ['fucaia']],
  'el cien': ['Marine marginal deposits of the El Cien Formation in Baja California Sur include dated Oligocene horizons.', 'Echericetus is an early eastern North Pacific eomysticetid. A dated overlying bed constrains its occurrence to slightly older than 27.95 Ma.', '南下加利福尼亚州 El Cien 组的海缘沉积包含已测年的渐新世层位。', 'Echericetus 是东部北太平洋早期始须鲸科成员，上覆层位测年约束该化石略早于 2795 万年前。', ['echericetus']],
  'jan juc': ['Coastal marine beds of southern Victoria preserve a late Oligocene fauna.', 'Janjucetus dullardi, represented by an immature specimen from Victorian deposits, helps distinguish early baleen-whale anatomical traits from growth-related variation.', '维多利亚州南部沿海海相地层保存了晚渐新世化石群。', '当地的未成熟 Janjucetus dullardi 标本有助于区分早期须鲸的解剖特征及个体发育变异。', ['janjucetus']],
  'sath el-hadid': ['A middle Eocene unit of the Fayum Depression in Egypt with early Bartonian fossil-bearing strata.', 'Tutcetus provides an early basilosaurid record and a comparison for tooth replacement and body size among fully aquatic whales.', '埃及法尤姆洼地的中始新世地层单元，含巴顿期早期化石层。', 'Tutcetus 是较早的龙王鲸类记录，可用于比较完全水生鲸类的换牙与体型。', ['tutcetus']],
  'pisco': ['Marine beds of the East Pisco Basin preserve an unusually rich set of Miocene vertebrates. Different depositional sequences have different ages and preservation conditions.', 'Associated skeletons help compare extinct toothed and baleen whales. Tests of ecological differences need to allow for carcass transport and preservation.', '东皮斯科盆地的海相地层保存了异常丰富的中新世脊椎动物化石。不同沉积序列的年代与保存条件各异。', '关联保存的骨骼可用于比较灭绝齿鲸和须鲸。研究生态差异时需要考虑尸体搬运和保存偏差。', ['pisco']],
  'otuma': ['Marine deposits of the East Pisco Basin record late Eocene–early Oligocene settings.', 'Cynthiacetus peruvianus from Otuma is a basilosaurid reference point for comparisons near the Eocene–Oligocene transition.', '东皮斯科盆地海相沉积记录了晚始新世至早渐新世环境。', 'Otuma 的 Cynthiacetus peruvianus 是比较始新世—渐新世过渡前后龙王鲸类的重要参照。', ['otuma']],
  'solimoes': ['Sediments studied in the Acre Basin in western Brazilian Amazonia record floodplains, rivers and lakes.', 'The formation provides regional environmental context for comparison with the separately documented freshwater odontocetes of proto-Amazonia, including Pebanista from Peru.', '巴西亚马孙西部阿克里盆地已研究的沉积记录了泛滥平原、河流和湖泊。', '这些地层提供区域环境背景，可与原亚马孙其他地点独立记录的淡水齿鲸对照，包括秘鲁的 Pebanista。', ['solimoes','pebanista']],
};

export function geologicalEvidence(unit, lang) {
  const formation = (unit.formation ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/ formation$/, '').trim();
  const title = typeof unit.name === 'string' ? unit.name : unit.name?.en;
  const record = unit.regional
    ? formations[formation]
    : unit.rank ? stages[unit.id ?? title] : events[title] ?? stages[unit.id ?? title];
  if (!record) return null;
  const localized = lang === 'zh';
  return {
    introduction: record[localized ? 2 : 0],
    importance: record[localized ? 3 : 1],
    contentLanguage: localized ? 'zh' : 'en',
    references: record[4].map(key => refs[key]),
  };
}
