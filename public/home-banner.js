const banner = document.querySelector('[data-home-banner]');
const art = banner.querySelector('.home-banner-art');
const statue = art.querySelector('img');
const motionButton = banner.querySelector('.home-banner-motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

let start;

function loadScene() {
  if (start || reducedMotion.matches || !window.WebGL2RenderingContext) return;
  start = checkGraphics().then(async supported => {
    if (!supported) return;
    const graphics = getGraphics();
    if (!graphics) return;
    const [three, image] = await Promise.all([import('./vendor/three/three.module.min.js'), loadStatueTexture()]);
    await mountScene(three, graphics.canvas, graphics.context, image);
  }).catch(() => {
    motionButton.hidden = true;
    delete banner.dataset.animated;
  });
}

async function loadStatueTexture() {
  await statue.decode();
  // A srcset image reports density-corrected dimensions, but WebGL needs the file's pixel dimensions.
  const image = new Image();
  image.src = statue.currentSrc;
  await image.decode();
  return image;
}

async function checkGraphics() {
  if (!window.OffscreenCanvas || !window.Worker) return true;
  try {
    const worker = new Worker('/home-banner/gpu.js');
    return await new Promise(resolve => {
      worker.onmessage = ({ data }) => resolve(data ?? true);
      worker.onerror = () => {
        worker.terminate();
        resolve(true);
      };
    });
  } catch {
    return true;
  }
}

function getGraphics() {
  const canvas = document.createElement('canvas');
  // Keep the static artwork when WebGL would fall back to CPU rendering.
  const options = { alpha: true, antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };
  const context = canvas.getContext('webgl2', options);
  if (!context) return;
  const debug = context.getExtension('WEBGL_debug_renderer_info');
  const rendererName = debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(rendererName)) return;
  return { canvas, context };
}

const loader = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  loader.disconnect();
  reducedMotion.addEventListener('change', loadScene, { once: true });
  // Let the static banner paint before preparing WebGL.
  requestAnimationFrame(() => requestAnimationFrame(loadScene));
});
loader.observe(banner);

async function mountScene(three, canvas, context, image) {
  const touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new three.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1 : 1.5));
  const scene = new three.Scene();
  const camera = new three.OrthographicCamera(-4, 4, 2.75, -2.75, 0.1, 30);
  camera.position.z = 9;
  const subject = new three.Group();
  const ornaments = new three.Group();
  scene.add(subject, ornaments);

  const texture = new three.Texture(image);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  texture.needsUpdate = true;
  subject.add(new three.Mesh(statueRelief(three, image), new three.MeshBasicMaterial({
    map: texture, transparent: true, alphaTest: 0.14, side: three.DoubleSide
  })));

  const rings = [
    orbitRing(three, 2.12, 1.91, 0.38, -0.2),
    orbitRing(three, 1.88, -1.52, 0.49, 0.12)
  ];
  ornaments.add(...rings);
  const fragments = makeFragments(three, ornaments);
  scene.add(new three.HemisphereLight(0xf5d0a0, 0x26352e, 1.55));
  const keyLight = new three.DirectionalLight(0xffd5a0, 2.1);
  keyLight.position.set(-4, 5, 4);
  scene.add(keyLight);
  await renderer.compileAsync(scene, camera);
  art.append(renderer.domElement);

  let inView = false;
  let paused = false;
  let contextLost = false;
  let frame = 0;
  let last = 0;
  const frameInterval = touch ? 1000 / 30 - 1 : 0;
  let renderCost = 0;
  let time = 0;
  let viewWidth = 0;
  let viewHeight = 0;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let statueHeight = 0;
  const pointer = new three.Vector2();
  const look = new three.Vector2();
  const transform = new three.Object3D();

  function draw() {
    if (contextLost || !viewWidth) return;
    subject.position.y = 0.075 + Math.sin(time * 0.8) * 0.105;
    subject.rotation.set(-look.y * 0.07, Math.sin(time * 0.43) * 0.15 + look.x * 0.18, Math.sin(time * 0.34) * 0.018);
    ornaments.rotation.set(-look.y * 0.07, look.x * 0.1, 0);
    rings[0].rotation.z = -0.2 + Math.sin(time * 0.43) * 0.08;
    rings[1].rotation.z = 0.12 + Math.sin(time * 0.5) * 0.09;
    for (const item of fragments.items) {
      const angle = item.phase + time * item.speed;
      const x = Math.cos(angle) * item.radius;
      const y = item.height + Math.sin(time * 0.65 + item.phase) * 0.21;
      const dx = x - look.x * viewWidth / 2;
      const dy = y - look.y * viewHeight / 2;
      const push = pointer.lengthSq() > 0 ? Math.max(0, 1 - Math.hypot(dx, dy)) * 0.6 : 0;
      transform.position.set(x + dx * push, y + dy * push, Math.sin(angle) * item.radius * 0.54);
      transform.rotation.set(angle * 2, angle * 1.6, item.phase + time * 0.17);
      transform.scale.set(item.scale, item.scale * item.aspect, item.scale);
      transform.updateMatrix();
      item.mesh.setMatrixAt(item.index, transform.matrix);
    }
    for (const mesh of fragments.meshes) mesh.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }

  function resize() {
    const { width, height } = art.getBoundingClientRect();
    if (!width || !height || contextLost) return;
    const nextStatueHeight = Math.max(1, statue.offsetHeight);
    if (canvasWidth === width && canvasHeight === height && statueHeight === nextStatueHeight) return;
    canvasWidth = width;
    canvasHeight = height;
    statueHeight = nextStatueHeight;
    viewHeight = height * 3.52 / statueHeight;
    viewWidth = viewHeight * width / height;
    camera.left = -viewWidth / 2;
    camera.right = viewWidth / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (banner.hasAttribute('data-animated')) draw();
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    // Leave room for input and painting if rendering becomes expensive.
    if (last && now - last < Math.max(frameInterval, renderCost * 4)) return;
    const elapsed = last ? Math.min((now - last) / 1000, 0.25) : 0;
    last = now;
    time += elapsed;
    look.lerp(pointer, 1 - Math.exp(-elapsed * 4));
    const started = performance.now();
    draw();
    renderCost = Math.max(performance.now() - started, renderCost * 0.9);
  }

  function syncPlayback() {
    const show = !reducedMotion.matches && !contextLost;
    if (show && !banner.hasAttribute('data-animated')) draw();
    banner.toggleAttribute('data-animated', show);
    motionButton.hidden = !show;
    motionButton.textContent = paused ? 'Phát hiệu ứng' : 'Tạm dừng hiệu ứng';
    const play = show && !paused && inView && !document.hidden;
    if (play && !frame) frame = requestAnimationFrame(animate);
    if (!play && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
  }

  banner.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || paused || reducedMotion.matches) return;
    const rect = art.getBoundingClientRect();
    pointer.set(
      three.MathUtils.clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1),
      three.MathUtils.clamp(1 - (event.clientY - rect.top) / rect.height * 2, -1, 1)
    );
  });
  banner.addEventListener('pointerleave', () => pointer.set(0, 0));
  motionButton.addEventListener('click', () => {
    paused = !paused;
    syncPlayback();
  });
  reducedMotion.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    syncPlayback();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
    syncPlayback();
  });
  new ResizeObserver(resize).observe(art);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncPlayback();
  }).observe(banner);
  resize();
  syncPlayback();
}

function statueRelief(three, image) {
  const sample = document.createElement('canvas');
  sample.width = 128;
  sample.height = 128;
  const context = sample.getContext('2d');
  context.drawImage(image, 0, 0, sample.width, sample.height);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  const height = 3.52;
  const geometry = new three.PlaneGeometry(height * image.naturalWidth / image.naturalHeight, height, 72, 72);
  const { position, uv } = geometry.attributes;

  // Use each row's silhouette to taper the relief back toward the visible edges.
  const rows = Array.from({ length: sample.height }, (_, row) => {
    let left = sample.width;
    let right = -1;
    for (let x = 0; x < sample.width; x++) {
      if (pixels[(row * sample.width + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x);
      right = x;
    }
    return { center: (left + right) / 2, radius: Math.max(1, (right - left) / 2) };
  });
  for (let i = 0; i < position.count; i++) {
    const x = uv.getX(i) * (sample.width - 1);
    const y = 1 - uv.getY(i);
    const { center, radius } = rows[Math.round(y * (sample.height - 1))];
    const edge = (x - center) / radius;
    const depth = height * Math.min(0.16, Math.max(0.055, radius / sample.width * 0.46));
    position.setZ(i, Math.sqrt(Math.max(0, 1 - edge * edge)) * depth);
  }
  return geometry;
}

function orbitRing(three, radius, y, tilt, roll) {
  const group = new three.Group();
  for (const [thickness, color, opacity] of [
    [0.046, 0xecab56, 0.09],
    [0.021, 0xffcc83, 0.24],
    [0.007, 0xffe6b3, 0.88]
  ]) {
    const geometry = new three.TorusGeometry(radius, thickness, 8, 112);
    const material = new three.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, blending: three.AdditiveBlending });
    group.add(new three.Mesh(geometry, material));
  }
  group.position.y = y;
  group.rotation.set(Math.PI / 2 - tilt, 0, roll);
  return group;
}

function makeFragments(three, scene) {
  const stone = new three.IcosahedronGeometry(1, 0);
  const stoneMaterial = new three.MeshStandardMaterial({ color: 0x55493e, roughness: 0.94, flatShading: true });
  const glow = new three.SphereGeometry(1, 6, 4);
  const glowMaterial = new three.MeshBasicMaterial({ color: 0xffd782, transparent: true, opacity: 0.74 });
  const random = three.MathUtils.seededRandom;
  random(822);
  const stones = new three.InstancedMesh(stone, stoneMaterial, 12);
  const sparks = new three.InstancedMesh(glow, glowMaterial, 24);
  const meshes = [stones, sparks];
  for (const mesh of meshes) {
    mesh.instanceMatrix.setUsage(three.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const items = Array.from({ length: 36 }, (_, index) => {
    const rock = index < 12;
    const scale = rock ? 0.055 + random() * 0.08 : 0.009 + random() * 0.014;
    return {
      mesh: rock ? stones : sparks,
      index: rock ? index : index - 12,
      scale,
      aspect: rock ? 0.54 + random() * 0.48 : 1,
      radius: 1.58 + random() * 0.96,
      phase: random() * Math.PI * 2,
      height: (random() - 0.5) * 4.1,
      speed: 0.13 + random() * 0.12
    };
  });
  return {items, meshes};
}
