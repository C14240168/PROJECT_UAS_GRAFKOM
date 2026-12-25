import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { build, names, shots } from './film.js';
import { post } from './shader.js';

//Helper DOM dan path aset
const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const uri = n => window.assets?.[n] || 'assets/' + n;

//Setup utama
async function start() {
    //Setup canvas render
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });

    //Load texture dan model
    const data = async n =>
        window.assets
            ? Uint8Array.from(atob(uri(n).split(',')[1]), c => c.charCodeAt(0)).buffer
            : (await fetch(uri(n))).arrayBuffer();
    let tex = {};
    let models = {};
    let loader = new THREE.TextureLoader();
    let done = 0;
    await Promise.all(
        ['sky', 'road', 'noise', 'drops', 'bush'].map(async k => {
            let m = await loader.loadAsync(
                uri(k + (['sky', 'road'].includes(k) ? '.jpg' : '.png'))
            );
            m.flipY = false;
            m.wrapS = m.wrapT = THREE.RepeatWrapping;
            tex[k] = m;
        })
    );
    await Promise.all(
        names.map(async n => {
            models[n] = await new GLTFLoader().parseAsync(await data(n + '.glb'), '');
            $('load').textContent = 'Memuat model  ' + ++done + ' / ' + names.length;
        })
    );
    window.assets = null;

    //Setup Scene, Camera, dan post-processing
    const { scene, camera, frame } = build(models, tex);
    const screen = new THREE.Scene();
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    let target = new THREE.WebGLRenderTarget(1128, 480);
    function resolution() {
        let w = +$('res').value;
        let h = Math.round(w / 2.35);
        renderer.setSize(w, h, false);
        target.setSize(w, h);
    }
    resolution();
    const uniforms = {
        frameTex: { value: target.texture },
        drops: { value: tex.drops },
        t: { value: 0 },
        rain: { value: 0 },
        wet: { value: 0 },
        wipe: { value: 0 }
    };
    screen.add(
        new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            new THREE.ShaderMaterial({
                uniforms,
                depthTest: false,
                vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position,1.);}',
                fragmentShader: post
            })
        )
    );

    //State pemutaran dan kamera
    let t = 0;
    let run = true;
    let prev = 0;
    let dirty = true;
    let yaw = 0;
    let pitch = 0;
    let zoom = 1;
    let roll = 0;
    let orbit = false;
    function reset() {
        yaw = pitch = roll = 0;
        zoom = 1;
        dirty = true;
        orbit = false;
        $('orbit').textContent = 'Orbit';
    }
    function play(x) {
        if (x && t >= 84) {
            t = 0;
            reset();
        }
        run = x;
        $('go').textContent = x ? 'Jeda' : t >= 84 ? 'Ulang' : 'Putar';
        prev = 0;
    }
    function seek(x) {
        t = THREE.MathUtils.clamp(x, 0, 84);
        dirty = true;
        reset();
    }

    //Kontrol UI, mouse, dan keyboard
    $('go').onclick = () => play(!run);
    $('seek').oninput = e => {
        play(false);
        seek(+e.target.value);
    };
    $('cuts').onchange = e => {
        seek(+e.target.value);
        play(true);
        e.target.blur();
    };
    $('res').onchange = () => {
        resolution();
        dirty = true;
    };
    $('reset').onclick = reset;
    $('orbit').onclick = () => {
        orbit = !orbit;
        $('orbit').textContent = orbit ? 'Orbit aktif' : 'Orbit';
        yaw = pitch = 0;
        dirty = true;
    };
    $('hide').onclick = () => document.body.classList.add('clean');
    canvas.onclick = () => document.body.classList.remove('clean');
    canvas.onpointerdown = e => canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove = e => {
        if (canvas.hasPointerCapture(e.pointerId)) {
            yaw -= e.movementX * 0.004;
            pitch = THREE.MathUtils.clamp(pitch + e.movementY * 0.004, -1.35, 1.35);
            dirty = true;
        }
    };
    canvas.onwheel = e => {
        e.preventDefault();
        zoom = THREE.MathUtils.clamp(zoom + e.deltaY * 0.001, 0.34, 1.84);
        dirty = true;
    };
    onkeydown = e => {
        if (e.code === 'Space') {
            e.preventDefault();
            play(!run);
        }
        if (e.code === 'KeyH') document.body.classList.toggle('clean');
        if (e.code === 'KeyR') reset();
        if (e.code === 'KeyQ' || e.code === 'KeyE') {
            roll += e.code === 'KeyQ' ? -0.035 : 0.035;
            dirty = true;
        }
        if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
            e.preventDefault();
            play(false);
            seek(t + (e.code === 'ArrowLeft' ? -1 : 1) / 24);
        }
    };

    //Loop animasi
    function draw(now) {
        if (run && prev) t += (now - prev) * 0.001 * Number($('speed').value);
        prev = now;
        if (t >= 84 && run) {
            t = 84;
            play(false);
            dirty = true;
        }
        if (run || dirty) {
            let a = Math.min(t, 83.9999);
            let fx = frame(a);
            if (orbit) {
                let center = new THREE.Vector3(0, 1.27, 0);
                let sp = new THREE.Spherical().setFromVector3(camera.position.clone().sub(center));
                sp.theta += yaw;
                sp.phi = THREE.MathUtils.clamp(sp.phi - pitch, 0.06, 1.59);
                camera.position.setFromSpherical(sp).add(center);
                camera.position.y = Math.max(0.12, camera.position.y);
                camera.lookAt(center);
            } else {
                camera.rotateY(yaw);
                camera.rotateX(-pitch);
            }
            camera.rotateZ(roll);
            camera.fov = Math.min(110, camera.fov * zoom);
            camera.updateProjectionMatrix();
            renderer.setRenderTarget(target);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            uniforms.t.value = a;
            for (let k of ['wet', 'wipe', 'rain']) uniforms[k].value = fx[k];
            renderer.render(screen, ortho);
            $('seek').value = t;
            $('clock').textContent =
                '0' +
                Math.floor(t / 60) +
                ':' +
                String(Math.floor(t % 60)).padStart(2, '0') +
                ' / 01:24';
            $('shot').textContent =
                String(shots.findLastIndex(x => x <= a) + 1).padStart(2, '0') + ' / 31';
            if (document.activeElement !== $('cuts'))
                $('cuts').selectedIndex =
                    Array.from($('cuts').options).filter(o => +o.value <= t).length - 1;
            dirty = false;
        }
        requestAnimationFrame(draw);
    }
    $('load').remove();
    requestAnimationFrame(draw);
}

//Jalankan program
start().catch(e => {
    $('load').textContent = 'Gagal memuat. ' + e.message;
    console.error(e);
});
