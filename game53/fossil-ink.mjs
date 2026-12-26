// Body coordinates keep markings stable while the spinal spline turns.
// Dark mantle, interference band and nacre are art direction, not fossil data.
export const pelagicInk=`
 float inkHash(vec2 a){
  vec3 b=fract(vec3(a.xyx)*vec3(.1031,.11369,.13787));
  b+=dot(b,b.yzx+19.19);
  return fract((b.x+b.y)*b.z);
 }
 float brush(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(inkHash(i),inkHash(i+vec2(1.,0.)),f.x),
             mix(inkHash(i+vec2(0.,1.)),inkHash(i+1.),f.x),f.y)-.5;
 }
 vec3 mantle(vec3 p,vec3 N,vec3 V,float lit,float edge,bool lavender){
  float x=p.x,y=p.y;
  vec2 uv=vec2(x,y+.17*abs(p.z));
  float fiber=.60*brush(uv*vec2(4.,11.))+.27*brush(uv*vec2(15.,35.))+.13*brush(uv*94.);
  float h=y+.106+.095*sin(1.33*x+.3)+fiber*.145;
  float pearl=pow(.5+.5*cos(dot(N,V)*4.+1.27*x+fiber*3.5),2.);
  vec3 belly=vec3(.86,.793,.787);
  vec3 crown=lavender?vec3(.244,.176,.331):vec3(.017,.034,.137);
  vec3 lilac=lavender?vec3(.57,.37,.684):vec3(.699,.367,.738);
  vec3 cobalt=lavender?vec3(.66,.555,.735):vec3(.117,.304,.861);
  vec3 c=mix(belly,mix(lilac,vec3(.973,.643,.83),pearl*.68),smoothstep(-.26,-.027,h));
  c=mix(c,cobalt,smoothstep(-.101,.12,h));
  c=mix(c,crown,smoothstep(.09,.49,h));
  float fin=smoothstep(.68,.86,abs(p.z))*(1.-smoothstep(-.37,.02,y));
  c=mix(c,mix(crown,vec3(.854,.47,.799),smoothstep(1.18,1.73,abs(p.z))*.72),fin);
  vec2 eyeSpot=vec2((x-(lavender?1.88:2.10))*.51,y+.025);
  float blaze=exp(-dot(eyeSpot,eyeSpot)*44.)*(.45+.55*smoothstep(-.18,.15,fiber));
  c+=blaze*(lavender?vec3(.47,.34,.38):vec3(.29,.76,.89));
  c=c*(.52+.51*lit+fiber*.18)+vec3(.14,.19,.35)*edge;
  vec3 l=normalize(vec3(-.41,.91,.46));
  float sheen=pow(max(0.,dot(normalize(l+V),N)),28.);
  c+=vec3(.57,.67,.98)*sheen*.66+vec3(.11,.07,.16)*pow(max(0.,N.y),4.);
  return c;
 }`;
