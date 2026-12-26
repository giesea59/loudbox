/* draw.js: draws the land of the town menu. town.js holds the camera and the hand, land.js says what is where, life.js moves things in it.

   The land is a ring of painted views side by side, all with the horizon in the same row. A view is one picture (<id>.webp) and what was found out about it:
     <id>-c.webp   up to three silhouettes, far to near (red: the hills and all before them, green: the city and all before it, blue: the front)
     <id>-b.webp   what lies behind those silhouettes
     <id>-m.webp   half the size: red is sky (over the horizon) or water (under it), green is a lamp or a lit window, blue a number of its own for every lamp
     <id>-g.webp   the light the lamps throw round themselves, small and soft
     <id>.json     how near every part of every layer is, 0 (the sky) to 1 (your feet)
   So the picture stands in layers like scenery on a stage: S(n) says how large something that near is drawn, and near things pass faster than far ones.

   const D = TownDraw.create({ canvas, base: 'town/', ring: ['1-town', …], life: TOWN_LIFE });    null when the graphics can't do it
   await D.load(id, now)   D.has(id)   D.free(id)   D.frame(c)   D.near(id, x, y)   D.destroy()
   c = { u, v, z, T, w, h, dpr, t, dt, night, pale, beat, calm, dim, lit: { id: [[x, y, rx, ry, how much], …] } }     u, v: what the window's middle looks at, in pixels of the pictures; z: window
   pixels per picture pixel; T: how far the eye has gone in (.1 at rest) */
(() => {
const S = (c, n) => c.z * (1 - c.T * .45) / (1 - c.T * n);
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/* What every drawn thing shares: the clock, the music, the light of the hour, the places that are lit up. life.js's own shaders get this too */
const SHARED = `
uniform vec4 A;      // width, height, the horizon's row, how many silhouettes
uniform vec4 T;      // seconds, night 0..1, pale morning 0..1, how much sharper
uniform vec4 M;      // bass, kick, level, moving at all
uniform vec4 D;      // how far the rest steps back, how much the places breathe, window pixels per picture pixel, how much of it is there
uniform float U0;    // where this view begins in the ring
uniform int nL; uniform vec4 L[24]; uniform float Lk[24];
uniform sampler2D nzT;
uint h1(uvec2 q){ q = q * 1597334677u ^ q.yx * 3812015801u; uint n = (q.x ^ q.y) * 1597334677u; return n ^ (n >> 15u); }
float h01(ivec2 p){ return float(h1(uvec2(p + 32768)) >> 8u) / 16777215.; }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return textureLod(nzT, (i + f + .5) / 256., 0.).r; }
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
float litAt(vec2 p){ float m = 0.; for (int i = 0; i < nL; i++) { vec4 e = L[i]; float d = length((p - e.xy) / e.zw); m = max(m, Lk[i] * smoothstep(1.7, .75, d)); } return m; }
// one lamp: it burns a little up and down in its own time, some go with the bass; late at night many windows are dark
float lampOf(float id){ float a = sin(T.x * (.35 + .9 * id) + id * 47.) * .07 + sin(T.x * (1.7 + id * 2.3) + id * 91.) * .03; return 1. + M.w * (a + (id > .4 ? M.x * .20 : 0.)); }
// c the color, la how much of a lamp it is, id its number, gl the light of the lamps round here, sky how much sky it is, lit whether the place is pointed at, br whether it is a place at all
vec3 finish(vec3 c, float la, float id, vec3 gl, float sky, float lit, float br){
  float k = T.y, on = step(.004, id);
  c *= 1. + la * (lampOf(id) - 1.) * on;
  c *= 1. + la * br * D.y * M.w * (.5 + .5 * sin(T.x * 1.15 + id * 5.)) * (.55 + M.x * .7);
  float warm = clamp((c.r - c.b) * 3.2, 0., 1.), own = clamp(la + lum(gl) * 5. + warm * .8, 0., 1.);
  vec3 dark = mix(vec3(1.), vec3(.30, .39, .60), k * (1. - own)); vec3 nsky = vec3(.36, .52, .95) * (lum(c) * .42 + .006);
  c = mix(c * dark, mix(c, nsky, k), sky);
  c *= 1. - la * on * step(id, k * .5) * .82 * (1. - lit);
  float g = lum(c); vec3 morn = mix(vec3(g), c, .68) * vec3(1.30, 1.36, 1.46) + vec3(.030, .038, .052); c = mix(c, morn * (1. - la * .18), T.z);
  vec3 up = c * (1.22 + 3.6 * gl) + c * la * 1.1; float m = max(up.r, max(up.g, up.b)); up *= m > .72 ? (.72 + .28 * (1. - exp(-(m - .72) / .28))) / m : 1.;
  c = mix(c * (1. - .42 * D.x * (1. - lit)), up, lit);
  return c;
}
vec3 grain(vec3 c){ uvec2 q = uvec2(gl_FragCoord.xy); float a = float(h1(q + uint(int(T.x * 24.) * 7919)) >> 8u) / 16777215., b = float(h1(q.yx + 911u + uint(int(T.x * 24.) * 104729)) >> 8u) / 16777215.; return c + (a + b - 1.) * 2. / 255.; }
`;
const VS = HEAD + `layout(location=0) in vec3 a; uniform vec4 C; uniform vec4 F; out vec2 p;
void main(){ float w = 1. - C.w * a.z, s = C.z * (1. - C.w * .45) / w; vec2 q = vec2((a.x + C.x) * s, (a.y - C.y) * s) / F.xy; p = a.xy; gl_Position = vec4(q.x * w, -q.y * w, 0., w); }`;
const FS = HEAD + SHARED + `
in vec2 p; out vec4 o; uniform float K; uniform sampler2D pic, beh, cut, msk, glw, plm;
// the stars: whole numbers for dice, one star to a cell, as large as a pixel or two of the window whatever the zoom
vec3 stars(vec2 q, float dens){ vec3 s = vec3(0.); float px = 1. / D.z;
  for (int i = 0; i < 2; i++) { float cs = i == 0 ? 17. : 43.; ivec2 c = ivec2(floor(q / cs)) + i * 771; float a = h01(c), b = h01(c + 4001), e = h01(c + 9111); if (a > dens * (i == 0 ? .34 : .42)) continue;
    vec2 at = (vec2(floor(q / cs)) + .2 + .6 * vec2(h01(c + 17), h01(c + 51))) * cs; float m = i == 0 ? .10 + .34 * b * b : .35 + .75 * b * b * b, r = px * (.62 + (i == 0 ? .1 : .42 * b)); float d = length(q - at) / r;
    float tw = 1. + M.w * .28 * sin(T.x * (1.1 + 2.4 * e) + e * 60.) * (.3 + b); s += mix(vec3(1., .84, .68), vec3(.74, .85, 1.), smoothstep(.15, .7, e)) * m * tw * exp(-d * d * .9); }
  return s; }
vec3 above(vec2 q, vec3 top){   // the sky over the picture, up to the zenith
  float h = clamp(-q.y / 1000., 0., 1.); vec3 c = top * mix(vec3(1.), vec3(.26, .30, .42), smoothstep(-.05, .95, h));
  vec2 r = vec2(q.x * .82 + q.y * .57, q.y * .82 - q.x * .57) / 1000.; float b = exp(-pow(fract(r.y * .55 + .3) * 3.2 - 1.6, 2.) * 2.2), f = nz(r * 5.) * .5 + nz(r * 11. + 7.) * .27 + nz(r * 23. + 3.) * .15 + nz(r * 47.) * .08, g = nz(r * 7. + 40.) * .6 + nz(r * 17. + 9.) * .4;
  c += vec3(.060, .070, .105) * b * smoothstep(.30, .78, f) * (.35 + .65 * smoothstep(.62, .35, g)) * smoothstep(0., .45, h); return c; }
vec3 at(sampler2D s, vec2 uv){ return texture(s, uv).rgb; }
void main(){
  vec2 uv = p / A.xy, px = 1. / A.xy; float k = K, n = A.w; vec3 ct = n > 0. && p.y > 0. ? texture(cut, uv).rgb : vec3(0.);
  float al = k < .5 ? 1. : smoothstep(.2, .8, k < 1.5 ? ct.r : k < 2.5 ? ct.g : ct.b); if (al < .004) discard;
  float nr = k > n - .5 ? 0. : k < .5 ? ct.r : k < 1.5 ? ct.g : ct.b, hid = smoothstep(.02, .3, nr);   // something nearer stands here: this layer shows what is behind it
  vec4 m = textureLod(msk, uv, 0.); float sky = p.y <= A.z + 1. ? m.r : 0., wat = p.y > A.z + 1. ? m.r * (1. - hid) : 0., la = m.g * (1. - hid), lit = nL > 0 ? litAt(p) : 0.; vec2 q = vec2(U0 + p.x, p.y);
  if (p.y < 0.) { sky = 1.; la = 0.; wat = 0.; }
  vec2 d = vec2(0.); float w = 0.;
  if (wat > .01 && M.w > 0.) {   // the water: waves that are long and flat, smaller toward the horizon, two going against each other
    float e = log2(max(p.y - A.z, 5.) / 1133.), l0 = floor(e), f = e - l0, s0 = exp2(l0), a0, a1; vec2 k0 = vec2(74. * s0, max(3.5, 13. * s0)), k1 = vec2(148. * s0, max(3.5, 26. * s0));
    a0 = nz(vec2(q.x / k0.x + T.x * .21, q.y / k0.y - T.x * .55)) + nz(vec2(q.x / k0.x * .73 - T.x * .17 + 31., q.y / k0.y * .81 - T.x * .38 + 9.)) - 1.;
    a1 = nz(vec2(q.x / k1.x + T.x * .21, q.y / k1.y - T.x * .55)) + nz(vec2(q.x / k1.x * .73 - T.x * .17 + 31., q.y / k1.y * .81 - T.x * .38 + 9.)) - 1.;
    w = mix(a0, a1, f) * wat * M.w; d = vec2(w * 11., w * 4.) * exp2(e);
  }
  vec3 c;
  if (sky > .5 && p.y < A.z) {
    vec3 top = textureLod(pic, vec2(uv.x, .035), 6.).rgb; if (p.y < 0.) c = above(q, top); else {
      float sb = textureLod(msk, uv, 4.).r, a = fract(T.x / 96.), b = fract(a + .5), am = M.w * 30. * (1.25 - uv.y * 3.) * smoothstep(.86, 1., sb); // the clouds go on slowly: two pictures of them take turns
      c = am < .2 ? at(pic, uv) : mix(at(pic, uv - vec2((b - .5) * am, 0.) * px), at(pic, uv - vec2((a - .5) * am, 0.) * px), 1. - abs(2. * a - 1.));
      c = mix(above(q, top), c, smoothstep(0., 150., p.y)); }
    float air = lum(c), h = 1. - p.y / A.z; c = finish(c, 0., 0., vec3(0.), 1., 0., 0.); float up = smoothstep(.15, 1.6, h);
    c += stars(q, mix(.10, 1., up) * (1. + T.y * .8)) * smoothstep(.30, .13, air) * smoothstep(.12, .7, h) * (1. + T.y * .5) * (1. - T.z * .75) * smoothstep(.5, 1., sky);
    if (nL > 0) c *= 1. + lit * 1.1;
    o = vec4(grain(c), 1.) * D.w; return;
  }
  vec2 s = uv + d * px; vec3 a = at(pic, s);
  if (T.w > 0.) { vec2 e = px * .75; vec3 b = at(pic, s + vec2(e.x, 0.)) + at(pic, s - vec2(e.x, 0.)) + at(pic, s + vec2(0., e.y)) + at(pic, s - vec2(0., e.y)); vec3 x = a - b * .25; a = max(a + clamp(x * T.w, -.07, .07), 0.); }   // larger than it was painted: its edges stay crisp
  c = hid > 0. ? mix(a, at(beh, uv), hid) : a;
  if (wat > .01) { float hi = smoothstep(.22, .75, max(c.r, max(c.g, c.b))); c *= 1. + w * (.42 + hi * 1.5); c += vec3(.020, .028, .042) * max(0., w) * (1. - T.y * .6); }
  vec3 g = texture(glw, uv).rgb * (1. - hid); g *= g * .9 + .25;
  c = finish(c, la, m.b, g, 0., lit, textureLod(plm, uv, 0.).r);
  o = vec4(grain(c), 1.) * al * D.w;
}`;
/* a piece that moves by itself: its own small picture, put anywhere in a view, turned round a point */
const PV = HEAD + `layout(location=0) in vec2 a; uniform vec4 C, F, R, O; uniform vec2 P; out vec2 t; out vec2 p;
void main(){ vec2 q = R.xy + a * R.zw; vec2 v = q - P; float cs = cos(O.z), sn = sin(O.z); v = vec2(v.x * cs - v.y * sn, v.x * sn + v.y * cs) * O.w + P + O.xy; float s = C.z * (1. - C.w * .45) / (1. - C.w * F.z); vec2 g = vec2((v.x + C.x) * s, (v.y - C.y) * s) / F.xy; t = a; p = q; gl_Position = vec4(g.x, -g.y, 0., 1.); }`;
const PF = HEAD + SHARED + `in vec2 t, p; out vec4 o; uniform sampler2D tex; uniform vec4 G;   // G: how much of it is a lamp, its number, more light, alpha
void main(){ vec4 c = texture(tex, t); if (c.a < .004) discard; float b = max(c.r, max(c.g, c.b)), la = G.x * smoothstep(.45, .8, b); vec3 r = finish(c.rgb, la, G.y, vec3(0.), 0., nL > 0 ? litAt(p) : 0., 0.) * G.z; float a = c.a * G.w * D.w; o = vec4(grain(r) * a, a); }`;

function create(o) {
  const cv = o.canvas, gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', desynchronized: false }); if (!gl) return null;
  const views = new Map(), ring = o.ring, pieces = new Map(), life = []; let dead = false, draws = 0, last = null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  function prog(v, f) { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); const P = { p, u: null, on() { if (!P.u) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const log = gl.getShaderInfoLog(a) + gl.getShaderInfoLog(b) + gl.getProgramInfoLog(p); if (gl.isContextLost()) return null; throw Error(log.slice(0, 900)); } gl.deleteShader(a); gl.deleteShader(b); P.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const m = gl.getActiveUniform(p, i).name; P.u[m.replace('[0]', '')] = gl.getUniformLocation(p, m); } } gl.useProgram(p); return P.u; } }; return P; }
  const land = prog(VS, FS), piece = prog(PV, PF);   // (both are made while the first picture is still being read)
  function tex(src, wrap, mip, w, h) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (src instanceof Uint8Array) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, src); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e && mip === 2) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return t; }
  const dice = new Uint8Array(65536); { let s = 20261; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d); s = Math.imul(s ^ s >>> 12, 0x297a2d39) + i | 0; s ^= s >>> 15; dice[i] = s >>> 9 & 255; } }
  const nzT = tex(dice, true, 0, 256, 256), none = tex(new Uint8Array(1), false, 0, 1, 1), quad = gl.createVertexArray(), qb = gl.createBuffer(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const get = async f => { const r = await fetch(o.base + f); if (!r.ok) throw Error(f + ' ' + r.status); return r; }, bmp = async f => createImageBitmap(await (await get(f)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), breath = () => new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  /* A layer is a net of points, each with its nearness; the parts nothing is ever seen of aren't in it. The far one goes on upward: the sky over the picture */
  function net(J, k) {
    const [gx] = J.grid, ys = J.ys, N = J.near[k], v = [], f = [], fine = 2, rows = []; for (let j = 0; j < ys.length - 1; j++) for (let q = 0; q < fine; q++) rows.push([j, q / fine]); rows.push([ys.length - 2, 1]); const cols = gx * fine, row = (j, a, i) => { const x = i / fine, x0 = Math.min(gx - 1, Math.floor(x)), b = x - x0, g = r => N[r * (gx + 1) + x0] * (1 - b) + N[r * (gx + 1) + x0 + 1] * b; return g(j) * (1 - a) + g(j + 1) * a; };
    const use = rows.filter(([j, a]) => { const y = ys[j] + (ys[j + 1] - ys[j]) * a; return y >= J.rows[k] - 60 && y <= J.ends[k] + 60; }); if (!k) use.unshift([-1, 0]);
    for (const [j, a] of use) for (let i = 0; i <= cols; i++) v.push(i / cols * J.w, j < 0 ? -1500 : ys[j] + (ys[j + 1] - ys[j]) * a, j < 0 ? 0 : row(j, a, i));
    const w = cols + 1; for (let j = 0; j < use.length - 1; j++) for (let i = 0; i < cols; i++) { const q = j * w + i; f.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const va = gl.createVertexArray(), b = gl.createBuffer(), e = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(f), gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, b, e, n: f.length };
  }
  /* reads a view and gives it to the card, one picture at a time so that a drift doesn't stumble (now: all at once, for the first one) */
  function load(id, now) {
    const had = views.get(id); if (had) return had.wait; const V = { id, ok: false, t: {} }; views.set(id, V);
    V.wait = (async () => {
      const J = V.J = await (await get(id + '.json')).json(), P = [['pic', '', 2], ['msk', '-m', 1], ['glw', '-g', 0]]; if (J.cuts) P.push(['cut', '-c', 1], ['beh', '-b', 1]);
      const B = P.map(p => bmp(id + p[1] + '.webp')); B.forEach(b => b.catch(() => {}));
      for (let i = 0; i < P.length; i++) { const b = await B[i]; if (dead || views.get(id) !== V) { b.close(); continue; } if (!now) await breath(); if (dead || views.get(id) !== V) { b.close(); continue; } if (P[i][0] === 'cut') V.map = small(b, J); V.t[P[i][0]] = tex(b, false, P[i][2]); b.close(); }
      if (dead || views.get(id) !== V) { drop(V); return false; } V.net = J.near.map((_, k) => net(J, k));
      for (const L of o.life || []) if (L.view === id) try { const x = await L.make(kit(V)); if (dead || views.get(id) !== V) { x && x.free && x.free(); return false; } if (x) (V.life || (V.life = [])).push({ ...x, layer: L.layer || 0 }); } catch (e) { console.warn('town: ' + L.id + ': ' + e.message); }
      V.ok = true; return true;
    })(); V.wait.catch(() => { if (views.get(id) === V) views.delete(id); drop(V); }); return V.wait;
  }
  // which layer is in front at a point: a small copy of the silhouettes, for the hand
  function small(b, J) { const c = document.createElement('canvas'), w = c.width = 336, h = c.height = Math.round(336 * J.h / J.w), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, w, h); return { w, h, d: x.getImageData(0, 0, w, h).data }; }
  function near(id, x, y, layer) { const V = views.get(id), J = V && V.J; if (!J) return y > 379 ? (y - 379) / 1133 * .8 : 0; let k = layer; if (k == null) { k = 0; if (V.map && y > 0) { const m = V.map, i = (Math.min(m.h - 1, Math.max(0, y / J.h * m.h | 0)) * m.w + Math.min(m.w - 1, Math.max(0, x / J.w * m.w | 0))) * 4; for (let c = 0; c < J.cuts; c++) if (m.d[i + c] > 127) k = c + 1; } }
    const [gx] = J.grid, ys = J.ys, N = J.near[Math.min(k, J.near.length - 1)], a = Math.max(0, Math.min(gx - .001, x / J.w * gx)), i = Math.floor(a), u = a - i; let j = 0; while (j < ys.length - 2 && ys[j + 1] < y) j++; const b = Math.max(0, Math.min(1, (y - ys[j]) / (ys[j + 1] - ys[j]))), g = r => N[r * (gx + 1) + i] * (1 - u) + N[r * (gx + 1) + i + 1] * u; return g(j) * (1 - b) + g(j + 1) * b; }
  function drop(V) { for (const k in V.t) gl.deleteTexture(V.t[k]); V.t = {}; if (V.plm) gl.deleteTexture(V.plm); V.plm = null; for (const n of V.net || []) { gl.deleteVertexArray(n.va); gl.deleteBuffer(n.b); gl.deleteBuffer(n.e); } V.net = null; for (const x of V.life || []) if (x.free) x.free(); V.life = null; V.ok = false; }
  function free(id) { const V = views.get(id); if (!V) return; views.delete(id); drop(V); }
  // the places of a view: where the lamps breathe. list = [[x, y, rx, ry], …]
  function spots(id, list) { const V = views.get(id); if (!V || !V.J) return; if (V.plm) gl.deleteTexture(V.plm); const w = 336, h = 189, d = new Uint8Array(w * h), kx = V.J.w / w, ky = V.J.h / h; for (const [x, y, rx, ry] of list) { const a = Math.max(rx, 14) * 1.25, b = Math.max(ry, 12) * 1.25; for (let j = Math.max(0, (y - b) / ky | 0); j <= Math.min(h - 1, (y + b) / ky + 1); j++) for (let i = Math.max(0, (x - a) / kx | 0); i <= Math.min(w - 1, (x + a) / kx + 1); i++) { const q = Math.hypot((i * kx - x) / a, (j * ky - y) / b), s = Math.max(0, Math.min(1, (1.15 - q) / .5)); d[j * w + i] = Math.max(d[j * w + i], 255 * s); } } V.plm = tex(d, false, 0, w, h); }
  function shared(u, V, c) {
    const J = V.J, b = c.beat, l = c.lit && c.lit[V.id] || [], n = Math.min(24, l.length); gl.uniform4f(u.A, J.w, J.h, J.hz, J.cuts); gl.uniform4f(u.T, c.t % 9600, c.night || 0, c.pale || 0, Math.max(0, Math.min(.85, (c.z * c.dpr - .92) * 1.5))); gl.uniform4f(u.M, b ? b.bass : 0, b ? b.kick : 0, b ? b.level : 0, c.calm ? 0 : 1); gl.uniform4f(u.D, c.dim || 0, c.breathe == null ? 1 : c.breathe, c.z * c.dpr, 1); gl.uniform1f(u.U0, ring.indexOf(V.id) * J.w); gl.uniform1i(u.nL, n);
    if (n) { gl.uniform4fv(u.L, l.slice(0, n).flatMap(e => [e[0], e[1], Math.max(e[2], 12), Math.max(e[3], 10)])); gl.uniform1fv(u.Lk, l.slice(0, n).map(e => e[4])); } gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, nzT); gl.uniform1i(u.nzT, 7);
  }
  /* what a moving thing in life.js gets: gl, the view's sizes, prog(vertex, fragment) and SHARED for shaders of its own, and put(): one of the view's cut-out pieces, moved and turned.
     load(name) reads town/<view>-<name>.webp once; at = [x, y, w, h] in pixels of the view (the piece's own place is J.pieces[name]) */
  function kit(V) { return { gl, id: V.id, J: V.J, HEAD, SHARED, S, prog, near: (x, y, k) => near(V.id, x, y, k), async load(name) { const b = await bmp(`${V.id}-${name}.webp`); if (dead) { b.close(); throw Error('closed'); } const t = tex(b, false, 1); b.close(); return t; }, drop: t => gl.deleteTexture(t),
    put(c, off, t, at, m = {}) { const u = piece.on(); if (!u) return; shared(u, V, c); gl.uniform4f(u.C, off, c.v, c.z, c.T); gl.uniform4f(u.F, c.w / 2, c.h / 2, m.near == null ? 0 : m.near, 0); gl.uniform4f(u.R, ...at); gl.uniform4f(u.O, m.x || 0, m.y || 0, m.turn || 0, m.size || 1); gl.uniform2f(u.P, ...(m.pivot || [at[0] + at[2] / 2, at[1] + at[3] / 2])); gl.uniform4f(u.G, m.lamp || 0, m.id || .5, m.light || 1, m.alpha == null ? 1 : m.alpha); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u.tex, 0); gl.bindVertexArray(quad); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }; }
  // where view number i begins, seen from the camera (the short way round when the ring is closed)
  const offset = (i, c, W) => { let d = i * W - c.u; if (o.closed) { const R = ring.length * W; d -= Math.round((d + W / 2) / R) * R; } return d; };
  const inSight = (c, i, more = 0) => { const W = 2688, d = offset(i, c, W), half = c.w / 2 / S(c, 0) + more; return d < half && d + W > -half; };
  function frame(c) {
    if (dead || gl.isContextLost()) return 0; const w = Math.max(2, Math.round(c.w * c.dpr)), h = Math.max(2, Math.round(c.h * c.dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); let n = 0; draws++; last = c;
    const list = []; ring.forEach((id, i) => { const V = views.get(id); if (V && V.ok && inSight(c, i)) list.push([V, offset(i, c, V.J.w)]); }); if (!list.length) { gl.clearColor(.03, .045, .08, 1); gl.clear(gl.COLOR_BUFFER_BIT); return 0; }
    if (list.length && !o.closed) { gl.clearColor(.03, .045, .08, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    for (let k = 0; k < 4; k++) for (const [V, off] of list) {   // far to near, all views of a layer before the next layer: what stands at an edge covers what is behind it in both
      if (k >= V.J.near.length) continue; const u = land.on(); if (!u) return 0; shared(u, V, c); gl.uniform4f(u.C, off, c.v, c.z, c.T); gl.uniform4f(u.F, c.w / 2, c.h / 2, 0, 0); gl.uniform1f(u.K, k);
      ['pic', 'beh', 'cut', 'msk', 'glw'].forEach((q, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, V.t[q] || none); gl.uniform1i(u[q], i); }); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, V.plm || none); gl.uniform1i(u.plm, 5);
      if (k) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); gl.bindVertexArray(V.net[k].va); gl.drawElements(gl.TRIANGLES, V.net[k].n, gl.UNSIGNED_SHORT, 0); n++;
      for (const x of V.life || []) if (x.layer === k) { x.draw(c, off); n++; }
    }
    gl.bindVertexArray(null); return n;
  }
  function destroy() { if (dead) return; dead = true; for (const id of [...views.keys()]) free(id); for (const t of [nzT, none]) gl.deleteTexture(t); gl.deleteProgram(land.p); gl.deleteProgram(piece.p); gl.deleteBuffer(qb); gl.deleteVertexArray(quad); const e = gl.getExtension('WEBGL_lose_context'); if (e && !gl.isContextLost()) { cv.dataset.gone = 1; e.loseContext(); } }
  return { gl, load, free, near, spots, frame, destroy, offset, inSight, has: id => !!(views.get(id) && views.get(id).ok), asked: id => views.has(id), J: id => { const V = views.get(id); return V && V.J; }, count: () => draws, kinds: () => views.size };
}
window.TownDraw = { create, S };
})();
