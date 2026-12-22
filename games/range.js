'use strict';
/* The driving range, for the Games tab. Two rendered views of one floodlit range at night (loudbox-2/games3d/range.py):
   games/range-tee-*.jpg, behind the golfer's bay on the tee line; games/range-field-*.jpg, high behind the tee, for the flight.
   Each has its lamps alone (-glow) and where the room's colors go (-mask). The golfer, the club, the ball and the pins are live.
   Pull down to take the club back (how far is how hard), hold while the ring grows to the gold one, then flick up through the
   ball: the pause at the bottom decides the contact (too quick is thin, too long is fat), the flick's lean decides the curve
   (lean right and it starts right and slices, left and it hooks). Driver, 5-iron or wedge. The ball flies in 3D with drag, lift
   from its backspin, sidespin and the wind, bounces and rolls; the camera follows it out and shows where it stopped.
   Three games of six balls each: Long drive (the longest that stops inside the grid), Target (points for landing on the greens at
   100/150/200/250 yards), Closest to the pin. The floodlights pulse on the kick; a ball struck as the song drops draws its trail.
   Alone, against the computer, two people on this phone, or a friend at the party. Needs games/parlor.js.
   x right, y down the range, z up; meters. The ball sits on the tee at the origin, on the deck (z = 0); the range is GZ below. */
const Range = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qRot, globe, lathe, crate, join, table, room, mul, lens } = Parlor, lookAt = Parlor.view, R = Math.random;
const CAMA = { eye: [.5, -5.6, 3.4], at: [0, 40, -6.6], up: [0, 0, 1], tx: .62, ty: .56 }, CAMB = { eye: [0, -40, 58], at: [0, 150, -2.4], up: [0, 0, 1], tx: .8, ty: .62 };
const GZ = -2.4, YD = .9144, FT = 3.281, RB = .0214, GR = 9.81, KD = .01872, CD = .235, HS = 1 / 240, FAST = 1.7, TEE = .045;
let BALLS = 6;
const gz = y => y < 3 ? 0 : y < 8.5 ? GZ * (y - 3) / 5.5 : GZ;
/* the greens: yards out, x, half width across (half length .8 of it), points for landing on it, its flag */
const GREENS = [[100, -9, 10, 10, [.75, .06, .05]], [150, 8, 12, 20, [.92, .92, .88]], [200, -6, 14, 30, [.08, .2, .75]], [250, 5, 16, 50, [.95, .72, .08]]].map(([yd, x, r, pts, c]) => ({ yd, x, y: yd * YD, rx: r, ry: r * .8, pts, c }));
const greenAt = (x, y) => { for (let i = 0; i < 4; i++) { const g = GREENS[i], u = (x - g.x) / g.rx, v = (y - g.y) / g.ry; if (u * u + v * v <= 1) return i; } return -1; };
/* clubs: top ball speed (m/s), launch (degrees), backspin (rpm), length (m) */
const CLUBS = [{ n: 'Driver', v: 75, la: 12, spin: 2600, len: 1.12 }, { n: '5-iron', v: 53, la: 16, spin: 5200, len: .97 }, { n: 'Wedge', v: 36, la: 31, spin: 8800, len: .89 }];
const MODES = [['drive', 'Long drive', 'The longest one that stops inside the lines'], ['target', 'Target', 'Points for landing on a green. The far ones pay more'], ['pin', 'Closest to the pin', 'One flag, six balls, the nearest counts'], ['cart', 'Ball picker', 'Hit the cart that collects the balls. Bits fall off it', 'here'], ['sheep', 'Sheepdog', 'Land the ball behind them and they run. Scare them into your pen', 'here'], ['piano', 'Piano', 'It hangs from balloons. Pop them till it drops', 'here']];
const MN = Object.fromEntries(MODES.map(m => [m[0], m[1]])), SN = { ...MN, pin: 'To the pin' }, ODD = { cart: 1, sheep: 1, piano: 1 };
const HOW = { goal: 'Pick a club, aim, and hit it just hard enough. Six balls each.',
  keys: [['← →', 'Aim left or right (A D too)'], ['↑ ↓', 'Aim farther or nearer (W S too)'], ['Hold Space', 'Swing. Let go in the gold'], ['Q E', 'Bend it left or right'], ['1 2 3', 'Driver, 5-iron, wedge'], ['C', 'Next club']],
  mouse: [['Point', 'Where it should come down'], ['Hold and let go', 'Swing. Let go in the gold'], ['Wheel', 'Bend it left or right'], ['Click the club', 'Change it']],
  touch: [['Pull down', 'Take the club back. Farther is harder', 'pull'], ['Wait', 'Until the ring meets the gold one', 'hold'], ['Flick up', 'Hit it. A flick to one side bends it', 'flick'], ['Tap the range', 'Aim there, in the last three modes', 'tap'], ['Tap the club', 'Change it', 'tap']],
  two: { keys: [['Take turns', 'Same keys for both']], touch: [['Take turns', 'Pass the phone', 'flick']] },
  tips: ['The ring is where it comes down in still air. The wind is by your name: aim to the side it blows from.', 'The club changes by itself as you aim. Pick one yourself and it stays for that ball.', 'A wedge goes high and stops. A driver goes low and runs on.'] };
/* the cart: how fast, and how many hits it takes. The sheep: how many, and how near a ball has to land to scare them. The piano hangs PY out, from this many balloons. Easy to Pro */
const CV = [5, 7, 9.5, 12], HP = 4, CK = 1.25, FLOCK = [6, 7, 8, 8], SCARE = [27, 24, 21, 18], PEN = { x: 24, y: 104, w: 7.5, h: 11 }, PY = 104, NB = 7, BRR = [4.0, 3.5, 3.1, 2.8], CX = 30;
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone: curve (how much of a lean bends the ball), wind (m/s, at most), gust, grid (half width of the long
   drive grid, m), win (the pause at the bottom that gives a pure strike, s), greens (bounce, how much speed a bounce keeps, roll) */
const CHL = [{ curve: .45, wind: 0, gust: 0, grid: 22.86, win: [.08, .8], greens: [.18, .45, 1.8] },
  { curve: .8, wind: 2.5, gust: 0, grid: 22.86, win: [.16, .56], greens: [.2, .5, 1.7] },
  { curve: 1, wind: 6, gust: 0, grid: 16, win: [.2, .46], greens: [.24, .58, 1.6] },
  { curve: 1.1, wind: 7.5, gust: 1, grid: 16, win: [.25, .37], greens: [.34, .78, 1.3] }];
/* the computer: how far off its power, its lean and its pause are */
const LV = { easy: { pw: .09, cu: .35, pz: .7 }, normal: { pw: .05, cu: .2, pz: .45 }, hard: { pw: .025, cu: .1, pz: .25 } };
const LOOKS = [['Club green and gold', '#1E4D2B', '#C9A227', '#F4E7B0'], ['Navy and white', '#14234A', '#D9DDE3', '#9FC4FF'], ['Burgundy and sand', '#5E1424', '#C8AE7D', '#FFD6A0'],
  ['Black and orange', '#1A1A1A', '#E8601C', '#FFB070'], ['Sky and white', '#3D7CC9', '#EEF2F5', '#BEE3FF'], ['Charcoal and lime', '#2C2F33', '#9BCB3C', '#D8FF8A'], ['Plum and silver', '#4A2545', '#B9BEC6', '#F0C8F0']];
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const gauss = () => (R() + R() + R() + R() - 2) * .87;
const at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

/* ---- the ball in flight. A shot: { v speed, la launch, d start line (degrees, + right), tilt the spin axis (+ slices), spin rpm }.
   The wind: [x, y] m/s, gusting with time when g. Everything here is the same on every phone, so a friend's shot flies alike. */
function launch(s, at0) {
  const a = s.la * Math.PI / 180, d = s.d * Math.PI / 180, t = s.tilt, f = [Math.sin(d), Math.cos(d), 0], r = [Math.cos(d), -Math.sin(d), 0];
  return { p: at0 ? at0.slice() : [0, 0, TEE + RB], v: [s.v * Math.cos(a) * f[0], s.v * Math.cos(a) * f[1], s.v * Math.sin(a)], w: s.spin * Math.PI / 30, ax: [r[0] * Math.cos(t), r[1] * Math.cos(t), -Math.sin(t)], t: 0, ph: 'air', first: null, top: 0, hops: 0, net: false };
}
function windAt(W, t) { if (!W) return [0, 0]; const g = W.g ? 1 + .45 * Math.sin(t * 1.3 + W.seed) + .25 * Math.sin(t * 3.7 + W.seed * 2.1) : 1; return [W.x * g, W.y * g]; }
function land(b, gk) {
  const p = b.p, v = b.v, gi = greenAt(p[0], p[1]); if (!b.first) b.first = [p[0], p[1]];
  const e = gi >= 0 ? gk[0] : .28, keep = Math.max(.05, (gi >= 0 ? gk[1] : .6) - Math.min(.45, b.w * 30 / Math.PI / 20000)); v[0] *= keep; v[1] *= keep; v[2] = -v[2] * e; b.w *= .4; b.hops++;
  if (v[2] < 1.1 || b.hops > 5) { v[2] = 0; b.ph = 'roll'; }
}
function fly(b, W, gk, HS = 1 / 240) {
  if (b.ph === 'rest') return; b.t += HS; const p = b.p, v = b.v;
  if (b.ph === 'air') {
    const w = p[2] > gz(p[1]) + .6 ? windAt(W, b.t) : [0, 0], r = [v[0] - w[0], v[1] - w[1], v[2]], s = Math.hypot(r[0], r[1], r[2]) || 1e-6, cl = .36 * (1 - Math.exp(-RB * b.w / s * 6.5)), A = b.ax, u = [r[0] / s, r[1] / s, r[2] / s];
    const L = [A[1] * u[2] - A[2] * u[1], A[2] * u[0] - A[0] * u[2], A[0] * u[1] - A[1] * u[0]];
    for (let i = 0; i < 3; i++) v[i] += (-KD * CD * s * r[i] + KD * cl * s * s * L[i]) * HS; v[2] -= GR * HS; for (let i = 0; i < 3; i++) p[i] += v[i] * HS; b.w *= Math.exp(-HS * .05); b.top = Math.max(b.top, p[2] - GZ);
    const g = gz(p[1]) + RB; if (p[2] < g) { p[2] = g; land(b, gk); }
  } else {
    const sp = Math.hypot(v[0], v[1]), a = greenAt(p[0], p[1]) >= 0 ? gk[2] : 2.6; if (sp <= a * HS * 1.5) { v[0] = v[1] = 0; b.ph = 'rest'; } else { const k = (sp - a * HS) / sp; v[0] *= k; v[1] *= k; }
    p[0] += v[0] * HS; p[1] += v[1] * HS; p[2] = gz(p[1]) + RB; if (p[1] > 3 && p[1] < 8.5) v[1] += 1.5 * HS;
  }
  if (Math.abs(p[0]) > 61.7 || p[1] > 345.7) { p[0] = clamp(p[0], -61.7, 61.7); p[1] = Math.min(p[1], 345.7); v[0] *= -.05; v[1] = Math.min(v[1], 0) * .05; b.net = true; if (b.ph === 'air' && v[2] > 0) v[2] = 0; }
  if (b.t > 16) b.ph = 'rest';
}
/** a whole shot worked out ahead: where it first comes down and where it stops */
function sim(s, W, gk, first, h = HS, way) { const b = launch(s); for (let i = 0; i < 4200 && b.ph !== 'rest' && !(first && b.first); i++) { fly(b, W, gk, h); if (way && i % 12 === 0) way.push([b.p[0], b.p[1]]); } return b; }
/* ---- the golfer's shapes (as games/derby.js makes its players): a body part is a loft of rings along z */
function loft(rings, seg = 18) {
  const a = [], c = [], i = []; for (const [rx, ry, z] of rings) for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2; a.push(Math.cos(t) * rx, Math.sin(t) * ry, z); c.push(1, 1, 1, .6); }
  const w = seg + 1; for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) { const p = r * w + k; i.push(p, p + 1, p + w, p + w, p + 1, p + w + 1); }
  const n = new Array(a.length).fill(0); for (let f = 0; f < i.length; f += 3) { const [p, q, s] = [i[f], i[f + 1], i[f + 2]], P = j => [a[j * 3], a[j * 3 + 1], a[j * 3 + 2]], k = V.cross(V.sub(P(q), P(p)), V.sub(P(s), P(p))); for (const j of [p, q, s]) for (let d = 0; d < 3; d++) n[j * 3 + d] += k[d]; }
  for (let r = 0; r < rings.length; r++) { const p0 = r * w, p1 = r * w + seg; for (let d = 0; d < 3; d++) { const m = n[p0 * 3 + d] + n[p1 * 3 + d]; n[p0 * 3 + d] = n[p1 * 3 + d] = m; } }
  for (let j = 0; j < n.length; j += 3) { const l = Math.hypot(n[j], n[j + 1], n[j + 2]) || 1; n[j] /= l; n[j + 1] /= l; n[j + 2] /= l; }
  return { a, n, c, i };
}
/** a round limb from 0 to len along z: radius r0 at the top, r1 at the bottom, rounded ends */
const limb = (len, r0, r1, seg = 14) => loft([[0, 0, -r0 * .9], [r0 * .6, r0 * .6, -r0 * .75], [r0, r0, -r0 * .2], [r0, r0, len * .25], [mix(r0, r1, .6), mix(r0, r1, .6), len * .7], [r1, r1, len], [r1 * .6, r1 * .6, len + r1 * .6], [0, 0, len + r1 * .9]], seg);
const blob = (rx, ry, rz, seg = 16) => loft(Array.from({ length: 11 }, (_, k) => { const t = k / 10 * Math.PI; return [Math.sin(t) * rx + 1e-4, Math.sin(t) * ry + 1e-4, -Math.cos(t) * rz]; }), seg);
/** a rotation that turns z onto d, with x as near to side as it can be */
function frame(d, side) {
  const z = V.norm(d); let x = V.sub(side, z.map(v => v * V.dot(side, z))); if (Math.hypot(...x) < 1e-4) x = Math.abs(z[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; x = V.norm(V.sub(x, z.map(v => v * V.dot(x, z)))); const y = V.cross(z, x);
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], tr = m[0] + m[4] + m[8]; let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
  return q;
}
/** two bones from a to the target t, lengths l1 and l2, the joint bending toward pole: [joint, end] */
function ik(a, t, l1, l2, pole) {
  let d = V.sub(t, a), L = Math.hypot(...d); const mx = (l1 + l2) * .999; if (L > mx) { d = d.map(v => v / L * mx); L = mx; } L = Math.max(L, Math.abs(l1 - l2) + .01);
  const u = V.norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); let p = V.sub(pole, u.map(v => v * V.dot(pole, u))); if (Math.hypot(...p) < 1e-5) p = [0, 0, 1]; p = V.norm(p);
  return [add(add(a, u, x), p, h), add(a, u, L)];
}
/** the joints from the pelvis, the axis up the spine, the left side (index 0 of each pair is the right) and the front */
function body(pel, A, L, F, hands, feet, knee, elb) {
  const neck = add(pel, A, .52), head = add(neck, A, .16), sh = [add(add(neck, A, -.05), L, -.19), add(add(neck, A, -.05), L, .19)], hip = [add(pel, L, -.1), add(pel, L, .1)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .29, .3, elb ? elb[i] : add(add(L.map(v => v * (i ? 1 : -1)), A, -.6), F, -.3))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44, .44, add(knee, L, i ? .25 : -.25)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}
/* ---- keyframes: [t, { name: [x, y, z] }], eased from one to the next; the ones named in dirs are directions, kept unit length */
function keyAt(K, t, dirs) {
  if (t <= K[0][0]) return K[0][1]; const n = K.length - 1; if (t >= K[n][0]) return K[n][1];
  let i = 0; while (K[i + 1][0] < t) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], u = ease((t - t0) / (t1 - t0)), o = {};
  for (const k in a) { const v = at(a[k], b[k], u); o[k] = dirs && dirs.includes(k) ? nrm(v) : v; } return o;
}
/* ---- the golfer, a right-hander facing +x with the target on his left. s: 0 address, 1 the top, 2 impact, 3 the finish.
   g: the lead (left) hand on the grip, b: the club's way from the grip to the head; for a driver, the others shifted to fit */
const GK = [[0, { pel: [-1.34, 0, .85], A: [.55, 0, .84], F: [1, 0, 0], g: [-.87, 0, .8], b: [.75, 0, -.66], fl: [-1.3, .24, .04], fr: [-1.3, -.2, .04] }],
  [.5, { pel: [-1.36, -.02, .9], A: [.48, -.05, .87], F: [.75, -.66, 0], g: [-.95, -.42, .98], b: [.05, -.97, .25], fl: [-1.3, .24, .05], fr: [-1.3, -.2, .04] }],
  [1, { pel: [-1.37, -.04, .91], A: [.4, -.08, .9], F: [.15, -1, 0], g: [-1.12, -.22, 1.5], b: [.15, .9, -.4], fl: [-1.29, .24, .07], fr: [-1.3, -.2, .04] }],
  [1.5, { pel: [-1.35, .04, .89], A: [.45, 0, .88], F: [.8, -.5, 0], g: [-.98, -.3, 1.0], b: [-.15, -.45, .88], fl: [-1.3, .24, .04], fr: [-1.3, -.2, .05] }],
  [2, { pel: [-1.31, .07, .86], A: [.52, .06, .85], F: [.93, .35, 0], g: [-.85, .06, .78], b: [.75, -.06, -.66], fl: [-1.3, .24, .04], fr: [-1.29, -.19, .07] }],
  [2.4, { pel: [-1.3, .1, .93], A: [.35, .1, .93], F: [.5, .85, 0], g: [-.85, .6, 1.05], b: [.1, .95, .3], fl: [-1.3, .24, .04], fr: [-1.28, -.16, .11] }],
  [2.7, { pel: [-1.3, .12, .96], A: [.2, .1, .98], F: [.1, 1, 0], g: [-1.18, .52, 1.52], b: [-.35, .1, .93], fl: [-1.3, .24, .04], fr: [-1.27, -.14, .13] }],
  [3, { pel: [-1.3, .12, .98], A: [.1, .08, 1], F: [-.1, 1, 0], g: [-1.4, .2, 1.74], b: [.66, -.7, -.27], fl: [-1.3, .24, .04], fr: [-1.26, -.12, .15] }]], GD = ['A', 'F', 'b'];
/** where the golfer is at s, for a club of length len; from (blend 0..1) a pose to come from */
function golferAt(s, len, from, k, idle) {
  let p = keyAt(GK, s, GD); if (from && k < 1) { const q = keyAt(GK, from, GD), u = ease(k), o = {}; for (const n in p) o[n] = GD.includes(n) ? nrm(at(q[n], p[n], u)) : at(q[n], p[n], u); p = o; }
  const h0 = [-.03, 0, TEE + .02], b0 = nrm(GK[0][1].b), g0 = add(h0, b0, -len), dx = g0[0] + .87, dz = g0[2] - .8, br = idle ? .008 * Math.sin(idle * 1.6) : 0;
  const A = nrm(p.A), F0 = nrm(p.F), L = nrm(V.cross(A, F0)), F = nrm(V.cross(L, A)), b = nrm(p.b), g = add(p.g, [dx, 0, dz]);
  const j = body(add(p.pel, [dx, 0, br + .035]), A, L, F, [add(g, b, .1), g], [add(p.fr, [dx, 0, .04]), add(p.fl, [dx, 0, .04])], add(F0, [0, 0, .2]), s > 2 ? [0, 1].map(i => at(add(add(L.map(v => v * (i ? 1 : -1)), A, -.6), F, -.3), add(add(L.map(v => v * (i ? .55 : -.5)), A, -.75), F, .7), clamp((s - 2.2) / .5, 0, 1))) : null);   /* the ankles are .08 over the mat */
  j.g = g; j.b = b; j.len = len; j.s = s; return j;
}
const WORDS = { pure: 'Pure', thin: 'Thin', fat: 'Heavy', top: 'Topped', chunk: 'Chunked' };

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  try { const g = keep.get('range-game'); if (MN[g] && !localStorage.getItem('loudbox-range-mode')) localStorage.setItem('loudbox-range-mode', g); } catch (e) { /* a private window */ }   /* the game picked before there were modes */
  const U = table(o, { id: 'range', short: q => { BALLS = q ? 3 : 6; }, name: 'Driving range', modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), up: e => { keys[KEYS[e.key.toLowerCase()]] = 0; }, challenge: 'Easy hits it straighter with no wind and a long pause for a pure strike; Hard brings wind and the narrow yellow grid; Pro gusts, wants the pause just right and has firm greens that throw the ball on',
    onChallenge: () => { if (S && (!U.on() || S.phase === 'over')) S = fresh(); bar(); }, looksTitle: 'The range\'s colors', looks: LOOKS,
    motion: 'Hold the phone like a club and swing it: the harder the swing, the further; twist it as you swing to hook or slice.', swing: m => mswing(m),
    cpu: 'Against the computer, six balls each:', solo: 'By yourself: six balls, beat your best', two: 'Two players on this phone, a ball each in turn', friend: true,
    colors: { pt1: '#F2F1EA', pt2: '#B4BDB0', pbg: '9,14,12', pac: '#D9C26A', pon: '#141106' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const v = S.score[0], b = S.best0; return `<p>${MN[S.gm]}: ${fmt(v)}${better(v, b) && v ? '. Your best yet' : b ? `. Your best is ${fmt(b)}` : ''}.</p>`; } const w = winner(); return `<p>${w < 0 ? 'A tie' : (U.who[w].you ? 'You win' : U.who[w].name + ' wins')}: ${fmt(S.score[0])} to ${fmt(S.score[1])}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.range .pl small{font-variant-numeric:tabular-nums}'
    + '.range .club{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 14px);min-height:46px;padding:0 18px;border-radius:23px;background:rgba(9,14,12,.82);box-shadow:inset 0 0 0 1px rgba(217,194,106,.5);font-weight:650;font-size:15px}.range .club small{display:block;font-size:11.5px;font-weight:500;opacity:.7}'
    + '.range .pw{position:absolute;padding:4px 10px;border-radius:12px;background:rgba(9,14,12,.8);font:600 13px system-ui;color:#F2F1EA;pointer-events:none;translate:-50% -140%;white-space:nowrap;font-variant-numeric:tabular-nums}'
    + '.range:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 70px)}.range.up .ht{bottom:auto;top:calc(var(--it,0px) + 80px);max-width:calc(100% - 40px)}@media (min-aspect-ratio:1/1){.range .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(330px,34%);text-align:left}}';
  U.root.append(st);
  const clubB = document.createElement('button'); clubB.type = 'button'; clubB.className = 'club'; clubB.hidden = true; U.root.append(clubB); clubB.addEventListener('click', e => { e.stopPropagation(); if (canPick()) { S.own = true; pick((S.club + 1) % 3, true); clubB.blur(); } });
  const pwE = document.createElement('div'); pwE.className = 'pw'; pwE.hidden = true; U.root.append(pwE);
  const { G, snd } = U, RA = room(G, CAMA), RF = room(G, CAMB), B = o.base || 'games/', T = n => G.texture(B + 'range-' + n + '.jpg');
  const TX = { tee: [T('tee-base'), T('tee-glow'), T('tee-mask')], field: [T('field-base'), T('field-glow'), T('field-mask')] };
  const on = () => U && U.on(), bestK = (m, c) => 'range-best-' + m + '-' + c, bestOf = (m, c) => +keep.get(bestK(m, c)) || 0;
  /* scores: long drive and target, more is better (yards, points); closest to the pin, less is better (feet, 0 is none yet) */
  const better = (v, b) => S.gm === 'pin' ? v > 0 && (!b || v < b) : v > b, odd = () => on() && !!ODD[S.gm], fmt = v => S.gm === 'drive' ? (v ? v + ' yd' : 'none in') : S.gm === 'sheep' ? v + ' in the pen' : S.gm !== 'pin' ? v + ' pt' + (v === 1 ? '' : 's') : v ? v.toFixed(1) + ' ft' : 'no ball yet';
  const winner = () => { const [a, b] = S.score; if (a === b) return -1; if (S.gm === 'pin') return !a ? 1 : !b ? 0 : a < b ? 0 : 1; return a > b ? 0 : 1; };
  const fresh = () => { const c = on() ? U.ch() : 1, cl = CHL[c], wa = R() * 6.2832, ws = cl.wind * (.35 + .65 * R()); return { gm: on() ? U.run : ['drive', 'target', 'pin'][R() * 3 | 0], tg: [0, 200], bend: 0, own: false, eye: false, streak: 0, longest: 0, good: 0, cart: null, sheep: null, pn: null, home: 0, bits: [], pts: 0, why: '', cl, ck: on() ? U.challenge : 'normal', turn: 0, k: 0, shots: [[], []], score: [0, 0], phase: 'free', t: 0, b: null, sw: null, shot: null, club: 0, s: 0, hold: 0, from: 0, auto: 1.2, idle: 0,
    wind: { x: Math.sin(wa) * ws, y: Math.cos(wa) * ws, g: cl.gust, seed: +(R() * 6).toFixed(3) }, pin: [0, 1, 2][R() * 3 | 0], best0: on() ? bestOf(U.run, U.challenge) : 0, faces: [R() * 4 | 0, R() * 4 | 0], drop: false, res: null }; };
  S = fresh();
  /* who hits: they take a ball each in turn; with nobody playing, a golfer hits for show */
  const hitter = () => U.who.length ? U.who[S.turn] : { cpu: 'normal', name: 'Golfer' };
  const local = w => w && !w.cpu && !w.far, lvOf = w => LV[w && w.cpu] || LV.normal, n2 = () => Math.max(1, U.who.length);
  /** this ball's wind: the game's, turning and freshening a little from ball to ball */
  function windNow() { const W = S.wind, k = S.k, a = Math.sin(k * 1.3 + W.seed) * .35, f = 1 + .2 * Math.sin(k * 2.1 + W.seed), c = Math.cos(a), s = Math.sin(a); return { x: (W.x * c - W.y * s) * f, y: (W.x * s + W.y * c) * f, g: W.g, seed: W.seed + k }; }
  function windText() { const w = windNow(), sp = Math.hypot(w.x, w.y) * 2.237; if (sp < .8) return 'No wind'; const a = Math.abs(Math.atan2(w.x, w.y)) * 180 / Math.PI; return `Wind ${Math.round(sp)} mph ${a < 65 ? 'helping' : a > 115 ? 'against' : 'across'}${a > 25 && a < 155 ? (w.x > 0 ? ' →' : ' ←') : ''}${w.g ? ', gusty' : ''}`; }
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', pin = S.gm === 'pin' ? ` · pin at ${GREENS[S.pin].yd}` : '';
    U.bar(U.who.map((w, i) => { const n = S.shots[i].length, me = i === S.turn && S.phase !== 'over'; return { name: w.name, big: S.gm === 'pin' ? (S.score[i] ? S.score[i].toFixed(1) + "'" : '–') : S.gm === 'drive' ? (S.score[i] || '–') : S.score[i],
      small: U.free ? `${S.good} of ${n}${S.gm === 'pin' ? ' inside 20 ft' : ''} · longest run ${S.longest} · ${windText()}` : me ? `Ball ${Math.min(BALLS, n + 1)}/${BALLS} · ${windText()}${pin}${i === 0 ? tag : ''}` : `${SN[S.gm]} · ${n}/${BALLS}${i === 0 ? tag : ''}`, on: me }; }));
    hint(); club();
  }
  function hint() {
    if (!on()) return; const me = local(hitter()) && S.phase === 'ready' && S.k < 2 * n2();
    if (!me) return U.hint(hitter().far && S.phase === 'ready' ? `${hitter().name} is up.` : '');
    U.hint(({ cart: U.ch() < 2 ? 'The yellow ring is where the cart will be when the ball lands. ' : 'Aim where the cart is going to be, about three seconds on. ', sheep: `${n2() > 1 ? (S.turn ? 'Your pen is on the right. ' : 'Your pen is on the left. ') : ''}They run from where it lands, so land it behind them. `, piano: 'Go for the balloons. ' }[S.gm] || '') + (U.touch || !U.hm ? (odd() ? 'Tap to aim. ' : '') + 'Pull down to take the club back, hold till the ring meets the gold one, then flick straight up.' : 'Point, or use the arrows, to aim. Hold the button or Space and let go in the gold.'));
  }
  // ---- aiming: a spot on the range (or a height, for the piano). The club follows, unless you picked one
  const keys = {}, KEYS = { a: 'l', d: 'r', w: 'u', s: 'd' }, held = () => U.hm && !U.touch, aimed = () => odd() || held() && local(hitter()), az = () => aimed() && S.tg ? Math.atan2(S.tg[0], S.tg[1]) * 180 / Math.PI : 0, tilt = () => S.bend * .4;
  let last = null, zn = null;
  function aim(x, y, z) { const T = S.tg; if (S.gm === 'piano') { S.tg = [clamp(x, -26, 26), PY, clamp(z == null ? T[2] : z, GZ + 5, GZ + 40)]; } else { y = clamp(y, 45, 290); const mx = Math.min(56, y * .5); S.tg = [clamp(x, -mx, mx), S.gm === 'drive' ? 230 : y]; } if (S.gm === 'drive' && y < 230) S.tg[0] = clamp(x * 230 / y, -40, 40); autoClub(); }
  function autoClub() { if (S.own) return; const T = S.tg, d = Math.hypot(T[0], T[1]), c = S.gm === 'drive' ? 0 : S.gm === 'piano' ? 1 : clubFor(d); if (c !== S.club) { S.club = c; club(); } }
  /** where the pointer is on the range; near a flag it takes the flag */
  function pointAt(X, Y) {
    last = [X, Y]; if (view !== 'B') return; S.eye = true; if (S.gm === 'piano') { const h = RF.hit(X, Y, [0, 1, 0], PY); return aim(h[0], PY, h[2]); } const h = RF.hit(X, Y, [0, 0, 1], GZ); if (!(h[1] > 0) || h[1] > 330) return;
    if (S.gm === 'pin' || S.gm === 'target') for (const g of GREENS) { const a = G.at(g.x, g.y, GZ), b = G.at(g.x, g.y, GZ + 7); if (Math.abs(X - a[0]) < 13 && Y < a[1] + 9 && Y > b[1] - 9) return aim(g.x, g.y); } aim(h[0], h[1]);
  }
  function resetAim() { S.bend = 0; S.own = false; S.eye = false; const g = GREENS[S.gm === 'pin' ? S.pin : 0]; S.tg = S.gm === 'drive' ? [0, 230] : S.gm === 'cart' ? [0, S.cart ? S.cart.y : 100] : S.gm === 'sheep' ? [0, 118] : S.gm === 'piano' ? [0, PY, GZ + 24] : [g.x, g.y]; if (S.gm !== 'target' || held()) autoClub(); if (held() && last && local(hitter())) S.again = true; }
  /* the gold: tried out with this club, in this wind. Drive: nearly all of it. Greens and pins: what lands (or stops) near enough. The piano: what's at that height when it gets there */
  const TOL = [1, .85, .68, .52], tolOf = () => { if (S.gm === 'pin') return 9 * TOL[U.ch()]; if (S.gm === 'piano') return BRR[U.ch()] * .9; const i = greenAt(S.tg[0], S.tg[1]); return (S.gm === 'target' && i >= 0 ? GREENS[i].ry : S.gm === 'sheep' ? 8 : 7) * TOL[U.ch()]; };
  function goldOf() {
    const T = S.tg, c = S.club, k = [S.gm, c, T.map(v => Math.round(v * 2)), S.bend, S.k, S.ck, az().toFixed(1)].join(); if (zn && zn.k === k) return zn; const W = windNow(), gk = S.cl.greens, rest = S.gm === 'pin', D = Math.hypot(T[0], T[1]), A = az(), h = 1 / 120;
    const shot = pw => { const s = shotOf(c, Math.min(1, pw), 0, 'pure', 0); s.d = A; s.tilt = tilt(); return s; }, val = pw => { if (S.gm === 'piano') { const b = launch(shot(pw)); while (b.p[1] < PY && !b.first && b.t < 12) fly(b, W, gk, h); return b.first ? b.p[1] - PY + GZ : b.p[2]; } const b = sim(shot(pw), W, gk, !rest, h), p = rest ? b.p : b.first || b.p; return Math.hypot(p[0], p[1]); };
    let a, b, m; if (S.gm === 'drive') { a = [.8, .86, .91, .94][U.ch()]; b = 1; m = .96; }
    else { const want = S.gm === 'piano' ? T[2] : D, tol = tolOf(); let lo = .04, hi = 1; if (val(hi) < want - tol * .5 || val(lo) > want + tol * .5) return zn = { k, w: null, far: val(hi) < want }; for (let i = 0; i < 9; i++) { m = (lo + hi) / 2; if (val(m) < want) lo = m; else hi = m; } const s = Math.max(4, (val(Math.min(1, m + .03)) - val(m - .03)) / (Math.min(1, m + .03) - m + .03)); a = m - tol / s; b = Math.min(1.04, m + tol / s); }
    const way = [], q = sim(shot(m), null, gk, !rest, h, way), p = S.gm === 'drive' ? q.first || q.p : rest ? q.p : q.first || q.p; return zn = { k, w: [Math.max(.02, a) / 1.1, b / 1.1], m, p: [p[0], p[1]], way, t: q.t / FAST };
  }
  const canPick = () => on() && !U.open() && local(hitter()) && S.phase === 'ready' && !S.sw;
  function club() { clubB.hidden = !(on() && local(hitter()) && ['ready', 'back', 'hold'].includes(S.phase)); clubB.innerHTML = `${CLUBS[S.club].n}<small>up to ${carryTop(S.club)} yd · tap to change</small>`; }
  function pick(c, say) { S.club = clamp(c | 0, 0, 2); club(); if (say) U.say(CLUBS[S.club].n, 700); }
  /** the club for a distance (m): the shortest that gets there at nine tenths */
  const clubFor = y => y < carryAt(2, .92) * YD ? 2 : y < carryAt(1, .92) * YD ? 1 : 0;
  /* how far each club carries at each power, still air and a pure strike: worked out once, for the label and the computer */
  const CT = CLUBS.map((c, i) => Array.from({ length: 12 }, (_, k) => { const b = sim(shotOf(i, k / 10, 0, 'pure', 0), null, CHL[1].greens, true); return Math.hypot(...b.first) / YD; }));
  function carryAt(c, pw) { const t = clamp(pw, 0, 1.1) * 10, i = Math.min(10, t | 0); return mix(CT[c][i], CT[c][i + 1], t - i); }
  function carryTop(c) { return Math.round(carryAt(c, 1)); }
  /** the ball's launch: c club, pw power (to 1.1), cu the lean (-1 hook … 1 slice), q the strike, e how far out of the window */
  function shotOf(c, pw, cu, q, e) {
    const C = CLUBS[c], k = S ? S.cl.curve : 1; let v = C.v * (.35 + .65 * clamp(pw, 0, 1.1)), la = C.la, sp = C.spin;
    if (q === 'thin') { v *= 1 - .2 * e; la -= 5 * e; sp *= .8; } else if (q === 'top') { v *= .5; la = 2; sp = 600; } else if (q === 'fat') { v *= 1 - .4 * e; la += 2 * e; } else if (q === 'chunk') { v *= .3; la += 6; }
    if (pw > 1) cu += (R() - .5) * (pw - 1) * 4;
    return { v: +v.toFixed(3), la: +la.toFixed(3), d: +(cu * 3.5 * k).toFixed(3), tilt: +(cu * .3 * k).toFixed(4), spin: Math.round(sp), c };
  }
  const state = () => ({ who: U.who.map(w => w.name), gm: S.gm, turn: S.turn, k: S.k, shots: S.shots.map(a => a.slice()), score: S.score.slice(), wind: S.wind, pin: S.pin, phase: S.phase === 'over' ? 'over' : 'ready' });
  const num = (v, a, b) => clamp(+v || 0, a, b);
  function load(m) {
    S.gm = MN[m.gm] ? m.gm : 'drive'; S.turn = clamp(m.turn | 0, 0, Math.max(0, U.who.length - 1)); S.k = clamp(m.k | 0, 0, 2 * BALLS); S.pin = clamp(m.pin | 0, 0, 3);
    S.shots = [0, 1].map(i => ((m.shots || [])[i] || []).slice(0, BALLS).map(v => num(v, 0, 9999))); S.score = [0, 1].map(i => num((m.score || [])[i], 0, 9999));
    const w = m.wind || {}; S.wind = { x: num(w.x, -12, 12), y: num(w.y, -12, 12), g: w.g ? 1 : 0, seed: num(w.seed, 0, 100) }; S.cl = CHL[U.ch()]; S.ck = U.challenge;
    if (m.phase === 'over') return over(true); ready(); bar();
  }
  function start() { S = fresh(); view = 'A'; vz.s = 0; trail = []; zn = null; if (S.gm === 'cart') S.cart = newCart(); if (S.gm === 'sheep') flock(); if (S.gm === 'piano') S.pn = newPiano(); ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.free ? 'As long as you like' : U.who.length > 1 ? `${MN[S.gm]} · ${hitter().you && U.net ? 'You' : hitter().name} first` : MN[S.gm], 1300, true); }
  function stop() { S = fresh(); view = 'A'; trail = []; drag = null; pwE.hidden = true; clubB.hidden = true; }
  function ready() {
    S.phase = 'ready'; S.t = 0; S.b = null; S.shot = null; S.res = null; S.sw = null; S.got = false; S.back = time; S.from = Math.max(S.s, .001); S.s = 0; S.cpu = null; trail = []; drag = null; pwE.hidden = true; S.pts = 0; S.why = ''; S.word = '';
    if (on() && S.gm === 'pin') pick(clubFor(GREENS[S.pin].y)); else if (on() && S.gm === 'drive') pick(0); if (on()) resetAim();
    if (local(hitter()) && U.motion) U.motion.center();
  }
  /** the pause at the bottom: what kind of strike it makes, and how far off the window [kind, 0…1] */
  function strikeOf(pz) { const [lo, hi] = S.cl.win; if (pz < lo) { const e = clamp((lo - pz) / Math.max(.06, lo), 0, 1); return [e > .85 ? 'top' : 'thin', e]; } if (pz > hi) { const e = clamp((pz - hi) / .55, 0, 1); return [e > .85 ? 'chunk' : 'fat', e]; } return ['pure', 0]; }
  /** a swing that starts down now: pw how far back, cu the lean, pz the pause */
  function swing(pw, cu, pz, far, a) {
    if (!far && (!S || !['ready', 'back', 'hold'].includes(S.phase))) return; const [q, e] = far ? [far.q, far.e] : strikeOf(pz), shot = far ? far.shot : shotOf(S.club, pw, clamp(cu, -1, 1), q, e); if (!far) shot.d = +(shot.d + (a == null ? az() : a)).toFixed(3); view = 'A';
    S.shot = shot; S.q = q; S.club = shot.c; S.sw = { t0: time, top: Math.max(.05, Math.min(1, pw)), s0: Math.max(1.3, 2 - Math.min(1, pw)) }; S.phase = 'down'; S.drop = time - dropT < 3.2; drag = null; pwE.hidden = true; club(); U.hint('');
    if (U.net && local(hitter()) && o.send) o.send({ k: 'shot', shot, q, e: +e.toFixed(3), drop: S.drop, n: S.k });
    snd.noise(.04, 900, .2, { type: 'bandpass', to: 2400, atk: .12 });
  }
  const DS = .2;
  function impact() {
    S.b = launch(S.shot); S.phase = 'fly'; S.t = 0; S.hitT = time; S.scared = false; S.was = penned(S.turn); S.was2 = penned(1 - S.turn); S.W = windNow(); trail = []; const pure = S.q === 'pure', c = S.shot.c;
    snd.noise(pure ? .2 : .14, c ? 3400 : 2400, .06, { type: 'highpass' }); snd.tone(pure ? .16 : .1, c ? 520 : 330, .1, { to: c ? 300 : 180 }); if (S.drop) { flash = 1; snd.tone(.08, 660, .8, { at: .05 }); snd.tone(.06, 990, .8, { at: .12 }); }
    if (on() && local(hitter()) && U.touch && navigator.vibrate) navigator.vibrate(pure ? 14 : 30);
    if (on()) U.say((S.word || WORDS[S.q]) + (S.drop ? ' · on the drop' : ''), 900);
  }
  /** the ball has stopped: what it's worth */
  function result() {
    const b = S.b, p = b.p, i = S.turn, yds = Math.round(Math.hypot(p[0], p[1]) / YD); let v = 0, say = '';
    if (ODD[S.gm]) { if (S.gm === 'sheep') { const c = penned(i) - S.was; S.pts = Math.max(0, c); S.why = c > 0 ? `${c} in the pen` : penned(1 - i) > S.was2 ? 'Into the wrong pen' : S.scared ? 'They ran, but not in' : 'Nobody was scared'; } v = S.pts; say = S.why || `Missed · ${yds} yards`; }
    else if (S.gm === 'drive') { const inn = Math.abs(p[0]) <= S.cl.grid && p[1] > 10 && !b.net; v = inn ? yds : 0; say = inn ? `${yds} yards` : `${yds} yards · out of the grid`; }
    else if (S.gm === 'target') { const g = b.first ? greenAt(b.first[0], b.first[1]) : -1; if (g >= 0) { const hold = greenAt(p[0], p[1]) === g, G0 = GREENS[g]; v = G0.pts + (hold ? G0.pts / 2 : 0); say = `On the ${G0.yd} green · ${v} points${hold ? ', held it' : ''}`; } else say = `Missed the greens · ${yds} yards`; }
    else { const g = GREENS[S.pin]; v = Math.max(.1, +(Math.hypot(p[0] - g.x, p[1] - g.y) * FT).toFixed(1)); say = v < 100 ? `${v.toFixed(1)} feet from the pin` : `${Math.round(v / 3)} yards from the pin`; }
    S.res = { v, p: [p[0], p[1]] }; S.phase = 'show'; S.t = 0;
    if (!on()) return; S.shots[i].push(v); score(i); { const g = S.gm === 'pin' ? v <= 20 : v > 0; if (g) S.good++; S.streak = g ? S.streak + 1 : 0; S.longest = Math.max(S.longest, S.streak); } U.say(say, 2200, v > 0 && S.gm !== 'pin');
    if (U.net && local(hitter()) && o.send) o.send({ k: 'res', v, p: S.res.p, n: S.k }); bar();
  }
  function score(i) { if (S.gm === 'sheep') { S.score = [penned(0), penned(1)]; return; } const a = S.shots[i]; S.score[i] = S.gm === 'drive' ? Math.max(0, ...a) : S.gm !== 'pin' ? a.reduce((x, y) => x + y, 0) : a.length ? Math.min(...a) : 0; }
  function next() {
    view = 'A'; trail = []; if (!on()) { ready(); S.phase = 'free'; S.auto = 1 + R(); return; }
    if (U.net && U.guest) { if (S.pend) { const m = S.pend; S.pend = null; load(m); } else { ready(); S.phase = 'wait'; } return; }
    S.k++; const all = S.gm === 'sheep' && S.sheep.every(q => q.pen >= 0); if (!U.free && (all || S.k >= BALLS * n2())) return over(); if (all) { flock(); S.score = [0, 0]; } if (S.gm === 'piano' && S.pn.fall) S.pn = newPiano(); if (S.gm === 'cart' && S.cart.dead) S.cart = newCart(); S.turn = S.k % n2(); ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (n2() > 1) U.say(`${hitter().you && U.net ? 'Your' : hitter().name + '\'s'} ball`, 1000);
  }
  function over(heard) {
    S.phase = 'over'; if (!U.free && U.who.length < 2 && better(S.score[0], S.best0)) keep.set(bestK(S.gm, S.ck), S.score[0]); bar(); clubB.hidden = true; if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) { const w = winner(); U.say(w < 0 ? 'A tie' : `${U.who[w].you ? 'You win' : U.who[w].name + ' wins'}`, 2600, true); } else U.say(`${MN[S.gm]}: ${fmt(S.score[0])}`, 2400, true);
    setTimeout(() => { if (on() && S.phase === 'over') U.menu('again'); }, 1900);
  }
  // ---- the computer: picks a club and a spot, works out the power and the lean in this wind, then misses by its level
  function plan() {
    if (odd()) return planOdd(); const L = lvOf(hitter()), W = windNow(), gk = S.cl.greens; let ty, tx, c, rest = false;
    if (S.gm === 'drive') { c = 0; ty = 400; tx = 0; }
    else { const g = S.gm === 'pin' ? S.pin : clamp((hitter().cpu === 'hard' ? 2 : hitter().cpu === 'easy' ? 0 : 1) + (R() < .5 ? 1 : 0), 0, 3), G0 = GREENS[g]; ty = G0.y; tx = G0.x; c = clubFor(ty); rest = S.gm === 'pin'; }
    let pw = 1, cu = 0;
    if (ty < 399) { let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (carryAt(c, m) * YD < ty) lo = m; else hi = m; } pw = (lo + hi) / 2; }
    for (let it = 0; it < 3; it++) {
      const b = sim(shotOf(c, pw, cu, 'pure', 0), W, gk, !rest), p = rest ? b.p : b.first || b.p; if (ty < 399) pw = clamp(pw + (ty - p[1]) / ((carryAt(c, 1) - carryAt(c, .5)) * YD * 2), .1, 1);
      cu = clamp(cu + (tx - p[0]) / Math.max(8, p[1] * .17 * S.cl.curve), -1, 1);
    }
    if (S.gm === 'drive') pw = .97 + R() * .05; const [lo, hi] = S.cl.win;
    return { c, pw: clamp(pw + gauss() * L.pw, .1, 1.08), cu: clamp(cu + gauss() * L.cu, -1, 1), pz: (lo + hi) / 2 + gauss() * L.pz * (hi - lo) * .9 };
  }
  // ---- the odd games. Bits: what falls off, bounces, rolls and lies there
  const CI = () => on() ? U.ch() : 1, bit = (m, p, v, s = 1, ex = {}) => { S.bits.push({ m, p: p.slice(), v, s, q: ex.q || [0, 0, 0, 1], w: ex.w || [R() * 6 - 3, R() * 6 - 3, R() * 6 - 3], r: ex.r || .5, t: 0, life: ex.life || 9, tint: ex.tint, float: ex.float || 0 }); if (S.bits.length > 90) S.bits.shift(); };
  function bitsTick(dt) { for (const b of S.bits) { b.t += dt; b.v[2] -= GR * (1 - b.float) * dt; if (b.float) for (let i = 0; i < 3; i++) b.v[i] *= Math.exp(-dt * 2.2); for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; const g = GZ + b.r; if (b.p[2] < g) { b.p[2] = g; if (b.v[2] < -2) b.v[2] *= -.35; else b.v[2] = 0; const f = Math.exp(-dt * 5); b.v[0] *= f; b.v[1] *= f; b.w = b.w.map(v => v * f); } b.q = turn(b.q, b.w, dt); } S.bits = S.bits.filter(b => b.t < b.life); }
  const turn = (q, w, dt) => { const l = Math.hypot(...w); return l * dt < 1e-5 ? q : qMul(qAxis(w[0] / l, w[1] / l, w[2] / l, l * dt), q); };
  // the cart that collects the balls: up and down across the range, another lane every time, and faster once it's been hit
  function newCart() { const f = R() < .5 ? -1 : 1, y = 78 + R() * 46; return { x: -f * 48, y, ty: y, f, sp: CV[CI()], hp: HP, dead: 0, yaw: f > 0 ? 0 : Math.PI, roll: 0, jolt: 0, jv: 0, smoke: 0 }; }
  function cartTick(dt, m) {
    const C = S.cart, v = CV[CI()] * (1 + .10 * (HP - C.hp)) * (Math.abs(C.x) > CX + 2 ? 2 : 1); if (C.dead) { C.dead += dt; C.sp = Math.max(0, C.sp - dt * 4); C.smoke -= dt; if (C.smoke < 0 && C.dead < 6) { C.smoke = .16; bit('puff', [C.x + 1.6 * C.f + R() - .5, C.y, GZ + 3], [R() - .5, R() - .5, 3 + R()], .7 + R() * .5, { life: 2.6, float: .96, w: [0, 0, R() - .5] }); } } else C.sp = mix(C.sp, v, 1 - Math.exp(-dt * 2));
    C.x += C.f * C.sp * dt; C.roll += C.sp * dt / .9; if (C.x * C.f > CX && !C.dead) { C.f = -C.f; C.ty = 74 + R() * 56; } C.y += clamp(C.ty - C.y, -7 * dt, 7 * dt); const to = C.f > 0 ? 0 : Math.PI; C.yaw += clamp(to - C.yaw, -dt * 2.6, dt * 2.6); C.jv += (-C.jolt * 130 - C.jv * 6) * dt + (m.onKick ? .5 : 0); C.jolt = clamp(C.jolt + C.jv * dt, -.4, .4);
  }
  const cartAt = t => { const C = S.cart; let x = C.x + C.f * C.sp * t; if (x * C.f > CX) x = 2 * CX * C.f - x; return x; };
  function cartHit(b) {
    const C = S.cart, dx = (b.p[0] - C.x) * C.f, dy = b.p[1] - C.y; if (b.hit || C.dead || dx < -5.2 || dx > (C.hp === HP ? 10 : 5.4) || Math.abs(dy) > 3.2 || b.p[2] > GZ + 7) return;
    const air = !b.hops; b.hit = true; b.v = [b.v[0] * .2 + C.f * C.sp * .6, -b.v[1] * .22, Math.max(4, Math.abs(b.v[2]) * .3)]; C.hp--; C.jv += 5; S.pts = air ? 3 : 1; S.why = `${air ? 'Direct hit' : 'Rolled into it'}, ${S.pts}`; const at0 = (x, z) => [C.x + x * CK * C.f, C.y, GZ + z * CK], fl = (k = 1) => [C.f * C.sp * .5 + (R() - .5) * 6, -5 - R() * 4, (7 + R() * 3) * k], face = C.f > 0 ? [0, 0, 0, 1] : qAxis(0, 0, 1, Math.PI);
    snd.noise(.3, 900, .25, { to: 300 }); snd.tone(.2, 210, .5, { type: 'triangle', to: 150 }); snd.tone(.1, 1370, .5, { type: 'triangle' });
    if (C.hp === 3) { bit('gang', at0(5.6, 1), [C.f * 7, -2, 3], CK, { q: face, w: [0, 0, 1.5], r: 1.0 }); for (let i = 0; i < 9; i++) bit('ball', at0(5 + R() * 2, 1.6), [C.f * 5 + (R() - .5) * 12, (R() - .5) * 12, 5 + R() * 7], .34, { r: .34, life: 7 }); } else if (C.hp === 2) bit('roof', at0(-.6, 5), fl(1.3), CK, { q: face, r: .35 }); else if (C.hp === 1) { bit('wheel', at0(2.2, 1), [C.f * 12, -4, 6], CK, { r: .95, w: [0, C.f * 9, 0], q: face }); bit('door', at0(-.5, 3), fl(), CK, { q: face, r: .25 }); }
    else { S.pts += 5; S.why = `That’s the end of it, ${S.pts}`; C.dead = .001; C.jv += 6; bit('hood', at0(2.6, 3), fl(1.5), CK, { q: face, r: .3 }); bit('wheel', at0(-2.2, 1), [-C.f * 7, -6, 6], CK, { r: .95, q: face }); snd.noise(.35, 300, 1.1, { type: 'lowpass', to: 90 }); snd.tone(.2, 160, 1.4, { type: 'sawtooth', to: 40 }); }
    U.say(S.why, 1500, true);
  }
  // the sheep: a ball coming down scares the ones near it, straight away from it; whoever runs in at a gate stays there
  const penX = i => i ? PEN.x : -PEN.x, penned = i => S.sheep ? S.sheep.filter(q => q.pen === i).length : 0;
  function flock() { const n = FLOCK[CI()], a0 = R() * 6; S.sheep = Array.from({ length: n }, (_, i) => { const a = a0 + i * 2.4, d = 2 + 3.1 * Math.sqrt(i); return { x: Math.cos(a) * d, y: PEN.y + Math.sin(a) * d * 1.15 + (R() - .5) * 2, vx: 0, vy: 0, a: R() * 6.28, pen: -1, ph: R() * 6, k: .92 + R() * .16, hop: 0, eat: R(), run: 0, wob: 0 }; }); S.sheep.forEach(q => { q.x0 = q.x; }); }
  const baa = (g, k = 1) => { const f = (290 + R() * 120) * k; for (let i = 0; i < 6; i++) snd.tone(g * (i ? .8 : 1), f * (i % 2 ? .93 : 1.04), .075, { type: 'sawtooth', at: i * .062, atk: .012, to: f * .92 }); };
  function scare(b) { const r0 = SCARE[CI()] * (b.hops > 1 ? .5 : 1); let n = 0; for (const q of S.sheep) { if (q.pen >= 0) continue; const dx = q.x - b.p[0], dy = q.y - b.p[1], d = Math.hypot(dx, dy); if (d > r0) continue; const f = 1 - d / r0, v = (12 + 17 * f) * (b.hops > 1 ? .5 : 1), l = d || 1; q.vx += dx / l * v; q.vy += dy / l * v; q.hop = 1; q.run = 1; n++; } if (n) { S.scared = true; baa(.05); if (n > 2) setTimeout(() => { if (on() && S.sheep) baa(.04, 1.2); }, 170); } }
  function sheepTick(dt) {
    for (const q of S.sheep) {
      const sp = Math.hypot(q.vx, q.vy), f = Math.exp(-dt * (q.pen >= 0 ? 2.4 : 1.05)), wasx = q.x; q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.ph += sp * dt * 1.5; q.run = mix(q.run, clamp(sp / 6, 0, 1), 1 - Math.exp(-dt * 5)); q.hop = Math.max(0, q.hop - dt * 2.4); if (sp > .6) { let d = Math.atan2(q.vy, q.vx) - q.a; d = Math.atan2(Math.sin(d), Math.cos(d)); q.a += d * (1 - Math.exp(-dt * 9)); }
      for (const i of n2() > 1 ? [0, 1] : [S.home]) { const cx = penX(i), g = Math.sign(-cx), ix = (q.x - cx) * g, iy = q.y - PEN.y; if (q.pen === i) { q.x = cx + g * clamp(ix, -PEN.w + 2.4, PEN.w - 2.6); q.y = PEN.y + clamp(iy, -PEN.h + 1.8, PEN.h - 1.8); } else if (q.pen < 0 && Math.abs(ix) < PEN.w && Math.abs(iy) < PEN.h) { if ((wasx - cx) * g >= PEN.w - .8 || ix > PEN.w - 1.6) { q.pen = i; q.vx *= .8; snd.tone(.08, 520, .2, { type: 'triangle', to: 780 }); U.say('In', 500); } else { q.x = wasx; if (Math.abs(iy) > PEN.h - 2) { q.y = PEN.y + Math.sign(iy) * (PEN.h + .1); q.vy *= -.3; } else q.vx *= -.4; } } }
      if (q.pen < 0) for (const i of n2() > 1 ? [0, 1] : [S.home]) { const g = -Math.sign(penX(i)), ix = (q.x - penX(i)) * g - PEN.w, iy = q.y - PEN.y; if (ix > -.5 && ix < 7 && Math.abs(iy) < PEN.h + 1 + ix * .9 && q.vx * g < -.5) { const lim = PEN.h - 2; if (Math.abs(iy) > lim) { q.y -= Math.sign(iy) * Math.min(Math.abs(iy) - lim, Math.abs(q.vx) * dt * 1.6); if (q.vy * iy > 0) q.vy *= Math.exp(-dt * 8); } } }   /* the wings lead them in */
      if (q.pen < 0 && sp < .9 && S.phase !== 'fly') { const dx = -q.x, dy = PEN.y - q.y, d = Math.hypot(dx, dy); if (d > 11) { q.x += dx / d * 2.1 * dt; q.y += dy / d * 2.1 * dt; q.ph += dt * 2.6; q.run = mix(q.run, .32, dt * 5); q.eat = Math.max(0, q.eat - dt * 3); let e = Math.atan2(dy, dx) - q.a; e = Math.atan2(Math.sin(e), Math.cos(e)); q.a += e * (1 - Math.exp(-dt * 2.5)); } }   /* left alone, they walk back together */
      if (q.pen < 0) { if (Math.abs(q.x) > 40) { q.x = Math.sign(q.x) * 40; q.vx *= -.5; } if (q.y < 72 || q.y > 140) { q.y = clamp(q.y, 72, 140); q.vy *= -.5; } }
      for (const o of S.sheep) if (o !== q && o.pen === q.pen) { const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || .1; if (d < 3.7) { const k = (3.7 - d) / d * .5 * Math.min(1, dt * 6); q.x += dx * k; q.y += dy * k; } } q.eat = sp < .7 ? Math.min(1, q.eat + dt * .8) : Math.max(0, q.eat - dt * 5);
    }
  }
  // the piano: it sways under its balloons, sinks as they go, and when two are left it comes down
  const BC = [[.72, .03, .04], [.90, .50, .02], [.03, .26, .62], [.05, .42, .14], [.55, .05, .38], [.86, .80, .74], [.02, .42, .46]], SWAY = [0, 2.5, 5, 8];
  function newPiano() { return { t: 0, x: 0, z: GZ + 60, v: 0, tilt: 0, tv: 0, fall: 0, down: 0, hit: 0, bal: Array.from({ length: NB }, (_, i) => { const a = i * 2.4 + .5, d = i ? 2.2 + 1.9 * Math.sqrt(i) : 0; return { x: Math.cos(a) * d * 1.25, y: Math.sin(i * 1.7) * 1.2, z: 15.5 + Math.sin(a) * d * .85, c: BC[i % 7], pop: false, dx: 0, dz: 0, vx: 0, vz: 0, s: i }; }) }; }
  const alive = () => S.pn.bal.filter(b => !b.pop).length, pnX = t => SWAY[CI()] * Math.sin(t * .8), balAt = (b, x = S.pn.x) => [x + b.x + b.dx + .3 * Math.sin(S.pn.t * 1.1 + b.s), PY + b.y, S.pn.z + b.z + b.dz + .25 * Math.sin(S.pn.t * 1.4 + b.s * 2)];
  function pianoTick(dt, m) {
    const N = S.pn; N.t += dt; N.tv += (-N.tilt * 9 - N.tv * 1.1) * dt + (m.onKick && !N.fall ? (R() - .5) * .10 : 0); if (!N.down) N.tilt += N.tv * dt; for (const b of N.bal) { b.vx += (-b.dx * 30 - b.vx * 3) * dt; b.vz += (-b.dz * 30 - b.vz * 3) * dt; b.dx += b.vx * dt; b.dz += b.vz * dt; if (N.fall && !b.pop) { b.vz += 34 * dt; b.dz += (N.fall ? 9 * dt : 0) - (N.down ? 0 : N.v * dt); } }
    if (!N.fall) { N.x = pnX(N.t); const to = GZ + 6.4 + .75 * alive(); N.z += (to - N.z) * (1 - Math.exp(-dt * 1.7)); return; }
    N.fall += dt; if (N.down) { N.down += dt; return; } N.v -= GR * 1.5 * dt; N.z += N.v * dt; if (N.z > GZ + 4) return; N.z = GZ + 4; N.down = .001; const P = [N.x, PY, GZ + 3];
    [33, 41, 49, 58, 65, 78, 98, 117, 139, 185, 247, 311, 415, 587, 831].forEach((f, i) => snd.tone(.13, f * (1 + (R() - .5) * .03), 2.2 + R() * 1.6, { type: i < 7 ? 'triangle' : 'sine', at: R() * .09 })); snd.noise(.5, 500, .7, { type: 'lowpass', to: 80 }); for (let i = 0; i < 5; i++) snd.tone(.08, 500 + R() * 900, .8, { at: .3 + i * .16 + R() * .1 });
    const fly2 = (k = 1) => [(R() - .5) * 13 * k, (R() - .7) * 9 * k, (5 + R() * 8) * k]; for (const s of [-1, 1]) { bit('side', [P[0] + s * 4.4, PY, GZ + 4], [s * 5, -1, 4], 1, { r: .5, life: 14, w: [0, s * 1.6, .4] }); bit('leg', add(P, [s * 3, -2, 0]), fly2(), 1, { r: .3, life: 14 }); } bit('lid', add(P, [0, 0, 4]), [1, -4, 9], 1, { r: .3, life: 14, w: [-2.4, .5, .4] }); bit('front', add(P, [0, -1.5, 1]), [-1, -7, 5], 1, { r: .3, life: 14, w: [1.7, 0, .3] }); bit('harp', add(P, [0, .5, 0]), [0, .4, 2], 1, { r: 1.7, life: 14, w: [.4, 0, 0] });
    for (let i = 0; i < 22; i++) bit(i % 3 ? 'key' : 'black', add(P, [(i - 11) * .4, -2, 1]), fly2(1.1), 1, { r: .16, life: 14 }); if (S.b) S.b.v[2] = 0;
  }
  function pianoHit(b) {
    const N = S.pn; if (N.fall) return; for (const q of N.bal) { if (q.pop || N.fall) continue; const c = balAt(q), r = BRR[CI()]; if (Math.hypot(b.p[0] - c[0], (b.p[1] - c[1]) * .8, b.p[2] - c[2]) > r + .4) continue; q.pop = true; S.pts++; b.v = b.v.map(v => v * .8); snd.noise(.4, 2200, .09, { to: 500 }); snd.tone(.25, 240, .09, { to: 80 }); for (let i = 0; i < 9; i++) { const a = R() * 6.28, e = R() * 2 - 1, d = [Math.cos(a), Math.sin(a) * .7, e]; bit('scrap', add(c, d, r * .8), d.map(v => v * (7 + R() * 7)), r * (.22 + R() * .2), { tint: q.c, float: .72, life: 3.5, r: .1 }); }
      N.tv += clamp((c[0] - N.x) * -.06, -.5, .5); N.v = 0; for (const o of N.bal) { o.vx += (o.x - q.x) * .5; o.vz += (o.z - q.z) * .5; } b.pops = (b.pops || 0) + 1; if (!N.fall) S.why = `${b.pops} balloon${b.pops > 1 ? 's' : ''}`; U.say(b.pops > 1 ? `${b.pops} with one ball` : 'Pop', 700); if (alive() <= 2 && !N.fall) { N.fall = .001; S.pts += 5; S.why = `Down it comes, ${S.pts}`; U.say('Look out below', 1200, true); } }
    if (!b.plonk && !N.fall && Math.abs(b.p[0] - N.x) < 5 && Math.abs(b.p[1] - PY) < 2 && Math.abs(b.p[2] - N.z) < 3.8) { b.plonk = true; b.v = [b.v[0] * .4, -b.v[1] * .25, b.v[2] * .4]; S.pts++; S.why = S.why ? S.why + ' and a plonk' : 'Plonk, 1'; N.tv += (b.p[0] > N.x ? -1 : 1) * .35; U.say('Plonk', 700); [131, 139, 165, 196, 233].forEach(f => snd.tone(.11, f * (R() < .5 ? 1 : 2), 1.3, { type: 'triangle' })); }
  }
  function oddTick(dt, m) { if (!odd()) return; bitsTick(dt); if (S.cart) cartTick(dt, m); if (S.sheep) sheepTick(dt); if (S.pn) pianoTick(dt, m); }
  function oddHit(b) { if (S.cart) cartHit(b); if (S.pn) pianoHit(b); if (S.sheep) { if (b.hops !== (b.was || 0)) { b.was = b.hops; if (b.hops < 4) scare(b); } if (b.ph === 'air' && !b.bonk && b.p[2] < GZ + 4.2) for (const q of S.sheep) if (Math.hypot(b.p[0] - q.x, b.p[1] - q.y) < 2.2) { b.bonk = true; b.v = [b.v[0] * .3, -b.v[1] * .2, 7]; q.wob = 1; q.hop = 1; q.vy += 9; q.vx += b.v[0]; S.scared = true; baa(.09, 1.3); U.say('Off the wool', 700); break; } } }
  /** the ball has stopped; so has what it set going */
  const settled = () => !odd() || S.t > 9 || (S.sheep ? S.sheep.every(q => Math.hypot(q.vx, q.vy) < 1.1) : S.pn ? !S.pn.fall || S.pn.down > 1.3 : true);
  /** the computer in the odd games: picks a spot, and hits it as well as it can */
  function planOdd() {
    const L = lvOf(hitter()), W = windNow(), gk = S.cl.greens; S.own = false; S.bend = 0; if (S.sheep) aim(...herd()); if (S.cart) aim(cartAt(3.6), S.cart.ty); let bq = null; if (S.pn) { const l = S.pn.bal.filter(b => !b.pop); bq = l[R() * l.length | 0]; const c = balAt(bq, pnX(S.pn.t + 3.2)); aim(c[0], PY, c[2]); }
    let g = goldOf(), a = az(), pw = g.m || 1; for (let it = 0; it < 2; it++) { const s = shotOf(S.club, Math.min(1, pw), 0, 'pure', 0); s.d = a; const b = launch(s); while (!(S.pn ? b.p[1] >= PY : b.first) && b.t < 12) fly(b, W, gk, 1 / 120); if (S.cart && !it) { const x = cartAt(1.3 + b.t / FAST); aim(x, S.cart.ty); g = goldOf(); pw = g.m || pw; } const T = S.tg; a += (T[0] - (b.first && !S.pn ? b.first[0] : b.p[0])) / T[1] * 57.3 * (S.cart && !it ? 0 : 1); if (S.cart && !it) a = az(); }
    const [lo, hi] = S.cl.win; return { c: S.club, pw: clamp(pw + gauss() * L.pw * .55, .1, 1), cu: 0, a: a + gauss() * L.cu * 6, pz: (lo + hi) / 2 };
  }
  /** where a ball would send the most sheep the computer's way */
  function herd() { const i = n2() > 1 ? S.turn : S.home, gx = penX(i) - Math.sign(penX(i)) * (PEN.w - 1), r0 = SCARE[CI()]; let best = -1e9, at1 = [0, 118]; for (let n = 0; n < 60; n++) { const q = S.sheep[R() * S.sheep.length | 0], x = q.x + (R() - .5) * 26, y = q.y + (R() - .5) * 26; let v = 0; for (const s of S.sheep) { if (s.pen >= 0) continue; const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1; if (d > r0) continue; const go = (12 + 17 * (1 - d / r0)) / 1.05, nx = s.x + dx / d * go, ny = s.y + dy / d * go, was = Math.hypot(s.x - gx, s.y - PEN.y), now = Math.hypot(nx - gx, ny - PEN.y), inn = Math.sign(gx) * (nx - gx) > 0 && Math.abs(s.y + (ny - s.y) * clamp((gx - s.x) / (nx - s.x || 1), 0, 1) - PEN.y) < PEN.h; v += inn ? 30 : was - now; } if (v > best) { best = v; at1 = [x, y]; } } return at1; }
  // ---- the lesson, on the greens: aim, swing, bend, the clubs, the wind
  const lesson = () => { U.run = 'target'; start(); const n = () => S.shots[0].length, hit = (c, ok) => { c.n = c.n == null ? n() + (S.phase === 'fly' || S.phase === 'down' ? 1 : 0) : c.n; if (n() > c.n) { c.n = n(); return ok(); } return false; }; return [
    { say: { pc: 'Point at the red flag, the nearest one, or move the ring there with the arrow keys.', touch: 'Pull down from anywhere and hold. That takes the club back: farther is harder.' }, done: c => U.touch || !U.hm ? !!drag && drag.pw > .45 : S.eye && c.t > .5 && greenAt(S.tg[0], S.tg[1]) === 0 },
    { say: { pc: 'Hold the mouse button, or Space. Let go in the gold.', touch: 'Hold still at the bottom until the ring meets the gold one, then flick straight up.' }, done: c => { if (S.phase === 'fly' && c.k !== S.k) { c.k = S.k; return S.q === 'pure' && !S.word; } return false; } },
    { say: { pc: 'The gold is the right strength for the spot you point at. Land one on any green.', touch: 'The label says how far it will go. The red flag is at 100 yards. Land one on any green.' }, done: c => hit(c, () => S.shots[0][n() - 1] > 0) },
    { say: { pc: 'Each club goes its own way. Press 1, 2 and 3, or C, and watch the ring and the gold.', touch: 'Tap the club at the bottom right to change it. Try all three.' }, done: c => { c.s = c.s || {}; c.s[S.club] = 1; return S.own && Object.keys(c.s).length > 2; } },
    { say: { pc: 'Q and E, or the wheel, bend it. Bend one and hit it.', touch: 'Lean the flick to one side to bend it. Bend one.' }, done: c => { if (S.phase === 'fly' && c.k !== S.k) { c.k = S.k; return Math.abs(S.shot.tilt) > .06; } return false; } },
    { say: 'The wind is by your name, and it isn’t in the ring. Aim to the side it blows from, and land one more on a green.', done: c => hit(c, () => S.shots[0][n() - 1] > 0) }]; };
  // ---- time
  let time = 0, beat = .55, lastK = -9, dropT = -9, flash = 0, view = 'A', vz = { s: 0, z: 1, tp: [0, 0] }, trail = [], drag = null, lastDt = .016;
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); S.idle += dt;
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beat = mix(beat, d, .3); lastK = time; }
    if (m.onDrop) { dropT = time; flash = Math.max(flash, .7); }
    if (U.open() && on()) return; S.t += dt; const w = hitter();
    if (S.phase === 'free' || S.phase === 'ready') {
      const cpu = w.cpu || (!on() && !w.far); if (cpu && S.t > (S.phase === 'free' ? S.auto : .9)) { const p = plan(); S.own = true; pick(p.c); S.cpu = p; S.phase = 'back'; S.t = 0; }
    }
    if (S.cpu && S.phase === 'back') { S.s = Math.min(S.cpu.pw, S.t / .85) ; if (S.t > .85) { S.phase = 'hold'; S.t = 0; } }
    else if (S.cpu && S.phase === 'hold' && S.t >= S.cpu.pz) { const p = S.cpu; S.cpu = null; swing(p.pw, p.cu, p.pz, null, p.a); }
    if (on() && local(w) && ['ready', 'back', 'hold'].includes(S.phase)) { const v = aimB() ? 'B' : 'A'; if (v !== view) { view = v; vz.s = 0; } if (S.phase === 'ready' && view === 'B') { if (S.again && last && RF.s) { S.again = false; pointAt(...last); } if (keys.l || keys.r || keys.u || keys.d) nudge(((keys.r || 0) - (keys.l || 0)) * dt * .7, ((keys.u || 0) - (keys.d || 0)) * dt * .7); } }
    oddTick(dt, m);
    if (S.phase === 'down' && time - S.sw.t0 >= DS) impact();
    if (S.b && (S.phase === 'fly' || S.phase === 'show')) {
      const b = S.b, bt = (time - S.hitT) * FAST; let n = 0; const was = b.hops; while (b.t < bt && b.ph !== 'rest' && n++ < 400) { fly(b, S.W, S.cl.greens); if (odd()) oddHit(b); }
      if (b.hops > was) snd.noise(.05 / b.hops, 260, .08, { type: 'lowpass', to: 120 });
      if (b.ph === 'air' || trail.length < 2) { trail.push(b.p.slice()); if (trail.length > 400) trail.shift(); }
      if (view === 'A' && bt > (odd() ? .3 : .8) && b.ph === 'air' && b.v[1] > 8) view = 'B';
      if (S.phase === 'fly' && b.ph === 'rest' && settled()) { if (U.net && w.far && !S.heard && S.t < 3) {} else { if (S.heard) { b.p[0] = S.heard.p[0]; b.p[1] = S.heard.p[1]; } result(); if (S.heard && on()) { S.shots[S.turn][S.shots[S.turn].length - 1] = S.heard.v; score(S.turn); bar(); } S.heard = null; } }
    }
    if (S.phase === 'show' && S.t > 2.6 && !(U.net && w.far && !S.got && S.t < 7)) next();
  }
  // ---- your hands: pull down to take it back, hold till the ring meets the gold one, flick up through the ball
  const cv = U.cv, canSwing = () => on() && !U.open() && local(hitter()) && ['ready', 'back', 'hold'].includes(S.phase) && !S.sw && !S.cpu;
  const PULL = () => Math.min(G.H * .3, 250), RING = t => 12 + 100 * t;
  function pwShow(x, y) { pwE.hidden = false; pwE.style.left = x + 'px'; pwE.style.top = y + 'px'; const pw = drag ? drag.pw : 0; pwE.textContent = `${CLUBS[S.club].n} · ${Math.round(carryAt(S.club, Math.min(1, pw)))} yd${pw > 1.02 ? ' · over' : ''}`; const g = odd() && drag && goldOf(), p = pw / 1.1; pwE.style.color = g && g.w && p >= g.w[0] && p <= g.w[1] ? '#ffd45a' : ''; }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); if (!canSwing() || view !== 'A' && !aimB() || drag) return;
    const [x, y] = U.spot(e); drag = { id: e.pointerId, x0: x, y0: y, bx: x, by: y, tb: time, up: false, pw: 0, x, y }; S.phase = 'back'; S.t = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const d = drag; if (!d || e.pointerId !== d.id) return; const [x, y] = U.spot(e); d.x = x; d.y = y;
    if (!d.up) { if (y > d.by + 3) { d.by = y; d.bx = x; d.tb = time; d.pw = clamp((y - d.y0) / PULL(), 0, 1.1); S.s = Math.min(1, d.pw); S.phase = 'back'; } if (d.by - d.y0 > 18 && time - d.tb > .03) S.phase = 'hold'; pwShow(d.bx, d.by - 30);
      if (d.by - d.y0 > 18 && y < d.by - 14) { d.up = true; d.pz = time - d.tb; } }
    if (d.up && (d.by - y > Math.max(40, (d.by - d.y0) * .45))) fire(d);
  });
  function fire(d) { const dx = d.x - d.bx, dy = d.by - d.y; let cu = Math.atan2(dx, Math.max(1, dy)) / .5; cu = Math.abs(cu) < .08 ? 0 : clamp(cu, -1, 1); swing(d.pw, cu, d.pz); }
  const lift = e => { const d = drag; if (!d || e.pointerId !== d.id) return; if (d.up) fire(d); else { drag = null; pwE.hidden = true; if (S.phase === 'back' || S.phase === 'hold') { S.phase = 'ready'; S.back = time; S.from = Math.max(S.s, .001); S.s = 0; if (d.by - d.y0 > 18) U.say('Flick up through the ball', 1100); else if (odd() && Math.hypot(d.x - d.x0, d.y - d.y0) < 14) { S.phase = 'ready'; pointAt(d.x0, d.y0); snd.tone(.04, 720, .07, { type: 'triangle' }); } } } };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { drag = null; pwE.hidden = true; if (S.phase !== 'down') { S.phase = 'ready'; S.s = 0; } } });
  function key(e) {   // the arrows, Space and the mouse button are U.hold's, below
    const k = e.key.toLowerCase(); if (canPick() && ['1', '2', '3'].includes(k)) { S.own = true; pick(+k - 1, true); return true; } if (canPick() && k === 'c') { S.own = true; pick((S.club + 1) % 3, true); return true; }
    if (!canSwing()) return false; if (k === 'q' || k === 'e') { bendBy(k === 'q' ? -.25 : .25); return true; } if (KEYS[k]) { keys[KEYS[k]] = 1; U.touch = false; return true; } return false;
  }
  const bendBy = d => { S.bend = clamp(S.bend + d, -1, 1); S.eye = true; U.say(S.bend ? `Bend ${S.bend < 0 ? 'left' : 'right'} ${Math.abs(S.bend * 4)}` : 'Straight', 700); };
  cv.addEventListener('wheel', e => { if (!canSwing() || !held()) return; e.preventDefault(); const t = performance.now(); if (t - wheelT < 90) return; wheelT = t; bendBy(e.deltaY < 0 ? -.25 : .25); }, { passive: false }); let wheelT = 0;
  /** the arrow keys: x, y in seconds of full speed */
  function nudge(x, y) { last = null; S.again = false; S.eye = true; const T = S.tg; S.gm === 'piano' ? aim(T[0] + x * 16, PY, T[2] + y * 14) : aim(T[0] + x * 34, T[1] + y * 60); }
  /** from above while you aim; at the tee while you swing. The cart and the piano move, so there you go on looking at them */
  const aimB = () => (held() || odd()) && (S.phase === 'ready' || S.gm === 'cart' || S.gm === 'piano' || !held());
  U.hold({ can: () => canSwing() && !drag, rate: 1.25, bounce: false, point: (X, Y) => { if (S.phase === 'ready') pointAt(X, Y); else last = [X, Y]; }, nudge: (x, y) => { if (S.phase === 'ready') nudge(x, y); }, zone: () => goldOf().w, begin: () => { S.eye = true; S.phase = 'back'; S.t = 0; },
    lift: p => { if (p) S.s = Math.min(1, p * 1.1); else if (S.phase === 'back') { S.phase = 'ready'; S.back = time; S.from = Math.max(S.s, .001); S.s = 0; } },
    go: (p, off) => { const g = goldOf(), o = g.w ? off : 0, n = Math.abs(o), s = shotOf(S.club, p * 1.1, 0, 'pure', 0); s.d = +(s.d + az() + (o > 1 ? gauss() * Math.min(3, (n - 1) * .5) * S.cl.curve : 0)).toFixed(3); s.tilt = +(s.tilt + tilt()).toFixed(4); S.word = g.w && n > 1 ? o > 0 ? 'Too hard' : 'Too soft' : ''; swing(p * 1.1, 0, 0, { shot: s, q: 'pure', e: 0 }); } });
  function mswing(m) { if (!canSwing() || drag) return; const ch = U.ch(), pw = clamp(.2 + m.power * .95, .1, 1.1), cu = clamp(m.twist / 35, -1, 1), [lo, hi] = S.cl.win, pz = R() < [.9, .75, .6, .45][ch] ? (lo + hi) / 2 : R() < .5 ? lo * .5 : hi + .3 * R(); S.s = Math.min(1, pw); swing(pw, cu, pz); }
  // ---- the views: at the tee, the golfer low on the screen and the range above; for a shot in the air, the whole range, following it
  const pFeet = RA.pic(-1.5, -.4, 0), pFar = RA.pic(0, 236, GZ + 9), pAct = RA.pic(-.8, 0, .9), pBoard = RA.pic(0, 140, GZ + 4);
  /* the rooms' own lens stops at 60 m; the range goes on for 350, so the same picture is drawn with a deeper one */
  const deep = (rm, c) => { const A = rm.A, B = rm.B, K = new Float32Array([A[0], A[2], 0, 0, A[1], A[3], 0, 0, 0, 0, 1, 0, B[0], B[1], 0, 1]); G.VP = mul(K, mul(lens(c.tx, c.ty, .3, 1500), lookAt(c.eye, c.at, c.up))); };
  /** what the view from above has to show: its middle, and how far to each side and up and down */
  const FOC = () => ({ drive: { p: [0, 170, GZ], w: 52, h: 62 }, target: { p: [0, 150, GZ], w: 34, h: 46 }, pin: { p: [GREENS[S.pin].x * .6, GREENS[S.pin].y, GZ], w: 34, h: 34 }, cart: { p: [0, 100, GZ + 1], w: 34, h: 24 }, sheep: { p: [0, 106, GZ], w: 35.5, h: 22 }, piano: { p: [0, PY, GZ + 17], w: 20, h: 24 } }[S.gm]);
  function look(dt) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, t = I.t + (on2 ? 66 : 4), b = I.b + (on2 ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b;
    if (view === 'A') {
      const c = CAMA, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), s = clamp(h / Math.abs(pFar[1] - pFeet[1]), s0, s0 * 1.6), top = [pFar, pBoard].find(q => (q[1] - pFeet[1]) * s <= h);
      let cy = top ? t + h / 2 + s * (pFeet[1] + top[1]) / 2 : Hh - b + s * pFeet[1]; cy = clamp(cy, Hh - s * c.ty, s * c.ty);
      const cx = clamp(I.l + w / 2 - s * pAct[0], W - s * c.tx, s * c.tx); RA.look(s, cx, cy, 0); deep(RA, c); return;
    }
    const c = CAMB, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), bp = S.b ? S.b.p : [0, 80, GZ], rest = S.phase === 'show', aiming = !['down', 'fly', 'show', 'over'].includes(S.phase) && on(), foc = odd() || aiming ? FOC() : null, tp = foc ? RF.pic(...foc.p) : RF.pic(bp[0], bp[1], GZ + Math.max(0, bp[2] - GZ) * (rest ? 0 : .55));
    const z = foc ? clamp(Math.min(w * .5 / foc.w, h * .5 / foc.h) * Math.hypot(foc.p[0], foc.p[1] + 40, foc.p[2] - 58) / s0, 1, odd() ? 3.3 : 2.6) : rest ? 2.3 : 1 + .7 * clamp(Math.hypot(bp[0], bp[1]) / 260, 0, 1), k = 1 - Math.exp(-(dt || .016) * (rest ? 2.2 : 3));
    if (!vz.s) { vz.tp = foc ? tp : RF.pic(0, 40, GZ); vz.z = foc ? z : 1; vz.s = 1; } vz.z = mix(vz.z, z, k); vz.tp = [mix(vz.tp[0], tp[0], k * 1.4), mix(vz.tp[1], tp[1], k * 1.4)];
    const s = s0 * vz.z, cx = clamp(I.l + w / 2 - s * vz.tp[0], W - s * c.tx, s * c.tx), cy = clamp(t + h * .55 + s * vz.tp[1], Hh - s * c.ty, s * c.ty); RF.look(s, cx, cy, 0); deep(RF, c);
  }
  // ---- the live things
  const M = {
    torso: G.mesh(loft([[.13, .09, -.06], [.15, .1, .02], [.145, .095, .13], [.165, .105, .28], [.18, .11, .4], [.165, .1, .47], [.09, .07, .53], [.04, .04, .555]], 20)),
    pants: G.mesh(loft([[.09, .07, -.21], [.15, .11, -.15], [.165, .115, -.03], [.155, .105, .08], [.14, .095, .12]], 20)), belt: G.mesh(loft([[.158, .108, .06], [.16, .11, .1]], 20)),
    collar: G.mesh(loft([[.075, .065, .5], [.08, .07, .54], [.06, .055, .56]], 16)),
    neck: G.mesh(limb(.1, .05, .048, 10)), head: G.mesh(blob(.098, .108, .118)), hair: G.mesh(blob(.104, .112, .1)), cap: G.mesh(blob(.107, .116, .085)), brim: G.mesh(blob(.085, .06, .01)),
    ua: G.mesh(limb(.29, .056, .046)), sleeve: G.mesh(limb(.13, .066, .06)), fa: G.mesh(limb(.29, .044, .035)), hand: G.mesh(blob(.036, .026, .05)),
    th: G.mesh(limb(.44, .084, .062)), shin: G.mesh(limb(.43, .062, .05)), shoe: G.mesh(blob(.048, .055, .13)),
    shaft: CLUBS.map(c => G.mesh(loft([[0, 0, -.01], [.014, .014, 0], [.014, .014, .26], [.008, .008, .3], [.0055, .0055, c.len - .03], [.0045, .0045, c.len], [0, 0, c.len + .002]], 10))),
    head: [G.mesh(blob(.048, .038, .062, 18)), G.mesh(blob(.014, .026, .044, 14)), G.mesh(blob(.014, .03, .046, 14))],
    ball: G.mesh(globe(2, [.95, .95, .92, .4])),
    pole: G.mesh(lathe([[.03, 0, [.9, .9, .86, .5]], [.022, .02, [.9, .9, .86, .5]], [.022, 2.2, [.9, .9, .86, .5]], [.03, 2.22, [.9, .9, .86, .5]], [0, 2.25]], 10)),
    flag: G.mesh({ a: [0, 0, 2.18, .62, 0, 2.1, .62, 0, 1.76, 0, 0, 1.7], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], c: Array(4).fill([1, 1, 1, .7]).flat(), i: [0, 1, 2, 0, 2, 3] })
  };
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.02, .02, .02], [.30, .20, .10]];
  /** what a golfer wears: the first player the room's colors, the second the other way round */
  function kit(n) { const L = U.looks() || [lin(LOOKS[0][1]), lin(LOOKS[0][2]), lin(LOOKS[0][3])], f = S.faces[n % 2]; return n % 2 ? { shirt: L[1], cap: L[0], pants: [.05, .05, .06], skin: SKIN[f], hair: HAIR[f] } : { shirt: L[0], cap: L[1], pants: [.32, .29, .22], skin: SKIN[f], hair: HAIR[f] }; }
  // ---- the picture
  function figure(j, c) {
    const D = (m, p, q, col, sh = .5) => G.draw(m, pose(p, q), { tint: col, shine: sh }), fr = (a, b) => frame(V.sub(b, a), j.L), up = frame(j.A, j.L), W1 = [.86, .86, .84];
    D(M.torso, j.pel, up, c.shirt, .35); D(M.collar, j.pel, up, c.shirt, .35); D(M.pants, j.pel, up, c.pants, .3); D(M.belt, j.pel, up, [.04, .035, .03], .6); D(M.neck, add(j.neck, j.A, -.04), up, c.skin, .4); D(M.head, j.head, up, c.skin, .5);
    D(M.hair, add(add(j.head, j.F, -.025), j.A, -.005), up, c.hair, .3); D(M.cap, add(add(j.head, j.F, -.01), j.A, .035), up, c.cap, .35); D(M.brim, add(add(j.head, j.F, .1), j.A, .055), frame(add(j.A, j.F, .3), j.L), c.cap, .35);
    for (let i = 0; i < 2; i++) {
      D(M.ua, j.sh[i], fr(j.sh[i], j.el[i]), c.skin, .45); D(M.sleeve, j.sh[i], fr(j.sh[i], j.el[i]), c.shirt, .35); D(M.fa, j.el[i], fr(j.el[i], j.ha[i]), c.skin, .45);
      D(M.hand, j.ha[i], fr(j.el[i], j.ha[i]), i ? W1 : c.skin, .5);
      D(M.th, j.hip[i], fr(j.hip[i], j.kn[i]), c.pants, .3); D(M.shin, j.kn[i], fr(j.kn[i], j.an[i]), c.pants, .3);
      const f = nrm(add([j.F[0], j.F[1], 0], V.sub(j.an[i], j.kn[i]), .15)); D(M.shoe, add(add(j.an[i], f, .05), [0, 0, -.02]), frame(f, j.L), W1, .8);
    }
  }
  // the golfer of games/people.js: a polo with the club's colors, long pants, a cap, a glove on the lead hand; the shapes above stand in until they're loaded
  const PP = Parlor.people ? Parlor.people(G, B) : null;
  function golfer3(j, n) {
    const t = U.look.now(), f = PP.face(S.faces[n % 2] * 5 + n * 3 + 1, 1), a = lin(t[n % 2 ? 2 : 1]), b = lin(t[n % 2 ? 1 : 2]), bp = S.b ? S.b.p : [0, 0, TEE], up = clamp((j.an[0][2] - .08) / .11, 0, 1);
    const rig = PP.rig(j, { look: bp, grip: [j.b, j.b], foot: [nrm([1 - .5 * up, -.06 + .9 * up, -1.1 * up]), [.97, .24, 0]] });
    return { rig, kit: PP.kit([...f.kit, ['arms', 'skin'], ['teein', 'shirt'], ['polo', 'shirt'], ['pants', 'bottom'], ['belt', 'dark'], ['buckle', 'gear'], ['cap', 'hat'], ['peak', 'hat'], ['knob', 'hat'], ['shoe', 'shoe'], ['sole', 'sole'], ['laces', 'lace'], ['fist', 'skin', 1], ['gfist', 'glove', -1]]),
      c: { ...f.c, shirt: a, trim: b, bottom: n % 2 ? [.045, .05, .065] : [.36, .32, .24], hat: b, gear: [.6, .55, .4], shoe: [.82, .82, .8], glove: [.86, .86, .84], cuff: .165, band2: b, stripe: .012, decal: PP.shirt({ style: 'chest', a: t[n % 2 ? 1 : 2], b: '#F4F2EA' }) } };
  }
  function clubDraw(j, ci) {
    const q = frame(j.b, j.L); G.draw(M.shaft[ci], pose(add(j.g, j.b, -.05), q), { tint: [.55, .56, .6], shine: 1.2 });
    const h = add(j.g, j.b, CLUBS[ci].len - .05 + (ci ? .02 : .045)), toe = nrm(add(j.b, [0, 0, .9])); G.draw(M.head[ci], pose(h, frame(j.b, toe)), { tint: ci ? [.62, .63, .66] : [.07, .07, .08], shine: ci ? 1.3 : 1.6 });
  }
  /** the golfer now */
  function golfer() {
    const len = CLUBS[S.club].len, sw = S.sw;
    if (sw) { const dt = time - sw.t0; if (dt < DS) { const u = dt / DS; return golferAt(mix(sw.s0, 2, u * u), len, sw.top, u * 2.2); } return golferAt(Math.min(3, 2 + ease(clamp((dt - DS) / .7, 0, 1))), len); }
    if (S.phase === 'ready' || S.phase === 'free' || S.phase === 'wait' || S.phase === 'over') { const k = clamp((time - S.back) / .9, 0, 1); return golferAt(0, len, k < 1 ? (S.from > 2 ? 3 : S.from) : null, k, S.idle); }
    return golferAt(S.s, len, null, 1, 0);
  }
  function pins(sc) {
    const w = S.W || windNow(), a = Math.atan2(w.y, w.x) + .25 * Math.sin(time * 5) * Math.min(1, Math.hypot(w.x, w.y) / 3), wd = Math.hypot(w.x, w.y) < .5 ? Math.atan2(-1, .3) + .15 * Math.sin(time * .7) : a, qf = qAxis(0, 0, 1, wd);
    GREENS.forEach((g, i) => { const pin = S.gm === 'pin' && on() && i === S.pin, k = sc * (pin ? 1.3 : 1); G.draw(M.pole, pose([g.x, g.y, GZ], [0, 0, 0, 1], k), { shine: .6 }); G.draw(M.flag, pose([g.x, g.y, GZ], qf, k), { tint: g.c, emis: g.c.map(v => v * .12 * (1 + flash)), shine: .3 }); });
  }
  // ---- what the odd games look like
  const wear = (g, s, o, q) => { const a = [], n = []; for (let i = 0; i < g.a.length; i += 3) { const p = [g.a[i] * s[0], g.a[i + 1] * s[1], g.a[i + 2] * s[2]], m = nrm([g.n[i] / s[0], g.n[i + 1] / s[1], g.n[i + 2] / s[2]]), P = q ? qRot(q, p) : p; a.push(P[0] + o[0], P[1] + o[1], P[2] + o[2]); n.push(...(q ? qRot(q, m) : m)); } return { a, n, c: g.c, i: g.i }; };
  function pipe(path, r, col, seg = 10) { const a = [], n = [], c = [], ix = [], N = path.length - 1; let u0 = null; for (let i = 0; i <= N; i++) { const t = nrm(V.sub(path[Math.min(N, i + 1)], path[Math.max(0, i - 1)])); let u = u0 ? V.sub(u0, t.map(v => v * V.dot(u0, t))) : V.cross(t, Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); u = nrm(u); u0 = u; const w = V.cross(t, u), R0 = typeof r === 'function' ? r(i / N) : r; for (let k = 0; k <= seg; k++) { const e = k / seg * 6.2832, d = [0, 1, 2].map(j => u[j] * Math.cos(e) + w[j] * Math.sin(e)); a.push(...add(path[i], d, R0)); n.push(...d); c.push(...col); if (i < N && k < seg) { const p = i * (seg + 1) + k; ix.push(p, p + 1, p + seg + 1, p + seg + 1, p + 1, p + seg + 2); } } } return { a, n, c, i: ix }; }
  /** a box with its corners rounded; k: how square */
  const box = (hx, hy, hz, col, o = [0, 0, 0], q, k = 7) => wear(globe(Math.max(hx, hy, hz) > 1.4 && Math.min(hx, hy, hz) > .25 ? 4 : 3, col, (x, y, z) => 1 / Math.pow(Math.abs(x) ** k + Math.abs(y) ** k + Math.abs(z) ** k, 1 / k)), [hx, hy, hz], o, q);
  /** one mesh holds 65,000 points at most, so a big thing is a few of them */
  const big = (...g) => { const all = []; let part = [], n = 0; for (const p of g) { const c = p.a.length / 3; if (n + c > 64000) { all.push(G.mesh(join(...part))); part = []; n = 0; } part.push(p); n += c; } all.push(G.mesh(join(...part))); return all; };
  const D2 = (m, p, q, s = 1, ex) => { if (Array.isArray(m)) { for (const one of m) D2(one, p, q, s, ex); return; } const o = pose(p, q, 1), k = Array.isArray(s) ? s : [s, s, s]; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] *= k[c]; G.draw(m, o, ex || { shine: .6 }); }, N0 = [0, 0, 0, 1], qz = a => qAxis(0, 0, 1, a), qy = a => qAxis(0, 1, 0, a);
  let CM = null, SM = null, PM = null; const PT = {};   /* PT: the bits that come off, by name */
  const YEL = [.80, .46, .02, .8], DARK = [.02, .022, .028, .9], STEEL = [.40, .42, .45, 1.1], WHT = [.82, .80, .75, .5], RUB = [.022, .022, .024, .35];
  const wheelG = () => join(wear(lathe([[.40, -.32, RUB], [.80, -.32, RUB], [.93, -.20, RUB], [.95, 0, RUB], [.93, .20, RUB], [.80, .32, RUB], [.40, .32]], 28), [1, 1, 1], [0, 0, 0], qAxis(1, 0, 0, Math.PI / 2)), ...[-1, 1].map(s => wear(lathe([[.52, .26, WHT], [.44, .36, WHT], [.20, .33, STEEL], [.12, .40, STEEL], [0, .41]], 20), [1, 1, 1], [0, 0, 0], qAxis(1, 0, 0, s * Math.PI / 2))), ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.2566; return wear(globe(1, DARK), [.07, .40, .07], [Math.cos(a) * .32, 0, Math.sin(a) * .32]); }));
  function cartMesh() {
    const gang = [box(2.0, .16, .14, YEL, [0, -2.3, .4]), box(2.0, .16, .14, YEL, [0, 2.3, .4]), box(1.6, .12, .12, STEEL, [-2.3, 0, .3])]; for (const x of [-1.0, .9]) { for (let i = 0; i < 9; i++) gang.push(wear(lathe([[0, -.05, WHT], [.98, -.03, [.62, .05, .03, .7]], [1.0, 0, [.62, .05, .03, .7]], [.98, .03, WHT], [0, .05]], 26), [1, 1, 1], [x, -2 + i * .5, 0], qAxis(1, 0, 0, Math.PI / 2))); gang.push(pipe([[x, -2.4, 0], [x, 2.4, 0]], .10, STEEL)); }
    for (const x of [-.05]) { gang.push(box(.55, 2.1, .30, [.12, .13, .15, .8], [x, 0, .85])); for (let i = 0; i < 26; i++) gang.push(wear(globe(1, [.86, .86, .82, .6]), [.21, .21, .21], [x + ((i * .37) % .8) - .4, -1.9 + i * .15, 1.12 + ((i * .61) % .2)])); }
    const roof = join(box(2.0, 1.75, .15, YEL), box(1.5, 1.3, .08, WHT, [0, 0, .15]), wear(lathe([[.34, .14, DARK], [.34, .26, DARK], [.28, .27, [.95, .30, .02, 1.6]], [.27, .55, [.95, .30, .02, 1.6]], [.16, .70, [.95, .36, .04, 1.6]], [0, .74]], 20), [1, 1, 1], [.6, 0, 0]));
    const bars = []; for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) bars.push(pipe([[-2.2 + i * .56, s * 1.62, 2.1], [-2.2 + i * .56, s * 1.62, 4.75]], .05, STEEL, 6)); for (const z of [2.7, 3.3, 3.9, 4.4]) bars.push(pipe([[-2.3, s * 1.62, z], [.7, s * 1.62, z]], .035, STEEL, 6)); } for (const x of [-2.35, .75]) for (let i = 0; i < 5; i++) bars.push(pipe([[x, -1.5 + i * .75, 2.1], [x, -1.5 + i * .75, 4.75]], .05, STEEL, 6));
    const body = big(box(3.6, 1.6, .55, YEL, [0, 0, 1.55]), box(3.4, 1.4, .3, DARK, [0, 0, 1.0]), box(1.5, 1.45, 1.25, DARK, [-.8, 0, 3.3]), box(.34, 1.62, .26, DARK, [3.7, 0, 1.25]), box(.30, 1.55, .22, DARK, [-3.75, 0, 1.25]), ...[-1, 1].flatMap(s => [box(.10, .26, .20, [.95, .88, .62, 1.7], [3.62, s * 1.1, 1.75]), box(.08, .22, .14, [.75, .02, .02, 1.4], [-3.62, s * 1.2, 1.7]), box(1.05, .12, .10, DARK, [2.3, s * 1.55, 2.0]), box(1.05, .12, .10, DARK, [-2.2, s * 1.55, 2.0])]), ...bars, box(.65, 1.4, .5, [.14, .15, .17, .7], [-3.0, 0, 2.4]), ...Array.from({ length: 18 }, (_, i) => wear(globe(1, [.86, .86, .82, .6]), [.21, .21, .21], [-3.4 + ((i * .37) % .85), -1.1 + (i % 6) * .44, 2.88 + ((i * .53) % .22)])));
    PT.gang = big(...gang); PT.roof = G.mesh(roof); PT.wheel = G.mesh(wheelG()); PT.hood = G.mesh(join(box(1.15, 1.45, .16, YEL), box(.9, .10, .05, DARK, [0, -.6, .15]), box(.9, .10, .05, DARK, [0, .6, .15]))); PT.door = G.mesh(join(box(.8, .08, 1.0, YEL), box(.6, .10, .5, DARK, [0, 0, .3]))); PT.ball = G.mesh(globe(2, [.9, .9, .86, .7])); PT.puff = G.mesh(globe(3, [.16, .16, .17, .1], (x, y, z) => 1 + .13 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 + x * 2))); CM = { body, engine: G.mesh(join(box(.8, 1.0, .5, STEEL, [0, 0, 0]), ...[-1, 0, 1].map(i => wear(lathe([[.2, 0, DARK], [.2, .4, DARK], [0, .42]], 12), [1, 1, 1], [i * .5, 0, .4])), pipe([[-.6, -.6, .4], [0, -.9, .7], [.6, -.6, .4]], .08, [.5, .05, .03, .6]))) };
  }
  function drawCart() {
    const C = S.cart; if (!CM) cartMesh(); const q0 = qz(C.yaw), lim = C.hp < 2 ? .09 : 0, q = qMul(q0, qMul(qy(C.jolt * .25 + lim), qAxis(1, 0, 0, .02 * Math.sin(C.roll * 1.7) + C.jolt * .18))), up = .10 * Math.abs(C.jolt) + (C.hp < 2 ? .10 * Math.abs(Math.sin(C.roll)) : 0) - (C.dead ? .55 : 0), c = [C.x, C.y, GZ + up], at2 = (x, y, z) => add(c, qRot(q, [x * CK, y * CK, z * CK]));
    D2(CM.body, c, q, CK, { shine: .9 }); if (C.hp > 2) D2(PT.roof, at2(-.8, 0, 4.85), q, CK); if (C.hp > 3) { const s = Math.sin(C.roll * 2) * .03; D2(PT.gang, add([C.x, C.y, GZ + CK], qRot(q0, [6.1 * CK, 0, s])), q0, CK); } if (C.hp > 0) D2(PT.hood, at2(2.45, 0, 2.18), q, CK); else D2(CM.engine, at2(2.4, 0, 2.1), q, CK);
    if (C.hp > 1) D2(PT.door, at2(-.2, -1.72, 2.9), q, CK); for (const x of [-2.3, 2.3]) for (const s of [-1, 1]) { if (x > 0 && s < 0 && C.hp < 2 || x < 0 && s < 0 && C.hp < 1) continue; D2(PT.wheel, add([C.x, C.y, GZ + .95 * CK], qRot(q0, [x * CK, s * 1.6 * CK, 0])), qMul(q0, qy(C.roll)), CK); }
  }
  function sheepMesh() {
    const WOOL = [.80, .76, .66, .12], FACE = [.035, .030, .030, .5], lump = (x, y, z) => 1 + .055 * Math.sin(x * 9 + 1) * Math.sin(y * 9 + 2) * Math.sin(z * 9) + .045 * Math.sin(x * 15 + y * 11) * Math.cos(z * 14), col = (x, y, z) => { const k = .80 + .20 * clamp(z + .5, 0, 1); return [WOOL[0] * k, WOOL[1] * k, WOOL[2] * k, .12]; }, puffs = Array.from({ length: 34 }, (_, i) => { const z = 1 - 2 * (i + .5) / 34, a = i * 2.4, r = Math.sqrt(1 - z * z); return z < -.75 ? null : wear(globe(2, col), [.46, .42, .42], [Math.cos(a) * r * 1.75, Math.sin(a) * r * 1.12, 2.45 + z * 1.12]); }).filter(Boolean);
    SM = { body: big(wear(globe(4, col, lump), [1.95, 1.28, 1.28], [0, 0, 2.45]), ...puffs, wear(globe(2, col), [.34, .30, .30], [-2.15, 0, 2.7])), leg: G.mesh(join(pipe([[0, 0, .1], [.02, 0, -.7], [0, 0, -1.35]], u => .20 - .06 * u, FACE), wear(globe(2, [.015, .012, .012, .8]), [.20, .16, .13], [.04, 0, -1.38]))),
      head: G.mesh(join(wear(globe(3, FACE), [.72, .43, .46], [.62, 0, .02], qy(.42)), wear(globe(3, col, lump), [.52, .50, .46], [.18, 0, .36]), ...[-1, 1].flatMap(s => [wear(globe(2, FACE), [.15, .42, .10], [.18, s * .66, .16], qAxis(1, 0, 0, s * -.35)), wear(globe(2, [.84, .82, .76, 1.4]), [.11, .08, .12], [.66, s * .36, .24]), wear(globe(1, [.01, .01, .01, 2]), [.06, .05, .07], [.72, s * .415, .24])]))) };
    const WOOD = [.46, .30, .15, .3], POST = [.34, .21, .10, .3], w = PEN.w, h = PEN.h, rails = [], post = (x, y) => rails.push(box(.30, .30, 1.75, POST, [x, y, 1.6], null, 9), box(.36, .36, .12, WOOD, [x, y, 3.4])), rail = (x0, y0, x1, y1) => { for (const z of [1.1, 2.0, 2.9]) rails.push(box(Math.max(.10, Math.abs(x1 - x0) / 2), Math.max(.10, Math.abs(y1 - y0) / 2), .20, WOOD, [(x0 + x1) / 2, (y0 + y1) / 2, z + .04 * Math.sin(x0 * 3 + y0 + z * 5)], null, 12)); };
    for (let i = 0; i <= 4; i++) { const y = -h + i * h / 2; post(-w, y); if (i < 4) rail(-w, y, -w, y + h / 2); } for (const y of [-h, h]) for (let i = 1; i <= 3; i++) { const x = -w + i * w * 2 / 3; post(x, y); rail(x - w * 2 / 3, y, x, y); }
    for (const s of [-1, 1]) { const x0 = w, y0 = s * h, x1 = w + 5.2, y1 = s * (h + 4.7), a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0) / 2; post(x1, y1); for (const z of [1.1, 2.0, 2.9]) rails.push(box(l, .10, .20, WOOD, [(x0 + x1) / 2, (y0 + y1) / 2, z], qz(a), 12)); }
    const hay = box(2.0, 1.3, .9, [.62, .42, .12, .1], [-w + 3, -h + 2.6, .9], qz(.3), 8), pole = [pipe([[w, -h, 3], [w, -h, 8.4]], .11, WHT), pipe([[w, h, 3], [w, h, 8.4]], .11, WHT)]; SM.pen = big(...rails, hay, ...pole); SM.flag = G.mesh({ a: [0, 0, 0, 2.6, 0, -.7, 0, 0, -1.5], n: [0, -1, 0, 0, -1, 0, 0, -1, 0], c: Array(3).fill([1, 1, 1, .6]).flat(), i: [0, 1, 2] });
  }
  const PCOL = [[.86, .52, .05], [.06, .32, .72]];
  function drawSheep() {
    if (!SM) sheepMesh(); for (const i of n2() > 1 ? [0, 1] : [S.home]) { const q = i ? qz(Math.PI) : N0; D2(SM.pen, [penX(i), PEN.y, GZ], q); for (const s of [-1, 1]) D2(SM.flag, add([penX(i), PEN.y, GZ + 8.3], qRot(q, [PEN.w, s * PEN.h, 0])), qz(.25 * Math.sin(time * 3 + i + s) + (i ? Math.PI : 0)), 1, { tint: PCOL[i], shine: .4 }); }
    for (const q of S.sheep) { const h = Math.sin(clamp(q.hop, 0, 1) * Math.PI) * .9, tr = q.run, b = .16 * tr * Math.abs(Math.sin(q.ph * 2)), Q = qMul(qz(q.a), qy(-.10 * tr * Math.sin(q.ph * 2))), c = [q.x, q.y, GZ + h + b]; D2(SM.body, c, Q, [q.k, q.k * (1 + .05 * q.hop), q.k * (1 - .06 * q.hop)], { shine: .15 });
      const e = q.eat * (.75 + .25 * Math.sin(time * .5 + q.ph)), hq = qMul(Q, qy(mix(-.10, 1.05, e) + .06 * Math.sin(time * 6 + q.x) * e)); D2(SM.head, add(c, qRot(Q, [1.75 * q.k, 0, mix(3.15, 2.35, e) * q.k])), hq, q.k); for (const [x, y, p] of [[1.05, -.55, 0], [1.05, .55, 1], [-1.05, -.55, 1], [-1.05, .55, 0]]) D2(SM.leg, add(c, qRot(qz(q.a), [x * q.k, y * q.k, 1.5 * q.k])), qMul(qz(q.a), qy(tr * .75 * Math.sin(q.ph * 2 + p * Math.PI))), q.k); }
  }
  function pianoMesh() {
    const BLK = [.016, .015, .018, 2], TRIM = [.62, .40, .08, 1.7], IV = [.86, .83, .74, 1], EB = [.012, .012, .014, 1.6]; const keys = [], kw = 9.0 / 26; for (let i = 0; i < 26; i++) { keys.push(box(kw * .47, .62, .10, IV, [-4.5 + (i + .5) * kw, -2.0, .32], null, 10)); if (![2, 6].includes(i % 7)) keys.push(box(kw * .27, .38, .10, EB, [-4.5 + (i + 1) * kw, -1.80, .46], null, 10)); }
    const side = box(.30, 1.25, 3.5, BLK, [0, 0, -.2]), leg = join(box(.24, .24, 1.45, BLK, [0, 0, 0]), wear(lathe([[.16, 0, TRIM], [.2, .1, TRIM], [.12, .22, TRIM], [0, .24]], 14), [1, 1, 1], [0, 0, -1.68])), lid = box(5.1, 1.45, .16, BLK), front = join(box(4.6, .14, 1.35, BLK), box(1.7, .06, .75, TRIM, [0, -.12, .1]), box(1.6, .08, .66, BLK, [0, -.15, .1]));
    PM = { all: big(...[-1, 1].map(s => wear(side, [1, 1, 1], [s * 4.8, 0, 0])), box(4.8, .9, 3.3, BLK, [0, .3, -.2]), wear(front, [1, 1, 1], [0, -.72, 1.9]), wear(lid, [1, 1, 1], [0, 0, 3.4]), box(4.85, 1.0, .20, BLK, [0, -1.7, 0]), box(.25, .95, .34, BLK, [-4.75, -1.7, .35]), box(.25, .95, .34, BLK, [4.75, -1.7, .35]), box(4.7, .05, .10, TRIM, [0, -2.68, 0]), ...[-1, 1].map(s => wear(leg, [1, 1, 1], [s * 4.4, -2.3, -1.9])), box(4.5, .12, 1.5, BLK, [0, -.65, -1.9]), ...[-1, 0, 1].map(i => box(.16, .42, .07, TRIM, [i * .5, -1.05, -3.3])), box(1.5, .06, .62, [.80, .78, .70, .3], [0, -.98, 2.0], qAxis(1, 0, 0, -.14)), ...keys),
      bal: G.mesh(globe(5, [1, 1, 1, 1.5], (x, y, z) => z < 0 ? 1 + .20 * z * z * z * z : 1)), knot: G.mesh(wear(lathe([[.20, -.16, [1, 1, 1, .8]], [.05, 0, [1, 1, 1, .8]], [.10, .10]], 14), [1, 1, 1], [0, 0, 0])), rope: G.mesh(pipe([[0, 0, 0], [0, 0, 1]], 1, [.62, .56, .44, .2], 6)) };
    PT.side = G.mesh(side); PT.leg = G.mesh(leg); PT.lid = G.mesh(lid); PT.front = G.mesh(front); PT.key = G.mesh(box(kw * .47, .62, .10, IV, [0, 0, 0], null, 10)); PT.black = G.mesh(box(kw * .27, .38, .10, EB, [0, 0, 0], null, 10)); PT.harp = G.mesh(join(box(4.4, .16, .24, TRIM, [0, 0, 1.6]), box(4.4, .16, .24, TRIM, [0, 0, -1.6]), box(.24, .16, 1.7, TRIM, [-4.3, 0, 0]), box(.24, .16, 1.7, TRIM, [4.3, 0, 0]), pipe([[-4.2, 0, 1.4], [4.2, 0, -1.4]], .12, TRIM), ...Array.from({ length: 24 }, (_, i) => pipe([[-4 + i * .34, -.1, -1.5], [-4 + i * .34 + (i % 5 === 2 ? .5 : 0), i % 5 === 2 ? -1 : -.1, i % 5 === 2 ? .7 : 1.5]], .028, STEEL, 5))));
    PT.scrap = G.mesh(globe(2, [1, 1, 1, 1], (x, y, z) => z > .2 ? 1 : .16)); }
  function drawPiano() {
    const N = S.pn; if (!PM) pianoMesh(); const q = qMul(qAxis(0, 1, 0, N.tilt), qz(.10 * Math.sin(N.t * .5))), c = [N.x, PY, N.z], rope = (a, b) => { const d = V.sub(b, a); D2(PM.rope, a, frame(d, [1, 0, 0]), [.07, .07, Math.hypot(...d)], { shine: .2 }); }; if (!N.down) D2(PM.all, c, q, 1, { shine: 1.2 });
    const kn = add(c, qRot(q, [0, 0, 8])); if (!N.down) for (const s of [-1, 1]) rope(add(c, qRot(q, [s * 4.4, 0, 3.5])), kn); const r = BRR[CI()]; for (const b of N.bal) { if (b.pop) continue; const p = balAt(b), sq = clamp(Math.hypot(b.vx, b.vz) * .012, 0, .12), lo = add(p, [0, 0, -r * 1.18]); if (p[2] > GZ + 110) continue; D2(PM.bal, p, qAxis(0, 1, 0, clamp(-b.vx * .02 + (b.x * -.03), -.4, .4)), [r * (1 - sq), r * (1 - sq), r * (1.04 + sq)], { tint: b.c, shine: 1.5, emis: b.c.map(v => v * .06) }); D2(PM.knot, lo, N0, r * .5, { tint: b.c }); rope(N.fall ? add(lo, [.6 * Math.sin(N.t * 3 + b.s), 0, -4]) : kn, lo); }
  }
  function drawBits() { for (const b of S.bits) { if (!PT[b.m]) continue; const out = clamp((b.life - b.t) / .6, 0, 1); if (b.m === 'puff') G.draw(PT.puff, pose(b.p, b.q, b.s * (1 + b.t * 1.2)), { al: .34 * out * clamp(b.t * 5, 0, 1), shine: .1 }); else D2(PT[b.m], b.p, b.q, b.m === 'scrap' ? [b.s, b.s, b.s * .5] : b.s * (b.life > 10 ? 1 : out), { tint: b.tint || [1, 1, 1], shine: .9 }); } }
  const sh = (x, y, rx, ry, al, a = 0) => G.flat(x, y, GZ + .03, rx, ry, [0, 0, 0], al, 'shade', 0, a);
  function oddShade() { if (S.cart) { const C = S.cart; for (const [w, h, a] of [[7.4, 4.2, .5], [5.6, 2.9, .85]]) sh(C.x, C.y - .5, w, h, a); if (C.hp > 3) sh(C.x + 7.6 * C.f, C.y - .5, 3.4, 4, .8); } if (S.sheep) { for (const q of S.sheep) { sh(q.x, q.y - .3, 3.5, 2.6, .4, q.a); sh(q.x, q.y - .2, 2.4, 1.6, .7 * (1 - .4 * q.hop), q.a); } for (const i of n2() > 1 ? [0, 1] : [S.home]) { G.flat(penX(i), PEN.y, GZ + .02, PEN.w * 1.1, PEN.h * 1.05, [.34, .25, .09], .30, 'shade', 0); } } if (S.pn && !S.pn.down) { const k = clamp(1 - (S.pn.z - GZ) / 40, 0, 1); sh(S.pn.x, PY, 6.5 + 3 * (1 - k), 2.6 + 2 * (1 - k), .20 + .30 * k); } for (const b of S.bits) if (b.m !== 'puff' && b.m !== 'scrap' && b.p[2] < GZ + 8) sh(b.p[0], b.p[1], b.r * 1.6 + .3, b.r * 1.3 + .2, .30 * clamp(b.life - b.t, 0, 1)); }
  /** Easy and Normal: where the cart will be when a ball hit now comes down */
  function cartGuide() {
    const C = S.cart, g = goldOf(); if (U.ch() > 1 || C.dead || !g.w) return; const p = held() ? Math.max(0, g.m / 1.1 / 1.25 - (S.phase === 'ready' ? 0 : S.s / 1.1 / 1.25)) : S.phase === 'ready' ? .9 : .3, l = p + .22 + g.t, x = cartAt(l), y = C.y + clamp(C.ty - C.y, -7 * l, 7 * l), col = [1, .70, .08], a = G.at(C.x + C.f * 11, C.y, GZ + .05), b = G.at(x, y, GZ + .05), r = 4.4;
    if ((x - C.x) * C.f > 17) for (let i = 0; i < 9; i += 2) G.line(mix(a[0], b[0], i / 10), mix(a[1], b[1], i / 10), mix(a[0], b[0], (i + 1) / 10), mix(a[1], b[1], (i + 1) / 10), 2, 2, col, .7, 'line', 0); G.flat(x, y, GZ + .06, r + .3, r + .3, [.02, .015, 0], .5, 'ring', 0); G.flat(x, y, GZ + .07, r, r, col, .95, 'ring', 0);
  }
  /** where it comes down in still air: dots along the way, over the ground, and a ring (standing up, for the piano) */
  function guide() {
    if (!local(hitter()) || !['ready', 'back', 'hold'].includes(S.phase) || !(held() ? true : odd() && S.eye)) return; const g = goldOf(), T = S.tg, hot = U.holding(), col = !g.w ? [1, .36, .26] : hot ? [1, .80, .32] : [1, 1, .94];
    if (S.gm === 'piano') { const a = G.at(...T), r = Math.max(9, RF.s * BRR[U.ch()] * .55 / a[3]); G.spot(a[0], a[1], r + 1.5, r + 1.5, [.02, .03, .06], .6, 'ring', 0); G.spot(a[0], a[1], r, r, col, .95, 'ring', 0); G.spot(a[0], a[1], 2.6, 2.6, col, .95, 'disc', 0); return; }
    const p = g.w ? g.p : T; if (g.way && U.ch() < 3) { let was = null, n = 0; for (const w of g.way) { if (w[1] > p[1] - 3) break; if (w[1] < 8) continue; if (was && n++ % 2) { const a = G.at(was[0], was[1], GZ + .05), b = G.at(w[0], w[1], GZ + .05); if (a[3] > 0 && b[3] > 0) G.line(a[0], a[1], b[0], b[1], 1.9, 1.7, col, .55, 'line', 0); } was = w; } }
    const c = G.at(p[0], p[1], GZ), r = Math.max(2.6, 9 * c[3] / (RF.s || 700)); G.flat(p[0], p[1], GZ + .06, r + .25, r + .25, [.01, .02, .01], .55, 'ring', 0); G.flat(p[0], p[1], GZ + .07, r, r, col, .95, 'ring', 0); G.spot(c[0], c[1], 2.4, 2.4, col, .95, 'disc', 0);
  }
  function draw(m) {
    if (!U.layout()) return; look(lastDt); const A = view === 'A', k = m.kick || 0, gl = .3 + .32 * k + .18 * (m.bass || 0) + .8 * flash, tx = A ? TX.tee : TX.field, rm = A ? RA : RF;
    G.begin(); G.plate(tx[0], rm.A, rm.B, { maskTex: tx[2], team: U.looks(), glowTex: tx[1], glow: gl, lamp: .025 * k + .08 * flash });
    const b = S.b, bp = b ? b.p : (S.phase === 'down' || ['ready', 'back', 'hold', 'free', 'wait'].includes(S.phase)) ? [0, 0, TEE + RB] : null, j = A ? golfer() : null;
    const g3 = j && PP && PP.ok ? golfer3(j, U.who.length > 1 ? S.turn : 0) : null; if (j && A) G.flat(j.pel[0] + .1, j.pel[1], .005, .5, .55, [0, 0, 0], g3 ? .2 : .35);
    if (bp) { const g0 = gz(bp[1]); G.flat(bp[0], bp[1], g0 + .004, RB * 2.4 * (A ? 1 : 30), RB * 2.4 * (A ? 1 : 30), [0, 0, 0], .45 / (1 + (bp[2] - g0) * .3)); }
    if (S.phase === 'show' && S.res && !A) { const p = S.res.p, pu = .7 + .3 * Math.sin(time * 6); G.flat(p[0], p[1], GZ + .03, 2.2, 2.2, [1, .86, .45], .85 * pu, 'ring', 1); if (S.gm === 'target' && b.first) G.flat(b.first[0], b.first[1], GZ + .03, 1.2, 1.2, [1, 1, .95], .6, 'ring', 1); if (S.gm === 'pin') { const g = GREENS[S.pin], a = G.at(p[0], p[1], GZ + .05), c = G.at(g.x, g.y, GZ + .05); G.line(a[0], a[1], c[0], c[1], 1.4, 1.4, [1, .95, .8], .6, 'line', 1); } }
    if (S.gm === 'drive' && on() && !A) { const gw = S.cl.grid; for (const s of [-1, 1]) { const a = G.at(s * gw, 30, GZ + .02), c = G.at(s * gw, 335, GZ + .02); G.line(a[0], a[1], c[0], c[1], 1.6, .8, S.cl.grid < 20 ? [1, .8, .2] : [1, 1, 1], .35 + .25 * k, 'line', 1); } }
    if (odd()) oddShade(); G.flush(); if (g3) { PP.shadow([g3], [-.3, -.6, .95], .004, .42, .035, 6); PP.shadow([g3], [.7, .1, .9], .004, .22, .04, 5); }
    G.lights = [[-.3, -.6, .75, -1, [1.35 + .2 * k, 1.32 + .2 * k, 1.25 + .2 * k]], [.5, -.3, .7, -1, [.85, .86, .9]], [0, .8, .6, -1, [.45, .5, .6]], [0, -1, .2, -1, [.2, .2, .24]]]; G.sky = [.09, .11, .15]; G.gnd = [.05, .08, .05]; G.solid();
    pins(A ? 1.6 : 3.2);
    if (j) { if (g3) { PP.draw(g3.kit, g3.rig, g3.c, { lid: PP.blink(time, 2), smile: S.drop ? 1 : 0 }); G.solid(); const h = g3.rig.hands[1].p; j.g = add(h, V.sub(j.g, h), 0); } else figure(j, kit(U.who.length > 1 ? S.turn : 0)); clubDraw(j, S.club); }
    if (bp) { const q0 = G.at(...bp), q1 = G.at(bp[0], bp[1], bp[2] + RB), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1, (A ? 3.2 : 3.4) / pr); G.draw(M.ball, pose(bp, [0, 0, 0, 1], RB * sc), { shine: .8, tint: S.drop && b ? [1.25, 1, .55] : [1, 1, 1], emis: S.drop && b ? [.25, .18, .05] : [0, 0, 0] }); }
    if (odd()) { if (S.cart) { if (local(hitter()) && ['ready', 'back', 'hold'].includes(S.phase)) cartGuide(); drawCart(); } if (S.sheep) drawSheep(); if (S.pn) drawPiano(); drawBits(); }
    if (view === 'B' || S.gm === 'drive') guide(); trailDraw(A); ringDraw(); G.flush();
  }
  /** the ball's trail: a short tracer always; struck on the drop, the whole flight drawn in gold, thick where it was struck */
  function trailDraw(A) {
    const n = trail.length; if (n < 2) return; const gold = S.drop, i0 = gold ? 0 : Math.max(0, n - 26); let a = G.at(...trail[i0]);
    for (let i = i0 + 1; i < n; i++) { const c = G.at(...trail[i]), u = (i - i0) / (n - i0); if (c[2] < 1 && a[2] < 1) { if (gold) { G.line(a[0], a[1], c[0], c[1], 3.6 - 2 * u, 3.6 - 2 * u, [1, .78, .3], .85, 'line', 1); G.line(a[0], a[1], c[0], c[1], 1.2, 1.2, [1, .97, .85], .9, 'line', 1); if (i % 14 === 0) G.spot(c[0], c[1], 3.2, 3.2, [1, .9, .6], .8, 'disc', 1); } else G.line(a[0], a[1], c[0], c[1], (A ? 1.4 : 1.8) * u, (A ? 1.4 : 1.8) * u, [1, 1, .97], .5 * u, 'line', 1); } a = c; }
  }
  /** the swing: the pull as a line, then the ring that grows while you hold at the bottom, and the gold one to meet */
  function ringDraw() {
    if (!on() || !local(hitter()) || !['back', 'hold'].includes(S.phase) || S.cpu) return; const d = drag; if (!d) return;
    const [lo, hi] = S.cl.win, bq = G.at(0, 0, TEE + RB), cx = d.bx, cy = d.by, gold = [1, .82, .35];
    if (d) { const full = d.y0 + PULL(); G.line(d.x0, d.y0, d.bx, d.by, 1.5, 3, [1, 1, .95], .45, 'line', 1); G.line(d.x0 - 10, full, d.x0 + 10, full, 1, 1, gold, .7, 'line', 1); const g = odd() && goldOf(); if (g && g.w) { const y0 = d.y0 + g.w[0] * 1.1 * PULL(), y1 = d.y0 + g.w[1] * 1.1 * PULL(); G.line(d.x0, y0, d.x0, y1, 5, 5, gold, .85, 'line', 1); } }   /* in the odd games the pull has its gold part too: how far back for where you aimed */
    G.spot(cx, cy, RING(hi) + 2, RING(hi) + 2, gold, .75, 'ring', 1); G.spot(cx, cy, RING(lo) + 1, RING(lo) + 1, gold, .45, 'ring', 1);
    if (S.phase !== 'hold') return; const t = time - d.tb, r = RING(t), inn = t >= lo && t <= hi, late = t > hi;
    G.spot(cx, cy, r, r, inn ? gold : late ? [1, .45, .35] : [1, 1, 1], late ? Math.max(0, .9 - (t - hi) * 1.5) : .9, 'ring', 1);
  }
  return U.api({ T: { get S() { return S; }, swing, mswing, plan, sim, shotOf, carryAt, golferAt, launch, get time() { return time; }, get view() { return view; }, set view(v) { view = v; }, G, goldOf, aim, pointAt, get RF() { return RF; }, get vz() { return { ...vz, foc: FOC(), view, ins: U.ins }; } }, state,
    frame(dt, m) { if (!G.size()) return; lastDt = clamp(dt || .016, .001, .05); if (!G.VP) look(lastDt); tick(dt, m); draw(m); if (view === 'A') vz.s = 0; }, ready: () => TX.tee[0].ok && TX.tee[1].ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); if (['down', 'fly', 'show'].includes(S.phase)) S.pend = m.st; else load(m.st); }
      else if (m.k === 'shot' && m.shot && hitter().far && ['ready', 'wait', 'back', 'hold'].includes(S.phase) && (m.n | 0) === S.k) { const q = m.shot, c = clamp(q.c | 0, 0, 2), shot = { v: num(q.v, 0, 90), la: num(q.la, -10, 70), d: num(q.d, -30, 30), tilt: num(q.tilt, -1.5, 1.5), spin: num(q.spin, 0, 12000), c }; S.club = c; S.s = Math.min(1, shot.v / CLUBS[c].v); swing(S.s, 0, 0, { shot, q: WORDS[m.q] ? m.q : 'pure', e: num(m.e, 0, 1) }); S.drop = !!m.drop; }
      else if (m.k === 'res' && hitter().far && (m.n | 0) === S.k && Array.isArray(m.p)) { const r = { v: num(m.v, 0, 9999), p: [num(m.p[0], -70, 70), num(m.p[1], -10, 400)] }; S.got = true; if (S.phase === 'show' && S.res) { S.shots[S.turn][S.shots[S.turn].length - 1] = r.v; score(S.turn); S.res.p = r.p; bar(); } else S.heard = r; }
    } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Range;
