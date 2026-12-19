'use strict';
/* The hockey shootout, for the Games tab. games/shootout-base.jpg is the rendered arena at night, seen from high over the blue line; -glow.jpg its lamps, ribbon and suites alone (they breathe with the music), -goal.jpg the same with the goal light
   burning, -near.jpg the goal end sharper, -mask.jpg where the home colors go. The skater, the goalie, the puck and the net are live.
   Shooting: your skater carries the puck in from the blue line. Drag left and right to deke (the goalie follows, and on the easier
   levels he bites), flick up toward the net for a wrist shot, or pull back and let go for a slapshot. In goal: slide your finger to
   follow the skater, tap to drop into the butterfly, swipe down at him to poke check. Five shooters each, then sudden death: against the
   computer, two people on this phone, or a friend at the party; or alone, beating the goalie as many times in a row as you can.
   Needs games/parlor.js. x right, y toward the net, z up; meters, as in loudbox-2/games3d/shootout.py. */
const Shootout = (() => {
const { clamp, mix, ease, V, pose, qAxis, lathe, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -19, 6], at: [0, 0, .3], up: [0, 0, 1], tx: .62, ty: .58 }, NEAR = [.08852, .2795, .82297, .34282];
const GW = .915, GH = 1.22, PR = .03, PX = GW + PR, BZ = GH + PR, ND = .45, NB = 1.05, PK = .038, PT = .0127, BL = -19.5, YE = 3.35, GR = 9.81, H = 1 / 240, LAST = -2.5;
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone playing. sk: how fast skaters come in (less time on the harder ones), gs: how fast a goalie slides,
   rd: how long before a goalie reacts to a shot, reach: how far his hands go for it, sz: how big he is (the windows he leaves),
   bite: how far the computer's goalie leans with a deke (and gets caught), read: how often he reads it instead, poke: how often a
   second he tries a poke check when you're close, pr: how far his poke reaches, pace: how fast pucks fly */
const CHL = [{ sk: 3.6, gs: 2.1, rd: .27, reach: .46, sz: .9, bite: .55, read: 0, poke: .25, pr: 1.5, pace: .9 }, { sk: 4.2, gs: 2.8, rd: .19, reach: .56, sz: 1, bite: .36, read: .15, poke: .6, pr: 1.75, pace: 1 },
  { sk: 4.9, gs: 3.5, rd: .14, reach: .64, sz: 1.04, bite: .18, read: .5, poke: 1.1, pr: 2.0, pace: 1.06 }, { sk: 5.6, gs: 4.2, rd: .1, reach: .72, sz: 1.08, bite: .08, read: .8, poke: 1.8, pr: 2.25, pace: 1.12 }];
/* the computer: as a shooter (acc: how far off its aim, plan: how well it picks the open side), as a goalie (gk: slower or quicker) */
const LV = { easy: { acc: .26, plan: .45, gk: 1.35 }, normal: { acc: .15, plan: .75, gk: 1 }, hard: { acc: .07, plan: .95, gk: .82 } };
/* sides: [name, jersey, second, the ribbon's light]. City names, never a club's */
const TEAMS = [['House colors', '#1E3F8A', '#E8E8E8', '#5FB0FF'], ['Montreal, red', '#B0182A', '#1C2F6E', '#FF5A5A'], ['Toronto, blue', '#123E8C', '#F2F2F2', '#6FB6FF'], ['Boston, black and gold', '#151515', '#F2B51C', '#FFD45A'],
  ['Chicago, red and black', '#C2102D', '#151515', '#FF6A4A'], ['Detroit, red and white', '#CE1126', '#F2F2F2', '#FF4A4A'], ['New York, blue and red', '#0038A8', '#CE1126', '#6FA0FF'], ['Edmonton, orange and blue', '#F15A22', '#0A2A5E', '#FF9A4A'],
  ['Vancouver, blue and green', '#00205B', '#00843D', '#40E0A0'], ['Pittsburgh, black and gold', '#151515', '#E5B22A', '#FFD45A'], ['Philadelphia, orange', '#F74902', '#151515', '#FF8A3A'], ['Minneapolis, green and red', '#154734', '#A6192E', '#5AE08A'],
  ['Stockholm, blue and yellow', '#0B4EA2', '#F2C81B', '#FFE45A'], ['Helsinki, white and blue', '#F2F2F2', '#0A3A8A', '#7AB8FF'], ['Prague, red and white', '#C8102E', '#F2F2F2', '#FF6A6A'], ['Denver, burgundy', '#6F263D', '#236192', '#FF7AA0'],
  ['Calgary, red and gold', '#C8102E', '#F1BE48', '#FFB04A'], ['Winnipeg, navy', '#041E42', '#A2AAAD', '#7AB8FF'], ['Las Vegas, gold and black', '#B4975A', '#151515', '#FFD890'], ['Seattle, deep sea', '#001628', '#68A2B9', '#7AE0F0']];
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const gauss = () => (R() + R() + R() + R() - 2) * .87;
const at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/* ---- shapes: a body part is a loft of rings along z, each ring an ellipse [rx, ry, z] (dx, dy: the ring's middle) */
function loft(rings, seg = 18) {
  const a = [], c = [], i = []; for (const [rx, ry, z, dx = 0, dy = 0] of rings) for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2; a.push(dx + Math.cos(t) * rx, dy + Math.sin(t) * ry, z); c.push(1, 1, 1, .6); }
  const w = seg + 1; for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) { const p = r * w + k; i.push(p, p + 1, p + w, p + w, p + 1, p + w + 1); }
  const n = new Array(a.length).fill(0); for (let f = 0; f < i.length; f += 3) { const [p, q, s] = [i[f], i[f + 1], i[f + 2]], P = j => [a[j * 3], a[j * 3 + 1], a[j * 3 + 2]], k = V.cross(V.sub(P(q), P(p)), V.sub(P(s), P(p))); for (const j of [p, q, s]) for (let d = 0; d < 3; d++) n[j * 3 + d] += k[d]; }
  for (let r = 0; r < rings.length; r++) { const p0 = r * w, p1 = r * w + seg; for (let d = 0; d < 3; d++) { const m = n[p0 * 3 + d] + n[p1 * 3 + d]; n[p0 * 3 + d] = n[p1 * 3 + d] = m; } }
  for (let j = 0; j < n.length; j += 3) { const l = Math.hypot(n[j], n[j + 1], n[j + 2]) || 1; n[j] /= l; n[j + 1] /= l; n[j + 2] /= l; }
  return { a, n, c, i };
}
const limb = (len, r0, r1, seg = 14) => loft([[0, 0, -r0 * .9], [r0 * .6, r0 * .6, -r0 * .75], [r0, r0, -r0 * .2], [r0, r0, len * .25], [mix(r0, r1, .6), mix(r0, r1, .6), len * .7], [r1, r1, len], [r1 * .6, r1 * .6, len + r1 * .6], [0, 0, len + r1 * .9]], seg);
const blob = (rx, ry, rz, seg = 16, dz = 0) => loft(Array.from({ length: 11 }, (_, k) => { const t = k / 10 * Math.PI; return [Math.sin(t) * rx + 1e-4, Math.sin(t) * ry + 1e-4, dz - Math.cos(t) * rz]; }), seg);
/** a rounded slab: x across, y thick, z along (0 to len) */
const slab = (w, t, len, r = .3) => loft([[w * .5 * (1 - r), t * .5 * (1 - r), 0], [w * .5, t * .5, len * .06], [w * .5, t * .5, len * .94], [w * .5 * (1 - r), t * .5 * (1 - r), len]], 16);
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
/** a matrix that lays a unit-long part (z from 0 to 1) from a to b, k thick */
function span(a, b, side, k = 1) { const d = V.sub(b, a), M = pose(a, frame(d, side), k), l = Math.hypot(...d) / k; M[8] *= l; M[9] *= l; M[10] *= l; return M; }
/** two bones from a to the target t, lengths l1 and l2, the joint bending toward pole: [joint, end] */
function ik(a, t, l1, l2, pole) {
  let d = V.sub(t, a), L = Math.hypot(...d); const mx = (l1 + l2) * .999; if (L > mx) { d = d.map(v => v / L * mx); L = mx; } L = Math.max(L, Math.abs(l1 - l2) + .01);
  const u = V.norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); let p = V.sub(pole, u.map(v => v * V.dot(pole, u))); if (Math.hypot(...p) < 1e-5) p = [0, 0, 1]; p = V.norm(p);
  return [add(add(a, u, x), p, h), add(a, u, L)];
}
/** the joints from the pelvis, the axis up the spine, the side and the front: shoulders, elbows, hands, hips, knees, ankles */
function body(pel, A, L, F, hands, feet, knee, k = 1, ap = null) {
  const neck = add(pel, A, .52 * k), head = add(neck, A, .16 * k), sh = [add(add(neck, A, -.05 * k), L, -.2 * k), add(add(neck, A, -.05 * k), L, .2 * k)], hip = [add(pel, L, -.1 * k), add(pel, L, .1 * k)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .3 * k, .3 * k, ap ? ap(i) : add(add(L.map(v => v * (i ? 1 : -1)), A, -.6), F, -.2))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44 * k, .44 * k, add(knee, L, i ? .25 : -.25)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}
/* ---- the goalie: g = { x, y, bf (0 standing, 1 down in the butterfly), lean, poke (0…1), pokeTo, pr, hand: [which, target, how far] };
   sz: his size. Hand 0 is the blocker and the stick, at -x (his right); hand 1 the catching glove, at +x */
function goalieAt(g, sz) {
  const b = ease(clamp(g.bf, 0, 1)), x = g.x, y = g.y, pk = ease(clamp(g.poke || 0, 0, 1)), ln = clamp(g.lean || 0, -1, 1), S = p => [x + (p[0] - x) * sz, y + (p[1] - y) * sz, p[2] * sz];
  const pel = S([x + ln * .1, y + .05 * b, mix(.68, .4, b) - .12 * pk]), A = V.norm([ln * .25, -mix(.45, .28, b) - .5 * pk, 1]), L = V.norm([A[2], 0, -A[0]]), F = [0, -1, 0];
  const neck = add(pel, A, .5 * sz), head = add(neck, A, .16 * sz), sh = [-1, 1].map(s => add(add(neck, A, -.06 * sz), L, s * .22 * sz)), hip = [-1, 1].map(s => add(pel, L, s * .13 * sz));
  const kn = [-1, 1].map(s => S([x + s * mix(.15, .14, b) + ln * .1 * (1 - b), y - mix(.24, .27, b), mix(.42, .1, b)])), an = [-1, 1].map(s => S([x + s * mix(.31, .8, b) + ln * .06 * (1 - b), y + mix(-.02, .12, b), mix(.09, .085, b)]));
  const ha = [S([x - .44, y - .32, mix(.6, .48, b)]), S([x + .46, y - .32, mix(.8, .68, b)])]; let blade = S([x - .04, y - mix(.42, .5, b), .025 / sz]);
  if (pk > 0 && g.pokeTo) { const d = [g.pokeTo[0] - blade[0], g.pokeTo[1] - blade[1]], l = Math.hypot(d[0], d[1]) || 1, r = Math.min(l, g.pr || 1.8) * pk; blade = [blade[0] + d[0] / l * r, blade[1] + d[1] / l * r, .025]; ha[0] = at(ha[0], [mix(pel[0], blade[0], .45), mix(pel[1], blade[1], .45), .32], pk); }
  if (g.hand) { const [i, T, k] = g.hand; ha[i] = at(ha[i], T, ease(clamp(k, 0, 1))); }
  const arm = [0, 1].map(i => ik(sh[i], ha[i], .3 * sz, .31 * sz, add(add(L, [0, 0, -.8]), L, i ? .2 : -2.2)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn, an, blade, b, sz };
}
/** what of him the puck can hit: [a, b, radius, kind] kind 0 body, 1 glove, 2 blocker, 3 pad, 4 stick */
function gcaps(j) {
  const z = j.sz, up = [0, 0, 1], pad = i => [add(j.kn[i], V.norm(V.sub(j.kn[i], j.an[i])), .1 * z), j.an[i], .14 * z, 3], paddle = add(add(j.blade, V.norm(V.sub(j.ha[0], j.blade)), .55 * z), up, 0);
  return [[j.pel, j.neck, .25 * z, 0], [j.head, j.head, .14 * z, 0], [j.sh[0], j.el[0], .09 * z, 0], [j.sh[1], j.el[1], .09 * z, 0], [j.el[0], j.ha[0], .08 * z, 0], [j.el[1], j.ha[1], .08 * z, 0],
    [j.ha[1], j.ha[1], .16 * z, 1], [add(j.ha[0], [0, -.04, -.12 * z]), add(j.ha[0], [0, -.04, .14 * z]), .13 * z, 2], [j.hip[0], j.kn[0], .13 * z, 0], [j.hip[1], j.kn[1], .13 * z, 0], pad(0), pad(1),
    [j.blade, paddle, .05 * z, 4], [add(j.blade, [-.18 * z, -.02, 0]), add(j.blade, [.18 * z, .04, 0]), .04, 4]];
}
/* ---- the skater: s = { x, y, yaw, ph (the stride, 0…2 a left and a right push), glide, dip, stop (a hockey stop, 0…1), tilt, st (carry,
   wind, shot), w (the wind-up), sT (since the shot), kind, pk (the puck on his blade) }. He shoots right: the blade on his right */
function skaterAt(s) {
  const h = [Math.sin(s.yaw), Math.cos(s.yaw), 0], lat = [h[1], -h[0], 0], up = [0, 0, 1], str = 1 - s.glide, bob = .025 * Math.abs(Math.sin(Math.PI * s.ph)) * str * (1 - s.stop);
  const pel = [s.x, s.y, .8 - .05 * s.dip - bob - .08 * s.stop], A = V.norm(add(add(up, h, .95 - .5 * s.stop), lat, s.tilt || 0)), g0 = [pel[0], pel[1], .065];
  const foot = i => {
    const sg = i ? 1 : -1, u = ((s.ph / 2 + i * .5) % 1 + 1) % 1; let p;
    if (u < .62) { const k = u / .62; p = add(add(g0, lat, sg * (.14 + .24 * k)), h, .08 - .55 * k); } else { const k = (u - .62) / .38; p = add(add(g0, lat, sg * (.38 - .24 * k)), h, -.47 + .55 * k); p[2] += .12 * Math.sin(Math.PI * k); }
    p = at(p, add(add(g0, lat, sg * .17), h, -.04), s.glide); return at(p, add(add(g0, lat, sg * .24 + .1), h, sg * .12), s.stop);
  };
  const T0 = add(add(add(pel, up, .12), h, .36), lat, -.14), heel = add(add(s.pk, h, -.05), lat, -.06); heel[2] = .02; let T = T0, Bp = heel;
  if (s.st === 'wind') { const w = ease(clamp(s.w, 0, 1)); Bp = at(heel, add(add(add(pel, lat, .55), h, -.5), up, .15 + .9 * w), w); T = at(T0, add(add(add(pel, up, .32), h, .12), lat, .05), w); }
  else if (s.st === 'shot') {
    const k = ease(clamp(s.sT / (s.kind === 'slap' ? .22 : .2), 0, 1)), fin = s.kind === 'slap' ? add(add(add(pel, h, .7), up, .95), lat, -.25) : add(add(add(pel, h, .95), up, .5), lat, -.05);
    const from = s.kind === 'slap' ? add(add(add(pel, lat, .55), h, -.5), up, 1.0) : heel, hit = add(add(pel, h, .45), lat, .35); hit[2] = .03;
    Bp = s.kind === 'slap' ? (k < .35 ? at(from, hit, ease(k / .35)) : at(hit, fin, ease((k - .35) / .65))) : at(from, fin, k); T = at(T0, add(add(add(pel, up, .3), h, .45), lat, .1), k);
  }
  const j = body(pel, A, lat, h, [T, at(T, Bp, .42)], [foot(0), foot(1)], h, 1, i => add(add(lat, i ? .55 : -.55), [0, 0, -1])); j.top = T; j.blade = Bp; j.h = h; j.lat = lat; return j;
}

/* ---- the puck in flight: launched from p0 at a speed toward a point of the goal line; posts, the goalie, the ice, the net, the boards */
const SEGS = [[[-PX, 0, 0], [-PX, 0, BZ], 'post'], [[PX, 0, 0], [PX, 0, BZ], 'post'], [[-PX, 0, BZ], [PX, 0, BZ], 'bar']];
function launch(s) {   /* s: { p0, x, z (where it would cross the goal line), v (speed), kind } */
  const p0 = s.p0.slice(), d = Math.hypot(s.x - p0[0], -p0[1]), tf = d / s.v;
  return { p: p0, v: [(s.x - p0[0]) / tf, -p0[1] / tf, (s.z - p0[2] + .5 * GR * tf * tf) / tf], t: 0, goal: false, out: '', post: false, touched: false, held: false, net: 0, done: false, rest: 0, a: 0, spin: 30 + R() * 20, tumble: 0, kind: s.kind };
}
function knock(b, a, c, r, e = .6) {
  const ab = V.sub(c, a), L2 = V.dot(ab, ab), t = L2 ? clamp(V.dot(V.sub(b.p, a), ab) / L2, 0, 1) : 0, q = add(a, ab, t), d = V.sub(b.p, q), l = Math.hypot(...d);
  if (l >= r + PK || l < 1e-6) return null; const n = d.map(x => x / l), vn = V.dot(b.v, n); b.p = add(q, n, r + PK); if (vn >= 0) return null;
  for (let i = 0; i < 3; i++) b.v[i] -= (1 + e) * vn * n[i]; return n;
}
const NN = V.norm([0, BZ, NB - ND]), netW = y => PX - .3 * clamp(y / NB, 0, 1);   /* the back of the net, its outward side; how wide the net is at a depth */
function step(b, gj) {
  if (b.done) return; b.t += H; const v = b.v, p = b.p;
  if (b.held) { const j = gj(b.t); b.p = add(j.ha[1], [0, -1, 0], .06); b.v = [0, 0, 0]; if (b.t - b.heldAt > .7) b.done = true; return; }
  if (p[2] > PT + .002) v[2] -= GR * H; for (let i = 0; i < 3; i++) p[i] += v[i] * H; b.a += b.spin * H; b.tumble *= Math.exp(-H * 2);
  for (const [a, c, k] of SEGS) if (knock(b, a, c, PR, .55)) { if (!b.goal) b.post = true; b.hitAt = b.t; b.hitK = k; b.tumble = 1; }
  if (gj && !b.goal && !b.out && p[1] > -3 && p[1] < .2) {
    const j = gj(b.t); for (const [a, c, r, kind] of gcaps(j)) {
      const ab = V.sub(c, a), L2 = V.dot(ab, ab), u = L2 ? clamp(V.dot(V.sub(p, a), ab) / L2, 0, 1) : 0, q = add(a, ab, u), d = V.sub(p, q), l = Math.hypot(...d); if (l >= r + PK || l < 1e-6) continue;
      const n = d.map(x => x / l), vn = V.dot(v, n); b.p = add(q, n, r + PK); if (vn >= 0) continue;
      if (!b.touched) { b.touched = true; b.saveAt = b.t; b.hitAt = b.t; b.hitK = ['body', 'glove', 'blocker', 'pad', 'stick'][kind]; }
      if (kind === 1 && p[2] > .3) { b.held = true; b.heldAt = b.t; b.v = [0, 0, 0]; return; }
      const e = kind === 3 || kind === 2 ? .45 : .25; for (let i = 0; i < 3; i++) v[i] -= (1 + e) * vn * n[i]; v[0] += (R() - .5) * 3; if (v[1] > 0) v[1] *= .3; v[0] *= .7; b.tumble = 1; break;
    }
  }
  if (b.goal) {   /* in the net: the mesh gives like a spring and holds it */
    const db = ((p[1] - ND) * BZ + (p[2] - BZ) * (NB - ND)) / Math.hypot(BZ, NB - ND) + PK, dz = p[1] < ND ? p[2] - (BZ - PK) : -1, dx = Math.abs(p[0]) - (netW(p[1]) - PK), pen = Math.max(db, dz, dx);
    if (pen > 0) { const n = pen === db ? [0, NN[1], NN[2]] : pen === dx ? [Math.sign(p[0]), 0, 0] : [0, 0, 1], vn = V.dot(v, n); for (let i = 0; i < 3; i++) v[i] -= n[i] * (900 * pen + 45 * vn) * H; if (pen > b.net) { b.net = pen; b.netAt = p.slice(); b.netT = b.t; } }
    if (p[1] < PK && v[1] < 0) { p[1] = PK; v[1] = -v[1] * .2; }
  }
  if (p[2] < PT) { p[2] = PT; if (v[2] < 0) v[2] = v[2] < -1 ? -v[2] * .3 : 0; const f = Math.exp(-H * (b.goal ? 3 : .25)); v[0] *= f; v[1] *= f; }
  if (!b.goal && !b.out && p[1] > -PK && p[1] - v[1] * H <= -PK) { if (Math.abs(p[0]) < GW - PK * .5 && p[2] < GH - PK * .5) { b.goal = true; b.goalAt = b.t; } else b.out = Math.abs(p[0]) >= GW - PK * .5 ? 'wide' : 'over'; }
  if (b.out && p[1] > YE - PK && v[1] > 0) { p[1] = YE - PK; v[1] = -v[1] * .4; v[0] *= .8; }
  if (p[1] < -40) b.done = true; if (Math.abs(p[0]) > 12.8) { v[0] = -v[0] * .4; p[0] = Math.sign(p[0]) * 12.8; }
  const sp = Math.hypot(...v); b.rest = sp < 1.2 || (v[1] < -.3 && b.touched && b.t - b.saveAt > .35) ? b.rest + H : 0;
  if (b.goal ? b.t - b.goalAt > 1.2 : b.out ? b.t > 1.6 : b.rest > .3 || b.t > 3) b.done = true;
}
const outcome = b => b.goal ? 'g' : b.poked ? 'k' : b.touched || b.held ? 's' : b.post ? 'p' : b.out === 'over' ? 'o' : b.out ? 'w' : 's';
const WORDS = { g: 'Goal!', s: 'Saved!', p: 'Off the post', o: 'Over the net', w: 'Wide', k: 'Poke checked!', t: 'Out of time' };

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = i => U.who[i].you ? 'You won the shootout' : `${U.who[i].name} won the shootout`;
  const U = table(o, { id: 'shootout', name: 'Hockey shootout', challenge: 'Easy has a slower, smaller goalie who bites on dekes, and more time to make your move; Hard goalies read your dekes and skaters come in faster; Pro goalies are big and quick, poke check sooner, and the windows are small.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looksTitle: 'Home colors', looks: TEAMS, menu: d => awayMenu(d), press: (k, b) => press(k, b),
    cpu: 'A shootout against the computer, five shooters each:', solo: 'Beat the goalie: how many in a row?', two: 'Two players on this phone: one shoots, one in goal', friend: true,
    colors: { pt1: '#F2F6FA', pt2: '#B4C2D2', pbg: '10,14,24', pac: '#6FC3FF', pon: '#04121E' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) return `<p>${S.streak} in a row${S.streak >= S.best && S.streak ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; const w = S.win; return `<p>${w < 0 ? 'A draw' : won(w)}, ${S.goals[w < 0 ? 0 : w]} to ${S.goals[w < 0 ? 1 : 1 - w]}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.shootout .pl small{font-variant-numeric:tabular-nums;letter-spacing:.06em}@media (min-aspect-ratio:1/1){.shootout .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(300px,32%);text-align:left}}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', tex = k => G.texture(B + 'shootout-' + k + '.jpg'), base = tex('base'), glow = tex('glow'), goalTex = tex('goal'), mask = tex('mask'), near = tex('near');
  // ---- the away side's colors: a list like the home side's
  let away = +(keep.get('shootout-away') || 1); if (!TEAMS[away]) away = 1;
  function awayMenu(d) { const el = document.createElement('div'); el.className = 'lk'; el.innerHTML = `<p>Away colors</p><div class="sw">${TEAMS.map((x, i) => `<button type="button" data-do="away:${i}"${i === away ? ' class="on"' : ''} style="--a:${x[1]};--b:${x[2]}"><i></i>${x[0]}</button>`).join('')}</div>`; d.insertBefore(el, d.querySelector('[data-do=sound]')); }
  function press(k, b) { if (!k.startsWith('away:')) return; away = clamp(+k.slice(5) | 0, 0, TEAMS.length - 1); keep.set('shootout-away', away); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]];
  /** the kit a side wears: 0 home (the arena's colors), 1 away */
  function kit(side, n) {
    const L = U.looks(), t = TEAMS[away], c = side ? [lin(t[1]), lin(t[2])] : L ? [L[0], L[1]] : [lin(TEAMS[0][1]), lin(TEAMS[0][2])], wh = [.8, .8, .78];
    return { jersey: c[0], trim: c[1], pants: c[0].map(v => v * .35 + .01), helmet: c[0], glove: c[1], sock: c[0], skin: SKIN[n % 4], pad: wh, band: c[0], mask: wh, cage: [.05, .05, .06] };
  }
  // ---- the live things
  const M = {
    torso: G.mesh(loft([[.19, .14, -.17], [.2, .145, -.06], [.19, .135, .1], [.21, .14, .26], [.255, .15, .38], [.245, .14, .45], [.13, .09, .52], [.05, .05, .55]], 20)), hem: G.mesh(loft([[.197, .144, -.135], [.204, .149, -.1], [.2, .146, -.065]], 20)),
    cuff: G.mesh(loft([[.056, .056, .14], [.058, .058, .17], [.056, .056, .2]], 12)), sband: G.mesh(loft([[.075, .075, .18], [.077, .077, .22], [.074, .074, .26]], 12)), lower: G.mesh(loft([[.07, .07, -.02], [.074, .074, .2], [.058, .058, .44]], 12)),
    gtorso: G.mesh(loft([[.2, .14, -.08], [.22, .15, .05], [.23, .17, .2], [.27, .19, .34], [.29, .19, .44], [.26, .16, .5], [.12, .09, .55], [.05, .05, .57]], 20)),
    pants: G.mesh(loft([[.1, .08, -.27], [.18, .13, -.2], [.19, .135, -.04], [.175, .12, .08], [.15, .1, .12]], 20)),
    helmet: G.mesh(blob(.118, .132, .13, 18, .005)), head: G.mesh(blob(.094, .104, .114)), visor: G.mesh(loft([[.105, .118, -.035, 0, -.012], [.108, .12, .02, 0, -.012]], 18)),
    mask: G.mesh(blob(.115, .13, .15, 18)), cage: G.mesh(loft([[.07, .05, -.11, 0, -.1], [.09, .065, -.02, 0, -.105], [.08, .06, .05, 0, -.095]], 12)),
    ua: G.mesh(limb(.3, .062, .05)), fa: G.mesh(limb(.3, .052, .046)), gua: G.mesh(limb(.3, .085, .07)), glove: G.mesh(blob(.072, .062, .09)),
    catcher: G.mesh(loft([[.02, .02, -.12], [.13, .05, -.1], [.15, .06, .02], [.12, .05, .14], [.03, .02, .17]], 18)), blocker: G.mesh(slab(.21, .05, .37, .15)),
    th: G.mesh(limb(.44, .105, .085)), shin: G.mesh(limb(.43, .065, .05)), boot: G.mesh(blob(.05, .06, .14)), runner: G.mesh(slab(.008, .035, 1, .2)),
    pad: G.mesh(slab(.28, .13, 1, .2)), padband: G.mesh(slab(.285, .132, .12, .1)),
    shaft: G.mesh(slab(.03, .022, 1, .1)), blade: G.mesh(slab(.012, .07, .3, .3)), paddle: G.mesh(slab(.09, .03, 1, .1)), gblade: G.mesh(slab(.016, .09, .38, .3)),
    post: G.mesh(limb(BZ + PR, PR, PR, 12)), bar: G.mesh(limb(2 * PX, PR, PR, 12)),
    puck: G.mesh(lathe([[0, -PT, [.02, .02, .025, .5]], [PK - .003, -PT, [.02, .02, .025, .5]], [PK, -PT + .003, [.03, .03, .035, .6]], [PK, PT - .003, [.03, .03, .035, .6]], [PK - .003, PT, [.02, .02, .025, .45]], [0, PT]], 28))
  };
  // ---- the state of play
  let time = 0, T = .5, lastK = -9, flash = 0, crowdT = 0, goalT = 0, cam = null, trails = [], spray = [], trailT = 0;
  const on = () => U && U.on(), best = k => +keep.get('shootout-best-' + k) || 0;
  const newSk = () => ({ x: (R() - .5) * 1.2, y: -12.4, vx: 0, tx: 0, v: 0, yaw: 0, ph: 0, glide: 1, dip: 0, stop: 0, tilt: 0, st: 'carry', w: 0, sT: 0, kind: '', pk: [0, -11.9, PT], pdx: .3, stopDir: 1 });
  const newG = () => ({ x: 0, y: -.7, vx: 0, tx: 0, bf: 0, bfT: 0, bfHold: 0, lean: 0, poke: 0, pokeT: -1, pokeTo: null, pr: 1.8, hand: null, react: null, down: 0, commit: null, read: false, lastDir: 0 });
  const fresh = () => ({ turn: 0, n: 0, hist: [[], []], goals: [0, 0], phase: 'free', t: 0, sk: newSk(), g: newG(), b: null, shot: null, res: '', win: -1, streak: 0, auto: 1.2, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), faces: [R() * 4 | 0, R() * 4 | 0], plan: null, far: null, sent: 0 });
  S = fresh();
  /* who shoots and who is in goal: in a shootout they take turns; alone you always shoot; nobody playing, the computer does both */
  const shooter = () => U.who.length < 2 ? (U.who[0] || { cpu: 'normal' }) : U.who[S.turn], keeper = () => U.who.length < 2 ? { cpu: 'normal', name: 'Goalie' } : U.who[1 - S.turn];
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? 0 : S.turn;
  const lvOf = w => LV[w && w.cpu] || LV.normal;
  const dots = i => { const h = S.hist[i], n = Math.max(5, h.length); let s = ''; for (let k = 0; k < n; k++) s += k < h.length ? (h[k] === 'g' ? '●' : '○') : '·'; return s; };
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '';
    if (U.who.length < 2) U.bar([{ name: U.who[0].name, big: S.streak, small: (S.best ? `In a row · best ${S.best}` : 'In a row') + tag, on: true }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.goals[i], small: dots(i) + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    hint();
  }
  let hinted = 0;
  function hint() {
    if (!on()) return; const sh = shooter(), kp = keeper(), me = local(sh), mk = local(kp); if (!['ready', 'carry'].includes(S.phase) || hinted > 3) return U.hint('');
    const a = U.touch ? 'Drag left and right to deke. Flick up at the net to shoot, or pull back and let go for a slapshot.' : 'Arrow keys deke, Up shoots a wrist shot, hold Space for a slapshot. Or drag with the mouse: flick up to shoot, pull back for a slapshot.';
    const k = U.touch ? 'Slide your finger to move the goalie, tap to drop into the butterfly, swipe down at the skater to poke check.' : (me ? 'Goalie: J and L to move, K for the butterfly, I to poke check.' : 'Arrow keys move the goalie, Down drops into the butterfly, Up poke checks. Or slide, tap and swipe with the mouse.');
    U.hint(me && mk ? `${sh.name}: ${U.touch ? 'drag in the lower half to deke, flick up to shoot.' : 'arrows and Space.'} ${kp.name}: ${U.touch ? 'slide in the upper half, tap for the butterfly, swipe down to poke.' : k}` : me ? a : mk ? k : sh.far ? `${sh.name} is coming in.` : '');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, n: S.n, hist: S.hist.map(h => h.slice()), goals: S.goals.slice(), phase: S.phase === 'over' ? 'over' : 'ready', win: S.win });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.n = clamp(m.n | 0, 0, 999); S.hist = [0, 1].map(i => ((m.hist || [])[i] || []).slice(0, 60).map(r => 'gspowkt'.includes(r) ? r : 's')); S.goals = S.hist.map(h => h.filter(r => r === 'g').length);
    S.win = m.win | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); setup(); bar();
  }
  function start() { S = fresh(); trails = []; spray = []; hinted = 0; S.phase = 'ready'; S.t = 0; setup(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${shooter().you && U.net ? 'You' : shooter().name} to shoot` : 'Beat the goalie', 1100); }
  function stop() { S = fresh(); drag = null; gdrag = null; trails = []; }
  /** a new attempt: the skater on the blue line with the puck, the goalie at the top of his crease */
  function setup() { S.phase = 'ready'; S.t = 0; S.b = null; S.sk = newSk(); S.g = newG(); S.shot = null; S.res = ''; S.heard = null; S.mine = null; S.plan = null; S.camY = null; S.far = null; S.gfar = null; S.num = 2 + (R() * 97 | 0); drag = null; gdrag = null; keys.l = keys.r = 0; S.sk.pk = puckAt(S.sk); }
  function decided() {
    const [a, b] = S.hist, ga = S.goals[0], gb = S.goals[1]; if (a.length <= 5 && b.length <= 5) { if (ga + 5 - a.length < gb) return 1; if (gb + 5 - b.length < ga) return 0; if (a.length === 5 && b.length === 5 && ga !== gb) return ga > gb ? 0 : 1; return -1; }
    return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : -1;
  }
  function result(r, held) {   /* the attempt is over, everyone agrees what happened */
    S.res = r; S.phase = 'show'; S.t = 0; if (!on()) return; if (U.who.length < 2) { if (r === 'g') S.streak++; } else { S.hist[S.turn].push(r); if (r === 'g') S.goals[S.turn]++; } S.n++; bar();
    U.say(r === 's' && held ? 'Glove save!' : WORDS[r], 1500, true); if (U.net && local(shooter()) && o.send) o.send({ k: 'res', r, held: !!held, n: S.n - 1 });
  }
  function next() {
    if (U.net && U.guest) return; if (U.who.length < 2) { if (S.res !== 'g') return over(); setup(); bar(); return; }
    const w = decided(); if (w >= 0) { S.win = w; return over(); } S.turn = 1 - S.turn; setup(); bar(); U.say(`${shooter().you && U.net ? 'You' : shooter().name} to shoot`, 1000); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over(heard) {
    S.phase = 'over'; if (U.who.length < 2 && S.streak > S.best) { S.best = S.streak; keep.set('shootout-best-' + S.ck, S.best); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.win < 0 ? 'A draw' : won(S.win), 2600, true); else U.say(S.streak ? `${S.streak} in a row` : 'None in a row this time', 2000, true);
    setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  // ---- the skater: in from the blue line, strides on the beat, dekes, shoots
  const puckAt = s => { const h = [Math.sin(s.yaw), Math.cos(s.yaw)]; return [s.x + h[1] * s.pdx + h[0] * .55, s.y + h[1] * .55 - h[0] * s.pdx, PT]; };
  const strideP = () => { let p = T; while (p > .62) p /= 2; while (p < .3) p *= 2; return p; };
  function skate(dt) {
    const s = S.sk, c = S.cl, carry = S.phase === 'carry', far = on() && !!shooter().far;
    if (far && carry && S.far) { s.tx = S.far.x; s.y = mix(s.y, S.far.y, 1 - Math.exp(-dt * 12)); s.st = S.far.w > .02 ? 'wind' : 'carry'; s.w = S.far.w; }
    if (carry && !far) {
      if (shooter().cpu || !on()) cpuSkate(dt);
      if (s.keyWind && s.w >= 1) shoot(cpuAim('slap', { acc: .1, plan: 1 }));
      const v = c.sk * (1 - .22 * Math.min(1, Math.abs(s.vx) / 4)) * (s.st === 'wind' ? .7 : 1) * Math.min(1, .45 + S.t * .9); s.v = mix(s.v, v, 1 - Math.exp(-dt * 3)); s.y += s.v * dt;
      if (s.st === 'wind') s.w = Math.min(1, s.w + dt / .45);
    } else if (!carry) { s.v *= Math.exp(-dt * (s.y > -4.5 ? 3.5 : S.t > .5 ? 1.8 : .5)); s.y += s.v * Math.cos(s.yaw) * dt; s.x += s.v * Math.sin(s.yaw) * dt; }
    if (s.y > S.g.y - .8 && Math.abs(s.x - S.g.x) < 1.4) { s.y = S.g.y - .8; s.v = Math.min(s.v, 1); }
    const ax = clamp((clamp(s.tx, -3.2, 3.2) - s.x) * 9 - s.vx * 3.2, -16, 16); s.vx = clamp(s.vx + ax * dt, -4.6, 4.6); if (carry || far) s.x += s.vx * dt; else s.vx *= Math.exp(-dt * 4);
    const glideT = s.st === 'wind' || s.y > -6.5 || !carry ? 1 : 0; s.glide = mix(s.glide, glideT, 1 - Math.exp(-dt * 5)); s.dip = mix(s.dip, s.st === 'wind' ? 1 : Math.min(1, Math.abs(s.vx) / 3), 1 - Math.exp(-dt * 6)); s.tilt = mix(s.tilt, clamp(s.vx * .06, -.25, .25), 1 - Math.exp(-dt * 6));
    const was = Math.floor(s.ph); s.ph += dt / strideP() * (1 - s.glide * .8); if (Math.floor(s.ph) !== was && s.glide < .5) { snd.noise(.03, 3600, .16, { type: 'bandpass', q: 1.4, to: 2200 }); }
    if (s.st === 'shot') s.sT += dt; if (!carry && S.t > .45 && s.v > 1.2) { s.stop = Math.min(1, s.stop + dt * 4); s.yaw = mix(s.yaw, s.stopDir * 1.35, 1 - Math.exp(-dt * 8)); if (s.stop < 1 || s.v > 2.5) for (let i = 0; i < 3; i++) spray.push({ p: [s.x + (R() - .5) * .3, s.y + .2, .03], v: [s.stopDir * (1.5 + R() * 2.5), .5 + R() * 2.5, .6 + R() * 1.6], t: 0 }); if (!s.stopped) { s.stopped = 1; snd.noise(.09, 3000, .45, { type: 'bandpass', q: .8, to: 1600 }); } }
    s.pdx = mix(s.pdx, s.st === 'wind' ? .45 : clamp(.3 + s.vx * .13, -.35, .62), 1 - Math.exp(-dt * 10)); if (carry || (far && carry)) s.pk = puckAt(s);
    if (carry && !far && local(shooter()) && U.net && o.send && time - S.sent > .09) { S.sent = time; o.send({ k: 'sk', x: +s.x.toFixed(3), y: +s.y.toFixed(3), w: +(s.st === 'wind' ? s.w : 0).toFixed(2), n: S.n }); }
    if (carry && !far && s.y > LAST) { S.b = null; S.phase = 'done'; S.t = 0; s.stopDir = s.x > 0 ? -1 : 1; resolve('t'); }
  }
  /** a shot: from the puck on the blade toward a point of the goal line. s: { x, z, v, kind } */
  function shoot(s) {
    if (S.phase !== 'carry') return; const k = S.sk; s.p0 = k.pk.slice(); s.p0[2] = Math.max(PT, s.p0[2]); if (U.net && local(shooter()) && o.send) o.send({ k: 'shot', s, n: S.n }); fire(s);
  }
  function fire(s) {
    const k = S.sk; S.camY = k.y; S.shot = s; S.b = launch(s); S.phase = 'fly'; S.t = 0; k.st = 'shot'; k.sT = 0; k.kind = s.kind; k.stopDir = k.x > .3 ? -1 : k.x < -.3 ? 1 : (R() < .5 ? -1 : 1); hinted++;
    if (s.kind === 'slap') { snd.tone(.22, 150, .09, { to: 70 }); snd.noise(.2, 1800, .08, { type: 'highpass' }); } else { snd.noise(.14, 900, .07, { type: 'bandpass' }); snd.tone(.08, 220, .06, { to: 120 }); }
    if (U.touch && navigator.vibrate && local(shooter()) && on()) navigator.vibrate(14); S.g.react = { t0: S.cl.rd * lvOf(keeper()).gk * (local(keeper()) || keeper().far ? 1 : 1) * (.9 + R() * .25) };
  }
  // ---- the computer with the puck: a plan picked at the blue line, a shot at the side the goalie leaves open
  function cpuSkate(dt) {
    const s = S.sk, L = lvOf(on() ? shooter() : { cpu: 'normal' }); if (!S.plan) { const r = R(), side = R() < .5 ? -1 : 1; S.plan = r < .38 ? { kind: 'wrist', at: -8.5 + R() * 3, x: side * (.4 + R() * 1.6) } : r < .75 ? { kind: 'deke', at: -3.2 + R() * .5, side, x: side * 1.3 } : { kind: 'slap', at: -9.5 + R() * 2, x: side * (.5 + R() * 1.8) }; }
    const p = S.plan; if (p.kind === 'deke') s.tx = s.y < -5.6 ? p.side * .35 : s.y < -4.4 ? p.side * 1.35 : -p.side * 1.2; else s.tx = p.x;
    if (p.kind === 'slap' && s.y > p.at - 2.2 && s.st !== 'wind') { s.st = 'wind'; s.w = 0; }
    if (s.y > p.at && (p.kind !== 'slap' || s.w > .9)) shoot(cpuAim(p.kind, L));
  }
  function cpuAim(kind, L) {
    const j = goalieAt(S.g, S.cl.sz), cs = gcaps(j), P = S.sk.pk, gap = (x, z) => { let m = 9; for (const [a, b, r] of cs) { const q = [mix(a[0], b[0], .5), mix(a[2], b[2], .5)], d = Math.hypot(x - q[0], z - q[1]) - r; m = Math.min(m, d, Math.hypot(x - a[0], z - a[2]) - r, Math.hypot(x - b[0], z - b[2]) - r); } return m; };
    const C = [[-.74, .12], [.74, .12], [-.74, 1.0], [.74, 1.0], [0, .1], [-.5, .65], [.5, .65]].map(([x, z]) => { const k = (j.pel[1] - P[1]) / -P[1]; return [x, z, gap(P[0] + (x - P[0]) * k, P[2] + (z - P[2]) * k)]; }); C.sort((a, b) => b[2] - a[2]);
    const t = R() < L.plan ? C[0] : C[R() * C.length | 0], v = (kind === 'slap' ? 24 + R() * 3 : 17 + R() * 3) * S.cl.pace, e = L.acc * (kind === 'slap' ? 1.4 : 1);
    return { x: clamp(t[0] + gauss() * e, -1.6, 1.6), z: clamp(t[1] + gauss() * e * .8, .02, 1.7), v, kind };
  }
  // ---- the goalie: out to cut the angle, back as the skater comes; follows the puck, bites on dekes, pokes, and goes for the shot
  function guard(dt) {
    const g = S.g, c = S.cl, k = keeper(), sk = S.sk, L = lvOf(k), cpu = !!k.cpu || !on(), far = k.far && S.gfar, P = sk.pk;
    const d = Math.max(.5, -P[1]); g.y = mix(g.y, -clamp(.35 + (d - 2) * .07, .35, 1.0), 1 - Math.exp(-dt * 3));
    if (S.phase === 'ready' || S.phase === 'carry') { if (cpu) cpuGoalie(dt); else if (far) { g.tx = S.gfar.x; if (S.gfar.bf && g.bfT < 1) { g.bfT = 1; g.bfHold = 1.1; } } }
    if (keys.gl || keys.gr) g.tx = clamp(g.tx + (keys.gr - keys.gl) * 2.6 * dt, -1.5, 1.5);
    if (g.commit) { g.commit.t -= dt; g.tx = g.commit.x; if (g.commit.t <= 0) g.commit = null; }
    const gs = c.gs / (cpu ? L.gk : 1) * (g.bf > .5 ? .75 : 1) * (g.down > 0 ? .15 : 1), ax = clamp((g.tx - g.x) * 34 - g.vx * 10, -24, 24); g.vx = clamp(g.vx + ax * dt, -gs, gs); g.x = clamp(g.x + g.vx * dt, -1.6, 1.6);
    g.lean = mix(g.lean, clamp(g.vx / 3, -1, 1), 1 - Math.exp(-dt * 8)); if (g.bfHold > 0) { g.bfHold -= dt; if (g.bfHold <= 0) g.bfT = 0; }
    g.bf = g.bfT > g.bf ? Math.min(g.bfT, g.bf + dt / .15) : Math.max(g.bfT, g.bf - dt / .32); g.down -= dt;
    if (g.pokeT >= 0) {
      const t = g.pokeT += dt; g.poke = t < .16 ? t / .16 : t < .3 ? 1 : Math.max(0, 1 - (t - .3) / .3);
      if (t >= .16 && !g.checked) { g.checked = 1; const j = goalieAt(g, c.sz), q = S.sk.pk, hit = Math.hypot(j.blade[0] - q[0], j.blade[1] - q[1]) < .32; if (hit && S.phase === 'carry' && (local(shooter()) || shooter().cpu || !on())) poked(); else if (!hit) g.down = .6; }
      if (t > .6) { g.pokeT = -1; g.poke = 0; g.checked = 0; }
    }
    if (S.phase === 'fly' && S.b && !S.b.poked && g.react && S.t >= g.react.t0) {
      const b = S.b, r = g.react; if (!r.T) {
        const yc = g.y - .3, tt = Math.max(0, (yc - b.p[1]) / Math.max(1, b.v[1])), e = .1 * (cpu ? L.gk : 1), x = b.p[0] + b.v[0] * tt + gauss() * e, z = Math.max(.05, b.p[2] + b.v[2] * tt - .5 * GR * tt * tt + gauss() * e);
        if (z < .42 && Math.abs(x - g.x) > .15) { g.bfT = 1; g.bfHold = .9; g.tx = g.x + clamp(x - g.x, -c.reach, c.reach) * .9; r.i = -1; }
        else { r.i = x > g.x ? 1 : 0; const j0 = goalieAt({ ...g, hand: null }, c.sz), h0 = j0.ha[r.i], dv = V.sub([x, yc, z], h0), l = Math.hypot(...dv); r.T = l > c.reach ? add(h0, dv, c.reach / l) : [x, yc, z]; g.tx = g.x + clamp(x - g.x, -.3, .3); }
        r.k = 0; r.T = r.T || [x, yc, z];
      }
      if (r.i >= 0) { r.k = Math.min(1, r.k + dt / .16); g.hand = [r.i, r.T, r.k]; }
    } else if (g.hand && S.phase !== 'fly') { const h = g.hand; h[2] -= dt * 2; if (h[2] <= 0) g.hand = null; }
    if (local(k) && on() && U.net && o.send && time - (S.gsent || 0) > .09 && ['ready', 'carry'].includes(S.phase)) { S.gsent = time; o.send({ k: 'gk', x: +g.tx.toFixed(3), bf: g.bfT > .5 ? 1 : 0, n: S.n }); }
  }
  function cpuGoalie(dt) {
    const g = S.g, c = S.cl, L = lvOf(keeper()), sk = S.sk, P = sk.pk, ratio = g.y / Math.min(-.8, P[1]), dir = Math.abs(sk.vx) > 1.2 ? Math.sign(sk.vx) : 0;
    if (dir && dir !== g.lastDir) { g.read = R() < c.read / L.gk; g.lastDir = dir; }
    const lead = g.read ? 0 : c.bite * L.gk; if (!g.commit) g.tx = clamp((P[0] + sk.vx * lead) * ratio + sk.vx * lead * .25, -1.2, 1.2);
    if (!g.commit && -P[1] < 5.5 && Math.abs(sk.vx) > 2.2 && !g.read && R() < c.bite * L.gk * dt * 4) { g.commit = { x: clamp(g.x + Math.sign(sk.vx) * .9, -1.3, 1.3), t: .35 + c.bite }; g.bfT = 1; g.bfHold = .5 + c.bite; }
    const dist = Math.hypot(P[0] - g.x, P[1] - g.y); if (S.phase === 'carry' && g.pokeT < 0 && g.down <= 0 && !g.commit && dist < c.pr + .25 && R() < c.poke * dt / L.gk) poke(P);
    if (sk.st === 'wind' && !g.commit) g.bfT = 0;
  }
  function poke(P, heard) {
    const g = S.g; if (g.pokeT >= 0 || g.down > 0 || !['carry', 'ready'].includes(S.phase)) return; g.pokeT = 0; g.checked = 0; g.pokeTo = [P[0], P[1]]; g.pr = S.cl.pr; g.bfT = 0; snd.noise(.06, 1200, .12, { to: 500 });
    if (!heard && local(keeper()) && U.net && o.send) o.send({ k: 'poke', to: g.pokeTo, n: S.n });
  }
  function poked() {   /* the goalie's stick got there first: the puck squirts away */
    const s = S.sk, b = launch({ p0: s.pk.slice(), x: s.pk[0], z: PT, v: 5, kind: 'poke' }); b.v = [(R() - .5) * 7, -3 - R() * 3, 0]; b.poked = true; S.b = b; S.phase = 'fly'; S.t = 0; s.st = 'carry'; s.stopDir = s.x > 0 ? -1 : 1; S.g.react = null;
    snd.tone(.1, 330, .08, { type: 'triangle' }); snd.noise(.1, 700, .1); if (U.net && local(shooter()) && o.send) o.send({ k: 'poked', n: S.n });
  }
  function resolve(r) {
    const b = S.b; if (r === 'g') { goalT = 3.2; crowdT = 3; flash = Math.max(flash, .8); horn(); } else if (r === 's') { crowdT = Math.max(crowdT, .8); snd.noise(.1, 380, .4, { type: 'bandpass', to: 700 }); }
    const held = !!(b && b.held); if (!on()) { S.phase = 'show'; S.t = 0; S.res = r; return; }
    if (U.net && !local(shooter())) { S.mine = r; S.phase = 'wait'; if (S.heard) { const h = S.heard; S.heard = null; result(h.r, h.held); } return; } result(r, held);
  }
  function horn() { for (const [f, v] of [[98, .1], [123.5, .08], [147, .08], [196, .05]]) snd.tone(v, f, 1.9, { type: 'sawtooth', atk: .04 }); snd.noise(.14, 900, 2.6, { type: 'bandpass', atk: .3, to: 1300 }); }
  // ---- time
  let gJ = null;
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); crowdT = Math.max(0, crowdT - dt); goalT = Math.max(0, goalT - dt);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; const s = S.sk; if (s.glide < .5) s.ph += (Math.round(s.ph) - s.ph) * .5; }
    if (m.onDrop) { flash = 1; crowdT = Math.max(crowdT, 1.2); snd.noise(.06, 700, 1.4, { type: 'bandpass', to: 1100, atk: .25 }); }
    for (const p of spray) { p.t += dt; p.v[2] -= GR * dt; for (let i = 0; i < 3; i++) p.p[i] += p.v[i] * dt; if (p.p[2] < .005) { p.p[2] = .005; p.v = [p.v[0] * .3, p.v[1] * .3, 0]; } } spray = spray.filter(p => p.t < 1.4); if (spray.length > 140) spray.splice(0, spray.length - 140);
    trails = trails.filter(p => time - p[3] < 7);
    if (U.open() && on()) { gJ = goalieAt(S.g, S.cl.sz); return; } S.t += dt;
    if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { setup(); S.phase = 'carry'; S.t = 0; } }
    else if (S.phase === 'ready' && S.t > 1.0) { S.phase = 'carry'; S.t = 0; hint(); }
    skate(dt); guard(dt); gJ = goalieAt(S.g, S.cl.sz);
    trailT -= dt; if (trailT <= 0 && S.sk.v > 1) { trailT = .045; const j = skaterAt(S.sk); for (let i = 0; i < 2; i++) if (j.an[i][2] < .12) trails.push([j.an[i][0], j.an[i][1], i, time]); if (trails.length > 300) trails.splice(0, trails.length - 300); }
    if (S.phase === 'fly' && S.b) {
      const b = S.b; let n = 0; while (b.t < S.t && !b.done && n++ < 200) { const was = [b.post, b.touched, b.net > 0, b.held]; step(b, b.poked ? null : () => gJ);
        if (b.post && !was[0]) { snd.tone(.14, 1046, .8, { type: 'triangle' }); snd.tone(.07, 1568, .6, { type: 'triangle' }); }
        if (b.touched && !was[1]) { const k = b.hitK; if (k === 'glove' || b.held) snd.noise(.16, 300, .14, { type: 'lowpass', to: 120 }); else snd.noise(.14, k === 'stick' ? 1400 : 520, .1, { type: k === 'stick' ? 'bandpass' : 'lowpass', to: 200 }); }
        if (b.net > 0 && !was[2]) snd.noise(.07, 2600, .3, { type: 'highpass', to: 1400 }); }
      if (b.done) resolve(b.poked ? 'k' : outcome(b));
    }
    else if (S.phase === 'show' && S.t > 2.1) { if (on()) next(); else { S.phase = 'free'; S.auto = .8 + R(); } }
    else if (S.phase === 'wait' && S.t > 6 && S.mine) { const r = S.mine; S.mine = null; result(r); }
  }
  // ---- the view: everything from the skater to over the net while he comes in, pushing in toward the net as he nears it
  function look(m, dt) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, top = I.t + (on2 ? 66 : 4), bot = I.b + (on2 ? 10 : 4), h = Hh - top - bot, up = Hh > W * 1.05, sMin = Math.max(W / (2 * CAM.tx), Hh / (2 * CAM.ty)) * 1.002;
    const s0 = S.sk, coming = ['carry', 'ready', 'free'].includes(S.phase), fy = coming ? s0.y : Math.min(-3.4, S.camY == null ? s0.y : S.camY + 2), a = RM.pic(s0.x * .5, Math.min(fy, -3.2) - (up ? 1.6 : 1.1), 0), b = RM.pic(0, 0, up ? 3.8 : 2.6);
    const s = clamp(h / (b[1] - a[1]), sMin, sMin * 1.8), mid = (a[1] + b[1]) / 2, fu = mix(RM.pic(s0.x, s0.y, .5)[0], 0, coming ? .55 : .8);
    const over = (b[1] - a[1]) * s - h, want = { s, cx: W / 2 - s * fu, cy: over > 0 ? top + s * b[1] - over * .12 : top + h / 2 + s * mid }; if (!cam || !dt) cam = want;
    const r = 1 - Math.exp(-(dt || .016) * (coming ? 4 : 2.2)); cam = { s: mix(cam.s, want.s, r), cx: mix(cam.cx, want.cx, r), cy: mix(cam.cy, want.cy, r) };
    const sc = Math.max(sMin, cam.s), cx = clamp(cam.cx, W - sc * CAM.tx, sc * CAM.tx), cy = clamp(cam.cy, Hh - sc * CAM.ty, sc * CAM.ty); RM.look(sc * (1 + .003 * (m.kick || 0)), cx, cy, 0);
  }
  // ---- the picture
  const L1 = ND, L2 = Math.hypot(NB - ND, BZ), NX = 26, NV = 14;
  const prof = v => { const s = v * (L1 + L2); if (s <= L1) return [s, BZ - .04 * s / L1, 0, 1]; const u = (s - L1) / L2; return [mix(ND, NB, u), mix(BZ - .04, .02, u), NN[1], NN[2]]; };
  function give(x, y, z) {   /* how far the net is pushed out at a point: the puck in it, and the ripple after */
    const b = S.b; if (!b || !b.goal || !b.netAt) return 0; const p = b.p, r = Math.hypot(x - p[0], y - p[1], z - p[2]), pen = Math.max(0, ((p[1] - ND) * BZ + (p[2] - BZ) * (NB - ND)) / L2 + PK, Math.abs(p[0]) - netW(p[1]) + PK);
    let d = pen * Math.exp(-r * r / .06); const tau = b.t - b.netT, q = Math.hypot(x - b.netAt[0], y - b.netAt[1], z - b.netAt[2]); if (tau > 0) d += .035 * Math.min(1, b.net * 6) * Math.exp(-tau * 2.5) * Math.sin(14 * q - 24 * tau) * Math.exp(-q * 1.5); return d;
  }
  let nl = 0; const ln = (a, c, al) => { G.line(a[0], a[1], c[0], c[1], .5, .5, [.88, .9, .92], al, 'line', 0); if (++nl > 1400) { G.flush(); nl = 0; } };
  function drawNet() {
    nl = 0; const pts = []; for (let j = 0; j <= NV; j++) { const [y, z, ny, nz] = prof(j / NV), w = netW(y), row = []; for (let i = 0; i <= NX; i++) { const x = (-1 + 2 * i / NX) * w, d = give(x, y, z); row.push(G.at(x, y + ny * d, z + nz * d)); } pts.push(row); }
    for (let j = 0; j <= NV; j++) for (let i = 0; i < NX; i++) ln(pts[j][i], pts[j][i + 1], .5);
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NV; j++) ln(pts[j][i], pts[j + 1][i], .45);
    for (const s of [-1, 1]) {   /* the side nets */
      const topZ = y => y < ND ? BZ - .04 * y / ND : (BZ - .04) * (NB - y) / (NB - ND), P = (y, z) => { const w = netW(y), d = give(s * w, y, z); return G.at(s * (w + d), y, z); };
      for (let y = .1; y < NB - .03; y += .1) { const tz = topZ(y); let a = P(y, .02); for (let k = 1; k <= 6; k++) { const c = P(y, tz * k / 6); ln(a, c, .32); a = c; } }
      for (let z = .1; z < BZ - .04; z += .1) { const ye = ND + (BZ - z) / BZ * 0 + (NB - ND) * (1 - z / BZ); let a = P(0, z); for (let k = 1; k <= 5; k++) { const c = P(ye * k / 5, z); ln(a, c, .32); a = c; } }
    }
    G.flush(); nl = 0;
  }
  const mir = M => { const o = M.slice(); o[2] = -o[2]; o[6] = -o[6]; o[10] = -o[10]; o[14] = -o[14]; return o; };
  let RF = false, AL = 1; const D = (m, M, col, sh = .5, o2) => G.draw(m, RF ? mir(M) : M, { tint: col, shine: sh, al: AL, ...o2 });
  const BLK = [.025, .025, .03], STEEL = [.75, .77, .8], TAPE = [.85, .85, .82];
  function stick(top, heel, h, c, goalie) {
    const sd = V.norm(V.cross(V.sub(heel, top), [0, 0, 1])), bd = V.norm([h[0] - h[1] * .7, h[1] + h[0] * .7, 0]);
    if (goalie) { const pt = add(heel, V.norm(V.sub(top, heel)), .55); D(M.shaft, span(top, pt, sd), BLK, .6); D(M.paddle, span(heel, pt, sd), BLK, .6); D(M.gblade, pose(heel, frame([1, 0, 0], [0, 0, 1])), TAPE, .3); return; }
    D(M.shaft, span(top, heel, sd), BLK, .7); D(M.shaft, span(top, add(top, V.norm(V.sub(heel, top)), .1), sd, 1.15), TAPE, .3); D(M.blade, pose(heel, frame(bd, V.cross(bd, [0, 0, 1]))), TAPE, .35);
  }
  function skate2(an, kn, F, L, k = 1) { const f = V.norm(add(F, V.sub(an, kn), .2)); D(M.boot, pose(add(add(an, f, .04 * k), [0, 0, -.01]), frame(f, L), k), BLK, .8); const heel = add(add(an, f, -.08 * k), [0, 0, -.05 * k]); heel[2] = Math.max(.004, heel[2]); D(M.runner, span(heel, add(heel, [f[0], f[1], 0], .28 * k), L), STEEL, 1); }
  const SEG = { a: [0, 1, 1, 1], b: [1, 1, 1, .5], c: [1, .5, 1, 0], d: [1, 0, 0, 0], e: [0, 0, 0, .5], f: [0, .5, 0, 1], g: [0, .5, 1, .5] }, DIG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  /** the number on his back, in the second color: strokes on the jersey, hidden when he turns his back away */
  function backNumber(j, n, col) {
    const y = V.cross(j.A, j.L), o = add(add(j.pel, j.A, .14), y, -.155), toCam = V.sub(CAM.eye, o); if (V.dot(toCam, y) > -.5) return;
    const ds = String(n).split(''), W = ds.length * .4 + (ds.length - 1) * .14, P = (u, v) => G.at(...add(add(o, j.L, (u - W / 2) * .2), j.A, v * .2)), q = G.at(...o), w = Math.max(.8, RM.s * .022 / q[3]);
    ds.forEach((d, k) => { for (const sg of DIG[+d]) { const [u0, v0, u1, v1] = SEG[sg], x0 = k * .54, a = P(x0 + u0 * .4, v0), b = P(x0 + u1 * .4, v1); G.line(a[0], a[1], b[0], b[1], w, w, col, .95, 'line', 0); } });
  }
  function skaterFig(j, c) {
    const up = frame(j.A, j.L), fr = (a, b) => frame(V.sub(b, a), j.L);
    D(M.torso, pose(j.pel, up), c.jersey, .45); D(M.hem, pose(j.pel, up), c.trim, .45);
    D(M.pants, pose(j.pel, up), c.pants, .35); D(M.head, pose(add(add(j.head, j.A, -.02), j.F, .02), up), c.skin, .4); D(M.helmet, pose(j.head, up), c.helmet, .9);
    for (let i = 0; i < 2; i++) {
      D(M.ua, pose(j.sh[i], fr(j.sh[i], j.el[i])), c.jersey, .45); D(M.fa, pose(j.el[i], fr(j.el[i], j.ha[i])), c.jersey, .45); D(M.cuff, pose(j.el[i], fr(j.el[i], j.ha[i])), c.trim, .45); D(M.glove, pose(j.ha[i], fr(j.el[i], j.ha[i])), c.glove, .5);
      D(M.th, pose(j.hip[i], fr(j.hip[i], j.kn[i])), c.pants, .35); D(M.lower, pose(j.kn[i], fr(j.kn[i], j.an[i])), c.sock, .35); D(M.sband, pose(j.kn[i], fr(j.kn[i], j.an[i])), c.trim, .35); skate2(j.an[i], j.kn[i], j.F, j.L);
    }
    stick(j.top, j.blade, j.h, c, false);
  }
  function goalieFig(j, c) {
    const z = j.sz, up = frame(j.A, j.L), fr = (a, b) => frame(V.sub(b, a), j.L);
    D(M.gtorso, pose(j.pel, up, z), c.jersey, .45); D(M.pants, pose(j.pel, up, z * 1.18), c.pants, .35); D(M.mask, pose(j.head, up, z), c.mask, 1.1); D(M.cage, pose(j.head, up, z), c.cage, 1.2);
    for (let i = 0; i < 2; i++) {
      D(M.gua, pose(j.sh[i], fr(j.sh[i], j.el[i]), z), c.jersey, .45); D(M.gua, pose(j.el[i], fr(j.el[i], j.ha[i]), z * .9), c.jersey, .45); D(M.th, pose(j.hip[i], fr(j.hip[i], j.kn[i]), z * 1.3), c.pants, .35);
      const kt = add(j.kn[i], V.norm(V.sub(j.kn[i], j.an[i])), .12 * z), d = V.sub(j.an[i], kt), sd = V.norm(V.cross(d, [0, -1, 0]));
      D(M.pad, span(kt, j.an[i], sd, z), c.pad, .5); D(M.padband, span(add(kt, d, .3), add(kt, d, .42), sd, z), c.band, .5); skate2(j.an[i], j.kn[i], [0, -1, 0], j.L, z);
    }
    const ad = V.norm(V.sub(j.ha[1], j.el[1])); D(M.catcher, pose(add(j.ha[1], ad, .04), frame(ad, [0, -1, 0]), z), c.trim, .5);
    D(M.blocker, pose(add(j.ha[0], [0, -.03, -.17 * z]), frame([0, 0, 1], [1, 0, 0]), z), c.pad, .5); D(M.glove, pose(j.ha[0], fr(j.el[0], j.ha[0]), z), c.trim, .5);
    stick(j.ha[0], j.blade, [0, -1, 0], c, true);
  }
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, gl = goalT > 0 && goalTex.ok, beacon = gl ? .55 + .45 * Math.abs(Math.sin(time * 6.5)) : 0;
    const gv = gl ? .3 + .15 * k + .5 * beacon * Math.min(1, goalT) : .26 + .3 * k + .12 * (m.bass || 0) + .7 * flash + .3 * Math.min(1, crowdT);
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: gl ? goalTex : glow, glow: gv, lamp: .03 * k + .07 * flash, nearTex: near, near: 1, X: NEAR });
    const sj = skaterAt(S.sk), gj = gJ || goalieAt(S.g, S.cl.sz), b = S.b, bp = b ? b.p : S.sk.pk;
    for (let i = 1; i < trails.length; i++) { const p = trails[i]; let q = null; for (let k2 = i - 1; k2 >= Math.max(0, i - 3); k2--) if (trails[k2][2] === p[2]) { q = trails[k2]; break; } if (!q || p[3] - q[3] > .2) continue; const a = G.at(q[0], q[1], .001), c = G.at(p[0], p[1], .001), f = clamp(1 - (time - p[3]) / 7, 0, 1); G.line(a[0], a[1], c[0], c[1], .7, .7, [.82, .88, .95], .35 * f, 'line', 0); }
    G.flat(sj.pel[0], sj.pel[1] + .05, .002, .42, .3, [0, 0, 0], .3); G.flat(gj.pel[0], gj.pel[1] + .05, .002, .5 + .3 * gj.b, .32, [0, 0, 0], .3);
    if (!(b && b.held)) G.flat(bp[0] + .01, bp[1] + .02, .002, PK * 1.3 * (1 + bp[2] * .4), PK * 1.1 * (1 + bp[2] * .4), [0, 0, 0], .55 / (1 + bp[2] * 2));
    for (const p of spray) { const q = G.at(...p.p), r = Math.max(.6, 2.2 * G.H / q[3] * .006); G.spot(q[0], q[1], r, r, [.92, .95, 1], .8 * clamp(1 - p.t / 1.4, 0, 1), 'disc', 0); }
    G.flush(); drawNet();
    G.lights = [[.1, -.35, 1, -1, [1.5, 1.52, 1.6]], [-.6, -.5, .55, -1, [.55, .55, .6]], [.5, .4, .5, -1, [.35, .36, .4]], [0, -1, -.15, -1, [.3, .32, .36]]]; G.sky = [.2, .22, .27]; G.gnd = [.42, .45, .5]; G.solid();
    for (const s of [-1, 1]) G.draw(M.post, pose([s * PX, 0, 0], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(M.bar, pose([-PX, 0, BZ], qAxis(0, 1, 0, Math.PI / 2)), { al: 0, deep: true });
    const sh = sideOf(), ks = U.who.length < 2 ? 1 : 1 - sh, kc = kit(ks, S.faces[ks]), sc = kit(sh, S.faces[sh] + 1);
    RF = true; AL = .03; goalieFig(gj, kc); skaterFig(sj, sc); RF = false; AL = 1; goalieFig(gj, kc); skaterFig(sj, sc); G.flush(); backNumber(sj, S.num || 17, sc.trim.map(v => Math.pow(v, 1 / 2.2)));
    const pq = b ? qAxis(Math.cos(b.a), Math.sin(b.a), 0, b.tumble * Math.sin(b.t * 40) * .9) : [0, 0, 0, 1]; G.draw(M.puck, pose(bp, pq, 1.25), { shine: .5 });
    G.flush();
    if (aim && S.phase === 'carry' && S.sk.st === 'wind') { const p = G.at(aim.x, 0, aim.z); G.spot(p[0], p[1], 17, 17, [.02, .03, .05], .5, 'ring', 0); G.spot(p[0], p[1], 15, 15, [1, .82, .3], .95, 'ring', 0); G.spot(p[0], p[1], 3.5, 3.5, [1, .82, .3], .95, 'disc', 0); G.flush(); }
  }
  // ---- your hands: drag to deke, flick up to shoot, pull back for a slapshot; in goal slide, tap, swipe
  const cv = U.cv, now = () => performance.now() / 1000; let drag = null, gdrag = null, aim = null; const keys = { gl: 0, gr: 0 };
  const canShoot = () => on() && !U.open() && local(shooter()) && S.phase === 'carry', canKeep = () => on() && !U.open() && local(keeper()) && ['ready', 'carry'].includes(S.phase);
  const wx = (X, Y, y) => RM.hit(X, Y, [0, 1, 0], y)[0];
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), sh = canShoot(), kp = canKeep(); if (!sh && !kp) return;
    const split = mix(G.at(S.g.x, S.g.y, 0)[1], G.at(S.sk.x, S.sk.y, 1.6)[1], .5), cap = () => { try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } };
    if (sh && !drag && (!kp || y > split)) { drag = { id: e.pointerId, x0: x, y0: y, tx0: S.sk.tx, w0: wx(x, y, S.sk.y), pts: [[x, y, now()]], wind: false }; cap(); }
    else if (kp && !gdrag) { gdrag = { id: e.pointerId, x0: x, y0: y, t0: now(), tx0: S.g.tx, w0: wx(x, y, S.g.y), pts: [[x, y, now()]], moved: 0 }; cap(); }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = U.spot(e);
    if (drag && e.pointerId === drag.id) {
      const d = drag, s = S.sk, dx = x - d.x0, dy = y - d.y0; d.pts.push([x, y, now()]); if (d.pts.length > 60) d.pts.splice(1, 1); if (!canShoot()) return;
      if (!d.wind && dy > 42 && dy > Math.abs(dx) * 1.1) { d.wind = true; s.st = 'wind'; s.w = 0; snd.noise(.03, 1500, .2, { to: 800 }); }
      if (d.wind) { if (dy < 18) { d.wind = false; s.st = 'carry'; aim = null; d.x0 = x; d.w0 = wx(x, y, s.y); d.tx0 = s.tx; return; } aim = { x: clamp(-dx / 75 * .5, -1.15, 1.15), z: clamp((dy - 42) / 150, 0, 1) * 1.25 + .05 }; }
      else s.tx = clamp(d.tx0 + (wx(x, y, s.y) - d.w0) * 1.25, -3.2, 3.2);
    }
    if (gdrag && e.pointerId === gdrag.id) { const d = gdrag; d.moved = Math.max(d.moved, Math.hypot(x - d.x0, y - d.y0)); d.pts.push([x, y, now()]); if (d.pts.length > 60) d.pts.splice(1, 1); if (canKeep() && !S.g.commit) S.g.tx = clamp(d.tx0 + (wx(x, y, S.g.y) - d.w0) * 1.1, -1.5, 1.5); }
  });
  const recent = (P, ms) => { const e = P[P.length - 1]; let i = P.length - 1; while (i > 0 && e[2] - P[i - 1][2] < ms) i--; return [P[i], e, Math.max(.016, e[2] - P[i][2])]; };
  const letGo = e => {
    const [x, y] = U.spot(e), ok = e.type === 'pointerup';
    if (drag && e.pointerId === drag.id) {
      const d = drag, s = S.sk; drag = null; d.pts.push([x, y, now()]); if (!canShoot()) { aim = null; return; }
      if (d.wind) { const a = aim || { x: 0, z: .5 }; aim = null; if (ok && s.w > .25) shoot({ x: a.x + gauss() * .09 * (1.4 - s.w), z: Math.max(.02, a.z + gauss() * .07), v: (20 + 7 * s.w) * S.cl.pace, kind: 'slap' }); else { s.st = 'carry'; s.w = 0; } return; }
      const [a, b, t] = recent(d.pts, .12), vy = (a[1] - b[1]) / t; if (!ok || vy < 420 || a[1] - b[1] < 22) return;
      const n0 = G.at(-GW, 0, 0), n1 = G.at(GW, 0, GH), mx = (n1[0] - n0[0]) * .35, my = (n0[1] - n1[1]) * .35; let tx, tz;
      if (y < n0[1] + my) { const h = RM.hit(x, Math.max(y, n1[1] - my * 1.5), [0, 1, 0], 0); tx = h[0]; tz = h[2]; }
      else { const gy = G.at(0, 0, .5)[1], X = b[0] + (b[0] - a[0]) * (gy - b[1]) / Math.min(-1, b[1] - a[1]); tx = wx(X, gy, 0); tz = clamp((vy - 420) / 1800, 0, 1) * .9 + .04; }
      shoot({ x: clamp(tx, -2.5, 2.5), z: clamp(tz, .02, 2.2), v: (16 + 5 * clamp(vy / 2400, 0, 1)) * S.cl.pace, kind: 'wrist' });
    }
    if (gdrag && e.pointerId === gdrag.id) {
      const d = gdrag; gdrag = null; d.pts.push([x, y, now()]); if (!ok || !canKeep()) return; const g = S.g;
      if (d.moved < 12 && now() - d.t0 < .35) { if (g.bfT > .5) { g.bfT = 0; g.bfHold = 0; } else { g.bfT = 1; g.bfHold = 1.2; } snd.noise(.04, 600, .1, { to: 300 }); return; }
      const [a, b, t] = recent(d.pts, .14); if ((b[1] - a[1]) / t > 550 && b[1] - a[1] > 28) poke(S.sk.pk);
    }
  };
  cv.addEventListener('pointerup', letGo); cv.addEventListener('pointercancel', letGo);
  function key(e) {
    const sh = canShoot(), kp = canKeep(), k = e.key, both = sh && kp;
    if (sh) {
      const s = S.sk; if (k === 'ArrowLeft' || k === 'ArrowRight') { s.tx = clamp(s.tx + (k === 'ArrowLeft' ? -.35 : .35), -3.2, 3.2); return true; }
      if ((k === 'ArrowUp' || k === 'w' || k === 'Enter') && !e.repeat) { shoot(cpuAim('wrist', { acc: .06, plan: 1 })); return true; }
      if (k === ' ' && !e.repeat) { if (s.st !== 'wind') { s.st = 'wind'; s.w = 0; s.keyWind = true; } return true; }
    }
    if (kp) {
      const g = S.g, m = both ? { j: -1, l: 1, k: 'b', i: 'p', J: -1, L: 1, K: 'b', I: 'p' }[k] : { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 'b', ArrowUp: 'p', ' ': 'b' }[k]; if (m == null) return false;
      if (m === 'b') { if (!e.repeat) { if (g.bfT > .5) { g.bfT = 0; g.bfHold = 0; } else { g.bfT = 1; g.bfHold = 1.2; } } } else if (m === 'p') { if (!e.repeat) poke(S.sk.pk); } else g.tx = clamp(g.tx + m * .22, -1.5, 1.5); return true;
    }
    return false;
  }
  const num = (v, a, b) => clamp(+v || 0, a, b);
  function hear(m) {
    if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); return; }
    const mine = m.n == null || (m.n | 0) === S.n;
    if (m.k === 'sk' && shooter().far && mine) { S.far = { x: num(m.x, -6, 6), y: num(m.y, -30, 2), w: num(m.w, 0, 1) }; if (S.phase === 'ready') { S.phase = 'carry'; S.t = 0; } }
    else if (m.k === 'shot' && m.s && shooter().far && mine && ['ready', 'carry', 'done', 'fly'].includes(S.phase) && !(S.b && !S.b.poked)) { const s = m.s, p0 = Array.isArray(s.p0) ? s.p0 : S.sk.pk; S.sk.pk = [num(p0[0], -8, 8), num(p0[1], -30, 0), num(p0[2], PT, 2)]; S.phase = 'carry'; fire({ p0: S.sk.pk.slice(), x: num(s.x, -4, 4), z: num(s.z, 0, 3), v: num(s.v, 5, 40), kind: s.kind === 'slap' ? 'slap' : 'wrist' }); }
    else if (m.k === 'gk' && keeper().far && mine) S.gfar = { x: num(m.x, -1.6, 1.6), bf: m.bf ? 1 : 0 };
    else if (m.k === 'poke' && keeper().far && mine && Array.isArray(m.to)) poke([num(m.to[0], -8, 8), num(m.to[1], -30, 2)], true);
    else if (m.k === 'poked' && shooter().far && mine && S.phase === 'carry') poked();
    else if (m.k === 'res' && shooter().far && mine && 'gspowkt'.includes(m.r)) { const h = { r: m.r, held: !!m.held }; if (S.phase === 'fly' && S.b && !S.b.done) S.heard = h; else { S.mine = null; result(h.r, h.held); } }
  }
  return U.api({ T: { get S() { return S; }, CHL, shoot, cpuAim, poke, goalieAt, skaterAt, get time() { return time; }, hear, set cam(v) { cam = v; } }, state, hear,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, 0); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Shootout;
