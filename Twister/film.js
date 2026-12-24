import * as T from './lib/three.module.js'
import {vert,frag} from './shader.js'
const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),{sin,cos,PI,min,max,abs}=Math
const clamp=x=>max(0,min(1,x)),S=(a,b,t)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)},L=(a,b,t)=>a+(b-a)*t
export const names='old bill mel jo phone wind dorothy tornado binoc cow wiper pole'.split(' ')
export const shots=[0,5.37,7.57,9.46,15.54,18.97,19.87,25.38,28.43,32.84,35.49,38.18,41.22,46.16,49.38,51.21,52.96,56.48,59.08,61.24,62.9,65.26,66.55,68.95,70.25,71.66,73.18,78.76,80.88,81.9,82.69,84]
export function build(M,tx={}){
let scene=new T.Scene(),camera=new T.PerspectiveCamera(40,2.35,.018,1450),items=[],common={t:{value:0},dist:{value:0},skyTex:{value:tx.sky},noiseMap:{value:tx.noise}}
const group=(parent=scene,x=0,y=0,z=0)=>{let g=new T.Group;parent.add(g);g.position.set(x,y,z);return g},pos=o=>o.getWorldPosition(V())
let outside=group(),inside=group(),auto=group(outside),cab=group(inside),sky,white=[1,1,1],red=[.68,.074,.076],rubber=[.054,.055,.063],steel=[.43,.46,.49],trim=[.167,.17,.18]
function shade(o,k=0,c=white,alpha=1,map=null){
 if(map)map.colorSpace=T.NoColorSpace
 let u={...common,tex:{value:map||tx.road},k:{value:k},paint:{value:V(...c)},alpha:{value:alpha},bones:{value:new Float32Array(56*16)}}
 o.material=new T.ShaderMaterial({uniforms:u,defines:o.isSkinnedMesh?{PERSON:1}:{},vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,transparent:alpha<1,depthWrite:alpha>=1})
 o.renderOrder=alpha<1?10:0;o.frustumCulled=false;items.push(o);return o
}
function mesh(parent,geo,c,x,y,z,k=0,alpha=1,map=null){let m=shade(new T.Mesh(geo),k,c,alpha,map);parent.add(m);m.position.set(x,y,z);return m}
let unit=new T.BoxGeometry(),pl=new T.PlaneGeometry()
function box(parent,c,x,y,z,w,h,d,k=0,a=1){let m=mesh(parent,unit,c,x,y,z,k,a);m.scale.set(w,h,d);return m}
function model(key,parent,size,axis='y',clone=false){
 let g=group(parent),obj=clone?M[key].scene.clone():M[key].scene;g.add(obj)
 let b=new T.Box3().setFromObject(obj),r=size/b.getSize(V())[axis]
 obj.position.sub(b.getCenter(V()));g.scale.setScalar(r);g.parts=[];obj.traverse(o=>{if(o.isMesh)g.parts.push(o)});return g
}
function simple(key,parent,size,axis,c,texture=false,clone=false){
 let g=model(key,parent,size,axis,clone);for(let o of g.parts)shade(o,texture&&o.material.map?7:0,c,1,texture?o.material.map:null);return g
}
sky=mesh(scene,new T.SphereGeometry(880,36,20),white,0,0,0,1)
let road=mesh(scene,pl,white,0,0,0,2,1,tx.road);road.rotation.x=-PI/2;road.scale.set(10.8,1600,1)
let lake=mesh(scene,pl,white,0,-.62,0,3);lake.rotation.x=-PI/2;lake.scale.set(1700,1700,1)
for(let h of [1,-1])box(scene,[.092,.121,.102],5.33*h,-.4,0,.16,.8,1500)
let poles=[],marks=[]
for(let i=0;i<12;i++){
 let p=model('pole',scene,8.6,'y',true);p.parts[0].visible=false;shade(p.parts[1],0,[.24,.216,.19]);p.position.set(-4.14,4.3,0);poles.push(p)
}
for(let i=0;i<24;i++)marks.push(box(scene,trim,4.24,.33,0,.13,.66,.12))
let clouds=[],mist=[],spray=[],glow=[]
function puff(parent,c,a){return mesh(parent,pl,c,0,0,0,5,a)}
for(let i=0;i<2;i++){
 let m=model('tornado',scene,100,'y',true);m.scale.multiply(V(.188,1,.188))
 for(let o of m.parts)shade(o,4,white,.405)
 let mix=new T.AnimationMixer(m.children[0]);mix.clipAction(M.tornado.animations[0]).play()
 clouds.push({m,mix})
 for(let j=0;j<15;j++)mist.push(puff(scene,[.66,.71,.77],.49))
}
let cow=simple('cow',scene,2.72,'x',white,true)
let ram=model('old',auto,6.1,'z');ram.position.y=1.096
let wheels=[],glass=[]
ram.parts.forEach((o,i)=>{
 let name=o.material.name
 if([4,5,6,7,8,9,10,70].includes(i)){o.visible=false;return}
 if(o.name.startsWith('wheel')){
 let b=new T.Box3().setFromObject(o),pivot=group(auto,...b.getCenter(V()));pivot.attach(o);wheels.push(pivot)
 let p=o.geometry.attributes.position,colors=i%2?rubber:steel
 shade(o,0,name==='wheel.1'?rubber:steel);return
 }
 if(name==='glass'){shade(o,6,white,.56);glass.push(o)}
 else if(name.startsWith('primary'))shade(o,11,red)
 else if(name.includes('front_light')||name.includes('foglight'))shade(o,12,[1,.89,.65])
 else if(name.includes('rear_light'))shade(o,12,[.94,.085,.035])
 else shade(o,0,name.includes('bump')||name==='generic.001'?steel:trim)
})
for(let h of [-1,1]){
 let p=puff(auto,[1,.84,.53],.82);p.position.set(h*.737,.94,-2.69);p.scale.set(1.16,.73,1);glow.push(p)
 for(let i=0;i<11;i++)spray.push(puff(auto,[.51,.49,.47],.46))
}
function gear(parent){
 let g=group(parent),d=model('dorothy',g,1.16,'y',true)
 for(let o of d.parts)shade(o,0,o.material.color.clone().convertLinearToSRGB().toArray().map(x=>.065+.85*x))
 d.position.y=.57
 let m=simple('wind',g,.66,'y',steel,false,true);m.position.set(.24,1.45,0)
 for(let i of [-1,1])box(g,steel,.55*i,.7,0,.035,1.4,.035)
 box(g,[.83,.61,.112],0,1.12,-.49,1.25,.064,.047)
 return {g,m}
}
let ext=gear(auto),back=gear(cab);ext.g.position.set(0,1.12,1.46);back.g.position.set(.173,.73,1.94)
let meter=simple('wind',auto,.63,'y',steel,false,true);meter.position.set(-.6,2.47,-.42)
box(auto,steel,-.6,2.065,-.42,.046,.463,.046)
box(auto,rubber,-.6,1.902,-.42,.22,.06,.21)
box(auto,steel,0,1.966,-.42,1.66,.056,.074)
for(let h of [-1,1])box(auto,steel,h*.74,1.89,-.42,.047,.14,.072)
for(let i=0;i<5;i++)box(auto,[1,.52,.16],(i-2)*.36,1.91,-.98,.11,.069,.12,12)
let dark=[.085,.094,.11],seat=[.28,.276,.279],liner=[.42,.409,.396]
box(cab,dark,0,.48,0,2.14,.1,2.88)
box(cab,liner,0,1.998,0,2.16,.12,2.75)
box(cab,dark,0,.936,-.87,2.16,.3,.44)
box(cab,seat,0,1.013,1.16,2.12,.55,.16)
for(let h of [-1,1]){
 box(cab,seat,.55*h,1.06,.288,.62,.82,.175)
 box(cab,seat,.55*h,1.441,.31,.357,.253,.115)
 box(cab,trim,1.045*h,.837,0,.1,.67,2.54)
 for(let z of [-.93,.45,1.18])box(cab,dark,h*1.017,1.54,z,.084,.91,.117).rotation.x=z<0?.32:0
 box(cab,white,h*1.043,1.53,0,.012,.84,2.4,6,.32)
}
box(cab,white,0,1.57,1.164,2.05,.74,.025,6,.27)
for(let x of [-.39,.39])box(cab,dark,x,1.55,1.15,.025,.84,.04)
let steer=group(cab,-.552,1.147,-.534);steer.rotation.x=-.35
mesh(steer,new T.TorusGeometry(.209,.021,9,36),rubber,0,0,0)
box(steer,rubber,0,0,0,.4,.05,.048);box(steer,dark,0,0,0,.144,.137,.076)
let bin=simple('binoc',cab,.247,'x',white,true);bin.position.set(-.071,1.124,-.806)
let phone=simple('phone',cab,.294,'y',white,true)
let slr=group(cab)
box(slr,rubber,0,0,0,.18,.116,.08);box(slr,trim,0,.063,0,.077,.031,.075)
mesh(slr,new T.CylinderGeometry(.054,.05,.132,24),dark,0,0,-.083).rotation.x=PI/2
mesh(slr,new T.CylinderGeometry(.044,.044,.009,24),[.08,.15,.22],0,0,-.151,11).rotation.x=PI/2
let visor=[]
for(let i=0;i<5;i++)visor.push(box(cab,[1,.58,.136],(i-2)*.386,2.105,-.99,.115,.063,.106,12))
let blades=[]
for(let h of [-1,1]){
 let base=group(cab,.49*h-.28,1.091,-1.117);base.rotation.x=.34
 let hinge=group(base),blade=simple('wiper',hinge,.86,'x',rubber,false,true);blade.position.set(.365,.142,0);blade.rotation.z=-.18;blades.push(hinge)
}
function person(key,h,x,y,z){
 let rig=model(key,cab,h),skins=rig.parts
 for(let m of skins)shade(m,key==='mel'?13:8,white,1,m.material.map)
 let B={};rig.traverse(o=>{if(o.isBone)B[o.name.replace(/_0\d*$/,'')]=o})
 let a=key==='bill',j=key==='jo'
 const head=B.Head,pel=B.Hips
 rig.rotation.y=PI;rig.updateMatrixWorld(true);rig.position.add(V(x,y,z).sub(pos(pel)))
 let arms=[],legs=[]
 for(let l of ['L','R']){
 let n=l==='L'?'Left':'Right'
 arms.push((a?['UpperArm'+l,'LowerArm'+l,'Hand'+l]:j?[n+'Arm',n+'ForeArm',n+'Hand']:['upArm_'+l,'LowArm_'+l,'Wrist_'+l]).map(k=>B[k]))
 legs.push((a?['UpperLeg'+l,'LowerLeg'+l,'Foot'+l]:j?[n+'UpLeg',n+'Leg',n+'Foot']:['thigh_'+l,'lowLeg_'+l,'foot_'+l]).map(k=>B[k]))
 }
 let rest=Object.values(B).map(b=>[b,b.quaternion.clone()])
 return {rig,arms,legs,head,skins,rest}
}
let bill=person('bill',1.81,-.551,.89,.007),jo=person('jo',1.713,.55,.974,0),mel=person('mel',1.65,0,.914,.834)
let people=[bill,jo,mel]
function aim(b,c,d){
 let r=b.parent.getWorldQuaternion(Q()),v=pos(c).sub(pos(b)).normalize()
 b.quaternion.premultiply(r.clone().invert().multiply(Q().setFromUnitVectors(v,d.normalize())).multiply(r))
}
function hand(o,i,target){
 let [a,b,c]=o.arms[1-i],r=pos(a),l=pos(b).distanceTo(r),m=pos(c).distanceTo(pos(b)),v=target.clone().sub(r),d=max(.075,min(l+m-.001,v.length()))
 v.normalize();let h=(l*l+d*d-m*m)/(2*d),el=V(i?-.43:.43,-1,.11).projectOnPlane(v).normalize().multiplyScalar(Math.sqrt(max(0,l*l-h*h))).addScaledVector(v,h)
 aim(a,b,el);aim(b,c,target.clone().sub(pos(b)))
}
let face=group(cab),beads=[],eyebrows=[]
function oval(p,c,x,y,z,a,b,d){
 let o=mesh(p,new T.SphereGeometry(1,12,8),c,x,y,z);o.scale.set(a,b,d);return o
}
for(let sign of [-1,1]){
 let e=group(face,.037*sign,.104,-.106);beads.push(e)
 oval(e,[.79,.75,.67],0,0,0,.018,.008,.006)
 oval(e,[.091,.055,.033],0,0,-.005,.008,.008,.004)
 oval(e,white,.002,.003,-.009,.0018,.0018,.001)
 eyebrows.push(oval(face,[.049,.025,.017],.039*sign,.131,-.108,.024,.004,.005))
}
let lips=oval(face,[.18,.054,.053],0,.036,-.104,.024,.005,.008)
let baseQ
function act(t){
 jo.rig.position.x=.55;jo.rig.position.z=-.103;jo.rig.rotation.z=0;
 for(let o of people){
 for(let [b,q] of o.rest)b.quaternion.copy(q)
 for(let [a,b,c] of o.legs){aim(a,b,V(0,-.2,-1));aim(b,c,V(0,-1,-.24))}
 }
 baseQ??=mel.head.getWorldQuaternion(Q()).invert();let fly=S(46.23,48.68,t)-S(49,50.5,t)-S(56.5,58.84,t)+S(59,61.5,t)
 let jolt=S(78.8,79.6,t)-S(80,80.92,t)
 for(let [i,o] of people.entries()){
 let h=o.head,r=h.parent.getWorldQuaternion(Q())
 let look=.095*sin(3.11*t+i)+.11*sin(t*.98+i)+fly*.76+(i===1?1:-1)*(.49*(S(17.8,19.35,t)-S(19.7,20.2,t)+S(60.1,61.2,t)-S(65.5,66.8,t))+.52*(S(25,26.1,t)-S(27.1,28,t)))
 let tilt=.05*sin(4.4*t+i)-.18*sin(1.23*t+i)*(.5+.38*cos(2*t))-.14+.28*jolt
 if(i===0)look-=.27; if(i===2)look*=.54; if(i===1)look+=.13;let q=Q().setFromEuler(new T.Euler(tilt,look,.051*sin(2.1*t+i)+.128*jolt,'YXZ'))
 h.quaternion.premultiply(r.clone().invert().multiply(q).multiply(r))
 }
 face.position.copy(pos(mel.head));face.quaternion.copy(mel.head.getWorldQuaternion(Q())).multiply(baseQ)
 beads.forEach((o,i)=>{o.scale.y=1-.93*Math.pow(max(0,cos(2.86*t)),120);eyebrows[i].rotation.z=(i?1:-1)*.126*sin(t*2)})
 lips.scale.y=.005+.011*(.5+.5*sin(23*t))*max(S(28,30,t)-S(32,33,t),S(41,42,t)-S(45,46,t),S(53,54,t)-S(56,57,t),S(65,65.5,t)-S(66,66.9,t))
 let turn=.124*sin(t*2.62)+.075*sin(t*4.36)+jolt*.93
 steer.rotation.z=turn
 for(let i of [0,1])hand(bill,i,steer.localToWorld(V((i?-1:1)*.163,.14,.043)))
 jo.rig.position.x=.55-.361*jolt;jo.rig.position.z=-.103-.084*jolt;jo.rig.rotation.z=-.19*jolt;
 let pick=S(24.44,25.48,t)-S(27.14,28.38,t)
 slr.position.set(.542,1.168+pick*.356+.014*sin(5*t),-.283+pick*.075)
 slr.rotation.y=.17+.06*sin(t*2)
 hand(jo,0,V(.66,slr.position.y-.022,-.234))
 hand(jo,1,V(.448,slr.position.y-.038,-.291).lerp(V(-.324,1.21,-.441),jolt))
 let call=S(28.08,30.03,t)-S(69.65,71,t),fear=S(43.1,44.04,t)-S(45.37,46.5,t)
 phone.position.copy(mel.head.localToWorld(V())).add(V(-.101,.038,-.049));phone.position.lerp(V(-.159,1.037,.59),1-call);phone.rotation.set(-.21,-1.33,.11)
 hand(mel,1,phone.position.clone().add(V(-.017,-.08,-.04)))
 hand(mel,0,V(.238,.94,.55).lerp(pos(mel.head).add(V(.012,.141,-.166)),fear))
 for(let h of blades)h.rotation.z=-.21+1.59*(.5-.5*cos(t*6.2))
}
let front=box(cab,white,0,1.55,-1.106,2.16,.97,.009,6,.24);front.rotation.x=.34
let roof=box(cab,red,0,2.04,-.55,2.23,.107,1.13,11)
let hood=box(cab,red,0,1.023,-1.84,2.08,.148,1.59,11)
let trees=[]
for(let i=0;i<32;i++)trees.push(mesh(scene,pl,[.48,.55,.53],0,1,0,9,1,tx.bush))
let crew=group(auto,0,0,-.346)
for(let h of [-1,1]){
 box(crew,seat,h*.506,1.22,.25,.45,.58,.15)
 box(crew,dark,h*.506,1.542,.25,.285,.213,.126)
 oval(crew,h<0?[.16,.235,.29]:[.11,.216,.363],.506*h,1.187,.067,.222,.264,.175)
 oval(crew,[.62,.415,.32],.506*h,1.523,-.013,.116,.153,.135)
 oval(crew,h<0?[.128,.085,.047]:[.472,.33,.216],.506*h,1.594,.033,.132,.127,.127)
 oval(crew,trim,.506*h,1.542,.097,.116,.102,.071)
 let arm=oval(crew,[.45,.295,.214],.67*h,1.294,-.17,.056,.058,.204);arm.rotation.x=.18
}
let data={wet:0,wipe:0,rain:0}
function frame(t){
 let shot=shots.findLastIndex(x=>t>=x),u=(t-shots[shot])/(shots[shot+1]-shots[shot])
 let extView=[0,6,11,25,26,28,29,30].includes(shot)
 let pov=[3,9,13,17].includes(shot),chase=shot>=25
 let dist=t*18-7*S(79,83,t)
 outside.visible=extView;inside.visible=!extView
 common.t.value=t;common.dist.value=dist
 let bump=.009*sin(t*23)+.007*sin(39*t)+.004*cos(48*t)
 let skid=S(79.6,81.3,t)-.63*S(81.5,83.9,t)
 auto.rotation.set(.004*cos(19*t),-.39*skid,bump-.058*skid);auto.position.set(-.41*sin(.31*t)+.95*skid,bump,0)
 wheels.forEach(o=>o.rotation.x=-dist/.416)
 for(let g of [back,ext])g.m.rotation.y=t*11
 meter.rotation.y=t*12
 poles.forEach((p,i)=>p.position.z=-308+36*i+dist%36)
 marks.forEach((p,i)=>p.position.z=-177+i*11+dist%11)
 trees.forEach((p,i)=>{
 let z=dist-4-(i%16)*3.6;p.position.set((i<16?1:-1)*(5.43+1.2*sin(i*42)),1.05,z)
 p.visible=z<64&&z>-80;p.scale.set(5,3.5+.6*sin(i),1)
 })
 for(let i=0;i<2;i++){
 let a=clouds[i],x=i?53:-45,z=-(i?282:166)+dist*.57
 if(t>=19.87&&t<25.38){x=i?-60+4*cos(t):-57;z=-67+12*(t-20)+i*15}
 else if(t>=25.38){let side=t<50?-1:1;x=side*(34+i*13+4*sin(t*.51));z=-54+((t-25.38)*7.1)%94+i*16;if(shot===9||shot===11){x=-22;z=-51+u*14+i*8}if(shot===13||shot===17){z=-47+i*15;x=side*(22+12*i)}}
 if(t>=73){x=34-2.9*(t-73)+i*7;z=-26+i*8+(t-73)*7.2}
 a.m.position.set(x,49.5,z);a.m.rotation.z=(i?-.095:.104)+.04*sin(t*.67+i);a.mix.setTime(t*.49)
 for(let l=0;l<15;l++){let f=(l*.17+t*.62)%1,p=mist[i*15+l],size=5+f*10
 p.position.set(x+sin(l*37+t*3)*6*f+49.5*sin(a.m.rotation.z),.25+f*2.3,z+cos(l*37+t*3)*6*f);p.scale.set(size,size*.55,1)}
 }
 let second=t>54,pass=second?S(56.45,59.12,t):S(46.08,48.98,t)
 cow.visible=(t>=46.12&&t<49.37)||(t>=56.47&&t<59.09)
 cow.position.set((second?-1:1)*L(-10,10,pass),3.08+1.22*sin(PI*pass)-pass*1.47,-14+pass*5)
 cow.rotation.set(.54*cos(t*3.2),.38*sin(4*t)+(second?PI:0),-.66+1.58*pass)
 if(inside.visible)act(t)
 front.visible=true;for(let m of [hood,roof,...visor])m.visible=!pov||m===hood
 let cam=(f,at,target,tilt=0)=>{camera.fov=f;camera.position.copy(at);camera.lookAt(target);camera.rotateZ(tilt)}
 let aimHead=(actor,p,f,side=0)=>{let h=pos(actor.head).add(V(0,.063,0));cam(f,p,h.add(V(side,-.02,0)),bump*.48)}
 let p=V(-.41,1.52+bump,-.359),shake=V(.008*sin(17*t),bump,.008*sin(12*t))
 let wide=()=>cam(29.3,V(.02,1.463,-2.24).add(shake),V(0,1.369,0),bump*.41)
 switch(shot){
 case 0:cam(23,V(4.7,4.13+u*4,12+dist*.66),V(-4,.14+u*4,-50+dist*.66),-.015);break
 case 1:case 4:case 10:case 23:
 cam(26,V(.065,1.527,-.862).add(shake),V(.32,1.481,.126),bump);break
 case 2:case 5:case 20:case 22:
 aimHead(bill,V(-.026,1.55,-.779).add(shake),23,.015);break
 case 3:cam(32,p,V(-2.48+.14*sin(t),2.01,-17),bump);break
 case 6:{let a=1.11*S(19.95,22.94,t);cam(37,V(.12,2.23,-.13),V(-20*sin(a),3.68,-20*cos(a)),.042*sin(t*2));break}
 case 7:case 14:case 18:case 27:wide();break
 case 8:cam(23,V(-.37,1.51,-1.62).add(shake),V(-.315,1.437,.27));break
 case 9:cam(39,p,V(-11,4.97,-22+u*5),-.04);break
 case 11:cam(31,V(-1.192,1.048,-.43),V(-5.8,1.42,-13),bump);break
 case 12:case 16:case 21:aimHead(mel,V(.234,1.542,-.42).add(shake),shot===16?17.6:20.4,.015);break
 case 13:case 17:{
 let dir=second?1:-1
 cam(30,p,V(dir*(7.92-14.7*pass),3.74-.98*pass,-12),.036*sin(4*t));break}
 case 15:case 19:aimHead(jo,V(-.091,1.542,-.378).add(shake),25,.068);break
 case 24:cam(28,V(-.053,1.518,-.622).add(shake),V(L(-.359,.474,S(0,.57,u)),1.444,.1),.021*sin(PI*u));break
 case 25:cam(24,V(-1.34,.134,-5.67+u*7),V(-.739,.117,-3.72+u*6.55),.08);break
 case 26:cam(19.4,V(-22,2.08,-14+u*41),V(1.18,1.66,-2.19),.016);break
 case 28:cam(21,V(-1.18,.511,-12+u*7.5),V(0,.87,-.6),-.058);break
 case 29:cam(29,V(-2.23,.244,-3.8+u*6),V(-.56,.282,-2.6+u*5.4),.09);break
 default:cam(23,V(1.35,.21,3.88),V(.42,.21,1.21),-.07)
 }
 if(shot===6){crew.visible=false;ram.visible=false;ext.g.visible=false;wheels.forEach(w=>w.visible=false)}else{crew.visible=true;ram.visible=true;ext.g.visible=true;wheels.forEach(w=>w.visible=true)}
 sky.position.copy(camera.position)
 spray.forEach((m,i)=>{let a=(i*.389+t*1.93)%1,h=i<11?1:-1;m.position.set(h*(.91+a*.62),.08+a*.51,(i%2?-1.57:1.77)+a*2.8);m.scale.set(1.54*a+.24,.8*a+.15,1);m.visible=shot!==6})
 for(let m of [...trees,...mist,...spray,...glow])m.quaternion.copy(camera.quaternion)
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true)
 if(inside.visible)for(let actor of people)for(let o of actor.skins){
 let dst=o.material.uniforms.bones.value,sk=o.skeleton,tmp=new T.Matrix4()
 for(let i=0;i<sk.bones.length;i++)tmp.multiplyMatrices(o.bindMatrixInverse,sk.bones[i].matrixWorld).multiply(sk.boneInverses[i]).multiply(o.bindMatrix).toArray(dst,16*i)
 }
 data.wipe=+pov;data.wet=pov?.93:[7,8,12,14,18,27].includes(shot)?.61:extView?.058:.083
 data.rain=extView?.89:pov?.62:.14
 return data
}
return {frame,items,scene,camera,common}
}
