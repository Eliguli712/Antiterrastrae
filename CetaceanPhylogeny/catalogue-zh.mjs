import {normalise} from './tree-engine.mjs';

const CATALOGUE_ZH = {
 'tutcetus rayanensis': ['埃及发现的中始新世小型龙王鲸科鲸类。其牙齿发育显示，在完全水生的早期鲸类中，它的生活史进程异常迅速。','巴尔顿期早期，约 4100 万年前（41 Ma）'],
 'perucetus colossus': ['秘鲁发现的龙王鲸科鲸类，骨骼格外厚重致密。保存不全的骨架记录了一种极端的骨骼增重形式。','巴尔顿期。含化石层位的年代约束为 39.8–37.84 Ma'],
 'antaecetus aithai': ['2022 年修订的龙王鲸科宽椎鲸亚科成员。致密的椎骨及相伴保存的颅骨可用于细致的解剖比较。','中始新世巴尔顿期'],
 'pachycetus paulsonii': ['2022 年重新评述的欧洲龙王鲸科鲸类。宽阔而具致密骨皮质的椎骨是这一支系的解剖特征。','中始新世'],
 'bartoncetus wanklyni': ['根据英国始新世标本重新评估的小型龙王鲸科鲸类。重新发现的幼体骨架支持新的属级归属。','巴尔顿期中期，40.5–39.5 Ma'],
 'dorudon serratus': ['2026 年的颅骨修订将数件北美标本重新归入该物种，并厘清了与 Zygorhiza 的比较。','晚始新世'],
 'zygorhiza kochii': ['对历史标本 TM 8501 的 CT 检查改进了其鉴定。2026 年研究仍保留对该物种模式材料的不确定性。','晚始新世'],
 'miophyseter gunmaensis': ['依据颅骨和近完整骨架描述的日本抹香鲸类。其舌骨装置支持借助吸入作用摄食的解释。','中新世早期至中期'],
 'scaphokogia huachafo': ['一种化石小抹香鲸类，面部骨骼高度不对称。致密且向下弯曲的吻部支持其在底栖环境觅食的解释。','晚中新世，6.3–5.6 Ma'],
 'eophyseter damarcoi': ['来自意大利上新世的抹香鲸类，已知材料以颅后骨骼为主。椎骨比例有别于现生抹香鲸。','早上新世赞克尔期晚期'],
 'idiorophus patagonicus': ['2025 年重新描述的巴塔哥尼亚长吻抹香鲸类。颅骨形态和牙齿磨损支持主动捕食的解释。','早中新世布尔迪加尔期'],
 'balaenoptera ricei': ['墨西哥湾现生须鲸科鲸类，2021 年正式命名。颅骨解剖与遗传证据支持其物种描述。','现生，有现代出现记录'],
 'physeter macrocephalus': ['现生抹香鲸，是与抹香鲸总科化石成员比较的参照。在所引矩阵中列为现生末端分类单元。','现生，有现代出现记录'],
 'kogia breviceps': ['现生小抹香鲸科物种，用于化石颅骨比较，可作为认识小抹香鲸多样性的现代参照。','现生，有现代出现记录'],
 'orcinus orca': ['虎鲸是现生海豚科的一支，具有高度特化的生态型。2024 年的一项研究提出，东北太平洋的两种类型应各自列为物种。','现生，有现代出现记录'],
 'balaenoptera musculus': ['蓝鲸是现生须鲸科物种，2024 年发表了其参考级基因组。它是比较现代须鲸的重要参照。','现生，有现代出现记录'],
 'cynthiacetus peruvianus': ['秘鲁晚始新世的龙王鲸科鲸类。保存极为完整的正模标本 MNHN.F.PRU10 是详细研究其颅骨、下颌和颅后骨架的依据。'],
 'cynthiacetus maxwelli': ['麦斯韦尔辛西娅鲸是辛西娅鲸属的北美物种，可与秘鲁辛西娅鲸直接比较。图示关系取自当前选定的原始演化树。'],
 'basilosaurus cetoides': ['北美始新世体形细长、完全水生的鲸类。其椎骨比例和颅骨与体形较短的龙王鲸科成员形成明显的解剖对照。'],
 'basilosaurus isis': ['见于埃及始新世沉积的大型龙王鲸科鲸类。2026 年法尤姆研究结合新的 Saghacetus 材料讨论了它的捕食生态。'],
 'saghacetus osiris': ['埃及法尤姆晚始新世的小型古鲸。2026 年研究分别利用完整形态矩阵和仅含颅骨性状的矩阵评估了新发现的颅骨材料。'],
 'masracetus markgrafi': ['2021 年综合演化树纳入的大型埃及龙王鲸科鲸类。可对照该树中其他晚始新世完全水生鲸类的位置。'],
 'livyatan melvillei': ['秘鲁中新世的巨型抹香鲸类，捕食大型猎物。其大型功能性牙齿与颅骨使其摄食解剖有别于现生抹香鲸。'],
 'acrophyseter deinodon': ['来自秘鲁皮斯科组的捕食大型猎物的抹香鲸类。颌骨与颅骨解剖是解释其摄食生态的关键。'],
 'brygmophyseter shigensis': ['来自日本中新世、具有发达牙齿的捕食型抹香鲸类。可比较其在综合演化树与 2026 年抹香鲸总科分析中的位置。'],
 'zygophyseter varolai': ['来自意大利中新世、捕食大型猎物的已灭绝抹香鲸类。在各原始数据集的抹香鲸总科比较中保留为独立末端分类单元。'],
 'fordycetus taitonga': ['新西兰及西南太平洋首个正式命名的 Squalodelphinidae 成员，眶上突呈穹隆状。'],
 'miodelphinus miensis': ['日本的 Squalodelphinidae 成员，标本包括颅骨、耳骨、舌骨元件及肋骨。眶上区略呈穹隆状。'],
 'kentriodon sugawarai': ['日本的 Kentriodon 物种，纳入了包含 103 个齿鲸分类单元和 393 项性状的分析。'],
 'kentriodon pernix': ['2023 年卡尔弗特崖修订中保留于 Kentriodontidae 的物种。'],
 'macrokentriodon morani': ['体形较大的早期海豚类（Delphinida），在该研究中与狭义 Kentriodontidae 分开处理。'],
 'macrodelphinus kelloggi': ['早期长吻齿鲸，区别于 Macrokentriodon morani。'],
 'macrosqualodelphis ukupachai': ['来自秘鲁早中新世的大型恒河豚总科化石。'],
 'huaridelphis raimondii': ['秘鲁的小型 Squalodelphinidae 成员，用于形态差异度比较。'],
 'brevirostrodelphis dividum': ['重新组合的早期海豚类（Delphinida），旧称 Delphinodon dividum。'],
 'miminiacetus pappus': ['重新组合的早期海豚类（Delphinida），旧称 Liolithax pappus。'],
 'herbeinodelphis nancei': ['2023 年修订中发表的海豚类（Delphinida）新属新种。'],
 'cammackacetus hazenorum': ['2023 年修订中发表的海豚类（Delphinida）新属新种。'],
 'pictodelphis kidwellae': ['2023 年修订中发表的海豚类（Delphinida）新属新种。'],
 'westmorelandelphis tacheroni': ['2023 年修订中发表的海豚类（Delphinida）新属新种。'],
 'grimadelphis spectorum': ['2023 年修订中发表的恒河豚科新属新种。'],
 'pomatodelphis santamaria': ['2023 年修订中发表的恒河豚科新种。'],
 'araeodelphis natator': ['现生恒河豚属（Platanista）的海生化石近亲。'],
 'zarhachis flagellator': ['长吻的海生恒河豚科化石。'],
 'stenasodelphis russellae': ['卡尔弗特崖修订记录的小头鼠海豚科海生化石。'],
 'phocageneus venustus': ['卡尔弗特崖修订记录的恒河豚总科化石。'],
 'nalacetus ratimitus': ['依据零散上颌和下颌材料认识的早期鲸类。'],
 'ichthyolestes pinfoldi': ['小型陆生早期鲸类，为牙齿和颅后骨骼演化提供了重要证据。'],
 'himalayacetus subathuensis': ['已知材料为零散的早期鲸类颌骨。其年代与科级归属应结合各原始研究的解释。'],
 'pebanista yacuruna': ['来自中新世古亚马孙地区的淡水恒河豚科成员。2024 年分析将 Pebanista 恢复为南亚恒河豚属（Platanista）的姐妹谱系，记录了一段独立的淡水演化历史。'],
};

const GROUPS_ZH = {
 Basilosauridae:'龙王鲸科', Pachycetinae:'宽椎鲸亚科', Physeteroidea:'抹香鲸总科',
 Physeteridae:'抹香鲸科', Kogiidae:'小抹香鲸科', Scaphokogiinae:'Scaphokogia 所属亚科',
 Mysticeti:'须鲸类', Balaenopteridae:'须鲸科', Odontoceti:'齿鲸类', Delphinidae:'海豚科',
 Kentriodontidae:'棘海豚科', Allodelphinidae:'异豚科', Eurhinodelphinidae:'真鼻海豚科', Squalodelphinidae:'鲨齿豚科', Delphinida:'泛海豚类', Platanistidae:'恒河豚科', Pontoporiidae:'小头鼠海豚科',
 Pakicetidae:'巴基鲸科', Ambulocetidae:'走鲸科',
};

const SOURCES_ZH = {
 lloyd:'鲸类总群的综合系统发育树及化石数据对多样化分析的重要性',
 marx:'埃及法尤姆 Saghacetus osiris 和其他古鲸的形态、埋藏与系统发育新资料',
 kimura:'日本中新世 Miophyseter 新种（鲸目、齿鲸类、抹香鲸总科）',
 antar:'新发现的小型龙王鲸科物种揭示始新世鲸类的生活史演变',
 cynthia:'Cynthiacetus peruvianus 的解剖和系统发育关系',
 lambert:'来自秘鲁中新世、捕食大型猎物的抹香鲸类',
 scaphokogia:'已灭绝底栖摄食抹香鲸类的极端颅骨不对称',
 pebanista:'体形最大的淡水齿鲸：来自古亚马孙地区的南亚河豚近亲',
};
const SCOPES_ZH = {
 pebanista:'属级子树取自 Benites-Palomino 等（2024）图 3 所讨论的两个有支持度的恒河豚科支系，此处仅展示这些支系，省略了原研究中的其他分类单元。',
};

const recordTranslation=record=>CATALOGUE_ZH[normalise(record.latinName)];
export const recordDescription=(record,lang)=>lang==='zh'?(recordTranslation(record)?.[0]||record.description?.zh||record.description?.en):record.description?.[lang]||record.description?.en;
export const recordAgeLabel=(record,lang)=>lang==='zh'?(recordTranslation(record)?.[1]||record.ageText?.zh):record.ageText?.[lang];
export function recordGroup(record,lang){
 if(lang!=='zh')return record.group;
 if(!record.group)return '原记录未列类群';
 return record.group.split(' / ').map(part=>GROUPS_ZH[part]?GROUPS_ZH[part]+'（'+part+'）':part).join(' / ');
}
export const sourceTranslation=id=>SOURCES_ZH[id];
export const sourceScope=(id,source,lang)=>lang==='zh'?(SCOPES_ZH[id]||source.scope):source.scope;
