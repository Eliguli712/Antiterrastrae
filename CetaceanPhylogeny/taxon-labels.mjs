import {localTaxonName as localChineseName,chineseTaxonAliases} from './taxon-zh.mjs';
import {greekTaxon,greekTaxonAliases} from './taxon-el.mjs';

export {chineseTaxonAliases,greekTaxonAliases};
export {greekTaxon,greekTaxonKey,greekTaxonSources} from './taxon-el.mjs';

export function localTaxonName(name,lang) {
 return /^el(?:-|$)/iu.test(lang)?greekTaxon(name).label:localChineseName(name,lang);
}

export function localTaxonAliases(name){
 return [...new Set([...chineseTaxonAliases(name),...greekTaxonAliases(name)])];
}

const chineseRanks = {
 kingdom:'界',phylum:'门',subphylum:'亚门',class:'纲',subclass:'亚纲',
 order:'目',suborder:'亚目',infraorder:'下目',superfamily:'总科',
 family:'科',subfamily:'亚科',tribe:'族',genus:'属',subgenus:'亚属',
 species:'种',subspecies:'亚种',clade:'演化支',ecotype:'生态型',
 population:'种群','comparison scope':'比较范围','source unit':'来源分类单元',
 'taxonomic group':'分类群','regional group':'地理类群','taxonomic concept':'分类概念'
};

const greekRanks = {
 kingdom:'βασίλειον',phylum:'φῦλον',subphylum:'ὑπόφυλον',class:'ὁμοταξία',subclass:'ὑφομοταξία',
 order:'τάξις',suborder:'ὑπόταξις',infraorder:'κατωτέρα ὑπόταξις',superfamily:'ὑπεροἰκογένεια',
 family:'οἰκογένεια',subfamily:'ὑποοἰκογένεια',tribe:'φυλή',genus:'γένος',subgenus:'ὑπογένος',
 species:'εἶδος',subspecies:'ὑποεῖδος',clade:'κλάδος',ecotype:'οἰκότυπος',population:'πληθυσμός',
 'comparison scope':'πλαίσιον συγκρίσεως','source unit':'μονὰς πηγῆς','taxonomic group':'ταξινομικὴ ὁμάς',
 'regional group':'γεωγραφικὴ ὁμάς','taxonomic concept':'ταξινομικὴ ἔννοια'
};

export function localTaxonRank(rank,lang) {
 if(/^el(?:-|$)/iu.test(lang))return greekRanks[rank]||rank;
 return /^zh(?:-|$)/iu.test(lang) ? chineseRanks[rank] || rank : rank;
}
