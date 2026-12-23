// 15 Ma · PALEOMAP, Scotese & Wright (2018), CC BY 4.0. See ocean-data/source.json.
const width=3601,height=1801;
let dem, pending;
export const oceanReady=()=>!!dem;
export const wrapLon=x=>x-360*Math.floor((x+180)/360);
export function loadOcean(){
  if(dem)return Promise.resolve(dem);
  if(!pending)pending=(async()=>{
    const r=await fetch(new URL('./ocean-data/15ma.bin',import.meta.url));
    if(!r.ok)throw Error('15 Ma elevation grid · HTTP '+r.status);
    const raw=await r.arrayBuffer();
    if(globalThis.crypto?.subtle){
      const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
      if(h!=='fee839510b145e1b89345c0baef64aa3523ae03f2a3d545b0a0a584af952b32e')throw Error('15 Ma elevation grid · checksum');
    }
    const bytes=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(bytes.byteLength!==width*height*2)throw Error('15 Ma elevation grid · size');
    const a=new Int16Array(bytes);
    // Reconcile the duplicate antimeridian nodes for a continuous, periodic surface.
    for(let i=0;i<height;i++){const k=i*width;a[k]=a[k+3600]=Math.round((a[k]+a[k+3600])/2)}
    dem=a;
    return a;
  })().catch(e=>{pending=null;throw e});
  return pending;
}
export function elevation(lon,lat){
  if(!dem)throw Error('Call await loadOcean() before sampling terrain.');
  const x=Math.min(3600,(wrapLon(lon)+180)*10),y=Math.min(1800,Math.max(0,(90-lat)*10));
  const i=Math.min(3599,Math.floor(x)),j=Math.min(1799,Math.floor(y)),k=j*width+i,u=x-i,v=y-j;
  return (dem[k]*(1-u)+dem[k+1]*u)*(1-v)+(dem[k+width]*(1-u)+dem[k+width+1]*u)*v;
}
