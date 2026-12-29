// Ekspor data untuk renderer Python dengan scene dan shader dari main.js.
import { register } from 'node:module';
import fs from 'node:fs';

register('./runtime.mjs', import.meta.url);

// Node menyimpan isi gambar untuk dibaca oleh Pillow saat proses render.
globalThis.self = globalThis;
globalThis.createImageBitmap = async blob => ({
  width: 8,
  height: 8,
  bytes: Buffer.from(await blob.arrayBuffer())
});
globalThis.ProgressEvent ??= class {
  constructor(type, options) {
    this.type = type;
    Object.assign(this, options);
  }
};

const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { modelNames, buildScene, vertexShader, fragmentShader, postShader, duration, fps } =
  await import('../main.js');

const dir = 'render/data/';
fs.mkdirSync(dir, { recursive: true });
const write = (filename, data) => fs.writeFileSync(dir + filename, data);
const { MeshoptDecoder } = await import('../lib/meshopt_decoder.module.js');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = {};
for (const name of modelNames) {
  const raw = fs.readFileSync('assets/' + name + '.glb');
  const buffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  models[name] = await loader.parseAsync(buffer, '');
}

const { updateScene, items, camera, common } = buildScene(models);
updateScene(6);

// Simpan setiap geometri dan tekstur satu kali saja.
const geometries = [];
const skinnedMeshes = [];
const objects = [];
const textures = [];
const attributes = [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4], ['blinkShape', 3], ['browShape', 3], ['openShape', 3], ['roundShape', 3]];

items.sort((a, b) => a.renderOrder - b.renderOrder);
for (const mesh of items) {
  const geometry = mesh.geometry;
  let id = geometries.indexOf(geometry);
  if (id < 0) {
    id = geometries.push(geometry) - 1;
    const vertexCount = geometry.attributes.position.count;
    const vertices = new Float32Array(vertexCount * 28);
    for (let i = 0; i < vertexCount; i++) {
      let offset = i * 28;
      for (const [name, size] of attributes) {
        const attr = geometry.attributes[name];
        if (attr) {
          for (let j = 0; j < size; j++) vertices[offset + j] = attr.getComponent(i, j);
        }
        offset += size;
      }
    }
    write('g' + id, vertices);
    if (geometry.index) write('i' + id, new Uint32Array(geometry.index.array));
  }

  const skinIndex = mesh.isSkinnedMesh ? skinnedMeshes.push(mesh) - 1 : -1;
  const uniforms = mesh.material.uniforms;
  const map = uniforms.tex.value;
  let textureIndex = -1;
  if (map) {
    textureIndex = textures.indexOf(map);
    if (textureIndex < 0) {
      textureIndex = textures.push(map) - 1;
      write('tex' + textureIndex, map.image.bytes);
    }
  }
  objects.push([id, uniforms.k.value, skinIndex, uniforms.paint.value.toArray(), uniforms.alpha.value, textureIndex]);
}

write('vert', vertexShader);
write('frag', fragmentShader);
write('post', postShader);

const previewTimes = [
  0.32, 3.64, 6, 8, 11.3, 17, 20, 23, 26, 30, 33.65, 36.2, 39, 42.1, 44.52, 47.5,
  50.5, 52, 53.8, 57.89, 60, 62, 64, 65.93, 67.3, 71, 72.2, 75.7, 79.87, 81.4, 82.3, 83.5
];
const times = process.argv[2] ? Array.from({ length: duration * fps }, (_, i) => i / fps) : previewTimes;
write('config', JSON.stringify({ objects, times, texs: textures.length }));

// Urutan data per frame dibaca kembali oleh movie.py.
const output = fs.openSync(dir + 'state', 'w');
try {
  for (const time of times) {
    const { wet, wipe, rain } = updateScene(time);
    const data = [
      time, common.dist.value, wet, wipe, rain, ...camera.position,
      ...camera.projectionMatrix.elements, ...camera.matrixWorldInverse.elements
    ];
    for (const mesh of items) {
      let visible = true;
      for (let node = mesh; node; node = node.parent) {
        if (!node.visible) visible = false;
      }
      data.push(Number(visible), ...mesh.matrixWorld.elements);
    }
    fs.writeSync(output, new Float32Array(data));
    for (const mesh of skinnedMeshes) fs.writeSync(output, mesh.material.uniforms.bones.value);
  }
} finally {
  fs.closeSync(output);
}
