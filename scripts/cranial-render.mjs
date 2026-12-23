// three@0.170.0 • esbuild scripts/cranial-render.mjs --bundle --format=esm --target=es2020 --minify --outfile=orca/print/cranial-3d.mjs
import {Scene,PerspectiveCamera,WebGLRenderer,HemisphereLight,DirectionalLight,MeshStandardMaterial,Mesh,Vector3,SRGBColorSpace,ACESFilmicToneMapping,BufferGeometry,BufferAttribute} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
export function start(frame){
 const renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 const el=renderer.domElement;el.tabIndex=0;el.setAttribute('aria-label','C-301 · 3D');frame.prepend(el);
 renderer.outputColorSpace=SRGBColorSpace;renderer.toneMapping=ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
 const scene=new Scene(),camera=new PerspectiveCamera(30,1,.1,5000);
 const m=new MeshStandardMaterial({color:0xf0d9b2,roughness:.73,metalness:.025});
 const mesh=new Mesh(new BufferGeometry(),m);scene.add(mesh);
 scene.add(new HemisphereLight(0xfff3dc,0x9ebecf,1.24));
 for(const [color,I,x,y,z] of [[0xffedcb,2.03,-2,4,3],[0x93dfff,2.3,1,2,-2],[0xffcd96,.36,-1,-1,2]]){
   const l=new DirectionalLight(color,I);l.position.set(x,y,z);scene.add(l)
 }
 const orbit=new OrbitControls(camera,el);orbit.zoomToCursor=true;orbit.screenSpacePanning=true;
 let size=null,home='side',part='',last='';
 function draw(){renderer.render(scene,camera)}
 orbit.addEventListener('change',draw);
 function aim(q){
   if(!size)return;
   if(q==='in'||q==='out'){camera.position.sub(orbit.target).multiplyScalar(q==='in'?.78:1.28).add(orbit.target);orbit.update();draw();return}
   if(q==='reset')q=home;
   const dir={side:[0,0,1],front:[-1,0,0],dorsal:[0,1,.001],quarter:[-.65,.39,1]}[q];
   last=q;orbit.target.set(0,0,0);
   const d=new Vector3(...dir).normalize(),right=new Vector3().crossVectors(camera.up,d).normalize(),up=new Vector3().crossVectors(d,right);
   const len=n=>[n.x,n.y,n.z].reduce((a,v,i)=>a+Math.abs(v)*size.getComponent(i),0);
   const span=Math.max(len(right)/camera.aspect,len(up)),dist=span*(part==='skull' && q==='quarter' ? .448 : .56)/Math.tan(Math.PI/12)+len(d)*.42;
   camera.position.copy(d).multiplyScalar(dist);orbit.minDistance=.6;orbit.maxDistance=dist*4;camera.near=.14;camera.far=dist*7+1500;
   camera.updateProjectionMatrix();orbit.update();draw()
 }
 function resize(){
   const w=Math.max(1,frame.clientWidth),h=Math.max(1,frame.clientHeight);
   renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.setSize(w,h,false);
   camera.aspect=w/h;camera.updateProjectionMatrix();if(size)aim(last||home)
 }
 const ro=new ResizeObserver(resize);ro.observe(frame);resize();
 function load(buf,k){
   // Parse verified little-endian binary STL. Keep seams and every original triangle.
   const view=new DataView(buf),n=view.getUint32(80,true),p=new Float32Array(n*9);
   for(let i=0,j=0;i<n;i++)for(let a=96+50*i;a<132+50*i;a+=4)p[j++]=view.getFloat32(a,true);
   const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(p,3));g.rotateX(-Math.PI/2);g.center();g.computeVertexNormals();g.computeBoundingBox();
   size=g.boundingBox.getSize(new Vector3());part=k;mesh.geometry.dispose();mesh.geometry=g;
   home=k==='skull'||k==='thorax'?'quarter':'side';aim(home)
 }
 return {load,aim,dispose(){ro.disconnect();orbit.dispose();mesh.geometry.dispose();m.dispose();renderer.dispose();el.remove()}}
}
