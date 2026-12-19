// The local ray exhibit already stores the original V4 animation samples.
// The static preview omitted the glTF channels. Reattach them to identical
// node IDs, preserving the original timings and joint rotations.
// V4 source d8aab8e2ceeaeb6bc3d682ed0e4e64743e26c5b8226645eebd52d39fabfdaaa2
const tracks=[["jaw open-close (gape 0-75 deg)",[[1203,1204,304]]],["spine wave (24 joints, +-7 deg)",[[1205,1206,310],[1207,1208,314],[1209,1210,318],[1211,1212,322],[1213,1214,326],[1215,1216,330],[1217,1218,334],[1219,1220,338],[1221,1222,345],[1223,1224,349],[1225,1226,353],[1227,1228,357],[1229,1230,361],[1231,1232,365],[1233,1234,369],[1235,1236,376],[1237,1238,380],[1239,1240,384],[1241,1242,388],[1243,1244,392],[1245,1246,396],[1247,1248,400],[1249,1250,403],[1251,1252,407]]]];
const expected='1afdab788198184cd9e3b15163b3a87572e54c0f3dbfe811634637c7b74a0671';
export async function mobileAssembly(){
 const url=new URL('./ray-assembly.glb',import.meta.url);
 const request=await fetch(url);
 if(!request.ok) throw Error('Local V4 model HTTP '+request.status);
 const buf=await request.arrayBuffer();
 const h=new DataView(buf);
 if(buf.byteLength!==5319296||h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==buf.byteLength)
  throw Error('Unexpected local V4 header');
 if(crypto.subtle){
  const hash=await crypto.subtle.digest('SHA-256',buf);
  if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==expected)throw Error('Local V4 checksum');
 }
 const length=h.getUint32(12,true);
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,length)));
 if(json.meshes.length!==401||json.nodes.length!==439)throw Error('V4 assembly index');
 json.animations=tracks.map(([name,pairs])=>({
  name,
  samplers:pairs.map(([input,output])=>({input,output,interpolation:'LINEAR'})),
  channels:pairs.map(([, ,node],sampler)=>({sampler,target:{node,path:'rotation'}}))
 }));
 // Only replace the JSON chunk. The vertex, index and motion buffers are shared.
 const data=new TextEncoder().encode(JSON.stringify(json));
 const padded=Math.ceil(data.length/4)*4, prefix=new Uint8Array(20+padded);
 prefix.fill(32);prefix.set(new Uint8Array(buf,0,20));prefix.set(data,20);
 const header=new DataView(prefix.buffer);
 header.setUint32(8,buf.byteLength-length+padded,true);header.setUint32(12,padded,true);
 const binary=new Uint8Array(buf,20+length);
 return {blob:new Blob([prefix,binary],{type:'model/gltf-binary'}),parts:401,triangles:277232,source:'compact',prepared:false};
}
