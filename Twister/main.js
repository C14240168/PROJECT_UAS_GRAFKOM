import * as T from './lib/three.module.js'
import {GLTFLoader} from './lib/GLTFLoader.js'
import {build,names,shots} from './film.js'
import {post} from './shader.js'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas')
const uri=n=>window.assets?.[n]||'assets/'+n
async function start(){
 const renderer=new T.WebGLRenderer({canvas,antialias:false})
 const data=async n=>window.assets?Uint8Array.from(atob(uri(n).split(',')[1]),c=>c.charCodeAt(0)).buffer:(await fetch(uri(n))).arrayBuffer()
 let tex={},models={},loader=new T.TextureLoader(),done=0
 await Promise.all(['sky','road','noise','drops','bush'].map(async k=>{
  let m=await loader.loadAsync(uri(k+(['sky','road'].includes(k)?'.jpg':'.png')));m.flipY=false;m.wrapS=m.wrapT=T.RepeatWrapping;tex[k]=m
 }))
 await Promise.all(names.map(async n=>{models[n]=await new GLTFLoader().parseAsync(await data(n+'.glb'),'');$('load').textContent='Memuat model  '+(++done)+' / '+names.length}))
 window.assets=null
 const {scene,camera,frame}=build(models,tex)
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 let target=new T.WebGLRenderTarget(1128,480)
 function resolution(){let w=+$('res').value,h=Math.round(w/2.35);renderer.setSize(w,h,false);target.setSize(w,h)}
 resolution()
 const uniforms={frameTex:{value:target.texture},drops:{value:tex.drops},t:{value:0},rain:{value:0},wet:{value:0},wipe:{value:0}}
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,depthTest:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position,1.);}',fragmentShader:post})))
 let t=0,run=true,prev=0,dirty=true,yaw=0,pitch=0,zoom=1,roll=0,orbit=false
 function reset(){yaw=pitch=roll=0;zoom=1;dirty=true;orbit=false;$('orbit').textContent='Orbit'}
 function play(x){if(x&&t>=84){t=0;reset()}run=x;$('go').textContent=x?'Jeda':t>=84?'Ulang':'Putar';prev=0}
 function seek(x){t=T.MathUtils.clamp(x,0,84);dirty=true;reset()}
 $('go').onclick=()=>play(!run)
 $('seek').oninput=e=>{play(false);seek(+e.target.value)}
 $('cuts').onchange=e=>{seek(+e.target.value);play(true);e.target.blur()}
 $('res').onchange=()=>{resolution();dirty=true}
 $('reset').onclick=reset
 $('orbit').onclick=()=>{orbit=!orbit;$('orbit').textContent=orbit?'Orbit aktif':'Orbit';yaw=pitch=0;dirty=true}
 $('hide').onclick=()=>document.body.classList.add('clean')
 canvas.onclick=()=>document.body.classList.remove('clean')
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=e.movementX*.004;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-1.35,1.35);dirty=true}}
 canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.001,.34,1.84);dirty=true}
 onkeydown=e=>{
  if(e.code==='Space'){e.preventDefault();play(!run)}
  if(e.code==='KeyH')document.body.classList.toggle('clean')
  if(e.code==='KeyR')reset()
  if(e.code==='KeyQ'||e.code==='KeyE'){roll+=e.code==='KeyQ'?-.035:.035;dirty=true}
  if(['ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();play(false);seek(t+(e.code==='ArrowLeft'?-1:1)/24)}
 }
 function draw(now){
  if(run&&prev)t+=(now-prev)*.001*Number($('speed').value)
  prev=now
  if(t>=84&&run){t=84;play(false);dirty=true}
  if(run||dirty){
   let a=Math.min(t,83.9999),fx=frame(a)
   if(orbit){
    let center=new T.Vector3(0,1.27,0),sp=new T.Spherical().setFromVector3(camera.position.clone().sub(center))
    sp.theta+=yaw;sp.phi=T.MathUtils.clamp(sp.phi-pitch,.06,1.59)
    camera.position.setFromSpherical(sp).add(center);camera.position.y=Math.max(.12,camera.position.y);camera.lookAt(center)
   }else{camera.rotateY(yaw);camera.rotateX(-pitch)}
   camera.rotateZ(roll);camera.fov=Math.min(110,camera.fov*zoom);camera.updateProjectionMatrix()
   renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null)
   uniforms.t.value=a;for(let k of ['wet','wipe','rain'])uniforms[k].value=fx[k]
   renderer.render(screen,ortho)
   $('seek').value=t;$('clock').textContent='0'+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+' / 01:24'
   $('shot').textContent=String(shots.findLastIndex(x=>x<=a)+1).padStart(2,'0')+' / 31'
   if(document.activeElement!==$('cuts'))$('cuts').selectedIndex=Array.from($('cuts').options).filter(o=>+o.value<=t).length-1
   dirty=false
  }
  requestAnimationFrame(draw)
 }
 $('load').remove();requestAnimationFrame(draw)
}
start().catch(e=>{$('load').textContent='Gagal memuat. '+e.message;console.error(e)})
