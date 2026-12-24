'use strict';
/* Wizard's Study: the spindle. In the middle of the tower a spiral bookcase turns on its axis, up through the dark and down through the floor;
   every song is a book on it. What faces you lies in stacks, spine toward you, the title from left to right; what is further round or a turn
   above stands upright. One candle on the reading desk at your right is the light, the moon through the window behind your left shoulder the cold second one.
   World: the spindle's axis is x = 0, y = 0; you stand at -y and look at +y; z up; metres. The walk is counted in bays (twenty to a turn). */
Rooms.add('wizard', R => {
const W = R.W, gl = R.gl, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x);
const NB = 20, AB = Math.PI * 2 / NB, PITCH = .36, BT = .024, CWID = .40, BD = .30, RD = (CWID + .036) / 2 / Math.sin(AB / 2), RO = RD + .014, FOV = .66, CAP = .31, RT = 5.4, LYE = 3.3;
const L = { rows: 2, ppm: 600, Dn: 2.2, ex: .5, eyeZ: 1.6, atZ: 1.45, zMid: 1.45, ZB: 1, step: .036, tier: .72, thE: 0, n: 0, nc: 0, nbays: 0, th: null, cell: null, zo: null, xo: null, cs: null, tot: null, seed: null, tanH: .6 };
const K = { cand: 1, moon: 1, amb: 1 };   // (for trying things out from outside)
const moon = { dir: [-.6, -.62, .5], win: [0, 0, 0], right: [1, 0, 0] }, cand = { p: [1, -2.4, 1.42], lean: [0, 0], I: 1 };
let mesh = {}, mat = {}, SU = null, bookMats = [], inst = [], modI = new Float32Array(16 * 96), lie = new Map(), outs = new Map(), tone = new Map(), lev = null, levG = null, P0 = { m: new Float32Array(12) };

/* ---------- the shaders ---------- */
const GL = n => n.toFixed(5);
// whole-number dice (the same on every graphics chip), the candle with what stands in its way, the moon through the window
const LIBS = `const float AB = ${GL(AB)}, RD = ${GL(RD)}, RO = ${GL(RO)}, PITCH = ${GL(PITCH)}, BT = ${GL(BT)}, CWH = ${GL(CWID / 2)};
float ih(ivec2 p){ uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8)*(1./16777216.); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); ivec2 I = ivec2(i); return mix(mix(ih(I), ih(I + ivec2(1, 0)), f.x), mix(ih(I + ivec2(0, 1)), ih(I + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
uniform vec4 cand, drum, occ[4]; uniform vec3 candC, winC, winR;
vec3 candl(vec3 P, vec3 n, vec3 v, vec3 base, float rough, float metal){ vec3 d = cand.xyz - P; float r2 = dot(d, d); d *= inversesqrt(r2); float nl = dot(n, d); if (nl <= 0.) return vec3(0.);
  vec3 h = normalize(d + v); float nh = max(dot(n, h), 0.), lh = max(dot(d, h), 0.), nv = max(dot(n, v), .05), a = max(rough*rough, .003), a2 = a*a, k = nh*nh*(a2 - 1.) + 1., Dg = a2/(3.14159*k*k + 1e-5), kk = a*.5, G = .25/((nv*(1. - kk) + kk)*(nl*(1. - kk) + kk) + 1e-4);
  vec3 f0 = mix(vec3(.04), base, metal), F = f0 + (1. - f0)*pow(1. - lh, 5.); return (base*(1. - metal)*(1. - F)*nl + F*min(Dg*G, 40.)*nl*3.14159)*candC*(cand.w/(r2 + .3)); }
// inside the spindle: does the candle see this place through the opening of its compartment? The boards and uprights lay their shadows, and they lean with the flame
float frameSh(vec3 P){ vec2 p2 = P.xy; if (dot(p2, p2) > RO*RO) return 1.; vec3 dv = cand.xyz - P; vec2 d = dv.xy; float A = dot(d, d), B = dot(p2, d), Cc = dot(p2, p2) - RO*RO, disc = B*B - A*Cc; if (disc <= 0.) return 1.; float t = (-B + sqrt(disc))/A; if (t >= 1.) return 1.;
  vec3 Q = P + dv*t; float far = length(dv)*t, th = atan(Q.x, -Q.y), bf = (th - drum.w)/AB + drum.x, b = floor(bf + .5), tl = (bf - b)*AB*RO, zc = mod(Q.z - (drum.y + (b - drum.x)*drum.z), PITCH), e = .0025 + far*.05;
  return smoothstep(CWH + e, CWH - e, abs(tl))*smoothstep(-e*.5, e, zc)*smoothstep(PITCH - BT + e*.5, PITCH - BT - e, zc); }
// what flies or stands between a place and the flame
float occSh(vec3 P){ vec3 dv = cand.xyz - P; float l = length(dv), sh = 1.; dv /= l; for (int i = 0; i < 4; i++){ if (occ[i].w <= 0.) continue; vec3 c = occ[i].xyz - P; float t = clamp(dot(c, dv), 0., l), dd = length(c - dv*t); sh *= mix(1., smoothstep(occ[i].w*.55, occ[i].w*(1.15 + t*.25), dd), smoothstep(0., .1, t)); } return sh; }
// the spindle's own great shadow on what is behind it
float drumSh(vec3 P){ vec2 a = P.xy, d = cand.xy - a; float t = clamp(-dot(a, d)/dot(d, d), 0., 1.); return smoothstep(RD - .15, RD + .3, length(a + d*t)); }
// the moon comes through a window of two lancets and a rose, leaded in diamonds; the snow that falls past it falls through its light
float moonAt(vec3 P){ vec3 nW = normalize(vec3(sunD.xy, 0.)); float t = dot(winC - P, nW)/max(dot(sunD, nW), .05); if (t < 0.) return 0.; vec3 Q = P + sunD*t - winC; float x = dot(Q, winR), y = Q.z, e = .012 + t*.007;
  float ax = abs(x) - .30, lan = smoothstep(.23 + e, .23 - e, abs(ax))*smoothstep(-1.35 - e, -1.35 + e, y), top = y - .5; if (top > 0.) lan *= smoothstep(e, -e, length(vec2(abs(ax) + .23, top)) - .46);
  vec2 rq = vec2(abs(x), abs(y - 1.3)); float rose = smoothstep(e, -e, min(length(rq - vec2(.13, 0.)), length(rq - vec2(0., .13))) - .13); float m = max(lan, rose); if (m < .002) return 0.;
  float lead = min(abs(fract((x + y)/.15) - .5), abs(fract((x - y)/.15) - .5))*.15; m *= mix(.45, 1., smoothstep(.004, .004 + e*.8, lead));
  for (int i = 0; i < 2; i++){ float sc = i == 0 ? .11 : .17; vec2 g = vec2(x + y*.25 + sin(time*.3 + y*2.)*.03, y + time*(i == 0 ? .19 : .11))/sc + float(i)*7.3; ivec2 ci = ivec2(floor(g)); vec2 o = vec2(ih(ci), ih(ci + 37))*.7 + .15; float fl = smoothstep(.17, .05, length(fract(g) - o))*step(ih(ci + 91), .55); m *= 1. - fl*.5; }
  return m; }
`;
const BOOK = Rooms.CARD + LIBS + `
float bandH(float u){ float bd = min(min(abs(u - .05), abs(u - .11)), min(abs(u - .89), abs(u - .95))); return smoothstep(.013, .003, bd); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  float seed = TI.w, pk = TI.y; vec3 col = vec3(mod(pk, 32.), mod(floor(pk/32.), 32.), floor(pk/1024.))/31.; col *= col;
  float f = TI.z, wear = mod(f, 16.)/15., hot = mod(floor(f/16.), 16.)/15., dim = mod(floor(f/256.), 16.)/15.;
  float kind = fract(seed*7.31), part = C.r, rough = .62, metal = 0., ao = 1.; vec3 v = normalize(eye - P), n = normalize(s.n), base;
  if (part > .9){   // the paper, seen from the side: sheet upon sheet
    float e = C.g > .5 ? O.x : O.y, li = vn(vec2(O.z*110. + seed*40., e*5.)), bl = vn(vec2(O.z*13., e*31. + seed*9.));
    base = mix(vec3(.50, .40, .26), vec3(.80, .71, .54), li)*(.72 + .3*bl)*(.45 + .55*smoothstep(.45, .33, abs(O.z))); rough = .9;
    if (fract(seed*3.7) > .78){ base = mix(base, vec3(.95, .7, .3), .7); metal = .7; rough = .42; } }
  else if (part > .6){ if (wear < C.g) discard; base = vec3(.78, .72, .58)*(.8 + .25*vn(O.xy*60. + seed*5.)); rough = .9; }
  else {
    vec2 g = part < .1 ? vec2(U.x*.35, U.y*.05 + seed) : O.xy*vec2(.35, .24) + seed*3.; float gr = vn(g*1100.), bl = fb(g*34.), aa = clamp(1.3 - fwidth(g.x)*1400., 0., 1.); gr = mix(.5, gr, aa);
    if (kind < .66){ base = col*(.5 + .8*bl)*(.82 + .36*gr); rough = mix(.34, .66, gr*bl*1.6); }                                               // leather
    else if (kind < .9){ float wv = sin(g.x*5200.)*sin(g.y*5200.)*aa; base = col*(.78 + .34*bl)*(.9 + .12*wv); rough = .93; }                  // cloth
    else { base = mix(vec3(.20, .16, .10), vec3(.42, .36, .25), bl)*(.9 + .1*gr); base = mix(base, base*(col*6. + .3), .35); rough = .5; }       // vellum
    if (part < .1){ float u = U.x, w = U.y, band = bandH(u);
      vec4 cd = TI.x >= 0. ? card(vec2(u, w)) : vec4(0.); float gm = sqrt(cd.r), bt = sqrt(cd.g), lab = cd.b;
      if (TI.x < 0.){ float ru = min(abs(u - .14), abs(u - .86)); gm = smoothstep(.0045, .002, ru)*step(.1, w)*step(w, .9); float rw = u*27., row = floor(rw), rl = ih(ivec2(int(row), int(seed*4096.))), fa = fract(seed*5.3);   // something is written there; from here it is only rows of gold
        float on = row > 15.5 + fa*3. && row < 20.5 ? 1. : row > 5.5 && row < 7.5 + fa ? 1. : 0.; gm = max(gm, on*step(.22, fract(rw))*step(fract(rw), .8)*step(abs(w - .5), .13 + .27*rl)*step(.32, vn(vec2(w*46. + row*7., seed*90.))));
        float dz = abs(u - .42)*3. + abs(w - .5); gm = max(gm, smoothstep(.02, .0, abs(dz - .2))*step(fa, .35)); }
      float fl = vn(vec2(u*310., w*46.) + seed*77.); gm *= smoothstep(wear*.45 - .22, wear*.45 + .04, fl*.75 + bl*.3);
      vec3 lc = fract(seed*9.7) < .5 ? vec3(.16, .02, .02) : fract(seed*9.7) < .8 ? vec3(.02, .02, .025) : vec3(.03, .09, .05); base = mix(base, lc*(.7 + .6*bl), lab*.92);
      float edge = max(max(smoothstep(.13, .0, w), smoothstep(.87, 1., w)), band*.8), rub = edge*(.25 + .75*wear)*smoothstep(.3, .7, fl); base = mix(base, base*1.9 + .035, rub*.55*(1. - gm));
      float ck = smoothstep(.02, .0, abs(vn(vec2(u*16. + seed*31., w*1.3)) - .5))*smoothstep(.3, .9, wear)*(1. - band); base = mix(base, base*2.4 + .05, ck*.45*(1. - gm)); base *= 1. - .4*bt;
      if (kind >= .9) base = mix(base, vec3(.03, .016, .01), gm*.95); else { base = mix(base, vec3(1., .74, .32)*(.85 + .25*fl), gm); metal = gm*.6; rough = mix(rough, .3 + .25*fl, gm); }
      ao *= .5 + .5*smoothstep(0., .09, min(w, 1. - w));
      n = bump(n, normalize(vec3((bandH(u - .004) - bandH(u + .004))*.9 + (gr - .5)*.25*(1. - gm), (bl - .5)*.2, 1.)), U); }
    else { ao *= .6 + .4*smoothstep(.5, .42, abs(O.x))*smoothstep(.5, .4, abs(O.y)); } }
  float k = 1. - dim*.82; base *= k; float shd = frameSh(P)*occSh(P);
  s.base = base; s.rough = rough; s.metal = metal; s.n = n; s.ao = ao*k; s.sun = moonAt(P); s.alpha = 1.; s.emis = candl(P, n, v, base, rough, metal)*shd*(1. + hot*.35); }`;
// dark oak, waxed by three hundred years of sleeves; part (C.r): 0 a board's flat, .25 its moulded edge, .5 an upright, .75 the panel behind the books, 1 furniture
const WOOD = LIBS + `uniform float inside;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float part = C.r, seed = TI.w*19.; vec3 n = normalize(s.n), v = normalize(eye - P); float ang = atan(O.x, -O.y)*RD, rad = length(O.xy);
  vec2 g = part > .9 ? (abs(N.z) > .7 ? O.xy*vec2(26., 1.) : vec2((O.x + O.y)*26., O.z)) : part > .6 ? vec2(ang*24. + floor(ang/.11)*5., O.z) : part > .4 ? vec2((rad + ang)*30., O.z) : vec2(rad*28., ang);
  g.x += seed; g.x += fb(g*vec2(.45, 2.1))*2.4; float gr = fb(vec2(g.x, g.y*1.3)), fine = vn(vec2(g.x*9., g.y*6.));
  vec3 base = mix(vec3(.014, .009, .006), vec3(.095, .058, .032), gr)*(.7 + .55*fine); float rough = .45 + .35*fine, ao = 1.;
  if (part < .9){ float zc = mod(O.z + .0001, PITCH); ao = mix(.3, 1., smoothstep(RD - .3, RO, rad))*mix(1., .55, smoothstep(.16, .33, zc)*step(.6, part)); }
  if (part > .6 && part < .9){ float sl = smoothstep(.004, .0012, abs(fract(ang/.11) - .5)*.11 - .052); base *= 1. - sl*.85; base *= .75; }
  if (part > .2 && part < .3){ base = mix(base, vec3(.19, .11, .055), .55*smoothstep(.35, .75, fine)); rough -= .12; }
  if (part > .4 && part < .6){ float fz = fract(O.z/.36*3.); float fl = smoothstep(.5, .1, abs(fract(rad*38.) - .5)); n = normalize(n + vec3(0., 0., 1.)*(smoothstep(.0, .06, fz) - smoothstep(.94, 1., fz))*.5); base *= .8 + .3*fl; }
  float dust = max(n.z, 0.)*fb(P.xy*9. + seed)*.5; base = mix(base, vec3(.11, .10, .09), dust*.55); rough = mix(rough, .95, dust);
  float shd = (inside > .5 ? frameSh(P) : drumSh(P))*occSh(P); s.base = base; s.rough = rough; s.n = n; s.ao = ao; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 0.)*shd*mix(.5, 1., ao); }`;
// the tower: stone laid in courses, its floor of worn flags
const STONE = LIBS + `
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); vec2 q; float flo = step(.7, n.z);
  if (flo > .5) q = P.xy*vec2(1.6, 1.25); else q = vec2(atan(P.x, P.y)*${GL(RT)}*1.9, P.z*3.3);
  float row = floor(q.y); q.x += ih(ivec2(int(row), 3))*.9; vec2 id = floor(q), f = fract(q); ivec2 I = ivec2(id); float r1 = ih(I), r2 = ih(I + 51);
  float gapw = .035 + .03*r2, e = (vn(q*7.) - .5)*.05, m = smoothstep(gapw, gapw + .05, min(f.x, 1. - f.x) + e)*smoothstep(gapw*1.2, gapw*1.2 + .07, min(f.y, 1. - f.y) + e);
  float big = fb(q*.7 + 3.), fine = vn(q*38.), pit = smoothstep(.72, .9, vn(q*11. + r1*20.));
  vec3 base = mix(vec3(.03, .03, .034), vec3(.10, .096, .092), big*.6 + r1*.5)*(.8 + .3*fine)*(1. - pit*.45); base = mix(vec3(.02, .018, .018), base, m);
  if (flo > .5){ base *= .8; float w = fb(P.xy*1.3); base = mix(base, base*1.5, smoothstep(.45, .7, w)*.5); }
  float hx = vn(q*7. + vec2(.05, 0.)) - vn(q*7.), hy = vn(q*7. + vec2(0., .05)) - vn(q*7.); vec3 tx = flo > .5 ? vec3(1., 0., 0.) : normalize(vec3(P.y, -P.x, 0.)), ty = flo > .5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  float ex = (smoothstep(gapw + .05, gapw, f.x) - smoothstep(gapw + .05, gapw, 1. - f.x)), ey = (smoothstep(gapw + .07, gapw, f.y) - smoothstep(gapw + .07, gapw, 1. - f.y)); n = normalize(n + tx*(hx*2.5 - ex*.6) + ty*(hy*2.5 - ey*.6));
  float rough = .82 + .15*fine; s.base = base; s.rough = rough; s.n = n; s.ao = mix(.35, 1., m); s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 0.)*drumSh(P)*occSh(P); }`;
const WAX = LIBS + `uniform vec4 lamp; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); float h = O.z, run = fb(vec2(atan(O.x, O.y)*3., h*14.)); vec3 base = mix(vec3(.72, .62, .42), vec3(.86, .80, .62), run);
  float top = smoothstep(lamp.x - .09, lamp.x, h); s.base = base; s.rough = .45; s.sss = 1.; s.n = n; s.sun = moonAt(P); s.emis = vec3(1., .5, .16)*top*top*lamp.y*1.3 + base*vec3(1., .55, .2)*lamp.y*.05; }`;
const BRASS = LIBS + `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); float t = fb(O.xy*60. + O.z*40.), sp = vn(O.xz*300.); vec3 base = mix(vec3(.62, .42, .16), vec3(.30, .22, .10), smoothstep(.4, .7, t)); float rough = .28 + .3*t + .1*sp;
  s.base = base; s.metal = 1.; s.rough = rough; s.n = n; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 1.); }`;
const FLAME = `uniform vec4 lamp; ${LIBS}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = vec2(U.x*2. - 1., 1. - U.y); float h = q.y; q.x -= lamp.z*h*h*1.4 + (vn(vec2(time*5.3, h*2.2 - time*3.)) - .5)*.34*h*h;
  float wd = mix(.52, .0, pow(h, 1.5))*smoothstep(.0, .16, h + .02) + .05*(1. - h), d = abs(q.x)/max(wd, .001), a = smoothstep(1., .5, d)*smoothstep(1., .9, h);
  vec3 c = mix(vec3(1., .30, .04), vec3(1.7, 1.25, .62), smoothstep(.15, .85, a*(1. - h*.55))); c = mix(c, vec3(.16, .3, 1.), smoothstep(.2, .0, h)*.75); float core = smoothstep(.5, .0, d)*smoothstep(.06, .3, h)*smoothstep(.95, .4, h);
  s.base = vec3(0.); s.sun = 0.; s.ao = 0.; s.rough = 1.; s.alpha = a; s.emis = (c*a*2.4 + vec3(1.6, 1.3, .9)*core*2.)*lamp.y; }`;

/* ---------- shapes ---------- */
// flat pieces from their corners, boxes, things turned on a lathe; col: what the shader is told about the piece
const Shape = () => { const a = [], n = [], u = [], c = [], ix = []; let col = [0, 0, 0, 1]; const cr = (p, q, r) => { const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...nn) || 1; return [nn[0] / l, nn[1] / l, nn[2] / l]; };
  const S = { a, n, u, c, ix, col(r, g = 0) { col = [r, g, 0, 1]; return S; },
    vert(p, nn, uv) { a.push(...p); n.push(...nn); u.push(...uv); c.push(...col); return a.length / 3 - 1; },
    quad(p, q, r, s, nn, uv) { nn = nn || cr(p, q, s); const b = a.length / 3; a.push(...p, ...q, ...r, ...s); for (let i = 0; i < 4; i++) { n.push(...nn); c.push(...col); } u.push(...(uv || [0, 1, 1, 1, 1, 0, 0, 0])); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
    box(x0, x1, y0, y1, z0, z1) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); return S; },
    lathe(prof, seg = 16, at = [0, 0, 0], wob = 0) { for (let k = 0; k < prof.length - 1; k++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], dz = z1 - z0, dr = r1 - r0, l = Math.hypot(dz, dr) || 1, nr = dz / l, nz = -dr / l, b = a.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, co = Math.cos(t), si = Math.sin(t), w0 = 1 + wob * Math.sin(t * 3 + z0 * 40), w1 = 1 + wob * Math.sin(t * 3 + z1 * 40); a.push(at[0] + co * r0 * w0, at[1] + si * r0 * w0, at[2] + z0, at[0] + co * r1 * w1, at[1] + si * r1 * w1, at[2] + z1); n.push(co * nr, si * nr, nz, co * nr, si * nr, nz); u.push(i / seg, 0, i / seg, 1); c.push(...col, ...col); } for (let i = 0; i < seg; i++) { const p = b + i * 2; ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } } return S; },
    mesh() { return W.mesh({ a, n, u, c, i: ix }); } }; return S; };
// a book, one unit long (x), deep (y, the spine at -y) and thick (z): the spine rounded, two boards that stand a little proud of the paper, slips of paper for the well-read
function bookMesh() { const S = Shape(), SY = .235, SZ = .05, BU = .05, n = 6; S.col(0);
  for (let i = 0; i <= n; i++) { const w = i / n, z = .5 - w, y = -.5 - BU * (1 - (2 * w - 1) ** 2), nn = [0, -1 / SY, (1 - 2 * w) * .96 / SZ]; S.vert([-.5, y, z], nn, [0, w]); S.vert([.5, y, z], nn, [1, w]); }
  for (let i = 0; i < n; i++) { const p = i * 2; S.ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
  S.col(.25); for (const s of [1, -1]) { const z0 = s * .44, z1 = s * .5; s > 0 ? S.quad([-.5, -.5, z1], [.5, -.5, z1], [.5, .5, z1], [-.5, .5, z1]) : S.quad([-.5, .5, z1], [.5, .5, z1], [.5, -.5, z1], [-.5, -.5, z1]);
    const lo = Math.min(z0, z1), hi = Math.max(z0, z1); S.quad([.5, -.5, lo], [.5, .5, lo], [.5, .5, hi], [.5, -.5, hi]); S.quad([-.5, .5, lo], [-.5, -.5, lo], [-.5, -.5, hi], [-.5, .5, hi]); S.quad([.5, .5, lo], [-.5, .5, lo], [-.5, .5, hi], [.5, .5, hi]); }
  S.col(1, 0); S.quad([.47, -.47, -.44], [.47, .47, -.44], [.47, .47, .44], [.47, -.47, .44]); S.quad([-.47, .47, -.44], [-.47, -.47, -.44], [-.47, -.47, .44], [-.47, .47, .44]); S.col(1, 1); S.quad([.47, .47, -.44], [-.47, .47, -.44], [-.47, .47, .44], [.47, .47, .44]);
  [[1, -.2, .21, .3, .05], [1, .05, -.12, .55, .08], [-1, -.28, -.05, .7, .06], [-1, .1, .27, .85, .04], [1, -.36, -.3, .95, .07]].forEach(([sx, y, z, thr, out]) => { S.col(.75, thr); const x0 = sx * .44, x1 = sx * (.5 + out); S.quad([x0, y - .05, z], [x1, y - .045, z + .012], [x1, y + .05, z + .012], [x0, y + .045, z], [0, 0, 1]); });
  return S.mesh(); }
// one bay of the spindle for one turn: a floor for every row, the panel behind the books, the upright at its right
function bayMesh(rows) { const S = Shape(), seg = 4, P = (r, f, z) => [r * Math.sin(f), -r * Math.cos(f), z], Nr = (f, s = 1) => [s * Math.sin(f), -s * Math.cos(f), 0], ri = RD - BD, H = rows * PITCH;
  for (let j = 0; j < rows; j++) { const z1 = j * PITCH, z0 = z1 - BT; for (let i = 0; i < seg; i++) { const f0 = -AB / 2 + AB * i / seg, f1 = f0 + AB / seg;
    S.col(0); S.quad(P(RO, f0, z1), P(RO, f1, z1), P(ri, f1, z1), P(ri, f0, z1), [0, 0, 1]); S.quad(P(ri, f0, z0), P(ri, f1, z0), P(RO, f1, z0), P(RO, f0, z0), [0, 0, -1]);
    S.col(.25); const b = S.a.length / 3, zm = (z0 + z1) / 2; for (const [f, uu] of [[f0, 0], [f1, 1]]) { S.vert(P(RO, f, z0), Nr(f).map((x, q) => q === 2 ? -.6 : x), [uu, 1]); S.vert(P(RO + .006, f, zm), Nr(f), [uu, .5]); S.vert(P(RO, f, z1), Nr(f).map((x, q) => q === 2 ? .6 : x), [uu, 0]); } S.ix.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); } }
  S.col(.75); for (let i = 0; i < seg; i++) { const f0 = -AB / 2 + AB * i / seg, f1 = f0 + AB / seg, b = S.a.length / 3; S.vert(P(ri, f0, -BT), Nr(f0), [0, 1]); S.vert(P(ri, f1, -BT), Nr(f1), [1, 1]); S.vert(P(ri, f1, H), Nr(f1), [1, 0]); S.vert(P(ri, f0, H), Nr(f0), [0, 0]); S.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  S.col(.5); { const f = AB / 2, hw = .018, t = [Math.cos(f), Math.sin(f), 0], q = (r, s, z) => { const p = P(r, f, z); return [p[0] + t[0] * s * hw, p[1] + t[1] * s * hw, z]; }, z0 = -BT - .06, z1 = H, r0 = ri, r1 = RO + .008;
    S.quad(q(r1, -1, z0), q(r1, 1, z0), q(r1, 1, z1), q(r1, -1, z1), Nr(f)); S.quad(q(r0, -1, z0), q(r1, -1, z0), q(r1, -1, z1), q(r0, -1, z1), [-t[0], -t[1], 0]); S.quad(q(r1, 1, z0), q(r0, 1, z0), q(r0, 1, z1), q(r1, 1, z1), t); }
  return S.mesh(); }
const cyl = (r, z0, z1, seg, inward) => { const S = Shape(); for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, p = (a, z) => [Math.sin(a) * r, Math.cos(a) * r, z], b = S.a.length / 3, s = inward ? -1 : 1; S.vert(p(a0, z0), [s * Math.sin(a0), s * Math.cos(a0), 0], [0, 1]); S.vert(p(a1, z0), [s * Math.sin(a1), s * Math.cos(a1), 0], [1, 1]); S.vert(p(a1, z1), [s * Math.sin(a1), s * Math.cos(a1), 0], [1, 0]); S.vert(p(a0, z1), [s * Math.sin(a0), s * Math.cos(a0), 0], [0, 0]); inward ? S.ix.push(b, b + 1, b + 2, b, b + 2, b + 3) : S.ix.push(b, b + 2, b + 1, b, b + 3, b + 2); } return S.mesh(); };
// the dark all round, a little warmer where the candle is and colder where the window is: what the gold has to mirror
function envPic() { const c = document.createElement('canvas'), w = c.width = 128, h = c.height = 64, g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#05060a'); gr.addColorStop(.45, '#0b0907'); gr.addColorStop(.55, '#0d0a07'); gr.addColorStop(1, '#070504'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const blob = (u, v, r, col) => { for (const o of [-w, 0, w]) { const x = u * w + o, y = v * h, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } };
  blob(.9, .5, 26, 'rgba(120,70,28,.5)'); blob(.9, .5, 7, 'rgba(255,190,110,.9)'); blob(.12, .36, 22, 'rgba(40,60,110,.45)'); blob(.12, .36, 5, 'rgba(150,180,255,.6)'); blob(.55, .3, 30, 'rgba(26,18,12,.6)'); return c; }

/* ---------- the shelf: which book lies where ---------- */
function layOut(n) { const list = R.list, th = L.th = new Float32Array(n), cell = L.cell = new Int32Array(n), zo = L.zo = new Float32Array(n), xo = L.xo = new Float32Array(n), seed = L.seed = new Float32Array(n), cs = [0], tot = []; let fill = 0, c = 0, prevA = null; const byA = R.ctx.sort() === 'artist';
  for (let k = 0; k < n; k++) { const t = list[k], d = t.dur || 200, len = String(t.title || '').length, sd = seed[k] = hash(t.key, 3); let h = clamp(.041 + (d - 120) / 300 * .03, .041, .074) + (sd - .5) * .006; if (len > 24) h = Math.max(h, .052); if (len > 46) h = Math.max(h, .064);
    if (k && (fill + h > CAP || (byA && t.artist !== prevA && fill > CAP * .45))) { tot.push(fill); c++; cs.push(k); fill = 0; } th[k] = h; cell[k] = c; xo[k] = fill; fill += h + .0015; prevA = t.artist; }
  tot.push(fill); cs.push(n); L.cs = Int32Array.from(cs); L.tot = Float32Array.from(tot); L.nc = n ? c + 1 : 0; L.nbays = Math.ceil(L.nc / L.rows);
  for (let i = 0; i < L.nc; i++) { let z = 0; for (let k = cs[i + 1] - 1; k >= cs[i]; k--) { zo[k] = z; z += th[k] + .0008; } } L.n = n; }
const PAL = [[.30, .035, .03], [.035, .13, .06], [.03, .055, .2], [.16, .08, .03], [.03, .03, .035], [.2, .04, .12], [.03, .13, .15], [.33, .2, .07], [.12, .02, .02], [.06, .07, .1]];
const pack = c => Math.round(clamp(Math.sqrt(c[0]), 0, 1) * 31) + Math.round(clamp(Math.sqrt(c[1]), 0, 1) * 31) * 32 + Math.round(clamp(Math.sqrt(c[2]), 0, 1) * 31) * 1024;
const toneOf = t => { let v = tone.get(t.key); if (v == null) { const p = PAL[Math.floor(hash(t.album || t.artist || t.key, 5) * PAL.length)], j = (.75 + hash(t.key, 6) * .5) * .36; v = pack([p[0] * j, p[1] * j, p[2] * j]); } return v; };
// the colour a binder would pick for this cover: its strongest colour, deepened
function coverTone(im, t) { if (tone.has(t.key)) return; if (!lev) { lev = document.createElement('canvas'); lev.width = lev.height = 12; levG = lev.getContext('2d', { willReadFrequently: true }); } levG.drawImage(im, 0, 0, 12, 12); const d = levG.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), s = (mx - mn) / 255 + .08; r += d[i] * s; g += d[i + 1] * s; b += d[i + 2] * s; w += s; } r /= w * 255; g /= w * 255; b /= w * 255;
  const mx = Math.max(r, g, b, .01), k = (.05 + .075 * hash(t.key, 7)) / mx, sat = .8, m = (r + g + b) / 3; tone.set(t.key, pack([r, g, b].map(x => clamp((m + (x - m) * sat) * k, .006, .2)))); if (tone.size > 20000) tone.clear(); }

/* ---------- a spine is stamped ---------- */
const FACES = [['Georgia, serif', 'bold ', 0], ['"Palatino Linotype", "Book Antiqua", Georgia, serif', 'bold ', 0], ['Garamond, "Palatino Linotype", Georgia, serif', 'bold ', .02], ['Cambria, Georgia, serif', 'bold ', 0], ['Constantia, Georgia, serif', 'italic bold ', 0], ['"Times New Roman", serif', 'bold ', .05], ['"Book Antiqua", Georgia, serif', 'italic bold ', 0]];
function fit(g, text, face, size, maxW, lo) { g.font = `${face[1]}${size}px ${face[0]}`; let w = g.measureText(text).width || 1, sx = 1; if (w > maxW) { const s2 = Math.max(lo, maxW / w); size *= s2; g.font = `${face[1]}${size}px ${face[0]}`; w = g.measureText(text).width || 1; if (w > maxW) sx = maxW / w; } return { size, sx, w: w * sx }; }
function put(g, text, x, y, sx, align) { g.save(); g.translate(x, y); g.scale(sx, 1); g.textAlign = align; g.fillText(text, 0, 0); g.restore(); }
function paint(g, t, k, cw, ch) { const key = t.key, H = n => hash(key, n), th = L.th && k < L.n ? L.th[k] : .05, T = cw * th / .345, face = FACES[Math.floor(H(11) * FACES.length)], caps = H(12) < .4, im = t.cover ? R.cover(t, k) : null; if (im) coverTone(im, t);
  g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); g.scale(1, ch / T); g.globalCompositeOperation = 'lighter'; const GOLD = '#f00', BLIND = '#0f0', u = cw / 100;
  const style = Math.floor(H(13) * 4), x0 = 14.5 * u, x1 = 85.5 * u; let title = String(t.title || '').trim() || '?', artist = String(t.artist || '').trim(); if (caps) title = title.toUpperCase();
  // rules and tooling between the bands and the title
  g.fillStyle = GOLD; for (const x of [13.2, 86.8]) { g.fillRect(x * u - u * .22, T * .08, u * .44, T * .84); if (style > 1) g.fillRect((x < 50 ? x + .9 : x - .9) * u - u * .1, T * .08, u * .2, T * .84); }
  g.fillStyle = BLIND; g.fillRect(2 * u, T * .06, 1.2 * u, T * .88); g.fillRect(96.8 * u, T * .06, 1.2 * u, T * .88); if (style % 2) { g.fillRect(7.3 * u, T * .2, 1.4 * u, T * .6); g.fillRect(91.3 * u, T * .2, 1.4 * u, T * .6); }
  g.fillStyle = GOLD; for (const x of [8, 92]) { g.save(); g.translate(x * u, T / 2); g.rotate(Math.PI / 4); const r = Math.min(u * 1.5, T * .16); if (style < 2) g.fillRect(-r, -r, r * 2, r * 2); else { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .45 : r * 1.3; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } g.restore(); }
  if (H(14) < .3) { g.fillStyle = '#00f'; g.fillRect(x0 + u, T * .1, x1 - x0 - u * 2, T * .8); g.fillStyle = GOLD; g.fillRect(x0 + u, T * .1, x1 - x0 - u * 2, T * .035); g.fillRect(x0 + u, T * .865, x1 - x0 - u * 2, T * .035); }
  // the title, and smaller the one who made it
  const fw = x1 - x0 - 5 * u, cx = (x0 + x1) / 2, one = artist ? T < cw * .135 : true; g.fillStyle = GOLD; g.textBaseline = 'alphabetic';
  if (one && artist) {   // a thin back: one line, the title and after a small star the artist
    const as = clamp(T * .3, u * 3.2, u * 5), aF = fit(g, artist, [face[0], 'italic ', 0], as, fw * .34, .8), tF = fit(g, title, face, clamp(T * .5, u * 4, u * 7.2), fw - aF.w - 4 * u, .62), tot = tF.w + aF.w + 4 * u, xs = cx - tot / 2, y = T / 2 + tF.size * .34;
    g.font = `${face[1]}${tF.size}px ${face[0]}`; put(g, title, xs, y, tF.sx, 'left'); g.font = `italic ${aF.size}px ${face[0]}`; put(g, artist, xs + tot, y - (tF.size - aF.size) * .12, aF.sx, 'right'); g.beginPath(); g.arc(xs + tF.w + 2 * u, T / 2, u * .5, 0, 7); g.fill(); }
  else { const aS = artist ? clamp(T * .2, u * 3, u * 4.6) : 0, room = T * .84 - (artist ? aS * 1.25 : 0); let size = clamp(room * .62, u * 4, u * 8.2), lines = [title]; g.font = `${face[1]}${size}px ${face[0]}`;
    if (g.measureText(title).width > fw && room > u * 9.5 && /\s/.test(title)) { const two = Rooms.lines(title, 2, s => g.measureText(s).width); if (two.length > 1) { lines = two; size = clamp(room * .44, u * 3.8, u * 6.4); } }
    const fits = lines.map(l => fit(g, l, face, size, fw, .6)), sz = Math.min(...fits.map(f => f.size)), lh = sz * 1.06, top = T * .08 + (room - lh * lines.length) / 2;
    lines.forEach((l, i) => { const f = fit(g, l, face, sz, fw, 1); g.font = `${face[1]}${f.size}px ${face[0]}`; put(g, l, cx, top + lh * i + sz * .82, f.sx, 'center'); });
    if (artist) { const a = caps ? artist : artist.toUpperCase(), f = fit(g, a, [face[0], '', 0], aS * (caps ? 1.1 : .86), fw * .9, .7); g.font = `${caps ? 'italic ' : ''}${f.size}px ${face[0]}`; try { g.letterSpacing = caps ? '0px' : (f.size * .12).toFixed(1) + 'px'; } catch (e) { /* older browsers space nothing */ } put(g, a, cx, T * .92 - aS * .18, f.sx * (caps ? 1 : .94), 'center'); try { g.letterSpacing = '0px'; } catch (e) { /* as above */ } } } }

/* ---------- where a book is ---------- */
const bayOf = k => Math.floor(L.cell[k] / L.rows);
// the lying of a bay: 1 when its stacks lie, 0 when its books stand; in between they tip over one after the other
function lying(b, pos, dt) { const want = Math.abs(b - pos) < LYE ? 1 : 0; let s = lie.get(b); if (!s) { s = { s: want, v: 0 }; lie.set(b, s); } if (dt) { const k = 46, d = 2 * Math.sqrt(k) * .78; s.v += (k * (want - s.s) - d * s.v) * dt; s.s = clamp(s.s + s.v * dt, -.02, 1.02); } s.seen = R.frames; return s.s; }
// the 12 numbers of a book's place (three axes with its sizes, and its middle), from its bay's turn and height
function place(k, ang, zb, s, o) { const c = L.cell[k], r = c % L.rows, i0 = L.cs[c], n = L.cs[c + 1] - i0, i = k - i0, sd = L.seed[k], th = L.th[k], len = .33 + .03 * fr(sd * 13.7), dep = .215 + .04 * fr(sd * 29.3), z0 = zb + (L.rows - 1 - r) * PITCH;
  const ord = n > 1 ? (n - 1 - i) / (n - 1) : 0, e0 = clamp(s * 1.6 - ord * .6, 0, 1), e = e0 * e0 * (3 - 2 * e0), a = (1 - e) * (Math.PI / 2 - (fr(sd * 91.7) < .2 ? (fr(sd * 17.1) - .3) * .12 : 0)), hop = Math.sin(Math.PI * e0);
  const yaw = (fr(sd * 71.3) - .5) * .085 * e, co = Math.cos(ang + yaw), si = Math.sin(ang + yaw), ca = Math.cos(a), sa = Math.sin(a), out = o || 0;
  const tl = mix(-L.tot[c] / 2 + L.xo[k] + th / 2, (fr(sd * 5.1) - .5) * .024, e), zc = mix(z0 + len / 2, z0 + L.zo[k] + th / 2, e) + hop * .03, ins = .005 + fr(sd * 3.3) * .02 + dep / 2 - out - hop * .035, rr = RD - ins, c0 = Math.cos(ang), s0 = Math.sin(ang), m = P0.m;
  // the book's x: along the shelf when it lies, up when it stands; its z the other of the two; its y into the spindle
  m[0] = (co * ca) * len; m[1] = -si * dep; m[2] = (-co * sa) * th; m[3] = rr * s0 + c0 * tl; m[4] = (si * ca) * len; m[5] = co * dep; m[6] = (-si * sa) * th; m[7] = -rr * c0 + s0 * tl; m[8] = sa * len; m[9] = 0; m[10] = ca * th; m[11] = zc; P0.len = len; P0.th = th; P0.e = e; P0.tl = tl; P0.zc = zc; return P0; }

return {
  L, K, cand, moon, carry: false,
  async open() {
    mesh.book = bookMesh(); mesh.tower = cyl(RT, -.5, 16, 56, true); mesh.floor = Shape().quad([-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0]).mesh();
    mesh.candle = Shape().lathe([[.0, .0], [.021, .0], [.0215, .1], [.02, .176], [.016, .182], [.006, .178], [.0, .176]], 14, [0, 0, 0], .03).mesh(); mesh.flame = Shape().quad([-.021, 0, 0], [.021, 0, 0], [.021, 0, .075], [-.021, 0, .075]).mesh();
    mesh.stick = Shape().lathe([[.0, 0], [.075, 0], [.078, .012], [.05, .03], [.018, .05], [.014, .12], [.026, .15], [.014, .18], [.012, .46], [.022, .5], [.05, .52], [.055, .535], [.03, .54], [.0, .54]], 18).mesh();
    SU = { cand: [0, 0, 0, 1], drum: [0, 1, .036, 0], occ: new Float32Array(16), candC: [6, 3.9, 2.1], winC: [0, 0, 0], winR: [1, 0, 0] };
    const U = more => Object.assign(Object.create(SU), more);
    mat.wood = { code: WOOD, name: 'wood', two: true, u: U({ inside: 1 }) }; mat.stone = { code: STONE, name: "stone", two: true, u: U({}) };
    mat.wax = { code: WAX, name: 'wax', u: U({ lamp: [.18, 1, 0, 0] }) }; mat.brass = { code: BRASS, name: 'brass', u: U({}) }; mat.flame = { code: FLAME, blend: true, glow: true, two: true, noFog: true, name: 'flame', u: U({ lamp: [.18, 1, 0, 0] }) };
    mat.bookNo = { code: BOOK, name: 'book', two: true, u: U({ grid: [1, 1, 1, 1], pad0: [0, 0] }) };
    W.env = W.tex(envPic(), { env: true }); W.envGain = 0; W.envTint = [2.6, 2.6, 2.6]; W.amb = [.012, .012, .017]; W.sun.disc = 0; W.shadow.on = true; W.shadow.near = 7; W.shadow.far = 16;
    W.fog = { color: [.012, .01, .012], density: .035, near: 3.5, z: 0, fall: .0 }; Object.assign(W.post, { bloom: .07, from: 1.4, exposure: 1.05, vig: .2, grain: .03, sat: 1.02, con: 1.04, blur: 0 });
  },
  size() { const z = R.zone, rows = z.h >= 880 ? 3 : z.h >= 420 ? 2 : 1, Hl = rows * PITCH + .1 + rows * .04, ppm = clamp(z.h / Hl, 380, 1050), was = L.rows;
    L.rows = rows; L.ppm = ppm; L.tier = rows * PITCH; L.step = L.tier / NB; L.Dn = R.h / ppm / 2 / Math.tan(FOV / 2); L.tanH = Math.tan(FOV / 2) * R.w / R.h;
    const halfW = R.w / ppm / 2, sil = L.Dn * Math.tan(Math.asin(RD / (RD + L.Dn))); L.ex = clamp(halfW - sil - .1, 0, 1.4); L.thE = Math.atan2(L.ex, RD + L.Dn);
    L.atZ = L.zMid + ((z.y + z.h / 2) - R.h / 2) / ppm; L.eyeZ = L.atZ + .16; L.ZB = L.zMid - L.tier / 2 + .01;
    const eye = [L.ex, -(RD + L.Dn), L.eyeZ], on = (fx, d) => [eye[0] + (fx * 2 - 1) * L.tanH * d, eye[1] + d]; const c = on(clamp(.5 + (sil - L.ex) / halfW / 2 + .035, .6, .93), L.Dn * .62); cand.p = [c[0], c[1], L.atZ - .04]; L.stick = [c[0], c[1], cand.p[2] - .54 - .2];
    if (!mesh.bay || was !== rows) mesh.bay = bayMesh(rows);
    const px = .35 * ppm * R.dpr, cw = px > 430 ? 512 : px > 300 ? 448 : px > 215 ? 320 : 256; if (!R.cards || R.cards.cw !== cw) bookMats = []; R.sheets(cw, Math.round(cw * 3 / 16), 4, { mips: true }); if (was !== rows || !L.th) { layOut(R.n); lie.clear(); } },
  lay(n) { layOut(n); lie.clear(); },
  ends() { return [0, Math.max(0, L.nbays - 1)]; }, see(k) { return L.n ? bayOf(clamp(k, 0, L.n - 1)) : 0; }, mid() { return L.nc ? L.cs[clamp(Math.round(R.pos), 0, L.nbays - 1) * L.rows] : 0; },
  page() { return Math.max(4, Math.round(L.n / Math.max(1, L.nbays) * 3)); }, wheel() { return 1; }, perPx() { return 1 / ((CWID + .036) * L.ppm); },
  step(k, key) { if (key === 'ArrowDown') return k + 1; if (key === 'ArrowUp') return k - 1; const c = L.cell[k], slot = k - L.cs[c], nc = clamp(c + (key === 'ArrowRight' ? L.rows : -L.rows), 0, L.nc - 1); if (nc === c || (nc % L.rows) !== (c % L.rows)) return k; return Math.min(L.cs[nc] + slot, L.cs[nc + 1] - 1); },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry || !L.nc) return null; const [o, d] = ry, A = d[0] * d[0] + d[1] * d[1], B = o[0] * d[0] + o[1] * d[1], C = o[0] * o[0] + o[1] * o[1] - RD * RD, q = B * B - A * C; if (q <= 0) return null; const t = (-B - Math.sqrt(q)) / A; if (t <= 0) return null;
    const hx = o[0] + d[0] * t, hy = o[1] + d[1] * t, hz = o[2] + d[2] * t, bf = (Math.atan2(hx, -hy) - L.thE) / AB + R.pos, b0 = Math.round(bf), tl = (bf - b0) * AB * RD; let best = null;
    for (let j = -1; j <= 1; j++) { const b = b0 + j * NB; if (b < 0 || b >= L.nbays) continue; const zb = L.ZB + (b - R.pos) * L.step, r = L.rows - 1 - Math.floor((hz - zb) / PITCH); if (r < 0 || r >= L.rows) continue; const c = b * L.rows + r; if (c >= L.nc) continue; const z0 = zb + (L.rows - 1 - r) * PITCH, s = lying(b, R.pos, 0);
      for (let k = L.cs[c]; k < L.cs[c + 1]; k++) { if (s > .5 ? (hz - z0 >= L.zo[k] && hz - z0 < L.zo[k] + L.th[k] && Math.abs(tl) < .18) : (tl + L.tot[c] / 2 >= L.xo[k] && tl + L.tot[c] / 2 < L.xo[k] + L.th[k] && hz - z0 < .36)) { best = { k, part: '' }; break; } } }
    return best; },
  frame(f) {
    const now = R.t, pos = f.pos, a = f.a, eye = [L.ex, -(RD + L.Dn), L.eyeZ], at = [L.ex, 0, L.atZ];
    // the flame: it breathes, it leans from what passes, it jumps a little with the drum
    const fl = .9 + .1 * Math.sin(now * 11.3) * Math.sin(now * 7.1) + .05 * Math.sin(now * 23.7) + (a.kick || 0) * .1; cand.lean[0] += ((Math.sin(now * .7) * .12 + Math.sin(now * 2.9) * .05 - f.vel * .08) - cand.lean[0]) * Math.min(1, f.dt * 5);
    const fp = [cand.p[0] + cand.lean[0] * .02, cand.p[1], cand.p[2] + .03]; SU.cand = [fp[0], fp[1], fp[2], fl * K.cand]; W.amb = [.03 * K.amb, .026 * K.amb, .026 * K.amb]; SU.drum = [pos, L.ZB, L.step, L.thE]; mat.wax.u.lamp = mat.flame.u.lamp = [.18, fl, cand.lean[0], 0];
    const sd = moon.dir, sl = Math.hypot(sd[0], sd[1], sd[2]); W.sun.dir = [sd[0] / sl, sd[1] / sl, sd[2] / sl]; W.sun.color = [1.1 * K.moon, 1.5 * K.moon, 2.5 * K.moon];
    if (!moon.set) { moon.set = 1; const t0 = 4.4, p = [-.55, -RD + .1, L.zMid + .15]; moon.win = [p[0] + W.sun.dir[0] * t0, p[1] + W.sun.dir[1] * t0, p[2] + W.sun.dir[2] * t0]; const h = Math.hypot(W.sun.dir[0], W.sun.dir[1]); moon.right = [-W.sun.dir[1] / h, W.sun.dir[0] / h, 0]; }
    SU.winC = moon.win; SU.winR = moon.right; W.lights = [{ p: [3.4, 3.6, 3.4], c: [2.2, 1.05, .34], r: 7 }, { p: [-1.5, 4.6, 6.5], c: [1.6, .8, .26], r: 7 }];
    // the spindle: every bay that looks this way, for the turn you read and those above and below it
    const halfH = R.h / L.ppm / 2 * 1.25 + .2; let nm = 0; const cnt = []; let nNo = 0;
    for (let b = Math.floor(pos) - NB - 6; b <= Math.ceil(pos) + NB + 6; b++) { const d = b - pos, ang = d * AB + L.thE; if (Math.cos(d * AB) < -.12) continue; const zb = L.ZB + d * L.step; if (zb > L.atZ + halfH || zb + L.tier < L.atZ - halfH - .2) continue;
      if (nm < 96) { const co = Math.cos(ang), si = Math.sin(ang); modI.set([co, -si, 0, 0, si, co, 0, 0, 0, 0, 1, zb, 1, 1, 1, fr(b * .6180339) + .01], nm++ * 16); }
      if (b < 0 || b >= L.nbays) continue; const s = lying(b, pos, f.calm ? 0 : f.dt), near = Math.abs(d) < 4.6;
      for (let c = b * L.rows; c < Math.min(L.nc, (b + 1) * L.rows); c++) for (let k = L.cs[c]; k < L.cs[c + 1]; k++) { const t = R.list[k], cd = near ? R.card(k, Math.abs(d)) : R.cards.by.get(t.key), pg = cd ? cd.page : -1; let I, o;
        const lit = k === f.sel ? 1 : k === f.hover ? .6 : 0, ou = outs.get(t.key); let out = ou ? ou.x : 0; if (lit && !ou) outs.set(t.key, { x: 0, v: 0, k });
        const p = place(k, ang, zb, f.calm ? Math.round(s) : s, out), inf = R.info(t), wear = Math.round(clamp(Math.log2(1 + inf.plays) / 7, 0, 1) * 15), hot = Math.round(lit * 15);
        if (pg < 0) { I = inst.no || (inst.no = new Float32Array(16 * 900)); o = nNo * 16; if (o >= I.length) continue; nNo++; } else { I = inst[pg] || (inst[pg] = new Float32Array(16 * 240)); o = (cnt[pg] || 0) * 16; if (o >= I.length) continue; cnt[pg] = o / 16 + 1; }
        I.set(p.m, o); I[o + 12] = cd ? cd.cell : -1; I[o + 13] = toneOf(t); I[o + 14] = wear + hot * 16; I[o + 15] = L.seed[k] + .001; } }
    // a book you point at comes out a hand's breadth, with weight
    for (const [key, ou] of outs) { const k = R.at.get(key), want = k === f.sel ? .05 : k === f.hover ? .032 : 0; ou.v += (520 * (want - ou.x) - 30 * ou.v) * f.dt; ou.x += ou.v * f.dt; if (f.calm) { ou.x = want; ou.v = 0; } if (!want && Math.abs(ou.x) < .0004 && Math.abs(ou.v) < .01) outs.delete(key); }
    if (lie.size > 400) for (const [b, s] of lie) if (s.seen < R.frames - 2) lie.delete(b);
    mat.wood.u.inside = 1; W.many(mesh.bay, mat.wood, modI, nm, {}, 'bay');
    cnt.forEach((c, pg) => { if (c) W.many(mesh.book, bookMats[pg] || (bookMats[pg] = { emisMap: R.cards.pages[pg].tex, code: BOOK, two: true, name: 'book', u: Object.assign(Object.create(SU), Rooms.cardU(R)) }), inst[pg], c, {}, 'b' + pg); });
    if (nNo) W.many(mesh.book, mat.bookNo, inst.no, nNo, {}, 'bno');
    W.add(mesh.tower, mat.stone, null, { cast: false }); W.add(mesh.floor, mat.stone, null, { cast: false });
    const T = (x, y, z, s = 1) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y, z, 1]);
    W.add(mesh.stick, mat.brass, T(L.stick[0], L.stick[1], L.stick[2])); W.add(mesh.candle, mat.wax, T(cand.p[0], cand.p[1], cand.p[2] - .2)); W.add(mesh.flame, mat.flame, T(fp[0] - cand.lean[0] * .02, fp[1], cand.p[2] - .025), { cast: false });
    return [{ eye, at, fov: FOV, near: .1, far: 60 }]; },
  on(what, t, k) { },
  close() { lie.clear(); outs.clear(); tone.clear(); bookMats = []; inst = []; mesh = {}; mat = {}; W.lights = []; if (lev) lev.width = lev.height = 1; },
};
});
