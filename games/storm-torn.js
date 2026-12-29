'use strict';
/* What the wind takes before the storm is there. Nothing waits for the wall: every thing of the land gives way to the wind at its own place, in steps, and what comes loose is drawn in towards the storm, round it and up it.
   Two halves that belong together:
   StormTorn.make({ st, twister, say, each }) looks after the things of the land once a picture (torn.step(things)). A thing's structure goes in four quarters; each has a wind at which it begins (WEAK, metres a second, the same wind that pushes the truck) and a time it takes. What was begun is written down once and never changes,
     so nothing that flies ever jumps: t.torn = { at: when the first quarter began, gone: quarters that flew away long ago, n: quarters begun, from: [seconds after at], long: [index into LONG] }. t.hit is what it always was: now it is broken, one can drive through it.
   StormTorn.lay(list, t, now) hands that over inside the eight numbers a thing has on the card, StormTorn.GLSL reads it there: each piece knows when its own turn is. */
globalThis.StormTorn = globalThis.StormTorn || (() => {
const cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, frac = v => v - Math.floor(v), TAU = Math.PI * 2;
/* how long a quarter may take (seconds) */ const LONG = [0, .25, .5, .8, 1.2, 1.7, 2.3, 3.2];
/* the wind (m/s) at which each quarter of a thing begins to go. One number: it goes as a whole. Sixty metres before a strong storm it blows with 36, thirty before it with 50, ten before it with 66, at its wall with 80; a truck of three tons begins to slide at 38 and is lifted at 85 */
const WEAK = {
  house: [35, 43, 51, 60], barn: [34, 41, 48, 56], shed: [32, 37, 43, 49], shop: [35, 42, 50, 58], chapel: [35, 42, 50, 59], motel: [35, 42, 50, 58], stall: [30, 34, 38, 43], billboard: [36, 43, 50, 57], silo: [42, 50, 57, 64], bin: [40, 47, 54, 61], tower: [46, 54, 61, 68], windpump: [38, 45, 52, 59],
  tree: [26, 34, 44, 57], pole: 58, fence: 44, post: 56, sign: 40, limit: 43, shield: 43, curve: 43, miles: 45, town: 47, forsale: 38, mailbox: 46, washing: 27, bale: 52, stack: [34, 40, 47, 55], junk: 46, wagon: 60, tractor: 68, wreck: 63, propane: 62, fueltank: 58, grave: 76, sedan: 62, pickup: 64, chaser: 65, truck: 66, bush: [32, 40, 48, 57], pump: 66, feeder: 50, garden: [33, 40, 48, 56], other: 50 };
/* and so do these shapes of the new land */ const SHAPE = { barrels: 45, fridge: 54, kennel: 46, tyres: 48, plough: 70, harrow: 66, feeder: 52, tank: 57, woodpile: [40, 46, 52, 58], stones: 90, gate: 47, fen_wood: 45, fen_steel: 50, fen_low: 42, fen_board: 40, fen_rail: 43, plot: 38, supper: 40, dea1: [32, 38, 44, 50], dea2: [32, 38, 44, 50], pop1: [25, 33, 42, 54], pop2: [25, 33, 42, 54], pop3: [25, 33, 42, 53], lom1: [26, 34, 43, 54], ced1: [34, 42, 51, 62], ced2: [34, 42, 51, 61] };
const strength = t => (t.m && SHAPE[t.m]) || WEAK[t.a.startsWith('tree') ? 'tree' : t.a] || (t.a.startsWith('tree') ? WEAK.tree : WEAK.other);
/* how hard it blows at the wall (the same number the card gets, rooms/storm-funnel.js) */ const speedOf = S => S.k.wind * Math.sqrt(S.power);
const q256 = v => Math.round(v * 256) / 256;

/* A wide storm reaches farther than a thin one, but by its breadth alone it would empty the fields half a minute before it comes, and a thin one would leave every house whole until it stands in it: both nearer to the middle kind. And nobody loses his roof more than some seven seconds before the wall */
const reach = (S, d, sp) => { const R = Math.max(S.foot, 2), q = R > 26 ? 26 + (R - 26) * .3 : R < 14 ? 14 : R, m = Math.max(d, 0), far = cl(sp, 10, 20) * 7; return Math.pow(q / (q + m) * (R + m) / R, .65) * ss(far * 1.25, far * .7, m) + .35 * ss(12, 0, d); };
/** o: { st (the land's state: time), twister() (the storm), begun(t, quarter, wind, d): a quarter of something begins to go, broke(t, wind, d): now it is broken } */
function make(o) { const { st } = o;
  /** where the storm will blow on this in a second, if it comes faster than storms do */
  function step(things, dt) { const S = o.twister(); if (S.up < .3) return; const now = st.time, sp = Math.hypot(S.vx, S.vy), far = 60 + S.foot * 3.4 + sp; for (const t of things) { if (t.firm || t.a === 'ox') continue; const T = t.torn; if (t.hit >= 0 && (!T || T.n >= 4 || t.ran != null)) continue; const dx = t.x - S.x, dy = t.y - S.y; if (dx > far || dx < -far || dy > far || dy < -far) continue;
      const lead = sp > 14 ? cl((dx * S.vx + dy * S.vy) / (sp * Math.max(Math.hypot(dx, dy), 1)), 0, 1) * (sp - 14) * .9 : 0, l = Math.hypot(dx, dy) || 1, k = Math.max(0, l - lead) / l, w = S.wind(S.x + dx * k, S.y + dy * k, t.a.startsWith('tree') ? 5 : 2.5), /* (the side that blows against the storm's own way is the weaker one, but not by all of it: there, too, nothing waits for the wall) */ V = Math.hypot(w[0] - S.vx * .7, w[1] - S.vy * .7) * Math.min(1, S.up * 1.4) * reach(S, l * k - S.foot, sp), W = strength(t), one = typeof W === 'number'; if (V < 24) continue;
      const a = frac(t.sd * 7.13 + .37), b = frac(t.sd * 23.7 + t.x * .013), tough = .90 + .22 * a; if (T && now - T.at > 15.4 && T.n < 4) { /* the wind fell off, and what had come loose is long gone: the rest begins anew when it blows again */ if (V >= W[T.n] * tough) { t.torn = null; } else continue; }
      let Q = t.torn, n = Q ? Q.n : T ? T.n : 0; const need = i => (one ? W : W[i]) * tough * (i ? .97 + .06 * frac(b * (i + 3) * 5.7) : 1); if (V < need(n)) continue;
      if (!Q) { Q = t.torn = { at: now, gone: n, n, from: [0, 0, 0, 0], long: [0, 0, 0, 0], a: Math.atan2(dx, dy), v: V }; }
      if (one) { for (let i = 0; i < 4; i++) { Q.from[i] = i * (t.a === 'fence' ? .25 : 0); Q.long[i] = t.a === 'fence' ? 1 : 1 + (b > .5); } Q.n = 4; }
      else while (n < 4 && V >= need(n)) { /* it takes as long as the storm needs until the next quarter's wind is there */ const more = n < 3 ? need(n + 1) - V : 10, R = Math.max(S.foot, 2), at = v => R * Math.pow(Math.max(1, speedOf(S) / v), 1.54), way = n < 3 ? Math.max(0, at(V) - at(need(n + 1))) : 9, secs = cl(way / Math.max(sp, 7), .3, 3.2) * (.85 + .4 * b); let i = 1; while (i < 7 && LONG[i] < secs * .93) i++; const last = n > Q.gone ? Q.from[n - 1] + LONG[Q.long[n - 1]] * .55 : 0, f = Math.max(now - Q.at, last); Q.from[n] = n === Q.gone ? 0 : Math.ceil(f * 4) / 4; Q.long[n] = more <= 0 || n === 3 && t.a.startsWith('tree') ? Math.min(i, 2) : i; Q.n = ++n; if (o.begun) o.begun(t, n - 1, V, l - S.foot); }
      if (Q.n >= 4 && t.hit < 0) { t.breaks = Q.at + Q.from[3]; } }
    /* it is broken when its last quarter goes */ for (const t of things) if (t.breaks != null && now >= t.breaks) { t.breaks = null; if (t.hit < 0) { t.hit = now; const l = Math.hypot(t.x - S.x, t.y - S.y); if (o.broke) o.broke(t, l - S.foot); } } }
  return { step }; }

/** the eight numbers: x, y, z, yaw + the storm's side; size + 4 (how long the quarters take, which are gone), age, chance (64 kinds of it) + when the quarters begin, kind */
/* what has walls gives them back in two halves: a second one of it is drawn as long as it flies, which shows only the ends that the first one lost (HALF) */ const HALF = 16384, WALLS = new Set(['house', 'barn', 'shed', 'shop', 'chapel', 'motel', 'stall', 'billboard', 'store']);
function lay(L, t, now, far2 = 0) { const Q = t.torn, n = L.length, sd = L[n - 2]; if (!(sd < 1)) return; const s = Math.floor(sd * 64) / 64; L[n - 2] = s; if (!Q || t.ran != null || Q.n < 4 && far2 > 25600 && t.a.startsWith('tree')) return; /* (a tree far away: its picture is good enough until it breaks) */ let X = Q.gone * 4096, Z = 0; for (let i = Q.gone; i < 4; i++) { X += (i < Q.n ? Q.long[i] : 1) * 8 ** i; const j = i - Q.gone; if (j > 0) Z += (i < Q.n ? cl(Math.round(Q.from[i] * 4), 0, 62) : 63) * 64 ** (j - 1); }
  L[n - 5] = frac(L[n - 5] / TAU) * TAU + TAU * (1 + Math.floor(frac(Q.a / TAU) * 64)); L[n - 4] = q256(Math.min(L[n - 4], 3.99)) + 4 * X; L[n - 3] = now - Q.at; L[n - 2] = s + Z; if (WALLS.has(t.a) && far2 < 48400 && now - Q.at < 15) L.push(L[n - 8], L[n - 7], L[n - 6], L[n - 5], L[n - 4] + 4 * HALF, L[n - 3], L[n - 2], L[n - 1]); }

/* ---------- on the card ---------- */
const NAMES = `layout(location = 6) in vec4 iA_; layout(location = 7) in vec4 iB_;
#define iA vec4(iA_.xyz, mod(iA_.w, 6.28318531))
#define iB vec4(mod(iB_.x, 4.), iB_.y, iB_.x >= 4. ? fract(iB_.z) : iB_.z, iB_.w)
`;
/* leaf_: for a tree's leaves a chance of their own (below 0: it is wood); ft_: how long this piece flies already (below 0: it holds); wood_: how long its trunk is gone */
const GLSL = NAMES + `
vec3 turnBy(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k, v)*s + k*dot(k, v)*(1. - c); }
float leaf_ = -1., ft_ = -1., wood_ = -1.;
/* the other half of a wall: it has another way to fly */ bool half_(){ return iB_.x >= 65536.; }
const float LONG_[8] = float[8](0., .25, .5, .8, 1.2, 1.7, 2.3, 3.2);
float blowAt(vec2 p){ float r = max(length(p - fa.xy), .1), R = max(fg.x, 1.); return fs.x*1.04*(r > R ? pow(R/r, .65) : r/R); }
/* how long ago the turn of a part came (s: 0 the first to go, 1 the last) */
float due(float s){ float age = iB_.y; if (age < 0. || iB_.x < 4.) return -1.; int X = int(iB_.x*.25), Z = int(floor(iB_.z)), F = (X >> 12) & 3, j; s = clamp(s, 0., .999)*4.; j = int(s); if (j < F) return 99.; int n = j - F; float a = n == 0 ? 0. : float((Z >> (6*(n - 1))) & 63)*.25; if (a > 15.6) return -1.; return age - a - fract(s)*LONG_[(X >> (3*j)) & 7]; }
/* when the turn of this piece is: tiles and roof first, the walls last; of a tree the leaves, then twigs, then limbs, the trunk at the end */
float flown(vec3 c, float sd, float top){ float age = iB_.y, kind = iB_.w; if (age < 0. || kind == 9. || kind == 6.) return -1.; float g = h1(vec2(sd*91.7, iB.z*13.1)), hi = clamp(c.z/max(top, .1), 0., 1.); int X = int(iB_.x*.25), Z = int(floor(iB_.z));
  if (kind > 6.5) return age; if (X == 0) return kind == 3. || kind == 4. ? age - .2 : age - g*1.3 - (1. - hi); int F = (X >> 12) & 3;
  if (kind == 1. && F < 4) { int n = 3 - F; float a = n == 0 ? 0. : float((Z >> (6*(n - 1))) & 63)*.25; wood_ = a > 15.6 ? -1. : age - a; }
  float s = kind == 3. ? 0. : kind == 5. ? g : kind == 1. ? (abs(sd - .5) < .006 ? .999 : .40 + .59*g) : .35*g + .65*(1. - hi); if (leaf_ >= 0.) s = leaf_; return due(s); }
vec3 stand(vec3 p, vec3 c, float sd, float top, inout vec3 n, out float fly){ fly = 0.; float cy = cos(iA.w), sy = sin(iA.w); mat2 Y = mat2(cy, sy, -sy, cy); vec3 q = p*iB.x, m = c*iB.x; float age = iB.y, kind = iB.w; vec3 base = iA.xyz;
  if (kind == 4.) { float a = time*(3.5 + 5.*gust); float ca = cos(a), sa = sin(a); q.xz = mat2(ca, sa, -sa, ca)*q.xz; n.xz = mat2(ca, sa, -sa, ca)*n.xz; if (age > 0.) { m = vec3(0.); } }
  q.xy = Y*q.xy; m.xy = Y*m.xy; n.xy = Y*n.xy; vec2 wd = normalize(tw.xy - base.xy + .01); float pull = min(1.4, 230./max(80., length(tw.xy - base.xy)));
  if (kind == 1.) { float z = max(q.z, 0.)/9.; vec2 b = (wd*1.1 + vec2(-.25, .5))*z*z*(.35 + 2.1*pull)*(.6 + .4*sin(time*2.1 + iB.z*20.) + .22*sin(time*5.3 + q.z)); q.xy += b; m.xy += b; }
  if (kind == 6.) { vec3 ax = normalize(h3(iB.z*77.) - .5 + .001), c0 = vec3(0., 0., top*.5); float a = time*(.9 + 2.2*h1(vec2(iB.z, 4.))) + iB.z*20.; n = turnBy(n, ax, a); fly = 1.; return base + turnBy(q - c0, ax, a); }
  /* a pole leans with the wind, and so does whatever stands on one leg */
  float V_ = blowAt(base.xy); vec2 e_ = (base.xy - fa.xy)/max(length(base.xy - fa.xy), .1), wy_ = normalize(vec2(-e_.y, e_.x) - .28*e_); if (kind == 2. && V_ > 20.) { float a = leanOf(V_, iB.z, time); vec3 ax = vec3(-wy_.y, wy_.x, 0.); q = turnBy(q, ax, a); m = turnBy(m, ax, a); n = turnBy(n, ax, a); }
  float t = flown(c, sd, top); ft_ = t; if (half_()) { if (t <= 0.) return vec3(base.xy, -60.); sd = fract(sd*.731 + .37); }
  /* still there, and it feels it: tin bangs, doors and boards rattle, whatever stands free rocks on its foot */
  if (t <= 0.) { if (kind == 9. || kind == 4. || kind == 2.) return base + q; float k = smoothstep(30., 62., V_); if (k > 0. && kind == 3.) { float a = k*k*(.05 + .11*abs(sin(time*(3.1 + 2.*iB.z) + iB.z*40.))*(.5 + .5*sin(time*1.7 + iB.z*9.))); vec3 ax = vec3(-wy_.y, wy_.x, 0.); vec3 h = vec3(wy_*(.8*iB.x), 0.); q = turnBy(q - h, ax, a) + h; n = turnBy(n, ax, a); return base + q; }
    if (k > 0. && kind != 1.) { float hi = clamp(c.z/max(top, .1), 0., 1.), so = age < 0. ? 0. : exp(t*2.2), f = 19. + 16.*fract(sd*37.); q += (vec3(wy_, .5)*(.5 + .5*sin(time*f + sd*40.)) + vec3(0., 0., .5*cos(time*f*1.3 + sd*60.)))*(.022*k*hi + .10*so*(kind == 5. ? .4 : 1.)); } return base + q; }
  if (kind == 1. && leaf_ < 0. && abs(sd - .5) < .006) { float a = min(1.45, t*t*.9); vec3 ax = normalize(vec3(-wd.y, wd.x, 0.)); n = turnBy(n, ax, a); return base + turnBy(q, ax, a); }
  if (kind == 2. && c.z < 3.2) return base + q; if (t > 90.) { fly = 1.; return base - vec3(0., 0., 60.); }
  float g = h1(vec2(sd*91.7, iB.z*13.1)), g2 = h1(vec2(sd*17.3, iB.z*71.9)), g3 = h1(vec2(sd*53.9, iB.z*37.1)), soft = smoothstep(0., .22, t);
  if (kind == 5.) q = mix(m, q, mix(1., length((p - c).xy) > .8 ? .11 : .8, soft)); if (kind > 6.5 && abs(top - 7.012) < .004 && min(abs(c.y - 1.75), abs(c.y - 5.25)) < .3) return vec3(base.xy, -60.);
#ifndef TWIG
  if (kind == 1. && m.z > 2.) q = mix(m, q, mix(1., .36, soft));
#endif
  fly = 1.; vec3 ax = normalize(h3(sd*31.3 + iB.z*7.) - .5 + .001), l = q - m; /* no wall flies as flat as a table: it folds in the middle */ if (kind == 0.) { float s_ = l.x + l.y, r_ = length(l); l += normalize(n + .001)*r_*(.10 + .26*g3)*smoothstep(.8, 3.5, r_)*soft*(s_ > 0. ? 1. : .7); } float sp = 2.5 + 6.*g2, heavy = kind == 3. ? 1. : 0.; vec3 w0 = base + m, w; vec2 v0 = w0.xy - fa.xy; float R0 = length(v0), a0 = atan(v0.x, v0.y), Rf = max(fg.x, 3.);
  /* where the storm stood when this came loose (its side is written down, so that nothing on the ground turns round with a storm that walks on) */ float aw = iB_.x >= 4. ? (floor(iA_.w/6.28318531) - .5)*(6.28318531/64.) : a0;
  if (kind < 6.5 && (heavy > .5 || g > .27)) { /* drawn in: low over the ground at first, faster and faster, then round the storm and up its wall. Most of it ends in the dust, some circles wider */
    float Rt = Rf*mix(.80, 1.30, g2) + 2. + (g3 > .72 ? 10. + 34.*g2 : 0.), T = clamp((max(R0, Rt + 2.) - Rt)/(10. + 8.*g3), .7, 5.), u = t/T, e = 1. - exp(-u*sqrt(u)*1.3), climb = t*e*e*(8. + 17.*g2)*(1. - .35*heavy), z = w0.z*mix(1., .55, e) + climb + (1. - e)*(1. - exp(-2.2*t))*(.5 + 2.6*g3*g3); z = max(z, .15 + .3*g2); Rt += max(girth(z) - girth(0.), 0.)*mix(.80, 1.05, g3);
    float R = mix(max(R0, Rf*.6), Rt, e), s_ = (15. + 17.*g3)*(t - (1. - exp(-1.3*t))/1.3)*(1. - .3*heavy), da = mod(a0 - aw + 3.14159265, 6.28318531) - 3.14159265, a = aw + da*(1. - e) - s_/max(R, 12.);
    w = vec3(fa.xy + (axis(z) - axis(0.))*e + vec2(sin(a), cos(a))*R, z); float lost = smoothstep(11., 16., t + g2*3.); l *= 1. - lost; float an = (t - (1. - exp(-1.6*t))/1.6)*sp*mix(1., .35, heavy); l = turnBy(l, ax, an); n = turnBy(n, ax, an); }
  else { vec2 er = vec2(sin(aw), cos(aw)), dr = normalize(vec2(-er.y, er.x) - .45*er); vec3 v = vec3(dr*(8. + 20.*g2), 2.5 + 8.*g2);
    if (kind > 6.5) { float hd = (kind - 7.)*6.98132; dr = vec2(sin(hd), cos(hd)); v = vec3(dr*(5. + 10.*g2) + vec2(dr.y, -dr.x)*(g - .5)*9., 1.5 + 4.5*g2*g); }
    float tl = (v.z + sqrt(v.z*v.z + 2.*9.81*max(w0.z - .1, 0.)))/9.81, tt = min(t, tl); w = w0 + v*tt; w.z = max(.06, w0.z + v.z*tt - 4.905*tt*tt); float a = tt*sp; l = turnBy(l, ax, a); n = turnBy(n, ax, a); float down = smoothstep(tl - .15, tl + .05, t); l.z *= mix(1., .40, down); n = normalize(vec3(n.xy, n.z*mix(1., 2.5, down))); w.z += .09*down; /* (it lies on the earth, one end propped up; sunk into it by a hand it was pale paint without thickness or shadow) */ }
  /* nothing flies through the lens */ l *= smoothstep(1.2, 6.5, length(w - cam)); return w + l; }
`;
/* how far a pole leans: the wires hang on it, so the same sum stands here twice */
const LEAN = `float leanOf(float V, float sd, float t){ float k = smoothstep(26., 64., V); return k*(.05 + .16*fract(sd*17.3)) + .018*k*sin(t*2.1 + sd*30.); }\n`;
const leanOf = (V, sd, t) => { const k = ss(26, 64, V); return k * (.05 + .16 * frac(sd * 17.3)) + .018 * k * Math.sin(t * 2.1 + sd * 30); };
/** the top of a pole, how far it has gone: [x, y, z] to add (high: metres above its foot) */
function top(S, t, high, now) { const dx = t.x - S.x, dy = t.y - S.y, r = Math.max(Math.hypot(dx, dy), .1), R = Math.max(S.foot, 1), V = speedOf(S) * 1.04 * (r > R ? Math.pow(R / r, .65) : r / R); if (!(V > 20)) return [0, 0, 0]; const ex = dx / r, ey = dy / r; let wx = -ey - .28 * ex, wy = ex - .28 * ey; const l = Math.hypot(wx, wy), a = leanOf(V, Math.floor(t.sd * 64) / 64, now); return [wx / l * Math.sin(a) * high, wy / l * Math.sin(a) * high, (Math.cos(a) - 1) * high]; }
/* Boards, not cardboard: what is bigger than a man breaks as it goes, board by board, at another place in every row; beams break short. The shaders of what stands (houses, barns, fences) get the piece's middle and how long it flies (Cf), and leave out what broke off */
const CUT = `
in highp vec4 Cf; void torn_(){ if (abs(Cf.w) < .001) return; bool two = Cf.w < 0.; float t = abs(Cf.w), k = smoothstep(0., .45, t); vec3 d = O - Cf.xyz; vec2 s = floor(Cf.xy*8. + .5)*.37 + floor(Cf.z*8. + .5)*1.7; float e = h1(s + 3.1), e2 = h1(s + 7.7), row = floor(O.z/.19), a = h1(vec2(row, e*61.)), b = abs(fract(O.z/.063) - .5), u = d.x + d.y, w = mix(12., .75 + 1.0*e + 1.15*a*a + .22*b, k), at = (e2 - .5)*1.1*k, h = mix(9., 1.0 + 1.5*h1(s + 5.3) + .35*h1(vec2(floor(u/.24), e*17.)), k);
  if (two) { if (u - at < w + .06 || abs(d.z) > h + .5) discard; } else if (abs(u - at) > w || abs(d.z) > h) discard; if (k > .5) { float x = u/(1.1 + 1.7*a) + a*9., q = h1(vec2(row + e*40., floor(x))); if (q < .085 && abs(fract(x) - .5) < .2 + 3.*q) discard; } }
`, SPLIT = src => { const [v, f] = src; if (!v.includes('W_ = stand(p, c, aP.w, top_, N, fly);') || !f.includes('void main(){') || !v.includes('uniform vec4 lo; uniform float top_;') || !/in vec3 W_, N, O;/.test(f)) return src; const i = f.lastIndexOf('void main(){'); /* (it is declared before the land's own part: the people at home are made of what stands in front of that, and never set it, so it is nothing there) */ return [v.replace('uniform vec4 lo; uniform float top_;', q => 'out highp vec4 Cf;\n' + q).replace('W_ = stand(p, c, aP.w, top_, N, fly);', q => q + ' Cf = vec4(c, (iB.w == 0. || iB.w > 6.5 && iB.w != 9.) && fly > .5 && ft_ > 0. && ft_ < 90. ? (half_() ? -ft_ : ft_) : 0.);'), f.slice(0, i) + CUT + 'void main(){ torn_();' + f.slice(i + 12)]; };
return { make, lay, top, SPLIT, GLSL: GLSL.replace('vec3 stand(', () => LEAN + 'vec3 stand('), NAMES, WEAK, SHAPE, LONG, strength };
})();
