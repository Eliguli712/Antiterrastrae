const earthRadiusMetres = 6371008.8;
export const relativeReliefScale = exaggeration => exaggeration / earthRadiusMetres;

function hash(x,y,z){
 const value=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453123;
 return value-Math.floor(value);
}

function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 const smooth=t=>t*t*(3-2*t);
 const a=smooth(x-i),b=smooth(y-j),c=smooth(z-k);
 const lerp=(u,v,t)=>u+(v-u)*t;
 const plane=l=>lerp(lerp(hash(i,j,l),hash(i+1,j,l),a),lerp(hash(i,j+1,l),hash(i+1,j+1,l),a),b);
 return lerp(plane(k),plane(k+1),c)-.5;
}

/** Appearance only. Sample in earth-fixed coordinates so panning never shifts the texture. */
export function reliefGrain({longitude,latitude},zoom,spacing){
 if(zoom<=5)return 0;
 const lon=longitude*Math.PI/180,lat=latitude*Math.PI/180;
 const lod=Math.max(0,Math.log2(zoom*spacing*.22));
 const frequency=1.8/(spacing*Math.PI/180)*2**Math.max(0,Math.floor(lod)-2);
 const x=Math.cos(lat)*Math.cos(lon)*frequency;
 const y=Math.cos(lat)*Math.sin(lon)*frequency;
 const z=Math.sin(lat)*frequency;
 let sum=0;
 for(let octave=0;octave<5;octave++){
  const scale=2**octave;
  sum+=noise(x*scale,y*scale,z*scale)*Math.min(1,Math.max(0,lod+1.0-octave))/scale;
 }
 return sum*Math.min(1,(zoom-5)/8)*2;
}

export const reliefDetailGLSL=`
float grainHash(vec3 p){
 return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453123);
}
float grainNoise(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(
  mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),
      mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),
      mix(grainHash(i+vec3(0,1,1)),grainHash(i+vec3(1,1,1)),f.x),f.y),f.z)-.5;
}
float reliefGrain(vec2 coord,float zoom,float spacing){
 if(zoom<=5.)return 0.;
 float lod=max(0.,log2(zoom*spacing*.22));
 float band=max(0.,floor(lod)-2.);
 vec2 r=radians(coord);
 vec3 base=vec3(cos(r.y)*cos(r.x),cos(r.y)*sin(r.x),sin(r.y))
              *1.8/radians(spacing);
 float sum=0.;
 for(int octave=0;octave<5;octave++){
  float o=float(octave),scale=exp2(o);
  float fine=grainNoise(base*exp2(band)*scale);
  float finer=grainNoise(base*exp2(band+1.)*scale);
  float texture=mix(fine,finer,smoothstep(.1,.9,fract(max(0.,lod-2.))));
  sum+=texture*clamp(lod+1.-o,0.,1.)/scale;
 }
 return sum*clamp((zoom-5.)/8.,0.,1.)*2.;
}
`;
