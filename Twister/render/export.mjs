import {load} from './runtime.mjs'
import {build,names} from '../film.js'
import {vert,frag,post} from '../shader.js'
import fs from 'node:fs'
let dir='render/data/';fs.mkdirSync(dir,{recursive:true})
const write=(f,d)=>fs.writeFileSync(dir+f,d)
let models={}
for(let n of names)models[n]=await load(n)
let {frame,items,camera,common}=build(models)
frame(6)
let geos=[],sk=[],objects=[],texs=[]
items.sort((a,b)=>a.renderOrder-b.renderOrder)
for(let m of items){
 let g=m.geometry,id=geos.indexOf(g)
 if(id<0){
 id=geos.push(g)-1;let a=g.attributes,arr=new Float32Array(a.position.count*16)
 for(let i=0;i<a.position.count;i++){
 let k=i*16;for(let [n,size] of [['position',3],['normal',3],['uv',2],['skinIndex',4],['skinWeight',4]]){
 if(a[n])for(let j=0;j<size;j++)arr[k+j]=a[n].getComponent(i,j)
 k+=size}}
 write('g'+id,arr);if(g.index)write('i'+id,new Uint32Array(g.index.array))}
 let ix=m.isSkinnedMesh?sk.push(m)-1:-1,u=m.material.uniforms,map=u.tex.value,ti=-1
 if(map){ti=texs.indexOf(map);if(ti<0){ti=texs.push(map)-1;write('tex'+ti,map.image.bytes)}}
 objects.push([id,u.k.value,ix,u.paint.value.toArray(),u.alpha.value,ti])
}
write('vert',vert);write('frag',frag);write('post',post)
const times=process.argv[2]?Array.from({length:84*24},(_,i)=>i/24):[.32,3.64,6,8,11.3,17,20,23,26,30,33.65,36.2,39,42.1,44.52,47.5,50.5,52,53.8,57.89,60,62,64,65.93,67.3,71,72.2,75.7,79.87,81.4,82.3,83.5]
write('config',JSON.stringify({objects,times,texs:texs.length}))
let out=fs.openSync(dir+'state','w')
for(let t of times){
 let {wet,wipe,rain}=frame(t)
 let data=[t,common.dist.value,wet,wipe,rain,...camera.position,...camera.projectionMatrix.elements,...camera.matrixWorldInverse.elements]
 for(let m of items){let vis=true;for(let x=m;x;x=x.parent)if(!x.visible)vis=false;data.push(+vis,...m.matrixWorld.elements)}
 fs.writeSync(out,new Float32Array(data))
 for(let m of sk)fs.writeSync(out,m.material.uniforms.bones.value)
}
fs.closeSync(out)
