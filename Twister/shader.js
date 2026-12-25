//Vertex shader
export const vert = `
#ifdef PERSON
#ifndef USE_SKINNING
attribute vec4 skinIndex, skinWeight;
#endif
uniform mat4 bones[56];
#endif
varying vec3 W, N, P;
varying vec2 U;
void main() {
    vec4 v = vec4(position, 1.);
    vec3 n = normal;
#ifdef PERSON
    mat4 B = bones[int(skinIndex.x)] * skinWeight.x + bones[int(skinIndex.y)] * skinWeight.y +
             bones[int(skinIndex.z)] * skinWeight.z + bones[int(skinIndex.w)] * skinWeight.w;
    v = B * v;
    n = mat3(B) * n;
#endif
    P = position;
    W = (modelMatrix * v).xyz;
    N = normalize(mat3(modelMatrix) * n);
    U = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
}
`;

//Fragment shader utama
export const frag = `
uniform float t, dist, k, alpha;
uniform vec3 paint;
uniform sampler2D tex, noiseMap, skyTex;
varying vec3 W, N, P;
varying vec2 U;
float noise2(vec2 p) {
    return texture2D(noiseMap, p).r;
}
float sat(float x) {
    return clamp(x, 0., 1.);
}
void main() {
    vec3 E = W - cameraPosition, V = normalize(E), n = normalize(N), c = paint;
    float D = length(E), a = alpha;
    vec3 fog = vec3(.394, .461, .567);
    float flash = pow(max(0., cos(t * 2.15)), 130.) * smoothstep(.52, .99, sin(t * .83));
    if (k == 1.) {
        vec2 p = vec2(.5 + atan(V.z, V.x) * .15915, .5 - asin(clamp(V.y, -1., 1.)) * .318);
        float h = max(.008, V.y + .018);
        vec2 q = V.xz * .064 / (h + .06) + vec2(t * .003, .0);
        float m = noise2(q) * .55 + noise2(q * 2.7) * .32 + noise2(q * 6.) * .13;
        vec3 sky = texture2D(skyTex, p).rgb;
        c = mix(fog, vec3(.16, .204, .31) + sky * .19 + (m - .5) * .49,
                smoothstep(-.015, .096, V.y));
        c += .13 * smoothstep(.55, .94, m);
        if (V.y < .003)
            c = mix(c, vec3(.086, .14, .158), smoothstep(.0, .012, .003 - V.y));
    } else if (k == 2.) {
        vec2 p = W.xz + vec2(0, -dist);
        vec3 gravel = texture2D(tex, p * .19).rgb;
        float r = noise2(p * vec2(.16, .029)), rut = abs(fract(p.x * .54 + .48) - .5);
        float mask = smoothstep(.46, .65, r * .69 + gravel.r * .49 + .195 * step(.32, rut));
        c = mix(gravel * vec3(.5, .55, .6) + vec3(.035, .026, .028),
                fog * (.46 + .43 * pow(1. - abs(V.y), 5.)), mask);
        c *= 1. - .78 * (1. - smoothstep(.55, 1.3, length(W.xz / vec2(1.59, 3.6))));
        c = mix(c, vec3(.062, .116, .061) * (.67 + r), smoothstep(3.52, 4.75, abs(p.x) + .39 * r));
    } else if (k == 3.) {
        vec2 uv = (W.xz - vec2(0, dist)) * .013;
        float r = noise2(uv * vec2(.8, 5.) + t * .073) * .7 + noise2(uv * 3. - t * .11) * .3;
        c = mix(vec3(.075, .157, .213), fog, .42 + .39 * r - abs(V.y) * .56) + .106 * (r - .5);
    } else if (k == 4.) {
        float r = noise2(W.xy * .023 + t * .08) + .4 * noise2(W.yz * .13 - t * .2);
        c = vec3(.21, .255, .34) + r * .218 + .08 * n.y;
        a *= .5 + .37 * r;
    } else if (k == 5.) {
        vec2 q = U - .5;
        float v = length(q);
        if (v > .5)
            discard;
        float d = noise2(U * .25 + W.xy * .023 + vec2(.12, .05) * t);
        a *= 1. - smoothstep(.05, .5, v + .12 * (d - .5));
        c *= .8 + d * .42;
    } else if (k == 6.) {
        c = vec3(.27, .368, .451);
        a *= .54 + .37 * pow(1. - abs(dot(n, V)), 3.);
    } else {
        if (k == 7. || k == 8. || k == 9.) {
            vec4 d = texture2D(tex, U);
            if (d.a < .32)
                discard;
            c *= d.rgb;
        }
        if (k == 13.) {
            c = texture2D(tex, U).rgb;
            if (c.r > c.b * 1.16 && c.r < .49)
                c *= 1.48;
        }
        if (k == 8.) {
            c = mix(c, vec3(dot(c, vec3(.3, .51, .19))), .14);
        }
        if (k == 10.) {
            float q = length(P.yz);
            c = paint * (.84 + .16 * sin(atan(P.y, P.z) * 28.));
        }
        vec3 light = normalize(vec3(.64, .53, -.75));
        float lit = max(dot(n, light), 0.), sp = pow(max(0., dot(reflect(-light, n), -V)), 21.);
        c *= vec3(.56, .605, .69) + .41 * lit + .105 * n.y;
        c += vec3(.67, .82, 1.) *
             (sp * (k == 11. ? .38 : .068) + pow(1. - abs(dot(V, n)), 4.) * .065);
        if (k == 11.)
            c += vec3(.105, .12, .15) * max(n.y, 0.);
        if (k == 12.)
            c = paint;
    }
    if (k != 1.)
        c = mix(c, fog, 1. - exp(-D * .0039));
    gl_FragColor = vec4(c + flash * .125, a);
}
`;

//Shader post-processing (air hujan dan wiper)
export const post = `
uniform sampler2D frameTex, drops;
uniform float t, wet, wipe, rain;
varying vec2 u;
float sat(float a) {
    return clamp(a, 0., 1.);
}
float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float sweep(vec2 p, float angle) {
    float a = atan(p.y, p.x), r = length(p);
    return smoothstep(.19, .26, r) * (1. - smoothstep(.96, 1.02, r)) * smoothstep(.03, .13, a) *
           (1. - smoothstep(1.68, 1.78, a)) * sat(1. - abs(a - angle) * .58);
}
void main() {
    vec2 q = u * vec2(2.35, 1.);
    float angle = .11 + 1.56 * (.5 - .5 * cos(t * 6.2));
    float clear = max(sweep(q - vec2(.17, -.09), angle), sweep(q - vec2(1.24, -.09), angle)) * wipe;
    vec3 drip = texture2D(drops, q * 1.07 + vec2(t * .005, t * .061)).rgb;
    vec3 tiny = texture2D(drops, q * 2.41 + vec2(0., t * .018)).rgb;
    float w = wet * (1. - .965 * clear);
    vec2 shift = ((drip.rg - .5) * .042 + (tiny.rg - .5) * .008) * w;
    vec3 c = texture2D(frameTex, clamp(u + shift, 0., 1.)).rgb;
    c += w * (drip.b * .31 + tiny.b * .145 + (drip.g - .5) * .075);
    vec2 s = vec2(q.x * 340. + q.y * 62., q.y * 13. + t * 22.);
    float f = hash(floor(s));
    c += rain * .15 * step(.934, f) * (1. - abs(fract(s.y) - .5) * 2.) * sat((f - .934) * 14.);
    c *= 1. - .28 * dot(u - .5, u - .5);
    c += .024 * (hash(floor(q * 470.) + fract(t) * 54.) - .5);
    gl_FragColor = vec4(c * vec3(.982, .994, 1.045), 1.);
}
`;
