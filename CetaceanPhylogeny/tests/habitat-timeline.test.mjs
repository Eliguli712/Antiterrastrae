import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fossilMidpoint,habitatBrackets,habitatSites,marineHabitat,oceanGrid,previewOceanGrid} from '../habitat-globe.mjs';
import {occurrenceRows} from '../pbdb-occurrences.mjs';

test('map interpolation uses actual adjacent slices and accepts 55 Ma and the present',()=>{
 const ages=[0,5,10,15,20,25,30,35,40,45,50,55];
 assert.deepEqual(habitatBrackets(ages,0),[0,0]);
 assert.deepEqual(habitatBrackets(ages,2.58),[0,5]);
 assert.deepEqual(habitatBrackets(ages,55),[55,55]);
 assert.equal(habitatBrackets(ages,55.1),null);
 assert.equal(habitatBrackets(ages,-.1),null);
 const grid=JSON.parse(readFileSync(new URL('../data/habitat-grids.json',import.meta.url)));
 assert.equal(oceanGrid(grid,0).index,0);
 assert.equal(oceanGrid(grid,55).index,55);
});

test('linear relief crosses the zero-metre coastline before computing the water mask',()=>{
 const spec={width:2,height:2,longitudeStart:-180,longitudeStep:360,latitudeStart:90,latitudeStep:-180};
 const geometry={width:1,height:1,centers:[[1,0,0]],cellArea:1};
 const young=new Int16Array(4).fill(-300),old=new Int16Array(4).fill(100);
 const centre=previewOceanGrid(geometry,spec,young,old,0,5,2.5);
 assert.equal(centre.codes[0],1);
 assert.equal(marineHabitat(centre,[[0,0]],250).area,1);
 assert.equal(previewOceanGrid(geometry,spec,old,old,5,5,5).codes[0],0);
});

test('Aporotus fossil sites retain midpoint model coordinates and only appear within their age interval',()=>{
 const [aporotus]=occurrenceRows({records:[{
  occurrence_no:'478736',accepted_name:'Aporotus dicyrtus',min_ma:2.58,max_ma:11.63,
  lng:4.433333,lat:51.213333,paleolng:3.97,paleolat:51.33,paleomodel:'scotese',
  paleolng2:5.56,paleolat2:50.03,paleomodel2:'gplates',environment:'marine indet.',
 }]});
 assert.ok(Math.abs(fossilMidpoint([aporotus])-7.105)<1e-10);
 assert.deepEqual(habitatSites([aporotus],7.105,'paleo').marine,[[3.97,51.33]]);
 assert.deepEqual(habitatSites([aporotus],7.105,'modern').pairs,[[4.433333,51.213333]]);
 assert.deepEqual(habitatSites([aporotus],0,'modern').pairs,[]);
 assert.deepEqual(habitatSites([aporotus],55,'paleo').marine,[]);
 const [alternative]=occurrenceRows({records:[{occurrence_no:'2',paleolng2:5.56,paleolat2:50.03,paleomodel2:'gplates'}]});
 assert.deepEqual(alternative.paleo,[5.56,50.03]);
 assert.equal(alternative.model,'gplates');
});
