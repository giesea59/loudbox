'use strict';
/* The towers of the city: round the street race (race-town.js), and behind the yard and the parking lot of the town (place-outside.js).
     Skyline.build(W, by, dress)  by[i]: the towers that have shape i, each one from Skyline.tower() → [{ m, mat, at, n }], each a W.many
     Skyline.town(W, from, few, dress)  the city round the town's open places. from: where the parking lot's middle is, in your metres
   dress: { head, air, u }: lines of shader for air of another color and thickness (air, thick) or a brighter night (day), and the numbers they use. Needs nothing. */
const Skyline = (() => {
/* the towers of the city all round. TI: how wide, deep and high in metres, and a number that makes each one its own. C: what it is (0 a front, .5 metal on the roof, .8 a beacon, 1 a line of light; and two for each side already gone round), how high its top is and
   how wide this side is (x, y), U: where on that side. Whole windows and whole floors always fit. From near you see every window; farther off three in a row become one patch of light, and farther still a glow: so it looks like a
   city from everywhere, and nothing flickers */
const CODE = `/*HEAD*/float hq(float a){ return fract(sin(a*91.345)*47453.5); } float hw(vec2 a){ return fract(sin(dot(a, vec2(127.1, 311.7)))*43758.5453); }
float hv(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); return mix(mix(hw(i), hw(i + vec2(1., 0.)), f.x), mix(hw(i + vec2(0., 1.)), hw(i + vec2(1., 1.)), f.x), f.y); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 M = O*TI.xyz; /* rounded: from point to point these numbers differ in the last digit, and what is drawn by lot from them would be another thing in every dot */ float id = floor(TI.a + .5), fc = floor(C.r*.5 + .05), kind = C.r - fc*2., far_ = length(eye - P), hz = max(P.z, 0.); vec3 nn = normalize(cross(dFdx(M), dFdy(M))); s.base = vec3(.01); s.rough = 1.; s.alpha = 1.;
  /* the night air in between: the color the sky has at this height, so the farthest ones melt into it */
  float up_ = clamp((P.z - eye.z)/max(far_, 1.), 0., 1.), thick = .00165, day = 1.; vec3 air = vec3(.016, .013, .028) + vec3(.050, .031, .058)*exp(-up_*3.4) + vec3(.055, .026, .030)*exp(-up_*9.) + vec3(.085, .046, .040)*exp(-hz*.032); /*AIR*/ float haze = clamp((1. - exp(-max(far_ - 50., 0.)*thick))*(1. + .30*exp(-hz*.04)), 0., .92);
  vec3 neon = hq(id + 3.) < .30 ? vec3(1., .24, .48) : hq(id + 3.) < .52 ? vec3(.22, .72, 1.) : hq(id + 3.) < .80 ? vec3(1., .70, .36) : vec3(.86, .92, 1.);
  if (kind > .9 && hq(id + 11.) < .55){ s.emis = mix(neon*neon*(.62 + .8*kick*step(.5, hq(id + 9.))), air, haze); return; }
  if (kind > .7 && kind < .9){ float bl = smoothstep(.1, .9, sin(time*2.1 + id*7.)*.5 + .5); s.emis = vec3(5., .28, .18)*(.10 + bl); return; }
  if (kind > .3 || nn.z > .75){ s.emis = mix(vec3(.026, .021, .032)*(1. + .8*nn.z), air, haze); return; }
  float st = hq(id), z = M.z, top_ = floor(C.g*TI.z*4. + .5)*.25, wide = floor(length(C.ba*TI.xy)*4. + .5)*.25, bw = st < .36 ? 1.7 : st < .70 ? 3.1 : 2.5, fh = st < .36 ? 3.9 : 3.4, nx = max(1., floor(wide/bw + .5)), ny = max(1., floor(top_/fh + .5));
  vec2 q = vec2(U.x*nx, z/top_*ny), cell = floor(q), f = q - cell, px = max(fwidth(q), vec2(1e-4)); float pm = max(px.x, px.y), k1 = smoothstep(.12, .40, pm), k2 = smoothstep(.12, .40, pm/3.), near_ = 1. - smoothstep(.03, .11, pm);
  /* three kinds of front: glass all over, brick with windows cut in it, stone piers running up */
  vec2 lo = st < .36 ? vec2(.05, .24) : st < .70 ? vec2(.27, .28) : vec2(.24, .20), hi = st < .36 ? vec2(.95, .94) : st < .70 ? vec2(.73, .80) : vec2(.76, .88), w0 = smoothstep(lo - px, lo + px, f)*(1. - smoothstep(hi - px, hi + px, f)); float win = mix(w0.x*w0.y, (hi.x - lo.x)*(hi.y - lo.y), k1);
  /* some parts of a house are busy, others have gone home; now and then a floor without windows, for the machines */
  float zone = hv(vec2(cell.x/6. + id*3.7 + fc*11., cell.y/5. + id)), busy = mix(.06, .64, smoothstep(.28, .86, zone))*(.55 + .70*hq(id + 5.)), tech = mod(cell.y + floor(hq(id + 4.)*9.), 13. + floor(hq(id + 5.)*9.)) < 1. ? 0. : 1.; win *= mix(1., tech, 1. - k2);
  float one = hw(cell + vec2(id*17., fc*5.)), grp = hw(vec2(floor(cell.x/(st < .36 ? 5. : 3.)), cell.y*3.1 + id*7. + fc)), own = hw(cell*1.7 + id), late = step(.965, hw(vec2(cell.y, id*3.1)));
  float l0 = st < .36 ? step(1. - busy - late*.5, grp)*(.42 + .30*own + .55*grp*grp) : step(1. - busy - late*.3, one)*(.26 + 1.15*own*own), l1 = (busy + late*.2)*(.30 + 1.3*grp*grp), lit = mix(mix(l0, l1, k1), busy*.62, k2);
  float tone = mix(hw(vec2(cell.y, floor(cell.x/4.) + id)), .5, k1); vec3 lamp = mix(vec3(1., .64, .32), hq(id + 1.) < .62 ? vec3(1., .80, .54) : vec3(.80, .90, 1.), tone); float in_ = clamp((f.y - lo.y)/(hi.y - lo.y), 0., 1.);
  /* close by: the lamps hang under the ceiling, blinds are half way down, a window has a bar in the middle */
  float room = mix(.85, .45 + .75*in_, near_)*mix(1., .45, near_*step(.62, own)*step(1. - own*.6, in_)); if (st > .36) room *= 1. - .7*near_*(1. - smoothstep(.0, .035 + px.x, abs(f.x - .5) - .012));
  float side = .60 + .40*dot(nn, normalize(vec3(.5, -.7, .35))); vec3 wall = st < .36 ? vec3(.030, .034, .050) : st < .70 ? mix(vec3(.094, .050, .040), vec3(.070, .058, .062), hq(id + 2.)) : vec3(.105, .090, .084);
  vec3 glow = vec3(.60, .36, .31)*exp(-z*.030) + vec3(.20, .165, .27)*side + vec3(.05, .03, .06); float pier = st > .70 ? mix(1., .70 + .55*(1. - smoothstep(.13, .13 + px.x, min(f.x, 1. - f.x))), 1. - k1) : 1., sill = 1. - .30*(1. - smoothstep(0., .10 + px.y, f.y))*(1. - k1), edge = mix(1., .80, step(top_ - z, 1.3));
  wall *= glow*2.2*day*pier*sill*edge*(.80 + .36*hv(vec2(cell.x/3. + id, cell.y/4.)));
  vec3 dark = mix(vec3(.009, .011, .022), vec3(.052, .044, .080), .25 + .75*clamp(z/max(TI.z, 1.), 0., 1.))*side*day*(st < .36 ? 1.7 : 1.1)*(.7 + .6*hv(vec2(q.x*.23 + id, q.y*.17)));
  vec3 c = mix(wall, dark + lamp*lit*room*(st < .36 ? 1.05 : 1.5), win);
  /* a lit crown on some, and the light of the street below */
  float crown = 1. - smoothstep(0., 17., TI.z - z); if (hq(id + 6.) > .60) c += neon*(wall*5.5 + .020)*crown*crown*(.6 + .4*win); c += vec3(.16, .085, .050)*exp(-z*.10)*(.5 + .4*hq(id + 8.));
  s.emis = mix(c, air, haze); }`;
/** the shapes they come in, each 1 wide, deep and high, made of solids [x0, x1, y0, y1, z0, z1, what, how it's cut]. cut: { e: corners cut off (0 to .5), n: round, with so many sides, t: how wide it still is on top,
   s: how far the roof slopes from one side to the other } */
const SHAPES = [
  [[-.5, .5, -.5, .5, 0, 1, 0], [-.52, .52, -.52, .52, .972, .986, .5], [-.34, .02, -.28, .16, 1, 1.05, .5], [.16, .36, .10, .32, 1.05, 1.15, .5, { n: 8 }], [.15, .37, .09, .33, 1.15, 1.19, .5, { n: 8, t: .05 }]],
  [[-.5, .5, -.5, .5, 0, .62, 0], [-.38, .38, -.38, .38, .62, .84, 0, { e: .06 }], [-.25, .25, -.25, .25, .84, 1, 0, { e: .06 }], [-.51, .51, -.51, .51, .617, .623, .5], [-.11, .11, -.11, .11, 1, 1.05, 0], [-.012, .012, -.012, .012, 1.05, 1.24, .5, { t: .3 }], [-.018, .018, -.018, .018, 1.24, 1.247, .8]],
  [[-.5, .02, -.5, .5, 0, 1, 0], [.02, .5, -.38, .38, 0, .86, 0], [-.506, .026, -.506, .506, .996, 1.001, 1], [-.4, -.1, -.2, .2, 1.001, 1.03, .5]],
  [[-.5, .5, -.5, .5, 0, .30, 0], [-.36, .36, -.36, .36, .30, .94, 0, { e: .05 }], [-.40, .40, -.16, .16, .30, 1, 0], [-.408, -.400, -.166, -.154, .32, 1, 1], [-.408, -.400, .154, .166, .32, 1, 1], [.400, .408, -.166, -.154, .32, 1, 1], [.400, .408, .154, .166, .32, 1, 1], [-.02, .02, -.02, .02, 1, 1.12, .5, { t: .3 }], [-.024, .024, -.024, .024, 1.12, 1.126, .8]],
  [[-.5, .5, -.32, .32, 0, 1, 0], [-.32, .32, -.5, .5, 0, .97, 0], [-.504, .504, -.324, .324, .957, .961, 1], [-.2, .2, -.12, .12, 1, 1.06, .5]],
  [[-.5, .5, -.5, .5, 0, .8, 0, { e: .05 }], [-.42, .42, -.42, .42, .8, .88, 0, { e: .05 }], [-.32, .32, -.32, .32, .88, .94, 0, { e: .05 }], [-.2, .2, -.2, .2, .94, 1, 0, { e: .04 }], [-.425, .425, -.425, .425, .878, .881, 1, { e: .05 }], [-.325, .325, -.325, .325, .938, .941, 1, { e: .05 }], [-.2, .2, -.2, .2, 1, 1.07, .5, { t: .1 }], [-.012, .012, -.012, .012, 1.05, 1.2, .5, { t: .3 }], [-.018, .018, -.018, .018, 1.2, 1.207, .8]],
  [[-.5, .5, -.5, .5, 0, .09, 0], [-.42, .42, -.42, .42, .09, .93, 0, { n: 16 }], [-.34, .34, -.34, .34, .93, 1, 0, { n: 16 }], [-.426, .426, -.426, .426, .926, .931, 1, { n: 16 }], [-.15, .15, -.15, .15, 1, 1.03, .5, { n: 8 }]],
  [[-.5, .5, -.42, .42, 0, .22, 0], [-.44, .44, -.36, .36, .22, .90, 0, { s: .10 }], [-.02, .02, -.30, -.26, .9, 1.16, .5, { t: .4 }], [-.024, .024, -.304, -.256, 1.16, 1.166, .8]],
  [[-.5, .5, -.5, .5, 0, .46, 0, { e: .12 }], [-.42, .42, -.42, .42, .46, .86, 0, { e: .12 }], [-.34, .34, -.34, .34, .86, .93, 0, { e: .10 }], [-.34, .34, -.34, .34, .93, 1.10, .5, { e: .10, t: .06 }], [-.010, .010, -.010, .010, 1.09, 1.26, .5, { t: .3 }], [-.426, .426, -.426, .426, .857, .861, 1, { e: .12 }]]];
/** such a solid as points and triangles: its sides and its roof (nobody sees it from below) */
const solid = ([x0, x1, y0, y1, z0, z1, w, cut], o) => { const { e = 0, n = 0, t = 1, s = 0 } = cut || {}, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, ring = n ? Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return [cx + Math.cos(a) * hx, cy + Math.sin(a) * hy]; }) : e ? [[hx, -hy + e], [hx, hy - e], [hx - e, hy], [-hx + e, hy], [-hx, hy - e], [-hx, -hy + e], [-hx + e, -hy], [hx - e, -hy]].map(p => [cx + p[0], cy + p[1]]) : [[x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const on = ring.map(p => [cx + (p[0] - cx) * t, cy + (p[1] - cy) * t]), hi = p => z1 + (p[0] - cx) / hx * s, B = () => o.a.length / 3;
  ring.forEach((p, i) => { const j = (i + 1) % ring.length, r = ring[j], b = B(), dx = r[0] - p[0], dy = r[1] - p[1], l = Math.hypot(dx, dy) || 1; for (const [v, z, u] of [[p, z0, 0], [r, z0, 1], [on[j], hi(on[j]), 1], [on[i], hi(on[i]), 0]]) { o.a.push(v[0], v[1], z); o.n.push(dy / l, -dx / l, 0); o.u.push(u, z); o.c.push(w + i * 2, z1 + s, dx, dy); } o.i.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  if (t > .15) { const b = B(); on.forEach(p => { o.a.push(p[0], p[1], hi(p)); o.n.push(0, 0, 1); o.u.push(0, 0); o.c.push(w > .7 ? w : .5, z1, 1, 1); }); for (let i = 2; i < on.length; i++) o.i.push(b, b + i - 1, b + i); } return o; };
const F32 = l => new Float32Array(l), TAU = Math.PI * 2;
/** a tower at x, y: w wide, d deep, h high, turned by a; id: any whole number, it makes this one unlike the others */
const tower = (x, y, w, d, h, a, id) => { const c = Math.cos(a), s = Math.sin(a); return [c * w, -s * d, 0, x, s * w, c * d, 0, y, 0, 0, h, -5, w, d, h, id]; };
/** a shape that suits a tower this high. p, q: two throws of the dice, 0 to 1 */
const suits = (h, p, q) => h < 62 ? (p < .6 ? 0 : 2 + Math.floor(q * 2.99)) : 1 + Math.floor(q * 7.99);
const mesh = (W, i) => { const o = { a: [], n: [], u: [], c: [], i: [] }; for (const q of SHAPES[i]) solid(q, o); return W.mesh(o); };
function build(W, by, { head = '', air = '', u = {} } = {}) { const code = CODE.replace('/*HEAD*/', () => head).replace('/*AIR*/', () => air), mat = { name: 'skyline', code, plain: code, noFog: true, u }; return by.map((l, i) => l.length ? { m: mesh(W, i), mat, at: F32(l.flat()), n: l.length } : null).filter(Boolean); }
/* the town's own city, in the parking lot's metres. Three middles (which way from the pole star, how wide, how tall): the high one stands behind the arcade, and nothing is nearer than a few streets */
const MID = [[.36, .20, 1], [-1.75, .42, .52], [2.45, .36, .60]], HERE = [2, 28];
function town(W, from = [0, 0], few = false, dress) { const by = SHAPES.map(() => []), rn = (() => { let s = 90211; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  for (const [R, gap, p] of [[165, 47, .60], [215, 50, .62], [275, 54, .62], [345, 60, .60], [430, 70, .62]]) { const n = Math.round(TAU * R / gap), a0 = rn(); for (let i = 0; i < n; i++) { const a = (i + a0 + (rn() - .5) * .45) / n * TAU, r = R + (rn() - .5) * 34, w = 19 + rn() * 19, d = 19 + rn() * 19, k0 = rn(), k1 = rn(), k2 = rn(), k3 = rn(), k4 = rn(); let up = 0; for (const [m, wide, k] of MID) { const q = Math.abs(((a - m + Math.PI * 3) % TAU) - Math.PI); up = Math.max(up, k * Math.exp(-q * q / (wide * wide))); }
    if (k0 > p + up * .4) continue; const h = 24 + R * .085 + k1 * 30 + up * (R - 120) * (.22 + .52 * k2) + (k3 > .92 ? 34 : 0), sh = suits(h, k4, k3); by[few ? [0, 1, 0, 1, 0, 5, 6, 0, 8][sh] : sh].push(tower(from[0] + HERE[0] + Math.sin(a) * r, from[1] + HERE[1] + Math.cos(a) * r, w, d, h, Math.floor(k4 * 4) * Math.PI / 2 + (k2 - .5) * .5, Math.round(k2 * 997))); } }
  return build(W, by, dress); }
return { CODE, SHAPES, tower, suits, build, town };
})();
