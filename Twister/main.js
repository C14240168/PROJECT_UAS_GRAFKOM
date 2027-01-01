// --- Import Three.js ---
import * as THREE from 'three';
import { MeshoptDecoder } from './lib/meshopt_decoder.module.js';
import { Water } from './lib/Water.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// --- Pengaturan film ---
// Awal setiap bagian pada 24 fps. Frame terakhir menandai akhir cuplikan.
const shotFrames = [
  0, 114, 188, 233, 342, 437, 472, 588, 664, 760, 836, 930,
  992, 1109, 1183, 1232, 1270, 1340, 1406, 1464, 1499, 1546,
  1597, 1651, 1681, 1725, 1756, 1892, 1944, 1967, 1981, 2016
];
const shotTimes = shotFrames.map(frame => frame / 24);
const duration = shotTimes.at(-1);
const aspectRatio = 2.35;
const fps = 24;
const getElement = id => document.getElementById(id);

// --- Renderer ---
function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  const width = Number(getElement('res').value);
  renderer.setSize(width, Math.round(width / aspectRatio), false);
  getElement('stage').appendChild(renderer.domElement);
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

// Posisi pikap selalu dekat asal koordinat render. Medan yang bergeser.
// Drone menyimpan posisi di dunia. Hanya Orbit memakai pusat pikap tiap frame.
function setupControls(camera, canvas, redraw, pause, protect, terrain, truck) {
  const $ = getElement;
  const eye = new THREE.PerspectiveCamera();
  const offset = terrain.position;
  const center = vector(), lastCenter = vector(), local = vector(), target = vector();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const orbit = new OrbitControls(eye, canvas);
  orbit.enabled = false;
  orbit.enablePan = false;
  orbit.enableZoom = false;
  orbit.minPolarAngle = 0.035;
  orbit.maxPolarAngle = Math.PI * 0.53;
  orbit.minDistance = 4.15;
  orbit.maxDistance = 145;
  orbit.addEventListener('change', redraw);
  let mode = 'film', roll = 0, yaw = 0, pitch = 0, zoom = 1;
  let drag = null, previous = 0, stored = null, hit = false;
  const keys = new Set(), delta = vector();
  const clamp = THREE.MathUtils.clamp;
  const coords = $('coords'), label = $('mode'), rate = $('rate');

  function pickup() {
    truck.getWorldPosition(center);
    center.y += 1.22;
    return center;
  }
  function sync() {
    orbit.enabled = mode === 'orbit';
    for (const id of ['drone','orbit','reset']) $(id).setAttribute('aria-pressed', String(id === (mode==='film'?'reset':mode)));
    document.body.dataset.mode = mode;
    label.textContent = mode==='drone'?'Drone':mode==='orbit'?'Orbit':'Film';
    $('hint').textContent = mode==='drone'?'WASD gerak · E naik · Q turun · Shift cepat · Seret untuk melihat · Spasi putar/jeda · R kembali':
      mode==='orbit'?'Seret untuk mengitari pikap · Gulir untuk jarak · R kembali':'Seret untuk melihat · Gulir untuk zoom · Q/E roll · F drone · O orbit';
    $('go').title = 'Putar atau jeda (Spasi)';
    label.classList.remove('protected');
    label.title = '';
    hit = false; keys.clear(); previous = 0; drag = null; redraw();
  }
  function resetCamera() {
    mode='film'; yaw=pitch=roll=0; zoom=1; sync();
  }
  function startDrone(pos,q,fov,fromFilm=false) {
    pause();
    mode='drone';
    // Konversi koordinat lokal hanya pada saat masuk, lepas dari gerak mobil.
    local.copy(pos);
    if (fromFilm && local.distanceTo(pickup()) < 3.8) {
      // Kamera film bisa berada di dalam bodi. Mulai di luar agar bebas terbang.
      local.set(3.9,0.62,-6.2).add(center);
      eye.position.copy(local);
      eye.lookAt(center);
      q=eye.quaternion;
      fov=35;
    }
    protect(local,false,true);
    eye.position.copy(local).sub(offset);
    angles.setFromQuaternion(q,'YXZ');
    eye.fov=clamp(fov,14,100);
    sync();
  }
  function toggleDrone() {
    if(mode==='drone') return resetCamera();
    startDrone(camera.position,camera.quaternion,camera.fov,mode==='film');
  }
  function toggleOrbit() {
    if(mode==='orbit') return resetCamera();
    pause();
    eye.position.copy(camera.position);
    const d=eye.position.distanceTo(pickup());
    if(d<4.25 || d>orbit.maxDistance)eye.position.set(4.6,1.05,-6.35).add(center);
    eye.fov=clamp(camera.fov,25,65);roll=0;mode='orbit';
    orbit.target.copy(center);
    lastCenter.copy(center);
    sync();orbit.update();
  }
  function aimTruck() {
    if(mode!=='drone')return;
    // Arah diambil satu kali. Tidak ada lookAt otomatis selama pemutaran.
    eye.lookAt(target.copy(pickup()).sub(offset));
    angles.setFromQuaternion(eye.quaternion,'YXZ'); redraw();
  }
  $('aim').onclick=aimTruck;
  $('drone').onclick=toggleDrone;
  $('orbit').onclick=toggleOrbit;
  $('reset').onclick=resetCamera;
  $('saveView').onclick=()=>{
    stored={pos:camera.position.clone().sub(offset),q:camera.quaternion.clone(),fov:camera.fov};
    $('recall').disabled=false;
    $('saveView').textContent='Tersimpan ✓';
    setTimeout(()=>$('saveView').textContent='Simpan pose',1500);
  };
  $('recall').onclick=()=>{
    if(stored) startDrone(target.copy(stored.pos).add(offset),stored.q,stored.fov);
  };
  canvas.addEventListener('pointerdown',e=>{
    if(orbit.enabled||drag||e.button!==0)return;
    document.activeElement?.blur();canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||orbit.enabled)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    const speed=clamp(camera.fov/50,0.6,1.8)*Math.min(0.012,2.8/canvas.clientHeight);
    if(mode==='drone'){
      angles.y-=dx*speed;angles.x=clamp(angles.x-dy*speed,-1.553,1.553);
    }else{yaw-=dx*speed;pitch=clamp(pitch+dy*speed,-1.5,1.5)}
    redraw();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null});
  function lens(amount){
    if(mode==='film')zoom=clamp(zoom+amount/1000,0.34,1.84);
    else if(mode==='drone')eye.fov=clamp(eye.fov+amount*0.05,14,100);
    else eye.position.sub(center).multiplyScalar(Math.exp(amount*0.001)).clampLength(orbit.minDistance,orbit.maxDistance).add(center);
    redraw();
  }
  canvas.addEventListener('wheel',e=>{e.preventDefault();lens(e.deltaY)},{passive:false});
  $('wider').onclick=()=>lens(100);$('closer').onclick=()=>lens(-100);
  const moves=new Set(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','KeyZ','KeyX','ShiftLeft','ShiftRight']);
  function press(code){
    if(!keys.size)previous=performance.now()-16;
    keys.add(code);redraw();
  }
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(mode==='drone' && moves.has(e.code)){
      e.preventDefault();
      if(!e.repeat)press(e.code);
      return;
    }
    if(!e.repeat){
      if(e.code==='KeyR')resetCamera();
      if(e.code==='KeyF')toggleDrone();
      if(e.code==='KeyG')aimTruck();
      if(e.code==='KeyO')toggleOrbit();
    }
    if(mode!=='drone' && (e.code==='KeyQ'||e.code==='KeyE')){
      roll+=e.code==='KeyQ'?-0.035:0.035;redraw();
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{keys.clear();drag=null});
  for(const button of document.querySelectorAll('[data-fly]')){
    const code='Key'+button.dataset.fly;
    button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);press(code)};
    button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>keys.delete(code);
    button.oncontextmenu=e=>e.preventDefault();
  }
  function tick(now){
    if(mode!=='drone'||!keys.size)return;
    const dt=clamp((now-previous)/1000,0,0.10);
    previous=now;
    const key=c=>Number(keys.has('Key'+c));
    const step=dt*Number(rate.value)*(keys.has('ShiftLeft')||keys.has('ShiftRight')?3:1);
    delta.set(key('D')-key('A'),key('E')-key('Q'),key('S')-key('W')).normalize()
      .applyAxisAngle(eye.up,angles.y).multiplyScalar(step);
    angles.z+=dt*(key('Z')-key('X'));
    if(delta.lengthSq()>0){
      // Periksa lintasan pendek agar tidak melompati pembatas saat terbang cepat.
      const count=Math.ceil(delta.length()/0.095);
      delta.divideScalar(count);
      local.copy(eye.position).add(offset);
      hit=false;
      for(let j=0;j<count;j++){
        local.add(delta);
        if(protect(local,false,true))hit=true;
      }
      eye.position.copy(local).sub(offset);
    }
    redraw();
  }
  function apply(){
    if(mode==='film'){
      camera.rotateY(yaw);camera.rotateX(-pitch);camera.rotateZ(roll);
      camera.fov=Math.min(110,camera.fov*zoom);
    }else{
      if(mode==='orbit'){
        // Ikuti perubahan pusat, termasuk gerakan menyamping saat pikap selip.
        pickup();
        eye.position.add(center).sub(lastCenter);
        orbit.target.copy(center);lastCenter.copy(center);
        orbit.update();
        hit=protect(eye.position,false);
        camera.position.copy(eye.position);camera.lookAt(center);camera.rotateZ(roll);
      }else{
        // Jangan tulis balik offset atau dorongan mobil ke posisi dunia Drone.
        camera.position.copy(eye.position).add(offset);
        camera.quaternion.setFromEuler(angles);
      }
      camera.fov=eye.fov;
      if(label.classList.contains('protected')!==hit){
        label.classList.toggle('protected',hit);
        label.title=hit?'Batas kamera aktif':'';
      }
    }
    const p=mode==='drone'?eye.position:mode==='orbit'?target.copy(camera.position).sub(offset):camera.position;
    const xyz=p.x.toFixed(1)+' / '+p.y.toFixed(1)+' / '+p.z.toFixed(1)+' m  ·  '+camera.fov.toFixed(0)+'°';
    if(coords.textContent!==xyz)coords.textContent=xyz;
  }
  window.addEventListener('resize',redraw);
  sync();
  return {resetCamera,toggleDrone,tick,apply,get manual(){return mode!=='film'},get free(){return mode==='drone'},
    get viewS(){return mode==='drone'?-eye.position.z:undefined}};
}

// --- TextureLoader dan GLTFLoader ---
const textureFiles = ['sky.jpg', 'road.jpg', 'noise.png', 'drops.png', 'bush.png', 'waternormals.jpg'];
const billModel = 'Male_Adult_08.high';
const joModel = 'Female_Adult_17.high';
const melissaModel = 'Business_Female_01.high';
const modelNames = [
  'old', billModel, melissaModel, joModel, 'phone', 'wind',
  'dorothy', 'tornado', 'binoc', 'cow', 'wiper', 'pole'
];

async function loadAssets() {
  const textureLoader = new THREE.TextureLoader();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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

  if (window.assets) {
    Object.values(window.assets).forEach(url=>URL.revokeObjectURL(url));
    window.assets = null;
  }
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
    levels: {value:vector(1,1,1)},
    // Arah cahaya tetap, azimut 60° dan elevasi 32° seperti film sebelumnya.
    keyDir: {value:vector(sin(PI/3)*cos(32*PI/180),sin(32*PI/180),-cos(PI/3)*cos(32*PI/180))},
    storm: {value:0}, shadows:{value:1}, castOn:{value:0},
    castMap: {value:null}, lightPV:{value:new THREE.Matrix4()},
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
  const crew = createGroup(cabin);
  const white = [1, 1, 1];
  const red = [0.62, 0.066, 0.065];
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
      tex: { value: kind === 6 ? textures.drops : map || textures.road },
      k: { value: kind },
      paint: { value: vector(...color) },
      alpha: { value: alpha },
      bones: { value: object.isSkinnedMesh ? new Float32Array(80 * 12) : null }
    };
    // Objek yang banyak memenuhi layar memakai kode khusus per bahan.
    // Dengan k konstan, compiler GPU dapat membuang cabang yang tak terpakai.
    const defines={WEB_DEPTH:1};
    if(object.isSkinnedMesh)defines.PERSON=1;
    else if([0,1,2,3,6,9,14].includes(kind))defines.FIXED_KIND=kind.toFixed(1);
    object.material = new THREE.ShaderMaterial({
      uniforms,
      defines,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      transparent: alpha < 1,
      depthWrite: alpha >= 1
    });
    object.renderOrder = alpha < 1 ? 10 : 0;
    // Geometri kaku hanya dikirim ke GPU jika masuk bidang pandang.
    // Siluet karakter berubah mengikuti tulang, jadi gunakan seluruh rig.
    object.frustumCulled = !object.isSkinnedMesh;
    if (object.frustumCulled && !object.geometry.boundingSphere) {
      object.geometry.computeBoundingSphere();
      if (kind===9 || kind===14) object.geometry.boundingSphere.radius+=0.24;
    }
    // Isi depth buffer dengan objek dekat sebelum menggambar latar.
    if (kind===2 || kind===14) object.renderOrder = 1;
    if (kind===9) object.renderOrder = 2;
    if (kind===3) object.renderOrder = 3;
    if (kind===1) object.renderOrder = 4;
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
  const sky = createMesh(scene, new THREE.SphereGeometry(880, 48, 28), white, 0, 0, 0, 1);
  const terrain = createGroup();
  // s adalah jarak sepanjang arah -Z dalam meter. Satu fungsi dipakai untuk
  // membangun permukaan dan menempatkan pikap, kamera, tiang serta tanaman.
  function centerX(s) {
    const bend = (start, end) => smoothStep(start, end, s);
    return 7.55 * bend(4, 86) - 4.2 * bend(85, 178)
      + 4.8 * bend(204, 403) - 9.1 * bend(435, 601)
      + 13.4 * bend(653, 756) - 7.4 * bend(756, 849)
      + 4.5 * sin(s * 0.009) * bend(835, 950)
      + 8 * bend(1390, 1515) - 16 * bend(1530, 1650);
  }

  function roadHeight(s) {
    return 7.95 * (1 - smoothStep(-44, 90, s)) + 0.16 * sin(s * 0.023)
      + 0.82 * (smoothStep(583, 690, s) - smoothStep(703, 795, s))
      + 2.2 * smoothStep(1460, 1610, s);
  }
  function bank(s) {
    return 1 - smoothStep(58, 108, s)
      + smoothStep(578, 631, s) - smoothStep(712, 759, s)
      + smoothStep(1498, 1550, s);
  }
  function edge(s, side) {
    return 6.55 + 0.47 * sin(s * 0.18 + side) + 0.25 * sin(0.45 * s)
      + (32 + 5 * cos(0.104 * s + side)) * bank(s);
  }
  function groundY(s, x) {
    const d = Math.abs(x);
    const h = roadHeight(s);
    if (d <= 3.45) return h - 0.009 * d;
    const lip = edge(s, Math.sign(x));
    const grass = h - 0.03 + (0.11 + 0.07 * sin(s * 0.73 + x)) * smoothStep(3.45, 5, d)
      + bank(s) * smoothStep(5, 20, d) * (0.4 * cos(x * 0.29 + s * 0.12) - 0.38);
    return lerp(grass, -1.4, smoothStep(lip, lip + 3.8, d));
  }
  const shore = [];
  const roadUV = [];
  const indices = [];
  for (let j = 0; j <= 1160; j++) {
    const s = -300 + 2 * j;
    const section = side => {
      const width = edge(s, side);
      return [1.2, 3.45, 4.3, 5.35, width, width + 1.2, width + 2.4, width + 3.8].map(x => side * x);
    };
    const row = [...section(-1).reverse(), 0, ...section(1)];
    row.forEach((x, i) => {
      const p = shore.length / 3;
      shore.push(centerX(s) + x, groundY(s, x), -s);
      roadUV.push(x, s);
      if (j && i) {
        const a = p - row.length;
        indices.push(a - 1, a, p, a - 1, p, p - 1);
      }
    });
  }

  // Gabungkan objek kecil dengan material yang sama menjadi satu geometri.
  function meshData(positions, uv, faces) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }
  const road = createMesh(terrain, meshData(shore, roadUV, indices), white, 0, 0, 0, 2, 1, textures.road);
  // --- Air danau: bidang, normal map dan pantulan Water.js ---
  const lakeSurface = new THREE.PlaneGeometry(1950, 3350);
  const rippleStrength = 1.25;
  let lake;
  if (textures.waternormals) {
    // Kanal RGB pada normal map menyimpan arah normal, bukan warna air.
    const waterNormals = textures.waternormals;
    waterNormals.wrapS = waterNormals.wrapT = THREE.RepeatWrapping;
    lake = new Water(lakeSurface, {
      textureWidth: 512, textureHeight: 256,
      waterNormals,
      sunDirection: common.keyDir.value.clone(),
      sunColor: 0x516280,
      waterColor: 0x244a59,
      distortionScale: rippleStrength,
      fog: false
    });
    lake.material.uniforms.size.value = 3.45;
    // Di proyek ini lingkungan bergeser relatif terhadap mobil. Kembalikan
    // koordinat danau sebelum membaca tekstur agar pola tetap di danau.
    lake.material.uniforms.offsetXZ = { value: new THREE.Vector2() };
    lake.material.fragmentShader = 'uniform vec2 offsetXZ;\n' + lake.material.fragmentShader
      .replace('worldPosition.xz * size', '(worldPosition.xz + offsetXZ) * size')
      // Kabut di atas air mengurangi kontras pantulan yang jauh.
      .replace('vec4( outgoingLight, alpha )',
        'vec4( mix(outgoingLight, vec3(0.206, 0.287, 0.393), 0.36 + 0.39 * smoothstep(14.0, 165.0, distance)), alpha )');
    terrain.add(lake);
  } else {
    // Eksportir data Node tidak memiliki WebGLRenderer untuk kamera cermin.
    // Renderer Python memakai normal map yang sama dan pendekatan warna langit.
    lake = createMesh(terrain, lakeSurface, white, 0, 0, 0, 3);
  }
  lake.position.set(0, -0.83, -740);
  lake.rotation.x = -PI / 2;
  lake.renderOrder = 3;

  // Pada close-up penumpang, hitung pantulan langit dari normal air.
  // Kamera cermin Water.js tidak perlu menggambar ulang kabin dan penumpang.
  const cabinWater = lake.isWater
    ? createMesh(terrain,lakeSurface,white,0,-0.83,-740,3,1,textures.waternormals) : null;
  if(cabinWater){
    cabinWater.rotation.x = -PI/2;
    cabinWater.visible = false;
  }
  // Perbandingan untuk presentasi. Normal seragam memberi bidang tenang
  // dengan pantulan cermin yang sama, tanpa pembelokan akibat riak.
  const flatNormal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  flatNormal.needsUpdate = true;
  function setRipples(enabled) {
    if (!lake.isWater) return;
    const u = lake.material.uniforms;
    u.normalSampler.value = enabled ? textures.waternormals : flatNormal;
    cabinWater.material.uniforms.tex.value = u.normalSampler.value;
    u.distortionScale.value = enabled ? rippleStrength : 0;
  }

  function updateWater(t, s) {
    if (!lake.isWater) return;
    lake.material.uniforms.time.value = t * 0.72;
    lake.material.uniforms.offsetXZ.value.set(centerX(s), -s);
  }

  // Vegetasi memakai bush.png dan bilah rumput tiga dimensi. Benih konstan
  // menjaga posisi tumbuhan saat diputar ulang atau melompat ke detik tertentu.
  let seed = 202612;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const plants = [];
  function plantPatch(start, side) {
    const leaves = [], uv = [], faces = [];
    const grass = [], colors = [], blades = [];
    function shrub(s, d, height, spread) {
      // Pertahankan garis pandang ke danau di celah antara pepohonan.
      if (s < 100) {
        const margin = Math.abs((side * d + centerX(s) - 3.72) / Math.max(1, s + 8.6) + 0.19);
        const outer = smoothStep(0.335, 0.48, margin);
        if (s < 1 && margin < 0.62) return;
        height *= lerp(0.44, 1.17, outer) * (0.95 + 0.16 * cos(0.57 * s + d));
        spread *= 0.76;
      } else if (s > 570 && s < 773) {
        height *= (0.37 + 0.14 * sin(s + d)) * (1 - 0.54 * smoothStep(696, 738, s));
        spread *= 0.69;
      } else {
        height *= 0.67;
        spread *= 0.78;
      }
      const x = centerX(s) + side * d;
      const y = groundY(s, d * side) - height * 0.095;
      const rot = random() * PI;
      for (let q = 0; q < 3; q++) {
        const dx = 0.5 * spread * cos(rot + q * PI / 3);
        const dz = 0.5 * spread * sin(rot + q * PI / 3);
        const i = leaves.length / 3;
        leaves.push(x - dx, y, -s - dz, x + dx, y, -s + dz,
          x + dx - 0.12 * height, y + height, -s + dz, x - dx - 0.12 * height, y + height, -s - dz);
        uv.push(0, 1, 1, 1, 1, 0, 0, 0);
        faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    for (let j = 0; j < 80; j++) {
      const s = start + j + random();
      if (bank(s) > 0.10) {
        const depth = edge(s, side) - 5;
        for (let n = 0; n < 4; n++) {
          const d = 5.35 + random() * depth;
          const h = 1.3 + random() * min(d * 0.47, 5.3);
          shrub(s, d, h, h * (0.93 + random() * 0.73));
        }
        if (random() < 0.77) shrub(s, 4.8 + random() * 2, 0.9 + random() * 2.05, 2 + random() * 1.6);
      }
      if (random() < 0.49) shrub(s, 4.6 + random() * 1.48, 0.34 + random() * 0.57, 0.8 + random() * 1.62);
      for (let n = 0; n < 28; n++) {
        const z = -s - random();
        const d = side * (3.62 + 2.58 * random());
        const x = centerX(-z) + d;
        const y = groundY(-z, d) - 0.055;
        const h = (0.15 + 0.36 * random()) * smoothStep(3.46, 4.46, Math.abs(d));
        const tone = 0.33 + 0.57 * random();
        const lean = 0.24 * (random() - 0.5);
        for (let a = 0; a < 3; a++) {
          const i = grass.length / 3;
          const dx = 0.045 * cos(2.1 * a), dz = 0.045 * sin(2.1 * a);
          grass.push(x - dx, y, z - dz, x + dx, y, z + dz, x + lean + 0.105 * (a - 1), y + h * (0.67 + random() * 0.6), z + dz * 2);
          colors.push(tone, 0, tone, 0, tone, 1);
          blades.push(i, i + 1, i + 2);
        }
      }
    }
    plants.push({
      s: start + 40,
      bushes: createMesh(terrain, meshData(leaves, uv, faces), white, 0, 0, 0, 9, 1, textures.bush),
      grass: createMesh(terrain, meshData(grass, colors, blades), white, 0, 0, 0, 14)
    });
  }
  for (let s = -160; s < 1760; s += 80) {
    plantPatch(s, -1);
    plantPatch(s, 1);
  }

  // Tiang telepon di kiri dan patok di kanan jalan.
  const poles = [];
  const roadMarkers = [];
  for (let i = 0; i < 15; i++) {
    const p = addModel('pole', terrain, 6.45, 'y', true);
    p.parts[0].visible = false;
    setMaterial(p.parts[1], 0, [0.183, 0.163, 0.146]);
    poles.push(p);
  }
  for (let i = 0; i < 27; i++) {
    roadMarkers.push(createBox(terrain, trim, 0, 0, 0, 0.13, 0.68, 0.12));
  }
  function moveLandscape(s, observerS) {
    // Pusat pemilihan tiang dan semak ditentukan oleh pengamat.
    const viewS = observerS ?? s;
    terrain.position.set(-centerX(s), -roadHeight(s), s);
    const dx = centerX(s + 0.5) - centerX(s - 0.5);
    const dy = roadHeight(s + 0.5) - roadHeight(s - 0.5);
    exterior.rotation.set(Math.atan2(dy, Math.hypot(1, dx)), -Math.atan(dx), 0, 'YXZ');
    // Kepala, pegangan tangan dan sasaran kamera dihitung dalam koordinat kabin.
    // Putaran jalan diterapkan sekali sesudah semuanya berada di tempatnya.
    interior.quaternion.identity();
    poles.forEach((p, i) => {
      const at = 51 * (Math.floor(viewS / 51) + i - 5) + 17;
      p.visible = at > 139 && at < 1495;
      p.position.set(centerX(at) - 4.93, groundY(at, -4.93) + 3.23, -at);
    });
    roadMarkers.forEach((p, i) => {
      const at = 14 * (Math.floor(viewS / 14) + i - 8) + 3;
      p.visible = at > 95 && at < 1495;
      p.position.set(centerX(at) + 4.22, groundY(at, 4.22) + 0.3, -at);
    });
    const plantS = observerS ?? (s < 88 ? 0 : s);
    for (const patch of plants) {
      patch.bushes.visible = Math.abs(patch.s - plantS) < 242;
      patch.grass.visible = Math.abs(patch.s - plantS) < 103;
    }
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
    m.scale.multiply(vector(0.259, 1, 0.259));
    for (const o of m.parts) {
      setMaterial(o, 4, white, 0.45);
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
  truckBody.updateWorldMatrix(true, true);
  const wheels = [];
  const wheelParts = new Map();
  truckBody.parts.forEach((o, i) => {
    const name = o.material.name;
    if ([4, 5, 6, 7, 8, 9, 10, 70].includes(i)) {
      o.visible = false;
      return;
    }
    if (o.name.startsWith('wheel')) {
      const pair = wheelParts.get(o.parent) || {};
      pair[name === 'wheel.1' ? 'tire' : 'rim'] = o;
      wheelParts.set(o.parent, pair);
      setMaterial(o, 0, name === 'wheel.1' ? rubber : steel);
      return;
    }
    if (name === 'glass') {
      // UV bidang kaca eksterior memakai sumbu panjang tiap jendela.
      const pos = o.geometry.getAttribute('position');
      const uv = new Float32Array(pos.count * 2);
      const point = vector();
      for (let j = 0; j < pos.count; j++) {
        point.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld);
        uv[2 * j] = (o.name.startsWith('door') ? point.z : point.x) / 2.2;
        uv[2 * j + 1] = point.y / 0.82;
      }
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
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

  // Satu poros untuk ban dan pelek dari grup roda yang sama pada GLB.
  // Hitung pusat setelah transformasi skala dan posisi bodi diterapkan.
  for (const pair of wheelParts.values()) {
    const box = new THREE.Box3().setFromObject(pair.tire, true);
    const center = exterior.worldToLocal(box.getCenter(vector()));
    const radius = box.getSize(vector()).y / 2;
    const mount = createGroup(exterior, ...center);
    const axle = createGroup(mount);
    axle.attach(pair.tire);
    axle.attach(pair.rim);
    // Simpan titik terluar tapak dalam koordinat poros. Beberapa segitiga
    // memiliki vertex di posisi yang sama, cukup simpan satu kali.
    const pos = pair.tire.geometry.getAttribute('position');
    const tread = new Map();
    for (let j = 0; j < pos.count; j++) {
      const p = vector().fromBufferAttribute(pos, j).applyMatrix4(pair.tire.matrix);
      if (Math.hypot(p.y, p.z) > 0.95 * radius) {
        const key = p.toArray().map(x => x.toFixed(6)).join(',');
        if (!tread.has(key)) tread.set(key, p);
      }
    }
    wheels.push({ mount, axle, center, radius, tread: Array.from(tread.values()) });
  }

  // Pada bagian beraspal, tepi jalan turun 9 mm per meter dari garis tengah.
  // Ambil tinggi dari penampang BufferGeometry yang benar-benar dirender.
  const grid = road.geometry.getAttribute('position');
  const rowSize = 17;
  function asphaltAt(x, z) {
    const row = (terrain.position.z - z + 300) / 2;
    const i = Math.floor(row);
    const a = i * rowSize + 8, b = a + rowSize;
    const center = terrain.position.x + lerp(grid.getX(a), grid.getX(b), row - i);
    const height = terrain.position.y + lerp(grid.getY(a), grid.getY(b), row - i);
    return height - 0.009 * Math.abs(x - center);
  }

  // Lantai kamera diukur pada dua segitiga setiap sel jalan, termasuk lereng
  // bahu. Gunakan koordinat lokal medan dan permukaan air yang sedang aktif.
  const ray = new THREE.Ray(vector(),vector(0,-1,0));
  const va=vector(),vb=vector(),vc=vector(),vd=vector(),hit=vector();
  function floorAt(x,z) {
    const X=x-terrain.position.x, Z=z-terrain.position.z;
    const row=Math.floor((300-Z)/2), water=terrain.position.y+lake.position.y;
    if(row<0||row>=1160)return water;
    ray.origin.set(X,150,Z);
    for(let j=row*17;j<row*17+16;j++){
      if(X<Math.min(grid.getX(j),grid.getX(j+17))||X>Math.max(grid.getX(j+1),grid.getX(j+18)))continue;
      va.fromBufferAttribute(grid,j);vb.fromBufferAttribute(grid,j+1);
      vc.fromBufferAttribute(grid,j+17);vd.fromBufferAttribute(grid,j+18);
      if(ray.intersectTriangle(va,vb,vd,false,hit)||ray.intersectTriangle(va,vd,vc,false,hit))
        return Math.max(water,terrain.position.y+hit.y);
    }
    return water;
  }
  const localEye=vector(),obstacle=vector(),inv=new THREE.Matrix4();
  const original=vector(),groundMin=vector(-150,-20,-150),groundMax=vector(150,85,150);
  const airMin=vector(-300,-20,-1810),airMax=vector(300,110,200);
  const lastTruck=new THREE.Matrix4();
  function protect(pos,inside,free=false) {
    original.copy(pos);
    if(inside){
      localEye.copy(pos).applyQuaternion(interior.quaternion.clone().invert());
      localEye.clamp(vector(-0.93,1.16,-0.96),vector(0.93,1.92,1.04));
      pos.copy(localEye).applyQuaternion(interior.quaternion);
    }else{
      if(free) pos.sub(terrain.position).clamp(airMin,airMax).add(terrain.position);
      else pos.clamp(groundMin,groundMax);
      pos.y=Math.max(pos.y,floorAt(pos.x,pos.z)+0.24);
      truck.updateWorldMatrix(true,false);
      if(!lastTruck.equals(truck.matrixWorld)){
        lastTruck.copy(truck.matrixWorld);
        inv.copy(lastTruck).invert();
      }
      localEye.copy(pos).applyMatrix4(inv);
      // Volume konservatif di sekitar bodi, roda, bak dan instrumen atap.
      const top=localEye.z>0.65 ? 3.48 : 2.86;
      const dx=1.43-Math.abs(localEye.x), dz=3.29-Math.abs(localEye.z),dy=top-localEye.y;
      if(dx>0&&dz>0&&dy>0&&localEye.y>-0.45){
        if(dy<=dx && dy<=dz)localEye.y=top;
        else if(dx<=dz)localEye.x=Math.sign(localEye.x||1)*1.43;
        else localEye.z=Math.sign(localEye.z||1)*3.29;
        pos.copy(localEye).applyMatrix4(truck.matrixWorld);
      }
      for(const p of poles){
        if(!p.visible) continue;
        obstacle.copy(p.position).add(terrain.position);
        if(Math.abs(pos.y-obstacle.y)>3.52)continue;
        const x=pos.x-obstacle.x,z=pos.z-obstacle.z;
        if(Math.abs(x)>=0.34 || Math.abs(z)>=0.34)continue;
        const r=Math.hypot(x,z);
        if(r<0.34){pos.x=obstacle.x+0.34*(r?x/r:1);pos.z=obstacle.z+0.34*(r?z/r:0)}
      }
      pos.y=Math.max(pos.y,floorAt(pos.x,pos.z)+0.24);
    }
    return pos.distanceToSquared(original)>1e-9;
  }

  function placeWheels(s) {
    const up = vector(0, 1, 0).applyQuaternion(exterior.quaternion);
    const point = vector();
    for (const { mount, axle, center, radius, tread } of wheels) {
      mount.rotation.y = truck.rotation.y;
      mount.position.set(center.x, 0, center.z).applyQuaternion(mount.quaternion);
      mount.position.x += truck.position.x;
      mount.position.z += truck.position.z;
      axle.rotation.x = -s / radius;
      const foot = mount.position.clone().applyQuaternion(exterior.quaternion);
      mount.position.y = radius + (asphaltAt(foot.x, foot.z) - foot.y) / up.y;

      // Koreksi tinggi poros berdasarkan bagian tapak yang paling dekat
      // dengan jalan. Ini mencakup kedua sisi ban ketika jalan miring.
      axle.updateWorldMatrix(true, false);
      let clearance = Infinity;
      for (const p of tread) {
        point.copy(p).applyMatrix4(axle.matrixWorld);
        if (point.y > foot.y + 0.075) continue;
        clearance = min(clearance, point.y - asphaltAt(point.x, point.z));
      }
      // Toleransi 0,05 mm untuk pembulatan koordinat GPU.
      if (Number.isFinite(clearance)) mount.position.y += (0.00005 - clearance) / up.y;
    }
  }

  for (const h of [-1, 1]) {
    const p = createParticle(truck, [1, 0.84, 0.53], 0.82);
    p.position.set(h * 0.757, 0.932, -2.522);
    p.scale.set(0.96, 0.55, 1);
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
  const markerLights = [];
  markerLights.push(createBox(truck, trim, 0, 1.866, -0.53, 1.55, 0.046, 0.124));
  for (let i = 0; i < 5; i++) {
    markerLights.push(createBox(truck, [1, 0.52, 0.16], (i - 2) * 0.36, 1.907, -0.55, 0.095, 0.048, 0.095, 12));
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
    const sideGlass = createMesh(cabin, planeGeometry, white, h * 1.043, 1.53, 0, 6, 0.32);
    sideGlass.scale.set(2.4, 0.84, 1);
    sideGlass.rotation.y = -PI / 2;
  }
  const rearGlass = createMesh(cabin, planeGeometry, white, 0, 1.57, 1.164, 6, 0.31);
  rearGlass.scale.set(2.05, 0.74, 1);
  for (const x of [-0.39, 0.39]) {
    createBox(cabin, dark, x, 1.55, 1.15, 0.025, 0.84, 0.04);
  }

  // Setir dan perlengkapan di dalam kabin.
  const steeringWheel = createGroup(crew, -0.552, 1.147, -0.534);
  steeringWheel.rotation.x = -0.35;
  createMesh(steeringWheel, new THREE.TorusGeometry(0.209, 0.021, 9, 36), rubber, 0, 0, 0);
  createBox(steeringWheel, rubber, 0, 0, 0, 0.4, 0.05, 0.048);
  createBox(steeringWheel, dark, 0, 0, 0, 0.144, 0.137, 0.076);
  const binoculars = addSimpleModel('binoc', cabin, 0.247, 'x', white, true);
  binoculars.position.set(-0.071, 1.124, -0.806);
  const phone = addSimpleModel('phone', crew, 0.294, 'y', white, true);
  const slrCamera = createGroup(crew);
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

  // --- Microsoft Rocketbox, kerangka Biped dan ekspresi asli ---
  // Simpan hanya gerak yang digunakan film. Nilai per vertex adalah selisih
  // dari pose netral, misalnya kedua kelopak dapat berkedip bersama-sama.
  function prepareExpressions(mesh) {
    const geo = mesh.geometry;
    const index = mesh.morphTargetDictionary || {};
    const shapes = geo.morphAttributes.position || [];
    const count = geo.attributes.position.count;
    function combine(name, ...keys) {
      const values = new Float32Array(count * 3);
      const p = vector();
      for (const key of keys) {
        const attr = shapes[index[key]];
        if (!attr) continue;
        for (let i = 0; i < count; i++) {
          p.fromBufferAttribute(attr, i);
          values[3 * i] += p.x;
          values[3 * i + 1] += p.y;
          values[3 * i + 2] += p.z;
        }
      }
      geo.setAttribute(name, new THREE.BufferAttribute(values, 3));
    }
    combine('blinkShape', 'AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight');
    combine('browShape', 'AK_01_BrowDownLeft', 'AK_02_BrowDownRight');
    combine('openShape', 'AA_VI_10_aa');
    combine('roundShape', 'AA_VI_13_O');
    // Shader di bawah menangani ekspresi, sehingga tekstur semua target
    // wajah tidak perlu dibuat lagi oleh WebGLRenderer.
    geo.morphAttributes = {};
    mesh.morphTargetInfluences = undefined;
    mesh.morphTargetDictionary = undefined;
  }

  function createPerson(key, height, x, y, z) {
    const rig = addModel(key, crew, height);
    const skins = rig.parts;
    const role = key === melissaModel ? 13 : key === joModel ? 15 : 8;
    for (const mesh of skins) {
      prepareExpressions(mesh);
      const surface = mesh.material;
      const hair = surface.name.endsWith('_opacity');
      const face = surface.name.endsWith('_head');
      setMaterial(mesh, role, [hair ? 1 : 0, face ? 1 : 0, 1], 1, surface.map);
      mesh.material.side = hair ? THREE.DoubleSide : THREE.FrontSide;
      mesh.userData.rocketbox = { role, surface: surface.name };
    }
    // GLTFLoader mengganti spasi pada nama tulang dengan garis bawah.
    const bones = {};
    rig.traverse(object => {
      if (object.isBone) bones[object.name.replace(/^Bip01_/, '')] = object;
    });
    function bone(name) {
      if (!bones[name]) throw new Error('Tulang ' + name + ' tidak ditemukan pada ' + key);
      return bones[name];
    }

    rig.rotation.y = PI;
    rig.updateMatrixWorld(true);
    rig.position.add(vector(x, y, z).sub(worldPosition(bone('Pelvis'))));
    const head = bone('Head');
    const neutralHead = head.getWorldQuaternion(quaternion()).invert();
    const arms = [], legs = [], fingers = [], knuckles = [];
    for (const side of ['L_', 'R_']) {
      arms.push([bone(side + 'UpperArm'), bone(side + 'Forearm'), bone(side + 'Hand')]);
      legs.push([bone(side + 'Thigh'), bone(side + 'Calf'), bone(side + 'Foot')]);
      fingers.push(bone(side + 'Finger2'));
      knuckles.push([1, 2, 3, 4].map(n => [
        bone(side + 'Finger' + n),
        bone(side + 'Finger' + n + '1'),
        bone(side + 'Finger' + n + '2')
      ]));
    }
    return {
      rig, arms, legs, head, skins, fingers, knuckles, eyes: [bone('LEye'), bone('REye')],
      neutralHead,
      seatPosition: rig.position.clone(),
      rest: Object.values(bones).map(b => [b, b.quaternion.clone()])
    };
  }

  // Posisi pinggul dalam meter, sesuai tinggi kursi dan jangkauan lengan.
  const bill = createPerson(billModel, 1.81, -0.551, 0.842, -0.058);
  const jo = createPerson(joModel, 1.713, 0.55, 0.857, -0.090);
  const melissa = createPerson(melissaModel, 1.67, 0, 0.906, 0.775);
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
    const elbowDirection = vector(side ? -0.43 : 0.43, -1, actor === melissa ? -0.31 : 0.11)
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
      for (const [j, joint] of pair.entries()) {
        const localAxis = tangent.clone().applyQuaternion(joint.getWorldQuaternion(quaternion()).invert());
        joint.rotateOnAxis(localAxis, side * (j === 0 ? 0.41 : 0.86));
      }
    }
  }

  // Tempatkan telapak pada sisi properti, lalu lengkungkan keempat jari.
  function curlFingers(actor, side, axis, curl) {
    const wrist = actor.arms[side][2];
    const fingers = actor.knuckles[side];
    const forward = worldPosition(actor.fingers[side]).sub(worldPosition(wrist)).normalize();
    const across = worldPosition(fingers[0][0]).sub(worldPosition(fingers[3][0])).projectOnPlane(forward).normalize();
    axis.projectOnPlane(forward).normalize();
    const twist = Math.atan2(forward.dot(across.clone().cross(axis)), across.dot(axis));
    wrist.rotateOnAxis(forward.applyQuaternion(wrist.getWorldQuaternion(quaternion()).invert()), twist);
    for (const chain of fingers) {
      for (const joint of chain) {
        const local = axis.clone().applyQuaternion(joint.getWorldQuaternion(quaternion()).invert());
        joint.rotateOnAxis(local, curl);
      }
    }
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
      - smoothStep(55.83, 58.33, t) + smoothStep(58.58, 60.96, t);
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

    // Bill memegang setir yang berputar.
    const steeringAngle = 0.124 * sin(t * 2.62) + 0.075 * sin(t * 4.36) + jolt * 0.93;
    steeringWheel.rotation.z = steeringAngle;
    for (const i of [0, 1]) {
      const side = i ? -1 : 1;
      const wrist = steeringWheel.localToWorld(vector(side * 0.202, 0.105, 0.094));
      const grip = steeringWheel.localToWorld(vector(side * 0.222, 0.115, -0.016));
      moveHand(bill, i, wrist, grip);
      gripWheel(i);
    }

    // Jo mengangkat kamera lalu menjangkau setir.
    jo.rig.position.x -= 0.361 * jolt;
    jo.rig.position.z -= 0.084 * jolt;
    jo.rig.rotation.z = -0.19 * jolt;
    const liftCamera = smoothStep(23.95, 24.96, t) - smoothStep(26.74, 27.85, t);
    slrCamera.position.set(0.542 - 0.10 * jolt, 1.168 + liftCamera * 0.356 + 0.014 * sin(5 * t), -0.283 + liftCamera * 0.075);
    slrCamera.rotation.y = 0.17 + 0.06 * sin(t * 2);
    const rightGrip = slrCamera.localToWorld(vector(0.109, -0.004, -0.032));
    const leftGrip = slrCamera.localToWorld(vector(-0.109, -0.008, -0.032));
    const reachWheel = vector(-0.324, 1.21, -0.441);
    moveHand(jo, 0, rightGrip.clone().add(vector(0.017, -0.060, 0.064)), rightGrip);
    moveHand(jo, 1, leftGrip.clone().add(vector(-0.017, -0.060, 0.064)).lerp(reachWheel, jolt),
      leftGrip.lerp(vector(-0.358, 1.233, -0.541), jolt));

    // Melissa mendekatkan telepon ke telinga.
    const phoneCall = smoothStep(26.81, 28.25, t) - smoothStep(69.65, 71, t);
    const fear = smoothStep(43.1, 44.04, t) - smoothStep(45.37, 46.5, t);
    // Posisi gagang, telapak dan jari mengikuti gerak kepala sampai telepon diturunkan.
    const turn = quaternion().slerp(melissa.head.getWorldQuaternion(quaternion()).multiply(melissa.neutralHead), phoneCall);
    const offset = (x, y, z) => vector(x, y, z).applyQuaternion(turn);
    phone.position.copy(worldPosition(melissa.head)).add(offset(-0.098, 0.043, -0.047));
    phone.position.lerp(vector(-0.159, 1.037, 0.59), 1 - phoneCall);
    phone.rotation.set(-0.21, -1.33, 0.11);
    phone.quaternion.premultiply(turn);
    const palm = phone.position.clone().add(offset(-0.046, -0.047, -0.052));
    const wrist = phone.position.clone().add(offset(-0.049, -0.136, -0.021));
    moveHand(melissa, 1, wrist, palm);
    curlFingers(melissa, 0, offset(-0.52, 0, 0.85), -0.34);
    moveHand(melissa, 0, vector(0.238, 0.94, 0.55).lerp(worldPosition(melissa.head).add(vector(0.062, 0.080, -0.185)), fear));
    for (const h of wipers) {
      h.rotation.z = -0.21 + 1.59 * (0.5 - 0.5 * cos(t * 6.2 - (t >= shotTimes[3] && t < shotTimes[4] ? 2.35 : 0)));
    }
  }

  // --- Kaca depan, kap dan atap ---
  const windshield = createMesh(cabin, planeGeometry, white, 0, 1.55, -1.106, 6, 0.24);
  windshield.scale.set(2.16, 0.97, 1);
  windshield.rotation.x = 0.34;
  const roof = createBox(cabin, red, 0, 2.04, -0.55, 2.23, 0.107, 1.13, 11);
  const hood = createBox(cabin, red, 0, 1.023, -1.84, 2.08, 0.148, 1.59, 11);

  // Dari luar, tempatkan pemeran yang sama di kabin pikap asli yang lebih
  // pendek. Posisi lokal tangan terhadap kemudi dan kamera ikut dipertahankan.
  const outerCabin = createGroup(truck, 0, 0.051, -0.525);
  outerCabin.scale.set(0.882, 0.943, 0.832);
  for (const h of [-1, 1]) {
    createBox(outerCabin, seat, h * 0.55, 1.12, 0.29, 0.48, 0.69, 0.13);
    createBox(outerCabin, dark, h * 0.55, 1.48, 0.29, 0.30, 0.21, 0.11);
  }

  const effects = { wet: 0, wipe: 0, rain: 0 };
  const closeProps=[...wipers,binoculars,phone];
  let lastWheelDistance = NaN, lastPoseTime = NaN;
  const skinMatrix = new THREE.Matrix4();
  const clip=new THREE.Frustum(), viewProjection=new THREE.Matrix4(),bounds=new THREE.Box3();
  function cullCabinProps(enabled) {
    if(enabled)clip.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const object of closeProps){
      object.visible=!enabled || clip.intersectsBox(bounds.setFromObject(object));
    }
  }

  // --- Animasi objek berdasarkan waktu film ---
  // Indeks shot dimulai dari 0. progress bergerak dari 0 ke 1 di dalam satu shot.
  function updateScene(t, rig = null) {
    const manual = !!rig?.manual;
    const shot = min(shotTimes.length - 2, shotTimes.findLastIndex(x => t >= x));
    const progress = (t - shotTimes[shot]) / (shotTimes[shot + 1] - shotTimes[shot]);
    const isExterior = manual || [0, 6, 11, 25, 26, 28, 29, 30].includes(shot);
    const driverView = !manual && [3, 9, 13, 17].includes(shot);
    const distance = t * 18 - 7 * smoothStep(79, 83, t);
    exterior.visible = isExterior;
    interior.visible = !isExterior;
    if(cabinWater){
      const closeUp = !manual && (shot===1 || shot===2);
      lake.visible = !closeUp;
      cabinWater.visible = closeUp;
    }
    common.t.value = t;
    common.dist.value = distance;

    // Getaran kendaraan, perputaran roda dan sensor.
    const bump = 0.009 * sin(t * 23) + 0.007 * sin(39 * t) + 0.004 * cos(48 * t);
    const skid = smoothStep(79.6, 81.3, t) - 0.63 * smoothStep(81.5, 83.9, t);
    truck.rotation.set(0.004 * cos(19 * t), -0.39 * skid, 0.52 * bump - 0.029 * skid);
    truck.position.set(-0.41 * sin(0.31 * t) + 0.95 * skid, bump, 0);
    for (const g of [cabinEquipment, rearEquipment]) {
      g.sensor.rotation.y = t * 11;
    }
    anemometer.rotation.y = t * 12;

    moveLandscape(distance,rig?.viewS);
    // Ekspor dan pengujian geometri tetap dapat memeriksa roda setiap saat.
    if ((isExterior || !rig) && distance!==lastWheelDistance) {
      placeWheels(distance);
      lastWheelDistance=distance;
    }
    updateWater(t, distance);

    // Posisikan kedua tornado dan sesuaikan waktu klip animasi bawaan GLB.
    for (let i = 0; i < 2; i++) {
      const { vortex, mixer } = tornadoes[i];
      let x = shot === 0 ? (i ? 88 : -91) : (i ? 113 : -45);
      let z = shot === 0 ? -(i ? 330 : 190) + distance : -(i ? 282 : 166) + distance * 0.57;
      if (shot === 0) x -= centerX(distance);
      vortex.visible = i === 0 || (shot !== 0 && shot !== 3 && shot !== 6);

      if (shot === 6) {
        x = i ? -60 + 4 * cos(t) : -63;
        z = -67 + 12 * (t - 20) + i * 15;
      } else if (shot >= 7) {
        const side = t < 50 ? -1 : 1;
        x = side * (34 + i * 13 + 4 * sin(t * 0.51));
        z = -54 + (t - 25.38) * 7.1 % 94 + i * 16;
        if (shot === 9) {
          x = -22;
          z = -51 + progress * 14 + i * 8;
        }
        if (shot === 13 || shot === 17) {
          z = -47 + i * 15;
          x = side * (22 + 12 * i);
        }
      }
      if (shot === 11) {
        x = i ? 92 : -38;
        z = -94 + progress * 30;
      }
      if (t >= 73) {
        x = -83 + 1.6 * (t - 73) - i * 21;
        z = -95 + i * 127 + (t - 73) * 17;
      }
      let tilt = (i ? -0.095 : 0.104) + 0.04 * sin(t * 0.67 + i) + (shot === 0 ? 0.33 : 0);
      if (shot === 3 && i === 0) {
        // Titik sentuh corong di danau sebelah kiri tetap dalam bidang pandang.
        tilt = -0.25 + 0.024 * sin(1.9 * t);
        z = lerp(-101, -65, progress);
        x = z * (0.57 + 0.07 * progress) - 49.5 * sin(tilt);
      }
      vortex.position.set(x, 49.5 * cos(tilt) - roadHeight(distance) - 0.3, z);
      vortex.rotation.z = tilt;
      mixer.setTime(t * 0.49);
      for (let l = 0; l < 15; l++) {
        const f = (l * 0.17 + t * 0.62) % 1;
        const p = mistParticles[i * 15 + l];
        p.visible = vortex.visible;
        const size = 5 + f * 10;
        p.position.set(x + sin(l * 37 + t * 3) * 6 * f + 49.5 * sin(vortex.rotation.z), 0.1 - roadHeight(distance) + f * 2.3, z + cos(l * 37 + t * 3) * 6 * f);
        p.scale.set(size, size * 0.55, 1);
      }
    }

    // Kedua lintasan sapi memakai model yang sama dengan arah berlawanan.
    const secondPass = t > 54;
    const cowProgress = secondPass ? smoothStep(shotTimes[17], shotTimes[18], t) : smoothStep(shotTimes[13], shotTimes[14], t);
    cow.visible = shot === 13 || shot === 17;
    cow.position.set((secondPass ? -1 : 1) * lerp(-10, 10, cowProgress), 3.08 + 1.22 * sin(PI * cowProgress) - cowProgress * 1.47, -14 + cowProgress * 5);
    cow.rotation.set(0.54 * cos(t * 3.2), 0.38 * sin(4 * t) + (secondPass ? PI : 0), -0.66 + 1.58 * cowProgress);
    if (crew.parent !== cabin) cabin.add(crew);
    // Saat film dijeda, menerbangkan kamera tidak mengubah pose pemeran.
    if (t!==lastPoseTime) {
      animatePassengers(t);
      lastPoseTime=t;
    }
    windshield.visible = true;
    for (const m of [hood, roof, ...roofLights]) {
      m.visible = !driverView || m === hood;
    }

    // --- Kamera film ---
    // Tentukan FOV, posisi, titik pandang dan kemiringan untuk masing-masing shot.
    const setCamera = (f, at, target, tilt = 0) => {
      if (shot !== 0) {
        at.applyQuaternion(exterior.quaternion);
        target.applyQuaternion(exterior.quaternion);
      }
      camera.fov = f;
      camera.position.copy(at);
      camera.lookAt(target);
      camera.rotateZ(tilt);
    };
    // Getaran cepat pada jarak dekat terasa seperti lompatan antar-frame.
    // Batasi frekuensi dan amplitudo kamera, pertahankan gerak fisik pikap.
    const stable = shot===1 || shot===2;
    const rollBump = stable ? 0.0025*sin(8*t)+0.0012*sin(11*t) : bump;
    const focusOn = (actor, p, f, side = 0) => {
      const h = worldPosition(actor.head).add(vector(side, actor === melissa ? 0.052 : actor === bill ? 0.081 : 0.068, 0));
      setCamera(f, p, h, rollBump * 0.48);
    };
    const driverPosition = vector(-0.41, 1.52 + bump, -0.359);
    const shake = stable ? vector(0.0025*sin(6*t),rollBump,0.002*sin(5*t))
      : vector(0.008 * sin(17 * t), bump, 0.008 * sin(12 * t));
    const showCabin = () => setCamera(29.3, vector(0.02, 1.463, -2.24).add(shake), vector(0, 1.369, 0), bump * 0.41);
    if (!manual) switch (shot) {
      case 0: {
        // Kamera bertahan di atas bukit ketika pikap menjauh ke tanggul.
        const rise = smoothStep(0.0, 3.86, t);
        const at = vector(3.7 - centerX(distance), 3.03 + roadHeight(-8) - roadHeight(distance), 9.7 + distance);
        setCamera(23.4, at, at.clone().add(vector(-11.4, -5.4 + 9.44 * rise, -60)));
        break;
      }
      case 1:
      case 4:
      case 10:
      case 23:
        if (shot === 10 && t >= 37.5) {
          focusOn(bill, vector(-0.026, 1.55, -0.779).add(shake), 24.5, 0.015);
          break;
        }
        setCamera(26, vector(0.065, 1.527, -0.862).add(shake), vector(0.32, 1.521, 0.126), rollBump);
        break;
      case 2:
      case 5:
      case 20:
      case 22:
        focusOn(bill, vector(-0.026, 1.55, -0.779).add(shake), 24.5, 0.015);
        break;
      case 3:
        setCamera(32, driverPosition, vector(-3.41 + 0.19 * sin(t), 1.53, -17), bump);
        break;
      case 6:
        {
          const a = 1.14 * smoothStep(19.86, 22.82, t);
          setCamera(37, vector(0.24, 2.61, 0.47), vector(-20 * sin(a) - 2.56, 2.89 + 0.28 * sin(t * 1.9), -20 * cos(a)), 0.042 * sin(t * 2));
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
        setCamera(31, vector(-1.26, 1.372, -0.39), vector(-4.52, 2.95, -13), bump);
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
        setCamera(24, vector(26, 1.6 + 2.63 * progress, -6 + progress * 38),
          vector(0, 2.16, -1.42 * progress), 0.008);
        break;
      case 28:
        setCamera(21, vector(0.42, 0.66, -13.4 + progress * 5.6), vector(truck.position.x + 0.28, 1.01, -0.75), -0.018);
        break;
      case 29:
        setCamera(29, vector(-2.23, 0.244, -3.8 + progress * 6), vector(-0.56, 0.282, -2.6 + progress * 5.4), 0.09);
        break;
      default:
        setCamera(23, vector(1.35, 0.21, 3.88), vector(0.42, 0.21, 1.21), -0.07);
    }

    // Sisakan sensor saat kamera berada di atas pikap.
    const showBody = manual || shot !== 6;
    outerCabin.visible = showBody;
    if (isExterior) outerCabin.add(crew);
    headlightGlows.forEach(p => p.visible = showBody && (manual || (shot !== 0 && shot !== 11 && shot !== 26)));
    truckBody.visible = showBody;
    markerLights.forEach(light => light.visible = showBody);
    rearEquipment.station.visible = showBody;
    wheels.forEach(({ mount }) => mount.visible = showBody);

    // Langit mengikuti posisi kamera. Bidang partikel selalu menghadap kamera.
    if(rig)rig.apply();
    sky.position.copy(camera.position);
    sprayParticles.forEach((m, i) => {
      const a = (i * 0.389 + t * 1.93) % 1;
      const h = i < 11 ? 1 : -1;
      m.position.set(h * (0.91 + a * 0.62), 0.08 + a * 0.51, (i % 2 ? -1.57 : 1.77) + a * 2.8);
      m.scale.set(1.54 * a + 0.24, 0.8 * a + 0.15, 1);
      m.visible = shot !== 6;
    });
    for (const m of [...mistParticles, ...sprayParticles, ...headlightGlows]) {
      m.quaternion.copy(camera.quaternion);
    }

    interior.quaternion.copy(exterior.quaternion);
    // Perbarui matriks dunia sebelum mengirim transformasi tulang ke shader.
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);
    if(rig)cullCabinProps(!!cabinWater?.visible);
    if (interior.visible || showBody) {
      for (const actor of passengers) {
        for (const o of actor.skins) {
          const dst = o.material.uniforms.bones.value;
          const sk = o.skeleton;
          const tmp = skinMatrix;
          for (let i = 0; i < sk.bones.length; i++) {
            tmp.multiplyMatrices(o.bindMatrixInverse, sk.bones[i].matrixWorld)
              .multiply(sk.boneInverses[i])
              .multiply(o.bindMatrix);
            const e = tmp.elements;
            for (let row = 0; row < 3; row++) {
              const offset = 12 * i + 4 * row;
              for (let col = 0; col < 4; col++) dst[offset + col] = e[4 * col + row];
            }
          }
        }
      }
    }

    // Sesuaikan tetesan air, hujan dan sapuan wiper dengan letak kamera.
    effects.wipe = +driverView;
    // Pada close-up dari dalam kabin, air hanya ada pada jendela di belakang aktor.
    effects.wet = driverView ? 0.88 : [7, 8, 14, 18, 27].includes(shot) ? 0.60 : isExterior ? 0.058 : 0;
    effects.rain = shot === 0 ? 0.2 : isExterior ? 0.54 : driverView ? 0.56 : 0;
    if(manual){effects.wet=0;effects.rain=isExterior?0.34:0}
    return effects;
  }

  // Proyeksikan kedalaman bodi pikap dari arah cahaya ke aspal.
  // Hanya bagian luar yang buram masuk ke layer 1.
  function createRoadShadow(renderer) {
    exterior.traverse(o=>{
      if(o.isMesh&&!o.isSkinnedMesh&&o.material?.uniforms?.alpha?.value===1)o.layers.enable(1);
    });
    const depth=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
    const lightCam=new THREE.OrthographicCamera(-6.5,6.5,6.5,-6.5,0.1,34);
    lightCam.layers.set(1);
    const target=new THREE.WebGLRenderTarget(1024,1024);
    target.depthTexture=new THREE.DepthTexture(1024,1024,THREE.UnsignedIntType);
    common.castMap.value=target.depthTexture;
    let lastKey='';
    const shadowArea=new THREE.Sphere(vector(0,0,0),10);
    return function drawShadow() {
      common.castOn.value=0;
      if(!exterior.visible||!truckBody.visible||!common.shadows.value)return;
      // Drone dapat meninggalkan lokasi pikap. Hindari satu pass saat
      // area penerima bayangan berada di luar bingkai maupun jangkauan detail.
      if(camera.position.lengthSq()>320*320)return;
      clip.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(!clip.intersectsSphere(shadowArea))return;
      const L=common.keyDir.value;
      const key=[common.t.value,L.x,L.y,L.z].join('/');
      if(key!==lastKey){
        lightCam.position.copy(L).multiplyScalar(16);lightCam.position.y+=1;
        lightCam.lookAt(0,1,0);lightCam.updateMatrixWorld();
        common.lightPV.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
        const old=renderer.getRenderTarget(),oldMaterial=scene.overrideMaterial;
        try{
          scene.overrideMaterial=depth;
          renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,lightCam);
        } finally {renderer.setRenderTarget(old);scene.overrideMaterial=oldMaterial}
        lastKey=key;
      }
      common.castOn.value=1;
    };
  }

  return { updateScene, items, scene, camera, common, setRipples, protect, lake, createRoadShadow, terrain, truck };
}

// --- Vertex shader untuk posisi objek dan gerak tulang ---
const vertexShader = `
uniform float t;
#ifdef FIXED_KIND
const float k=FIXED_KIND;
#else
uniform float k;
#endif
#ifdef PERSON
#ifndef USE_SKINNING
attribute vec4 skinIndex, skinWeight;
#endif
attribute vec3 blinkShape, browShape, openShape, roundShape;
// Transformasi tulang berbentuk matriks afin. Baris keempat selalu sama,
// jadi 80 tulang hanya perlu 240 vec4 di shader.
uniform vec4 bones[240];
mat4 boneMatrix(float id) {
  int a = 3 * int(id);
  return transpose(mat4(bones[a], bones[a + 1], bones[a + 2], vec4(0.0, 0.0, 0.0, 1.0)));
}
float lineOfSpeech(float start, float endTime) {
  return smoothstep(start, start + 0.18, t) * (1.0 - smoothstep(endTime - 0.18, endTime, t));
}
vec3 expression() {
  bool bill = k == 8.0, jo = k == 15.0;
  float phase = bill ? 0.8 : (jo ? 1.95 : 0.0);
  float amount;
  if (bill) {
    amount = lineOfSpeech(7.65, 9.34) + lineOfSpeech(19.0, 19.84)
           + lineOfSpeech(62.92, 65.0) + lineOfSpeech(66.6, 68.8);
  } else if (jo) {
    amount = lineOfSpeech(5.58, 7.24) + lineOfSpeech(16.15, 18.51)
           + lineOfSpeech(51.22, 52.93) + lineOfSpeech(61.25, 62.8);
  } else {
    amount = lineOfSpeech(28.0, 33.0) + lineOfSpeech(41.0, 46.0)
           + lineOfSpeech(53.0, 57.0) + lineOfSpeech(65.0, 66.9);
  }
  float blink = pow(max(0.0, cos(t * 2.07 + phase)), 178.0);
  float concern = 0.23 + 0.10 * sin(t * 4.0 + phase) + 0.2 * smoothstep(41.5, 46.0, t);
  float speak = amount * (0.40 + 0.25 * sin(23.0 * t + phase) + 0.12 * sin(13.0 * t));
  float rounded = 0.32 + 0.30 * sin(8.3 * t + phase);
  return blinkShape * blink + browShape * concern
       + speak * mix(openShape, roundShape, rounded);
}
#endif
varying vec3 W, N, P;
varying vec2 U;

void main() {
  vec4 v = vec4(position, 1.0);
  vec3 n = normal;
#ifdef PERSON
  v.xyz += expression();
  mat4 B = boneMatrix(skinIndex.x) * skinWeight.x + boneMatrix(skinIndex.y) * skinWeight.y
         + boneMatrix(skinIndex.z) * skinWeight.z + boneMatrix(skinIndex.w) * skinWeight.w;
  v = B * v;
  n = mat3(B) * n;
#endif
  if (k == 9.0 || k == 14.0) {
    float tip = k == 9.0 ? 1.0 - uv.y : uv.y;
    float wind = 0.72 + 0.24 * sin(position.z * 0.73 + position.x + t * 4.3);
    v.x -= tip * tip * wind * (k == 9.0 ? 0.23 : 0.15);
  }
  P = position;
  W = (modelMatrix * v).xyz;
  if (k == 4.0 && t >= 233.0 / 24.0 && t < 342.0 / 24.0) {
    // Gelombang kecil di sepanjang sumbu corong, tetap bertumpu di danau.
    W.x += smoothstep(0.0, 6.0, W.y) * (0.93 * sin(0.29 * W.y + 1.82 * t)
         + 0.38 * sin(0.64 * W.y - 3.1 * t));
  }
  N = normalize(mat3(modelMatrix) * n);
  U = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}
`;

// --- Fragment shader untuk material, cahaya dan cuaca ---
const fragmentShader = `
uniform float t, dist, alpha;
#ifdef FIXED_KIND
const float k=FIXED_KIND;
#else
uniform float k;
#endif
uniform vec3 levels, keyDir;
uniform float storm, shadows;
#ifdef WEB_DEPTH
uniform sampler2D castMap;
uniform mat4 lightPV;
uniform float castOn;
float truckShadow(vec3 pos) {
  if(castOn < 0.5)return 0.0;
  vec3 uvw=(lightPV*vec4(pos,1.0)).xyz*0.5+0.5;
  if(any(lessThan(uvw,vec3(0.003)))||any(greaterThan(uvw,vec3(0.997))))return 0.0;
  float shade=0.0;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float d=texture2D(castMap,uvw.xy+vec2(float(i),float(j))*0.00145).r;
    shade+=step(d+0.00065,uvw.z);
  }
  return shade/9.0;
}
#endif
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

// Garis pohon di seberang danau, dihitung juga pada arah pantulan.
vec3 shoreColor(vec3 ray) {
  float a = atan(ray.z, ray.x);
  float thicket = noise2(vec2(a * 0.68 + 0.6, 0.68));
  float rough = noise2(vec2(a * 4.9, 0.51));
  float top = 0.004 + 0.005 * sin(7.0 * a) + 0.005 * thicket + 0.0048 * rough;
  vec3 ridge = vec3(0.123, 0.179, 0.213) + thicket * 0.031 + rough * 0.017;
  float gap = smoothstep(top - 0.0009, top + 0.0009, ray.y);
  float back = smoothstep(top + 0.002, top + 0.011, ray.y);
  return mix(ridge, mix(vec3(0.241, 0.284, 0.362), vec3(0.416, 0.476, 0.594), back), gap);
}
vec3 cloudLight(vec3 ray) {
  vec2 p = vec2(0.5 + atan(ray.z, ray.x) * 0.15915, 0.5 - asin(clamp(ray.y, -1.0, 1.0)) * 0.318);
  float h = max(0.0, ray.y);
  vec2 q = ray.xz * 0.052 / (h + 0.127) + vec2(t * 0.0023, 0.0);
  float m = noise2(q) * 0.64 + noise2(q * 2.63) * 0.27 + noise2(q * 6.1) * 0.09;
  vec3 sky = texture2D(skyTex, p).rgb;
  vec3 storm = vec3(0.188, 0.238, 0.348) + sky * 0.172 + (m - 0.5) * 0.32;
  return mix(shoreColor(ray), storm, smoothstep(0.034, 0.125, ray.y));
}


void main() {
  vec3 E = W - cameraPosition, V = normalize(E), n = normalize(N), c = paint;
  float D = length(E), a = alpha;
  vec3 fog = vec3(0.394, 0.461, 0.567);
  float flash = storm * pow(max(0.0, cos(t * 2.15)), 130.0) * smoothstep(0.52, 0.99, sin(t * 0.83));
  if (k == 1.0) {
    c = cloudLight(V);
    c += flash * vec3(0.24,0.27,0.37) * pow(max(dot(V,keyDir),0.0),4.0);
  } else if (k == 2.0) {  // U berisi jarak lateral dan longitudinal jalan
    vec2 p = U;
    float x = abs(p.x);
    float sand = noise2(p * vec2(0.074, 0.009));
    vec3 gravel = texture2D(tex, p * 0.168).rgb;
    float wheel = 1.0 - smoothstep(0.16, 0.54, abs(x - 0.89 - 0.18 * (sand - 0.5)));
    float track = noise2(p * vec2(0.147, 0.0024));
    float mud = smoothstep(0.43, 0.65, 0.49 * sand + 0.33 * track + 0.14 * gravel.r + 0.22 * wheel);
    float puddle = exp(-0.16 * (p.y - 1303.0) * (p.y - 1303.0) - 0.50 * (p.x + 1.1) * (p.x + 1.1));
    float wetness = max(mud, puddle);
    vec3 dry = gravel * vec3(0.55, 0.55, 0.6) * (0.49 + 0.56 * track) + vec3(0.024, 0.022, 0.026);
    vec3 wet = vec3(0.201, 0.232, 0.273) + vec3(0.16, 0.17, 0.205) * pow(1.0 - abs(V.y), 5.0);
    c = mix(dry, wet + 0.06 * (gravel - 0.45), 0.195 + wetness * 0.74);
    float edge = smoothstep(3.01, 4.21, x + 0.85 * (sand - 0.5));
    vec3 grass = vec3(0.076, 0.116, 0.064) * (0.51 + sand + 0.65 * (track - 0.5));
    c = mix(c, grass, edge);
    float rock = smoothstep(6.13, 7.6, x + 0.96 * (sand - 0.5));
    c = mix(c, texture2D(tex, p * 0.55).rgb * vec3(0.33, 0.365, 0.38), rock);
    // Pantulan terarah pada jalur basah berubah sesuai arah kamera.
    vec3 roadN=normalize(vec3(0.05*(sand-0.5),1.0,0.12*(gravel.r-0.5))+(n.y<0.0?-n:n));
    float shadow=0.0;
#ifdef WEB_DEPTH
    shadow=truckShadow(W);
#endif
    float access=1.0-shadow*0.9;
    float direct=max(dot(roadN,keyDir),0.0)*access*(1.0+flash);
    float gloss=pow(max(dot(reflect(-keyDir,roadN),-V),0.0),22.0);
    c*=0.56*levels.x+0.76*levels.y*direct;
    c+=vec3(0.33,0.42,0.56)*gloss*wetness*levels.z*access*(1.0-smoothstep(2.7,3.4,x));
    if(shadows>0.5) {
    // Bayangan dan jejak kontak mengikuti arah selip serta letak empat roda.
    float skid = smoothstep(79.6, 81.3, t) - 0.63 * smoothstep(81.5, 83.9, t);
    float yaw = -0.39 * skid;
    vec2 local = vec2(p.x + 0.41 * sin(0.31 * t) - 0.95 * skid, dist - p.y);
    local = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * local;
    c *= 0.52 + 0.48 * smoothstep(0.56, 1.29, length(local / vec2(1.46, 3.18)));
    vec2 contact = abs(local - vec2(-0.008, 0.022)) - vec2(0.853, 1.713);
    c *= 0.28 + 0.72 * smoothstep(0.25, 1.0, length(contact / vec2(0.24, 0.38)));
    }
  } else if (k == 3.0) {  // Pantulan langit untuk close-up dan ekspor
    vec2 pos = vec2(P.x, -740.0 - P.y) * 3.45;
    float tick = 0.72 * t;
    vec3 r = texture2D(tex, pos / 103.0 + vec2(tick / 17.0, tick / 29.0)).rgb;
    r += texture2D(tex, pos / 107.0 + vec2(tick / 19.0, -tick / 31.0)).rgb;
    r += texture2D(tex, pos / vec2(8907.0, 9803.0) + vec2(tick / 101.0, tick / 97.0)).rgb;
    r += texture2D(tex, pos / vec2(1091.0, 1027.0) - vec2(tick / 109.0, -tick / 113.0)).rgb;
    vec3 normal = normalize((r.xzy * 0.5 - 1.0) * vec3(1.5, 1.0, 1.5));
    float theta = sat(dot(-V, normal));
    float fresnel = 0.3 + 0.7 * pow(1.0 - theta, 5.0);
    vec3 ray = normalize(vec3(V.x, abs(V.y), V.z));
    ray.y += normal.z * (0.003 + 0.67 / (D + 1.0));
    vec3 clouds = cloudLight(ray);
    c = mix(vec3(0.035, 0.055, 0.084) + theta * vec3(0.016, 0.065, 0.105), vec3(0.10) + 0.90 * clouds, fresnel);
    c = mix(c, vec3(0.206, 0.287, 0.393), 0.36 + 0.39 * smoothstep(14.0, 165.0, D));
  } else if (k == 9.0) {  // Buang sisi transparan daun dan gelapkan pangkalnya
    vec4 leaf = texture2D(tex, U);
    if (leaf.a < 0.29) discard;
    c = leaf.rgb * vec3(0.31, 0.41, 0.43) * (1.08 - 0.65 * U.y) + vec3(0.003, 0.013, 0.027);
  } else if (k == 14.0) {  // Bilah rumput
    c = mix(vec3(0.028, 0.042, 0.039), vec3(0.149, 0.206, 0.104), U.y * U.x);
  } else if (k == 4.0) {  // Pusaran tornado
    float r = noise2(W.xy * 0.023 + t * 0.08) + 0.4 * noise2(W.yz * 0.13 - t * 0.2);
    c = vec3(0.242, 0.245, 0.363) + r * 0.201 + 0.063 * n.y;
    a *= 0.5 + 0.37 * r;
    if (t >= 233.0 / 24.0 && t < 342.0 / 24.0) {
      float filaments = noise2(vec2(W.x * 0.047 + 0.11 * t, W.y * 0.27 - 0.31 * t + W.x * 0.037));
      c *= vec3(0.46, 0.54, 0.64);
      c += (filaments - 0.5) * 0.145;
      a *= (0.68 + 1.27 * smoothstep(0.04, 0.78, abs(dot(n, V)))) * (0.84 + 0.35 * filaments);
    }
  } else if (k == 5.0) {  // Kabut dan semburan air
    vec2 q = U - 0.5;
    float v = length(q);
    if (v > 0.5) discard;
    float d = noise2(U * 0.25 + W.xy * 0.023 + vec2(0.12, 0.05) * t);
    a *= 1.0 - smoothstep(0.05, 0.5, v + 0.12 * (d - 0.5));
    c *= 0.8 + d * 0.42;
  } else if (k == 6.0) {  // Tetes hujan menempel pada UV setiap kaca.
    vec2 q = U * vec2(2.6, 1.0);
    float side = abs(n.x);
    q.x += side * q.y * 0.20;
    vec3 drops = texture2D(tex, q * 1.47 + vec2(0.0, t * 0.012)).rgb;
    vec3 small = texture2D(tex, q * 3.43 + vec2(0.01, t * 0.037)).rgb;
    // Aliran lebih panjang. Tiap jalur punya kecepatan dan awal berbeda.
    float lane = floor(q.x * 28.0);
    float seed = fract(sin(lane * 83.47) * 2719.53);
    float height = fract(q.y * 1.9 + t * (0.19 + 0.49 * seed) + seed * 33.0);
    float x = fract(q.x * 28.0) - 0.2 - seed * 0.6 - 0.043 * sin(q.y * 32.0 + 9.0 * seed);
    float trail = (1.0 - smoothstep(0.005, 0.076, abs(x))) * (1.0 - smoothstep(0.03, 0.59, height));
    float tip = 1.0 - smoothstep(0.045, 0.117, length(vec2(x, (height - 0.015) * 7.0)));
    float water = drops.b * 0.86 + small.b * 0.42 + (0.26 * trail + tip) * smoothstep(0.18, 0.75, seed);
    float grazing = pow(1.0 - min(1.0, abs(dot(n, V))), 3.0);
    c = vec3(0.246, 0.324, 0.415) + 0.055 * noise2(q * vec2(2.0, 0.35));
    float light = clamp(0.57 + (drops.g - 0.5) * 1.8 + (drops.r - 0.5) * 0.52 + 0.24 * trail, 0.0, 1.0);
    // Wiper dan pembiasan untuk kaca depan ditangani di postShader.
    float strength = alpha < 0.25 ? 0.24 : 1.0;
    c = mix(c, mix(vec3(0.04, 0.08, 0.13), vec3(0.84, 0.91, 0.99), light), strength * min(water * 4.0, 1.0));
    a = min(0.90, a * (0.68 + 0.41 * grazing) + water * (alpha < 0.25 ? 0.09 : 0.68));
  } else {
    if (k == 7.0) {
      vec4 d = texture2D(tex, U);
      if (d.a < 0.32) discard;
      c *= d.rgb;
    }
    if (k == 8.0 || k == 13.0 || k == 15.0) {
      // Peta warna wajah Rocketbox sudah berisi mata dan bibir. Tekstur
      // rambut dan bulu mata memakai uji alfa agar tidak menutup kulit.
      vec4 d = texture2D(tex, U);
      if (paint.x > 0.5 && d.a < 0.38) discard;
      c = d.rgb;
    }
    if (k == 10.0) {  // Pola radial
      float q = length(P.yz);
      c = paint * (0.84 + 0.16 * sin(atan(P.y, P.z) * 28.0));
    }
    // N dan L berada di ruang dunia. Diffuse mengikuti orientasi permukaan,
    // sedangkan titik kilap ikut berubah ketika pengamat berpindah posisi.
    bool actor = k == 8.0 || k == 13.0 || k == 15.0;
    bool metalPaint = k == 11.0;
    vec3 eyeDir = -V;
    vec3 L = normalize(keyDir);
    vec3 H = normalize(L + eyeDir + vec3(0.00001));
    float NoL = max(dot(n,L),0.0);
    float NoH = max(dot(n,H),0.0);
    float NoV = max(dot(n,eyeDir),0.0);
    float visibility = smoothstep(0.0,0.18,NoL);
    float facingEdge = pow(1.0-clamp(NoV,0.0,1.0),4.0);
    float upper = 0.5 + 0.5*n.y;
    vec3 ambient = mix(vec3(0.23,0.26,0.34),vec3(0.49,0.56,0.68),upper);
    vec3 skyFill = normalize(vec3(-L.x,0.35,-L.z));
    vec3 diffuse = vec3(0.98,0.94,0.88)*NoL + vec3(0.18,0.24,0.33)*max(0.0,dot(n,skyFill));
    vec3 specular;
    if(actor){
      ambient += vec3(0.008,0.010,0.018);
      diffuse *= 0.79;
      float skin = paint.y;
      float gloss = mix(0.048,0.125,skin);
      specular = vec3(1.0,0.93,0.87)*gloss*pow(NoH,39.0)*visibility
        + vec3(0.11,0.15,0.20)*facingEdge*max(0.0,dot(n,skyFill));
    } else if(metalPaint) {
      // Lapisan cat basah memberi lobus lebar dan titik kilap tajam.
      float lobe = 0.245*pow(NoH,14.0)+0.49*pow(NoH,100.0);
      vec3 R=reflect(V,n);
      float band = exp(-abs(R.y-0.19)*12.0)*smoothstep(-0.25,0.78,dot(R,L));
      specular = vec3(0.83,0.91,1.0)*(visibility*lobe + 0.23*band + 0.13*facingEdge);
      diffuse *= 0.96;
    } else {
      float gloss=mix(0.055,0.48,smoothstep(0.10,0.41,paint.r));
      specular=vec3(0.84,0.91,1.0)*gloss*pow(NoH,38.0)*visibility;
    }
    c = c*(levels.x*ambient + levels.y*diffuse*(1.0+flash)) + levels.z*specular*(1.0+flash);
    // Kompres puncak cahaya pada bahan yang mengilap agar detail tetap terlihat.
    vec3 peak=max(c-0.74,0.0);
    c = min(c,vec3(0.74))+0.26*(1.0-exp(-peak/0.26));
    if (k == 12.0) c = paint;

  }
  if (k != 1.0 && k != 3.0) {
    float haze = 1.0 - exp(-D * (k == 4.0 || k == 5.0 ? 0.0025 : 0.00365));
    vec3 distant = (k == 2.0 || k == 9.0 || k == 14.0) ? vec3(0.126, 0.178, 0.201) : fog;
    c = mix(c, distant, haze);
  }
  gl_FragColor = vec4(c, a);
}
`;

// --- Shader layar untuk hujan, tetesan air dan wiper ---
const postShader = `
uniform sampler2D frameTex, drops;
uniform float t, wet, wipe, rain, manualView;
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
  vec2 sampleUV = u;
  float dropLight = 0.0;
  if(wet > 0.0){
    float w = wet;
    if(wipe > 0.0){
      float angle = 0.11 + 1.56 * (0.5 - 0.5 * cos(t * 6.2 - (t >= 233.0 / 24.0 && t < 342.0 / 24.0 ? 2.35 : 0.0)));
      float clear = max(sweep(q - vec2(0.17, -0.09), angle), sweep(q - vec2(1.24, -0.09), angle));
      w *= 1.0 - 0.97 * clear * wipe;
    }
    vec3 drip = texture2D(drops, q * 1.07 + vec2(t * 0.005, t * 0.061)).rgb;
    vec3 tiny = texture2D(drops, q * 2.41 + vec2(0.0, t * 0.018)).rgb;
    sampleUV = clamp(u + ((drip.rg - 0.5) * 0.042 + (tiny.rg - 0.5) * 0.008) * w, 0.0, 1.0);
    dropLight = w * (drip.b * 0.31 + tiny.b * 0.145 + (drip.g - 0.5) * 0.075);
  }
  vec3 c = texture2D(frameTex, sampleUV).rgb;
  // Shot 08, frame 588 s.d. 663. Tetes di kaca tetap tajam di depan
  // penumpang yang sedikit di luar fokus. Radius relatif terhadap tinggi layar.
  if (manualView < 0.5 && t >= 588.0 / 24.0 && t < 664.0 / 24.0) {
    vec2 stepUV = vec2(1.0 / 2.35, 1.0) * 0.0055;
    vec3 soft = c * 4.0;
    for (int j = 0; j < 8; j++) {
      float a = float(j) * 0.78539816;
      soft += 2.0 * texture2D(frameTex, sampleUV + stepUV * vec2(cos(a), sin(a))).rgb;
      soft += texture2D(frameTex, sampleUV + 1.97 * stepUV * vec2(cos(a + 0.39), sin(a + 0.39))).rgb;
    }
    c = mix(soft / 28.0, vec3(0.256, 0.262, 0.316), 0.14);
  }
  c += dropLight;
  if(rain > 0.0){
    vec2 s = vec2(q.x * 340.0 + q.y * 62.0, q.y * 13.0 + t * 22.0);
    float f = hash(floor(s));
    c += rain * 0.15 * step(0.934, f) * (1.0 - abs(fract(s.y) - 0.5) * 2.0) * sat((f - 0.934) * 14.0);
  }
  c *= 1.0 - 0.28 * dot(u - 0.5, u - 0.5);
  c += 0.024 * (hash(floor(q * 470.0) + fract(t) * 54.0) - 0.5);
  float dusk = 1.0 - smoothstep(4.72, 4.75, t);
  c *= mix(vec3(0.982, 0.994, 1.045), vec3(0.76, 0.80, 0.91), dusk);
  gl_FragColor = vec4(c, 1.0);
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
    manualView:{value:0},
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
    uniforms.manualView.value=effects.manual?1:0;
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
  const { scene, camera, updateScene, setRipples, protect, lake, createRoadShadow, terrain, truck } = buildScene(models, textures);
  // updateScene memperbarui matriks sekali, sebelum pass bayangan dan air.
  scene.matrixWorldAutoUpdate=false;
  const drawShadow=createRoadShadow(renderer);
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
  const pause=()=>play(false);
  const rig=setupControls(camera,renderer.domElement,requestDraw,pause,protect,terrain,truck);
  const marks=Array.from(cuts.options, o=>({t:Number(o.value),review:!!o.dataset.review}));
  let panelTime=-1, previousShot=-1;

  function play(active) {
    if (active && time >= duration) seek(0);
    playing = active;
    panelTime=-1;
    requestDraw();
    previousTime = 0;
    playButton.textContent = active ? 'Jeda' : time >= duration ? 'Ulang' : 'Putar';
  }

  function seek(seconds) {
    time = THREE.MathUtils.clamp(seconds, 0, duration);
    if(!rig.manual)rig.resetCamera();
    if (!playing) playButton.textContent = time >= duration ? 'Ulang' : 'Putar';
    requestDraw();
  }

  function formatTime(seconds) {
    const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
    const remainder = String(Math.floor(seconds % 60)).padStart(2, '0');
    return minutes + ':' + remainder;
  }

  function updatePanel(frameTime) {
    // Simpan indeks menu. Jangan menulis seluruh panel pada setiap refresh GPU.
    const shot = shotTimes.findLastIndex(start => start <= frameTime) + 1;
    if(playing && shot===previousShot && time>=panelTime && time-panelTime<0.05)return;
    panelTime=time;
    slider.value = time;
    const ms=Math.round(time*1000);
    const stamp=playing?formatTime(time):formatTime(ms/1000)+'.'+String(ms%1000).padStart(3,'0');
    const text=stamp+' / '+formatTime(duration);
    if(clock.textContent!==text)clock.textContent=text;
    if(shot!==previousShot){
      shotNumber.textContent = String(shot).padStart(2, '0') + ' / ' + (shotTimes.length - 1);
      previousShot=shot;
    }
    if(document.activeElement!==cuts){
      const review=playing?-1:marks.findIndex(o=>o.review && Math.abs(o.t-time)<0.00001);
      const idx=review>=0?review:marks.findLastIndex(o=>!o.review && o.t<=time);
      if(cuts.selectedIndex!==idx)cuts.selectedIndex=idx;
    }
  }

  // --- Tombol pemutar, mouse dan keyboard ---
  const rippleButton = getElement('ripples');
  let ripples = true;
  function toggleRipples() {
    ripples = !ripples;
    setRipples(ripples);
    rippleButton.textContent = ripples ? 'Riak aktif' : 'Riak mati';
    rippleButton.setAttribute('aria-pressed', String(ripples));
    requestDraw();
  }
  rippleButton.addEventListener('click', toggleRipples);
  playButton.addEventListener('click', () => play(!playing));

  slider.addEventListener('input', () => {
    play(false);
    seek(Number(slider.value));
  });

  cuts.addEventListener('change', () => {
    const check = cuts.selectedOptions?.[0]?.dataset?.review;
    seek(Number(cuts.value));
    play(!check);
    cuts.blur();
  });

  getElement('res').addEventListener('change', event => {
    setResolution(Number(event.target.value));
    requestDraw();
  });

  getElement('hide').addEventListener('click', () => document.body.classList.add('clean'));
  renderer.domElement.addEventListener('click', () => document.body.classList.remove('clean'));

  window.addEventListener('keydown', event => {
    if(event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)return;
    if(event.code==='Space'){
      event.preventDefault();
      if(!event.repeat)play(!playing);
      return;
    }
    if (event.target?.matches?.('select,input'))return;
    if (event.code === 'KeyT' && !event.repeat && !event.ctrlKey && !event.metaKey) toggleRipples();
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
    if(rig.free)rig.tick(now);
    const firstFrame = !previousTime;
    const dt = firstFrame ? 0 : Math.max(0,now-previousTime)*0.001;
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
      const effects = updateScene(frameTime,rig);
      effects.manual=rig.manual;
      drawShadow();
      render(scene, camera, frameTime, effects);
      // Jangan masukkan waktu kompilasi pertama ke jam film.
      if(firstFrame && playing)previousTime=Math.max(now,performance.now());
      updatePanel(frameTime);
      needsRender = false;
    }
    requestAnimationFrame(animate);
  }

  // Unggah geometri dan tekstur kabin saat memuat, sebelum jam film dimulai.
  getElement('load').textContent='Menyiapkan kabin…';
  const warm = new THREE.WebGLRenderTarget(96,40);
  updateScene(shotTimes[1],rig);
  renderer.setRenderTarget(warm);
  renderer.render(scene,camera);
  renderer.setRenderTarget(null);
  warm.dispose();
  if(location.hash==='#drone'){
    seek(shotTimes[1]);rig.toggleDrone();
  }
  document.addEventListener('visibilitychange',()=>{previousTime=0});
  getElement('load').remove();
  document.body.classList.add('ready');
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
