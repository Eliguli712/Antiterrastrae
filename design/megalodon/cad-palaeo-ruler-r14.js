import * as THREE from 'three';

// Original OpenCASCADE boundary tessellation, with true millimetre coordinates.
// This separate scene is rendered after the native tooth-count measurement.
export function cadRuler(data){
 if(data.units!=='mm'||data.measured_span_mm!==50)throw Error('Unexpected CAD ruler scale');
 const group=new THREE.Group();group.userData.measuredSpanMm=50;
 for(const part of data.parts){
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(part.positions,3));geometry.setIndex(part.indices);
  const material=new THREE.MeshBasicMaterial({color:part.colour,side:THREE.DoubleSide,toneMapped:false});
  const mesh=new THREE.Mesh(geometry,material);mesh.name=part.name;mesh.frustumCulled=false;group.add(mesh);
 }
 group.userData.triangles=data.parts.reduce((n,p)=>n+p.triangles,0);return group;
}

// The browser measures the intact display envelope in its orthographic
// image plane. Cuts, overlays and the current pan leave that datum intact.
export function prepareCadRulerSupport(record,geometry){
 if(record?.schema!=='native-tooth-scale-r28'||record.source_sha256!==geometry.source_sha256||
    record.faces!==geometry.triangles||!Array.isArray(record.support_points_canonical_mm))return null;
 const points=Float64Array.from(record.support_points_canonical_mm.flat());
 return points.length>9&&points.length%3===0&&points.every(Number.isFinite)?points:null;
}

export function projectCadTooth(camera,target,size,points){
 if(!points)return null;
 camera.updateMatrixWorld();
 const m=camera.matrixWorld.elements,factor=size/100;
 const targetRight=target.x*m[0]+target.y*m[1]+target.z*m[2];
 const targetUp=target.x*m[4]+target.y*m[5]+target.z*m[6];
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
 for(let i=0;i<points.length;i+=3){
  const x=points[i],y=points[i+1],z=points[i+2];
  const across=(x*m[0]+y*m[1]+z*m[2])*factor-targetRight;
  const height=(x*m[4]+y*m[5]+z*m[6])*factor-targetUp;
  left=Math.min(left,across);right=Math.max(right,across);
  bottom=Math.min(bottom,height);top=Math.max(top,height);
 }
 return {left,right,bottom,top};
}

export function placeCadRuler(scale,camera,target,bounds,size,offset){
 const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
 const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
 const rightOfTooth=bounds?bounds.right+9:size*.36+7;
 const zero=bounds?bounds.bottom:-size/2;
 scale.position.copy(target).addScaledVector(right,rightOfTooth+offset.x).addScaledVector(up,zero+offset.z);
 scale.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2));
 scale.updateMatrixWorld(true);
}

export function fitCadProjection(bounds,aspect){
 if(!bounds)return 0;
 const across=Math.max(-bounds.left,bounds.right+14);
 const height=Math.max(-bounds.bottom+4,bounds.top,bounds.bottom+54);
 return 2*Math.max((across+3)/aspect,height+3);
}

// Static source images were rasterized at 26 px / canonical 100-mm-display mm.
// A 50-mm case has 52 source pixels per physical mm; the 100-mm case has 26.
// Use the same measured scale for the original CAD-face image, including its
// 0.1-mm orthographic margin, rather than fitting a decorative image by eye.
export function layoutCadScale(stage,tooth,scale,size){
 if(!tooth.naturalWidth||!scale.naturalWidth)return;
 const W=stage.clientWidth,H=stage.clientHeight,ppm=2600/size;
 const tw=tooth.naturalWidth/ppm,th=tooth.naturalHeight/ppm,base=-th/2;
 const lo=Math.min(-th/2,base-4.1),hi=Math.max(th/2,base+54.1),width=tw+4+10.2;
 const px=Math.min((W-40)/width,(H-72)/(hi-lo)),left=(W-width*px)/2,top=(H-(hi-lo)*px)/2;
 Object.assign(tooth.style,{left:left+'px',top:(top+(hi-th/2)*px)+'px',width:(tw*px)+'px',height:(th*px)+'px'});
 Object.assign(scale.style,{left:(left+(tw+4)*px)+'px',top:(top+(hi-(base+54.1))*px)+'px',width:(10.2*px)+'px',height:(58.2*px)+'px'});
}
