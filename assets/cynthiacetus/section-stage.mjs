import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, EdgesGeometry, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, OrbitControls, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector3, WebGLRenderer
} from './ray-engine.js?v=20261214';

function surface(xyz, triangles) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(xyz, 3));
  geometry.setIndex(new BufferAttribute(triangles, 1));
  return geometry;
}

// Keep the retained side at native resolution in a single indexed draw, even
// while scrubbing. Only the faint orientation guide uses the display mesh.
export function makeStage(canvas, schedule) {
  const renderer = new WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .001, 3);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = .6;
  controls.maxZoom = 8;
  let dirty = true;
  const invalidate = () => {dirty = true; schedule();};
  controls.addEventListener('change', invalidate);
  canvas.addEventListener('webglcontextrestored', invalidate);
  const uniforms = {level: {value: 0}, signY: {value: 1}};
  const cut = new ShaderMaterial({
    side: DoubleSide, uniforms,
    vertexShader: `
      varying vec3 eye;
      varying float ordinate;
      void main() {
        ordinate = position.y;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye;
      varying float ordinate;
      uniform float level, signY;
      void main() {
        vec3 n = normalize(cross(dFdx(eye), dFdy(eye)));
        if ((ordinate - level) * signY < 0.) discard;
        float key = max(0., dot(n, normalize(vec3(-.52, .8, .6))));
        float fill = max(0., dot(n, normalize(vec3(.62, -.15, .5))));
        float rim = pow(1. - abs(n.z), 3.);
        vec3 base = mix(vec3(.045,.094,.095), vec3(.93,.88,.67), key*.8 + fill*.32);
        base += vec3(.06,.17,.15)*rim;
        // On closed solids a first visible back face marks exposed material.
        gl_FragColor = vec4(gl_FrontFacing ? base : vec3(1.,.48,.14), 1.);
        #include <colorspace_fragment>
      }`
  });
  const ghost = new MeshBasicMaterial({color: new Color('#95c2c4'), transparent: true, opacity: .095, depthWrite: false});
  ghost.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying float ordinate;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nordinate = position.y;');
    shader.fragmentShader = 'uniform float level, signY; varying float ordinate;\n' + shader.fragmentShader.replace('#include <clipping_planes_fragment>', 'if ((ordinate - level) * signY >= 0.) discard;');
  };
  const film = new MeshBasicMaterial({color: 0x87d9cf, side: DoubleSide, transparent: true, opacity: .085, depthWrite: false});
  const rim = new LineBasicMaterial({color: 0x85dbcc, transparent: true, opacity: .72});
  let full, light, body, plane, centre, extent, side, height, width;
  function reset() {
    camera.position.copy(centre).add(new Vector3(1.18, -side * .93, .58));
    camera.zoom = 1;
    controls.target.copy(centre);
    controls.update();
    camera.updateProjectionMatrix();
    invalidate();
  }
  function set(model, direction) {
    side = direction;
    uniforms.signY.value = side;
    if (full?.getAttribute('position').array === model.points) return reset();
    scene.clear();
    full?.dispose(); light?.dispose(); plane?.geometry.dispose(); plane?.children[0].geometry.dispose();
    const {min, max} = model.bounds;
    centre = new Vector3(...min).lerp(new Vector3(...max), .5);
    extent = new Vector3(...max).sub(new Vector3(...min));
    full = surface(model.points, model.faces);
    light = surface(model.preview, model.small);
    body = new Mesh(full, cut);
    const outline = new Mesh(light, ghost);
    body.frustumCulled = outline.frustumCulled = false;
    plane = new Mesh(new PlaneGeometry(extent.x * 1.1, extent.z * 1.15), film);
    plane.rotation.x = Math.PI / 2;
    plane.position.copy(centre);
    plane.add(new LineSegments(new EdgesGeometry(plane.geometry), rim));
    scene.add(body, outline, plane);
    height = width = 0;
    reset();
  }
  function draw(y) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!body || !w || !h) return;
    // The probe can move independently of the 3D plane and camera.
    if (!dirty && uniforms.level.value === y && width === w && height === h) return;
    if (width !== w || height !== h) {
      width = w; height = h;
      const half = Math.max(.54 * extent.length() * h / w, .37 * extent.length());
      camera.top = half; camera.bottom = -half;
      camera.right = half * w / h; camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
    }
    uniforms.level.value = plane.position.y = y;
    renderer.render(scene, camera);
    dirty = false;
    canvas.dataset.surface = 'native';
  }
  return {set, draw, reset, flip() {side *= -1; uniforms.signY.value = side; reset();}};
}
