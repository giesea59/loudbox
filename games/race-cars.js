'use strict';
/* The cars of Street race: built in Blender (loudbox-2/games3d/race_shape.py, race_coupe.py, race_fleet.py), one small file for each. Every bit of a car says what it's made of in its vertex color; the shader
   here does the rest: metallic paint under clear coat with the street mirrored in it (RaceTown.ROUND), the lamps sliding over it, drops of rain, lamps that work.
   const C = await RaceCars.load(W, T, base); const look = C.make('coupe', 'copper'); every picture: C.add(look, car, how far the camera is). */
const RaceCars = (() => {
/* each paint: its name, the color, the dark trim, and what goes with it: stripes, a roof, a lower half */
const COLORS = { copper: ['Copper', [.62, .16, .035], [.02, .02, .022], [.56, .47, .36]], ice: ['Ice blue', [.16, .34, .46], [.03, .03, .032], [.62, .64, .66]], pearl: ['Pearl', [.66, .62, .55], [.02, .02, .022], [.22, .018, .024]], plum: ['Plum', [.17, .025, .14], [.02, .02, .022], [.55, .44, .40]], moss: ['Moss', [.05, .13, .055], [.02, .02, .022], [.58, .42, .18]], night: ['Night blue', [.012, .035, .14], [.02, .02, .022], [.50, .53, .58]], sun: ['Sunflower', [.72, .36, .02], [.02, .02, .022], [.022, .022, .025]], ink: ['Graphite', [.045, .048, .055], [.02, .02, .022], [.60, .15, .03]], cherry: ['Cherry', [.42, .012, .018], [.02, .02, .022], [.58, .53, .46]] };
/* how each car wears its second color. 1: two stripes from nose to tail, 2: the roof, 3: the lower half, 4: one stripe off the middle, 5: three lines along the side; then where it begins */
const KINDS = ['coupe', 'hatch', 'muscle', 'wedge', 'saloon', 'truck'], DRESS = { coupe: [0, 0], hatch: [2, 1.262], muscle: [1, .15], wedge: [4, .30], saloon: [3, .50], truck: [5, .96] };
/* the second color: where the paint has it, with an edge as sharp as the picture allows */
const WORN = `uniform vec3 paintC; uniform vec2 dress;
float worn(vec3 o){ if (dress.x < .5) return 0.; vec3 w = fwidth(o)*.75 + 1e-4; if (dress.x < 1.5) return smoothstep(-w.x, w.x, .085 - abs(abs(o.x) - dress.y)); if (dress.x > 3.5 && dress.x < 4.5) return max(smoothstep(-w.x, w.x, .10 - abs(o.x + dress.y)), smoothstep(-w.x, w.x, .014 - abs(o.x + dress.y - .145)));
  if (dress.x < 2.5) return smoothstep(-w.z, w.z, o.z - dress.y); if (dress.x < 3.5) return 1. - smoothstep(-w.z, w.z, o.z - dress.y + .012*o.y); vec3 g = cross(dFdx(o), dFdy(o)); float s = o.z - dress.y; return max(max(smoothstep(-w.z, w.z, .030 - abs(s)), smoothstep(-w.z, w.z, .017 - abs(s + .075))), smoothstep(-w.z, w.z, .010 - abs(s + .125)))*smoothstep(.45, .7, abs(g.x)*inversesqrt(dot(g, g) + 1e-20)); }
`;
/* what each kind of bit is made of: color; how rough, how much metal, how much clear coat */
const STUFF = [[.3, .01, .016, .34, 0, 1], [.008, .008, .009, .08, 0, .6], [.018, .018, .019, .55, 0, 0], [.55, .53, .5, .24, 1, 0], [.013, .013, .013, .72, 0, 0], [.02, .02, .021, .75, 0, 0], [.10, .004, .005, .2, 0, .6], [.55, .55, .56, .15, .6, .4], [.35, .12, .01, .2, 0, .6], [.03, .03, .032, .8, 0, 0], [.12, .13, .15, .8, 0, 0], [.75, .73, .68, .2, 0, 1], [.01, .01, .012, .05, 0, 1], [.72, .72, .68, .4, 0, 0], [.02, .03, .05, .5, 0, 0], [.8, .8, .8, .08, 1, 0], [.35, .34, .33, .3, 1, 0], [.55, .20, .02, .35, 0, .6], [.02, .02, .022, .3, 0, 1], [.006, .006, .006, .8, 0, 0], [.9, .95, 1, .5, 0, 0], [.6, .6, .62, .03, 0, 1], [.1, .004, .005, .04, 0, 1], [.012, .014, .015, .03, 0, 1], [.8, .8, .8, .3, 1, 0], [.16, .16, .17, .28, 1, 0]];
const LIGHT = `uniform vec3 KB[26], KP[26], paintA, paintB, helm; uniform float brakeL, lampL, turnL, rainy, self, rush, run;
/* the light of the nearest street lamps, straight from them */
vec3 lampE(vec3 p, vec3 n){ vec3 c = vec3(0.); for (int i = 0; i < 6; i++){ vec3 l = lampP[i].xyz - p; float d2 = dot(l, l); l *= inversesqrt(d2); c += lampC[i]*.46*max(l.z, 0.)*max(dot(n, l)*.92 + .08, 0.)/(d2 + 2.); } return c; }
/* the nearest signs, with sharp edges: they slide over the paint as you pass. And what the wet road under the car gives back of the street, for all that looks down */
uniform vec4 neoP[5]; uniform vec3 neoC[5]; vec3 neonIn(vec3 p, vec3 d, float w){ vec3 c = vec3(0.); for (int i = 0; i < 5; i++){ vec3 l = neoP[i].xyz - p; float t = dot(l, d); if (t < .5) continue; vec3 o = d*t - l; float s = w*t + .03, q = max(length(o.xy) - neoP[i].w*.38, abs(o.z) - neoP[i].w); c += neoC[i]*(1. - smoothstep(-s*.5, s, q))*.4/(.4 + s*s); } return c; }
vec3 wetIn(vec3 p, vec3 d, float lod){ float k = 1. + d.z; return around(p, vec3(d.xy, .03 - d.z), lod)*(.06 + .74*k*k*k); }
`;
const BODY = town => `${town.ROUND}${LIGHT}${WORN}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ int k = int(C.r*255. + .5); vec3 v = eye - P; float dist = length(v); v /= dist; vec3 n = s.n, nc = n, b = k == 0 ? mix(paintA, paintC, worn(O)) : k == 18 ? paintB : k == 11 ? helm : KB[k], q = KP[k]; float ao = C.a, bead = 0., cv = 0.; if (k == 25){ b = mix(b, vec3(.62, .61, .6), C.g); q.x = mix(.3, .12, C.g); }
#ifndef LOW
  /* where the metal turns within one dot of the picture (a panel's rolled edge) its mirror is blurred by as much, or it sparkles */
  cv = min(length(fwidth(s.n)), .7);
  /* rain left on the paint: drops on what faces up. The faster it goes the longer they are drawn, and they creep back in jerks. One too small to be seen as a drop isn't drawn at all, so nothing glitters */
  if (q.z > .5 && rainy > 0. && dist < 9.){ float up = smoothstep(.45, .85, n.z)*rainy*(1. - smoothstep(4.5, 9., dist)); if (up > 0.) for (int j = 0; j < 2; j++){ float z = j == 0 ? 11. : 24., long_ = mix(1., j == 0 ? .20 : .30, rush); vec2 w = O.xy*z; float col = floor(w.x), hc = h1(vec2(col, 5. + float(j))); w.y = w.y*long_ + run*(.4 + hc)*long_*(j == 0 ? .8 : .5); vec2 i = vec2(col, floor(w.y)), f = fract(w) - .5; float px_ = length(fwidth(O.xy))*z, see = 1. - smoothstep(.07, .17, px_); if (see <= 0.) continue; float h = h1(i + float(j)*13.); if (h < .66) continue;
    float rad = mix(.10, .22, fract(h*7.7)); vec2 o = f - (vec2(h1(i + 3.1), h1(i + 7.7)) - .5)*vec2(.5, .4); o.y /= mix(1., 1.7, rush); o.x *= 1. + rush*smoothstep(0., -.3, o.y)*1.4; float d = length(o)/rad; if (d < 1.){ float g = up*see*(1. - smoothstep(.75, 1., d)); nc = normalize(nc + vec3(o/rad, 0.)*.75*g); bead = max(bead, g); } } }
#endif
  float nv = clamp(dot(n, v), .001, 1.), ncv = clamp(dot(nc, v), .001, 1.); vec3 r = reflect(-v, n), rc = reflect(-v, n), ir = around(P, n, 6.)*1.5 + lampE(P, n) + vec3(.012, .009, .014), c; ir += (around(P, vec3(n.xy*.4, .9), 6.)*.55 + lampE(P, vec3(0., 0., 1.))*.22)*(.5 - .5*n.z)*smoothstep(-.35, .4, ao); float low = smoothstep(-.9, -.1, r.z)*.45 + .55, spao = mix(ao, 1., .15)*mix(ao, 1., smoothstep(-.3, .5, r.z))*low;
  if (k == 0 || k == 18 && self > .5){ float fl = 1.;
#ifndef LOW
    { float w = length(fwidth(O))*420.; if (w < 1.){ vec3 g = floor(O*420.); fl = 1. + (h1(g.xy + g.z*7.) - .5)*.8*(1. - w); } }
#endif
    vec3 e0 = around(P, r, 3.2 + cv*3.)*2.6 + lampsIn(P, r, .22)*.34*fl;
#ifndef LOW
    if (r.z < 0.) e0 += wetIn(P, r, 3.6)*2.6;
#endif
    c = b*ir*ao*.9 + b*e0*(.35 + .65*nv)*spao*1.5; }
  else { vec3 f0 = mix(vec3(.04), b, q.y), F = f0 + (1. - f0)*pow(1. - nv, 5.)*(1. - q.x)*(1. - q.x*.5); c = b*(1. - q.y)*ir*ao + (around(P, r, .6 + q.x*7.5) + lampsIn(P, r, .04 + q.x*.6)*(1. - q.x*.7))*F*spao; }
  if (q.z > 0.){ float f = (.10 + .90*pow(1. - ncv, 4.2))*q.z; vec3 e = around(P, rc, cv*7.)*2.3 + lampsIn(P, rc, .016 + cv*.8);
#ifndef LOW
    e += neonIn(P, rc, .012 + cv*.8); if (rc.z < 0.) e += wetIn(P, rc, 2.2)*2.3;
#endif
    c = c*(1. - f) + e*f*mix(ao, 1., .25)*(smoothstep(-.9, 0., rc.z)*.45 + .55);
    /* a drop: a dark rim, the street upside down in it, and one soft light */
    if (bead > 0.){ vec3 rb = reflect(-v, nc); vec3 w = c*.62 + around(P, rb, 2.2)*(.07 + .5*pow(1. - ncv, 3.)) + min(lampsIn(P, rb, .16)*.05, vec3(.55)); c = mix(c, w, bead); } }
  if (k == 6) c += vec3(1., .022, .012)*(C.g < .7 ? 2.6 + 5.*brakeL : .30 + 15.*brakeL); if (k == 7) c += vec3(1., .95, .86)*(C.g < .7 ? 7.*max(lampL, .25) : 20.*lampL); if (k == 8) c += vec3(1., .35, .02)*6.*turnL; if (k == 20) c += vec3(.75, .88, 1.)*.35; if (k == 13) c += b*vec3(1., .93, .82)*.34*lampL;
  s.base = b; s.rough = max(q.x, .12); s.metal = q.y; s.ao = ao; s.coat = 0.; s.alpha = 1.; s.emis = c; }`;
const GLASS = town => `${town.ROUND}${LIGHT}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ int k = int(C.r*255. + .5); vec3 v = normalize(eye - P), n = s.n; if (dot(n, v) < 0.) n = -n; float nv = max(dot(n, v), .001), f = .045 + .955*pow(1. - nv, 5.), a = k == 23 ? .62 : k == 22 ? .55 : .10; vec3 t = k == 23 ? vec3(.004, .005, .006) : k == 22 ? vec3(.05, .001, .001)*(1. + 5.*brakeL) : vec3(.02), r = reflect(-v, n), e = around(P, r, .25) + lampsIn(P, r, .02);
  float al = a + (1. - a)*f; s.base = vec3(0.); s.rough = 1.; s.coat = 0.; s.alpha = al; s.emis = (t*(around(P, n, 6.) + .3) + e*f*mix(C.a, 1., .5)*1.15)/al; s.n = n; }`;
/* the same paint for the simple world: the soft light from all round and from the lamps is worked out at the corners and not at every dot, two lamps slide over it, no drops */
const BODY1_V = town => `const float PI = 3.14159265; ${town.ROUND}${LIGHT}out vec3 irr, kb, kp;
void bend(inout vec3 p, inout vec3 n, vec4 c){ int k = int(c.r*255. + .5); n = normalize(n); irr = around(p, n, 6.)*1.5 + lampE(p, n) + vec3(.012, .009, .014); irr += (around(p, vec3(n.xy*.4, .9), 6.)*.55 + lampE(p, vec3(0., 0., 1.))*.22)*(.5 - .5*n.z)*smoothstep(-.35, .4, c.a); kb = k == 0 ? paintA : k == 18 ? paintB : k == 11 ? helm : KB[k]; kp = KP[k]; if (k == 25){ kb = mix(kb, vec3(.62, .61, .6), c.g); kp.x = mix(.3, .12, c.g); } }`;
const BODY1 = town => `${town.ROUND}${WORN}uniform float brakeL, lampL, turnL, self; in vec3 irr, kb, kp;
vec3 pair(vec3 p, vec3 d, float w){ if (d.z < .02) return vec3(0.); vec3 c = vec3(0.); for (int i = 0; i < 2; i++){ vec3 l = lampP[i].xyz - p; float t = l.z/d.z, s = w*t; vec2 h = p.xy + d.xy*t - lampP[i].xy, a = vec2(cos(lampP[i].w), sin(lampP[i].w)), q = abs(vec2(dot(h, a), dot(h, vec2(-a.y, a.x)))) - vec2(.55, .20); c += lampC[i]*(1. - smoothstep(-s*.5, s, max(q.x, q.y)))*.3/(.3 + s*s*6.); } return c; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ int k = int(C.r*255. + .5); vec3 v = normalize(eye - P), n = s.n, b = k == 0 ? mix(kb, paintC, worn(O)) : kb, c; vec3 q = kp; float ao = C.a, nv = clamp(dot(n, v), .001, 1.); vec3 r = reflect(-v, n); float low = smoothstep(-.9, -.1, r.z)*.45 + .55, spao = mix(ao, 1., .15)*mix(ao, 1., smoothstep(-.3, .5, r.z))*low;
  if (k == 0 || k == 18 && self > .5) c = b*irr*ao*.9 + b*(around(P, r, 3.2)*2.6 + pair(P, r, .22)*.34)*(.35 + .65*nv)*spao*1.5;
  else { vec3 f0 = mix(vec3(.04), b, q.y), F = f0 + (1. - f0)*pow(1. - nv, 5.)*(1. - q.x)*(1. - q.x*.5); c = b*(1. - q.y)*irr*ao; if (q.x < .7) c += (around(P, r, .6 + q.x*7.5) + pair(P, r, .04 + q.x*.6)*(1. - q.x*.7))*F*spao; }
  if (q.z > 0.){ float f = (.10 + .90*pow(1. - nv, 4.2))*q.z; vec3 e = around(P, r, .0)*2.3 + pair(P, r, .02); c = c*(1. - f) + e*f*mix(ao, 1., .25)*(smoothstep(-.9, 0., r.z)*.45 + .55); }
  if (k == 6) c += vec3(1., .022, .012)*(C.g < .7 ? 2.6 + 5.*brakeL : .30 + 15.*brakeL); if (k == 7) c += vec3(1., .95, .86)*(C.g < .7 ? 7.*max(lampL, .25) : 20.*lampL); if (k == 8) c += vec3(1., .35, .02)*6.*turnL; if (k == 20) c += vec3(.75, .88, 1.)*.35; if (k == 13) c += b*vec3(1., .93, .82)*.34*lampL;
  s.base = b; s.alpha = 1.; s.emis = c; }`;
const GLASS1 = town => `${town.ROUND}uniform float brakeL; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ int k = int(C.r*255. + .5); vec3 v = normalize(eye - P), n = s.n; if (dot(n, v) < 0.) n = -n; float nv = max(dot(n, v), .001), f = .045 + .955*pow(1. - nv, 5.), a = k == 23 ? .62 : k == 22 ? .55 : .10; vec3 t = k == 23 ? vec3(.004, .005, .006) : k == 22 ? vec3(.05, .001, .001)*(1. + 5.*brakeL) : vec3(.02), r = reflect(-v, n); float al = a + (1. - a)*f; s.base = vec3(0.); s.alpha = al; s.emis = (t*.6 + around(P, r, .25)*f*mix(C.a, 1., .5)*1.15)/al; }`;
const UNDER = `uniform sampler2D under; uniform float dark, col; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float k = 1. - texture(under, vec2((U.x + col)/6., U.y)).r; vec2 e = abs(U - .5); k *= smoothstep(.5, .4, max(e.x, e.y)); s.base = vec3(0.); s.rough = 1.; s.emis = vec3(0.); s.alpha = k*dark; }`;
/* The bodies came out of Blender with straight sides and tails as wide as the wheels: seen from behind, where you see your own car all the time, that was a box. So each is
   bent into a rounder shape while it loads, every point by the same smooth rule. What the numbers say, in parts of the car's half width or in metres:
   tail: how much narrower it gets towards its end; bow: how far its corners come forward; tuck: how much narrower still at the bottom, where the tires show now; lift: how far the corners rise there;
   hips: how far the wings over the rear wheels stand out; waist: how far the doors go in; arch: how far the lid and the lamps drop at their ends; roof: how much narrower it is on top; nose: how far the front's corners go back */
const FORM = { coupe: { tail: .125, bow: .24, tuck: .14, lift: .07, hips: .055, waist: .040, arch: .085, roof: .07, nose: .07 }, hatch: { tail: .07, bow: .13, tuck: .10, lift: .05, hips: .050, waist: .035, arch: .035, roof: .05, nose: .04 }, muscle: { tail: .105, bow: .20, tuck: .13, lift: .06, hips: .060, waist: .045, arch: .065, roof: .06, nose: .10 },
  wedge: { tail: .110, bow: .22, tuck: .15, lift: .06, hips: .045, waist: .035, arch: .050, roof: .04, nose: .04 }, saloon: { tail: .060, bow: .15, tuck: .10, lift: .04, hips: .030, waist: .025, arch: .030, roof: .05, nose: .08 }, truck: { tail: .020, bow: .05, tuck: 0, lift: 0, hips: .010, waist: .020, arch: .015, roof: .035, nose: .04 } };
function bender(kind, D, wide) {
  const F = FORM[kind], { sqrt, abs, exp, min, max, hypot } = Math, st = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, bell = v => exp(-v * v), y0 = D.yr - D.r * .62, y1 = D.L[0], f0 = D.yf + D.r * .55, f1 = D.L[1], H = D.H;
  const round = (x, y, z, o) => { const X = x / wide, q = min(1.15, X * X), a = abs(X), end = st(y0, y1, y), low = 1 - st(.13 * H, .42 * H, z), high = st(.50 * H, .74 * H, z), front = st(f0, f1, y); let k = 1 - F.tail * end * sqrt(end) - F.tuck * low * end;
    k += q * (F.hips * bell((y - D.yr) / .62) * bell((z - .53 * H) / (.21 * H)) - F.waist * bell((y - .1) / .72) * bell((z - .43 * H) / (.24 * H))) - F.roof * st(.70 * H, H, z);
    o[0] = x * k; o[1] = y + F.bow * end * a * q - F.nose * front * a * q; o[2] = z + F.lift * low * end * q - F.arch * end * high * (q - .30); return o; };
  const pipes = (D.pipes || []).map(p => { const n = round(...p, []); return [p, n[0] - p[0], n[1] - p[1], n[2] - p[2]]; });   // an exhaust stays round: it moves as a whole
  return (x, y, z, o) => { for (const [p, a, b, c] of pipes) if (abs(x - p[0]) < .085 && abs(z - p[2]) < .085 && y < p[1] + .34 && hypot(x - p[0], z - p[2]) < .082) { o[0] = x + a; o[1] = y + b; o[2] = z + c; return o; } return round(x, y, z, o); };
}
/** bends a car file that was just read (h: what's in it, b: its bytes, base: where they begin), before the graphics card gets it. few: only the light copies, which is all a phone draws */
function shape(kind, h, b, base, few) {
  const bend = bender(kind, h.data, h.data.tr + .22), o = [0, 0, 0], u = [0, 0, 0], v = [0, 0, 0], w = [0, 0, 0], E = .004; for (const k of ['pipes', 'head', 'tail']) h.data[k] = (h.data[k] || []).map(p => bend(...p, []));
  for (const e of h.mesh) { if (!/^(car|glass|mid|small|tiny)$/.test(e.name) || few && /^(car|mid)$/.test(e.name)) continue; const S = e.stride, P = new Int16Array(b, base + e.v, e.vn * S / 2), N = new Int8Array(b, base + e.v, e.vn * S), m = e.lo.map((q, i) => (q + e.hi[i]) / 2), g = e.lo.map((q, i) => Math.max(1e-6, (e.hi[i] - q) / 2)), A = new Float32Array(e.vn * 3), lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < e.vn; i++) { const j = i * S / 2, x = P[j] / 32767 * g[0] + m[0], y = P[j + 1] / 32767 * g[1] + m[1], z = P[j + 2] / 32767 * g[2] + m[2]; bend(x, y, z, o); bend(x + E, y, z, u); bend(x, y + E, z, v); bend(x, y, z + E, w); if (e.name !== 'car' && N[i * S + 12] === 19) for (const q of [o, u, v, w]) q[0] *= .9; for (let c = 0; c < 3; c++) { A[i * 3 + c] = o[c]; if (o[c] < lo[c]) lo[c] = o[c]; if (o[c] > hi[c]) hi[c] = o[c]; u[c] -= o[c]; v[c] -= o[c]; w[c] -= o[c]; }
      /* the way it faces turns with it: across the two ways the surface runs */
      const n = i * S + 8, a = N[n], c = N[n + 1], d = N[n + 2], nx = (v[1] * w[2] - v[2] * w[1]) * a + (w[1] * u[2] - w[2] * u[1]) * c + (u[1] * v[2] - u[2] * v[1]) * d, ny = (v[2] * w[0] - v[0] * w[2]) * a + (w[2] * u[0] - w[0] * u[2]) * c + (u[2] * v[0] - u[0] * v[2]) * d, nz = (v[0] * w[1] - v[1] * w[0]) * a + (w[0] * u[1] - w[1] * u[0]) * c + (u[0] * v[1] - u[1] * v[0]) * d, l = 127 / (Math.hypot(nx, ny, nz) || 1); N[n] = Math.round(nx * l); N[n + 1] = Math.round(ny * l); N[n + 2] = Math.round(nz * l); }
    for (let i = 0; i < e.vn; i++) for (let c = 0; c < 3; c++) P[i * S / 2 + c] = Math.round(Math.max(-1, Math.min(1, (A[i * 3 + c] - (lo[c] + hi[c]) / 2) / Math.max(1e-6, (hi[c] - lo[c]) / 2))) * 32767); e.lo = lo; e.hi = hi; }
}
const I4 = () => new Float32Array(16), set = (m, r, f, u, p) => { m[0] = r[0]; m[1] = r[1]; m[2] = r[2]; m[3] = 0; m[4] = f[0]; m[5] = f[1]; m[6] = f[2]; m[7] = 0; m[8] = u[0]; m[9] = u[1]; m[10] = u[2]; m[11] = 0; m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; return m; };
async function load(W, T, base, kinds = KINDS) {
  const { mul } = Parlor, KB = new Float32Array(STUFF.flatMap(q => q.slice(0, 3))), KP = new Float32Array(STUFF.flatMap(q => q.slice(3))), under = W.tex(base + 'race-under.webp', { raw: true, clamp: true }), files = {}; await Promise.all(kinds.map(async k => { files[k] = await W.load(base + 'race-' + k + '.bin', (h, b, at) => shape(k, h, b, at, W.plain)); }));
  const pics = { rnd: T.pic.rnd }, body = { name: 'body', code: BODY(RaceTown), plain: BODY1(RaceTown), vplain: BODY1_V(RaceTown), pics, fixed: { KB, KP }, u: { rainy: 1, self: 0 } }, wheel = { ...body, name: 'wheel' }, glass = { name: 'glass', code: GLASS(RaceTown), plain: GLASS1(RaceTown), pics, blend: true, u: {} }, dark = { name: 'under', code: UNDER, plain: UNDER, pics: { under }, blend: true, push: -3, noFog: true, u: { dark: .94 } };
  const flat = W.mesh({ a: [-1.6, -3.2, .035, 1.6, -3.2, .035, 1.6, 3.2, .035, -1.6, 3.2, .035], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] });
  const cast = { ...dark, name: 'cast', push: -2, u: { dark: .5, col: 0 } }, SH = I4(), C = { files, ready: under.done, use: w => { W = w; }, mats: { body, wheel, glass, dark }, colors: COLORS };
  /** a car to look at: which one, which color, the driver's helmet */
  C.make = (kind, color, helm) => ({ kind, D: files[kind].data, M: files[kind].mesh, color, spot: T.spot(), base: I4(), body: I4(), w: [I4(), I4(), I4(), I4()], ground: { dark: .94, col: KINDS.indexOf(kind) }, u: { paintA: COLORS[color][1], paintB: COLORS[color][2], paintC: COLORS[color][3], helm: helm || [.75, .73, .68], dress: DRESS[kind], brakeL: 0, lampL: 1, turnL: 0, rush: 0, run: 0 } });
  /** one of each thing it's made of, for W.plan */
  C.kinds = () => { const m = files[kinds[0]].mesh; return [[m.mid, body], [m.midwheel, wheel], [m.glass, glass, false, { cast: false, mirror: false }], [flat, dark, false, { mirror: false }], [flat, cast, false, { mirror: false }]]; };
  const T1 = I4(), T2 = I4();
  /** puts it in the picture. c: { p, f (forward), r (right), n (up), pitch, roll, lift, steer, spin: [4], hop: [4], brake, lamp, s }, d: how far away, still: it stays sharp */
  C.add = (L, c, d, still) => { const D = L.D, S = Math.sin, K = Math.cos; T.place(L.spot, c.p, c.s); Object.assign(L.u, L.spot); L.u.brakeL = c.brake; L.u.lampL = c.lamp; L.u.rush = Math.min(1, Math.max(0, ((c.speed || 0) - 8) / 30)); L.u.run = ((c.far || 0) * .06) % 512; set(L.base, c.r, c.f, c.n, c.p); const cp = K(c.pitch), sp = S(c.pitch), cr = K(c.roll), sr = S(c.roll), h = .34;
    /* the body leans about a line a bit over the ground */
    set(T1, [cr, sr * sp, -sr * cp], [0, cp, sp], [sr, -cr * sp, cr * cp], [-sr * h, cr * sp * h, h + c.lift - cr * cp * h]); mul(L.base, T1).forEach((v, i) => { L.body[i] = v; }); const lod = W.plain ? (d < (c.me ? 11 : 8) ? 1 : 2) : d < (W.tier > 1 ? 15 : c.me ? 8.5 : 4.2) ? 0 : d < 62 ? 1 : 2, q = { u: L.u, still }, m = L.M, near = { u: L.u, still, mirror: false, cast: false }, mi = { u: L.u, only: 'mirror' }, sh = { u: L.u, only: 'shadow' }, both = (a, b, mat, M) => { if (lod) W.add(lod > 1 ? b[1] : b[0], mat, M, q); else { W.add(a, mat, M, near); W.add(b[0], mat, M, mi); W.add(b[0], mat, M, sh); } }; both(m.car, W.plain ? [m.small, m.tiny] : [m.mid, m.tiny], body, L.body); if (!lod || W.plain && lod < 2) W.add(m.glass, glass, L.body, { u: L.u });
    /* near: every bolt of it; its picture in the wet road and its shadow come from the lighter copy, like the whole car farther off */
    for (let i = 0; i < 4; i++) { const s = i & 1 ? 1 : -1, fr = i < 2, a = (fr ? c.steer : 0) + (s > 0 ? 0 : Math.PI), e = c.spin[i] * s, ca = K(a), sa = S(a), ce = K(e), se = S(e), at = [s * (fr ? D.tf : D.tr), fr ? D.yf : D.yr, D.r + c.hop[i]]; set(T1, [ca, sa, 0], [-sa, ca, 0], [0, 0, 1], at); if (!lod) { const cal = mul(L.base, T1); W.add(m.brake, wheel, cal, near); } set(T2, [ca, sa, 0], [-sa * ce, ca * ce, -se], [-sa * se, ca * se, ce], at); mul(L.base, T2).forEach((v, j) => { L.w[i][j] = v; }); both(m.wheel, [m.midwheel, m.tinywheel], wheel, L.w[i]); }
    W.add(flat, dark, L.base, { mirror: false, u: L.ground });
    /* the simple world has no shadow maps: the same soft patch once more, drawn out away from the nearest lamp */
    if (W.plain && d < 40) { const l = L.spot.lamp.p, x = l[0] - c.p[0], y = l[1] - c.p[1], z = Math.max(3, l[2] - c.p[2]), k = -.9 / z, far = Math.hypot(x, y), a = Math.min(1, Math.max(0, 1.5 - far / 22)); if (a > .02) { SH.set(L.base); SH[12] += x * k; SH[13] += y * k; const n = c.n, g = -(n[0] * x * k + n[1] * y * k) / n[2]; SH[14] += g; W.add(flat, cast, SH, { u: { dark: .62 * a, col: L.ground.col } }); } } };
  return C; }
return { load, shape, COLORS, KINDS, DRESS };
})();
