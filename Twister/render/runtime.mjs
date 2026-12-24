import * as T from '../lib/three.module.js'
import {GLTFLoader} from '../lib/GLTFLoader.js'
import fs from 'node:fs'
global.self = globalThis
global.createImageBitmap = async blob=>({width:8,height:8,bytes:Buffer.from(await blob.arrayBuffer())})
global.ProgressEvent=class {constructor(type,opt){Object.assign(this,opt)}}
const root='assets/'
export async function load(name){
  const raw=fs.readFileSync(root+name+'.glb');
  return await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'')
}
