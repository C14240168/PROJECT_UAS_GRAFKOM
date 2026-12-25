import * as THREE from './lib/three.module.js';
import { vert, frag } from './shader.js';

//Helper matematika
const V = (...v) => new THREE.Vector3(...v);
const Q = () => new THREE.Quaternion();
const { sin, cos, PI, min, max, abs } = Math;
const clamp = x => max(0, min(1, x));
const S = (a, b, t) => {
    let x = clamp((t - a) / (b - a));
    return x * x * (3 - 2 * x);
};
const L = (a, b, t) => a + (b - a) * t;

//Daftar model dan waktu tiap shot
export const names = 'old bill mel jo phone wind dorothy tornado binoc cow wiper pole'.split(' ');
export const shots = [
    0, 5.37, 7.57, 9.46, 15.54, 18.97, 19.87, 25.38, 28.43, 32.84, 35.49, 38.18, 41.22, 46.16,
    49.38, 51.21, 52.96, 56.48, 59.08, 61.24, 62.9, 65.26, 66.55, 68.95, 70.25, 71.66, 73.18, 78.76,
    80.88, 81.9, 82.69, 84
];
export function build(M, tx = {}) {
    //Setup Scene dan Camera
    let scene = new THREE.Scene();
    let camera = new THREE.PerspectiveCamera(40, 2.35, 0.018, 1450);
    let items = [];
    let common = {
        t: { value: 0 },
        dist: { value: 0 },
        skyTex: { value: tx.sky },
        noiseMap: { value: tx.noise }
    };
    const group = (parent = scene, x = 0, y = 0, z = 0) => {
        let g = new THREE.Group();
        parent.add(g);
        g.position.set(x, y, z);
        return g;
    };
    const pos = o => o.getWorldPosition(V());
    let outside = group();
    let inside = group();
    let auto = group(outside);
    let cab = group(inside);
    let sky;
    let white = [1, 1, 1];
    let red = [0.68, 0.074, 0.076];
    let rubber = [0.054, 0.055, 0.063];
    let steel = [0.43, 0.46, 0.49];
    let trim = [0.167, 0.17, 0.18];

    //Helper material, mesh, dan model
    function shade(o, k = 0, c = white, alpha = 1, map = null) {
        if (map) map.colorSpace = THREE.NoColorSpace;
        let u = {
            ...common,
            tex: { value: map || tx.road },
            k: { value: k },
            paint: { value: V(...c) },
            alpha: { value: alpha },
            bones: { value: new Float32Array(56 * 16) }
        };
        o.material = new THREE.ShaderMaterial({
            uniforms: u,
            defines: o.isSkinnedMesh ? { PERSON: 1 } : {},
            vertexShader: vert,
            fragmentShader: frag,
            side: THREE.DoubleSide,
            transparent: alpha < 1,
            depthWrite: alpha >= 1
        });
        o.renderOrder = alpha < 1 ? 10 : 0;
        o.frustumCulled = false;
        items.push(o);
        return o;
    }
    function mesh(parent, geo, c, x, y, z, k = 0, alpha = 1, map = null) {
        let m = shade(new THREE.Mesh(geo), k, c, alpha, map);
        parent.add(m);
        m.position.set(x, y, z);
        return m;
    }
    let unit = new THREE.BoxGeometry();
    let pl = new THREE.PlaneGeometry();
    function box(parent, c, x, y, z, w, h, d, k = 0, a = 1) {
        let m = mesh(parent, unit, c, x, y, z, k, a);
        m.scale.set(w, h, d);
        return m;
    }
    function model(key, parent, size, axis = 'y', clone = false) {
        let g = group(parent);
        let obj = clone ? M[key].scene.clone() : M[key].scene;
        g.add(obj);
        let b = new THREE.Box3().setFromObject(obj);
        let r = size / b.getSize(V())[axis];
        obj.position.sub(b.getCenter(V()));
        g.scale.setScalar(r);
        g.parts = [];
        obj.traverse(o => {
            if (o.isMesh) g.parts.push(o);
        });
        return g;
    }
    function simple(key, parent, size, axis, c, texture = false, clone = false) {
        let g = model(key, parent, size, axis, clone);
        for (let o of g.parts)
            shade(o, texture && o.material.map ? 7 : 0, c, 1, texture ? o.material.map : null);
        return g;
    }

    //Langit, jalan, dan danau
    sky = mesh(scene, new THREE.SphereGeometry(880, 36, 20), white, 0, 0, 0, 1);
    let road = mesh(scene, pl, white, 0, 0, 0, 2, 1, tx.road);
    road.rotation.x = -PI / 2;
    road.scale.set(10.8, 1600, 1);
    let lake = mesh(scene, pl, white, 0, -0.62, 0, 3);
    lake.rotation.x = -PI / 2;
    lake.scale.set(1700, 1700, 1);
    for (let h of [1, -1]) box(scene, [0.092, 0.121, 0.102], 5.33 * h, -0.4, 0, 0.16, 0.8, 1500);

    //Tiang, marka, tornado, dan efek partikel
    let poles = [];
    let marks = [];
    for (let i = 0; i < 12; i++) {
        let p = model('pole', scene, 8.6, 'y', true);
        p.parts[0].visible = false;
        shade(p.parts[1], 0, [0.24, 0.216, 0.19]);
        p.position.set(-4.14, 4.3, 0);
        poles.push(p);
    }
    for (let i = 0; i < 24; i++) marks.push(box(scene, trim, 4.24, 0.33, 0, 0.13, 0.66, 0.12));
    let clouds = [];
    let mist = [];
    let spray = [];
    let glow = [];
    function puff(parent, c, a) {
        return mesh(parent, pl, c, 0, 0, 0, 5, a);
    }
    for (let i = 0; i < 2; i++) {
        let m = model('tornado', scene, 100, 'y', true);
        m.scale.multiply(V(0.188, 1, 0.188));
        for (let o of m.parts) shade(o, 4, white, 0.405);
        let mix = new THREE.AnimationMixer(m.children[0]);
        mix.clipAction(M.tornado.animations[0]).play();
        clouds.push({ m, mix });
        for (let j = 0; j < 15; j++) mist.push(puff(scene, [0.66, 0.71, 0.77], 0.49));
    }

    //Sapi dan mobil
    let cow = simple('cow', scene, 2.72, 'x', white, true);
    let ram = model('old', auto, 6.1, 'z');
    ram.position.y = 1.096;
    let wheels = [];
    let glass = [];
    ram.parts.forEach((o, i) => {
        let name = o.material.name;
        if ([4, 5, 6, 7, 8, 9, 10, 70].includes(i)) {
            o.visible = false;
            return;
        }
        if (o.name.startsWith('wheel')) {
            let b = new THREE.Box3().setFromObject(o);
            let pivot = group(auto, ...b.getCenter(V()));
            pivot.attach(o);
            wheels.push(pivot);
            let p = o.geometry.attributes.position;
            let colors = i % 2 ? rubber : steel;
            shade(o, 0, name === 'wheel.1' ? rubber : steel);
            return;
        }
        if (name === 'glass') {
            shade(o, 6, white, 0.56);
            glass.push(o);
        } else if (name.startsWith('primary')) shade(o, 11, red);
        else if (name.includes('front_light') || name.includes('foglight'))
            shade(o, 12, [1, 0.89, 0.65]);
        else if (name.includes('rear_light')) shade(o, 12, [0.94, 0.085, 0.035]);
        else shade(o, 0, name.includes('bump') || name === 'generic.001' ? steel : trim);
    });
    for (let h of [-1, 1]) {
        let p = puff(auto, [1, 0.84, 0.53], 0.82);
        p.position.set(h * 0.737, 0.94, -2.69);
        p.scale.set(1.16, 0.73, 1);
        glow.push(p);
        for (let i = 0; i < 11; i++) spray.push(puff(auto, [0.51, 0.49, 0.47], 0.46));
    }

    //Peralatan (Dorothy dan anemometer)
    function gear(parent) {
        let g = group(parent);
        let d = model('dorothy', g, 1.16, 'y', true);
        for (let o of d.parts)
            shade(
                o,
                0,
                o.material.color
                    .clone()
                    .convertLinearToSRGB()
                    .toArray()
                    .map(x => 0.065 + 0.85 * x)
            );
        d.position.y = 0.57;
        let m = simple('wind', g, 0.66, 'y', steel, false, true);
        m.position.set(0.24, 1.45, 0);
        for (let i of [-1, 1]) box(g, steel, 0.55 * i, 0.7, 0, 0.035, 1.4, 0.035);
        box(g, [0.83, 0.61, 0.112], 0, 1.12, -0.49, 1.25, 0.064, 0.047);
        return { g, m };
    }
    let ext = gear(auto);
    let back = gear(cab);
    ext.g.position.set(0, 1.12, 1.46);
    back.g.position.set(0.173, 0.73, 1.94);
    let meter = simple('wind', auto, 0.63, 'y', steel, false, true);
    meter.position.set(-0.6, 2.47, -0.42);
    box(auto, steel, -0.6, 2.065, -0.42, 0.046, 0.463, 0.046);
    box(auto, rubber, -0.6, 1.902, -0.42, 0.22, 0.06, 0.21);
    box(auto, steel, 0, 1.966, -0.42, 1.66, 0.056, 0.074);
    for (let h of [-1, 1]) box(auto, steel, h * 0.74, 1.89, -0.42, 0.047, 0.14, 0.072);
    for (let i = 0; i < 5; i++)
        box(auto, [1, 0.52, 0.16], (i - 2) * 0.36, 1.91, -0.98, 0.11, 0.069, 0.12, 12);

    //Interior kabin
    let dark = [0.085, 0.094, 0.11];
    let seat = [0.28, 0.276, 0.279];
    let liner = [0.42, 0.409, 0.396];
    box(cab, dark, 0, 0.48, 0, 2.14, 0.1, 2.88);
    box(cab, liner, 0, 1.998, 0, 2.16, 0.12, 2.75);
    box(cab, dark, 0, 0.936, -0.87, 2.16, 0.3, 0.44);
    box(cab, seat, 0, 1.013, 1.16, 2.12, 0.55, 0.16);
    for (let h of [-1, 1]) {
        box(cab, seat, 0.55 * h, 1.06, 0.288, 0.62, 0.82, 0.175);
        box(cab, seat, 0.55 * h, 1.441, 0.31, 0.357, 0.253, 0.115);
        box(cab, trim, 1.045 * h, 0.837, 0, 0.1, 0.67, 2.54);
        for (let z of [-0.93, 0.45, 1.18])
            box(cab, dark, h * 1.017, 1.54, z, 0.084, 0.91, 0.117).rotation.x = z < 0 ? 0.32 : 0;
        box(cab, white, h * 1.043, 1.53, 0, 0.012, 0.84, 2.4, 6, 0.32);
    }
    box(cab, white, 0, 1.57, 1.164, 2.05, 0.74, 0.025, 6, 0.27);
    for (let x of [-0.39, 0.39]) box(cab, dark, x, 1.55, 1.15, 0.025, 0.84, 0.04);
    let steer = group(cab, -0.552, 1.147, -0.534);
    steer.rotation.x = -0.35;
    mesh(steer, new THREE.TorusGeometry(0.209, 0.021, 9, 36), rubber, 0, 0, 0);
    box(steer, rubber, 0, 0, 0, 0.4, 0.05, 0.048);
    box(steer, dark, 0, 0, 0, 0.144, 0.137, 0.076);
    let bin = simple('binoc', cab, 0.247, 'x', white, true);
    bin.position.set(-0.071, 1.124, -0.806);
    let phone = simple('phone', cab, 0.294, 'y', white, true);
    let slr = group(cab);
    box(slr, rubber, 0, 0, 0, 0.18, 0.116, 0.08);
    box(slr, trim, 0, 0.063, 0, 0.077, 0.031, 0.075);
    mesh(slr, new THREE.CylinderGeometry(0.054, 0.05, 0.132, 24), dark, 0, 0, -0.083).rotation.x =
        PI / 2;
    mesh(
        slr,
        new THREE.CylinderGeometry(0.044, 0.044, 0.009, 24),
        [0.08, 0.15, 0.22],
        0,
        0,
        -0.151,
        11
    ).rotation.x = PI / 2;
    let visor = [];
    for (let i = 0; i < 5; i++)
        visor.push(
            box(cab, [1, 0.58, 0.136], (i - 2) * 0.386, 2.105, -0.99, 0.115, 0.063, 0.106, 12)
        );
    let blades = [];
    for (let h of [-1, 1]) {
        let base = group(cab, 0.49 * h - 0.28, 1.091, -1.117);
        base.rotation.x = 0.34;
        let hinge = group(base);
        let blade = simple('wiper', hinge, 0.86, 'x', rubber, false, true);
        blade.position.set(0.365, 0.142, 0);
        blade.rotation.z = -0.18;
        blades.push(hinge);
    }

    //Karakter dan rig
    function person(key, h, x, y, z) {
        let rig = model(key, cab, h);
        let skins = rig.parts;
        for (let m of skins) shade(m, key === 'mel' ? 13 : 8, white, 1, m.material.map);
        let B = {};
        rig.traverse(o => {
            if (o.isBone) B[o.name.replace(/_0\d*$/, '')] = o;
        });
        let a = key === 'bill';
        let j = key === 'jo';
        const head = B.Head;
        const pel = B.Hips;
        rig.rotation.y = PI;
        rig.updateMatrixWorld(true);
        rig.position.add(V(x, y, z).sub(pos(pel)));
        let arms = [];
        let legs = [];
        for (let l of ['L', 'R']) {
            let n = l === 'L' ? 'Left' : 'Right';
            arms.push(
                (a
                    ? ['UpperArm' + l, 'LowerArm' + l, 'Hand' + l]
                    : j
                      ? [n + 'Arm', n + 'ForeArm', n + 'Hand']
                      : ['upArm_' + l, 'LowArm_' + l, 'Wrist_' + l]
                ).map(k => B[k])
            );
            legs.push(
                (a
                    ? ['UpperLeg' + l, 'LowerLeg' + l, 'Foot' + l]
                    : j
                      ? [n + 'UpLeg', n + 'Leg', n + 'Foot']
                      : ['thigh_' + l, 'lowLeg_' + l, 'foot_' + l]
                ).map(k => B[k])
            );
        }
        let rest = Object.values(B).map(b => [b, b.quaternion.clone()]);
        return { rig, arms, legs, head, skins, rest };
    }
    let bill = person('bill', 1.81, -0.551, 0.89, 0.007);
    let jo = person('jo', 1.713, 0.55, 0.974, 0);
    let mel = person('mel', 1.65, 0, 0.914, 0.834);
    let people = [bill, jo, mel];
    function aim(b, c, d) {
        let r = b.parent.getWorldQuaternion(Q());
        let v = pos(c).sub(pos(b)).normalize();
        b.quaternion.premultiply(
            r.clone().invert().multiply(Q().setFromUnitVectors(v, d.normalize())).multiply(r)
        );
    }
    function hand(o, i, target) {
        let [a, b, c] = o.arms[1 - i];
        let r = pos(a);
        let l = pos(b).distanceTo(r);
        let m = pos(c).distanceTo(pos(b));
        let v = target.clone().sub(r);
        let d = max(0.075, min(l + m - 0.001, v.length()));
        v.normalize();
        let h = (l * l + d * d - m * m) / (2 * d);
        let el = V(i ? -0.43 : 0.43, -1, 0.11)
            .projectOnPlane(v)
            .normalize()
            .multiplyScalar(Math.sqrt(max(0, l * l - h * h)))
            .addScaledVector(v, h);
        aim(a, b, el);
        aim(b, c, target.clone().sub(pos(b)));
    }

    //Wajah Mel
    let face = group(cab);
    let beads = [];
    let eyebrows = [];
    function oval(p, c, x, y, z, a, b, d) {
        let o = mesh(p, new THREE.SphereGeometry(1, 12, 8), c, x, y, z);
        o.scale.set(a, b, d);
        return o;
    }
    for (let sign of [-1, 1]) {
        let e = group(face, 0.037 * sign, 0.104, -0.106);
        beads.push(e);
        oval(e, [0.79, 0.75, 0.67], 0, 0, 0, 0.018, 0.008, 0.006);
        oval(e, [0.091, 0.055, 0.033], 0, 0, -0.005, 0.008, 0.008, 0.004);
        oval(e, white, 0.002, 0.003, -0.009, 0.0018, 0.0018, 0.001);
        eyebrows.push(
            oval(face, [0.049, 0.025, 0.017], 0.039 * sign, 0.131, -0.108, 0.024, 0.004, 0.005)
        );
    }
    let lips = oval(face, [0.18, 0.054, 0.053], 0, 0.036, -0.104, 0.024, 0.005, 0.008);
    let baseQ;

    //Animasi karakter
    function act(t) {
        jo.rig.position.x = 0.55;
        jo.rig.position.z = -0.103;
        jo.rig.rotation.z = 0;
        for (let o of people) {
            for (let [b, q] of o.rest) b.quaternion.copy(q);
            for (let [a, b, c] of o.legs) {
                aim(a, b, V(0, -0.2, -1));
                aim(b, c, V(0, -1, -0.24));
            }
        }
        baseQ ??= mel.head.getWorldQuaternion(Q()).invert();
        let fly = S(46.23, 48.68, t) - S(49, 50.5, t) - S(56.5, 58.84, t) + S(59, 61.5, t);
        let jolt = S(78.8, 79.6, t) - S(80, 80.92, t);
        for (let [i, o] of people.entries()) {
            let h = o.head;
            let r = h.parent.getWorldQuaternion(Q());
            let look =
                0.095 * sin(3.11 * t + i) +
                0.11 * sin(t * 0.98 + i) +
                fly * 0.76 +
                (i === 1 ? 1 : -1) *
                    (0.49 *
                        (S(17.8, 19.35, t) -
                            S(19.7, 20.2, t) +
                            S(60.1, 61.2, t) -
                            S(65.5, 66.8, t)) +
                        0.52 * (S(25, 26.1, t) - S(27.1, 28, t)));
            let tilt =
                0.05 * sin(4.4 * t + i) -
                0.18 * sin(1.23 * t + i) * (0.5 + 0.38 * cos(2 * t)) -
                0.14 +
                0.28 * jolt;
            if (i === 0) look -= 0.27;
            if (i === 2) look *= 0.54;
            if (i === 1) look += 0.13;
            let q = Q().setFromEuler(
                new THREE.Euler(tilt, look, 0.051 * sin(2.1 * t + i) + 0.128 * jolt, 'YXZ')
            );
            h.quaternion.premultiply(r.clone().invert().multiply(q).multiply(r));
        }
        face.position.copy(pos(mel.head));
        face.quaternion.copy(mel.head.getWorldQuaternion(Q())).multiply(baseQ);
        beads.forEach((o, i) => {
            o.scale.y = 1 - 0.93 * Math.pow(max(0, cos(2.86 * t)), 120);
            eyebrows[i].rotation.z = (i ? 1 : -1) * 0.126 * sin(t * 2);
        });
        lips.scale.y =
            0.005 +
            0.011 *
                (0.5 + 0.5 * sin(23 * t)) *
                max(
                    S(28, 30, t) - S(32, 33, t),
                    S(41, 42, t) - S(45, 46, t),
                    S(53, 54, t) - S(56, 57, t),
                    S(65, 65.5, t) - S(66, 66.9, t)
                );
        let turn = 0.124 * sin(t * 2.62) + 0.075 * sin(t * 4.36) + jolt * 0.93;
        steer.rotation.z = turn;
        for (let i of [0, 1])
            hand(bill, i, steer.localToWorld(V((i ? -1 : 1) * 0.163, 0.14, 0.043)));
        jo.rig.position.x = 0.55 - 0.361 * jolt;
        jo.rig.position.z = -0.103 - 0.084 * jolt;
        jo.rig.rotation.z = -0.19 * jolt;
        let pick = S(24.44, 25.48, t) - S(27.14, 28.38, t);
        slr.position.set(0.542, 1.168 + pick * 0.356 + 0.014 * sin(5 * t), -0.283 + pick * 0.075);
        slr.rotation.y = 0.17 + 0.06 * sin(t * 2);
        hand(jo, 0, V(0.66, slr.position.y - 0.022, -0.234));
        hand(jo, 1, V(0.448, slr.position.y - 0.038, -0.291).lerp(V(-0.324, 1.21, -0.441), jolt));
        let call = S(28.08, 30.03, t) - S(69.65, 71, t);
        let fear = S(43.1, 44.04, t) - S(45.37, 46.5, t);
        phone.position.copy(mel.head.localToWorld(V())).add(V(-0.101, 0.038, -0.049));
        phone.position.lerp(V(-0.159, 1.037, 0.59), 1 - call);
        phone.rotation.set(-0.21, -1.33, 0.11);
        hand(mel, 1, phone.position.clone().add(V(-0.017, -0.08, -0.04)));
        hand(mel, 0, V(0.238, 0.94, 0.55).lerp(pos(mel.head).add(V(0.012, 0.141, -0.166)), fear));
        for (let h of blades) h.rotation.z = -0.21 + 1.59 * (0.5 - 0.5 * cos(t * 6.2));
    }

    //Kaca depan, atap, kap, pohon, dan kru
    let front = box(cab, white, 0, 1.55, -1.106, 2.16, 0.97, 0.009, 6, 0.24);
    front.rotation.x = 0.34;
    let roof = box(cab, red, 0, 2.04, -0.55, 2.23, 0.107, 1.13, 11);
    let hood = box(cab, red, 0, 1.023, -1.84, 2.08, 0.148, 1.59, 11);
    let trees = [];
    for (let i = 0; i < 32; i++)
        trees.push(mesh(scene, pl, [0.48, 0.55, 0.53], 0, 1, 0, 9, 1, tx.bush));
    let crew = group(auto, 0, 0, -0.346);
    for (let h of [-1, 1]) {
        box(crew, seat, h * 0.506, 1.22, 0.25, 0.45, 0.58, 0.15);
        box(crew, dark, h * 0.506, 1.542, 0.25, 0.285, 0.213, 0.126);
        oval(
            crew,
            h < 0 ? [0.16, 0.235, 0.29] : [0.11, 0.216, 0.363],
            0.506 * h,
            1.187,
            0.067,
            0.222,
            0.264,
            0.175
        );
        oval(crew, [0.62, 0.415, 0.32], 0.506 * h, 1.523, -0.013, 0.116, 0.153, 0.135);
        oval(
            crew,
            h < 0 ? [0.128, 0.085, 0.047] : [0.472, 0.33, 0.216],
            0.506 * h,
            1.594,
            0.033,
            0.132,
            0.127,
            0.127
        );
        oval(crew, trim, 0.506 * h, 1.542, 0.097, 0.116, 0.102, 0.071);
        let arm = oval(crew, [0.45, 0.295, 0.214], 0.67 * h, 1.294, -0.17, 0.056, 0.058, 0.204);
        arm.rotation.x = 0.18;
    }
    let data = { wet: 0, wipe: 0, rain: 0 };

    //Animasi per frame
    function frame(t) {
        let shot = shots.findLastIndex(x => t >= x);
        let u = (t - shots[shot]) / (shots[shot + 1] - shots[shot]);
        let extView = [0, 6, 11, 25, 26, 28, 29, 30].includes(shot);
        let pov = [3, 9, 13, 17].includes(shot);
        let chase = shot >= 25;
        let dist = t * 18 - 7 * S(79, 83, t);
        outside.visible = extView;
        inside.visible = !extView;
        common.t.value = t;
        common.dist.value = dist;
        let bump = 0.009 * sin(t * 23) + 0.007 * sin(39 * t) + 0.004 * cos(48 * t);
        let skid = S(79.6, 81.3, t) - 0.63 * S(81.5, 83.9, t);
        auto.rotation.set(0.004 * cos(19 * t), -0.39 * skid, bump - 0.058 * skid);
        auto.position.set(-0.41 * sin(0.31 * t) + 0.95 * skid, bump, 0);
        wheels.forEach(o => (o.rotation.x = -dist / 0.416));
        for (let g of [back, ext]) g.m.rotation.y = t * 11;
        meter.rotation.y = t * 12;
        poles.forEach((p, i) => (p.position.z = -308 + 36 * i + (dist % 36)));
        marks.forEach((p, i) => (p.position.z = -177 + i * 11 + (dist % 11)));
        trees.forEach((p, i) => {
            let z = dist - 4 - (i % 16) * 3.6;
            p.position.set((i < 16 ? 1 : -1) * (5.43 + 1.2 * sin(i * 42)), 1.05, z);
            p.visible = z < 64 && z > -80;
            p.scale.set(5, 3.5 + 0.6 * sin(i), 1);
        });
        for (let i = 0; i < 2; i++) {
            let a = clouds[i];
            let x = i ? 53 : -45;
            let z = -(i ? 282 : 166) + dist * 0.57;
            if (t >= 19.87 && t < 25.38) {
                x = i ? -60 + 4 * cos(t) : -57;
                z = -67 + 12 * (t - 20) + i * 15;
            } else if (t >= 25.38) {
                let side = t < 50 ? -1 : 1;
                x = side * (34 + i * 13 + 4 * sin(t * 0.51));
                z = -54 + (((t - 25.38) * 7.1) % 94) + i * 16;
                if (shot === 9 || shot === 11) {
                    x = -22;
                    z = -51 + u * 14 + i * 8;
                }
                if (shot === 13 || shot === 17) {
                    z = -47 + i * 15;
                    x = side * (22 + 12 * i);
                }
            }
            if (t >= 73) {
                x = 34 - 2.9 * (t - 73) + i * 7;
                z = -26 + i * 8 + (t - 73) * 7.2;
            }
            a.m.position.set(x, 49.5, z);
            a.m.rotation.z = (i ? -0.095 : 0.104) + 0.04 * sin(t * 0.67 + i);
            a.mix.setTime(t * 0.49);
            for (let l = 0; l < 15; l++) {
                let f = (l * 0.17 + t * 0.62) % 1;
                let p = mist[i * 15 + l];
                let size = 5 + f * 10;
                p.position.set(
                    x + sin(l * 37 + t * 3) * 6 * f + 49.5 * sin(a.m.rotation.z),
                    0.25 + f * 2.3,
                    z + cos(l * 37 + t * 3) * 6 * f
                );
                p.scale.set(size, size * 0.55, 1);
            }
        }
        let second = t > 54;
        let pass = second ? S(56.45, 59.12, t) : S(46.08, 48.98, t);
        cow.visible = (t >= 46.12 && t < 49.37) || (t >= 56.47 && t < 59.09);
        cow.position.set(
            (second ? -1 : 1) * L(-10, 10, pass),
            3.08 + 1.22 * sin(PI * pass) - pass * 1.47,
            -14 + pass * 5
        );
        cow.rotation.set(
            0.54 * cos(t * 3.2),
            0.38 * sin(4 * t) + (second ? PI : 0),
            -0.66 + 1.58 * pass
        );
        if (inside.visible) act(t);
        front.visible = true;
        for (let m of [hood, roof, ...visor]) m.visible = !pov || m === hood;

        //Setup kamera tiap shot
        let cam = (f, at, target, tilt = 0) => {
            camera.fov = f;
            camera.position.copy(at);
            camera.lookAt(target);
            camera.rotateZ(tilt);
        };
        let aimHead = (actor, p, f, side = 0) => {
            let h = pos(actor.head).add(V(0, 0.063, 0));
            cam(f, p, h.add(V(side, -0.02, 0)), bump * 0.48);
        };
        let p = V(-0.41, 1.52 + bump, -0.359);
        let shake = V(0.008 * sin(17 * t), bump, 0.008 * sin(12 * t));
        let wide = () => cam(29.3, V(0.02, 1.463, -2.24).add(shake), V(0, 1.369, 0), bump * 0.41);
        switch (shot) {
            case 0:
                cam(
                    23,
                    V(4.7, 4.13 + u * 4, 12 + dist * 0.66),
                    V(-4, 0.14 + u * 4, -50 + dist * 0.66),
                    -0.015
                );
                break;
            case 1:
            case 4:
            case 10:
            case 23:
                cam(26, V(0.065, 1.527, -0.862).add(shake), V(0.32, 1.481, 0.126), bump);
                break;
            case 2:
            case 5:
            case 20:
            case 22:
                aimHead(bill, V(-0.026, 1.55, -0.779).add(shake), 23, 0.015);
                break;
            case 3:
                cam(32, p, V(-2.48 + 0.14 * sin(t), 2.01, -17), bump);
                break;
            case 6: {
                let a = 1.11 * S(19.95, 22.94, t);
                cam(
                    37,
                    V(0.12, 2.23, -0.13),
                    V(-20 * sin(a), 3.68, -20 * cos(a)),
                    0.042 * sin(t * 2)
                );
                break;
            }
            case 7:
            case 14:
            case 18:
            case 27:
                wide();
                break;
            case 8:
                cam(23, V(-0.37, 1.51, -1.62).add(shake), V(-0.315, 1.437, 0.27));
                break;
            case 9:
                cam(39, p, V(-11, 4.97, -22 + u * 5), -0.04);
                break;
            case 11:
                cam(31, V(-1.192, 1.048, -0.43), V(-5.8, 1.42, -13), bump);
                break;
            case 12:
            case 16:
            case 21:
                aimHead(mel, V(0.234, 1.542, -0.42).add(shake), shot === 16 ? 17.6 : 20.4, 0.015);
                break;
            case 13:
            case 17: {
                let dir = second ? 1 : -1;
                cam(
                    30,
                    p,
                    V(dir * (7.92 - 14.7 * pass), 3.74 - 0.98 * pass, -12),
                    0.036 * sin(4 * t)
                );
                break;
            }
            case 15:
            case 19:
                aimHead(jo, V(-0.091, 1.542, -0.378).add(shake), 25, 0.068);
                break;
            case 24:
                cam(
                    28,
                    V(-0.053, 1.518, -0.622).add(shake),
                    V(L(-0.359, 0.474, S(0, 0.57, u)), 1.444, 0.1),
                    0.021 * sin(PI * u)
                );
                break;
            case 25:
                cam(24, V(-1.34, 0.134, -5.67 + u * 7), V(-0.739, 0.117, -3.72 + u * 6.55), 0.08);
                break;
            case 26:
                cam(19.4, V(-22, 2.08, -14 + u * 41), V(1.18, 1.66, -2.19), 0.016);
                break;
            case 28:
                cam(21, V(-1.18, 0.511, -12 + u * 7.5), V(0, 0.87, -0.6), -0.058);
                break;
            case 29:
                cam(29, V(-2.23, 0.244, -3.8 + u * 6), V(-0.56, 0.282, -2.6 + u * 5.4), 0.09);
                break;
            default:
                cam(23, V(1.35, 0.21, 3.88), V(0.42, 0.21, 1.21), -0.07);
        }
        if (shot === 6) {
            crew.visible = false;
            ram.visible = false;
            ext.g.visible = false;
            wheels.forEach(w => (w.visible = false));
        } else {
            crew.visible = true;
            ram.visible = true;
            ext.g.visible = true;
            wheels.forEach(w => (w.visible = true));
        }
        sky.position.copy(camera.position);
        spray.forEach((m, i) => {
            let a = (i * 0.389 + t * 1.93) % 1;
            let h = i < 11 ? 1 : -1;
            m.position.set(
                h * (0.91 + a * 0.62),
                0.08 + a * 0.51,
                (i % 2 ? -1.57 : 1.77) + a * 2.8
            );
            m.scale.set(1.54 * a + 0.24, 0.8 * a + 0.15, 1);
            m.visible = shot !== 6;
        });
        for (let m of [...trees, ...mist, ...spray, ...glow]) m.quaternion.copy(camera.quaternion);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        scene.updateMatrixWorld(true);
        if (inside.visible)
            for (let actor of people)
                for (let o of actor.skins) {
                    let dst = o.material.uniforms.bones.value;
                    let sk = o.skeleton;
                    let tmp = new THREE.Matrix4();
                    for (let i = 0; i < sk.bones.length; i++)
                        tmp.multiplyMatrices(o.bindMatrixInverse, sk.bones[i].matrixWorld)
                            .multiply(sk.boneInverses[i])
                            .multiply(o.bindMatrix)
                            .toArray(dst, 16 * i);
                }
        data.wipe = +pov;
        data.wet = pov
            ? 0.93
            : [7, 8, 12, 14, 18, 27].includes(shot)
              ? 0.61
              : extView
                ? 0.058
                : 0.083;
        data.rain = extView ? 0.89 : pov ? 0.62 : 0.14;
        return data;
    }
    return { frame, items, scene, camera, common };
}
