import assert from 'node:assert/strict';
import {test} from 'node:test';
import {shorelineContour} from '../paleomap-messinian.mjs';

function contour(rows,level){
 return shorelineContour({
  width:rows[0].length,height:rows.length,elevations:rows.flat(),at:(x,y)=>[x,y],
 },level).coordinates;
}

test('a candidate shoreline joins neighboring raster cells at interpolated depths',()=>{
 const [line,...others]=contour([[-20,20],[-30,10],[-25,25]],0);
 assert.equal(others.length,0);
 assert.deepEqual(line,[[.5,0],[.75,1],[.5,2]]);
});

test('an isolated high closes one shoreline with no grid perimeter edges',()=>{
 const [line,...others]=contour([[-1,-1,-1],[-1,1,-1],[-1,-1,-1]],0);
 assert.equal(others.length,0);
 assert.deepEqual(line.at(0),line.at(-1));
 assert.equal(line.length,5);
 assert.ok(line.every(([x,y])=>x>0&&x<2&&y>0&&y<2));
});

test('contours do not cross missing source cells',()=>{
 assert.deepEqual(contour([[-1,1],[NaN,1]],0),[]);
});
