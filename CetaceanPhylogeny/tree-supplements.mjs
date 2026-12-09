import {normalise,prepareTree} from './tree-engine.mjs';

export const datedSupplementCount=2;
const eueuEvidence={
 en:'Carroll et al. (2021), Figure 2c: sister to the North Atlantic M. mirus. Estimated mitochondrial divergence is approximately 2.0 Ma (95% HPD 1.4–2.6 Ma).',
 zh:'Carroll 等（2021）图 2c：拉马里喙鲸与北大西洋的奇异中喙鲸互为姐妹种。线粒体估计分化年代约 200 万年前，95% 最高后验密度区间为 140 万至 260 万年前。',
 source:'https://doi.org/10.1098/rspb.2021.1213'
};
const blasiusiEvidence={
 en:'Historical fossil identification from the Taman Peninsula, 13.82–11.63 Ma. The dashed branch uses an unresolved beaked-whale anchor and displays the occurrence midpoint. It has no inferred split date or calibrated membership in crown Mesoplodon.',
 zh:'塔曼半岛的历史化石鉴定，记录年代为 13.82–11.63 Ma。虚线在喙鲸科附近标示位置未定的化石，末端取记录年代中点。分化时间及现生中喙鲸属冠群归属尚待证实。',
 source:'https://paleobiodb.org/data1.2/occs/single.json?id=occ:788250&show=coords,loc,strat,ref&vocab=pbdb',
 revision:'https://doi.org/10.1080/02724634.2015.1055754'
};

export function prepareAtlasTree(raw,meta) {
 const root=structuredClone(raw);
 if(meta.id!=='cetacea-time')return prepareTree(root,meta);
 const stemId='cetacea-time:156';
 let stem,mirusParent,mirus;
 function visit(node,parent){
  if(node.id===stemId)stem=node;
  if(normalise(node.name)==='mesoplodon mirus'){mirus=node;mirusParent=parent;}
  node.children?.forEach(child=>visit(child,node));
 }
 visit(root,null);
 if(!stem||!mirus||!mirusParent)throw new Error('Time-tree supplement anchors unavailable');
 const splitDepth=meta.rootAgeMa-2;
 const eueu={id:'cetacea-time:eueu',name:'Mesoplodon_eueu',length:2,depthLength:meta.rootAgeMa,
  occurrenceMa:[0,0],treeAgeMa:0,placementEvidence:eueuEvidence};
 const fork={id:'cetacea-time:eueu-mirus',length:splitDepth-mirusParent.depthLength,
  depthLength:splitDepth,treeAgeMa:2,children:[{...mirus,length:mirus.depthLength-splitDepth},eueu]};
 mirusParent.children[mirusParent.children.indexOf(mirus)]=fork;

 const occurrenceMa=[11.63,13.82],treeAgeMa=(occurrenceMa[0]+occurrenceMa[1])/2;
 const depthLength=meta.rootAgeMa-treeAgeMa;
 stem.children.push({
  id:'cetacea-time:blasiusi',name:'Mesoplodon_blasiusi',length:depthLength-stem.depthLength,
  depthLength,treeAgeMa,occurrenceMa,placementEvidence:blasiusiEvidence,provisionalPlacement:true,
 });
 return prepareTree(root,{...meta,archivedTipCount:meta.tipCount,tipCount:meta.tipCount+datedSupplementCount});
}
