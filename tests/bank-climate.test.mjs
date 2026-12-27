import {test} from 'node:test';
import assert from 'node:assert/strict';
import {landClimate,regionalYear} from '../game53/bank-climate.mjs';

test('regional air temperature matches Paleomap, including 55 Ma and river mouths',()=>{
 // January, September and annual values captured from Paleomap's
 // prepareTemperature and temperatureAt on the same 12-age atlas.
 for(const [x,y,ma,jan,sep,avg] of [
  [75.6776618863853,4.916330179521061,55,42.94866727,41.98568054,42.39904849],
  [-49,0,15,35.51739134,38.56739113,36.08291061],
  [122,31.4,15,15.36617426,33.26136284,25.15664551],
  [31.5,31.5,15,16.25434885,36.54673958,28.18672165]
 ]){
  const a=regionalYear(x,y,ma);
  assert.equal(a.length,12);
  assert.ok(Math.abs(a[0]-jan)<5e-6);
  assert.ok(Math.abs(a[8]-sep)<5e-6);
  assert.ok(Math.abs(a.reduce((a,b)=>a+b)/12-avg)<5e-6);
 }
});
test('longitude seams, polar daylight and hemispheric seasons',()=>{
 for(const lat of [-90,-50,0,48,90]){
  assert.deepEqual(regionalYear(-180,lat,14.9),regionalYear(180,lat,14.9));
  assert.deepEqual(regionalYear(-90,lat,55),regionalYear(270,lat,55));
  for(let t=-90;t<=360;t+=15){
   const c=landClimate({time:t,lat,lon:179.99,age:15e6});
   assert.ok(c.dayLength>=0&&c.dayLength<=24&&c.fall>=0&&c.fall<=1);
   assert.equal(c.month,landClimate({time:t+360,lat,lon:179.99}).month)
  }
 }
 assert.equal(landClimate({lat:43,time:30}).season,2);
 assert.equal(landClimate({lat:-43,time:30}).season,0);
 assert.equal(landClimate({lat:0,time:30}).season,4)
});
test('leaf shedding follows cooling, weather and explicit override',()=>{
 const loc={lon:122,lat:31.4,age:15e6,time:30};
 const normal=landClimate(loc);
 assert.ok(normal.fall>landClimate({...loc,time:270}).fall);
 assert.ok(landClimate(loc,1,1).fall>normal.fall);
 assert.equal(landClimate({...loc,leafMode:'off'},1,1).fall,0);
 assert.ok(landClimate({...loc,time:300,leafMode:'gust'}).fall>=.73)
});
