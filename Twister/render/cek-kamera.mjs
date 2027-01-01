// Pemeriksaan geometri tanpa browser. Jalankan dari folder Twister dengan
// node render/cek-kamera.mjs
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
// Uji dengan Node.js dari folder Twister. Bandingkan ketinggian kamera
// dengan raycast vertikal pada mesh jalan secara independen.
const {updateScene,protect,items,scene,terrain}=buildScene(models);
const road=items.find(o=>o.material.uniforms.k.value===2);
const ray=new THREE.Raycaster();
const v=(...args)=>new THREE.Vector3(...args);
const below=v(0,-1,0);
let count=0,minimum=Infinity;
const times=[0,2,4.7,8.25,13.833,17,23,24.625,29.042,32,41.5,46,52,59,63.833,71.875,75,81.75,82.375,83.9];
for (const t of times){
  updateScene(t);
  scene.updateMatrixWorld(true);
  const samples=[[0,7],[-2.5242,45.9448],[0,0],[-4,-10],[6,16],[25,13],[4,0],[0,-4],[0,11],[-10.7,44.5]];
  for(const [x,z] of samples){
    const p=v(x,0.3863,z);
    protect(p,false);
    ray.set(v(p.x,120,p.z),below);
    const surface=ray.intersectObject(road,false)[0];
    if(surface){
      const gap=p.y-surface.point.y;
      assert(gap>=0.23999,'Kamera di bawah permukaan pada t='+t);
      minimum=Math.min(minimum,gap);
      if(t===2 && x===-2.5242) console.log('Pada detik 2, Y mata '+p.y.toFixed(3)+' m, jalan '+surface.point.y.toFixed(3)+' m.');
      count++;
    }
  }
  const inside=v(1.5,3,-3.5);protect(inside,true);
  assert(inside.distanceTo(v(0,1.45,0))<1.6);
}
console.log('Lulus '+count+' titik jalan dan bahu. Jarak vertikal minimum '+minimum.toFixed(3)+' m.');

// Titik pengamatan yang sama tetap dapat dikunjungi walau pikap menjauh.
// Uji ini mendeteksi pembatas ±150 m relatif pikap yang keliru pada Drone.
const parked=v(11,12,-92);
let maxError=0;
for(const t of times){
  updateScene(t);
  const renderPos=parked.clone().add(terrain.position);
  protect(renderPos,false,true);
  const error=renderPos.sub(terrain.position).distanceTo(parked);
  maxError=Math.max(maxError,error);
  assert(error<1e-7,'Posisi Drone terpengaruh jarak pikap pada t='+t);
}
console.log('Lulus batas koordinat dunia pada '+times.length+' waktu. Galat maksimum '+maxError.toExponential(2)+' m.');
