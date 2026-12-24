import {walker} from './seabed.mjs';
import {ecology} from './ecology-panel.mjs';
import {tr} from './atlas-ui.mjs';

import {mountFeeding} from './filter-rig.mjs';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {OutlineEffect} from 'three/addons/effects/OutlineEffect.js';
import {CSS2DRenderer, CSS2DObject} from 'three/addons/renderers/CSS2DRenderer.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

{
const $ = id => document.getElementById(id);
const view = $('view'), status = $('status'), hint = $('hint'), readout = $('readout'), plate = $('plate'), plateCap = $('plate-cap');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = Object.assign({mode:'real', swim:!reduce, fauna:true, dims:false, ortho:false, hq:true, labels:true, scale:true, view:'obl'}, {});
state.measure = false;

// model frame: s = mm behind the restored spine tip; world X = (S_C - s) / 1000, metres
const M = {LH:78.75, spPres:15.75, body:173.25, SC:86.625, halfW:17.07, floorY:-0.052};
const X = s => (M.SC - s) / 1000;
const V3 = (s, y, z) => new THREE.Vector3(X(s), y / 1000, z / 1000);

// ---------------------------------------------------------------- renderer, cameras
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
const PR = () => Math.min(devicePixelRatio, state.hq ? 1.75 : 1);
renderer.setPixelRatio(PR());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
view.appendChild(renderer.domElement);
let INJECT = true, shaderFailed = false;
renderer.debug.onShaderError = (gl, program, vs, fs) => {
  shaderFailed = true;
  console.error('shader failed', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
};
const labelR = new CSS2DRenderer();
labelR.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none';
view.appendChild(labelR.domElement);
const effect = new OutlineEffect(renderer, {defaultThickness:0.0042, defaultColor:[0.05,0.06,0.16], defaultAlpha:1});

const scene = new THREE.Scene();
const persp = new THREE.PerspectiveCamera(30, 1, 0.002, 6);
const ortho = new THREE.OrthographicCamera(-0.1, 0.1, 0.1, -0.1, 0.001, 10);
let camera = persp;
const controls = new OrbitControls(persp, renderer.domElement);
controls.enableDamping = true; controls.minDistance = 0.05; controls.maxDistance = 1.4;
controls.minZoom = 0.3; controls.maxZoom = 40;

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const hemi = new THREE.HemisphereLight(0xaee8ff, 0x0b1c26, 0.9);
const sun = new THREE.DirectionalLight(0xfff6e8, 2.0); sun.position.set(0.12, 0.5, -0.18);
const rim = new THREE.DirectionalLight(0x7fd4ff, 1.1); rim.position.set(-0.3, 0.12, 0.25);
const fill = new THREE.DirectionalLight(0x9fd8ff, 0.35); fill.position.set(0.1, -0.3, 0.2);
scene.add(hemi, sun, rim, fill);

// ---------------------------------------------------------------- shared shader code
const NW = 6;
const vecs = () => Array.from({length:NW}, () => new THREE.Vector3());
const U = {
  uLife:{value:0},
  uTime:{value:0}, uWO:{value:vecs()}, uWOv:{value:vecs()}, uWE:{value:vecs()},
  uWR:{value:new Array(NW).fill(0)}, uWA:{value:new Array(NW).fill(0)}, uWAm:{value:new Array(NW).fill(0)},
  uWW:{value:0.0022}, uTau:{value:0.03}, uWaveCol:{value:new THREE.Color(0x9fe8ff)}, uWaveGain:{value:1},
  uCaus:{value:0.5}, uSonar:{value:0}
};
const NOISE = `
float apbHash(vec3 p){ p = fract(p*0.3183099 + vec3(0.71,0.113,0.419)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float apbNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(apbHash(i), apbHash(i+vec3(1.0,0.0,0.0)), f.x), mix(apbHash(i+vec3(0.0,1.0,0.0)), apbHash(i+vec3(1.0,1.0,0.0)), f.x), f.y),
             mix(mix(apbHash(i+vec3(0.0,0.0,1.0)), apbHash(i+vec3(1.0,0.0,1.0)), f.x), mix(apbHash(i+vec3(0.0,1.0,1.0)), apbHash(i+vec3(1.0,1.0,1.0)), f.x), f.y), f.z); }
float apbFbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*apbNoise(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; } return s; }
float apbCell(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); float d = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = vec3(apbHash(i+g), apbHash(i+g+19.1), apbHash(i+g+47.3));
    vec3 r = g + o - f; d = min(d, dot(r, r)); }
  return sqrt(d); }
float apbCaustic(vec2 p, float t){ float a = apbNoise(vec3(p, t*0.35)); float b = apbNoise(vec3(p*1.7 + 3.1, t*0.5 + 7.0));
  float r1 = 1.0 - abs(a*2.0 - 1.0); float r2 = 1.0 - abs(b*2.0 - 1.0); return pow(r1*r2, 5.0); }
`;
const WAVE_PARS = `
uniform float uTime; uniform vec3 uWO[${NW}]; uniform vec3 uWOv[${NW}]; uniform vec3 uWE[${NW}];
uniform float uWR[${NW}]; uniform float uWA[${NW}]; uniform float uWAm[${NW}];
uniform float uWW; uniform float uTau; uniform vec3 uWaveCol; uniform float uWaveGain; uniform float uCaus; uniform float uSonar;
`;
const FRAG_PARS = WAVE_PARS + `
uniform float uLife; uniform float uBump; uniform float uDetail; uniform vec3 uBack; uniform vec3 uBelly; uniform float uCounter; uniform float uTrans; uniform float uTip; uniform float uAmp;
varying vec3 vRest; varying vec2 vUv2;
` + NOISE + `
float apbFw;
#define APB_FADE(f) (1.0 - smoothstep(0.3, 0.7, apbFw*(f)))
float apbHeight(vec3 p){
  float h = 0.0;
#if ORN == 1
  h = apbFbm(p*0.9) + (apbNoise(p*6.0) - 0.5)*0.6*APB_FADE(6.0) + apbCell(p*2.2)*0.5*APB_FADE(2.2);
#elif ORN == 2
  h = apbFbm(p*0.8) + 0.6*sin(p.x*5.5 + 2.0*apbNoise(p*0.6))*APB_FADE(0.9) + (apbNoise(p*5.0) - 0.5)*0.5*APB_FADE(5.0);
#elif ORN == 3
  h = 0.8*sin(p.x*4.2 + 3.0*apbNoise(p*0.35))*APB_FADE(0.7) + 0.5*apbFbm(p*1.5);
#elif ORN == 4
  h = 0.6*sin(p.x*30.0 + p.y*4.0)*APB_FADE(5.0) + 0.4*apbNoise(p*3.0);
#elif ORN == 5
  h = -apbCell(p*6.0)*APB_FADE(6.0);
#elif ORN == 6
  h = 0.6*apbFbm(p*1.6) + (apbNoise(p*7.0) - 0.5)*0.8*APB_FADE(7.0);
#elif ORN == 7
  h = apbFbm(p*1.2) + (apbNoise(p*5.0) - 0.5)*0.5*APB_FADE(5.0);
#elif ORN == 8
  h = -apbCell(p*0.9)*1.4 + 0.3*apbNoise(p*4.0);
#endif
  return h;
}
vec3 apbPerturb(vec3 sp, vec3 sn, vec2 dH, float fd){
  vec3 sx = dFdx(sp); vec3 sy = dFdy(sp);
  vec3 r1 = cross(sy, sn); vec3 r2 = cross(sn, sx);
  float det = dot(sx, r1)*fd;
  vec3 g = sign(det)*(dH.x*r1 + dH.y*r2);
  return normalize(abs(det)*sn - g);
}
`;
const FRAG_NORMAL = `
#ifndef APB_FLAT
{
  apbFw = length(fwidth(vRest));
  float apbH = apbHeight(vRest)*uAmp*0.001*uBump;
  normal = apbPerturb(-vViewPosition, normal, vec2(dFdx(apbH), dFdy(apbH)), faceDirection);
}
#endif
vec3 apbNW = inverseTransformDirection(normal, viewMatrix);
{
  float mo = apbFbm(vRest*0.22);
  float mo2 = apbNoise(vRest*1.3);
  vec3 c = diffuseColor.rgb*mix(1.0, 0.80 + 0.40*mo + 0.08*mo2, uDetail);
  float up = smoothstep(-0.35, 0.75, apbNW.y);
  vec3 tint = mix(uBelly, uBack, up)*(0.78 + 0.44*mo);
  c = mix(c, tint, uCounter);
  c = mix(c, uBack*0.55, uTip*smoothstep(52.0, 86.0, vRest.x));
  if (uLife > .5) {
    // Chromatophore fields are fixed to rest coordinates, including the swimming flaps.
    vec3 q=vec3(vRest.x,vRest.y,abs(vRest.z));
    float stipple=apbNoise(q*3.95);
    float band=sin(.62*q.x+.31*q.z+3.8*mo+.69*sin(.49*q.z));
    float blush=smoothstep(.59,.94,band)*smoothstep(.21,.72,mo2);
    float spot=smoothstep(.67,.84,mo2)*smoothstep(.26,.65,stipple);
    #if ORN == 1
      vec3 shell=mix(vec3(.008,.048,.082),vec3(.03,.285,.284),smoothstep(.19,.8,mo+.07*band));
      float border=smoothstep(.43,.80,sin(.37*q.x+.75*q.z+2.8*mo));
      shell=mix(shell,vec3(.22,.090,.044),blush*.87+.19*border);
      shell=mix(shell,vec3(.90,.45,.13),spot*.78+.42*smoothstep(13.,17.,q.z));
      c=mix(shell*.87,vec3(.24,.47,.4),.33*(1.-up));
    #elif ORN == 2 || ORN == 3
      c=mix(vec3(.013,.052,.075),vec3(.064,.33,.34),.23+.66*mo+.115*band);
      c=mix(c,vec3(.46,.147,.054),blush*.65);
      c=mix(c,vec3(.61,.57,.3),spot*.76+.32*smoothstep(10.,17.,q.z));
    #elif ORN == 4
      c=mix(vec3(.12,.29,.23),vec3(.64,.46,.20),.3+.2*band+.2*mo);
    #endif
  }
  diffuseColor.rgb = c;
}
`;
const FRAG_EMIT = `
{
  vec3 P = -vViewPosition;
  vec3 V = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
  float rimv = 1.0 - abs(dot(normal, V)); rimv *= rimv;
  float acc = 0.0; float glow = 0.0;
  for (int i = 0; i < ${NW}; i++) {
    float A = uWAm[i];
    if (A <= 0.0) continue;
    vec3 D = uWOv[i] - P; float d = max(length(D), 1e-5);
    float x = d - uWR[i];
    float band = exp(-x*x/(uWW*uWW));
    float inc = max(dot(normal, D/d), 0.0);
    acc += A*band*(0.2 + 0.55*inc + 1.5*rimv);
    if (x < 0.0) glow += A*exp(x/uTau)*(0.12*inc + 0.9*rimv);
  }
  float spk = smoothstep(0.7, 0.95, apbNoise(vRest*2.6 + vec3(floor(uTime*5.0)*7.1)));
  totalEmissiveRadiance += uWaveCol*uWaveGain*(acc*(1.0 + 2.0*spk*(1.0 - rimv)) + 0.55*glow);
  totalEmissiveRadiance += diffuseColor.rgb*uCaus*apbCaustic(vRest.xz*0.11, uTime)*max(apbNW.y, 0.0);
  totalEmissiveRadiance += diffuseColor.rgb*uTrans*pow(max(-apbNW.y, 0.0), 1.2);
}
`;
function enhance(mat, orn, o = {}) {
  if (!INJECT) return mat;
  const own = {uBump:{value:o.bump ?? 1}, uDetail:{value:o.detail ?? 1}, uBack:{value:new THREE.Color(o.back ?? 0x000000)},
    uBelly:{value:new THREE.Color(o.belly ?? 0xffffff)}, uCounter:{value:o.counter ?? 0}, uTrans:{value:o.trans ?? 0},
    uTip:{value:o.tip ?? 0}, uAmp:{value:o.amp ?? 0.03}};
  mat.defines = Object.assign({}, mat.defines, {ORN:orn}, o.flat ? {APB_FLAT:''} : {});
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nattribute vec2 aUv;\nvarying vec3 vRest;\nvarying vec2 vUv2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;\nvUv2 = aUv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_EMIT);
  };
  mat.customProgramCacheKey = () => 'apb3-' + orn + (o.flat ? 'f' : '') + mat.type;
  return mat;
}

// ---------------------------------------------------------------- background: water, light shafts, sonar wavefronts
const bgMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({uInvVP:{value:new THREE.Matrix4()}, uTop:{value:new THREE.Color()}, uMid:{value:new THREE.Color()},
    uBot:{value:new THREE.Color()}, uShaft:{value:new THREE.Color()}, uShafts:{value:0.3}}, U),
  vertexShader:`varying vec2 vNdc; void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 0.99999, 1.0); }`,
  fragmentShader: WAVE_PARS + `
uniform mat4 uInvVP; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; uniform vec3 uShaft; uniform float uShafts;
varying vec2 vNdc;
` + NOISE + `
void main(){
  vec4 a = uInvVP*vec4(vNdc, -1.0, 1.0); a /= a.w;
  vec4 b = uInvVP*vec4(vNdc, 1.0, 1.0); b /= b.w;
  vec3 ro = a.xyz; vec3 rd = normalize(b.xyz - a.xyz);
  float e = rd.y;
  vec3 col = mix(uMid, uTop, smoothstep(-0.05, 0.85, e));
  col = mix(col, uBot, smoothstep(0.0, -0.7, e));
  float ang = atan(rd.x, rd.z);
  float sh = apbNoise(vec3(ang*5.0, uTime*0.07, 0.0))*0.6 + apbNoise(vec3(ang*13.0, uTime*0.11, 4.0))*0.4;
  col += uShaft*pow(sh, 3.0)*smoothstep(-0.2, 0.7, e)*uShafts;
  float acc = 0.0; float dark = 0.0; float w = uWW*1.3;
  for (int i = 0; i < ${NW}; i++) {
    float A = uWA[i];
    if (A <= 0.0) continue;
    vec3 oc = uWO[i] - ro; float t = max(dot(oc, rd), 0.0);
    vec3 cp = ro + rd*t; float dc = length(uWO[i] - cp);
    float r = uWR[i]; float x = dc - r;
    float ring = exp(-x*x/(w*w));
    float rare = exp(-(x + 1.8*w)*(x + 1.8*w)/(w*w));
    float fillv = dc < r ? 0.35*w/sqrt(max(r*r - dc*dc, w*r)) : 0.0;
    float dirw = 1.0;
    if (dot(uWE[i], uWE[i]) > 0.5) { vec3 q = normalize(cp - uWO[i] + vec3(1e-6)); dirw = pow(max(dot(q, uWE[i]), 0.0), 2.0); }
    float spk = 0.75 + 0.5*apbNoise(normalize(cp - uWO[i] + vec3(1e-6))*40.0 + float(i));
    acc += A*dirw*(ring*spk + fillv);
    dark += A*dirw*rare;
  }
  col = col*(1.0 - 0.35*clamp(dark, 0.0, 1.0)) + uWaveCol*uWaveGain*acc;
  col += (apbHash(vec3(gl_FragCoord.xy, uTime)) - 0.5)/255.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  depthTest:false, depthWrite:false
});
bgMat.userData.outlineParameters = {visible:false};
const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
bg.frustumCulled = false; bg.renderOrder = -10;
scene.add(bg);

// ---------------------------------------------------------------- sea floor (mud, burrows, caustics, wave arcs)
const floorMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({uMud:{value:new THREE.Color(0x6f6a5a)}, uMud2:{value:new THREE.Color(0x45443a)}, uFog:{value:new THREE.Color()},
    uFogD:{value:1.4}, uLight:{value:0.6}, uShadow:{value:new THREE.Vector4(0, 0, 0.09, 0.45)}, uCenter:{value:new THREE.Vector2()}, uRad:{value:0.7}}, U),
  vertexShader:`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: WAVE_PARS + `
uniform vec3 uMud; uniform vec3 uMud2; uniform vec3 uFog; uniform float uFogD; uniform float uLight; uniform vec4 uShadow; uniform vec2 uCenter; uniform float uRad;
varying vec3 vW;
` + NOISE + `
void main(){
  vec2 p = vW.xz*1000.0;
  float n = apbFbm(vec3(p*0.06, 0.0));
  float n2 = apbNoise(vec3(p*0.7, 1.0));
  float bur = 1.0 - smoothstep(0.0, 0.035, abs(apbNoise(vec3(p*0.035, 3.0)) - 0.5));
  float rip = 0.5 + 0.5*sin(p.x*0.21 + 2.0*apbNoise(vec3(p*0.02, 5.0)));
  vec3 col = mix(uMud2, uMud, n)*(0.86 + 0.18*n2)*(1.0 - 0.22*bur)*(0.95 + 0.05*rip);
  col *= uLight + uCaus*apbCaustic(p*0.045, uTime);
  float sh = exp(-dot((vW.xz - uShadow.xy)/vec2(uShadow.z, uShadow.z*0.32), (vW.xz - uShadow.xy)/vec2(uShadow.z, uShadow.z*0.32)));
  col *= (1.0 - uShadow.w*sh)*(1.0 - uSonar);
  float acc = 0.0; float glow = 0.0;
  for (int i = 0; i < ${NW}; i++) {
    float A = uWA[i];
    if (A <= 0.0) continue;
    vec3 D = uWO[i] - vW; float d = max(length(D), 1e-4); float x = d - uWR[i];
    float band = exp(-x*x/(uWW*uWW));
    float inc = clamp(D.y/d, 0.0, 1.0);
    float spk = 0.35 + 0.9*apbNoise(vec3(p*1.6, float(i)*3.0));
    acc += A*band*spk*(0.25 + 0.75*inc);
    if (x < 0.0) glow += A*exp(x/uTau)*spk*0.5*inc;
  }
  col += uWaveCol*uWaveGain*(acc + 0.4*glow);
  float fd = distance(vW, cameraPosition);
  float f = 1.0 - exp(-uFogD*uFogD*fd*fd);
  float edge = smoothstep(uRad*0.55, uRad, length(vW.xz - uCenter));
  col = mix(col, uFog, max(f, edge));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
});
floorMat.userData.outlineParameters = {visible:false};
const floor = new THREE.Mesh(new THREE.CircleGeometry(0.72, 120).rotateX(-Math.PI / 2), floorMat);
floor.position.y = M.floorY;
scene.add(floor);

// ---------------------------------------------------------------- marine snow that flashes as wavefronts pass
const snow = (() => {
  const n = 3500, p = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[3*i] = (Math.random() - .5) * .8; p[3*i+1] = (Math.random() - .5) * .4; p[3*i+2] = (Math.random() - .5) * .55; seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({uSize:{value:1}, uBase:{value:0.5}, uCol:{value:new THREE.Color(0xd8f4ff)}}, U),
    vertexShader: WAVE_PARS + `
attribute float aSeed; uniform float uSize; uniform float uBase; varying float vA; varying float vFlash;
void main(){
  vec3 p = position;
  p.y = mod(p.y - uTime*0.0035 + 0.2, 0.4) - 0.2;
  p.x += 0.004*sin(uTime*0.3 + aSeed*6.2832);
  float fl = 0.0;
  for (int i = 0; i < ${NW}; i++) {
    float A = uWA[i];
    if (A <= 0.0) continue;
    float x = distance(p, uWO[i]) - uWR[i];
    fl += A*exp(-x*x/(uWW*uWW*2.0));
    if (x < 0.0) fl += 0.25*A*exp(x/0.02);
  }
  vFlash = fl;
  vec4 mv = viewMatrix*vec4(p, 1.0);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(uSize*(0.6 + 0.8*aSeed)*(1.0 + 1.5*min(fl, 2.0))/max(-mv.z, 0.02), 1.0, 28.0);
  vA = uBase*(0.4 + 0.6*aSeed);
}`,
    fragmentShader: WAVE_PARS + `
uniform vec3 uCol; varying float vA; varying float vFlash;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = dot(c, c)*4.0;
  float a = exp(-r*3.0)*(1.0 - smoothstep(0.8, 1.0, r));
  float al = a*clamp(vA + vFlash*0.8, 0.0, 1.0);
  gl_FragColor = vec4(uCol*vA + uWaveCol*vFlash*0.9, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return pts;
})();
scene.add(snow);

// ---------------------------------------------------------------- textures for the illustration style
function ctex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const lin = (g, x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
const bands = (n, a, b, tipWhite) => ctex(512, 16, (g, w, h) => {
  for (let i = 0; i < n; i++) { g.fillStyle = (i % 2) ? b : a; g.fillRect(i * w / n, 0, w / n + 1, h); }
  if (tipWhite) { g.fillStyle = b; g.fillRect(w * 0.9, 0, w * 0.1, h); }
});
const SEGB = [79.75,84.25,88.75,93.25,101.75,110.25,118.75,127.25,135.75,144.25,152.75,161.25];
const segU = k => (SEGB[k] - 40) / (164.75 - 40);
const T = {
  carToon: ctex(1024, 256, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, '#e4fcff'], [0.3, '#8fe6fb'], [0.55, '#34b4ef'], [1, '#1b7fd6']]); g.fillRect(0, 0, w, h);
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, 'rgba(22,38,100,.95)'], [0.22, 'rgba(22,38,100,0)'], [0.78, 'rgba(22,38,100,0)'], [1, 'rgba(22,38,100,.95)']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w * 0.52, h / 2); g.stroke();
    for (const [x0, amp] of [[0.62, 18], [0.74, 14]]) {
      const cx = x0 * w;
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 24, 0);
      for (let y = 0; y <= h; y += 4) g.lineTo(cx + amp * Math.sin(y / h * Math.PI * 3), y);
      g.lineTo(cx - 24, h); g.closePath(); g.globalAlpha = .9; g.fill(); g.globalAlpha = 1;
      for (let y = 10; y < h; y += 26) {
        const x = cx + amp * Math.sin(y / h * Math.PI * 3);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 6, y, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#1c4fae'; g.lineWidth = 3; g.beginPath(); g.arc(x + 6, y + 2, 6, Math.PI * 1.1, Math.PI * 2.2); g.stroke();
      }
    }
  }),
  carEvid: ctex(1024, 64, (g, w, h) => {
    g.fillStyle = '#e2b04a'; g.fillRect(0, 0, w, h);
    const x = M.spPres / M.LH * w;
    g.fillStyle = '#3b3220'; g.fillRect(0, 0, x, h);
    g.strokeStyle = '#e2b04a'; g.lineWidth = 5;
    for (let k = -h; k < x; k += 14) { g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); }
  }),
  spineToon: bands(8, '#151a33', '#f3f5fa', true),
  legToon: bands(22, '#f3f5fa', '#151a33'),
  bodyToon: ctex(1024, 16, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, '#e8eef7'], [0.28, '#c9d8ee'], [0.33, '#2f8fe0'], [1, '#2b6fd0']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#172a66'; for (let k = 0; k < SEGB.length; k++) g.fillRect(segU(k) * w - 4, 0, 8, h);
  }),
  pToon: ctex(256, 128, (g, w, h) => {
    g.fillStyle = '#eef2f8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a2554'; for (let k = 0; k < 5; k++) g.fillRect(0, h * (0.25 + k * 0.15), w, h * 0.06);
    g.fillRect(0, h * 0.92, w, h * 0.08);
  }),
  eyeToon: ctex(256, 128, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, 0, h, [[0, '#ff3d6e'], [0.5, '#d4124a'], [1, '#6a0624']]); g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w * 0.2, h * 0.17, 18, 10, 0, 0, 7); g.fill();
  }),
  flapToon: ctex(256, 256, (g, w, h) => {
    g.fillStyle = lin(g, 0, 0, w, 0, [[0, '#a8f5ff'], [0.4, '#3cbcf3'], [0.68, '#1f72d2'], [0.8, '#172a66'], [1, '#0f1b48']]); g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(220,250,255,.55)'; g.lineWidth = 2;
    for (let y = 18; y < h; y += 26) { g.beginPath(); g.moveTo(4, y); g.lineTo(w * 0.74, y + 6); g.stroke(); }
    g.fillStyle = '#0f1b48'; g.fillRect(0, h * 0.9, w, h * 0.1);
  })
};
const grad = new THREE.DataTexture(new Uint8Array([70,70,70,255, 150,150,150,255, 220,220,220,255, 255,255,255,255]), 4, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;

// ---------------------------------------------------------------- materials
let MAT = null;
function buildMaterials() {
  const S = THREE.DoubleSide;
  const P = o => new THREE.MeshPhysicalMaterial(o);
  const toon = (o, orn = 0) => enhance(new THREE.MeshToonMaterial(Object.assign({gradientMap:grad, side:S}, o)), orn, {flat:true, detail:0});
  const noLine = m => { m.userData.outlineParameters = {visible:false}; return m; };
  const std = (c, o = {}) => enhance(new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:.6, side:S}, o)), 0, {flat:true, detail:0});
  const scaleM = {scale_black:new THREE.MeshBasicMaterial({color:0x050505}), scale_white:new THREE.MeshBasicMaterial({color:0xf5f5f5}), scale_tick:new THREE.MeshBasicMaterial({color:0xf2f6f7})};
  MAT = {
    real: {
      carapace: enhance(P({color:0x8cc4d6, metalness:.35, roughness:.2, clearcoat:1, clearcoatRoughness:.07, iridescence:.55, iridescenceIOR:1.55, iridescenceThicknessRange:[160, 480], envMapIntensity:1.2}), 1, {amp:.035, back:0x173d55, belly:0xe3eef2, counter:.55, tip:1, detail:.8}),
      carapace_spine: enhance(P({color:0x7fb5c8, metalness:.3, roughness:.24, clearcoat:1, clearcoatRoughness:.1, iridescence:.35, side:S}), 1, {amp:.03, back:0x173d55, belly:0xdfeaf0, counter:.5}),
      carapace_p: enhance(P({color:0x9cc6d3, metalness:.2, roughness:.28, clearcoat:.8, iridescence:.3, side:S}), 1, {amp:.03, back:0x1f4a60, belly:0xe6f0f3, counter:.5}),
      body: enhance(P({color:0x3f8299, roughness:.42, sheen:.7, sheenRoughness:.4, sheenColor:0x9fdcef, clearcoat:.35, clearcoatRoughness:.35}), 2, {amp:.06, back:0x0f3346, belly:0xcfe2e8, counter:.6}),
      eye: enhance(P({color:0x07090b, roughness:.08, metalness:.1, clearcoat:1, clearcoatRoughness:.02, iridescence:.9, iridescenceIOR:1.8, iridescenceThicknessRange:[300, 700]}), 5, {amp:.03, detail:0}),
      oral: enhance(P({color:0xe8e1cf, roughness:.45, clearcoat:.5, side:S}), 6, {amp:.03}),
      oral_teeth: enhance(P({color:0xd8a55c, roughness:.35, clearcoat:.8}), 0, {detail:.3}),
      appendage: enhance(P({color:0xc9cfca, roughness:.36, clearcoat:.7, clearcoatRoughness:.2}), 6, {amp:.04, back:0x6d8088, belly:0xe9ece6, counter:.35}),
      endite: enhance(P({color:0xe2cfa6, roughness:.32, clearcoat:.8}), 6, {amp:.025}),
      flap: enhance(P({color:0x5aa6bf, roughness:.38, clearcoat:.45, sheen:.4, sheenColor:0xbff0ff, side:S}), 3, {amp:.03, back:0x174a60, belly:0xb9dde7, counter:.45, trans:.35}),
      dflap: enhance(P({color:0x6eb5c9, roughness:.38, clearcoat:.4, side:S}), 3, {amp:.025, back:0x1a4f66, belly:0xc4e3eb, counter:.4, trans:.3}),
      setal: enhance(P({color:0xc3e7f0, roughness:.45, sheen:.6, sheenColor:0xffffff, side:S}), 4, {amp:.02, trans:.45, detail:.4}),
      setal_base: enhance(P({color:0x4b8ca1, roughness:.45}), 2, {amp:.03}),
      tail: enhance(P({color:0x569fb8, roughness:.36, clearcoat:.5, side:S}), 3, {amp:.03, back:0x163f55, belly:0xbcdfe8, counter:.45, trans:.35}),
      ...scaleM
    },
    toon: {
      carapace: toon({map:T.carToon}), carapace_spine: toon({map:T.spineToon}), carapace_p: toon({map:T.pToon}),
      body: toon({map:T.bodyToon}), eye: toon({map:T.eyeToon, emissive:0x400010}),
      oral: toon({color:0xf1f3f7}), oral_teeth: toon({color:0xffd27a}), appendage: toon({map:T.legToon}), endite: toon({color:0xf3f5fa}),
      flap: noLine(toon({map:T.flapToon})), dflap: noLine(toon({color:0x2a7fd8})), setal: noLine(toon({color:0xc8f2ff})),
      setal_base: toon({color:0x1d4fa8}), tail: noLine(toon({map:T.flapToon})), ...scaleM
    },
    evid: {
      fossil: std(0xe2b04a, {roughness:.55}), carapace: enhance(new THREE.MeshStandardMaterial({map:T.carEvid, roughness:.55, side:S}), 0, {flat:true, detail:0}),
      inferred: std(0x5fb3b0), image: std(0xe07aa8), ...scaleM
    },
    sonar: enhance(new THREE.MeshStandardMaterial({color:0x000000, roughness:1, metalness:0, side:S}), 0, {flat:true, detail:0}),
    print: enhance(new THREE.MeshStandardMaterial({color:0xd9d2c3, roughness:.7, metalness:0}), 0, {flat:true, detail:0}),
    fauna: {
      real: {
        tri: enhance(P({color:0x6a5644, roughness:.45, clearcoat:.4, clearcoatRoughness:.3, side:S}), 7, {amp:.05, back:0x3a2c22, belly:0x9a8670, counter:.45}),
        agn: enhance(P({color:0x8a7258, roughness:.45, clearcoat:.4, side:S}), 7, {amp:.03}),
        spo: enhance(P({color:0xd9cfb4, roughness:.75, sheen:.5, sheenColor:0xffffff, side:S}), 7, {amp:.08}),
        spic: enhance(new THREE.MeshStandardMaterial({color:0xf1ead6, roughness:.35}), 0, {flat:true, detail:0}),
        theca: enhance(P({color:0xb59c7c, roughness:.5, clearcoat:.3, side:S}), 8, {amp:.25}),
        brach: enhance(P({color:0xc8b08f, roughness:.45, side:S}), 6, {amp:.04})
      },
      toon: {tri:toon({color:0x8a6a4e}), agn:toon({color:0xa88660}), spo:toon({color:0xf2e8cc}), spic:noLine(toon({color:0xffffff})), theca:toon({color:0xd2b48c}), brach:toon({color:0xe8d2ad})},
      evid: std(0x6d7c82)
    }
  };
}
buildMaterials();

const MODES = {
  real:  {top:0x2f8fb3, mid:0x0b3f58, bot:0x03131c, shaft:0x6fd0ff, shafts:.35, wave:0x9fe8ff, gain:.9, tau:.03, fogD:1.4, exp:1.05, bloom:[.45, .5, .85], caus:.55, light:.62, mud:[0x6f6a5a, 0x45443a], snow:.5, shadow:.45,
          cap:tr('生活复原，游泳；成体，全长约 173 mm（推算）'), hint:tr('白色细环是一次声呐脉冲的波阵，扫过时勾出动物和海底生物的轮廓；轻点画面可从该处发出一次。')},
  toon:  {top:0x8fa0ee, mid:0x4656b0, bot:0x2a3478, shaft:0xc7d2ff, shafts:.15, wave:0xffffff, gain:.5, tau:.03, fogD:0, exp:1, bloom:[0, 0, 1], caus:0, light:.85, mud:[0xc9b8e8, 0x9a8acb], snow:0, shadow:.3,
          cap:tr('插画复原；成体，全长约 173 mm（推算）'), hint:tr('蓝紫渐变、黑白相间的刺、红眼。')},
  sonar: {top:0x010a10, mid:0x01060a, bot:0x000204, shaft:0x000000, shafts:0, wave:0x5ff4ff, gain:2.6, tau:.09, fogD:.9, exp:1.1, bloom:[1.1, .6, .12], caus:0, light:0, mud:[0x000000, 0x000000], snow:.0, shadow:0,
          cap:tr('声呐成像；成体，全长约 173 mm（推算）'), hint:tr('只有被波阵扫到的地方才显形，边界最亮，扫过后余辉慢慢褪去。脉冲从镜头位置发出；轻点画面可换发射点。')},
  evid:  {top:0x2b3a42, mid:0x172227, bot:0x0d1418, shaft:0x000000, shafts:0, wave:0xffe2a0, gain:.35, tau:.03, fogD:0, exp:1, bloom:[.2, .4, .9], caus:0, light:.7, mud:[0x3a4246, 0x2c3236], snow:0, shadow:.3,
          cap:tr('依据分区；成体，全长约 173 mm（推算）'), hint:tr('金色＝标本实测（前刺复原段为斜线），青色＝推断，粉色＝按参考图。')},
  print: {top:0x4a5056, mid:0x2a2e32, bot:0x15181a, shaft:0x000000, shafts:0, wave:0xfff1d6, gain:.3, tau:.03, fogD:0, exp:1, bloom:[.15, .4, .9], caus:0, light:.7, mud:[0x555555, 0x444444], snow:0, shadow:0,
          cap:tr('打印实体，1:1；173.8 × 34.9 × 28.2 mm'), hint:tr('STL / 3MF 实体的简化预览（0.4 mm 体素），单一水密外壳。')}
};

// ---------------------------------------------------------------- post-processing
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .45, .5, .85);
const finish = new ShaderPass({
  uniforms:{tDiffuse:{value:null}, uTime:{value:0}, uVig:{value:.38}, uGrain:{value:.035}},
  vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; uniform float uGrain; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime)*43758.5453); }
void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5;
  c.rgb *= 1.0 - uVig*smoothstep(0.25, 0.85, length(d*vec2(1.25, 1.0)));
  c.rgb += (h(vUv*1000.0) - 0.5)*uGrain*c.rgb; gl_FragColor = c; }`
});
composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(finish); composer.addPass(new OutputPass());

// ---------------------------------------------------------------- labels and dimension lines
const label = (html, cls, pos) => { const d = document.createElement('div'); d.className = 'lbl ' + cls; d.innerHTML = html; const o = new CSS2DObject(d); o.position.copy(pos); return o; };
const evidG = new THREE.Group();
evidG.add(label(tr('标本实测：中央头甲'), 'f', V3(50, 9, 0)),
          label(tr('前刺复原段（保存长 ×2）'), 'f', V3(7, 6, 0)),
          label(tr('后侧延伸：大小按标本，后掠为复原姿态'), 'f', V3(78, 4, 20)),
          label(tr('颈区后缘：一对分开的尖刺'), 'f', V3(80, 6, -6)),
          label(tr('P 元素前端接点（推断）'), 'i', V3(34, -6, 6)),
          label(tr('赫德虾科推断'), 'i', V3(42, -28, 4)),
          label(tr('文献推断：背腹两组桨叶'), 'i', V3(112, -12, 20)),
          label(tr('按参考图：尾叶形状'), 'm', V3(170, 3, 9)));
const dimG = new THREE.Group();
const lineMat = new THREE.LineBasicMaterial({color:0xffd36a, depthTest:false, transparent:true});
const seg = (a, b, mat = lineMat) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), mat); l.renderOrder = 10; return l; };
const dim = (a, b, tick, text) => {
  const grp = new THREE.Group();
  grp.add(seg(a, b), seg(a.clone().add(tick), a.clone().sub(tick)), seg(b.clone().add(tick), b.clone().sub(tick)));
  grp.add(label(text, 'd', a.clone().add(b).multiplyScalar(.5).add(tick.clone().multiplyScalar(2.2))));
  return grp;
};
const ty = new THREE.Vector3(0, .0015, 0), tx = new THREE.Vector3(.0015, 0, 0);
dimG.add(dim(V3(0, 14, 0), V3(M.LH, 14, 0), ty, tr('头甲复原长 78.8 mm')),
         dim(V3(M.spPres, 9.5, 0), V3(M.LH, 9.5, 0), ty, tr('保存长 63 mm')),
         dim(V3(82, 4, -M.halfW), V3(82, 4, M.halfW), tx, tr('最大宽 34 mm')),
         dim(V3(0, -36, 0), V3(M.body, -36, 0), ty, tr('全长约 173 mm（推算）')));
const scaleG = new THREE.Group();
const sbTicks = [label('0', 'tk', V3(40, -33, 0)), label('5', 'tk', V3(45, -33, 0)), label('10 mm', 'tk', V3(50.9, -33, 0))];
scaleG.add(...sbTicks);

// ---------------------------------------------------------------- Wheeler Formation fauna, true scale
const fauna = new THREE.Group(); const faunaLabels = new THREE.Group();
fauna.add(faunaLabels);
const withRest = g => { const p = g.attributes.position.array, r = new Float32Array(p.length); for (let i = 0; i < p.length; i++) r[i] = p[i] * 1000; g.setAttribute('aRest', new THREE.BufferAttribute(r, 3)); return g; };
function shellGeom(L, nu, nv, outline, height, base) {
  const P = [], idx = [], ring = 2 * nv;
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1), w = outline(u), x = (0.5 - u) * L;
    for (let j = 0; j < nv; j++) { const v = -1 + 2 * j / (nv - 1); P.push(x, height(u, v), v * w); }
    for (let j = nv - 1; j >= 0; j--) { const v = -1 + 2 * j / (nv - 1); P.push(x, base(u, v), v * w); }
  }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < ring; j++) {
    const a = i * ring + j, b = i * ring + (j + 1) % ring, c = (i + 1) * ring + j, d = (i + 1) * ring + (j + 1) % ring;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.map(v => v * 0.001)), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return withRest(g);
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function elrathia(L) {   // smooth sub-ovate shield, 13 thoracic segments, small pygidium with 4 axial rings
  const cf = .36, pf = .13, W = .37 * L, H = .11 * L, th0 = cf, th1 = 1 - pf;
  const outline = u => u < cf ? W * Math.sqrt(Math.max(0, 1 - ((cf - u) / cf) ** 2))
    : u < th1 ? W * (1 - .2 * ((u - cf) / (th1 - cf)) ** 1.2) : W * .8 * Math.sqrt(Math.max(0, 1 - ((u - th1) / pf) ** 2));
  const height = (u, v) => {
    const av = Math.abs(v), env = Math.min(1, u / .06) * Math.min(1, (1 - u) / .05);
    let h = H * Math.max(0, 1 - v * v) ** .55 * env;
    const aw = u < cf ? .3 * sm(.08, .2, u) : (u < th1 ? .27 : .27 * (1 - .8 * (u - th1) / pf));
    if (aw > .01) { h += .05 * L * Math.exp(-((av / aw) ** 4)) * env; h -= .018 * L * Math.exp(-(((av - aw) / .05) ** 2)) * env; }
    if (u > th0 && u < th1) { const ph = (u - th0) / (th1 - th0) * 13, g = .5 + .5 * Math.cos(2 * Math.PI * ph); h -= .012 * L * g ** 10 * env; }
    if (u > th1) { const ph = (u - th1) / pf * 4, g = .5 + .5 * Math.cos(2 * Math.PI * ph); h -= .008 * L * g ** 10 * Math.exp(-((av / .35) ** 2)); }
    if (u < cf + .02) { const b = 1 - av; h += .012 * L * Math.exp(-((b / .05) ** 2)) - .01 * L * Math.exp(-(((b - .12) / .05) ** 2)); }
    return h + .15;
  };
  const base = (u, v) => .15 + .02 * L * (1 - v * v) * Math.min(1, u / .1) * Math.min(1, (1 - u) / .1);
  return shellGeom(L, 120, 40, outline, height, base);
}
function agnostid(L) {   // cephalon and pygidium of similar size, 2 thoracic segments
  const W = .36 * L, H = .14 * L;
  const outline = u => u < .44 ? W * Math.sqrt(Math.max(0, 1 - ((.22 - u) / .22) ** 2) * (u < .22 ? 1 : 1)) * (u > .22 ? 1 : 1)
    : u < .56 ? W * .86 : W * Math.sqrt(Math.max(0, 1 - ((u - .78) / .22) ** 2));
  const height = (u, v) => {
    const av = Math.abs(v);
    let h;
    if (u < .44) h = H * Math.max(0, 1 - ((u - .22) / .23) ** 2) ** .5;
    else if (u < .56) h = H * .65;
    else h = H * Math.max(0, 1 - ((u - .78) / .23) ** 2) ** .5;
    h *= Math.max(0, 1 - v * v) ** .5;
    h += .2 * H * Math.exp(-((av / .25) ** 4)) * (u < .44 ? sm(.05, .15, u) : 1) * (u > .56 ? sm(.98, .85, u) : 1);
    h -= .08 * H * Math.exp(-((((1 - av) - .14) / .05) ** 2));
    return h + .08;
  };
  return shellGeom(L, 70, 28, outline, height, () => .08);
}
const walkers=[];let ecologyUI;const faunaMeshes = [];
function addF(mesh, kind) { mesh.userData.fk = kind; faunaMeshes.push(mesh); return mesh; }
function placeOnFloor(obj, x, z, rot) { obj.position.set(x, M.floorY, z); obj.rotation.y = rot; fauna.add(obj); return obj; }
function buildFauna() {
  for (const [x, z, r, L] of [[.05, .038, .4, 37], [-.02, -.052, 2.1, 24], [-.072, .045, -.6, 31], [.115, -.03, 1.2, 18], [-.005, .085, 2.8, 39]])
    {const a=walker(addF(new THREE.Mesh(elrathia(L), null), 'tri'),L,x,z,r,walkers.length);walkers.push(a);placeOnFloor(a.axis,x,z,r);}
  for (const [x, z, r, L] of [[.03, -.035, .7, 7.5], [.085, .06, 2.0, 6.2], [-.045, -.02, 1.1, 5.4], [-.11, .02, 2.6, 8], [.14, .025, .3, 6.8], [-.03, .055, 1.9, 5.8], [.0, -.085, 2.4, 7.1]])
    placeOnFloor(addF(new THREE.Mesh(agnostid(L), null), 'agn'), x, z, r);
  const choia = (D, x, z) => {
    const R = D / 2, prof = [[.01, 3.4], [2, 3.3], [6, 2.8], [10, 1.8], [R - .5, .7], [R, .35], [R - .4, .1], [.01, .1]].map(([a, b]) => new THREE.Vector2(a / 1000, b / 1000));
    const g = new THREE.Group();
    g.add(addF(new THREE.Mesh(withRest(new THREE.LatheGeometry(prof, 64)), null), 'spo'));
    const cyl = withRest(new THREE.CylinderGeometry(.00005, .00018, 1, 5, 1).translate(0, .5, 0));
    const n = 64, sp = addF(new THREE.InstancedMesh(cyl, null, n), 'spic');
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + Math.random() * .05, len = (12 + Math.random() * 22) / 1000;
      p.set(Math.cos(a) * R / 1000, .45 / 1000, Math.sin(a) * R / 1000);
      d.set(Math.cos(a), -.06 - Math.random() * .05, Math.sin(a)).normalize();
      q.setFromUnitVectors(up, d); s.set(1, len, 1); m4.compose(p, q, s); sp.setMatrixAt(i, m4);
    }
    g.add(sp);
    return placeOnFloor(g, x, z, 0);
  };
  choia(28, -.105, -.03); choia(22, .088, .082);
  const gogia = (x, z, rot) => {
    const g = new THREE.Group();
    const prof = [[.01, 0], [2.4, 0], [2.6, .5], [1.7, 1.4], [1.45, 4], [2.2, 6], [3.8, 8], [4.6, 10.5], [4.4, 13.5], [3.4, 16.5], [1.8, 18.5], [.01, 19.2]].map(([a, b]) => new THREE.Vector2(a / 1000, b / 1000));
    g.add(addF(new THREE.Mesh(withRest(new THREE.LatheGeometry(prof, 48)), null), 'theca'));
    for (let k = 0; k < 5; k++) {
      const a0 = k / 5 * Math.PI * 2, base = new THREE.Vector3(Math.cos(a0) * 1.1, 18.6, Math.sin(a0) * 1.1);
      const dir = new THREE.Vector3(Math.cos(a0) * .5, .86, Math.sin(a0) * .5).normalize();
      const n1 = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), n2 = new THREE.Vector3().crossVectors(dir, n1);
      const pts = [];
      for (let i = 0; i <= 160; i++) {
        const t = i / 160, c = base.clone().addScaledVector(dir, t * 20).add(new THREE.Vector3(0, -6 * t * t, 0));
        const th = t * Math.PI * 2 * 7, rh = .9 * (1 - .3 * t);
        c.addScaledVector(n1, Math.cos(th) * rh).addScaledVector(n2, Math.sin(th) * rh);
        pts.push(c.multiplyScalar(.001));
      }
      g.add(addF(new THREE.Mesh(withRest(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, .00032, 6)), null), 'brach'));
    }
    return placeOnFloor(g, x, z, rot);
  };
  gogia(.032, -.078, .3); gogia(.047, -.09, 1.4); gogia(-.087, .119, 2.2);
  const FL = (html, x, y, z) => faunaLabels.add(label(html, 'z', new THREE.Vector3(x, M.floorY + y, z)));
  FL('<i>Elrathia kingii</i><span>'+tr('三叶虫；成体，39 mm')+'</span>', -.005, .014, .085);
  FL('<i>Itagnostus interstrictus</i><span>'+tr('球接子；8 mm')+'</span>', -.11, .008, .02);
  FL('<i>Choia</i><span>'+tr('海绵；体盘 28 mm')+'</span>', -.105, .014, -.03);
  FL('<i>Gogia spiralis</i><span>'+tr('始海百合；约 35 mm')+'</span>', .04, .042, -.085);
}
buildFauna();
scene.add(fauna);

// ---------------------------------------------------------------- model loading
let feeding=null;
let root = null, scaleNode = null, center = new THREE.Vector3(), radius = .1;
const flaps = [], tails = [], modelMeshes = [];
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function gunzipB64(key, src) {
  if (!window.APB?.[key]) await loadScript(src);
  const s = atob(window.APB[key]); delete window.APB[key];
  const bin = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) bin[i] = s.charCodeAt(i);
  return await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function prepare(gltfScene) {
  gltfScene.updateMatrixWorld(true);
  const inv = gltfScene.matrixWorld.clone().invert();
  const meshes = [];
  gltfScene.traverse(o => {
    const f = o.name.match(/^flap_([RL])(\d+)$/); if (f) flaps.push({o, side:f[1] === 'R' ? 1 : -1, i:+f[2] - 1});
    const t = o.name.match(/^tail_blade_([RL])(\d+)$/); if (t) tails.push({o, side:t[1] === 'R' ? 1 : -1, i:+t[2]});
    if (o.name === 'scale_bar_10mm') scaleNode = o;
    if (o.isMesh) meshes.push(o);
  });
  const v = new THREE.Vector3(), w = new THREE.Vector3(), loc = new THREE.Matrix4(), rest = new THREE.Matrix4();
  for (const o of meshes) {
    const g = o.geometry, pa = g.attributes.position, n = pa.count;
    const P = new Float32Array(n * 3), R = new Float32Array(n * 3);
    loc.compose(o.position, o.quaternion, o.scale);
    rest.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pa, i);
      w.copy(v).applyMatrix4(loc); P[3*i] = w.x; P[3*i+1] = w.y; P[3*i+2] = w.z;
      w.copy(v).applyMatrix4(rest); R[3*i] = w.x * 1000; R[3*i+1] = w.y * 1000; R[3*i+2] = w.z * 1000;
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(P, 3));
    ng.setAttribute('aRest', new THREE.BufferAttribute(R, 3));
    if (g.attributes.uv) { ng.setAttribute('uv', g.attributes.uv); ng.setAttribute('aUv', g.attributes.uv); }
    ng.setIndex(g.index); ng.computeVertexNormals(); ng.computeBoundingSphere();
    o.geometry = ng;
    o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
    o.userData.part = o.userData.part || 'body';
    if (!o.userData.part.startsWith('scale')) modelMeshes.push(o);
  }
}
function onModel(gltf) {
  root = gltf.scene;
  prepare(root);
  scene.add(root);
  const box = new THREE.Box3().setFromObject(root); box.getCenter(center); radius = box.getSize(new THREE.Vector3()).length() / 2;
  root.add(evidG, dimG, scaleG);
  if (scaleNode) {
    const b = new THREE.Box3().setFromObject(scaleNode), c = b.getCenter(new THREE.Vector3()), y = b.min.y - .0009;
    sbTicks[0].position.set(b.max.x, y, c.z); sbTicks[1].position.set(c.x, y, c.z); sbTicks[2].position.set(b.min.x - .0009, y, c.z);
  }
  feeding=mountFeeding({scene,root,view,state,applyMode,renderer,uniform:U.uLife,focus(v){
    clearMeasure();setView(v, reduce);
  }});
  ecologyUI=ecology(view,{
    density(x){state.density=x;snow.geometry.setDrawRange(0,Math.round(1400*x));},
    select(mode,bed){
      const v=bed?'elrathia':mode?'field':'obl';
      state.mode='real';state.measure=state.dims=false;
      if(bed)state.fauna=true;
      if(mode)feeding.enable();
      clearMeasure();setView(v,reduce);applyMode();
    }
  });
  status.remove();
  if(new URLSearchParams(location.search).get('view')==='feed')state.view='feed';
  applyMode(); setView(state.view, true);ecologyUI.initial();
  firstPing = 0.4; perfT = 0; perfN = 0;
}
const fail = e => { console.error(e); status.textContent = tr('模型载入失败，请刷新页面再试。'); };
(async () => {
  try { const buf = await gunzipB64('model', './model.data.js'); new GLTFLoader().parse(buf, './', onModel, fail); }
  catch (e) { fail(e); }
})();

let printMesh = null, printLoading = false;
async function loadPrint() {
  if (printMesh || printLoading) return; printLoading = true;
  const note = document.createElement('div'); note.style.cssText = 'position:absolute;left:0;right:0;top:46%;text-align:center;color:#e9e4d8;font-size:15px;pointer-events:none';
  note.textContent = tr('正在载入打印体……'); view.appendChild(note);
  try {
    const buf = await gunzipB64('print', './print.data.js');
    const f = new Float32Array(buf, 0, 6), cnt = new Uint32Array(buf, 24, 2), nv = cnt[0], nf = cnt[1];
    const q = new Uint16Array(buf, 32, nv * 3), idx = new Uint32Array(buf.slice(32 + nv * 6, 32 + nv * 6 + nf * 12));
    const pos = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) { const k = i % 3; pos[i] = f[k] + q[i] / 65535 * (f[k + 3] - f[k]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals(); withRest(g);
    printMesh = new THREE.Mesh(g, MAT.print); printMesh.visible = false; scene.add(printMesh);
    note.remove(); applyMode();
  } catch (e) { console.error(e); note.textContent = tr('打印体载入失败，请刷新再试。'); }
}

// ---------------------------------------------------------------- modes
function applyMode() {
  const m = state.mode, c = MODES[m];
  if (m === 'print') loadPrint();
  if (root) {
    root.visible = m !== 'print';
    root.traverse(o => {
      if (!o.isMesh) return;
      const p = o.userData.part, ev = o.userData.evidence;
      if (p.startsWith('scale')) { o.material = MAT.real[p]; o.visible = state.scale && (state.dims || m === 'evid'); return; }
      if (m === 'sonar') o.material = MAT.sonar;
      else if (m === 'evid') o.material = p === 'carapace' ? MAT.evid.carapace : MAT.evid[ev] || MAT.evid.inferred;
      else o.material = MAT[m === 'print' ? 'real' : m][p] || MAT[m === 'print' ? 'real' : m].body;
    });
  }
  if (printMesh) { printMesh.visible = m === 'print'; printMesh.material = MAT.print; }
  for (const o of faunaMeshes) o.material = m === 'sonar' ? MAT.sonar : m === 'evid' ? MAT.fauna.evid : MAT.fauna[m === 'toon' ? 'toon' : 'real'][o.userData.fk];
  fauna.visible = state.fauna && m !== 'print';
  floor.visible = m !== 'print';
  snow.visible = c.snow > 0 || m === 'sonar';
  snow.material.uniforms.uBase.value = c.snow;
  scene.environment = (m === 'real' || m === 'print') ? envTex : null;
  scene.fog = c.fogD > 0 ? new THREE.FogExp2(new THREE.Color(c.mid), c.fogD) : null;
  const lit = m === 'sonar' ? 0 : 1;
  hemi.intensity = (m === 'toon' ? 1.4 : .9) * lit; sun.intensity = (m === 'toon' ? 1.2 : 2.0) * lit;
  rim.intensity = (m === 'real' ? 1.1 : .3) * lit; fill.intensity = .35 * lit;
  renderer.toneMapping = m === 'toon' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = c.exp;
  const bu = bgMat.uniforms; bu.uTop.value.set(c.top); bu.uMid.value.set(c.mid); bu.uBot.value.set(c.bot); bu.uShaft.value.set(c.shaft); bu.uShafts.value = c.shafts;
  const fu = floorMat.uniforms; fu.uMud.value.set(c.mud[0]); fu.uMud2.value.set(c.mud[1]); fu.uFog.value.set(c.mid); fu.uFogD.value = c.fogD || .9; fu.uLight.value = c.light; fu.uShadow.value.w = c.shadow;
  U.uWaveCol.value.set(c.wave); U.uWaveGain.value = c.gain; U.uTau.value = c.tau; U.uCaus.value = c.caus; U.uSonar.value = m === 'sonar' ? 1 : 0;
  [bloom.strength, bloom.radius, bloom.threshold] = c.bloom;
  finish.uniforms.uVig.value = m === 'sonar' ? .5 : .38;
  evidG.visible = m === 'evid';
  dimG.visible = state.dims;
  scaleG.visible = state.scale && (state.dims || m === 'evid');
  faunaLabels.visible = state.labels;
  plate.style.display = state.labels ? '' : 'none'; plateCap.textContent = c.cap;
  sbKey = '';
  hint.textContent = state.measure ? tr('测量：在模型或海底生物上依次点两点，读数为三维直线距离（mm）。再点开始新的一次。') : c.hint;
  for (const id of ['real', 'toon', 'sonar', 'evid', 'print']) $('m-' + id).setAttribute('aria-pressed', m === id);
  for (const k of ['swim', 'fauna', 'dims', 'measure', 'ortho', 'hq', 'labels', 'scale']) $('t-' + k).setAttribute('aria-pressed', !!state[k]);
  if(state.view==='elrathia'&&(!state.fauna||m!=='real'||state.dims||state.measure))setView('obl',reduce);
  if(state.view==='field'&&(m!=='real'||state.dims||state.measure))setView('obl',reduce);
  const atBed=state.view==='elrathia';
  if(atBed){plate.querySelector('i').textContent='Elrathia kingii';plateCap.textContent=tr('三叶虫；成体，39 mm')}
  else plate.querySelector('i').textContent='Acanthopahvantia boardmani';
  feeding?.sync();
  if(state.view==='field'&&!feeding?.visible())setView('obl',reduce);
  if(state.view==='feed' && (m!=='real'||state.dims||state.measure))setView('obl',reduce);
  renderer.setPixelRatio(PR()); resize();
}

// ---------------------------------------------------------------- views, orthographic camera
const VIEWS = {
  field:[new THREE.Vector3(.02,-.12,-1),()=>.092],
  elrathia:[new THREE.Vector3(-.47,.49,.87),()=>.069],
  feed: [new THREE.Vector3(.40,-.52,-.84), () => .042],
  obl:  [new THREE.Vector3(.55, .42, -.72), s => Math.max(s.x * .95, s.y * 1.6)],
  side: [new THREE.Vector3(0, .0, -1), s => Math.max(s.x, s.y)],
  top:  [new THREE.Vector3(0, 1, -0.002), s => Math.max(s.x, s.z)],
  bot:  [new THREE.Vector3(0, -1, 0.002), s => Math.max(s.x, s.z)],
  front:[new THREE.Vector3(1, .0, 0), s => Math.max(s.z, s.y) * 1.6]
};
const tmpBox = new THREE.Box3(), size = new THREE.Vector3(), ctr = new THREE.Vector3();
let anim = null;
function setView(v, instant) {
  state.view = v;ecologyUI?.reset(v);feeding?.view(v);
  state.field=v==='field'?ecologyUI?.mode()||0:0;
  if(v==='elrathia'){plate.querySelector('i').textContent='Elrathia kingii';plateCap.textContent=tr('三叶虫；成体，39 mm')}
  else {plate.querySelector('i').textContent='Acanthopahvantia boardmani';plateCap.textContent=MODES[state.mode].cap}
  if (!root) return;
  tmpBox.setFromObject(root); tmpBox.getSize(size); tmpBox.getCenter(ctr);
  const [dir, span] = VIEWS[v];
  const aspect = view.clientWidth / Math.max(1, view.clientHeight), f = 2 * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
  const w = span(size);
  if(v==='feed'){ctr.set(.040,-.014,0);size.set(.025,.019,.015)}
  if(v==='field'){ctr.set(.032,-.012,0);size.set(.042,.027,.022)}
  if(v==='elrathia'){ctr.copy(walkers[4].axis.position);ctr.y+=.004;size.set(.043,.011,.03)}
  const dist = Math.max(w / aspect, w * (v==='feed'?.94:v==='field'?.64:v==='elrathia'?.75:.45)) / f * 1.12 + size.length() * .2;
  const pos = ctr.clone().add(dir.clone().normalize().multiplyScalar(dist));
  let zoom = camera.zoom;
  if (camera.isOrthographicCamera) zoom = (ortho.top - ortho.bottom) / Math.max(w / aspect * 1.12, w * (v==='feed'?1:v==='field'||v==='elrathia'?.8:.5));
  if (instant) { camera.position.copy(pos); controls.target.copy(ctr); camera.zoom = zoom; camera.updateProjectionMatrix(); }
  else anim = {from:camera.position.clone(), to:pos, tf:controls.target.clone(), tt:ctr.clone(), z0:camera.zoom, z1:zoom, t:0};
}
function setOrtho(on) {
  const D = camera.position.distanceTo(controls.target), dir = camera.position.clone().sub(controls.target).normalize();
  const tanH = Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
  if (on && !camera.isOrthographicCamera) {
    const halfH = D * tanH, a = view.clientWidth / Math.max(1, view.clientHeight);
    ortho.top = .1; ortho.bottom = -.1; ortho.left = -.1 * a; ortho.right = .1 * a; ortho.zoom = .1 / halfH;
    ortho.position.copy(controls.target).addScaledVector(dir, Math.max(D, .6)); ortho.quaternion.copy(persp.quaternion);
    ortho.updateProjectionMatrix(); camera = ortho;
  } else if (!on && camera.isOrthographicCamera) {
    const halfH = (ortho.top / ortho.zoom);
    persp.position.copy(controls.target).addScaledVector(dir, halfH / tanH); persp.quaternion.copy(ortho.quaternion);
    persp.updateProjectionMatrix(); camera = persp;
  }
  controls.object = camera; renderPass.camera = camera; controls.update();
}
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false); labelR.setSize(w, h); composer.setPixelRatio(PR()); composer.setSize(w, h);
  persp.aspect = w / h; persp.updateProjectionMatrix();
  const a = w / h; ortho.left = ortho.bottom * a; ortho.right = ortho.top * a; ortho.updateProjectionMatrix();
  snow.material.uniforms.uSize.value = 0.7 * PR() * (h / 700);
}
let lastW = 0;
new ResizeObserver(() => { resize(); const w = view.clientWidth; if (root && !anim && Math.abs(w - lastW) > 40) setView(state.view, true); lastW = w; }).observe(view);
resize();

// ---------------------------------------------------------------- sonar pulses (Antiterrastrae-style wavefronts)
const C_WAVE = .11, R_MAX = .75, PING_EVERY = 3.4;
const waves = [];
let pingT = 0, firstPing = -1;
const DEFAULT_SRC = new THREE.Vector3(.22, .04, -.13);
function emitPing(o, amp = 1) { waves.push({o:o.clone(), t:0, amp, dir:null, done:false}); while (waves.length > 2 * NW) waves.shift(); }
function waveSource() {
  if (state.mode === 'sonar') return camera.position.clone().add(new THREE.Vector3(0, -.01, 0).applyQuaternion(camera.quaternion)).lerp(controls.target, .15);
  return DEFAULT_SRC;
}
function updateWaves(dt) {
  if (firstPing >= 0) { firstPing -= dt; if (firstPing < 0) { firstPing = -1; emitPing(waveSource()); pingT = 0; } }
  if (!reduce && root) { pingT += dt; if (pingT > PING_EVERY) { pingT = 0; emitPing(waveSource()); } }
  for (const w of waves) {
    w.t += dt;
    if (!w.dir && !w.done && root && C_WAVE * w.t >= w.o.distanceTo(center) - .006) {
      w.done = true;
      waves.push({o:center.clone(), t:0, amp:.6 * w.amp, dir:w.o.clone().sub(center).normalize(), done:true});
    }
  }
  for (let i = waves.length - 1; i >= 0; i--) if (C_WAVE * waves[i].t > R_MAX) waves.splice(i, 1);
  const list = waves.slice(-NW);
  for (let i = 0; i < NW; i++) {
    const w = list[i];
    if (!w) { U.uWA.value[i] = 0; U.uWAm.value[i] = 0; continue; }
    const r = C_WAVE * w.t, fade = (1 - THREE.MathUtils.smoothstep(r, R_MAX * .6, R_MAX)) * (.35 + .65 / (1 + r / .12));
    U.uWO.value[i].copy(w.o); U.uWOv.value[i].copy(w.o).applyMatrix4(camera.matrixWorldInverse);
    U.uWR.value[i] = r; U.uWA.value[i] = w.amp * fade; U.uWAm.value[i] = w.dir ? 0 : w.amp * fade;
    if (w.dir) U.uWE.value[i].copy(w.dir); else U.uWE.value[i].set(0, 0, 0);
  }
}

// ---------------------------------------------------------------- tap: ping or measure
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const measureG = new THREE.Group(); scene.add(measureG);
const mPts = [];
const dotMat = new THREE.MeshBasicMaterial({color:0xffffff, depthTest:false}), mLineMat = new THREE.LineBasicMaterial({color:0xffffff, depthTest:false});
function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = [];
  if (root?.visible) targets.push(...modelMeshes.filter(m=>m.visible));
  if (printMesh?.visible) targets.push(printMesh);
  if (fauna.visible) targets.push(...faunaMeshes);
  return ray.intersectObjects(targets, false)[0];
}
function clearMeasure() { mPts.length = 0; measureG.clear(); readout.textContent = ''; }
function addMeasure(p) {
  if (mPts.length === 2) clearMeasure();
  mPts.push(p.clone());
  const d = new THREE.Mesh(new THREE.SphereGeometry(.0005, 12, 8), dotMat); d.position.copy(p); d.renderOrder = 20; measureG.add(d);
  if (mPts.length === 2) {
    const mm = mPts[0].distanceTo(mPts[1]) * 1000;
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(mPts), mLineMat); l.renderOrder = 20; measureG.add(l);
    measureG.add(label(mm.toFixed(2) + ' mm', 'ms', mPts[0].clone().add(mPts[1]).multiplyScalar(.5)));
    readout.textContent = `${tr('两点距离')} ${mm.toFixed(2)} mm`;
  } else readout.textContent = tr('已选第 1 点，再点第 2 点。');
}
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = {x:e.clientX, y:e.clientY, t:performance.now()}; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500) { down = null; return; }
  down = null;
  const h = pick(e);
  if (state.measure) { if (h) addMeasure(h.point); return; }
  if (h) emitPing(h.point.clone().addScaledVector(ray.ray.direction, -.004));
  else { const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new THREE.Vector3()), controls.target), p = new THREE.Vector3(); if (ray.ray.intersectPlane(pl, p)) emitPing(p); }
});

// ---------------------------------------------------------------- scale bar overlay (plate style)
// ten alternating black/white divisions with a thin frame, ticks below at 0, half and full length,
// labels 0 / half / full with the unit on the last label only
const sbEl = $('scalebar');
let sbKey = '';
const NICE = [1, 2, 5, 10, 20, 50, 100, 200, 500];
const num = v => String(Math.round(v * 100) / 100);
function updateScaleBar() {
  if (!state.scale) { if (sbKey !== 'off') { sbEl.style.display = 'none'; sbKey = 'off'; } return; }
  const hpx = view.clientHeight;
  const ppm = camera.isOrthographicCamera ? hpx * camera.zoom / (camera.top - camera.bottom) / 1000
    : hpx / (2 * camera.position.distanceTo(controls.target) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / 1000;
  const maxPx = view.clientWidth < 560 ? 130 : 180;
  let L = NICE[0]; for (const n of NICE) if (n * ppm <= maxPx) L = n;
  const w = Math.max(24, Math.round(L * ppm)), key = L + '|' + w + '|' + camera.type;
  if (key === sbKey) return; sbKey = key; sbEl.style.display = 'block';
  const lastNum = num(L), padL = 6, padR = 8 + lastNum.length * 3.2 + 20, bh = 5, x0 = padL;
  let svg = '';
  for (let i = 0; i < 10; i++) svg += `<rect x="${(x0 + i * w / 10).toFixed(2)}" y="1" width="${(w / 10).toFixed(2)}" height="${bh}" fill="${i % 2 ? '#ffffff' : '#111111'}"/>`;
  svg += `<rect x="${x0}" y="1" width="${w}" height="${bh}" fill="none" stroke="#f2f6f7" stroke-width="1"/>`;
  svg += [0, .5, 1].map(f => `<line x1="${(x0 + f * w).toFixed(2)}" y1="${1 + bh}" x2="${(x0 + f * w).toFixed(2)}" y2="${bh + 5}" stroke="#f2f6f7" stroke-width="1"/>`).join('');
  const ty = bh + 17;
  svg += `<text x="${x0}" y="${ty}" text-anchor="middle">0</text><text x="${(x0 + w / 2).toFixed(2)}" y="${ty}" text-anchor="middle">${num(L / 2)}</text>`;
  svg += `<text x="${(x0 + w).toFixed(2)}" y="${ty}" text-anchor="middle">${lastNum}</text><text x="${(x0 + w + lastNum.length * 3.2 + 3).toFixed(2)}" y="${ty}">mm</text>`;
  const W = Math.ceil(x0 + w + padR), note = camera.isOrthographicCamera ? tr('正交：全画面比例一致') : tr('透视：按旋转中心所在深度');
  sbEl.innerHTML = `<svg width="${W}" height="${ty + 3}" viewBox="0 0 ${W} ${ty + 3}">${svg}</svg><div class="note">${note}</div>`;
}

// ---------------------------------------------------------------- controls
const setMode = m => () => { state.mode = m; if (m === 'sonar') { waves.length = 0; firstPing = .15; } applyMode(); };
for (const m of ['real', 'toon', 'sonar', 'evid', 'print']) $('m-' + m).onclick = setMode(m);
$('t-swim').onclick = () => { state.swim = !state.swim; applyMode(); };
$('t-fauna').onclick = () => { state.fauna = !state.fauna; applyMode(); };
$('t-dims').onclick = () => { state.dims = !state.dims; applyMode(); };
$('t-measure').onclick = () => { state.measure = !state.measure; if (!state.measure) clearMeasure(); else { readout.textContent = tr('测量已开启：点第 1 点。'); } applyMode(); };
$('t-ortho').onclick = () => { state.ortho = !state.ortho; setOrtho(state.ortho); applyMode(); };
$('t-hq').onclick = () => { state.hq = !state.hq; applyMode(); };
$('t-labels').onclick = () => { state.labels = !state.labels; applyMode(); };
$('t-scale').onclick = () => { state.scale = !state.scale; applyMode(); };
document.querySelectorAll('.vw').forEach(b => b.onclick = () => setView(b.dataset.v, false));
if (state.ortho) setOrtho(true);
applyMode();

// ---------------------------------------------------------------- shader failure: fall back to plain materials
function fallback() {
  INJECT = false; buildMaterials();
  bg.visible = false; scene.background = new THREE.Color(MODES[state.mode].mid);
  floor.material = new THREE.MeshStandardMaterial({color:0x4b4a40, roughness:1});
  snow.visible = false;
  readout.textContent = tr('这台设备的着色器编译失败，已切换到简化材质。');
  applyMode();
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let tt = 0, perfT = -1, perfN = 0;
const invVP = new THREE.Matrix4(),tmpLabel=new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05);
  ecologyUI?.monitor(dt);
  if (shaderFailed && INJECT) { shaderFailed = false; fallback(); }
  const swimming = state.swim && !state.measure;
  if (swimming) tt += dt;
  U.uTime.value += dt; finish.uniforms.uTime.value = U.uTime.value % 100;
  if (anim) {
    anim.t = Math.min(1, anim.t + dt * 2.2); const e = 1 - Math.pow(1 - anim.t, 3);
    camera.position.lerpVectors(anim.from, anim.to, e); controls.target.lerpVectors(anim.tf, anim.tt, e);
    if (camera.isOrthographicCamera) { camera.zoom = anim.z0 + (anim.z1 - anim.z0) * e; camera.updateProjectionMatrix(); }
    if (anim.t >= 1) anim = null;
  }
  for (const {o, side, i} of flaps) o.rotation.x = side * ((i < 3 ? 0.12 : 0.3) * Math.sin(tt * 3.2 - i * 0.55) - 0.04);
  for (const {o, side, i} of tails) o.rotation.y = side * 0.08 * Math.sin(tt * 3.2 - 5.5 - i * 0.4);
  if (root) { root.position.y = 0.0025 * Math.sin(tt * 1.1); root.rotation.z = 0.025 * Math.sin(tt * 0.8); }
  if (printMesh && state.mode === 'print') printMesh.rotation.y = swimming ? tt * 0.25 : printMesh.rotation.y;
  if(state.fauna&&state.mode==='real'){
    const lead=walkers[4].axis, x=lead.position.x,z=lead.position.z;
    const step=state.measure||state.dims||!ecologyUI?.playing()?0:dt;
    for(const w of walkers)w.step(step,true);
    faunaLabels.children[0].position.set(lead.position.x,M.floorY+.014,lead.position.z);
    if(state.view==='elrathia'&&!anim){
      const dx=lead.position.x-x,dz=lead.position.z-z;
      camera.position.x+=dx;controls.target.x+=dx;
      camera.position.z+=dz;controls.target.z+=dz;
    }
  } else if(state.fauna&&state.mode!=='print'){for(const w of walkers)w.step(0,false)}
  feeding?.tick(dt);
  controls.update();
  camera.updateMatrixWorld();
  const below = camera.position.y < M.floorY + .004;
  floor.visible = state.mode !== 'print' && !below;
  fauna.visible = state.fauna && state.mode !== 'print' && !below;
  if (root) { floorMat.uniforms.uShadow.value.x = root.position.x + center.x; floorMat.uniforms.uShadow.value.y = center.z; }
  if(state.view==='feed'||state.view==='field')fauna.visible=false;
  if(root&&fauna.visible&&faunaLabels.visible){
    // Hide captions that would cover the foreground reconstruction.
    root.updateMatrixWorld();fauna.updateMatrixWorld();
    const w=view.clientWidth/2,h=view.clientHeight/2;
    const a=V3(11,2,0).applyMatrix4(root.matrixWorld).project(camera);
    const b=V3(164,-1,0).applyMatrix4(root.matrixWorld).project(camera);
    const dx=w*(b.x-a.x),dy=h*(b.y-a.y);
    const occupied=[];
    for(const caption of faunaLabels.children){
      const q=caption.getWorldPosition(tmpLabel).project(camera);
      const x=(q.x-a.x)*w,y=(q.y-a.y)*h;
      const t=THREE.MathUtils.clamp((x*dx+y*dy)/Math.max(1,dx*dx+dy*dy),0,1);
      const pad=Math.min(h*.21,22+Math.hypot(dx,dy)*.056);
      const px=q.x*w,py=q.y*h;
      caption.visible=Math.hypot(x-t*dx,y-t*dy)>pad&&w-Math.abs(px)>88&&h-Math.abs(py)>30
        &&!occupied.some(p=>Math.abs(p[0]-px)<160&&Math.abs(p[1]-py)<42);
      if(caption.visible)occupied.push([px,py]);
    }
  }
  updateWaves(dt);
  invVP.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  bgMat.uniforms.uInvVP.value.copy(invVP);
  updateScaleBar();
  if (state.mode === 'toon') effect.render(scene, camera);
  else if (state.hq) composer.render(dt);
  else renderer.render(scene, camera);
  labelR.render(scene, camera);
  if (perfT >= 0 && state.hq && state.mode !== 'toon') {
    perfT += dt; perfN++;
    if (perfT > 4) { if (perfN / perfT < 26) { state.hq = false; applyMode(); readout.textContent = tr('帧率偏低，已自动关闭高画质。'); } perfT = -1; }
  }
});
}
