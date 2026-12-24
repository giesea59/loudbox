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
const moon = { dir: [-.6, -.62, .5], win: [0, 0, 0], right: [1, 0, 0] }, cand = { p: [1, -2.4, 1.42], lean: [0, 0], I: 1, gust: 0 };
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
vec4 cardB(vec2 uv){ float cell = floor(TI.x + .5); return texture(emap, pad0 + vec2(mod(cell, grid.x), floor(cell/grid.x))*(grid.zw + pad0*2.) + uv*grid.zw, -.7); }   // (a little sharper than the card would be given)
float bandH(float u){ float bd = min(min(abs(u - .03), abs(u - .072)), min(abs(u - .928), abs(u - .97))); return smoothstep(.011, .003, bd); }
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
      vec4 cd = TI.x >= 0. ? cardB(vec2(u, w)) : vec4(0.); float gm = sqrt(cd.r), bt = sqrt(cd.g), lab = cd.b;
      if (TI.x < 0.){ float ru = min(abs(u - .1), abs(u - .9)); gm = smoothstep(.0035, .0015, ru)*step(.1, w)*step(w, .9); float rw = u*34., row = floor(rw), rl = ih(ivec2(int(row), int(seed*4096.))), fa = fract(seed*5.3), fwu = fwidth(rw)*1.2 + .02;   // something is written there; from here it is only rows of gold
        float pan = step(.62, u)*step(u, .8), mid5 = min(min(abs(u - .28), abs(u - .45)), min(abs(u - .62), abs(u - .8))); gm = max(gm, smoothstep(.0035, .0015, mid5)*step(.1, w)*step(w, .9));
        rw = (u - .62)/.18*(4. + floor(fa*3.)); float lt = smoothstep(.25 - fwu, .25 + fwu, fract(rw))*smoothstep(.75 + fwu, .75 - fwu, fract(rw))*smoothstep(.03, -.03, abs(w - .5) - .16 - .2*ih(ivec2(int(floor(rw)), int(seed*4096.))))*smoothstep(.35, .6, vn(vec2(w*80. + floor(rw)*7., seed*90.))); gm = max(gm, pan*lt*.8); lab = pan*step(.14, w)*step(w, .86)*step(fract(seed*11.3), .55);
        float dz = abs(u - .365)*3.4 + abs(w - .5); gm = max(gm, smoothstep(.016, .0, abs(dz - .17))*step(fa, .45)); dz = length(vec2((u - .2)*3.4, w - .5)); gm = max(gm, smoothstep(.014, .0, abs(dz - .13))*step(.6, fa)); }
      float fl = vn(vec2(u*310., w*46.) + seed*77.); gm *= mix(1., smoothstep(.12, .42, fl*.7 + bl*.5), smoothstep(.45, 1., wear)*.6);
      vec3 lc = fract(seed*9.7) < .5 ? vec3(.085, .012, .01) : fract(seed*9.7) < .8 ? vec3(.012, .012, .015) : vec3(.014, .04, .022); base = mix(base, lc*(.6 + .7*bl), lab*.92);
      float edge = max(max(smoothstep(.13, .0, w), smoothstep(.87, 1., w)), band*.8), rub = edge*(.25 + .75*wear)*smoothstep(.3, .7, fl); base = mix(base, base*1.9 + .035, rub*.55*(1. - gm));
      float ck = smoothstep(.02, .0, abs(vn(vec2(u*16. + seed*31., w*1.3)) - .5))*smoothstep(.3, .9, wear)*(1. - band); base = mix(base, base*2.4 + .05, ck*.45*(1. - gm)); base *= 1. - .4*bt;
      if (kind >= .9) base = mix(base, vec3(.03, .016, .01), gm*.95); else { base = mix(base, vec3(1., .74, .32)*(.85 + .25*fl), gm); metal = gm*.6; rough = mix(rough, .3 + .25*fl, gm); }
      ao *= .35 + .65*smoothstep(0., .16, min(w, 1. - w)); base *= .55 + .45*smoothstep(0., .2, min(w, 1. - w));
      n = bump(n, normalize(vec3((bandH(u - .004) - bandH(u + .004))*.9 + (gr - .5)*.25*(1. - gm), (bl - .5)*.2, 1.)), U); }
    else { ao *= .6 + .4*smoothstep(.5, .42, abs(O.x))*smoothstep(.5, .4, abs(O.y)); } }
  float k = 1. - dim*.82; base *= k; float shd = frameSh(P)*occSh(P);
  s.base = base; s.rough = rough; s.metal = metal; s.n = n; s.ao = ao*k; s.sun = moonAt(P); s.alpha = 1.; s.emis = candl(P, n, v, base, rough, metal)*shd*(1. + hot*.35); }`;
// dark oak, waxed by three hundred years of sleeves; part (C.r): 0 a board's flat, .25 its moulded edge, .5 an upright, .75 the panel behind the books, 1 furniture
const WOOD = LIBS + `uniform float inside;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float part = C.r, seed = TI.w*19.; vec3 n = normalize(s.n), v = normalize(eye - P); float ang = atan(O.x, -O.y)*RD, rad = length(O.xy);
  vec2 g = part > .9 ? (abs(N.z) > .7 ? O.xy*vec2(26., 1.) : vec2((O.x + O.y)*26., O.z)) : part > .6 ? vec2(ang*24. + floor(ang/.11)*5., O.z) : part > .4 ? vec2((rad + ang)*30., O.z) : vec2(rad*28., ang);
  g.x += seed; g.x += fb(g*vec2(.45, 2.1))*2.4; float gr = fb(vec2(g.x, g.y*1.3)), fine = vn(vec2(g.x*9., g.y*6.));
  vec3 base = mix(vec3(.012, .008, .0055), vec3(.062, .038, .022), gr*gr*1.4)*(.72 + .5*fine); float rough = .45 + .35*fine, ao = 1.;
  if (part < .9){ float zc = mod(O.z + .0001, PITCH); ao = mix(.3, 1., smoothstep(RD - .3, RO, rad))*mix(1., .55, smoothstep(.16, .33, zc)*step(.6, part)); }
  if (part > .6 && part < .9){ float sl = smoothstep(.004, .0012, abs(fract(ang/.11) - .5)*.11 - .052); base *= 1. - sl*.85; base *= .75; }
  if (part > .2 && part < .3){ base = mix(base, vec3(.12, .075, .04), .5*smoothstep(.35, .75, fine)); rough -= .12; }
  if (part > .4 && part < .6){ float fz = fract(O.z/.36*3.); float fl = smoothstep(.5, .1, abs(fract(rad*38.) - .5)); n = normalize(n + vec3(0., 0., 1.)*(smoothstep(.0, .06, fz) - smoothstep(.94, 1., fz))*.5); base *= .8 + .3*fl; }
  float dust = max(n.z, 0.)*fb(P.xy*9. + seed)*.5; base = mix(base, vec3(.11, .10, .09), dust*.55); rough = mix(rough, .95, dust);
  float shd = (inside > .5 ? frameSh(P) : drumSh(P))*occSh(P); s.base = base; s.rough = rough; s.n = n; s.ao = ao; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 0.)*shd*mix(.5, 1., ao); }`;
// the tower: stone laid in courses, its floor of worn flags
const STONE = LIBS + `uniform vec4 ring;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba*clamp(dot(pa, ba)/dot(ba, ba), 0., 1.)); }
// a rune: three or four strokes between the nine points of a small square, chosen by its number
float rune(vec2 p, float id){ float d = 9.; for (int i = 0; i < 4; i++){ float h = ih(ivec2(int(id), i*7 + 3)), g = ih(ivec2(int(id) + 91, i*5)); if (i == 3 && h > .6) break; vec2 a = vec2(floor(h*3.), floor(fract(h*3.)*3.))*.5 - .5, b = vec2(floor(g*3.), floor(fract(g*3.)*3.))*.5 - .5; if (a == b) b = -a + vec2(0., .5); d = min(d, seg(p, a*vec2(.55, 1.), b*vec2(.55, 1.))); } return d; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); vec2 q; float flo = step(.7, n.z), ua = atan(P.x, P.y)*${GL(RT)}; vec3 nw = n, tw = normalize(vec3(P.y, -P.x, 0.));
  if (flo < .5 && P.z > .3){
    float wx = ua - ring.z, wy = P.z - 2.15;
    if (abs(wx) < .62 && abs(wy - .3) < 1.9){   // the window in the far wall: the night behind leaded glass, and the snow going by
      float ax = abs(wx) - .29, e = .008, lan = smoothstep(.22 + e, .22 - e, abs(ax))*smoothstep(-1.3 - e, -1.3 + e, wy), top = wy - .5; if (top > 0.) lan *= smoothstep(e, -e, length(vec2(abs(ax) + .22, top)) - .44);
      vec2 rq = vec2(abs(wx), abs(wy - 1.3)); float rose = smoothstep(e, -e, min(length(rq - vec2(.125, 0.)), length(rq - vec2(0., .125))) - .125), gls = max(lan, rose);
      if (gls > .01){ float lead = min(abs(fract((wx + wy)/.15) - .5), abs(fract((wx - wy)/.15) - .5))*.15, ld = smoothstep(.003, .009, lead); vec3 sk = mix(vec3(.010, .018, .045), vec3(.035, .06, .13), smoothstep(-1.4, 1.6, wy + fb(vec2(wx*2., wy*.6))*.8)); sk += vec3(.5, .6, .8)*smoothstep(.992, 1., ih(ivec2(floor(vec2(wx, wy)*90.))))*.5;
        float sn = 0.; for (int i = 0; i < 3; i++){ float sc = i == 0 ? .05 : i == 1 ? .085 : .14; vec2 g = vec2(wx + sin(time*.4 + wy*3. + float(i))*.04 + wy*.2, wy + time*(i == 0 ? .1 : i == 1 ? .17 : .28))/sc + float(i)*5.7; ivec2 ci = ivec2(floor(g)); vec2 o = vec2(ih(ci), ih(ci + 37))*.6 + .2; sn += smoothstep(.2, .04, length(fract(g) - o))*step(ih(ci + 91), .5)*(.25 + .3*float(i)); }
        float bub = fb(vec2(wx, wy)*30.); s.base = vec3(.004); s.rough = .2; s.n = normalize(nw + tw*(bub - .5)*.2); s.ao = 1.; s.sun = 0.; s.emis = (sk*(.8 + .4*bub) + vec3(.55, .65, .85)*sn*.22)*ld*gls*2.2; s.base = mix(vec3(.02), s.base, gls); return; } }
    else { float bx = mod(ua + 40., 1.32), bi = floor((ua + 40.)/1.32);
      if (bx > .22 && P.z < 13.){   // the bookcases of the wall, up and up: far away every book is a back and a glint
        float sz = P.z - .3, sj = floor(sz/.37), sf = sz - sj*.37, xx = bx - .22; vec3 base; float rough = .6, ao = 1., metal = 0.; n = nw;
        if (sf < .03 || xx < .035 || xx > 1.065){ float gr = fb(vec2(ua*30., P.z*2.)); base = mix(vec3(.012, .008, .005), vec3(.07, .042, .024), gr); ao = sf < .03 ? 1. : .8; n = normalize(nw + vec3(0., 0., 1.)*(sf < .03 ? (sf - .015)*30. : 0.)); }
        else { float cx = xx/.047 + ih(ivec2(int(sj), int(bi)))*3., ci = floor(cx), fx = fract(cx); ivec2 B = ivec2(int(ci) + int(bi)*64, int(sj)); float r = ih(B), r2 = ih(B + 77), hgt = .21 + .12*r2, gz = (sf - .03)/hgt;
          if (gz < 1. && r > .08){ vec3 c = r < .3 ? vec3(.11, .016, .012) : r < .5 ? vec3(.014, .05, .025) : r < .66 ? vec3(.014, .022, .08) : r < .86 ? vec3(.065, .036, .014) : vec3(.12, .10, .065); base = c*(.5 + .9*r2)*smoothstep(0., .14, fx)*smoothstep(1., .86, fx);
            float gold = max(max(step(abs(gz - .8), .012), step(abs(gz - .17), .012)), step(abs(gz - .58), .06)*step(abs(fx - .5), .28)*step(.45, r2)*step(.4, vn(vec2(fx*9., gz*60.)))); base = mix(base, vec3(.9, .62, .24), gold*.85); metal = gold*.5; rough = mix(.55, .35, gold); n = normalize(nw + tw*(fx - .5)*-1.4); ao = .55 + .45*gz; }
          else { base = vec3(.003, .002, .002); ao = .15; } }
        s.base = base; s.rough = rough; s.metal = metal; s.n = n; s.ao = ao; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, metal)*drumSh(P)*occSh(P)*ao; return; } } }
  if (flo > .5) q = P.xy*vec2(1.6, 1.25); else q = vec2(ua*1.9, P.z*3.3);
  float row = floor(q.y); q.x += ih(ivec2(int(row), 3))*.9; vec2 id = floor(q), f = fract(q); ivec2 I = ivec2(id); float r1 = ih(I), r2 = ih(I + 51);
  float gapw = .035 + .03*r2, e = (vn(q*7.) - .5)*.05, m = smoothstep(gapw, gapw + .05, min(f.x, 1. - f.x) + e)*smoothstep(gapw*1.2, gapw*1.2 + .07, min(f.y, 1. - f.y) + e);
  float big = fb(q*.7 + 3.), fine = vn(q*38.), pit = smoothstep(.72, .9, vn(q*11. + r1*20.));
  vec3 base = mix(vec3(.03, .03, .034), vec3(.10, .096, .092), big*.6 + r1*.5)*(.8 + .3*fine)*(1. - pit*.45); base = mix(vec3(.02, .018, .018), base, m);
  if (flo > .5){ base *= .8; float w = fb(P.xy*1.3); base = mix(base, base*1.5, smoothstep(.45, .7, w)*.5); }
  float hx = vn(q*7. + vec2(.05, 0.)) - vn(q*7.), hy = vn(q*7. + vec2(0., .05)) - vn(q*7.); vec3 tx = flo > .5 ? vec3(1., 0., 0.) : normalize(vec3(P.y, -P.x, 0.)), ty = flo > .5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  float ex = (smoothstep(gapw + .05, gapw, f.x) - smoothstep(gapw + .05, gapw, 1. - f.x)), ey = (smoothstep(gapw + .07, gapw, f.y) - smoothstep(gapw + .07, gapw, 1. - f.y)); n = normalize(n + tx*(hx*2.5 - ex*.6) + ty*(hy*2.5 - ey*.6));
  float rough = .82 + .15*fine; vec3 em = vec3(0.);
  if (flo > .5){   // the circle cut into the floor round the spindle: two rings and the runes between them; it smoulders, and at the drop it burns
    float r = length(P.xy), an = atan(P.x, P.y), d = min(abs(r - ring.x), abs(r - ring.x - .42)) - .012, cell = an/6.28318*44., id = floor(cell); vec2 rp = vec2((fract(cell) - .5)*1.1, (r - ring.x - .21)/.2); d = min(d, rune(rp, id + 200.)*.2 - .011);
    float cut = smoothstep(.006, -.004, d), hot = ring.y*(.6 + .4*vn(vec2(an*40. - time*3., r*9.))); base = mix(base, vec3(.01), cut*.8); vec3 cold = vec3(.25, .45, .9), fire = vec3(1.6, .55, .12);
    em = mix(cold*.12, fire*2.6, clamp(hot, 0., 1.))*cut*(.5 + .5*vn(vec2(an*23. + time*.7, r*5.))) + mix(cold*.012, fire*.5, clamp(hot, 0., 1.))*smoothstep(.2, .0, d)*(.3 + hot); }
  s.base = base; s.rough = rough; s.n = n; s.ao = mix(.35, 1., m); s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 0.)*drumSh(P)*occSh(P) + em; }`;
const WAX = LIBS + `uniform vec4 lamp; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); float h = O.z, run = fb(vec2(atan(O.x, O.y)*3., h*14.)); vec3 base = mix(vec3(.72, .62, .42), vec3(.86, .80, .62), run);
  float top = smoothstep(lamp.x - .09, lamp.x, h); s.base = base; s.rough = .45; s.sss = 1.; s.n = n; s.sun = moonAt(P); s.emis = vec3(1., .5, .16)*top*top*lamp.y*1.3 + base*vec3(1., .55, .2)*lamp.y*.05; }`;
const BRASS = LIBS + `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P); float t = fb(O.xy*60. + O.z*40.), sp = vn(O.xz*300.); vec3 base = mix(vec3(.62, .42, .16), vec3(.30, .22, .10), smoothstep(.4, .7, t)); float rough = .28 + .3*t + .1*sp;
  s.base = base; s.metal = 1.; s.rough = rough; s.n = n; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 1.); }`;
// the open book: bk = side (-1 the left half, 1 the right, 0 the turning leaf), how far the engraving has taken colour, the binding's colour, a seed; the picture is three pages wide: left, right, the leaf
const PAGE = LIBS + `uniform vec4 bk, pen;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float part = C.r, seed = bk.w, rough = .85; vec3 n = normalize(s.n), v = normalize(eye - P), base; float ao = 1.;
  if (part < .1){ bool front = dot(N, eye - P) > 0.; vec2 st = bk.x == 0. ? (front ? vec2((2. + U.x)/3., U.y) : vec2((1. - U.x)/3., U.y)) : bk.x < 0. ? vec2((1. - U.x)/3., U.y) : vec2((1. + U.x)/3., U.y);
    vec4 t = texture(emap, st); vec2 q = P.xy*40. + P.z*31.; float fib = vn(q*vec2(9., 2.5) + seed*7.), blot = fb(q*.35 + seed*3.), spot = smoothstep(.72, .9, vn(q*.9 + 9.));
    vec3 paper = mix(vec3(.36, .28, .17), vec3(.62, .54, .38), blot*.7 + fib*.3)*(1. - spot*.25); paper *= .7 + .3*smoothstep(.0, .08, min(min(U.x, 1. - U.x), min(U.y, 1. - U.y)) + (fib - .5)*.03);
    vec3 c = t.rgb; if (t.a < .75){   // the cover as the engraver cut it: black where it is dark, bare where it is light, lines of changing width between; the colour comes with the song
      float l = smoothstep(.03, .92, dot(c, vec3(.3, .55, .15))), ph = (st.y*1.5 + st.x*1.9)*150., w = fwidth(ph)*.9, line = abs(fract(ph) - .5)*2., ph2 = (st.y*1.5 - st.x*2.7)*150., line2 = abs(fract(ph2) - .5)*2.;
      float k = smoothstep(-w, w, line - (1. - l*1.25)); k *= mix(1., smoothstep(-w, w, line2 - (.55 - l*1.6)), step(l, .42)); k = mix(k, l, clamp(w*1.4 - .5, 0., 1.));
      vec3 ink = paper*mix(vec3(.10, .07, .05), vec3(1.), k), full = c*mix(vec3(1.), paper*1.25, .45); base = mix(ink, full, smoothstep(0., 1., bk.y)*(.25 + .75*smoothstep(.0, .35, bk.y - (1. - l)*.3))); }
    else { base = paper*c; float wet = pen.z*smoothstep(.09, .0, distance(st*vec2(3., 1.5), pen.xy*vec2(3., 1.5)))*(1. - dot(c, vec3(.33))); rough = mix(.85, .2, wet); base *= 1. - .5*wet; }
    ao = .6 + .4*smoothstep(.0, .1, U.x); s.sss = .5; }
  else if (part < .5){ float pk = bk.z; vec3 col = vec3(mod(pk, 32.), mod(floor(pk/32.), 32.), floor(pk/1024.))/31.; col *= col; float bl = fb(O.xy*9. + seed*20.), gr = vn(O.xy*260.); base = col*(.5 + .8*bl)*(.82 + .36*gr); rough = mix(.36, .66, gr*bl*1.6); }
  else { float e = C.g > .5 ? O.x : O.y, li = vn(vec2(O.z*70. + seed*40., e*5.)); base = mix(vec3(.46, .36, .23), vec3(.78, .69, .52), li)*(.5 + .5*smoothstep(0., .5, O.z)); rough = .9; }
  float d2 = dot(cand.xyz - P, cand.xyz - P); s.base = base; s.rough = rough; s.n = n; s.ao = ao; s.sun = moonAt(P); s.emis = candl(P, n, v, base, rough, 0.)*occSh(P)*mix(.6, 1., ao)*clamp(d2*.55 + .12, .2, 1.); }`;
// a page that turns: it goes over on the hinge and bends as paper does
const LEAF_V = `uniform vec3 hO, hX, hN, hU; uniform float turn;
void bend(inout vec3 p, inout vec3 n, vec4 c){ float x = a.x, ang = turn*3.14159, lag = sin(ang)*.95, t2 = ang - lag*x, tm = ang - lag*x*.5, wd = length(hX); vec3 hx = hX/wd; p = hO + hU*a.y + (hx*cos(tm) + hN*sin(tm))*x*wd + hN*(.003 + sin(ang)*.004); n = -hx*sin(t2) + hN*cos(t2); }`;
// a goose quill: the shaft, the vane with its barbs and the two places where it has split
const QUILL = LIBS + `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float y = U.y, x = U.x*2. - 1., sh = abs(x) < .035 + .03*(1. - y) ? 1. : 0.; float wd = smoothstep(.16, .3, y)*(1. - smoothstep(.8, 1., y)*.75)*(.55 + .45*sin(y*2.4 + .4)), side = x > 0. ? .8 : 1.;
  float bar = fract((y + abs(x)*.5)*46.), split = smoothstep(.0, .02, abs(y + abs(x)*.5 - .47)*step(0., x) + step(x, 0.))*smoothstep(.0, .016, abs(y + abs(x)*.5 - .71)*step(x, 0.) + step(0., x)); float in_ = step(abs(x), wd*side)*split; if (sh < .5 && in_ < .5) discard;
  vec3 n = normalize(s.n), v = normalize(eye - P), base = sh > .5 ? mix(vec3(.75, .68, .5), vec3(.3, .25, .18), smoothstep(.3, .0, y)) : mix(vec3(.78, .76, .70), vec3(.36, .33, .30), smoothstep(.55, 1., y)*.7 + smoothstep(.6, 1., abs(x)/max(wd, .01))*.35)*(.8 + .2*bar);
  if (y < .05) base = vec3(.02, .015, .012); n = normalize(n + normalize(dFdx(P))*(bar - .5)*.5*(1. - sh)); s.base = base; s.rough = .6; s.sss = .8; s.n = n; s.sun = moonAt(P); s.emis = candl(P, n, v, base, .6, 0.)*occSh(P) + base*candC*.012*max(dot(-n, normalize(cand.xyz - P)), 0.); }`;
const DARK = LIBS + `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(s.n), v = normalize(eye - P), base = vec3(.012, .012, .016); s.base = base; s.rough = .16; s.n = n; s.sun = moonAt(P); s.emis = candl(P, n, v, base, .16, 0.); }`;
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
  for (let k = 0; k < n; k++) { const t = list[k], d = t.dur || 200, len = String(t.title || '').length, sd = seed[k] = hash(t.key, 3); let h = clamp(.05 + (d - 120) / 300 * .026, .05, .076) + (sd - .5) * .005; if (len > 19) h = Math.max(h, .066); if (len > 44) h = Math.max(h, .072);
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
function paint(g, t, k, cw, ch) { const key = t.key, H = n => hash(key, n), th = L.th && k < L.n ? L.th[k] : .05, T = cw * th / .345, face = FACES[Math.floor(H(11) * FACES.length)], caps = H(12) < .35, im = t.cover ? R.cover(t, k) : null; if (im) coverTone(im, t);
  g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); g.scale(1, ch / T); g.globalCompositeOperation = 'lighter'; const GOLD = '#f00', BLIND = '#0f0', u = cw / 100, style = Math.floor(H(13) * 4), x0 = 11.5 * u, x1 = 88.5 * u, fw = x1 - x0 - 2.4 * u, cx = 50 * u;
  let title = String(t.title || '').trim() || '?', artist = String(t.artist || '').trim(); if (caps) title = title.toUpperCase();
  // rules beside the bands, a small tool between them, sometimes a label of another leather under the title
  g.fillStyle = GOLD; for (const x of [10, 90]) { g.fillRect(x * u - u * .2, T * .09, u * .4, T * .82); if (style > 1) g.fillRect((x < 50 ? x + .8 : x - .8) * u - u * .08, T * .09, u * .16, T * .82); }
  g.fillStyle = BLIND; g.fillRect(.8 * u, T * .06, .9 * u, T * .88); g.fillRect(98.3 * u, T * .06, .9 * u, T * .88);
  g.fillStyle = GOLD; for (const x of [5.1, 94.9]) { g.save(); g.translate(x * u, T / 2); const r = Math.min(u * 1.25, T * .13); g.beginPath(); if (style === 0) { g.rotate(Math.PI / 4); g.rect(-r * .8, -r * .8, r * 1.6, r * 1.6); } else if (style === 1) g.arc(0, 0, r * .85, 0, 7); else for (let i = 0; i < (style === 2 ? 8 : 10); i++) { const a = i * Math.PI * 2 / (style === 2 ? 8 : 10), q = i % 2 ? r * .45 : r * 1.3; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); }
  if (H(14) < .2) { g.fillStyle = '#00f'; g.fillRect(x0 + u * .6, T * .1, x1 - x0 - u * 1.2, T * .8); g.fillStyle = GOLD; g.fillRect(x0 + u * .6, T * .1, x1 - x0 - u * 1.2, T * .03); g.fillRect(x0 + u * .6, T * .87, x1 - x0 - u * 1.2, T * .03); }
  // the title as large as the back allows, on two lines when it is long; under it, small, the one who made it
  const aS = artist ? clamp(T * .19, u * 3.3, u * 4.4) : 0, room = T * .74 - (artist ? aS * 1.15 : 0); let size = clamp(room * .8, u * 4.4, u * 8.8), lines = [title]; g.fillStyle = GOLD; g.textBaseline = 'alphabetic'; g.font = `${face[1]}${size}px ${face[0]}`;
  if (g.measureText(title).width > fw && room > u * 9 && /\s/.test(title)) { const two = Rooms.lines(title, 2, s => g.measureText(s).width); if (two.length > 1) { lines = two; size = clamp(room * .48, u * 4.3, u * 7.4); } }
  const fits = lines.map(l => fit(g, l, face, size, fw, .74)), sz = Math.min(...fits.map(f => f.size)), lh = sz * 1.02, top = T * .135 + (room - lh * lines.length) / 2;
  lines.forEach((l, i) => { const f = fit(g, l, face, sz, fw, 1); g.font = `${face[1]}${f.size}px ${face[0]}`; put(g, l, cx, top + lh * i + sz * .8, f.sx, 'center'); });
  if (artist) { const a = artist.toUpperCase(), f = fit(g, a, [face[0], '', 0], aS * .92, fw * .92, .75); g.font = `${f.size}px ${face[0]}`; try { g.letterSpacing = (f.size * .1).toFixed(1) + 'px'; } catch (e) { /* an older browser spaces nothing */ } const f2 = fit(g, a, [face[0], '', 0], f.size, fw * .92, 1); put(g, a, cx, T * .875 - aS * .12, f2.sx, 'center'); try { g.letterSpacing = '0px'; } catch (e) { /* as above */ } } }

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

/* ---------- the book on the desk ---------- */
// turns as four numbers, so that a book can go from one way of lying to another by the short way
const qOf = (X, Y, Z) => { const tr = X[0] + Y[1] + Z[2]; if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; return [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; }
  if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; return [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; return [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; };
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1, k0 = 1 - t, k1 = t; if (d < 0) { d = -d; s = -1; } if (d < .9995) { const th = Math.acos(d), sn = Math.sin(th); k0 = Math.sin((1 - t) * th) / sn; k1 = Math.sin(t * th) / sn; } k1 *= s; const q = [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1, a[3] * k0 + b[3] * k1], l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
const qAxes = q => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)], [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]]; };
const add3 = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], ease = x => x * x * (3 - 2 * x);
const listEl = document.getElementById('list'); let noFocus = null, dk = null, shuts = [], motes = null, homers = [], away = new Map(), pg = null, skipped = '', quill = { p: [0, 0, 0], v: [0, 0, 0], lift: .05, ink: 0, idle: 9, dip: 0, set: false }, puffs = [], dropT = -99, dropBig = false;
// where a book is on the shelf right now, as a place and a turn; one that is round the back or far along the list comes from the side it is on
function shelfPose(k, out) { const b = k >= 0 && k < L.n ? bayOf(k) : -1, d = b - R.pos; if (b >= 0 && Math.abs(d) < 5.3) { const p = place(k, d * AB + L.thE, L.ZB + d * L.step, lying(b, R.pos, 0), out), m = p.m; return { p: [m[3], m[7], m[11]], q: qOf([m[0] / p.len, m[4] / p.len, m[8] / p.len], [m[1] / p.dep, m[5] / p.dep, m[9] / p.dep], [m[2] / p.th, m[6] / p.th, m[10] / p.th]) }; }
  const sd = b < 0 ? 1 : Math.sign(d) || 1, an = L.thE + sd * 1.3, r = RD + .3, c = Math.cos(an), s = Math.sin(an); return { p: [s * r, -c * r, L.atZ + (b < 0 ? 1.3 : clamp(d * L.step, -1, 1.2))], q: qOf([c, s, 0], [-s, c, 0], [0, 0, 1]) }; }
// the desk: where the book stands on its back before it falls open
const deskPose = d => ({ p: add3(L.dO, L.dN, d.dep / 2 + .02), q: qOf(L.dU, L.dN, L.dX) });
function sizes(t, k) { const sd = k >= 0 && k < L.n && R.list[k] === t ? L.seed[k] : hash(t.key, 3), th = k >= 0 && k < L.n && R.list[k] === t ? L.th[k] : .06; return { seed: sd, th, len: .33 + .03 * fr(sd * 13.7), dep: .215 + .04 * fr(sd * 29.3) }; }
function flyTo(o, a, b, dur, now) { o.a = a; o.b = b; o.t0 = now; o.dur = dur; }
function flyAt(o, now, bNow) { const u = clamp((now - o.t0) / o.dur, 0, 1), e = ease(u), a = o.a, b = bNow || o.b, ra = Math.hypot(a.p[0], a.p[1]) || 1, c1 = [a.p[0] * (1 + .5 / ra), a.p[1] * (1 + .5 / ra), a.p[2] + .16], c2 = add3(add3(b.p, L.dN, o.home ? 0 : .34), [0, 0, 1], o.home ? .16 : 0), rb = Math.hypot(b.p[0], b.p[1]) || 1; if (o.home) { c2[0] = b.p[0] * (1 + .5 / rb); c2[1] = b.p[1] * (1 + .5 / rb); c1[0] = a.p[0] + L.dN[0] * .3; c1[1] = a.p[1] + L.dN[1] * .3; c1[2] = a.p[2] + .3; }
  const k0 = (1 - e) ** 3, k1 = 3 * e * (1 - e) ** 2, k2 = 3 * e * e * (1 - e), k3 = e ** 3; return { u, p: [0, 1, 2].map(i => a.p[i] * k0 + c1[i] * k1 + c2[i] * k2 + b.p[i] * k3), q: slerp(a.q, b.q, e) }; }
function bookRow(I, o, pose, d, cell, t, hot) { const [X, Y, Z] = qAxes(pose.q), p = pose.p; I[o] = X[0] * d.len; I[o + 1] = Y[0] * d.dep; I[o + 2] = Z[0] * d.th; I[o + 3] = p[0]; I[o + 4] = X[1] * d.len; I[o + 5] = Y[1] * d.dep; I[o + 6] = Z[1] * d.th; I[o + 7] = p[1]; I[o + 8] = X[2] * d.len; I[o + 9] = Y[2] * d.dep; I[o + 10] = Z[2] * d.th; I[o + 11] = p[2];
  I[o + 12] = cell; I[o + 13] = toneOf(t); I[o + 14] = Math.round(clamp(Math.log2(1 + R.info(t).plays) / 7, 0, 1) * 15) + (hot || 0) * 16; I[o + 15] = d.seed + .001; }
// the pages: one picture three pages wide (left, right, the leaf that turns), written on a little at a time
const PW = 512, PH = 768, HAND = 'italic 29px "Segoe Script", "Lucida Handwriting", "Ink Free", Gabriola, cursive', INK = '#20140c';
function pages() { if (pg) return pg; const cv = document.createElement('canvas'); cv.width = PW * 3; cv.height = PH; const g = cv.getContext('2d'), strip = document.createElement('canvas'); strip.width = PW; strip.height = 96; const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.SRGB8_ALPHA8, PW * 3, PH);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D, null);
  return pg = { cv, g, strip, sg: strip.getContext('2d'), tex: { t, ready: true, w: PW * 3, h: PH }, dirty: 0, mipAt: 0 }; }
function upload(x, y, w, h) { const p = pg; x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(PW * 3 - x, Math.ceil(w)); h = Math.min(PH - y, Math.ceil(h)); if (w <= 0 || h <= 0) return; gl.bindTexture(gl.TEXTURE_2D, p.tex.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (w > PW || h > 96) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.cv); else { p.sg.clearRect(0, 0, PW, 96); p.sg.drawImage(p.cv, x, y, w, h, 0, 0, w, h); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p.strip); } gl.bindTexture(gl.TEXTURE_2D, null); p.dirty = 1; }
// the left page: the cover in a ruled frame (the shader cuts it like an engraving), under it the title and who made it
function leftPage(t, k) { const p = pages(), g = p.g, im = t.cover ? R.cover(t, k) : null; g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 3; g.strokeRect(44, 50, PW - 88, PH - 100); g.lineWidth = 1.2; g.strokeRect(53, 59, PW - 106, PH - 118);
  for (const [x, y] of [[44, 50], [PW - 44, 50], [44, PH - 50], [PW - 44, PH - 50]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = INK; }
  const S = 330, x0 = (PW - S) / 2, y0 = 104; if (im) g.drawImage(im, x0, y0, S, S); else { const h = hash(t.key, 31) * 360; const gr = g.createRadialGradient(PW / 2, y0 + S * .4, 10, PW / 2, y0 + S / 2, S * .7); gr.addColorStop(0, `hsl(${h} 45% 72%)`); gr.addColorStop(1, `hsl(${h + 40} 50% 22%)`); g.fillStyle = gr; g.fillRect(x0, y0, S, S); g.fillStyle = 'rgba(20,12,8,.82)'; g.font = 'bold 230px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((String(t.title || '?').trim()[0] || '?').toUpperCase(), PW / 2, y0 + S * .54); }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x0, y0, S, S); g.globalCompositeOperation = 'source-over'; g.lineWidth = 2.5; g.strokeStyle = INK; g.strokeRect(x0 - 5, y0 - 5, S + 10, S + 10);
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; let size = 40; g.font = `italic bold ${size}px Georgia, "Palatino Linotype", serif`; let lines = [String(t.title || '').trim() || '?']; if (g.measureText(lines[0]).width > PW - 150) { lines = Rooms.lines(lines[0], g.measureText(lines[0]).width > (PW - 150) * 1.9 ? 3 : 2, s => g.measureText(s).width); size = 32; }
  let y = y0 + S + 66; for (const l of lines) { let s2 = size; g.font = `italic bold ${s2}px Georgia, "Palatino Linotype", serif`; const w = g.measureText(l).width; if (w > PW - 130) { s2 *= (PW - 130) / w; g.font = `italic bold ${s2}px Georgia, "Palatino Linotype", serif`; } g.fillText(l, PW / 2, y); y += size * 1.12; }
  g.fillRect(PW / 2 - 60, y - size * .62, 120, 1.6); g.beginPath(); g.arc(PW / 2, y - size * .62 + .8, 4.2, 0, 7); g.fill(); const a = String(t.artist || '').toUpperCase(); let as = 21; g.font = `${as}px Georgia, serif`; try { g.letterSpacing = '3px'; } catch (e) { /* older browsers space nothing */ } const aw = g.measureText(a).width; if (aw > PW - 130) { as *= (PW - 130) / aw; g.font = `${as}px Georgia, serif`; } g.fillText(a, PW / 2, y + 12); try { g.letterSpacing = '0px'; } catch (e) { /* as above */ }
  if (t.album && t.album !== t.title && y + 50 < PH - 70) { g.font = 'italic 19px Georgia, serif'; let al = String(t.album) + (t.year ? ', ' + t.year : ''); if (g.measureText(al).width > PW - 140) al = String(t.album); if (g.measureText(al).width <= PW - 140) g.fillText(al, PW / 2, y + 46); } g.restore(); p.cover = !!im || !t.cover; }
function blankRight() { const g = pg.g; g.fillStyle = '#fff'; g.fillRect(PW, 0, PW, PH); }
// what there is to write: the words with their times; without times they are spread over the song; without words the song's own line is drawn
function words(d) { const t = d.t; d.lines = null; d.wi = -1; d.row = 0; d.x = 0; d.shown = 0; d.rows = null; d.shape = { x: -1, y: 0, at: -1 }; const take = o => { if (!dk || dk !== d || !o) return; let ls = null; if (o.state === 'synced' && o.lines.length) ls = o.lines.map(l => ({ t: l.t, text: l.text })); else if (o.state === 'plain' && o.plain) { const raw = o.plain.split(/\r?\n/), tot = raw.reduce((s, l) => s + l.length + 6, 0), dur = t.dur || 200; let c = 0; ls = raw.map(l => { const e = { t: dur * (.05 + .9 * c / tot), text: l.trim() }; c += l.length + 6; return e; }); } if (ls) { d.lines = ls; d.wi = -1; } };
  try { if (typeof lyr !== 'undefined' && lyr.key === t.key && (lyr.state === 'synced' || lyr.state === 'plain')) return take(lyr); if (typeof api === 'function' && typeof lyrParse === 'function' && t.src) api('lyrics?' + new URLSearchParams({ f: t.src, key: t.key })).then(got => { if (got && got.lrc) take(lyrParse({ found: true, synced: /\[\d{1,3}:\d/.test(got.lrc) ? got.lrc : '', plain: got.lrc })); else if (got && got.kept && got.kept.found) take(lyrParse(got.kept)); }, () => {}); } catch (e) { /* no words, then */ } }
const songTime = () => { try { const el = typeof act === 'function' ? act() : null; return el ? [el.currentTime || 0, el.duration || 0] : [0, 0]; } catch (e) { return [0, 0]; } };
const ROW0 = 86, ROWH = 57, ROWS_PG = 11, MX = 58, MW = PW - 116;
function turnPage(d, now) { const g = pg.g; g.drawImage(pg.cv, PW, 0, PW, PH, PW * 2, 0, PW, PH); blankRight(); upload(0, 0, PW * 3, PH); d.row = 0; d.turn = now; }
// the quill's work for this picture: more of the line that is being sung, or more of the song's shape
function write(d, f, now) { const p = pg, g = p.g, [ts, td] = songTime(), dur = td || d.t.dur || 200; let pen = null; g.save(); g.fillStyle = INK; g.strokeStyle = INK; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = HAND;
  if (d.lines) { let idx = -1; for (let i = 0; i < d.lines.length; i++) { if (d.lines[i].t <= ts + .15) idx = i; else break; }
    if (idx >= 0 && (d.wi < 0 || idx > d.wi || idx < d.wi - 1)) {   // a new line begins (or the song was moved): what was being written is finished in one stroke
      if (d.rows && d.wi >= 0 && idx > d.wi) for (let r = d.rdone; r < d.rows.length; r++) { const y = ROW0 + (d.row0 + r) * ROWH; g.fillText(d.rows[r].slice(r === d.rdone ? Math.floor(d.shown) : 0), PW + MX + (r === d.rdone ? g.measureText(d.rows[r].slice(0, Math.floor(d.shown))).width : 0), y); upload(PW, y - 40, PW, 56); }
      if (idx < d.wi - 1) { blankRight(); upload(0, 0, PW * 3, PH); d.row = 0; }
      const text = d.lines[idx].text; d.wi = idx; d.rows = []; if (!text) d.row += .45; else { const ws = text.split(/\s+/); let cur = ''; for (const w of ws) { const tr = cur ? cur + ' ' + w : w; if (cur && g.measureText(tr).width > MW) { d.rows.push(cur); cur = w; } else cur = tr; } if (cur) d.rows.push(cur); }
      if (d.row + d.rows.length > ROWS_PG) turnPage(d, now); d.row0 = d.row; d.row += d.rows.length + (d.rows.length ? .12 : 0); d.rdone = 0; d.shown = 0; d.n = d.rows.reduce((s, r) => s + r.length, 0); const nx = d.lines[idx + 1]; d.span = clamp(Math.min(nx ? nx.t - d.lines[idx].t - .25 : 9, d.n * .075 + .5), .5, 12); d.lt = d.lines[idx].t; }
    if (d.rows && d.rdone < d.rows.length) { const want = d.n * clamp((ts - d.lt) / d.span, 0, 1); let before = 0; for (let r = 0; r < d.rdone; r++) before += d.rows[r].length; const row = d.rows[d.rdone], y = ROW0 + (d.row0 + d.rdone) * ROWH, to = Math.min(row.length, want - before);
      if (to > d.shown) { const a = Math.floor(d.shown), b = Math.floor(to), x = PW + MX + g.measureText(row.slice(0, a)).width; if (b > a) { g.fillText(row.slice(a, b), x, y); upload(x - 6, y - 40, g.measureText(row.slice(a, b)).width + 30, 56); } d.shown = to; const xe = PW + MX + g.measureText(row.slice(0, b)).width + (to - b) * 15; pen = [xe, y - 6, 1]; if (b >= row.length) { d.rdone++; d.shown = 0; } }
      else pen = [PW + MX + g.measureText(row.slice(0, Math.floor(d.shown))).width, y - 6, 0]; } }
  else if (f.playing) {   // no words: the song writes itself, a line that rises with the sound and is knocked by every kick, fourteen seconds to a row
    const sh = d.shape, per = 14, r = Math.floor(ts / per), rowOnPage = r % 9, fx = (ts / per) % 1, x = PW + MX + fx * MW, lvl = clamp((f.a.level || 0) * 1.5 + (f.a.kick || 0) * .5, 0, 1.4), yb = 118 + rowOnPage * 68, y = yb - lvl * 26 - (f.a.snare || 0) * 8 + Math.sin(ts * 9) * 1.5;
    if (sh.r !== r) { if (sh.r != null && rowOnPage === 0 && r > sh.r) turnPage(d, now); else if (sh.r != null && Math.abs(r - sh.r) > 1) { blankRight(); upload(0, 0, PW * 3, PH); } sh.r = r; sh.x = -1; }
    if (sh.x >= 0 && x > sh.x && x - sh.x < 60) { g.lineWidth = 1.5 + lvl * 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(sh.x, sh.y); g.lineTo(x, y); g.stroke(); if (f.a.onKick) { g.beginPath(); g.arc(x, yb + 9, 2.2 + (f.a.kickStr || .5) * 2.4, 0, 7); g.fill(); } const xa = Math.min(sh.x, x) - 6; upload(xa, Math.min(sh.y, y) - 8, Math.abs(x - sh.x) + 14, Math.abs(y - sh.y) + 30); }
    sh.x = x; sh.y = y; pen = [x, y, 1]; }
  g.restore(); if (p.dirty && now - p.mipAt > .09) { p.dirty = 0; p.mipAt = now; gl.bindTexture(gl.TEXTURE_2D, p.tex.t); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null); } return pen; }

return {
  L, K, cand, moon, carry: false,
  async open() {
    // a press on the room must not hand the keyboard to the list's first row (the walk would run off to the start of the list before the click is over)
    noFocus = e => { if (e.target === listEl) e.preventDefault(); }; listEl.addEventListener('mousedown', noFocus);
    mesh.book = bookMesh(); mesh.tower = cyl(RT, -.5, 16, 56, true); mesh.floor = Shape().quad([-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0]).mesh();
    mesh.candle = Shape().lathe([[.0, .0], [.021, .0], [.0215, .1], [.02, .176], [.016, .182], [.006, .178], [.0, .176]], 14, [0, 0, 0], .03).mesh(); mesh.flame = Shape().quad([-.021, 0, 0], [.021, 0, 0], [.021, 0, .075], [-.021, 0, .075]).mesh();
    { const S = Shape().col(1), sl = (y0, z0, y1, z1, x, t) => { const nn = [0, -(z1 - z0), y1 - y0], l = Math.hypot(nn[1], nn[2]), o = [0, nn[1] / l * t, nn[2] / l * t], a = [-x, y0, z0], b = [x, y0, z0], c = [x, y1, z1], d = [-x, y1, z1], dn = p => [p[0], p[1] - o[1], p[2] - o[2]];
        S.quad(a, b, c, d); S.quad(dn(b), dn(a), dn(d), dn(c)); S.quad(dn(a), dn(b), b, a); S.quad(dn(b), dn(c), c, b); S.quad(dn(c), dn(d), d, c); S.quad(dn(d), dn(a), a, d); };
      sl(-.215, -.175, .215, .175, .285, .035); sl(-.225, -.168, -.2, -.148, .285, -.03); S.box(-.09, .09, -.07, .11, -.32, -.03); S.box(-.25, .25, -.02, .05, -.22, -.12);   // the sloped top, the ledge a book rests on, what carries them
      mesh.lect = S.mesh(); mesh.pillar = Shape().col(1).lathe([[.0, 0], [.23, 0], [.24, .025], [.13, .06], [.065, .13], [.05, .26], [.075, .31], [.05, .36], [.045, .86], [.07, .93], [.1, .97], [.11, 1]], 20).mesh();
      const A = Shape(); A.box(.275, .46, .03, .17, .05, .062); A.box(.275, .29, .09, .11, -.06, .05); mesh.arm = A.mesh();
      // the candle's own stand, from the floor: three feet, a turned shaft, a dish for the wax (one unit high)
      const F = Shape(); F.lathe([[.0, 0], [.2, 0], [.21, .012], [.14, .03], [.05, .05], [.03, .09], [.045, .11], [.026, .13], [.02, .45], [.032, .47], [.02, .5], [.018, .86], [.03, .9], [.018, .93], [.02, .965], [.085, .985], [.092, 1], [.04, .996], [.0, .996]], 18); mesh.stand = F.mesh();
      const B = Shape(); B.box(-.012, .012, -.14, 0, -.008, .008); B.lathe([[.0, 0], [.05, .0], [.058, .014], [.022, .02], [.0, .02]], 12, [0, -.14, .008]); mesh.sconce = B.mesh(); }
    { const S = Shape(), nx = 10, zf = x => (1 - Math.exp(-x * 14)) * (1 - .13 * x) * .5 + .5, P = (x, y) => [x * .98, y, zf(x)]; S.col(0);   // half an open book: the hinge is the y axis, the board lies under, the paper rises from the gutter and falls to the edge
      for (let i = 0; i <= nx; i++) { const x = i / nx, dz = (zf(x + .01) - zf(x - .01)) / .02 / .98, nn = [-dz * .12, 0, 1]; S.vert(P(x, -.5), nn, [x, 1]); S.vert(P(x, .5), nn, [x, 0]); } for (let i = 0; i < nx; i++) { const p = i * 2; S.ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
      S.col(1, 0); for (let i = 0; i < nx; i++) { const x0 = i / nx, x1 = (i + 1) / nx; for (const y of [-.5, .5]) y < 0 ? S.quad([x0 * .98, y, 0], [x1 * .98, y, 0], P(x1, y), P(x0, y), [0, -1, 0]) : S.quad([x1 * .98, y, 0], [x0 * .98, y, 0], P(x0, y), P(x1, y), [0, 1, 0]); } S.col(1, 1); S.quad([.98, -.5, 0], [.98, .5, 0], P(1, .5), P(1, -.5), [1, 0, 0]);
      S.col(.25); S.box(0, 1.03, -.525, .525, -.16, 0); mesh.half = S.mesh();
      const G = Shape(); G.col(0); for (let i = 0; i <= 8; i++) { const x = i / 8; G.vert([x, -.5, 0], [0, 0, 1], [x, 1]); G.vert([x, .5, 0], [0, 0, 1], [x, 0]); } for (let i = 0; i < 8; i++) { const p = i * 2; G.ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } mesh.leaf = G.mesh();
      const Q = Shape(); for (let i = 0; i <= 6; i++) { const y = i / 6, bow = Math.sin(y * 2.2) * .06; Q.vert([-.5, bow, y], [0, -1, 0], [0, y]); Q.vert([.5, bow, y], [0, -1, 0], [1, y]); } for (let i = 0; i < 6; i++) { const p = i * 2; Q.ix.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } mesh.quill = Q.mesh();
      mesh.pot = Shape().lathe([[.0, 0], [.03, 0], [.034, .01], [.034, .03], [.02, .042], [.014, .05], [.018, .056], [.012, .058], [.0, .05]], 14).mesh(); }
    mesh.stick = Shape().lathe([[.0, 0], [.075, 0], [.078, .012], [.05, .03], [.018, .05], [.014, .12], [.026, .15], [.014, .18], [.012, .46], [.022, .5], [.05, .52], [.055, .535], [.03, .54], [.0, .54]], 18).mesh();
    SU = { cand: [0, 0, 0, 1], drum: [0, 1, .036, 0], occ: new Float32Array(16), candC: [6, 3.9, 2.1], winC: [0, 0, 0], winR: [1, 0, 0] };
    const U = more => Object.assign(Object.create(SU), more);
    mat.wood = { code: WOOD, name: 'wood', two: true, u: U({ inside: 1 }) }; mat.oak = { code: WOOD, name: 'oak', two: true, u: U({ inside: 0 }) }; mat.stone = { code: STONE, name: "stone", two: true, u: U({ ring: [3.3, 0, .62 * RT, 0] }) };
    mat.wax = { code: WAX, name: 'wax', u: U({ lamp: [.18, 1, 0, 0] }) }; mat.brass = { code: BRASS, name: 'brass', u: U({}) }; mat.flame = { code: FLAME, blend: true, glow: true, two: true, noFog: true, name: 'flame', u: U({ lamp: [.18, 1, 0, 0] }) };
    mat.page = (side) => ({ code: PAGE, name: 'page', two: true, u: U({ bk: [side, 0, 0, 0], pen: [0, 0, 0, 0] }) }); mat.pgL = mat.page(-1); mat.pgR = mat.page(1); mat.leaf = { code: PAGE, vcode: LEAF_V, name: 'leaf', two: true, noShadow: false, u: U({ bk: [0, 0, 0, 0], pen: [0, 0, 0, 0], hO: [0, 0, 0], hX: [1, 0, 0], hN: [0, 0, 1], hU: [0, 1, 0], turn: 0 }) };
    mat.quill = { code: QUILL, name: 'quill', two: true, u: U({}) }; mat.dark = { code: DARK, name: 'dark', u: U({}) };
    mat.bookNo = { code: BOOK, name: 'book', two: true, u: U({ grid: [1, 1, 1, 1], pad0: [0, 0] }) };
    { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), cell = (i, fn) => { g.save(); g.translate((i % 4) * 64 + 32, (i >> 2) * 64 + 32); fn(); g.restore(); }; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      cell(0, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.globalAlpha = .35; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); });                                                                            // a mote
      cell(1, () => { for (let i = 0; i < 46; i++) { const x = (rnd() - .5) * 36, y = (rnd() - .5) * 36, r = 5 + rnd() * 11, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } });   // dust
      cell(2, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 2.2, 13, 0, 0, 7); g.fill(); });                                                                                                                                  // a spark
      cell(3, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, r = 9 + rnd() * 9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });                                           // a scrap of paper
      W.sheet = { tex: W.tex(c, { noFlip: true }), cells: 4 }; }
    W.env = W.tex(envPic(), { env: true }); W.envGain = 0; W.envTint = [2.6, 2.6, 2.6]; W.amb = [.012, .012, .017]; W.sun.disc = 0; W.shadow.on = true; W.shadow.near = 7; W.shadow.far = 16;
    motes = Array.from({ length: 64 }, (_, i) => { const moonM = i % 3 === 0; return moonM ? { moon: true, s: 1.2 + hash('ms', i) * 3.3, x: (hash('mx', i) - .5) * 1.0, z: (hash('mz', i) - .5) * 1.6, r: .003 + hash('mr', i) * .004, w: .15 + hash('mw', i) * .3, ph: hash('mp', i) * 20 } : { x: (hash('mx', i) - .5) * 1.5, y: (hash('my', i) - .5) * 1.1, z: (hash('mz', i) - .45) * .9, r: .0022 + hash('mr', i) * .004, w: .2 + hash('mw', i) * .4, ph: hash('mp', i) * 20 }; });
    W.fog = { color: [.012, .01, .012], density: .035, near: 3.5, z: 0, fall: .0 }; Object.assign(W.post, { bloom: .07, from: 1.4, exposure: 1.05, vig: .2, grain: .03, sat: 1.02, con: 1.04, blur: 0 });
  },
  size() { const z = R.zone, rows = z.h >= 880 ? 3 : z.h >= 420 ? 2 : 1, Hl = rows * PITCH + .1 + rows * .04, ppm = clamp(z.h / Hl, 380, 1050), was = L.rows;
    L.rows = rows; L.ppm = ppm; L.tier = rows * PITCH; L.step = L.tier / NB; L.Dn = R.h / ppm / 2 / Math.tan(FOV / 2); L.tanH = Math.tan(FOV / 2) * R.w / R.h;
    const halfW = R.w / ppm / 2, sil = L.Dn * Math.tan(Math.asin(RD / (RD + L.Dn))); L.ex = clamp(halfW - sil - .1, 0, 1.4); L.thE = Math.atan2(L.ex, RD + L.Dn);
    L.atZ = L.zMid + ((z.y + z.h / 2) - R.h / 2) / ppm; L.eyeZ = L.atZ + .16; L.ZB = L.zMid - L.tier / 2 + .01;
    const eye = [L.ex, -(RD + L.Dn), L.eyeZ], on = (fx, d) => [eye[0] + (fx * 2 - 1) * L.tanH * d, eye[1] + d]; const fxC = clamp(.5 + (sil - L.ex) / halfW / 2 + .02, .6, .9), c = on(fxC, L.Dn * .64), lp = on(clamp(fxC + .115, .72, .93), L.Dn * .97), fl = Math.hypot(eye[0] - lp[0], eye[1] - lp[1]), fx = (eye[0] - lp[0]) / fl, fy = (eye[1] - lp[1]) / fl, X = [-fy, fx], Y = [-fx, -fy], sz = L.atZ - .14;
    cand.p = [c[0], c[1], sz + .31]; L.desk = new Float32Array([X[0], X[1], 0, 0, Y[0], Y[1], 0, 0, 0, 0, 1, 0, lp[0], lp[1], sz, 1]); L.pillar = new Float32Array([X[0], X[1], 0, 0, Y[0], Y[1], 0, 0, 0, 0, sz - .31, 0, lp[0], lp[1], 0, 1]); L.dX = [X[0], X[1], 0]; L.dU = [Y[0] * .776, Y[1] * .776, .631]; L.dN = [-Y[0] * .631, -Y[1] * .631, .776]; L.dO = [lp[0] + L.dN[0] * .004, lp[1] + L.dN[1] * .004, sz + L.dN[2] * .004]; L.pot = [lp[0] + X[0] * .37 + Y[0] * .1, lp[1] + X[1] * .37 + Y[1] * .1, sz + .062]; L.eye = eye;
    if (!mesh.bay || was !== rows) mesh.bay = bayMesh(rows);
    const px = .35 * ppm * R.dpr, cw = px > 300 ? 512 : px > 185 ? 448 : 320; if (!R.cards || R.cards.cw !== cw) bookMats = []; R.sheets(cw, Math.round(cw * 3 / 16), 5, { mips: true }); if (was !== rows || !L.th) { layOut(R.n); lie.clear(); } },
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
    const fl = .9 + .1 * Math.sin(now * 11.3) * Math.sin(now * 7.1) + .05 * Math.sin(now * 23.7) + (a.kick || 0) * .1; cand.lean[0] += ((Math.sin(now * .7) * .12 + Math.sin(now * 2.9) * .05 - clamp(f.vel, -6, 6) * .07 + clamp(cand.gust, -1.6, 1.6)) - cand.lean[0]) * Math.min(1, f.dt * 7);
    const fp = [cand.p[0] + cand.lean[0] * .02, cand.p[1], cand.p[2] + .03]; SU.cand = [fp[0], fp[1], fp[2], fl * K.cand]; W.amb = [.03 * K.amb, .026 * K.amb, .026 * K.amb]; SU.drum = [pos, L.ZB, L.step, L.thE]; mat.wax.u.lamp = mat.flame.u.lamp = [.18, fl, cand.lean[0], 0];
    const sd = moon.dir, sl = Math.hypot(sd[0], sd[1], sd[2]); W.sun.dir = [sd[0] / sl, sd[1] / sl, sd[2] / sl]; W.sun.color = [1.1 * K.moon, 1.5 * K.moon, 2.5 * K.moon];
    if (!moon.set) { moon.set = 1; const t0 = 4.4, p = [-.55, -RD + .1, L.zMid + .15]; moon.win = [p[0] + W.sun.dir[0] * t0, p[1] + W.sun.dir[1] * t0, p[2] + W.sun.dir[2] * t0]; const h = Math.hypot(W.sun.dir[0], W.sun.dir[1]); moon.right = [-W.sun.dir[1] / h, W.sun.dir[0] / h, 0]; }
    SU.winC = moon.win; SU.winR = moon.right; W.lights = []; const sc = [[.775, 2.5], [1.02, 2.2], [.36, 5.2], [-.5, 7.5]]; sc.forEach(([an, z], i) => { const g = .85 + .15 * Math.sin(now * (9 + i * 2.3) + i) * Math.sin(now * 5.1 + i * 2), r = RT - .16, p = [Math.sin(an) * r, Math.cos(an) * r, z]; W.lights.push({ p: [p[0], p[1], z + .09], c: [2.6 * g, 1.35 * g, .5 * g], r: 5 });
      const co = Math.cos(an), si = Math.sin(an), M = new Float32Array([co, -si, 0, 0, si, co, 0, 0, 0, 0, 1, 0, Math.sin(an) * RT, Math.cos(an) * RT, z, 1]); W.add(mesh.sconce, mat.brass, M, { cast: false }); W.add(mesh.candle, mat.wax, new Float32Array([.6, 0, 0, 0, 0, .6, 0, 0, 0, 0, .5, 0, p[0] + si * .02, p[1] + co * .02, z + .02, 1]), { cast: false });
      const dx = eye[0] - p[0], dy = eye[1] - p[1], dl = Math.hypot(dx, dy), rx = -dy / dl, ry = dx / dl; W.add(mesh.flame, mat.flame, new Float32Array([rx * 1.4, ry * 1.4, 0, 0, dx / dl, dy / dl, 0, 0, 0, 0, 1.3, 0, p[0] + si * .02, p[1] + co * .02, z + .105, 1]), { cast: false }); });
    // the spindle: every bay that looks this way, for the turn you read and those above and below it
    const halfH = R.h / L.ppm / 2 * 1.25 + .2; let nm = 0; const cnt = []; let nNo = 0, I, o;
    const slot = pgn => { if (pgn < 0) { I = inst.no || (inst.no = new Float32Array(16 * 900)); o = nNo * 16; if (o >= I.length) return false; nNo++; } else { I = inst[pgn] || (inst[pgn] = new Float32Array(16 * 260)); o = (cnt[pgn] || 0) * 16; if (o >= I.length) return false; cnt[pgn] = o / 16 + 1; } return true; };
    for (const [key, aw] of away) { aw.k = R.at.has(key) ? R.at.get(key) : -1; aw.v += (90 * (aw.want - aw.g) - 15 * aw.v) * f.dt; aw.g = clamp(aw.g + aw.v * f.dt, 0, 1.05); if (f.calm) aw.g = aw.want; }
    for (let b = Math.floor(pos) - NB - 6; b <= Math.ceil(pos) + NB + 6; b++) { const d = b - pos, ang = d * AB + L.thE; if (Math.cos(d * AB) < -.12) continue; const zb = L.ZB + d * L.step; if (zb > L.atZ + halfH || zb + L.tier < L.atZ - halfH - .2) continue;
      if (nm < 96) { const co = Math.cos(ang), si = Math.sin(ang); modI.set([co, -si, 0, 0, si, co, 0, 0, 0, 0, 1, zb, 1, 1, 1, fr(b * .6180339) + .01], nm++ * 16); }
      if (b < 0 || b >= L.nbays) continue; const s = lying(b, pos, f.calm ? 0 : f.dt), near = Math.abs(d) < 4.6;
      for (let c = b * L.rows; c < Math.min(L.nc, (b + 1) * L.rows); c++) for (let k = L.cs[c]; k < L.cs[c + 1]; k++) { const t = R.list[k], cd = near ? R.card(k, Math.abs(d)) : R.cards.by.get(t.key), pgn = cd ? cd.page : -1; if (away.size && away.has(t.key)) continue;
        const lit = k === f.sel ? 1 : k === f.hover ? .6 : 0, ou = outs.get(t.key); let out = ou ? ou.x : 0; if (lit && !ou) outs.set(t.key, { x: 0, v: 0, k });
        const p = place(k, ang, zb, f.calm ? Math.round(s) : s, out), inf = R.info(t), wear = Math.round(clamp(Math.log2(1 + inf.plays) / 7, 0, 1) * 15), hot = Math.round(lit * 15);
        if (away.size) for (const aw of away.values()) if (aw.k > k && aw.k < L.cs[c + 1]) p.m[11] -= L.th[aw.k] * aw.g * p.e;   // one below is away: this one has sunk into its place
        if (!slot(pgn)) continue; I.set(p.m, o); I[o + 12] = cd ? cd.cell : -1; I[o + 13] = toneOf(t); I[o + 14] = wear + hot * 16; I[o + 15] = L.seed[k] + .001; } }
    // a book you point at comes out a hand's breadth, with weight
    for (const [key, ou] of outs) { const k = R.at.get(key), want = k === f.sel ? .05 : k === f.hover ? .032 : 0; ou.v += (520 * (want - ou.x) - 30 * ou.v) * f.dt; ou.x += ou.v * f.dt; if (f.calm) { ou.x = want; ou.v = 0; } if (!want && Math.abs(ou.x) < .0004 && Math.abs(ou.v) < .01) outs.delete(key); }
    if (lie.size > 400) for (const [b, s] of lie) if (s.seen < R.frames - 2) lie.delete(b);
    const occ = SU.occ; occ.fill(0); let no = 0; const shade = (p, r) => { if (no < 4) { occ.set([p[0], p[1], p[2], r], no * 4); no++; } const dx = p[0] - fp[0], dy = p[2] - fp[2], d2 = dx * dx + (p[1] - fp[1]) ** 2 + dy * dy; if (d2 < .5) cand.gust += (dx > 0 ? -1 : 1) * f.dt * 6 / (d2 + .08); };
    const closed = (pose, d, t) => { const cd = R.cards.by.get(t.key); if (slot(cd ? cd.page : -1)) bookRow(I, o, pose, d, cd ? cd.cell : -1, t, 0); shade(pose.p, .17); };
    for (let i = homers.length - 1; i >= 0; i--) { const h = homers[i], k = R.at.has(h.t.key) ? R.at.get(h.t.key) : -1, po = flyAt(h, now, shelfPose(k, .1 * (1 - sstep(.8, 1, (now - h.t0) / h.dur)))); closed(po, h, h.t); if (po.u >= 1 || f.calm) { homers.splice(i, 1); away.delete(h.t.key); } }
    if (dk && dk.phase === 'come') { const po = flyAt(dk, now); if (po.u < 1 && !f.calm) closed(po, dk, dk.t); else { dk.phase = 'open'; dk.phi = f.calm ? .15 : 1.5; dk.phiV = 0; pages(); leftPage(dk.t, dk.k); blankRight(); upload(0, 0, PW * 3, PH); words(dk); } }
    for (const d of [dk, ...shuts]) { if (!d || d.phase === 'come') continue; const shut = d.phase === 'shut', want = shut ? 1.58 : .15, k2 = shut ? 520 : 64, d2 = 2 * Math.sqrt(k2) * (shut ? .9 : .36); d.phiV += (k2 * (want - d.phi) - d2 * d.phiV) * Math.min(f.dt, .03); d.phi += d.phiV * Math.min(f.dt, .03); if (d.phi < .05) { d.phi = .05; d.phiV = Math.abs(d.phiV) * .35; }
      if (shut && d.phi > 1.5) {   // it claps shut: dust into the candle's light, the flame ducks, and it flies home
        d.done = true; const c = add3(L.dO, L.dN, d.dep * .6); for (let i = 0; i < (d.skip ? 16 : 7); i++) puffs.push({ p: add3(c, [hash('pf', i + now) - .5, hash('pg', i + now) - .5, hash('ph', i + now) - .5], .12), v: [(hash('pv', i + now) - .5) * (d.skip ? .9 : .4), (hash('pw', i + now) - .5) * .5 - .1, .1 + hash('px', i + now) * (d.skip ? .7 : .3)], t0: now, life: 1.6 + hash('pl', i + now) * 1.6, s: .05 + hash('ps', i + now) * .09, cell: i % 3 === 2 ? 3 : 1 });
        cand.gust += d.skip ? -2.2 : -.8; const h = { t: d.t, seed: d.seed, th: d.th, len: d.len, dep: d.dep, home: true }; flyTo(h, deskPose(d), null, .9, now); homers.push(h); const aw = away.get(d.t.key); if (aw) aw.want = 0; continue; }
      const cp = Math.cos(d.phi), sp = Math.sin(d.phi), tone = clamp(songTime()[0] / (songTime()[1] || d.t.dur || 200) * 1.2, 0, 1), bk = [0, d === dk ? tone : d.tone || 0, toneOf(d.t), d.seed]; d.tone = bk[1]; if (pg) mat.pgL.emisMap = mat.pgR.emisMap = mat.leaf.emisMap = pg.tex;
      const half = side => { const hx = [0, 1, 2].map(i => (side * cp * L.dX[i] + sp * L.dN[i]) * d.dep), hy = L.dU.map(x => x * d.len), hz = [0, 1, 2].map(i => (cp * L.dN[i] - side * sp * L.dX[i]) * d.th / 2), ho = [0, 1, 2].map(i => L.dO[i] + L.dX[i] * side * d.th / 2 * sp + L.dN[i] * .004); return new Float32Array([...hx, 0, ...hy, 0, ...hz, 0, ...ho, 1]); };
      const MR = half(1), ML = half(-1); let pen = null; if (d === dk && !shut && pg) pen = write(d, f, now);
      const pu = pen ? [pen[0] / (PW * 3), pen[1] / PH, pen[2]] : [0, 0, 0]; W.add(mesh.half, mat.pgR, MR, { u: { bk: [1, bk[1], bk[2], bk[3]], pen: pu } }); W.add(mesh.half, mat.pgL, ML, { u: { bk: [-1, bk[1], bk[2], bk[3]], pen: [0, 0, 0, 0] } });
      if (d.turn != null) { const u = (now - d.turn) / .85; if (u >= 1 || f.calm) d.turn = null; else { const e = ease(u), top = 1.02; W.add(mesh.leaf, mat.leaf, null, { cast: false, u: { bk: [0, bk[1], bk[2], bk[3]], pen: [0, 0, 0, 0], hO: [0, 1, 2].map(i => L.dO[i] + L.dN[i] * (d.th / 2 * top + .004)), hX: L.dX.map(x => x * d.dep * .97), hN: L.dN, hU: L.dU.map(x => x * d.len * .98), turn: (d.phi + (Math.PI - 2 * d.phi) * e) / Math.PI } }); } }
      // the quill: it writes where the words come, waits above the page when there is nothing to say, and now and then goes for ink
      if (d === dk && !shut) { const zf = x => (1 - Math.exp(-x * 14)) * (1 - .13 * x) * .5 + .5, q = quill, at = (px, py, up) => { const ux = clamp((px - PW) / PW, 0, 1), lx = ux * .98, ly = .5 - py / PH, lz = zf(ux); return [0, 1, 2].map(i => MR[12 + i] + MR[i] * lx + MR[4 + i] * ly + MR[8 + i] * lz + L.dN[i] * up); };
        let tg; q.ink += f.dt; if (pen && pen[2] > 0) { q.idle = 0; tg = at(pen[0], pen[1], .002 + Math.abs(Math.sin(now * 23)) * .004); tg = add3(add3(tg, L.dX, Math.sin(now * 31) * .0025), L.dU, Math.sin(now * 43) * .004); } else { q.idle += f.dt; tg = pen ? at(pen[0], pen[1], .012 + Math.min(q.idle, 1) * .03 + Math.sin(now * 1.7) * .004) : at(PW + PW * .6, PH * .4, .07 + Math.sin(now * 1.3) * .008); }
        if (q.dip > 0) { q.dip -= f.dt; const u = 1 - q.dip / 1.1, dn = Math.sin(Math.PI * clamp(u * 1.0, 0, 1)); tg = [0, 1, 2].map(i => mix(tg[i], L.pot[i] + (i === 2 ? .075 - .04 * sstep(.35, .5, u) * (1 - sstep(.5, .65, u)) : 0), sstep(0, .35, u) * (1 - sstep(.65, 1, u)))); tg[2] += dn * .05; if (q.dip <= 0) q.ink = 0; } else if (q.idle > .7 && q.ink > 11 && !f.calm) q.dip = 1.1;
        if (!q.set) { q.p = tg.slice(); q.set = true; } for (let i = 0; i < 3; i++) { q.v[i] += (260 * (tg[i] - q.p[i]) - 26 * q.v[i]) * Math.min(f.dt, .03); q.p[i] += q.v[i] * Math.min(f.dt, .03); if (f.calm) q.p[i] = tg[i]; }
        let zq = [0, 1, 2].map(i => L.dN[i] * .82 + L.dX[i] * (.42 + q.v[0] * .2) - L.dU[i] * .22 + (i === 2 ? .25 : 0)); const zl = Math.hypot(...zq); zq = zq.map(x => x / zl); const te = [L.eye[0] - q.p[0], L.eye[1] - q.p[1], L.eye[2] - q.p[2]]; let xq = [zq[1] * te[2] - zq[2] * te[1], zq[2] * te[0] - zq[0] * te[2], zq[0] * te[1] - zq[1] * te[0]]; const xl = Math.hypot(...xq); xq = xq.map(x => x / xl); const yq = [zq[1] * xq[2] - zq[2] * xq[1], zq[2] * xq[0] - zq[0] * xq[2], zq[0] * xq[1] - zq[1] * xq[0]];
        W.add(mesh.quill, mat.quill, new Float32Array([xq[0] * .062, xq[1] * .062, xq[2] * .062, 0, yq[0] * .3, yq[1] * .3, yq[2] * .3, 0, zq[0] * .29, zq[1] * .29, zq[2] * .29, 0, q.p[0], q.p[1], q.p[2], 1])); } }
    if (dk && dk.phase !== 'come' && pg && !pg.cover && R.frames % 24 === 0) { leftPage(dk.t, dk.k); upload(0, 0, PW * 3, PH); }
    shuts = shuts.filter(d => !d.done); W.add(mesh.pot, mat.dark, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, L.pot[0], L.pot[1], L.pot[2], 1]));
    // dust that was clapped out of a book, and what always hangs in the candle's light and in the moon's
    const lightAt = p => { const d2 = (p[0] - fp[0]) ** 2 + (p[1] - fp[1]) ** 2 + (p[2] - fp[2]) ** 2, k = fl / (d2 + .25); return [1.0 * k, .6 * k, .3 * k]; };
    for (let i = puffs.length - 1; i >= 0; i--) { const pf = puffs[i], age = (now - pf.t0) / pf.life; if (age >= 1) { puffs.splice(i, 1); continue; } for (let j = 0; j < 3; j++) { pf.p[j] += pf.v[j] * f.dt; pf.v[j] *= Math.exp(-f.dt * 1.8); } pf.v[2] -= f.dt * .05; const c = lightAt(pf.p), al = (1 - age) * Math.min(1, age * 8) * (pf.cell === 1 ? .16 : .8); W.puff(pf.p, pf.s * (1 + age * 1.6), pf.t0 * 7 + age * (pf.cell === 3 ? 6 : 1), pf.cell, .08, 0, [c[0] * .5, c[1] * .5, c[2] * .5, al]); }
    if (motes) for (const m of motes) { const tt = now * m.w + m.ph, p = m.moon ? [moon.win[0] - W.sun.dir[0] * m.s + moon.right[0] * m.x + Math.sin(tt) * .05, moon.win[1] - W.sun.dir[1] * m.s + moon.right[1] * m.x + Math.cos(tt * .7) * .05, moon.win[2] - W.sun.dir[2] * m.s + m.z - fr(now * .008 * m.w + m.ph) * .3] : [fp[0] + m.x + Math.sin(tt) * .07, fp[1] + m.y + Math.cos(tt * .8) * .07, fp[2] + m.z + Math.sin(tt * .6 + 1) * .06 + (a.snare || 0) * .004];
      const c = m.moon ? [.25, .34, .6] : lightAt(p), tw = .55 + .45 * Math.sin(tt * 3.1 + m.ph * 9); W.puff(p, m.r, 0, 0, .05, 1, [c[0] * tw * .5, c[1] * tw * .5, c[2] * tw * .5, m.moon ? .5 : .7]); }
    cand.gust *= Math.exp(-f.dt * 5);
    mat.wood.u.inside = 1; W.many(mesh.bay, mat.wood, modI, nm, {}, 'bay');
    cnt.forEach((c, pg) => { if (c) W.many(mesh.book, bookMats[pg] || (bookMats[pg] = { emisMap: R.cards.pages[pg].tex, code: BOOK, two: true, name: 'book', u: Object.assign(Object.create(SU), Rooms.cardU(R)) }), inst[pg], c, {}, 'b' + pg); });
    if (nNo) W.many(mesh.book, mat.bookNo, inst.no, nNo, {}, 'bno');
    W.add(mesh.tower, mat.stone, null, { cast: false }); W.add(mesh.floor, mat.stone, null, { cast: false });
    const T = (x, y, z, s = 1) => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, y, z, 1]);
    W.add(mesh.lect, mat.oak, L.desk); W.add(mesh.pillar, mat.oak, L.pillar); W.add(mesh.arm, mat.brass, L.desk); W.add(mesh.stand, mat.brass, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, cand.p[2] - .2, 0, cand.p[0], cand.p[1], 0, 1])); W.add(mesh.arm, mat.brass, L.desk); W.add(mesh.candle, mat.wax, T(cand.p[0], cand.p[1], cand.p[2] - .2)); W.add(mesh.flame, mat.flame, T(fp[0] - cand.lean[0] * .02, fp[1], cand.p[2] - .025), { cast: false });
    return [{ eye, at, fov: FOV, near: .1, far: 60 }]; },
  on(what, t, k, old) { const now = R.t;
    if (what === 'skip' && t) skipped = t.key;
    else if (what === 'play') { if (dk) { if (dk.phase === 'come') { const h = { t: dk.t, seed: dk.seed, th: dk.th, len: dk.len, dep: dk.dep, home: true }; flyTo(h, flyAt(dk, now), null, .8, now); homers.push(h); const aw = away.get(dk.t.key); if (aw) aw.want = 0; } else { dk.phase = 'shut'; dk.skip = skipped === dk.t.key; shuts.push(dk); } dk = null; } skipped = '';
      if (t) { const d = sizes(t, k); dk = { t, k, ...d, phase: 'come', home: false }; flyTo(dk, shelfPose(k, 0), deskPose(d), R.frames < 30 ? .01 : .95, now); const h = homers.findIndex(x => x.t === t); if (h >= 0) homers.splice(h, 1); away.set(t.key, { g: 0, v: 0, want: 1, k }); quill.set = false; } } },
  close() { listEl.removeEventListener('mousedown', noFocus); if (pg) { gl.deleteTexture(pg.tex.t); pg.cv.width = pg.cv.height = pg.strip.width = pg.strip.height = 1; pg = null; } dk = null; shuts = []; homers = []; away.clear(); puffs = []; motes = null; lie.clear(); outs.clear(); tone.clear(); bookMats = []; inst = []; mesh = {}; mat = {}; W.lights = []; if (lev) lev.width = lev.height = 1; },
};
});
