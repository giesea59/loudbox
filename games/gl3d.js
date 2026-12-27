'use strict';
/* A moving 3D world for the racing games: sun shadows, reflections from a picture of the sky, wet mirrors, fog, soft particles, bloom and
   motion blur, on the canvas that parlor.js made. World axes are Blender's: x right, y away, z up; metres. Needs parlor.js.
   const W = Parlor.world(G, { tier }); const kit = await W.load('race-cars.bin'); W.env = W.tex('sky.jpg', { env: true });
   every picture: W.clear(); W.add(mesh, mat, matrix, { tint }); W.field(f); W.puff({...}); W.render([{ eye, at, fov }], { speed, dt }).
   Materials are plain objects: { map, normal, orm, light, color, rough, metal, coat, emis, emisMap, cut, blend, decal, two, mirror, code, vcode, u }.
   soft (with cut): the edge of the cut-out picture is smoothed; q.only: 'shadow' in W.add's q: it's not seen, only its shadow. W.sh: nine colors, the light from all round
   (as soft waves over the sphere) in place of the sky picture's blur; s.sun in surf: how much of the sun gets here on top of the shadows (baked ones, far away); s.spark: light thrown back by the sun alone (glitter), gone in the shade.
   glow (with blend): it only adds light to what's behind it.
   W.post.edge: 1: what stays sharp keeps its smooth outline when the world behind it is blurred.
   code: GLSL for "void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C)", vcode: "void bend(inout vec3 p, inout vec3 n, vec4 c)", u: their own uniforms;
   fixed: uniforms that never change (tables of colors), sent once and not for every thing.
   Parlor.world(G, { plain: true }) is the same world for a phone that can't do much: everything is drawn once, straight onto the glass; no shadows, mirror, bleeding light or blur, and no lamps but what the
   materials work out by themselves. plain: a material's own cheaper "void surf(…)" for it, which puts all of its light in s.emis; vplain: the same for vcode. W.post.low: how strong the dark rim is at the bottom (1: like everywhere).
   await W.plan([[mesh, mat, many?, q], …]) makes all the programs those things need (and what W.add has put in the picture), side by side, which is several times quicker than one after the other when they're first seen. */
(() => { const { V, mul, view: look, lens } = Parlor, { sub, dot, norm, cross } = V, HERE = (document.currentScript && document.currentScript.src || 'games/gl3d.js').replace(/[^/]*$/, '');
const inv = m => { const o = new Float32Array(16), a = m, b = []; const s = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]; for (const [i, j] of s) b.push(a[i] * a[4 + j] - a[j] * a[4 + i]); for (const [i, j] of s) b.push(a[8 + i] * a[12 + j] - a[8 + j] * a[12 + i]);
  const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6] || 1e-9);
  o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d;
  o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d;
  o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d;
  o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; };
const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/* ---------- the shaders ---------- */
const VS = `
layout(location=0) in vec3 a; layout(location=1) in vec3 n; layout(location=2) in vec2 u; layout(location=3) in vec2 u1; layout(location=4) in vec4 c; layout(location=5) in vec4 j; layout(location=6) in vec4 w; layout(location=7) in vec4 m0; layout(location=8) in vec4 m1; layout(location=9) in vec4 m2; layout(location=10) in vec4 mt;
uniform mat4 VP, M; uniform vec3 q0, q1; uniform float time; out vec3 P, N, O; out vec2 U, U1; out vec4 C, TI;
#ifdef SKIN
uniform mat4 B[SKIN];
#endif
VCODE
void main(){ vec3 p = a*q1 + q0, r = n; TI = vec4(1.);
#ifdef SKIN
  mat4 k = B[int(j.x)]*w.x + B[int(j.y)]*w.y + B[int(j.z)]*w.z + B[int(j.w)]*w.w; p = (k*vec4(p, 1.)).xyz; r = mat3(k)*r;
#endif
  O = p;
#ifdef INST
  p = vec3(dot(m0, vec4(p, 1.)), dot(m1, vec4(p, 1.)), dot(m2, vec4(p, 1.))); r = vec3(dot(m0.xyz, r), dot(m1.xyz, r), dot(m2.xyz, r)); TI = mt;
#else
  p = (M*vec4(p, 1.)).xyz; r = mat3(M)*r;
#endif
#ifdef BEND
  bend(p, r, c);
#endif
  P = p; N = r; U = u; U1 = u1; C = c; gl_Position = VP*vec4(p, 1.); }`;
const LIB = `precision highp float; precision highp sampler2DShadow; const float PI = 3.14159265;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*n2(p); p = p*2.03 + 17.1; a *= .5; } return s; }
uniform sampler2D envT; uniform float envG, envR; uniform vec3 envC;
vec3 sky(vec3 d, float lod){ float a = envR; d.xy = mat2(cos(a), sin(a), -sin(a), cos(a))*d.xy; vec3 e = textureLod(envT, vec2(atan(d.x, d.y)/(2.*PI) + .5, acos(clamp(d.z, -1., 1.))/PI), lod).rgb; float l = max(e.r, max(e.g, e.b)); return e*envC*(1. + envG*smoothstep(.72, 1., l)*l*l); }
`;
const FS = `${LIB}
in vec3 P, N, O; in vec2 U, U1; in vec4 C, TI; layout(location=0) out vec4 o; struct Surf { vec3 base, n, emis, spark; float rough, metal, ao, coat, alpha, mirror, sss, sun; };
uniform vec3 eye, sunD, sunC, tint, emis, fogC, amb; uniform vec4 fogP; uniform float time, rough, metal, coat, mirror, lgain, kick, two; uniform vec4 pl; uniform vec2 px; uniform mat4 SM[2]; uniform vec4 shP; uniform vec4 LP[NL], LD[NL]; uniform vec3 LC[NL]; uniform float LN[NL]; uniform int nl;
uniform sampler2D map, nrm, orm, lmap, emap, refl, tall1, tall2; uniform sampler2DShadow shT; uniform float envL; uniform vec3 plane;
float occl(){ return 1.; }
vec3 bump(vec3 n, vec3 t, vec2 uv){ vec3 a = dFdx(P), b = dFdy(P); vec2 c = dFdx(uv), d = dFdy(uv); vec3 x = cross(b, n), y = cross(n, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return normalize(T*m*t.x + B*m*t.y + n*t.z); }
uniform vec3 SH[9]; uniform float shOn; vec3 round9(vec3 n){ return max(SH[0] + SH[1]*n.y + SH[2]*n.z + SH[3]*n.x + SH[4]*(n.x*n.y) + SH[5]*(n.y*n.z) + SH[6]*(3.*n.z*n.z - 1.) + SH[7]*(n.x*n.z) + SH[8]*(n.x*n.x - n.y*n.y), vec3(0.)); }
SCODE
float shade(vec3 p, vec3 n){
#ifdef NOSH
  return 1.;
#else
  float d = length(p - eye); int i = d < shP.x ? 0 : 1; if (d > shP.y) return 1.; vec4 q = SM[i]*vec4(p + n*(i == 0 ? shP.z : shP.z*3.), 1.); vec3 s = q.xyz*.5 + .5; s.x = (clamp(s.x, .004, .996) + float(i))*.5; if (s.z > 1.) return 1.; float r = 0., e = shP.w; s.z -= i == 0 ? .0006 : .0012;
  r += texture(shT, s); r += texture(shT, s + vec3(e*.5, e*.6, 0.)); r += texture(shT, s + vec3(-e*.5, e*.6, 0.)); r += texture(shT, s + vec3(e*.45, -e*.7, 0.)); r += texture(shT, s + vec3(-e*.45, -e*.7, 0.)); return mix(r*.2, 1., smoothstep(shP.y*.85, shP.y, d));
#endif
}
float D(float nh, float a){ float k = nh*nh*(a - 1.) + 1.; return a/(PI*k*k + 1e-5); }
vec3 lit(Surf s, vec3 v, vec3 l, vec3 c, vec3 f0){ float nl = dot(s.n, l); float w = max(nl, 0.); vec3 h = normalize(l + v); float nh = max(dot(s.n, h), 0.), lh = max(dot(l, h), 0.), nv = max(dot(s.n, v), .02), a = max(s.rough*s.rough, .0025), a2 = a*a, k = a*.5 + .0; float G = .25/((nv*(1. - k) + k)*(w*(1. - k) + k) + 1e-4); vec3 F = f0 + (1. - f0)*pow(1. - lh, 5.);
  vec3 r = (s.base*(1. - s.metal)*(1. - F)/PI*(w + s.sss*max(0., .5 + .5*nl)*.5) + F*min(D(nh, a2)*G, 60.)*w)*c*PI; if (s.coat > 0.){ float fc = .04 + .96*pow(1. - lh, 5.); r = r*(1. - fc*s.coat) + vec3(min(D(nh, .0009), 220.)*.25/(lh*lh + .06)*fc*s.coat*w)*c; } return r; }
void main(){ if (dot(P, pl.xyz) < pl.w) discard;
  Surf s; s.base = tint*TI.rgb; s.n = normalize(N); vec3 v = eye - P; float dist = length(v); v /= dist; if (two > 0. && dot(s.n, v) < 0.) s.n = -s.n; s.emis = emis; s.rough = rough; s.metal = metal; s.ao = 1.; s.coat = coat; s.alpha = TI.a; s.mirror = mirror; s.sss = 0.; s.sun = 1.; s.spark = vec3(0.);
#ifdef VCOL
  s.base *= C.rgb; s.ao *= C.a;
#endif
#ifdef MAP
  vec4 t = texture(map, U); s.base *= t.rgb; s.alpha *= t.a;
#endif
#ifdef CUT
  s.alpha = clamp((s.alpha - .5)/max(fwidth(s.alpha), .0001) + .5, 0., 1.); if (s.alpha < .02) discard;
#endif
#ifdef NRM
  { vec3 t = texture(nrm, U).xyz*2. - 1.; s.n = bump(s.n, t, U); }
#endif
#ifdef ORM
  { vec3 t = texture(orm, U).rgb; s.ao *= t.r; s.rough *= t.g; s.metal *= t.b; }
#endif
#ifdef EMAP
  s.emis *= texture(emap, U).rgb;
#endif
#ifdef SURF
  surf(s, P, O, U, C);
#endif
  s.rough = clamp(s.rough, .03, 1.); vec3 f0 = mix(vec3(.04), s.base, s.metal), col; float nv = max(dot(s.n, v), .001);
#ifdef LMAP
  { vec3 g = texture(lmap, U1).rgb; g *= g*lgain; col = s.base*(1. - s.metal)*g; }
#else
  col = s.base*(1. - s.metal)*((shOn > 0. ? round9(s.n) : sky(s.n, envL - 1.)) + amb)*s.ao;
#endif
  float sh = s.sun > 0. ? shade(P, normalize(N))*s.sun : 0.; col += lit(s, v, sunD, sunC*sh, f0) + s.spark*sunC*sh; for (int i = 0; i < NL; i++){ if (i >= nl) break; vec3 d = LP[i].xyz - P; float r = length(d); d /= r; float f = clamp(1. - pow(r/LP[i].w, 4.), 0., 1.); f = f*f/(r*r + .6); if (LD[i].w > -1.) f *= smoothstep(LD[i].w, mix(LD[i].w, 1., .45), dot(-d, LD[i].xyz)); if (LN[i] > 0.) f *= smoothstep(LN[i], LN[i]*1.5, r*dot(-d, LD[i].xyz)); if (f > .0004) col += lit(s, v, d, LC[i]*f, f0); }
  vec3 r = reflect(-v, s.n); r.z = abs(r.z)*.999 + .001*r.z; vec4 kk = s.rough*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a004 = min(kk.x*kk.x, exp2(-9.28*nv))*kk.x + kk.y; vec2 ab = vec2(-1.04, 1.04)*a004 + kk.zw; vec3 e = sky(r, sqrt(s.rough)*envL*.8);
#ifdef MIRROR
  if (s.mirror > 0.){ vec2 q = gl_FragCoord.xy*px + (s.n.xy - normalize(N).xy)*vec2(.12, .32); vec3 m = texture(refl, clamp(q, .002, .998)).rgb; e = mix(e, m, s.mirror); }
#endif
  col += e*(f0*ab.x + ab.y)*mix(s.ao, 1., .3); if (s.coat > 0.){ float f = (.04 + .96*pow(1. - nv, 5.))*s.coat; col = mix(col, sky(r, .6), f*s.ao); }
  col += s.emis;
#ifndef NOFOG
  { float hz = exp(-max(0., P.z - fogP.z)*fogP.w), f = 1. - exp(-pow(max(0., dist - fogP.y)*fogP.x, 1.35)*mix(1., hz, .85)); vec3 fc = fogC*mix(vec3(1.), sky(vec3(-v.xy, max(-v.z, .02)), envL - 2.), .6); fc += sunC*pow(max(dot(-v, sunD), 0.), 12.)*.08; col = mix(col, fc, clamp(f, 0., 1.)); }
#endif
#ifdef GLOW
  o = vec4(ENC(min(col, 48.)), 0.);
#elif defined(BLEND)
  o = vec4(ENC(min(col, 48.))*s.alpha, s.alpha);
#elif defined(SOFT)
  o = vec4(ENC(min(col, 48.)), s.alpha);
#else
  o = vec4(ENC(min(col, 48.)), 1.);
#endif
}`;
const DEPTH_FS = `precision mediump float; in vec2 U; in vec4 TI; uniform sampler2D map; uniform float cutm; out vec4 o; void main(){ if (cutm > 0. && texture(map, U).a < .5) discard; o = vec4(1.); }`;
const FULL_VS = `out vec2 U; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); U = p*.5 + .5; gl_Position = vec4(p, FAR, 1.); }`;
const SKY_FS = `${LIB} in vec2 U; out vec4 o; uniform mat4 IV; uniform vec3 eye, sunD, sunC; uniform float disc; SCODE
void main(){ vec4 q = IV*vec4(U*2. - 1., 1., 1.); vec3 d = normalize(q.xyz/q.w - eye); vec3 c = sky(d, 0.); float s = max(dot(d, sunD), 0.); c += sunC*disc*(smoothstep(.99985, .99996, s)*18. + pow(s, 900.)*.9 + pow(s, 60.)*.05);
#ifdef SURF
  heaven(c, d);
#endif
  o = vec4(ENC(min(c, 48.)), 1.); }`;
/* particles: a sheet of pictures (cells x cells), facing the camera or stretched along their way, fading where they meet something solid */
const PUFF_VS = `layout(location=0) in vec4 p; layout(location=1) in vec4 q; layout(location=2) in vec4 k; layout(location=3) in vec3 d; uniform mat4 VP; uniform vec3 R, Up, eye; uniform float cells; out vec2 U, L; out vec4 K; out float A; flat out float add; flat out vec2 rt;
#ifdef PLAIN
uniform vec4 ground; out float high;
#endif
void main(){ vec2 e = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; float s = sin(q.x), c = cos(q.x); vec3 w; if (dot(d, d) > 0.){ vec3 t = normalize(d), x = normalize(cross(t, eye - p.xyz)); w = p.xyz + x*e.x*p.w + d*e.y; rt = vec2(1., 0.); } else { rt = vec2(c, s); w = p.xyz + (R*(e.x*c - e.y*s) + Up*(e.x*s + e.y*c))*p.w; } L = e; float i = floor(q.y); U = (vec2(mod(i, cells), floor(i/cells)) + vec2(e.x, -e.y)*.49 + .5)/cells; K = k; A = q.z; add = q.w; gl_Position = VP*vec4(w, 1.);
#ifdef PLAIN
  high = dot(ground.xyz, w) - ground.w;
#endif
}`;
const PUFF_FS = `precision highp float; in vec2 U, L; in vec4 K; in float A; flat in float add; flat in vec2 rt; out vec4 o; uniform float lit; uniform vec3 pS, pA, pD; uniform sampler2D map, dep; uniform vec2 px, nf; float lin(float z){ return 2.*nf.x*nf.y/(nf.y + nf.x - (z*2. - 1.)*(nf.y - nf.x)); }
#ifdef PLAIN
in float high;
#endif
void main(){ float z = lin(gl_FragCoord.z);
#ifdef PLAIN
  float f = clamp(high/max(A, .01), 0., 1.)*clamp((z - nf.x)*1.2, 0., 1.);
#else
  float b = lin(texture(dep, gl_FragCoord.xy*px).r), f = clamp((b - z)/max(A, .01), 0., 1.)*clamp((z - nf.x)*1.2, 0., 1.);
#endif
  if (f <= 0.) discard; vec4 t = texture(map, U); float a = t.a*K.a*f;
  if (lit > 0.){ vec2 q = t.xy*2. - 1.; vec3 n = vec3(q.x*rt.x - q.y*rt.y, q.x*rt.y + q.y*rt.x, sqrt(max(0., 1. - dot(q, q)))); float back = max(-pD.z, 0.); vec3 c = pA*(.72 + .28*n.y)*(1. - .35*t.b) + pS*add*(.16 + .62*max(dot(n, pD)*.8 + .2, 0.) + back*back*1.5*exp(-t.b*2.6)); o = vec4(ENC(K.rgb*c)*a, a); return; }
  o = vec4(ENC(K.rgb*t.rgb)*a, a*(1. - add)); }`;
const DOWN_FS = `precision highp float; in vec2 U; out vec4 o; uniform sampler2D t; uniform vec2 h; uniform float th; void main(){ vec3 c = texture(t, U).rgb*4. + texture(t, U + h).rgb + texture(t, U - h).rgb + texture(t, U + vec2(h.x, -h.y)).rgb + texture(t, U - vec2(h.x, -h.y)).rgb; c /= 8.; c = DEC(c); if (th > 0.){ float l = max(c.r, max(c.g, c.b)); c *= smoothstep(th, th*2.2, l); } o = vec4(ENC(c), 1.); }`;
/* the soft mirror drawn out upwards and down, a quarter as high each time and as sharp as before from side to side: a wet road looks into these */
const TALL_FS = `precision highp float; in vec2 U; out vec4 o; uniform sampler2D t; uniform float h; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -4; i < 4; i++){ float y = float(i)*2. + 1., k = exp(-y*y*.036); c += texture(t, U + vec2(0., y*h)).rgb*k; w += k; } o = vec4(c/w, 1.); }`;
const UP_FS = `precision highp float; in vec2 U; out vec4 o; uniform sampler2D t; uniform vec2 h; uniform float k; void main(){ vec3 c = texture(t, U + vec2(-h.x*2., 0.)).rgb + texture(t, U + vec2(h.x*2., 0.)).rgb + texture(t, U + vec2(0., h.y*2.)).rgb + texture(t, U - vec2(0., h.y*2.)).rgb + 2.*(texture(t, U + h).rgb + texture(t, U - h).rgb + texture(t, U + vec2(h.x, -h.y)).rgb + texture(t, U - vec2(h.x, -h.y)).rgb); o = vec4(c/12.*k, 1.); }`;
const LAST_FS = `precision highp float; in vec2 U; out vec4 o; uniform sampler2D t, bl, dep, mask; uniform mat4 RP; uniform float blur, bloom, expo, sat, con, vig, vlow, seed, grain, ab, edge, taps; uniform vec3 lift, gain; uniform vec2 px;
vec3 tone(vec3 x){ x *= expo; const mat3 A = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = A*x; x = (x*(x + .0245786) - .000090537)/(x*(.983729*x + .4329510) + .238081); return clamp(B*x, 0., 1.); }
void main(){ vec3 c; if (blur > 0.){ float z = texture(dep, U).r, m = texture(mask, U).r; if (edge > 0.){ vec2 e = px*edge; m = 24.*max(m, max(max(texture(mask, U + e).r, texture(mask, U - e).r), max(texture(mask, U + vec2(e.x, -e.y)).r, texture(mask, U + vec2(-e.x, e.y)).r))); } vec4 q = RP*vec4(vec3(U, z)*2. - 1., 1.); vec2 v = (U - (q.xy/q.w*.5 + .5))*blur; v *= min(1., .045/max(length(v), 1e-5)); float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23)) + seed)*43758.5) - .5; if (taps > 7.) j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + seed) - .5; vec3 s = DEC(texture(t, U).rgb); float w = 1.; int many = int(taps); if (m < .5 && dot(v, v) > 2e-7) for (int i = 0; i < many; i++){ vec2 p = U + v*((float(i) + j)/(taps - 1.) - .5); float k = texture(mask, p).r < .5 ? 1. : .0; s += DEC(texture(t, p).rgb)*k; w += k; } c = s/w; } else c = DEC(texture(t, U).rgb);
  if (ab > 0.){ vec2 d = (U - .5)*ab*dot(U - .5, U - .5); c.r = mix(c.r, DEC(texture(t, U + d).rgb).r, .8); c.b = mix(c.b, DEC(texture(t, U - d).rgb).b, .8); }
  c += DEC(texture(bl, U).rgb)*bloom; vec2 e = U - .5; c *= 1. - vig*mix(1., vlow, smoothstep(0., -.4, e.y))*smoothstep(.12, .75, dot(e, e)*2.); c = tone(c); c = c + lift*(1. - c)*(1. - c); c *= gain; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat); c = mix(vec3(.5), c, con); c = pow(clamp(c, 0., 1.), vec3(1./2.2)); o = vec4(c + (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233)))*43758.5453) - .5)*(grain + 1./255.), 1.); }`;
/* the simple world: the last step's colors, worked out in every thing's own shader */
const TONE = `precision highp float; uniform float expo, sat, con, vig, vlow; uniform vec3 lift, gain; uniform vec4 pane;
vec3 last_(vec3 x){ vec2 e = (gl_FragCoord.xy - pane.xy)*pane.zw - .5; x *= expo*(1. - vig*mix(1., vlow, smoothstep(0., -.4, e.y))*smoothstep(.12, .75, dot(e, e)*2.)); const mat3 A = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = A*x; x = (x*(x + .0245786) - .000090537)/(x*(.983729*x + .4329510) + .238081); x = clamp(B*x, 0., 1.);
  x = (x + lift*(1. - x)*(1. - x))*gain; x = mix(vec3(dot(x, vec3(.2126, .7152, .0722))), x, sat); x = pow(clamp(mix(vec3(.5), x, con), 0., 1.), vec3(1./2.2)); return x + (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)/255.; }
#define ENC(x) last_(x)
#define DEC(x) (x)
`;
const PLAIN_FS = `${LIB}
in vec3 P, N, O; in vec2 U, U1; in vec4 C, TI; layout(location=0) out vec4 o; struct Surf { vec3 base, n, emis, spark; float rough, metal, ao, coat, alpha, mirror, sss, sun; };
uniform vec3 eye, sunD, sunC, tint, emis, fogC, amb; uniform vec4 fogP; uniform float time, rough, metal, coat, mirror, lgain, kick, two, envL; uniform sampler2D map, lmap, emap;
vec3 bump(vec3 n, vec3 t, vec2 uv){ vec3 a = dFdx(P), b = dFdy(P); vec2 c = dFdx(uv), d = dFdy(uv); vec3 x = cross(b, n), y = cross(n, a), T = x*c.x + y*d.x, B = x*c.y + y*d.y; float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); return normalize(T*m*t.x + B*m*t.y + n*t.z); }
uniform vec3 SH[9]; uniform float shOn; vec3 round9(vec3 n){ return max(SH[0] + SH[1]*n.y + SH[2]*n.z + SH[3]*n.x + SH[4]*(n.x*n.y) + SH[5]*(n.y*n.z) + SH[6]*(3.*n.z*n.z - 1.) + SH[7]*(n.x*n.z) + SH[8]*(n.x*n.x - n.y*n.y), vec3(0.)); }
float shade(vec3 p, vec3 n){ return 1.; }
float occl(){ return 1.; }
SCODE
void main(){ Surf s; s.base = tint*TI.rgb; s.n = normalize(N); vec3 v = eye - P; float dist = length(v); v /= dist; if (two > 0. && dot(s.n, v) < 0.) s.n = -s.n; s.emis = emis; s.rough = rough; s.metal = metal; s.ao = 1.; s.coat = coat; s.alpha = TI.a; s.mirror = mirror; s.sss = 0.; s.sun = 1.; s.spark = vec3(0.);
#ifdef VCOL
  s.base *= C.rgb; s.ao *= C.a;
#endif
#ifdef MAP
  vec4 t = texture(map, U); s.base *= t.rgb; s.alpha *= t.a;
#endif
#ifdef CUT
  s.alpha = clamp((s.alpha - .5)/max(fwidth(s.alpha), .0001) + .5, 0., 1.); if (s.alpha < .02) discard;
#endif
#ifdef EMAP
  s.emis *= texture(emap, U).rgb;
#endif
#ifdef SURF
  surf(s, P, O, U, C);
#endif
  vec3 col = s.emis;
#ifndef OWN
#ifdef LMAP
  { vec3 g = texture(lmap, U1).rgb; g *= g*lgain; col += s.base*(1. - s.metal)*g; }
#else
  col += s.base*(1. - s.metal)*((shOn > 0. ? round9(s.n) : sky(s.n, envL - 1.)) + amb)*s.ao;
#endif
  col += s.base*(1. - s.metal)*sunC*max(dot(s.n, sunD), 0.)*s.sun + s.spark*sunC;
#endif
#ifndef NOFOG
  { float hz = exp(-max(0., P.z - fogP.z)*fogP.w), f = 1. - exp(-pow(max(0., dist - fogP.y)*fogP.x, 1.35)*mix(1., hz, .85)); col = mix(col, fogC, clamp(f, 0., 1.)); }
#endif
#ifdef GLOW
  o = vec4(max(ENC(min(col, 48.)) - ENC(vec3(0.)), 0.), 0.);
#elif defined(BLEND)
  o = vec4(ENC(min(col, 48.))*s.alpha, s.alpha);
#elif defined(SOFT)
  o = vec4(ENC(min(col, 48.)), s.alpha);
#else
  o = vec4(ENC(min(col, 48.)), 1.);
#endif
}`;
const FLAT_FS = `precision highp float; out vec4 o; void main(){ o = vec4(1.); }`;

Parlor.world = (G, opt = {}) => {
  const gl = G.gl, fl = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), an = gl.getExtension('EXT_texture_filter_anisotropic'), phone = matchMedia('(pointer: coarse)').matches, TIER = opt.tier == null ? phone ? 1 : 2 : opt.tier;   // 0 weak, 1 phone, 2 computer
  const SIMPLE = !!opt.plain, HDR = !!fl && opt.hdr !== false, ENC = SIMPLE ? TONE : HDR ? '#define ENC(x) (x)\n#define DEC(x) (x)\n' : '#define ENC(x) sqrt((x)/8.)\n#define DEC(x) ((x)*(x)*8.)\n', CF = HDR ? gl.R11F_G11F_B10F : gl.RGB8, NL = TIER > 1 ? 8 : 4;
  const W = { tier: TIER, plain: SIMPLE, time: 0, kick: 0, scale: 1, env: null, envGain: 3, envTurn: 0, envTint: [1, 1, 1], envMips: 8, amb: [0, 0, 0], sun: { dir: norm([.4, .5, .6]), color: [3, 2.8, 2.5], disc: 1 }, fog: { color: [1, 1, 1], density: .0015, near: 20, z: 0, fall: .02 }, lights: [], shadow: { on: !SIMPLE, near: 26, far: 110, size: [1024, 1536, 2048][TIER] }, post: { bloom: .06, from: 1.1, exposure: 1, sat: 1.04, con: 1.03, vig: .22, blur: TIER ? .55 : 0, grain: .012, ab: 0, lift: [0, 0, 0], gain: [1, 1, 1] }, heaven: '', stats: { draws: 0, tris: 0 } }; W.level = SIMPLE ? 0 : TIER;   // the level that's drawn right now: W.tier says what the game asked for, W.level is 3 while the top level is on
  /* ---------- the card's own clock: how long it works on a picture, asked without waiting for the answer. W.ms: a picture, in ms (null until it's known); with W.prof = true each step by itself in W.steps ---------- */
  const TQ = SIMPLE ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = [], idle = [], took = []; let ask_ = null, sum_ = 0; W.ms = null; W.meter = true; W.prof = false; W.steps = {};
  const mark = name => { if (!TQ) return; if (ask_) { gl.endQuery(TQ.TIME_ELAPSED_EXT); asked.push(ask_); ask_ = null; } if (name && W.meter && asked.length < 90 && !gl.isContextLost()) { ask_ = [name, idle.pop() || gl.createQuery(), W.nr]; gl.beginQuery(TQ.TIME_ELAPSED_EXT, ask_[1]); } }, step = name => { if (W.prof) mark(name); }; W.nr = 0;
  const heard = () => { while (asked.length && gl.getQueryParameter(asked[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [name, x, nr] = asked.shift(), bad = gl.getParameter(TQ.GPU_DISJOINT_EXT), t = gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6; idle.push(x); if (bad || t > 400) continue; if (nr !== heard.nr) { if (sum_ > 0) { took.push(sum_); if (took.length > 24) took.shift(); W.last = sum_; W.ms = [...took].sort((a, b) => a - b)[took.length >> 1]; } sum_ = 0; heard.nr = nr; } sum_ += t; const s = W.steps[name] || (W.steps[name] = []); if (W.prof) { s.push(t); if (s.length > 200) s.shift(); } } };
  /* ---------- programs, made when they're first needed ---------- */
  /* begin asks the card for one and doesn't wait; finish does, and looks up its uniforms */
  const par = gl.getExtension('KHR_parallel_shader_compile'), begin = (vs, fs, tag) => { const p = gl.createProgram(), x = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, '#version 300 es\n' + s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); return { p, x, tag, u: null }; };
  const finish = P => { if (P.u) return P; const p = P.p; for (const x of P.x) if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('gl3d ' + P.tag + ': ' + gl.getShaderInfoLog(x)); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.warn('gl3d ' + P.tag + ': ' + gl.getProgramInfoLog(p));
    const u = P.u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { at: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; } P.x = null; return P; }, build = (vs, fs, tag) => finish(begin(vs, fs, tag));
  const put = (P, k, v) => { const u = P.u[k]; if (!u || v == null) return; const T = u.t; if (T === gl.FLOAT) u.n > 1 ? gl.uniform1fv(u.at, v) : gl.uniform1f(u.at, v); else if (T === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v); else if (T === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v); else if (T === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v); else if (T === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.at, false, v); else if (T === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.at, false, v); else gl.uniform1i(u.at, v); };
  let unit = 0; const pic = (P, k, t, kind = gl.TEXTURE_2D) => { const u = P.u[k]; if (!u) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, t); gl.uniform1i(u.at, unit++); };
  const cache = new Map(), full = fs => begin('#define FAR 1.\n' + FULL_VS, ENC + fs, 'full'); let skyP = null, skyK = null; const fin = {}, F = (k, src) => finish(fin[k] || (fin[k] = full(src))), puffP = () => fin.puff || (fin.puff = SIMPLE ? begin('#define PLAIN\n' + PUFF_VS, '#define PLAIN\n' + ENC + PUFF_FS, 'puff') : begin(PUFF_VS, ENC + PUFF_FS, 'puff')), skyOf = () => { const k = W.heaven || ''; if (!skyP || skyK !== k) { skyK = k; skyP = begin('#define FAR .999999\n' + FULL_VS, ENC + (k ? '#define SURF\n' : '') + SKY_FS.replace('SCODE', () => k), 'sky'); } return skyP; }, codeOf = m => SIMPLE && m.plain || m.code;
  /* asked for every single thing in every picture, so the answer is kept with the material, by what it depends on (the long way below puts the whole program text together) */
  const kin = new WeakMap(), kinOf = m => { let q = kin.get(m); if (!q || q.c !== codeOf(m) || q.v !== m.vcode) kin.set(m, q = { c: codeOf(m), v: m.vcode, by: new Map() }); return q; }, vertOf = m => SIMPLE && m.vplain || m.vcode || '', traits = (m, inst, skin, pass) => (m.map ? 1 : 0) + (m.normal ? 2 : 0) + (m.orm ? 4 : 0) + (m.light ? 8 : 0) + (m.emisMap ? 16 : 0) + (m.vcol ? 32 : 0) + (m.cut ? 64 : 0) + (m.soft ? 128 : 0) + (m.blend ? 256 : 0) + (m.decal ? 512 : 0) + (m.mirror != null ? 1024 : 0) + (m.noShadow ? 2048 : 0) + (W.shadow.on ? 4096 : 0) + (m.noFog ? 8192 : 0) + (inst ? 16384 : 0) + (pass === 'd' ? 32768 : pass === 'r' ? 65536 : 0) + (m.glow ? 131072 : 0) + (skin || 0) * 262144;
  let finN = 0; const brewing = new Set(), progOf = (m, inst, skin, pass) => { const by = kinOf(m).by, t = traits(m, inst, skin, pass); let p = by.get(t); if (!p) by.set(t, p = progFor(m, inst, skin, pass, true)); if (!p.u) { if (par && !gl.isContextLost() && (finN > 0 || !gl.getProgramParameter(p.p, par.COMPLETION_STATUS_KHR))) { brewing.add(p); return null; } finN++; brewing.delete(p); finish(p); } return p; };   /* and one that is built has its uniforms looked up, which takes some ms: one a picture */
  /** A thing whose program the card is still building is left out of the picture: the page never stands still for it. settle() waits (without blocking) until all that were asked for are there: draw once behind the loading sign, settle, and nothing pops in later. */
  W.idle = G.idle; W.settle = async () => { for (let i = 0; i < 1500 && par && !gl.isContextLost() && [...brewing].some(p => !p.u && !gl.getProgramParameter(p.p, par.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 8)); for (const p of [...brewing]) { brewing.delete(p); if (!p.u && !gl.isContextLost()) { finish(p); await new Promise(r => setTimeout(r)); } } };   /* looking up a program's uniforms takes some ms each: one at a time, with a breath between */
  const progFor = (m, inst, skin, pass, later) => {   // pass: '' the picture, 'd' only depth (shadows, the mask), 'r' the mirror's cheaper picture
    const code = codeOf(m), d = SIMPLE ? [m.map && 'MAP', m.light && 'LMAP', m.emisMap && 'EMAP', m.vcol && 'VCOL', m.cut && 'CUT', m.cut && m.soft && !m.blend && 'SOFT', (m.blend || m.decal) && 'BLEND', m.glow && 'GLOW', m.noFog && 'NOFOG', code && 'SURF', m.plain && 'OWN'].filter(Boolean).join(' ') : pass === 'd' ? '' : [m.map && 'MAP', pass !== 'r' && m.normal && 'NRM', m.orm && 'ORM', m.light && 'LMAP', m.emisMap && 'EMAP', m.vcol && 'VCOL', m.cut && 'CUT', m.cut && m.soft && !m.blend && 'SOFT', (m.blend || m.decal) && 'BLEND', m.glow && 'GLOW', pass !== 'r' && m.mirror != null && 'MIRROR', (pass === 'r' || m.noShadow || !W.shadow.on) && 'NOSH', m.noFog && 'NOFOG', code && 'SURF'].filter(Boolean).join(' '), k = [pass, d, inst ? 'I' : '', skin || '', code || '', vertOf(m)].join('|'); let p = cache.get(k); if (p) return later ? p : finish(p);
    const head = d.split(' ').filter(Boolean).map(x => `#define ${x}\n`).join('') + (inst ? '#define INST\n' : '') + (skin ? `#define SKIN ${skin}\n` : '') + (vertOf(m) ? '#define BEND\n' : '') + (pass === 'r' ? '#define LOW\n' : '') + `#define NL ${pass === 'r' ? 1 : NL}\n`, pre = 'precision highp float;\n';
    p = begin(head + pre + VS.replace('VCODE', () => vertOf(m)), pass === 'd' ? DEPTH_FS : head + ENC + (SIMPLE ? PLAIN_FS : FS).replace('SCODE', () => code || ''), m.name || 'mat'); cache.set(k, p); return later ? p : finish(p); };
  W.plan = async (also = []) => { wish = also; const best = want < 0 ? false : await Promise.race([want === 0 ? start3() : new Promise(ok => { const t = () => want === 1 || want === 2 ? setTimeout(t, 10) : ok(want > 0); t(); }), new Promise(ok => setTimeout(ok, 6000, false))]); const L = [], ask = (...a) => { const p = progFor(...a, true); if (!p.u) L.push(p); }, wet = TIER > 0 && !SIMPLE && items.some(e => e.mat && e.mat.mirror); for (const e of items) { const q = e.q, inst = !!(e.f || e.inst); for (const [me, ma] of e.f ? e.f.lods.flatMap(l => Array.isArray(l[0]) ? l.slice(0, -1) : [l]) : [[e.mesh, e.mat]]) { const thin = ma.blend || ma.decal; if (!q.only) ask(ma, inst, me.skin, ''); if (SIMPLE) continue; if (q.still || W.shadow.on && q.cast !== false && !thin && q.only !== 'mirror') ask(ma, inst, me.skin, 'd'); if (wet && q.mirror !== false && ma.mirror == null && !thin && q.only !== 'shadow') ask(ma, inst, me.skin, 'r'); } } for (const [me, ma, inst, q = NOQ] of also) { const thin = ma.blend || ma.decal; ask(ma, inst, me.skin, ''); if (SIMPLE) continue; if (W.shadow.on && q.cast !== false && !thin) ask(ma, inst, me.skin, 'd'); if (ma.mirror == null && q.mirror !== false && !thin && TIER > 0) ask(ma, inst, me.skin, 'r'); }
    L.push(skyOf(), puffP()); if (!SIMPLE) for (const [k, s] of [['down', DOWN_FS], ['up', UP_FS], ['last', LAST_FS], ...opt.softMirror ? [['tall', TALL_FS]] : []]) L.push(fin[k] || (fin[k] = full(s))); if (best && want === 3 && top) { brew = top.plan(seen3()); L.push(...brew); } while (par && !gl.isContextLost() && L.some(p => !p.u && !gl.getProgramParameter(p.p, par.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 4)); if (!gl.isContextLost()) for (const p of L) if (!p.u) { finish(p); await new Promise(r => setTimeout(r)); } if (best && want === 3 && brew.length && !gl.isContextLost()) lift(); };
  /* ---------- pictures ---------- */
  const white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  /** a picture from games/ or a canvas. half: half as wide and high, for a phone; raw: numbers, not colors (normal maps, roughness); env: the sky, all round (2:1); clamp: doesn't repeat */
  W.tex = (src, q = {}) => { const h = { t: white, ready: false, w: 1, h: 1 }, set = im => { if (gl.isContextLost()) return; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !im.turned && !q.env && !q.noFlip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, q.raw ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, q.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, q.clamp || q.env ? gl.CLAMP_TO_EDGE : gl.REPEAT); if (an && !q.env) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, q.aniso || [2, 4, 8][TIER]); h.t = t; h.w = im.width; h.h = im.height; h.ready = true; if (q.env) W.envMips = Math.log2(im.width); };
    /* unpacked beside the page, from the file's bytes: a big picture handed over as an <img> is unpacked while the page waits, up to .4 s */
    const far = async () => { const o = { premultiplyAlpha: 'none', colorSpaceConversion: q.raw ? 'none' : 'default', ...q.env || q.noFlip ? {} : { imageOrientation: 'flipY' } }, bl = await (await fetch(src)).blob(); let b = await createImageBitmap(bl, o); if (q.half) { const s = await createImageBitmap(b, { ...o, imageOrientation: 'none', resizeWidth: Math.max(1, b.width >> 1), resizeHeight: Math.max(1, b.height >> 1), resizeQuality: 'medium' }); b.close(); b = s; } b.turned = true; return b; };
    h.done = typeof src === 'string' ? far().then(async b => { await G.idle(); set(b); b.close(); return h; }, () => new Promise(ok => { const im = new Image(); im.onload = () => { set(im); ok(h); }; im.onerror = () => { console.warn('gl3d: no ' + src); ok(h); }; im.src = src; })) : (set(src), Promise.resolve(h)); return h; };
  /* ---------- meshes ---------- */
  const LOCS = [['a', 3], ['n', 3], ['u', 2], ['u1', 2], ['c', 4], ['j', 4], ['w', 4]];
  /** from plain lists: a places, n normals, u and u1 picture places, c colors (rgb, a: how much sky it sees), i corners. m.set({ a, … }) changes one that moves (dyn: true) */
  W.mesh = (d, dyn) => { const vao = gl.createVertexArray(), m = { vao, n: d.i.length, type: gl.UNSIGNED_INT, q0: [0, 0, 0], q1: [1, 1, 1], buf: {}, skin: d.j ? d.bones || 32 : 0 }; gl.bindVertexArray(vao); LOCS.forEach(([k, s], l) => { if (!d[k]) { gl.vertexAttrib4f(l, 1, 1, 1, 1); return; } m.buf[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf[k]); gl.bufferData(gl.ARRAY_BUFFER, d[k] instanceof Float32Array ? d[k] : new Float32Array(d[k]), dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 0, 0); }); m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.i instanceof Uint32Array ? d.i : new Uint32Array(d.i), dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.bindVertexArray(null);
    m.set = e => { for (const [k] of LOCS) if (e[k]) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf[k]); if (e.at != null) gl.bufferSubData(gl.ARRAY_BUFFER, e.at * 4 * (k === 'c' || k === 'j' || k === 'w' ? 4 : k[0] === 'u' ? 2 : 3), e[k]); else gl.bufferData(gl.ARRAY_BUFFER, e[k], gl.DYNAMIC_DRAW); } if (e.i) { gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e.i, gl.DYNAMIC_DRAW); } if (e.count != null) m.n = e.count; if (e.a && e.box !== false && !dyn) bound(m, e.a); }; bound(m, d.a); if (dyn) m.r = Infinity; return m; };
  const bound = (m, a) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i++) { const k = i % 3; if (a[i] < lo[k]) lo[k] = a[i]; if (a[i] > hi[k]) hi[k] = a[i]; } m.mid = lo.map((v, k) => (v + hi[k]) / 2); m.r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 || 1; m.lo = lo; m.hi = hi; };
  /** a file written by glexport.py: { mesh: { name: mesh }, place: { name: [matrices] }, bones, clips, data } */
  W.load = async url => { const b = await Parlor.raw(await fetch(url)), dv = new DataView(b), len = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, len))), base = 8 + len + (4 - len % 4) % 4, out = { mesh: {}, place: h.place || {}, bones: h.bones || null, clips: h.clips || {}, data: h.data || {}, raw: { h, b, base } }; if (dv.getUint32(0, true) !== 0x3144334C) throw new Error('not a gl3d file');
    for (const e of h.mesh) { const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), S = e.stride; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, base + e.v, e.vn * S), gl.STATIC_DRAW); const at = (l, n, t, nz, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nz, S, o); }; at(0, 3, gl.SHORT, true, 0); at(1, 3, gl.BYTE, true, 8); let o = 12; if (e.uv) { at(2, 2, gl.HALF_FLOAT, false, o); o += 4; } if (e.uv1) { at(3, 2, gl.UNSIGNED_SHORT, true, o); o += 4; } if (e.col) { at(4, 4, gl.UNSIGNED_BYTE, true, o); o += 4; } if (e.skin) { at(5, 4, gl.UNSIGNED_BYTE, false, o); at(6, 4, gl.UNSIGNED_BYTE, true, o + 4); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, base + e.i, e.in * (e.i32 ? 4 : 2)), gl.STATIC_DRAW); gl.bindVertexArray(null); const mid = e.lo.map((v, k) => (v + e.hi[k]) / 2), half = e.lo.map((v, k) => Math.max(1e-6, (e.hi[k] - v) / 2)); out.mesh[e.name] = { vao, n: e.in, type: e.i32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, q0: mid, q1: half, mid, r: Math.hypot(...half), lo: e.lo, hi: e.hi, skin: e.skin ? h.bones.names.length : 0, mat: e.mat, name: e.name }; } return out; };
  /** where the bones are: turns = { bone: [x, y, z, w] } on top of the rest pose, in the bone's own axes; move = { bone: [x, y, z] }. Gives what { bones } of W.add wants; at: where each bone is */
  W.pose = (B, turns, move) => { const n = B.names.length, at = [], out = new Float32Array(n * 16); for (let i = 0; i < n; i++) { let m = Float32Array.from(B.local[i]); const q = turns[B.names[i]], v = move && move[B.names[i]]; if (v) m = mul(m, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1])); if (q) m = mul(m, Parlor.pose([0, 0, 0], q)); at[i] = B.parent[i] < 0 ? m : mul(at[B.parent[i]], m); out.set(mul(at[i], B.inv[i]), i * 16); } out.at = at; return out; };
  /* ---------- what's in the picture ---------- */
  let items = [], puffs = 0; const PMAX = [500, 900, 2400][TIER], PB = new Float32Array(PMAX * 15), PS = new Float32Array(PMAX * 15), PI_ = Array.from({ length: PMAX }, (_, i) => i), PD = new Float32Array(PMAX);
  W.clear = () => { items.length = 0; puffs = 0; };
  /** one thing. q: { tint, emis, bones (from W.pose), cast: false (no shadow), still: true (stays sharp in the motion blur), mirror: false (not in the wet road), u: { its own uniforms } } */
  W.add = (mesh, mat, M, q) => { if (mesh) items.push({ mesh, mat, M: M || ONE, q: q || NOQ }); }; const NOQ = {};
  /** 16 numbers for one of many: a matrix and a tint (the fourth is see-through) */
  W.one = (M, t, out, o = 0) => { out = out || new Float32Array(16); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[o + r * 4 + c] = M[c * 4 + r]; out[o + 12] = t ? t[0] : 1; out[o + 13] = t ? t[1] : 1; out[o + 14] = t ? t[2] : 1; out[o + 15] = t && t.length > 3 ? t[3] : 1; return out; };
  /** many that never move (trees, lamps, fences): { lods: [[mesh, mat, up to this far], …], a level with several parts: [[mesh, mat], [mesh, mat], up to this far]; at: Float32Array of W.one, cell: 40, cast, mirror } → W.addField(f) every picture */
  W.field = f => { const n = f.at.length / 16, cell = f.cell || 40, by = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(f.at[i * 16 + 3] / cell) + ',' + Math.floor(f.at[i * 16 + 7] / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(i); } const d = new Float32Array(f.at.length), l0 = f.lods[0], m0 = Array.isArray(l0[0]) ? l0[0][0] : l0[0]; let o = 0; f.cells = [];
    for (const l of by.values()) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let big = 0; const s = o; for (const i of l) { d.set(f.at.subarray(i * 16, i * 16 + 16), o * 16); for (let k = 0; k < 3; k++) { const v = f.at[i * 16 + 3 + k * 4]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } big = Math.max(big, Math.hypot(f.at[i * 16], f.at[i * 16 + 4], f.at[i * 16 + 8]), Math.hypot(f.at[i * 16 + 2], f.at[i * 16 + 6], f.at[i * 16 + 10])); o++; } f.cells.push({ s, n: l.length, mid: lo.map((v, k) => (v + hi[k]) / 2), r: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + (m0.r + Math.hypot(...m0.mid)) * big }); }
    f.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, f.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return f; };
  W.addField = f => items.push({ f, q: f });
  /** the same many once more with another shape or another skin (the glass of the houses whose walls were just drawn): key names the list W.many was given in this picture */
  W.again = (mesh, mat, n, q = NOQ, key = 'x') => { if (n && streams[key]) items.push({ mesh, mat, M: ONE, q, inst: streams[key], n }); };
  /** many that move: data as in W.one, n of them; key: a name, so the buffer is used again */
  const streams = {}; W.many = (mesh, mat, data, n, q = NOQ, key = 'x') => { if (!n) return; const b = streams[key] || (streams[key] = gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 16), gl.DYNAMIC_DRAW); items.push({ mesh, mat, M: ONE, q, inst: b, n }); };
  /** a puff of something: at p, size s, turned a, cell of W.sheet, soft (metres over which it fades into what's behind), add 0…1 (light, not smoke), color [r, g, b, a], way (stretched along it) */
  W.puff = (p, s, a, cell, soft, add, c, way) => { if (puffs >= PMAX) return; const o = puffs++ * 15; PB[o] = p[0]; PB[o + 1] = p[1]; PB[o + 2] = p[2]; PB[o + 3] = s; PB[o + 4] = a; PB[o + 5] = cell; PB[o + 6] = soft; PB[o + 7] = add; PB[o + 8] = c[0]; PB[o + 9] = c[1]; PB[o + 10] = c[2]; PB[o + 11] = c[3]; PB[o + 12] = way ? way[0] : 0; PB[o + 13] = way ? way[1] : 0; PB[o + 14] = way ? way[2] : 0; };
  W.sheet = { tex: null, cells: 4 };   // lit: true, amb: [r, g, b]: the picture holds which way each bit faces (r, g) and how thick it is (b); the sun and the sky light it, and `add` says how much sun gets there
  const pv = gl.createVertexArray(), pbuf = gl.createBuffer(); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, PB.byteLength, gl.DYNAMIC_DRAW); [[4, 0], [4, 16], [4, 32], [3, 48]].forEach(([n, o], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 60, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null); const none = gl.createVertexArray();
  /* ---------- the sheets it's drawn on ---------- */
  let T = null; const FLAT = !!opt.flat, NOSH = FLAT || !!opt.noShadow;   /* flat: the picture is one sheet that was drawn elsewhere (most rooms): no edges to smooth, no shadows, no mirrors, so no memory for them (at 1600 x 900: 70 MB less) */
  const sheet = (w, h, f, lin = true, steps = 1) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, steps, f, w, h); const m = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, steps > 1 ? gl.LINEAR_MIPMAP_LINEAR : m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const rb = (w, h, f, s) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (s) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); return r; }, fbo = (c, d, ct = true, dt = false) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) ct ? gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0) : gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); if (d) dt ? gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0) : gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return f; };
  const drop = t => { if (!t) return; for (const k in t) { const v = t[k]; for (const x of Array.isArray(v) ? v.flatMap(e => [e.t, e.f]) : [v]) { if (x instanceof WebGLTexture) gl.deleteTexture(x); else if (x instanceof WebGLFramebuffer) gl.deleteFramebuffer(x); else if (x instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(x); } } };
  const targets = (w, h) => { if (T && T.w === w && T.h === h && !T.top) return; drop(T); const s = FLAT ? 0 : Math.min(TIER ? 4 : 2, gl.getParameter(gl.MAX_SAMPLES)), D = gl.DEPTH_COMPONENT24; T = { w, h, s }; T.mc = rb(w, h, CF, s); T.md = rb(w, h, D, s); T.mf = fbo(T.mc, T.md, false); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) console.warn('gl3d: the picture sheet is refused'); T.c = sheet(w, h, CF); T.d = sheet(w, h, D, false); T.rf = fbo(T.c, T.d, true, true); T.cf = fbo(T.c, null);
    T.bl = []; let bw = w, bh = h; for (let i = 0; i < (TIER > 1 ? 6 : 5); i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); const t = sheet(bw, bh, CF); T.bl.push({ t, f: fbo(t), w: bw, h: bh }); } const mw = FLAT ? 2 : w >> 1, mh = FLAT ? 2 : h >> 1; T.kw = mw; T.kh = mh; T.k = sheet(mw, mh, gl.R8); T.kd = rb(mw, mh, D); T.kf = fbo(T.k, T.kd); const q = FLAT ? .01 : [.3, .36, .5][TIER]; T.vw = Math.max(64, Math.round(w * q)); T.vh = Math.max(64, Math.round(h * q)); T.v = sheet(T.vw, T.vh, CF, true, opt.softMirror ? 6 : 1); T.vd = rb(T.vw, T.vh, D); T.vf = fbo(T.v, T.vd); T.tall = opt.softMirror ? [2, 4].map(k => { const h_ = Math.max(8, T.vh >> k), t = sheet(T.vw, h_, CF); return { t, f: fbo(t), w: T.vw, h: h_ }; }) : []; gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const SZ = SIMPLE || NOSH ? 1 : W.shadow.size, shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shT); gl.texStorage2D(gl.TEXTURE_2D, 1, TIER ? gl.DEPTH_COMPONENT24 : gl.DEPTH_COMPONENT16, SZ * 2, SZ); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const shF = fbo(null, shT, true, true); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  /* ---------- drawing ---------- */
  const planes = m => { const p = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const q = [m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]], l = Math.hypot(q[0], q[1], q[2]) || 1; p.push(q.map(v => v / l)); } return p; }, inside = (pl, c, r) => { for (const p of pl) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; };
  const midOf = (e, o) => { const m = e.M, c = e.mesh.mid; o[0] = m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]; o[1] = m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]; o[2] = m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14]; return o; }, big = m => Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
  let passN = 0; const NOPL = [0, 0, 0, -1], tmp = [0, 0, 0];
  function call(mesh, mat, M, q, inst, first, n, R) {   // R: { VP, eye, pass, pl, SM, near lights, px }
    const P = progOf(mat, !!inst, mesh.skin, R.pass); if (!P) return; if (R.prog !== P) { gl.useProgram(P.p); R.prog = P; R.mat = null; }
    if (P.pass !== R.n) { P.pass = R.n; put(P, 'VP', R.VP); put(P, 'time', W.time); put(P, 'eye', R.eye); if (SIMPLE) last(P, R.pane); if (R.pass !== 'd') { put(P, 'sunD', W.sun.dir); put(P, 'sunC', W.sun.color); put(P, 'fogC', W.fog.color); put(P, 'fogP', [W.fog.density, W.fog.near, W.fog.z, W.fog.fall]); put(P, 'amb', W.amb); put(P, 'envG', W.envGain); put(P, 'envR', W.envTurn); put(P, 'envC', W.envTint); put(P, 'envL', W.envMips); if (W.sh) put(P, 'SH', W.sh); put(P, 'shOn', W.sh ? 1 : 0); put(P, 'kick', W.kick); put(P, 'pl', R.pl || NOPL); put(P, 'px', R.px); if (R.SM) put(P, 'SM', R.SM); put(P, 'shP', [W.shadow.near, W.shadow.far, W.shadow.near * 2 / SZ, 1.7 / SZ]); put(P, 'nl', Math.min(R.nl, R.pass === 'r' ? 1 : NL)); put(P, 'LP', R.LP.subarray(0, (R.pass === 'r' ? 1 : NL) * 4)); put(P, 'LD', R.LD.subarray(0, (R.pass === 'r' ? 1 : NL) * 4)); put(P, 'LN', LN.subarray(0, R.pass === 'r' ? 1 : NL)); put(P, 'LC', R.LC.subarray(0, (R.pass === 'r' ? 1 : NL) * 3)); } }
    if (R.mat !== mat) { R.mat = mat; unit = 0; if (R.pass === 'd') { put(P, 'cutm', mat.cut ? 1 : 0); if (mat.cut && mat.map) pic(P, 'map', mat.map.t); } else { pic(P, 'envT', W.env ? W.env.t : white); if (P.u.shT) pic(P, 'shT', shT); if (P.u.refl) pic(P, 'refl', T.v); if (P.u.tall1) { pic(P, 'tall1', (T.tall[0] || T).t || T.v); pic(P, 'tall2', (T.tall[1] || T).t || T.v); } if (mat.map) pic(P, 'map', mat.map.t); if (mat.normal) pic(P, 'nrm', mat.normal.t); if (mat.orm) pic(P, 'orm', mat.orm.t); if (mat.light) pic(P, 'lmap', mat.light.t); if (mat.emisMap) pic(P, 'emap', mat.emisMap.t); put(P, 'rough', mat.rough == null ? .8 : mat.rough); put(P, 'metal', mat.metal || 0); put(P, 'coat', mat.coat || 0); put(P, 'mirror', R.pl ? 0 : mat.mirror || 0); put(P, 'lgain', mat.lightGain || 4); put(P, 'two', mat.two ? 1 : 0); }
      if (mat.pics) for (const k in mat.pics) pic(P, k, mat.pics[k].t, mat.pics[k].kind); if (mat.fixed && P.fixed !== mat.fixed) { P.fixed = mat.fixed; for (const k in mat.fixed) put(P, k, mat.fixed[k]); } if (mat.u) for (const k in mat.u) put(P, k, mat.u[k]); if (mat.two) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); if (mat.soft && mat.cut && R.pass === '') gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (mat.decal || mat.push) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(mat.push || -2, mat.push || -4); } else gl.disable(gl.POLYGON_OFFSET_FILL); }
    if (R.pass !== 'd') { put(P, 'tint', q.tint ? mat.color ? [q.tint[0] * mat.color[0], q.tint[1] * mat.color[1], q.tint[2] * mat.color[2]] : q.tint : mat.color || [1, 1, 1]); put(P, 'emis', q.emis || mat.emis || [0, 0, 0]); } if (q.u) { for (const k in q.u) put(P, k, q.u[k]); }
    put(P, 'q0', mesh.q0); put(P, 'q1', mesh.q1); if (!inst) put(P, 'M', M); if (mesh.skin && q.bones) put(P, 'B', q.bones); gl.bindVertexArray(mesh.vao);
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(7 + i); gl.vertexAttribPointer(7 + i, 4, gl.FLOAT, false, 64, first * 64 + i * 16); gl.vertexAttribDivisor(7 + i, 1); } gl.drawElementsInstanced(gl.TRIANGLES, mesh.n, mesh.type, 0, n); W.stats.tris += mesh.n / 3 * n; } else { gl.drawElements(gl.TRIANGLES, mesh.n, mesh.type, 0); W.stats.tris += mesh.n / 3; } W.stats.draws++;
  }
  const list = []; function gather(R, want) {   // what this pass sees, near things first
    list.length = 0; const pl = planes(R.VP); for (const e of items) { const q = e.q; if (q.only && q.only !== want || want === 'shadow' && q.cast === false || want === 'mirror' && q.mirror === false || want === 'still' && !q.still) continue;
      if (e.f) { if (want === 'still') continue; const reach = want === 'mirror' ? .5 : want === 'shadow' ? .4 : 1; for (const c of e.f.cells) { const d = Math.hypot(c.mid[0] - R.from[0], c.mid[1] - R.from[1], c.mid[2] - R.from[2]) - c.r; let L = null, last = 0; for (const l of e.f.lods) { last = l[l.length - 1]; if (d < last) { L = l; break; } } if (!L || d > e.f.lods[e.f.lods.length - 1].slice(-1)[0] * reach || !inside(pl, c.mid, c.r)) continue; for (const [me, ma] of Array.isArray(L[0]) ? L.slice(0, -1) : [L]) if (!(want === 'mirror' && ma.mirror != null)) list.push({ mesh: me, mat: ma, M: ONE, q, inst: e.f.buf, s: c.s, n: c.n, d }); } continue; }
      if (want === 'mirror' && e.mat.mirror != null || want === 'shadow' && (e.mat.decal || e.mat.blend)) continue; let d = 0; if (!e.inst && e.mesh.r !== Infinity && !(e.mesh.skin)) { midOf(e, tmp); if (!inside(pl, tmp, e.mesh.r * big(e.M))) continue; d = Math.hypot(tmp[0] - R.from[0], tmp[1] - R.from[1], tmp[2] - R.from[2]) - e.mesh.r; } else if (!e.inst) d = Math.hypot(e.M[12] - R.from[0], e.M[13] - R.from[1], e.M[14] - R.from[2]); list.push({ mesh: e.mesh, mat: e.mat, M: e.M, q, inst: e.inst, s: 0, n: e.n, d: d + (e.mat.last || 0) }); }
    return list; }
  const near = (a, b) => a.d - b.d, far = (a, b) => b.d - a.d; const go = (e, R) => call(e.mesh, e.mat, e.M, e.q, e.inst, e.s, e.n, R);
  const mir = (n, d) => new Float32Array([1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2], 0, -2 * n[0] * n[1], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2], 0, -2 * n[0] * n[2], -2 * n[1] * n[2], 1 - 2 * n[2] * n[2], 0, 2 * d * n[0], 2 * d * n[1], 2 * d * n[2], 1]);
  function heaven(R, IV) { const P = finish(skyOf()); gl.useProgram(P.p); R.prog = null; unit = 0; if (SIMPLE) last(P, R.pane); pic(P, 'envT', W.env ? W.env.t : white); put(P, 'envG', W.envGain); put(P, 'envR', W.envTurn); put(P, 'envC', W.envTint); put(P, 'IV', IV); put(P, 'eye', R.eye); put(P, 'sunD', W.sun.dir); put(P, 'sunC', W.sun.color); put(P, 'disc', R.pl ? 0 : W.sun.disc); put(P, 'time', W.time); put(P, 'kick', W.kick); if (W.heavenU) for (const n in W.heavenU) put(P, n, W.heavenU[n]); if (W.heavenPics) for (const n in W.heavenPics) pic(P, n, W.heavenPics[n].t); gl.disable(gl.CULL_FACE); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const aside = (m, s) => { if (s) { m[8] -= s[0]; m[9] -= s[1]; } return m; };   // the picture moved aside in its frame, as with a photographer's shift lens: upright things stay upright though the eye is above them
  /** the picture. views: [{ eye, at, up, fov (up and down, in radians), shift: [x, y] (in half pictures), rect: [x, y, w, h] in shares of the canvas from the bottom left, near, far, plane: [nx, ny, nz, d] the wet road's level for the mirror, blur }]
      q: { dt, blur }. Afterwards view.VP is the camera, and W.on(view, p) says where a place is on the glass (pixels, like G's) */
  function last(P, pane) { const po = W.post; put(P, 'expo', po.exposure); put(P, 'sat', po.sat); put(P, 'con', po.con); put(P, 'vig', po.vig); put(P, 'vlow', po.low == null ? 1 : po.low); put(P, 'lift', po.lift); put(P, 'gain', po.gain); put(P, 'pane', pane); }
  function smoke(v, VP, Vm, f, px, nf, pane) { if (!puffs || !W.sheet.tex || !W.sheet.tex.ready) return; const e = v.eye; for (let i = 0; i < puffs; i++) { const o = i * 15; PI_[i] = i; PD[i] = (PB[o] - e[0]) * f[0] + (PB[o + 1] - e[1]) * f[1] + (PB[o + 2] - e[2]) * f[2]; } const o = PI_.slice(0, puffs).sort((a, b) => PD[b] - PD[a]); for (let i = 0; i < puffs; i++) for (let k = 0, a = o[i] * 15; k < 15; k++) PS[i * 15 + k] = PB[a + k]; gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PS.subarray(0, puffs * 15)); const P = finish(puffP()); gl.useProgram(P.p); unit = 0; pic(P, 'map', W.sheet.tex.t); if (T) pic(P, 'dep', T.d); put(P, 'VP', VP); put(P, 'eye', e); put(P, 'R', [Vm[0], Vm[4], Vm[8]]); put(P, 'Up', [Vm[1], Vm[5], Vm[9]]); put(P, 'cells', W.sheet.cells); put(P, 'lit', W.sheet.lit ? 1 : 0); if (W.sheet.lit) { const d = W.sun.dir; put(P, 'pS', W.sun.color); put(P, 'pA', W.sheet.amb || [.5, .55, .7]); put(P, 'pD', [d[0] * Vm[0] + d[1] * Vm[4] + d[2] * Vm[8], d[0] * Vm[1] + d[1] * Vm[5] + d[2] * Vm[9], d[0] * Vm[2] + d[1] * Vm[6] + d[2] * Vm[10]]); } put(P, 'px', px); put(P, 'nf', nf); if (SIMPLE) { last(P, pane); put(P, 'ground', v.plane || [0, 0, 1, -1e6]); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(pv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, puffs); gl.disable(gl.BLEND); W.stats.draws++; W.stats.tris += puffs * 2; }
  /** the simple world's picture: once through, onto the glass */
  function once(views, q) { const cw = gl.canvas.width, chh = gl.canvas.height; W.stats.draws = W.stats.tris = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.enable(gl.SCISSOR_TEST); for (const v of views) { const r = v.rect || [0, 0, 1, 1]; gl.scissor(Math.round(r[0] * cw), Math.round(r[1] * chh), Math.round(r[2] * cw), Math.round(r[3] * chh)); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } /* only its own part: two players' halves come one after the other */ gl.disable(gl.SCISSOR_TEST); gl.frontFace(gl.CCW);
    for (const v of views) { const r = v.rect || [0, 0, 1, 1], x = Math.round(r[0] * cw), y = Math.round(r[1] * chh), w = Math.round(r[2] * cw), h = Math.round(r[3] * chh), ty = Math.tan((v.fov || .9) / 2), zn = v.near || .15, zf = v.far || 1600, Vm = look(v.eye, v.at, v.up), VP = mul(aside(lens(ty * w / h, ty, zn, zf), v.shift), Vm), f = norm(sub(v.at, v.eye)), pane = [x, y, 1 / w, 1 / h], R = { LP, LD, LC, nl: 0, from: v.eye, VP, eye: v.eye, pass: '', n: ++passN * 8 + 3, px: [1 / w, 1 / h], pane }; v.VP = VP; gl.viewport(x, y, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const l = gather(R, ''), solid = l.filter(e => !e.mat.blend && !e.mat.decal).sort(near), glass = l.filter(e => e.mat.blend || e.mat.decal).sort((a, b) => !!b.mat.decal - !!a.mat.decal || far(a, b)); for (const e of solid) go(e, R); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); heaven(R, inv(VP)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const e of glass) go(e, R); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.CULL_FACE); smoke(v, VP, Vm, f, R.px, [zn, zf], pane); gl.depthMask(true); gl.disable(gl.BLEND); v.was = VP; }
    gl.bindVertexArray(null); gl.viewport(0, 0, cw, chh); gl.activeTexture(gl.TEXTURE0); G.VP = views[0].VP; G.eye = views[0].eye; }
  const SM = new Float32Array(32), LP = new Float32Array(32), LD = new Float32Array(32), LC = new Float32Array(24), LN = new Float32Array(8);
  /* How sharp the picture is drawn (W.scale, between W.low and W.top). The card's own clock decides, where it has one: too much work for 60 a second and it's drawn smaller, room to spare and it grows again.
     The time between two pictures only says whether they come late, and that is measured against this screen's own beat (Parlor.beat): a card that rests between them isn't slow, and a page that's busy isn't helped by a softer picture.
     A size that turned out too much is tried again later and later, so it doesn't go up and down all evening.
     A small chip slows its own clock down when there's little to do, so its time per picture stays high however small the picture is: when every picture comes on time, a sharper one is tried all the same (and the one that was too much is left alone for five minutes). */
  W.auto = true; W.top = opt.scale || 1; W.low = .55; W.scale = W.top; let napped = false; /** a menu is open or nobody sees the window: nothing is judged, and what was measured meanwhile doesn't count afterwards (a card with little to do slows its own clock) */
  const nap = () => { if (Parlor.beat.rest()) return napped = true; if (napped) { napped = false; late = soon = miss = 0; held = Math.max(held, 1.4); took.length = 0; } return false; }; let late = 0, miss = 0, cap = 9, capT = 0, soon = 0, held = 1, wait = 3, rose = 99; const lim2 = (x, a, b) => Math.max(a, Math.min(b, x));
  const pace = (dt, due = Parlor.beat(), ms = W.ms == null ? null : took.length < 12 ? 0 : W.ms) => { if (!W.auto || !dt || dt > .2 || nap()) return; if (W.scale < W.low) W.scale = W.low; const goal = Math.max(1 / 60, Parlor.beat.tick); late += ((dt > (ms == null ? due : goal) * 1.2 ? 1 : 0) - late) * .02; miss += ((dt > due * 1.25 ? 1 : 0) - miss) * .02; if ((capT -= dt) < 0) cap = 9; held -= dt; rose += dt; if (ms === 0) return;   /* (a new size: its own times aren't in yet) */
    const fit = ms ? W.scale * Math.sqrt(goal * 660 / ms) : 0; W.slow = ms ? ms > goal * 870 && (late > .5 || ms > goal * 1100) : late > .5; const sure = ms ? fit > W.scale * 1.06 : late < .04, dare = ms && ms < goal * 870 && miss < .06 && Math.min(W.top, W.scale * 1.12) < cap; soon = !W.slow && W.scale < W.top && (sure || dare) ? soon + dt : 0; if (held > 0) return;
    if (W.slow && W.scale > W.low + .01) { if (rose < 60) { cap = W.scale - .005; capT = 300; } W.scale = lim2(ms ? fit : W.scale * .87, Math.max(W.low, W.scale * .8), W.scale * .93); if (rose < 60) wait = Math.min(60, wait * 2); } else if (soon > wait) { W.scale = Math.min(W.top, ms ? sure ? Math.min(fit, W.scale * 1.2) : W.scale * 1.12 : W.scale * 1.08); rose = 0; } else return;
    held = 1.4; late = soon = miss = 0; took.length = 0; };
  /* ---------- the top level, for strong cards: the file gl3d-x-top.js next to this one, loaded only where it has a chance (it can be missing: then all stays as it is). '?tier=3' in the address or localStorage 'loudbox-3d-top' = '1': always; '?tier=2' or '0': never; anything else: measured, if OPEN3 is on or the game asks for it (Parlor.world(G, { top: true })).
     want: -1 no, 0 not asked yet, 1 the card is being tried out, 2 the file is on its way, 3 its programs are being made, 4 it draws ---------- */
  let top = null, counts = false, want = SIMPLE || TIER !== 2 || !HDR || phone || opt.top === false || !!G.noTop ? -1 : 0, wish = [], brew = [], heavy = 0, calm = 0, rest_ = 0, trial = null; const mem = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* not kept, then */ } } }, ASKED = (/[?&]tier=(\d)/.exec(location.search) || [])[1], OPEN3 = false, force = ASKED ? ASKED === '3' ? '1' : '0' : mem.get('loudbox-3d-top'), CARD = () => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 120); };
  if (force === '0' || force !== '1' && (!TQ || !OPEN3 && opt.top !== true)) want = -1;
  const I = { G, gl, W, opt, LIB, FULL_VS, SKY_FS, DEPTH_FS, begin, finish, put, gather: (R, k) => gather(R, k), inv, ortho, ONE, sheet, rb, fbo, drop, step, none, white, smoke: (...a) => smoke(...a), puffs: () => puffs, most: () => 9.5e6, sheets: t => { T = t; }, lightsOf: (v, f) => lightsOf(v, f), mirrorOf: (v, VP, b) => mirrorOf(v, VP, b, ++passN * 8 + 2) };
  const fetchTop = () => Parlor.top3d ? Promise.resolve() : Parlor.topWait || (Parlor.topWait = new Promise((ok, no) => { const s = document.createElement('script'); s.src = HERE + 'gl3d-x-top.js'; s.onload = () => ok(); s.onerror = () => no(new Error('no file')); document.head.append(s); }));
  /* a card nobody knows yet gets a small piece of work of the kind that's coming; how long it takes says whether it's worth a try. What was found out in earnest is kept with the card's name */
  const tryOut = () => new Promise(ok => { const was = (mem.get('loudbox-3d-card') || '').split('|'); if (force === '1') return ok(true); if (was[0] === CARD()) { if (was[1] === 'yes') return ok(true); if (was[1] === 'no' && Date.now() - +was[2] < 12096e5) return ok(false); }
    const N = 1024, t = sheet(N, N, gl.RGBA16F), f = fbo(t), P = build('#define FAR 1.\n' + FULL_VS, `precision highp float; in vec2 U; out vec4 o; uniform sampler2D t; void main(){ vec4 s = vec4(0.); vec2 u = U; for (int i = 0; i < 48; i++){ vec4 c = textureLod(t, u, 0.); u = fract(u*1.37 + c.xy*.01 + .031); s += c*c.wzyx + sqrt(abs(sin(s.yzwx + u.xyxy))); } o = s*.001; }`, 'trial'), x = gl.createQuery(); let n = 0; mark(null); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, N, N); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, white); gl.bindVertexArray(none); gl.beginQuery(TQ.TIME_ELAPSED_EXT, x); for (let i = 0; i < 6; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.endQuery(TQ.TIME_ELAPSED_EXT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.flush();
    trial = () => { if (gl.isContextLost()) { trial = null; return ok(false); } if (!gl.getQueryParameter(x, gl.QUERY_RESULT_AVAILABLE) && n++ < 300) return; const ms = n > 299 ? 99 : gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6, big_ = Math.max(1, gl.canvas.width * gl.canvas.height / 3.84e6); trial = null; gl.deleteQuery(x); gl.deleteTexture(t); gl.deleteFramebuffer(f); W.tried = ms; ok(ms * big_ < TRY); }; const poll = () => { if (trial) { trial(); setTimeout(poll, 8); } }; setTimeout(poll, 8); }), TRY = 4;
  const start3 = async () => { if (want !== 0) return want > 0; want = 1; try { if (!await tryOut()) { want = -1; return false; } want = 2; await fetchTop(); if (gl.isContextLost()) throw new Error('the card is gone'); top = Parlor.top3d(I); want = 3; return true; } catch (e) { want = -1; top = null; return false; } };
  const boiled = () => brew.every(p => p.u || !par || gl.getProgramParameter(p.p, par.COMPLETION_STATUS_KHR)), seen3 = () => { const L = [...wish]; for (const e of items) { const q = e.q; for (const [me, ma] of e.f ? e.f.lods.flatMap(l => Array.isArray(l[0]) ? l.slice(0, -1) : [l]) : [[e.mesh, e.mat]]) L.push([me, ma, !!(e.f || e.inst), q]); } return L; };
  const lift = () => { brew.forEach(finish); brew = []; want = 4; W.level = 3; heavy = calm = 0; rest_ = 1.5; took.length = 0; W.ms = null; drop(T); T = null; }, lower = why => { if (top) top.gone(); top = null; T = null; want = -1; W.level = TIER; W.scale = Math.min(W.scale, W.top); W.lowered = why; took.length = 0; W.ms = null; };
  const STEPS = [.75, .85, 1, 1.15, 1.3, 1.5]; W.goal = 7.4;
  /* the inner size follows the card's own clock, not the screen's: with room to spare every dot is looked at more often; too much work, and it's fewer; and if that's not enough, this card stays with the level below from now on */
  const hold = dt => { if (!W.auto || !dt || dt > .2 || nap() || W.ms == null || took.length < 12) return; rest_ -= dt; const ms = W.ms, i = STEPS.findIndex(s => s > W.scale - .01), up = STEPS[i + 1]; heavy = clamp_(heavy + (ms > W.goal * 1.15 ? dt : -dt * 2), 0, 9); calm = clamp_(calm + (up && ms * (up / W.scale) ** 1.8 < W.goal * .86 ? dt : -dt * 2), 0, 9); if (rest_ > 0) return;
    if (heavy > .8) { heavy = calm = 0; rest_ = 1.2; took.length = 0; if (i > 0) W.scale = STEPS[Math.max(0, ms > W.goal * 1.7 ? i - 2 : i - 1)]; else if (ms > 11 && force !== '1') { mem.set('loudbox-3d-card', CARD() + '|no|' + Date.now()); lower('slow'); } else rest_ = 4; } else if (calm > 3) { calm = 0; rest_ = 2.5; took.length = 0; W.scale = up; if (W.ms < W.goal) mem.set('loudbox-3d-card', CARD() + '|yes|' + Date.now()); } }, clamp_ = (x, a, b) => x < a ? a : x > b ? b : x;
  const rise = dt => { if (want < 0) return; if (want === 4) return hold(dt); if (want === 0) { start3(); return; } if (want === 3 && top) { if (!brew.length) brew = top.plan(seen3()); else if (boiled()) lift(); } };
  /* the lights that matter here: the nearest and brightest */
  const lightsOf = (v, f) => { const L = W.lights.length > NL ? W.lights.map(l => [l, l.keep ? 0 : Math.hypot(l.p[0] - v.eye[0] - f[0] * 10, l.p[1] - v.eye[1] - f[1] * 10, l.p[2] - v.eye[2]) / (l.r || 10)]).sort((a, b) => a[1] - b[1]).slice(0, NL).map(x => x[0]) : W.lights; L.forEach((l, i) => { LP.set([l.p[0], l.p[1], l.p[2], l.r || 10], i * 4); LD.set(l.d ? [l.d[0], l.d[1], l.d[2], l.cone == null ? .8 : l.cone] : [0, 0, 1, -2], i * 4); LC.set(l.c, i * 3); LN[i] = l.near || 0; }); return { LP, LD, LC, nl: L.length, from: v.eye, L }; };
  /* the wet road's mirror: the world upside down below the road, small */
  const mirrorOf = (v, VP, base, nr) => { if (v.plane && TIER > 0 && items.some(e => e.mat && e.mat.mirror || e.f && e.f.mirrorMat)) { const n = v.plane, M = mir(n, n[3]), e = v.eye, a = 2 * (dot(e, n) - n[3]), eye = [e[0] - a * n[0], e[1] - a * n[1], e[2] - a * n[2]], rVP = mul(VP, M), R = { ...base, VP: rVP, eye, pass: 'r', pl: [n[0], n[1], n[2], n[3] - .02], n: nr, px: [1 / T.vw, 1 / T.vh] }; gl.bindFramebuffer(gl.FRAMEBUFFER, T.vf); gl.viewport(0, 0, T.vw, T.vh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW); const l = gather(R, 'mirror'); l.sort(near); for (const e of l) if (!e.mat.decal && !e.mat.blend) go(e, R); gl.frontFace(gl.CCW); gl.disable(gl.POLYGON_OFFSET_FILL); heaven({ ...R }, inv(rVP)); if (opt.softMirror) { gl.bindTexture(gl.TEXTURE_2D, T.v); gl.generateMipmap(gl.TEXTURE_2D); const Q = F('tall', TALL_FS); gl.useProgram(Q.p); gl.bindVertexArray(none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); let src = T.v, sh = T.vh; for (const b of T.tall) { unit = 0; pic(Q, 't', src); put(Q, 'h', 1 / sh); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b.t; sh = b.h; } gl.enable(gl.DEPTH_TEST); } } };   // Parlor.world(G, { softMirror: true }): the mirror also in smaller and smaller copies, so a rough road can look into a blurred one (textureLod(refl, …))
  /* the glass is handed back the way everybody expects it */
  const close = views => { gl.bindVertexArray(null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); const v = views[0]; G.VP = v.VP; G.eye = v.eye; mark(null); };
  W.render = (views, q = {}) => { finN = 0;
    if (gl.isContextLost() || !W.env) return; if (q.dt) { W.time += q.dt; if (W.level < 3) pace(q.dt); } if (SIMPLE) return once(views, q); if (q.dt || !counts) W.nr++; counts = counts || !!q.dt; if (TQ) heard(); rise(q.dt); mark('all'); W.stats.draws = W.stats.tris = 0; if (W.level === 3) { if (top.render(views, q)) return close(views); lower('refused'); } const cw = gl.canvas.width, chh = gl.canvas.height; let mw = 0, mh = 0; for (const v of views) { const r = v.rect || [0, 0, 1, 1]; mw = Math.max(mw, r[2]); mh = Math.max(mh, r[3]); } const lim = [1.0, 1.7, 5][TIER] * 1e6, k0 = Math.min(1, Math.sqrt(lim / Math.max(1, cw * mw * chh * mh))) * W.scale, w = Math.max(64, Math.round(cw * mw * k0)), h = Math.max(64, Math.round(chh * mh * k0)); targets(w, h);
    for (const v of views) {
      const r = v.rect || [0, 0, 1, 1], ty = Math.tan((v.fov || .9) / 2), tx = ty * (cw * r[2]) / (chh * r[3]), zn = v.near || .15, zf = v.far || 1600, Vm = look(v.eye, v.at, v.up), Pm = aside(lens(tx, ty, zn, zf), v.shift), VP = mul(Pm, Vm), IV = inv(VP), f = norm(sub(v.at, v.eye)); v.VP = VP; const n0 = ++passN * 8;
      const base = lightsOf(v, f);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.SCISSOR_TEST); gl.frontFace(gl.CCW);
      /* shadows: two squares, the near one fine and the far one coarse, moved in whole dots so the edges don't crawl */
      step('shadows'); if (W.shadow.on) { gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SZ * 2, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); const d = W.sun.dir, up = Math.abs(d[2]) > .95 ? [0, 1, 0] : [0, 0, 1], R0 = look([0, 0, 0], [-d[0], -d[1], -d[2]], up);
        for (let i = 0; i < 2; i++) { const dist = i ? W.shadow.far : W.shadow.near, rad = dist * .74, c = [0, 1, 2].map(k => v.eye[k] + f[k] * dist * .5), dot_ = rad * 2 / SZ, lx = Math.round((R0[0] * c[0] + R0[4] * c[1] + R0[8] * c[2]) / dot_) * dot_, ly = Math.round((R0[1] * c[0] + R0[5] * c[1] + R0[9] * c[2]) / dot_) * dot_, lz = R0[2] * c[0] + R0[6] * c[1] + R0[10] * c[2], m = R0.slice(); m[12] = -lx; m[13] = -ly; m[14] = -lz; const S = mul(ortho(rad, rad, -(rad + 120), rad + 40), m); SM.set(S, i * 16); gl.viewport(i * SZ, 0, SZ, SZ); const R = { ...base, VP: S, eye: v.eye, pass: 'd', n: n0 + i, px: [1, 1] }; for (const e of gather(R, 'shadow')) go(e, R); } gl.disable(gl.POLYGON_OFFSET_FILL); }
      step('mirror'); mirrorOf(v, VP, base, n0 + 2);
      /* the picture itself */
      step('picture'); const R = { ...base, VP, eye: v.eye, pass: '', SM, n: n0 + 3, px: [1 / w, 1 / h] }; gl.bindFramebuffer(gl.FRAMEBUFFER, T.mf); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const l = gather(R, ''), solid = l.filter(e => !e.mat.blend && !e.mat.decal).sort(near), glass = l.filter(e => e.mat.blend || e.mat.decal).sort((a, b) => !!b.mat.decal - !!a.mat.decal || far(a, b)); for (const e of solid) go(e, R); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); heaven(R, IV);
      if (glass.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const e of glass) go(e, R); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.mf); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.rf); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
      /* smoke, spray, sparks: far ones first, on top of the finished picture, fading where they touch something */
      step('puffs');
      if (puffs && W.sheet.tex && W.sheet.tex.ready) { gl.bindFramebuffer(gl.FRAMEBUFFER, T.cf); gl.viewport(0, 0, w, h); smoke(v, VP, Vm, f, [1 / w, 1 / h], [zn, zf]); }
      gl.bindVertexArray(none);
      /* what stays sharp while the world rushes by: the car or the skier itself */
      const po = W.post, bl = (v.blur == null ? po.blur : v.blur) * Math.min(1.4, 1 / 60 / Math.max(.004, q.dt || 1 / 60)), was = v.was; gl.bindFramebuffer(gl.FRAMEBUFFER, T.kf); gl.viewport(0, 0, T.kw, T.kh); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (bl > 0 && was) { gl.enable(gl.DEPTH_TEST); const K = { ...base, VP, eye: v.eye, pass: 'd', n: n0 + 4, px: [1, 1] }; for (const e of gather(K, 'still')) go(e, K); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindVertexArray(none); }
      /* the bright parts bleed a little, as they do in a lens */
      step('bloom'); { const D_ = F('down', DOWN_FS); gl.useProgram(D_.p); let src = T.c, sw = w, sh = h; T.bl.forEach((b, i) => { unit = 0; pic(D_, 't', src); put(D_, 'h', [.5 / b.w, .5 / b.h]); put(D_, 'th', i ? 0 : po.from); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.drawArrays(gl.TRIANGLES, 0, 3); src = b.t; sw = b.w; sh = b.h; }); const Up = F('up', UP_FS); gl.useProgram(Up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bl.length - 1; i > 0; i--) { const a = T.bl[i], b = T.bl[i - 1]; unit = 0; pic(Up, 't', a.t); put(Up, 'h', [.5 / a.w, .5 / a.h]); put(Up, 'k', .85); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
      step('last'); const Z = F('last', LAST_FS); gl.useProgram(Z.p); unit = 0; pic(Z, 't', T.c); pic(Z, 'bl', T.bl[0].t); pic(Z, 'dep', T.d); pic(Z, 'mask', T.k); put(Z, 'RP', was ? mul(was, IV) : ONE); put(Z, 'blur', was ? bl : 0); put(Z, 'bloom', po.bloom); put(Z, 'expo', po.exposure); put(Z, 'sat', po.sat); put(Z, 'con', po.con); put(Z, 'vig', po.vig); put(Z, 'vlow', po.low == null ? 1 : po.low); put(Z, 'grain', po.grain); put(Z, 'ab', po.ab); put(Z, 'edge', po.edge || 0); put(Z, 'taps', po.taps || 7); put(Z, 'px', [1 / w, 1 / h]); put(Z, 'lift', po.lift); put(Z, 'gain', po.gain); put(Z, 'seed', W.time % 7); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(Math.round(r[0] * cw), Math.round(r[1] * chh), Math.round(r[2] * cw), Math.round(r[3] * chh)); gl.drawArrays(gl.TRIANGLES, 0, 3); v.was = VP; }
    close(views); };
  /** where a place in the world is on the glass: [X, Y, how far in front (behind: below 0)] in G's pixels */
  W.on = (v, p) => { const m = v.VP, r = v.rect || [0, 0, 1, 1], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, H = gl.canvas.height / G.dpr, Wd = gl.canvas.width / G.dpr; return [(r[0] + r[2] * (x * .5 + .5)) * Wd, (1 - r[1] - r[3] * (y * .5 + .5)) * H, w]; };
  W.gone = () => { if (top) { top.gone(); top = null; W.level = TIER; } drop(T); T = null; }; W.inv = inv; W.white = { t: white, ready: true }; return W; };
})();
