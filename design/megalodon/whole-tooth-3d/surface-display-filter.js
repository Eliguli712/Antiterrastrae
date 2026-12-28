// Three decades occupy 254 intervals. A 19-bin gap is a 1.68× contrast.
// Filter isolated hot points and narrow cold streaks only in coherent fans.
// Occupied solver values and original vertex coordinates stay unchanged.
const FIRST_HOT_BIN = 192;
const LAST_COLD_BIN = 72;
const ISOLATION_GAP = 19;
const NEIGHBOUR_HEADROOM = 8;
const MIN_RING_VERTICES = 4;

function isCoherentFan(grid,indices,next,head,vertex) {
  const centre=3*vertex;
  let nx,ny,nz,normalLength2;
  for (let corner=head;corner>=0;corner=next[corner]) {
    const first=corner-corner%3;
    const i=3*indices[first+(corner+1)%3];
    const j=3*indices[first+(corner+2)%3];
    const ax=grid[i]-grid[centre],ay=grid[i+1]-grid[centre+1],az=grid[i+2]-grid[centre+2];
    const bx=grid[j]-grid[centre],by=grid[j+1]-grid[centre+1],bz=grid[j+2]-grid[centre+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
    const length2=x*x+y*y+z*z;
    if (!length2) return false;
    if (normalLength2===undefined) {
      nx=x;ny=y;nz=z;normalLength2=length2;
    } else {
      const dot=nx*x+ny*y+nz*z;
      if (dot<=0 || dot*dot<0.25*normalLength2*length2) return false;
    }
  }
  return true;
}

// Reuse scratch arrays across meshlets. Keep source positions and stress bins
// immutable. The already allocated blended channel is the only output.
export function createSurfaceDisplayFilter() {
  let heads=new Int32Array(0), next=new Int32Array(0), incidence=new Uint8Array(0);
  const ring=[];
  return ({grid,indices},{raw,blended})=>{
    if (heads.length<raw.length) {
      heads=new Int32Array(raw.length);
      incidence=new Uint8Array(raw.length);
    }
    if (next.length<indices.length) next=new Int32Array(indices.length);
    heads.fill(-1,0,raw.length);
    for (let corner=0;corner<indices.length;corner++) {
      const vertex=indices[corner];
      if (raw[vertex]<FIRST_HOT_BIN && raw[vertex]>LAST_COLD_BIN) continue;
      next[corner]=heads[vertex];
      heads[vertex]=corner;
    }
    let reduced=0;
    for (let vertex=0;vertex<raw.length;vertex++) {
      if (heads[vertex]<0) continue;
      let strongest=0;
      for (let corner=heads[vertex];corner>=0;corner=next[corner]) {
        const first=corner-corner%3;
        for (const step of [1,2]) {
          const neighbour=indices[first+(corner+step)%3];
          if (!incidence[neighbour]) ring.push(neighbour);
          incidence[neighbour]=Math.min(3,incidence[neighbour]+1);
          strongest=Math.max(strongest,raw[neighbour]);
        }
      }
      // Every spoke of a closed one-ring has two incident faces. Partial
      // meshlet rings, open boundaries, and nonmanifold edges stay unchanged.
      const closed=ring.length>=MIN_RING_VERTICES && ring.every(neighbour=>incidence[neighbour]===2);
      let support=0, supportFloor=255;
      if (closed && raw[vertex]<=LAST_COLD_BIN) for(const neighbour of ring) {
        if(raw[neighbour]-raw[vertex]<ISOLATION_GAP) continue;
        support++;
        supportFloor=Math.min(supportFloor,raw[neighbour]);
      }
      const hot=closed && raw[vertex]-strongest>=ISOLATION_GAP && blended[vertex]>strongest+NEIGHBOUR_HEADROOM;
      const cold=closed && support>=4 && support*3>=ring.length*2 && blended[vertex]<supportFloor-NEIGHBOUR_HEADROOM;
      for (const neighbour of ring) incidence[neighbour]=0;
      ring.length=0;
      if ((hot||cold)&&isCoherentFan(grid,indices,next,heads[vertex],vertex)) {
        blended[vertex]=hot?strongest+NEIGHBOUR_HEADROOM:supportFloor-NEIGHBOUR_HEADROOM;
        reduced++;
      }
    }
    return reduced;
  };
}
