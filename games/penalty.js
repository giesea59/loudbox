'use strict';
/* The penalty shootout, for the Games tab. games/penalty-base.jpg is the rendered stadium at night, seen from behind and above the
   spot, -glow.jpg its lamps and boards alone, -mask.jpg where the home colors go. The ball, the net, the keeper and the taker are live.
   Shooting: swipe from the ball toward the goal. The direction aims, the speed of the swipe is the power (a faster swipe goes higher,
   too fast sails over the bar), and a curve in the swipe bends the ball. Keeping: the taker runs up, and you tap where you want to dive.
   Five kicks each and then sudden death, against the computer, two people on this phone, or a friend at the party; or alone, scoring
   as many in a row as you can. Needs games/parlor.js. x right, y toward the goal, z up; meters, as in loudbox-2/games3d/penalty.py. */
const Penalty = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, globe, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -16.5, 3.3], at: [0, 0, 1.25], up: [0, 0, 1], tx: .8, ty: .7 };
const GW = 3.66, GH = 2.44, PR = .06, PX = GW + PR, BZ = GH + PR, ND = 1.2, NB = 2.0, RB = .11, GR = 9.81, KY = -.32, SPOT = [0, -11, RB], H = 1 / 240;
const SEGS = [[[-PX, 0, 0], [-PX, 0, BZ], 'post'], [[PX, 0, 0], [PX, 0, BZ], 'post'], [[-PX, 0, BZ], [PX, 0, BZ], 'bar']];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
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
  ['Istanbul, yellow and red', '#F2B705', '#A81E2C', '#20A090'], ['Seattle, rave green', '#5D9732', '#1C2C4C', '#E8E8E8'], ['Los Angeles, black and gold', '#151515', '#C39E6D', '#E03C8A'], ['Toronto, red', '#B81137', '#455560', '#F2E64A']];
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
  return body(pel, A, lat, h, hands, feet, h);
}

/* ---- one small step of the ball: the curve and the wind, the frame, the keeper (kj(t): his joints), the net, the grass */
const NN = V.norm([0, BZ, NB - ND]);   /* the back of the net, its outward side in y and z */
function step(b, kj) {
  if (b.done) return; b.t += H; const v = b.v, p = b.p;
  if (b.held) { const j = kj(b.t), m = at(j.ha[0], j.ha[1], .5); b.p = add(m, j.F, .06); b.v = [0, 0, 0]; return; }
  if (p[1] < 0) v[0] += b.side * H; v[2] -= GR * H; for (let i = 0; i < 3; i++) p[i] += v[i] * H;
  for (const [a, c, k] of SEGS) if (knock(b, a, c, PR, .55)) { if (!b.goal) b.post = true; b.hitAt = b.t; b.hitK = k; }
  if (kj && !b.goal && p[1] > KY - 1.2 && p[1] < KY + .9) {
    const j = kj(b.t); for (const [a, c, r, glove] of caps(j)) {
      const ab = V.sub(c, a), L2 = V.dot(ab, ab), u = L2 ? clamp(V.dot(V.sub(p, a), ab) / L2, 0, 1) : 0, q = add(a, ab, u), d = V.sub(p, q), l = Math.hypot(...d); if (l >= r + RB || l < 1e-6) continue;
      const n = d.map(x => x / l), vn = V.dot(v, n); b.p = add(q, n, r + RB); if (vn >= 0) continue; const s = Math.hypot(...v);
      if (!b.touched) { b.touched = true; b.saveAt = b.t; b.hitAt = b.t; b.hitK = glove ? 'glove' : 'body'; }
      if (glove && s < 15.5 && Math.abs(j.ha[0][0] - j.pel[0]) < 1.4 && j.A[2] > .45) { b.held = true; b.v = [0, 0, 0]; return; }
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

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = i => U.who[i].you ? 'You won the shootout' : `${U.who[i].name} won the shootout`;
  const U = table(o, { id: 'penalty', name: 'Penalty shootout', challenge: 'Easy has a slower keeper and a wide window of power; Hard sharpens the keeper and adds a crosswind, so the corners need a curve; Pro keepers read your swipe, the power window is narrow, and takers fake their runs.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looksTitle: 'Home colors', looks: TEAMS, menu: d => awayMenu(d), press: (k, b) => press(k, b),
    motion: 'To shoot, swing the phone up and forward: harder goes higher. Lean it left or right first to aim. To save, swing it toward the side you dive to.', swing: s => swing(s), cpu: 'A shootout against the computer, five kicks each:', solo: 'Beat the keeper: how many in a row?', two: 'Two players on this phone: one shoots, one saves', friend: true,
    colors: { pt1: '#F4F6F2', pt2: '#B4C0B4', pbg: '8,16,12', pac: '#7FD45A', pon: '#0A1A06' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) return `<p>${S.streak} in a row${S.streak >= S.best && S.streak ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; const w = S.win; return `<p>${w < 0 ? 'A draw' : won(w)}, ${S.goals[w < 0 ? 0 : w]} to ${S.goals[w < 0 ? 1 : 1 - w]}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.penalty .pl small{font-variant-numeric:tabular-nums;letter-spacing:.06em}.penalty .kw[hidden]{display:none}.penalty .kw{position:absolute;right:12px;top:calc(var(--it,0px) + 76px);display:flex;align-items:center;gap:7px;padding:5px 11px 5px 8px;border-radius:16px;background:rgba(8,16,12,.62);font-weight:600;font-size:14px;pointer-events:none;font-variant-numeric:tabular-nums}.penalty .kw b{display:inline-block;width:18px;text-align:center;color:#7FD45A;font-size:17px;line-height:1}@media (min-aspect-ratio:1/1){.penalty .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(300px,32%);text-align:left}}';
  U.root.append(st); const kw = document.createElement('div'); kw.className = 'kw'; kw.hidden = true; kw.innerHTML = '<b>→</b><span></span>'; U.root.append(kw);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'penalty-base.jpg'), glow = G.texture(B + 'penalty-glow.jpg'), mask = G.texture(B + 'penalty-mask.jpg');
  // ---- the away side's colors: a list like the home side's
  let away = +(keep.get('penalty-away') || 1); if (!TEAMS[away]) away = 1;
  function awayMenu(d) { const el = document.createElement('div'); el.className = 'lk'; el.innerHTML = `<p>Away colors</p><div class="sw">${TEAMS.map((x, i) => `<button type="button" data-do="away:${i}"${i === away ? ' class="on"' : ''} style="--a:${x[1]};--b:${x[2]}"><i></i>${x[0]}</button>`).join('')}</div>`; d.insertBefore(el, d.querySelector('[data-do=sound]')); }
  function press(k, b) { if (!k.startsWith('away:')) return; away = clamp(+k.slice(5) | 0, 0, TEAMS.length - 1); keep.set('penalty-away', away); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.02, .02, .02], [.30, .20, .10]];
  /** the kit a side wears: 0 home (the colors picked for the stadium), 1 away */
  function kit(side, keeper, n) {
    const L = U.looks(), t = TEAMS[away], hm = L ? [L[0], L[1], L[2].map(v => v * .85)] : [lin(TEAMS[0][1]), lin(TEAMS[0][2]), lin(TEAMS[0][3])], c = side ? [lin(t[1]), lin(t[2]), lin(t[3])] : hm;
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
  let time = 0, T = .55, lastK = -9, flash = 0, trail = [], swipe = null, cur = null, crowdT = 0;
  const on = () => U && U.on(), best = k => +keep.get('penalty-best-' + k) || 0;
  const fresh = () => ({ turn: 0, n: 0, hist: [[], []], goals: [0, 0], phase: 'free', t: 0, b: null, k: { x: 0, bob: 0, dive: null }, tk: null, kickT: Infinity, shot: null, wind: 0, res: '', win: -1, streak: 0, auto: 1.5, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), faces: [R() * 4 | 0, R() * 4 | 0] });
  S = fresh();
  /* who shoots and who keeps: in a shootout they take turns; alone you always shoot; nobody playing, the computer does both */
  const shooter = () => U.who.length < 2 ? (U.who[0] || { cpu: 'normal' }) : U.who[S.turn], keeper = () => U.who.length < 2 ? { cpu: U.who.length ? 'normal' : 'normal', name: 'Keeper' } : U.who[1 - S.turn];
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? 0 : S.turn;   /* the side that shoots: 0 home, 1 away */
  const dots = i => { const h = S.hist[i], n = Math.max(5, h.length + (h.length >= 5 ? 0 : 0)); let s = ''; for (let k = 0; k < n; k++) s += k < h.length ? (h[k] === 'g' ? '●' : '○') : '·'; return s; };
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '';
    if (U.who.length < 2) U.bar([{ name: U.who[0].name, big: S.streak, small: (S.best ? `In a row · best ${S.best}` : 'In a row') + tag, on: true }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.goals[i], small: dots(i) + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    kw.hidden = !S.wind; if (S.wind) { kw.querySelector('b').textContent = S.wind > 0 ? '→' : '←'; kw.querySelector('span').textContent = `Wind ${Math.round(Math.abs(S.wind) * 4)} mph`; }
    hint();
  }
  function hint() {
    if (!on()) return; const sh = shooter(), kp = keeper(), me = local(sh) && S.phase === 'aim', mk = local(kp) && !S.k.dive && ['aim', 'run', 'fly'].includes(S.phase) && S.n < 2;
    if (S.phase !== 'aim' && S.phase !== 'run') return U.hint('');
    const a = U.touch ? 'Swipe from the ball toward the goal: a faster swipe goes higher, too fast sails over. Curve the swipe to bend it.' : 'Drag from the ball toward the goal and let go: faster goes higher. Arrow keys aim, space shoots.';
    const b2 = U.touch ? 'Tap where you want to dive. The taker\'s run gives the side away, mostly.' : 'Click where you want to dive, or aim with the arrow keys and press space.';
    U.hint(me && mk ? `${sh.name}: ${a} ${kp.name}: ${b2}` : me && S.n < 2 + (U.who.length < 2 ? 1 : 0) ? a : mk ? b2 : sh.far && S.phase === 'aim' ? `${sh.name} is lining up the kick.` : '');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, n: S.n, hist: S.hist.map(h => h.slice()), goals: S.goals.slice(), wind: S.wind, phase: S.phase === 'over' ? 'over' : 'ready', win: S.win });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.n = clamp(m.n | 0, 0, 999); S.hist = [0, 1].map(i => ((m.hist || [])[i] || []).slice(0, 60).map(r => 'gspow'.includes(r) ? r : 's')); S.goals = S.hist.map(h => h.filter(r => r === 'g').length);
    S.wind = clamp(+m.wind || 0, -6, 6); S.win = m.win | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); setup(); bar();
  }
  function start() { S = fresh(); trail = []; swipe = null; S.phase = 'ready'; S.t = 0; setup(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${shooter().you && U.net ? 'You' : shooter().name} to shoot` : 'Beat the keeper', 1100); }
  function stop() { S = fresh(); swipe = null; trail = []; kw.hidden = true; }
  /** a new kick: the ball on the spot, the keeper on his line, the wind */
  function setup() { S.phase = 'ready'; S.t = 0; S.b = null; S.k = { x: 0, bob: 0, dive: null }; S.tk = null; S.kickT = Infinity; S.shot = null; S.res = ''; S.heard = null; S.mine = null; trail = []; swipe = null; if (!U.net || !U.guest) S.wind = S.cl.wind ? +((R() * 2 - 1) * S.cl.wind).toFixed(2) : 0; }
  function decided() {
    const [a, b] = S.hist, ga = S.goals[0], gb = S.goals[1]; if (a.length <= 5 && b.length <= 5) { if (ga + 5 - a.length < gb) return 1; if (gb + 5 - b.length < ga) return 0; if (a.length === 5 && b.length === 5 && ga !== gb) return ga > gb ? 0 : 1; return -1; }
    return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : -1;
  }
  function result(r) {   /* the kick is over, everyone agrees what happened */
    S.res = r; S.phase = 'show'; S.t = 0; if (!on()) return; if (U.who.length < 2) { if (r === 'g') S.streak++; } else { S.hist[S.turn].push(r); if (r === 'g') S.goals[S.turn]++; } S.n++; bar();
    U.say(WORDS[r], 1500, true); if (U.net && !U.guest && o.send) o.send({ k: 'res', r, n: S.n - 1 });
  }
  function next() {
    if (U.net && U.guest) return; if (U.who.length < 2) { if (S.res !== 'g') return over(); setup(); bar(); return; }
    const w = decided(); if (w >= 0) { S.win = w; return over(); } S.turn = 1 - S.turn; setup(); bar(); U.say(`${shooter().you && U.net ? 'You' : shooter().name} to shoot`, 1000); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over(heard) {
    S.phase = 'over'; if (U.who.length < 2 && S.streak > S.best) { S.best = S.streak; keep.set('penalty-best-' + S.ck, S.best); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.win < 0 ? 'A draw' : won(S.win), 2600, true); else U.say(S.streak ? `${S.streak} in a row` : 'None in a row this time', 2000, true);
    setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  // ---- a kick: the shot is chosen (your swipe, the computer, a friend's message), then taken: at once, or after a run-up
  const lvOf = w => LV[w && w.cpu] || LV.normal;
  function cpuShot() {
    const L = lvOf(shooter()), c = S.cl, side = R() < .12 ? 0 : R() < .5 ? -1 : 1; let x = side * (1.3 + R() * 1.9), z = R() < .5 ? .25 + R() * .45 : .9 + R() * 1.15;
    x += gauss() * L.acc; z += gauss() * L.acc * .7; if (R() < L.miss) { if (R() < .5) z = GH + .3 + R() * .8; else x = Math.sign(x || 1) * (GW + .2 + R() * .8); }
    return { x: clamp(x, -5, 5), z: clamp(z, .11, 3.6), v: L.spd * c.ball * (.93 + R() * .12), c: R() < .2 ? (R() * 2 - 1) * 4 : 0, w: S.wind };
  }
  const crossX = s => s.x + .5 * (s.c + s.w) * (11 / s.v) ** 2;
  function take(s, run) {
    S.shot = s; S.t = 0; snd.wake();
    if (run) { const st = clamp(T / 2 >= .26 ? T / 2 : T, .27, .36), RUN = st * 6, soon = time + RUN + .15; S.kickT = lastK > time - 2.5 ? lastK + T * Math.ceil((soon - lastK) / T) : soon; const side = Math.abs(crossX(s)) < .6 ? 0 : Math.sign(crossX(s)); S.tk = { run: RUN, step: st, yaw: -.34 * side * (R() < S.cl.tell ? 1 : -1), t0: S.kickT }; S.phase = 'run'; }
    else { S.kickT = time; S.tk = null; kickNow(); }
    if (!local(keeper()) && !keeper().far) aiKeep(); hint();
  }
  function kickNow() { S.b = launch(S.shot); S.phase = 'fly'; S.t = 0; snd.noise(.22, 280, .09, { type: 'lowpass', to: 110 }); snd.tone(.16, 95, .1, { to: 50 }); if (U.touch && navigator.vibrate && local(shooter()) && on()) navigator.vibrate(14); }
  /** the computer in goal: it reads the swipe now and then, guesses before the kick sometimes, otherwise reacts to the ball */
  function aiKeep() {
    const L = lvOf(keeper()), c = S.cl, s = S.shot, k0 = S.kickT; let T2, t0;
    if (R() < c.read) { T2 = [crossX(s) + gauss() * .25, s.z + gauss() * .25]; t0 = k0 - .06; }
    else if (R() < L.guess) { const side = R() < .5 ? -1 : 1; T2 = [side * (1.2 + R() * 2), .3 + R() * 1.6]; t0 = k0 - .1 + R() * .14; }
    else { T2 = [s.x + gauss() * L.err * s.v / 22, s.z + gauss() * .3]; t0 = k0 + L.rd * (c === CHL[3] ? .85 : 1); }
    S.k.dive = plan([clamp(T2[0], -3.7, 3.7), clamp(T2[1], .15, 2.4)], t0, 0, c);
  }
  /** you in goal: dive toward a point in the goal */
  function dive(x, z, far) {
    if (S.k.dive || !['aim', 'run', 'fly'].includes(S.phase) || (S.b && S.b.t > .7)) return; x = clamp(x, -3.9, 3.9); z = clamp(z, .1, 2.5);
    const t0 = far && far.rel != null && isFinite(S.kickT) ? S.kickT + clamp(+far.rel || 0, -3, 2) : time; S.k.dive = plan([x, z], t0, 0, S.cl); U.hint(''); snd.noise(.05, 900, .12, { to: 400 });
    if (!far && U.net && o.send) o.send({ k: 'dive', d: { x, z, rel: isFinite(S.kickT) ? time - S.kickT : null }, n: S.n });
  }
  /** your swipe: its direction from the ball aims, its speed is the power, how far it bows from a straight line bends the ball */
  function shotOf(P) {
    if (P.length < 2) return null; const a = P[0], e = P[P.length - 1], dx = e[0] - a[0], dy = e[1] - a[1], len = Math.hypot(dx, dy); if (dy > -24 || len < 34) return null;
    const bS = G.at(...SPOT), gS = G.at(0, 0, 1.2), D = Math.max(80, bS[1] - gS[1]); let j = P.length - 1; while (j > 0 && e[2] - P[j - 1][2] < .13) j--; const r = P[j], rs = Math.hypot(e[0] - r[0], e[1] - r[1]) / Math.max(.016, e[2] - r[2]), av = len / Math.max(.05, e[2] - a[2]);
    const p = Math.max(av, rs * .85) / (7.5 * D); let dev = 0; for (const q of P) { const c = ((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / len; if (Math.abs(c) > Math.abs(dev)) dev = c; }
    const k = D / -dy, hit = RM.hit(bS[0] + dx * k, gS[1], [0, 1, 0], 0), c = S.cl, q = (p - c.lo) / (c.hi - c.lo);
    return { x: clamp(hit[0], -c.aim, c.aim), z: q < 0 ? RB : .12 + q * 2.75, v: (19 + 8 * clamp(p, 0, 1.2)) * c.ball * (q < 0 ? .75 : 1), c: clamp(dev / len * 3.2, -1, 1) * 7, w: S.wind, p };
  }
  function shoot(s) { if (!s) return; if (U.net && o.send) o.send({ k: 'shot', s, n: S.n }); take(s, U.net); }
  function swing(m) {
    if (!on() || U.open()) return; if (local(shooter()) && S.phase === 'aim') { const c = S.cl; shoot({ x: clamp(m.tilt[0] / 20 * 3.2, -c.aim, c.aim), z: .15 + m.power * 2.5, v: (19 + 8 * m.power) * c.ball, c: clamp(m.twist / 60, -1, 1) * 5, w: S.wind }); return; }
    if (local(keeper())) dive(m.side * 2.6, .3 + Math.max(0, -m.tilt[1]) / 30 * 1.8);
  }
  function resolve() {
    const r = outcome(S.b); if (r === 'g') { snd.noise(.10, 2600, .5, { type: 'highpass' }); crowdT = 2.4; flash = Math.max(flash, .7); } else if (r === 's') snd.noise(.12, 380, .5, { type: 'bandpass', to: 700 });
    if (!on()) { S.phase = 'show'; S.t = 0; S.res = r; return; } if (U.net && U.guest) { S.mine = r; S.phase = 'wait'; if (S.heard) { const h = S.heard; S.heard = null; result(h); } return; } result(r);
  }
  // ---- time
  const kSim = () => ({ x: 0, bob: 0, dive: S.k.dive }), kj = bt => keeperAt(kSim(), S.kickT + bt);
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); crowdT = Math.max(0, crowdT - dt);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; } if (m.onDrop) { flash = 1; snd.noise(.07, 700, 1.4, { type: 'bandpass', to: 1100, atk: .25 }); }
    S.k.bob = .022 * Math.sin((time - lastK) / T * Math.PI * 2);
    for (const p of trail) p[3] -= dt; trail = trail.filter(p => p[3] > 0);
    if (S.b && !S.b.held) { const w = S.b.spin, l = Math.hypot(...w); if (l > .01) S.b.q = (() => { const a = l * dt, s = Math.sin(a / 2) / l, q = qMul([w[0] * s, w[1] * s, w[2] * s, Math.cos(a / 2)], S.b.q), n = Math.hypot(...q); return q.map(x => x / n); })(); if (S.b.p[2] <= RB + .002) S.b.spin = [S.b.v[1] / RB * -1, S.b.v[0] / RB * 0, 0].map((x, i) => i ? S.b.spin[i] * .97 : x); }
    if (U.open() && on()) return; S.t += dt;
    if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { setup(); take(cpuShot(), true); } }
    else if (S.phase === 'ready' && S.t > .9) { const sh = shooter(); if (sh.cpu) take(cpuShot(), true); else { S.phase = 'aim'; S.t = 0; hint(); } }
    else if (S.phase === 'run' && time >= S.kickT) kickNow();
    if (S.phase === 'fly' && S.b) { const bt = time - S.kickT; let n = 0; while (S.b.t < bt && !S.b.done && n++ < 200) { const was = [S.b.post, S.b.touched, S.b.net > 0]; step(S.b, kj); if (S.b.post && !was[0]) { snd.tone(.13, 880, .7, { type: 'triangle' }); snd.tone(.07, 1390, .5, { type: 'triangle' }); } if (S.b.touched && !was[1]) snd.noise(.16, 420, .12, { type: 'lowpass', to: 160 }); if (S.b.net > 0 && !was[2]) snd.noise(.08, 3200, .35, { type: 'highpass', to: 1500 }); } if (S.b.done) resolve(); }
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
    const kp = keeperAt(S.k, Math.min(time, S.b && S.b.done ? time : time)), tj = S.tk ? takerAt(S.tk, time - S.kickT) : null, b = S.b, bp = b ? b.p : SPOT;
    G.flat(kp.pel[0], kp.pel[1] + .15, .003, .55, .3, [0, 0, 0], .32); if (tj) G.flat(tj.pel[0], tj.pel[1] + .1, .003, .45, .35, [0, 0, 0], .4);
    G.flat(bp[0] + .03, bp[1] + .05, .003, RB * 1.25 * (1 + bp[2] * .25), RB * 1.1 * (1 + bp[2] * .25), [0, 0, 0], .55 / (1 + bp[2] * 1.5)); G.flush();
    drawNet();
    G.lights = [[-.42, -.55, .72, -1, [1.5, 1.45, 1.35]], [.5, -.5, .7, -1, [1.15, 1.12, 1.08]], [0, .65, .76, -1, [.9, .92, 1]], [0, -1, .2, -1, [.25, .25, .27]]]; G.sky = [.13, .14, .19]; G.gnd = [.05, .08, .04]; G.solid();
    for (const s of [-1, 1]) G.draw(M.post, pose([s * PX, 0, 0], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(M.bar, pose([-PX, 0, BZ], qAxis(0, 1, 0, Math.PI / 2)), { al: 0, deep: true });
    const sh = sideOf(), ks = U.who.length < 2 ? 1 : 1 - sh; figure(kp, kit(ks, true, S.faces[ks])); if (tj) figure(tj, kit(sh, false, S.faces[sh] + 1));
    G.draw(ball, pose(bp, b ? b.q : [0, 0, 0, 1], RB), { shine: .8 });
    for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], c = trail[i]; if (a[2] !== c[2]) continue; G.line(a[0], a[1], c[0], c[1], 2.4 * c[3] / .45, 2.4 * c[3] / .45, [1, 1, .95], .55 * c[3] / .45, 'line', 1); }
    if (cur && (S.phase === 'aim' || S.phase === 'run')) { const p = G.at(cur.x, local(shooter()) && S.phase === 'aim' ? 0 : KY, cur.z); G.spot(p[0], p[1], 14, 14, [1, 1, .9], .9, 'ring', 1); }
    G.flush();
  }
  // ---- your hands: a swipe from the ball shoots, a tap in the goal dives
  const cv = U.cv, now = () => performance.now() / 1000;
  const canShoot = () => on() && !U.open() && local(shooter()) && S.phase === 'aim', canDive = () => on() && !U.open() && local(keeper()) && !S.k.dive && ['aim', 'run', 'fly'].includes(S.phase) && !(S.b && S.b.t > .7);
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), sh = canShoot(), kp = canDive(); if (!sh && !kp) return;
    const bS = G.at(...SPOT), gS = G.at(0, 0, 0), split = gS[1] + (bS[1] - gS[1]) * .5; cur = null;
    if (sh && (!kp || y > split)) { swipe = { id: e.pointerId, pts: [[x, y, now()]] }; trail.push([x, y, e.pointerId, .45]); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } }
    else if (kp) { const h = RM.hit(x, y, [0, 1, 0], KY); dive(h[0], h[2]); }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { if (!swipe || e.pointerId !== swipe.id) return; const [x, y] = U.spot(e); swipe.pts.push([x, y, now()]); trail.push([x, y, e.pointerId, .45]); if (swipe.pts.length > 90) swipe.pts.splice(1, 1); });
  const letGo = e => { if (!swipe || e.pointerId !== swipe.id) return; const [x, y] = U.spot(e), P = swipe.pts; P.push([x, y, now()]); swipe = null; if (e.type !== 'pointerup' || !canShoot()) return; const s = shotOf(P); if (s) shoot(s); else U.say('Swipe up toward the goal', 900); };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function key(e) {
    const sh = canShoot(), kp = canDive(); if (!sh && !kp) return false; if (!cur) cur = { x: 0, z: 1 };
    const d = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, .2], ArrowDown: [0, -.2], a: [-.25, 0], d: [.25, 0], w: [0, .2], s: [0, -.2] }[e.key];
    if (d) { cur.x = clamp(cur.x + d[0], -GW - .4, GW + .4); cur.z = clamp(cur.z + d[1], .12, GH + .4); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (e.repeat) return true; if (sh) shoot({ x: clamp(cur.x, -S.cl.aim, S.cl.aim), z: cur.z, v: 23 * S.cl.ball, c: 0, w: S.wind }); else dive(cur.x, cur.z); cur = null; return true; }
    return false;
  }
  const num = (v, a, b) => clamp(+v || 0, a, b);
  return U.api({ T: { get S() { return S; }, take, shotOf, dive, cpuShot, keeperAt, takerAt, get time() { return time; } }, state,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
      else if (m.k === 'shot' && m.s && shooter().far && S.phase === 'aim') { const s = m.s; take({ x: num(s.x, -6, 6), z: num(s.z, .11, 4), v: num(s.v, 8, 34), c: num(s.c, -8, 8), w: num(s.w, -6, 6) }, true); }
      else if (m.k === 'dive' && m.d && keeper().far) dive(num(m.d.x, -4, 4), num(m.d.z, 0, 2.6), { rel: m.d.rel == null ? null : num(m.d.rel, -3, 2) });
      else if (m.k === 'res' && U.guest && 'gspow'.includes(m.r)) { if (S.phase === 'wait') result(m.r); else S.heard = m.r; }
    } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Penalty;
