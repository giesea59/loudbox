'use strict';
/* The penalty shootout, for the Games tab. games/penalty-base.jpg is the rendered stadium at night, seen from behind and above the
   spot, -glow.jpg its lamps and boards alone, -mask.jpg where the home colors go. The ball, the net, the keeper and the taker are live.
   Shooting: swipe from the ball toward the goal. The direction aims, the speed of the swipe is the power (a faster swipe goes higher,
   too fast sails over the bar), and a curve in the swipe bends the ball. Keeping: the taker runs up, and you tap where you want to dive.
   Five kicks each and then sudden death, against the computer, two people on this phone, or a friend at the party; or alone, scoring
   as many in a row as you can. Needs games/parlor.js. x right, y toward the goal, z up; meters, as in loudbox-2/games3d/penalty.py. */
const Penalty = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, globe, lathe, crate, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -16.5, 3.3], at: [0, 0, 1.25], up: [0, 0, 1], tx: .8, ty: .7 };
const GW = 3.66, GH = 2.44, PR = .06, PX = GW + PR, BZ = GH + PR, ND = 1.2, NB = 2.0, RB = .11, GR = 9.81, KY = -.32, SPOT = [0, -11, RB], H = 1 / 240;
const SEGS = [[[-PX, 0, 0], [-PX, 0, BZ], 'post'], [[PX, 0, 0], [PX, 0, BZ], 'post'], [[-PX, 0, BZ], [PX, 0, BZ], 'bar']];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let EACH = 5; const MODES = [['classic', 'Shootout', 'Five kicks each, then sudden death'], ['crowd', 'One more keeper', 'Every goal you score puts another one on the line'], ['tubes', 'Tube men', 'They dance in the way. On the drop they fold up', 'here'], ['glass', 'Greenhouse', 'The goal is glazed. Smash it, and cracked panes bring down their neighbors', 'here'], ['wood', 'Hit the frame', 'The post or the bar is 1. In off it is 3', 'here']];
const HOW = { goal: 'Beat the keeper from the spot, then save theirs. He can’t reach the corners in time, so what matters is putting the ball there without missing the goal.',
  keys: [['← → ↑ ↓', 'Aim (W A S D too)'], ['Hold Space', 'Power. Let go in the gold; a higher shot needs more'], ['Q E', 'Bend it left or right'], ['← → ↑ ↓ + Space', 'In goal: hold a direction and dive that way']],
  mouse: [['Point', 'Aim'], ['Hold and let go', 'Power. Let go in the gold'], ['Wheel', 'Bend it left or right'], ['Click in the goal', 'In goal: dive there']],
  touch: [['Swipe at the goal', 'Shoot where you swipe. Faster goes higher, too fast sails over', 'flick'], ['Curve the swipe', 'Bend the ball', 'curve'], ['Tap in the goal', 'In goal: dive there', 'tap']],
  two: { keys: [['W A S D', 'Player 1: aim, or the way to dive'], ['Space', 'Player 1: hold to shoot, press to dive'], ['← → ↑ ↓', 'Player 2: aim, or the way to dive'], ['Enter', 'Player 2: hold to shoot, press to dive'], ['Q E and , .', 'Bend it: player 1, player 2']], touch: [['Shooter: swipe up from the ball', 'The bottom half of the screen is yours', 'flick'], ['Keeper: tap in the goal', 'The top half is yours', 'tap']] },
  tips: ['The keeper goes by the way you aim, not the bend. Bend it away from him.', 'Two on one keyboard: the ring hides while you hold, so change your mind then.', 'In goal, watch his hips at the end of the run. They turn the way he’ll shoot, most of the time.', 'Shoot at the same corner twice and he’ll be waiting there.', 'With wind, aim a step into it.'] };
/* the challenge, for everyone playing. kd: how slowly keepers get across (more is slower), reach: how far a keeper can throw himself,
   ball: how fast every shot is, lo/hi: the window of swipe power from a roller to over the bar, aim: how wide a straight shot can be
   placed (the corners past it need a curve), wind: the strongest crosswind, read: how often the computer's keeper reads your swipe,
   tell: how often a taker's run gives the side away, fake: how often he stutters in the run */
const CHL = [{ kd: 1.3, reach: 1.25, ball: .86, lo: .10, hi: 1.25, aim: 3.2, wind: 0, read: 0, tell: .92, fake: 0 }, { kd: 1, reach: 1.5, ball: 1, lo: .14, hi: 1.08, aim: 3.0, wind: 0, read: .05, tell: .78, fake: 0 },
  { kd: .9, reach: 1.65, ball: 1.06, lo: .18, hi: 1.0, aim: 2.5, wind: 3.2, read: .2, tell: .64, fake: .12 }, { kd: .82, reach: 1.78, ball: 1.12, lo: .22, hi: .92, aim: 2.3, wind: 4.6, read: .45, tell: .55, fake: .3 }];
/* the computer: its keeper (rd: reaction, err: how far off it judges the ball, guess: how often it dives before the kick), its taker
   (acc: how far off its aim is, spd: the pace, miss: how often it snatches at one) */
const LV = { easy: { rd: .3, err: .6, guess: .35, acc: .55, spd: 19.5, miss: .14 }, normal: { rd: .2, err: .4, guess: .3, acc: .38, spd: 22.5, miss: .07 }, hard: { rd: .13, err: .25, guess: .25, acc: .24, spd: 25, miss: .03 } };
/* sides: [name, shirt, shorts, keeper]. City names, never a club's */
const TEAMS = [['House colors', '#1F3A6E', '#F2F2F2', '#F2C21B'], ['London, red', '#C8102E', '#F2F2F2', '#2BB24C'], ['Madrid, white', '#F2F2F2', '#1F2A5A', '#F0A030'], ['Milan, red and black', '#B5121B', '#151515', '#F2E64A'],
  ['Turin, black and white', '#F2F2F2', '#151515', '#E8722A'], ['Munich, red', '#D0102A', '#F2F2F2', '#20A090'], ['Lisbon, green', '#0E7A3E', '#F2F2F2', '#F2C21B'], ['Amsterdam, red and white', '#D2122E', '#F2F2F2', '#3A7BD5'],
  ['Glasgow, green and white', '#118847', '#F2F2F2', '#F28C28'], ['Liverpool, blue', '#1B3F95', '#F2F2F2', '#F2E64A'], ['Paris, navy', '#0D1E44', '#C8102E', '#9AD14B'], ['Buenos Aires, sky and white', '#6CACE4', '#151515', '#F2C21B'],
  ['Rio, gold and green', '#F5D328', '#1C64B4', '#2BB24C'], ['Mexico City, green', '#0B6B3A', '#F2F2F2', '#E03C8A'], ['Dortmund, yellow', '#F5D000', '#151515', '#3AA0E0'], ['Naples, sky blue', '#2E8BD8', '#F2F2F2', '#F28C28'],
  ['Istanbul, yellow and red', '#F2B705', '#A81E2C', '#20A090'], ['Seattle, rave green', '#5D9732', '#1C2C4C', '#E8E8E8'], ['Los Angeles, black and gold', '#151515', '#C39E6D', '#E03C8A'], ['Toronto, red', '#B81137', '#455560', '#F2E64A']], NC = TEAMS.length; if (typeof League !== 'undefined') TEAMS.push(...League.rows); const LG = nick => typeof League === 'undefined' ? 0 : NC + League.rows.findIndex(r => r.nick === nick);
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const gauss = () => (R() + R() + R() + R() - 2) * .87;
const at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/* ---- shapes: a body part is a loft of rings along z, each ring an ellipse [rx, ry, z]; normals from the faces around each point */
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

/* ---- the ball in the air: gravity and a push to one side (the curve, and the wind) until it crosses the line */
function launch(s) {   /* s: { x (where a straight one would cross the line), z (how high), v (pace), c (curve), w (wind) } */
  const tf = 11 / s.v, side = s.c + s.w; return { p: SPOT.slice(), v: [s.x / tf, s.v, (s.z - RB + .5 * GR * tf * tf) / tf], side, t: 0, touched: false, held: null, post: false, net: 0, goal: false, out: '', done: false, rest: 0, q: [0, 0, 0, 1], spin: [-s.v / RB * .35, 0, -s.c * 2.2] };
}
/** the ball against a pipe from a to c, r thick */
function knock(b, a, c, r, e = .7) {
  const ab = V.sub(c, a), t = clamp(V.dot(V.sub(b.p, a), ab) / V.dot(ab, ab), 0, 1), q = add(a, ab, t), d = V.sub(b.p, q), l = Math.hypot(...d);
  if (l >= r + RB || l < 1e-6) return false; const n = d.map(x => x / l), vn = V.dot(b.v, n); b.p = add(q, n, r + RB); if (vn >= 0) return false;
  for (let i = 0; i < 3; i++) b.v[i] -= (1 + e) * vn * n[i]; return n;
}

/* ---- the keeper: where his joints are at a time t from the kick (before it, t < 0). k: { x (where he stands), dive, ch, bob } */
function readyAt(x, bob) { const pel = [x, KY, .84 + bob], A = V.norm([0, -.2, 1]); return { pel, A, L: [1, 0, 0], hands: [[x - .44, KY - .34, .92 + bob * .5], [x + .44, KY - .34, .92 + bob * .5]], feet: [[x - .3, KY + .02, .07], [x + .3, KY + .02, .07]] }; }
/** a dive toward T = [x, z] in the plane he stands in, from t0 (seconds from the kick), at the challenge ch */
function plan(T, t0, x0, ch) {
  const P0 = [x0, KY, .84], dx = T[0] - x0, dz = T[1] - 1.29, th = clamp(Math.atan2(dx, Math.max(.15, dz + .9)), -1.6, 1.6), A1 = V.norm([Math.sin(th), -.08, Math.cos(th)]), HL = 1.12;
  let P1 = [T[0] - A1[0] * HL, KY - .04, Math.max(.3, T[1] - A1[2] * HL)]; const d = [P1[0] - P0[0], P1[2] - P0[2]], len = Math.hypot(d[0], d[1]), r = Math.min(len, ch.reach);
  if (len > ch.reach) P1 = [P0[0] + d[0] * r / len, P1[1], P0[2] + d[1] * r / len];
  return { T, t0, x0, th, A1, P0, P1, D: (.34 + .26 * r / ch.reach) * ch.kd, arc: .06 + .22 * clamp(Math.abs(dx) / 3, 0, 1) * clamp(1 - Math.abs(dz) / 1.6, 0, 1), side: Math.sign(dx) || 1 };
}
function keeperAt(k, t) {
  const r0 = readyAt(k.x, k.bob || 0), d = k.dive; let pel = r0.pel, A = r0.A, hands = r0.hands, feet = r0.feet;
  if (d && t >= d.t0) {
    const tau = (t - d.t0) / d.D, e = 1 - Math.pow(1 - Math.min(1, tau), 2.2), sp = [-.1, .1];
    if (tau < 1) {
      pel = add(at(d.P0, d.P1, e), [0, 0, 1], d.arc * 4 * e * (1 - e)); A = V.norm(at(r0.A, d.A1, ease(Math.min(1, tau * 1.5)))); const L = V.norm([A[2], 0, -A[0]]), g = ease(Math.min(1, tau * 1.7));
      hands = sp.map((s, i) => at(r0.hands[i], add([d.T[0], KY - .1, d.T[1]], L, s), g)); const lg = ease(clamp((tau - .2) / .6, 0, 1));
      feet = sp.map((s, i) => at(r0.feet[i], add(add(pel, A, -.92), L, s * 1.6 + (i ? .06 : -.06)), lg));
    } else {
      const tl = t - d.t0 - d.D, big = Math.abs(d.th) > .7;
      if (big) { const z = Math.max(.2, d.P1[2] - .5 * GR * tl * tl - .6 * tl), f = clamp(tl / .45, 0, 1); pel = [d.P1[0] + d.side * Math.min(tl, .5) * .5, d.P1[1], z]; A = V.norm(at(d.A1, [d.side, -.05, .05], ease(f))); }
      else { const f = ease(clamp(tl / .45, 0, 1)); pel = at(d.P1, [d.P1[0], KY, .84], f); A = V.norm(at(d.A1, r0.A, f)); }
      const L = V.norm([A[2], 0, -A[0]]); hands = sp.map(s => add(add(add(pel, A, 1.12), L, s), [0, -1, 0], .08)); feet = sp.map((s, i) => add(add(pel, A, -.92), L, s * 1.6 + (i ? .06 : -.06)));
      if (!big) feet = feet.map(f => [f[0], f[1], Math.max(.07, f[2])]);
      const u = k.up ? ease(clamp((tl - .95) / .75, 0, 1)) : 0; if (u) {   /* up on his knees after a while, hands on his thighs */
        const x = pel[0], b = .015 * Math.sin(tl * 2.4), kP = [x, KY + .02, .5 + b * .4]; pel = at(pel, kP, u); pel[2] += .12 * Math.sin(Math.PI * u); A = V.norm(at(A, [0, -.24, 1], u)); hands = hands.map((h, i) => at(h, [x + (i ? .19 : -.19), KY - .3, .47 + b], u)); feet = feet.map((q, i) => at(q, [x + (i ? .13 : -.13), KY + .43, .08], u)); }
    }
  }
  return body(pel, A, V.norm([A[2], 0, -A[0]]), [0, -1, 0], hands, feet, [0, -1, 0]);
}
/** the joints from the pelvis, the axis up the spine, the side and the front: shoulders, elbows, hands, hips, knees, ankles */
function body(pel, A, L, F, hands, feet, knee) {
  const neck = add(pel, A, .52), head = add(neck, A, .16), sh = [add(add(neck, A, -.05), L, -.19), add(add(neck, A, -.05), L, .19)], hip = [add(pel, L, -.1), add(pel, L, .1)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .29, .3, add(add(L.map(v => v * (i ? 1 : -1)), A, -.6), F, -.3))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44, .44, add(knee, L, i ? .25 : -.25)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}
/** what of him the ball can hit: [a, b, radius, glove] */
const caps = j => [[j.pel, j.neck, .16, 0], [j.head, j.head, .12, 0], ...[0, 1].flatMap(i => [[j.sh[i], j.el[i], .065, 0], [j.el[i], j.ha[i], .06, 0], [j.ha[i], j.ha[i], .1, 1], [j.hip[i], j.kn[i], .09, 0], [j.kn[i], j.an[i], .07, 0]])];

/* ---- the taker: runs in from behind and to the left, plants beside the ball, strikes it at t = 0. tk: { run, step, yaw, stutter } */
const PLANT = [-.4, -11.36, .9], FROM = [-2.3, -13.3];
function takerAt(tk, t) {
  const run = tk.run, end = -.1, S0 = [FROM[0], FROM[1], .9], h0 = V.norm([PLANT[0] - S0[0], PLANT[1] - S0[1], 0]), dist = Math.hypot(PLANT[0] - S0[0], PLANT[1] - S0[1]);
  const st = tk.stutter, slow = u => st ? u + Math.max(0, Math.min(u, -.75) + .9) * -.0 : u;
  const prog = t <= -run ? 0 : t >= end ? 1 : clamp((slow(t) + run) / (run + end), 0, 1), stopT = st ? clamp((t + .9) / .25, 0, 1) : 1;
  let pel = t < end ? [mix(S0[0], PLANT[0], prog), mix(S0[1], PLANT[1], prog), .9] : add(PLANT, h0, .5 * Math.min(t - end, .5));
  const yaw = tk.yaw * clamp((t + .45) / .4, 0, 1), c = Math.cos(yaw), s = Math.sin(yaw), hf = t < -.3 ? h0 : V.norm(at(h0, [0, 1, 0], clamp((t + .3) / .3, 0, 1))), h = [hf[0] * c - hf[1] * s, hf[0] * s + hf[1] * c, 0], lat = [h[1], -h[0], 0];
  const phase = (t + run) / tk.step, runK = t < end ? 1 : 0; pel[2] = .9 + .035 * Math.abs(Math.sin(Math.PI * phase)) * runK - (t > -.2 && t < .3 ? .05 : 0);
  const lean = t < -.2 ? .26 : t < .15 ? mix(.26, -.12, clamp((t + .2) / .3, 0, 1)) : mix(-.12, .05, clamp((t - .15) / .5, 0, 1)), A = V.norm(add(add([0, 0, 1], h, lean), lat, t > -.25 && t < .5 ? -.2 : 0));
  /* the feet: footfalls one step apart, the last one the left foot beside the ball; the right then swings through the ball */
  const N = Math.max(3, Math.round(run / tk.step)), plant = k => { const tk0 = end - (N - 1 - k) * tk.step, left = (N - 1 - k) % 2 === 0; if (k === N - 1) return { t: tk0, p: [-.32, -11.2, .06], left }; const u = clamp((tk0 + tk.step * .3 + run) / (run + end), 0, 1); return { t: tk0, p: add([mix(S0[0], PLANT[0], u), mix(S0[1], PLANT[1], u), .06], lat, left ? -.12 : .12), left }; };
  const P = Array.from({ length: N }, (_, k) => plant(k)), foot = left => {
    const mine = P.filter(q => q.left === left); let prev = null, next = null; for (const q of mine) { if (q.t <= t) prev = q; else if (!next) next = q; }
    const first = add([S0[0], S0[1], .06], lat, left ? -.12 : .12); if (!prev) prev = { t: -run - tk.step, p: add(first, h0, -.3) };
    if (!left && t > P[N - 2].t + tk.step * .5) {   /* the kick */
      const back = add(add(SPOT, h0, -.62), [0, 0, 1], .42), hit = [SPOT[0] - .04, SPOT[1] - .13, .1], thru = add(add(hit, [0, 1, 0], .75), [0, 0, 1], .6), down = [.12, -10.75, .06], t0 = P[N - 2].t + tk.step * .5;
      if (t < -.12) return at(prev.p, back, ease(clamp((t - t0) / (-.12 - t0), 0, 1))); if (t < 0) return at(back, hit, Math.pow((t + .12) / .12, 1.6)); if (t < .22) return at(hit, thru, ease(t / .22)); return at(thru, down, ease(clamp((t - .22) / .45, 0, 1)));
    }
    if (!next || t - prev.t < tk.step * .62) return prev.p; const u = clamp((t - prev.t - tk.step * .62) / (next.t - prev.t - tk.step * .62), 0, 1); return add(at(prev.p, next.p, u), [0, 0, 1], .2 * Math.sin(Math.PI * u));
  };
  const feet = [foot(true), foot(false)], neck = add(pel, A, .52), shs = [add(neck, lat, -.19), add(neck, lat, .19)], sw = Math.sin(Math.PI * phase) * runK;
  const hands = t < -.3 ? [add(add(add(shs[0], A, -.5), h, .22 * sw), lat, -.06), add(add(add(shs[1], A, -.5), h, -.22 * sw), lat, .06)]
    : [add(add(shs[0], lat, -.52), A, -.12), add(add(add(shs[1], lat, .25), h, -.3), A, -.38)];
  if (t > .55) { const u = ease(clamp((t - .55) / .5, 0, 1)); feet[1] = at(feet[1], add([feet[0][0], feet[0][1], .06], lat, .3), u); pel = at(pel, [feet[0][0] + lat[0] * .15, feet[0][1] + lat[1] * .15, .93], u); hands.forEach((q, i) => { hands[i] = at(q, add(add(add(shs[i], A, -.52), lat, i ? .1 : -.1), h, .08), u); }); }
  if (tk.mood) { const u = ease(clamp(tk.mt / .4 - .3, 0, 1)), b = .05 * Math.abs(Math.sin(tk.mt * 9)), up = tk.mood > 0 ? [-1, 1].map((s, i) => add(add(shs[i], A, .52 + b), lat, s * (.12 + .05 * Math.sin(tk.mt * 9)))) : [-1, 1].map(s => add(add(add(neck, A, .25), lat, s * .11), h, .02)); hands.forEach((q, i) => { hands[i] = at(q, up[i], u); }); if (tk.mood > 0) { pel = add(pel, [0, 0, 1], b * 1.6 * u); feet.forEach((f, i) => { feet[i] = add(f, [0, 0, 1], Math.max(0, b * 2.4 - .02) * u); }); } else pel = add(pel, [0, 0, 1], -.02 * u); }
  const j = body(pel, A, lat, h, hands, feet, h); if (t > -.12 && t < .4) j.toe = V.norm(add([0, 1, 0], [0, 0, 1], t < .02 ? -.55 : mix(-.55, .5, clamp((t - .02) / .25, 0, 1)))); return j;
}

/* ---- one small step of the ball: the curve and the wind, the frame, the keepers (kjs: for each, his joints at a time), whatever else
   is in the way (more), the net, the grass */
const NN = V.norm([0, BZ, NB - ND]);   /* the back of the net, its outward side in y and z */
function step(b, kjs, more) {
  if (b.done) return; b.t += H; const v = b.v, p = b.p;
  if (b.held) { const j = b.held(b.t), m = at(j.ha[0], j.ha[1], .5); b.p = add(m, j.F, .06); b.v = [0, 0, 0]; if (b.t - b.saveAt > 1.1) b.done = true; return; }
  if (p[1] < 0) v[0] += b.side * H; v[2] -= GR * H; for (let i = 0; i < 3; i++) p[i] += v[i] * H;
  for (const [a, c, k] of SEGS) if (knock(b, a, c, PR, .55)) { if (!b.goal) b.post = true; b.hitAt = b.t; b.hitK = k; b.ring = (b.ring || 0) + 1; }
  if (more) more(b);
  if (kjs && !b.goal && p[1] > KY - 1.2 && p[1] < KY + .9) for (const kj of kjs) {
    const j = kj(b.t); for (const [a, c, r, glove] of caps(j)) {
      const ab = V.sub(c, a), L2 = V.dot(ab, ab), u = L2 ? clamp(V.dot(V.sub(p, a), ab) / L2, 0, 1) : 0, q = add(a, ab, u), d = V.sub(p, q), l = Math.hypot(...d); if (l >= r + RB || l < 1e-6) continue;
      const n = d.map(x => x / l), vn = V.dot(v, n); b.p = add(q, n, r + RB); if (vn >= 0) continue; const s = Math.hypot(...v);
      if (!b.touched) { b.touched = true; b.saveAt = b.t; b.hitAt = b.t; b.hitK = glove ? 'glove' : 'body'; }
      if (glove && s < 15.5 && Math.abs(j.ha[0][0] - j.pel[0]) < 1.4 && j.A[2] > .45) { b.held = kj; b.v = [0, 0, 0]; return; }
      const e = glove ? .3 : .42; for (let i = 0; i < 3; i++) v[i] -= (1 + e) * vn * n[i]; v[0] *= .8; v[2] *= .8; if (v[1] > 0) v[1] *= .35; b.side = 0; b.spin = b.spin.map(x => -x * .4); break;
    }
  }
  if (b.goal) { if (p[1] < RB && v[1] < 0) { p[1] = RB; v[1] = -v[1] * .3; }   /* in the goal: the net gives, like a spring, and holds it */
    const dz = p[2] - (BZ - RB), db = ((p[1] - ND) * BZ + (p[2] - BZ) * (NB - ND)) / Math.hypot(BZ, NB - ND) + RB, dx = Math.abs(p[0]) - (PX - RB), pen = Math.max(db, p[1] < ND ? dz : -1, dx);
    if (pen > 0) { const n = pen === db ? [0, NN[1], NN[2]] : pen === dx ? [Math.sign(p[0]), 0, 0] : [0, 0, 1], vn = V.dot(v, n); for (let i = 0; i < 3; i++) v[i] -= n[i] * (700 * pen + 42 * vn) * H; if (pen > b.net) { b.net = pen; b.netAt = p.slice(); b.netT = b.t; } }
  }
  if (p[2] < RB) { p[2] = RB; if (v[2] < 0) v[2] = v[2] < -.6 ? -v[2] * .45 : 0; const f = Math.exp(-H * (b.goal ? 2.5 : .9)); v[0] *= f; v[1] *= f; }
  if (!b.goal && !b.out && p[1] > RB) { if (Math.abs(p[0]) < GW && p[2] < GH) { b.goal = true; b.goalAt = b.t; } else b.out = Math.abs(p[0]) >= GW ? 'wide' : 'over'; }
  const sp = Math.hypot(...v); b.rest = sp < 1.2 || (v[1] < -.5 && p[1] < -1.5) ? b.rest + H : 0;
  if (b.goal ? b.t - b.goalAt > 1.3 : b.out ? b.t > 1.6 : b.rest > .35 || b.t > 3.2) b.done = true;
}
const outcome = b => b.goal ? 'g' : b.touched ? 's' : b.post ? 'p' : b.out === 'over' ? 'o' : b.out ? 'w' : 's';
const WORDS = { g: 'Goal!', s: 'Saved!', p: 'Off the woodwork', o: 'Over the bar', w: 'Wide' };

/* ---- the bar you hold: how fast a swipe it stands for, how high that carries the ball, and the bar a height needs */
const POW = p => .05 + p * 1.2, rise = (w, c) => { const q = (w - c.lo) / (c.hi - c.lo); return q < 0 ? RB : .12 + q * 2.75; }, barFor = (z, c) => (c.lo + (z - .12) / 2.75 * (c.hi - c.lo) - .05) / 1.2, pace = (w, c) => (19 + 8 * clamp(w, 0, 1.2)) * c.ball * (w < c.lo ? .75 : 1);

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = i => U.who[i].you ? 'You won the shootout' : `${U.who[i].name} won the shootout`;
  /* The keys, for one person or two at once. Two here: W A S D and Space are player 1's, the arrows and Enter player 2's, whoever shoots;
     the keeper's are taken here, before the ones that aim and shoot hear of them. */
  const held = new Map(), HAND = { a: [0, -1, 0], d: [0, 1, 0], w: [0, 0, 1], s: [0, 0, -1], ' ': [0], q: [0], e: [0], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0], ArrowUp: [1, 0, 1], ArrowDown: [1, 0, -1], Enter: [1], ',': [1], '.': [1] };
  const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key, onKeys = e => { const k = keyOf(e), h = HAND[k], down = e.type === 'keydown'; if (!h) return; if (!down) held.delete(k); else if (!held.has(k)) held.set(k, performance.now());
    if (!here() || U.open() || h[0] === S.turn || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return; e.preventDefault(); e.stopImmediatePropagation(); if (down && !e.repeat && (k === ' ' || k === 'Enter')) leap(h[0]); };
  const noKeys = () => held.clear(), offKeys = () => { removeEventListener('keydown', onKeys, true); removeEventListener('keyup', onKeys, true); removeEventListener('blur', noKeys); }; addEventListener('keydown', onKeys, true); addEventListener('keyup', onKeys, true); addEventListener('blur', noKeys);
  const U = table(o, { id: 'penalty', short: q => { EACH = q ? 3 : 5; }, name: 'Penalty shootout', modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), get pad() { return here() ? { 12: 'w', 13: 's', 14: 'a', 15: 'd', 0: ' ', 1: ' ', 4: 'q', 5: 'e' } : { 4: 'q', 5: 'e' }; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Enter', 4: ',', 5: '.' }, challenge: 'Easy has a slower keeper and a wide window of power; Hard sharpens the keeper and adds a crosswind, so the corners need a curve; Pro keepers read your aim, the power window is narrow, and takers fake their runs.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looks: TEAMS, look0: String(LG('Foxes')), league: true, menu: d => teamMenu(d),
    motion: 'To shoot, swing the phone up and forward: harder goes higher. Lean it left or right first to aim. To save, swing it toward the side you dive to.', swing: s => swing(s), cpu: 'A shootout against the computer, five kicks each:', solo: 'By yourself, for your best', two: 'Two players here: one shoots, one saves', friend: true,
    colors: { pt1: '#F4F6F2', pt2: '#B4C0B4', pbg: '8,16,12', pac: '#7FD45A', pon: '#0A1A06' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const v = pt() ? S.goals[0] : S.streak; return `<p>${v} ${pt() ? 'points' : 'in a row'}${v >= S.best && v ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; } const w = S.win; return `<p>${w < 0 ? 'A draw' : won(w)}, ${S.goals[w < 0 ? 0 : w]} to ${S.goals[w < 0 ? 1 : 1 - w]}.</p>`; } }); if (!U) { offKeys(); return null; }
  const st = document.createElement('style'); st.textContent = '.penalty .pl small{font-variant-numeric:tabular-nums;letter-spacing:.06em}.penalty .kw[hidden]{display:none}.penalty .kw{position:absolute;right:12px;top:calc(var(--it,0px) + 76px);display:flex;align-items:center;gap:7px;padding:5px 11px 5px 8px;border-radius:16px;background:rgba(8,16,12,.62);font-weight:600;font-size:14px;pointer-events:none;font-variant-numeric:tabular-nums}.penalty .kw b{display:inline-block;width:18px;text-align:center;color:#7FD45A;font-size:17px;line-height:1}@media (min-aspect-ratio:1/1){.penalty .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(300px,32%);text-align:left}}@media (max-aspect-ratio:1/1){.penalty .ht{bottom:calc(var(--ib,0px) + 122px);max-width:calc(100% - 28px)}}.penalty .gkb{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 14px);min-height:46px;padding:0 18px;border-radius:23px;background:rgba(var(--pbg),.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);font-weight:600}';
  U.root.append(st); const kw = document.createElement('div'); kw.className = 'kw'; kw.hidden = true; kw.innerHTML = '<b>→</b><span></span>'; U.root.append(kw);
  const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'gkb'; sw.hidden = true; U.root.insertBefore(sw, U.$('.mn')); sw.addEventListener('pointerdown', e => e.stopPropagation()); sw.addEventListener('click', e => { e.stopPropagation(); swap(!S.gk); });   /* practice: shoot, or keep goal */
  const run = () => U.on() ? U.run : 'classic', pt = () => run() === 'glass' || run() === 'wood', duel = () => !pt(), here = () => !!U && U.on() && U.mode === 'two' && !U.net && duel();
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'penalty-base.jpg'), glow = G.texture(B + 'penalty-glow.jpg'), mask = G.texture(B + 'penalty-mask.jpg');
  // ---- the two sides: a team of the league each, or a city's colors
  let away = keep.get('penalty-away') || String(LG('Squids')); if (!TEAMS[away]) away = '1'; League.art(B);
  const teamMenu = d => League.menu(d, U, TEAMS, [{ label: 'Home', title: 'The home side', get: U.look.get, set: v => { U.look.set(v); bar(); }, own: true }, { label: 'Away', title: 'The away side', get: () => away, set: v => { away = v; keep.set('penalty-away', v); bar(); } }]);
  const sideT = i => i ? League.apart(League.pick(TEAMS, away), U.look.now()) : U.look.now(), emOf = i => { const t = sideT(i); return t.em == null ? '' : League.css(t.em); };
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.02, .02, .02], [.30, .20, .10]];
  /** the kit a side wears: 0 home (the colors picked for the stadium), 1 away */
  function kit(side, keeper, n) {
    const L = U.looks(), t = sideT(1), hm = L ? [L[0], L[1], L[2].map(v => v * .85)] : [lin(TEAMS[0][1]), lin(TEAMS[0][2]), lin(TEAMS[0][3])], c = side ? [lin(t[1]), lin(t[2]), lin(t[3])] : hm;
    return keeper ? { shirt: c[2], shorts: [.03, .03, .035], socks: c[2], sleeve: c[2], glove: [.85, .85, .82], skin: SKIN[n % 4], hair: HAIR[n % 4], boot: [.02, .02, .02] } : { shirt: c[0], shorts: c[1], socks: c[0], sleeve: SKIN[n % 4], glove: SKIN[n % 4], skin: SKIN[n % 4], hair: HAIR[(n + 1) % 4], boot: [.9, .9, .9] };
  }
  // ---- the live things
  const M = {
    torso: G.mesh(loft([[.13, .09, -.06], [.15, .1, .02], [.145, .095, .13], [.165, .105, .28], [.185, .112, .4], [.17, .1, .47], [.09, .07, .53], [.04, .04, .555]], 20)),
    shorts: G.mesh(loft([[.09, .07, -.21], [.15, .11, -.15], [.165, .115, -.03], [.155, .105, .08], [.14, .095, .12]], 20)),
    neck: G.mesh(limb(.1, .05, .048, 10)), head: G.mesh(blob(.098, .108, .118)), hair: G.mesh(blob(.104, .112, .1)),
    ua: G.mesh(limb(.29, .056, .046)), fa: G.mesh(limb(.29, .045, .036)), glove: G.mesh(blob(.062, .036, .08)), hand: G.mesh(blob(.034, .024, .048)),
    th: G.mesh(limb(.44, .078, .056)), sh: G.mesh(limb(.17, .088, .082)), shin: G.mesh(limb(.43, .056, .04)), boot: G.mesh(blob(.046, .052, .125)),
    post: G.mesh(limb(BZ + PR, PR, PR, 12)), bar: G.mesh(limb(2 * PX, PR, PR, 12))
  };
  const ball = (() => { const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], C = P.concat(F.map(f => V.norm([0, 1, 2].map(k => P[f[0]][k] + P[f[1]][k] + P[f[2]][k]))));
    return G.mesh(globe(4, (x, y, z) => { const d = C.map(c => c[0] * x + c[1] * y + c[2] * z), s = d.slice().sort((a, b) => b - a), i = d.indexOf(s[0]); if (s[0] - s[1] < .012) return [.25, .25, .27, .5]; return i < 12 ? [.03, .03, .04, .35] : [.92, .92, .9, .3]; })); })();
  // ---- the state of play
  let time = 0, T = .55, lastK = -9, flash = 0, trail = [], swipe = null, crowdT = 0, fastK = 0;
  const on = () => U && U.on(), best = k => +keep.get('penalty-best-' + k) || 0;
  const bestKey = () => (run() === 'classic' ? '' : run() + '-') + (on() ? U.challenge : 'normal');
  const fresh = () => ({ habit: [], gk: false, made: 0, long: 0, aim: [0, 1.1], bend: 0, pull: 0, eye: null, ks: [{ x: 0, bob: 0, dive: null }], tubes: [], glass: null, shards: [], got: 0, ring: null, turn: 0, n: 0, hist: [[], []], goals: [0, 0], phase: 'free', t: 0, b: null, k: { x: 0, bob: 0, dive: null }, tk: null, kickT: Infinity, shot: null, wind: 0, res: '', win: -1, streak: 0, auto: 1.5, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(bestKey()), faces: [R() * 4 | 0, R() * 4 | 0] });
  S = fresh();
  /* who shoots and who keeps: in a shootout they take turns; alone you always shoot; nobody playing, the computer does both */
  const shooter = () => S.gk ? { cpu: 'normal', name: 'The taker' } : U.who.length < 2 ? (U.who[0] || { cpu: 'normal' }) : U.who[S.turn], keeper = () => !S.ks.length ? null : S.gk ? U.who[0] : U.who.length < 2 ? { cpu: 'normal', name: 'Keeper' } : U.who[1 - S.turn];
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? (S.gk ? 1 : 0) : S.turn;   /* the side that shoots: 0 home, 1 away */
  const dots = i => { const h = S.hist[i], n = Math.max(EACH, h.length + (h.length >= 5 ? 0 : 0)); let s = ''; for (let k = 0; k < n; k++) s += k < h.length ? (h[k] === 'g' ? '●' : '○') : '·'; return s; };
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : ''; sw.hidden = !(U.free && duel()); sw.textContent = S.gk ? 'Take the kicks' : 'Keep goal';
    if (U.free) U.bar([{ name: U.who[0].name, big: pt() ? S.goals[0] : S.made, small: pt() ? `Points from ${S.n} kicks` : `${S.gk ? 'Saved' : 'Scored'}, of ${S.n} · longest run ${S.long}`, on: true }]);
    else if (U.who.length < 2 && pt()) U.bar([{ name: U.who[0].name, big: S.goals[0], small: `Kick ${Math.min(S.n + 1, KICKS)} of ${KICKS}` + (S.best ? ` · best ${S.best}` : '') + tag, on: true }]);
    else if (U.who.length < 2) U.bar([{ name: U.who[0].name, big: S.streak, small: (S.best ? `In a row · best ${S.best}` : 'In a row') + tag, on: true }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, em: emOf(i), big: S.goals[i], small: dots(i) + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    kw.hidden = !S.wind; if (S.wind) { kw.querySelector('b').textContent = S.wind > 0 ? '→' : '←'; kw.querySelector('span').textContent = `Wind ${Math.round(Math.abs(S.wind) * 4)} mph`; }
    hint();
  }
  function hint() {
    if (!on()) return; const sh = shooter(), kp = keeper(), me = local(sh) && S.phase === 'aim', mk = local(kp) && !S.k.dive && ['aim', 'run', 'fly'].includes(S.phase) && S.n < 2;
    if (S.phase !== 'aim' && S.phase !== 'run') return U.hint('');
    if (here() && !U.touch) return U.hint(S.n < 2 && S.phase === 'aim' ? `${sh.name} aims with ${S.turn ? 'the arrows and holds Enter' : 'W A S D and holds Space'}. ${kp.name} holds a direction and dives with ${S.turn ? 'Space' : 'Enter'}.` : '');
    const a = U.touch ? 'Swipe from the ball toward the goal: a faster swipe goes higher, too fast sails over. Curve the swipe to bend it.' : U.hm ? 'Point, hold, and let go in the gold (or the arrows and Space). Q and E bend it.' : 'Drag from the ball toward the goal and let go: faster goes higher.';
    const b2 = U.touch ? 'Tap where you want to dive. The taker’s run gives the side away, mostly.' : 'Click where you want to dive, or hold a direction and press Space.';
    U.hint(me && mk ? `${sh.name}: ${a} ${kp.name}: ${b2}` : me && S.n < 2 + (U.who.length < 2 ? 1 : 0) ? a : mk ? b2 : sh && sh.far && S.phase === 'aim' ? `${sh.name} is lining up the kick.` : '');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, n: S.n, hist: S.hist.map(h => h.slice()), goals: S.goals.slice(), wind: S.wind, phase: S.phase === 'over' ? 'over' : 'ready', win: S.win });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.n = clamp(m.n | 0, 0, 999); S.hist = [0, 1].map(i => ((m.hist || [])[i] || []).slice(0, 60).map(r => 'gspow'.includes(r) ? r : 's')); S.goals = S.hist.map(h => h.filter(r => r === 'g').length);
    S.wind = clamp(+m.wind || 0, -6, 6); S.win = m.win | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); setup(); bar();
  }
  function start() { S = fresh(); trail = []; swipe = null; S.phase = 'ready'; S.t = 0; if (run() === 'glass') glaze(); if (run() === 'tubes') S.tubes = TUBES.map((x, i) => ({ x, y: TY, a: 0, av: 0, b: 0, bv: 0, f: 0, ft: 0, s: i * 1.7, hit: 0, P: [] })); setup(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${shooter().you && U.net ? 'You' : shooter().name} to shoot` : U.free ? 'As long as you like' : run() === 'classic' ? 'Beat the keeper' : pt() ? 'Ten kicks' : U.modeName(), 1100); }
  function stop() { S = fresh(); swipe = null; trail = []; kw.hidden = sw.hidden = true; }
  /** practice: change ends */
  function swap(gk) { if (!U.free || !duel()) return; S.gk = !!gk; S.made = S.n = S.long = S.streak = 0; setup(); bar(); U.say(S.gk ? 'You’re in goal' : 'You’re shooting', 1100); }
  /** a new kick: the ball on the spot, the keeper on his line, the wind */
  function setup() {
    const n = run() === 'crowd' ? Math.min(6, 1 + (U.who.length < 2 ? S.streak : S.goals[S.turn])) : pt() ? 0 : 1, gap = Math.min(1.7, 6.6 / n); S.ks = Array.from({ length: n }, (_, j) => ({ x: (j - (n - 1) / 2) * gap, bob: 0, dive: null })); S.k = S.ks[0] || { x: 0, bob: 0, dive: null }; S.pull = 0; S.got = 0; if (S.glass && S.glass.every(p => p.st > 1)) glaze();
    S.phase = 'ready'; S.t = 0; S.b = null; S.resAt = 0; S.tk = null; S.kickT = Infinity; S.shot = null; S.res = ''; S.heard = null; S.mine = null; trail = []; swipe = null; if (!U.net || !U.guest) S.wind = S.cl.wind ? +((R() * 2 - 1) * S.cl.wind).toFixed(2) : 0;
  }
  function decided() {
    const [a, b] = S.hist, ga = S.goals[0], gb = S.goals[1]; if (pt()) return a.length === b.length && a.length >= EACH && ga !== gb ? (ga > gb ? 0 : 1) : -1; if (a.length <= EACH && b.length <= EACH) { if (ga + EACH - a.length < gb) return 1; if (gb + EACH - b.length < ga) return 0; if (a.length === EACH && b.length === EACH && ga !== gb) return ga > gb ? 0 : 1; return -1; }
    return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : -1;
  }
  function result(r) {   /* the kick is over, everyone agrees what happened */
    S.res = r; S.phase = 'show'; S.t = 0; if (!on()) return; const p = run() === 'glass' ? S.got : run() === 'wood' ? (S.b && S.b.post ? (r === 'g' ? 3 : 1) : 0) : r === 'g' ? 1 : 0, i = U.who.length < 2 ? 0 : S.turn, good = S.gk ? !p : p > 0;
    if (U.who.length < 2) { S.streak = good ? S.streak + 1 : U.free ? 0 : S.streak; if (good) S.made++; S.long = Math.max(S.long, S.streak); if (pt()) S.goals[0] += p; } else { S.hist[i].push(pt() ? (p ? 'g' : 's') : r); S.goals[i] += p; } S.n++; bar();
    U.say(word(r, p), 1500, true); if (U.net && !U.guest && o.send) o.send({ k: 'res', r, n: S.n - 1 });
  }
  function next() {
    if (U.net && U.guest) return; if (U.who.length < 2) { if (!U.free && (pt() ? S.n >= KICKS : S.res !== 'g')) return over(); setup(); bar(); return; }
    const w = decided(); if (w >= 0) { S.win = w; return over(); } S.turn = 1 - S.turn; setup(); bar(); U.say(`${shooter().you && U.net ? 'You' : shooter().name} to shoot`, 1000); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  /** what just happened, in a word or two */
  const word = (r, p) => { const m = run(), b = S.b || {}, bar = b.hitK === 'bar'; if (m === 'wood') return p === 3 ? `In off the ${bar ? 'bar' : 'post'}: 3` : p ? `Off the ${bar ? 'bar' : 'post'}: 1` : r === 'g' ? 'In, but no frame' : WORDS[r]; if (m === 'glass') return p ? (p > 1 ? `${p} panes` : 'One pane') + (S.glass.every(q => q.st > 1) ? '. All of it' : '') : r === 'g' ? 'Through a hole' : WORDS[r]; if (r === 's' && b.tube && !b.touched) return 'A tube man got it'; if (m === 'crowd' && r === 'g' && !U.free && S.ks.length < 6) return 'Goal. Here comes another'; return WORDS[r]; };
  function over(heard) {
    S.phase = 'over'; const val = pt() ? S.goals[0] : S.long; if (U.who.length < 2 && val > S.best) { S.best = val; keep.set('penalty-best-' + bestKey(), S.best); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.win < 0 ? 'A draw' : won(S.win), 2600, true); else U.say(pt() ? `${val} points` : S.streak ? `${S.streak} in a row` : 'None in a row this time', 2000, true);
    setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  // ---- a kick: the shot is chosen (your swipe, the computer, a friend's message), then taken: at once, or after a run-up
  const lvOf = w => LV[w && w.cpu] || LV.normal;
  function cpuShot() {
    const L = lvOf(shooter()), c = S.cl; if (run() === 'wood') { const up = R() < .6; return { x: up ? gauss() * 1.6 : (R() < .5 ? -1 : 1) * (PX - .02) + gauss() * L.acc * .6, z: up ? BZ - .02 + gauss() * L.acc * .6 : .5 + R() * 1.4, v: L.spd * c.ball, c: 0, w: 0 }; }
    if (run() === 'glass') { let bst = null; for (let i = 0; i < (L === LV.easy ? 2 : L === LV.hard ? 40 : 7); i++) { const x = (R() * 2 - 1) * 3.4, z = .3 + R() * 1.95, v = smash(x, z, true); if (!bst || v > bst[0]) bst = [v, x, z]; } return { x: bst[1] + gauss() * L.acc * .5, z: clamp(bst[2] + gauss() * L.acc * .4, .11, 2.6), v: L.spd * c.ball, c: 0, w: 0 }; }
    const side = R() < .12 ? 0 : R() < .5 ? -1 : 1; let x = side * (1.3 + R() * 1.9), z = R() < .5 ? .25 + R() * .45 : .9 + R() * 1.15;
    x += gauss() * L.acc; z += gauss() * L.acc * .7; if (R() < L.miss) { if (R() < .5) z = GH + .3 + R() * .8; else x = Math.sign(x || 1) * (GW + .2 + R() * .8); }
    return { x: clamp(x, -5, 5), z: clamp(z, .11, 3.6), v: L.spd * c.ball * (.93 + R() * .12), c: R() < .2 ? (R() * 2 - 1) * 4 : 0, w: S.wind };
  }
  const crossX = s => s.x + .5 * (s.c + s.w) * (11 / s.v) ** 2;
  function take(s, run) {
    S.shot = s; S.t = 0; snd.wake();
    if (run) { const st = clamp(T / 2 >= .26 ? T / 2 : T, .27, .36), RUN = st * 6, soon = time + RUN + .15; S.kickT = lastK > time - 2.5 ? lastK + T * Math.ceil((soon - lastK) / T) : soon; const side = Math.abs(crossX(s)) < .6 ? 0 : Math.sign(crossX(s)); S.tk = { run: RUN, step: st, yaw: -.34 * side * (R() < S.cl.tell ? 1 : -1), t0: S.kickT }; S.phase = 'run'; }
    else { S.kickT = time; S.tk = null; kickNow(); }
    if (keeper() && !local(keeper()) && !keeper().far) aiKeep(); hint();
  }
  function kickNow() { if (S.tubes.length && shooter().cpu) S.shot = gapShot(S.shot); S.b = launch(S.shot); S.phase = 'fly'; S.t = 0; snd.noise(.22, 280, .09, { type: 'lowpass', to: 110 }); snd.tone(.16, 95, .1, { to: 50 }); if (U.touch && navigator.vibrate && local(shooter()) && on()) navigator.vibrate(14); }
  /** the computer in goal: it reads the swipe now and then, guesses before the kick sometimes, otherwise reacts to the ball */
  function aiKeep() {
    const L = lvOf(keeper()), c = S.cl, s = S.shot, k0 = S.kickT; let T2, t0;
    /* a careful aim, held and let go, would beat him forever from one corner: he remembers where the last few went and waits there */
    const X = crossX(s), same = s.h ? S.habit.filter(h => Math.abs(h[0] - X) < 1.1 && Math.abs(h[1] - s.z) < .9).length : 0; if (s.h) { S.habit.push([X, s.z]); if (S.habit.length > 4) S.habit.shift(); }
    if (R() < c.read + (s.h ? Math.min(.62, same * .19 + S.streak * .012) : 0)) { T2 = [crossX(s) + gauss() * .25, s.z + gauss() * .25]; t0 = k0 - .06; }
    else if (R() < L.guess) { const side = R() < .5 ? -1 : 1; T2 = [side * (1.2 + R() * 2), .3 + R() * 1.6]; t0 = k0 - .1 + R() * .14; }
    else { T2 = [s.x + gauss() * L.err * s.v / 22, s.z + gauss() * .3]; t0 = k0 + L.rd * (c === CHL[3] ? .85 : 1); }
    const x = clamp(T2[0], -3.7, 3.7), z = clamp(T2[1], .15, 2.4), n = S.ks.length; if (n < 2) { S.k.dive = plan([x, z], t0, 0, n && S.tubes.length ? { ...c, kd: c.kd * 1.15 } : c); return; }
    /* a crowd: the nearest goes for it, the ones beside him try to, the rest throw themselves anywhere */
    S.ks.map(k => [Math.abs(k.x - x), k]).sort((a, b) => a[0] - b[0]).forEach(([d, k], j) => { const near = !j && d < 1.7, to = near ? x + gauss() * .3 * n : k.x + (R() * 2 - 1) * 1.6; if (near || R() < .6) k.dive = plan([clamp(to, k.x - 1.25, k.x + 1.25), near ? z : .3 + R() * 1.8], t0 + .05 * j * R(), k.x, crowdCl()); });
  }
  const crowdCl = () => ({ ...S.cl, reach: S.cl.reach * [1, 1, .55, .42, .34, .29, .26][S.ks.length] });
  /** the keys in goal: the way held now (which hand: 0 the letters, 1 the arrows, or both), farther the longer it's held */
  function lean(h) { let x = 0, z = 0, t = 0; for (const [k, at] of held) { const q = HAND[k]; if (!q || q.length < 3 || h != null && q[0] !== h) continue; x += q[1]; z += q[2]; t = Math.max(t, performance.now() - at); } return x || z ? [clamp(x, -1, 1) * mix(1.7, 3.1, clamp(t / 380, 0, 1)), z > 0 ? 1.95 : z < 0 ? .35 : 1.05] : null; }
  function leap(h) { if (!canDive()) return; if (S.phase === 'aim' && !(here() && U.holding())) { U.say('Wait for the kick', 700); return; } const l = lean(h) || [0, 1.1]; dive(l[0], l[1]); }
  /** you in goal: dive toward a point in the goal */
  function dive(x, z, far) {
    if (S.k.dive || !['aim', 'run', 'fly'].includes(S.phase) || (S.b && S.b.t > .7)) return; x = clamp(x, -3.9, 3.9); z = clamp(z, .1, 2.5);
    const t0 = far && far.rel != null && isFinite(S.kickT) ? S.kickT + clamp(+far.rel || 0, -3, 2) : time; if (S.ks.length > 1) for (const k of S.ks) k.dive = plan([clamp(k.x + clamp(x * .6, -1.25, 1.25), -3.9, 3.9), z], t0, k.x, crowdCl()); else S.k.dive = plan([x, z], t0, 0, S.cl);   /* a crowd all goes the same way */ U.hint(''); snd.noise(.05, 900, .12, { to: 400 });
    if (!far && U.net && o.send) o.send({ k: 'dive', d: { x, z, rel: isFinite(S.kickT) ? time - S.kickT : null }, n: S.n });
  }
  /** your swipe: its direction from the ball aims, its speed is the power, how far it bows from a straight line bends the ball */
  function shotOf(P) {
    if (P.length < 2) return null; const a = P[0], e = P[P.length - 1], dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy); if (dy > -24 || len < 34) return null;
    const bS = G.at(...SPOT), gS = G.at(0, 0, 1.2), D = Math.max(80, bS[1] - gS[1]); let j = P.length - 1; while (j > 0 && e[2] - P[j - 1][2] < .13) j--; const r = P[j], rs = Math.hypot(e[0] - r[0], e[1] - r[1]) / Math.max(.016, e[2] - r[2]), av = len / Math.max(.05, e[2] - a[2]);
    const p = Math.max(av, rs * .85) / (7.5 * D); let dev = 0; for (const q of P) { const c = ((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / len; if (Math.abs(c) > Math.abs(dev)) dev = c; }
    const k = D / -dy, hit = RM.hit(bS[0] + dx * k, gS[1], [0, 1, 0], 0), c = S.cl, q = (p - c.lo) / (c.hi - c.lo);
    return { x: clamp(hit[0], -wide(), wide()), z: q < 0 ? RB : .12 + q * 2.75, v: (19 + 8 * clamp(p, 0, 1.2)) * c.ball * (q < 0 ? .75 : 1), c: clamp(dev / len * 3.2, -1, 1) * 7, w: S.wind, p };
  }
  function shoot(s) { if (!s) return; if (U.net && o.send) o.send({ k: 'shot', s, n: S.n }); take(s, U.net); }
  function swing(m) {
    if (!on() || U.open()) return; if (local(shooter()) && S.phase === 'aim') { const c = S.cl; shoot({ x: clamp(m.tilt[0] / 20 * 3.2, -c.aim, c.aim), z: .15 + m.power * 2.5, v: (19 + 8 * m.power) * c.ball, c: clamp(m.twist / 60, -1, 1) * 5, w: S.wind }); return; }
    if (local(keeper())) dive(m.side * 2.6, .3 + Math.max(0, -m.tilt[1]) / 30 * 1.8);
  }
  function resolve() {
    const r = outcome(S.b); if (r === 'g') { snd.noise(.10, 2600, .5, { type: 'highpass' }); crowdT = 2.4; flash = Math.max(flash, .7); } else if (r === 's') snd.noise(.12, 380, .5, { type: 'bandpass', to: 700 });
    S.resAt = time; if (!on()) { S.phase = 'show'; S.t = 0; S.res = r; return; } if (U.net && U.guest) { S.mine = r; S.phase = 'wait'; if (S.heard) { const h = S.heard; S.heard = null; result(h); } return; } result(r);
  }
  // ---- time
  const kjs = () => S.ks.map(k => bt => keeperAt({ x: k.x, bob: 0, dive: k.dive }, S.kickT + bt)), more = b => { if (S.tubes.length) tubeHit(b); if (S.glass) glassHit(b); };
  function tick(dt, m) {
    aimKeys(dt); if (S.tubes.length) flail(dt, m); if (S.shards.length) fall(dt); if (S.ring) { S.ring.t += dt; if (S.ring.t > 1.6) S.ring = null; }
    time += dt; flash = Math.max(0, flash - dt * 1.2); crowdT = Math.max(0, crowdT - dt);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; } if (m.onDrop) { flash = 1; snd.noise(.07, 700, 1.4, { type: 'bandpass', to: 1100, atk: .25 }); }
    S.ks.forEach((k, i) => { k.bob = .022 * Math.sin((time - lastK) / T * Math.PI * 2 + i * 1.3); });
    for (const p of trail) p[3] -= dt; trail = trail.filter(p => p[3] > 0);
    if (S.b && !S.b.held) { const w = S.b.spin, l = Math.hypot(...w); if (l > .01) S.b.q = (() => { const a = l * dt, s = Math.sin(a / 2) / l, q = qMul([w[0] * s, w[1] * s, w[2] * s, Math.cos(a / 2)], S.b.q), n = Math.hypot(...q); return q.map(x => x / n); })(); if (S.b.p[2] <= RB + .002) S.b.spin = [S.b.v[1] / RB * -1, S.b.v[0] / RB * 0, 0].map((x, i) => i ? S.b.spin[i] * .97 : x); }
    if (U.open() && on()) return; S.t += dt;
    if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { setup(); take(cpuShot(), true); } }
    else if (S.phase === 'ready' && S.t > .9) { const sh = shooter(); if (sh.cpu) take(cpuShot(), true); else { S.phase = 'aim'; S.t = 0; S.pull = 0; hint(); } }
    else if (S.phase === 'run' && time >= S.kickT) kickNow();
    if (S.phase === 'fly' && S.b) { const bt = time - S.kickT, K = kjs(); let n = 0; while (S.b.t < bt && !S.b.done && n++ < 200) { const was = [S.b.ring, S.b.touched, S.b.net > 0]; step(S.b, K, more); if (S.b.ring !== was[0]) { S.ring = { k: S.b.hitK, s: Math.sign(S.b.p[0]) || 1, t: 0 }; snd.tone(.13, 880, .7, { type: 'triangle' }); snd.tone(.07, 1390, .5, { type: 'triangle' }); } if (S.b.touched && !was[1]) snd.noise(.16, 420, .12, { type: 'lowpass', to: 160 }); if (S.b.net > 0 && !was[2]) snd.noise(.08, 3200, .35, { type: 'highpass', to: 1500 }); } if (S.b.done) resolve(); }
    else if (S.phase === 'show' && S.t > 1.9) { if (on()) next(); else { S.phase = 'free'; S.auto = 1 + R() * 1.5; } }
  }
  // ---- the view: the goal and the ball both in sight, the stands above as far as the screen goes
  const pTop = RM.pic(0, 0, GH + 1.3), pBall = RM.pic(0, -11, -.75), pPost = RM.pic(GW + 1.1, 0, 0);
  function look(m) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, t = I.t + (on2 ? 66 : 4), b = I.b + (on2 ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b, span = pTop[1] - pBall[1];
    const s = Math.max(W / (2 * CAM.tx), Hh / (2 * CAM.ty), Math.min(w / (2 * pPost[0]), h / span)) * (1 + .003 * (m.kick || 0));
    const over = span * s - h; let cy = t + s * pTop[1] - (over > 0 ? over * .2 : over / 2); cy = clamp(cy, Hh - s * CAM.ty, s * CAM.ty); const cx = clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx); RM.look(s, cx, cy, 0);
  }
  // ---- the picture
  const L1 = ND, L2 = Math.hypot(NB - ND, BZ), NX = 44, NV = 24;
  const prof = v => { const s = v * (L1 + L2); if (s <= L1) return [s, BZ, 0, 0, 1]; const u = (s - L1) / L2; return [mix(ND, NB, u), mix(BZ, 0, u), 0, NN[1], NN[2]]; };
  function give(x, y, z) {   /* how far the net is pushed out at a point: the ball in it, and the ripple after */
    const b = S.b; if (!b || !b.goal || !b.netAt) return 0; let d = 0; const p = b.p, r = Math.hypot(x - p[0], y - p[1], z - p[2]), pen = Math.max(0, ((p[1] - ND) * BZ + (p[2] - BZ) * (NB - ND)) / L2 + RB, Math.abs(p[0]) - PX + RB, p[1] < ND ? p[2] - BZ + RB : -1);
    d += pen * Math.exp(-r * r / .35); const tau = b.t - b.netT, q = Math.hypot(x - b.netAt[0], y - b.netAt[1], z - b.netAt[2]); if (tau > 0 && q < tau * 2.6 + .3) d += .05 * Math.min(1, b.net * 3) * Math.exp(-tau * 2.2) * Math.sin(10 * q - 26 * tau) * Math.exp(-q * .8); return d;
  }
  let nl = 0; const ln = (a, c, al) => { G.line(a[0], a[1], c[0], c[1], .55, .55, [.86, .88, .87], al, 'line', 0); if (++nl > 1450) { G.flush(); nl = 0; } };
  function drawNet() {
    nl = 0; const pts = []; for (let j = 0; j <= NV; j++) { const [y, z, , ny, nz] = prof(j / NV), row = []; for (let i = 0; i <= NX; i++) { const x = -PX + 2 * PX * i / NX, sag = j / NV > L1 / (L1 + L2) ? .05 * Math.sin(Math.PI * i / NX) * Math.sin(Math.PI * (j / NV - .33) / .67) : 0, d = give(x, y, z) + sag; row.push(G.at(x, y + ny * d, z + nz * d)); } pts.push(row); }
    for (let j = 0; j <= NV; j++) for (let i = 0; i < NX; i++) ln(pts[j][i], pts[j][i + 1], j / NV < .33 ? .5 : .38);
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NV; j++) ln(pts[j][i], pts[j + 1][i], j / NV < .33 ? .5 : .38);
    for (const s of [-1, 1]) {   /* the side nets: strings up and down and across */
      const top = y => y < ND ? BZ : BZ * (NB - y) / (NB - ND), end = z => ND + (BZ - z) * (NB - ND) / BZ, P = (y, z) => { const d = give(s * PX, y, z); return G.at(s * (PX + d), y, z); };
      for (let y = .17; y < NB - .05; y += .17) { const tz = top(y); let a = P(y, 0); for (let k = 1; k <= 8; k++) { const c = P(y, tz * k / 8); ln(a, c, .3); a = c; } }
      for (let z = .17; z < BZ - .03; z += .17) { const ye = end(z); let a = P(0, z); for (let k = 1; k <= 6; k++) { const c = P(ye * k / 6, z); ln(a, c, .3); a = c; } }
    }
    G.flush(); nl = 0;
  }
  /** the athletes of games/people.js: a side's shirts with its emblem, a name and a number; boots with studs; the keeper in gloves and long sleeves */
  const PP = Parlor.people ? Parlor.people(G, B) : null, NAMES = ['Vance', 'Okoro', 'Lind', 'Marsh', 'Tanaka', 'Reyes', 'Dubois', 'Kaya', 'Novak', 'Bell', 'Moreau', 'Ade'];
  function dress(side, keeper, n, w) {
    const c = kit(side, keeper, n), f = PP.face(n * 5 + side * 3 + (keeper ? 2 : 0)), t = sideT(side), nm = w && w.you ? 'You' : w && !w.cpu && w.name ? w.name : NAMES[(n * 7 + side * 5 + (keeper ? 3 : 0)) % 12], low = [['legs', 'skin'], ['knee', 'sock'], ['shoe', 'shoe'], ['sole', 'sole'], ['laces', 'lace'], ['studs', 'dark']];
    const dk = League.lum(t[3] || t[2]) < .3, em = League.emblem(t), sh = keeper ? { name: nm, num: 1, style: 'yoke', a: t[1], b: t[2], ink: dk ? '#fff' : '#14161c', edge: dk ? '#14161c' : '#fff', emblem: em || undefined } : League.shirt(t, { name: nm, num: [9, 10, 7, 11, 8, 14, 23, 17][n % 8] });
    return { kit: PP.kit(keeper ? [...f.kit, ['long', 'shirt'], ['neckband', 'trim'], ['baggy', 'bottom'], ...low, ['keeper', 'glove'], ['cuff', 'glove']] : [...f.kit, ['arms', 'skin'], ['tee', 'shirt'], ['neckband', 'trim'], ['shorts', 'bottom'], ...low, ['open', 'skin']]), c: { ...f.c, shirt: c.shirt, trim: keeper ? [.03, .03, .035] : c.shorts, bottom: c.shorts, sock: c.socks, stripe: .0, cuff: keeper ? .5 : .165, band2: keeper ? lin(t[1]) : c.shorts, sband: .82, shoe: keeper ? [.9, .9, .88] : [[.9, .9, .88], [.92, .25, .06], [.1, .75, .55], [.95, .75, .05]][n % 4], glove: [.92, .92, .9], decal: PP.shirt(sh) } };
  }
  function cast3(kps, tj, sh, ks) {
    const b = S.b, eyes = b ? b.p : [SPOT[0], SPOT[1], .3], K = keeper(), out = kps.map((j, i) => ({ ...dress(ks, true, S.faces[ks] + i, i ? null : K), rig: PP.rig(j, { look: eyes, palm: [[0, -1, 0], [0, -1, 0]], bend: S.ks[i].dive ? .0 : .7 }), n: i })); if (tj) out.push({ ...dress(sh, false, S.faces[sh] + 1, shooter()), rig: PP.rig(tj, { look: S.resAt ? [0, 0, S.res === 'g' ? 2.4 : .4] : eyes, foot: [null, tj.toe || null], flat: tj.toe ? false : undefined }), n: 7 }); return out;
  }
  const C = (c, k = 1) => c.map(v => v * k);
  function figure(j, c) {
    const D = (m, p, q, col, sh = .5) => G.draw(m, pose(p, q), { tint: col, shine: sh }), fr = (a, b) => frame(V.sub(b, a), j.L), up = frame(j.A, j.L);
    D(M.torso, j.pel, up, c.shirt, .6); D(M.shorts, j.pel, up, c.shorts, .4); D(M.neck, add(j.neck, j.A, -.04), up, c.skin, .4); D(M.head, j.head, up, c.skin, .5); D(M.hair, add(add(j.head, j.F, -.025), j.A, .02), up, c.hair, .3);
    for (let i = 0; i < 2; i++) {
      D(M.ua, j.sh[i], fr(j.sh[i], j.el[i]), c.shirt, .6); D(M.fa, j.el[i], fr(j.el[i], j.ha[i]), c.sleeve, .5); D(c.glove === c.skin ? M.hand : M.glove, j.ha[i], fr(j.el[i], j.ha[i]), c.glove, .5);
      D(M.sh, j.hip[i], fr(j.hip[i], j.kn[i]), c.shorts, .4); D(M.th, j.hip[i], fr(j.hip[i], j.kn[i]), c.skin, .45); D(M.shin, j.kn[i], fr(j.kn[i], j.an[i]), c.socks, .4);
      const f = V.norm(add(j.F, V.sub(j.an[i], j.kn[i]), .25)); D(M.boot, add(add(j.an[i], f, .05), [0, 0, -.025]), frame(f, j.L), c.boot, .8);
    }
  }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, g = .3 + .3 * k + .2 * (m.bass || 0) + .8 * flash + .25 * Math.min(1, crowdT);
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .03 * k + .1 * flash });
    const kps = S.ks.map(k => keeperAt({ ...k, up: !(S.b && S.b.held) }, time)), tj = S.tk ? takerAt(S.resAt ? { ...S.tk, mood: S.res === 'g' ? 1 : -1, mt: time - S.resAt } : S.tk, time - S.kickT) : null, b = S.b, bp = b ? b.p : SPOT;
    const sh = sideOf(), ks = U.who.length < 2 && !S.gk ? 1 : 1 - sh, C3 = PP && PP.ok ? cast3(kps, tj, sh, ks) : null; if (!C3) for (const kp of kps) G.flat(kp.pel[0], kp.pel[1] + .15, .003, .55, .3, [0, 0, 0], .32); else for (const j of tj ? [...kps, tj] : kps) for (const a of j.an) G.flat(a[0], a[1] + .02, .003, .15, .12, [0, 0, 0], .42 * clamp(1.4 - a[2] * 3, 0, 1)); tubeShade(); for (const q of S.shards) if (q.p[2] < .02) G.flat(q.p[0], q.p[1], .003, .09, .05, [0, 0, 0], .22 * q.al); if (tj && !C3) G.flat(tj.pel[0], tj.pel[1] + .1, .003, .45, .35, [0, 0, 0], .4);
    G.flat(bp[0] + .03, bp[1] + .05, .003, RB * 1.25 * (1 + bp[2] * .25), RB * 1.1 * (1 + bp[2] * .25), [0, 0, 0], .55 / (1 + bp[2] * 1.5)); aimPath(); G.flush();
    if (C3) { PP.shadow(C3, [-.42, -.55, .95], .003, .36, .03, 6); PP.shadow(C3, [.55, -.5, .95], .003, .22, .04, 5); }
    drawNet();
    G.lights = [[-.42, -.55, .72, -1, [1.5, 1.45, 1.35]], [.5, -.5, .7, -1, [1.15, 1.12, 1.08]], [0, .65, .76, -1, [.9, .92, 1]], [0, -1, .2, -1, [.25, .25, .27]]]; G.sky = [.13, .14, .19]; G.gnd = [.05, .08, .04]; G.solid();
    for (const s of [-1, 1]) G.draw(M.post, pose([s * PX, 0, 0], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(M.bar, pose([-PX, 0, BZ], qAxis(0, 1, 0, Math.PI / 2)), { al: 0, deep: true });
    if (C3) { for (const p of C3) if (p.n !== 7) PP.draw(p.kit, p.rig, p.c, { lid: PP.blink(time, p.n) }); G.solid(); } else kps.forEach((kp, i) => figure(kp, kit(ks, true, S.faces[ks] + i))); if (run() === 'wood') drawFrame(); drawTubes(); if (tj && C3) { const p = C3[C3.length - 1]; PP.draw(p.kit, p.rig, p.c, { lid: PP.blink(time, 7), smile: S.res === 'g' ? 1 : 0 }); G.solid(); } else if (tj) figure(tj, kit(sh, false, S.faces[sh] + 1));
    G.draw(ball, pose(bp, b ? b.q : [0, 0, 0, 1], RB), { shine: .8 }); if (S.glass) drawGlass(); G.flush();
    for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], c = trail[i]; if (a[2] !== c[2]) continue; G.line(a[0], a[1], c[0], c[1], 2.4 * c[3] / .45, 2.4 * c[3] / .45, [1, 1, .95], .55 * c[3] / .45, 'line', 1); }
    aimRing(); G.flush();
  }
  // ---- the odd modes. A glazed goal: eighteen panes; one that's hit falls, its neighbors crack, and cracked ones go down with it, one after another
  const KICKS = 10, CW = GW / 3, CZ = GH / 3, NAY = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const glaze = () => { S.glass = Array.from({ length: 18 }, (_, i) => ({ x: -GW + CW * (i % 6 + .5), z: CZ * ((i / 6 | 0) + .5), st: 0, k: R() * 3 | 0, go: 0, up: time })); };
  function smash(x, z, dry) {
    const st = S.glass.map(p => p.st), q = [], far = {}; S.glass.forEach((p, i) => { if (st[i] < 2 && Math.hypot(Math.max(0, Math.abs(x - p.x) - CW / 2), Math.max(0, Math.abs(z - p.z) - CZ / 2)) < RB * .8) { q.push(i); far[i] = 0; } }); const wasC = st.map(v => v === 1);
    for (let k = 0; k < q.length; k++) { const i = q[k]; st[i] = 2; for (const [a, b] of NAY) { const c = i % 6 + a, r = (i / 6 | 0) + b, j = r * 6 + c; if (c < 0 || c > 5 || r < 0 || r > 2 || st[j] === 2 || j in far) continue; if (wasC[j]) { q.push(j); far[j] = far[i] + 1; } else st[j] = 1; } }
    if (!dry) S.glass.forEach((p, i) => { if (i in far) { p.st = 2; p.go = time + far[i] * .09 + (far[i] ? .05 : 0); p.hit = far[i] ? null : [x, z]; } else if (st[i] === 1 && !p.st) p.st = 1; }); return q.length;
  }
  function glassHit(b) { if (b.glazed || b.p[1] < -RB || b.v[1] <= 0) return; b.glazed = 1; if (Math.abs(b.p[0]) > GW || b.p[2] > GH) return; S.got = smash(b.p[0], b.p[2]); if (S.got) { for (let i = 0; i < 3; i++) b.v[i] *= i === 1 ? .78 : .7; snd.noise(.2, 5200, .5, { type: 'highpass', to: 3000 }); } }
  /* a pane in pieces: cracks run out from a point to the edge, with a ring of them half way; each piece knows its own middle */
  const PIECES = [0, 1, 2].map(() => { const c = [(R() - .5) * .3, (R() - .5) * .2], E = [], w = CW / 2 - .02, h = CZ / 2 - .02; for (const [x0, z0, x1, z1] of [[-w, -h, w, -h], [w, -h, w, h], [w, h, -w, h], [-w, h, -w, -h]]) for (const u of [0, .36 + R() * .28]) E.push([mix(x0, x1, u), mix(z0, z1, u)]);
    const I = E.map(e => { const u = .3 + R() * .3; return [mix(c[0], e[0], u), mix(c[1], e[1], u)]; }), out = []; E.forEach((e, i) => { const j = (i + 1) % E.length; out.push([c, I[i], I[j]], [I[i], e, E[j], I[j]]); });
    return out.map(P => { const m = [0, 1].map(k => P.reduce((s, q) => s + q[k], 0) / P.length), a = [0, 0, 0], n = [0, -1, 0], cl = [.42, .62, .58, .06], ix = []; P.forEach((q, i) => { a.push((q[0] - m[0]) * .985, 0, (q[1] - m[1]) * .985); n.push(0, -1, 0); cl.push(.95, 1, 1, .12); ix.push(0, i + 1, (i + 1) % P.length + 1); }); return { m, tilt: qAxis(...V.norm([R() - .5, 0, R() - .5]), (R() - .5) * .16), mesh: G.mesh({ a, n, c: cl, i: ix }) }; }); });
  const PANE = G.mesh({ a: [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1].map((v, i) => v * [CW / 2 - .02, 1, CZ / 2 - .02][i % 3]), n: Array(4).fill([0, -1, 0]).flat(), c: [.30, .48, .46, .04, .34, .52, .50, .04, .62, .80, .80, .04, .50, .70, .70, .04], i: [0, 1, 2, 2, 1, 3] });
  const SHEEN = G.mesh((() => { const a = [], c = [], i = []; for (const [x, w] of [[-.34, .13], [-.12, .05]]) { const b = a.length / 3, h = CZ / 2 - .05; a.push(x - .12, -.004, -h, x + w - .12, -.004, -h, x + .22, -.004, h, x + w + .22, -.004, h); c.push(1, 1, 1, .5, 1, 1, 1, .5, 1, 1, 1, .5, 1, 1, 1, .5); i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return { a, n: a.map((_, k) => k % 3 === 1 ? -1 : 0), c, i }; })());
  const LEAD = G.mesh((() => { const c = [.80, .82, .78, .4], m = []; for (let i = 1; i < 6; i++) m.push(crate(.024, .02, GH / 2, c, [-GW + CW * i, 0, GH / 2])); for (let j = 1; j < 3; j++) m.push(crate(GW, .017, .024, c, [0, 0, CZ * j])); m.push(crate(GW, .02, .03, c, [0, 0, .03])); return Parlor.join(...m); })());
  function burst(p) {
    PIECES[p.k].forEach(s => { const P = [p.x + s.m[0], 0, p.z + s.m[1]], h = p.hit, d = h ? Math.hypot(P[0] - h[0], P[2] - h[1]) : 9, f = h ? 5 * Math.exp(-d * 2.2) : 0; S.shards.push({ mesh: s.mesh, p: P, v: [(h ? (P[0] - h[0]) / (d + .1) * f * .5 : 0) + (R() - .5) * .7, f * (.6 + R() * .7) - .3 - R() * .5, (h ? (P[2] - h[1]) / (d + .1) * f * .4 : 0) + R() * .5], q: s.tilt, w: [(R() - .5) * 12, (R() - .5) * 5, (R() - .5) * 12], t: 0, al: 1 }); });
    if (S.shards.length > 300) S.shards.splice(0, S.shards.length - 300); for (let i = 0; i < 4; i++) snd.tone(.035, 2300 + R() * 3200, .12 + R() * .2, { at: R() * .22 }); snd.noise(.07, 6000, .3, { type: 'highpass', at: .3 + R() * .1 });
  }
  function fall(dt) { for (const s of S.shards) { s.t += dt; s.al = clamp((6 - s.t) * 1.5, 0, 1); if (s.down) continue; s.v[2] -= GR * dt; for (let k = 0; k < 3; k++) s.p[k] += s.v[k] * dt; s.q = Parlor.qTurn(s.q, s.w, dt); if (s.p[2] < .012) { s.p[2] = .008 + R() * .006; s.down = true; s.q = qMul(qAxis(0, 0, 1, R() * 6.28), qAxis(1, 0, 0, -Math.PI / 2 + (R() - .5) * .3)); } } S.shards = S.shards.filter(s => s.al > 0); }
  const NOQ = [0, 0, 0, 1];
  function drawGlass() {
    G.draw(LEAD, pose([0, 0, 0], NOQ), { shine: .6 }); for (const p of S.glass) { if (p.go && time >= p.go) { p.go = 0; p.gone = true; burst(p); } if (p.gone) continue; const u = ease(clamp((time - p.up) * 2.2 - p.x * .08 - .4, 0, 1)); if (!u) continue;
      if (!p.st || p.st > 1 && !p.go) { G.draw(PANE, pose([p.x, 0, p.z], NOQ), { al: .34 * u, shine: 2.2 }); G.draw(SHEEN, pose([p.x, 0, p.z], NOQ), { al: .11 * u, shine: 0 }); } else for (const s of PIECES[p.k]) G.draw(s.mesh, pose([p.x + s.m[0], 0, p.z + s.m[1]], s.tilt), { al: .5, shine: 2.4 }); }
    for (const s of S.shards) G.draw(s.mesh, pose(s.p, s.q), s.down ? { al: .3 * s.al, shine: .5 } : { al: .62 * s.al, shine: 2.6 });
  }
  // ---- the goal frame in stripes, humming where it was hit
  const stripes = (len, n) => { const p = []; for (let i = 0; i < n; i++) p.push([PR + .014, len * i / n, i % 2 ? [.86, .86, .83, .3] : [.72, .05, .04, .3]]); p.push([PR + .014, len]); return G.mesh(lathe(p, 18)); }, SP1 = stripes(BZ + PR * .6, 9), SP2 = stripes(2 * PX, 25);
  function drawFrame() { const r = S.ring, hum = k => r && r.k === k ? .04 * Math.sin(r.t * 78) * Math.exp(-r.t * 3.2) : 0; for (const s of [-1, 1]) G.draw(SP1, pose([s * PX + (r && r.s === s ? hum('post') : 0), 0, 0], NOQ), { shine: .9 }); G.draw(SP2, pose([-PX, 0, BZ + hum('bar')], qAxis(0, 1, 0, Math.PI / 2)), { shine: .9 }); }
  // ---- the tube men: fabric over a blower, swinging on the kick, folding up on the drop (or one at a time, now and then)
  const TUBES = [-1.72, -.58, .58, 1.72], TY = -5.2, TN = 18, TH = 2.35, TR = .17, TCOL = [[.80, .05, .04], [.92, .58, .02], [.03, .30, .75], [.04, .50, .16]];
  /** his spine now: points up the middle, and which way each leans */
  function spine(q) { const P = [[q.x, q.y, .24, 0]], ds = TH / TN; for (let i = 1; i <= TN; i++) { const s = i / TN, th = q.a * Math.min(1, s * 1.7) + q.b * s * s + q.f * ease(clamp((s - .3) / .16, 0, 1)) * 2.5, l = P[i - 1]; P.push([l[0] + Math.sin(th) * ds, l[1] - .06 * Math.sin(q.s + time * 3.1 + s * 4) * ds * 3, Math.max(.2, l[2] + Math.cos(th) * ds), th]); } return P; }
  function flail(dt, m) {
    const quiet = time - lastK > 1.4, beat = m.onKick || quiet && Math.floor(time / T) !== Math.floor((time - dt) / T); S.tubes.forEach((q, i) => {
      if (beat) { const d = (i + Math.floor(time / T)) % 2 ? 1 : -1; q.av += d * (1.1 + R() * 1.3); q.bv -= d * (2.4 + R() * 3); } if (m.onDrop) q.ft = 1.1 + R() * .5; else if (R() < dt * .16) q.ft = .9 + R() * .5;
      q.av += (-q.a * 17 - q.av * 1.5) * dt; q.bv += (-q.b * 34 - q.bv * 2) * dt; q.a += q.av * dt; q.b += q.bv * dt; q.ft = Math.max(0, q.ft - dt); const up = q.ft > 0 ? (q.fs = q.fs || (R() < .5 ? -1 : 1)) : 0; if (!up && Math.abs(q.f) < .05) q.fs = 0; q.f += (up - q.f) * (1 - Math.exp(-dt * (up ? 11 : 6))); q.hit = Math.max(0, q.hit - dt * 1.6); q.P = spine(q); });
  }
  function tubeHit(b) { if (Math.abs(b.p[1] - TY) > .6 || b.v[1] < 0 && b.tube) return; for (const q of S.tubes) for (let i = 0; i < TN; i++) { const s = Math.hypot(...b.v), n = knock(b, q.P[i].slice(0, 3), q.P[i + 1].slice(0, 3), TR * .85, .25); if (n) { b.v[1] *= .45; b.side = 0; if (!b.tube) { snd.noise(.2, 240, .22, { type: 'lowpass', to: 90 }); snd.noise(.09, 900, .4, { to: 300 }); } b.tube = 1; q.av -= n[0] * s * .16; q.bv += (R() - .5) * s * .5; q.hit = 1; if (i > 6) q.ft = .5; return; } } }
  /** the computer waits for a gap: the best of a few kicks to the side it ran at */
  function gapShot(s) { const L = lvOf(shooter()), side = Math.sign(s.x), clear = c => { const t = (11 + TY) / c.v, x = c.x * (11 + TY) / 11 + .5 * c.c * t * t, tf = 11 / c.v, z = RB + (c.z - RB + .5 * GR * tf * tf) / tf * t - .5 * GR * t * t; let d = 9; for (const q of S.tubes) for (const p of q.P) d = Math.min(d, Math.hypot(p[0] - x, p[2] - z)); return d; }; let b = s, bd = clear(s); for (let i = 0; i < (L === LV.easy ? 1 : L === LV.hard ? 9 : 3); i++) { const c = { ...cpuShot(), v: s.v }; if (side && Math.sign(c.x) !== side) c.x = -c.x; const d = clear(c); if (d > bd && bd < TR + RB + .06) { b = c; bd = d; } } return b; }
  /** a mesh whose points are worked out again for every picture */
  function soft(nv, col, ix) { const gl = G.gl, v = gl.createVertexArray(), a = new Float32Array(nv * 3), n = new Float32Array(nv * 3), B = [a, n, new Float32Array(col)].map((d, j) => { const b = gl.createBuffer(); if (!j) gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, j < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, j < 2 ? 3 : 4, gl.FLOAT, false, 0, 0); return b; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { v, n: ix.length, a, nn: n, send() { gl.bindVertexArray(null); [a, n].forEach((d, j) => { gl.bindBuffer(gl.ARRAY_BUFFER, B[j]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }); } }; }
  /* one man: a body, two arms, four tassels on each hand, five on his head. Every part is a hose: [rings, sides] */
  const HOSE = [[TN + 1, 22], [10, 12], [10, 12], ...Array(13).fill([5, 6])], man = () => { const c = [], ix = []; let b = 0; HOSE.forEach(([r, s], h) => { for (let i = 0; i < r; i++) for (let k = 0; k <= s; k++) { const seam = !h && k % 11 === 0 ? .55 : 1, f = h > 2 ? 1.15 : 1; c.push(seam * f, seam * f, seam * f, .62); if (i < r - 1 && k < s) { const p = b + i * (s + 1) + k; ix.push(p, p + 1, p + s + 1, p + s + 1, p + 1, p + s + 2); } } b += r * (s + 1); }); return soft(b, c, ix); }, MEN = TUBES.map(() => null);
  function sew(M, q) {   /* put the cloth on the spines */
    let w = 0; const ring = (p, th, r, s, ph) => { const cx = Math.cos(th), sz = -Math.sin(th); for (let k = 0; k <= s; k++) { const t = k / s * 6.2832 - Math.PI / 2, c = Math.cos(t), d = Math.sin(t), R2 = r * (1 + .05 * Math.sin(ph + k * .9) + .035 * Math.sin(ph * 1.7 - k * 2.1)); M.a[w] = p[0] + cx * c * R2; M.a[w + 1] = p[1] + d * R2; M.a[w + 2] = p[2] + sz * c * R2; M.nn[w] = cx * c + .16 * Math.cos(ph + k * .9) * Math.sin(th); M.nn[w + 1] = d; M.nn[w + 2] = sz * c + .16 * Math.cos(ph); w += 3; } };
    q.P.forEach((p, i) => { const s = i / TN, fold = Math.abs(q.f) * Math.exp(-((s - .38) ** 2) / .004) * .5; ring(p, p[3], TR * (i === TN ? .02 : i === TN - 1 ? .8 : 1 + .06 * Math.sin(s * 9 - time * 15 + q.s)) * (1 - fold), 22, s * 26 - time * 19 + q.s); });
    const ends = [], hose = (p, th, len, r0, r1, n, s, bend, ph) => { let l = p.slice(0, 3), a = th; for (let i = 0; i < n; i++) { const u = i / (n - 1); ring(l, a, mix(r0, r1, u) * (i === n - 1 ? .5 : 1), s, u * 9 - time * 17 + ph); a += bend(u) / n; l = [l[0] + Math.sin(a) * len / (n - 1), l[1], Math.max(.03, l[2] + Math.cos(a) * len / (n - 1))]; } return [l, a]; };
    const sh = q.P[Math.round(TN * .6)]; for (const s of [-1, 1]) ends.push(hose([sh[0] + Math.cos(sh[3]) * TR * .8 * s, sh[1], sh[2] - Math.sin(sh[3]) * TR * .8 * s], sh[3] + s * (1.15 - .5 * q.b * s), .82, .075, .055, 10, 12, u => s * (-.9 + 1.5 * Math.sin(time * 6.1 + q.s + s - u * 3)) - q.bv * .10, q.s + s));
    ends.forEach(([l, a], j) => { for (let k = 0; k < 4; k++) hose([l[0], l[1] + (k - 1.5) * .025, l[2]], a + (k - 1.5) * .42, .2, .017, .01, 5, 6, u => Math.sin(time * 13 + k * 1.9 + j) * 1.3, k); });
    const top = q.P[TN]; for (let k = 0; k < 5; k++) hose([top[0], top[1] + (k % 2 - .5) * .05, top[2]], top[3] + (k - 2) * .5, .26, .02, .011, 5, 6, u => Math.sin(time * 11 + k * 2.3 + q.s) * 1.5, k); M.send();
  }
  /* his face, printed on the cloth: flat shapes bent around the hose */
  const print = (pts, col, lift) => { const r = TR + lift, a = [], n = [], c = [], ix = []; const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length; [[cx, cz], ...pts].forEach(([x, z]) => { const t = x / TR; a.push(Math.sin(t) * r, -Math.cos(t) * r, z); n.push(Math.sin(t), -Math.cos(t), 0); c.push(...col); }); pts.forEach((_, i) => ix.push(0, i + 1, (i + 1) % pts.length + 1)); return { a, n, c, i: ix }; };
  const oval = (x, z, a, b, k = 18) => Array.from({ length: k }, (_, i) => [x + Math.cos(i / k * 6.2832) * a, z + Math.sin(i / k * 6.2832) * b]), grin = Array.from({ length: 22 }, (_, i) => i < 11 ? [mix(-.115, .115, i / 10), .028 - .012 * Math.sin(i / 10 * Math.PI)] : [Math.cos((i - 11) / 10 * Math.PI) * .115, .028 - Math.sin((i - 11) / 10 * Math.PI) * .115]);
  const FACE = G.mesh(Parlor.join(...[-1, 1].flatMap(s => [print(oval(s * .068, .13, .048, .062), [.95, .95, .92, .6], .014), print(oval(s * .06, .118, .02, .028), [.01, .01, .012, .5], .018)]), print(grin, [.05, .006, .01, .7], .013), print(oval(0, -.045, .05, .026), [.75, .08, .10, .6], .016)));
  const FAN = G.mesh(Parlor.join(lathe([[.27, 0, [.05, .05, .06, .5]], [.27, .15, [.07, .07, .08, .5]], [.235, .19, [.07, .07, .08, .5]], [.2, .2, [.02, .02, .022, .6]], [.185, .26, [.10, .10, .11, .4]], [.17, .26]], 28), crate(.33, .045, .02, [.05, .05, .055, .6], [0, 0, .02]), crate(.045, .33, .02, [.05, .05, .055, .6], [0, 0, .02])));
  function tubeShade() { for (const q of S.tubes) { G.flat(q.x + .04, q.y + .06, .003, .46, .36, [0, 0, 0], .5); const p = q.P[TN * .6 | 0], t = q.P[TN]; if (t) { G.flat((q.x + p[0]) / 2 - .1, q.y + .55, .003, .34, .75, [0, 0, 0], .34); G.flat((p[0] + t[0]) / 2 - .1, q.y + 1.2, .003, .4, .7, [0, 0, 0], .24); } } }
  function drawTubes() { S.tubes.forEach((q, i) => { if (!q.P.length) return; const M2 = MEN[i] || (MEN[i] = man()); sew(M2, q); G.draw(FAN, pose([q.x, q.y, 0], NOQ), { shine: .7 }); G.draw(M2, pose([0, 0, 0], NOQ), { tint: TCOL[i], shine: .55, emis: TCOL[i].map(v => v * .06) }); const k = 13, a = q.P[k], b = q.P[k + 1], th = (a[3] + b[3]) / 2; G.draw(FACE, pose(a.slice(0, 3), qAxis(0, 1, 0, th)), { shine: .4 }); }); }
  // ---- the lesson: a corner, the gold, low and high, the bend, and a turn in goal
  const lesson = () => { if (U.run !== 'classic') { U.run = 'classic'; start(); } const shot = c => { c.n = c.n == null ? S.n : c.n; if (S.n < c.n) c.n = S.n; return S.n > c.n && S.phase === 'show'; }, again = c => { c.n = S.n; return false; }; return [
    { say: { pc: 'Point at a top corner of the goal, or move the ring there with the arrow keys.', touch: 'Swipe from the ball toward a corner of the goal.' }, done: c => U.touch ? shot(c) : Math.abs(ringAt()[0]) > 1.9 && ringAt()[1] > 1.4 && c.t > .5 },
    { say: { pc: 'Hold the mouse button, or Space. The dot climbs with the power: let go when it reaches the ring, in the gold.', touch: 'The faster the swipe, the higher it goes. Get one in the top half of the goal.' }, done: c => shot(c) && ('gs'.includes(S.res) && S.shot.z > (U.touch ? 1.2 : .2) || again(c)) },
    { say: { pc: 'A low shot needs less, so the gold has moved. Score one along the ground.', touch: 'Now a slower one. Score along the ground.' }, done: c => shot(c) && (S.res === 'g' && S.shot.z < 1 || again(c)) },
    { say: { pc: 'The keeper goes by your aim, not the bend. Press E twice (or roll the wheel) and score with a bend on it.', touch: 'The keeper goes by the way you swipe, not the bend. Curve your swipe and score.' }, done: c => shot(c) && (S.res === 'g' && Math.abs(S.shot.c) > 2 || again(c)) },
    { say: { pc: 'Now you’re in goal. Watch which way he turns at the end of his run. Hold ← or → and press Space to dive. Stop one.', touch: 'Now you’re in goal. Watch which way he turns at the end of his run, then tap where you want to dive. Stop one.' }, done: c => { if (!c.in) { c.in = 1; swap(true); } return shot(c) && (S.res !== 'g' || again(c)); } }]; };
  // ---- your hands: a swipe from the ball shoots, a tap in the goal dives
  const cv = U.cv, now = () => performance.now() / 1000;
  const canShoot = () => on() && !U.open() && local(shooter()) && S.phase === 'aim', canDive = () => on() && !U.open() && !!local(keeper()) && !S.k.dive && ['aim', 'run', 'fly'].includes(S.phase) && !(S.b && S.b.t > .7);
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), sh = canShoot(), kp = canDive(); if (!sh && !kp) return;
    const bS = G.at(...SPOT), gS = G.at(0, 0, 0), split = gS[1] + (bS[1] - gS[1]) * .5; S.eye = null;
    if (sh && (!kp || y > split)) { swipe = { id: e.pointerId, pts: [[x, y, now()]] }; trail.push([x, y, e.pointerId, .45]); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } }
    else if (kp) { const h = RM.hit(x, y, [0, 1, 0], KY); dive(h[0], h[2]); }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && canDive()) { const h = RM.hit(...U.spot(e), [0, 1, 0], KY); S.eye = [clamp(h[0], -3.9, 3.9), clamp(h[2], .1, 2.5)]; } if (!swipe || e.pointerId !== swipe.id) return; const [x, y] = U.spot(e); swipe.pts.push([x, y, now()]); trail.push([x, y, e.pointerId, .45]); if (swipe.pts.length > 90) swipe.pts.splice(1, 1); });
  const letGo = e => { if (!swipe || e.pointerId !== swipe.id) return; const [x, y] = U.spot(e), P = swipe.pts; P.push([x, y, now()]); swipe = null; if (e.type !== 'pointerup' || !canShoot()) return; const s = shotOf(P); if (s) shoot(s); else U.say('Swipe up toward the goal', 900); };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function key(e) {
    const k = keyOf(e), sh = canShoot(), kp = canDive(); if (!sh && !kp) return false; if (sh && 'qe,.'.includes(k)) { bend(k === 'q' || k === ',' ? -1 : 1); return true; }
    if (HAND[k] && HAND[k].length > 1) return true; if (kp && !here() && (k === ' ' || k === 'Enter')) { if (!e.repeat) leap(null); return true; }
    return false;
  }
  // ---- the mouse, the trackpad and the keyboard: aim, hold, let go. The ring is where the ball crosses the line, bend and all; the gold is the
  // power that carries it to that height. Two here: the ring goes away while you hold, so the keeper can't read it.
  const wide = () => run() === 'wood' ? 4.1 : S.cl.aim, topZ = () => run() === 'wood' ? BZ : GH - .14, shiftAt = z => { const v = pace(POW(barFor(z, S.cl)), S.cl); return .5 * S.bend * 3.5 * (11 / v) ** 2; };
  const want = (x, z) => { z = clamp(z, .15, topZ()); S.aim = [clamp(x - shiftAt(z), -wide(), wide()), z]; }, ringAt = () => [S.aim[0] + shiftAt(S.aim[1]), S.aim[1]];
  function bend(d) { const r = ringAt(), was = S.bend; S.bend = clamp(S.bend + d, -2, 2); if (S.bend !== was) snd.tone(.04, 520 + 90 * S.bend, .07, { type: 'triangle' }); want(...r); }
  const push = (x, z) => { const r = ringAt(); want(r[0] + x * 5.2, r[1] + z * 3.2); };
  /** W A S D aim too, while it's your kick */
  function aimKeys(dt) { let x = 0, z = 0; if (canShoot()) for (const k of 'wasd') if (held.has(k)) { x += HAND[k][1]; z += HAND[k][2]; } if (!x && !z) { fastK = 0; return; } fastK = Math.min(1, fastK + dt * 2.2); const v = dt * (.3 + .7 * fastK); push(x * v, z * v); }
  const shotFrom = p => { const c = S.cl, w = POW(p), g = zone(), off = g ? Math.max(0, Math.abs(p - (g[0] + g[1]) / 2) / ((g[1] - g[0]) / 2) - 1) : 0; return { x: S.aim[0] + gauss() * (run() === 'wood' ? [.16, .22, .26, .3][CHL.indexOf(c)] : .09 + .2 * Math.min(2, off)), z: rise(w, c), v: pace(w, c), c: S.bend * 3.5, w: S.wind, p: w, h: 1 }; };
  function zone() { const c = S.cl, z = S.aim[1], bar = run() === 'wood' && z > GH - .15, h = bar ? RB + PR - .03 : .3, t = bar ? 9 : GH - .16; return [clamp(barFor(z - h, c), .06, .97), clamp(barFor(Math.min(t, z + h), c), .1, 1)]; }
  U.hold({ can: canShoot, rate: 1.15, zone, point: (X, Y) => { const h = RM.hit(X, Y, [0, 1, 0], 0); want(h[0], h[2]); }, nudge: push, lift: p => { S.pull = p; }, go: p => { S.pull = 0; shoot(shotFrom(p)); } });
  cv.addEventListener('wheel', e => { if (!canShoot()) return; e.preventDefault(); if (performance.now() - (bend.at || 0) < 130) return; bend.at = performance.now(); bend(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1); }, { passive: false });
  const hidden = () => U.touch || !canShoot() || here() && U.holding();
  /** where it's headed: dashes on the grass, bowed as much as the ball will bend */
  function aimPath() { if (hidden() || !U.hm) return; const s = { v: pace(POW(barFor(S.aim[1], S.cl)), S.cl) }, tf = 11 / s.v, at2 = u => [S.aim[0] * u + .5 * S.bend * 3.5 * (u * tf) ** 2, -11 + 11 * u]; for (let i = 1; i < 15; i++) { const u = i / 15, a = at2(u - .017), b = at2(u + .017); G.flat((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .004, .032, .2, [1, 1, .94], .5 * (1 - u * .55), 'disc', 0, Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2); } }
  function aimRing() {
    const mark = (x, y, z, r, al, c) => { const p = G.at(x, y, z); G.spot(p[0], p[1], r + 1.5, r + 1.5, [0, 0, 0], .4 * al, 'ring', 0); G.spot(p[0], p[1], r, r, c, al, 'ring', 0); return p; };
    if (!hidden()) { const r = ringAt(), hot = U.holding(); mark(r[0], 0, r[1], 15, 1, [1, 1, .92]); if (hot) { const z = rise(POW(S.pull), S.cl), p = G.at(r[0], 0, Math.min(z, 3.6)); G.spot(p[0], p[1], 5.5, 5.5, [0, 0, 0], .45, 'disc', 0); G.spot(p[0], p[1], 4, 4, Math.abs(z - r[1]) < .3 ? [1, .74, .2] : [1, 1, .95], 1, 'disc', 0); } }   /* the dot climbs with the power: how high it would go if you let go now */
    if (canDive() && !here() && !U.touch) { const l = lean(null) || S.eye; if (l) mark(l[0], KY, l[1], 15, .95, [1, .86, .45]); }
  }
  const num = (v, a, b) => clamp(+v || 0, a, b);
  const api = U.api({ T: { get S() { return S; }, take, shotOf, shotFrom, zone, want, bend, swap, dive, cpuShot, keeperAt, takerAt, glaze, kjs, more, launch, step, outcome, G, get time() { return time; } }, state,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
      else if (m.k === 'shot' && m.s && shooter().far && S.phase === 'aim') { const s = m.s; take({ x: num(s.x, -6, 6), z: num(s.z, .11, 4), v: num(s.v, 8, 34), c: num(s.c, -8, 8), w: num(s.w, -6, 6) }, true); }
      else if (m.k === 'dive' && m.d && keeper().far) dive(num(m.d.x, -4, 4), num(m.d.z, 0, 2.6), { rel: m.d.rel == null ? null : num(m.d.rel, -3, 2) });
      else if (m.k === 'res' && U.guest && 'gspow'.includes(m.r)) { if (S.phase === 'wait') result(m.r); else S.heard = m.r; }
    } });
  api.destroy = () => { offKeys(); U.gone(); }; return api;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Penalty;
