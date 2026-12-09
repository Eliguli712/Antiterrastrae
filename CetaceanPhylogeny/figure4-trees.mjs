// Corrie & Fordyce (2024), Figure 4. The figure reports topology, with no branch time scale.
const clade=(children,gc=null)=>({children,gc});
const C=clade;
const P=(a,b,gc=null)=>C([a,b],gc);
const tohora='Tohoraonepu nihokaiwaiu';
const basilosaurus=P('Basilosaurus isis','Basilosaurus cetoides',87);
const basal=['Cynthiacetus peruvianus','Dorudon atrox','OU 22100','Zygorhiza kochii'];
const coronodon=C(['Coronodon newtonorum','Coronodon planifrons','Coronodon havensteini']);
const we='Aetiocetus weltoni', po='Aetiocetus polydentatus', co='Aetiocetus cotylalveus';
const fucaia='Fucaia goedertorum', chone='Chonecetus sookensis';
const eomysticetes=P('Eomysticetus whitmorei','Micromysticetus rothauseni');
const livingMysticetes=P('Balaenoptera physalus','Eubalaena glacialis',97);
const crownOdontoceti=P('Mesoplodon europaeus','Physeter macrocephalus',99);
const odontocetes=iw=>P(
 P('Archaeodelphis patrius',P('Albertocetus meffordorum','Xenorophus sloanii',iw?92:87),iw?69:null),
 P(P('Patriocetus kazakhstanicus','Agorophius pygmaeus'),P('Simocetus rayi',
    P('Waipatia maerewhenua',P('Squalodon calvertensis',crownOdontoceti))),iw?73:null),iw?78:59);
const mammalodontids=iw=>P('Janjucetus hunderi','Mammalodon colliveri',iw?92:69);
const pelocetus=iw=>P('Diorocetus hiatus',P('Pelocetus calvertensis',livingMysticetes,iw?96:92),iw?100:99);
const groupKekenodon=iw=>P(iw?'OU 22294':'Kekenodon onamata',
 P(iw?'Kekenodon onamata':'OU 22294',P('OU 22023',tohora)));
const crownEW=P(odontocetes(false),C([P(fucaia,chone),P(co,P(we,po,54),51),P(eomysticetes,pelocetus(false),56)]));
const moreDerivedEW=P('Llanocetus denticrenatus',P('Mystacodon selenensis',
 P(P('ChM PV 5720',C(coronodon.children,87),53),P(mammalodontids(false),crownEW))));
const crownIW=P(odontocetes(true),P(P(P(fucaia,chone,70),P(co,P(we,po,64))),
 P(eomysticetes,pelocetus(true)),57));
const moreDerivedIW=C(['Llanocetus denticrenatus','Mystacodon selenensis',
 P('ChM PV 5720',C(coronodon.children,86),80),P(mammalodontids(true),crownIW)]);
const root=(derived)=>P('Artiocetus clavis',P('Georgiacetus vogtlensis',derived,99),100);
export const figureTrees={
 equal:root(C([...basal,basilosaurus,P(groupKekenodon(false),moreDerivedEW,91)])),
 implied:root(P('OU 22100',P('Zygorhiza kochii',
    P(P('Cynthiacetus peruvianus','Dorudon atrox'),
    P(C(basilosaurus.children,86),P(groupKekenodon(true),moreDerivedIW,94)))))),
};
export const terminals=tree=>typeof tree==='string'?[tree]:tree.children.flatMap(terminals);
const lineages={
 archaeocetes:new Set(['Artiocetus clavis','Georgiacetus vogtlensis']),
 basilosaurids:new Set([...basal,...terminals(basilosaurus)]),
 kekenodontids:new Set(terminals(groupKekenodon(false))),
 odontocetes:new Set(terminals(odontocetes(false))),
};
export function figureLineage(taxon){
 return Object.keys(lineages).find(group=>lineages[group].has(taxon))||'mysticetes';
}
export function sister(tree,name){
 if(typeof tree==='string')return [];
 if(tree.children.includes(name))return tree.children.filter(n=>n!==name).flatMap(terminals);
 const child=tree.children.find(n=>terminals(n).includes(name));
 return child?sister(child,name):[];
}
