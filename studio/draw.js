/* studio/draw.js: puts a picture of the project together on the graphics card. The preview and the worker that makes the finished file use this very same
   code, so they show the same.

   Everything is laid over each other in linear light (half the light is half the number) with 16 bits a color, and only at the very end turned into what a
   screen or a file wants, with a noise of one step so that soft skies don't break into bands. Colors are premultiplied with their opacity. */
import { FX, JOINS } from './fx.js';
import { knob, value } from './model.js';
const VERT = `#version 300 es
in vec2 p; out vec2 uv; uniform vec4 box; uniform vec2 rot, frame; uniform float flip;
void main() { vec2 q = p - .5, g = q * (box.zw + 2.); vec2 m = box.xy + vec2(g.x * rot.x - g.y * rot.y, g.x * rot.y + g.y * rot.x); uv = q * (box.zw + 2.) / box.zw + .5; vec2 c = m / frame * 2. - 1.; gl_Position = vec4(c.x, c.y * flip, 0, 1); }`;
const FULL = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; in vec2 uv; out vec4 o;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((max(c, 0.) + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 dis(vec3 c) { c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(max(c, 1e-7), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
uint h3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v.x ^ v.z; }
float grain(uvec3 v) { return float(h3(v) >> 8u) / 16777216. - .5; }
`;
// a clip's own picture: turned as the camera was held, cropped, smooth when it's enlarged, its edges soft by one pixel
const LAYER = HEAD + `uniform sampler2D T; uniform vec2 tex; uniform int turn, mode; uniform vec4 crop; uniform float op, big;
vec2 way(vec2 u) { return turn == 1 ? vec2(u.y, 1. - u.x) : turn == 2 ? 1. - u : turn == 3 ? vec2(1. - u.y, u.x) : u; }
vec4 cubic(vec2 u) { vec2 s = u * tex, c = floor(s - .5) + .5, f = s - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / tex, b = (c + w2 / w) / tex, d = (c + 2.) / tex;
  return max(vec4(0), textureLod(T, vec2(b.x, a.y), 0.) * (w.x * w0.y) + textureLod(T, vec2(a.x, b.y), 0.) * (w0.x * w.y) + textureLod(T, b, 0.) * (w.x * w.y) + textureLod(T, vec2(d.x, b.y), 0.) * (w3.x * w.y) + textureLod(T, vec2(b.x, d.y), 0.) * (w.x * w3.y)) / ((w.x * w0.y) + (w0.x * w.y) + (w.x * w.y) + (w3.x * w.y) + (w.x * w3.y)); }
void main() { vec2 e = fwidth(uv), lo = crop.xy, hi = 1. - crop.zw, d = min(uv - lo, hi - uv) / e; float in1 = clamp(d.x + .5, 0., 1.) * clamp(d.y + .5, 0., 1.); if (in1 <= 0.) discard; vec2 u = way(clamp(uv, lo + e * .5, hi - e * .5));
  vec4 c = big > .5 ? cubic(u) : texture(T, u); if (mode == 1) c = vec4(lin(c.rgb), 1.); else if (mode == 2) c = c.a > 0. ? vec4(lin(c.rgb / c.a) * c.a, c.a) : vec4(0); o = c * (op * in1); }`;
const SCREEN = HEAD + `uniform sampler2D T; uniform vec2 out2; uniform uint n; void main() { vec2 u = vec2(uv.x, 1. - uv.y); vec3 c = dis(texture(T, u).rgb); uvec2 q = uvec2(gl_FragCoord.xy); o = vec4(c + vec3(grain(uvec3(q, n * 3u)), grain(uvec3(q, n * 3u + 1u)), grain(uvec3(q, n * 3u + 2u))) / 255., 1); }`;
/* The finished picture as a file wants it: first all of its brightness, then its two colors at half the size, four bytes to a pixel of this target, in the
   order they go out in (yuv420p, BT.709, 16 to 235). The colors sit on the left of their two pixels, as H.264 has them. */
const YUV = HEAD + `uniform sampler2D T; uniform ivec2 out2; uniform uint n;
vec3 at(ivec2 q) { return dis(texelFetch(T, clamp(q, ivec2(0), out2 - 1), 0).rgb); }
float one(int i) { int W = out2.x, H = out2.y; uint k = uint(i); if (i < W * H) { vec3 c = at(ivec2(i % W, i / W)); return 16. + 219. * dot(c, vec3(.2126, .7152, .0722)) + grain(uvec3(k, n, 7u)); }
  i -= W * H; bool v = i >= W * H / 4; if (v) i -= W * H / 4; ivec2 q = ivec2(i % (W / 2), i / (W / 2)) * 2; vec3 c = vec3(0); for (int y = 0; y < 2; y++) c += at(q + ivec2(-1, y)) + 2. * at(q + ivec2(0, y)) + at(q + ivec2(1, y)); c /= 8.; float l = dot(c, vec3(.2126, .7152, .0722)); return 128. + 224. * (v ? (c.r - l) / 1.5748 : (c.b - l) / 1.8556) + grain(uvec3(k, n, 9u)); }
void main() { ivec2 q = ivec2(gl_FragCoord.xy); int i = (q.y * out2.x / 4 + q.x) * 4; o = floor(vec4(one(i), one(i + 1), one(i + 2), one(i + 3)) + .5) / 255.; }`;
const COPY = HEAD + 'uniform sampler2D T; uniform float op; void main() { o = texture(T, uv) * op; }';
// what the song does at a time (seconds of the timeline): see music() in sound.js. Quiet when there is none
const QUIET = { kick: 0, snare: 0, bass: 0, loud: 0, drop: 0 };
// the knobs of an effect d ticks into its clip: keyframes first, then what the music adds
export function knobsAt(e, x, d, music) { const o = {}; for (const k in e.knobs) { const q = e.knobs[k]; o[k] = value(x.p[k] ?? q.def, d); const f = x.follow; if (f && f.knob === k) o[k] = Math.max(q.min, Math.min(q.max, o[k] + (music?.[f.to] || 0) * f.amount)); } return o; }

export class Painter {
  constructor(canvas, lost) {
    this.cv = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }); if (!g) throw new Error('no WebGL2'); if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) throw new Error('no 16 bit colors'); this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.progs = new Map(); this.pool = []; this.texs = new Set(); this.W = 0; this.H = 0; this.quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.disable(g.DEPTH_TEST);
    this.onlost = e => { e.preventDefault(); e.stopPropagation(); this.gone = true; lost?.(); }; canvas.addEventListener('webglcontextlost', this.onlost);
  }
  size(w, h) { if (w === this.W && h === this.H) return; this.W = w; this.H = h; for (const t of this.pool) { this.g.deleteTexture(t.t); this.g.deleteFramebuffer(t.f); } this.pool = []; }
  prog(id, vert, frag) {
    let p = this.progs.get(id); if (p) return p; const g = this.g, mk = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); return x; }, v = mk(g.VERTEX_SHADER, vert), f = mk(g.FRAGMENT_SHADER, frag), q = g.createProgram(); g.attachShader(q, v); g.attachShader(q, f); g.bindAttribLocation(q, 0, 'p'); g.linkProgram(q); if (!g.getProgramParameter(q, g.LINK_STATUS)) { const say = g.getShaderInfoLog(f) || g.getShaderInfoLog(v) || g.getProgramInfoLog(q); throw new Error(`shader ${id}: ${say}`); } g.deleteShader(v); g.deleteShader(f);
    p = { q, u: {} }; for (let i = 0, n = g.getProgramParameter(q, g.ACTIVE_UNIFORMS); i < n; i++) { const a = g.getActiveUniform(q, i); p.u[a.name] = g.getUniformLocation(q, a.name); } this.progs.set(id, p); return p;
  }
  // the shaders a project will need, made before the moment they're needed in
  warm(names, joins) { for (const n of names) if (FX[n]) this.fxProg(n); for (const n of joins) if (JOINS[n]) this.joinProg(n); this.prog('layer', VERT, LAYER); this.prog('copy', FULL, COPY); }
  /* a texture out of a VideoFrame, an ImageBitmap or a canvas. Large ones get smaller copies of themselves, so that a big film shown small doesn't flicker */
  take(src, w, h, o = {}) {
    if (o.most && Math.max(w, h) > o.most) return this.less(src, w, h, o); const g = this.g; let t = this.spare?.pop(); if (!t) t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.alpha); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.generateMipmap(g.TEXTURE_2D); this.soft(g.LINEAR_MIPMAP_LINEAR); if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    const x = { t, w, h, turn: o.turn || 0, mode: o.alpha ? 2 : 1, dw: o.dw || w, dh: o.dh || h, bytes: w * h * 5.4, own: !!o.own }; this.texs.add(x); return x;
  }
  // the same, but no longer than o.most: a 4K film needs four times the memory and nobody sees it in the preview
  less(src, w, h, o) {
    const g = this.g, k = o.most / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k), a = this.take(src, w, h, { ...o, most: 0 }), t = g.createTexture(), f = this.small ||= g.createFramebuffer(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, Math.floor(Math.log2(Math.max(W, H))) + 1, g.RGBA8, W, H); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, W, H); this.over(false);
    const p = this.prog('copy', FULL, COPY); this.bind(p, { T: a.t }); g.uniform1f(p.u.op, 1); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); this.soft(g.LINEAR_MIPMAP_LINEAR); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, null, 0); this.texs.delete(a); g.deleteTexture(a.t); const x = { ...a, t, w: W, h: H, bytes: W * H * 5.4, once: true }; this.texs.add(x); return x;
  }
  soft(min) { const g = this.g; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, min); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }
  free(x) { if (!x || !this.texs.delete(x) || this.gone) return; if (x.once) { this.g.deleteTexture(x.t); return; } (this.spare ||= []).push(x.t); while (this.spare.length > 12) this.g.deleteTexture(this.spare.shift()); }
  target(w, h) { const g = this.g; let i = this.pool.findIndex(t => !t.busy && t.w === w && t.h === h), x = this.pool[i]; if (!x) { x = { w, h, t: g.createTexture(), f: g.createFramebuffer() }; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, x.t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, w, h); this.soft(g.LINEAR); g.bindFramebuffer(g.FRAMEBUFFER, x.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, x.t, 0); this.pool.push(x); while (this.pool.length > 14) { const k = this.pool.findIndex(t => !t.busy); if (k < 0) break; const y = this.pool.splice(k, 1)[0]; g.deleteTexture(y.t); g.deleteFramebuffer(y.f); if (y === x) return this.target(w, h); } } x.busy = true; return x; }
  into(x, clear = true) { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, x ? x.f : null); g.viewport(0, 0, x ? x.w : this.cv.width, x ? x.h : this.cv.height); if (clear) { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); } }
  bind(p, texs) { const g = this.g; g.useProgram(p.q); Object.keys(texs).forEach((k, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, texs[k]); if (p.u[k]) g.uniform1i(p.u[k], i); }); }
  over(on) { const g = this.g; if (on) { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); } else g.disable(g.BLEND); }
  fxProg(n) { const e = FX[n]; return this.prog('fx ' + n, FULL, HEAD + 'uniform sampler2D T; uniform vec2 size, px; uniform float time, seed, kick, snare, bass, loud, drop;' + Object.keys(e.knobs).map(k => `uniform float ${k};`).join('') + 'vec4 src(vec2 u) { return texture(T, u); }\n' + e.glsl + '\nvoid main() { o = fx(uv); }'); }
  joinProg(n) { const e = JOINS[n]; return this.prog('join ' + n, FULL, HEAD + 'uniform sampler2D A, B; uniform vec2 size; uniform float k, seed, kick, snare, bass, loud, drop;' + Object.keys(e.knobs || {}).map(q => `uniform float ${q};`).join('') + 'vec4 a(vec2 u) { return texture(A, vec2(u.x, u.y)); } vec4 b(vec2 u) { return texture(B, vec2(u.x, u.y)); }\n' + e.glsl + '\nvoid main() { o = join(uv, k); }'); }
  floats(p, o) { const g = this.g; for (const k in o) if (p.u[k]) g.uniform1f(p.u[k], o[k]); }

  /* One layer onto the target that's bound: { c: the clip, d: how far in it, x: its texture, n: which picture of the project }. Its place, in pixels of the frame, is
     what the handles in the preview draw too (see place). */
  layer(l, music) {
    if (!l || !l.x) return; const g = this.g, c = l.c, q = place(c, l.d, l.x, this.W, this.H); if (q.op <= 0 || q.w < .5 || q.h < .5) return; let t = l.x.t, tw = l.x.w, th = l.x.h, turn = l.x.turn, mode = l.x.mode, own = null; const on = (c.fx || []).filter(f => !f.off && FX[f.name]);
    if (on.length) {   // effects: the clip's picture by itself first, as large as it will be seen (never larger than it is), then one after the other
      const s = Math.min(1, Math.max(q.w, 16) / l.x.dw, 4096 / Math.max(l.x.dw, l.x.dh)), w = Math.max(2, Math.round(l.x.dw * s)), h = Math.max(2, Math.round(l.x.dh * s)); let a = this.target(w, h), b = null; this.into(a); this.over(false); this.quadOf({ t, tw, th, turn, mode, x: w / 2, y: h / 2, w, h, rx: 1, ry: 0, op: 1, crop: [0, 0, 0, 0] }, w, h, 1);
      for (const f of on) { b = this.target(w, h); this.into(b); const p = this.fxProg(f.name), pp = 1080 / this.H; this.bind(p, { T: a.t }); g.uniform2f(p.u.size, w, h); if (p.u.px) g.uniform2f(p.u.px, q.w ? this.H / 1080 / q.w : 0, q.h ? this.H / 1080 / q.h : 0); this.floats(p, { time: l.d / 240000, seed: l.n % 4096, ...(music || QUIET), ...knobsAt(FX[f.name], f, l.d, music) }); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); a.busy = false; a = b; }
      own = a; t = a.t; tw = w; th = h; turn = 0; mode = 0; this.back();
    }
    this.over(true); this.quadOf({ t, tw, th, turn, mode, ...q }, this.W, this.H, 1); if (own) own.busy = false;
  }
  quadOf(o, W, H, flip) { const g = this.g, p = this.prog('layer', VERT, LAYER); this.bind(p, { T: o.t }); g.uniform4f(p.u.box, o.x, o.y, o.w, o.h); g.uniform2f(p.u.rot, o.rx, o.ry); g.uniform2f(p.u.frame, W, H); g.uniform1f(p.u.flip, flip); g.uniform2f(p.u.tex, o.tw, o.th); g.uniform1i(p.u.turn, o.turn); g.uniform1i(p.u.mode, o.mode); g.uniform4f(p.u.crop, ...o.crop); g.uniform1f(p.u.op, o.op); g.uniform1f(p.u.big, o.w > (o.turn & 1 ? o.th : o.tw) * 1.02 ? 1 : 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  back() { this.into(this.now, false); }
  /* The whole picture. list: what layers() in model.js gave, with the textures in x. back: the color behind everything, linear. */
  paint(list, n, music, back = [0, 0, 0]) {
    const g = this.g; if (this.gone) return; for (const t of this.pool) t.busy = false; const main = this.main = this.target(this.W, this.H); this.now = main; this.into(main); g.clearColor(...back, 1); g.clear(g.COLOR_BUFFER_BIT);
    for (const l of list) {
      if (!l.join) { this.layer({ ...l, n }, music); continue; } const a = this.target(this.W, this.H), b = this.target(this.W, this.H); this.now = a; this.into(a); this.layer({ ...l.a, n }, music); this.now = b; this.into(b); this.layer({ ...l.b, n }, music); this.now = main; this.into(main, false); this.over(true);
      const p = this.joinProg(JOINS[l.join.kind] ? l.join.kind : 'dissolve'), e = JOINS[l.join.kind] || JOINS.dissolve; this.bind(p, { A: a.t, B: b.t }); if (p.u.size) g.uniform2f(p.u.size, this.W, this.H); const kn = {}; for (const q in e.knobs || {}) kn[q] = value(l.join.p[q] ?? e.knobs[q].def, 0); this.floats(p, { k: l.k, seed: n % 4096, ...(music || QUIET), ...kn }); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); a.busy = b.busy = false;
    }
  }
  // onto the canvas
  show(n) { const g = this.g, p = this.prog('screen', FULL, SCREEN); this.into(null, false); this.over(false); this.bind(p, { T: this.main.t }); if (p.u.n) g.uniform1ui(p.u.n, n >>> 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); this.main.busy = false; }
  /* As bytes for a file. The answer comes a little later (the graphics card works on meanwhile): poll() says when, then read() */
  pack(n) {
    const g = this.g, W = this.W, H = this.H, p = this.prog('yuv', FULL, YUV); if (!this.flat || this.flat.w !== W || this.flat.h !== H) { this.flat = { w: W, h: H, t: g.createTexture(), f: g.createFramebuffer() }; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.flat.t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, W / 4, H * 3 / 2); this.soft(g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, this.flat.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.flat.t, 0); }
    g.bindFramebuffer(g.FRAMEBUFFER, this.flat.f); g.viewport(0, 0, W / 4, H * 3 / 2); this.over(false); this.bind(p, { T: this.main.t }); g.uniform2i(p.u.out2, W, H); g.uniform1ui(p.u.n, n >>> 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); this.main.busy = false; const b = this.bufs?.pop() || g.createBuffer(); g.bindBuffer(g.PIXEL_PACK_BUFFER, b); g.bufferData(g.PIXEL_PACK_BUFFER, W * H * 1.5, g.STREAM_READ); g.readPixels(0, 0, W / 4, H * 3 / 2, g.RGBA, g.UNSIGNED_BYTE, 0); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); const s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); return { b, s, n };
  }
  poll(j) { const g = this.g; return this.gone || g.clientWaitSync(j.s, 0, 0) !== g.TIMEOUT_EXPIRED; }
  read(j, to) { const g = this.g; g.deleteSync(j.s); g.bindBuffer(g.PIXEL_PACK_BUFFER, j.b); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, to); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); (this.bufs ||= []).push(j.b); return to; }
  close() { this.cv.removeEventListener('webglcontextlost', this.onlost); this.gone = true; this.g.getExtension('WEBGL_lose_context')?.loseContext(); this.texs.clear(); }
}
/* Where a layer lies in the frame, in pixels: x y its middle, w h its size, rx ry which way it's turned, crop, op its opacity. x: { dw, dh, own }: the size it's shown
   at; a film is as large as fits into the frame, words (own) are already made in the size they have. */
export function place(c, d, x, W, H) { const k = n => knob(c, n, d), s = (x.own ? 1 : Math.min(W / x.dw, H / x.dh)) * k('scale'), a = k('turn') * Math.PI / 180, cr = [k('cl'), k('ct'), k('cr'), k('cb')]; if (cr[0] + cr[2] > .98) cr[2] = .98 - cr[0]; if (cr[1] + cr[3] > .98) cr[3] = .98 - cr[1]; return { x: W / 2 + k('x') * W, y: H / 2 + k('y') * H, w: x.dw * s, h: x.dh * s, rx: Math.cos(a), ry: Math.sin(a), crop: cr, op: Math.max(0, Math.min(1, k('opacity') * (x.fade ?? 1))) }; }
