// Pemeriksaan geometri tanpa browser. Jalankan dari folder Twister dengan
// node render/cek-posisi.mjs
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

register('./runtime.mjs', import.meta.url);
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 8, height: 8 });
globalThis.ProgressEvent ??= class {
  constructor(type, options) { this.type = type; Object.assign(this, options); }
};
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { buildScene, modelNames, fps, duration } = await import('../main.js');
const models = {};
const { MeshoptDecoder } = await import('../lib/meshopt_decoder.module.js');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of modelNames) {
  const bytes = readFileSync(new URL('../assets/' + name + '.glb', import.meta.url));
  models[name] = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
}
const { updateScene, scene, items, camera } = buildScene(models);
scene.updateMatrixWorld(true);
const vec = (...xyz) => new THREE.Vector3(...xyz);
const kind = mesh => mesh.material.uniforms.k.value;

// Di dalam lebar jalan, bagian kiri dan kanan miring ke luar. Interpolasi
// menggunakan vertex tengah dan tepi dari geometri jalan yang dirender.
const road = items.find(mesh => kind(mesh) === 2);
const grid = road.geometry.attributes.position;
const origin = road.parent.position;
assert.equal(grid.count, 1161 * 17, 'Susunan vertex jalan berubah.');
function roadY(x, z) {
  const line = (origin.z - z + 300) / 2;
  const i = Math.floor(line);
  const a = i * 17 + 8, b = a + 17;
  const mix = (v, w) => v + (w - v) * (line - i);
  const center = mix(grid.getX(a), grid.getX(b));
  const dx = x - origin.x - center;
  const offset = dx < 0 ? -2 : 2;
  const edge = mix(grid.getX(a + offset), grid.getX(b + offset));
  const y = mix(grid.getY(a), grid.getY(b));
  const outer = mix(grid.getY(a + offset), grid.getY(b + offset));
  return origin.y + y + (outer - y) * dx / (edge - center);
}

// Setiap pelek harus tetap pada transformasi yang sama terhadap bannya.
// Titik yang diperiksa diambil dari vertex GLB, bukan dari pusat roda saja.
const tires = items.filter(o => o.name.includes('_wheel1_0'));
assert.equal(tires.length, 4, 'Diperlukan empat ban dari model pikap.');
const wheels = tires.map(tire => {
  const axle = tire.parent;
  const rim = axle.children.find(o => o.name.includes('_wheel0_0'));
  assert(rim, 'Pelek hilang dari poros ' + tire.name);
  const box = new THREE.Box3().setFromObject(tire, true);
  const center = box.getCenter(vec());
  const hub = new THREE.Box3().setFromObject(rim, true).getCenter(vec());
  assert(Math.hypot(center.y - hub.y, center.z - hub.z) < 0.0015, 'Pusat pelek bergeser.');
  const relative = tire.matrixWorld.clone().invert().multiply(rim.matrixWorld);
  const pos = tire.geometry.attributes.position;
  const points = new Map();
  for (let i = 0; i < pos.count; i++) {
    const p = vec().fromBufferAttribute(pos, i);
    points.set(p.toArray().join(','), p);
  }
  return { tire, rim, relative, points: Array.from(points.values()) };
});

// Setiap aktor memiliki kepala dan mata bawaan Rocketbox. Bandingkan
// posisi mata di ruang lokal kepala, termasuk saat kabin ikut berbelok.
const bill = 8, melissa = 13, jo = 15;
const faces = new Map();
for (const role of [bill, jo, melissa]) {
  const mesh = items.find(o => kind(o) === role && o.userData.rocketbox.surface.endsWith('_head'));
  assert(mesh?.isSkinnedMesh && mesh.skeleton.bones.length === 80, 'Kerangka Rocketbox tidak lengkap.');
  const head = mesh.skeleton.getBoneByName('Bip01_Head');
  const eyes = ['LEye', 'REye'].map(side => mesh.skeleton.getBoneByName('Bip01_' + side));
  const local = eyes.map(eye => head.worldToLocal(eye.getWorldPosition(vec())));
  for (const name of ['blinkShape', 'browShape', 'openShape', 'roundShape']) {
    const attr = mesh.geometry.getAttribute(name);
    assert.equal(attr.count, mesh.geometry.attributes.position.count);
    assert(attr.array.some(x => Math.abs(x) > 1e-6), 'Tidak ada gerak ekspresi ' + name);
  }
  faces.set(role, { mesh, head, eyes, local });
}
const shots = [
  [188, 202, [bill]],
  [393, 428, [jo, melissa]],
  [588, 601, [bill, melissa, jo]],
  [687, 707, [bill, melissa]],
  [992, 1028, [melissa]],
  [1233, 1268, [jo]],
  [1522, 1542, [bill]]
];
const tmp = vec(), matrix = new THREE.Matrix4();
let closest = Infinity, furthest = -Infinity, count = 0, samples = 0;
const total = duration * fps;
for (let frame = 0; frame < total; frame++) {
  updateScene(frame / fps);
  for (const { tire, rim, relative, points } of wheels) {
    matrix.copy(tire.matrixWorld).invert().multiply(rim.matrixWorld);
    const stable = matrix.elements.every((v, j) => Math.abs(v - relative.elements[j]) < 1e-7);
    assert(stable, 'Pelek bergerak sendiri pada frame ' + frame);
    let gap = Infinity;
    for (const p of points) {
      tmp.copy(p).applyMatrix4(tire.matrixWorld);
      if (tmp.y > gap + 0.32) continue;
      gap = Math.min(gap, tmp.y - roadY(tmp.x, tmp.z));
    }
    closest = Math.min(closest, gap);
    furthest = Math.max(furthest, gap);
    assert(gap >= 0 && gap <= 0.001, 'Periksa kontak ' + tire.name + ' pada frame ' + frame);
    count++;
  }
  for (const [role, { mesh, head, eyes, local }] of faces) {
    const inFrame = shots.some(([a, b, actors]) => a <= frame && frame <= b && actors.includes(role));
    assert(mesh.material.uniforms.bones.value.every(Number.isFinite), 'Matriks tulang tidak valid.');
    for (const [i, eye] of eyes.entries()) {
      const xyz = eye.getWorldPosition(vec());
      const p = head.worldToLocal(xyz.clone());
      assert(p.distanceTo(local[i]) < 1e-5, 'Posisi mata berubah terhadap tulang kepala pada frame ' + frame);
      if (!inFrame) continue;
      const screen = xyz.project(camera);
      assert(screen.toArray().every(v => Math.abs(v) <= 1), 'Mata di luar bingkai pada frame ' + frame);
      samples++;
    }
  }
}
console.log('Lulus. Empat pasang ban dan pelek diperiksa pada ' + total + ' frame (' + count + ' pemeriksaan).');
console.log('Jarak vertikal tapak ke jalan sekitar ' + (closest * 1000).toFixed(3) + ' sampai ' + (furthest * 1000).toFixed(3) + ' mm.');
console.log('Kedua mata setiap pemeran mengikuti kepala pada ' + total + ' frame.');
console.log('Posisi mata berada dalam bingkai untuk ' + samples + ' sampel pada tujuh bagian.');
console.log('Kedipan, penghalang seperti wiper, dan tampilan akhir tetap perlu diperiksa di pemutar.');
