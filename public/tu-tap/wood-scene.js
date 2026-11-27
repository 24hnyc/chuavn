import * as THREE from '../vendor/three/three.module.min.js';

const { PI, sin, cos } = Math;
const tau = 2 * PI;
const headRadius = .175;

function drumPoint(angle, latitude, inset = 0) {
  const breadth = (1.16 - .14 * sin(latitude)) * cos(latitude);
  return new THREE.Vector3(
    (breadth - inset) * sin(angle),
    1.16 + .96 * sin(latitude),
    (breadth * .82 - inset) * cos(angle)
  );
}

function mouth(angle) {
  const front = Math.max(0, 1 - (angle / 1.35) ** 2);
  return { line: -.08 + .035 * sin(angle), gap: .085 * Math.sqrt(front) };
}

function drumSurface(point) {
  const positions = [], uvs = [], indices = [];
  const columns = 128, rows = 32;
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const angle = (x / columns - .5) * tau;
      const [vertex, latitude] = point(angle, y / rows);
      positions.push(...vertex);
      uvs.push(x / columns, .5 + latitude / PI);
      if (x < columns && y < rows) {
        const a = y * (columns + 1) + x, b = a + columns + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function woodGrain() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const angle = x / canvas.width * tau;
      const bend = 9 * sin(angle * 2 + y * .019) + 6 * sin(angle * 5 - y * .039);
      const grain = y + bend + 3 * sin(y * .125 + angle * 4);
      const ribbon = .48 + .13 * sin(grain * .28) + .11 * sin(grain * .15 + angle)
        + .09 * sin(grain * 1.22 + 1.5 * sin(angle * 9 + y * .16));
      const fleck = ((x * 5737 ^ y * 9719 ^ (x * y * 17)) % 101) / 101;
      const tone = Math.max(0, ribbon + (fleck - .5) * .16);
      const i = (y * canvas.width + x) * 4;
      pixels.data.set([86 + tone * 99, 29 + tone * 61, 13 + tone * 23, 255], i);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function relief(group, paths, project, material, thickness) {
  for (const path of paths) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => project(x, y)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, thickness, 6, false), material));
  }
}

function lotus() {
  const petals = [[[0, 0], [-.11, .12], [-.09, .23], [0, .34], [.09, .23], [.11, .12], [0, 0]]];
  for (const sign of [-1, 1]) {
    const sides = [
      [[0, 0], [.15, .025], [.24, .15], [.23, .29], [.12, .23], [.075, .12], [0, 0]],
      [[0, 0], [.15, -.02], [.28, .03], [.36, .17], [.26, .16], [.13, .06], [0, 0]],
      [[0, 0], [.14, -.065], [.28, -.06], [.38, .025]],
    ];
    petals.push(...sides.map(path => path.map(([x, y]) => [x * sign, y])));
  }
  return petals;
}

function buildDrum(group, wood, carved) {
  for (const side of [-1, 1]) {
    const shell = drumSurface((angle, t) => {
      const { line, gap } = mouth(angle);
      const edge = line + side * gap;
      const latitude = side > 0 ? THREE.MathUtils.lerp(edge, PI / 2, t) : THREE.MathUtils.lerp(-PI / 2, edge, t);
      return [drumPoint(angle, latitude), latitude];
    });
    group.add(new THREE.Mesh(shell, wood));
  }

  const opening = drumSurface((angle, t) => {
    const { line, gap } = mouth(angle);
    const latitude = line + (t * 2 - 1) * gap;
    const recess = .17 * Math.min(gap * 32, 1) * sin(t * PI) ** .47;
    return [drumPoint(angle, latitude, recess), latitude];
  });
  group.add(new THREE.Mesh(opening, new THREE.MeshBasicMaterial({ color: 0x23120e, side: THREE.DoubleSide })));

  const ornament = (x, y) => drumPoint(x, y, -.008);
  relief(group, lotus(), (x, y) => ornament(x * 1.15 + .24, y - .56), carved, .015);
  for (const side of [-1, 1]) {
    const scroll = Array.from({ length: 24 }, (_, i) => {
      const t = i / 23;
      const radius = .23 * (1 - t) + .017;
      return [side * (1.01 + radius * cos(t * 1.55 * tau)), .25 + radius * sin(t * 1.55 * tau)];
    });
    relief(group, [scroll], ornament, carved, .023);
    for (let i = 0; i < 3; i++) {
      const base = .83 + i * .10;
      const scale = [[base, -.42], [base + .16, -.39], [base + .26, -.24], [base + .24, -.15]];
      relief(group, [scale.map(([x, y]) => [side * x, y + i * .055])], ornament, carved, .012);
    }
  }
}

function buildCushion(group) {
  const cloth = new THREE.MeshStandardMaterial({ color: 0xb67a23, roughness: .88 });
  const thread = new THREE.MeshStandardMaterial({ color: 0xe7b458, roughness: .7 });
  const profile = [new THREE.Vector2(0, .055)];
  for (let i = 0; i <= 24; i++) {
    const angle = -PI / 2 + PI * i / 24;
    profile.push(new THREE.Vector2(1.11 + .19 * cos(angle), .235 + .18 * sin(angle)));
  }
  profile.push(new THREE.Vector2(0, .415));
  const cushion = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), cloth);
  group.add(cushion);
  for (const y of [.135, .329]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(1.273, .010, 6, 96), thread);
    seam.rotation.x = PI / 2;
    seam.position.y = y;
    group.add(seam);
  }
  for (let i = 0; i < 9; i++) {
    relief(group, lotus(), (x, y) => {
      const angle = i * tau / 9 + x * .72;
      return new THREE.Vector3(1.301 * sin(angle), .167 + y * .35, 1.301 * cos(angle));
    }, thread, .006);
  }
  group.scale.z = .86;
}

function buildMallet(wood) {
  const group = new THREE.Group();
  const felt = new THREE.MeshStandardMaterial({ color: 0xf3d7a4, roughness: .95 });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(headRadius, 32, 24), felt));

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.043, .058, 1.14, 24), wood);
  shaft.rotation.z = -PI / 2;
  shaft.position.x = .716;
  group.add(shaft);
  const collar = new THREE.Mesh(new THREE.SphereGeometry(.089, 20, 16), wood);
  collar.scale.x = .65;
  collar.position.x = .175;
  group.add(collar);
  const end = new THREE.Mesh(new THREE.SphereGeometry(.074, 20, 16), wood);
  end.position.x = 1.29;
  group.add(end);
  const gold = new THREE.MeshStandardMaterial({ color: 0xc18a31, roughness: .82 });
  const cord = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.29, -.04, 0), new THREE.Vector3(1.35, -.13, .025), new THREE.Vector3(1.30, -.21, .04)
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 12, .013, 6, false), gold));
  relief(group, Array.from({ length: 7 }, (_, i) => [[0, 0], [i * .006 - .06, -.09], [i * .012 - .14, -.18]]),
    (x, y) => new THREE.Vector3(1.30 + x, -.21 + y, .04), gold, .008);
  return group;
}

function makeShadow() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 5, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(5, 1, 0, .80)');
  gradient.addColorStop(.58, 'rgba(5, 1, 0, .46)');
  gradient.addColorStop(1, 'rgba(5, 1, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  mesh.rotation.x = -PI / 2;
  return mesh;
}

export function mountWoodScene(stage) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, .1, 30);
  camera.position.set(2.45, 2.85, 8);
  camera.lookAt(.52, 1.0, 0);

  const wood = new THREE.MeshPhysicalMaterial({ map: woodGrain(), roughness: .39, clearcoat: .58, clearcoatRoughness: .33 });
  const carved = new THREE.MeshStandardMaterial({ color: 0x874320, roughness: .44 });
  const drum = new THREE.Group();
  const cushion = new THREE.Group();
  const mallet = buildMallet(wood);
  buildDrum(drum, wood, carved);
  buildCushion(cushion);
  scene.add(drum, cushion, mallet, makeShadow());
  scene.add(new THREE.HemisphereLight(0xffebcf, 0x54433b, 2.15));
  const key = new THREE.DirectionalLight(0xffe2bf, 2.6);
  key.position.set(-3, 6, 5);
  const rim = new THREE.DirectionalLight(0xffb365, 1.85);
  rim.position.set(4, 2, -3);
  scene.add(key, rim);

  const angle = .88, latitude = .37;
  const contactPoint = drumPoint(angle, latitude);
  const around = drumPoint(angle + .001, latitude).sub(contactPoint);
  const up = drumPoint(angle, latitude + .001).sub(contactPoint);
  const headContact = contactPoint.clone().addScaledVector(around.cross(up).normalize(), headRadius);
  const headRest = headContact.clone().add(new THREE.Vector3(.56, .34, .13));
  function setPose(pose) {
    mallet.position.lerpVectors(headRest, headContact, pose);
    mallet.rotation.set(0, -.29 + pose * .13, -.52 + pose * .29);
    renderer.render(scene, camera);
  }

  let pose = 0;
  function resize() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(1.43, 2.16 / aspect);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    setPose(pose);
  }
  const observer = new ResizeObserver(resize);
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stage.removeAttribute('data-wood-ready');
    stage.setAttribute('data-wood-fallback', '');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    resize();
    stage.removeAttribute('data-wood-fallback');
    stage.setAttribute('data-wood-ready', '');
  });
  stage.append(renderer.domElement);
  resize();
  stage.setAttribute('data-wood-ready', '');
  observer.observe(stage);
  return value => {
    pose = value;
    if (!renderer.getContext().isContextLost()) setPose(pose);
  };
}
