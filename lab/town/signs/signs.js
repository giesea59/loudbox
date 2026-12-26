/* signs.js: puts names and sleeves INTO the pictures of the town, on the things that carry names in any real town.

   A sign is worked out once, in the picture's own pixels, two window pixels to one of the picture (K), as two small pictures: at rest and with its own lamps up. The town only has to lay
   them over the view and mix between the two, so a sign costs next to nothing while it is looked at.
     const S = TownSigns.create();                                   null when the graphics can't do it
     S.view(id, image)                                               the picture of a view, once
     const b = S.bake(sign, who, { on: 0..1, K: 2, t: seconds })     a canvas of the size of sign.box * K (rgb + how much of the picture it replaces)
   who = { name, songs: [titles], sleeve: canvas or image or null, seed }          sign = one entry of signs.json
   How a sign is lit (the numbers are light, not screen values: everything is reckoned in linear light and comes back at the end):
     paint   what is there already gets another color: the light that falls on the wall is read off the picture (its soft version divided by how light the wall is), so soot, shadows and
             the dusk lie on the paint as they lie on the bricks; the grain of the wall shows through and wears the paint away. burn: the same, black and pressed in
     box     a lit white box with black letters on it, a little overexposed like the picture itself: light creeps round the letters
     screen  shines by itself
     built   a thing that was not in the picture: rendered in the picture's perspective (rig.py), its light kept apart from its paint
     cloth   hangs, folds, lets some of the light behind it through */
(() => {
const V = `#version 300 es
precision highp float; layout(location=0) in vec2 a; uniform vec4 B; out vec2 p; out vec2 t; void main(){ t = a; p = B.xy + a * B.zw; gl_Position = vec4(a.x * 2. - 1., 1. - a.y * 2., 0., 1.); }`;
const F = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 p, t; out vec4 o;
uniform sampler2D pic, sft, ink, msk, tA, tL, tG, tU, tD; uniform float dK, nu; /* nu: how far the light on it is taken for white */ uniform vec4 ev; /* ev: the even light of the whole surface and how much it counts (where something was drawn that must not show through) */ uniform vec2 bd; /* bd: how far round a thing the surface goes (a tank, a tower), how far its middle hangs down */ uniform vec2 A; uniform mat3 Q; uniform vec4 B, Z, W, X; uniform vec2 M, IS; uniform vec3 aS, tint; uniform int mode, nl; uniform vec4 lp[8]; uniform vec4 ld[8]; uniform vec3 lc[8]; uniform vec4 sc;   // sc: how bright 255 is in the evening's light, in its own lamps' light, in what they throw on the wall or the ground; and which of them there is (1 a thing, 2 light on what's behind)
// Z: K, how far its lamps are up, seconds, dice   W: wear, how much of the wall's grain shows in the paint, how wet, what covers   X: numbers of the kind   M: size of the surface in meters   IS: size of the drawing
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); } vec3 enc(vec3 c){ c = mix(c, .62 + .42 * (1. - exp(-(c - .62) / .42)), step(.62, c)); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); } float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
uint h1(uvec2 q){ q = q * 1597334677u ^ q.yx * 3812015801u; uint n = (q.x ^ q.y) * 1597334677u; return n ^ (n >> 15u); } float h01(ivec2 i){ return float(h1(uvec2(i + 32768)) >> 8u) / 16777215.; }
float nz(vec2 q){ q += Z.w * vec2(17.3, 9.1); ivec2 i = ivec2(floor(q)); vec2 f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h01(i), h01(i + ivec2(1, 0)), f.x), mix(h01(i + ivec2(0, 1)), h01(i + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 q){ return nz(q) * .5 + nz(q * 2.03 + 11.) * .26 + nz(q * 4.1 + 5.) * .15 + nz(q * 8.3 + 23.) * .09; }
vec2 pr(vec2 q){ vec3 h = Q * vec3(q, 1.); vec2 u = h.xy / h.z; if (bd.x != 0. || bd.y != 0.) { float x = u.x * 2. - 1.; u.y -= bd.y * (1. - x * x); if (bd.x > 0.) u.x = .5 + .5 * (abs(x) < 1. ? asin(clamp(x * sin(bd.x), -1., 1.)) / bd.x : x); } return u; }
vec3 PIC(vec2 q){ return lin(texture(pic, q / A).rgb); } vec3 SFT(vec2 q){ return lin(texture(sft, q / A).rgb); }
// a drawing seen through the lens that took the picture: never sharper than the picture itself (s: how many of its pixels run into each other)
vec4 INK(vec2 u, float s){ vec2 dx = pr(p + vec2(1., 0.)) - pr(p), dy = pr(p + vec2(0., 1.)) - pr(p); vec4 c = vec4(0.); float w = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { float k = (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); vec2 q = u + (dx * float(i) + dy * float(j)) * .42 * s; vec4 g = textureGrad(ink, q, dx * .6 * s, dy * .6 * s); if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) g = vec4(0.); c += g * k; w += k; } return c / w; }   // (the drawing is premultiplied)
vec3 lamps(vec2 m){ vec3 e = vec3(0.); for (int i = 0; i < nl; i++) { vec3 r = vec3(m - lp[i].xy, -lp[i].z); float d2 = dot(r, r), d = sqrt(d2); vec3 q = r / d; float c = lp[i].z / d, a = dot(q, normalize(ld[i].xyz)); e += lc[i] * c / d2 * smoothstep(ld[i].w, ld[i].w + .30, a); } return e; }   // hooded lamps in front of a wall: where they hang (meters), which way they look, how wide
float rimf(){ vec2 d = min(t, 1. - t) * B.zw; return smoothstep(0., 9., min(d.x, d.y)); }   // nothing ends at the edge of its little picture
vec3 thrown(){ return sc.w > 1.5 ? lin(texture(tG, t).rgb) * sc.z : vec3(0.); }
float edge(vec2 u, vec2 w){ vec2 d = min(u, 1. - u) / w; return clamp(min(d.x, d.y) + .5, 0., 1.); }
void main(){
  vec2 u = pr(p), px = vec2(length(pr(p + vec2(1., 0.)) - u) , length(pr(p + vec2(0., 1.)) - u)); px = vec2(abs(pr(p + vec2(1., 0.)).x - u.x) + abs(pr(p + vec2(0., 1.)).x - u.x), abs(pr(p + vec2(1., 0.)).y - u.y) + abs(pr(p + vec2(0., 1.)).y - u.y));
  vec3 L = PIC(p), S = SFT(p), c = L; float a = 0., front = texture(msk, t).r; vec2 m = u * M;
  if (mode == 0 && W.z > 0.) u += px * W.z * vec2(nz(p * vec2(.10, .16) + Z.z * .6) - .5, (nz(p * vec2(.07, .22) + 40. - Z.z * .5) - .5) * .8);   // under water
  if (mode == 0 || mode == 1) {   // paint, burn
    float ar = texture(msk, t).g * rimf(); vec3 L2 = (PIC(p) * 2. + PIC(p + vec2(.9, 0.)) + PIC(p - vec2(.9, 0.)) + PIC(p + vec2(0., .7)) + PIC(p - vec2(0., .7))) / 6., Sd = S + .0012; float det = clamp((lum(L2) + .0012) / lum(Sd), .25, 2.4); vec3 rel = mix(vec3(det), (L2 + .0012) / Sd, .22); det = mix(det, 1., ev.w); vec3 E = mix(S, ev.rgb, ev.w) / aS; E = mix(E, vec3(lum(E)) * vec3(1.03, 1., .93), nu); vec3 El = (lamps(m) + thrown() * X.y) * Z.y * ar; if (mode == 0) El += tint * X.w * Z.y * edge(u, px * 2.);   /* X.w: a lamp behind it (paper) */   /* the lamps show what was nearly black: its color noise would come up with it, so the grain is taken from the light, not from the colors */ vec4 k = INK(u, mode == 0 ? 1.25 : 1.05); float cov = k.a; vec3 col = k.a > .004 ? lin(k.rgb / k.a) : vec3(0.);
    vec3 As = aS * clamp(rel, .3, 2.4);
    if (mode == 0) {
      float n = fb(m * 2.1) * .34 + fb(m * 11.) * .30 + fb(vec2(m.x * 13., m.y * .9)) * .22 + (1. - clamp(abs(det - 1.) * 1.6, 0., 1.)) * .14, thr = W.x * .86; cov *= mix(1., smoothstep(thr - .13, thr + .10, n), min(1., W.x * 3.)) * W.w; cov *= mix(1., smoothstep(2.0, 1.15, det), .5 * step(.01, W.x));
      vec3 Ap = col * mix(1., clamp(det, .45, 1.7), W.y) * (.86 + .28 * fb(m * 5. + 40.)); As = mix(As, Ap, cov);
    } else {   // burnt: black in the middle, brown and scorched round it, a bright lower edge where the light from above catches the cut
      vec4 h = INK(u, 5.), up = INK(u - vec2(0., .9) * px, 1.05), dn = INK(u + vec2(0., .9) * px, 1.05); float sc = clamp(h.a * 1.35, 0., 1.) * (.55 + .6 * fb(m * 9.)), n = fb(vec2(m.x * 2.2, m.y * 26.)) * .6 + fb(m * 14.) * .4; float deep = cov * smoothstep(W.x * .55 - .1, W.x * .55 + .16, n + .12 * (1. - det));
      As *= mix(vec3(1.), vec3(.40, .27, .19), sc * .85); As = mix(As, vec3(.0085, .0065, .0055) * mix(1., det, .7), deep * W.w); float lit = clamp(up.a - dn.a, 0., 1.) * (1. - cov * .6); As *= 1. + lit * 1.1 * X.x; As *= 1. - clamp(dn.a - up.a, 0., 1.) * .35 * X.x; }
    float n0 = clamp(k.a * 4. + (mode == 1 ? INK(u, 5.).a * 4. : 0.), 0., 1.); c = As * El + mix(L, As * E, n0); float infl = max(clamp(k.a * 4. + (mode == 1 ? INK(u, 5.).a * 4. : 0.), 0., 1.), smoothstep(.002, .02, lum(aS * El))); if (sc.w > 1.5) { float sh = mix(1., texture(tU, t).g, ar); c *= mix(1., sh, .9); a = max(a, smoothstep(.995, .95, sh)); } a = infl; }
  else if (mode == 2) {   // a lit box: the picture's own white panel, letters in front of it
    vec4 k = INK(u, .95); vec3 col = k.a > .004 ? lin(k.rgb / k.a) : vec3(0.); float n1 = INK(u, 7.).a, n2 = INK(u, 16.).a, in1 = edge(u, px);
    vec3 pan = L * mix(X.x, 1.04, Z.y); pan *= mix(vec3(1., .915, .765), vec3(1., .97, .91), Z.y); float tube = .93 + .07 * cos((u.y * X.w + .5) * 6.2832) ; pan *= mix(1., tube, .6) * (.95 + .08 * nz(u * vec2(9., 3.)));
    vec3 pav = pan * SFT(p) / max(L, vec3(.02)); vec3 veil = min(pav, pan * 1.2) * (.055 * (1. - n1) + .05 * (1. - n2) + .012); c = mix(pan, col * .5 + veil, k.a); a = in1; }
  else if (mode == 3) {   // a picture thrown on a wall far away, or a wall of lamps
    vec4 k = INK(u, X.z); vec3 col = lin(k.rgb / max(k.a, .004)); vec3 far = INK(u, 9.).rgb; vec2 q = abs(u - .5) * 2.; float in1 = edge(u, px); vec3 amb = tint * .012;
    vec3 em = (col * X.x * mix(.74, 1., Z.y) + lin(far) * .05 + amb) * (1. - .16 * dot(q, q) * .5); c = em * (.985 + .03 * nz(p * 1.7)); vec2 o2 = max(-u, u - 1.) / px; c = mix(vec3(.004, .006, .010), c, in1); a = clamp(2.1 - max(o2.x, o2.y), 0., 1.); }
  else if (mode == 5) {   // what a changed screen does to the light in front of it: tint is what it throws now, against the white that is in the picture
    float w = texture(ink, t).r; c = L * mix(vec3(1.), tint, w); a = min(1., w * 6.); }
  else if (mode == 8) {   // cut in stone, pressed into sand or snow. X.x: how deep, X.yz: from where the light comes, X.w: how much it glows inside
    float s = max(W.y, .8); vec4 k = INK(u, s); vec2 e = px * s * .75; float gx = INK(u + vec2(e.x, 0.), s).a - INK(u - vec2(e.x, 0.), s).a, gy = INK(u + vec2(0., e.y), s).a - INK(u - vec2(0., e.y), s).a, wide = INK(u, s * 3.).a, ar = texture(msk, t).g * rimf();
    float n = fb(m * 3.) * .5 + fb(m * 12.) * .5, cov = clamp(k.a, 0., 1.) * mix(1., smoothstep(W.x * .8 - .12, W.x * .8 + .12, n), min(1., W.x * 3.)); float sl = -(gx * X.y + gy * X.z) * X.x; vec3 El = lamps(m) * Z.y * ar, c0 = L + aS * clamp(lum(L) / max(lum(S), .0004), .4, 2.) * El;
    c = c0 * (1. + clamp(sl, -.75, 2.2)); c *= mix(1., tint.x, cov * W.w); if (X.w > 0.) {   // embers at the bottom of the cut: its upper wall stands in the way, crust floats on them, their light climbs out over the edges
      float h = smoothstep(.35, .95, k.a), dp = INK(u - vec2(0., px.y * 3.), s).a, dq = INK(u - vec2(px.x * 1.6, 0.), s).a, crust = smoothstep(.40, .62, fb(m * 9. + 3.) * .6 + fb(m * 26.) * .4 + .10 * sin(Z.z * .3)), hot = h * mix(.10, 1., dp * dq) * mix(1.15, .16, crust), out1 = INK(u, 6.).a, out2 = INK(u, 18.).a; float dt = clamp(lum(L) / max(lum(S), .0004), .3, 2.2);
      c += (mix(vec3(.85, .10, .012), vec3(1., .46, .10), clamp(hot, 0., 1.)) * hot * 1.1 + vec3(1., .26, .05) * (out1 * (1. - h) * .16 + out2 * .05) * dt) * X.w * Z.y; }
    a = max(clamp(wide * 6., 0., 1.), smoothstep(.002, .02, lum(aS * El))); if (X.w > 0.) a = max(a, smoothstep(.0, .06, INK(u, 18.).a) * rimf()); }
  else if (mode == 9) {   // tubes of light, or small lights, in front of a wall: they color what is behind them
    vec4 k = INK(u, .85), h1c = INK(u, 5.), h2 = INK(u, 14.), h3 = INK(u, 34.); float det = clamp(lum(L) / max(lum(S), .0004), .5, 1.8), g = Z.y * X.x; vec3 cl = lin(k.rgb / max(k.a, .004)), ha = (lin(h1c.rgb) * .9 + lin(h2.rgb) * 1.1 + lin(h3.rgb) * 1.3) * X.y; vec3 on = cl * 1.25 + vec3(lum(cl)) * .55, off = S * .6 + .012;
    c = L + ha * g * mix(1., det, .8); c = mix(c, mix(off, on, clamp(g * 1.2, 0., 1.)) , clamp(k.a * 1.15, 0., 1.)); a = clamp(k.a * 2. + smoothstep(.0008, .008, lum(ha) * g), 0., 1.); }
  else if (mode == 10) {   // light thrown on fog, spray, water: only as much of it as there is to catch it
    float d = smoothstep(X.y, X.z, lum(S)); vec2 q = u + px * 2.5 * vec2(fb(p * .03 + Z.z * .08) - .5, fb(p * .035 + 9. - Z.z * .06) - .5) * 4.; vec4 k = INK(q, W.y); vec3 e = lin(k.rgb) * X.x * Z.y * d * (.55 + .9 * fb(p * vec2(.018, .05) + vec2(Z.z * .05, 0.))); c = L + e; a = smoothstep(.0008, .01, lum(e)); }
  else if (mode == 11) {   // a thing that shines by itself (a paper lantern), laid over the picture
    vec4 k = INK(u, .95); c = lin(k.rgb / max(k.a, .004)) * mix(X.y, X.x, Z.y); a = k.a; }
  else if (mode == 4) {   // it stands on the ground: its shadow, the light of its lamps in the grass
    float in1 = texture(ink, vec2(0.)).a * 0. + 1., gr = texture(msk, t).g; vec3 al = clamp(L / max(aS, vec3(.001)), 0., 1.); float sh = texture(tU, t).g; vec3 g = L * mix(1., sh, .85 * gr) + al * thrown() * X.y * Z.y * gr; c = g; a = clamp(max(smoothstep(.995, .95, sh), smoothstep(.001, .01, lum(al * thrown()))) * gr, 0., 1.) * in1; }
  else if (mode == 12) {   // the bulbs that are in the picture already: each its own switch. red: how far this one is on, green: a bulb, blue: the tin between them in the light of its neighbours
    vec4 k = texture(ink, t); float on = k.g > .02 ? clamp(k.r / k.g, 0., 1.4) : 0.; c = L * mix(1., mix(.34, 1.10, k.b), k.a); c = mix(c, mix(vec3(.150, .085, .032) * (k.b + .15) * (.55 + .9 * smoothstep(.2, 1., k.g)) + lum(S) * .06, L * 1.12 + vec3(.10, .07, .03) * on, clamp(on, 0., 1.)), clamp(k.g, 0., 1.)); a = max(k.a, k.g); }
  else if (mode == 7) {   // paper behind glass or on a wall: nothing of what was there before; aS and tint: how light white is there, at its head and its foot
    vec4 k = INK(u, 1.0); vec3 col = lin(k.rgb / max(k.a, .004)), e = mix(aS, tint, smoothstep(0., 1., u.y)); c = (col * .94 + .012) * e * (1. + X.x * Z.y) * (.94 + .12 * fb(m * 3.)); c += X.y * mix(S, vec3(lum(S)), .4) * smoothstep(.25, .0, abs(u.x + u.y * .35 - .55)); a = edge(u, px); }
  else if (mode == 6) {   // the same thing upside down in quiet water
    float dn = (p.y - B.y) / B.w, am = .6 + 2.2 * dn; vec2 r = vec2(nz(vec2(p.x * .07, p.y * .42 + Z.z * .5)) + nz(vec2(p.x * .16 + 7., p.y * .95 - Z.z * .8)) * .6 - .8, nz(vec2(p.x * .05 + 31., p.y * .33 + Z.z * .4)) - .5) * am; vec2 q = u + vec2(r.x * px.x * 1.5, r.y * px.y * 2.2); vec4 k = INK(q, 2.2 + dn * 2.); vec3 em = lin(k.rgb / max(k.a, .004)); c = L * .55 + em * X.x * mix(1.15, .75, dn); a = k.a * (.62 + .34 * nz(vec2(p.x * .09, p.y * .8))); }
  a *= 1. - front;
  if (sc.w > .5) {   // the thing itself, in front of everything
    vec3 q = texture(tU, t).rgb; float al = q.b; if (al > .003) { vec3 e = lin(texture(tA, t).rgb) * sc.x, l = lin(texture(tL, t).rgb) * sc.y; vec3 th = e + l * Z.y * X.z; if (mode == 4 && q.r > .003) { vec4 k = INK(u + (dK > 0. ? (texture(tD, t).rg * 255. - 128.) / 127. * dK : vec2(0.)), .9); vec3 pn = k.a > .004 ? lin(k.rgb / k.a) : vec3(.5); th *= mix(vec3(1.), pn * (.93 + .10 * fb(m * 3.)), q.r); } float b = al * (1. - front); c = (c * a * (1. - b) + th * (1. - front)) / max(a * (1. - b) + b, .0001); a = a * (1. - b) + b; } }
  o = vec4(enc(c), a);
}`;
const lum = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
// four corners of the picture (from the upper left, clockwise) -> the way from picture pixels to 0..1 across the sign
function solve(M, b) { const n = b.length; for (let i = 0; i < n; i++) { let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[m][i])) m = r; [M[i], M[m]] = [M[m], M[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let r = i + 1; r < n; r++) { const f = M[r][i] / M[i][i]; for (let k = i; k < n; k++) M[r][k] -= f * M[i][k]; b[r] -= f * b[i]; } } const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x; }
function homo(from, to) { const M = [], b = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); M.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }); return [...solve(M, b), 1]; }
const UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]], at = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
function create() {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, V)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
  const U = {}; for (let i = 0, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(P, i).name; U[k.replace('[0]', '')] = gl.getUniformLocation(P, k); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'), views = new Map();
  function tex(src, { mip = true, pre = false } = {}) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); an && gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); } return t; }
  const S = { gl, views,
    view(id, img) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, c = document.createElement('canvas'); c.width = w / 2 | 0; c.height = h / 2 | 0; const x = c.getContext('2d'); x.filter = 'blur(4px)'; x.drawImage(img, 0, 0, c.width, c.height); const v = { w, h, img, pic: tex(img, { mip: false }), soft: tex(c, { mip: false }) }; views.set(id, v); return v; },
    free(id) { const v = views.get(id); if (v) { gl.deleteTexture(v.pic); gl.deleteTexture(v.soft); views.delete(id); } },
    // the light of a surface as a whole, from its corners inward
    mean(id, q) { const v = views.get(id), key = q.join(); v.even ||= {}; if (v.even[key]) return v.even[key]; const xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v.img, x0, y0, w, h, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data, h2 = homo(q, UNIT), L = []; for (let j = 0; j < 48; j++) for (let i = 0; i < 48; i++) { const [a, b] = at(h2, x0 + (i + .5) / 48 * w, y0 + (j + .5) / 48 * h); if (a > 0 && a < 1 && b > 0 && b < 1) { const k = (j * 48 + i) * 4, r = [d[k], d[k + 1], d[k + 2]].map(t => (t / 255) ** 2.2); L.push([lum(...r), ...r]); } } L.sort((a, b) => a[0] - b[0]); const m = L.slice(L.length * .2 | 0, L.length * .7 | 0), s = [1, 2, 3].map(k => m.reduce((a, r) => a + r[k], 0) / Math.max(1, m.length)); return v.even[key] = s; },
    // one face of a sign: q = the four corners, ink = the drawing on it
    face(id, f, ink, o = {}) {
      const v = views.get(id), K = o.K || 2, [bx, by, bw, bh] = f.box, W = Math.round(bw * K), H = Math.round(bh * K); if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const made = [], bind = (n, name, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U[name] ?? null, n); };
      const mk = document.createElement('canvas'); mk.width = W; mk.height = H; { const x = mk.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); } if (f.front) { const x = mk.getContext('2d'); x.filter = `blur(${.55 * K}px)`; x.scale(K, K); x.translate(-bx, -by); x.fillStyle = '#f00'; for (const g of f.front) { x.beginPath(); g.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); } }
      { const x = mk.getContext('2d'); x.setTransform(K, 0, 0, K, -bx * K, -by * K); x.globalCompositeOperation = 'lighter'; x.filter = `blur(${(f.soft ?? 4) * K}px)`; x.fillStyle = '#0f0'; for (const g of f.ground || [[[-9, -9], [9e3, -9], [9e3, 9e3], [-9, 9e3]]]) { x.beginPath(); g.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); } if (f.not) { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#f0f'; for (const g of f.not) { x.beginPath(); g.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); } } }
      const tm = tex(mk, { mip: false }); made.push(tm); const ti = ink ? tex(ink, { pre: f.kind !== 'bulbs' }) : tm; if (ink) made.push(ti);
      bind(0, 'pic', v.pic); bind(1, 'sft', v.soft); bind(2, 'ink', ti); bind(3, 'msk', tm); const h = homo(f.quad || [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]], UNIT);
      const bt = f.built && o.things && o.things[f.built]; if (bt) for (const [i, n] of [[4, 'a'], [5, 'l'], [6, 'g'], [7, 'u'], [8, 'd']]) if (bt[n]) { const q = tex(bt[n], { mip: false }); made.push(q); bind(i, 't' + n.toUpperCase(), q); }
      if (!bt || !bt.g) bind(6, 'tG', tm); if (!bt) { bind(4, 'tA', tm); bind(5, 'tL', tm); bind(7, 'tU', tm); } if (!bt || !bt.d) bind(8, 'tD', tm); gl.uniform1f(U.dK, bt && bt.j.d || 0); gl.uniform4f(U.sc, bt ? bt.j.a : 0, bt ? bt.j.l : 0, bt ? bt.j.g || 0 : 0, bt ? bt.g ? 2 : 1 : 0);
      gl.uniform2f(U.A, v.w, v.h); gl.uniformMatrix3fv(U.Q, false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]); gl.uniform4f(U.B, bx, by, bw, bh); gl.uniform4f(U.Z, K, o.on ?? 0, o.t || 0, f.seed || 0); gl.uniform4fv(U.W, f.wear || [0, 0, 0, 1]); gl.uniform4fv(U.X, f.x || [1, 1, 1, 1]); gl.uniform2fv(U.M, f.size || [1, 1]); gl.uniform2fv(U.bd, f.bend || [0, 0]); gl.uniform1f(U.nu, f.neutral || 0); gl.uniform4fv(U.ev, f.even ? [...S.mean(id, f.quad), f.even] : [0, 0, 0, 0]); gl.uniform3fv(U.aS, f.albedo || [.2, .2, .2]); gl.uniform3fv(U.tint, o.tint || f.tint || [1, 1, 1]); gl.uniform1i(U.mode, { paint: 0, burn: 1, box: 2, screen: 3, built: 4, spill: 5, mirror: 6, print: 7, carve: 8, neon: 9, light: 10, lit: 11, bulbs: 12 }[f.kind]);
      const L = f.lamps || []; gl.uniform1i(U.nl, L.length); L.forEach((l, i) => { gl.uniform4f(gl.getUniformLocation(P, `lp[${i}]`), l.at[0], l.at[1], l.at[2], 0); gl.uniform4f(gl.getUniformLocation(P, `ld[${i}]`), ...(l.to || [0, .3, -1]), l.wide ?? .1); gl.uniform3f(gl.getUniformLocation(P, `lc[${i}]`), ...(l.color || [1, .60, .28]).map(k => k * l.power)); });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); for (const t of made) gl.deleteTexture(t); const e = gl.getError(); if (e) throw Error('gl ' + e);
      const r = document.createElement('canvas'); r.width = W; r.height = H; r.getContext('2d').drawImage(cv, 0, 0); return r; } };
  return S;
}
window.TownSigns = { create, homo, at, UNIT };
})();
