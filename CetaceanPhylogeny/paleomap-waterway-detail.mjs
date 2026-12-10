import {projectPoint,wrapLongitude} from './paleomap-renderer.mjs';

const radians=Math.PI/180;

export const waterwayDetailSources = [
  ['Tarboton, Bras & Rodríguez-Iturbe (1988) · river-network self-similarity','https://doi.org/10.1029/WR024i008p01317'],
  ['Rinaldo et al. (2006) · drainage-network geometry','https://doi.org/10.1029/2005WR004108'],
];

function hash(text) {
  let result=2166136261;
  for(const code of text)result=Math.imul(result^code.charCodeAt(0),16777619);
  return result;
}

function noise(seed, index) {
  let bits=Math.imul(seed^index, 0x45d9f3b);
  bits=Math.imul(bits^(bits>>>16),0x45d9f3b);
  return (bits>>>0)/2147483648-1;
}

const smooth=t=>t*t*(3-2*t);
const delta=(a,b,cosine)=>[wrapLongitude(b[0]-a[0])*cosine,b[1]-a[1]];

function normalized([x,y],length) {
  const factor=length/(Math.hypot(x,y)||1);
  return [x*factor,y*factor];
}

function bridgePoint(a,b,previous,next,seed,kind) {
  const cosine=Math.max(.1,Math.cos((a[1]+b[1])*.5*radians));
  const d=delta(a,b,cosine);
  const length=Math.hypot(...d);
  if(!length)return () => a;
  const [startX,startY]=normalized(delta(previous,b,cosine),.7*length);
  const [endX,endY]=normalized(delta(a,next,cosine),.7*length);
  const normal=[-d[1]/length,d[0]/length];
  const maxOffset=Math.min(kind==='shore'?.3:.20,length*(kind==='shore'?.11:.17));
  return t=>{
    if(t===0)return a;
    if(t===1)return b;
    const before=t*(1-t)**2,after=-t*t*(1-t),between=smooth(t);
    // A finite self-affine bridge. Its envelope is zero with zero slope at
    // the control vertices, which keeps the supplied confluences fixed.
    let meander=0,amplitude=.33;
    for(let octave=0;octave<11;octave++){
      const x=t*2**(octave+1),cell=Math.floor(x),f=smooth(x-cell);
      const salt=seed^Math.imul(octave+1,0x9e3779b9);
      meander+=(noise(salt,cell)*(1-f)+noise(salt,cell+1)*f)*amplitude;
      amplitude*=.62;
    }
    const offset=maxOffset*meander*Math.sin(Math.PI*t)**2;
    return [
      wrapLongitude(a[0]+(between*d[0]+before*startX+after*endX+offset*normal[0])/cosine),
      a[1]+between*d[1]+before*startY+after*endY+offset*normal[1],
    ];
  };
}

export function waterwayDisplayLine(line,camera,{id,kind},closed=false) {
  if(line.length<2)return line;
  const unitsPerDegree=camera.projection==='flat' ? camera.flatWidth/180 : camera.radius*radians;
  const points=[line[0]];
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    const length=Math.hypot(wrapLongitude(b[0]-a[0]),b[1]-a[1]);
    const screenSpan=length*unitsPerDegree;
    if(screenSpan<3){points.push(b);continue;}
    const previous=line[i-2]??(closed?line.at(-2):a);
    const next=line[i+1]??(closed?line[1]:b);
    const point=bridgePoint(a,b,previous,next,hash(id+'|'+a.join(',')+'|'+b.join(',')),kind);
    function subdivide(left,right,end,depth) {
      const center=(left+right)/2;
      const span=screenSpan*(right-left);
      if(span<3||depth===16){points.push(end);return;}
      const middle=point(center);
      const screen=projectPoint(...middle,camera);
      // Far offscreen pieces can retain their chords. This also bounds work
      // when the camera covers a very small part of a continent.
      const pad=span*3+24;
      if(screen.x < -pad||screen.x > camera.width+pad||screen.y < -pad||screen.y > camera.height+pad){
        points.push(end);
        return;
      }
      subdivide(left,center,middle,depth+1);
      subdivide(center,right,end,depth+1);
    }
    subdivide(0,1,b,0);
  }
  return points;
}
