import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinateText,mapGraticule,maximumMapZoom,moveMapView,readMapView,writeMapView} from '../paleomap-geography.mjs';
import {mapCamera} from '../paleomap-renderer.mjs';
import {pressureAtDepth,pressureRGB} from '../paleomap-pressure.mjs';
import {dryPixelCoverage} from '../paleomap-relief-detail.mjs';

test('shoreline antialiasing only shades a mixed wet/dry pixel footprint',()=>{
 assert.equal(dryPixelCoverage(0,12,0,15),1);
 assert.equal(dryPixelCoverage(-.01,12,-15,-.001),0);
 assert.equal(dryPixelCoverage(0,12,-12,12),.5);
 assert.equal(dryPixelCoverage(-6,12,-12,12),0);
 assert.equal(dryPixelCoverage(6,12,-12,12),1);
 assert.equal(dryPixelCoverage(1,.00001,-12,12),1);
});

test('seafloor gauge pressure scales with reconstructed depth and uses a single fixed palette',()=>{
 assert.equal(pressureAtDepth(0,45),0);
 assert.equal(pressureAtDepth(-200,45),0);
 const midlatitude=pressureAtDepth(1000,39.6);
 assert.ok(midlatitude>10&&midlatitude<10.1);
 assert.ok(Math.abs(pressureAtDepth(5000,39.6)-5*midlatitude)<1e-10);
 assert.ok(pressureAtDepth(1000,90)>pressureAtDepth(1000,0));
 assert.notDeepEqual(pressureRGB(20),pressureRGB(60));
 assert.deepEqual(pressureRGB(110),pressureRGB(130));
});

test('the georeferenced nested grids retain nonzero spacings and exact panning beyond floating-point resolution',()=>{
 const width=900,height=560,center={x:450,y:280};
 const start=new URLSearchParams({lon:'119.34',lat:'39.01',zoom:String(maximumMapZoom),detail:'320'});
 let view={...readMapView(start),projection:'globe'};
 const initial=coordinateText(view,view.zoom);
 for(const projection of ['globe','flat']){
  view.projection=projection;
  const grid=mapGraticule(mapCamera(width,height,view));
  assert.match(grid.lonLabel,/^\d+e−\d+$/);
  assert.ok(grid.x.pixels>0&&grid.y.pixels>0);
  view=Object.assign(view,moveMapView(view,width,height,center,{x:489,y:290},2));
 }
 assert.equal(view.detail.level,322);
 assert.notEqual(coordinateText(view,view.zoom).longitude,initial.longitude);
 assert.equal(view.longitude,119.34);
 const saved=new URLSearchParams();
 writeMapView(saved,view);
 assert.deepEqual(readMapView(saved).detail,view.detail);
});
