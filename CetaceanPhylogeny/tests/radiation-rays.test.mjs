import assert from 'node:assert/strict';
import {test} from 'node:test';
import {measureRadiationRays,revealRadiationBranches,summarizeRadiation} from '../radiation-rays.mjs';

function node(id,radius,angle,age,topoDepth,children=[]){
 const value={data:{id,age,topoDepth,group:'all'},radius,angle,children};
 for(const child of children)child.parent=value;
 return value;
}

const first=node('first',200,-.05,3,2);
const second=node('second',150,-.04,8,2);
const third=node('third',200,.02,3,2);
const fourth=node('fourth',190,.03,4,2);
const early=node('early',30,-.05,18,1,[first,second]);
const late=node('late',150,.02,6,1,[third,fourth]);
const root=node('root',0,0,20,0,[early,late]);
const view={kind:'radial',root,leaves:[first,second,third,fourth],radius:250};
const plan=measureRadiationRays(view,new Map());

test('overlapping clade sectors retain the signal for every child branch',()=>{
 assert.equal(plan.forks.length,3);
 assert.equal(plan.rays.length,6);
 assert.ok(new Set(plan.rays.map(ray=>ray.sector)).size<plan.rays.length);
 assert.deepEqual(plan.rays.map(ray=>ray.branch).sort(),['early','first','fourth','late','second','third']);
 assert.equal(measureRadiationRays({...view,kind:'rectangular'},new Map()),null);
});

test('radiation extent is local to visible descendants and follows partial branches',()=>{
 const states=new Map();
 const state=(visible,fraction)=>({visible,fraction});
 states.set('root',state(true,1));
 states.set('early',state(true,1));
 states.set('first',state(true,.8));
 states.set('second',state(true,.5));
 states.set('late',state(true,.4));
 states.set('third',state(false,0));
 const reach=revealRadiationBranches(plan,states);
 assert.equal(reach.get('early'),166);
 assert.equal(reach.get('late'),60);
 assert.equal(reach.has('third'),false);
 states.set('second',state(true,.75));
 assert.equal(revealRadiationBranches(plan,states).get('second'),120);
});

test('inference counts forks once in the preceding dated or topological window',()=>{
 assert.deepEqual(summarizeRadiation(plan,{dated:true,rootAgeMa:20,progress:0}),{count:0,span:0,rate:null});
 assert.deepEqual(summarizeRadiation(plan,{dated:true,rootAgeMa:20,progress:.25}),{count:2,span:5,rate:.4});
 assert.deepEqual(summarizeRadiation(plan,{dated:true,rootAgeMa:20,progress:.8}),{count:1,span:5,rate:.2});
 assert.deepEqual(summarizeRadiation(plan,{dated:false,maxTopoDepth:2,progress:.5}),{count:2,span:.1,rate:null});
});
