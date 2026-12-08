const vertexSource = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 position;
layout(location=1) in uint part;
uniform vec3 center, right, up, forward, scale;
uniform float pointSize;
out vec3 tint;
uint scramble(uint value) {
  value ^= value >> 16u;
  value *= 0x7feb352du;
  value ^= value >> 15u;
  return value;
}
void main() {
  vec3 d = position - center;
  float depth = dot(d, forward) * scale.z;
  gl_Position = vec4(dot(d, right)*scale.x, dot(d, up)*scale.y, -depth, 1.0);
  gl_PointSize = pointSize;
  float k = float(scramble(part + 1u) & 1023u) / 1023.0;
  vec3 low = vec3(.27,.65,.80), middle = vec3(.78,.88,.70), high = vec3(1.0,.65,.32);
  tint = (k < .5 ? mix(low,middle,2.0*k) : mix(middle,high,2.0*k-1.0)) * (.78+.20*depth);
}`;

const fragmentSource = `#version 300 es
precision mediump float;
in vec3 tint;
out vec4 outputColor;
void main() {
  vec2 cursor = gl_PointCoord * 2.0 - 1.0;
  if (dot(cursor,cursor) > 1.0) discard;
  outputColor = vec4(tint,1.0);
}`;

const clamp = (value, min, max) => Math.max(min,Math.min(max,value));
const axis = i => [0,1,2].map(j=>+(i===j));
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix = (a,b,x,y) => a.map((value,i)=>value*x+b[i]*y);

function shader(gl, type, code) {
  const compiled=gl.createShader(type);
  gl.shaderSource(compiled,code);
  gl.compileShader(compiled);
  if (!gl.getShaderParameter(compiled,gl.COMPILE_STATUS)) {
    const message=gl.getShaderInfoLog(compiled);
    gl.deleteShader(compiled);
    throw new Error(message);
  }
  return compiled;
}

function fieldProgram(gl) {
  const vertex=shader(gl,gl.VERTEX_SHADER,vertexSource);
  const fragment=shader(gl,gl.FRAGMENT_SHADER,fragmentSource);
  const program=gl.createProgram();
  gl.attachShader(program,vertex);
  gl.attachShader(program,fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    const message=gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

export function createNativeField(canvas, {onError} = {}) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if (!gl) throw new Error('WebGL 2 is required for the native point field.');
  const program=fieldProgram(gl);
  gl.useProgram(program);
  const uniforms=Object.fromEntries(['center','right','up','forward','scale','pointSize']
    .map(key=>[key,gl.getUniformLocation(program,key)]));
  const vao=gl.createVertexArray(), positionBuffer=gl.createBuffer(), partBuffer=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,positionBuffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,partBuffer);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribIPointer(1,1,gl.UNSIGNED_SHORT,0,0);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.055,.115,.128,1);

  let count=0, parts=[], ranges=null, extent=[1,1,1], center=[0,0,0], length=1;
  let baseRight=[1,0,0], baseUp=[0,0,1], baseForward=[0,-1,0];
  let yaw=.12, pitch=.17, zoom=1, request=0;
  const pointers=new Map(), handlers=new AbortController();
  let pinch=0, gesture=0;
  const {signal}=handlers;

  function draw() {
    request=0;
    const {width,height}=canvas.getBoundingClientRect();
    if (!width||!height) return;
    const density=Math.min(1.4,window.devicePixelRatio || 1);
    const w=Math.round(width*density), h=Math.round(height*density);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w;
      canvas.height=h;
    }
    gl.viewport(0,0,w,h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!count || gl.isContextLost()) return;
    const right=mix(baseRight,baseForward,Math.cos(yaw),-Math.sin(yaw));
    const level=mix(baseForward,baseRight,Math.cos(yaw),Math.sin(yaw));
    const up=mix(baseUp,level,Math.cos(pitch),-Math.sin(pitch));
    const forward=mix(level,baseUp,Math.cos(pitch),Math.sin(pitch));
    const aspect=w/h;
    const span=Math.max(length/aspect,extent.reduce((sum,value,i)=>sum+value*Math.abs(baseUp[i]),0),length*.32)*.6/zoom;
    gl.uniform3fv(uniforms.center,center);
    gl.uniform3fv(uniforms.right,right);
    gl.uniform3fv(uniforms.up,up);
    gl.uniform3fv(uniforms.forward,forward);
    gl.uniform3f(uniforms.scale,1/(span*aspect),1/span,1/(.61*Math.hypot(...extent)));
    gl.uniform1f(uniforms.pointSize,count>=10000000?.95*density:1.2*density);
    if (ranges) {
      for (const [start,points] of ranges) gl.drawArrays(gl.POINTS,start,points);
    } else gl.drawArrays(gl.POINTS,0,count);
  }

  function repaint() {
    if (!request) request=requestAnimationFrame(draw);
  }

  function reset() {
    yaw=.12; pitch=.17; zoom=1;
    repaint();
  }

  function orbit(dx,dy) {
    yaw-=dx*.006;
    pitch=clamp(pitch+dy*.005,-1.48,1.48);
    repaint();
  }

  function zoomBy(factor) {
    if (!Number.isFinite(factor) || factor<=0) return;
    zoom=clamp(zoom*factor,.32,12);
    repaint();
  }

  function distance() {
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }

  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    canvas.setPointerCapture(event.pointerId);
    if (pointers.size>1) pinch=distance();
  },{signal});
  canvas.addEventListener('pointermove',event=>{
    const current=pointers.get(event.pointerId);
    if (!current) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size===1) orbit(event.clientX-current.x,event.clientY-current.y);
    else {
      const next=distance();
      zoomBy(pinch>4?next/pinch:1);
      pinch=next;
    }
  },{signal});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,event=>{
      pointers.delete(event.pointerId);
      pinch=pointers.size>1?distance():0;
    },{signal});
  }
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    if (gesture || pointers.size>1) return;
    const dx=event.deltaY*(event.deltaMode===0?1:event.deltaMode===1?16:120);
    zoomBy(Math.exp(clamp(-dx*.006,-1,1)));
  },{signal,passive:false});
  for (const type of ['gesturestart','gesturechange','gestureend']) {
    canvas.addEventListener(type,event=>{
      event.preventDefault();
      if (type==='gesturestart') gesture=1;
      else if (type==='gestureend') gesture=0;
      else if (gesture && Number.isFinite(event.scale) && event.scale>0) {
        if (pointers.size<2) zoomBy(event.scale/gesture);
        gesture=event.scale;
      }
    },{signal,passive:false});
  }
  canvas.addEventListener('keydown',event=>{
    const steps={ArrowLeft:[-14,0],ArrowRight:[14,0],ArrowUp:[0,-14],ArrowDown:[0,14]};
    const step=steps[event.key];
    if (step) orbit(...step);
    else if (event.key==='+' || event.key==='=') zoomBy(1.2);
    else if (event.key==='-') zoomBy(1/1.2);
    else if (event.key==='0') reset();
    else return;
    event.preventDefault();
  },{signal});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    onError?.(new Error('The point field lost its graphics context.'));
  },{signal});
  const resize=new ResizeObserver(repaint);
  resize.observe(canvas);

  function setData({positions,parts:groups,bounds,count:points}) {
    if (gl.isContextLost()) throw new Error('The point field graphics context is unavailable.');
    if (!(positions instanceof Float32Array) || positions.length!==points*3) throw new Error('Invalid field point buffer.');
    const labels=new Uint16Array(points);
    let offset=0;
    for (const [i,part] of groups.entries()) {
      if (part.start!==offset || part.count<1 || offset+part.count>points) throw new Error('Invalid point group range.');
      labels.fill(i,offset,offset+=part.count);
    }
    if (offset!==points) throw new Error('Incomplete point groups.');
    gl.bindBuffer(gl.ARRAY_BUFFER,positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,partBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,labels,gl.STATIC_DRAW);
    if (gl.getError()!==gl.NO_ERROR) throw new Error('The GPU could not allocate the full point buffers.');
    count=points;
    parts=groups;
    ranges=null;
    extent=bounds.max.map((max,i)=>max-bounds.min[i]);
    center=bounds.max.map((max,i)=>(max+bounds.min[i])/2);
    length=Math.max(...extent);
    const longAxis=extent.indexOf(length);
    baseRight=axis(longAxis);
    baseUp=axis(longAxis===2?1:2);
    baseForward=cross(baseRight,baseUp);
    reset();
  }

  function selectMeshes(ids) {
    ranges=ids?[]:null;
    let visible=0;
    if (ids) {
      for (const part of parts) {
        if (!ids.has(part.mesh)) continue;
        const last=ranges.at(-1);
        if (last && last[0]+last[1]===part.start) last[1]+=part.count;
        else ranges.push([part.start,part.count]);
        visible+=part.count;
      }
    }
    repaint();
    return ids?visible:count;
  }

  function dispose() {
    handlers.abort();
    resize.disconnect();
    if (request) cancelAnimationFrame(request);
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(positionBuffer);
    gl.deleteBuffer(partBuffer);
    gl.deleteProgram(program);
  }
  return {setData,selectMeshes,reset,repaint,dispose};
}
