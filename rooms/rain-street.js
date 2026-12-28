'use strict';
/* The street behind the Rainy Window (rooms/rain.js): a real city block with an avenue leading away from us, seen by a lens that is sharp on the glass and not on the street.
   Four steps, every picture: the houses and the wet road are worked out ray by ray on a small sheet (STREET), a lens blurs them the way a lens does, a disc for every dot (LENS), every lamp, car and
   traffic light is laid over it as the disc it would be, with its light on the wet road, and a second, very soft copy is what the fog on the glass is lit by (HAZE).
   City metres: x right, y away, z up. The avenue's middle is at x = 0, 64, 128 …, so whoever walks along the window comes to another one. */
Rooms.rainStreet = gl => {
const EYE = 6.6, FAR = 34, AVE = 10.5, BLOCK = 64, BUFW = 640, OUTW = 1280;
const VS = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; uniform vec2 res; out vec4 o;
float h1(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint n = q.x*1597334677u ^ q.y*3812015801u; n = (n ^ (n >> 15))*2246822519u; n ^= n >> 13; n *= 3266489917u; return float(n ^ (n >> 16))/4294967295.; }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
`;
const STREET = HEAD + `
uniform float ex, vx, hz, tn, T, flash, rain; uniform vec3 band;   // band: how loud the bass, the middle and the highs are: the signs play them
const float FAR = ${FAR.toFixed(1)}, AVE = ${AVE.toFixed(1)}, BLOCK = ${BLOCK.toFixed(1)};
vec3 warm(float k){ return k < .62 ? mix(vec3(1., .56, .22), vec3(1., .74, .44), k/.62) : k < .86 ? vec3(1., .88, .7) : vec3(.55, .75, 1.); }
vec3 neon(float k){ return k < .24 ? vec3(1., .09, .42) : k < .45 ? vec3(.05, .75, 1.) : k < .62 ? vec3(1., .36, .05) : k < .78 ? vec3(.95, .07, .06) : k < .9 ? vec3(.2, 1., .45) : vec3(.55, .2, 1.); }
/* a house wall: p metres along it and up, s which wall, far how far away. rgb its light, a: 0 above the roof */
vec4 wall(vec2 p, float s, float far){
  float b = floor(p.x/13.), u = p.x - b*13.; vec2 id = vec2(b, s*7. + 3.); float k = h1(id), roof = 15. + 15.*k + 5.*step(11., u)*h1(id + 9.); if (p.y > roof) return vec4(0.);
  vec3 brick = mix(vec3(.26, .13, .09), vec3(.2, .19, .21), h1(id + 1.)); brick = mix(brick, vec3(.34, .29, .24), step(.72, h1(id + 2.)));
  float lamp = exp(-abs(p.y - 5.)*.16); vec3 c = brick*(vec3(1., .55, .26)*.17*lamp + vec3(.10, .09, .15)*.35)*(.8 + .4*n2(p*vec2(1.3, .8) + b));
  if (p.y > 4.6){ vec2 g = vec2(mix(2.1, 3.25, h1(id + 3.)), 3.3), q = vec2(u, p.y - 4.6)/g, i = floor(q), f = fract(q); float r = h1(i + id*vec2(31., 17.)), on = step(r, mix(.2, .5, h1(id + 4.)));
    float w = step(.24, f.x)*step(f.x, .76)*step(.22, f.y)*step(f.y, .8), bar = 1. - .8*step(abs(f.x - .5), .03); float t = h1(i*3.1 + id + 5.), tv = step(.93, t); vec3 l = warm(h1(i + id + 6.))*mix(.5, 2.1, h1(i + id + 7.))*(.55 + .45*smoothstep(.2, .8, f.y));
    l = mix(l, vec3(.35, .5, 1.)*(.7 + .6*n2(vec2(T*3.1, r*90.))), tv); c = mix(c, on > .5 ? l*bar : vec3(.012, .015, .026) + brick*.02, w); c += on*(1. - w)*warm(.4)*.035*step(.1, f.x)*step(f.x, .9);
    c += step(f.y, .07)*vec3(.03, .022, .02); }
  else { float sh = h1(id + 11.), door = step(9.6, u)*step(u, 11.2), pane = step(.7, u)*step(u, 9.2)*step(.7, p.y)*step(p.y, 3.4); vec3 l = mix(vec3(1., .7, .4), mix(vec3(1., .93, .84), neon(sh), .55), step(.55, h1(id + 12.)))*mix(1.2, 3.8, h1(id + 13.)); float shut = step(.8, h1(id + 14.));
    float goods = .55 + .6*n2(vec2(u*2.7, p.y*2.2) + b*7.); c = mix(c, mix(l*goods, vec3(.02), shut), pane); c = mix(c, l*.45*(1. - shut), door*step(p.y, 2.9)); c += l*.05*(1. - shut)*step(p.y, .7);
    float aw = step(3.4, p.y)*step(p.y, 4.1)*step(.3, u)*step(u, 9.6); c = mix(c, mix(neon(h1(id + 15.)), vec3(.8, .75, .65), .35)*.16*(1. - shut*.7)*(.65 + .35*step(.5, fract(u*.9))), aw); }
  /* a sign on every other house: a bar over the shop or a tall one down the wall. One of them has a bad tube */
  float sg = h1(id + 21.); if (sg > .36){ vec3 nc = neon(h1(id + 22.)); float up = step(.7, sg); vec2 a = up > .5 ? vec2(u - 12.1, p.y - 9.5)/vec2(.55, 3.3) : vec2(u - 4.9, p.y - 5.)/vec2(3.4*h1(id + 23.) + 1.2, .42); float in_ = step(max(abs(a.x), abs(a.y)), 1.);
    float pl = nc.r > nc.b ? band.x : band.y, bad = step(.86, h1(id + 24.)), fl = 1. - bad*step(.62, n2(vec2(T*7., b)))*.85; c = mix(c, nc*mix(4.5, 8., h1(id + 25.))*(.62 + .6*pl)*fl*(.55 + .45*step(.28, fract((up > .5 ? p.y*.8 : u*.95)))), in_);
    float d = length(max(abs(up > .5 ? vec2(u - 12.1, p.y - 9.5) : vec2(u - 4.9, p.y - 5.)) - (up > .5 ? vec2(.55, 3.3) : vec2(3., .4)), 0.)); c += nc*.3*exp(-d*.95)*brick*4.*(.6 + .5*pl)*fl; }
  return vec4(c, 1.); }
vec3 heaven(vec3 d){ float e = max(d.z, 0.); vec3 c = mix(vec3(.115, .062, .066), vec3(.022, .026, .052), smoothstep(0., .5, e)); c *= .8 + .5*n2(d.xz/max(d.y, .2)*3. + T*.012); return c + vec3(.5, .6, .9)*flash*(.5 + n2(d.xz*5.)); }
vec3 veil(vec3 c, float far){ float k = 1. - exp(-pow(far/ (190. - 80.*rain), 1.25)); return mix(c, vec3(.135, .082, .085)*(1. + flash*2.), k); }
/* what a ray sees that goes level or up */
vec3 look(vec3 e, vec3 d){ float t = (FAR - e.y)/max(d.y, 1e-3), X = e.x + d.x*t, Z = e.z + d.z*t, k = floor(X/BLOCK + .5), x = X - k*BLOCK; vec4 w;
  if (abs(x) > AVE){ w = wall(vec2(x < 0. ? x + BLOCK : x, Z), k + (x < 0. ? -1. : 0.) + 40., t); if (w.a > .5) return veil(w.rgb, t); return heaven(d); }
  float s = d.x < 0. ? -1. : 1., g = (s*AVE - x)/(abs(d.x) < 1e-4 ? s*1e-4 : d.x), Y = FAR + g*d.y; if (Y < 520.){ w = wall(vec2(Y - FAR, Z + g*d.z), k*2. + (s > 0. ? 1. : 0.) + 90., t + g); if (w.a > .5) return veil(w.rgb, t + g); }
  return Y > 520. && d.z < .09 ? veil(vec3(.1), 600.) : heaven(d); }
void main(){ vec2 v = gl_FragCoord.xy/res; vec3 e = vec3(ex, 0., ${EYE.toFixed(1)}), d = normalize(vec3((v.x - vx)*tn*res.x/res.y, 1., (v.y - hz)*tn)); vec3 c;
  if (d.z > -.004) c = look(e, d);
  else { float t = -e.z/d.z; vec3 p = e + d*t; float k = floor(p.x/BLOCK + .5), x = p.x - k*BLOCK; float xf = e.x + d.x*FAR/d.y, kf = floor(xf/BLOCK + .5); bool in_ = p.y < FAR || (abs(x) < AVE && kf == k && abs(xf - kf*BLOCK) < AVE);
    if (!in_) c = look(e, d);   // the foot of the houses across the street is in the way
    else { float walk = p.y < FAR ? step(FAR - 4., p.y) + step(p.y, 13.) : step(AVE - 3., abs(x)); vec3 as = mix(vec3(.02, .021, .026), vec3(.055, .05, .048), walk); float pud = smoothstep(.42, .62, n2(p.xy*vec2(.55, .28)) + .1*rain), rg = mix(.085, .02, pud)*(1. + .8*walk);
      float line = p.y > FAR ? step(abs(x), .12)*step(.45, fract(p.y/6.)) : step(abs(p.y - 21.5), .12)*step(.45, fract(p.x/6.)), zeb = step(FAR - 7.4, p.y)*step(p.y, FAR - 4.4)*step(abs(x), AVE - 3.2)*step(.5, fract(x/1.3)); as += (line*.1 + zeb*.13)*(1. - walk);
      vec3 lit = vec3(1., .6, .3)*.16 + vec3(.1, .1, .16), r = vec3(0.); float w = 0., j = h1(gl_FragCoord.xy); for (int i = 0; i < 7; i++){ float a = (float(i) + j)/7.*2. - 1.; vec3 n = normalize(vec3((h1(gl_FragCoord.xy + float(i)*17.) - .5)*rg*.5, a*rg*1.5, 1.)), q = reflect(d, n); q.z = max(q.z, .002); vec3 s = look(p + vec3(0., 0., .01), q); r += min(s, 9.); w += 1.; }
      float fr = .06 + .94*pow(1. - max(-d.z, 0.), 5.); fr = mix(fr*.75, fr, pud); c = as*lit + r/w*fr*(1. - .45*walk) + vec3(.4, .5, .7)*flash*.05; c = veil(c, t); } }
  o = vec4(c, 1.); }`;
/* a lens: a disc for every dot, not a bell. 44 looks on a spiral, turned for every dot so that no pattern shows */
const LENS = HEAD + `uniform sampler2D src; uniform float rad; void main(){ vec2 u = gl_FragCoord.xy/res, a = vec2(res.y/res.x, 1.)*rad; float r0 = h1(gl_FragCoord.xy)*6.2832; vec3 c = vec3(0.); float w = 0.; for (int i = 0; i < 44; i++){ float f = (float(i) + .5)/44., r = sqrt(f), t = float(i)*2.39996 + r0; vec2 q = vec2(cos(t), sin(t))*r; float k = 1. + .35*smoothstep(.7, 1., r); c += min(textureLod(src, u + q*a, 1.).rgb, 14.)*k; w += k; } o = vec4(c/w, 1.); }`;
const COPY = HEAD + `uniform sampler2D src; void main(){ o = vec4(textureLod(src, gl_FragCoord.xy/res, 0.).rgb, 1.); }`;
const SOFT = HEAD + `uniform sampler2D src; uniform vec2 way; uniform float lod; void main(){ vec2 u = gl_FragCoord.xy/res; vec3 c = vec3(0.); float w = 0.; for (int i = -7; i <= 7; i++){ float k = exp(-float(i*i)/18.); c += textureLod(src, u + way*float(i), lod).rgb*k; w += k; } o = vec4(c/w, 1.); }`;
/* every light by itself: its disc (kind 0) or its shine on the wet road, drawn out toward us and broken by the ripples (kind 1) */
const DOT_VS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 res; out vec2 q; out vec4 c; flat out float kind; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2. - 1.; c = vec4(b.rgb, fract(a.x*37.7 + a.y*91.3)); kind = b.a; vec2 s = vec2(a.z*res.y/res.x, a.z)*(kind > .5 ? vec2(1.75, a.w) : vec2(1.)); gl_Position = vec4((a.xy + q*s*1.06)*2. - 1., 0., 1.); q *= 1.06; }`;
const DOT_FS = HEAD + `in vec2 q; in vec4 c; flat in float kind; uniform float T; void main(){ if (kind < .5){ float r = length(q), e = fwidth(r); float m = 1. - smoothstep(1. - e*1.5, 1., r); if (m <= 0.) discard; m *= .8 + .36*smoothstep(.72, .97, r) + .1*(n2(q*3.5 + c.a*40.) - .5) + .1*q.y*(c.a - .5); o = vec4(c.rgb*m, 0.); }
  else { float y = q.y, w = q.x*(1.05 + .25*sin(y*7. + c.a*40. + T*.7)), m = max(exp(-w*w*4.2) - .015, 0.)*pow(max(1. - y*y, 0.), 1.3); m *= .55 + .75*smoothstep(.2, .85, n2(vec2(c.a*50. + q.x*.25, y*3.4 + T*.6 + c.a*90.))); o = vec4(c.rgb*m, 0.); } }`;
const mk = (v, f, tag) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); return { p, u: {}, tag }; };
const P = { street: mk(VS, STREET, 'street'), lens: mk(VS, LENS, 'lens'), copy: mk(VS, COPY, 'copy'), soft: mk(VS, SOFT, 'soft'), dot: mk(DOT_VS, DOT_FS, 'dot') }, none = gl.createVertexArray(), dv = gl.createVertexArray(), db = gl.createBuffer(), MAXD = 520, D = new Float32Array(MAXD * 8);
gl.bindVertexArray(dv); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferData(gl.ARRAY_BUFFER, D.byteLength, gl.DYNAMIC_DRAW); for (const [l, o] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null);
const ready = () => Object.values(P).every(x => x.ok || (() => { const par = gl.getExtension('KHR_parallel_shader_compile'); if (par && !gl.getProgramParameter(x.p, par.COMPLETION_STATUS_KHR)) return false; if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw Error('rain, ' + x.tag + ': ' + gl.getProgramInfoLog(x.p)); return x.ok = true; })());
const use = x => { gl.useProgram(x.p); return (k, ...v) => { const at = k in x.u ? x.u[k] : (x.u[k] = gl.getUniformLocation(x.p, k)); if (!at) return; if (v.length === 1) typeof v[0] === 'object' ? gl.uniform3f(at, ...v[0]) : k === 'src' ? gl.uniform1i(at, v[0]) : gl.uniform1f(at, v[0]); else if (v.length === 2) gl.uniform2f(at, v[0], v[1]); }; };
const HF = gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.RGB8;
const sheet = (w, h, mips) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(w)) - 2 : 1, HF, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, ready: true }; };
let S = null; const drop = () => { if (S) for (const x of Object.values(S)) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } S = null; };
const size = asp => { const h = Math.max(2, Math.round(BUFW / asp / 2) * 2), H = Math.round(OUTW / asp); if (S && S.raw.h === h) return; drop(); S = { raw: sheet(BUFW, h, true), lens: sheet(BUFW, h), out: sheet(OUTW, H, true), a: sheet(160, Math.max(2, Math.round(160 / asp))), haze: sheet(160, Math.max(2, Math.round(160 / asp))) }; };
/* the traffic: four lanes that keep their distance and stop at red. The lights change every 26 seconds */
const rnd = (() => { let s = 7919; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), lane = (n, len, v) => { const a = []; for (let i = 0; i < n; i++) a.push({ p: len * (i + rnd() * .6) / n, v, w: v * (.85 + rnd() * .3), k: rnd() }); return { a, len }; };
const L = { come: lane(9, 330, 11), go: lane(8, 330, 11), right: lane(6, 260, 10), left: lane(5, 260, 10) };
const drive = (l, dt, stop) => { for (const c of l.a) { let gap = 1e9; for (const q of l.a) if (q !== c) { const d = ((q.p - c.p) % l.len + l.len) % l.len; if (d < gap) gap = d; } if (stop != null) { const d = ((stop - c.p) % l.len + l.len) % l.len; if (d < 40) gap = Math.min(gap, d + 5); } const want = Math.min(c.w, Math.max(0, (gap - 7.5) * .75)); c.v += Math.max(-7 * dt, Math.min(2.6 * dt, want - c.v)); c.brake = want < c.v - .15 || c.v < .4; c.p = (c.p + c.v * dt) % l.len; } };
let cyc = 4, n = 0;
return { ready, get out() { return S.out; }, get haze() { return S.haze; }, get raw() { return S.raw; }, mean: [.1, .08, .09],
  /** asp: the window's shape, ex: where along the street the window is, vx, hz: how far to the right and how high the end of the avenue lies in it (0 the foot, 1 the top), tn: how much of the street fits into its height, a: the music */
  draw({ asp, ex, vx = .5, hz, tn, dt, T, a, flash, rain, rad = .023 }) { size(asp); cyc = (cyc + dt) % 26; const red = cyc > 11 && cyc < 24, amber = cyc > 9.5 && cyc <= 11, cross = cyc > 13 && cyc < 22.5; drive(L.come, dt, red || amber ? 330 - 6 : null); drive(L.go, dt, null); drive(L.right, dt, cross ? null : 130 - AVE - 4); drive(L.left, dt, cross ? null : 130 - AVE - 4);
    n = 0; const px = (x, y) => vx + (x - ex) / y / (tn * asp), pz = (z, y) => hz + (z - EYE) / y / tn, k0 = Math.round(ex / BLOCK);
    const dot = (x, y, z, c, g, road = 1, r = 1) => { const u = px(x, y); if (u < -.08 || u > 1.08 || n > MAXD - 3) return; const k = Math.round((ex + (x - ex) * FAR / y) / BLOCK) * BLOCK; if (y > FAR + 1 && Math.abs(ex + (x - ex) * FAR / y - k) > AVE - .2) return;   /* behind the houses */ const veil = Math.exp(-Math.pow(y / (190 - 80 * rain), 1.25)), q = g * veil, v = pz(z, y); if (v > -.08 && v < 1.08) { D.set([u, v, rad * r, 1, c[0] * q, c[1] * q, c[2] * q, 0], n * 8); n++; }
      if (road) { const w = pz(-z * .92, y); if (w > -.35) { const st = 2.6 + 60 / y; D.set([u, w, rad * 1.02, st, c[0] * q * .2 * road, c[1] * q * .2 * road, c[2] * q * .2 * road, 1], n * 8); n++; } } };
    const AM = [1, .5, .15], WH = [1, .86, .66], HL = [1, .93, .8], TL = [1, .035, .03];
    for (let k = k0 - 1; k <= k0 + 1; k++) { const X = k * BLOCK; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) dot(X + s * (AVE - 2.4), FAR + 6 + i * 24, 7.6, i % 4 === 3 ? WH : AM, 2.2); for (let i = 0; i < 3; i++) dot(X + 17 + i * 15, FAR - 4, 7.2, AM, 1.7);
      const g = red ? TL : amber ? [1, .55, .05] : [.08, 1, .5]; for (const s of [-1, 1]) dot(X + s * (AVE - 1.5), FAR - 4.5, red ? 4.6 : amber ? 4.2 : 3.8, g, 2.4, 1.2, .92); dot(X + 1.5, FAR - 3.5, 6.2, g, 2, .6, .92); const cg = cross ? [.08, 1, .5] : TL; dot(X - AVE + .8, 14.5, 4.4, cg, 1.6, .8, .95);
      for (const c of L.come.a) { const y = FAR + 330 - c.p; if (y > FAR - 2) for (const s of [-.68, .68]) dot(X - 3.6 - (c.k > .5 ? 3.1 : 0) + s, y, .7, c.k > .75 ? [.8, .9, 1] : HL, 2.1, 1.25); }
      for (const c of L.go.a) { const y = FAR - 4 + c.p; for (const s of [-.66, .66]) dot(X + 3.6 + (c.k > .5 ? 3.1 : 0) + s, y, .85, TL, c.brake ? 2.3 : 1.15, 1.3); if (c.k > .86) dot(X + 3.6, y, 1.7, [1, .6, .1], 1, 0); }
      if (k === k0) { for (const c of L.right.a) { const x = X - 130 + c.p; dot(x + 2, 19.4, .7, HL, 1.5, 1); dot(x - 2.1, 19.4, .85, TL, c.brake ? 1.9 : 1, 1); } for (const c of L.left.a) { const x = X + 130 - c.p; dot(x - 2, 24, .7, HL, 1.5, 1); dot(x + 2.1, 24, .85, TL, c.brake ? 1.9 : 1, 1); if (c.k > .7) dot(x, 24, 1.65, [1, .74, .25], 1.2, .4); } } }
    const vp = s => { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.w, s.h); }, src = t => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t); }, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3); let u;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.depthMask(false); gl.bindVertexArray(none);
    vp(S.raw); u = use(P.street); u('res', S.raw.w, S.raw.h); u('ex', ex); u('vx', vx); u('hz', hz); u('tn', tn); u('T', T); u('flash', flash); u('rain', rain); u('band', [a.bass || 0, a.mid || 0, a.high || 0]); tri(); src(S.raw); gl.generateMipmap(gl.TEXTURE_2D);
    vp(S.lens); u = use(P.lens); u('res', S.lens.w, S.lens.h); u('src', 0); u('rad', rad); tri();
    vp(S.out); src(S.lens); u = use(P.copy); u('res', S.out.w, S.out.h); u('src', 0); tri();
    u = use(P.dot); u('res', S.out.w, S.out.h); u('T', T); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(dv); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, n * 8)); if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(none);
    src(S.out); gl.generateMipmap(gl.TEXTURE_2D); u = use(P.soft); u('src', 0); u('lod', 4); vp(S.a); u('res', S.a.w, S.a.h); u('way', .0125, 0); tri(); src(S.a); u('lod', 0); vp(S.haze); u('way', 0, .0222); tri();
    gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); return n; },
  gone() { drop(); for (const x of Object.values(P)) gl.deleteProgram(x.p); gl.deleteBuffer(db); gl.deleteVertexArray(dv); gl.deleteVertexArray(none); } };
};
