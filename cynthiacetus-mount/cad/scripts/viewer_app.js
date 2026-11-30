(function () {
'use strict';
const DATA = JSON.parse(document.getElementById('data').textContent);
const META = DATA.meta, LK = META.locks;
let LANG = 'zh';
try { const s = localStorage.getItem('cyn-lang'); if (s === 'en' || s === 'zh') LANG = s; } catch (e) {}

// ============================================================ small vector / matrix kit (Z-up, column-major)
const v3 = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function perspective(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), nf = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]); }
function lookAt(e, c, up) {
  const f = norm(sub(c, e)); const s = norm(cross(f, up)); const u = cross(s, f);
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]);
}
function mmul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

// ============================================================ text
const T = {
  zh: { mass: '质量', size: '外形尺寸', plates: '打印盘', bones: '骨件', parts: '打印连接件', hw: '金属件', file: '打印文件', none: '—',
        dlh: '直接打印的 STL', dlblock: '下载整块', dlparts: '单个零件', dlbusy: '准备中…', dlok: '已交给浏览器保存', dlfail: '下载失败：', dlna: '这个视图里不能保存文件。请到 GitHub 发布页下载同样的打印包。',
        dlnote: '已按打印方向摆在 256×256 mm 的 Bambu Lab 打印盘上（0.4 mm 喷嘴，坐标取 0.01 mm）。脊柱各段一个 STL，切片时不要拆分；腰尾段打印后沿脊柱推一下激活关节。', stl: 'STL', zip: 'zip',
        undo: '撤销', reset: '全部复位', draghint: '选中分块后，按住它拖动即可移开；“撤销”逐步复位。',
        play: '播放', replay: '重播', plate1: '256×256 mm 打印盘', nogl: '这台设备的浏览器没有开启 WebGL，三维视图无法显示；左侧的分块与锁件数据仍可查看。' },
  en: { mass: 'Mass', size: 'Extent', plates: 'Plates', bones: 'Bones', parts: 'Printed joints', hw: 'Metal parts', file: 'Print file', none: '—',
        dlh: 'Print-ready STL', dlblock: 'Download block', dlparts: 'Single parts', dlbusy: 'Preparing…', dlok: 'Handed to the browser', dlfail: 'Download failed: ', dlna: 'Files cannot be saved in this view. The same print set is on the GitHub release page.',
        dlnote: 'In print orientation on a 256×256 mm Bambu Lab bed (0.4 mm nozzle, 0.01 mm grid). Each spine segment is one STL, do not split it; push the lumbar and caudal segments together once after printing to set the joints.', stl: 'STL', zip: 'zip',
        undo: 'Undo', reset: 'Reset all', draghint: 'Select a block, then drag it in the view to pull it away; Undo puts it back step by step.',
        play: 'Play', replay: 'Replay', plate1: '256×256 mm bed', nogl: 'WebGL is not available in this browser, so the 3D view cannot be drawn. The block and lock data on the left still work.' }
};
const NOTE = /*NOTES*/;
const MODNAME = { A: ['A 头部', 'A head'], B: ['B 躯干', 'B trunk'], C: ['C 运动单元', 'C locomotor'] };
const BCOL = { A1: '#6e4fa3', A2: '#9c82c9', A3: '#c2a9e6', A4: '#4b3577', B1: '#2f5d85', B2: '#3f7ca8', B3: '#2c4a63', B4: '#5c93bf', B5: '#1f3a52',
  B6: '#c08a3e', B7: '#d2553f', B8L: '#86b3d6', B8R: '#6e9cc0', B9L: '#a9c8e0', B9R: '#93b6d2', C1: '#2f7f78', C2: '#45a39b', C3: '#7cc4bc', C4L: '#b7ddd6', C4R: '#9fd0c8' };
const MCOL = { A: '#7a5ca8', B: '#33546e', C: '#45948f' };
const MCOL_LIGHT = Object.assign({}, MCOL), MCOL_DARK = { A: '#a78bd6', B: '#6f9fc6', C: '#6cc0b6' };
const IVORY = '#e8e0cf';
const tr = (o) => (LANG === 'zh' ? o[0] : o[1]);
const BLOCKS = META.blocks; const BL = {}; BLOCKS.forEach((b) => (BL[b.id] = b));

// ============================================================ WebGL setup
const canvas = document.getElementById('stage');
const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: false }) || canvas.getContext('experimental-webgl');
const loading = document.getElementById('loading');
if (!gl) { loading.textContent = T[LANG].nogl; }
const U32 = gl && gl.getExtension('OES_element_index_uint');
function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function program(vs, fs) { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
const VS = `attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol;
uniform mat4 uVP; uniform vec3 uOff; uniform float uVC; uniform vec3 uCol; uniform mat3 uRot; uniform vec3 uPiv;
varying vec3 vN; varying vec3 vC; varying vec3 vW;
void main(){ vec3 w = uRot * (aPos - uPiv) + uPiv + uOff; vW = w; vN = uRot * aNor; vC = mix(uCol, aCol, uVC); gl_Position = uVP * vec4(w, 1.0); }`;
const FS = `precision mediump float;
varying vec3 vN; varying vec3 vC; varying vec3 vW;
uniform vec3 uEye; uniform vec3 uEmis; uniform float uMetal; uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uL1; uniform vec3 uL2;
void main(){ vec3 n = normalize(vN); vec3 v = normalize(uEye - vW); if (dot(n, v) < 0.0) n = -n;
  vec3 amb = mix(uGround, uSky, 0.5 + 0.5 * n.z);
  float d1 = max(dot(n, uL1), 0.0); float d2 = max(dot(n, uL2), 0.0);
  vec3 c = vC * (amb * 0.62 + 0.58 * d1 + 0.20 * d2);
  vec3 r = reflect(-uL1, n); float sp = pow(max(dot(r, v), 0.0), mix(16.0, 42.0, uMetal)) * mix(0.05, 0.55, uMetal);
  gl_FragColor = vec4(c + sp + uEmis, 1.0); }`;
const PVS = `attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uOff; uniform mat3 uRot; uniform vec3 uPiv; void main(){ gl_Position = uVP * vec4(uRot * (aPos - uPiv) + uPiv + uOff, 1.0); }`;
const PFS = `precision mediump float; uniform vec3 uId; void main(){ gl_FragColor = vec4(uId, 1.0); }`;
const LVS = `attribute vec3 aPos; uniform mat4 uVP; void main(){ gl_Position = uVP * vec4(aPos, 1.0); }`;
const LFS = `precision mediump float; uniform vec4 uC; void main(){ gl_FragColor = uC; }`;
let PRG, PICK, LINE;
if (gl) {
  PRG = program(VS, FS); PICK = program(PVS, PFS); LINE = program(LVS, LFS);
  [PRG, PICK, LINE].forEach((p) => { p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); p.u[a.name] = gl.getUniformLocation(p, a.name); } });
  gl.enable(gl.DEPTH_TEST);
}

// ============================================================ geometry
function bytes(s) { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const meshes = []; const blockMesh = {}; const HEADX = {};
function build(g, opts) {
  let q, pos, idx; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  if (g.P) {                                                       // full-precision meshes, loaded before the app starts
    pos = g.P; q = pos; idx = g.I;
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  } else {
    q = new Int16Array(bytes(g.p).buffer); pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) { const v = g.c[k] + q[i + k] * 0.01; pos[i + k] = v; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const ib = bytes(g.i); idx = g.i32 ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer);
  }
  const n = pos.length / 3;
  if (g.i32 && !U32) idx = new Uint16Array(0);
  const nor = new Float32Array(q.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { nor[o] += nx; nor[o + 1] += ny; nor[o + 2] += nz; }
  }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const m = Object.assign({ n, count: idx.length, lo, hi, group: null, col: [1, 1, 1], vc: 0, metal: 0, emis: [0, 0, 0], visible: true, id: meshes.length + 1 }, opts);
  if (gl) {
    m.bp = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    m.bn = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.bufferData(gl.ARRAY_BUFFER, nor, gl.STATIC_DRAW);
    m.bc = gl.createBuffer(); m.colors = new Float32Array(q.length); gl.bindBuffer(gl.ARRAY_BUFFER, m.bc); gl.bufferData(gl.ARRAY_BUFFER, m.colors, gl.DYNAMIC_DRAW);
    m.bi = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    m.itype = g.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  }
  meshes.push(m); return m;
}
const groups = {};
const ZERO = [0, 0, 0]; const USER = {}, USER_T = {}; const UNDO = [];
function offOf(m) { const o = groups[m.group].off; const u = USER[m.block] || ZERO; return [o[0] + u[0], o[1] + u[1], o[2] + u[2]]; }
function group(k) { if (!groups[k]) groups[k] = { off: [0, 0, 0], explode: [0, 0, 0], anim: [0, 0, 0], rot: 0 }; return groups[k]; }
// jaw hinge: the mandible group turns about the hinge line (degrees, + opens)
const JAW = (META.joints && META.joints.pla && META.joints.pla.hinge) || null; let JAWV = 0;
const ROT0 = { m: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), p: [0, 0, 0] };
function rotOf(m) {
  const g = groups[m.group === 'A3' ? 'A2' : m.group]; if (!JAW || !g || !g.rot) return ROT0;            // v4: the hyoid rides on the mandible
  const a = g.rot * Math.PI / 180, k = JAW.axis, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const R = [[c + k[0] * k[0] * t, k[0] * k[1] * t - k[2] * s, k[0] * k[2] * t + k[1] * s],
             [k[1] * k[0] * t + k[2] * s, c + k[1] * k[1] * t, k[1] * k[2] * t - k[0] * s],
             [k[2] * k[0] * t - k[1] * s, k[2] * k[1] * t + k[0] * s, c + k[2] * k[2] * t]];
  return { m: new Float32Array([R[0][0], R[1][0], R[2][0], R[0][1], R[1][1], R[2][1], R[0][2], R[1][2], R[2][2]]), p: JAW.pivot };
}
for (const id in DATA.geom) {
  const g = DATA.geom[id];
  const m = build(g, { block: id, layer: 'bone', group: id, vc: 1 });
  if (g.rgb) HEADX[id] = { rgb: bytes(g.rgb), hf: bytes(g.hf), res: new Int8Array(bytes(g.res).buffer) };
  blockMesh[id] = m; group(id);
}
const KIND = { rod: ['#b8743a', 0.12], clip: ['#c7672e', 0.15], lock: ['#4d5560', 0.1], disc: ['#c9a25e', 0.05], wire: ['#a3abb3', 0.9], pin: ['#a3abb3', 0.9], rclip: ['#b5895a', 0.8], spring: ['#b5895a', 0.85], bore: ['#c8473b', 0.0] };
const CLIPPARENT = { J0_RClip: 'A4', RC_PS_L: 'B8L', RC_PS_R: 'B8R', RC_G_L: 'B9L', RC_G_R: 'B9R', RC_TMJ_L: 'A2', RC_TMJ_R: 'A2', RC_ST: 'B6', RC_PV_L: 'C4L', RC_PV_R: 'C4R' };
const GBLK = {};
for (const k in DATA.parts) {
  const p = DATA.parts[k]; const kind = k === 'J0_RClip' ? 'clip' : p.kind;
  const layer = (kind === 'lock' || kind === 'clip') ? 'lock' : kind === 'disc' ? 'disc' : kind === 'bore' ? 'bore' : 'hw';
  build(p, { block: p.blk, layer, part: k, group: p.grp, col: hex(KIND[kind][0]), metal: KIND[kind][1] });
  group(p.grp); GBLK[p.grp] = GBLK[p.grp] || p.blk;
}
const RIBMESH = {};
for (const t in (DATA.ribs || {})) {
  const r = DATA.ribs[t]; RIBMESH[t] = build(r, { block: r.blk, layer: 'bone', group: 'RIB_' + t, vc: 1, part: 'rib ' + t });
  group('RIB_' + t); GBLK['RIB_' + t] = r.blk;
}
const RC = META.ribclips || {};
const BOX = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
meshes.forEach((m) => { if (m.layer === 'bone') for (let k = 0; k < 3; k++) { BOX.lo[k] = Math.min(BOX.lo[k], m.lo[k]); BOX.hi[k] = Math.max(BOX.hi[k], m.hi[k]); } });
const CEN = lerp(BOX.lo, BOX.hi, 0.5); const SIZE = sub(BOX.hi, BOX.lo);
// floor grid, 50 mm
let gridBuf = null, gridN = 0;
if (gl) {
  const z = BOX.lo[2] - 4, L = []; const x0 = Math.floor((CEN[0] - 300) / 50) * 50, x1 = x0 + 600, y0 = Math.floor((BOX.lo[1] - 150) / 50) * 50, y1 = Math.ceil((BOX.hi[1] + 150) / 50) * 50;
  for (let x = x0; x <= x1; x += 50) L.push(x, y0, z, x, y1, z);
  for (let y = y0; y <= y1; y += 50) L.push(x0, y, z, x1, y, z);
  gridBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(L), gl.STATIC_DRAW); gridN = L.length / 3;
}

// ============================================================ explode vectors (mm at 100 %)
const AX = (k) => norm(LK[k].axis);
const EX = { A1: [0, -16, 0], A2: [0, -16, -28], A3: [0, -16, -50], A4: [0, 0, 0], B1: [0, -16, 0], B2: [0, 0, 0], B3: [0, 16, 0], B4: [0, 32, 0], B5: [0, 48, 0], B7: [0, 0, -8], C1: [0, 0, 0], C2: [0, 16, 0], C3: [0, 32, 0] };
const MOD = { A: [0, -50, 0], B: [0, 0, 0], C: [0, 62, 0] };
function explodeVec(id) {
  let v = MOD[BL[id].module].slice(); if (EX[id]) v = add(v, EX[id]);
  if (id === 'B6') v = add(v, mul(AX('ST'), 40));
  if (id === 'B8L' || id === 'B9L') v = add(v, mul(AX('PS_L'), 28));
  if (id === 'B8R' || id === 'B9R') v = add(v, mul(AX('PS_R'), 28));
  if (id === 'B9L') v = add(v, mul(AX('G_L'), 24));
  if (id === 'B9R') v = add(v, mul(AX('G_R'), 24));
  if (id === 'C4L') v = add(v, mul(AX('PV_L'), 24));
  if (id === 'C4R') v = add(v, mul(AX('PV_R'), 24));
  return v;
}
for (const k in groups) {
  if (BL[k]) groups[k].explode = explodeVec(k);
  else if (CLIPPARENT[k]) groups[k].explode = add(explodeVec(CLIPPARENT[k]), k === 'J0_RClip' ? [-12, 0, 0] : mul(META.rclip_w[k], 7));
  else if (GBLK[k] && BL[GBLK[k]]) groups[k].explode = explodeVec(GBLK[k]);
}
let EXPLODE = 0, EXPLODE_TARGET = 0;

// ============================================================ colours
let MODE = 'module';
const DIV = [[-3, [33, 102, 172]], [-1.5, [103, 169, 207]], [0, [247, 247, 247]], [1.5, [239, 138, 98]], [3, [178, 24, 43]]];
function divc(x) { x = Math.max(-3, Math.min(3, x)); for (let i = 0; i < DIV.length - 1; i++) { const [a, ca] = DIV[i], [b, cb] = DIV[i + 1]; if (x <= b) return lerp(ca, cb, (x - a) / (b - a)); } return DIV[4][1]; }
function isDark() { const t = document.documentElement.getAttribute('data-theme'); if (t) return t === 'dark'; return window.matchMedia('(prefers-color-scheme: dark)').matches; }
function recolor() {
  const grey = isDark() ? [92, 100, 108] : [196, 201, 206];
  meshes.forEach((m) => {
    if (m.layer !== 'bone') return;
    const id = m.block; const a = m.colors; const hx = m === blockMesh[id] ? HEADX[id] : null;
    const base = MODE === 'module' ? hex(MCOL[BL[id].module]) : MODE === 'block' ? hex(BCOL[id]) : hex(IVORY);
    for (let i = 0; i < m.n; i++) {
      let c = base;
      if (MODE === 'natural' && hx && hx.hf[i]) c = [hx.rgb[3 * i] / 255, hx.rgb[3 * i + 1] / 255, hx.rgb[3 * i + 2] / 255];
      if (MODE === 'residual') c = (hx && hx.hf[i] && hx.res[i] !== -128) ? mul(divc(hx.res[i] / 40), 1 / 255) : mul(grey, 1 / 255);
      a[3 * i] = c[0]; a[3 * i + 1] = c[1]; a[3 * i + 2] = c[2];
    }
    if (gl) { gl.bindBuffer(gl.ARRAY_BUFFER, m.bc); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); }
  });
  document.getElementById('legend').classList.toggle('on', MODE === 'residual');
  renderList(); dirty = true;
}
let BG = [0.87, 0.89, 0.9], GRIDC = [0.77, 0.8, 0.82, 0.6];
function applyTheme() {
  const cs = getComputedStyle(document.documentElement); const s = cs.getPropertyValue('--stage').trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) BG = hex(s);
  GRIDC = isDark() ? [0.17, 0.2, 0.23, 1] : [0.76, 0.79, 0.82, 1];
  Object.assign(MCOL, isDark() ? MCOL_DARK : MCOL_LIGHT);
  recolor();
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// ============================================================ visibility
const LAYER = { bone: true, lock: true, disc: true, hw: true, bore: false };
const SHOW = {}; BLOCKS.forEach((b) => (SHOW[b.id] = true));
function applyVis() { meshes.forEach((m) => { m.visible = LAYER[m.layer] && SHOW[m.block] !== false; }); dirty = true; }
['bone', 'lock', 'disc', 'hw', 'bore'].forEach((k) => {
  const el = document.getElementById('L-' + k); el.checked = LAYER[k];
  el.addEventListener('change', () => { LAYER[k] = el.checked; applyVis(); });
});

// ============================================================ camera + orbit
const FOV = 32 * Math.PI / 180;
const cam = { eye: [0, 0, 0], target: [0, 0, 0] };
let camAnim = null, dirty = true;
function fitDist(r) { return r / Math.sin(FOV / 2) * 1.02; }
function aspect() { return (canvas.clientWidth || 1) / (canvas.clientHeight || 1); }
const wide = () => { const hf = Math.atan(Math.tan(FOV / 2) * aspect()); return (SIZE[1] * 0.5) / Math.tan(hf) * 1.12 + SIZE[0] * 0.5; };
const CAMS = {
  side: () => [CEN, mul(norm([1, -0.08, 0.16]), wide())],
  top: () => [CEN, mul(norm([0.001, -0.03, 1]), wide())],
  under: () => [CEN, mul(norm([0.25, -0.05, -1]), wide())],
  head: () => [[0, -60, 0], [190, 10, -120]],
  shoulder: () => [[0, -6, -6], [150, -110, -95]],
  pelvis: () => [[0, 466, -6], [95, -60, -60]]
};
function setCam(t, o) { cam.target = t.slice(); cam.eye = add(t, o); camAnim = null; dirty = true; }
function flyTo(t, o, dur) { camAnim = { e0: cam.eye.slice(), t0: cam.target.slice(), e1: add(t, o), t1: t.slice(), s: performance.now(), d: (dur || 0.9) * 1000 }; dirty = true; }
document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => { const [t, o] = CAMS[b.dataset.cam](); flyTo(t, o); }));
function orbit(dx, dy) {
  const o = sub(cam.eye, cam.target); const r = len(o); let th = Math.atan2(o[1], o[0]); let ph = Math.acos(Math.max(-1, Math.min(1, o[2] / r)));
  th -= dx * 0.006; ph = Math.max(0.04, Math.min(Math.PI - 0.04, ph - dy * 0.006));
  cam.eye = add(cam.target, [r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)]); dirty = true;
}
function pan(dx, dy) {
  const f = norm(sub(cam.target, cam.eye)); const s = norm(cross(f, [0, 0, 1])); const u = cross(s, f);
  const k = len(sub(cam.eye, cam.target)) * Math.tan(FOV / 2) * 2 / (canvas.clientHeight || 1);
  const d = add(mul(s, -dx * k), mul(u, dy * k)); cam.eye = add(cam.eye, d); cam.target = add(cam.target, d); dirty = true;
}
function zoom(f) { const o = sub(cam.eye, cam.target); const r = Math.max(15, Math.min(6000, len(o) * f)); cam.eye = add(cam.target, mul(norm(o), r)); dirty = true; }
const pointers = new Map(); let gesture = null, downAt = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); camAnim = null;
  downAt = [e.clientX, e.clientY, performance.now()];
  gesture = { mode: (e.button === 2 || e.shiftKey || e.ctrlKey) ? 'pan' : 'orbit' };
  if (gesture.mode === 'orbit' && SEL && pointers.size === 1) {
    const u = pick(e.clientX, e.clientY);
    if (u && u.block === SEL) { gesture = { mode: 'drag', bid: SEL, from: (USER_T[SEL] || ZERO).slice(), moved: false }; canvas.style.cursor = 'grabbing'; }
  }
});
function dragBy(dx, dy) {
  const b = gesture.bid; const f = norm(sub(cam.target, cam.eye)); const s = norm(cross(f, [0, 0, 1])); const u = cross(s, f);
  const bb = bboxOf(b); const c = bb ? lerp(bb[0], bb[1], 0.5) : cam.target; const dist = Math.max(10, dot(sub(c, cam.eye), f));
  const k = dist * Math.tan(FOV / 2) * 2 / (canvas.clientHeight || 1);
  USER_T[b] = add(USER_T[b] || ZERO, add(mul(s, dx * k), mul(u, -dy * k))); USER[b] = USER_T[b].slice(); dirty = true;
}
function anyMoved() { for (const b in USER_T) if (len(USER_T[b]) > 1e-6) return true; return false; }
function updUndo() { const u = document.getElementById('undo'), r = document.getElementById('resetall'); if (u) u.disabled = !UNDO.length; if (r) r.disabled = !anyMoved(); }
function undo() { const a = UNDO.pop(); if (!a) return; if (a.all) { for (const b in a.all) USER_T[b] = a.all[b].slice(); } else USER_T[a.b] = a.from.slice(); updUndo(); dirty = true; }
function resetAll() { if (!anyMoved()) return; const snap = {}; for (const b in USER_T) snap[b] = USER_T[b].slice(); UNDO.push({ all: snap }); for (const b in USER_T) USER_T[b] = [0, 0, 0]; updUndo(); dirty = true; }
document.getElementById('undo').addEventListener('click', undo);
document.getElementById('resetall').addEventListener('click', resetAll);
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); undo(); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId) || !gesture) { hover(e); return; }
  const prev = pointers.get(e.pointerId); const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (gesture.pd) { zoom(gesture.pd / d); pan(dx / 2, dy / 2); } gesture.pd = d; return;
  }
  if (gesture.mode === 'drag') { if (Math.abs(dx) + Math.abs(dy) > 0) { dragBy(dx, dy); gesture.moved = true; } tip.hidden = true; return; }
  if (gesture.mode === 'pan') pan(dx, dy); else orbit(dx, dy);
  tip.hidden = true;
});
function endPtr(e) {
  if (gesture && gesture.mode === 'drag') {
    if (gesture.moved && len(sub(USER_T[gesture.bid], gesture.from)) > 1e-6) { UNDO.push({ b: gesture.bid, from: gesture.from, to: USER_T[gesture.bid].slice() }); updUndo(); }
    canvas.style.cursor = '';
    if (gesture.moved) { pointers.delete(e.pointerId); gesture = null; return; }
  }
  if (pointers.has(e.pointerId) && pointers.size === 1 && downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 5) {
    const u = pick(e.clientX, e.clientY); select(u ? u.block : null, false);
  }
  pointers.delete(e.pointerId); if (pointers.size < 2 && gesture) gesture.pd = null;
  if (!pointers.size) gesture = null;
}
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); camAnim = null; zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });

// ============================================================ picking
let fbo = null, fboTex = null, fboDepth = null, fboW = 0, fboH = 0;
function ensureFbo(w, h) {
  if (fbo && fboW === w && fboH === h) return;
  fbo = fbo || gl.createFramebuffer(); fboTex = fboTex || gl.createTexture(); fboDepth = fboDepth || gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D, fboTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.bindRenderbuffer(gl.RENDERBUFFER, fboDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fboTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fboDepth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  fboW = w; fboH = h;
}
function pick(cx, cy) {
  if (!gl) return null;
  const r = canvas.getBoundingClientRect(); const w = canvas.width, h = canvas.height;
  const px = Math.floor((cx - r.left) / r.width * w), py = Math.floor((1 - (cy - r.top) / r.height) * h);
  ensureFbo(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(PICK); gl.uniformMatrix4fv(PICK.u.uVP, false, VP);
  const loc = gl.getAttribLocation(PICK, 'aPos'); gl.enableVertexAttribArray(loc);
  meshes.forEach((m) => { if (!m.visible || !m.count) return; const o = offOf(m);
    gl.uniform3f(PICK.u.uOff, o[0], o[1], o[2]); gl.uniform3f(PICK.u.uId, (m.id & 255) / 255, ((m.id >> 8) & 255) / 255, 0);
    { const R = rotOf(m); gl.uniformMatrix3fv(PICK.u.uRot, false, R.m); gl.uniform3fv(PICK.u.uPiv, R.p); }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bi); gl.drawElements(gl.TRIANGLES, m.count, m.itype, 0); });
  const px4 = new Uint8Array(4); gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); dirty = true;
  const id = px4[0] + (px4[1] << 8); return id ? meshes[id - 1] : null;
}
const tip = document.getElementById('tip'); let lastHover = 0;
function hover(e) {
  if (e.pointerType !== 'mouse') return; const now = performance.now(); if (now - lastHover < 80) return; lastHover = now;
  const u = pick(e.clientX, e.clientY); canvas.style.cursor = (u && SEL && u.block === SEL) ? 'grab' : '';
  if (!u) { tip.hidden = true; return; }
  const b = BL[u.block]; const r = canvas.getBoundingClientRect();
  tip.textContent = (b ? b.id + ' · ' + (LANG === 'zh' ? b.zh : b.en) : '') + (u.part ? '  ·  ' + u.part : '');
  tip.style.left = e.clientX - r.left + 'px'; tip.style.top = e.clientY - r.top + 'px'; tip.hidden = false;
}
canvas.addEventListener('pointerleave', () => (tip.hidden = true));

// ============================================================ demos
const PT = (k) => (LK[k].tip || LK[k].centre);
const DEMOS = /*DEMOS*/;
DEMOS.forEach((d) => {
  if (d.kind) {
    const c = RC[d.tag]; const sd = c.side === 'L' ? 1 : -1;
    d.dir = c.dir; d.move = []; d.clips = [];
    const p = c.type === 'A' ? lerp(c.head_centre, c.neck_point, 0.5) : c.neck_point;
    d.focus = [p, mul(norm(d.view ? [sd * d.view[0], d.view[1], d.view[2]] : [sd, 0.3, -0.5]), d.dist || 62)];
    return;
  }
  d.dir = typeof d.dir === 'string' ? AX(d.dir) : d.dir; if (typeof d.focus[0] === 'string') d.focus[0] = PT(d.focus[0]);
});
const OCCL = ['B6', 'B7', 'B8L', 'B8R', 'B9L', 'B9R']; let DEMO_HID = [];
function pulseParts(prefix, v) { meshes.forEach((m) => { if (m.part && m.part.startsWith(prefix)) m.emis = [0.55 * v, 0.33 * v, 0.05 * v]; }); }
function stopDemo() {
  if (!DEMO) return;
  DEMO = null; for (const k in groups) groups[k].anim = [0, 0, 0]; if (groups.A2) groups.A2.rot = JAWV;
  meshes.forEach((m) => { if (m.layer !== 'bone') m.emis = [0, 0, 0]; });
  for (const t in RIBMESH) { RIBMESH[t].vc = 1; RIBMESH[t].emis = SEL === RIBMESH[t].block ? [0.14, 0.11, 0.02] : [0, 0, 0]; }
  DEMO_HID.forEach((b) => (SHOW[b] = true)); DEMO_HID = []; applyVis(); renderList(); renderDemos(); setStep(-1);
}
let DEMO = null;
function renderDemos() {
  const box = document.getElementById('demos'); box.innerHTML = '';
  DEMOS.forEach((d) => {
    const row = document.createElement('div'); row.className = 'demo' + (DEMO && DEMO.d === d ? ' on' : '');
    row.innerHTML = `<div><b>${tr(d.name)}</b><span>${tr(d.sub)}</span></div>`;
    const b = document.createElement('button'); b.className = 'btn'; b.textContent = DEMO && DEMO.d === d && DEMO.done ? T[LANG].replay : T[LANG].play;
    b.addEventListener('click', () => startDemo(d)); row.appendChild(b); box.appendChild(row);
  });
}
const STEP = [1.9, 1.4, 0.8];
function startDemo(d) {
  stopDemo();
  EXPLODE_TARGET = 0; document.getElementById('explode').value = 0; document.getElementById('explode-o').value = '0%';
  for (const k in groups) groups[k].anim = [0, 0, 0];
  if (d.kind) {
    OCCL.forEach((b) => { if (SHOW[b] !== false) { SHOW[b] = false; DEMO_HID.push(b); } }); SHOW[RC[d.tag].blk] = true;
    const rm = RIBMESH[d.tag]; if (rm) { rm.vc = 0; rm.col = hex('#efe4cc'); rm.emis = [0.10, 0.08, 0.03]; }
  }
  d.move.forEach((k) => (SHOW[k] = true)); d.clips.forEach((k) => (SHOW[CLIPPARENT[k]] = true));
  ['bone', 'lock', 'disc', 'hw'].forEach((k) => { LAYER[k] = true; document.getElementById('L-' + k).checked = true; });
  applyVis(); renderList();
  DEMO = { d, s: performance.now() + 700, step: -2, done: false };
  flyTo(d.focus[0], d.focus[1], 0.8); renderDemos();
}
function clipStart(k) { return k === 'J0_RClip' ? [-16, 0, 0] : mul(META.rclip_w[k], (META.rclip_len[k] || 5) + 3); }
const ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
function setStep(i) {
  document.querySelectorAll('#steps i').forEach((s, j) => s.classList.toggle('done', !!DEMO && j <= i));
  const cap = document.getElementById('cap');
  if (!DEMO) { cap.textContent = LANG === 'zh' ? '选一个接口，点“播放”看装配顺序：沿轴推入，倒钩落进槽里“咔”一声卡住；J0 先滑入再横插卡扣。' : 'Pick a joint and press Play: push along the axis until the barbs drop into their groove and click; J0 slides in, then a clip crosses it.'; return; }
  cap.textContent = i < 0 ? tr(DEMO.d.name) : tr(DEMO.d.steps[i]);
}
function tickDemo(now) {
  if (!DEMO) return false;
  const d = DEMO.d; const t = (now - DEMO.s) / 1000;
  const p1 = ease(t / STEP[0]), p2 = ease((t - STEP[0]) / STEP[1]), p3 = (t - STEP[0] - STEP[1]) / (d.step3 || STEP[2]);
  if (d.kind) {
    const c = RC[d.tag]; groups['RIB_' + d.tag].anim = mul(c.dir, -c.travel * (1 - p1));
    const pulse2 = p2 > 0 && p2 < 1 ? Math.sin(p2 * Math.PI) : 0, pulse3 = p3 > 0 && p3 < 1 ? Math.sin(p3 * Math.PI) : 0;
    pulseParts('RC_' + d.tag + '_Clip', Math.max(pulse2, pulse3)); if (c.type === 'A') pulseParts('RC_' + d.tag + '_HeadCup', pulse3 * 0.6);
    const step = t < 0 ? -1 : t < STEP[0] ? 0 : t < STEP[0] + STEP[1] ? 1 : 2;
    if (step !== DEMO.step) { DEMO.step = step; setStep(step); }
    if (p3 >= 1 && !DEMO.done) { DEMO.done = true; renderDemos(); }
    return !DEMO.done || pulse3 > 0;
  }
  d.move.forEach((k) => (groups[k].anim = mul(d.dir, d.dist * (1 - p1))));
  if (d.jaw && JAW && groups.A2) { const q = Math.min(Math.max(p3, 0), 1); groups.A2.rot = q > 0 && q < 1 ? JAWV + (q < 0.5 ? (JAW.rom[1] - JAWV) * Math.sin(q * 2 * Math.PI) : (JAWV - JAW.rom[0]) * Math.sin(q * 2 * Math.PI)) : JAWV; }
  const pulse = p3 > 0 && p3 < 1 ? Math.sin(p3 * Math.PI) : 0;
  const pulse2 = p2 > 0 && p2 < 1 ? Math.sin(p2 * Math.PI) : 0;
  (d.pulse || []).forEach((pf) => pulseParts(pf, Math.max(pulse2, pulse)));
  d.clips.forEach((k) => {
    groups[k].anim = mul(clipStart(k), 1 - p2);
    meshes.forEach((m) => { if (m.group === k) m.emis = [0.55 * pulse, 0.33 * pulse, 0.05 * pulse]; });
  });
  const step = t < 0 ? -1 : t < STEP[0] ? 0 : t < STEP[0] + STEP[1] ? 1 : 2;
  if (step !== DEMO.step) { DEMO.step = step; setStep(step); }
  if (p3 >= 1 && !DEMO.done) { DEMO.done = true; renderDemos(); }
  return !DEMO.done || pulse > 0;
}

// ============================================================ vertebral joints and rib clips: numbers
function renderRibs() {
  const zh = LANG === 'zh'; const J = META.joints || {}; const C = Object.values(RC); const F = META.ribfit || {};
  const A = C.filter((c) => c.type === 'A'), B = C.filter((c) => c.type === 'B'), P = C.filter((c) => c.type === 'pin'), G = C.filter((c) => c.type === 'glued');
  const rng = (xs, f) => { if (!xs.length) return '—'; const a = f(Math.min(...xs)), b = f(Math.max(...xs)); return a === b ? a : a + '–' + b; };
  const col = Object.values(J.collet || {}), snp = Object.values(J.snap || {}), fits = Object.values(F);
  const AB = A.concat(B).filter((c) => c.arms);
  const PL_ = J.pla || {}; const PLW = PL_.walls || {};
  const PLR = ['PS_L', 'PS_R', 'ST', 'PV_L', 'PV_R'].map((k) => PL_[k]).filter(Boolean), PLP = ['G_L', 'G_R'].map((k) => PL_[k]).filter(Boolean), PLK = PLR.concat(PLP);
  const rows = [
    [zh ? '一体打印可动关节' : 'Print-in-place joints', col.length + (zh ? '（L1–L9、L10–L17、Ca1–Ca10）' : ' (L1–L9, L10–L17, Ca1–Ca10)')],
    [zh ? '打印时每关节拉开 · 打印间隙' : 'Printed apart per joint · print gap', rng(col.map((c) => c.e), (x) => x.toFixed(1)) + ' mm · ' + rng(col.map((c) => c.clear), (x) => x.toFixed(2)) + ' mm'],
    [zh ? '推入后弹指过盈 · 推入时最大过盈' : 'Finger grip seated · most on the way in', rng(col.map((c) => c.grip), (x) => x.toFixed(2)) + ' · ' + rng(col.map((c) => c.path), (x) => x.toFixed(2)) + ' mm'],
    [zh ? '矢状面摩擦力矩（侧放打印）' : 'Sagittal friction torque (printed on the side)', rng(col.map((c) => c.T), (x) => x.toFixed(1)) + ' N·mm'],
    [zh ? '每关节可弯' : 'Bend per joint', '±' + Math.min(...col.map((c) => c.rng)).toFixed(0) + '°'],
    [zh ? '椎体腔壁最薄' : 'Thinnest bone wall round a cavity', Math.min(...col.map((c) => c.wall)).toFixed(2) + ' mm'],
    [zh ? '段间卡扣球 · 摩擦力矩' : 'Snap balls between segments · torque', snp.length + ' · ' + rng(snp.map((c) => c.T), (x) => x.toFixed(1)) + ' N·mm'],
    [zh ? '刚性段间方形插榫' : 'Square tongues between rigid segments', Object.entries(J.keyed || {}).map(([k, w]) => k + ' ' + w.toFixed(1)).join(' · ') + ' mm'],
    [zh ? '颈、胸、尾尖融合盘' : 'Fusion plugs (neck, thorax, tail tip)', String(J.fused || 0)],
    [zh ? '吊环 · 最大弯矩占承载力' : 'Eyelets · worst moment / capacity', (J.hangers || []).join(' · ') + ' · ≤ ' + (J.ratio || 0).toFixed(2)],
    [zh ? '肋骨：天然关节面 + 藏销' : 'Ribs: natural facets + hidden pins', P.length + (zh ? ' 根 Ø1.2 mm 打印销' : ' printed pins, 1.2 mm') + (G.length ? (zh ? '；' + G.length + ' 根肋粘接' : '; ' + G.length + ' glued') : '')],
    [zh ? '销长 · 跨过的缝' : 'Pin length · gap it crosses', rng(P.map((c) => c.len), (x) => x.toFixed(1)) + ' · ' + rng(P.map((c) => c.gap), (x) => x.toFixed(1)) + ' mm'],
    [zh ? '孔壁（第 10 百分位，最薄）' : 'Hole walls (10th percentile, thinnest)', P.filter((c) => c.wall != null).length ? Math.min(...P.filter((c) => c.wall != null).map((c) => c.wall)).toFixed(2) + ' mm' : '—'],
    [zh ? '肋沿销滑上时的最小余隙' : 'Least clearance while a rib slides on', P.length ? Math.min(...P.map((c) => c.slide)).toFixed(2) + ' mm' : '—'],
    [zh ? '修整接触面的肋 · 去除体积' : 'Ribs with filed contacts · removed', fits.length + ' · ' + rng(fits.map((f) => f.vol), (x) => x.toFixed(1)) + ' mm³'],
    [zh ? '打印卡杆（肩带、胸骨、骨盆）· 直径' : 'Printed rods (sling, sternum, pelvis) · diameter', '2.4 · 2.0 · 1.8 mm, ' + (zh ? 'D 形截面，平放打印' : 'D-section, printed flat')],
    [zh ? '分瓣倒钩 唇高 · 槽 · 应变' : 'Split barb lip · slot · strain', '0.20 · 0.45×4.5 mm · ' + rng(PLK.map((c) => 100 * c.strain), (x) => x.toFixed(1)) + ' %'],
    [zh ? '卡杆尖端（45°）推入 · 拔出' : 'Rod tip (45°) push-in · pull-out', rng(PLR.map((c) => c.F_in), (x) => x.toFixed(1)) + ' · ' + rng(PLR.map((c) => c.F_out), (x) => x.toFixed(1)) + ' N; ' + (zh ? '根部 75° 不拆' : 'root 75° stays')],
    ...(PL_.hinge ? [[zh ? '颌关节：两个同轴球面关节 球 Ø' + (2 * PL_.hinge.rp).toFixed(1) + ' · 张口' : 'Jaw: two coaxial ball joints, ball Ø' + (2 * PL_.hinge.rp).toFixed(1) + ' · gape', (PL_.hinge.gape ? PL_.hinge.gape[0] + '–' + PL_.hinge.gape[1] : (PL_.hinge.rom[1] - PL_.hinge.rom[0])) + '°'],
      [zh ? '铰链摩擦力矩 · 下颌重力矩（每侧）' : 'Hinge friction · jaw gravity torque (per side)', PL_.hinge.T.toFixed(1) + ' (' + (0.7 * PL_.hinge.T).toFixed(1) + (zh ? ' 松弛后' : ' relaxed') + ') · ' + (PL_.hinge.grav / 2).toFixed(1) + ' N·mm'],
      [zh ? '铰链卡上 · 取下（每侧）' : 'Hinge snap on · off (per side)', PL_.hinge.F_in.toFixed(1) + ' · ' + PL_.hinge.F_out.toFixed(1) + ' N, ' + (zh ? '应变 ' : 'strain ') + PL_.hinge.eps_snap.toFixed(2) + ' %']] : []),
    [zh ? '关节盂卡销 Ø2.0 · 推入 · 拔出' : 'Glenoid pegs Ø2.0 · in · out', rng(PLP.map((c) => c.F_in), (x) => x.toFixed(1)) + ' · ' + rng(PLP.map((c) => c.F_out), (x) => x.toFixed(1)) + ' N, ' + (zh ? '离关节 ' : 'beside the joint by ') + rng(PLP.map((c) => c.offset), (x) => x.toFixed(1)) + ' mm'],
    [zh ? '卡座最薄壁' : 'Thinnest socket wall', Math.min(...Object.values(PLW).flatMap((w) => Object.values(w))).toFixed(2) + ' mm'],
    [zh ? '40 根肋的最小间隙（就位 + 装配路径）' : 'Least clearance, all 40 ribs (seated + paths)', (META.clear_all ? META.clear_all[0].toFixed(2) : '—') + ' mm']
  ];
  document.getElementById('ribtab').innerHTML = rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  document.getElementById('ribnote').textContent = zh
    ? '腰椎和尾椎的 24 个关节（M01–M24）是藏在椎体里的销叉铰链：前一节椎体经颈部伸出关节舌（中央枢轴盘上下是 45° 锥面，两侧各一条 1.2 mm 厚、4.5 mm 长的弹性臂，臂端有摩擦片），后一节椎体的“凵”形腔上下夹住它，取不出来。关节内部所有朝下的面都是 45° 斜面，打印不需要也不会加支撑。打印时每个关节拉开约 2.8 mm；沿脊柱推一下，枢轴锥面落进锥座、摩擦片压上带面（压紧 0.15 mm），之后矢状面 ±9° 任意角度靠摩擦保持（约 17 N·mm）。销轴在打印时竖直，所以关节只做上下屈伸。'
    : 'The 24 lumbar and caudal joints (M01–M24) are pin-and-clevis hinges hidden in the centra: the vertebra in front reaches over the disc gap with a knuckle (a pivot disc with 45° cones above and below, and two spring arms, 1.2 mm thick and 4.5 mm long, with friction pads), held above and below by a U-shaped cavity in the next vertebra, so it cannot come out. Every face inside a joint that looks down is a 45° slope, so the slicer neither needs nor places support there. Each joint prints about 2.8 mm apart; one push along the spine seats the pivot cone and runs the pads onto their band (0.15 mm squeeze); the joint then holds any angle within ±9° sagittally by friction (about 17 N·mm). The pins stand upright in print, so the joints bend up and down only.';
}

// ============================================================ J0 numbers
function renderJ0() {
  const m = LK.J0.mech, p = LK.J0.params; const zh = LANG === 'zh';
  const rows = [
    [zh ? '头部质量（含舌板）' : 'Head mass (with tongue)', m.head_mass_g.toFixed(1) + ' g'],
    [zh ? '对锁中心的低头力矩' : 'Nose-down moment at the lock', m.moment_Nmm.toFixed(1) + ' N·mm'],
    [zh ? '隧道啮合长度 · 截面' : 'Tunnel engagement · section', (p.y_stop - p.y_mouth).toFixed(0) + ' mm · ' + p.tunnel[0].toFixed(1) + '×' + p.tunnel[1].toFixed(1)],
    [zh ? '舌板与隧道间隙' : 'Tongue running clearance', p.clearance.toFixed(2) + ' mm'],
    [zh ? '舌板弯曲应力 根部 / 缺口' : 'Tongue bending, mouth / notch', m.sigma_tongue_mouth_MPa.toFixed(1) + ' / ' + m.sigma_tongue_notch_MPa.toFixed(1) + ' MPa'],
    [zh ? 'R 形卡扣外腿应变（上限）' : 'R-clip leg strain (limit)', (100 * m.rclip_strain).toFixed(2) + '% (' + (100 * m.strain_limit_frequent).toFixed(1) + '%)'],
    [zh ? '卡扣推入力' : 'Clip push-in force', m.rclip_push_force_N['0.3'].toFixed(1) + '–' + m.rclip_push_force_N['0.5'].toFixed(1) + ' N'],
    [zh ? '间隙导致的低头摆角 · 鼻尖' : 'Nose-down play · at the snout', m.play_rotation_deg.toFixed(2) + '° · ' + m.snout_drop_if_unshimmed_mm.toFixed(1) + ' mm'],
    [zh ? '修正头骨就位前移' : 'Corrected head seated forward', p.seat_offset_mm.toFixed(2) + ' mm']
  ];
  document.getElementById('j0tab').innerHTML = rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  document.getElementById('j0note').textContent = zh
    ? '材料取 Ultimaker PLA 数据表（XY 打印）：E = 2346.5 MPa，屈服应变 3.3%，弯曲强度 103 MPa。卡扣按 Bayer 卡扣设计手册：f = 0.67·ε·l²/h，频繁插拔按屈服应变的 70% 再乘 60%。鼻尖下沉可在舌尖顶面垫 0.1–0.2 mm 聚酯片消除。'
    : 'PLA from the Ultimaker TDS (XY): E = 2346.5 MPa, yield strain 3.3 %, flexural strength 103 MPa. Snap per the Bayer snap-joint guide: f = 0.67·ε·l²/h, frequent use at 60 % of 70 % of the yield strain. A 0.1–0.2 mm polyester shim on the tongue tip removes the snout drop.';
}

// ============================================================ print downloads (STL / zip written in the page)
/*SAVE_IMPL*/
let DL_OK = null;
SAVE.ready.then((x) => { DL_OK = !!x; if (SEL) renderCard(); }, () => { DL_OK = false; if (SEL) renderCard(); });
const BIN = {};
async function unpackJson(j) {
  const s = atob(j.b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  if (j.z !== 'deflate-raw') return u.buffer;
  if (typeof DecompressionStream === 'undefined') throw new Error(LANG === 'zh' ? '这个浏览器不能解压零件数据' : 'this browser cannot unpack the part data');
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
function inflateRaw(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error(LANG === 'zh' ? '这个浏览器不能解压零件数据' : 'this browser cannot unpack the part data');
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
function undelta(buf, off, nv, nt, ioff) {                        // full precision: 0.0001 mm steps, stored as differences
  const d = new Int32Array(buf, off, nv * 3); const P = new Float32Array(nv * 3); let x = 0, y = 0, z = 0;
  for (let i = 0; i < nv * 3; i += 3) { x += d[i]; y += d[i + 1]; z += d[i + 2]; P[i] = x * 1e-4; P[i + 1] = y * 1e-4; P[i + 2] = z * 1e-4; }
  const e = new Int32Array(buf, ioff, nt * 3); const I = new Uint32Array(nt * 3); let s = 0;
  for (let i = 0; i < nt * 3; i++) { s += e[i]; I[i] = s; }
  return { P, I };
}
function loadBin(bid) {
  const dl = META.dl[bid]; const f = dl.file;
  if (!BIN[bid]) BIN[bid] = fetch(f).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return /\.json$/.test(f) ? r.json().then(unpackJson) : r.arrayBuffer().then((b) => dl.z === 'deflate-raw' ? inflateRaw(b) : b); }).then((buf) => {
    const dv = new DataView(buf); const mg = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (mg !== 'CYNB' && mg !== 'CYN2') throw new Error('bad file');
    const hl = dv.getUint32(8, true); const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 12, hl))); const base = 12 + hl;
    if (mg === 'CYN2') { h.q = 0; h.parts.forEach((p) => { const r = undelta(buf, base + p.p, p.nv, p.nt, base + p.i); p.P = r.P; p.I = r.I; p.nf = p.nt; p.c = [0, 0, 0]; }); }
    else h.parts.forEach((p) => { p.P = new Int16Array(buf, base + p.p, p.nv * 3); p.I = new Uint32Array(buf, base + p.i, p.nf * 3); });
    return h;
  });
  BIN[bid].catch(() => { delete BIN[bid]; });
  return BIN[bid];
}
function stlOf(p, q) {
  const n = p.nf, P = p.P, I = p.I, c = p.c; const out = new ArrayBuffer(84 + 50 * n); const dv = new DataView(out); const u8 = new Uint8Array(out);
  const title = ('Cynthiacetus 1:10 ' + p.n + ' | print orientation | mm').replace(/[^\x20-\x7e]/g, '_').slice(0, 80);
  for (let i = 0; i < 80; i++) u8[i] = i < title.length ? title.charCodeAt(i) : 32;
  dv.setUint32(80, n, true); let o = 84;
  for (let t = 0; t < n; t++) {
    const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, d = I[3 * t + 2] * 3;
    const s = q || 1;                                              // q = 0: positions already in mm (full precision)
    const ax = c[0] + P[a] * s, ay = c[1] + P[a + 1] * s, az = c[2] + P[a + 2] * s, bx = c[0] + P[b] * s, by = c[1] + P[b + 1] * s, bz = c[2] + P[b + 2] * s;
    const cx = c[0] + P[d] * s, cy = c[1] + P[d + 1] * s, cz = c[2] + P[d + 2] * s;
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const v of [nx, ny, nz, ax, ay, az, bx, by, bz, cx, cy, cz]) { dv.setFloat32(o, v, true); o += 4; }
    dv.setUint16(o, 0, true); o += 2;
  }
  return u8;
}
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function deflateRaw(u8) {
  if (typeof CompressionStream === 'undefined') return null;
  try { const st = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(st).arrayBuffer()); } catch (e) { return null; }
}
async function makeZip(files) {
  const enc = new TextEncoder(); const chunks = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data); let comp = await deflateRaw(f.data), method = 8;
    if (!comp || comp.length >= f.data.length) { comp = f.data; method = 0; }
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, comp.length, true); lh.setUint32(22, f.data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, comp);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, method, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true); ch.setUint32(24, f.data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), name); off += 30 + name.length + comp.length;
  }
  const cd = central.reduce((a, x) => a + x.length, 0); const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cd, true); end.setUint32(16, off, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
let DL_BUSY = false;
async function doDownload(bid, idx) {
  if (DL_BUSY) return; const t = T[LANG]; const msg = document.getElementById('dl-msg'); DL_BUSY = true;
  document.querySelectorAll('#card .dl button').forEach((b) => (b.disabled = true)); if (msg) msg.textContent = t.dlbusy;
  try {
    const h = await loadBin(bid); const utf8 = (x) => new TextEncoder().encode(x); let blob, name;
    if (idx == null) {
      const files = h.parts.map((p) => ({ name: h.tag + '/' + p.n + '.stl', data: stlOf(p, h.q) })); files.push({ name: h.tag + '/README.txt', data: utf8(h.readme) });
      blob = await makeZip(files); name = h.tag + '_print_STL.zip';
    } else {
      const p = h.parts[idx]; const base = p.n.split('/').pop();
      if (SAVE.zipOnly) { blob = await makeZip([{ name: base + '.stl', data: stlOf(p, h.q) }, { name: 'README.txt', data: utf8(h.readme) }]); name = base + '.zip'; }
      else { blob = new Blob([stlOf(p, h.q)], { type: 'model/stl' }); name = base + '.stl'; }
    }
    await SAVE.save(name, blob); if (msg) msg.textContent = t.dlok + ' · ' + name;
  } catch (e) {
    const code = e && e.code; if (msg) msg.textContent = code === 'declined' ? '' : (code === 'unavailable' || code === 'not_granted') ? t.dlna : t.dlfail + ((e && (e.message || code)) || e);
  } finally { DL_BUSY = false; document.querySelectorAll('#card .dl button').forEach((b) => (b.disabled = false)); }
}
const KINDZ = { bone: ['骨', 'bone'], lock: ['锁件', 'lock'], disc: ['融合盘', 'plug'], bore: ['负体积', 'neg. vol.'], seg: ['整段（一体打印）', 'segment, one print'], rib: ['肋', 'rib'] };
function dlHtml(b) {
  const t = T[LANG]; const dl = META.dl && META.dl[b.id]; if (!dl) return '';
  const head = `<div class="dlh"><b>${t.dlh}</b><span>${dl.parts.length} × STL · ${(dl.stl_bytes / 1e6).toFixed(1)} MB</span></div>`;
  if (DL_OK === false) return `<div class="dl">${head}<p class="note">${t.dlna}</p></div>`;
  const lab = SAVE.zipOnly ? 'STL·zip' : 'STL';
  return `<div class="dl">${head}
    <button class="btn pri" data-dl="block" ${DL_OK ? '' : 'disabled'}>${t.dlblock} · ${t.zip}</button>
    <details><summary>${t.dlparts} (${dl.parts.length})</summary><ul class="dll">${dl.parts.map((p, i) =>
      `<li><span class="pn" title="${p[0]}">${p[0].replace('NegativeVolumes/', '↳ ').replace('LOCK_', '')}</span><span class="pk">${tr(KINDZ[p[2]] || [p[2], p[2]])}</span><button class="btn sm" data-dl="${i}" ${DL_OK ? '' : 'disabled'}>${lab}</button></li>`).join('')}</ul></details>
    <p class="note">${t.dlnote}</p><p class="note dlmsg" id="dl-msg" aria-live="polite"></p></div>`;
}

// ============================================================ block list + card
let SEL = null;
function renderList() {
  const host = document.getElementById('blocklist'); host.innerHTML = '';
  ['A', 'B', 'C'].forEach((mod) => {
    const bs = BLOCKS.filter((b) => b.module === mod); const mass = bs.reduce((s, b) => s + b.mass_g, 0);
    const wrap = document.createElement('div'); wrap.className = 'mod';
    wrap.innerHTML = `<h3><span class="sw" style="background:${MCOL[mod]}"></span>${tr(MODNAME[mod])} <small>${mass.toFixed(1)} g</small></h3>`;
    bs.forEach((b) => {
      const row = document.createElement('div'); row.className = 'blk' + (SEL === b.id ? ' sel' : ''); row.tabIndex = 0;
      const col = MODE === 'block' ? BCOL[b.id] : MCOL[mod];
      row.innerHTML = `<input type="checkbox" aria-label="${b.id}" ${SHOW[b.id] ? 'checked' : ''}><span class="sw" style="background:${col}"></span><span class="nm"><span class="id">${b.id}</span> ${LANG === 'zh' ? b.zh : b.en}</span><span class="g">${b.mass_g.toFixed(1)} g</span>`;
      const cb = row.querySelector('input');
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => { SHOW[b.id] = cb.checked; applyVis(); });
      row.addEventListener('click', () => select(b.id, true));
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(b.id, true); } });
      wrap.appendChild(row);
    });
    host.appendChild(wrap);
  });
}
const PLATE = (b) => 'Plates/' + b.id + '_' + b.en.split(' (')[0].replace(/ \+ /g, '_').replace(/ /g, '_').replace(/–/g, '-') + '_plate1.3mf';
function renderCard() {
  const c = document.getElementById('card'); if (!SEL) { c.hidden = true; return; }
  const b = BL[SEL]; const t = T[LANG]; c.hidden = false;
  const parts = b.lock_parts.length ? b.lock_parts.join(', ') : t.none; const hw = b.hardware.length ? b.hardware.join(', ') : t.none;
  c.innerHTML = `<h4>${b.id} · ${LANG === 'zh' ? b.zh : b.en}</h4><p>${tr(NOTE[b.id])}</p>
    <dl class="kv"><dt>${t.mass}</dt><dd>${b.mass_g.toFixed(2)} g</dd><dt>${t.size}</dt><dd>${b.extent_mm.map((x) => x.toFixed(1)).join(' × ')} mm</dd>
    <dt>${t.plates}</dt><dd>${t.plate1}</dd><dt>${t.parts}</dt><dd>${parts}</dd><dt>${t.hw}</dt><dd>${hw}</dd></dl>
    <div class="bones"><b>${t.bones} (${b.n_bones})</b>: ${b.bone_labels.join(', ') || t.none}</div>${dlHtml(b)}
    <p class="note">${t.draghint}</p>`;
  c.querySelectorAll('[data-dl]').forEach((x) => x.addEventListener('click', () => doDownload(b.id, x.dataset.dl === 'block' ? null : +x.dataset.dl)));
}
function bboxOf(id) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let any = false;
  meshes.forEach((m) => { if (m.block !== id || m.layer === 'bore') return; any = true; const o = offOf(m); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], m.lo[k] + o[k]); hi[k] = Math.max(hi[k], m.hi[k] + o[k]); } });
  return any ? [lo, hi] : null;
}
function select(id, fly) {
  SEL = id; meshes.forEach((m) => { if (m.layer === 'bone') m.emis = m.block === id ? [0.14, 0.11, 0.02] : [0, 0, 0]; });
  renderList(); renderCard(); dirty = true;
  if (fly && id) { const bb = bboxOf(id); if (!bb) return; const c = lerp(bb[0], bb[1], 0.5); const r = len(sub(bb[1], bb[0])) / 2;
    flyTo(c, mul(norm(sub(cam.eye, cam.target)), Math.max(60, fitDist(r) * 1.1))); }
}

// ============================================================ controls wiring
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => {
  MODE = b.dataset.mode; document.querySelectorAll('#modes button').forEach((x) => x.setAttribute('aria-pressed', x === b)); recolor();
}));
const exEl = document.getElementById('explode');
exEl.addEventListener('input', () => {
  EXPLODE_TARGET = +exEl.value; document.getElementById('explode-o').value = Math.round(EXPLODE_TARGET * 100) + '%';
  stopDemo();
  dirty = true;
});
function setLang(l) {
  LANG = l; try { localStorage.setItem('cyn-lang', l); } catch (e) {}
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  document.getElementById('lang-zh').setAttribute('aria-pressed', l === 'zh'); document.getElementById('lang-en').setAttribute('aria-pressed', l === 'en');
  document.querySelectorAll('[data-zh]').forEach((el) => { el.innerHTML = el.getAttribute('data-' + l); });
  document.getElementById('hud-l').textContent = (l === 'zh' ? '全长 ' : 'length ') + META.length_mm.toFixed(1) + ' mm · ' + (l === 'zh' ? '网格 50 mm · 拖动旋转，右键或双指平移' : 'grid 50 mm · drag to orbit, right-drag or two fingers to pan');
  if (!gl) loading.textContent = T[l].nogl;
  renderDemos(); renderJ0(); renderRibs(); renderList(); renderCard(); setStep(DEMO ? DEMO.step : -1); updUndo();
}
document.getElementById('lang-zh').addEventListener('click', () => setLang('zh'));
document.getElementById('lang-en').addEventListener('click', () => setLang('en'));

// ============================================================ render loop
let VP = new Float32Array(16);
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true; }
}
new ResizeObserver(resize).observe(canvas.parentElement);
function draw() {
  const w = canvas.width, h = canvas.height; gl.viewport(0, 0, w, h);
  gl.clearColor(BG[0], BG[1], BG[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const r = len(sub(cam.eye, cam.target));
  VP = mmul(perspective(FOV, w / h, Math.max(0.5, r / 200), r * 12 + 2000), lookAt(cam.eye, cam.target, [0, 0, 1]));
  // grid
  gl.useProgram(LINE); gl.uniformMatrix4fv(LINE.u.uVP, false, VP); gl.uniform4f(LINE.u.uC, GRIDC[0], GRIDC[1], GRIDC[2], 1);
  const lp = gl.getAttribLocation(LINE, 'aPos'); gl.enableVertexAttribArray(lp); gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.LINES, 0, gridN);
  // meshes
  gl.useProgram(PRG); const u = PRG.u;
  gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uEye, cam.eye);
  const dark = isDark(); gl.uniform3fv(u.uSky, dark ? [0.78, 0.8, 0.84] : [1, 1, 1]); gl.uniform3fv(u.uGround, dark ? [0.3, 0.31, 0.33] : [0.55, 0.57, 0.6]);
  gl.uniform3fv(u.uL1, norm([0.8, -1.0, 1.6])); gl.uniform3fv(u.uL2, norm([-1, 0.8, -0.4]));
  const aP = gl.getAttribLocation(PRG, 'aPos'), aN = gl.getAttribLocation(PRG, 'aNor'), aC = gl.getAttribLocation(PRG, 'aCol');
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN); gl.enableVertexAttribArray(aC);
  meshes.forEach((m) => {
    if (!m.visible || !m.count) return; const o = offOf(m);
    gl.uniform3f(u.uOff, o[0], o[1], o[2]); gl.uniform1f(u.uVC, m.vc); gl.uniform3fv(u.uCol, m.col); gl.uniform3fv(u.uEmis, m.emis); gl.uniform1f(u.uMetal, m.metal);
    { const R = rotOf(m); gl.uniformMatrix3fv(u.uRot, false, R.m); gl.uniform3fv(u.uPiv, R.p); }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bp); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bn); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.bc); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.bi); gl.drawElements(gl.TRIANGLES, m.count, m.itype, 0);
  });
}
function frame(now) {
  requestAnimationFrame(frame);
  let moving = false;
  if (camAnim) { const t = ease((now - camAnim.s) / camAnim.d); cam.eye = lerp(camAnim.e0, camAnim.e1, t); cam.target = lerp(camAnim.t0, camAnim.t1, t); if (t >= 1) camAnim = null; moving = true; }
  if (Math.abs(EXPLODE_TARGET - EXPLODE) > 1e-4) { EXPLODE += (EXPLODE_TARGET - EXPLODE) * 0.16; moving = true; } else EXPLODE = EXPLODE_TARGET;
  if (tickDemo(now)) moving = true;
  for (const b in USER_T) { const c = USER[b] || ZERO, t = USER_T[b], d = sub(t, c); if (len(d) > 0.02) { USER[b] = add(c, mul(d, 0.2)); moving = true; } else USER[b] = t.slice(); }
  for (const k in groups) { const g = groups[k]; g.off = add(mul(g.explode, EXPLODE), g.anim); }
  if (gl && (dirty || moving)) { draw(); dirty = false; }
}
resize();
{ const jw = document.getElementById('jaw'), jo = document.getElementById('jaw-o');
  if (jw && JAW) {
    jw.min = JAW.rom[0]; jw.max = JAW.rom[1]; jw.value = 0; jo.value = JAW.occ !== undefined ? (LANG === 'zh' ? '张口 ' : 'gape ') + (0 - JAW.occ) + '°' : '0°';
    jw.addEventListener('input', () => { JAWV = +jw.value; if (groups.A2) groups.A2.rot = JAWV; jo.value = (JAW.occ !== undefined ? (LANG === 'zh' ? '张口 ' : 'gape ') + (JAWV - JAW.occ) : (JAWV > 0 ? '+' : '') + JAWV) + '°'; dirty = true; });
  } else if (jw) jw.closest('.range').hidden = true; }
{ const [t0, o0] = CAMS.side(); setCam(t0, o0); }
applyVis(); applyTheme(); setLang(LANG);
if (gl) loading.hidden = true;
requestAnimationFrame(frame);
window.__pick = (x, y) => { const u = pick(x, y); return u ? u.block : null; };
window.__viewer = {
  setMode: (m) => document.querySelector(`#modes [data-mode="${m}"]`).click(),
  cam: (c) => { const [t, o] = CAMS[c](); setCam(t, o); },
  camRaw: (t, o) => setCam(t, o),
  explode: (v) => { EXPLODE = EXPLODE_TARGET = v; dirty = true; },
  demoAt: (i, sec) => { startDemo(DEMOS[i]); DEMO.s = performance.now() - sec * 1000; camAnim = null; setCam(DEMOS[i].focus[0], DEMOS[i].focus[1]); },
  layer: (k, v) => { LAYER[k] = v; document.getElementById('L-' + k).checked = v; applyVis(); },
  jaw: (deg) => { const jw = document.getElementById('jaw'); jw.value = deg; jw.dispatchEvent(new Event('input')); },
  show: (id, v) => { SHOW[id] = v; applyVis(); },
  select: (id) => select(id, false),
  lang: setLang,
  drag: (id, d) => { USER_T[id] = add(USER_T[id] || ZERO, d); USER[id] = USER_T[id].slice(); UNDO.push({ b: id, from: sub(USER_T[id], d), to: USER_T[id].slice() }); updUndo(); dirty = true; },
  undo, resetAll, stopDemo,
  ribView: (i, v, dist) => { const d = DEMOS[i]; const c = RC[d.tag]; const sd = c.side === 'L' ? 1 : -1; const p = d.focus[0]; setCam(p, mul(norm([sd * v[0], v[1], v[2]]), dist)); },
  dlTest: async (bid, idx) => { const h = await loadBin(bid); const p = h.parts[idx || 0]; return { n: p.n, bytes: stlOf(p, h.q).length, parts: h.parts.length, zip: (await makeZip([{ name: 'a.stl', data: stlOf(p, h.q) }])).size }; }
};
})();
