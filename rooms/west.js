'use strict';
/* Wild West: the long board wall of the sheriff's office and its neighbours at sundown. Every song is a wanted poster: the cover is the
   outlaw's portrait in the poster's ink, the title the name, the artist the gang, a dollar of reward for every play; the more reward, the
   bigger the sheet. World: x along the wall, y away from you (the wall is y = 0 and looks at -y), z up, metres. The sun stands low at the
   left end of the street and rakes along the wall; you stand under the porch roof. The walk is counted in steps of PX metres. */
Rooms.add('west', R => {
const W = R.W, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PW = .30, PH = .45, PX = .372, FOV = .72, YAW = .13, EAVE = 1.15, DEEP = 3.4, GRAZE = .262, SIZES = [.78, 1, 1.34, 1.6];
const L = { ppm: 440, Hl: 1.27, zMid: 1.5, zTop: 2.1, zBot: .9, zRoof: 2.33, D: 2.3, eyeZ: 1.5, half: 5, n: 0, nb: 0, total: 1, X: null, Z: null, S: null, ROT: null, YO: null, one: null, bayOf: null, bx: null, bf: null, gaps: [] };
const sun = { el: .036, dir: [0, 0, 1], kx: 1 / Math.tan(GRAZE), ky: .135 };
let mesh = {}, mat = {}, pageMats = [], inst = [], paper = null, lev = null, levG = null;
const colour = new Map(), flat = new Map(), holes = new Map(), LEV = new Map(), away = new Map(), born = new Map();
let turn = 1, intro = 0, west = [], vis = [], lastCx = 0, slide = null, flyers = [], shots = [], gustT = 9, knife = null, riderT = 20, riderX = -99, riderDir = 1, tearT = 25, pass = null, flash = 0, motes = null, moths = null;
// X, the six-shooter: what it has done to the wall this evening (all of it stays until Reset)
let armed = false, fx = [], fxId = 1, recoil = 0, muzzle = null, mends = [], lampsNow = [], propsNow = [];
const hang = new Map(), held = new Map(), hits = new Map(), lampOut = new Map(), spin = new Map();

/* ---------- the shaders ---------- */
// whole-number dice: the same on every graphics chip
const NZ = `float ih(ivec2 p){ uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8)*(1./16777216.); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); ivec2 I = ivec2(i); return mix(mix(ih(I), ih(I + ivec2(1, 0)), f.x), mix(ih(I + ivec2(0, 1)), ih(I + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
`;
// how much of the sun gets to a place in front of the wall: the porch roof's edge, a lantern, a rider in the street, a barrel, the knife.
// A shadow on the wall is 3.7 times as long as the thing stands off it: the sun comes along the wall.
const SUN = `uniform vec4 sunK, lantA, lantB, rider, knife, propA, propB; uniform vec2 propK;
float blob(vec2 d, vec2 r, float e){ return 1. - smoothstep(1. - e, 1. + e, length(d/r)); }
float lantSh(vec4 l, vec3 q, float off){ if (l.w <= 0. || off > l.y) return 0.; float o = l.y - off; vec2 c = vec2(l.x + o*sunK.x, l.z - o*sunK.y), d = q.xz - c; return max(blob(d, vec2(.2, .12), .45), blob(d - vec2(0., .15), vec2(.13, .045), .6)*.8)*l.w; }
float propSh(vec4 p, vec3 q, float off){ if (p.z <= 0. || off > p.w) return 0.; float o = p.w - off, c = p.x + o*sunK.x; return (1. - smoothstep(-.08, .1, abs(q.x - c) - p.y*3.4))*(1. - smoothstep(-.05, .06, q.z - p.z + o*sunK.y)); }
float sunAt(vec3 q, out float small){ float off = max(-q.y, 0.), k = sunK.y, roof = (1. - smoothstep(-.05, .05, q.z - off*k - sunK.z)*(1. - smoothstep(.42, .5, q.z - sunK.z)))*smoothstep(-.05, .04, q.z - off*k - rider.w), sh = 0.;
  sh = max(lantSh(lantA, q, off), lantSh(lantB, q, off));
  if (rider.y > 0.){ vec2 d = q.xz - vec2(rider.x, rider.z); float r = max(blob(d, vec2(.78, .42), .5), max(blob(d - vec2(0., .40), vec2(.34, .13), .6), max(blob(d - vec2(0., .51), vec2(.82, .045), .8), blob(d - vec2(.02, .6), vec2(.36, .1), .7)))); r = max(r, blob(d - vec2(.1, -.62), vec2(1.3, .36), .45)); sh = max(sh, r*rider.y); }
  small = 0.; if (knife.z > 0.){ vec2 a = knife.xy, b = a + vec2(knife.z*sunK.x - .15, knife.w - knife.z*k), pa = q.xz - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.), d = length(pa - ba*h); small = (1. - smoothstep(.004 + .012*h, .012 + .03*h, d))*(1. - .4*h); }
  small = max(small, max(propSh(propA, q, off)*propK.x, propSh(propB, q, off)*propK.y));
  return roof*(1. - .34*sh); }
`;
// (the planks' picture has detail one dot wide; lit by a sun that grazes the wall it crawled when the view moved by a hair: colour and relief are read a little coarser than the screen)
const WALL = `${NZ}${SUN}const float MIPC = 1.45, MIPN = 2.3; uniform vec4 bld, ends; uniform float side, wood; const float BE[14] = float[14](0.0000, 0.2047, 0.4111, 0.6271, 0.7826, 0.9647, 1.1260, 1.3244, 1.4832, 1.6945, 1.8573, 2.0547, 2.2490, 2.4000);
vec3 paintOf(float i){ return i < 1.5 ? vec3(.56, .27, .19) : i < 2.5 ? vec3(.30, .41, .36) : i < 3.5 ? vec3(.55, .50, .40) : vec3(.34, .37, .44); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  // the boards are a picture of real planks (colour, relief, and the sun's long shadows along the wall): rooms/west-boards*.webp, 2.4 m by 3.6 m.
  // So that no two stretches of wall are alike, every board shows another length of itself, in its own tone.
  s.n = normalize(N); if (dot(s.n, eye - P) < 0.) s.n = -s.n; vec3 Q = side > .5 ? vec3(P.y + bld.x*7., 0., P.z) : P; float xs = Q.x + bld.x*31.7, per = floor(xs/2.4), fx = xs - per*2.4; int j = 0; for (int k = 1; k < 13; k++) if (fx >= BE[k]) j = k;
  float e0 = BE[j], bw = BE[j + 1] - e0, f = (fx - e0)/bw, id = per*13. + float(j); ivec2 I = ivec2(int(id), int(bld.x*977.)); float r1 = ih(I), r2 = ih(I + ivec2(0, 7)), r3 = ih(I + ivec2(0, 13)), tone = r2, wl = f*bw, wr = (1. - f)*bw, wdt = min(wl, wr);
  vec2 uv = vec2(fx/2.4, (Q.z + r3*3.6)/3.6), dx = dFdx(vec2(Q.x/2.4, Q.z/3.6)), dy = dFdy(vec2(Q.x/2.4, Q.z/3.6)); float shd = 0., lip = 0., bat = 0.;
  if (bld.y > .5 && wdt < .021){ bat = 1.; int jb = (j + 5) % 13; uv = vec2((.5*(BE[jb] + BE[jb + 1]) + (wl < wr ? wl : -wr))/2.4, (Q.z + r1*3.6)/3.6); lip = wr < wl ? smoothstep(.007, .018, wr) : 0.; }   // battens over the slits: a strip from the middle of another board
  else if (bld.y > .5) shd = (1. - smoothstep(.009*sunK.x*.6, .009*sunK.x*1.1, wl - .021))*.8;
  float trim = side < .5 ? max(smoothstep(.1, .095, P.x - ends.x), smoothstep(.1, .095, ends.y - P.x)) : 0.;                               // the corner boards of the house
  if (trim > .5){ float o = min(P.x - ends.x, ends.y - P.x); uv = vec2((.5*(BE[7] + BE[8]) - .05 + o)/2.4, (Q.z + .5 + ends.x)/3.6); bat = 1.; shd = 0.; lip = 0.; }
  vec4 ta = textureGrad(map, uv, dx*MIPC, dy*MIPC), tn = textureGrad(nrm, uv, dx*MIPN, dy*MIPN); float open = smoothstep(.01, .05, ta.g), fine = clamp(dot(ta.rgb, vec3(1.25)), 0., 1.), g2 = clamp(dot(textureGrad(map, uv, dx*8., dy*8.).rgb, vec3(1.25)), 0., 1.), g3 = vn(vec2(Q.x*3., Q.z*.9)), grain = fine;
  vec3 col = ta.rgb*(.9 + .36*tone)*mix(vec3(1.07, 1., .92), vec3(.94, 1., 1.08), r1)*wood; if (bat > .5) col *= .62 + .5*smoothstep(.0, .004, .021 - wdt)*(trim > .5 ? 1. : 1.) + .1*r3;
  float pm = 0.; if (bld.w > .5){ col *= .84; float wear = fb(vec2(Q.x*3.1 + bld.x*9., Q.z*2.3)) + (tone - .5)*.3 + (g2 - .5)*.28 + smoothstep(.02, .0, wdt)*.12 + smoothstep(1.4, .3, Q.z)*.22 + (vn(Q.xz*vec2(90., 60.)) - .5)*.07; { float w0 = wear - mix(.46, .58, fract(bld.x*13.7)), fw = clamp(fwidth(w0)*1.2, .03, .3); pm = smoothstep(fw, -fw*.7, w0); }
    pm *= open; col = mix(col, paintOf(bld.w)*(.7 + .7*fine)*(.9 + .35*tone)*(.9 + .3*g3), pm*.9); }                                                               // paint that has had forty summers
  float streak = fb(vec2(Q.x*5.3 + r3*3., Q.z*.3)); col *= mix(.86, 1.06, smoothstep(.22, .68, streak));
  // nails where the boards meet the rails, each with its rust and its shadow
  for (int i = 0; i < 2; i++){ float zn = (i == 0 ? .62 : 2.46) + (r3 - .5)*.04; for (int j = 0; j < 2; j++){ vec2 d = vec2((f - (j == 0 ? .22 : .78) - (r1 - .5)*.08)*bw, Q.z - zn - (ih(I + ivec2(j + 20, i)) - .5)*.02); float head = smoothstep(.0048, .0034, length(d));
      col = mix(col, vec3(.035, .028, .026), head); lip = max(lip, head*smoothstep(.001, -.003, d.x)*.5); shd = max(shd, (1. - head)*smoothstep(.02, .004, d.x)*step(0., d.x)*smoothstep(.0045, .002, abs(d.y))*.8);
      float run = smoothstep(.006, .0, abs(d.x))*smoothstep(.0, -.012, d.y)*smoothstep(-.16 - .1*r2, -.01, d.y); col = mix(col, vec3(.23, .10, .035), run*.55); } }
  // holes of nails long gone, and what's left of older sheets
  { vec2 hc = Q.xz/vec2(.19, .23) + bld.x*5.; ivec2 hi = ivec2(floor(hc)); if (ih(hi) < .45){ vec2 d = (fract(hc) - .2 - .6*vec2(ih(hi + 3), ih(hi + 9)))*vec2(.19, .23); col = mix(col, vec3(.02), smoothstep(.0026, .0014, length(d))); col = mix(col, vec3(.2, .09, .03), smoothstep(.004, .0, abs(d.x))*smoothstep(0., -.01, d.y)*smoothstep(-.07, -.01, d.y)*.4); } }
  float scrap = 0.; { vec2 sc = Q.xz/vec2(.51, .43) + bld.x*3.; ivec2 ci = ivec2(floor(sc)); float h0 = ih(ci); if (h0 < .3 && side < .5 && P.z < 2.5){ vec2 o = (vec2(ih(ci + 91), ih(ci + 57)) - .5)*.6 + .5, d = (fract(sc) - o)*vec2(.51, .43); float a = (ih(ci + 33) - .5)*1.4; d = mat2(cos(a), -sin(a), sin(a), cos(a))*d;
      vec2 hs = vec2(.014 + .04*ih(ci + 5), .012 + .034*ih(ci + 8)); float e = (vn(d*170. + h0*50.) - .5)*.011 + (vn(d*48. + 9.) - .5)*.016, sd = max(abs(d.x) - hs.x, abs(d.y) - hs.y) + e; scrap = smoothstep(.0015, -.0015, sd);
      shd = max(shd, (1. - scrap)*smoothstep(.012, .0, sd)*step(0., d.x*cos(a) + d.y*sin(a))*.6); col = mix(col, vec3(.58, .49, .34)*(.72 + .4*fine)*(.7 + .4*ih(ci + 71)), scrap); col = mix(col, vec3(.04), smoothstep(.004, .0028, length(d - vec2(0., hs.y*.5)))*scrap); } }
  if (trim > .5) scrap = 0.; else if (side < .5) shd = max(shd, 1. - smoothstep(.06, .09, P.x - ends.x - .1));
  col = mix(col, vec3(.44, .32, .21), smoothstep(.95, .2, Q.z)*.6*smoothstep(.25, .7, fb(vec2(Q.x*2., Q.z*5.))));                         // the street's dust low down
  float small = 0.; float sunF = side > .5 ? (N.x < 0. ? 1. - smoothstep(.16, .34, P.y) : 0.) : sunAt(P, small); if (side < .5) shd = max(shd, small*.85); vec3 em = vec3(0.);
  if (side < .5 && P.z > 3.5 && ends.w > 4.2){ vec2 wc = vec2((P.x - ends.x)/2.1, 0.); float wi = floor(wc.x), lit2 = ih(ivec2(int(wi), int(bld.x*313.))); vec2 w = vec2((fract(wc.x) - .5)*2.1, P.z - 4.25), hw = vec2(.38, .58); float fr = max(abs(w.x) - hw.x, abs(w.y) - hw.y);
    if (fr < .08 && P.x - ends.x > .4 && ends.y - P.x > .4){ float bar = min(abs(w.x), abs(w.y)); if (fr < 0. && bar > .02){ col = vec3(.03, .035, .05); shd = 0.; tn = vec4(.5, .5, 1., 1.); if (lit2 < .45) em += vec3(1., .40, .09)*(.35 + .6*exp(-dot(w - vec2(.1, -.2), w - vec2(.1, -.2))*5.))*(.8 + .2*vn(vec2(time*4., wi)))*(.75 + .25*sin(w.x*50.)); s.rough = .15; } else { col = mix(vec3(.2, .17, .14), vec3(.42, .36, .29), fine); } } }
  if (side < .5 && P.z > ends.w - .22){ col = mix(vec3(.2, .17, .15), vec3(.45, .4, .33), fine)*(.7 + .5*step(ends.w - .1, P.z)); }                                   // the cornice of the false front
  s.base = col; s.rough = mix(.96, .8, fine); s.ao = (1. - .35*shd)*mix(.55, 1., open); s.sun = sunF*(1. - shd)*(side < .5 ? mix(tn.b, 1., scrap) : open); s.emis = em + s.base*mix(vec3(.27, .25, .33), vec3(.50, .35, .24), smoothstep(1.9, .3, P.z))*(1. - s.sun)*(side > .5 ? 0. : 1.);                 // under the roof and behind the rail it's the street's own light
  if (side > .5){ float deep = smoothstep(3.4, .0, P.y); s.emis += s.base*mix(vec3(.42, .36, .46), vec3(.85, .5, .28), deep*deep)*(.7 + .6*smoothstep(1.8, .0, P.z));                // the street's light finds its way in
    if (N.x > 0.){ vec2 w = vec2(P.y - 1.55, P.z - 1.62), hw = vec2(.36, .46); float fr = max(abs(w.x) - hw.x, abs(w.y) - hw.y); if (fr < .07){ float inn = max(abs(w.x) - hw.x, abs(w.y) - hw.y), bar = min(abs(w.x), abs(w.y + .02));
        if (inn < 0. && bar > .018){ float cur = smoothstep(-.1, .35, w.y + .08*sin(w.x*23. + bld.x*40.))*.75, fl = .82 + .18*vn(vec2(time*5., bld.x*7.))*vn(vec2(time*1.7, 3.)); vec3 lamp = mix(vec3(1., .42, .10), vec3(1.25, .8, .38), exp(-dot(w - vec2(.1, -.2), w - vec2(.1, -.2))*11.))*(1.25 - cur)*(.35 + 1.2*exp(-dot(w - vec2(.1, -.2), w - vec2(.1, -.2))*7.))*fl*(.8 + .2*sin(w.x*60. + sin(w.y*7.)*2.));
          s.base = vec3(.02); s.emis = lamp*(.75 + .25*vn(P.yz*90.)); s.rough = .2; s.sun = 0.; }
        else { s.base = mix(vec3(.10, .085, .07), vec3(.26, .21, .16), fine)*(inn < 0. ? .8 : 1.); s.emis = s.base*vec3(.5, .28, .12)*(inn < 0. ? 1.6 : smoothstep(.07, .0, fr)*.9); } }
      else s.emis += s.base*vec3(1., .5, .2)*.55*exp(-max(fr, 0.)*3.)*smoothstep(-.2, .5, 1.62 - P.z + .6); } }
  vec3 ax = side > .5 ? vec3(0., 1., 0.) : vec3(1., 0., 0.); vec2 nn = (tn.rg*2. - 1.)*(1. - scrap*.85);
  s.n = normalize(s.n*sqrt(max(1. - dot(nn, nn), .04)) + ax*(nn.x + (r1 - .5)*.07 - lip*1.6) + vec3(0., 0., 1.)*(nn.y + (r3 - .5)*.04));
}`;
// how far a point of the sheet stands off the wall: its own curl, the wind, the gust; flat under your hand. h, v: across and down the sheet
const LIFT = `uniform vec4 gust; ${NZ}
float lift(vec3 p, float h, float v, float seed, float press){
  float wave = sin(p.x*1.7 - time*1.9 + sin(time*.37)*2.)*.5 + .5; wave *= wave;
  float fl = vn(vec2(p.x*.9 - time*.8, seed*31.)), gd = (p.x - gust.x)/gust.z, front = exp(-gd*gd)*gust.y, amt = gust.w*(.2 + wave*.8)*(.35 + fl) + front;
  float loose = fract(seed*7.3) < .5 ? h : 1. - h, low = smoothstep(.12, 1., v), s2 = fract(seed*3.7), s3 = fract(seed*11.3);
  float cor = low*low*smoothstep(.1, 1., loose), cor2 = low*low*low*smoothstep(.3, 1., 1. - loose);
  float curl = cor*(.005 + .028*s2*s2) + cor2*(.003 + .012*s3) + sin(v*3.14159)*sin(h*3.14159)*(.002 + .005*s3) + low*.003;   // no sheet lies flat after a summer
  float wind = (cor*.075 + cor2*.03 + sin(v*3.14159)*sin(h*3.14159)*.014*low*(.6 + .4*sin(time*(2.3 + seed*2.) + seed*40.)))*amt + cor*.005*sin(time*(9. + seed*5.) + v*9.)*amt;
  return (curl + wind)*(1. - press*.93) + .0035; }`;
const PAPER_V = `${LIFT} uniform float fly;
void bend(inout vec3 p, inout vec3 n, vec4 c){ float sc = length(m0.xyz); if (fly > .5){ p += normalize(n)*(sin(u.x*5. + time*11. + TI.w*30.)*.022 + sin(u.y*4. - time*7.)*.016)*sc; } else p.y -= lift(p, u.x, u.y, TI.w, TI.z)*mix(1., sc, .5); }`;
const SHADE_V = `${LIFT} uniform vec4 sunK;
void bend(inout vec3 p, inout vec3 n, vec4 c){ vec2 q = clamp(u*1.4 - .2, 0., 1.); float sc = length(m0.xyz), l = lift(p, q.x, q.y, TI.w, TI.z)*mix(1., sc, .5); p.x += l*sunK.x; p.z -= l*sunK.y; p.y = -.0006; }`;
const SHADE = `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = U*1.4 - .2, d = max(abs(q - .5) - .5, 0.)*vec2(.30, .45);
  float a = smoothstep(.026, .0, length(d*vec2(.5, 1.))); s.base = vec3(.012, .008, .012); s.alpha = a*a*.5*(1. - .6*smoothstep(1., 1.2, q.x)); s.rough = 1.; s.sun = 0.; s.ao = .0; s.emis = vec3(0.); }`;
// (drawn twice: the sheet itself, and then only its edge, half see-through where half a dot is paper. The graphics card's own way of doing that made a dotted line of it)
const PAPER = `uniform vec4 grid; uniform vec2 pad0; uniform float rim; ${NZ}${SUN}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  int cell = int(TI.x + .5), cols = int(grid.x + .5); vec2 uv = pad0 + vec2(float(cell % cols), float(cell/cols))*(grid.zw + pad0*2.) + U*grid.zw;   // (whole numbers: a division of floats lands in the wrong column on some chips)
  vec4 t = texture(emap, uv); float ea = min(texture(emap, uv, 1.).a, .55), fw = length(vec2(dFdx(ea), dFdy(ea))), cov = clamp((ea - .30)/max(fw*1.15, .0004) + .5, 0., 1.); if (rim > .5 ? cov < .01 || cov > .985 : cov < .985) discard;   // the edge is read one size smaller, so that it is soft over a dot
  // the portrait is told by its thinner alpha; at the sheet's edge the alpha runs through the same values, and the engraver's lines came out there as dots all round every poster
  bool inside_ = U.x > .19 && U.x < .81 && U.y > .13 && U.y < .68; if (!inside_ || t.a < .5){ t.rgb /= clamp(t.a/(inside_ ? .68 : 1.), .14, 1.); t.a = 1.; }
  float tone = clamp((t.a - .55)/.3, 0., 1.), pic = 1. - smoothstep(.88, .93, t.a); vec3 paper = mix(vec3(.56, .44, .28), vec3(.90, .85, .74), tone), c = t.rgb;
  if (pic > .01){   // the portrait as the engraver cut it: black where it's dark, bare where it's light, lines of changing width between
    float l = dot(c, vec3(.3, .55, .15)); l = smoothstep(.04, .9, l); float ph = (U.y*1.5 + U.x*.42)*54., w = fwidth(ph)*.9, line = abs(fract(ph) - .5)*2., ph2 = (U.y*1.5 - U.x*.9)*54., line2 = abs(fract(ph2) - .5)*2.;
    float k = smoothstep(-w, w, line - (1. - l*1.25)); k *= mix(1., smoothstep(-w, w, line2 - (.55 - l*1.6)), step(l, .42)); k = mix(k, l, clamp(w*1.4 - .5, 0., 1.));   // (far away the lines melt into gray)
    vec3 ink = paper*mix(vec3(.15, .115, .09), vec3(1.), k), full = c*paper*mix(vec3(1.08), vec3(.8), smoothstep(.5, 1., max(c.r, max(c.g, c.b)))); c = mix(c, mix(ink, full, TI.y), pic); }
  float seed = TI.w; vec2 q = U*vec2(2., 3.) + seed*50.; float cr = fb(q*2.3), cr2 = fb(q*2.3 + vec2(.02, 0.)), cr3 = fb(q*2.3 + vec2(0., .02)), fib = vn(U*vec2(700., 90.) + seed*9.);
  s.base = c*(.93 + .07*fib)*.84; s.alpha = cov; s.rough = .93; s.sss = .55; s.emis = vec3(0.);
  vec3 fx = dFdx(P), fy = dFdy(P), gn = normalize(cross(fx, fy)); if (dot(gn, eye - P) < 0.) gn = -gn;                 // the sheet as it really hangs, and its creases
  s.n = normalize(mix(s.n, gn, .85) + vec3(1., 0., 0.)*(cr2 - cr)*5. + vec3(0., 0., 1.)*(cr3 - cr)*5.);
  float small = 0.; float sunF = max(sunAt(P, small)*(1. - .34*small), .66); s.sun = sunF;                                // no song is ever in the dark
  float thru = max(-dot(gn, sunD), 0.); s.emis = c*sunC*thru*.42*sunF*vec3(1., .82, .6);                                // the low sun through a lifted corner
}`;
// a bullet hole in a board: the hole itself, its far side catching the sun, and raw wood torn out along the grain. One flat piece laid on the wall for each (TI: seed, behind paper?, how fresh, seed)
const HOLE = `${NZ}${SUN}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 d = O.xz; float seed = TI.x, a = atan(d.y, d.x), r = length(d), rag = .235*(.82 + .4*vn(vec2(a*2.2 + seed*40., seed*31.)));
  float e = fwidth(r)*1.2, in_ = 1. - smoothstep(rag - e, rag + e, r);
  float fib = vn(vec2(d.x*26. + seed*9., d.y*2.2 + seed*3.)), fib2 = vn(vec2(d.x*70. + seed*5., d.y*5.)), cl = vn(vec2(d.x*20. + seed*9., seed*5.)), len = rag*(1.2 + 2.6*cl*cl)*(d.y > 0. ? 1. : .75), wid = rag*(1.25 + .4*vn(vec2(d.y*6., seed*7.)));
  float torn = (1. - smoothstep(wid*.7, wid, abs(d.x)))*(1. - smoothstep(len*.75, len, abs(d.y)))*(1. - in_);                                                                          // splinters run with the grain: torn out above and below the hole
  float crack = (1. - smoothstep(.0, .02, abs(d.x - (vn(vec2(d.y*5., seed*3.)) - .5)*.09)))*(1. - smoothstep(.4, .92, abs(d.y)))*(1. - in_)*(1. - torn);                               // and the board splits a little further
  float lip = smoothstep(rag*1.5, rag, r)*(1. - in_);
  vec3 raw = mix(vec3(.52, .35, .18), vec3(.86, .68, .42), fib2)*(.7 + .4*fib);
  float far = in_*smoothstep(-rag*.2, rag*.9, d.x)*smoothstep(rag*.35, rag*.95, r);                                                                                                   // the far side of the hole: the sun reaches a few millimetres in
  vec3 deep = mix(vec3(.018, .013, .011), vec3(.30, .19, .10), far*.8);
  s.base = mix(mix(raw, vec3(.045, .03, .025), crack), deep, in_); s.alpha = max(in_, max(torn*(TI.y > .5 ? .5 : .96), crack*.7)); s.rough = .95; s.ao = 1. - .5*lip; float small = 0.; s.sun = sunAt(P, small)*(1. - in_*(1. - far))*(1. - crack*.8);
  s.n = normalize(vec3(d.x*lip*2.4 + torn*(fib - .5)*1.6, -1., d.y*lip*1.2)); s.emis = s.base*vec3(.30, .22, .20)*(1. - s.sun)*(1. - in_*.8) + vec3(1., .45, .12)*in_*TI.z*(1. - smoothstep(0., rag, r))*1.5; }`;
const STAR = `${NZ}void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float sc = vn(O.xz*90. + TI.w*40.), d = vn(O.xz*14. + TI.w*9.); s.base = mix(vec3(.66, .62, .52), vec3(.36, .33, .28), smoothstep(.45, .8, d)); s.metal = .75; s.rough = .4 + .3*sc*d; s.ao = .7 + .3*smoothstep(.0, .6, length(O.xz)); s.alpha = 1.; }`;
const DARKWOOD = `${NZ}uniform vec4 sunK; uniform float sunny; uniform vec3 pole;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.n = normalize(N); if (dot(s.n, eye - P) < 0.) s.n = -s.n; vec3 a = abs(N); vec2 q = a.z > .6 ? P.xy : a.x > .6 ? P.yz : P.xz; vec2 uv = vec2(q.x/2.4, q.y/3.6 + floor(q.x/2.4)*.37), px_ = vec2(q.x/2.4, q.y/3.6); if (pole.x > 0.){ uv = vec2(.05 + atan(O.y, O.x)*pole.x*.32/2.4 + pole.z*.081, O.z*pole.y/3.6 + pole.z); px_ = uv; }
  vec2 dx = dFdx(px_)*1.45, dy = dFdy(px_)*1.45; vec4 ta = textureGrad(map, uv, dx, dy), tn = textureGrad(nrm, uv, dx*1.5, dy*1.5); float id = floor(q.x/.6), r = ih(ivec2(int(id), 5)), slit = 1. - smoothstep(.01, .05, ta.g); vec2 nn = tn.rg*2. - 1.;
  if (pole.x > 0.){ float end = step(.5, abs(N.z)*0. + step(.999, O.z) + step(O.z, .001)); s.base = ta.rgb*(1. - .35*end)*vec3(1.06, .98, .88); s.rough = .92; s.sun = sunny*(1. - slit); s.n = normalize(bump(s.n, vec3(nn*1.2, 1.), uv)); s.ao = .55 + .45*smoothstep(-.02, .12, P.z); s.emis = s.base*mix(vec3(.30, .20, .15), vec3(.16, .15, .22), smoothstep(-.6, .6, s.n.z)); return; }
  s.base = ta.rgb*(.8 + .4*r)*vec3(1., .93, .86); s.rough = .9; s.sun = sunny*(1. - slit); s.ao = 1. - slit*.5; s.n = normalize(s.n*sqrt(max(1. - dot(nn, nn), .04)) + (a.x > .6 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))*nn.x + (a.z > .6 ? vec3(0., 1., 0.) : vec3(0., 0., 1.))*nn.y); if (sunny < .5) s.emis = s.base*mix(vec3(.16, .13, .17), vec3(.5, .3, .16), smoothstep(.2, -.8, N.z));
  if (sunny < .5 && N.z < -.6) s.emis += vec3(.9, .5, .34)*slit*step(.3, vn(vec2(id*3., q.y*2.)))*.5*(1. - .5*sunK.w); }`;
const BARREL = `${NZ}${SUN}uniform vec4 prop;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float small = 0.; float sunF = sunAt(P, small); vec3 col; float rough = .85;
  if (prop.x < .5){ float a = atan(O.x, O.y), st = a*4.5 + prop.y*9., id = floor(st), r = ih(ivec2(int(id), int(prop.y*91.))), top = step(.6, abs(N.z)); vec2 g = vec2(a*14. + r*20., O.z*3.*prop.z + r*7.); g.x += fb(g*vec2(.5, .8))*2.; float gr = fb(g); if (top > .5){ g = vec2(O.x*12. + fb(O.xy*2.)*3., O.y*1.); gr = fb(g); r = ih(ivec2(int(floor(O.x*3.)), 3)); }
    col = mix(vec3(.13, .09, .06), vec3(.42, .3, .19), gr)*(.6 + .6*r); col *= 1. - .7*smoothstep(.44, .5, abs(fract(st) - .5))*(1. - top);
    float hz = O.z, hoop = max(max(smoothstep(.035, .025, abs(hz - .12)), smoothstep(.035, .025, abs(hz - .3))), max(smoothstep(.035, .025, abs(hz - .72)), smoothstep(.035, .025, abs(hz - .9))))*(1. - top);
    col = mix(col, mix(vec3(.07, .065, .07), vec3(.26, .13, .06), smoothstep(.4, .7, vn(vec2(a*9., hz*40.)))), hoop); rough = mix(.88, .55, hoop); s.metal = hoop*.6; }
  else { vec3 a = abs(N); vec2 q = a.z > .6 ? O.xy*prop.z : a.x > .6 ? vec2(O.y*prop.z, O.z*prop.w) : vec2(O.x*prop.z, O.z*prop.w); float pl = q.y/.105 + prop.y*3., id = floor(pl), r = ih(ivec2(int(id), int(prop.y*71.))); vec2 g = vec2(q.y*30. + r*30., q.x*1.4 + r*9.); g.x += fb(g*vec2(.4, .9))*3.; float gr = fb(g), slit = smoothstep(.008, .002, (.5 - abs(fract(pl) - .5))*.105);
    col = mix(vec3(.16, .12, .08), vec3(.50, .40, .27), gr)*(.6 + .55*r)*(1. - slit*.8); float fu = a.z > .6 ? max(abs(O.x), abs(O.y)) : max(abs(a.x > .6 ? O.y : O.x), abs(O.z - .5)); if (fu > .41){ vec2 g2 = vec2(q.x*30., q.y*1.4); g2.x += fb(g2*vec2(.4, .9))*3.; col = mix(vec3(.14, .1, .07), vec3(.42, .33, .22), fb(g2))*(.9 - .5*smoothstep(.425, .41, fu)); } }
  col = mix(col, vec3(.44, .32, .21), smoothstep(.3, .0, P.z)*.55);
  s.base = col; s.rough = rough; s.sun = sunF*(1. - small); s.emis = col*vec3(.34, .20, .11)*(1. - s.sun); }`;
const GROUND = `${NZ}uniform vec4 sunK; uniform vec3 alley;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.n = vec3(0., 0., 1.); vec2 q = P.xy; float d = length(P - eye), away = smoothstep(30., 140., d);
  if (P.y < 0. && P.y > -1.3){   // the boardwalk under the porch
    vec2 uv = vec2(q.x/2.4, q.y/3.6 + floor(q.x/2.4)*.41 + .2); vec4 ta = texture(map, uv), tn = texture(nrm, uv); float r = ih(ivec2(int(floor(q.x/.7)), 77)), gap = smoothstep(.01, .05, ta.g); vec2 nn = tn.rg*2. - 1.; s.n = normalize(vec3(nn.x, nn.y, sqrt(max(1. - dot(nn, nn), .04))));
    s.base = ta.rgb*(.75 + .4*r); s.base = mix(s.base, vec3(.47, .35, .23), .35*fb(q*3.)); s.rough = .9; s.sun = 1.; s.ao = mix(.3, 1., gap)*smoothstep(.0, .5, -P.y + .1)*smoothstep(-1.3, -1.24, P.y); return; }
  float n1 = fb(q*.35), n2_ = fb(q*2.7 + 5.), n3 = vn(q*23.), wy = q.y + (fb(vec2(q.x*.045, 1.)) - .5)*1.6 + (vn(vec2(q.x*.4, 7.)) - .5)*.08, rut = 0., rsl = 0.; for (int i = 0; i < 4; i++){ float yc = i == 0 ? 2.2 : i == 1 ? 3.62 : i == 2 ? 6.4 : 7.85, e = (wy - yc)/.13, g = exp(-e*e)*(.55 + .45*vn(vec2(q.x*.23, float(i)*9.))); rut += g; rsl += e*g; } { float nearR = 1. - smoothstep(5., 26., d); rut *= nearR; rsl *= nearR; }
  vec3 col = mix(vec3(.50, .31, .19), vec3(.68, .46, .29), n1)*(.92 + .12*mix(n2_, .5, away))*(.96 + .08*mix(n3, .5, smoothstep(4., 30., d))); col = mix(col, col*vec3(.74, .71, .7), clamp(rut, 0., 1.)*(1. - away));
  float pv = vn(q*37.), peb = smoothstep(.9, .95, pv)*(1. - smoothstep(3., 10., d)); col = mix(col, col*vec3(1.12, 1.08, 1.04), peb*.7); float hoof = smoothstep(.93, .97, vn(q*vec2(7., 9.) + 40.))*(1. - smoothstep(4., 14., d))*(1. - peb);
  // sagebrush: grey-green tufts, each with a long shadow away from the sun
  vec2 c = q/vec2(5.3, 4.1); ivec2 ci = ivec2(floor(c)); float tuft = 0., tsh = 0.; for (int i = 0; i < 2; i++){ ivec2 cj = ci + ivec2(-i, 0); float h = ih(cj); if (h > .17) continue; vec2 o = vec2(ih(cj + 9), ih(cj + 31))*.8 + .1, dd = q - (vec2(cj) + o)*vec2(5.3, 4.1); float rr = .25 + .5*ih(cj + 5);
      if (i == 0) tuft = max(tuft, smoothstep(rr, rr*.5, length(dd) + (vn(dd*9.) - .5)*.3)); tsh = max(tsh, smoothstep(rr*.9, rr*.3, abs(dd.y - dd.x*.268))*step(0., dd.x)*smoothstep(rr*22., rr*2., dd.x)); }
  col = mix(col, vec3(.27, .27, .19)*(.7 + .6*n3), tuft*.85); col *= 1. - hoof*.16;
  float sl = max(max(smoothstep(22., 31., P.y - (n1 - .5)*5.), step(P.y, 0.)), (1. - smoothstep(-.05, .1, P.y - (P.x - alley.x)*.268))*step(alley.x, P.x)*step(P.x, alley.y + 2.));   // the row of houses lays its shadow twenty-five metres out
  s.base = col; s.rough = .95; s.sun = sl*(1. - tsh*.55*(1. - tuft))*(1. - .5*smoothstep(.93, .9, pv)*smoothstep(.86, .9, vn((q - vec2(.02, .005))*37.))*(1. - smoothstep(3., 10., d))); s.ao = 1. - tuft*.4; s.n = normalize(s.n + (vec3(n2_ - .5, n3 - .5, 0.)*.035 + vec3(0., rsl*.07, 0.) + vec3(hoof*.03, 0., 0.))*(1. - smoothstep(4., 40., d))); s.emis = col*tuft*sl*vec3(.5, .25, .1)*.6; vec3 vd = normalize(P - eye); float gl = pow(max(dot(normalize(vd.xy), normalize(-sunD.xy)), 0.), 6.)*sl; s.emis += col*sunC*gl*.09*(.6 + .8*n2_); }`;
const ROCK = `${NZ}void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float h = O.z, an = atan(O.x, O.y), w = fb(vec2(an*3., h*2.)), band = fb(vec2(h*9. + w*2.5, 3.)), band2 = vn(vec2(h*37. + w*6., 9.)), crack = fb(vec2(an*26., h*1.3));
  float cliff = smoothstep(.38, .44, h + (w - .5)*.08); vec3 red = mix(vec3(.50, .17, .09), vec3(.74, .34, .17), band); red = mix(red, vec3(.36, .12, .09), smoothstep(.6, .8, band2)*.6); red *= .65 + .5*smoothstep(.25, .6, crack);
  vec3 talus = mix(vec3(.5, .27, .16), vec3(.66, .4, .24), fb(O.xy*22.)); s.base = mix(talus, red, cliff)*tint; s.rough = .95; s.ao = mix(1., .55 + .45*smoothstep(.3, .62, crack), cliff);
  s.n = normalize(s.n + vec3(crack - .5, band - .5, (band2 - .5)*.6)*.9*cliff); }`;
const HEAVEN = `uniform float time, eve; ${NZ}
void heaven(inout vec3 c, vec3 d){ if (d.z < -.02) return; vec2 p = d.xy/(abs(d.z) + .2); float n = fb(p*vec2(.33, 1.5) + vec2(time*.005, 0.) + 3.), n2_ = fb(p*vec2(1.3, 4.) + vec2(time*.009, 4.)), dn = (n - .47)*2.4 + (n2_ - .47)*.8 + .5, cl = smoothstep(.56, .78, dn)*smoothstep(-.01, .07, d.z);
  float west = max(dot(normalize(d.xy), normalize(sunD.xy)), 0.), low = 1. - smoothstep(.0, .45, d.z), thin = 1. - smoothstep(.62, .95, dn);
  vec3 lt = mix(vec3(.85, .40, .36), vec3(1.9, .85, .32), west*west)*(.45 + .55*low), body = mix(vec3(.10, .085, .17), vec3(.30, .15, .2), low);
  c = mix(c, mix(body, lt, thin*(.35 + .65*low))*(1. - .3*eve), cl*.9);
  float st = ih(ivec2(floor(d.xy*380.))); c += vec3(.8, .85, 1.)*smoothstep(.9985, 1., st)*smoothstep(.25, .7, d.z)*(.15 + .5*eve)*(1. - cl); }`;
const GLASS = `uniform float lampG; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float h = O.z + .12; s.base = vec3(.9, .8, .6); s.alpha = .16 + .3*smoothstep(-.02, -.09, h) + .25*pow(1. - abs(dot(normalize(N), normalize(eye - P))), 2.); s.rough = .08; s.emis = vec3(1., .55, .2)*lampG*.16; }`;
const FLAME = `uniform float lampG; ${NZ}void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = U*2. - 1.; float w = 1. - U.y; q.x += (vn(vec2(time*7. + P.x*3., 3.)) - .5)*.5*w*w; float d = length(q*vec2(1.6 + w*1.6, 1.)), a = smoothstep(1., .35, d)*smoothstep(1., .88, U.y); s.base = vec3(0.); s.sun = 0.; s.ao = 0.; s.alpha = a; s.emis = mix(vec3(1., .32, .05), vec3(1.6, 1.25, .7), smoothstep(.3, .9, a))*a*lampG*3.2; }`;

/* ---------- old paper, made once: fibres and blotches every poster is rubbed with ---------- */
function makePaper() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 65536; i++) { const v = 118 + rnd() * 30 + rnd() * rnd() * 40 | 0; d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
  g.globalAlpha = .5; for (let i = 0; i < 60; i++) { const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r), v = rnd() < .5 ? 90 : 165; gr.addColorStop(0, `rgba(${v},${v},${v},.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); } } g.setTransform(1, 0, 0, 1, 0, 0); return c; }
// a cover that is all one darkness or one brightness would print as a square: where its tones lie, so they can be pulled apart before the print
function levels(im, src) { let v = LEV.get(src); if (v) return v; if (!lev) { lev = document.createElement('canvas'); lev.width = lev.height = 24; levG = lev.getContext('2d', { willReadFrequently: true }); }
  levG.drawImage(im, 0, 0, 24, 24); const d = levG.getImageData(0, 0, 24, 24).data, a = []; for (let i = 0; i < d.length; i += 4) a.push((d[i] * .3 + d[i + 1] * .55 + d[i + 2] * .15) / 255); a.sort((x, y) => x - y);
  const lo = a[23], hi = a[552], m = Math.min(4.5, .86 / Math.max(.02, hi - lo)), c = Math.max(.3, .86 + 2 * lo * m); v = { b: m / c, c, flat: hi - lo < .05 }; if (LEV.size > 800) LEV.clear(); LEV.set(src, v); return v; }

/* ---------- a poster is printed ---------- */
const FACES = [['Impact, Haettenschweiler, "Arial Narrow", sans-serif', '', .80], ['Rockwell, Cambria, Georgia, serif', 'bold ', .74], ['Georgia, "Times New Roman", serif', 'bold ', .72], ['"Arial Black", "Segoe UI Black", Impact, sans-serif', '', .74], ['Playbill, Impact, sans-serif', '', .80]];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = n => n <= 12 ? NUM[n] : String(n), times = n => n === 1 ? 'once' : n === 2 ? 'twice' : count(n) + ' times', hourSay = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} in the morning` : h < 18 ? `${h - 12} in the afternoon` : h < 22 ? `${h - 12} in the evening` : `${h - 12} at night`;
// the small print: real lines from what is known about the song
function smallPrint(t, f, h) { const now = Date.now() / 1000, days = f.last ? (now - f.last) / 86400 : -1, o = [], shot = holes.get(t.key);
  if (shot) return shot.length > 1 ? `Shot ${times(shot.length)} tonight. Still singing.` : 'Shot at tonight. Still singing.';
  if (f.skips >= 2) o.push(`Skipped ${times(f.skips)} and still at large.`);
  if (f.last && days < 7 && f.hour >= 0) o.push(`Last seen ${days < 1 && new Date().getDay() === f.day ? 'today' : DAYS[f.day]}, ${hourSay(f.hour)}.`);
  if (f.last && days >= 7 && days < 60) o.push(`Not seen for ${count(Math.round(days / 7))} week${Math.round(days / 7) === 1 ? '' : 's'}.`);
  if (f.last && days >= 60 && days < 365) o.push(`Left town ${count(Math.round(days / 30))} months ago.`);
  if (f.last && days >= 365) o.push(days >= 730 ? `Not seen in ${count(Math.floor(days / 365))} years. Believed to be hiding.` : 'Not seen in over a year.');
  if (f.plays >= 25) o.push(`Heard ${f.plays} times. Never caught.`);
  if (f.hour >= 0 && f.hour < 5 && f.plays > 2) o.push('Known to ride after midnight.');
  if (!f.plays && !f.skips) { o.push('New in town. Nobody has heard a thing.'); if (t.added && now - t.added < 14 * 86400) o.push('Rode in this week.'); }
  if (t.dur >= 420) o.push(`Takes ${Math.round(t.dur / 60)} minutes to say its piece.`); if (t.dur > 0 && t.dur < 100) o.push('Gone in under two minutes.');
  if (t.album && t.album !== t.title && h < .5) o.push(`Rides with the ${t.album} outfit.`);
  if (t.year && h > .6) o.push(`At it since ${t.year}.`);
  if (!o.length) o.push(['Approach with the volume up.', 'Answers to no other name.', 'Do not hum along. It only encourages them.', 'Considered loud.'][h * 4 | 0]);
  return o[Math.floor(hash(t.key, 21) * o.length)]; }
const HEADS = ['WANTED', 'WANTED', 'WANTED', 'REWARD', 'AT LARGE', 'NOTICE'], SUBS = ['BY ORDER OF THE SHERIFF', 'FOR DISTURBING THE PEACE', 'FOR MAKING A RACKET', 'FOR STEALING THE SHOW', 'FOR LOITERING IN THE QUEUE', 'FOR ROBBING YOU OF SLEEP'];
function fitLine(g, text, face, x, y, w, h, o = {}) {   // one line as wide as the measure, like wood type locked in a frame: squeezed or stretched a little, smaller only when it must be
  let size = h / face[2]; g.font = `${face[1]}${size}px ${face[0]}`; let tw = g.measureText(text).width || 1, sx = w / tw; const lo = o.lo || .62, hi = o.hi || 1.18; if (sx < lo) { size *= sx / lo; sx = lo; } else if (sx > hi) sx = hi;
  g.font = `${face[1]}${size}px ${face[0]}`; tw = g.measureText(text).width; g.save(); g.translate(x + w / 2, y); g.rotate(o.rot || 0); g.scale(sx, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, 0, 0); g.restore(); return size * face[2]; }
function paint(g, t, k, cw, ch, quick) {
  const key = t.key, f = R.info(t), u = cw / 100, H = n => hash(key, n), now = Date.now() / 1000, small = !!L.S && L.S[k] < .9;
  const days = f.last ? (now - f.last) / 86400 : -1, fresh = !f.plays && t.added && now - t.added < 45 * 86400, bleached = days > 365 || (!f.last && t.added && now - t.added > 2 * 365 * 86400);
  const tone = fresh ? .97 : bleached ? .78 + H(30) * .14 : .1 + H(30) * .55, aTone = .55 + .3 * tone, pc = [mix(143, 230, tone), mix(112, 217, tone), mix(71, 189, tone)], inkA = bleached ? .5 : fresh ? .93 : .8 + H(31) * .12, ink = bleached ? `rgba(74,52,38,${inkA})` : `rgba(30,23,19,${inkA})`;
  // the sheet: its edge is never straight, a corner may be gone
  const e = u * .9, pts = []; const edge = (x0, y0, x1, y1, n, s) => { for (let i = 0; i < n; i++) { const q = i / n, w = Math.sin(q * 13 + s * 40) * .35 + (hash(key, 100 + s * 20 + i) - .5); pts.push([x0 + (x1 - x0) * q + (y1 - y0 ? w * e : 0), y0 + (y1 - y0) * q + (x1 - x0 ? w * e : 0)]); } };
  const m = u * 1.2; edge(m, m, cw - m, m, 9, 1); edge(cw - m, m, cw - m, ch - m, 13, 2); edge(cw - m, ch - m, m, ch - m, 9, 3); edge(m, ch - m, m, m, 13, 4);
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.save(); g.clip();
  g.fillStyle = `rgb(${pc[0] | 0},${pc[1] | 0},${pc[2] | 0})`; g.fillRect(0, 0, cw, ch);
  if (!quick) { g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .9; g.save(); g.translate(H(32) * 256, H(33) * 256); g.scale(cw / 190, cw / 190); g.fillStyle = g.createPattern(paper, 'repeat'); g.fillRect(-256, -256, 1024, 1024); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // the years: darker toward the edges, a fold, rain, a ring where a cup stood
  const vg = g.createRadialGradient(cw / 2, ch / 2, cw * .3, cw / 2, ch / 2, ch * .68); vg.addColorStop(0, 'rgba(90,55,20,0)'); vg.addColorStop(1, `rgba(90,55,20,${fresh ? .08 : .34})`); g.fillStyle = vg; g.fillRect(0, 0, cw, ch);
  if (H(34) < .55 && !fresh) { const y = ch * (.3 + H(35) * .4); const fg = g.createLinearGradient(0, y - u * 1.2, 0, y + u * 1.2); fg.addColorStop(0, 'rgba(60,35,10,0)'); fg.addColorStop(.45, 'rgba(60,35,10,.22)'); fg.addColorStop(.55, 'rgba(255,240,210,.25)'); fg.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = fg; g.fillRect(0, y - u * 2, cw, u * 4); }
  if (H(36) < .3 && !fresh) { const x = cw * (.2 + H(37) * .6), y = ch * (.15 + H(38) * .7), r = u * (9 + H(39) * 5); g.strokeStyle = 'rgba(88,52,18,.32)'; g.lineWidth = u * 1.1; g.beginPath(); g.ellipse(x, y, r, r * .96, H(40) * 3, .3, 5.6 + H(41)); g.stroke(); g.strokeStyle = 'rgba(88,52,18,.12)'; g.lineWidth = u * 2.6; g.stroke(); }
  if (H(42) < .4 && !fresh) for (let i = 0; i < 3; i++) { const x = cw * H(43 + i), w = u * (3 + H(46 + i) * 7), rg = g.createLinearGradient(x, 0, x + w, 0); rg.addColorStop(0, 'rgba(70,45,20,0)'); rg.addColorStop(.5, `rgba(70,45,20,${.1 + H(49 + i) * .14})`); rg.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = rg; g.fillRect(x, 0, w, ch * (.4 + H(52 + i) * .6)); } }
  // the print
  g.fillStyle = ink; g.strokeStyle = ink; const mx = 8 * u, mw = cw - 16 * u, crook = n => (H(n) - .5) * .028, face = n => FACES[Math.floor(H(n) * FACES.length)];
  const head = !f.plays && !f.skips ? (fresh ? 'NOTICE' : 'AT LARGE') : HEADS[Math.floor(H(60) * HEADS.length)], hf = H(61) < .5 ? FACES[0] : FACES[4];
  let y = 8.5 * u; if (H(62) < .6) { g.lineWidth = u * .5; g.strokeRect(4 * u, 4.2 * u, cw - 8 * u, ch - 8.4 * u); if (H(63) < .5) { g.lineWidth = u * .22; g.strokeRect(5.2 * u, 5.4 * u, cw - 10.4 * u, ch - 10.8 * u); } }
  y += fitLine(g, head, hf, mx, y + 19 * u, mw, 19 * u, { rot: crook(64), lo: .5, hi: 1.6 }) + 1.5 * u; y += 1.2 * u;
  if (!small) { g.font = `bold ${3.3 * u}px Georgia, serif`; g.textAlign = 'center'; const sub = SUBS[Math.floor(H(65) * SUBS.length)]; if (g.letterSpacing !== undefined) g.letterSpacing = `${.5 * u}px`; g.fillText(sub, cw / 2, y + 3 * u, mw); if (g.letterSpacing !== undefined) g.letterSpacing = '0px'; y += 5.2 * u; } else y += .8 * u;
  // the portrait: the cover in the poster's ink (the wall brings its colors back when you point at it)
  const title = String(t.title || 'No name').toLocaleUpperCase(), long = title.length > 46 ? title.length > 90 ? 2 : 1 : 0, ps = [52, 44, 34][long] * u, px = (cw - ps) / 2 + (H(66) - .5) * 1.6 * u, py = y, im = t.cover && !quick ? R.cover(t, k) : null, lv = im ? levels(im, t.cover) : null;
  g.save(); g.translate(px + ps / 2, py + ps / 2); g.rotate(crook(67) * .7); g.translate(-ps / 2, -ps / 2);
  if (im) { g.filter = `brightness(${lv.b.toFixed(3)}) contrast(${lv.c.toFixed(3)})`; g.drawImage(im, 0, 0, ps, ps); g.filter = 'none'; }
  if (!im || lv.flat) {   // nobody has a picture of this one: a shape with a hat
    if (!im) { g.fillStyle = `rgba(60,40,25,.13)`; g.fillRect(0, 0, ps, ps); } g.fillStyle = im ? 'rgba(8,6,5,.9)' : ink; const s = ps / 100, lean = (H(68) - .5) * 8; g.beginPath(); g.moveTo(8 * s, 100 * s); g.bezierCurveTo(10 * s, 74 * s, 30 * s, 68 * s, 42 * s, 64 * s); g.lineTo(42 * s, 56 * s); g.bezierCurveTo(30 * s, 50 * s, 30 * s, 34 * s, (34 + lean * .2) * s, 30 * s); g.lineTo(66 * s, 30 * s); g.bezierCurveTo(70 * s, 36 * s, 70 * s, 50 * s, 58 * s, 56 * s); g.lineTo(58 * s, 64 * s); g.bezierCurveTo(70 * s, 68 * s, 90 * s, 74 * s, 92 * s, 100 * s); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(50 * s, 31 * s, (36 + H(69) * 8) * s, 5.5 * s, lean * .01, 0, 7); g.fill(); g.beginPath(); g.moveTo(31 * s, 30 * s); g.bezierCurveTo(32 * s, 6 * s, 44 * s, 10 * s, 50 * s, 13 * s); g.bezierCurveTo(56 * s, 10 * s, 68 * s, 6 * s, 69 * s, 30 * s); g.closePath(); g.fill(); g.fillStyle = im ? 'rgba(235,225,200,.9)' : `rgb(${pc[0] | 0},${pc[1] | 0},${pc[2] | 0})`; g.fillRect(32 * s, 24.5 * s, 36 * s, 2.2 * s); }
  if (im) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${1 - aTone})`; g.fillRect(0, 0, ps, ps); g.globalCompositeOperation = 'source-over'; } g.fillStyle = ink;
  g.lineWidth = u * .7; g.strokeRect(-u * .35, -u * .35, ps + u * .7, ps + u * .7); g.restore(); y = py + ps + 3 * u;
  // the name: every line set by itself to the width of the sheet, broken only where a word ends
  const bottom = ch - (small ? 6.5 : 8.5) * u, sp = small ? 0 : 3.2 * u, rewardH = (small ? 14 : 12.5) * u, gangH = [10.5, 9.5, 8.5][long] * u, nameH = bottom - sp - rewardH - gangH - y - 2 * u, tf = face(70), measure = s => { g.font = `${tf[1]}100px ${tf[0]}`; return g.measureText(s).width; };
  let best = null; for (let n = 1; n <= 7; n++) { const ls = Rooms.lines(title, n, measure); if (ls.length < n) break; const cap = ls.map(l => clamp(100 * mw / measure(l) * tf[2], 0, nameH * .6)); let tot = cap.reduce((a, b) => a + b * 1.16, 0), sc = Math.min(1, nameH / tot); const sm = Math.min(...cap) * sc; if (!best || sm > best.small * 1.12) best = { ls, cap: cap.map(c => c * sc), small: sm, tot: tot * sc }; }
  y += Math.max(0, (nameH - best.tot) / 2); best.ls.forEach((l, i) => { const hh = best.cap[i]; fitLine(g, l, tf, mx, y + hh, mw, hh, { rot: crook(71 + i), lo: .55, hi: 1.25 }); y += hh * 1.16; });
  // the gang
  y = bottom - sp - rewardH - gangH; g.font = `italic ${2.9 * u}px Georgia, serif`; g.textAlign = 'center'; const artist = String(t.artist || 'Unknown').toLocaleUpperCase(), lone = /^unknown/i.test(t.artist || 'unknown'); g.fillText(lone ? 'rides alone, name unknown' : H(80) < .5 ? 'of the' : 'rides with the', cw / 2, y + 2.6 * u); const gf = face(81), gl2 = Rooms.lines(lone ? 'NO KNOWN GANG' : artist + ' GANG', artist.length > 22 ? 2 : 1, s => { g.font = `${gf[1]}100px ${gf[0]}`; return g.measureText(s).width; }), gh = (gangH - 4 * u) / gl2.length; gl2.forEach((l, i) => fitLine(g, l, gf, mx + 4 * u, y + 3.6 * u + gh * (i + 1) * .98, mw - 8 * u, gh * .86, { rot: crook(82 + i), lo: .55, hi: 1.1 }));
  // a dollar for every play
  y = bottom - sp - rewardH; g.lineWidth = u * .35; g.beginPath(); g.moveTo(mx, y + u); g.lineTo(mx + mw, y + u + crook(84) * mw); g.stroke(); const rw = f.plays ? `$${f.plays.toLocaleString('en-US')} REWARD` : 'NO REWARD YET'; fitLine(g, rw, FACES[H(85) < .5 ? 0 : 3], mx, y + rewardH - 1.2 * u, mw, rewardH - 3.4 * u, { rot: crook(86), lo: .6, hi: 1.3 });
  if (!small) { g.font = `italic ${2.75 * u}px Georgia, serif`; g.textAlign = 'center'; g.fillText(smallPrint(t, f, H(87)), cw / 2, bottom - .2 * u, mw + 2 * u); }
  // the press was never even
  if (!quick) g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.save(); g.translate(H(88) * 256, H(89) * 256); g.scale(cw / 330, cw / 330); g.fillStyle = g.createPattern(paper, 'repeat'); if (!quick) g.fillRect(-256, -256, 1400, 1400); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // nails with their rust
  const one = L.one && L.one[k], hg = hang.get(key) || held.get(key), nails = one ? [[.5, .035]] : hg ? [hg.side > 0 ? [.9, .045] : [.1, .04]] : H(90) < .6 ? [[.1, .04], [.9, .045]] : [[.1, .04], [.9, .045], [.12, .96], [.88, .965]]; for (const [nx, ny] of nails) { const x = nx * cw + (H(91) - .5) * u * 2, yy = ny * ch; const rg = g.createLinearGradient(0, yy, 0, yy + 9 * u); rg.addColorStop(0, 'rgba(110,50,15,.5)'); rg.addColorStop(1, 'rgba(110,50,15,0)'); g.fillStyle = rg; g.fillRect(x - u * .5, yy, u, 9 * u); g.fillStyle = '#1b1614'; g.beginPath(); g.arc(x, yy, u * 1.05, 0, 7); g.fill(); g.fillStyle = 'rgba(255,220,170,.55)'; g.beginPath(); g.arc(x - u * .3, yy - u * .3, u * .32, 0, 7); g.fill(); }
  g.restore();
  // a corner torn away, the holes of this evening's shots
  if (H(92) < .34 && !fresh) { const c = 2 + (H(93) * 2 | 0), s = u * (7 + H(94) * 13), cx = c % 2 ? cw : 0, cy = ch, dx = c % 2 ? -1 : 1, dy = -1; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * s * 1.2, cy); for (let i = 1; i < 7; i++) { const q = i / 7; g.lineTo(cx + dx * s * 1.2 * (1 - q) + (hash(key, 95 + i) - .5) * u * 2.2, cy + dy * s * q + (hash(key, 103 + i) - .5) * u * 2.2); } g.lineTo(cx, cy + dy * s); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; }
  if (hg && !one) { const cx = hg.side > 0 ? .1 * cw : .9 * cw, cy = .04 * ch; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = u * (1.5 + hash(key, 160 + i) * 2.2); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.5); } g.fill(); g.globalCompositeOperation = 'source-over'; }   // where the other nail was, the paper tore out
  const hs = holes.get(key); if (hs) for (const [hx, hy, hr] of hs) { const X = hx * cw, Y = hy * ch, r0 = hr * cw, hh = n => hash(key, n + hx * 977 | 0);
    g.strokeStyle = 'rgba(40,26,14,.55)'; g.lineWidth = u * .28; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + hh(170 + i) * .9, l = r0 * (1.5 + hh(180 + i) * 2.2), k2 = (hh(190 + i) - .5) * .5; g.beginPath(); g.moveTo(X + Math.cos(a) * r0 * .9, Y + Math.sin(a) * r0 * .9); g.quadraticCurveTo(X + Math.cos(a + k2) * l * .7, Y + Math.sin(a + k2) * l * .7, X + Math.cos(a + k2 * 1.6) * l, Y + Math.sin(a + k2 * 1.6) * l); g.stroke(); }   // the tears that run out from it
    g.fillStyle = 'rgba(244,232,205,.5)'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = r0 * (1.25 + hh(120 + i) * .5); g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.fill();                                                                                                                               // the rim: fibres standing up, paler than the sheet
    g.strokeStyle = 'rgba(30,18,10,.7)'; g.lineWidth = u * .3; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = r0 * (.92 + hh(140 + i) * .22); g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; }
}

/* ---------- shapes ---------- */
function grid(nx, nz, big = 1) { const a = [], n = [], uu = [], c = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const h = i / nx, v = j / nz; a.push((h - .5) * PW * big, 0, (.5 - v) * PH * big); n.push(0, -1, 0); uu.push(h, v); c.push(1, 1, 1, 1); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2); } return W.mesh({ a, n, u: uu, c, i: ix }); }
// flat pieces from their corners (counter-clockwise seen from where the face looks), boxes, and things turned on a lathe
const Shape = () => { const a = [], n = [], u = [], ix = [], cr = (p, q, r) => { const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...nn) || 1; return [nn[0] / l, nn[1] / l, nn[2] / l]; }; const S = { a, n, u, ix,
  quad(p, q, r, s) { const b = a.length / 3, nn = cr(p, q, s); a.push(...p, ...q, ...r, ...s); for (let i = 0; i < 4; i++) n.push(...nn); u.push(0, 1, 1, 1, 1, 0, 0, 0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
  tri(p, q, r) { const b = a.length / 3, nn = cr(p, q, r); a.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) n.push(...nn); u.push(0, 0, 1, 0, .5, 1); ix.push(b, b + 1, b + 2); return S; },
  box(x0, x1, y0, y1, z0, z1) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); return S; },
  // round the z axis: prof = [[radius, z], …] from the bottom up; smooth round, creased where the profile bends
  lathe(prof, seg = 16) { for (let k = 0; k < prof.length - 1; k++) { const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], dz = z1 - z0, dr = r1 - r0, l = Math.hypot(dz, dr) || 1, nr = dz / l, nz = -dr / l, b = a.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, c = Math.cos(t), s = Math.sin(t); a.push(c * r0, s * r0, z0, c * r1, s * r1, z1); n.push(c * nr, s * nr, nz, c * nr, s * nr, nz); u.push(i / seg, 0, i / seg, 1); } for (let i = 0; i < seg; i++) { const p = b + i * 2; ix.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); } } return S; },
  mesh() { return W.mesh({ a, n, u, i: ix }); } }; return S; };
// a mesa: a skirt of fallen rock, a wall of cliffs, a flat top
function mesa(seed, spire) { const m = 36, wob = (i, f, n) => { let s = 0; for (let k = 1; k <= 5; k++) s += Math.sin(i / m * 6.2832 * (k + (n | 0)) + hash('mw' + seed, k * 7 + n) * 6.28) / k; return 1 + s * f; };
  const prof = spire ? [[.6, 0, .1], [.34, .28, .16], [.2, .34, .22], [.16, .6, .25], [.15, .62, .2], [.12, .92, .25], [.09, 1, .2], [0, 1.01, 0]] : [[1, 0, .08], [.8, .2, .1], [.66, .34, .13], [.56, .40, .2], [.54, .62, .22], [.5, .65, .2], [.49, .9, .2], [.46, .97, .18], [.4, 1, .16], [0, 1.02, 0]];
  const a = [], n = [], ix = [], P = (l, i) => { const [r, z, w] = prof[l], t = i / m * 6.2832, rr = r * wob(i, w, l > 2 ? 3 : 0); return [Math.cos(t) * rr * (spire ? .7 : 1.25), Math.sin(t) * rr * .8, z]; };
  for (let l = 0; l < prof.length; l++) for (let i = 0; i <= m; i++) { const p = P(l, i % m), pu = P(Math.min(prof.length - 1, l + 1), i % m), pd = P(Math.max(0, l - 1), i % m), pr = P(l, (i + 1) % m), pl = P(l, (i + m - 1) % m), e1 = [pr[0] - pl[0], pr[1] - pl[1], pr[2] - pl[2]], e2 = [pu[0] - pd[0], pu[1] - pd[1], (pu[2] - pd[2]) * .35], nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], ln = Math.hypot(...nn) || 1; a.push(...p); n.push(nn[0] / ln, nn[1] / ln, nn[2] / ln); }
  for (let l = 0; l < prof.length - 1; l++) for (let i = 0; i < m; i++) { const p = l * (m + 1) + i; ix.push(p, p + 1, p + m + 2, p, p + m + 2, p + m + 1); } return W.mesh({ a, n, i: ix }); }

/* ---------- where everything hangs ---------- */
const bayAt = x => { let lo = 0, hi = L.nb - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L.bx[m] - .3 <= x) lo = m; else hi = m - 1; } return lo; };
const gapNear = (x0, x1) => { const o = []; for (let i = 0; i < L.gaps.length; i += 2) if (L.gaps[i + 1] > x0 && L.gaps[i] < x1) o.push(i); return o; };
const inGap = (x, pad = 0) => { for (let i = 0; i < L.gaps.length; i += 2) if (x > L.gaps[i] - pad && x < L.gaps[i + 1] + pad) return true; return false; };
function layOut(n) { const list = R.list, cap = L.Hl - .06, X = L.X = new Float32Array(n), Z = L.Z = new Float32Array(n), S = L.S = new Float32Array(n), ROT = L.ROT = new Float32Array(n), YO = L.YO = new Float32Array(n), one = L.one = new Uint8Array(n), bayOf = L.bayOf = new Int32Array(n), bx = L.bx = new Float32Array(n + 1), bf = L.bf = new Int32Array(n + 2), gaps = L.gaps = [-1.64, -.34];
  // the more reward, the bigger the sheet
  const plays = new Float32Array(n); for (let i = 0; i < n; i++) plays[i] = R.info(list[i]).plays; const sorted = Float32Array.from(plays).sort(), pc = q => sorted[Math.min(n - 1, Math.floor(q * n))] || 0, p30 = pc(.3), p80 = Math.max(3, pc(.8)), p96 = Math.max(12, pc(.96)), known = pc(.8) > 0;
  const sizeOf = (t, i) => { if (!known) { const h = hash(t.key, 56); return h < .22 ? 0 : h > .93 ? 2 : 1; } const p = plays[i]; return p >= p96 ? 3 : p >= p80 ? 2 : p <= p30 && hash(t.key, 56) < .8 ? 0 : 1; };
  const apart = Math.ceil((L.half * 2 * PX * 1.5 + 2) / .37); let x = 0, i = 0, b = 0, run = 0, nextGap = Math.max(9, apart) + (hash('gap', 0) * 7 | 0);
  while (i < n) {
    if (run >= nextGap && n - i > 5) { const w = .62 + hash('gapw', gaps.length) * .24; gaps.push(x + .16, x + .16 + w); x += w + .36; run = 0; nextGap = Math.max(9, apart) + (hash('gap', gaps.length) * 9 | 0); }
    const first = i, k0 = list[i].key; let h = 0, m = 0, w = 0;
    while (i < n && m < 4) { const t = list[i], s = SIZES[sizeOf(t, i)], hh = PH * s; if (m && h + hh + .035 * m > cap) break; S[i] = s; h += hh; w = Math.max(w, PW * s); m++; i++; if (hash(t.key, 50) < .14 && h > cap * .42) break; }
    const over = hash(k0, 51) < .2 && run > 0 ? .05 : 0; x -= over;
    const free = Math.max(0, cap - h), gz = Math.min(.11, free / (m + 1)) * (.45 + .55 * hash(k0, 52)); let top = L.zTop - .02 - (free - gz * (m - 1)) * hash(k0, 53);
    for (let j = first; j < i; j++) { const k = list[j].key, hh = PH * S[j], ww = PW * S[j]; one[j] = hash(k, 54) < .15 ? 1 : 0; X[j] = x + w / 2 + (hash(k, 1) - .5) * (w - ww + .03); Z[j] = top - hh / 2; top -= hh + gz; ROT[j] = (hash(k, 3) - .5) * (one[j] ? .22 : hash(k, 4) < .2 ? .12 : .05); YO[j] = -.003 - hash(k, 6) * .003 - (over && j === first ? .005 : 0); bayOf[j] = b; }
    bx[b] = x + w / 2; bf[b] = first; b++; run++; x += w + .04 + hash(k0, 55) * .06; }
  bf[b] = n; L.nb = b; L.total = Math.max(.6, x - .05); L.n = n; gaps.push(L.total + .3, L.total + 60); }

/* ---------- the room ---------- */
const P0 = { x: 0, z: 0, s: 1, rot: 0, y: 0 }, at4 = (sx, sy, sz, tx, ty, tz) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, tx, ty, tz, 1]);
// where the k-th sheet is right now: its place, pushed by the wind on its one nail, sliding in after a search
function place(k, now, out, windy) { const t = R.list[k]; let x = L.X[k], z = L.Z[k], rot = L.ROT[k]; const s = L.S[k];
  if (L.one[k]) { const hh = PH * s * .46, a = rot + windy * .07 * Math.sin(now * (1.7 + hash(t.key, 8)) + hash(t.key, 9) * 6), nz = z + hh; x += Math.sin(a) * hh; z = nz - Math.cos(a) * hh; rot = a; }
  const hg = hang.get(t.key); if (hg) { const r0 = L.ROT[k], nx = hg.side * .4 * PW * s, nz = .46 * PH * s, c0 = Math.cos(r0), s0 = Math.sin(r0), co = Math.cos(hg.a), si = Math.sin(hg.a); x = L.X[k] + c0 * nx - s0 * nz - (co * nx - si * nz); z = L.Z[k] + s0 * nx + c0 * nz - (si * nx + co * nz); rot = hg.a; }
  if (slide && slide.t0 >= 0) { const f = slide.from.get(t.key); if (f) { const q = clamp((now - slide.t0 - f.wait) / .55, 0, 1), e = 1 - Math.pow(1 - q, 3); x = mix(f.x, x, e); z = mix(f.z, z, e); rot = mix(f.rot, rot, e); } }
  out.x = x; out.z = z; out.s = s; out.rot = rot; out.y = L.YO[k]; return out; }
function env() { const c = document.createElement('canvas'), w = c.width = 256, h = c.height = 128, g = c.getContext('2d'), d = g.createImageData(w, h), sa = Math.atan2(sun.dir[0], sun.dir[1]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const az = (x / w - .5) * 6.2832, el = (.5 - y / h) * 3.1416, da = Math.cos(az - sa), up = Math.max(0, Math.sin(el)), wst = Math.pow(Math.max(0, da), 2), hor = Math.exp(-up * 5.5); let r, gg, b;
    if (el >= 0) { r = mix(.10, mix(.62, 1.55, wst), hor); gg = mix(.09, mix(.30, .66, wst), hor); b = mix(.24, mix(.42, .22, wst), hor); const glow = Math.pow(Math.max(0, da), 24) * Math.exp(-up * 9); r += glow * 3; gg += glow * 1.6; b += glow * .5; }
    else { const dn = Math.min(1, -Math.sin(el) * 3); r = mix(.5, .30, dn) * (.6 + .5 * wst); gg = mix(.3, .17, dn) * (.6 + .45 * wst); b = mix(.2, .1, dn) * (.7 + .2 * wst); }
    const o = (y * w + x) * 4, enc = v => Math.min(255, Math.pow(Math.min(1, v / 2), 1 / 2.2) * 255); d.data[o] = enc(r); d.data[o + 1] = enc(gg); d.data[o + 2] = enc(b); d.data[o + 3] = 255; } g.putImageData(d, 0, 0); return c; }
function dots() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), cell = (i, f) => { g.save(); g.translate((i % 4) * 64 + 32, (i >> 2) * 64 + 32); f(); g.restore(); };
  cell(0, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 26); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); });   // a mote
  cell(1, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-3, -27); g.lineTo(4, -10); g.lineTo(2, 26); g.lineTo(-4, 12); g.closePath(); g.fill(); });                                                                                              // a splinter
  cell(2, () => { let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const x = (rnd() - .5) * 34, y = (rnd() - .5) * 34, r = 6 + rnd() * 12, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } });   // dust
  cell(3, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-9, -3, 11, 7, -.5, 0, 7); g.ellipse(9, -3, 11, 7, .5, 0, 7); g.fill(); g.fillRect(-1.5, -9, 3, 18); });                                                                                 // a moth
  cell(4, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 14 + hash('scrap', i) * 12; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });                                                 // a scrap of paper
  return c; }
// a tin star that was hit spins on its nail and runs down; Reset turns it back
const spinAt = (sp, now, key) => { const q = Math.max(0, now - sp.t), a = sp.v / 2.2 * (1 - Math.exp(-2.2 * q)) + Math.exp(-q * 3) * Math.sin(q * 60) * .05; if (sp.back == null || now < sp.back) return a; const b = (now - sp.back) / .7; if (b >= 1) { spin.delete(key); return 0; } return a * (1 - b * b * (3 - 2 * b)); };
const lanternAt = i => i * 5.2 + 1.6 + hash('lant', i) * 2.2;
const propsAt = i => ({ x: i * 2.9 + .4 + hash('propx', i) * 1.6, kind: hash('prop', i) < .5 ? 0 : 1, r: .2 + hash('propr', i) * .08, h: .62 + hash('proph', i) * .3, on: hash('propon', i) < .62, seed: hash('props', i) });
const setSun = () => { sun.ky = Math.tan(sun.el) / Math.sin(GRAZE); sun.dir = [-Math.cos(GRAZE) * Math.cos(sun.el), -Math.sin(GRAZE) * Math.cos(sun.el), Math.sin(sun.el)]; };

return {
  carry: true, L, dbg2: () => ({ shots: shots.length, holes: [...holes].map(([k, v]) => v.length), hang: [...hang].map(([k, v]) => [v.side, +v.a.toFixed(2)]), away: away.size, lampOut: [...lampOut.keys()], spin: spin.size, fx: fx.length, mends: mends.length, lamps: lampsNow }), dbg: () => ({ vis, away: [...away.keys()], flyers, colour: [...colour], flat: [...flat], slide: !!slide }),
  async open() {
    paper = makePaper(); setSun();
    mesh.poster = grid(7, 10); mesh.shade = grid(9, 13, 1.4); mesh.wall = Shape().quad([-1, 0, 0], [1, 0, 0], [1, 0, 1], [-1, 0, 1]).mesh();
    mesh.sideL = Shape().quad([0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]).mesh(); mesh.sideR = Shape().quad([0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]).mesh(); mesh.ground = Shape().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]).mesh();
    mesh.box = Shape().box(-.5, .5, -.5, .5, 0, 1).mesh(); mesh.dec = Shape().quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]).mesh();
    { const S = Shape(), R1 = 1, R2 = .42; for (let i = 0; i < 5; i++) { const a0 = i / 5 * 6.2832, a1 = a0 + .6283, a2 = a0 - .6283, o = [Math.sin(a0) * R1, 0, Math.cos(a0) * R1], p = [Math.sin(a1) * R2, 0, Math.cos(a1) * R2], q = [Math.sin(a2) * R2, 0, Math.cos(a2) * R2], c = [0, -.3, 0]; S.tri(c, p, o); S.tri(c, o, q); } mesh.star = S.mesh(); }
    mesh.barrel = Shape().lathe([[.78, 0], [.9, .12], [1, .38], [1, .62], [.9, .88], [.78, 1], [.7, 1], [.7, .96], [0, .96]], 20).mesh();
    { const S = Shape(); S.lathe([[.0, -.3], [.052, -.3], [.06, -.285], [.062, -.24], [.045, -.225], [.03, -.215]], 12); S.lathe([[.03, -.03], [.05, -.018], [.058, 0], [.03, .03], [.022, .06], [.03, .07], [.0, .075]], 12);   // the tank and burner below, the hood and chimney above
      for (const x of [.058, -.058]) S.box(x - .003, x + .003, -.003, .003, -.24, .0); for (let i = 0; i < 10; i++) { const a0 = i / 10 * 3.1416, a1 = (i + 1) / 10 * 3.1416, r = .07, xa = Math.cos(a0) * r, xb = Math.cos(a1) * r, za = .0 + Math.sin(a0) * .13, zb = .0 + Math.sin(a1) * .13; S.box(Math.min(xa, xb) - .002, Math.max(xa, xb) + .002, -.002, .002, Math.min(za, zb) - .002, Math.max(za, zb) + .002); }
      S.box(-.002, .002, -.002, .002, .13, .17); mesh.lantern = S.mesh(); mesh.glass = Shape().lathe([[.03, -.215], [.05, -.17], [.056, -.12], [.046, -.06], [.03, -.03]], 14).mesh(); mesh.flame = Shape().quad([-.022, 0, -.2], [.022, 0, -.2], [.022, 0, -.11], [-.022, 0, -.11]).mesh(); }
    { const S = Shape(); S.quad([-.002, 0, 0], [0, 0, -.001], [0, -.115, -.0022], [-.014, -.115, 0]); S.quad([0, 0, -.001], [.002, 0, 0], [.014, -.115, 0], [0, -.115, -.0022]); S.quad([.002, 0, 0], [0, 0, .001], [0, -.115, .0022], [.014, -.115, 0]); S.quad([0, 0, .001], [-.002, 0, 0], [-.014, -.115, 0], [0, -.115, .0022]); mesh.blade = S.mesh();
      const H = Shape(); H.box(-.03, .03, -.125, -.115, -.006, .006); const from = H.a.length; H.lathe([[.0, 0], [.012, 0], [.0135, .03], [.0115, .07], [.0145, .1], [.0, .105]], 10); for (let i = from; i < H.a.length; i += 3) { const z = H.a[i + 2], y = H.a[i + 1]; H.a[i + 1] = -.125 - z; H.a[i + 2] = y * .8; const nz = H.n[i + 2], ny = H.n[i + 1]; H.n[i + 1] = -nz; H.n[i + 2] = ny; } mesh.grip = H.mesh(); }
    mesh.mesas = [mesa(1), mesa(2), mesa(3), mesa(4, true), mesa(5, true)];
    { let x = -.34 - 1.3; west = []; for (let i = 0; i < 7; i++) { const w = 5 + hash('wh', i) * 4, h = hash('whh', i) < .6 ? 5.4 + hash('whz', i) * 1.4 : 3.6 + .6 * hash('whz', i); west.push({ x0: x - w, x1: x, h, id: 1000 + i }); x -= w + 1 + hash('wg', i) * 1.2; } }
    { const S = Shape(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.box(x * 1.6 - .12, x * 1.6 + .12, y * 1.6 - .12, y * 1.6 + .12, 0, 6.2); S.box(-1.9, 1.9, -.1, .1, 2.6, 2.85); S.box(-.1, .1, -1.9, 1.9, 4.2, 4.45); S.lathe([[2.2, 6.2], [2.3, 6.4], [2.3, 9.4], [2.2, 9.5], [0, 10.6]], 14); mesh.tower = S.mesh();
      const M = Shape(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { M.quad([x * 1.3 - .07, y * 1.3, 0], [x * 1.3 + .07, y * 1.3, 0], [x * .25 + .05, y * .25, 9], [x * .25 - .05, y * .25, 9]); M.quad([x * 1.3, y * 1.3 - .07, 0], [x * 1.3, y * 1.3 + .07, 0], [x * .25, y * .25 + .05, 9], [x * .25, y * .25 - .05, 9]); } for (const z of [2.2, 4.4, 6.6]) { const w = 1.3 - z / 9 * 1.05; M.box(-w, w, -w - .04, -w + .04, z, z + .08); M.box(-w, w, w - .04, w + .04, z, z + .08); M.box(-w - .04, -w + .04, -w, w, z, z + .08); M.box(w - .04, w + .04, -w, w, z, z + .08); } mesh.mill = M.mesh();
      const F = Shape(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, c = Math.cos(a), s = Math.sin(a), c2 = Math.cos(a + .3), s2 = Math.sin(a + .3); F.quad([c * .35, 0, s * .35], [c2 * .35, .05, s2 * .35], [c2 * 1.7, .12, s2 * 1.7], [c * 1.7, 0, s * 1.7]); } mesh.fan = F.mesh();
      const C = Shape(); C.box(-3, 3, -2.2, 2.2, 0, 2.6); C.quad([-3.2, -2.5, 2.6], [3.2, -2.5, 2.6], [3.2, 0, 4.1], [-3.2, 0, 4.1]); C.quad([3.2, 2.5, 2.6], [-3.2, 2.5, 2.6], [-3.2, 0, 4.1], [3.2, 0, 4.1]); C.tri([-3, -2.2, 2.6], [-3, 0, 4.0], [-3, 2.2, 2.6]); C.tri([3, 2.2, 2.6], [3, 0, 4.0], [3, -2.2, 2.6]); C.box(1.6, 2.1, .4, .9, 3.2, 5); mesh.shack = C.mesh();
      mesh.pole1 = Shape().lathe([[.8, 0], [.98, .004], [1.03, .2], [.95, .5], [1.02, .8], [.97, .996], [.8, 1], [0, 1.0005]], 14).mesh(); mesh.fpost = Shape().box(-.07, .07, -.07, .07, 0, 1.25).mesh(); mesh.pole = Shape().box(-.11, .11, -.11, .11, 0, 7.5).box(-1.1, 1.1, -.07, .07, 6.7, 6.85).mesh();
      const sag = th => { const S2 = Shape(); for (let i = 0; i < 8; i++) { const a = i / 8, b2 = (i + 1) / 8, za = -4 * a * (1 - a), zb = -4 * b2 * (1 - b2); S2.quad([a, 0, za - th], [b2, 0, zb - th], [b2, 0, zb + th], [a, 0, za + th]); } return S2.mesh(); }; mesh.wire = sag(.08); mesh.wire2 = sag(.012); }
    const SU = mat.SU = { sunK: [sun.kx, sun.ky, 2.1, 0], lantA: [0, 0, 0, 0], lantB: [0, 0, 0, 0], rider: [0, 0, 1, 0], knife: [0, 0, 0, 0], propA: [0, 0, 0, 0], propB: [0, 0, 0, 0], propK: [0, 0] };
    const boards = W.tex('rooms/west-boards.webp', { noFlip: true, aniso: 8 }), boardsN = W.tex('rooms/west-boards-n.webp', { noFlip: true, raw: true, aniso: 8 }); for (let i = 0; i < 150 && !(boards.ready && boardsN.ready); i++) await new Promise(r => setTimeout(r, 10));
    mat.wall = { code: WALL, map: boards, normal: boardsN, rough: .9, name: 'wall', u: { ...SU, wood: 1 } }; mat.side = { code: WALL, map: boards, normal: boardsN, rough: .9, two: true, name: 'side', u: mat.wall.u };
    mat.shade = { code: SHADE, vcode: SHADE_V, decal: true, noShadow: true, rough: 1, name: 'shade', u: { gust: [0, 0, 1, 0], sunK: SU.sunK } };
    mat.hole = { code: HOLE, decal: true, noShadow: true, rough: .95, name: 'hole', u: { ...SU } };
    mat.star = { code: STAR, metal: 1, rough: .3, two: true, name: 'star' }; mat.dark = { code: DARKWOOD, map: boards, normal: boardsN, rough: .9, two: true, name: 'roof', u: { sunK: SU.sunK, sunny: 0, pole: [0, 0, 0] } }; mat.far = { code: DARKWOOD, map: boards, normal: boardsN, rough: .9, two: true, name: 'far', u: { sunK: SU.sunK, sunny: 1, pole: [0, 0, 0] } };
    mat.pole = { ...mat.far, name: 'pole', u: { sunK: SU.sunK, sunny: 1, pole: [.04, 1, 0] } };
    mat.barrel = { code: BARREL, rough: .85, two: true, name: 'prop', u: { ...SU, prop: [0, 0, 1, 1] } }; mat.ground = { code: GROUND, map: boards, normal: boardsN, rough: .95, name: 'ground', u: { sunK: SU.sunK, alley: [0, 0, 0] } }; mat.rock = { code: ROCK, rough: .95, two: true, name: 'rock' };
    mat.iron = { color: [.05, .045, .045], rough: .55, metal: .7, two: true, name: 'iron' }; mat.glass = { code: GLASS, blend: true, two: true, rough: .1, name: 'glass', u: { lampG: 1 } }; mat.flame = { code: FLAME, blend: true, glow: true, two: true, noFog: true, name: 'flame', u: { lampG: 1 } };
    mat.steel = { color: [.8, .8, .82], rough: .3, metal: .85, two: true, name: 'steel' }; mat.grip = { color: [.16, .09, .05], rough: .6, two: true, name: 'grip' }; mat.wire = { color: [.03, .03, .035], rough: .8, two: true, name: 'wire' };
    W.env = W.tex(env(), { env: true }); W.envGain = 0; W.envTint = [2, 2, 2]; W.sun.disc = 0; W.amb = [0, 0, 0]; W.shadow.on = false; W.heaven = HEAVEN; W.heavenU = { eve: 0 };
    W.sheet = { tex: W.tex(dots(), { noFlip: true }), cells: 4 }; W.fog = { color: [.95, .55, .42], density: .00042, near: 40, z: 0, fall: .0016 };
    Object.assign(W.post, { bloom: .05, from: 1.2, exposure: .92, vig: .16, grain: .028, sat: 1.05, con: 1.04, blur: 0 });
    motes = Array.from({ length: 70 }, (_, i) => ({ x: hash('mx', i) * 8, y: -.15 - hash('my', i) * 1.9, z: .5 + hash('mz', i) * 1.7, p: hash('mp', i) * 6.28, s: .0025 + hash('ms', i) * .004 }));
    moths = Array.from({ length: 5 }, (_, i) => ({ p: hash('mo', i) * 6.28, r: .08 + hash('mr', i) * .12, w: 2 + hash('mw', i) * 3, l: i % 2 }));
  },
  size() {   // how big a sheet is on the glass, how far back you stand
    const z = R.zone; let ppm = clamp(z.h / 1.27, 330, 620), Hl = z.h / ppm; if (Hl > 1.95) { Hl = 1.95; ppm = z.h / Hl; } if (Hl < .98) { Hl = .98; ppm = z.h / Hl; }
    L.ppm = ppm; L.Hl = Hl; L.zMid = 1.5; L.zTop = L.zMid + Hl / 2; L.zBot = L.zMid - Hl / 2; L.zRoof = L.zTop + .2; L.D = R.h / ppm / 2 / Math.tan(FOV / 2);
    L.eyeZ = L.zMid + ((z.y + z.h / 2) - R.h / 2) / ppm; L.half = R.w / ppm / 2 / PX;
    const ph = PH * 1.34 * ppm * R.dpr, cw = ph > 620 ? 384 : ph > 430 ? 320 : ph > 330 ? 256 : 208; if (!R.cards || R.cards.cw !== cw) pageMats = []; R.sheets(cw, cw * 1.5, 7, { mips: true }); this.lay(R.n, {}); },
  lay(n, o) {
    const snap = o && o.search && vis.length && L.n ? { cx: lastCx, list: vis.slice() } : null; layOut(n); slide = null; away.clear();
    if (snap && !R.ctx.calm()) slide = { t0: -1, snap, from: new Map() }; },
  ends() { const a = L.half - 3.2, b = L.total / PX - L.half + 1.3, m = L.total / PX / 2; return a >= b ? [m, m] : [a, b]; },
  see(k) { return L.X[k] / PX; }, mid() { return L.nb ? L.bf[bayAt(R.pos * PX)] : 0; }, page() { return Math.max(2, Math.round(L.n / Math.max(1, L.total) * L.half * 2 * PX * .85)); }, wheel() { return 1.7; }, perPx() { return 1 / (PX * L.ppm); },
  step(k, key) { if (key === 'ArrowDown') return k + 1; if (key === 'ArrowUp') return k - 1; const b = L.bayOf[k], slot = k - L.bf[b], nb = clamp(b + (key === 'ArrowRight' ? 1 : -1), 0, L.nb - 1); if (nb === b) return k; return Math.min(L.bf[nb] + slot, L.bf[nb + 1] - 1); },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry || !L.nb) return null; const [o, d] = ry; if (d[1] <= 1e-4) return null; const s = -o[1] / d[1], wx = o[0] + d[0] * s, wz = o[2] + d[2] * s, b0 = bayAt(wx); let hit = null;
    for (let b = Math.max(0, b0 - 2); b <= Math.min(L.nb - 1, b0 + 2); b++) for (let k = L.bf[b]; k < L.bf[b + 1]; k++) { const p = place(k, R.t, P0, 0), co = Math.cos(p.rot), si = Math.sin(p.rot), dx0 = wx - p.x, dz0 = wz - p.z, dx = dx0 * co + dz0 * si, dz = -dx0 * si + dz0 * co, w = PW * p.s, h = PH * p.s;
      if (Math.abs(dx) < w / 2 + .012 && Math.abs(dz) < h / 2 + .012 && (!hit || p.y < hit.y)) hit = { k, y: p.y, part: Math.hypot(dx - w * .465, dz - h * .468) < .043 * p.s + .012 ? 'like' : '' }; } return hit; },
  frame(f) {
    const now = R.t, cx = f.pos * PX, calm = f.calm, a = f.a, eve = clamp(now / 1500, 0, 1), SU = mat.SU; lastCx = cx;
    // the sun sinks over an evening: lower, redder, and the lanterns take over
    sun.el = mix(.036, .014, eve); setSun(); W.sun.dir = sun.dir; const sI = mix(1, .62, eve); W.sun.color = [3.5 * sI, mix(2.05, 1.55, eve) * sI, mix(.92, .5, eve) * sI]; W.heavenU.eve = eve; const lampG = mix(.75, 1.5, eve);
    // the light from all round: violet-blue from the evening sky above and behind you, warm from the sunlit dust of the street
    const k = mix(1, .8, eve); W.sh = new Float32Array([.20 * k, .17 * k, .24 * k, -.10 * k, -.055 * k, -.01, .03 * k, .05 * k, .11 * k, -.07 * k, -.03 * k, .01, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const zLine = L.zRoof - .012 - EAVE * sun.ky, zLow = L.zBot - .07; SU.sunK = [sun.kx, sun.ky, zLine, eve]; mat.shade.u.sunK = mat.dark.u.sunK = mat.far.u.sunK = mat.pole.u.sunK = mat.ground.u.sunK = SU.sunK;
    // you: a little to the right of what you look at, turned toward the sun's end of the street; you lean into your walk and never stand quite still
    // The way in: you come up the street with the sun in your eyes, then turn to the wall. At the wall's first sheets you still glance that way.
    const [lo] = this.ends(); if (calm) intro = 9; else { if (intro < 9 && (Math.abs(f.vel) > .4 || f.hover >= 0 || f.sel >= 0 || R.carry)) intro = Math.max(intro, 2.2); intro += f.dt; } const ti = intro > 4 ? 0 : 1 - ss(1.1, 3.6, intro), ts = calm ? 0 : .1 * (1 - ss(lo, lo + 2.5, f.pos)); turn = Math.max(ti, ts);
    const lean = calm ? 0 : clamp(f.vel * .012, -.1, .1), br = calm ? 0 : 1, sx = Math.tan(YAW) * L.D, eye = [cx + sx * .9 - lean * .5 + Math.sin(now * .31) * .012 * br, -L.D - turn * .7, L.eyeZ + Math.sin(now * .47 + 1) * .006 * br], phi = Math.atan2(-sx + lean * 1.7, L.D) - turn * 1.42, at = [eye[0] + Math.sin(phi) * L.D, eye[1] + Math.cos(phi) * L.D, L.eyeZ + turn * .12];
    if (recoil > .01) { at[2] += recoil * .05; eye[1] -= recoil * .012; recoil *= Math.exp(-f.dt * 16); } else recoil = 0;   // the gun kicks
    const hw = L.half * PX, vx0 = cx - hw * 1.45 - .8, vx1 = cx + hw * 1.3 + .8;
    // a rider passes in the street behind you: only the long shadow is seen
    if (!calm) { riderT -= f.dt; if (riderT < 0 && riderX < -90) { riderDir = hash('rd', now | 0) < .5 ? 1 : -1; riderX = riderDir > 0 ? vx0 - 3 : vx1 + 3; riderT = 30 + hash('rt', now | 0) * 50; } if (riderX > -90) { riderX += riderDir * 2.6 * f.dt; if (riderX < vx0 - 4 || riderX > vx1 + 4) riderX = -99; } } else riderX = -99;
    SU.rider = riderX > -90 ? [riderX, 1, L.zMid - .12 + Math.abs(Math.sin(now * 5.2)) * .035, zLow] : [0, 0, 1, zLow];
    // lanterns: the two nearest hang in the picture, swing in the wind and with the bass, and light what is round them
    W.lights = []; const zp = L.zRoof + .05, li0 = Math.round((cx - 2.7) / 5.2), ls = []; for (let i = li0 - 1; i <= li0 + 1; i++) { const x = lanternAt(i); if (x > vx0 - 1.5 && x < vx1 + 1.5 && !inGap(x, .3) && x > -.2 && x < L.total + .2) ls.push([i, x]); }
    ls.sort((p, q) => Math.abs(p[1] - cx) - Math.abs(q[1] - cx)); SU.lantA = [0, 0, 0, 0]; SU.lantB = [0, 0, 0, 0];
    lampsNow = []; ls.slice(0, 2).forEach(([i, x], j) => { const out = lampOut.get(i); let dead = 0, jolt = 0; if (out) { const q = now - out.t; jolt = calm ? 0 : Math.exp(-q * .55) * Math.sin(q * 5.4) * .5 * out.dir; dead = out.relit != null ? 1 - clamp((now - out.relit) / .8, 0, 1) : 1; if (dead <= 0) lampOut.delete(i); } const sw = jolt + (calm ? 0 : Math.sin(now * 2.05 + i * 2.3) * (.05 + .04 * Math.sin(now * .23 + i)) + a.bass * .06 * Math.sin(now * 4.1 + i)), co = Math.cos(sw) * .8, si = Math.sin(sw) * .8, T = new Float32Array([co, 0, si, 0, 0, .8, 0, 0, -si, 0, co, 0, x + .17 * si, -.36, zp - .17 * co, 1]);
      const fl = (calm ? 1 : .86 + .14 * Math.sin(now * 11.3 + i * 5) * Math.sin(now * 7.1 + i) + a.kick * .25) * (1 - dead) * (1 + 3 * dead * (1 - dead)), u = { lampG: lampG * fl }, at_ = d => [x + (.17 + d) * si, -.36, zp - (.17 + d) * co];
      W.add(mesh.lantern, mat.iron, T); if (fl > .02) W.add(mesh.flame, mat.flame, T, { u }); if (!out) W.add(mesh.glass, mat.glass, T, { u }); lampsNow.push({ i, c: at_(.11) });
      const lp = at_(.16), bp = at_(.13); if (fl > .02) W.lights.push({ p: [lp[0], lp[1] - .03, lp[2]], c: [2.3 * lampG * fl, 1.15 * lampG * fl, .36 * lampG * fl], r: 3.4 }); const v = [bp[0], .36, bp[2], 1]; if (j) SU.lantB = v; else SU.lantA = v; });
    // the houses in sight: each its own boards and paint, the porch roof over them, the ground, the alleys between
    const down = turn > .01 || vx0 < -1.4, gs = gapNear(vx0 - 1, vx1 + 1), far = gs.length > 0 || down, len = EAVE + .1; W.sun.disc = down ? 1 : 0;
    if (down) { for (const h of west) { const u = { bld: [hash('house', h.id), hash('batten', h.id) < .5 ? 1 : 0, .15 + hash('bw', h.id) * .1, hash('paint', h.id) < .3 ? 0 : 1 + Math.floor(hash('paint2', h.id) * 4)], ends: [h.x0, h.x1, 0, h.h], side: 0 }; W.add(mesh.wall, mat.wall, at4((h.x1 - h.x0) / 2, 1, h.h, (h.x0 + h.x1) / 2, 0, 0), { u }); const us = { ...u, side: 1 }; W.add(mesh.sideL, mat.side, at4(1, DEEP + 2, h.h, h.x0, 0, 0), { u: us }); W.add(mesh.sideR, mat.side, at4(1, DEEP + 2, h.h, h.x1, 0, 0), { u: us });
        W.add(mesh.box, mat.dark, at4(h.x1 - h.x0, .07, .13, (h.x0 + h.x1) / 2, -.035, L.zRoof)); W.add(mesh.box, mat.dark, new Float32Array([h.x1 - h.x0, 0, 0, 0, 0, len + .1, .09 * (len + .1), 0, 0, 0, .05, 0, (h.x0 + h.x1) / 2, -(len + .1) / 2, L.zRoof + .2 - .045 * (len + .1), 1])); }
      for (const m of [[-2200, -1150, 400, 330, 0], [-2500, -180, 380, 290, 1], [-5200, -1390, 700, 150, 2], [-1800, -1330, 120, 250, 3], [-2050, -205, 100, 310, 4], [-3600, 300, 600, 380, 1], [-1450, 330, 260, 200, 2], [-2900, -2100, 520, 340, 2]]) W.add(mesh.mesas[m[4]], mat.rock, new Float32Array([m[4] > 2 ? m[2] * .6 : m[2], 0, 0, 0, 0, m[2] * .7, 0, 0, 0, 0, m[3], 0, m[0], m[1], -2, 1]), { tint: [.8, .8, .8] }); }
    { const r0 = Math.max(down ? -62 : vx0 - 1, -62), r1 = vx1 + 1; // how high it may be: below the lowest line you see at its place, also at both ends of the picture and when you stand a step back at the start of the list (it used to show as a row of dark blocks at the bottom left)
      const yR = -EAVE - .08, ty = Math.tan(FOV / 2), tx = ty * R.w / R.h, ph = Math.atan2(-sx, L.D) - .15, low = s => { const dx = Math.sin(ph) + Math.cos(ph) * s * tx, dy = Math.cos(ph) - Math.sin(ph) * s * tx; return dy > .05 ? L.eyeZ - ty * (yR + L.D + .1) / dy : 9; }, rh = clamp(Math.min(low(-1), low(1), L.eyeZ - ty * (yR + L.D + .1)) - .09, .5, .92);
      const lie = (x, z, len, r, seed, tilt) => W.add(mesh.pole1, mat.pole, new Float32Array([0, r, 0, 0, 0, 0, r, 0, len, 0, tilt, 0, x, yR, z, 1]), { u: { pole: [r, len, seed] } });
      if (down) for (let x = Math.floor(r0 / 5.5) * 5.5; x < r1; x += 5.5) { const i = Math.round(x * 2), w = 4.3 + hash('rail', i) * .5, h = n => hash('rl' + n, i); lie(x - .14, rh - .05 + h(1) * .02, w + .3, .043, h(2), (h(3) - .5) * .05); lie(x - .1, rh * .5 + h(4) * .03, w + .2, .036, h(5), (h(6) - .5) * .06);
        for (let k = 0; k < 3; k++) { const a = (h(7 + k) - .5) * .05; W.add(mesh.pole1, mat.pole, new Float32Array([.062, 0, 0, 0, 0, .062, 0, 0, a, 0, rh + .03 + h(9 + k) * .03, 0, x + w * k / 2, yR + .02, 0, 1]), { u: { pole: [.062, rh, h(11 + k)] } }); } } }
    for (let gi = 0; gi < L.gaps.length - 2; gi += 2) { const x0 = L.gaps[gi + 1], x1 = L.gaps[gi + 2]; if (x1 < vx0 - 1) continue; if (x0 > vx1 + 1) break; const id = gi / 2, seed = hash('house', id), pk = hash('paint', id), u = { bld: [seed, hash('batten', id) < .45 ? 1 : 0, .15 + hash('bw', id) * .1, pk < .5 ? 0 : 1 + Math.floor((pk - .5) / .5 * 4)], ends: [x0, x1, 0, 3.6], side: 0 };
      W.add(mesh.wall, mat.wall, at4((x1 - x0) / 2, 1, 3.6, (x0 + x1) / 2, 0, 0), { u });
      const us = { ...u, side: 1 }; W.add(mesh.sideL, mat.side, at4(1, DEEP, 3.6, x0, 0, 0), { u: us }); W.add(mesh.sideR, mat.side, at4(1, DEEP, 3.6, x1, 0, 0), { u: us });
      // the porch: a beam along the wall, rafters toward you, the boards of the roof on them
      const r0 = Math.max(x0, vx0 - 1), r1 = Math.min(x1, vx1 + 1); W.add(mesh.box, mat.dark, at4(r1 - r0, .07, .13, (r0 + r1) / 2, -.035, L.zRoof));
      for (let x = Math.ceil((r0 - x0) / .62) * .62 + x0 + .12; x < r1 - .05; x += .62) W.add(mesh.box, mat.dark, new Float32Array([.055, 0, 0, 0, 0, len, .09 * len, 0, 0, 0, .1, 0, x + (hash('raft', Math.round(x * 10)) - .5) * .06, -len / 2, L.zRoof + .1 - .045 * len, 1]));
      W.add(mesh.box, mat.dark, new Float32Array([r1 - r0, 0, 0, 0, 0, len + .1, .09 * (len + .1), 0, 0, 0, .025, 0, (r0 + r1) / 2, -(len + .1) / 2, L.zRoof + .2 - .045 * (len + .1), 1])); }
    mat.ground.u.alley = far ? [L.gaps[gs[0]], L.gaps[gs[0] + 1], 0] : [1e6, 1e6, 0];
    W.add(mesh.ground, mat.ground, at4(far ? 3500 : 12, far ? 3500 : 4, 1, cx, 0, 0));
    if (far) {   // out there: a fence, poles, a shack, the windmill, the water tower, and the red rocks in the last sun
      const tile = 140, t0 = Math.floor((cx - 500) / tile);
      for (let i = t0; i <= t0 + 7; i++) { const bx = i * tile, h = n => hash('far' + n, i); if (h(1) < .6) W.add(mesh.tower, mat.far, at4(1, 1, 1, bx + h(2) * tile, 38 + h(3) * 40, 0));
        if (h(4) < .7) { const mx = bx + h(5) * tile, my = 30 + h(6) * 50; W.add(mesh.mill, mat.far, at4(1, 1, 1, mx, my, 0)); const sp = calm ? 0 : now * (1.2 + h(7)), c = Math.cos(sp), s = Math.sin(sp); W.add(mesh.fan, mat.far, new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, mx, my - .5, 9.2, 1])); }
        W.add(mesh.shack, mat.far, at4(1, 1, 1, bx + h(8) * tile, 55 + h(9) * 60, 0)); }
      for (let x = Math.floor((cx - 60) / 3.2) * 3.2; x < cx + 60; x += 3.2) { const y = 12.5 + Math.sin(x * .05) * 1.5; W.add(mesh.fpost, mat.dark, at4(1, 1, 1 + (hash('fp', Math.round(x * 10)) - .5) * .2, x, y, 0)); for (const z of [.6, 1.05]) W.add(mesh.wire, mat.wire, new Float32Array([3.2, 12.5 + Math.sin((x + 3.2) * .05) * 1.5 - y, 0, 0, 0, 1, 0, 0, 0, 0, .05, 0, x, y, z, 1])); }
      for (let x = Math.floor((cx - 400) / 46) * 46; x < cx + 400; x += 46) { W.add(mesh.pole, mat.far, at4(1, 1, 1, x, 62, 0)); for (const o of [-1, 1]) W.add(mesh.wire2, mat.wire, at4(46, 1, 1.1, x, 62, 6.9 + o * .0), {}); }
      const mt = 420, m0 = Math.floor((cx - 2900) / mt); for (let i = m0; i <= m0 + 14; i++) { const h = n => hash('mesa' + n, i), sc = 170 + h(1) * 260, spire = h(2) < .3, me = mesh.mesas[spire ? 3 + (h(3) * 2 | 0) : h(3) * 3 | 0], hgt = spire ? sc * (.7 + h(4) * .5) : sc * (.55 + h(4) * .35), sh = .75 + h(6) * .35;
        W.add(me, mat.rock, new Float32Array([spire ? sc * .5 : sc * (1.2 + h(7)), 0, 0, 0, 0, spire ? sc * .5 : sc, 0, 0, 0, 0, hgt, 0, i * mt + h(8) * mt, 1300 + h(5) * 2100, -2, 1]), { tint: [sh, sh, sh] }); } }
    // what stands on the boardwalk against the wall
    SU.propA = [0, 0, 0, 0]; SU.propB = [0, 0, 0, 0]; SU.propK = [0, 0]; propsNow = []; const cast = [], ph0 = L.zBot - .06;
    for (let i = Math.floor((vx0 - 1.5) / 2.9); i <= Math.ceil(vx1 / 2.9); i++) { const p = propsAt(i); if (!p.on || p.x < .1 || p.x > L.total - .1 || inGap(p.x, .5)) continue; const h = Math.min(p.h, ph0) * (p.kind ? .8 : 1), off = p.r + .04;
      if (p.kind === 0) W.add(mesh.barrel, mat.barrel, at4(p.r, p.r, h, p.x, -off, 0), { u: { prop: [0, p.seed, h, 0] } }); else { const w = p.r * 2.1, an = (p.seed - .5) * .3, c = Math.cos(an), s = Math.sin(an); W.add(mesh.box, mat.barrel, new Float32Array([c * w, s * w, 0, 0, -s * w * .8, c * w * .8, 0, 0, 0, 0, h, 0, p.x, -off - .02, 0, 1]), { u: { prop: [1, p.seed, w, h] } }); }
      propsNow.push({ x: p.x, r: p.kind ? p.r * 1.05 : p.r, h, y: -off }); cast.push([Math.abs(p.x + .7 - cx), [p.x, p.r, h, off + p.r * .5]]); }
    // (two shadows at most on the wall: the nearest, and each fades out before another takes its place; they used to jump in and out on the bottom planks as you walked)
    cast.sort((p, q) => p[0] - q[0]); { const d3 = cast[2] ? cast[2][0] : 99, k3 = c => clamp((d3 - c[0]) / .4, 0, 1) * clamp((hw * 1.45 + 1.6 - c[0]) / .4, 0, 1); if (cast[0]) { SU.propA = cast[0][1]; SU.propK[0] = k3(cast[0]); } if (cast[1]) { SU.propB = cast[1][1]; SU.propK[1] = k3(cast[1]); } }
    // the knife beside the playing song: it quivers when it has just hit, and with the bass
    SU.knife = [0, 0, 0, 0]; if (knife && f.cur >= 0 && R.list[f.cur] && R.list[f.cur].key === knife.key) { const p = place(f.cur, now, P0, 0), bx = p.x - PW * p.s / 2 - .028, bz = p.z + PH * p.s * .2, age = now - knife.t, fl = clamp(age / .11, 0, 1);
      if (a.onKick && f.playing && !calm) knife.q = Math.max(knife.q, .35 + a.bass * .5); knife.q *= Math.exp(-f.dt * 3.2); const q = calm ? 0 : (fl >= 1 ? Math.exp(-(age - .11) * 5) * Math.sin((age - .11) * 95) * .16 : 0) + knife.q * .05 * Math.sin(now * 70);
      let d = [.42 + q, .84, -.34 + q * .6]; const dl = Math.hypot(...d); d = d.map(v => v / dl); let xa = [d[1], -d[0], 0]; const xl = Math.hypot(...xa); xa = xa.map(v => v / xl); const za = [xa[1] * d[2] - xa[2] * d[1], xa[2] * d[0] - xa[0] * d[2], xa[0] * d[1] - xa[1] * d[0]], back = (1 - fl) * 1.9 - .008;   // the handle points up and to the left, toward you
      const KS = 1.55, T = new Float32Array([xa[0] * KS, xa[1] * KS, xa[2] * KS, 0, d[0] * KS, d[1] * KS, d[2] * KS, 0, za[0] * KS, za[1] * KS, za[2] * KS, 0, bx - d[0] * back, -d[1] * back, bz - d[2] * back, 1]); W.add(mesh.blade, mat.steel, T); W.add(mesh.grip, mat.grip, T); if (fl >= 1) SU.knife = [bx, bz, .29, .12 - q * .1]; }
    // the holes of this evening's shots in the boards: they stay until Reset, then close one after the other
    { const I = inst.hole || (inst.hole = new Float32Array(16 * 400)); let n = 0, dead = false; for (const h of shots) { if (h.gone != null && now > h.gone + .3) { h.dead = dead = true; continue; } if (h.x < vx0 - .2 || h.x > vx1 + .2 || n >= 400) continue; let sc = h.r * 4.3; if (h.gone != null && now > h.gone) { const q = (now - h.gone) / .3; sc *= 1 - q * q; if (!h.puff) { h.puff = 1; fx.push({ kind: 'pat', x: h.x, y: -.01, z: h.z, t: now, id: h.id, life: .8 }); } }
        const o = n * 16, c = Math.cos(h.a) * sc, si = Math.sin(h.a) * sc; I[o] = c; I[o + 1] = 0; I[o + 2] = si; I[o + 3] = h.x; I[o + 4] = 0; I[o + 5] = 1; I[o + 6] = 0; I[o + 7] = -.0012; I[o + 8] = -si; I[o + 9] = 0; I[o + 10] = c; I[o + 11] = h.z; I[o + 12] = h.seed; I[o + 13] = h.paper ? 1 : 0; I[o + 14] = Math.exp(-(now - h.t) * 4); I[o + 15] = h.seed * 7.31 % 1; n++; }
      if (dead) shots = shots.filter(h => !h.dead); if (n) W.many(mesh.dec, mat.hole, I, n, { cast: false }, 'hole'); }
    // sheets on their last nail swing and come to rest; what Reset mends is mended when the wind gets there
    for (const [key, hg] of hang) { const k2 = R.at.get(key); if (k2 == null) continue; const sc = L.S[k2], a0 = Math.atan2(hg.side * .4 * PW * sc, .46 * PH * sc) * .82; if (calm) { hg.a = a0; hg.va = 0; continue; } if (a.onKick) hg.va += (hash(key, now * 7 | 0) - .5) * .5 * a.bass; const n = Math.max(1, Math.ceil(f.dt / .008)), h = f.dt / n; for (let i = 0; i < n; i++) { hg.va += (-34 * Math.sin(hg.a - a0) - 1.1 * hg.va + .25 * Math.sin(now * 1.3 + hg.side)) * h; hg.a += hg.va * h; } }
    if (mends.length) mends = mends.filter(m => { if (m.at > now) return true; holes.delete(m.key); held.delete(m.key); const k2 = R.at.get(m.key); if (k2 != null) { R.fresh(R.list[k2]); flat.set(m.key, 1.6); } return false; });
    Object.assign(mat.wall.u, SU); Object.assign(mat.barrel.u, SU); Object.assign(mat.hole.u, SU);
    // the wind: always a little, in waves; a gust runs along the wall on a drop
    if (a.onDrop && !calm && gustT > 2.5) gustT = 0; gustT += f.dt; const gx = cx - hw - 1.5 + gustT * (hw * 2 + 3) / 1.3, windy = calm ? .15 : .55 + .25 * Math.sin(now * .23) + a.bass * .5, gust = [gx, gustT < 1.6 && !calm ? 1.5 : 0, 1.1, windy]; mat.shade.u.gust = gust;
    // after a search: what doesn't fit is taken by the wind, the rest slide together
    if (slide && slide.t0 < 0) { slide.t0 = now; const dx = cx - slide.snap.cx; for (const v of slide.snap.list) { const k2 = R.at.get(v.key); if (k2 == null) { if (flyers.length < 40) flyers.push({ key: v.key, x: v.x + dx, y: v.y - .02, z: v.z, s: v.s, rot: v.rot, t: now + hash(v.key, 13) * .25, vx: 2.5 + hash(v.key, 14) * 3, vz: .3 + hash(v.key, 15) * 1.4, sp: (hash(v.key, 16) - .5) * 9, tu: (hash(v.key, 17) - .5) * 7, seed: hash(v.key, 9) }); } else slide.from.set(v.key, { x: v.x + dx, z: v.z, rot: v.rot, wait: Math.abs(v.x + dx - cx) * .03 }); } }
    if (slide && slide.t0 >= 0 && now - slide.t0 > (slide.life || 1.2)) slide = null;
    // a sheet tears off now and then and sails down the street; somebody has put it back when you look again
    if (!calm && L.n > 6) { tearT -= f.dt; if (tearT < 0) { tearT = 35 + hash('tear', now | 0) * 60; const c = vis.filter(v => v.k !== f.cur && v.k !== f.hover && v.k !== f.sel && Math.abs(v.x - cx) < hw * .9 && !away.has(v.key)); if (c.length && !slide) { const v = c[hash('tearw', now | 0) * c.length | 0]; away.set(v.key, now); flyers.push({ key: v.key, x: v.x, y: v.y - .02, z: v.z, s: v.s, rot: v.rot, t: now, vx: 1.6 + hash(v.key, 14) * 1.6, vz: .9, sp: (hash(v.key, 16) - .5) * 6, tu: 2 + hash(v.key, 17) * 4, seed: hash(v.key, 9), tear: true }); } } }
    for (const [key, t0] of away) { const k2 = R.at.get(key); if (k2 == null || now - t0 > 14 || (now - t0 > 3.5 && Math.abs(L.X[k2] - cx) > hw + .4)) away.delete(key); }
    // the posters in sight, each on its sheet; tin stars on the ones you like
    const C = R.cards, counts = [], b0 = bayAt(vx0 - .4), b1 = bayAt(vx1 + .4), stars = inst.star || (inst.star = new Float32Array(16 * 120)); let ns = 0; vis = [];
    for (let k2 = L.bf[b0]; k2 < L.bf[b1 + 1]; k2++) { const t = R.list[k2], p = place(k2, now, P0, windy), dist = Math.abs(p.x - cx) / PX + (p.x > cx + hw + .3 || p.x < cx - hw - .3 ? 6 : 0), s = R.card(k2, dist);
      const wantC = k2 === f.hover || k2 === f.cur || k2 === f.sel || (pass && pass.keys.has(t.key) && pass.x > p.x - .3) ? 1 : 0, wantF = k2 === f.hover || k2 === f.sel ? 1 : 0; let cl = colour.get(t.key) || 0, fl = flat.get(t.key) || 0; cl += (wantC - cl) * Math.min(1, f.dt * (wantC ? 9 : 2.5)); fl += (wantF - fl) * Math.min(1, f.dt * (wantF ? 16 : 5)); if (cl > .003 || wantC) colour.set(t.key, cl); else colour.delete(t.key); if (Math.abs(fl) > .003 || wantF) flat.set(t.key, fl); else flat.delete(t.key);
      vis.push({ k: k2, key: t.key, x: p.x, y: p.y, z: p.z, s: p.s, rot: p.rot }); const aw = away.get(t.key); let pop = 1, py = p.y; if (aw != null) { const q = now - aw - 9; if (q < 0) continue; pop = 1 + .12 * Math.max(0, 1 - q / .18); py -= .25 * Math.max(0, 1 - q / .18); fl = Math.max(fl, 1 - q / 1.2); }
      const pg = s ? s.page : -1; if (pg < 0) continue; const I = inst[pg] || (inst[pg] = new Float32Array(16 * 260)), n = counts[pg] || 0; if (n >= 260) continue; const co = Math.cos(p.rot) * p.s * pop, si = Math.sin(p.rot) * p.s * pop, o = n * 16;
      I[o] = co; I[o + 1] = 0; I[o + 2] = si; I[o + 3] = p.x; I[o + 4] = 0; I[o + 5] = 1; I[o + 6] = 0; I[o + 7] = py; I[o + 8] = -si; I[o + 9] = 0; I[o + 10] = co; I[o + 11] = p.z; I[o + 12] = s.cell; I[o + 13] = cl; I[o + 14] = fl; I[o + 15] = hash(t.key, 9); counts[pg] = n + 1;
      if (R.ctx.liked(t) && ns < 120) { const r = .043 * p.s, lx = PW * p.s * .465, lzz = PH * p.s * .468, c2 = Math.cos(p.rot), s2 = Math.sin(p.rot), sp = spin.get(t.key), tw = (hash(t.key, 18) - .5) * .6 + p.rot + (sp ? spinAt(sp, now, t.key) : 0), bt = born.get(t.key), pp = bt != null ? clamp((now - bt) / .25, 0, 1) : 1, grow = pp < 1 ? 1 + .6 * Math.sin(pp * 3.14) : 1, ct = Math.cos(tw) * r * grow, st = Math.sin(tw) * r * grow, o2 = ns * 16;
        stars[o2] = ct; stars[o2 + 1] = 0; stars[o2 + 2] = st; stars[o2 + 3] = p.x + lx * c2 - lzz * s2; stars[o2 + 4] = 0; stars[o2 + 5] = r * grow; stars[o2 + 6] = 0; stars[o2 + 7] = p.y - .004 - (1 - pp) * .1; stars[o2 + 8] = -st; stars[o2 + 9] = 0; stars[o2 + 10] = ct; stars[o2 + 11] = p.z + lx * s2 + lzz * c2; stars[o2 + 12] = 1; stars[o2 + 13] = 1; stars[o2 + 14] = 1; stars[o2 + 15] = hash(t.key, 19); ns++; } }
    // sheets in the air
    const fc = []; flyers = flyers.filter(v => now - v.t < 2.6); for (const v of flyers) { const tt = Math.max(0, now - v.t), s = C.by.get(v.key); if (!s) continue; const pg = s.page, I = inst['f' + pg] || (inst['f' + pg] = new Float32Array(16 * 48)), n = fc[pg] || 0; if (n >= 48) continue;
      const x = v.x + v.vx * tt * tt * .9 + v.vx * tt * .3, y = v.y - .25 * tt - .5 * tt * tt * (v.tear ? .5 : .2), z = v.z + v.vz * tt - (v.tear ? 1.1 : .5) * tt * tt + Math.sin(tt * 5 + v.seed * 9) * .08 * tt, ry = v.sp * tt, rz = v.rot + v.tu * tt * .4, rx = v.tu * tt * .5;
      const cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), cxr = Math.cos(rx), sxr = Math.sin(rx), sc = v.s, o = n * 16;
      const m = [cz * cy, -sy, sz * cy, cz * sy * cxr + sz * sxr, cy * cxr, sz * sy * cxr - cz * sxr, cz * sy * sxr - sz * cxr, cy * sxr, sz * sy * sxr + cz * cxr];
      I[o] = m[0] * sc; I[o + 1] = m[1]; I[o + 2] = m[2] * sc; I[o + 3] = x; I[o + 4] = m[3] * sc; I[o + 5] = m[4]; I[o + 6] = m[5] * sc; I[o + 7] = Math.min(y, -.01); I[o + 8] = m[6] * sc; I[o + 9] = m[7]; I[o + 10] = m[8] * sc; I[o + 11] = z; I[o + 12] = s.cell; I[o + 13] = 0; I[o + 14] = 1; I[o + 15] = v.seed; fc[pg] = n + 1; }
    for (let pg = 0; pg < Math.max(counts.length, fc.length); pg++) { if (!counts[pg] && !fc[pg]) continue; const m = pageMats[pg] || (pageMats[pg] = { emisMap: C.pages[pg].tex, code: PAPER, vcode: PAPER_V, two: true, rough: .93, name: 'paper', u: { gust, fly: 0, rim: 0, grid: [C.cols, C.rows, C.cw / C.side, C.ch / C.side], pad0: [2 / C.side, 2 / C.side] } }), m2 = m.rim || (m.rim = { ...m, blend: true, name: 'rim', u: { ...m.u, rim: 1 } }); for (const q of [m, m2]) { q.u.gust = gust; Object.assign(q.u, SU); }
      if (counts[pg]) { W.many(mesh.poster, m, inst[pg], counts[pg], { u: { fly: 0 } }, 'pg' + pg); W.again(mesh.shade, mat.shade, counts[pg], { cast: false }, 'pg' + pg); W.again(mesh.poster, m2, counts[pg], { cast: false, u: { fly: 0 } }, 'pg' + pg); } if (fc[pg]) { W.many(mesh.poster, m, inst['f' + pg], fc[pg], { u: { fly: 1 } }, 'fl' + pg); W.again(mesh.poster, m2, fc[pg], { cast: false, u: { fly: 1 } }, 'fl' + pg); } }
    if (ns) W.many(mesh.star, mat.star, stars, ns, {}, 'star');
    // "songs like this": somebody walks the wall with a lantern and the gang's other sheets show their colors
    if (pass) { pass.x += f.dt * (hw * 2 + 4) / 3.2; const bob = Math.abs(Math.sin(now * 6)) * .03, T = at4(1, 1, 1, pass.x, -.55, L.zBot + .2 + bob), u = { lampG: 1.6 }; W.add(mesh.lantern, mat.iron, T); W.add(mesh.flame, mat.flame, T, { u }); W.add(mesh.glass, mat.glass, T, { u }); W.lights.push({ p: [pass.x, -.6, L.zBot + .05], c: [2.4, 1.2, .4], r: 2.8 }); if (pass.x > vx1 + 2) pass = null; }
    if (flash > 0) { W.lights.push(muzzle ? { p: [mix(eye[0], muzzle.x, .6) + .25, -.8, mix(eye[2], muzzle.z, .6) - .2], c: [46 * flash, 30 * flash, 13 * flash], r: 5 } : { p: [cx + hw * .7, -2.2, 1.5], c: [30 * flash, 22 * flash, 12 * flash], r: 9 }); flash -= f.dt * (muzzle ? 20 : 9); if (flash <= 0) muzzle = null; }   // the muzzle's flash lights the wall for a picture or two
    // dust in the low sun, moths round the lanterns, splinters
    if (!calm) { for (const m of motes) { const t = now * .12 + m.p, x = cx + ((m.x + now * (.05 + m.s * 6) - cx) % 8 + 8) % 8 - 4, z = m.z + Math.sin(t * 2.1 + m.p * 3) * .15, y = m.y + Math.sin(t * 1.3) * .1, lit = (z + y * sun.ky < zLine && z + y * sun.ky > zLow ? 1 : .1) * (.5 + .5 * Math.sin(now * (1 + m.s * 90) + m.p * 9)); W.puff([x, y, z], m.s * (1 + a.level * .4), 0, 0, .05, 1, [1.6 * lit, .95 * lit, .45 * lit, .5 * lit]); }
      ls.slice(0, 2).forEach(([i, x], j) => { for (const m of moths) { if (m.l !== j % 2 && ls.length > 1) continue; const t = now * m.w + m.p + i, r = m.r * (1 + .4 * Math.sin(t * .37)); W.puff([x + Math.cos(t) * r, -.36 + Math.sin(t * 1.3) * r * .7, zp - .3 + Math.sin(t * .8) * .08], .011, t * 3, 3, .02, 0, [.5, .36, .2, .9 * Math.abs(Math.sin(now * 23 + m.p))]); } }); }
    if (fx.length) { fx = fx.filter(e => now - e.t < e.life); for (const e of fx) { const q = now - e.t, h = (n, i) => hash('sp' + n + e.id, i), K = e.kind;
      if (K === 'wood' || K === 'paper') { const nw = K === 'wood' ? 18 : 7; if (q < 1.4) for (let i = 0; i < nw; i++) { const vx = (h(1, i) - .35) * 3.2, vy = -(.6 + h(2, i) * 2.6), vz = (h(3, i) - .3) * 3; W.puff([e.x + vx * q, e.y + vy * q - .01, e.z + vz * q - 3.4 * q * q], .005 + h(4, i) * .011, h(5, i) * 6 + q * (h(6, i) - .5) * 30, 1, .03, 0, [.42, .29, .16, 1 - q / 1.4]); }
        if (K === 'paper' && q < 2.2) for (let i = 0; i < 9; i++) { const vx = (h(7, i) - .3) * 1.6, vy = -(.3 + h(8, i) * 1.1), vz = (h(9, i) - .2) * 1.6, dr = 1 - Math.exp(-q * 2.5); W.puff([e.x + vx * dr * .5 + q * .25, e.y + vy * dr * .5, e.z + vz * dr * .4 - .28 * q * q + Math.sin(q * 9 + i) * .012], .008 + h(10, i) * .012, h(11, i) * 6 + q * (h(12, i) - .5) * 14, 4, .03, 0, [.60, .49, .32, Math.min(1, 2.2 - q)]); }
        if (q < .9) W.puff([e.x + .03, e.y - .05 - q * .3, e.z + q * .1], .05 + q * .22, e.id, 2, .08, .3, [.75, .6, .45, .5 * (1 - q / .9)]);
        // dust shaken out of the board falls slowly through the light
        if (K === 'wood' && !calm) for (let i = 0; i < 16; i++) { const t = q - h(13, i) * .35; if (t < 0) continue; const z0 = e.z + h(14, i) * .55 - .05, z = z0 - .16 * t - .1 * t * t, y = e.y - .012 - .05 * t * h(15, i); W.puff([e.x + (h(16, i) - .5) * .13 + t * .03, y, z], .0025 + h(17, i) * .0035, 0, 0, .03, 1, [1.3, .85, .45, .55 * Math.max(0, 1 - t / 2.2)]); } }
      else if (K === 'smoke') { for (let i = 0; i < 7; i++) { const t = q - i * .02; if (t < 0) continue; const dr = 1 - Math.exp(-t * 3), a0 = .3 * Math.min(1, t * 14) * Math.max(0, 1 - t / e.life); W.puff([e.p[0] + e.d[0] * dr * (.25 + h(1, i) * .5) + t * (.22 + h(2, i) * .1), e.p[1] + e.d[1] * dr * (.25 + h(3, i) * .5), e.p[2] + e.d[2] * dr * .3 + t * (.10 + h(4, i) * .12) + Math.sin(t * 2 + i) * .02], .05 + t * (.16 + h(5, i) * .1), e.id + i, 2, .1, 0, [.66, .62, .58, a0]); } }
      else if (K === 'spark') { for (let i = 0; i < 12; i++) { const vx = (h(1, i) - .5) * 5, vy = -(.5 + h(2, i) * 3), vz = (h(3, i) - .35) * 5, k = Math.max(0, 1 - q / e.life); W.puff([e.x + vx * q, e.y + vy * q, e.z + vz * q - 4 * q * q], .004 + h(4, i) * .004, Math.atan2(vx, vz), 1, .02, 1, [3 * k, 2.1 * k, .9 * k, k]); } }
      else if (K === 'glass') { for (let i = 0; i < 30; i++) { const vx = (h(1, i) - .5) * 2.6 + e.dir * .8, vy = (h(2, i) - .6) * 2.2, vz = (h(3, i) - .25) * 2.4, k = Math.max(0, 1 - q / e.life), tw = .5 + .5 * Math.sin(q * (20 + h(7, i) * 30) + i); W.puff([e.x + vx * q, Math.min(-.02, e.y + vy * q), Math.max(.02, e.z + vz * q - 4.9 * q * q)], .005 + h(4, i) * .012, h(5, i) * 6 + q * (h(6, i) - .5) * 24, i % 3 ? 1 : 4, .02, .6, [.9 + 1.6 * tw, .85 + 1.1 * tw, .7 + .5 * tw, k * (.35 + .65 * tw)]); }
        if (q < 1.6) W.puff([e.x + q * .12, e.y, e.z + .1 + q * .35], .05 + q * .16, e.id, 2, .1, 0, [.05, .045, .04, .5 * (1 - q / 1.6)]); }   // the flame's last soot
      else if (K === 'ground') { if (q < 1.8) W.puff([e.x + q * .15, e.y, e.z + .04 + q * .18], .08 + q * .4, e.id, 2, .12, .15, [.72, .5, .33, .5 * (1 - q / 1.8)]); for (let i = 0; i < 8; i++) { const vx = (h(1, i) - .5) * 2, vy = (h(2, i) - .5) * 2, vz = 1.5 + h(3, i) * 2.5, z = e.z + vz * q - 4.9 * q * q; if (z > 0) W.puff([e.x + vx * q, e.y + vy * q, z], .006 + h(4, i) * .008, 0, 0, .02, 0, [.5, .34, .2, 1]); } }
      else if (K === 'pat') { W.puff([e.x, e.y - q * .1, e.z - q * .08], .02 + q * .09, e.id, 2, .06, .2, [.8, .62, .44, .4 * (1 - q / e.life)]); } } }
    return [{ eye, at, fov: FOV, near: .25, far: 6000 }]; },
  on(what, t, k, more) { const now = R.t;
    if (what === 'play' && t) knife = { key: t.key, t: now, q: 0 };
    else if (what === 'like' && t) { if (R.ctx.liked(t)) born.set(t.key, now); else born.delete(t.key); }
    else if (what === 'press' && t) flat.set(t.key, Math.max(flat.get(t.key) || 0, .6));
    else if (what === 'skip' && t && k >= 0 && L.X && Math.abs(L.X[k] - lastCx) < L.half * PX + .3) {   // a shot from the street: a hole through the paper and the board, splinters, and the hole stays for the evening
      const hs = holes.get(t.key) || [], id = shots.length + hs.length * 7 + 1, hx = .2 + hash(t.key, 200 + id) * .6, hy = .16 + hash(t.key, 210 + id) * .66, p = place(k, now, P0, 0), co = Math.cos(p.rot), si = Math.sin(p.rot), lx = (hx - .5) * PW * p.s, lz = (.5 - hy) * PH * p.s;
      hs.push([hx, hy, .028]); holes.set(t.key, hs.slice(-4)); R.fresh(t); const hx2 = p.x + lx * co - lz * si, hz2 = p.z + lx * si + lz * co; shots.push({ x: hx2, z: hz2, r: .0115, t: now, id, seed: hash(t.key, 220 + id), a: 0, paper: 1 }); if (shots.length > 400) shots.shift(); fx.push({ kind: 'paper', x: hx2, y: 0, z: hz2, t: now, id: 's' + id, life: 2.6 }); flat.set(t.key, -2.4); if (!R.ctx.calm()) flash = 1; }
    else if (what === 'alike' && more && more.length && !R.ctx.calm()) pass = { x: lastCx - L.half * PX - 1.5, keys: new Set(more.map(s => s.key)) }; },
  /* X: the six-shooter on the wall itself (rooms/HOW.md, "X"). S is the toy's state: six rounds, then a moment to reload. */
  toyName: 'Six-shooter', toySay: 'Aim for the nails. Z puts it all back.',
  arm(on) { armed = on; },
  down(x, y, S) { const now = R.t, calm = R.ctx.calm(); if (S && S.n != null) { if (S.re > 0 || S.n < 1) return; S.n--; S.turn += 6.2832 / 6; S.kick = 1; if (!S.n) S.re = 1.1; }
    const ry = R.ray(x, y); if (!ry) return; const [o, d] = ry, id = 'x' + fxId++, wood = (X, Y, Z) => fx.push({ kind: 'wood', x: X, y: Y, z: Z, t: now, id, life: 2.7 });
    if (!calm) { recoil = 1; flash = 1; fx.push({ kind: 'smoke', t: now, id, life: 2.8, p: [o[0] + d[0] * .55 + .3, o[1] + d[1] * .55, o[2] + d[2] * .55 - .26], d }); }
    const s = d[1] > 1e-4 ? -o[1] / d[1] : 1e9, wx = o[0] + d[0] * s, wz = o[2] + d[2] * s; muzzle = { x: clamp(wx, lastCx - 6, lastCx + 6), z: clamp(wz, 0, 3) };
    // a lantern: the glass bursts, the flame goes out, and it swings from the blow
    for (const l of lampsNow) { const oc = [l.c[0] - o[0], l.c[1] - o[1], l.c[2] - o[2]], tc = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2], d2 = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - tc * tc; if (tc > 0 && d2 < .0125 && !lampOut.has(l.i)) { const dir = (o[0] + d[0] * tc) < l.c[0] ? 1 : -1; lampOut.set(l.i, { t: now, dir }); fx.push({ kind: 'glass', x: l.c[0], y: l.c[1], z: l.c[2], t: now, id, life: 1.5, dir }); return; } }
    // a barrel or a crate on the boardwalk
    for (const p of propsNow) { const sp = (p.y - o[1]) / d[1], px = o[0] + d[0] * sp, pz = o[2] + d[2] * sp; if (sp > 0 && Math.abs(px - p.x) < p.r && pz > 0 && pz < p.h) return wood(px, p.y - p.r * .8, pz); }
    if (wz < 0 || s > 1e8) { if (d[2] < 0) { const sg = -o[2] / d[2]; fx.push({ kind: 'ground', x: o[0] + d[0] * sg, y: o[1] + d[1] * sg, z: 0, t: now, id, life: 1.9 }); } return; }   // the boardwalk or the street
    if (inGap(wx)) return this.alley ? this.alley(o, d, now, id) : undefined;                                                                                                              // between two houses
    if (wz > L.zRoof - .06) return wood(wx, -.05, L.zRoof - .03);                                                                                                                           // the porch's beam
    const h = this.hit(x, y), t = h && R.list[h.k], gone = t && away.has(t.key) && now - away.get(t.key) < 9, hole = paper => { shots.push({ x: wx, z: wz, r: .0115 + hash(id, 1) * .003, t: now, id, seed: hash(id, 2), a: (hash(id, 3) - .5) * .3, paper }); if (shots.length > 400) shots.shift(); };
    if (!t || gone) { hole(0); return wood(wx, 0, wz); }
    const k = h.k, key = t.key, p = place(k, now, P0, 0), co = Math.cos(p.rot), si = Math.sin(p.rot), dx0 = wx - p.x, dz0 = wz - p.z, lx = dx0 * co + dz0 * si, lz = -dx0 * si + dz0 * co, w = PW * p.s, hh = PH * p.s, hg = hang.get(key), nr = .042 * p.s + .012, nail = sx => Math.hypot(lx - sx * .4 * w, lz - .46 * hh) < nr;
    if (h.part === 'like' && R.ctx.liked(t)) { const was = spin.get(key); spin.set(key, { t: now, v: (was ? Math.sign(was.v) : lx > w * .465 ? 1 : -1) * (26 + hash(id, 4) * 14) + (was ? spinAt(was, now, key) * 2.2 : 0) }); fx.push({ kind: 'spark', x: wx, y: -.01, z: wz, t: now, id, life: .4 }); return; }   // the tin star rings and spins on its nail
    let knock = 0; if (L.one[k]) { if (Math.hypot(lx, lz - .465 * hh) < nr) knock = 2; } else if (hg) { if (nail(hg.side)) knock = 2; } else if (nail(-1)) knock = 1; else if (nail(1)) knock = -1;
    if (knock) { hole(0); fx.push({ kind: 'spark', x: wx, y: -.01, z: wz, t: now, id: id + 'n', life: .3 }); wood(wx, 0, wz); }
    else { const n = (hits.get(key) || 0) + 1, hs = holes.get(key) || []; hits.set(key, n); hs.push([lx / w + .5, .5 - lz / hh, .028 / Math.sqrt(p.s)]); holes.set(key, hs.slice(-8)); hole(1); fx.push({ kind: 'paper', x: wx, y: 0, z: wz, t: now, id, life: 2.6 }); flat.set(key, -2.4); if (hg) hg.va += (lx < 0 ? -1 : 1) * (1.5 + hash(id, 5) * 2);
      if (n % 4 === 0) knock = L.one[k] || hg ? 2 : lx < 0 ? 1 : -1; }                                                                                                                      // riddled: it lets go by itself
    if (knock === 2) { away.set(key, now); hang.delete(key); hits.delete(key); flyers.push({ key, x: p.x, y: p.y - .02, z: p.z, s: p.s, rot: p.rot, t: now, vx: 1.6 + hash(key, 14) * 1.6, vz: .9, sp: (hash(key, 16) - .5) * 6, tu: 2 + hash(key, 17) * 4, seed: hash(key, 9), tear: true }); }
    else if (knock) hang.set(key, { side: knock, a: L.ROT[k], va: knock * 1.2 });
    R.fresh(t); },
  marked() { return shots.some(h => h.gone == null) || holes.size > mends.length || hang.size > 0 || [...lampOut.values()].some(o => o.relit == null) || [...spin.values()].some(o => o.back == null); },
  /** Reset: a gust runs along the wall, and where it passes the holes close, sheets are pressed back on their nails, lanterns catch again, stars turn back */
  mend() { if (!this.marked()) return false; const now = R.t, calm = R.ctx.calm(), hw = L.half * PX, x0 = lastCx - hw - 1.5, wait = x => calm ? 0 : clamp((x - x0) * 1.3 / (hw * 2 + 3), 0, 1.7);
    if (!calm) { gustT = 0; slide = { t0: now, from: new Map(), life: 2.5 }; for (const [key] of hang) { const k = R.at.get(key); if (k != null) { const p = place(k, now, P0, 0); slide.from.set(key, { x: p.x, z: p.z, rot: p.rot, wait: wait(p.x) }); } } }
    for (const h of shots) if (h.gone == null) h.gone = now + wait(h.x);
    const todo = new Set([...holes.keys(), ...hang.keys()]); for (const [key, hg] of hang) held.set(key, hg); hang.clear(); hits.clear(); const doing = new Set(mends.map(m => m.key));
    for (const key of todo) if (!doing.has(key)) { const k = R.at.get(key); mends.push({ at: now + (k != null ? wait(L.X[k]) + .05 : 0), key }); }
    for (const [i, o] of lampOut) if (o.relit == null) o.relit = now + wait(lanternAt(i));
    for (const [key, sp] of spin) if (sp.back == null) { const k = R.at.get(key); sp.back = now + (k != null ? wait(L.X[k]) : 0); }
    return true; },
  close() { hang.clear(); held.clear(); hits.clear(); lampOut.clear(); spin.clear(); fx = []; mends = []; lampsNow = []; propsNow = []; armed = false; colour.clear(); flat.clear(); holes.clear(); LEV.clear(); away.clear(); born.clear(); flyers = []; shots = []; vis = []; slide = null; pageMats = []; inst = []; mesh = {}; mat = {}; W.lights = []; W.heaven = ''; if (lev) lev.width = lev.height = 1; },
};
});
