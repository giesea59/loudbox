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
const { clamp, mix, ease, V, pose, qAxis, globe, lathe, table, room, mul, lens } = Parlor, lookAt = Parlor.view, R = Math.random;
const CAMA = { eye: [.5, -5.6, 3.4], at: [0, 40, -6.6], up: [0, 0, 1], tx: .62, ty: .56 }, CAMB = { eye: [0, -40, 58], at: [0, 150, -2.4], up: [0, 0, 1], tx: .8, ty: .62 };
const GZ = -2.4, YD = .9144, FT = 3.281, RB = .0214, GR = 9.81, KD = .01872, CD = .235, HS = 1 / 240, FAST = 1.7, BALLS = 6, TEE = .045;
const gz = y => y < 3 ? 0 : y < 8.5 ? GZ * (y - 3) / 5.5 : GZ;
/* the greens: yards out, x, half width across (half length .8 of it), points for landing on it, its flag */
const GREENS = [[100, -9, 10, 10, [.75, .06, .05]], [150, 8, 12, 20, [.92, .92, .88]], [200, -6, 14, 30, [.08, .2, .75]], [250, 5, 16, 50, [.95, .72, .08]]].map(([yd, x, r, pts, c]) => ({ yd, x, y: yd * YD, rx: r, ry: r * .8, pts, c }));
const greenAt = (x, y) => { for (let i = 0; i < 4; i++) { const g = GREENS[i], u = (x - g.x) / g.rx, v = (y - g.y) / g.ry; if (u * u + v * v <= 1) return i; } return -1; };
/* clubs: top ball speed (m/s), launch (degrees), backspin (rpm), length (m) */
const CLUBS = [{ n: 'Driver', v: 75, la: 12, spin: 2600, len: 1.12 }, { n: '5-iron', v: 53, la: 16, spin: 5200, len: .97 }, { n: 'Wedge', v: 36, la: 31, spin: 8800, len: .89 }];
const MODES = [['drive', 'Long drive'], ['target', 'Target'], ['pin', 'Closest to the pin']], MN = { drive: 'Long drive', target: 'Target', pin: 'Closest to the pin' }, SN = { drive: 'Long drive', target: 'Target', pin: 'To the pin' };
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
function fly(b, W, gk) {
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
function sim(s, W, gk, first) { const b = launch(s); for (let i = 0; i < 4200 && b.ph !== 'rest' && !(first && b.first); i++) fly(b, W, gk); return b; }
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
const GK = [[0, { pel: [-1.35, 0, .9], A: [.5, 0, .86], F: [1, 0, 0], g: [-.87, 0, .8], b: [.75, 0, -.66], fl: [-1.3, .24, .04], fr: [-1.3, -.2, .04] }],
  [.5, { pel: [-1.36, -.02, .9], A: [.48, -.05, .87], F: [.75, -.66, 0], g: [-.95, -.42, .98], b: [.05, -.97, .25], fl: [-1.3, .24, .05], fr: [-1.3, -.2, .04] }],
  [1, { pel: [-1.37, -.04, .91], A: [.4, -.08, .9], F: [.15, -1, 0], g: [-1.12, -.22, 1.5], b: [.15, .9, -.4], fl: [-1.29, .24, .07], fr: [-1.3, -.2, .04] }],
  [1.5, { pel: [-1.35, .04, .89], A: [.45, 0, .88], F: [.8, -.5, 0], g: [-.98, -.3, 1.0], b: [-.15, -.45, .88], fl: [-1.3, .24, .04], fr: [-1.3, -.2, .05] }],
  [2, { pel: [-1.32, .07, .9], A: [.48, .06, .87], F: [.93, .35, 0], g: [-.85, .06, .78], b: [.75, -.06, -.66], fl: [-1.3, .24, .04], fr: [-1.29, -.19, .07] }],
  [2.4, { pel: [-1.3, .1, .93], A: [.35, .1, .93], F: [.5, .85, 0], g: [-.85, .6, 1.05], b: [.1, .95, .3], fl: [-1.3, .24, .04], fr: [-1.28, -.16, .11] }],
  [3, { pel: [-1.3, .12, .98], A: [.1, .12, 1], F: [-.1, 1, 0], g: [-1.2, .15, 1.6], b: [.7, -.35, -.6], fl: [-1.3, .24, .04], fr: [-1.26, -.12, .15] }]], GD = ['A', 'F', 'b'];
/** where the golfer is at s, for a club of length len; from (blend 0..1) a pose to come from */
function golferAt(s, len, from, k, idle) {
  let p = keyAt(GK, s, GD); if (from && k < 1) { const q = keyAt(GK, from, GD), u = ease(k), o = {}; for (const n in p) o[n] = GD.includes(n) ? nrm(at(q[n], p[n], u)) : at(q[n], p[n], u); p = o; }
  const h0 = [-.03, 0, TEE + .02], b0 = nrm(GK[0][1].b), g0 = add(h0, b0, -len), dx = g0[0] + .87, dz = g0[2] - .8, br = idle ? .008 * Math.sin(idle * 1.6) : 0;
  const A = nrm(p.A), F0 = nrm(p.F), L = nrm(V.cross(A, F0)), F = nrm(V.cross(L, A)), b = nrm(p.b), g = add(p.g, [dx, 0, dz]);
  const j = body(add(p.pel, [dx, 0, br]), A, L, F, [add(g, b, .1), g], [add(p.fr, [dx, 0, 0]), add(p.fl, [dx, 0, 0])], add(F0, [0, 0, .2]));
  j.g = g; j.b = b; j.len = len; return j;
}
const WORDS = { pure: 'Pure', thin: 'Thin', fat: 'Heavy', top: 'Topped', chunk: 'Chunked' };

function create(o) {
  let S = null, gm = 'drive'; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  { const g = keep.get('range-game'); if (MN[g]) gm = g; }
  const U = table(o, { id: 'range', name: 'Driving range', challenge: 'Easy hits it straighter with no wind and a long pause for a pure strike; Hard brings wind and the narrow yellow grid; Pro gusts, wants the pause just right and has firm greens that throw the ball on',
    onChallenge: () => { if (S && (!U.on() || S.phase === 'over')) S = fresh(); bar(); }, looksTitle: 'The range\'s colors', looks: LOOKS, menu: d => gameMenu(d), press: (k, b) => press(k, b),
    motion: 'Hold the phone like a club and swing it: the harder the swing, the further; twist it as you swing to hook or slice.', swing: m => mswing(m),
    cpu: 'Against the computer, six balls each:', solo: 'By yourself: six balls, beat your best', two: 'Two players on this phone, a ball each in turn', friend: true,
    colors: { pt1: '#F2F1EA', pt2: '#B4BDB0', pbg: '9,14,12', pac: '#D9C26A', pon: '#141106' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const v = S.score[0], b = S.best0; return `<p>${MN[S.gm]}: ${fmt(v)}${better(v, b) && v ? '. Your best yet' : b ? `. Your best is ${fmt(b)}` : ''}.</p>`; } const w = winner(); return `<p>${w < 0 ? 'A tie' : (U.who[w].you ? 'You win' : U.who[w].name + ' wins')}: ${fmt(S.score[0])} to ${fmt(S.score[1])}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.range .pl small{font-variant-numeric:tabular-nums}.range .gmr{display:flex;gap:6px;flex-wrap:wrap}.range .gmr button{flex:1 1 30%;min-height:44px;font-size:14px;padding:0 6px}.range .gmr button.on{background:var(--pt2);color:#111;font-weight:700}'
    + '.range .club{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 14px);min-height:46px;padding:0 18px;border-radius:23px;background:rgba(9,14,12,.82);box-shadow:inset 0 0 0 1px rgba(217,194,106,.5);font-weight:650;font-size:15px}.range .club small{display:block;font-size:11.5px;font-weight:500;opacity:.7}'
    + '.range .pw{position:absolute;padding:4px 10px;border-radius:12px;background:rgba(9,14,12,.8);font:600 13px system-ui;color:#F2F1EA;pointer-events:none;translate:-50% -140%;white-space:nowrap;font-variant-numeric:tabular-nums}'
    + '.range:not(.up) .ht{bottom:auto;top:calc(var(--it,0px) + 70px)}.range.up .ht{bottom:auto;top:calc(var(--it,0px) + 80px);max-width:calc(100% - 40px)}@media (min-aspect-ratio:1/1){.range .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(330px,34%);text-align:left}}';
  U.root.append(st);
  const clubB = document.createElement('button'); clubB.type = 'button'; clubB.className = 'club'; clubB.hidden = true; U.root.append(clubB); clubB.addEventListener('click', e => { e.stopPropagation(); if (canPick()) pick((S.club + 1) % 3, true); });
  const pwE = document.createElement('div'); pwE.className = 'pw'; pwE.hidden = true; U.root.append(pwE);
  const { G, snd } = U, RA = room(G, CAMA), RF = room(G, CAMB), B = o.base || 'games/', T = n => G.texture(B + 'range-' + n + '.jpg');
  const TX = { tee: [T('tee-base'), T('tee-glow'), T('tee-mask')], field: [T('field-base'), T('field-glow'), T('field-mask')] };
  const on = () => U && U.on(), bestK = (m, c) => 'range-best-' + m + '-' + c, bestOf = (m, c) => +keep.get(bestK(m, c)) || 0;
  /* scores: long drive and target, more is better (yards, points); closest to the pin, less is better (feet, 0 is none yet) */
  const better = (v, b) => S.gm === 'pin' ? v > 0 && (!b || v < b) : v > b, fmt = v => S.gm === 'drive' ? (v ? v + ' yd' : 'none in') : S.gm === 'target' ? v + ' pt' + (v === 1 ? '' : 's') : v ? v.toFixed(1) + ' ft' : 'no ball yet';
  const winner = () => { const [a, b] = S.score; if (a === b) return -1; if (S.gm === 'pin') return !a ? 1 : !b ? 0 : a < b ? 0 : 1; return a > b ? 0 : 1; };
  const fresh = () => { const c = on() ? U.ch() : 1, cl = CHL[c], wa = R() * 6.2832, ws = cl.wind * (.35 + .65 * R()); return { gm: on() ? gm : ['drive', 'target', 'pin'][R() * 3 | 0], cl, ck: on() ? U.challenge : 'normal', turn: 0, k: 0, shots: [[], []], score: [0, 0], phase: 'free', t: 0, b: null, sw: null, shot: null, club: 0, s: 0, hold: 0, from: 0, auto: 1.2, idle: 0,
    wind: { x: Math.sin(wa) * ws, y: Math.cos(wa) * ws, g: cl.gust, seed: +(R() * 6).toFixed(3) }, pin: [0, 1, 2][R() * 3 | 0], best0: on() ? bestOf(gm, U.challenge) : 0, faces: [R() * 4 | 0, R() * 4 | 0], drop: false, res: null }; };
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
      small: me ? `Ball ${Math.min(BALLS, n + 1)}/${BALLS} · ${windText()}${pin}${i === 0 ? tag : ''}` : `${SN[S.gm]} · ${n}/${BALLS}${i === 0 ? tag : ''}`, on: me }; }));
    hint(); club();
  }
  function hint() {
    if (!on()) return; const me = local(hitter()) && S.phase === 'ready' && S.k < 2 * n2();
    if (!me) return U.hint(hitter().far && S.phase === 'ready' ? `${hitter().name} is up.` : '');
    U.hint(U.touch ? 'Pull down to take the club back, hold till the ring meets the gold one, then flick straight up. Lean the flick to curve it.' : 'Hold space to take the club back, let go, then press space again as the ring meets the gold one. The arrows curve it; 1 2 3 pick a club.');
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
  function start() { S = fresh(); view = 'A'; trail = []; ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${MN[S.gm]} · ${hitter().you && U.net ? 'You' : hitter().name} first` : MN[S.gm], 1300, true); }
  function stop() { S = fresh(); view = 'A'; trail = []; key0 = null; drag = null; pwE.hidden = true; clubB.hidden = true; }
  function ready() {
    S.phase = 'ready'; S.t = 0; S.b = null; S.shot = null; S.res = null; S.sw = null; S.got = false; S.back = time; S.from = Math.max(S.s, .001); S.s = 0; S.cpu = null; trail = []; drag = null; key0 = null; pwE.hidden = true;
    if (on() && S.gm === 'pin') pick(clubFor(GREENS[S.pin].y)); else if (on() && S.gm === 'drive') pick(0);
    if (local(hitter()) && U.motion) U.motion.center();
  }
  /** the pause at the bottom: what kind of strike it makes, and how far off the window [kind, 0…1] */
  function strikeOf(pz) { const [lo, hi] = S.cl.win; if (pz < lo) { const e = clamp((lo - pz) / Math.max(.06, lo), 0, 1); return [e > .85 ? 'top' : 'thin', e]; } if (pz > hi) { const e = clamp((pz - hi) / .55, 0, 1); return [e > .85 ? 'chunk' : 'fat', e]; } return ['pure', 0]; }
  /** a swing that starts down now: pw how far back, cu the lean, pz the pause */
  function swing(pw, cu, pz, far) {
    if (!far && (!S || !['ready', 'back', 'hold'].includes(S.phase))) return; const [q, e] = far ? [far.q, far.e] : strikeOf(pz), shot = far ? far.shot : shotOf(S.club, pw, clamp(cu, -1, 1), q, e);
    S.shot = shot; S.q = q; S.club = shot.c; S.sw = { t0: time, top: Math.max(.05, Math.min(1, pw)), s0: Math.max(1.3, 2 - Math.min(1, pw)) }; S.phase = 'down'; S.drop = time - dropT < 3.2; drag = null; key0 = null; pwE.hidden = true; club(); U.hint('');
    if (U.net && local(hitter()) && o.send) o.send({ k: 'shot', shot, q, e: +e.toFixed(3), drop: S.drop, n: S.k });
    snd.noise(.04, 900, .2, { type: 'bandpass', to: 2400, atk: .12 });
  }
  const DS = .2;
  function impact() {
    S.b = launch(S.shot); S.phase = 'fly'; S.t = 0; S.hitT = time; S.W = windNow(); trail = []; const pure = S.q === 'pure', c = S.shot.c;
    snd.noise(pure ? .2 : .14, c ? 3400 : 2400, .06, { type: 'highpass' }); snd.tone(pure ? .16 : .1, c ? 520 : 330, .1, { to: c ? 300 : 180 }); if (S.drop) { flash = 1; snd.tone(.08, 660, .8, { at: .05 }); snd.tone(.06, 990, .8, { at: .12 }); }
    if (on() && local(hitter()) && U.touch && navigator.vibrate) navigator.vibrate(pure ? 14 : 30);
    if (on()) U.say(WORDS[S.q] + (S.drop ? ' · on the drop' : ''), 900);
  }
  /** the ball has stopped: what it's worth */
  function result() {
    const b = S.b, p = b.p, i = S.turn, yds = Math.round(Math.hypot(p[0], p[1]) / YD); let v = 0, say = '';
    if (S.gm === 'drive') { const inn = Math.abs(p[0]) <= S.cl.grid && p[1] > 10 && !b.net; v = inn ? yds : 0; say = inn ? `${yds} yards` : `${yds} yards · out of the grid`; }
    else if (S.gm === 'target') { const g = b.first ? greenAt(b.first[0], b.first[1]) : -1; if (g >= 0) { const hold = greenAt(p[0], p[1]) === g, G0 = GREENS[g]; v = G0.pts + (hold ? G0.pts / 2 : 0); say = `On the ${G0.yd} green · ${v} points${hold ? ', held it' : ''}`; } else say = `Missed the greens · ${yds} yards`; }
    else { const g = GREENS[S.pin]; v = Math.max(.1, +(Math.hypot(p[0] - g.x, p[1] - g.y) * FT).toFixed(1)); say = v < 100 ? `${v.toFixed(1)} feet from the pin` : `${Math.round(v / 3)} yards from the pin`; }
    S.res = { v, p: [p[0], p[1]] }; S.phase = 'show'; S.t = 0;
    if (!on()) return; S.shots[i].push(v); score(i); U.say(say, 2200, S.gm === 'drive' ? v > 0 : v > 0 && S.gm === 'target');
    if (U.net && local(hitter()) && o.send) o.send({ k: 'res', v, p: S.res.p, n: S.k }); bar();
  }
  function score(i) { const a = S.shots[i]; S.score[i] = S.gm === 'drive' ? Math.max(0, ...a) : S.gm === 'target' ? a.reduce((x, y) => x + y, 0) : a.length ? Math.min(...a) : 0; }
  function next() {
    view = 'A'; trail = []; if (!on()) { ready(); S.phase = 'free'; S.auto = 1 + R(); return; }
    if (U.net && U.guest) { if (S.pend) { const m = S.pend; S.pend = null; load(m); } else { ready(); S.phase = 'wait'; } return; }
    S.k++; if (S.k >= BALLS * n2()) return over(); S.turn = S.k % n2(); ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (n2() > 1) U.say(`${hitter().you && U.net ? 'Your' : hitter().name + '\'s'} ball`, 1000);
  }
  function over(heard) {
    S.phase = 'over'; if (U.who.length < 2 && better(S.score[0], S.best0)) keep.set(bestK(S.gm, S.ck), S.score[0]); bar(); clubB.hidden = true; if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) { const w = winner(); U.say(w < 0 ? 'A tie' : `${U.who[w].you ? 'You win' : U.who[w].name + ' wins'}`, 2600, true); } else U.say(`${MN[S.gm]}: ${fmt(S.score[0])}`, 2400, true);
    setTimeout(() => { if (on() && S.phase === 'over') U.menu('again'); }, 1900);
  }
  // ---- the computer: picks a club and a spot, works out the power and the lean in this wind, then misses by its level
  function plan() {
    const L = lvOf(hitter()), W = windNow(), gk = S.cl.greens; let ty, tx, c, rest = false;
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
  // ---- time
  let time = 0, beat = .55, lastK = -9, dropT = -9, flash = 0, view = 'A', vz = { s: 0, z: 1, tp: [0, 0] }, trail = [], drag = null, key0 = null, lastDt = .016;
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); S.idle += dt;
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beat = mix(beat, d, .3); lastK = time; }
    if (m.onDrop) { dropT = time; flash = Math.max(flash, .7); }
    if (U.open() && on()) return; S.t += dt; const w = hitter();
    if (S.phase === 'free' || S.phase === 'ready') {
      const cpu = w.cpu || (!on() && !w.far); if (cpu && S.t > (S.phase === 'free' ? S.auto : .9)) { const p = plan(); pick(p.c); S.cpu = p; S.phase = 'back'; S.t = 0; }
    }
    if (S.cpu && S.phase === 'back') { S.s = Math.min(S.cpu.pw, S.t / .85) ; if (S.t > .85) { S.phase = 'hold'; S.t = 0; } }
    else if (S.cpu && S.phase === 'hold' && S.t >= S.cpu.pz) { const p = S.cpu; S.cpu = null; swing(p.pw, p.cu, p.pz); }
    if (key0 && S.phase === 'back' && key0.down) { key0.pw = Math.min(1.1, key0.pw + dt * .8); S.s = Math.min(1, key0.pw); }
    if (S.phase === 'down' && time - S.sw.t0 >= DS) impact();
    if (S.b && (S.phase === 'fly' || S.phase === 'show')) {
      const b = S.b, bt = (time - S.hitT) * FAST; let n = 0; const was = b.hops; while (b.t < bt && b.ph !== 'rest' && n++ < 400) fly(b, S.W, S.cl.greens);
      if (b.hops > was) snd.noise(.05 / b.hops, 260, .08, { type: 'lowpass', to: 120 });
      if (b.ph === 'air' || trail.length < 2) { trail.push(b.p.slice()); if (trail.length > 400) trail.shift(); }
      if (view === 'A' && bt > .5 && b.ph === 'air' && b.v[1] > 8) view = 'B';
      if (S.phase === 'fly' && b.ph === 'rest') { if (U.net && w.far && !S.heard && S.t < 3) {} else { if (S.heard) { b.p[0] = S.heard.p[0]; b.p[1] = S.heard.p[1]; } result(); if (S.heard && on()) { S.shots[S.turn][S.shots[S.turn].length - 1] = S.heard.v; score(S.turn); bar(); } S.heard = null; } }
    }
    if (S.phase === 'show' && S.t > 2.6 && !(U.net && w.far && !S.got && S.t < 7)) next();
  }
  // ---- your hands: pull down to take it back, hold till the ring meets the gold one, flick up through the ball
  const cv = U.cv, canSwing = () => on() && !U.open() && local(hitter()) && ['ready', 'back', 'hold'].includes(S.phase) && !S.sw && !S.cpu;
  const PULL = () => Math.min(G.H * .3, 250), RING = t => 12 + 100 * t;
  function pwShow(x, y) { pwE.hidden = false; pwE.style.left = x + 'px'; pwE.style.top = y + 'px'; const pw = drag ? drag.pw : key0 ? key0.pw : 0; pwE.textContent = `${CLUBS[S.club].n} · ${Math.round(carryAt(S.club, Math.min(1, pw)))} yd${pw > 1.02 ? ' · over' : ''}`; }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); if (!canSwing() || view !== 'A' || drag) return;
    const [x, y] = U.spot(e); drag = { id: e.pointerId, x0: x, y0: y, bx: x, by: y, tb: time, up: false, pw: 0, x, y }; S.phase = 'back'; S.t = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const d = drag; if (!d || e.pointerId !== d.id) return; const [x, y] = U.spot(e); d.x = x; d.y = y;
    if (!d.up) { if (y > d.by + 3) { d.by = y; d.bx = x; d.tb = time; d.pw = clamp((y - d.y0) / PULL(), 0, 1.1); S.s = Math.min(1, d.pw); S.phase = 'back'; } if (d.by - d.y0 > 18 && time - d.tb > .03) S.phase = 'hold'; pwShow(d.bx, d.by - 30);
      if (d.by - d.y0 > 18 && y < d.by - 14) { d.up = true; d.pz = time - d.tb; } }
    if (d.up && (d.by - y > Math.max(40, (d.by - d.y0) * .45))) fire(d);
  });
  function fire(d) { const dx = d.x - d.bx, dy = d.by - d.y; let cu = Math.atan2(dx, Math.max(1, dy)) / .5; cu = Math.abs(cu) < .08 ? 0 : clamp(cu, -1, 1); swing(d.pw, cu, d.pz); }
  const lift = e => { const d = drag; if (!d || e.pointerId !== d.id) return; if (d.up) fire(d); else { drag = null; pwE.hidden = true; if (S.phase === 'back' || S.phase === 'hold') { S.phase = 'ready'; S.back = time; S.from = Math.max(S.s, .001); S.s = 0; if (d.by - d.y0 > 18) U.say('Flick up through the ball', 1100); } } };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) { drag = null; pwE.hidden = true; if (S.phase !== 'down') { S.phase = 'ready'; S.s = 0; } } });
  addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'Enter') && key0 && key0.down && S.phase === 'back') { key0.down = false; key0.tb = time; S.phase = 'hold'; } });
  function key(e) {
    if (canPick() && ['1', '2', '3'].includes(e.key)) { pick(+e.key - 1, true); return true; } if (canPick() && (e.key === 'c' || e.key === 'C')) { pick((S.club + 1) % 3, true); return true; }
    if (!canSwing()) return false;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { lean = clamp(lean + (e.key === 'ArrowLeft' ? -.25 : .25), -1, 1); U.say(lean ? `${lean < 0 ? 'Hook' : 'Slice'} ${Math.abs(lean * 4)}` : 'Straight', 700); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (e.repeat) return true; if (!key0) { key0 = { down: true, pw: 0 }; S.phase = 'back'; S.t = 0; } else if (S.phase === 'hold') swing(key0.pw, lean, time - key0.tb); return true; }
    return false;
  }
  let lean = 0;
  function mswing(m) { if (!canSwing() || drag || key0) return; const ch = U.ch(), pw = clamp(.2 + m.power * .95, .1, 1.1), cu = clamp(m.twist / 35, -1, 1), [lo, hi] = S.cl.win, pz = R() < [.9, .75, .6, .45][ch] ? (lo + hi) / 2 : R() < .5 ? lo * .5 : hi + .3 * R(); S.s = Math.min(1, pw); swing(pw, cu, pz); }
  // ---- the views: at the tee, the golfer low on the screen and the range above; for a shot in the air, the whole range, following it
  const pFeet = RA.pic(-1.5, -.4, 0), pFar = RA.pic(0, 236, GZ + 9), pAct = RA.pic(-.8, 0, .9), pBoard = RA.pic(0, 140, GZ + 4);
  /* the rooms' own lens stops at 60 m; the range goes on for 350, so the same picture is drawn with a deeper one */
  const deep = (rm, c) => { const A = rm.A, B = rm.B, K = new Float32Array([A[0], A[2], 0, 0, A[1], A[3], 0, 0, 0, 0, 1, 0, B[0], B[1], 0, 1]); G.VP = mul(K, mul(lens(c.tx, c.ty, .3, 1500), lookAt(c.eye, c.at, c.up))); };
  function look(dt) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, t = I.t + (on2 ? 66 : 4), b = I.b + (on2 ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b;
    if (view === 'A') {
      const c = CAMA, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), s = clamp(h / Math.abs(pFar[1] - pFeet[1]), s0, s0 * 1.6), top = [pFar, pBoard].find(q => (q[1] - pFeet[1]) * s <= h);
      let cy = top ? t + h / 2 + s * (pFeet[1] + top[1]) / 2 : Hh - b + s * pFeet[1]; cy = clamp(cy, Hh - s * c.ty, s * c.ty);
      const cx = clamp(I.l + w / 2 - s * pAct[0], W - s * c.tx, s * c.tx); RA.look(s, cx, cy, 0); deep(RA, c); return;
    }
    const c = CAMB, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), bp = S.b ? S.b.p : [0, 80, GZ], rest = S.phase === 'show', tp = RF.pic(bp[0], bp[1], GZ + Math.max(0, bp[2] - GZ) * (rest ? 0 : .55));
    const z = rest ? 2.3 : 1 + .7 * clamp(Math.hypot(bp[0], bp[1]) / 260, 0, 1), k = 1 - Math.exp(-(dt || .016) * (rest ? 2.2 : 3));
    if (!vz.s) { vz.tp = RF.pic(0, 40, GZ); vz.z = 1; vz.s = 1; } vz.z = mix(vz.z, z, k); vz.tp = [mix(vz.tp[0], tp[0], k * 1.4), mix(vz.tp[1], tp[1], k * 1.4)];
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
  function draw(m) {
    if (!U.layout()) return; look(lastDt); const A = view === 'A', k = m.kick || 0, gl = .3 + .32 * k + .18 * (m.bass || 0) + .8 * flash, tx = A ? TX.tee : TX.field, rm = A ? RA : RF;
    G.begin(); G.plate(tx[0], rm.A, rm.B, { maskTex: tx[2], team: U.looks(), glowTex: tx[1], glow: gl, lamp: .025 * k + .08 * flash });
    const b = S.b, bp = b ? b.p : (S.phase === 'down' || ['ready', 'back', 'hold', 'free', 'wait'].includes(S.phase)) ? [0, 0, TEE + RB] : null, j = A ? golfer() : null;
    if (j) G.flat(j.pel[0] + .1, j.pel[1], .005, .5, .55, [0, 0, 0], .35);
    if (bp) { const g0 = gz(bp[1]); G.flat(bp[0], bp[1], g0 + .004, RB * 2.4 * (A ? 1 : 30), RB * 2.4 * (A ? 1 : 30), [0, 0, 0], .45 / (1 + (bp[2] - g0) * .3)); }
    if (S.phase === 'show' && S.res && !A) { const p = S.res.p, pu = .7 + .3 * Math.sin(time * 6); G.flat(p[0], p[1], GZ + .03, 2.2, 2.2, [1, .86, .45], .85 * pu, 'ring', 1); if (S.gm === 'target' && b.first) G.flat(b.first[0], b.first[1], GZ + .03, 1.2, 1.2, [1, 1, .95], .6, 'ring', 1); if (S.gm === 'pin') { const g = GREENS[S.pin], a = G.at(p[0], p[1], GZ + .05), c = G.at(g.x, g.y, GZ + .05); G.line(a[0], a[1], c[0], c[1], 1.4, 1.4, [1, .95, .8], .6, 'line', 1); } }
    if (S.gm === 'drive' && on() && !A) { const gw = S.cl.grid; for (const s of [-1, 1]) { const a = G.at(s * gw, 30, GZ + .02), c = G.at(s * gw, 335, GZ + .02); G.line(a[0], a[1], c[0], c[1], 1.6, .8, S.cl.grid < 20 ? [1, .8, .2] : [1, 1, 1], .35 + .25 * k, 'line', 1); } }
    G.flush();
    G.lights = [[-.3, -.6, .75, -1, [1.35 + .2 * k, 1.32 + .2 * k, 1.25 + .2 * k]], [.5, -.3, .7, -1, [.85, .86, .9]], [0, .8, .6, -1, [.45, .5, .6]], [0, -1, .2, -1, [.2, .2, .24]]]; G.sky = [.09, .11, .15]; G.gnd = [.05, .08, .05]; G.solid();
    pins(A ? 1.6 : 3.2);
    if (j) { figure(j, kit(U.who.length > 1 ? S.turn : 0)); clubDraw(j, S.club); }
    if (bp) { const q0 = G.at(...bp), q1 = G.at(bp[0], bp[1], bp[2] + RB), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1, (A ? 3.2 : 3.4) / pr); G.draw(M.ball, pose(bp, [0, 0, 0, 1], RB * sc), { shine: .8, tint: S.drop && b ? [1.25, 1, .55] : [1, 1, 1], emis: S.drop && b ? [.25, .18, .05] : [0, 0, 0] }); }
    trailDraw(A); ringDraw(); G.flush();
  }
  /** the ball's trail: a short tracer always; struck on the drop, the whole flight drawn in gold, thick where it was struck */
  function trailDraw(A) {
    const n = trail.length; if (n < 2) return; const gold = S.drop, i0 = gold ? 0 : Math.max(0, n - 26); let a = G.at(...trail[i0]);
    for (let i = i0 + 1; i < n; i++) { const c = G.at(...trail[i]), u = (i - i0) / (n - i0); if (c[2] < 1 && a[2] < 1) { if (gold) { G.line(a[0], a[1], c[0], c[1], 3.6 - 2 * u, 3.6 - 2 * u, [1, .78, .3], .85, 'line', 1); G.line(a[0], a[1], c[0], c[1], 1.2, 1.2, [1, .97, .85], .9, 'line', 1); if (i % 14 === 0) G.spot(c[0], c[1], 3.2, 3.2, [1, .9, .6], .8, 'disc', 1); } else G.line(a[0], a[1], c[0], c[1], (A ? 1.4 : 1.8) * u, (A ? 1.4 : 1.8) * u, [1, 1, .97], .5 * u, 'line', 1); } a = c; }
  }
  /** the swing: the pull as a line, then the ring that grows while you hold at the bottom, and the gold one to meet */
  function ringDraw() {
    if (!on() || !local(hitter()) || !['back', 'hold'].includes(S.phase) || S.cpu) return; const d = drag, kk = key0; if (!d && !kk) return;
    const [lo, hi] = S.cl.win, bq = G.at(0, 0, TEE + RB), cx = d ? d.bx : clamp(bq[0] - 90, 130, G.W - 130), cy = d ? d.by : clamp(bq[1] - 120, 160, G.H - 130), gold = [1, .82, .35];
    if (d) { const full = d.y0 + PULL(); G.line(d.x0, d.y0, d.bx, d.by, 1.5, 3, [1, 1, .95], .45, 'line', 1); G.line(d.x0 - 10, full, d.x0 + 10, full, 1, 1, gold, .7, 'line', 1); }
    G.spot(cx, cy, RING(hi) + 2, RING(hi) + 2, gold, .75, 'ring', 1); G.spot(cx, cy, RING(lo) + 1, RING(lo) + 1, gold, .45, 'ring', 1);
    if (S.phase !== 'hold') return; const t = time - (d ? d.tb : kk.tb), r = RING(t), inn = t >= lo && t <= hi, late = t > hi;
    G.spot(cx, cy, r, r, inn ? gold : late ? [1, .45, .35] : [1, 1, 1], late ? Math.max(0, .9 - (t - hi) * 1.5) : .9, 'ring', 1);
  }
  return U.api({ T: { get S() { return S; }, swing, mswing, plan, sim, shotOf, carryAt, golferAt, launch, get time() { return time; }, get view() { return view; }, set view(v) { view = v; }, set gm(v) { gm = v; } }, state,
    frame(dt, m) { if (!G.size()) return; lastDt = clamp(dt || .016, .001, .05); if (!G.VP) look(lastDt); tick(dt, m); draw(m); if (view === 'A') vz.s = 0; }, ready: () => TX.tee[0].ok && TX.tee[1].ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); if (['down', 'fly', 'show'].includes(S.phase)) S.pend = m.st; else load(m.st); }
      else if (m.k === 'shot' && m.shot && hitter().far && ['ready', 'wait', 'back', 'hold'].includes(S.phase) && (m.n | 0) === S.k) { const q = m.shot, c = clamp(q.c | 0, 0, 2), shot = { v: num(q.v, 0, 90), la: num(q.la, -10, 70), d: num(q.d, -30, 30), tilt: num(q.tilt, -1.5, 1.5), spin: num(q.spin, 0, 12000), c }; S.club = c; S.s = Math.min(1, shot.v / CLUBS[c].v); swing(S.s, 0, 0, { shot, q: WORDS[m.q] ? m.q : 'pure', e: num(m.e, 0, 1) }); S.drop = !!m.drop; }
      else if (m.k === 'res' && hitter().far && (m.n | 0) === S.k && Array.isArray(m.p)) { const r = { v: num(m.v, 0, 9999), p: [num(m.p[0], -70, 70), num(m.p[1], -10, 400)] }; S.got = true; if (S.phase === 'show' && S.res) { S.shots[S.turn][S.shots[S.turn].length - 1] = r.v; score(S.turn); S.res.p = r.p; bar(); } else S.heard = r; }
    } });
  // ---- the menu: which of the three games
  function gameMenu(d) { if (U.guest) return; const el = document.createElement('div'); el.innerHTML = `<p>The game: six balls each</p><div class="gmr">${MODES.map(([k, n]) => `<button type="button" data-do="gm:${k}"${k === gm ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`; const h = d.querySelector('h2'); h.after(el); }
  function press(k, b) { if (!k.startsWith('gm:') || !MN[k.slice(3)]) return; gm = k.slice(3); keep.set('range-game', gm); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Range;
