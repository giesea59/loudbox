'use strict';
/* roam-folk.js: the people in the lane. Bodies, clothes and what they do were made beforehand (share/roam/folk), with the lane's own light on every point of them; here they are bent and drawn.
   const F = await RoamFolk(L, W, G, base)     F.step(dt, view)  moves them     F.add()  after L.add: puts them in the picture
   base + folk.bin can be swapped for better people: a list `who` (name, points, faces, steps), 32 bytes a point as share/roam/folk/pack.py writes them */
window.RoamFolk = async (L, W, G, base) => {
const gl = G.gl, buf = await Parlor.raw(await fetch(base + 'folk.bin')), dv = new DataView(buf), hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), at0 = 8 + hl, NB = H.bones, K = H.kinds;
const VERT = `out vec3 wN, pE, pG, pR, pM; out float pS; flat out int pK; void bend(inout vec3 q, inout vec3 r_, vec4 cc){ wN = r_; pE = pow(m0.rgb, vec3(${H.top[1].toFixed(3)}))*${H.top[0].toFixed(1)}; pG = m1.xyz; pS = m1.w; pR = mat3(M)*n; pM = a*q1 + q0; pK = int(m0.a*255. + .5); }`;
const id = k => K[k], CODE = `${L.common}
uniform float walk_; in vec3 wN, pE, pG, pR, pM; in float pS; flat in int pK;
/* the weave, in metres of cloth; how high the yarn stands (0..1). It fades out before it would shimmer */
float cloth(int k, vec2 q, out float amp){ float cell, h; if (k == ${id('knit')}){ cell = .0046; vec2 u = q/vec2(cell, cell*.78); float x = abs(fract(u.x) - .5)*2.; u.y += x*.55; h = pow(max(sin(fract(u.y)*PI), 0.), .7)*(.35 + .65*sin(x*PI*.92 + .12)); amp = .0009; }
  else if (k == ${id('denim')}){ cell = .0013; h = .5 + .5*sin((q.x + q.y*1.7)/cell*2.*PI); h *= .75 + .25*n2(q*900.); amp = .00018; }
  else if (k == ${id('cotton')}){ cell = .0011; h = .5 + .25*sin(q.x/cell*2.*PI) + .25*sin(q.y/cell*2.*PI); amp = .00012; }
  else if (k == ${id('leather')}){ cell = .0025; h = n2(q*420.)*.6 + n2(q*950.)*.4; amp = .0002; }
  else if (k == ${id('puff')}){ cell = .003; h = n2(q*vec2(210., 330.)); amp = .0004; }
  else { cell = .0022; h = n2(q*620.)*.5 + n2(q*1500.)*.3 + .2*(.5 + .5*sin((q.x - q.y)/.0032*2.*PI)); amp = .0004; }
  float f = max(length(dFdx(q)), length(dFdy(q)))/cell; float on = smoothstep(.40, .15, f); amp *= on; return mix(.5, h, on); }
/* the same in all directions, so that nothing is drawn out where the cloth turns away */
float n3(vec3 p){ return (n2(p.xy + p.z*1.7) + n2(p.yz + 9.1 + p.x*1.3) + n2(p.zx + 4.7 + p.y*1.9))/3.; }
float ridge(vec3 p){ return 1. - abs(n3(p)*2. - 1.)*2.2; }
/* how it creases: long soft pulls that end in sharp edges; what's quilted puckers finely. In metres */
float crease(int k, vec3 p){ if (k == ${id('puff')}) return .0022*ridge(p*vec3(26., 26., 9.)) + .0005*ridge(p*vec3(80., 80., 34.) + 3.);
  if (k == ${id('leather')}) return .0016*ridge(p*42.) + .0006*ridge(p*130.) + .00015*n3(p*520.);
  if (k == ${id('denim')} || k == ${id('cotton')}) return .0030*ridge(p*vec3(9., 9., 15.)) + .0004*ridge(p*vec3(34., 34., 50.) + 5.);
  if (k == ${id('knit')}) return .0014*n3(p*26.) + .0003*n3(p*300.);
  return .0040*ridge(p*vec3(9., 9., 6.)) + .0009*ridge(p*vec3(31., 31., 20.) + 2.) + .0003*n3(p*240.); }
vec3 bumped(vec3 n, vec3 P, float h){ vec3 sx = dFdx(P), sy = dFdy(P), R1 = cross(sy, n), R2 = cross(n, sx); float det = dot(sx, R1); vec3 g = sign(det)*(dFdx(h)*R1 + dFdy(h)*R2); return normalize(abs(det)*n - g); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.base = vec3(0.); s.alpha = 1.; s.rough = 1.; s.coat = 0.; vec3 v = normalize(eye - P), n = normalize(wN); int k = pK; vec3 b = pow(C.rgb, vec3(2.2)); if (dot(n, v) < -.12 && k != ${id('hair')}) n = -n;
  if (k == ${id('glow')}){ s.emis = film(b*2.2); return; }
  float r = .9, metal = 0., f0_ = .04, sheen = 0.; bool woven = k == ${id('wool')} || k == ${id('denim')} || k == ${id('knit')} || k == ${id('cotton')} || k == ${id('leather')} || k == ${id('puff')};
  vec3 G_ = pG, rN = normalize(pR), nd = n;
float oil = 0.;
  if (k == ${id('fur')}){ /* close-cropped hair: C.rgb says where on the head, C.a how far out this layer is, pS how thick it grows. A hair is a coil that leans as it goes out; the rest of the layer isn't there */ vec3 hd = normalize(C.rgb*2. - 1.); float up = C.a, far = smoothstep(.0009, .0022, length(fwidth(pM))), cl = n3(hd*30. + 9.), co = n3(hd*62.); vec3 tw = vec3(n3(hd*44. + 2.), n3(hd*44. + 12.), n3(hd*44. + 22.)) - .5; hd += tw*.085*up; float st = n3(hd*150.), s2 = n3(hd*330. + 4.), th = st*.62 + s2*.38, lim = mix(.30, .62, up) + (1. - pS)*.34 - (co - .5)*.22; if (far < .99 && up > .12 && mix(th, 1., far) < lim) discard; if (far >= .99 && up > .3 + .6*pS) discard; if (up <= .12 && n3(hd*330.) > pS*1.5) discard; b = vec3(.017, .012, .010)*(.35 + 1.5*up*up)*(.7 + .7*cl); nd = normalize(n + (vec3(st, s2, co) - .5)*1.5); r = .52; f0_ = .045; }
#ifndef LOW
  if (woven){ vec3 an = abs(rN); vec2 q = an.y > max(an.x, an.z) ? pM.xz : an.x > an.z ? pM.yz : pM.xy; float am, h = cloth(k, q, am); vec3 sx = dFdx(P), sy = dFdy(P), R1 = cross(sy, n), R2 = cross(n, sx); float det = dot(sx, R1); vec3 g = sign(det)*(dFdx(h)*R1 + dFdy(h)*R2)*am; nd = normalize(mix(n, normalize(abs(det)*n - g), .8)); b *= mix(.74, 1.22, h); nd = normalize(nd + (bumped(n, P, crease(k, pM)) - n)*.85); b *= .84 + .32*n3(pM*vec3(60., 60., 45.));
    /* sewn: a hem turned over and stitched, seams that sink in between two rows of thread. C.a and pS: how far off they are, 1 for six centimetres */ float px = length(fwidth(pM)), see = smoothstep(.0035, .0009, px), dh = C.a*.06, ds = abs(pS)*.06, run = pM.z + pM.x + pM.y, dash = .45 + .55*smoothstep(-.2, .2, sin(run*1500.)); if (k == ${id('knit')} || k == ${id('puff')}) see *= .35;
    float gr = exp(-pow((dh - .013)/.0011, 2.))*.7*dash + exp(-pow(ds/.0016, 2.)) + (k == ${id('denim')} || k == ${id('wool')} ? .35*dash*exp(-pow((ds - .0055)/.0008, 2.)) : 0.); float hs = -.0011*gr + .0009*smoothstep(.0145, .012, dh) - .0012*smoothstep(.0022, 0., dh); nd = normalize(nd + (bumped(n, P, hs) - n)*see); b *= 1. - .50*min(gr, 1.)*smoothstep(.006, .0012, px); b *= 1. + .22*smoothstep(.003, .0008, dh)*see;
    if (k == ${id('wool')}){ /* herringbone, woven wide enough to be seen across a table */ float cw = .017, hx = q.x/cw, sg = mod(floor(hx), 2.)*2. - 1., tw = sin((q.y + sg*abs(fract(hx) - .5)*cw*sg*2.)*2.*PI/.0042); b *= 1. + .17*tw*smoothstep(.0014, .0005, px); } }
  if (k == ${id('skin')}){ /* pores, the fine net between them, and blood that shows here more and there less */ float near_ = smoothstep(.0011, .0003, length(fwidth(pM))), po = n3(pM*820.), mo = n3(pM*62.); nd = normalize(n + (bumped(n, P, -.00016*smoothstep(.52, .30, po) + .00011*ridge(pM*430.)) - n)*near_*1.); b *= mix(1., .74 + .44*po, near_*.8)*mix(vec3(1.05, 1.03, .98), vec3(1.02, .86, .82), smoothstep(.38, .66, mo))*(.93 + .14*n3(pM*150. + 3.)); b *= mix(1., .80, smoothstep(.70, .76, n3(pM*340. + 7.))*near_); oil = mo;
    /* brows are hairs that lie across: C.a tells how thick they grow (1: none) */
    float bw = (1. - C.a)*2.; if (bw > .03){ float ln = n2(vec2(pM.x*330. + pM.z*620.*sign(pM.x), pM.z*3000. - abs(pM.x)*1500.)); float hr = smoothstep(.62 - bw*.42, .74 - bw*.30, ln); b *= mix(1., mix(1.55, .40, hr), min(bw*1.3, 1.)); }
    }
  if (k == ${id('hair')}){ /* strands; from close by, the skin shows between them at the edge */ float st = n2(vec2(pM.x*2300. + pM.y*1700., pM.z*42.)), s2 = n2(vec2(pM.y*900. - pM.x*1100., pM.z*24. + 5.)); b *= .45 + .75*st + .5*s2; nd = normalize(n + cross(n, vec3(0., 0., 1.))*(st - .5)*1.1);  }
#endif
  if (k == ${id('skin')}){ r = .46 - .12*oil + .10*n2(pM.xz*700.); f0_ = .036; } else if (k == ${id('wool')}){ r = .95; sheen = .30; } else if (k == ${id('knit')}){ r = .95; sheen = .26; } else if (k == ${id('denim')}){ r = .85; sheen = .12; } else if (k == ${id('cotton')}){ r = .88; sheen = .10; } else if (k == ${id('leather')}) r = .36; else if (k == ${id('hair')}){ r = .46; f0_ = .045; } else if (k == ${id('eye')}){ r = .05; b = mix(b, b*1.7, smoothstep(.12, .35, min(b.r, b.b))); } else if (k == ${id('plain')}) r = .40; else if (k == ${id('steel')}){ r = .26; metal = 1.; } else if (k == ${id('puff')}){ r = .46; sheen = .05; } else if (k == ${id('paper')}) r = .7; else if (k == ${id('glass')}) r = .03;
  float nv = max(dot(n, v), .03), Eu = .02; vec3 E, sp = vec3(0.), dif = vec3(0.), f0 = mix(vec3(f0_), b, metal); float a2 = max(r*r, .0016); a2 *= a2; float a2w = clamp(a2 + .0004, 0., 1.);
  /* the lamps: for those who stay the light is known already, for passers-by it is worked out here */
  for (int i = 0; i < 24; i++){ if (i >= lmN) break; vec3 l = lmP[i].xyz - P; float d2 = dot(l, l); if (d2 > 90. && walk_ < .5) continue; l *= inversesqrt(d2); float fade = walk_ > .5 ? 1. - smoothstep(180., 400., d2) : 1. - smoothstep(50., 90., d2), raw = dot(nd, l); if (walk_ > .5) dif += lmC[i]*max((raw + .15)/1.15, 0.)/(d2 + .02)*fade; float nl = max(raw, 0.); if (nl <= 0.) continue; float e = nl/(d2 + .02)*fade; Eu += e*dot(lmC[i], vec3(.3, .6, .1));
#ifndef LOW
    if (r > .85) continue; vec3 h = normalize(l + v); float al = a2w + lmP[i].w*lmP[i].w/(d2*4.); sp += lmC[i]*e*min(gg(max(dot(nd, h), 0.), min(al, 1.)), 40.)*.25/max(mix(nv, 1., r*r*.5), .1);
#endif
  }
  if (walk_ > .5) E = pE*(dif + vec3(.030, .026, .028)*(1. + .4*nd.z)); else { vec3 sf = k == ${id('skin')} ? vec3(.62, .88, 1.) : vec3(1.); E = pE*clamp(1. + dot(G_, nd - rN)*sf, .06, 2.2); }
  { float l_ = dot(E, vec3(.3, .6, .1)); float hi = k == ${id('skin')} ? .8 : 1.4; E *= l_ > hi ? (hi + (l_ - hi)*.28)/l_ : 1.; }   // under a lamp at arm's length the film would be all white
  float lum = dot(E, vec3(.3, .6, .1)), got = clamp(lum/Eu*1.15, 0., 1.);
  if (k == ${id('skin')}) E = mix(E, vec3(lum)*vec3(1.25, .86, .74), .22*smoothstep(.75, .15, got));   // light that went in a little further on comes out red
  vec3 c = b*(1. - metal)*E;
#ifndef LOW
  float F5 = pow(1. - nv, 5.); vec3 F = f0 + (max(vec3(1. - r), f0) - f0)*F5; c += sp*PI*F*got; c += E*mix(vec3(dot(b, vec3(.33))), b, .5)*sheen*pow(1. - nv, 2.4)*1.6 + E*sheen*.035*pow(1. - nv, 3.);
  if (r < .8 || metal > .5){ vec3 rr = reflect(-v, nd); float lod = clamp(log2(max(r*r*180., .01)) + .6, 0., 7.); vec3 e = min(around(P, rr, lod), vec3(mix(40., 3., smoothstep(.1, .5, r)))); float seen_ = metal > .5 ? 1. : mix(.25, 1., clamp(lum*3., 0., 1.)); vec3 add = e*F*(1. - .55*r)*seen_; if (k == ${id('hair')}) add *= .35; if (k == ${id('glass')}){ s.alpha = clamp(.10 + F5 + dot(sp*PI*F*got + add, vec3(.33))*.5, 0., .9); s.emis = film(c*.10 + add*1.6 + sp*PI*F*got)/s.alpha*.9; return; } c += add; }
#endif
#ifndef LOW
  if (k == ${id('eye')}){ /* an eye is wet: a lamp stands in it, small and sharp, wherever one looks from */ vec3 rr = reflect(-v, n), up_ = normalize(v + vec3(-v.y, v.x, 0.)*.35 + vec3(0., 0., .55)); float w = max(dot(rr, up_), 0.); c += vec3(1., .90, .76)*(pow(w, 160.)*2.4 + pow(w, 14.)*.05)*clamp(.10 + lum*2.4, 0., 1.4); }
#endif
  if (k == ${id('glass')}) s.alpha = .12;
  s.emis = film(c); }`;
const mat = { name: 'folk', code: CODE, vcode: VERT, pics: L.pic, u: { ...L.u0, walk_: 0 }, two: true, rough: 1 }, glass = { ...mat, name: 'folkglass', blend: true, noFog: false };
let last = null; const me = (q, from, count, had) => { const vao = gl.createVertexArray(), vb = had ? had.vb : gl.createBuffer(), ib = gl.createBuffer(), S = 32, A = (l, n, t, nz, of) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nz, S, of); }; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); if (!had) { gl.bufferData(gl.ARRAY_BUFFER, q.vn * S, gl.STATIC_DRAW); L.bytes(vb, new Uint8Array(buf, at0 + q.v, q.vn * S)); } A(0, 3, gl.UNSIGNED_SHORT, true, 0); A(1, 3, gl.BYTE, true, 8); A(4, 4, gl.UNSIGNED_BYTE, true, 12); A(5, 4, gl.UNSIGNED_BYTE, false, 16); A(6, 4, gl.UNSIGNED_BYTE, true, 20); A(7, 4, gl.UNSIGNED_BYTE, true, 24); A(8, 4, gl.BYTE, true, 28); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, count * 4, gl.STATIC_DRAW); last = L.bytes(ib, new Uint8Array(buf, at0 + q.i + from * 4, count * 4)); gl.bindVertexArray(null);
  const mid = q.lo.map((v, k) => (v + q.hi[k]) / 2), m = { vao, vb, ib, n: count, type: gl.UNSIGNED_INT, q0: q.lo, q1: q.hi.map((v, k) => v - q.lo[k]), mid, r: Math.hypot(...q.hi.map((v, k) => v - q.lo[k])) / 2 + .35, lo: q.lo.map(v => v - .4), hi: q.hi.map(v => v + .4), skin: NB }; return m; };
const place = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }, P = H.who.map((q, i) => { const m = me(q, 0, q.ni), g = q.ng ? me(q, q.ni, q.ng, m) : null, inShop = L.SHOP.findIndex(b => q.at[0] > b[0] && q.at[0] < b[1] && q.at[1] > b[2] && q.at[1] < b[3]); return { q, m, g, M: place(...q.at), B: new Float32Array(NB * 16), S: new Int16Array(buf.slice(at0 + q.c, at0 + q.c + q.N * NB * 14)), t: (i * 7.3) % q.L, u: q.walk ? L.crown : inShop < 0 ? null : L.shops[inShop], shop: inShop, way: i % 2 ? 1 : -1, x: null, wait: 3 + i * 1.7, show: !q.walk }; });
/* bones between two steps of the clip */
const bones = p => { const { q, S, B } = p, f = p.t / q.L * q.N, i = Math.floor(f) % q.N, j = (i + 1) % q.N, k = f - Math.floor(f), xs = q.xs / 32767; for (let b = 0; b < NB; b++) { const a = (i * NB + b) * 7, c = (j * NB + b) * 7, sg = S[a] * S[c] + S[a + 1] * S[c + 1] + S[a + 2] * S[c + 2] + S[a + 3] * S[c + 3] < 0 ? -1 : 1, l = n => S[a + n] + (S[c + n] * sg - S[a + n]) * k; let x = l(0), y = l(1), z = l(2), w = l(3); const d = 1 / Math.hypot(x, y, z, w); x *= d; y *= d; z *= d; w *= d; const e = b * 16; B[e] = 1 - 2 * (y * y + z * z); B[e + 1] = 2 * (x * y + w * z); B[e + 2] = 2 * (x * z - w * y); B[e + 4] = 2 * (x * y - w * z); B[e + 5] = 1 - 2 * (x * x + z * z); B[e + 6] = 2 * (y * z + w * x); B[e + 8] = 2 * (x * z + w * y); B[e + 9] = 2 * (y * z - w * x); B[e + 10] = 1 - 2 * (x * x + y * y); for (let n = 0; n < 3; n++) B[e + 12 + n] = (S[a + 4 + n] + (S[c + 4 + n] - S[a + 4 + n]) * k) * xs; B[e + 15] = 1; } };
/* a soft dark place under the feet of who walks by */
const pad = W.mesh({ a: [-.7, -.7, 0, .7, -.7, 0, .7, .7, 0, -.7, .7, 0], n: Array(4).fill([0, 0, 1]).flat(), u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] }), shade = { name: 'underfoot', blend: true, noFog: true, rough: 1, code: 'void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.base = vec3(0.); s.emis = vec3(0.); s.rough = 1.; float d = length((U - .5)*vec2(3.4, 2.3)); s.alpha = .62*exp(-d*d*3.2); }' };
const EDGE = 15.5; let T = 0; const rnd = (a, b) => a + (b - a) * Math.random();
function step(dt) { T += dt; for (const [i, p] of P.entries()) { if (!p.q.walk) { p.t = (p.t + dt * (1 + .10 * Math.sin(T * .13 + i * 2.1))) % p.q.L; bones(p); continue; }
    if (!p.show) { if ((p.wait -= dt) > 0) continue; p.show = true; p.way = Math.random() < .5 ? 1 : -1; p.x = -EDGE * p.way; p.y = p.way > 0 ? -18.35 : -19.1; p.pace = rnd(.94, 1.06); }
    p.t = (p.t + dt * p.pace) % p.q.L; p.x += p.way * p.q.walk.speed * p.pace * dt; if (Math.abs(p.x) > EDGE + .2) { p.show = false; p.wait = rnd(5, 28); continue; } p.M = place(p.x, p.y, H.pave, -Math.PI / 2 * p.way); bones(p); } }
function add() { for (const p of P) { if (!p.show) continue; const u = { ...(p.u || L.lane()), walk_: p.q.walk ? 1 : 0 }, q = { cast: false, bones: p.B, u, ...p.shop >= 0 ? { mirror: false } : {} }; W.add(p.m, mat, p.M, q); if (p.g) W.add(p.g, glass, p.M, { ...q, mirror: false }); if (p.q.walk) W.add(pad, shade, place(p.x, p.y, H.pave + .012, 0), { cast: false, mirror: false }); } }
step(0); const F = { step, add, who: P, plan: () => [[P[0].m, mat, false, { cast: false }]], free() { for (const p of P) for (const m of [p.m, p.g]) if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } } }; await Promise.all([last, W.plan(F.plan())]); return F;
};
