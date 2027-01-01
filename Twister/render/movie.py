from pathlib import Path
import moderngl as gl,numpy as np,json,time,sys,subprocess
from PIL import Image
base=Path('render/data')
ctx=gl.create_standalone_context(backend='egl')
raw=json.loads((base/'config').read_text());items=raw['objects'];times=raw['times']
def fs(s):
 return '#version 330\nuniform vec3 cameraPosition;out vec4 result;\n'+(base/s).read_text().replace('varying ','in ').replace('texture2D','texture').replace('gl_FragColor','result')
def pr(s):
 vs='#version 330\n'+('#define PERSON 1\n' if s else '')+'uniform mat4 projectionMatrix,viewMatrix,modelMatrix;in vec3 position,normal;in vec2 uv;\n'+(base/'vert').read_text().replace('attribute ','in ').replace('varying ','out ')
 return ctx.program(vertex_shader=vs,fragment_shader=fs('frag'))
programs=[pr(False),pr(True)];textures=[]
post=ctx.program(vertex_shader='#version 330\nout vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,0.,1.);}',fragment_shader=fs('post'))
quad=ctx.vertex_array(post,[])
def tex(f):
 im=Image.open(f).convert('RGBA')
 t=ctx.texture(im.size,4,im.tobytes());t.build_mipmaps();textures.append(t);return t
for i,n in enumerate(['noise.png','sky.jpg','drops.png','road.jpg','bush.png','waternormals.jpg']):tex('assets/'+n).use(i+1)
for i in range(raw['texs']):tex(base/('tex'+str(i)))
for p in programs:
 for k,n in enumerate(['noiseMap','skyTex']):p[n].value=k+1
 p['levels'].value=(1.,1.,1.)
 p['keyDir'].value=(0.734431,0.529919,-0.424024)
 p['storm'].value=0.
 p['shadows'].value=1.
post['drops'].value=3;post['frameTex'].value=0
va={}
for id,k,skin,*_ in items:
 if id in va:continue
 p=programs[int(skin>=0)]
 ix=base/('i'+str(id));vbo=ctx.buffer((base/('g'+str(id))).read_bytes())
 va[id]=ctx.vertex_array(p,[(vbo,'3f 3f 2f 4f 4f 3f 3f 3f 3f','position','normal','uv','skinIndex','skinWeight','blinkShape','browShape','openShape','roundShape')],ctx.buffer(ix.read_bytes()) if ix.exists() else None,skip_errors=True)
poses=np.fromfile(base/'state','f4').reshape(len(times),-1)
ctx.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
video=len(sys.argv)>1
w,h=(1128,480) if video else (470,200)
color=ctx.texture((w,h),4);fb=ctx.framebuffer([color],ctx.depth_renderbuffer((w,h)));dest=ctx.simple_framebuffer((w,h))
def draw(a):
 fb.use();fb.depth_mask=True;fb.clear();ctx.enable(gl.DEPTH_TEST|gl.BLEND)
 for p in programs:
  p['projectionMatrix'].write(a[8:24]);p['viewMatrix'].write(a[24:40]);p['cameraPosition'].value=tuple(a[5:8]);p['t'].value=a[0];p['dist'].value=a[1]
 offset=40+17*len(items)
 for i,(id,k,skin,c,alpha,texid) in enumerate(items):
  q=40+17*i
  if not a[q]:continue
  p=programs[int(skin>=0)];p['modelMatrix'].write(a[q+1:q+17]);p['k'].value=k;p['paint'].value=tuple(c);p['alpha'].value=alpha
  textures[6+texid if texid>=0 else 5 if k==3 else 4 if k==9 else 2 if k==6 else 3].use(0);p['tex'].value=0
  if skin>=0:p['bones'].write(a[offset+skin*960:offset+(skin+1)*960])
  fb.depth_mask=alpha>=1;va[id].render()
 dest.use();ctx.disable(gl.DEPTH_TEST|gl.BLEND);color.use(0)
 for key,i in [('t',0),('wet',2),('wipe',3),('rain',4)]:post[key].value=a[i]
 quad.render(vertices=3)
 return dest.read(components=3)
t=time.time()
if not video:
 for i,a in enumerate(poses):
  im=Image.frombytes('RGB',(w,h),draw(a)).transpose(Image.Transpose.FLIP_TOP_BOTTOM);im.save('/tmp/s%02d.jpg'%i,quality=94)
else:
 pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','24','-i','-','-vf','vflip','-vcodec','libx264','-threads','3','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','../Twister-84.mp4'],stdin=subprocess.PIPE)
 for i,a in enumerate(poses):
  pipe.stdin.write(draw(a))
  if i%120==0:print(i,time.time()-t,flush=True)
 pipe.stdin.close();assert pipe.wait()==0
print(time.time()-t)
