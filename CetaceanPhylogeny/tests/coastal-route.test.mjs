import assert from 'node:assert/strict';
import {test} from 'node:test';
import {nearshoreRisk,solveCoastalRoute} from '../paleomap-coastal-route.mjs';

const point=(longitude,latitude)=>({longitude,latitude});

test('an ebb scenario closes a shallow sill that is passable at the reference water level',()=>{
 const readDepth=({longitude})=>Math.abs(longitude)<.14?7:35;
 const start=point(-.35,0),end=point(.35,0);
 assert.equal(nearshoreRisk(point(0,0),readDepth,{clearance:5,tideLoss:0}).passable,true);
 assert.equal(nearshoreRisk(point(0,0),readDepth,{clearance:5,tideLoss:3}).passable,false);
 assert.ok(solveCoastalRoute(start,end,readDepth,{tideLoss:0}));
 assert.equal(solveCoastalRoute(start,end,readDepth,{tideLoss:3}),null);
});

test('a sampled route bends around an island and maintains minimum depth',()=>{
 const readDepth=({longitude,latitude})=>Math.hypot(longitude,latitude)<.19?0:36;
 const result=solveCoastalRoute(point(-.45,0),point(.45,0),readDepth,{step:.1,tideLoss:2});
 assert.ok(result);
 assert.ok(result.pathKm>101);
 assert.equal(result.minimumLowTideDepth,34);
 assert.ok(result.points.every(location=>readDepth(location)>=7));
 assert.ok(result.points.some(({latitude})=>Math.abs(latitude)>.19));
});

test('a regional route takes the short arc across the antimeridian',()=>{
 const result=solveCoastalRoute(point(179.85,0),point(-179.85,0),()=>50);
 assert.ok(result.pathKm>32&&result.pathKm<35);
 assert.ok(result.points.every(({longitude})=>Math.abs(longitude)>179));
});
