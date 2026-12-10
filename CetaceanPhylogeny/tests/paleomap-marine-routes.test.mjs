import assert from 'node:assert/strict';
import test from 'node:test';
import {createMarineRouteSolver} from '../paleomap-marine-routes.mjs';

test('marine routes detour around land, stop at a closed barrier, and penalize depth changes',()=>{
 const from={longitude:-.7,latitude:0},to={longitude:.7,latitude:0};
 const solve=createMarineRouteSolver();
 const open=solve([from],()=>400,1000)(to,400);
 const detour=solve([from],point=>Math.abs(point.longitude)<.14&&Math.abs(point.latitude)<.48?0:400,1000)(to,400);
 const blocked=solve([from],point=>Math.abs(point.longitude)<.14?0:400,1000)(to,400);
 const slope=solve([from],point=>2000+2000*point.longitude,1000)(to,3400);
 assert.ok(open>=155&&open<=175,open);
 assert.ok(detour>open+20&&detour<320,detour);
 assert.equal(blocked,Infinity);
 assert.ok(slope>open+3,slope);
});

test('marine routing wraps longitude across the date line',()=>{
 const from={longitude:179.5,latitude:0},to={longitude:-179.5,latitude:0};
 const route=createMarineRouteSolver()([from],()=>400,300)(to,400);
 assert.ok(route>=110&&route<135,route);
});
