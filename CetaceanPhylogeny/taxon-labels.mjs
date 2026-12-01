export {localTaxonName,chineseTaxonAliases} from './taxon-zh.mjs';

const chineseRanks = {
 kingdom:'界',phylum:'门',subphylum:'亚门',class:'纲',subclass:'亚纲',
 order:'目',suborder:'亚目',infraorder:'下目',superfamily:'总科',
 family:'科',subfamily:'亚科',tribe:'族',genus:'属',subgenus:'亚属',
 species:'种',subspecies:'亚种',clade:'演化支',ecotype:'生态型',
 population:'种群','comparison scope':'比较范围','source unit':'来源分类单元',
 'taxonomic group':'分类群','regional group':'地理类群','taxonomic concept':'分类概念'
};

export function localTaxonRank(rank,lang) {
 return /^zh(?:-|$)/iu.test(lang) ? chineseRanks[rank] || rank : rank;
}
