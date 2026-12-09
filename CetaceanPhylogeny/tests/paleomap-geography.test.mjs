import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinateText,mapGraticule,maximumMapZoom,moveMapView,readMapView,writeMapView} from '../paleomap-geography.mjs';
import {mapCamera} from '../paleomap-renderer.mjs';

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
