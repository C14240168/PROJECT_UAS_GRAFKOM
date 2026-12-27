// --- Import Three.js ---
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// --- Pengaturan film ---
// Tiap angka adalah waktu mulai satu shot dalam detik. Angka terakhir menandai akhir film.
const shotTimes = [
  0, 5.37, 7.57, 9.46, 15.54, 18.97, 19.87, 25.38,
  28.43, 32.84, 35.49, 38.18, 41.22, 46.16, 49.38, 51.21,
  52.96, 56.48, 59.08, 61.24, 62.9, 65.26, 66.55, 68.95,
  70.25, 71.66, 73.18, 78.76, 80.88, 81.9, 82.69, 84
];
const duration = shotTimes.at(-1);
const aspectRatio = 2.35;
const fps = 24;
const getElement = id => document.getElementById(id);

// --- Renderer ---
function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  const width = Number(getElement('res').value);
  renderer.setSize(width, Math.round(width / aspectRatio), false);
  document.body.appendChild(renderer.domElement);
  return renderer;
}

// --- Scene dan Camera ---
function createScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, aspectRatio, 0.018, 1450);
  camera.position.set(4.7, 4.13, 12);
  camera.lookAt(-4, 0.14, -50);
  return { scene, camera };
}

// --- Controls ---
// Kamera film mengikuti timeline. Kamera kedua menyimpan sudut dari gerakan mouse
// sehingga pergantian shot tidak menimpa sudut yang dipilih lewat OrbitControls.
function setupControls(camera, canvas, requestDraw) {
  const orbitCamera = camera.clone();
  orbitCamera.position.set(0, 0, 1);
  const controls = new OrbitControls(orbitCamera, canvas);
  controls.enabled = false;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI / 2 - 1.35;
  controls.maxPolarAngle = Math.PI / 2 + 1.35;
  controls.addEventListener('change', requestDraw);

  const center = new THREE.Vector3(0, 1.27, 0);
  const spherical = new THREE.Spherical();
  const orbitButton = getElement('orbit');
  let yaw = 0;
  let pitch = 0;
  let roll = 0;
  let zoom = 1;

  // Ukuran tampilan mengikuti CSS. Samakan sensitivitas saat jendela berubah.
  function onWindowResize() {
    controls.rotateSpeed = canvas.clientHeight * 0.004 / (2 * Math.PI);
    requestDraw();
  }
  window.addEventListener('resize', onWindowResize);
  onWindowResize();

  function setOrbit(enabled) {
    controls.enabled = enabled;
    controls.reset();
    yaw = 0;
    pitch = 0;
    orbitButton.textContent = enabled ? 'Orbit aktif' : 'Orbit';
    orbitButton.setAttribute('aria-pressed', String(enabled));
    requestDraw();
  }

  function resetCamera() {
    roll = 0;
    zoom = 1;
    setOrbit(false);
  }

  orbitButton.addEventListener('click', () => setOrbit(!controls.enabled));
  getElement('reset').addEventListener('click', resetCamera);
  canvas.title = 'Seret untuk mengubah arah kamera. Gulir untuk zoom. Q dan E untuk roll, R untuk reset.';

  canvas.addEventListener('pointerdown', event => {
    if (!controls.enabled) canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', event => {
    if (controls.enabled || !canvas.hasPointerCapture(event.pointerId)) return;
    yaw -= event.movementX * 0.004;
    pitch = THREE.MathUtils.clamp(pitch + event.movementY * 0.004, -1.35, 1.35);
    requestDraw();
  });

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom + event.deltaY * 0.001, 0.34, 1.84);
    requestDraw();
  }, { passive: false });

  window.addEventListener('keydown', event => {
    if (event.code === 'KeyR') resetCamera();
    if (event.code === 'KeyQ' || event.code === 'KeyE') {
      roll += event.code === 'KeyQ' ? -0.035 : 0.035;
      requestDraw();
    }
  });

  function updateCamera() {
    if (controls.enabled) {
      controls.update();
      spherical.setFromVector3(camera.position.clone().sub(center));
      spherical.theta += controls.getAzimuthalAngle();
      const tilt = controls.getPolarAngle() - Math.PI / 2;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi + tilt, 0.06, 1.59);
      camera.position.setFromSpherical(spherical).add(center);
      camera.position.y = Math.max(0.12, camera.position.y);
      camera.lookAt(center);
    } else {
      camera.rotateY(yaw);
      camera.rotateX(-pitch);
    }
    camera.rotateZ(roll);
    camera.fov = Math.min(110, camera.fov * zoom);
    camera.updateProjectionMatrix();
  }
  return { resetCamera, updateCamera };
}

// --- TextureLoader dan GLTFLoader ---
const textureFiles = ['sky.jpg', 'road.jpg', 'noise.png', 'drops.png', 'bush.png'];
const billModel = 'business_male_4__low_poly_style';
const joModel = 'business_female_4__low_poly_style';
const modelNames = [
  'old', billModel, 'mel', joModel, 'phone', 'wind',
  'dorothy', 'tornado', 'binoc', 'cow', 'wiper', 'pole'
];

async function loadAssets() {
  const textureLoader = new THREE.TextureLoader();
  const loader = new GLTFLoader();
  const textures = {};
  const models = {};
  let loaded = 0;

  function assetPath(filename) {
    return window.assets?.[filename] || './assets/' + filename;
  }

  await Promise.all(textureFiles.map(async filename => {
    const texture = await textureLoader.loadAsync(assetPath(filename));
    texture.flipY = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    const key = filename.split('.')[0];
    textures[key] = texture;
  }));

  await Promise.all(modelNames.map(async name => {
    const gltf = await loader.loadAsync(assetPath(name + '.glb'));
    models[name] = gltf;
    loaded++;
    getElement('load').textContent = 'Memuat model ' + loaded + ' / ' + modelNames.length;
  }));

  if (window.assets) window.assets = null;
  return { models, textures };
}

// --- Fungsi bantu untuk posisi, rotasi dan interpolasi ---
const vector = (...v) => new THREE.Vector3(...v);
const quaternion = () => new THREE.Quaternion();
const { sin, cos, PI, min, max } = Math;
const lerp = (a, b, t) => a + (b - a) * t;

function smoothStep(start, end, time) {
  const x = THREE.MathUtils.clamp((time - start) / (end - start), 0, 1);
  return x * x * (3 - 2 * x);
}

// --- Susun objek dalam scene ---
function buildScene(models, textures = {}) {
  const { scene, camera } = createScene();
  const items = [];
  const common = {
    t: { value: 0 },
    dist: { value: 0 },
    skyTex: { value: textures.sky },
    noiseMap: { value: textures.noise }
  };

  // Kelompokkan bagian yang ikut bergerak bersama induknya.
  function createGroup(parent = scene, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const worldPosition = o => o.getWorldPosition(vector());
  const exterior = createGroup();
  const interior = createGroup();
  const truck = createGroup(exterior);
  const cabin = createGroup(interior);
  const white = [1, 1, 1];
  const red = [0.68, 0.074, 0.076];
  const rubber = [0.054, 0.055, 0.063];
  const steel = [0.43, 0.46, 0.49];
  const trim = [0.167, 0.17, 0.18];

  // --- Material, pencahayaan dan transparansi ---
  // Nilai kind memilih cabang k di fragment shader. Kaca memakai 6, cat 11, lampu 12.
  function setMaterial(object, kind = 0, color = white, alpha = 1, map = null) {
    if (map) {
      map.colorSpace = THREE.NoColorSpace;
    }
    const uniforms = {
      ...common,
      tex: { value: map || textures.road },
      k: { value: kind },
      paint: { value: vector(...color) },
      alpha: { value: alpha },
      bones: { value: new Float32Array(56 * 16) }
    };
    object.material = new THREE.ShaderMaterial({
      uniforms,
      defines: object.isSkinnedMesh ? {
        PERSON: 1
      } : {},
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      transparent: alpha < 1,
      depthWrite: alpha >= 1
    });
    object.renderOrder = alpha < 1 ? 10 : 0;
    object.frustumCulled = false;
    items.push(object);
    return object;
  }

  function createMesh(parent, geometry, color, x, y, z, kind = 0, alpha = 1, map = null) {
    const object = setMaterial(new THREE.Mesh(geometry), kind, color, alpha, map);
    parent.add(object);
    object.position.set(x, y, z);
    return object;
  }
  const boxGeometry = new THREE.BoxGeometry();
  const planeGeometry = new THREE.PlaneGeometry();

  function createBox(parent, color, x, y, z, width, height, depth, kind = 0, opacity = 1) {
    const object = createMesh(parent, boxGeometry, color, x, y, z, kind, opacity);
    object.scale.set(width, height, depth);
    return object;
  }

  // Sesuaikan ukuran salinan model di dalam scene tanpa menulis ulang file GLB.
  function addModel(key, parent, size, axis = 'y', clone = false) {
    const container = createGroup(parent);
    const model = clone ? models[key].scene.clone() : models[key].scene;
    container.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    const scale = size / bounds.getSize(vector())[axis];
    model.position.sub(bounds.getCenter(vector()));
    container.scale.setScalar(scale);
    container.parts = [];
    model.traverse(o => {
      if (o.isMesh) {
        container.parts.push(o);
      }
    });
    return container;
  }

  function addSimpleModel(key, parent, size, axis, color, useTexture = false, clone = false) {
    const container = addModel(key, parent, size, axis, clone);
    for (const o of container.parts) {
      setMaterial(o, useTexture && o.material.map ? 7 : 0, color, 1, useTexture ? o.material.map : null);
    }
    return container;
  }

  // --- Lingkungan danau, jalan dan langit ---
  const sky = createMesh(scene, new THREE.SphereGeometry(880, 36, 20), white, 0, 0, 0, 1);
  const road = createMesh(scene, planeGeometry, white, 0, 0, 0, 2, 1, textures.road);
  road.rotation.x = -PI / 2;
  road.scale.set(10.8, 1600, 1);
  const lake = createMesh(scene, planeGeometry, white, 0, -0.62, 0, 3);
  lake.rotation.x = -PI / 2;
  lake.scale.set(1700, 1700, 1);
  for (const h of [1, -1]) {
    createBox(scene, [0.092, 0.121, 0.102], 5.33 * h, -0.4, 0, 0.16, 0.8, 1500);
  }

  // Tiang telepon di kiri dan patok di kanan jalan.
  const poles = [];
  const roadMarkers = [];
  for (let i = 0; i < 12; i++) {
    const p = addModel('pole', scene, 8.6, 'y', true);
    p.parts[0].visible = false;
    setMaterial(p.parts[1], 0, [0.24, 0.216, 0.19]);
    p.position.set(-4.14, 4.3, 0);
    poles.push(p);
  }
  for (let i = 0; i < 24; i++) {
    roadMarkers.push(createBox(scene, trim, 4.24, 0.33, 0, 0.13, 0.66, 0.12));
  }

  // --- Tornado, kabut dan partikel air ---
  const tornadoes = [];
  const mistParticles = [];
  const sprayParticles = [];
  const headlightGlows = [];

  function createParticle(parent, color, opacity) {
    return createMesh(parent, planeGeometry, color, 0, 0, 0, 5, opacity);
  }
  for (let i = 0; i < 2; i++) {
    const m = addModel('tornado', scene, 100, 'y', true);
    m.scale.multiply(vector(0.188, 1, 0.188));
    for (const o of m.parts) {
      setMaterial(o, 4, white, 0.405);
    }
    const mixer = new THREE.AnimationMixer(m.children[0]);
    mixer.clipAction(models.tornado.animations[0]).play();
    tornadoes.push({
      vortex: m,
      mixer
    });
    for (let j = 0; j < 15; j++) {
      mistParticles.push(createParticle(scene, [0.66, 0.71, 0.77], 0.49));
    }
  }

  // --- Sapi dan eksterior pikap ---
  const cow = addSimpleModel('cow', scene, 2.72, 'x', white, true);
  const truckBody = addModel('old', truck, 6.1, 'z');
  truckBody.position.y = 1.096;
  const wheels = [];
  truckBody.parts.forEach((o, i) => {
    const name = o.material.name;
    if ([4, 5, 6, 7, 8, 9, 10, 70].includes(i)) {
      o.visible = false;
      return;
    }
    if (o.name.startsWith('wheel')) {
      const b = new THREE.Box3().setFromObject(o);
      const pivot = createGroup(truck, ...b.getCenter(vector()));
      pivot.attach(o);
      wheels.push(pivot);
      setMaterial(o, 0, name === 'wheel.1' ? rubber : steel);
      return;
    }
    if (name === 'glass') {
      setMaterial(o, 6, white, 0.56);
    } else if (name.startsWith('primary')) {
      setMaterial(o, 11, red);
    } else if (name.includes('front_light') || name.includes('foglight')) {
      setMaterial(o, 12, [1, 0.89, 0.65]);
    } else if (name.includes('rear_light')) {
      setMaterial(o, 12, [0.94, 0.085, 0.035]);
    } else {
      setMaterial(o, 0, name.includes('bump') || name === 'generic.001' ? steel : trim);
    }
  });
  for (const h of [-1, 1]) {
    const p = createParticle(truck, [1, 0.84, 0.53], 0.82);
    p.position.set(h * 0.737, 0.94, -2.69);
    p.scale.set(1.16, 0.73, 1);
    headlightGlows.push(p);
    for (let i = 0; i < 11; i++) {
      sprayParticles.push(createParticle(truck, [0.51, 0.49, 0.47], 0.46));
    }
  }

  // --- Dorothy dan alat pengukur angin ---
  function addWeatherStation(parent) {
    const g = createGroup(parent);
    const d = addModel('dorothy', g, 1.16, 'y', true);
    for (const o of d.parts) {
      setMaterial(o, 0, o.material.color.clone().convertLinearToSRGB().toArray().map(x => 0.065 + 0.85 * x));
    }
    d.position.y = 0.57;
    const m = addSimpleModel('wind', g, 0.66, 'y', steel, false, true);
    m.position.set(0.24, 1.45, 0);
    for (const i of [-1, 1]) {
      createBox(g, steel, 0.55 * i, 0.7, 0, 0.035, 1.4, 0.035);
    }
    createBox(g, [0.83, 0.61, 0.112], 0, 1.12, -0.49, 1.25, 0.064, 0.047);
    return {
      station: g,
      sensor: m
    };
  }
  const rearEquipment = addWeatherStation(truck);
  const cabinEquipment = addWeatherStation(cabin);
  rearEquipment.station.position.set(0, 1.12, 1.46);
  cabinEquipment.station.position.set(0.173, 0.73, 1.94);
  const anemometer = addSimpleModel('wind', truck, 0.63, 'y', steel, false, true);
  anemometer.position.set(-0.6, 2.47, -0.42);
  createBox(truck, steel, -0.6, 2.065, -0.42, 0.046, 0.463, 0.046);
  createBox(truck, rubber, -0.6, 1.902, -0.42, 0.22, 0.06, 0.21);
  createBox(truck, steel, 0, 1.966, -0.42, 1.66, 0.056, 0.074);
  for (const h of [-1, 1]) {
    createBox(truck, steel, h * 0.74, 1.89, -0.42, 0.047, 0.14, 0.072);
  }
  for (let i = 0; i < 5; i++) {
    createBox(truck, [1, 0.52, 0.16], (i - 2) * 0.36, 1.91, -0.98, 0.11, 0.069, 0.12, 12);
  }

  // --- Kabin, kursi dan kaca samping ---
  const dark = [0.085, 0.094, 0.11];
  const seat = [0.28, 0.276, 0.279];
  const liner = [0.42, 0.409, 0.396];
  createBox(cabin, dark, 0, 0.48, 0, 2.14, 0.1, 2.88);
  createBox(cabin, liner, 0, 1.998, 0, 2.16, 0.12, 2.75);
  createBox(cabin, dark, 0, 0.936, -0.87, 2.16, 0.3, 0.44);
  createBox(cabin, seat, 0, 1.013, 1.16, 2.12, 0.55, 0.16);
  for (const h of [-1, 1]) {
    createBox(cabin, seat, 0.55 * h, 1.06, 0.288, 0.62, 0.82, 0.175);
    createBox(cabin, seat, 0.55 * h, 1.441, 0.31, 0.357, 0.253, 0.115);
    createBox(cabin, trim, 1.045 * h, 0.837, 0, 0.1, 0.67, 2.54);
    for (const z of [-0.93, 0.45, 1.18]) {
      createBox(cabin, dark, h * 1.017, 1.54, z, 0.084, 0.91, 0.117).rotation.x = z < 0 ? 0.32 : 0;
    }
    createBox(cabin, white, h * 1.043, 1.53, 0, 0.012, 0.84, 2.4, 6, 0.32);
  }
  createBox(cabin, white, 0, 1.57, 1.164, 2.05, 0.74, 0.025, 6, 0.27);
  for (const x of [-0.39, 0.39]) {
    createBox(cabin, dark, x, 1.55, 1.15, 0.025, 0.84, 0.04);
  }

  // Setir dan perlengkapan di dalam kabin.
  const steeringWheel = createGroup(cabin, -0.552, 1.147, -0.534);
  steeringWheel.rotation.x = -0.35;
  createMesh(steeringWheel, new THREE.TorusGeometry(0.209, 0.021, 9, 36), rubber, 0, 0, 0);
  createBox(steeringWheel, rubber, 0, 0, 0, 0.4, 0.05, 0.048);
  createBox(steeringWheel, dark, 0, 0, 0, 0.144, 0.137, 0.076);
  const binoculars = addSimpleModel('binoc', cabin, 0.247, 'x', white, true);
  binoculars.position.set(-0.071, 1.124, -0.806);
  const phone = addSimpleModel('phone', cabin, 0.294, 'y', white, true);
  const slrCamera = createGroup(cabin);
  createBox(slrCamera, rubber, 0, 0, 0, 0.18, 0.116, 0.08);
  createBox(slrCamera, trim, 0, 0.063, 0, 0.077, 0.031, 0.075);
  createMesh(slrCamera, new THREE.CylinderGeometry(0.054, 0.05, 0.132, 24), dark, 0, 0, -0.083).rotation.x = PI / 2;
  createMesh(slrCamera, new THREE.CylinderGeometry(0.044, 0.044, 0.009, 24), [0.08, 0.15, 0.22], 0, 0, -0.151, 11).rotation.x = PI / 2;
  const roofLights = [];
  for (let i = 0; i < 5; i++) {
    roofLights.push(createBox(cabin, [1, 0.58, 0.136], (i - 2) * 0.386, 2.105, -0.99, 0.115, 0.063, 0.106, 12));
  }

  // Wiper berputar terhadap engsel yang mengikuti kemiringan kaca.
  const wipers = [];
  for (const h of [-1, 1]) {
    const base = createGroup(cabin, 0.49 * h - 0.28, 1.091, -1.117);
    base.rotation.x = 0.34;
    const hinge = createGroup(base);
    const blade = addSimpleModel('wiper', hinge, 0.86, 'x', rubber, false, true);
    blade.position.set(0.365, 0.142, 0);
    blade.rotation.z = -0.18;
    wipers.push(hinge);
  }

  // --- Karakter dan susunan tulang ---
  // Ketiga model POLYTRICITY memakai susunan tulang yang sama.
  // Posisikan pinggul pada kursi dan simpan pose awal untuk animasi.
  function createPerson(key, height, x, y, z) {
    const rig = addModel(key, cabin, height);
    const skins = rig.parts;
    for (const mesh of skins) {
      setMaterial(mesh, key === 'mel' ? 13 : 8, white, 1, mesh.material.map);
    }

    const bones = {};
    rig.traverse(object => {
      if (object.isBone) bones[object.name.replace(/_0\d*$/, '')] = object;
    });
    function bone(name) {
      if (!bones[name]) throw new Error('Tulang ' + name + ' tidak ditemukan pada ' + key);
      return bones[name];
    }

    rig.rotation.y = PI;
    rig.updateMatrixWorld(true);
    rig.position.add(vector(x, y, z).sub(worldPosition(bone('Hips'))));
    const head = bone('Head');
    const arms = [];
    const legs = [];
    const fingers = [];
    const knuckles = [];
    for (const side of ['L', 'R']) {
      arms.push([bone('upArm_' + side), bone('LowArm_' + side), bone('Wrist_' + side)]);
      legs.push([bone('thigh_' + side), bone('lowLeg_' + side), bone('foot_' + side)]);
      fingers.push(bone('Second_Base_' + side));
      knuckles.push(['Index', 'Second', 'Ring', 'Pinky'].map(name => [
        bone(name + '_Base_' + side),
        bone((name === 'Pinky' ? 'Pink' : name) + '_MidEnd_' + side)
      ]));
    }

    return {
      rig, arms, legs, head, skins, fingers, knuckles,
      seatPosition: rig.position.clone(),
      headRestInverse: head.getWorldQuaternion(quaternion()).invert(),
      rest: Object.values(bones).map(b => [b, b.quaternion.clone()])
    };
  }

  const bill = createPerson(billModel, 1.81, -0.551, 0.88, 0.007);
  const jo = createPerson(joModel, 1.713, 0.55, 0.864, -0.036);
  const melissa = createPerson('mel', 1.65, 0, 0.914, 0.834);
  const passengers = [bill, jo, melissa];

  // --- Gerak lengan ---
  // Gunakan arah tulang di koordinat dunia untuk memutar sendi lokal.
  function aimBone(bone, child, direction) {
    const parentRotation = bone.parent.getWorldQuaternion(quaternion());
    const currentDirection = worldPosition(child).sub(worldPosition(bone)).normalize();
    const rotation = quaternion().setFromUnitVectors(currentDirection, direction.normalize());
    bone.quaternion.premultiply(parentRotation.clone().invert().multiply(rotation).multiply(parentRotation));
  }

  // Hitung posisi siku dari panjang kedua bagian lengan dan jarak tangan ke sasaran.
  function moveHand(actor, side, target, palmTarget = null) {
    const [upperArm, forearm, wrist] = actor.arms[1 - side];
    const shoulder = worldPosition(upperArm);
    const upperLength = worldPosition(forearm).distanceTo(shoulder);
    const lowerLength = worldPosition(wrist).distanceTo(worldPosition(forearm));
    const direction = target.clone().sub(shoulder);
    const reach = max(0.075, min(upperLength + lowerLength - 0.001, direction.length()));
    direction.normalize();
    const projection = (upperLength * upperLength + reach * reach - lowerLength * lowerLength) / (2 * reach);
    const elbowDirection = vector(side ? -0.43 : 0.43, -1, 0.11)
      .projectOnPlane(direction)
      .normalize()
      .multiplyScalar(Math.sqrt(max(0, upperLength * upperLength - projection * projection)))
      .addScaledVector(direction, projection);
    aimBone(upperArm, forearm, elbowDirection);
    aimBone(forearm, wrist, target.clone().sub(worldPosition(forearm)));
    if (palmTarget) {
      aimBone(wrist, actor.fingers[1 - side], palmTarget.clone().sub(worldPosition(wrist)));
    }
  }

  // Sejajarkan buku jari dengan lingkar kemudi lalu tekuk jari di pinggir setir.
  function gripWheel(i) {
    const side = i ? -1 : 1;
    const wrist = bill.arms[1 - i][2];
    const joints = bill.knuckles[1 - i];
    const forward = worldPosition(bill.fingers[1 - i]).sub(worldPosition(wrist)).normalize();
    const across = worldPosition(joints[0][0]).sub(worldPosition(joints[3][0])).projectOnPlane(forward).normalize();
    const tangent = vector(-side * 0.46, 0.89, 0).applyQuaternion(steeringWheel.quaternion)
      .projectOnPlane(forward).normalize();
    const twist = Math.atan2(forward.dot(across.clone().cross(tangent)), across.dot(tangent));
    wrist.rotateOnAxis(forward.applyQuaternion(wrist.getWorldQuaternion(quaternion()).invert()), twist);
    for (const pair of joints) {
      for (const joint of pair) {
        const localAxis = tangent.clone().applyQuaternion(joint.getWorldQuaternion(quaternion()).invert());
        joint.rotateOnAxis(localAxis, side * 1.05);
      }
    }
  }

  // --- Mata, alis dan mulut ---
  function createOval(parent, color, x, y, z, radiusX, radiusY, radiusZ) {
    const object = createMesh(parent, new THREE.SphereGeometry(1, 12, 8), color, x, y, z);
    object.scale.set(radiusX, radiusY, radiusZ);
    return object;
  }

  // Jarak dari sendi kepala ke permukaan wajah berbeda pada setiap model.
  // Sudut mata mengikuti kemiringan sisi kiri dan kanan wajah.
  function createFace(style) {
    const group = createGroup(cabin);
    const eyes = [];
    const brows = [];
    const depth = style.depth;
    const [eyeX, eyeY, eyeZ, eyeWidth, eyeHeight, angle] = style.eye;
    const [browX, browY, browZ, browWidth, browHeight] = style.brow;
    for (const sign of [-1, 1]) {
      const eye = createGroup(group, sign * eyeX, eyeY, eyeZ);
      eye.rotation.y = -sign * angle;
      createOval(eye, [0.79, 0.75, 0.67], 0, 0, 0, eyeWidth, eyeHeight, 0.006 * depth);
      createOval(eye, style.iris, 0, 0, -0.005 * depth, eyeHeight, eyeHeight, 0.004 * depth);
      createOval(eye, white, 0.002, 0.003, -0.009 * depth, 0.0018, 0.0018, 0.001 * depth);
      eyes.push(eye);
      const brow = createOval(group, style.hair, sign * browX, browY, browZ, browWidth, browHeight, 0.005 * depth);
      brow.rotation.y = -sign * angle;
      brows.push(brow);
    }
    const [mouthY, mouthZ, width, height] = style.mouth;
    const lips = createOval(group, style.lipColor, 0, mouthY, mouthZ, width, height, 0.008 * depth);
    return { group, eyes, brows, lips, height, style };
  }

  bill.face = createFace({
    eye: [0.032, 0.102, -0.096, 0.017, 0.007, 0.29],
    brow: [0.034, 0.124, -0.0935, 0.019, 0.0035],
    mouth: [0.036, -0.0992, 0.022, 0.0026],
    iris: [0.053, 0.087, 0.105], hair: [0.24, 0.15, 0.085],
    lipColor: [0.40, 0.18, 0.13], phase: 0.8, browTilt: -0.09, depth: 0.57, opening: 0.006
  });
  jo.face = createFace({
    eye: [0.030, 0.093, -0.0865, 0.016, 0.0075, 0.31],
    brow: [0.031, 0.113, -0.0856, 0.017, 0.0029],
    mouth: [0.035, -0.0915, 0.019, 0.0033],
    iris: [0.11, 0.083, 0.049], hair: [0.28, 0.16, 0.092],
    lipColor: [0.52, 0.17, 0.17], phase: 1.95, browTilt: 0.065, depth: 0.55, opening: 0.0065
  });
  melissa.face = createFace({
    eye: [0.037, 0.104, -0.106, 0.018, 0.008, 0],
    brow: [0.039, 0.131, -0.108, 0.024, 0.004],
    mouth: [0.036, -0.104, 0.024, 0.005],
    iris: [0.091, 0.055, 0.033], hair: [0.049, 0.025, 0.017],
    lipColor: [0.18, 0.054, 0.053], phase: 0, browTilt: 0, depth: 1, opening: 0.011
  });

  function animateFace(actor, t, speaking) {
    const { group, eyes, brows, lips, height, style } = actor.face;
    group.position.copy(worldPosition(actor.head));
    group.quaternion.copy(actor.head.getWorldQuaternion(quaternion())).multiply(actor.headRestInverse);
    const blink = Math.pow(max(0, cos(2.86 * t + style.phase)), 120);
    eyes.forEach((eye, index) => {
      eye.scale.y = 1 - 0.93 * blink;
      const tilt = style.browTilt + 0.126 * sin(t * 2 + style.phase);
      brows[index].rotation.z = (index ? 1 : -1) * tilt;
    });
    lips.scale.y = height + style.opening * (0.5 + 0.5 * sin(23 * t + style.phase)) * speaking;
  }

  // --- Animasi penumpang ---
  // Kembalikan pose dasar setiap frame supaya pengguna bisa melompat ke waktu mana pun.
  function animatePassengers(t) {
    jo.rig.position.copy(jo.seatPosition);
    jo.rig.rotation.z = 0;
    for (const o of passengers) {
      for (const [b, q] of o.rest) {
        b.quaternion.copy(q);
      }
      for (const [a, b, c] of o.legs) {
        aimBone(a, b, vector(0, -0.2, -1));
        aimBone(b, c, vector(0, -1, -0.24));
      }
    }

    // Arah pandang berubah saat sapi melintas dan saat pikap tergelincir.
    const followCow = smoothStep(46.23, 48.68, t) - smoothStep(49, 50.5, t)
      - smoothStep(56.5, 58.84, t) + smoothStep(59, 61.5, t);
    const jolt = smoothStep(78.8, 79.6, t) - smoothStep(80, 80.92, t);
    for (const [i, o] of passengers.entries()) {
      const h = o.head;
      const r = h.parent.getWorldQuaternion(quaternion());
      let look = 0.095 * sin(3.11 * t + i) + 0.11 * sin(t * 0.98 + i) + followCow * 0.76
        + (i === 1 ? 1 : -1) * (
          0.49 * (smoothStep(17.8, 19.35, t) - smoothStep(19.7, 20.2, t)
            + smoothStep(60.1, 61.2, t) - smoothStep(65.5, 66.8, t))
          + 0.52 * (smoothStep(25, 26.1, t) - smoothStep(27.1, 28, t))
        );
      const tilt = 0.05 * sin(4.4 * t + i) - 0.18 * sin(1.23 * t + i) * (0.5 + 0.38 * cos(2 * t)) - 0.14 + 0.28 * jolt;
      if (i === 0) {
        look -= 0.27;
      }
      if (i === 2) {
        look *= 0.54;
      }
      if (i === 1) {
        look += 0.13;
      }
      const q = quaternion().setFromEuler(new THREE.Euler(tilt, look, 0.051 * sin(2.1 * t + i) + 0.128 * jolt, 'YXZ'));
      h.quaternion.premultiply(r.clone().invert().multiply(q).multiply(r));
    }

    // Gerak mulut mengikuti giliran bicara pada timeline.
    function speak(start, end) {
      return smoothStep(start, start + 0.18, t) - smoothStep(end - 0.18, end, t);
    }
    const melissaSpeaking = max(
      smoothStep(28, 30, t) - smoothStep(32, 33, t),
      smoothStep(41, 42, t) - smoothStep(45, 46, t),
      smoothStep(53, 54, t) - smoothStep(56, 57, t),
      smoothStep(65, 65.5, t) - smoothStep(66, 66.9, t)
    );

    // Bill memegang setir yang berputar.
    const steeringAngle = 0.124 * sin(t * 2.62) + 0.075 * sin(t * 4.36) + jolt * 0.93;
    steeringWheel.rotation.z = steeringAngle;
    for (const i of [0, 1]) {
      const side = i ? -1 : 1;
      const wrist = steeringWheel.localToWorld(vector(side * 0.191, 0.099, 0.109));
      const grip = steeringWheel.localToWorld(vector(side * 0.213, 0.111, 0.002));
      moveHand(bill, i, wrist, grip);
      gripWheel(i);
    }

    // Jo mengangkat kamera lalu menjangkau setir.
    jo.rig.position.x -= 0.361 * jolt;
    jo.rig.position.z -= 0.084 * jolt;
    jo.rig.rotation.z = -0.19 * jolt;
    const liftCamera = smoothStep(24.44, 25.48, t) - smoothStep(27.14, 28.38, t);
    slrCamera.position.set(0.542, 1.168 + liftCamera * 0.356 + 0.014 * sin(5 * t), -0.283 + liftCamera * 0.075);
    slrCamera.rotation.y = 0.17 + 0.06 * sin(t * 2);
    const rightGrip = slrCamera.localToWorld(vector(0.081, -0.003, -0.01));
    const leftGrip = slrCamera.localToWorld(vector(-0.081, -0.008, -0.022));
    const reachWheel = vector(-0.324, 1.21, -0.441);
    moveHand(jo, 0, rightGrip.clone().add(vector(0.043, -0.061, 0.055)), rightGrip);
    moveHand(jo, 1, leftGrip.clone().add(vector(-0.037, -0.061, 0.055)).lerp(reachWheel, jolt),
      leftGrip.lerp(vector(-0.358, 1.233, -0.541), jolt));

    // Ikuti posisi kepala sesudah tubuh Jo selesai bergerak.
    animateFace(bill, t, max(speak(7.65, 9.34), speak(19, 19.84), speak(62.92, 65), speak(66.6, 68.8)));
    animateFace(jo, t, max(speak(5.58, 7.24), speak(16.15, 18.51), speak(51.22, 52.93), speak(61.25, 62.8)));
    animateFace(melissa, t, melissaSpeaking);

    // Melissa mendekatkan telepon ke telinga.
    const phoneCall = smoothStep(28.08, 30.03, t) - smoothStep(69.65, 71, t);
    const fear = smoothStep(43.1, 44.04, t) - smoothStep(45.37, 46.5, t);
    phone.position.copy(melissa.head.localToWorld(vector())).add(vector(-0.101, 0.038, -0.049));
    phone.position.lerp(vector(-0.159, 1.037, 0.59), 1 - phoneCall);
    phone.rotation.set(-0.21, -1.33, 0.11);
    moveHand(melissa, 1, phone.position.clone().add(vector(-0.017, -0.08, -0.04)));
    moveHand(melissa, 0, vector(0.238, 0.94, 0.55).lerp(worldPosition(melissa.head).add(vector(0.012, 0.141, -0.166)), fear));
    for (const h of wipers) {
      h.rotation.z = -0.21 + 1.59 * (0.5 - 0.5 * cos(t * 6.2));
    }
  }

  // --- Kaca depan, kap dan atap ---
  const windshield = createBox(cabin, white, 0, 1.55, -1.106, 2.16, 0.97, 0.009, 6, 0.24);
  windshield.rotation.x = 0.34;
  const roof = createBox(cabin, red, 0, 2.04, -0.55, 2.23, 0.107, 1.13, 11);
  const hood = createBox(cabin, red, 0, 1.023, -1.84, 2.08, 0.148, 1.59, 11);
  const bushes = [];
  for (let i = 0; i < 32; i++) {
    bushes.push(createMesh(scene, planeGeometry, [0.48, 0.55, 0.53], 0, 1, 0, 9, 1, textures.bush));
  }

  // Siluet penumpang hanya dipakai saat kamera berada di luar kendaraan.
  const silhouettes = createGroup(truck, 0, 0, -0.346);
  for (const h of [-1, 1]) {
    createBox(silhouettes, seat, h * 0.506, 1.22, 0.25, 0.45, 0.58, 0.15);
    createBox(silhouettes, dark, h * 0.506, 1.542, 0.25, 0.285, 0.213, 0.126);
    createOval(silhouettes, h < 0 ? [0.31, 0.292, 0.27] : [0.118, 0.115, 0.13], 0.506 * h, 1.187, 0.067, 0.222, 0.264, 0.175);
    createOval(silhouettes, [0.62, 0.415, 0.32], 0.506 * h, 1.523, -0.013, 0.116, 0.153, 0.135);
    createOval(silhouettes, h < 0 ? [0.72, 0.546, 0.418] : [0.472, 0.33, 0.216], 0.506 * h, 1.594, 0.033, 0.132, 0.127, 0.127);
    createOval(silhouettes, trim, 0.506 * h, 1.542, 0.097, 0.116, 0.102, 0.071);
    const arm = createOval(silhouettes, [0.45, 0.295, 0.214], 0.67 * h, 1.294, -0.17, 0.056, 0.058, 0.204);
    arm.rotation.x = 0.18;
  }

  const effects = { wet: 0, wipe: 0, rain: 0 };

  // --- Animasi objek berdasarkan waktu film ---
  // Indeks shot dimulai dari 0. progress bergerak dari 0 ke 1 di dalam satu shot.
  function updateScene(t) {
    const shot = shotTimes.findLastIndex(x => t >= x);
    const progress = (t - shotTimes[shot]) / (shotTimes[shot + 1] - shotTimes[shot]);
    const isExterior = [0, 6, 11, 25, 26, 28, 29, 30].includes(shot);
    const driverView = [3, 9, 13, 17].includes(shot);
    const distance = t * 18 - 7 * smoothStep(79, 83, t);
    exterior.visible = isExterior;
    interior.visible = !isExterior;
    common.t.value = t;
    common.dist.value = distance;

    // Getaran kendaraan, perputaran roda dan sensor.
    const bump = 0.009 * sin(t * 23) + 0.007 * sin(39 * t) + 0.004 * cos(48 * t);
    const skid = smoothStep(79.6, 81.3, t) - 0.63 * smoothStep(81.5, 83.9, t);
    truck.rotation.set(0.004 * cos(19 * t), -0.39 * skid, bump - 0.058 * skid);
    truck.position.set(-0.41 * sin(0.31 * t) + 0.95 * skid, bump, 0);
    wheels.forEach(o => o.rotation.x = -distance / 0.416);
    for (const g of [cabinEquipment, rearEquipment]) {
      g.sensor.rotation.y = t * 11;
    }
    anemometer.rotation.y = t * 12;

    // Geser objek di tepi jalan relatif terhadap jarak tempuh pikap.
    poles.forEach((p, i) => p.position.z = -308 + 36 * i + distance % 36);
    roadMarkers.forEach((p, i) => p.position.z = -177 + i * 11 + distance % 11);
    bushes.forEach((p, i) => {
      const z = distance - 4 - i % 16 * 3.6;
      p.position.set((i < 16 ? 1 : -1) * (5.43 + 1.2 * sin(i * 42)), 1.05, z);
      p.visible = z < 64 && z > -80;
      p.scale.set(5, 3.5 + 0.6 * sin(i), 1);
    });

    // Posisikan kedua tornado dan sesuaikan waktu klip animasi bawaan GLB.
    for (let i = 0; i < 2; i++) {
      const { vortex, mixer } = tornadoes[i];
      let x = i ? 53 : -45;
      let z = -(i ? 282 : 166) + distance * 0.57;
      if (t >= 19.87 && t < 25.38) {
        x = i ? -60 + 4 * cos(t) : -57;
        z = -67 + 12 * (t - 20) + i * 15;
      } else if (t >= 25.38) {
        const side = t < 50 ? -1 : 1;
        x = side * (34 + i * 13 + 4 * sin(t * 0.51));
        z = -54 + (t - 25.38) * 7.1 % 94 + i * 16;
        if (shot === 9 || shot === 11) {
          x = -22;
          z = -51 + progress * 14 + i * 8;
        }
        if (shot === 13 || shot === 17) {
          z = -47 + i * 15;
          x = side * (22 + 12 * i);
        }
      }
      if (t >= 73) {
        x = 34 - 2.9 * (t - 73) + i * 7;
        z = -26 + i * 8 + (t - 73) * 7.2;
      }
      vortex.position.set(x, 49.5, z);
      vortex.rotation.z = (i ? -0.095 : 0.104) + 0.04 * sin(t * 0.67 + i);
      mixer.setTime(t * 0.49);
      for (let l = 0; l < 15; l++) {
        const f = (l * 0.17 + t * 0.62) % 1;
        const p = mistParticles[i * 15 + l];
        const size = 5 + f * 10;
        p.position.set(x + sin(l * 37 + t * 3) * 6 * f + 49.5 * sin(vortex.rotation.z), 0.25 + f * 2.3, z + cos(l * 37 + t * 3) * 6 * f);
        p.scale.set(size, size * 0.55, 1);
      }
    }

    // Kedua lintasan sapi memakai model yang sama dengan arah berlawanan.
    const secondPass = t > 54;
    const cowProgress = secondPass ? smoothStep(56.45, 59.12, t) : smoothStep(46.08, 48.98, t);
    cow.visible = (t >= 46.12 && t < 49.37) || (t >= 56.47 && t < 59.09);
    cow.position.set((secondPass ? -1 : 1) * lerp(-10, 10, cowProgress), 3.08 + 1.22 * sin(PI * cowProgress) - cowProgress * 1.47, -14 + cowProgress * 5);
    cow.rotation.set(0.54 * cos(t * 3.2), 0.38 * sin(4 * t) + (secondPass ? PI : 0), -0.66 + 1.58 * cowProgress);
    if (interior.visible) {
      animatePassengers(t);
    }
    windshield.visible = true;
    for (const m of [hood, roof, ...roofLights]) {
      m.visible = !driverView || m === hood;
    }

    // --- Kamera film ---
    // Tentukan FOV, posisi, titik pandang dan kemiringan untuk masing-masing shot.
    const setCamera = (f, at, target, tilt = 0) => {
      camera.fov = f;
      camera.position.copy(at);
      camera.lookAt(target);
      camera.rotateZ(tilt);
    };
    const focusOn = (actor, p, f, side = 0) => {
      const h = worldPosition(actor.head).add(vector(side, actor === melissa ? 0.043 : 0.068, 0));
      setCamera(f, p, h, bump * 0.48);
    };
    const driverPosition = vector(-0.41, 1.52 + bump, -0.359);
    const shake = vector(0.008 * sin(17 * t), bump, 0.008 * sin(12 * t));
    const showCabin = () => setCamera(29.3, vector(0.02, 1.463, -2.24).add(shake), vector(0, 1.369, 0), bump * 0.41);
    switch (shot) {
      case 0:
        setCamera(23, vector(4.7, 4.13 + progress * 4, 12 + distance * 0.66), vector(-4, 0.14 + progress * 4, -50 + distance * 0.66), -0.015);
        break;
      case 1:
      case 4:
      case 10:
      case 23:
        setCamera(26, vector(0.065, 1.527, -0.862).add(shake), vector(0.32, 1.521, 0.126), bump);
        break;
      case 2:
      case 5:
      case 20:
      case 22:
        focusOn(bill, vector(-0.026, 1.55, -0.779).add(shake), 23, 0.015);
        break;
      case 3:
        setCamera(32, driverPosition, vector(-2.48 + 0.14 * sin(t), 2.01, -17), bump);
        break;
      case 6:
        {
          const a = 1.11 * smoothStep(19.95, 22.94, t);
          setCamera(37, vector(0.12, 2.23, -0.13), vector(-20 * sin(a), 3.68, -20 * cos(a)), 0.042 * sin(t * 2));
          break;
        }
      case 7:
      case 14:
      case 18:
      case 27:
        showCabin();
        break;
      case 8:
        setCamera(23, vector(-0.37, 1.51, -1.62).add(shake), vector(-0.315, 1.49, 0.27));
        break;
      case 9:
        setCamera(39, driverPosition, vector(-11, 4.97, -22 + progress * 5), -0.04);
        break;
      case 11:
        setCamera(31, vector(-1.192, 1.048, -0.43), vector(-5.8, 1.42, -13), bump);
        break;
      case 12:
      case 16:
      case 21:
        focusOn(melissa, vector(0.234, 1.542, -0.42).add(shake), shot === 16 ? 17.6 : 20.4, 0.015);
        break;
      case 13:
      case 17:
        {
          const dir = secondPass ? 1 : -1;
          setCamera(30, driverPosition, vector(dir * (7.92 - 14.7 * cowProgress), 3.74 - 0.98 * cowProgress, -12), 0.036 * sin(4 * t));
          break;
        }
      case 15:
      case 19:
        focusOn(jo, vector(-0.091, 1.542, -0.378).add(shake), 26.5, 0.068);
        break;
      case 24:
        setCamera(28, vector(-0.053, 1.518, -0.622).add(shake), vector(lerp(-0.359, 0.474, smoothStep(0, 0.57, progress)), lerp(1.608, 1.555, smoothStep(0, 0.57, progress)), 0.1), 0.021 * sin(PI * progress));
        break;
      case 25:
        setCamera(24, vector(-1.34, 0.134, -5.67 + progress * 7), vector(-0.739, 0.117, -3.72 + progress * 6.55), 0.08);
        break;
      case 26:
        setCamera(19.4, vector(-22, 2.08, -14 + progress * 41), vector(1.18, 1.66, -2.19), 0.016);
        break;
      case 28:
        setCamera(21, vector(-1.18, 0.511, -12 + progress * 7.5), vector(0, 0.87, -0.6), -0.058);
        break;
      case 29:
        setCamera(29, vector(-2.23, 0.244, -3.8 + progress * 6), vector(-0.56, 0.282, -2.6 + progress * 5.4), 0.09);
        break;
      default:
        setCamera(23, vector(1.35, 0.21, 3.88), vector(0.42, 0.21, 1.21), -0.07);
    }

    // Sisakan sensor saat kamera berada di atas pikap.
    const showBody = shot !== 6;
    silhouettes.visible = showBody;
    truckBody.visible = showBody;
    rearEquipment.station.visible = showBody;
    wheels.forEach(wheel => wheel.visible = showBody);

    // Langit mengikuti posisi kamera. Bidang partikel selalu menghadap kamera.
    sky.position.copy(camera.position);
    sprayParticles.forEach((m, i) => {
      const a = (i * 0.389 + t * 1.93) % 1;
      const h = i < 11 ? 1 : -1;
      m.position.set(h * (0.91 + a * 0.62), 0.08 + a * 0.51, (i % 2 ? -1.57 : 1.77) + a * 2.8);
      m.scale.set(1.54 * a + 0.24, 0.8 * a + 0.15, 1);
      m.visible = shot !== 6;
    });
    for (const m of [...bushes, ...mistParticles, ...sprayParticles, ...headlightGlows]) {
      m.quaternion.copy(camera.quaternion);
    }

    // Perbarui matriks dunia sebelum mengirim transformasi tulang ke shader.
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    if (interior.visible) {
      for (const actor of passengers) {
        for (const o of actor.skins) {
          const dst = o.material.uniforms.bones.value;
          const sk = o.skeleton;
          const tmp = new THREE.Matrix4();
          for (let i = 0; i < sk.bones.length; i++) {
            tmp.multiplyMatrices(o.bindMatrixInverse, sk.bones[i].matrixWorld)
              .multiply(sk.boneInverses[i])
              .multiply(o.bindMatrix)
              .toArray(dst, 16 * i);
          }
        }
      }
    }

    // Sesuaikan tetesan air, hujan dan sapuan wiper dengan letak kamera.
    effects.wipe = +driverView;
    effects.wet = driverView ? 0.93 : [7, 8, 12, 14, 18, 27].includes(shot) ? 0.61 : isExterior ? 0.058 : 0.083;
    effects.rain = isExterior ? 0.89 : driverView ? 0.62 : 0.14;
    return effects;
  }

  return { updateScene, items, scene, camera, common };
}

// --- Vertex shader untuk posisi objek dan gerak tulang ---
const vertexShader = `
#ifdef PERSON
#ifndef USE_SKINNING
attribute vec4 skinIndex, skinWeight;
#endif
uniform mat4 bones[56];
#endif
varying vec3 W, N, P;
varying vec2 U;

void main() {
  vec4 v = vec4(position, 1.0);
  vec3 n = normal;
#ifdef PERSON
  mat4 B = bones[int(skinIndex.x)] * skinWeight.x + bones[int(skinIndex.y)] * skinWeight.y + bones[int(skinIndex.z)] * skinWeight.z + bones[int(skinIndex.w)] * skinWeight.w;
  v = B * v;
  n = mat3(B) * n;
#endif
  P = position;
  W = (modelMatrix * v).xyz;
  N = normalize(mat3(modelMatrix) * n);
  U = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}
`;

// --- Fragment shader untuk material, cahaya dan cuaca ---
const fragmentShader = `
uniform float t, dist, k, alpha;
uniform vec3 paint;
uniform sampler2D tex, noiseMap, skyTex;
varying vec3 W, N, P;
varying vec2 U;
float noise2(vec2 p) {
  return texture2D(noiseMap, p).r;
}
float sat(float x) {
  return clamp(x, 0.0, 1.0);
}

void main() {
  vec3 E = W - cameraPosition, V = normalize(E), n = normalize(N), c = paint;
  float D = length(E), a = alpha;
  vec3 fog = vec3(0.394, 0.461, 0.567);
  float flash = pow(max(0.0, cos(t * 2.15)), 130.0) * smoothstep(0.52, 0.99, sin(t * 0.83));
  if (k == 1.0) {  // Langit berawan
    vec2 p = vec2(0.5 + atan(V.z, V.x) * 0.15915, 0.5 - asin(clamp(V.y, -1.0, 1.0)) * 0.318);
    float h = max(0.008, V.y + 0.018);
    vec2 q = V.xz * 0.064 / (h + 0.06) + vec2(t * 0.003, 0.0);
    float m = noise2(q) * 0.55 + noise2(q * 2.7) * 0.32 + noise2(q * 6.0) * 0.13;
    vec3 sky = texture2D(skyTex, p).rgb;
    c = mix(fog, vec3(0.16, 0.204, 0.31) + sky * 0.19 + (m - 0.5) * 0.49, smoothstep(-0.015, 0.096, V.y));
    c += 0.13 * smoothstep(0.55, 0.94, m);
    if (V.y < 0.003) c = mix(c, vec3(0.086, 0.14, 0.158), smoothstep(0.0, 0.012, 0.003 - V.y));
  } else if (k == 2.0) {  // Jalan dan pantulan air
    vec2 p = W.xz + vec2(0, -dist);
    vec3 gravel = texture2D(tex, p * 0.19).rgb;
    float r = noise2(p * vec2(0.16, 0.029)), rut = abs(fract(p.x * 0.54 + 0.48) - 0.5);
    float mask = smoothstep(0.46, 0.65, r * 0.69 + gravel.r * 0.49 + 0.195 * step(0.32, rut));
    c = mix(gravel * vec3(0.5, 0.55, 0.6) + vec3(0.035, 0.026, 0.028), fog * (0.46 + 0.43 * pow(1.0 - abs(V.y), 5.0)), mask);
    c *= 1.0 - 0.78 * (1.0 - smoothstep(0.55, 1.3, length(W.xz / vec2(1.59, 3.6))));
    c = mix(c, vec3(0.062, 0.116, 0.061) * (0.67 + r), smoothstep(3.52, 4.75, abs(p.x) + 0.39 * r));
  } else if (k == 3.0) {  // Riak air danau
    vec2 uv = (W.xz - vec2(0, dist)) * 0.013;
    float r = noise2(uv * vec2(0.8, 5.0) + t * 0.073) * 0.7 + noise2(uv * 3.0 - t * 0.11) * 0.3;
    c = mix(vec3(0.075, 0.157, 0.213), fog, 0.42 + 0.39 * r - abs(V.y) * 0.56) + 0.106 * (r - 0.5);
  } else if (k == 4.0) {  // Pusaran tornado
    float r = noise2(W.xy * 0.023 + t * 0.08) + 0.4 * noise2(W.yz * 0.13 - t * 0.2);
    c = vec3(0.21, 0.255, 0.34) + r * 0.218 + 0.08 * n.y;
    a *= 0.5 + 0.37 * r;
  } else if (k == 5.0) {  // Kabut dan semburan air
    vec2 q = U - 0.5;
    float v = length(q);
    if (v > 0.5) discard;
    float d = noise2(U * 0.25 + W.xy * 0.023 + vec2(0.12, 0.05) * t);
    a *= 1.0 - smoothstep(0.05, 0.5, v + 0.12 * (d - 0.5));
    c *= 0.8 + d * 0.42;
  } else if (k == 6.0) {  // Kaca
    c = vec3(0.27, 0.368, 0.451);
    a *= 0.54 + 0.37 * pow(1.0 - abs(dot(n, V)), 3.0);
  } else {
    if (k == 7.0 || k == 8.0 || k == 9.0) {
      vec4 d = texture2D(tex, U);
      if (d.a < 0.32) discard;
      c *= d.rgb;
    }
    if (k == 13.0) {  // Tekstur Melissa
      c = texture2D(tex, U).rgb;
      if (c.r > c.b * 1.16 && c.r < 0.49) c *= 1.48;
    }
    if (k == 8.0) {  // Warna pakaian
      c = mix(c, vec3(dot(c, vec3(0.3, 0.51, 0.19))), 0.14);
    }
    if (k == 10.0) {  // Pola radial
      float q = length(P.yz);
      c = paint * (0.84 + 0.16 * sin(atan(P.y, P.z) * 28.0));
    }
    // Arah cahaya, pantulan material dan sorotan cat pikap.
    vec3 light = normalize(vec3(0.64, 0.53, -0.75));
    float lit = max(dot(n, light), 0.0), sp = pow(max(0.0, dot(reflect(-light, n), -V)), 21.0);
    c *= vec3(0.56, 0.605, 0.69) + 0.41 * lit + 0.105 * n.y;
    c += vec3(0.67, 0.82, 1.0) * (sp * (k == 11.0 ? 0.38 : 0.068) + pow(1.0 - abs(dot(V, n)), 4.0) * 0.065);
    if (k == 11.0) c += vec3(0.105, 0.12, 0.15) * max(n.y, 0.0);
    if (k == 12.0) c = paint;
  }
  if (k != 1.0) c = mix(c, fog, 1.0 - exp(-D * 0.0039));
  gl_FragColor = vec4(c + flash * 0.125, a);
}
`;

// --- Shader layar untuk hujan, tetesan air dan wiper ---
const postShader = `
uniform sampler2D frameTex, drops;
uniform float t, wet, wipe, rain;
varying vec2 u;
float sat(float a) {
  return clamp(a, 0.0, 1.0);
}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float sweep(vec2 p, float angle) {
  float a = atan(p.y, p.x), r = length(p);
  return smoothstep(0.19, 0.26, r) * (1.0 - smoothstep(0.96, 1.02, r)) * smoothstep(0.03, 0.13, a) * (1.0 - smoothstep(1.68, 1.78, a)) * sat(1.0 - abs(a - angle) * 0.58);
}

void main() {
  vec2 q = u * vec2(2.35, 1.0);
  // Gerakan sapuan di kaca mengikuti rotasi bilah wiper.
  float angle = 0.11 + 1.56 * (0.5 - 0.5 * cos(t * 6.2));
  float clear = max(sweep(q - vec2(0.17, -0.09), angle), sweep(q - vec2(1.24, -0.09), angle)) * wipe;
  vec3 drip = texture2D(drops, q * 1.07 + vec2(t * 0.005, t * 0.061)).rgb;
  vec3 tiny = texture2D(drops, q * 2.41 + vec2(0.0, t * 0.018)).rgb;
  float w = wet * (1.0 - 0.965 * clear);
  vec2 shift = ((drip.rg - 0.5) * 0.042 + (tiny.rg - 0.5) * 0.008) * w;
  vec3 c = texture2D(frameTex, clamp(u + shift, 0.0, 1.0)).rgb;
  c += w * (drip.b * 0.31 + tiny.b * 0.145 + (drip.g - 0.5) * 0.075);
  vec2 s = vec2(q.x * 340.0 + q.y * 62.0, q.y * 13.0 + t * 22.0);
  float f = hash(floor(s));
  c += rain * 0.15 * step(0.934, f) * (1.0 - abs(fract(s.y) - 0.5) * 2.0) * sat((f - 0.934) * 14.0);
  c *= 1.0 - 0.28 * dot(u - 0.5, u - 0.5);
  c += 0.024 * (hash(floor(q * 470.0) + fract(t) * 54.0) - 0.5);
  gl_FragColor = vec4(c * vec3(0.982, 0.994, 1.045), 1.0);
}
`;

// --- Render hasil kamera, lalu tambahkan efek pada kaca ---
function setupPostProcessing(renderer, textures) {
  const target = new THREE.WebGLRenderTarget(renderer.domElement.width, renderer.domElement.height);
  const screen = new THREE.Scene();
  const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    frameTex: { value: target.texture },
    drops: { value: textures.drops },
    t: { value: 0 },
    wet: { value: 0 },
    wipe: { value: 0 },
    rain: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    vertexShader: `
      varying vec2 u;
      void main() {
        u = uv;
        gl_Position = vec4(position, 1.);
      }
    `,
    fragmentShader: postShader
  });
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  function setResolution(width) {
    const height = Math.round(width / aspectRatio);
    renderer.setSize(width, height, false);
    target.setSize(width, height);
  }

  function render(scene, camera, time, effects) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);

    uniforms.t.value = time;
    uniforms.wet.value = effects.wet;
    uniforms.wipe.value = effects.wipe;
    uniforms.rain.value = effects.rain;
    renderer.render(screen, screenCamera);
  }
  return { render, setResolution };
}

// --- Pemutar dan timeline ---
async function main() {
  const renderer = createRenderer();
  const { models, textures } = await loadAssets();
  const { scene, camera, updateScene } = buildScene(models, textures);
  const { render, setResolution } = setupPostProcessing(renderer, textures);

  const playButton = getElement('go');
  const slider = getElement('seek');
  const cuts = getElement('cuts');
  const speed = getElement('speed');
  const clock = getElement('clock');
  const shotNumber = getElement('shot');

  let time = 0;
  let previousTime = 0;
  let playing = true;
  let needsRender = true;

  function requestDraw() {
    needsRender = true;
  }
  const { resetCamera, updateCamera } = setupControls(camera, renderer.domElement, requestDraw);

  function play(active) {
    if (active && time >= duration) seek(0);
    playing = active;
    previousTime = 0;
    playButton.textContent = active ? 'Jeda' : time >= duration ? 'Ulang' : 'Putar';
  }

  function seek(seconds) {
    time = THREE.MathUtils.clamp(seconds, 0, duration);
    resetCamera();
    if (!playing) playButton.textContent = time >= duration ? 'Ulang' : 'Putar';
    requestDraw();
  }

  function formatTime(seconds) {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    const remainder = String(Math.floor(seconds % 60)).padStart(2, '0');
    return minutes + ':' + remainder;
  }

  function updatePanel(frameTime) {
    slider.value = time;
    clock.textContent = formatTime(time) + ' / ' + formatTime(duration);
    const shot = shotTimes.findLastIndex(start => start <= frameTime) + 1;
    shotNumber.textContent = String(shot).padStart(2, '0') + ' / ' + (shotTimes.length - 1);
    if (document.activeElement !== cuts) {
      cuts.selectedIndex = Array.from(cuts.options).findLastIndex(option => Number(option.value) <= time);
    }
  }

  // --- Tombol pemutar, mouse dan keyboard ---
  playButton.addEventListener('click', () => play(!playing));

  slider.addEventListener('input', () => {
    play(false);
    seek(Number(slider.value));
  });

  cuts.addEventListener('change', () => {
    seek(Number(cuts.value));
    play(true);
    cuts.blur();
  });

  getElement('res').addEventListener('change', event => {
    setResolution(Number(event.target.value));
    requestDraw();
  });

  getElement('hide').addEventListener('click', () => document.body.classList.add('clean'));
  renderer.domElement.addEventListener('click', () => document.body.classList.remove('clean'));

  window.addEventListener('keydown', event => {
    if (event.code === 'Space') {
      event.preventDefault();
      play(!playing);
    }
    if (event.code === 'KeyH') document.body.classList.toggle('clean');
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      play(false);
      const step = event.code === 'ArrowLeft' ? -1 : 1;
      seek(time + step / fps);
    }
  });

  // --- Animation Loop ---
  function animate(now) {
    const dt = previousTime ? (now - previousTime) * 0.001 : 0;
    previousTime = now;
    if (playing) time += dt * Number(speed.value);

    if (playing && time >= duration) {
      time = duration;
      play(false);
      requestDraw();
    }

    // Saat dijeda, gambar ulang hanya jika pengguna mengubah kamera atau timeline.
    if (playing || needsRender) {
      const frameTime = Math.min(time, duration - 0.0001);
      const effects = updateScene(frameTime);
      updateCamera();
      render(scene, camera, frameTime, effects);
      updatePanel(frameTime);
      needsRender = false;
    }
    requestAnimationFrame(animate);
  }

  getElement('load').remove();
  requestAnimationFrame(animate);
}

// Ekspor offline memakai data adegan yang sama tanpa membuka browser.
export { modelNames, buildScene, vertexShader, fragmentShader, postShader, duration, fps };

if (typeof document !== 'undefined') {
  main().catch(error => {
    getElement('load').textContent = 'Gagal memuat proyek. ' + error.message;
    console.error(error);
  });
}
