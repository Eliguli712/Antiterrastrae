import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cell,createLoom,eisenstein,life,sites} from '../game53/recurrence.mjs';
import {hexDirections} from '../game53/ink-field.mjs';

test('the six controls follow the dial and do not wrap the Life board',()=>{
 const m=createLoom();
 m.shift(0,0,11,1);
 m.paint(cell(0,0),2);
 for(const [j,[a,b]] of hexDirections.entries()){
  const theta=j*Math.PI/3;
  assert(Math.abs(a-b/2-Math.cos(theta))<1e-8);
  assert(Math.abs(b*Math.sqrt(.75)-Math.sin(theta))<1e-8);
  const d=10n**24n;
  m.shift(BigInt(a)*d,BigInt(b)*d,5);
  m.scatter(j);
  for(let k=0;k<12;k++)m.tick();
  m.shift(-BigInt(a)*d,-BigInt(b)*d,11);
  assert.equal(m.board[cell(0,0)],2);
 }
 m.board.fill(0);
 for(let k=-1;k<=1;k++)m.board[cell(-11,k)]=1;
 life(m.board,m.next);
 assert.equal(m.next[cell(11,0)],0);
});

test('inert rational primes and off-axis prime norms',()=>{
 for(const p of [2,5,11])assert(eisenstein(p,p));
 for(const p of [0,1,3,7,9])assert(!eisenstein(p,0));
 assert(eisenstein(1,-1));
 assert(eisenstein(3,1));
 assert(!eisenstein(4,2));
});

for(let r=5;r<=11;r++)test('prime anchors and scatter at radius '+r,()=>{
 const m=createLoom();
 m.shift(0,0,r,1);
 const primes=sites.filter(p=>p.p&&m.active[p.i]);
 assert.equal(m.active.reduce((a,b)=>a+b),1+3*r*(r+1));
 assert.equal(new Set(m.corners.map(p=>p.i)).size,6);
 for(let j=0;j<6;j++){
  const p=m.corners[j],angle=-Math.PI*j/3;
  const distance=q=>Math.hypot(q.x-r*Math.cos(angle),q.y-r*Math.sin(angle));
  assert(m.active[p.i]&&eisenstein(p.a,p.b));
  assert(Math.abs(distance(p)-Math.min(...primes.map(distance)))<1e-8);
  m.paint(p.i,0);
  const before=m.board.slice();
  m.toggleCorner(j);
  assert.equal(m.board[p.i],p.voice);
  m.toggleCorner(j);
  m.assign(j,(j+1)%6);
  assert.equal(new Set(m.corners.map(p=>p.id)).size,6);
  assert.deepEqual(m.board,before);
 }
 const allowed=new Set(primes.map(p=>p.i));
 m.feed=false;
 for(let seed=0;seed<128;seed++){
  const before=m.board.slice();
  m.scatter(seed);
  const after=m.board.slice();
  assert(!after.some((v,i)=>!allowed.has(i)&&v!==before[i]));
  assert.equal(m.corners.filter(p=>after[p.i]).length,3);
  assert(m.a*m.b>0);
  m.scatter(seed);
  assert.deepEqual(m.board,after);
  const next=after.slice();
  life(after,next,m.active);
  m.tick();
  assert.deepEqual(m.board,next);
 }
});
