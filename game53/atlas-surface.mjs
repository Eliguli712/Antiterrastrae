/*! MSNUP C-301, Natural History Museum of the University of Pisa.
 * Scan by Gaia Caneve & Marco Merella, edited by Marco Merella, published by SimoneFarina77.
 * Source https://commons.wikimedia.org/wiki/File:Orcinus_orca_3d_scan_Natural_History_Museum_University_of_Pisa_C_301.stl
 * LiveOrca's articulated display rig and PN templates by Eliguli Han.
 * Lossless predictive repack, spatial lookup and adaptive patches for Antiterrastrae.
 * Surface data and adaptations licensed CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
 * Method https://liveorca.com/orca/surface-detail.html and https://doi.org/10.1145/364338.364387
 */
const nv=1267281, nf=2486130, threshold=575740, cap=.00237;
const catalog={"files":{"p0":["p0-6a2f2a4f2cf3.bin",4859365,7603692,"6a2f2a4f2cf31ad5a7cc2682c19283dae530f77f0f618fd60b0bc5801314219e"],"p1":["p1-87e4681f9597.bin",4891811,7603680,"87e4681f959767f209bc5776944c54d1a206315b96c5a63ef911ce63ef800d79"],"n0":["n0-b9faca0a7cf8.bin",6418152,7603692,"b9faca0a7cf819be6da4a801ec034a2598c30dfb2b048eb88a4fbbff520d6d82"],"n1":["n1-e02995c6617d.bin",6417211,7603680,"e02995c6617d22118612d5abf277ac0b29976dc0cd0b73179a0e91c98d32ff14"],"f0":["f0-17fa48552e8c.bin",6340429,14916780,"17fa48552e8c90ff9fec60929a09655468bd7de6d2836731cc0853f90006b87c"],"f1":["f1-6f31e038412a.bin",6925648,14916780,"6f31e038412aec0f0a77837e9655dd0a6199c57970e9a8fbe1e7870886453ec9"],"joints":["joints-5c5c960d2c93.bin",557473,3871246,"5c5c960d2c93cc348c18ffa1f9383ff097fc7c29957e7369aab534c6db7e61f9"],"pn":["pn-2a659ce17e26.bin",2377460,9633754,"2a659ce17e2627e8b4c5e02b2cf662486bf1513f6a821056b32afae3fa6c4ac9"],"spatial":["spatial-66189eda4581.bin",2533271,10026940,"66189eda45810af4d79307e28e3649c990df632891d4f2c54b5ad5c4d423b42f"]},"bytes":41320820,"source":"138f0db5c4fed125e9526336a4a7085dfe9558cd0709a7dde42d8ff561b533da","template":"984afe31fb16de1acabf40472e42a3e20f9e0cb5563d52e8c06e621a68964f70","weights":"8c559e4baa9bf5d9f292430bfd2d99ba47b26b3fd15ba010d799837221d09b5a","stationX":[-3.39,-3.48,-2.92,-2.92,-3.02,-2.8164116828929067,-2.5605006954102922,-2.3490959666203057,-2.1154381084840055,-1.9819193324061197,-1.7148817802503478,-1.5591098748261474,-1.3365785813630042,-1.036161335187761,-0.8247566063977749,-0.635605006954103,-0.424200278164117,-0.20166898470097383,0.020862308762169546,0.18776077885952702,0.3657858136300416,0.5994436717663421,0.8499999999999974,1.0222531293463142,1.3004172461752432,1.4673157162726005,1.66759388038943,1.9123783031988868,2.1682892906815017,2.4130737134909594,2.591098748261474,2.8025034770514603,3.025034770514603,3.158553546592489,3.280945757997218,3.5034770514603615,3.7371349095966617,4.026425591098748,4.226703755215577,4.37134909596662,4.48,4.625,4.77,4.915]};
export const stationX=catalog.stationX;
export const atlasSpec=Object.freeze({
  vertices:nv,faces:nf,expanded:threshold*806+(nf-threshold)*804,
  extraPatchThreshold:threshold,maximumDisplacement:cap,
  sha256:catalog.source,coefficientSha256:catalog.weights,bytes:catalog.bytes
});

async function check(bytes,expected){
  if(!globalThis.crypto?.subtle)return true;
  const sum=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes));
  for(let i=0;i<32;i++)if(sum[i]!==parseInt(expected.slice(2*i,2*i+2),16))return false;
  return true;
}
const cacheName='Antiterrastrae.C301.9';
function connect(){
  return new Promise(resolve=>{
    try{
      const req=globalThis.indexedDB.open(cacheName,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('parts');
      req.onblocked=req.onerror=()=>resolve(null);
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();resolve(db)};
    }catch{resolve(null)}
  });
}
function cached(db,id,value){
  return new Promise(resolve=>{
    try{
      const tx=db.transaction('parts',value?'readwrite':'readonly');
      const store=tx.objectStore('parts');
      tx.onerror=tx.onabort=()=>resolve(null);
      if(value){store.put(value,id);tx.oncomplete=()=>resolve(true)}
      else {const req=store.get(id);req.onsuccess=()=>resolve(req.result)}
    }catch{resolve(null)}
  });
}
function inline(base64){
  if(!base64)throw Error('Missing embedded C-301 data');
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64);
  const s=atob(base64),b=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
  return b;
}
async function read(name,db,stats){
  const [path,packed,decoded,sha]=catalog.files[name];
  const valid=bytes=>bytes?.byteLength===packed&&check(bytes,sha);
  let bytes;
  if(globalThis.__atlas9Files){
    bytes=inline(globalThis.__atlas9Files[path]);
    if(!await valid(bytes))throw Error('Invalid embedded C-301 data '+path);
    stats.embedded++;
  }else{
    bytes=db&&await cached(db,sha);
    if(await valid(bytes))stats.cached++;
    else{
      const r=await fetch('/game53/atlas9/'+path);
      if(!r.ok)throw Error('C-301 data unavailable '+r.status);
      bytes=await r.arrayBuffer();
      if(!await valid(bytes))throw Error('C-301 pack verification failed '+path);
      stats.downloaded++;
      if(db)await cached(db,sha,bytes);
    }
  }
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw=await new Response(stream).arrayBuffer();
  if(raw.byteLength!==decoded)throw Error('Incomplete C-301 pack '+path);
  return raw;
}
// Four contiguous byte planes preserve every bit of the original float32s.
function unshuffle(raw,offset=0){
  const bytes=new Uint8Array(raw,offset),n=bytes.length/4,words=new Uint32Array(n);
  for(let i=0;i<n;i++)words[i]=bytes[i]|bytes[n+i]<<8|bytes[2*n+i]<<16|bytes[3*n+i]<<24;
  return words;
}
function unpack(raw,name,s){
  if(name==='joints'){
    new Uint8Array(s.positions.buffer,16+24*nv+12*nf,3*nv).set(new Uint8Array(raw,0,3*nv));
    const data=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,3*nv)));
    s.templates=data.templates.map(t=>({...t,barycentric:new Float32Array(t.barycentric),indices:new Uint16Array(t.indices)}));
  }else if(name==='pn'){
    const mask=new Uint8Array(raw,0,nf).slice(),residual=unshuffle(raw,nf);
    const rank=new Uint32Array(Math.ceil(nf/32));
    let at=0;
    for(let i=0;i<nf;i++){
      if(!(i&31))rank[i>>5]=at;
      at+=bits[mask[i]];
    }
    if(at!==residual.length)throw Error('Invalid PN correction table');
    s.pn={mask,residual,rank};
  }else if(name==='spatial'){
    const count=new Uint32Array(raw,0,1)[0];
    const cells=new Uint32Array(raw,4,count).slice(),starts=new Uint32Array(count+1);
    starts.set(new Uint32Array(raw,4+4*count,count));starts[count]=nf;
    const order=unshuffle(raw,4+8*count);
    for(let i=0;i<count;i++){
      const end=starts[i+1];
      for(let j=starts[i]+1;j<end;j++)order[j]+=order[j-1];
    }
    s.spatial={cells,starts,order};
  }else{
    const words=unshuffle(raw),n=words.length/3,part=+name[1];
    const start=part*Math.ceil((name[0]==='f'?nf:nv)/2)*3;
    if(name[0]==='p'){
      const dst=new Uint32Array(s.positions.buffer,16,nv*3);
      for(let j=0;j<3;j++){
        let prev=0;
        for(let i=0;i<n;i++)dst[start+i*3+j]=prev=prev+words[n*j+i]>>>0;
      }
    }else if(name[0]==='n'){
      new Uint32Array(s.normals.buffer,s.normals.byteOffset,s.normals.length).set(words,start);
    }else{
      const dst=s.indices;
      for(let i=0,j=start;i<n;i++,j+=3){
        const a=words[i],b=words[n+i],c=words[2*n+i];
        dst[j]=a;dst[j+1]=a+((b>>>1)^-(b&1));dst[j+2]=a+((c>>>1)^-(c&1));
      }
    }
  }
}
async function prepare(){
  const raw=new ArrayBuffer(16+27*nv+12*nf);
  new Uint8Array(raw,0,8).set([79,82,67,65,69,78,72,49]);
  new Uint32Array(raw,8,2).set([nv,nf]);
  const attrs=16+24*nv+12*nf;
  const s={
    positions:new Float32Array(raw,16,3*nv),normals:new Float32Array(raw,16+nv*12,3*nv),
    indices:new Uint32Array(raw,16+nv*24,3*nf),semantic:new Uint8Array(raw,attrs,nv),
    labels:new Uint8Array(raw,attrs+nv,nv),regions:new Uint8Array(raw,attrs+nv*2,nv),
    stationX,stats:{embedded:0,cached:0,downloaded:0},...atlasSpec
  };
  const db=globalThis.__atlas9Files?null:await connect();
  try{
    const todo=Object.keys(catalog.files);
    async function decode(){
      while(todo.length){
        const name=todo.shift();
        unpack(await read(name,db,s.stats),name,s);
      }
    }
    await Promise.all([decode(),decode(),decode()]);
    if(!await check(raw,catalog.source))throw Error('C-301 native mesh checksum mismatch');
    return s;
  }finally{db?.close()}
}
let ready;
/** Shared, read-only native arrays. Transform a separate copy for each pose.
 * labels are rigid joint IDs 0–43, semantic and regions are anatomical classifications.
 */
export async function loadSurface(){return ready??=prepare().catch(e=>{ready=null;throw e})}

const bits=Uint8Array.from({length:64},(_,i)=>i.toString(2).split('1').length-1);
const scratch=new Float32Array(1),word=new Uint32Array(scratch.buffer),fp=Math.fround;
function predict(p,n,a,b){
  const x=fp(fp(p[b]-p[a])*n[a]),y=fp(fp(p[b+1]-p[a+1])*n[a+1]),z=fp(fp(p[b+2]-p[a+2])*n[a+2]);
  return fp(fp(fp(x+y)+z)/3);
}
// Reconstruct the preprocessed binary32 point-normal coefficients from their
// predictor and sparse signed residual. The order is AB, BA, AC, CA, BC, CB.
export function patchWeights(s,face,out=new Float32Array(6)){
  const f=s.indices,p=s.positions,n=s.normals;
  const a=f[3*face]*3,b=f[3*face+1]*3,c=f[3*face+2]*3;
  out[0]=predict(p,n,a,b);out[1]=predict(p,n,b,a);
  out[2]=predict(p,n,a,c);out[3]=predict(p,n,c,a);
  out[4]=predict(p,n,b,c);out[5]=predict(p,n,c,b);
  const pn=s.pn,mask=pn.mask[face];
  if(mask){
    let at=pn.rank[face>>5];
    for(let i=face&~31;i<face;i++)at+=bits[pn.mask[i]];
    for(let k=0;k<6;k++)if(mask&(1<<k)){
      const z=pn.residual[at++];
      scratch[0]=out[k];word[0]+=((z>>>1)^-(z&1));out[k]=scratch[0];
    }
  }
  return out;
}

function nearby(s,focus,budget){
  const {cells,starts,order}=s.spatial;
  const [x,y,z]=focus,distances=new Float32Array(cells.length);
  const ids=new Uint32Array(cells.length);
  // Rank occupied cell boxes, then their true native face centroids.
  for(let i=0;i<cells.length;i++){
    const cell=cells[i];
    const dx=Math.max(0,Math.abs((cell>>>12)+.5-(x+6)*16)-.5);
    const dy=Math.max(0,Math.abs(((cell>>>6)&63)+.5-(y+2)*16)-.5);
    const dz=Math.max(0,Math.abs((cell&63)+.5-(z+2)*16)-.5);
    distances[i]=dx*dx+dy*dy+dz*dz;ids[i]=i;
  }
  ids.sort((a,b)=>distances[a]-distances[b]);
  const p=s.positions,f=s.indices,items=[],coeff=new Float32Array(6);
  const count=Math.min(16384,Math.max(2048,budget/48));
  let nearest=Infinity;
  for(let j=0;j<ids.length&&items.length<count;j++){
    const cell=ids[j];
    for(let k=starts[cell];k<starts[cell+1];k++){
      const face=order[k],a=3*f[3*face],b=3*f[3*face+1],c=3*f[3*face+2];
      const dx=(p[a]+p[b]+p[c])/3-x,dy=(p[a+1]+p[b+1]+p[c+1])/3-y,dz=(p[a+2]+p[b+2]+p[c+2])/3-z;
      const d=dx*dx+dy*dy+dz*dz;
      const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2];
      const r=p[c]-p[a],q=p[c+1]-p[a+1],h=p[c+2]-p[a+2];
      const area=Math.sqrt((v*h-w*q)**2+(w*r-u*h)**2+(u*q-v*r)**2);
      if(!(area>0))continue;
      const longest=Math.sqrt(Math.max(u*u+v*v+w*w,r*r+q*q+h*h,(u-r)**2+(v-q)**2+(w-h)**2));
      patchWeights(s,face,coeff);
      let bend=0;
      for(let l=0;l<6;l++)bend=Math.max(bend,Math.abs(coeff[l]));
      items.push({face,d,demand:.5*area*(1+Math.min(1,bend/cap)),bound:Math.min(cap,.12*area/longest)});
      nearest=Math.min(nearest,d);
    }
  }
  for(const item of items)item.d-=nearest;
  return items;
}

function expand(s,selected,vertices,triangles){
  const positions=new Float32Array(3*vertices),normals=new Float32Array(3*vertices);
  const indices=new Uint32Array(3*triangles),labels=new Uint8Array(vertices);
  const semantic=new Uint8Array(vertices),regions=new Uint8Array(vertices);
  const replacedFaces=new Uint32Array(selected.length),frequencies=new Uint8Array(selected.length);
  const f=s.indices,p=s.positions,n=s.normals;
  const e=new Float64Array(18),unit=new Float64Array(9),coeff=new Float32Array(6);
  const edgeOrigin=[0,1,0,2,1,2],sum=new Float64Array(3),offset=new Float64Array(3);
  let vertex=0,index=0,maxFrequency=1;
  for(let j=0;j<selected.length;j++){
    const {face,bound,template}=selected[j];
    const uvw=template.barycentric;
    const a=3*f[face*3],b=3*f[face*3+1],c=3*f[face*3+2];
    replacedFaces[j]=face;frequencies[j]=template.frequency;
    maxFrequency=Math.max(maxFrequency,template.frequency);
    patchWeights(s,face,coeff);
    for(let i=0;i<3;i++){
      const k=i===0?a:i===1?b:c,len=Math.hypot(n[k],n[k+1],n[k+2])||1;
      for(let l=0;l<3;l++)unit[3*i+l]=n[k+l]/len;
    }
    sum.fill(0);
    for(let i=0;i<6;i++)for(let l=0;l<3;l++){
      const d=-coeff[i]*unit[3*edgeOrigin[i]+l];
      e[3*i+l]=d;sum[l]+=d;
    }
    for(let i=0;i<template.indices.length;i++)indices[index++]=vertex+template.indices[i];
    for(let i=0;i<uvw.length;i+=3){
      const u=uvw[i],v=uvw[i+1],w=uvw[i+2];
      const b0=3*u*u*v,b1=3*u*v*v,b2=3*u*u*w,b3=3*u*w*w,b4=3*v*v*w,b5=3*v*w*w,b6=1.5*u*v*w;
      let len2=0,norm2=0;
      for(let l=0;l<3;l++){
        const d=b0*e[l]+b1*e[3+l]+b2*e[6+l]+b3*e[9+l]+b4*e[12+l]+b5*e[15+l]+b6*sum[l];
        const h=u*unit[l]+v*unit[3+l]+w*unit[6+l];
        offset[l]=d;len2+=d*d;norm2+=h*h;normals[3*vertex+l]=h;
      }
      const edge=Math.min(1,Math.max(0,Math.min(u,v,w)/.08));
      const strength=edge*edge*(3-2*edge)*Math.min(1,bound/Math.max(1e-20,Math.sqrt(len2)));
      const scale=1/(Math.sqrt(norm2)||1);
      for(let l=0;l<3;l++){
        positions[3*vertex+l]=u*p[a+l]+v*p[b+l]+w*p[c+l]+strength*offset[l];
        normals[3*vertex+l]*=scale;
      }
      const src=(u>=v&&u>=w?a:v>=w?b:c)/3;
      labels[vertex]=s.labels[src];semantic[vertex]=s.semantic[src];regions[vertex]=s.regions[src];
      vertex++;
    }
  }
  return {positions,normals,indices,labels,semantic,regions,replacedFaces,frequencies,maxFrequency,
          vertices,faces:triangles,submittedTriangles:nf-replacedFaces.length+triangles,expanded:atlasSpec.expanded};
}

/** Local close-up geometry in unposed scanner axes. Call when focus or zoom
 * changes. Reuse the resulting mesh as the rig moves. pixelsPerUnit is the
 * projected scale at focus. A focus nearer to a face prioritizes its detail.
 */
export function refineSurface(s,{focus=[-4.4,0,0],extraBudget=350000,pixelsPerUnit=8500,zoom=1}={}){
  const limit=Math.max(0,Math.floor(extraBudget));
  const candidates=limit>=4?nearby(s,focus,limit):[];
  const ppu=Math.max(0,pixelsPerUnit*zoom);
  for(const item of candidates){
    const falloff=1+item.d/(.032*.032);
    const demand=item.demand*ppu*ppu/falloff;
    item.score=demand/falloff;
    if(demand<1.2)continue;
    const level=Math.max(1,Math.min(5,Math.ceil(.5*Math.log2(demand/1.5))));
    item.template=s.templates[level===5&&item.face<threshold?6:level];
  }
  candidates.sort((a,b)=>b.score-a.score);
  const selected=[];
  let triangles=0,vertices=0;
  for(const item of candidates){
    const t=item.template;
    if(!t||triangles+t.triangles>limit)continue;
    selected.push(item);
    triangles+=t.triangles;vertices+=t.barycentric.length/3;
    if(limit-triangles<4||selected.length>=8192)break;
  }
  selected.sort((a,b)=>a.face-b.face);
  return expand(s,selected,vertices,triangles);
}

/** Omit replaced native faces in a separate index stream. Native face IDs
 * and all data returned by loadSurface() remain stable during zoom changes. */
export function suppressFaces(s,replacedFaces){
  const src=s.indices;
  if(!replacedFaces.length)return src;
  const dst=new Uint32Array(src.length-3*replacedFaces.length);
  let offset=0,start=0;
  for(const face of replacedFaces){
    const end=3*face;
    if(end<start||end>=src.length)throw Error('Invalid refined face selection');
    dst.set(src.subarray(start,end),offset);offset+=end-start;start=end+3;
  }
  dst.set(src.subarray(start),offset);
  return dst;
}
