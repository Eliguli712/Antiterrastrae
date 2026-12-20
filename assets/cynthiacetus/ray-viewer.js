import {
  ACESFilmicToneMapping, Box3, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils, MeshPhysicalMaterial,
  OrbitControls, PerspectiveCamera, Plane, ProceduralEquirectTexture, Scene, Vector3, WebGLPathTracer,
  WebGLRenderer, GLTFLoader, GenerateMeshBVHWorker
} from './ray-engine.js?v=20261214';
import {installRayDenoiser} from './ray-display.js';
import {anatomyRegion, boneRamps, fittingColours} from './ray-anatomy-palette.js';

const defaultAsset = {url: new URL('./ray-assembly.glb', import.meta.url).href, orientation: [-90, 0, 90], anatomyPalette: true};
const materialNames = new Set(['bone', 'metal', 'clear', 'opal', 'lapis']);
const rayGLBLoader = new GLTFLoader();
const degrees = MathUtils.degToRad;

const studioLights = [
  {normal: new Vector3(-0.66, 0.63, 0.42).normalize(), radius: 0.48, intensity: 15, tint: [1, 0.94, 0.82]},
  {normal: new Vector3(0.56, 0.38, -0.74).normalize(), radius: 0.32, intensity: 12, tint: [0.72, 0.85, 1]},
  {normal: new Vector3(0.9, 0.18, 0.2).normalize(), radius: 0.28, intensity: 5.5, tint: [0.93, 0.95, 1]}
];

function buildLighting() {
  const environment = new ProceduralEquirectTexture(256, 128);
  const direction = new Vector3();
  environment.generationCallback = (spherical, uv, dimensions, color) => {
    direction.setFromSpherical(spherical);
    const ambient = 0.13 + 0.46 * Math.max(direction.y, 0);
    color.setRGB(ambient * 0.92, ambient, ambient * 1.04);
    for (const lamp of studioLights) {
      const edge = Math.cos(lamp.radius);
      const amount = lamp.intensity * MathUtils.smoothstep(direction.dot(lamp.normal), edge, edge + 0.024);
      color.r += amount * lamp.tint[0];
      color.g += amount * lamp.tint[1];
      color.b += amount * lamp.tint[2];
    }
  };
  environment.update();
  return environment;
}

function buildBackdrop() {
  const backdrop = new ProceduralEquirectTexture(96, 48);
  const direction = new Vector3();
  backdrop.generationCallback = (spherical, uv, dimensions, color) => {
    direction.setFromSpherical(spherical);
    const horizon = 1 - Math.min(1, Math.abs(direction.y) * 1.5);
    const lateral = 0.5 + 0.5 * direction.x;
    color.setRGB(.002+.006*horizon,.004+.014*horizon,.017+.035*horizon+.009*lateral);
  };
  backdrop.update();
  return backdrop;
}

function fittedCameraPosition(bounds, direction, camera) {
  const right = new Vector3(0, 1, 0).cross(direction).normalize();
  const up = direction.clone().cross(right);
  const tangent = Math.tan(degrees(camera.fov) / 2);
  const halfHeight = 0.76 * tangent;
  const halfWidth = 0.83 * tangent * camera.aspect;
  let distance = 0.5;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const corner = new Vector3(x, y, z);
        const depthOffset = corner.dot(direction);
        distance = Math.max(distance, depthOffset + Math.abs(corner.dot(right)) / halfWidth,
          depthOffset + Math.abs(corner.dot(up)) / halfHeight);
      }
    }
  }
  return direction.clone().multiplyScalar(distance);
}

function tracedSection(tracer, transparentBackdrop) {
  const shader = tracer._pathTracer.material;
  const uniforms = {clipHeight: {value: 0}, discardSide: {value: 0}};
  const signature = 'int traceScene(';
  const call = 'bool hit = bvhIntersectFirstHit( bvh, ray.origin, ray.direction, surfaceHit.faceIndices, surfaceHit.faceNormal, surfaceHit.barycoord, surfaceHit.side, surfaceHit.dist );';
  if (!shader.fragmentShader.includes(signature) || !shader.fragmentShader.includes(call)) {
    throw new Error('The installed ray tracer is incompatible with the section shader.');
  }

  shader.fragmentShader = shader.fragmentShader
    .replace(signature, 'uniform float clipHeight;\nuniform float discardSide;\n' + signature)
    .replace(call, `
      // Intersect each primary and secondary ray with the retained half-space before the BVH.
      float advance = 0.0;
      vec3 traceStart = ray.origin;
      if (discardSide != 0.0 && (traceStart.y - clipHeight) * discardSide > 0.0) {
        float crossingSpeed = ray.direction.y * discardSide;
        if (crossingSpeed >= 0.0) return NO_HIT;
        advance = (clipHeight - traceStart.y) / ray.direction.y + 1e-6;
        traceStart += ray.direction * advance;
      }
      bool hit = bvhIntersectFirstHit( bvh, traceStart, ray.direction, surfaceHit.faceIndices, surfaceHit.faceNormal, surfaceHit.barycoord, surfaceHit.side, surfaceHit.dist );
      if (hit && discardSide != 0.0) {
        float y = traceStart.y + surfaceHit.dist * ray.direction.y;
        if ((y - clipHeight) * discardSide > 0.0) hit = false;
      }
      surfaceHit.dist += advance;
    `);
  if (transparentBackdrop) {
    // Only rays that miss the specimen show the independently animated water.
    // Secondary transmission rays retain the studio backdrop used by clear resin.
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor.a = backgroundAlpha;',
      'gl_FragColor.a = state.firstRay ? backgroundAlpha : 1.0;'
    );
  }
  Object.assign(shader.uniforms, uniforms);
  shader.needsUpdate = true;
  return uniforms;
}

function colourAnatomy(root) {
  const parts = new Map();
  const ranges = new Map();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const region = anatomyRegion(mesh.name);
    const hasOriginalColours = mesh.geometry.hasAttribute('color');
    parts.set(mesh, {region, hasOriginalColours});
    if (!Object.hasOwn(boneRamps, region)) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if (ranges.has(region)) ranges.get(region).union(box);
    else ranges.set(region, box);
  });

  const colours = Object.fromEntries(Object.entries(boneRamps).map(([region, ramp]) =>
    [region, ramp.map(hex => new Color(hex))]));
  const midline = ranges.get('spine')?.getCenter(new Vector3()).z ?? 0;
  const point = new Vector3();
  const colour = new Color();
  for (const [mesh, {region}] of parts) {
    const ramp = colours[region];
    if (!ramp) continue;
    const bounds = ranges.get(region);
    // The oriented V4 mount runs tail-to-head along X, ventral-to-dorsal
    // along Y, and transversely along Z. Both limbs use the same lateral ramp.
    const axis = region === 'spine' ? 'x' : 'y';
    const span = bounds.max[axis] - bounds.min[axis];
    const lateralLimit = Math.max(Math.abs(bounds.min.z - midline), Math.abs(bounds.max.z - midline));
    const position = mesh.geometry.getAttribute('position');
    const values = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const fraction = region === 'limbs' ? Math.abs(point.z - midline) / lateralLimit :
        (point[axis] - bounds.min[axis]) / span;
      const scaled = MathUtils.clamp(fraction, 0, 1) * (ramp.length - 1);
      const stop = Math.min(Math.floor(scaled), ramp.length - 2);
      colour.copy(ramp[stop]).lerp(ramp[stop + 1], scaled - stop).toArray(values, 4 * i);
      values[4 * i + 3] = 1;
    }
    mesh.geometry.setAttribute('color', new Float32BufferAttribute(values, 4));
  }
  return parts;
}

function setFinish(entry, name) {
  const {material, original, vertexColors, region} = entry;
  material.setValues({
    color: original.color ?? new Color(0xd4c7ac),
    map: original.map ?? null,
    normalMap: original.normalMap ?? null,
    roughnessMap: original.roughnessMap ?? null,
    metalnessMap: original.metalnessMap ?? null,
    vertexColors,
    roughness: original.roughness ?? 0.52,
    metalness: original.metalness ?? 0,
    transmission: 0,
    thickness: 0,
    ior: 1.5,
    iridescence: 0,
    clearcoat: 0,
    clearcoatRoughness: 0,
    attenuationDistance: Infinity,
    attenuationColor: new Color(0xffffff)
  });
  if (name === 'anatomy' || name === 'metal' || name === 'clear' || name === 'lapis') {
    material.setValues({map: null, normalMap: null, roughnessMap: null, metalnessMap: null, vertexColors: false});
  }
  if(name==='lapis'){
    material.setValues({color:new Color(0x629ee1),metalness:.46,roughness:.16,
      clearcoat:.69,clearcoatRoughness:.11,ior:1.54,iridescence:.21,iridescenceIOR:1.38});
  }else if (name === 'anatomy' && region) {
    const isBone = Object.hasOwn(boneRamps, region);
    material.setValues({
      color: new Color(isBone ? '#ffffff' : fittingColours[region]),
      roughness: isBone ? 0.58 : 0.48,
      metalness: isBone ? 0 : 0.16,
      vertexColors: isBone
    });
  } else if (name === 'metal') {
    material.setValues({color: new Color(0xc9d5df), metalness: 1, roughness: 0.15});
  } else if (name === 'clear') {
    material.setValues({
      color: new Color(0xffffff), metalness: 0, roughness: 0.021,
      // A transparent thin shell works with the surface scans and their open cuts.
      transmission: 1, ior: 1.49, thickness: 0, attenuationDistance: Infinity
    });
  } else if (name === 'opal') {
    material.setValues({
      color: original.color?.clone().lerp(new Color(0x9fbfc6), 0.48) ?? new Color(0xb5d1d7),
      roughnessMap: null, metalnessMap: null,
      roughness: 0.18, metalness: 0.33, ior: 1.52,
      // The thin film supplies angle-dependent reflections without a second coat.
      iridescence: 1, iridescenceIOR: 1.31, iridescenceThicknessRange: [145, 420]
    });
  }
  material.needsUpdate = true;
}

function readAsset(asset) {
  if (!asset) return defaultAsset;
  if (typeof asset === 'string') return {url: new URL(asset, document.baseURI).href};
  return asset.blob ? asset : {...asset, url: new URL(asset.url, document.baseURI).href};
}

export function mountRayViewer(host, options = {}) {
  const asset = readAsset(options.asset);
  const hybrid = options.interactivePreview === true;
  const clippingPlane = new Plane(new Vector3(0, -1, 0), 0);
  const supportsMaterial = name => materialNames.has(name) || (asset.anatomyPalette && name === 'anatomy');
  let finish = supportsMaterial(options.material) ? options.material : (asset.anatomyPalette ? 'anatomy' : 'bone');
  let sectionFraction = options.section ?? null;
  let sectionSide = options.sectionSide === 'above' ? 'above' : 'below';
  let targetSamples = options.targetSamples ?? 24;
  let renderer, tracer, controls, camera, observer, visibility, section, contextLost, resizeFrame, buildWorker;
  let environment, backdrop, renderId, world, container, heightMin, heightMax, bounds, initialDirection;
  let killed = false, compiled = false, onScreen = true, userMoved = false;
  let pixelBudget = hybrid ? 780000 : 480000;
  let displayBudget = 1_650_000;
  let settleTimer, interacting = false, cooling = false;
  let updateDenoiser;
  let viewport = {width: 0, height: 0, ratio: 0};
  let triangles = 0, parts = 0;
  let lastReported = -1;
  let lastPhase;
  let checkedNativeUpload=false;
  const ownedGeometries = new Set();
  const ownedTextures = new Set();
  const sourceMaterials = new Set();
  const finishes = new Map();
  const abort = new AbortController();
  const status = (phase, error) => options.onStatus?.({
    phase, samples: phase === 'moving' ? 0 : Math.floor(tracer?.samples ?? 0), targetSamples, triangles, error
  });

  function draw() {
    renderId = undefined;
    if (!compiled || killed || !onScreen || !renderer.domElement.isConnected) return;
    if (hybrid && (interacting || cooling)) {
      renderer.render(world, camera);
      if (lastPhase !== 'moving') status('moving');
      lastReported = 0;
      lastPhase = 'moving';
      return;
    }
    controls.update();
    tracer.pausePathTracing = hybrid && tracer.samples >= targetSamples;
    updateDenoiser?.(tracer.samples);
    tracer.renderSample();
    if (asset.fullResolution && !checkedNativeUpload) {
      checkedNativeUpload=true;
      const gl=renderer.getContext();
      if (gl.getError()!==gl.NO_ERROR) {
        status('error', 'The GPU could not allocate the full native ray scene.');
        dispose();
        return;
      }
    }
    const pass = Math.floor(tracer.samples);
    const complete = pass >= targetSamples && (!hybrid || tracer._quad.material.opacity >= 1);
    const phase = complete ? 'ready' : 'tracing';
    if (pass !== lastReported || phase !== lastPhase) {
      lastReported = pass;
      lastPhase = phase;
      status(phase);
    }
    if (!complete) schedule();
  }

  function schedule() {
    if (!renderId && compiled && !killed && onScreen) renderId = requestAnimationFrame(draw);
  }

  function waitForStillView() {
    clearTimeout(settleTimer);
    cooling = true;
    settleTimer = setTimeout(() => {
      cooling = false;
      schedule();
    }, 140);
  }

  function restart(preview = false) {
    if (!compiled || killed) return;
    if (hybrid && preview) waitForStillView();
    lastReported = -1;
    tracer.reset();
    schedule();
  }

  function applySection() {
    if (!section) return;
    section.discardSide.value = sectionFraction === null ? 0 : sectionSide === 'above' ? -1 : 1;
    section.clipHeight.value = sectionFraction === null ? 0 : MathUtils.lerp(heightMin, heightMax, sectionFraction);
    if (hybrid) {
      const discard = section.discardSide.value;
      clippingPlane.normal.set(0, -discard, 0);
      clippingPlane.constant = section.clipHeight.value * discard;
      renderer.localClippingEnabled = discard !== 0;
    }
  }

  function setSection(fraction, side = sectionSide) {
    sectionFraction = fraction === null || !Number.isFinite(Number(fraction)) ? null : MathUtils.clamp(Number(fraction), 0, 1);
    sectionSide = side === 'above' ? 'above' : 'below';
    applySection();
    restart(true);
  }

  function setMaterial(name) {
    if (!supportsMaterial(name) || name === finish) return;
    finish = name;
    for (const entry of finishes.values()) setFinish(entry, name);
    if (compiled) {
      tracer.updateMaterials();
      restart(true);
    }
  }

  function resetCamera() {
    if (!controls) return;
    userMoved = false;
    controls.target.set(0, 0, 0);
    camera.position.copy(fittedCameraPosition(bounds, initialDirection, camera));
    controls.update();
    restart(true);
  }

  function setTargetSamples(samples) {
    if (!Number.isFinite(samples)) return;
    targetSamples = MathUtils.clamp(Math.round(samples), 4, 128);
    status(tracer?.samples >= targetSamples && (!hybrid || tracer._quad.material.opacity >= 1) ? 'ready' : 'tracing');
    schedule();
  }

  function resize() {
    if (!renderer || killed) return;
    const {width, height} = host.getBoundingClientRect();
    if (!width || !height) return;
    const w = Math.round(width), h = Math.round(height);
    const pixelRatio = Math.min(window.devicePixelRatio, hybrid ? 2 : 1.25,
      Math.sqrt((hybrid ? displayBudget : pixelBudget) / (w * h)));
    if (w === viewport.width && h === viewport.height && pixelRatio === viewport.ratio) return;
    viewport = {width: w, height: h, ratio: pixelRatio};
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    tracer.renderScale = hybrid ? Math.min(1, Math.sqrt(pixelBudget / (w * h)) / pixelRatio) : 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!userMoved) {
      camera.position.copy(fittedCameraPosition(bounds, initialDirection, camera));
      controls.update();
    }
    if (compiled) {
      tracer.updateCamera();
      restart();
    }
  }

  function keyOrbit(event) {
    if (!compiled || killed || event.target !== host) return;
    const adjustYaw = {ArrowLeft: -8, ArrowRight: 8};
    const adjustPitch = {ArrowUp: -6, ArrowDown: 6};
    const scaleRange = {'+': 0.87, '=': 0.87, '-': 1.15};
    const yaw = adjustYaw[event.key] ?? 0;
    const pitch = adjustPitch[event.key] ?? 0;
    const scale = scaleRange[event.key] ?? 1;
    if (!yaw && !pitch && scale === 1 && event.key !== 'Home') return;
    event.preventDefault();
    if (event.key === 'Home') {
      resetCamera();
      return;
    }
    userMoved = true;
    const offset = camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(new Vector3(0, 1, 0), degrees(yaw));
    if (pitch) {
      const tangent = new Vector3(0, 1, 0).cross(offset).normalize();
      const changed = offset.clone().applyAxisAngle(tangent, degrees(pitch));
      if (Math.abs(changed.y / changed.length()) < 0.98) offset.copy(changed);
    }
    offset.setLength(MathUtils.clamp(offset.length() * scale, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset);
    controls.update();
    restart(true);
  }

  function dispose() {
    if (killed) return;
    killed = true;
    abort.abort();
    buildWorker?.dispose();
    buildWorker=undefined;
    clearTimeout(settleTimer);
    if (renderId) cancelAnimationFrame(renderId);
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    observer?.disconnect();
    visibility?.disconnect();
    host.removeEventListener('keydown', keyOrbit);
    controls?.dispose();
    if (contextLost) renderer?.domElement.removeEventListener('webglcontextlost', contextLost);
    if (tracer) tracer.dispose();
    if (environment) environment.dispose();
    if (backdrop) backdrop.dispose();
    for (const geometry of ownedGeometries) geometry.dispose();
    for (const material of sourceMaterials) material.dispose();
    for (const texture of ownedTextures) texture.dispose();
    for (const entry of finishes.values()) entry.material.dispose();
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    }
  }

  async function load() {
    status('loading');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', {alpha: hybrid, antialias: hybrid, powerPreference: 'high-performance'});
    if (!context?.getExtension('EXT_color_buffer_float')) {
      context?.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error('Ray tracing requires WebGL 2 with floating-point color buffers.');
    }
    const info = context.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    const software = /swiftshader|llvmpipe|software rasterizer|softpipe/i.test(gpu);
    if (asset.fullResolution && (software || context.getParameter(context.MAX_TEXTURE_SIZE)<8192
      || (navigator.deviceMemory && navigator.deviceMemory<8))) {
      context.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error('The GPU limits are below the full native ray-scene requirements.');
    }
    if (asset.fullResolution) {
      pixelBudget=280000;
      displayBudget=960000;
    } else if (software) {
      pixelBudget = hybrid ? 48000 : 39000;
      displayBudget = 240000;
    } else if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) {
      pixelBudget = 225000;
      displayBudget = 500000;
    }
    renderer = new WebGLRenderer({canvas, context, antialias: hybrid, alpha: hybrid});
    if (hybrid) renderer.setClearAlpha(0);
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
      console.warn('Cynthiacetus path tracing shader', gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment));
      queueMicrotask(() => {
        if (!killed) {
          status('error', 'The graphics driver could not compile the ray tracing shader.');
          dispose();
        }
      });
    };
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('aria-hidden', 'true');
    contextLost = event => {
      event.preventDefault();
      if (!killed) {
        status('error', 'The ray tracing graphics context was lost.');
        dispose();
      }
    };
    canvas.addEventListener('webglcontextlost', contextLost);
    host.append(canvas);

    const response = asset.blob ?? await fetch(asset.url, {signal: abort.signal});
    if (!asset.blob && !response.ok) throw new Error(`Ray geometry could not be loaded (HTTP ${response.status}).`);
    const gltfBase = asset.blob || asset.url.startsWith('blob:') ? document.baseURI : new URL('.', asset.url).href;
    const geometryBuffer = await response.arrayBuffer();
    abort.signal.throwIfAborted();
    const gltf = await rayGLBLoader.parseAsync(geometryBuffer, gltfBase);
    if (killed) {
      gltf.scene.traverse(mesh => {
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
      return;
    }
    gltf.scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      ownedGeometries.add(mesh.geometry);
      for (const material of [mesh.material].flat()) {
        sourceMaterials.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) ownedTextures.add(value);
      }
    });
    status('compiling');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (killed) return;

    world = new Scene();
    backdrop = buildBackdrop();
    world.background = hybrid ? null : backdrop;
    environment = buildLighting();
    world.environment = environment;
    world.environmentIntensity = 0.9;
    container = new Group();
    const oriented = new Group();
    const rotation = asset.orientation ?? [0, 0, 0];
    oriented.rotation.set(...rotation.map(degrees));
    oriented.add(gltf.scene);
    container.add(oriented);
    world.add(container);
    const rawBounds = new Box3().setFromObject(oriented);
    const center = rawBounds.getCenter(new Vector3());
    const extent = rawBounds.getSize(new Vector3());
    const maxSide = Math.max(extent.x, extent.y, extent.z);
    if (!Number.isFinite(maxSide) || maxSide <= 0) throw new Error('Invalid ray geometry bounds.');
    oriented.position.sub(center);
    container.scale.setScalar(3.2 / maxSide);
    world.updateMatrixWorld(true);
    bounds = new Box3().setFromObject(container);
    heightMin = bounds.min.y;
    heightMax = bounds.max.y;
    const anatomicalParts = asset.anatomyPalette && colourAnatomy(container);
    container.traverse(mesh => {
      if (!mesh.isMesh) return;
      parts++;
      ownedGeometries.add(mesh.geometry);
      triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
      const match = original => {
        sourceMaterials.add(original);
        for (const value of Object.values(original)) if (value?.isTexture) ownedTextures.add(value);
        const part = anatomicalParts && anatomicalParts.get(mesh);
        const region = part ? part.region : null;
        const vertexColors = part ? part.hasOriginalColours : mesh.geometry.hasAttribute('color');
        const key = `${original.uuid}:${vertexColors}:${region}`;
        if (!finishes.has(key)) {
          const entry = {original, vertexColors, region, material: new MeshPhysicalMaterial({side: DoubleSide})};
          setFinish(entry, finish);
          if (hybrid) entry.material.clippingPlanes = [clippingPlane];
          finishes.set(key, entry);
        }
        return finishes.get(key).material;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(match) : match(mesh.material);
    });
    if (!triangles) throw new Error('No triangles were present in the ray geometry.');
    if (asset.fullResolution && (triangles!==asset.expectedTriangles || parts!==asset.expectedParts)) {
      throw new Error('The ray geometry does not match the verified native assembly.');
    }

    camera = new PerspectiveCamera(35, 1, 0.001, 100);
    const angle = degrees(asset.azimuth ?? 16);
    const elevation = degrees(asset.elevation ?? 14);
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    camera.aspect = width / height;
    initialDirection = new Vector3(Math.sin(angle) * Math.cos(elevation), Math.sin(elevation), Math.cos(angle) * Math.cos(elevation));
    camera.position.copy(fittedCameraPosition(bounds, initialDirection, camera));
    controls = new OrbitControls(camera, canvas);
    controls.minDistance = 0.004;
    controls.maxDistance = 35;
    controls.enableDamping = false;
    controls.screenSpacePanning = true;
    controls.update();
    controls.addEventListener('start', () => {
      userMoved = true;
      if (hybrid) interacting = true;
    });
    if (hybrid) controls.addEventListener('end', () => {
      interacting = false;
      if (cooling || lastPhase === 'moving') waitForStillView();
    });
    tracer = new WebGLPathTracer(renderer);
    tracer.bounces = 5;
    tracer.transmissiveBounces = 9;
    tracer.renderDelay = 0;
    tracer.fadeDuration = hybrid ? 180 : 0;
    tracer.minSamples = hybrid ? 6 : 1;
    tracer.dynamicLowRes = false;
    tracer.rasterizeScene = hybrid;
    tracer.stableNoise = hybrid;
    tracer.tiles.set(asset.fullResolution ? 2 : 1, asset.fullResolution ? 2 : 1);
    if (hybrid) updateDenoiser = installRayDenoiser(tracer._quad.material);
    tracer.filterGlossyFactor = 0.07;
    resize();
    section = tracedSection(tracer, hybrid);
    applySection();
    if (asset.fullResolution) {
      const worker=new GenerateMeshBVHWorker();
      buildWorker=worker;
      tracer._generator.bvhOptions.maxLeafTris=8;
      tracer.setBVHWorker({generate:(geometry,options)=>worker.runTask(worker.worker,geometry,options)});
      let cancel;
      const cancelled=new Promise((_,reject)=>{
        cancel=()=>reject(abort.signal.reason);
        abort.signal.addEventListener('abort',cancel,{once:true});
      });
      try {
        await Promise.race([tracer.setSceneAsync(world,camera),cancelled]);
      } finally {
        abort.signal.removeEventListener('abort',cancel);
        if (buildWorker===worker) {
          worker.dispose();
          buildWorker=undefined;
        }
      }
      if (killed) return;
    } else {
      tracer.setScene(world, camera);
    }
    if (hybrid) tracer._pathTracer.material.backgroundMap = backdrop;
    compiled = true;
    lastReported = -1;
    controls.addEventListener('change', () => {
      tracer.updateCamera();
      restart(true);
    });
    observer = new ResizeObserver(() => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(resize);
    });
    observer.observe(host);
    host.addEventListener('keydown', keyOrbit);
    if ('IntersectionObserver' in window) {
      visibility = new IntersectionObserver(entries => {
        onScreen = entries.some(entry => entry.isIntersecting);
        if (tracer.samples < targetSamples || (hybrid && tracer._quad.material.opacity < 1)) schedule();
      }, {rootMargin: '100px'});
      visibility.observe(host);
    }
    status('tracing');
    schedule();
  }

  load().catch(error => {
    if (killed) return;
    status('error', error.message);
    dispose();
  });
  return {setMaterial, setSection, resetCamera, setTargetSamples, dispose};
}
