'use strict';
/* What Archery looks like close up, for games/archery.js (loaded before it, after games/archery-kit.js). Nothing here changes how anything plays.
   fire: a small real flame (worked out by a gas solver, 48 gray pictures in archery-fire.webp), its light, embers, smoke and the burnt spot it leaves. */
const ArcheryLooks = (() => {
const { clamp, mix, V } = Parlor, { NOISE } = ArcheryKit, hash = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + 4.3) * 43758.5453; return x - Math.floor(x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/* a strip on the screen from P.xy along D.xy, D.z wide, its far end pulled aside by B.xy */
const S_VS = `#version 300 es
uniform vec4 P, D; uniform vec2 S; out vec2 U; void main(){ float s = float(gl_VertexID & 1), v = float(gl_VertexID >> 1)/16.; U = vec2(s, v); vec2 d = D.xy*v + P.zw*v*v, t = normalize(D.xy + 2.*P.zw*v + 1e-4); vec2 q = P.xy + d + vec2(-t.y, t.x)*(s - .5)*D.z*D.w; gl_Position = vec4(q.x/S.x*2. - 1., 1. - q.y/S.y*2., 0., 1.); }`;
const FIRE_FS = `#version 300 es
precision highp float; in vec2 U; out vec4 o; uniform sampler2D t0; uniform vec4 K; uniform vec2 G; float at(float i, vec2 u){ i = mod(i, 48.); vec2 c = vec2(mod(i, 8.), floor(i/8.)); return texture(t0, (c + clamp(vec2(u.x, 1. - u.y), .012, .988))/vec2(8., 6.)).r; }
void main(){ float f = floor(K.x), e = mix(at(f, U), at(f + 1., U), K.x - f); e = e*e*K.y*smoothstep(.03, .15, U.y)*smoothstep(0., .10, U.x)*smoothstep(1., .90, U.x);
  vec3 c = 1. - exp(-e*mix(vec3(3.0, 1.02, .16), vec3(2.2, .62, .09), smoothstep(.35, 1., U.y))); c += vec3(.10, .16, .42)*smoothstep(.30, .04, U.y)*(1. - exp(-e*.9))*.5; float a = 1. - exp(-e*1.75); o = vec4(c*G.x, a*G.y)*K.z; }`;
const SMOKE_FS = `#version 300 es
precision highp float; precision highp int; in vec2 U; out vec4 o; uniform vec4 K, C; ${NOISE}
float thread(float y, float x, float s){ float g = y*3.1 - K.x*.70, m = ((n3(vec3(g, s, K.x*.13)) - .5)*1.5 + (n3(vec3(g*2.7, s + 5., K.x*.2)) - .5)*.34)*smoothstep(0., .55, y), w = mix(.026, .17, y*y) + .04*y, d = (x - m*.62)/w; float k = exp(-d*d)*(.35 + 1.1*n3(vec3(g*3.1, x*5. + s, K.x*.3))); return k*mix(1., .30, y); }
void main(){ float x = U.x*2. - 1., y = U.y, k = max(thread(y, x, K.w), .7*thread(y, x, K.w + 9.)*smoothstep(.12, .4, y)); k *= smoothstep(0., .05, y)*pow(1. - y, 1.15)*smoothstep(1., .7, abs(x)); float a = clamp(k*C.a*K.z, 0., .8); o = vec4(C.rgb*a, a); }`;
/* on a surface in the world: X measures meters from the middle M; Q its corners */
const Q_VS = `#version 300 es
uniform mat4 VP; uniform vec3 M, R, T; uniform vec2 H; out vec2 X; void main(){ X = (vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.)*H; gl_Position = VP*vec4(M + R*X.x + T*X.y, 1.); }`;
/* light that falls on what is there already: multiplied with it, so it shows the straw, the paper, the blades. J: where the middle of the target is from here, and how far it reaches */
const LIGHT_FS = `#version 300 es
precision highp float; in vec2 X; out vec4 o; uniform vec4 J; uniform vec3 C; uniform vec2 H; void main(){ if (J.z > 0. && length(X - J.xy) > J.z) discard; vec2 q = X/H; float d2 = dot(q, q), l = 1./(1. + 9.*d2); l = max(0., l - .1)*1.11; o = vec4(C*l*l*(3. - 2.*l)*1.25, 0.); }`;
const SCORCH_FS = `#version 300 es
precision highp float; precision highp int; in vec2 X; out vec4 o; uniform vec4 J, K; uniform float t; ${NOISE}
void main(){ if (J.z > 0. && length(X - J.xy) > J.z) discard; vec2 e = X + vec2(0., J.w), q = e; q.y -= .006; q.y *= q.y > 0. ? mix(.62, .36, K.z) : 1.05; float a = atan(q.y, q.x), n = n3(vec3(e*55., K.w)) - .5, m = n3(vec3(e*170., K.w + 3.)) - .5, f = n3(vec3(e*620., K.w + 7.)); float r = length(q) + n*.016 + m*.0060, R = K.x, px = fwidth(r);
  float ch = smoothstep(R + px + .0008, R - px - .0008, r), br = smoothstep(R*2.7, R*.95, r + n*.010); float soot = smoothstep(R*4.6, R*.8, length(vec2(e.x*1.35 + (n3(vec3(e.y*24., 1., K.w)) - .5)*.034*smoothstep(0., .05, e.y), max(0., e.y)*.50 + max(0., -e.y)*2.4)))*.55*K.z*(.55 + .9*n3(vec3(e.x*70., e.y*18., K.w)));
  vec3 c = mix(vec3(.17, .115, .085), vec3(.36, .215, .105), smoothstep(R*1.02, R*2.1, r)); float al = max(br*br*.82, soot*.62); c = mix(vec3(.10, .085, .080), c, br*br); c = mix(c, vec3(.040, .033, .031)*(.55 + 1.2*f) + vec3(.05)*smoothstep(.62, .9, f), ch); al = mix(al, .97, ch); al *= K.y;
  float ring = exp(-pow((r - R)/(.0022 + px), 2.)), gw = t*(ring*smoothstep(.40, .75, n3(vec3(e*130., t*2. + K.w)) + .15) + ch*.55*smoothstep(.62, .82, n3(vec3(e*260., K.w + 2.)))*smoothstep(.25, .9, n3(vec3(e*60., t*3.)))); o = vec4(c*al + vec3(1., .34, .06)*gw, clamp(al + gw*.3, 0., 1.)); }`;
function make(c) {   /* c: G, RM, KP, view, base (where the pictures are), small */
  const { G, KP, view } = c, gl = G.gl, P = {}, mk = (k, vs, fs) => P[k] || (P[k] = G.prog(vs, fs, [])), bare = gl.createVertexArray(), T = {}, tex = (k, f, pre) => T[k] || (T[k] = G.texture(c.base + f, null, pre));
  const go = (p, n, src = gl.ONE, dst = gl.ONE_MINUS_SRC_ALPHA) => { gl.enable(gl.BLEND); gl.blendFunc(src, dst); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n); gl.bindVertexArray(null); gl.depthMask(true); };
  /** x, y: its foot on the screen; dx, dy: from there to its tip; w: its width; bx, by: the draft that pulls the tip aside; t seconds, sd any number, e how hot, al how strong */
  const flame = (x, y, dx, dy, w, bx, by, t, sd, e, al, cover = 1) => { const T0 = tex('fire', 'archery-fire.webp'); if (!T0.ok) return; const p = mk('fire', S_VS, FIRE_FS), u = p.u; gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T0.t); gl.uniform1i(u.t0, 0); gl.uniform4f(u.P, x, y, bx, by); gl.uniform4f(u.D, dx, dy, w, hash(sd) < .5 ? -1 : 1); gl.uniform2f(u.S, G.W, G.H); gl.uniform4f(u.K, (t * 30 + hash(sd, 2) * 48) % 48, e, al, 0); gl.uniform2f(u.G, 1, cover); go(p, 34); };
  const smoke = (x, y, dx, dy, w, bx, by, t, sd, al, col) => { const p = mk('smoke', S_VS, SMOKE_FS), u = p.u; gl.useProgram(p.p); gl.uniform4f(u.P, x, y, bx, by); gl.uniform4f(u.D, dx, dy, w, 1); gl.uniform2f(u.S, G.W, G.H); gl.uniform4f(u.K, t % 500, 0, al, hash(sd) * 40); gl.uniform4f(u.C, ...col, 1); go(p, 34); };
  const onto = (k, fs, M, R, U, h, set, ...b) => { const p = mk(k, Q_VS, fs), u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.VP, false, G.VP); gl.uniform3fv(u.M, M); gl.uniform3fv(u.R, R); gl.uniform3fv(u.T, U); gl.uniform2f(u.H, h[0], h[1]); set(u); go(p, 4, ...b); };
  /** warm light on the straw, the paper or the lawn. f: { c, r, u } the surface, uv: where on it, clip: how far it reaches from its middle (0: everywhere) */
  const light = (f, uv, r, col, clip = 0) => onto('light', LIGHT_FS, add(add(f.c, f.r, uv[0]), f.u, uv[1]), f.r, f.u, [r, r], u => { gl.uniform4f(u.J, -uv[0], -uv[1], clip, 0); gl.uniform3fv(u.C, col); }, gl.DST_COLOR, gl.ONE);
  /** the burnt spot: grow 0 to 1, glow 0 to 1 */
  const scorch = (f, uv, r, grow, glow, sd, up = 1, clip = 0) => onto('scorch', SCORCH_FS, add(add(f.c, f.r, uv[0]), f.u, uv[1] + r * 2.6), f.r, f.u, [r * 5.5, r * 7.5], u => { gl.uniform4f(u.J, -uv[0], -uv[1] - r * 2.6, clip, r * 2.6); gl.uniform4f(u.K, r * (.25 + .75 * grow), Math.min(1, grow * 3), up, hash(sd) * 30); gl.uniform1f(u.t, glow); });
  const flick = (t, sd) => .82 + .12 * Math.sin(t * 13 + sd * 5) + .08 * Math.sin(t * 29 + sd * 11) + .06 * Math.sin(t * 5.3 + sd);
  /** glowing bits that rise from a flame: worked out from the time alone, nothing to keep. x, y on the screen, m: pixels a meter, n how many */
  const embers = (x, y, m, t, sd, n, al, vx = 0, vy = 0) => { for (let j = 0; j < n; j++) { const L = .7 + .7 * hash(j, sd), k = t / L + hash(j + 9, sd), i = Math.floor(k), a = k - i, h = hash(i * 3 + j, sd + 1), g = hash(i + j * 7, sd + 2); if (h < .25) continue; const s = m * L, ex = x + (h - .5) * m * .05 + (Math.sin(a * 5 + g * 6) * .05 * a + (g - .5) * .16 * a) * s + vx * a, ey = y - (.05 + .42 * a * (.6 + .6 * g)) * s + vy * a, w = clamp(m * .0024, .55, 2.2) * (1.1 - a * .7), q = (1 - a) * (1 - a) * al, sp = m * .012; G.line(ex, ey, ex - (g - .5) * sp, ey + sp, w, w * .5, [1, mix(.62, .26, a), mix(.22, .04, a)], q, 'line', .5); } };
  return { G, tex, flame, smoke, light, scorch, embers, flick, hash, onto, go, mk,
    /** everything of a flame that stands somewhere: P the place, m pixels a meter there, h how high (meters), k 0 to 1 how much is left of it, front: only what licks over the arrow */
    stand(x, y, m, h, t, sd, k, front) { const f = flick(t, sd), H = m * h * (.55 + .45 * k) * (.92 + .10 * f), W = m * h * .54 * (.7 + .3 * k), b = Math.sin(t * 2.1 + sd) * .10 * H; flame(x, y + H * .13, 0, -H * 1.13, W, b, 0, t, sd, 1.5 + 1.2 * k, Math.min(1, k * 2.5) * (front ? .42 : 1), front ? .8 : 1); },
    reek(x, y, m, h, t, sd, al, col) { smoke(x, y, m * h * .06, -m * h, m * h * .55, m * h * .14, 0, t, sd, al, col); } };
}
return { make, hash };
})();
if (typeof module !== 'undefined') module.exports = ArcheryLooks;
