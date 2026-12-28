'use strict';
/* The tornado of Storm Chasers, for the theme and for the game: a wall of turning air, dust and wreckage that can be looked at from 300 metres and from 10.
   Two halves. The LAW has no graphics in it: where the storm stands, how it leans, how wide it is at every height, how old it is, what the wind does at any place. The truck, the wheat and everything that flies ask it, and the picture is drawn from the same numbers.
   The PICTURE: a noise in three dimensions is carried round by that wind (two copies that take turns, so that nothing is ever wound up for good), rays step through it, the light that reaches every part of it is worked out first in a small sheet round the storm.
   Places are metres: x right (east), y ahead (north), z up. It turns to the left, seen from above. */
const StormFunnel = (() => {
  const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;

  /* ================= the law ================= */
  /* one row a kind. foot: metres from the middle to the wall at the ground; more: what is added up to the cloud, open: how late it opens; wind: m/s at the wall; bend: how far it winds; billow: how lumpy its wall is; skirt: how far the flying earth reaches beyond
     the wall (in breadths) and tall: how high; veil: torn curtains round it; pale: cloud (1) or earth (0); whirls: small ones that run round the foot; apart: metres between twins; rain: curtains of rain round it */
  const KINDS = {
    rope: { foot: 6, more: 17, open: 2.6, wind: 52, bend: 17, billow: .26, skirt: 1.7, tall: 1.6, veil: .30, pale: .95, whirls: 0, apart: 0, rain: 0 },
    cone: { foot: 26, more: 78, open: 1.9, wind: 76, bend: 6, billow: .55, skirt: .55, tall: .95, veil: .70, pale: .45, whirls: .55, apart: 0, rain: 0 },
    wedge: { foot: 74, more: 105, open: 1.3, wind: 106, bend: 3, billow: .62, skirt: .26, tall: .55, veil: .85, pale: .22, whirls: 1, apart: 0, rain: 0 },
    twins: { foot: 12, more: 52, open: 2.4, wind: 74, bend: 5, billow: .45, skirt: .95, tall: 1.3, veil: .6, pale: .5, whirls: 0, apart: 30, rain: 0 },
    rain: { foot: 30, more: 90, open: 1.7, wind: 80, bend: 5, billow: .55, skirt: .45, tall: .8, veil: .6, pale: .4, whirls: .4, apart: 0, rain: 1 }
  }, NUM = Object.keys(KINDS.cone);
  /** a storm. o: { x, y, kind, breadth (1: as the table says), power (0 to 1.4), height of the cloud, earth: the colour of what it eats, seed }. It stands there grown up; o.born: it begins as a finger in the cloud */
  function law(o = {}) {
    let sd = (o.seed | 0 || 7) >>> 0; const rnd = () => { sd = Math.imul(sd ^ sd >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; const t = Math.imul(sd ^ sd >>> 12, 0x297a2d39); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
    const S = { x: o.x || 0, y: o.y || 0, vx: 0, vy: 0, t: 0, H: o.height || 262, power: o.power ?? 1, breadth: o.breadth ?? 1, kind: o.kind || 'cone', k: { ...KINDS[o.kind || 'cone'] }, earth: o.earth || [.40, .27, .165], down: o.born ? 0 : 1, up: o.born ? 0 : 1, dying: 0, life: o.born ? 'born' : 'lives', spin: rnd() * 40, wave: rnd() * 40, leap: 0,
      P: [0, 1, 2, 3].map(i => [(o.x || 0) + i * i * 1.6, (o.y || 0) + i * i * 2.2]), W: [0, 1, 2, 3].map(i => ({ a: i * TAU / 4 + rnd() * .9, r: .8, s: 0, b: rnd() * 9, v: .8 + .4 * rnd() })), T: [], events: [] };
    // two copies of the noise take turns: each lives PER seconds, and while nobody sees it it gets a new place in the noise and the size that fits the storm now
    const PER = 2.6, fresh = i => ({ n: i, o: [rnd(), rnd(), rnd()], L: Math.max(1, Math.round(TAU * R0() / 88)), at: 0 }), R0 = () => S.k.foot * S.breadth * (1 + .30 * S.leap) * (1 - .72 * ss(0, .8, S.dying)); S.T = [{ ...fresh(0), at: rnd() * PER }, fresh(1)]; S.T[1].at = (S.T[0].at + PER / 2) % PER;
    const H = () => S.H, tip = () => S.H * (1.06 - 1.50 * S.down), wig = () => S.k.bend * (1 + 1.4 * S.dying);
    /** where its middle is at a height */
    function axis(z) { const q = cl(z / H(), 0, 1.2), e = Math.min(q, 1), k = 1 - e, P = S.P, a = k * k * k, b = 3 * k * k * e, c = 3 * k * e * e, d = e * e * e, w = wig() * Math.sqrt(e) * (1.15 - e); return [P[0][0] * a + P[1][0] * b + P[2][0] * c + P[3][0] * d + w * Math.sin(q * 7.2 - S.wave), P[0][1] * a + P[1][1] * b + P[2][1] * c + P[3][1] * d + w * Math.cos(q * 5.8 - S.wave * .83)]; }
    /** how far its wall is from there */
    function girth(z) { const q = cl(z / H(), 0, 1.15), R = R0() + S.k.more * S.breadth * (1 - .75 * S.dying) * Math.pow(q, S.k.open) + 70 * Math.pow(q, 7) * (1 - .6 * S.dying), t = tip(); return R * (t <= 0 ? 1 : 1 - Math.exp(-Math.max(0, z - t) / (S.H * .16))); }
    /** twins: how far each stands from the middle, by height, and which way */
    const apart = z => { const q = cl(z / H(), 0, 1); return S.k.apart * S.breadth * (1 - ss(.35, .95, q)); }, turnT = () => S.spin * 1.05;
    /** metres from a place to the wall (below 0: inside), and the middle it turns round there */
    function near(x, y, z) { const a = axis(z), R = girth(z), s = apart(z); if (s < .5) { const r = Math.hypot(x - a[0], y - a[1]); return { d: r - R, r, R, cx: a[0], cy: a[1] }; } let b = null; for (const g of [-1, 1]) { const t = turnT() + z * .012, cx = a[0] + g * s * Math.cos(t), cy = a[1] + g * s * Math.sin(t), r = Math.hypot(x - cx, y - cy); if (!b || r - R < b.d) b = { d: r - R, r, R, cx, cy }; } return b; }
    const wall = (x, y, z = 0) => near(x, y, z).d;
    /** the wind at a place, in m/s: [east, north, up]. Strongest at the wall, outside it falls off with (R / r) to the .65; near the ground it is drawn in, inside and close to the wall it lifts */
    function wind(x, y, z = 1.5) { const s = apart(z); if (s < .05) return round(near(x, y, z), x, y, z); const a = axis(z), R = girth(z), t = turnT() + z * .012, o = [0, 0, 0], two = [-1, 1].map(g => { const cx = a[0] + g * s * Math.cos(t), cy = a[1] + g * s * Math.sin(t), r = Math.hypot(x - cx, y - cy); return { d: r - R, r, R, cx, cy }; }), q = 1 / (1 + Math.exp(cl((two[0].d - two[1].d) / 7, -40, 40))); two.forEach((c, i) => { const w = i ? 1 - q : q; round(c, x, y, z).forEach((v, j) => o[j] += v * w); }); return o; }
    const round = (c, x, y, z) => { const k = S.k, V = k.wind * Math.pow(S.power, .5) * (1 + .22 * S.leap) * ss(.15, .85, S.down) * (1 - .6 * S.dying), r = Math.max(c.r, 1e-3), R = Math.max(c.R, 2), out = r > R, ground = Math.exp(-z / 40), vt = V * (out ? Math.pow(R / r, .65) : r / R), ex = (x - c.cx) / r, ey = (y - c.cy) / r, vi = .28 * vt * (out ? 1 : r / R) * ground, lo = 1 - Math.exp(-(z + 1.2) / 3.2), up = V * .62 * Math.exp(-(((r - R) / (R * .55 + 4)) ** 2)) * lo + (out ? 0 : V * .22 * lo * (1 - r / R)); let wx = -ey * vt - ex * vi, wy = ex * vt - ey * vi;
      for (const w of S.W) { if (w.s < .05) continue; const p = whirl(w), dx = x - p[0], dy = y - p[1], q = Math.max(Math.hypot(dx, dy), .1), a = p[2], v = V * .45 * w.s * (q < a ? q / a : (a / q) ** 1.2) * Math.exp(-z / (p[3] * .6)); wx -= dy / q * v; wy += dx / q * v; }
      const far = Math.min(1, (R * 6 / Math.max(r, R * 6))); return [wx + S.vx * far, wy + S.vy * far, up]; };
    /** a small whirl at the foot: [x, y, breadth, height] */
    const whirl = w => { const a = axis(0), R = girth(0) + .001; return [a[0] + Math.cos(w.a) * R * w.r, a[1] + Math.sin(w.a) * R * w.r, R * .20 * (.7 + .3 * w.v), R * 1.5 * w.s]; };
    /** dt seconds later. to: { x, y: where the CLOUD goes (the foot follows it about a second and a half later), kind, power, breadth, life: 'lives' or 'dies', leap: 0 to 1, the jump at a drop } */
    function step(dt, to = {}) { S.t += dt; if (to.kind && KINDS[to.kind]) S.kind = to.kind; if (to.power != null) S.power += (to.power - S.power) * Math.min(1, dt * .9); if (to.breadth != null) S.breadth += (to.breadth - S.breadth) * Math.min(1, dt * .5); if (to.life) S.life = to.life === 'dies' ? 'dies' : S.life === 'dies' ? 'born' : S.life; if (to.leap) S.leap = Math.max(S.leap, to.leap); S.leap *= Math.exp(-dt * .42);
      const K = KINDS[S.kind], e = 1 - Math.exp(-dt * .42); for (const n of NUM) S.k[n] += (K[n] - S.k[n]) * e; const P = S.P, x0 = P[0][0], y0 = P[0][1];
      if (to.x != null) { P[3][0] = to.x; P[3][1] = to.y; } for (let i = 2; i >= 0; i--) { const a = P[i], b = P[i + 1], q = 1 - Math.exp(-dt / .52); a[0] += (b[0] - a[0]) * q; a[1] += (b[1] - a[1]) * q; const dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy), far = 9 + S.H * .11; if (d > far) { a[0] = b[0] + dx / d * far; a[1] = b[1] + dy / d * far; } }
      S.x = P[0][0]; S.y = P[0][1]; if (dt > 0) { const f = Math.min(1, dt * 3); S.vx += ((S.x - x0) / dt - S.vx) * f; S.vy += ((S.y - y0) / dt - S.vy) * f; }
      if (S.life === 'born') { S.down = Math.min(1, S.down + dt / 9); S.dying = Math.max(0, S.dying - dt / 4); if (S.down >= 1 && S.dying <= 0) S.life = 'lives'; } else if (S.life === 'dies') { S.dying = Math.min(1, S.dying + dt / 11); if (S.dying > .75) S.down = Math.max(0, S.down - dt / 7); if (S.down <= 0) S.life = 'gone'; }
      S.up += (ss(.34, .8, S.down) * (1 - .7 * S.dying) - S.up) * Math.min(1, dt * .8);
      const R = Math.max(R0(), 3), w = S.k.wind / R; S.spin += dt * Math.min(w * .34, 2.6); S.wave += dt * (.55 + .7 * S.dying);
      for (const q of S.W) { q.b += dt; q.a += dt * Math.min(3.2, w * .52) * q.v; q.r = .92 + .10 * Math.sin(q.b * .9); const want = S.k.whirls * S.up * ss(-.25, .55, Math.sin(q.b * .43 + q.v * 9)); q.s += (want - q.s) * Math.min(1, dt * 1.3); }
      for (const q of S.T) { q.at += dt; if (q.at >= PER) { const at = q.at % PER; Object.assign(q, fresh(q.n)); q.at = at; } } return S; }
    /** the numbers for the card (see SHAPE) */
    function uniforms() { const P = S.P, k = S.k, [a, b] = S.T, R = R0(), wa = .5 - .5 * Math.cos(a.at / PER * TAU), wb = 1 - wa; return {
      fa: [...P[0], ...P[1]], fb: [...P[2], ...P[3]], fg: [R, k.more * S.breadth * (1 - .75 * S.dying), k.open, S.H], fh: [tip(), wig(), S.wave % (TAU * 100), 70 * (1 - .6 * S.dying)], fe: [k.apart * S.breadth, turnT() % TAU, k.rain, S.dying],
      ft: [a.at - PER / 2, b.at - PER / 2, wa, wb], fo: [...a.o, a.L, ...b.o, b.L], fk: [k.billow, k.skirt * S.up, k.tall, k.veil * ss(.2, .9, S.down)], fs: [k.wind * Math.pow(S.power, .5), k.pale, S.up, S.power], fc: [...S.earth, k.whirls * S.up], fw: S.W.flatMap(whirl), fi: [S.t % 3600, S.vx, S.vy, S.leap] }; }
    return Object.assign(S, { step, axis, girth, near, wall, wind, whirl, uniforms, get foot() { return R0(); }, /** wall and wind at once for a thing of the land: how flat the wheat lies there (0 to 1) */ flat: (x, y) => ss(24, 58, Math.hypot(...wind(x, y, .6).slice(0, 2))) });
  }

  /* ================= the same shape for the card ================= */
  const SHAPE = `
uniform vec4 fa, fb, fg, fh, fe, fk, fs, fc, fi; uniform vec4 fw[4];
/* fa, fb: its middle at the ground, a third, two thirds and at the cloud; fg: foot, more, open, height; fh: its tip, how it winds, that wave, the mouth in the cloud; fe: apart, turn, rain, dying; fk: billow, skirt, tall, veil; fs: wind, pale, dust up, power; fc: colour of the earth, whirls; fi: seconds, its way, leap */
vec2 axis(float z){ float q = clamp(z/fg.w, 0., 1.2), e = min(q, 1.), k = 1. - e, w = fh.y*sqrt(e)*(1.15 - e); return fa.xy*k*k*k + fa.zw*3.*k*k*e + fb.xy*3.*k*e*e + fb.zw*e*e*e + w*vec2(sin(q*7.2 - fh.z), cos(q*5.8 - fh.z*.83)); }
float girth(float z){ float q = clamp(z/fg.w, 0., 1.15), R = fg.x + fg.y*pow(max(q, 1e-4), fg.z) + fh.w*pow(q, 7.); return fh.x <= 0. ? R : R*(1. - exp(-max(0., z - fh.x)/(fg.w*.16))); }
float apartAt(float z){ return fe.x*(1. - smoothstep(.35, .95, clamp(z/fg.w, 0., 1.))); }
/* from the middle of the one it belongs to */
vec2 fromMid(vec3 p);
/* its shadow: from a place on the land towards the low sun, past the funnel or through it */
float shadowOf(vec3 p){ if (fg.x < .5) return 1.; float hl = length(sun.xy), k = sun.z/hl; vec2 s = sun.xy/hl; float a = dot(fa.xy - p.xy, s); if (a < -fg.x*1.6 - 4.) return 1.; vec2 o = axis(min(p.z + max(a, 0.)*k, fg.w)) - p.xy; a = max(dot(o, s), 0.); float z = p.z + a*k; if (z > fg.w) return 1.; float R = girth(z)*1.02 + fg.x*fk.y*.5*exp(-z/(fg.x*fk.z*.42 + 1.)), side = abs(dot(o, vec2(-s.y, s.x))); if (fe.x > .5) { float g = apartAt(z); side = min(abs(side - g*abs(cos(fe.y + 1.))), side + g*.2); }
  side += (textureLod(nz, p.xy*.011 + fi.x*vec2(.05, .03), 1.).r - .5)*(R*.5 + 3.); float soft = 1.5 + a*.045 + R*.08; return 1. - .90*smoothstep(R + soft, R - soft, side)*smoothstep(-fg.x*.6, fg.x*.5, dot(fa.xy - p.xy, s))*smoothstep(fg.w, fg.w*.8, z); }
/* how flat everything lies there (0 to 1) and which way; the wind is the law's */
float flatAt(vec2 p, out vec2 way){ vec2 v = fromMid(vec3(p, 0.)); float r = max(length(v), .1), R = max(fg.x, 1.); vec2 e = v/r; way = normalize(vec2(-e.y, e.x) - .28*e); return smoothstep(24., 58., fs.x*1.04*(r > R ? pow(R/r, .65) : r/R))*fs.z; }
/* threads that run with that wind, drawn in towards the foot: x across them, y along (it repeats every round) */
vec2 thread(vec2 v, float n, float m){ float th = atan(v.y, v.x); return vec2((log(max(length(v), .5)) + .28*th)*n/1.7593, th*m/6.2831853); }
vec2 fromMid(vec3 p){ vec2 v = p.xy - axis(p.z); float s = apartAt(p.z); if (s < .5) return v; float t = fe.y + p.z*.012; vec2 c = s*vec2(cos(t), sin(t)); return dot(v, c) > 0. ? v - c : v + c; }
`;
  const FULLV = `#version 300 es
precision highp float; out vec2 Q; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); Q = p*.5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  /* the noise: 128 x 128 x 128, repeats without a seam. r: cauliflower, large and small; g: finer lumps; b: threads; a: grain. Whole-number dice (Intel chips break fract() of big products into tiles) */
  const NOISEF = `#version 300 es
precision highp float; precision highp int; in vec2 Q; out vec4 o; uniform float slice;
uvec3 dice(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 h(ivec3 c, int n, uint s){ c = ((c % n) + n) % n; return vec3(dice(uvec3(c) + s*uvec3(71u, 113u, 331u)) >> 8u)/16777216.; }
float cell(vec3 p, int n, uint s){ p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i); float d = 9.; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 q = vec3(x, y, z) + h(i + ivec3(x, y, z), n, s) - f; d = min(d, dot(q, q)); } return 1. - sqrt(d); }
float gr(ivec3 i, vec3 f, int n, uint s){ return dot(h(i, n, s)*2. - 1., f); }
float soft(vec3 p, int n, uint s){ p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i), u = f*f*f*(f*(f*6. - 15.) + 10.); vec2 e = vec2(0., 1.); ivec2 k = ivec2(0, 1);
  return mix(mix(mix(gr(i, f, n, s), gr(i + k.yxx, f - e.yxx, n, s), u.x), mix(gr(i + k.xyx, f - e.xyx, n, s), gr(i + k.yyx, f - e.yyx, n, s), u.x), u.y), mix(mix(gr(i + k.xxy, f - e.xxy, n, s), gr(i + k.yxy, f - e.yxy, n, s), u.x), mix(gr(i + k.xyy, f - e.xyy, n, s), gr(i + k.yyy, f - e.yyy, n, s), u.x), u.y), u.z); }
void main(){ vec3 p = vec3(Q, slice);
  float w = cell(p, 5, 1u)*.60 + cell(p, 10, 2u)*.28 + cell(p, 20, 3u)*.14, q = soft(p, 4, 4u)*.55 + soft(p, 8, 5u)*.28 + soft(p, 16, 6u)*.14;
  float g = cell(p, 13, 7u)*.58 + cell(p, 26, 8u)*.28 + cell(p, 52, 9u)*.14;
  float a = soft(p + .06*vec3(soft(p, 5, 20u), soft(p, 5, 21u), soft(p, 5, 22u)), 6, 10u), b = soft(p, 13, 11u), c = soft(p, 27, 12u), t = 1. - (abs(a)*1.7 + abs(b)*.85 + abs(c)*.42);
  float e = soft(p, 22, 13u)*.6 + soft(p, 44, 14u)*.42 + soft(p, 9, 15u)*.25;
  o = vec4(clamp((w - .52)*1.15 + q*.75 + .5, 0., 1.), clamp((g - .50)*1.5 + .5, 0., 1.), clamp((t - .62)*1.25 + .5, 0., 1.), clamp(e*1.15 + .5, 0., 1.)); }`;
  /* what the air is made of at a place. The noise is wound round the storm like cloth round a pole: across the way round (a whole number of times, so that it has no seam), up in breadths (so that it grows with the funnel), and climbing in the direction it turns */
  const AIR = `
uniform highp sampler3D air3; uniform vec4 ft; uniform vec4 fo[2]; // ft: how old both copies are (seconds) and how much of each is seen; fo: where each lies in the noise, how often it goes round
float turnAt(float r, float R){ float x = r/R; return fs.x/(R*.40 + fg.x*.60)*.66*(x < 1. ? 1. : pow(x, -1.35)); }
float upOf(float z){ float a = max(fg.y*.8, 1.); return fg.w/a*log(1. + a*max(z, 0.)/(fg.w*fg.x)); }
vec3 wound(float a, float h, float x, float n, float k, float lay){ return vec3(a*n*k, h*n/(2.*PI)*lay*k - a*floor(n*lay*.30*k + .5), x*n/(2.*PI)*1.5*k); }
vec4 carried(float a, float h, float x, float om, float up, float k, float lay, float lod){ vec4 m = textureLod(air3, wound(a - om*ft.x/(2.*PI), h - up*ft.x, x, fo[0].w, k, lay) + fo[0].xyz, lod), n = textureLod(air3, wound(a - om*ft.y/(2.*PI), h - up*ft.y, x, fo[1].w, k, lay) + fo[1].xyz, lod); return .5 + ((m - .5)*ft.z + (n - .5)*ft.w)/sqrt(ft.z*ft.z + ft.w*ft.w); }
float skirtAt(float z){ return fk.y*exp(-z/(fg.x*fk.z*.42 + 1.)); }
`;
  /* d: how thick (0 to 1), e: how earthy (0 to 1), x: how far out in breadths, s: how far from the wall (below 0: inside) */
  const BODY = `
struct Air { float d, e, x, R, s, hol; vec4 n, m; };
/* the wall without its fine lumps: two reads. What it needs of a place it gives back, so that the fine ones needn't work it out again */
float wallAt(vec3 p, float lod, out vec4 n, out float x, out float R, out vec4 w){ vec2 v = fromMid(p); float r = length(v); R = max(girth(p.z), .01); x = r/R; float sk = skirtAt(p.z), foot = exp(-p.z/(fg.x*1.3 + 2.)), a = atan(v.y, v.x)/(2.*PI), h = upOf(p.z), om = turnAt(r, R), up = fs.x/fg.x*.16*exp(-max(0., x - .9)*1.4); n = carried(a, h, x, om, up, 1., 2.4, lod); w = vec4(a, h, om, up);
  float wh = 0.; if (fc.w > .02 && p.z < fg.x*2.2) for (int i = 0; i < 4; i++) { vec4 q = fw[i]; if (q.w < 1.) continue; float t = p.z*.045, cs = cos(t), sn = sin(t); vec2 c = q.xy - fa.xy; c = vec2(cs*c.x - sn*c.y, sn*c.x + cs*c.y); wh += exp(-dot(v - c, v - c)/(q.z*q.z*(.8 + p.z/q.w)))*smoothstep(q.w, q.w*.35, p.z); }
  return x - 1. - sk*(.55 + .9*n.r) - wh*.42 - ((n.r - .5)*1.55 + (n.g - .5)*.55)*fk.x*(.55 + .6*foot); }
Air airAt(vec3 p, float lod){ Air A; vec4 w; float s = wallAt(p, lod, A.n, A.x, A.R, w); A.m = carried(w.x, w.y, A.x, w.z, w.w, 4., 2., lod + 2.); float foot = exp(-p.z/(fg.x*1.3 + 2.)), q = p.z/fg.w; A.hol = A.x - 1. - skirtAt(p.z)*.9;
  s -= ((A.m.r - .5)*.42 + (A.m.g - .5)*.26 + (A.m.a - .5)*.12)*fk.x*(.6 + .4*foot); A.s = s; float ed = .045 + .16*smoothstep(.1, .8, q), body = smoothstep(ed, -ed, s);
  float ve = smoothstep(.58, .90, A.n.b*.55 + A.m.b*.45)*smoothstep(1.35, .05, s)*smoothstep(-.1, .1, s)*fk.w; A.d = max(body*(.70 + .6*A.m.g), ve*.30) + smoothstep(1.4, 0., s)*foot*foot*.030*fs.z*(.4 + 1.2*A.m.b); A.d *= smoothstep(-.02, .06, girth(p.z)/max(fg.x, 1.));
  A.e = clamp(foot*1.1 + skirtAt(p.z)*.8 + (1. - fs.y)*.55 - smoothstep(.0, .55, q)*.35 + (A.n.g - .5)*.5, 0., 1.); if (fe.w > .01) A.d *= mix(1., smoothstep(.0, .35, A.n.r + .25 - fe.w*(.35 + .9*sin(PI*clamp(q, 0., 1.)))), smoothstep(.05, .3, fe.w)); return A; }
float thick(float s, float z){ return smoothstep(.07, -.07, s)*.95; }
`;
  /* the sheet of light round the storm: across the way round (0 to 1), up in tiles by height, in every tile the distance from the middle. r: what is left of the sun, g: the same as the milk of the dust passes it on, b: how open it lies to the sky */
  const LX = 64, LR = 14, LZ = 36, REACH = 2.7;
  const LIT = `const vec3 LS = vec3(${LX}., ${LR}., ${LZ}.); float zOf(float w){ return fg.w*1.1*w*w; } float wOf(float z){ return sqrt(max(z, 0.)/(fg.w*1.1)); }`;
  const LIGHTF = LAND => LAND + LIT + AIR + BODY + `in vec2 Q; layout(location = 0) out vec4 o; void main(){ vec2 c = floor(gl_FragCoord.xy); float iz = floor(c.y/LS.y), ir = c.y - iz*LS.y; float a = (c.x + .5)/LS.x*2.*PI, z = zOf((iz + .35)/(LS.z - 1.)), R = girth(z), x = ir/(LS.y - 1.)*${REACH}; vec2 e = vec2(cos(a), sin(a)); vec3 p = vec3(axis(z) + e*max(x, .02)*(R + skirtAt(z)*fg.x), z); if (fe.x > 1.) p = vec3(axis(z) + e*x*(R + apartAt(z)), z);
  vec4 n, w; float x_, R_; float od = 0., s = fg.x*.05 + .6, st = s*1.6; float sg = 7./(fg.x + 8.); for (int i = 0; i < 9; i++) { vec3 q = p + sun*s; if (q.z > fg.w) break; od += thick(wallAt(q, 1.6, n, x_, R_, w), q.z)*st; s += st; st *= 1.42; } float ou = 0.; vec3 up = normalize(vec3(e*.75, .8)); s = fg.x*.06 + 1.; st = s*1.7; for (int i = 0; i < 4; i++) { vec3 q = p + up*s; ou += thick(wallAt(q, 2., n, x_, R_, w), q.z)*st; s += st; st *= 1.7; } o = vec4(exp(-od*sg), exp(-od*sg*.22), exp(-ou*sg*.30), 1.); }`;
  const LITAT = `uniform sampler2D lit3; vec3 litAt(vec2 v, float z, float R){ float a = atan(v.y, v.x)/(2.*PI), x = length(v)/(fe.x > 1. ? R + apartAt(z) : R + skirtAt(z)*fg.x), w = clamp(wOf(z), 0., 1.)*(LS.z - 1.) - .35, i = clamp(floor(w), 0., LS.z - 2.), f = clamp(w - i, 0., 1.), y = clamp(x/${REACH}, 0., 1.)*(LS.y - 1.) + .5; vec2 u = vec2(a, 0.); return mix(texture(lit3, vec2(a, (i*LS.y + y)/(LS.y*LS.z))).rgb, texture(lit3, vec2(a, ((i + 1.)*LS.y + y)/(LS.y*LS.z))).rgb, f); }`;
  /* how far the land is there: from its depth, one sample a dot (the distance in its picture is a mixture wherever leaves and grass have soft edges) */
  const FAR = `uniform highp sampler2D deep; float farAt(vec2 q, vec3 d){ float z = texelFetch(deep, ivec2(q*vec2(textureSize(deep, 0))), 0).r; return z > .99999 ? 6e4 : NR/(1. - z)/max(dot(M*d, vec3(0., 1., 0.)), .01); }`;
  /* the walk through it */
  const MARCHF = LAND => LAND + LIT + AIR + BODY + LITAT + FAR + `in vec2 Q; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2; uniform sampler2D land; uniform vec4 fq; // fq: steps, how long, relief, turn of the dice
void main(){ vec3 d = rayAt(Q); float maxT = farAt(Q, d); o = vec4(0.); o2 = vec4(6e4, 0., 0., 0.);
  float hl = max(length(d.xy), 1e-3), jit = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy) + fq.w*5.588, vec2(.06711056, .00583715)))); float ceil_ = fg.w*1.08; if (d.z > 1e-4) maxT = min(maxT, (ceil_ - cam.z)/d.z); if (d.z < -1e-4) maxT = min(maxT, cam.z/-d.z);
  // the round pillar it can never leave
  float Rb = max(fg.x*(1. + fk.y)*2.7, girth(ceil_)*1.5) + apartAt(0.); vec2 mid = (fa.xy + fb.zw)*.5; Rb += length(fa.xy - fb.zw)*.5 + fh.y; vec2 k = cam.xy - mid; float b = dot(k, d.xy)/hl, c = dot(k, k) - Rb*Rb, D = b*b - c; if (D < 0.) return; D = sqrt(D); float t = max((-b - D)/hl, .4); maxT = min(maxT, (-b + D)/hl);
  float sg = 7./(fg.x + 8.), T = 1., zt = 0., zw = 0.; vec3 C = vec3(0.); int N = int(fq.x); float ph = max(dot(d, sun), 0.); ph = .62 + .55*ph*ph + 2.2*pow(ph, 9.); bool first = true;
  for (int i = 0; i < N; i++) { if (t > maxT || T < .012) break; vec3 p = cam + d*t; vec2 v0 = p.xy - axis(p.z); float R0 = girth(p.z), sk = skirtAt(p.z), r0 = length(v0) - apartAt(p.z), out_ = r0 - R0*(1. + sk*1.25 + fk.x*.75) - R0*.75*fk.w; float dt = max(fg.x*.055 + .35, t*.0075)*fq.y; if (out_ > dt) { t += out_*.62 + (first ? jit*dt : 0.); first = false; continue; } if (first) { t += jit*dt; first = false; p = cam + d*t; }
    float lod = max(0., log2(t/(lens*res.y/view.w)*2.*128.*fo[0].w/(2.*PI*fg.x)*1.6)); Air A = airAt(p, lod); float a = 1. - exp(-A.d*sg*dt); if (a > .003) { a = min(a, t > maxT - dt ? a*clamp((maxT - t)/dt, 0., 1.) : a);
      vec2 v = p.xy - axis(p.z); vec3 L = litAt(v, p.z, A.R); float near_ = 1.; if (fq.z > .5) { vec4 n_, w_; float x_, R_, od = 0., s = fg.x*.06 + .7; for (int j = 0; j < 2; j++) { vec3 q = p + sun*s; od += thick(wallAt(q, lod, n_, x_, R_, w_) - ((A.m.r - .5)*.42)*fk.x*.6, q.z)*s*(j == 0 ? 1. : 1.4); s *= 2.7; } near_ = exp(-od*sg*.9); }
      float hol = clamp(.5 + A.hol/(fk.x*1.3 + .05), 0., 1.), cav = mix(.22, 1.12, hol)*(.70 + .6*A.m.r);
      vec3 al = mix(vec3(.46, .49, .52), fc.rgb, A.e), n = vec3(v/max(length(v), .1), 0.); vec3 su = SUNC*patchy(p.xy - sun.xy*p.z*3.)*(min(L.r*1.25, near_)*ph + L.g*.16)*(1. - .55*sky2.z); vec3 am = amb(vec3(n.xy, .3))*(.25 + 1.0*L.b)*cav;
      vec3 cc = al*(su*mix(.6, 1.15, cav) + am); cc += al*vec3(.62, .74, 1.)*((fl.x + fl.y + fl.z)*.30*smoothstep(0., 1., p.z/fg.w + .25) + fl.w*.55); cc += vec3(.5, 1., .92)*pw.w*exp(-length(p - pw.xyz)*.025)*.8; cc = fogged(cc, d, t*.8); C += T*a*cc; zt += T*a*t; zw += T*a; T *= 1. - a; }
    t += dt; }
  float al = 1. - T; o = vec4(C, al); if (zw > .001) o2 = vec4(zt/zw, 0., 0., 0.); }`;
  /* laid over the land, dot by dot: only from neighbours that stand as far away as this dot */
  const LAID = `uniform vec4 ft_; uniform sampler2D vol, volz; ${FAR} vec4 laidOver(vec2 Q, vec4 g){ vec3 d = rayAt(Q); g.a = farAt(Q, d); vec2 sz = vec2(textureSize(vol, 0)), u = Q*sz - .5, i = floor(u), f = u - i; vec4 s = vec4(0.); float w = 0.; for (int k = 0; k < 4; k++) { vec2 q = vec2(k & 1, k >> 1); ivec2 c = ivec2(clamp(i + q, vec2(0.), sz - 1.)); vec2 qc = (vec2(c) + .5)/sz; float lt = farAt(qc, rayAt(qc)), e = abs(1./lt - 1./g.a)*min(lt, g.a); vec2 b = mix(1. - f, f, q); float ww = (b.x*b.y + 1e-3)/(1. + 60.*e); s += texelFetch(vol, c, 0)*ww; w += ww; } s /= w;
  // the hard, sheared edge along the ground: earth that runs over the land in threads, drawn in towards the foot, seen dot by dot
  if (g.a < 2000. && fs.z > .02) { vec3 p = cam + d*g.a; vec2 v = fromMid(vec3(p.xy, 0.)); float r = length(v), R = max(fg.x, 1.), V = fs.x*(r > R ? pow(R/r, .65) : r/R); float go = smoothstep(27., 62., V)*fs.z; if (go > .004 && p.z < 12.) { float hs = 1.1 + 1.6*go, dz = cam.z - p.z, od = hs*(abs(dz) < .02 ? g.a*exp(-p.z/hs)/hs : (exp(-p.z/hs) - exp(-cam.z/hs))/dz*g.a); float om = V/max(r, R)*.75/6.2831853, l = max(0., log2(g.a/(lens*res.y/view.w)*90.)); vec2 q = thread(v, 11., 4.), q2 = thread(v, 37., 11.); float a = mix(textureLod(nz, q - vec2(0., om*ft_.x*4.), l*.5).r, textureLod(nz, q + vec2(.31, .5 - om*ft_.y*4.), l*.5).r, ft_.w), b = mix(textureLod(nz, q2 - vec2(0., om*ft_.x*11.), l).g, textureLod(nz, q2 + vec2(.7, .2 - om*ft_.y*11.), l).g, ft_.w); float th = smoothstep(.48, .74, a*.62 + b*.38)*go; float al = 1. - exp(-min(od, 9.)*th*.42); vec3 c = fc.rgb*(SUNC*patchy(p.xy)*shadowOf(p)*(.55 + .6*b)*(1. - .55*sky2.z) + amb(vec3(0., 0., 1.))*.9 + bolted(vec3(0., 0., 1.))); c = fogged(c, d, g.a); s = vec4(s.rgb + (1. - s.a)*c*al*.92, 1. - (1. - s.a)*(1. - al*.92)); } }
  return s; }`;

  /* ================= what it needs on the card ================= */
  /* the land's head knows an older, simpler storm: this one's shape takes its place */
  const own = src => src.replace(/vec2 axis\(float z\)\{[^\n]*\n/, () => SHAPE).replace('float lit(vec3 p){ return lit0(p)*patchy(p.xy); }', 'float shadowOf(vec3 p); float lit(vec3 p){ return lit0(p)*patchy(p.xy)*shadowOf(p); }'), swap = (s, a, b, what) => { const n = s.replace(a, () => b); if (n === s) console.warn('storm-funnel: did not find ' + what); return n; };
  /** its programs, as { name: [vertex, fragment] }: hand them to R.programs with the others. LAND: the land's head (camera, sky, air, light), LAYF: the pass that lays the storm over the land (lightning and sparks stay as they are) */
  const programs = (LAND, LAYF) => { const L = own(LAND); return { fnNoise: [FULLV, NOISEF], fnLight: [FULLV, LIGHTF(L)], fnMarch: [FULLV, MARCHF(L)], fnLay: [FULLV, swap(own(LAYF), /vec2 e = 1\.\/vec2\(textureSize\(storm_, 0\)\);[^\n]*\n/, 'vec4 s = laidOver(Q, g);\n', 'the place in the laid pass').replace('void main(){', () => LAID + '\nvoid main(){')] }; };
  /** the land's own programs, changed so that they know this storm: { name: [vertex, fragment] } in, the same out */
  const patch = LANDS => { const P = Object.fromEntries(Object.entries(LANDS).map(([n, l]) => [n, l.map(own)]));
    // the wheat and the grass lie flat, all in one direction, the more the nearer
    P.tuft[0] = swap(P.tuft[0], 'W_ = P; U = vec2(q.x,', '{ vec2 wy_; float fl_ = flatAt(p, wy_)*(.9 + .1*sin(time*17. + a*40.)); P.z *= 1. - .78*fl_; P.xy += wy_*fl_*q.y*hh*1.05; } W_ = P; U = vec2(q.x,', 'the tufts');
    let g = P.ground[1]; g = swap(g, 'Hh *= 1. - smoothstep(.08, .5, mix(ma.w, mp.w, m));', 'Hh *= (1. - smoothstep(.08, .5, mix(ma.w, mp.w, m)))*(1. - .88*mix(flA_, flP_, m));', 'the standing stalks'); g = swap(g, 'float best = 1e9;', 'vec2 wyA_; float flA_ = flatAt(A, wyA_); float best = 1e9;', 'the start of the stalks');
    g = swap(g, '// the stalks that stand up', `vec2 wy_; float flP_ = flatAt(P, wy_); if (flP_ > .01) { vec2 v_ = fromMid(vec3(P, 0.)); float oct = smoothstep(fg.x*1.5, fg.x*5., length(v_)), fade = smoothstep(.35, .06, px); float t1 = mix(texture(nz, thread(v_, 13., 5.)).r, texture(nz, thread(v_, 37., 9.) + .37).r, oct), t2 = mix(texture(nz, thread(v_, 61., 21.)).a, texture(nz, thread(v_, 171., 40.) + .2).a, oct), run_ = texture(nz, thread(v_, 7., 3.) - vec2(0., time*.42)).g; bool gr_ = k == 0 || k == 1 || k == 3 || verge; vec3 st_ = (k == 0 || k == 3 ? vec3(.47, .335, .165) : mix(grn, vec3(.33, .30, .14), .55))*(.42 + .75*t1 + .55*(t2 - .3)*fade)*(.72 + .42*dot(wy_, d.xy) + .5*smoothstep(.45, .75, run_)); c = mix(c, gr_ ? st_ : c*(.7 + .7*t1), flP_*smoothstep(4.4, 5.6, al)*(mp.w > .4 ? .3 : 1.)); H *= 1. - .88*flP_; }
  // the stalks that stand up`, 'the bare ground'); P.ground[1] = g; return P; };
  /** level 0 (small chip, lowest) to 3 (the big card) */
  const LEVELS = [{ part: .25, steps: 26, long: 1.9, relief: 0, light: 2 }, { part: .34, steps: 38, long: 1.35, relief: 0, light: 2 }, { part: .5, steps: 56, long: 1, relief: 1, light: 1 }, { part: .5, steps: 84, long: .72, relief: 1, light: 1 }];
  function make(gl, P) {
    const S3 = 128, none = gl.createVertexArray(), tex2 = (w, h, f, lin, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); const m = lin ? gl.LINEAR : gl.NEAREST; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, m], [gl.TEXTURE_MAG_FILTER, m], [gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const fbo = (...ts) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (ts.length > 1) gl.drawBuffers(ts.map((t, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
    const air = gl.createTexture(), airF = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_3D, air); gl.texStorage3D(gl.TEXTURE_3D, 8, gl.RGBA8, S3, S3, S3); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
    const lightT = tex2(LX, LR * LZ, gl.RGBA8, true, true), lightF = fbo(lightT); let vol = null, deep = null, made = 0, frame = 0; const dropDeep = () => { if (deep) { gl.deleteTexture(deep.t); gl.deleteFramebuffer(deep.f); } deep = null; }, dropVol = () => { if (!vol) return; gl.deleteTexture(vol.t); gl.deleteTexture(vol.z); gl.deleteFramebuffer(vol.f); vol = null; }; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    function use(p, o) { gl.useProgram(p.p); const L = p.at || (p.at = {}); let u = 0; for (const k in o) { let l = L[k]; if (l === undefined) l = L[k] = gl.getUniformLocation(p.p, k); if (!l) continue; const v = o[k]; if (typeof v === 'number') gl.uniform1f(l, v); else if (v === air) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_3D, v); gl.uniform1i(l, u++); } else if (Array.isArray(v) || v instanceof Float32Array) { const n = v.length; if (n === 2) gl.uniform2fv(l, v); else if (n === 3) gl.uniform3fv(l, v); else if (n === 9) gl.uniformMatrix3fv(l, false, v); else gl.uniform4fv(l, v); } else { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, v && v.t || v); gl.uniform1i(l, u++); } } }
    const full = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    /** a few slices of the noise; true when it stands. Ask it once a picture while the room opens, or make(999) for all at once */
    function build(n = 16) { if (made >= S3) return true; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, airF); gl.viewport(0, 0, S3, S3); for (; n-- > 0 && made < S3; made++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, air, 0, made); use(P.fnNoise, { slice: (made + .5) / S3 }); full(); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (made >= S3) { gl.bindTexture(gl.TEXTURE_3D, air); gl.generateMipmap(gl.TEXTURE_3D); } return made >= S3; }
    /** draws the storm s over the land. base: the land's own numbers (LAND); land: its picture; msaa: the framebuffer it was drawn in (its depth is taken from there, DEPTH_COMPONENT24); to: where the finished picture goes; w, h: its size */
    function draw(s, base, land, msaa, to, w, h, level = 2, more = {}) { if (!build(S3)) return; const Lv = LEVELS[level], U = { ...base, ...s.uniforms(), air3: air, lit3: lightT }, vw = Math.max(2, Math.round(w * Lv.part)), vh = Math.max(2, Math.round(h * Lv.part)); frame++;
      if (!deep || deep.w !== w || deep.h !== h) { dropDeep(); const t = tex2(w, h, gl.DEPTH_COMPONENT24, false), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); deep = { w, h, t, f }; } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, deep.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); U.deep = deep.t;
      if (!vol || vol.w !== vw || vol.h !== vh) { dropVol(); const t = tex2(vw, vh, gl.RGBA16F, true), z = tex2(vw, vh, gl.R16F, false); vol = { w: vw, h: vh, t, z, f: fbo(t, z) }; }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false); if (frame % Lv.light === 0 || frame < 3) { gl.bindFramebuffer(gl.FRAMEBUFFER, lightF); gl.viewport(0, 0, LX, LR * LZ); const { lit3, deep: d_, ...rest } = U; use(P.fnLight, rest); full(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, vol.f); gl.viewport(0, 0, vw, vh); use(P.fnMarch, { ...U, land, fq: [Lv.steps, Lv.long, Lv.relief, frame % 64] }); full();
      gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); use(P.fnLay, { ...U, ...more, ft_: U.ft, land, vol: vol.t, volz: vol.z }); full(); }
    const gone = () => { dropVol(); dropDeep(); gl.deleteTexture(air); gl.deleteFramebuffer(airF); gl.deleteTexture(lightT); gl.deleteFramebuffer(lightF); gl.deleteVertexArray(none); };
    return { draw, build, gone, light: lightT };
  }
  return { law, KINDS, LEVELS, SHAPE, programs, patch, make, parts: { own, AIR, BODY, LIT, LITAT, FULLV } };
})();
if (typeof module !== 'undefined') module.exports = StormFunnel; else globalThis.StormFunnel = StormFunnel;
