'use strict';
/* The hockey shootout, for the Games tab. games/shootout-base.jpg is the rendered arena at night, seen from high over the blue line; -glow.jpg its lamps, ribbon and suites alone (they breathe with the music), -goal.jpg the same with the goal light
   burning, -near.jpg the goal end sharper, -mask.jpg where the home colors go. The skater, the goalie, the puck and the net are live.
   Shooting: your skater carries the puck in from the blue line. Drag left and right to deke (the goalie follows, and on the easier
   levels he bites), flick up toward the net for a wrist shot, or pull back and let go for a slapshot. In goal: slide your finger to
   follow the skater, tap to drop into the butterfly, swipe down at him to poke check. Five shooters each, then sudden death: against the
   computer, two people on this phone, or a friend at the party; or alone, beating the goalie as many times in a row as you can.
   Needs games/parlor.js. x right, y toward the net, z up; meters, as in loudbox-2/games3d/shootout.py. */
const Shootout = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qRot, globe, lathe, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -19, 6], at: [0, 0, .3], up: [0, 0, 1], tx: .62, ty: .58 }, NEAR = [.08852, .2795, .82297, .34282];
const GW = .915, GH = 1.22, PR = .03, PX = GW + PR, BZ = GH + PR, ND = .45, NB = 1.05, PK = .038, PT = .0127, BL = -19.5, YE = 3.35, GR = 9.81, H = 1 / 240, LAST = -2.5;
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let EACH = 5; const MODES = [['classic', 'Shootout', 'Five shooters each, then sudden death'], ['jelly', 'Jelly goalie', 'It swallows soft shots and keeps growing. Hit it hard, then go round', 'here'], ['time', 'One-timers', 'The puck slides across on the beat. Let go as it gets to you', 'here'], ['birds', 'Penguin crossing', 'They cross in front of the net on their bellies. Mind the penguins', 'here'], ['bump', 'Bumper ice', 'A point for every bumper it hits. Double if it then goes in', 'here']];
const HOW = { goal: 'Skate in alone on the goalie. When you cut across he goes with you, so shoot back at the side you came from.',
  keys: [['← →', 'Skate left and right (A D too)'], ['Hold Space', 'Wind up. Let go in the gold'], ['← → ↑ ↓', 'While you wind up: pick a corner'], ['← →', 'In goal: slide'], ['↓', 'In goal: drop into the butterfly'], ['↑', 'In goal: poke check']],
  mouse: [['Point', 'He skates that way, and shoots where you point'], ['Hold and let go', 'Wind up. Let go in the gold'], ['Move', 'In goal: slide'], ['Click', 'In goal: drop into the butterfly'], ['Right click', 'In goal: poke check']],
  touch: [['Drag left and right', 'Skate. The goalie follows', 'drag'], ['Flick up at the net', 'Wrist shot, quick', 'flick'], ['Pull back, let go', 'Slapshot. Slide to aim it', 'pull'], ['Slide', 'In goal: move', 'drag'], ['Tap', 'In goal: drop into the butterfly', 'tap'], ['Swipe down', 'In goal: poke check', 'pull']],
  two: { keys: [['W A S D', 'Player 1: skate and aim; in goal A D slide, S drops, W pokes'], ['Space', 'Player 1: hold to shoot; in goal, drop'], ['← → ↑ ↓', 'Player 2: the same'], ['Enter', 'Player 2: hold to shoot; in goal, drop']], touch: [['Shooter: the bottom half', 'Drag to skate, flick up to shoot', 'flick'], ['Goalie: the top half', 'Slide, tap to drop, swipe down to poke', 'drag']] },
  tips: ['Swing wide, cut back, and shoot at the side you came from. Come in straight and he’s set and waiting.', 'He remembers. Do the same thing over and over and he stops falling for it.', 'On his knees he covers the ice, so go high. Standing up, he leaves the bottom corners.', 'A quick tap of the shot is a soft wrister. It’s weaker, but he gets no warning.', 'In goal, stay between the puck and the middle of the net, and drop late.'] };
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
const NC = TEAMS.length; if (typeof League !== 'undefined') TEAMS.push(...League.rows); const LG = nick => typeof League === 'undefined' ? 0 : NC + League.rows.findIndex(r => r.nick === nick);   // our own league after the cities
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
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn, an, blade, b, sz, at: [x, y, ln] };
}
/** the same goalie for the eye: joints to a real body's measure, the hands where the puck finds them */
function goalieBody(j) {
  const { b, sz } = j, [x, y, ln] = j.at, S = p => [x + (p[0] - x) * sz, y + (p[1] - y) * sz, p[2] * sz], pel = add(j.pel, [0, 0, 1], .058 * sz), kn = [-1, 1].map(s => S([x + s * .17 + ln * .1 * (1 - b), y - mix(.26, .3, b), mix(.46, .14, b)])), an = [-1, 1].map(s => S([x + s * mix(.31, .74, b) + ln * .06 * (1 - b), y + mix(-.02, .1, b), .121]));
  const q = body(pel, j.A, j.L, j.F, j.ha, an, j.F, sz); q.kn = kn; q.hip = [-1, 1].map(s => add(pel, j.L, s * .12 * sz)); q.blade = j.blade; q.b = b; q.sz = sz; return q;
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
  const yay = s.yay || 0, sad = s.sad || 0, pel = [s.x, s.y, .85 - .05 * s.dip - bob - .08 * s.stop + .06 * yay], A = V.norm(add(add(up, h, (.95 - .5 * s.stop) * (1 - .8 * yay) + .35 * sad), lat, (s.tilt || 0) * (1 - yay))), g0 = [pel[0], pel[1], .122];
  const foot = i => {
    const sg = i ? 1 : -1, u = ((s.ph / 2 + i * .5) % 1 + 1) % 1; let p;
    if (u < .62) { const k = u / .62; p = add(add(g0, lat, sg * (.14 + .24 * k)), h, .08 - .55 * k); } else { const k = (u - .62) / .38; p = add(add(g0, lat, sg * (.38 - .24 * k)), h, -.47 + .55 * k); p[2] += .12 * Math.sin(Math.PI * k); }
    p = at(p, add(add(g0, lat, sg * .17), h, -.04), s.glide); return at(p, add(add(g0, lat, sg * .24 + .1), h, sg * .12), s.stop);
  };
  const T0 = add(add(add(pel, up, .12), h, .36), lat, -.14), ice = add(add(pel, h, .8), lat, .32), lost = Math.hypot(s.pk[0] - ice[0], s.pk[1] - ice[1]) > .95, heel = add(add(lost ? ice : s.pk, h, -.05), lat, -.06); heel[2] = .02; let T = T0, Bp = heel;
  if (s.st === 'wind') { const w = ease(clamp(s.w, 0, 1)); Bp = at(heel, add(add(add(pel, lat, .55), h, -.5), up, .15 + .9 * w), w); T = at(T0, add(add(add(pel, up, .32), h, .12), lat, .05), w); }
  else if (s.st === 'shot') {
    const k = ease(clamp(s.sT / (s.kind === 'slap' ? .22 : .2), 0, 1)), fin = s.kind === 'slap' ? add(add(add(pel, h, .7), up, .95), lat, -.25) : add(add(add(pel, h, .95), up, .5), lat, -.05);
    const from = s.kind === 'slap' ? add(add(add(pel, lat, .55), h, -.5), up, 1.0) : heel, hit = add(add(pel, h, .45), lat, .35); hit[2] = .03;
    Bp = s.kind === 'slap' ? (k < .35 ? at(from, hit, ease(k / .35)) : at(hit, fin, ease((k - .35) / .65))) : at(from, fin, k); T = at(T0, add(add(add(pel, up, .3), h, .45), lat, .1), k);
  }
  if (yay) { T = at(T, add(add(add(pel, up, 1.12), h, .22), lat, -.12), yay); Bp = at(Bp, add(add(add(pel, up, 1.72), h, .1), lat, 1.12), yay); } if (sad) { T = at(T, add(add(add(pel, up, .16), h, .4), lat, -.1), sad); const q = add(add([pel[0], pel[1], .03], h, .95), lat, .34); Bp = at(Bp, q, sad); }
  const j = body(pel, A, lat, h, [T, at(T, Bp, yay ? mix(.42, .3, yay) : .42)], [foot(0), foot(1)], h, 1, i => add(add([0, 0, -1], lat, i ? .8 : -.8), h, -.35)); j.top = T; j.blade = Bp; j.h = h; j.lat = lat; return j;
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
function step(b, gj, more) {
  if (b.done) return; b.t += H; const v = b.v, p = b.p;
  if (b.held) { const j = gj(b.t); b.p = add(j.ha[1], [0, -1, 0], .06); b.v = [0, 0, 0]; if (b.t - b.heldAt > .7) b.done = true; return; }
  if (more && more(b)) return;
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
  if (b.goal ? b.t - b.goalAt > 1.2 : b.out ? b.t > 1.6 : b.rest > .3 || b.t > (b.long || 3)) b.done = true;
}
const outcome = b => b.goal ? 'g' : b.poked ? 'k' : b.touched || b.held ? 's' : b.post ? 'p' : b.out === 'over' ? 'o' : b.out ? 'w' : 's';
const WORDS = { g: 'Goal!', s: 'Saved!', p: 'Off the post', o: 'Over the net', w: 'Wide', k: 'Poke checked!', t: 'Out of time' };

/** the bar you hold: how much of it is gold, and what letting go at p gives: [speed, how far off it may stray, kind]. Early is a soft wrist shot; late, he's off balance and it can go anywhere */
const GOLD = [[.5, .82], [.56, .8], [.6, .77], [.63, .76]], swat = (p, [a, b]) => p < a ? [mix(14.5, 23, p / a), mix(.11, .06, p / a), p < .35 ? 'wrist' : 'slap'] : p <= b ? [29.5, .038, 'slap'] : [27, .06 + (p - b) * 2.4, 'slap'];

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = i => U.who[i].you ? 'You won the shootout' : `${U.who[i].name} won the shootout`;
  /* The keys, for one person or two at once. Two here: W A S D and Space are player 1's, the arrows and Enter player 2's, whoever shoots;
     the goalie's are taken here, before the ones that shoot hear of them. */
  const held = new Set(), HAND = { a: [0, -1, 0], d: [0, 1, 0], w: [0, 0, 1], s: [0, 0, -1], ' ': [0], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0], ArrowUp: [1, 0, 1], ArrowDown: [1, 0, -1], Enter: [1] };
  const keyOf = e => e.key.length === 1 ? e.key.toLowerCase() : e.key, onKeys = e => { const k = keyOf(e), h = HAND[k], down = e.type === 'keydown'; if (!h) return; if (down) held.add(k); else held.delete(k);
    if (!here() || U.open() || h[0] === S.turn || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return; e.preventDefault(); e.stopImmediatePropagation(); if (down && !e.repeat) mind(k); };
  const noKeys = () => held.clear(), offKeys = () => { removeEventListener('keydown', onKeys, true); removeEventListener('keyup', onKeys, true); removeEventListener('blur', noKeys); }; addEventListener('keydown', onKeys, true); addEventListener('keyup', onKeys, true); addEventListener('blur', noKeys);
  /** the way the keys are held: which hand (0 the letters, 1 the arrows), or either */
  const way = h => { let x = 0, z = 0; for (const k of held) { const q = HAND[k]; if (q.length < 3 || h != null && q[0] !== h) continue; x += q[1]; z += q[2]; } return [clamp(x, -1, 1), clamp(z, -1, 1)]; };
  const U = table(o, { id: 'shootout', short: q => { EACH = q ? 3 : 5; }, name: 'Hockey shootout', modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), get pad() { return here() ? { 12: 'w', 13: 's', 14: 'a', 15: 'd', 0: ' ', 1: ' ' } : {}; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Enter' }, challenge: 'Easy has a slower, smaller goalie who bites on dekes, and more time to make your move; Hard goalies read your dekes and skaters come in faster; Pro goalies are big and quick, poke check sooner, and the windows are small.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looks: TEAMS, look0: String(LG('Yaks')), league: true, menu: d => teamMenu(d),
    cpu: 'A shootout against the computer, five shooters each:', solo: 'By yourself, for your best', two: 'Two players here: one shoots, one in goal', friend: true,
    colors: { pt1: '#F2F6FA', pt2: '#B4C2D2', pbg: '10,14,24', pac: '#6FC3FF', pon: '#04121E' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) { const v = tens() ? S.goals[0] : S.streak; return `<p>${v} ${run() === 'bump' ? 'points' : tens() ? 'goals' : 'in a row'}${v >= S.best && v ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; } const w = S.win; return `<p>${w < 0 ? 'A draw' : won(w)}, ${S.goals[w < 0 ? 0 : w]} to ${S.goals[w < 0 ? 1 : 1 - w]}.</p>`; } }); if (!U) { offKeys(); return null; }
  const st = document.createElement('style'); st.textContent = '.parlor.shootout{--sy:calc(var(--it,0px) + 98px)}.shootout .pl small{font-variant-numeric:tabular-nums;letter-spacing:.06em}@media (min-aspect-ratio:1/1){.shootout .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(300px,32%);text-align:left}}@media (max-aspect-ratio:1/1){.shootout .ht{bottom:calc(var(--ib,0px) + 68px);max-width:calc(100% - 28px)}}.shootout .gkb{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 14px);min-height:46px;padding:0 18px;border-radius:23px;background:rgba(var(--pbg),.82);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);font-weight:600}'; U.root.append(st);
  const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'gkb'; sw.hidden = true; U.root.insertBefore(sw, U.$('.mn')); sw.addEventListener('pointerdown', e => e.stopPropagation()); sw.addEventListener('click', e => { e.stopPropagation(); swap(!S.gk); });   /* practice: shoot, or keep goal */
  const run = () => U.on() ? U.run : 'classic', tens = () => run() === 'time' || run() === 'bump', here = () => !!U && U.on() && U.mode === 'two' && !U.net, TENS = 10;
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', tex = k => G.texture(B + 'shootout-' + k + '.jpg'), base = tex('base'), glow = tex('glow'), goalTex = tex('goal'), mask = tex('mask'), near = tex('near');
  // ---- the away side's colors: a list like the home side's
  let away = keep.get('shootout-away') || String(LG('Foxes')); if (!TEAMS[away]) away = '1'; League.art(B);
  const teamMenu = d => League.menu(d, U, TEAMS, [{ label: 'Home', title: 'The home side', get: U.look.get, set: v => { U.look.set(v); bar(); }, own: true }, { label: 'Away', title: 'The away side', get: () => away, set: v => { away = v; keep.set('shootout-away', v); bar(); } }]);
  const sideT = i => i ? League.apart(League.pick(TEAMS, away), U.look.now()) : U.look.now(), emOf = i => { const t = sideT(i); return t.em == null ? '' : League.css(t.em); };
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]];
  /** the kit a side wears: 0 home (the arena's colors), 1 away */
  function kit(side, n) {
    const t = sideT(side), c = [lin(t[1]), lin(t[2])], wh = [.8, .8, .78];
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
    shaft: G.mesh(slab(.032, .021, 1, .1)), blade: G.mesh(loft([[.004, .016, -.035, 0, .028], [.008, .03, -.015, 0, .018], [.0075, .036, .05, 0, .016], [.0065, .037, .13, .004, .017], [.006, .036, .2, .013, .018], [.0055, .031, .255, .024, .022], [.004, .018, .283, .031, .026], [.001, .003, .292, .033, .028]], 14)), paddle: G.mesh(slab(.09, .03, 1, .1)), gblade: G.mesh(slab(.016, .09, .38, .3)),
    post: G.mesh(limb(BZ + PR, PR, PR, 12)), bar: G.mesh(limb(2 * PX, PR, PR, 12)),
    puck: G.mesh(lathe([[0, -PT, [.02, .02, .025, .5]], [PK - .003, -PT, [.02, .02, .025, .5]], [PK, -PT + .003, [.03, .03, .035, .6]], [PK, PT - .003, [.03, .03, .035, .6]], [PK - .003, PT, [.02, .02, .025, .45]], [0, PT]], 28))
  };
  // ---- the state of play
  let time = 0, T = .5, lastK = -9, flash = 0, crowdT = 0, goalT = 0, cam = null, trails = [], spray = [], trailT = 0;
  const on = () => U && U.on(), best = k => +keep.get('shootout-best-' + k) || 0;
  const bestKey = () => (run() === 'classic' ? '' : run() + '-') + (on() ? U.challenge : 'normal');
  const newSk = () => ({ x: (R() - .5) * 1.2, y: -12.4, vx: 0, tx: 0, v: 0, yaw: 0, ph: 0, glide: 1, dip: 0, stop: 0, tilt: 0, st: 'carry', w: 0, sT: 0, kind: '', pk: [0, -11.9, PT], pdx: .3, stopDir: 1 });
  const newG = () => ({ x: 0, y: -.7, vx: 0, tx: 0, bf: 0, bfT: 0, bfHold: 0, lean: 0, poke: 0, pokeT: -1, pokeTo: null, pr: 1.8, hand: null, react: null, down: 0, commit: null, read: false, lastDir: 0, set: 0 }); const SET = [[0, 0], [.08, 0], [.34, .08], [.48, .14]]; let lows = [], mem = [];   /* mem: were the last four held shots back against the cut? He learns */
  const fresh = () => ({ gk: false, made: 0, long: 0, ring: [0, .5], span: [0, 0], got: 0, j: null, birds: null, bumps: null, pass: null, turn: 0, n: 0, hist: [[], []], goals: [0, 0], phase: 'free', t: 0, sk: newSk(), g: newG(), b: null, shot: null, res: '', win: -1, streak: 0, auto: 1.2, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(bestKey()), faces: [R() * 4 | 0, R() * 4 | 0], plan: null, far: null, sent: 0 });
  S = fresh();
  /* who shoots and who is in goal: in a shootout they take turns; alone you always shoot; nobody playing, the computer does both */
  const shooter = () => S.gk ? { cpu: 'normal', name: 'The shooter' } : U.who.length < 2 ? (U.who[0] || { cpu: 'normal' }) : U.who[S.turn], keeper = () => S.gk ? U.who[0] : U.who.length < 2 ? { cpu: 'normal', name: 'Goalie' } : U.who[1 - S.turn];
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? (S.gk ? 1 : 0) : S.turn;
  const lvOf = w => LV[w && w.cpu] || LV.normal;
  const dots = i => { const h = S.hist[i], n = Math.max(EACH, h.length); let s = ''; for (let k = 0; k < n; k++) s += k < h.length ? (h[k] === 'g' ? '●' : '○') : '·'; return s; };
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : ''; sw.hidden = !U.free; sw.textContent = S.gk ? 'Take the shots' : 'Keep goal';
    if (U.free) U.bar([{ name: U.who[0].name, big: run() === 'bump' && !S.gk ? S.goals[0] : S.made, small: run() === 'bump' && !S.gk ? `Points from ${S.n} shots` : `${S.gk ? 'Stopped' : 'Scored'}, of ${S.n} · longest run ${S.long}`, on: true }]);
    else if (U.who.length < 2 && tens()) U.bar([{ name: U.who[0].name, big: S.goals[0], small: `Shot ${Math.min(S.n + 1, TENS)} of ${TENS}` + (S.best ? ` · best ${S.best}` : '') + tag, on: true }]);
    else if (U.who.length < 2) U.bar([{ name: U.who[0].name, big: S.streak, small: (S.best ? `In a row · best ${S.best}` : 'In a row') + tag, on: true }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, em: emOf(i), big: S.goals[i], small: dots(i) + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    hint();
  }
  let hinted = 0;
  function hint() {
    if (!on()) return; const sh = shooter(), kp = keeper(), me = local(sh), mk = local(kp); if (!['ready', 'carry'].includes(S.phase) || hinted > 3) return U.hint('');
    if (here() && !U.touch) return U.hint(`${sh.name}: ${S.turn ? 'the arrows and Enter' : 'W A S D and Space'}. ${kp.name}, in goal: ${S.turn ? 'A D slide, S drops, W pokes' : '← → slide, ↓ drops, ↑ pokes'}.`);
    const tm = run() === 'time', a = U.touch ? (tm ? 'Flick up at the net just as the puck gets to your stick.' : 'Drag left and right to deke. Flick up at the net to shoot, or pull back and let go for a slapshot.') : !U.hm ? 'Drag to deke, flick up to shoot, pull back and let go for a slapshot.' : tm ? 'Hold, and let go just as the puck gets to your stick: that’s where the gold is. Point at a corner, or hold the arrows.' : 'Your skater goes where you point (or ← →). Hold and let go in the gold to shoot there; with the keys, pick a corner while you hold Space.';
    const k = U.touch ? 'Slide your finger to move the goalie, tap to drop into the butterfly, swipe down at the skater to poke check.' : 'Move the mouse or hold ← → to slide. Click or ↓ drops into the butterfly, right click or ↑ poke checks.';
    U.hint(me && mk ? `${sh.name}: ${U.touch ? 'drag in the lower half to deke, flick up to shoot.' : 'arrows and Space.'} ${kp.name}: ${U.touch ? 'slide in the upper half, tap for the butterfly, swipe down to poke.' : k}` : me ? a : mk ? k : sh.far ? `${sh.name} is coming in.` : '');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, n: S.n, hist: S.hist.map(h => h.slice()), goals: S.goals.slice(), phase: S.phase === 'over' ? 'over' : 'ready', win: S.win });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.n = clamp(m.n | 0, 0, 999); S.hist = [0, 1].map(i => ((m.hist || [])[i] || []).slice(0, 60).map(r => 'gspowkt'.includes(r) ? r : 's')); S.goals = S.hist.map(h => h.filter(r => r === 'g').length);
    S.win = m.win | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); setup(); bar();
  }
  function start() { S = fresh(); mem = []; lows = []; if (run() === 'jelly') S.j = { k: 1, top: 0, tv: 0, sq: 0, sv: 0, hit: null }; if (run() === 'birds') flock(); if (run() === 'bump') S.bumps = BUMPS.map(([x, y], i) => ({ x, y, i, lit: 0, pop: 0 })); trails = []; spray = []; hinted = 0; S.phase = 'ready'; S.t = 0; setup(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${shooter().you && U.net ? 'You' : shooter().name} to shoot` : U.free ? 'As long as you like' : run() === 'classic' ? 'Beat the goalie' : U.modeName(), 1100); }
  /** practice: change ends */
  function swap(gk) { if (!U.free) return; S.gk = !!gk; S.made = S.n = S.long = S.streak = 0; S.goals = [0, 0]; hinted = 0; setup(); bar(); U.say(S.gk ? 'You’re in goal' : 'You’re shooting', 1100); }
  function stop() { S = fresh(); sw.hidden = true; drag = null; gdrag = null; trails = []; }
  /** a new attempt: the skater on the blue line with the puck, the goalie at the top of his crease */
  function setup() { S.phase = 'ready'; S.t = 0; S.b = null; S.sk = newSk(); S.g = newG(); S.shot = null; S.res = ''; S.heard = null; S.mine = null; S.plan = null; S.camY = null; S.far = null; S.gfar = null; S.num = 2 + (R() * 97 | 0); drag = null; gdrag = null; keys.gl = keys.gr = 0; S.ring = [0, .5]; S.cut = 0; S.late = 0; S.got = 0; S.pass = null; if (run() === 'time') { S.sk.y = -6.4; S.sk.x = 0; } S.sk.pk = puckAt(S.sk); S.span = [S.sk.x, S.sk.x]; if (S.j && U.who.length > 1) S.j.k = Math.min(2.05, 1 + .075 * S.hist[S.turn].length + .07 * S.hist[S.turn].filter(r => r !== 'g').length); }   /* bigger every round, for both */
  function decided() {
    const [a, b] = S.hist, ga = S.goals[0], gb = S.goals[1]; if (run() === 'bump') return a.length === b.length && a.length >= EACH && ga !== gb ? (ga > gb ? 0 : 1) : -1; if (a.length <= EACH && b.length <= EACH) { if (ga + EACH - a.length < gb) return 1; if (gb + EACH - b.length < ga) return 0; if (a.length === EACH && b.length === EACH && ga !== gb) return ga > gb ? 0 : 1; return -1; }
    return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : -1;
  }
  function result(r, held) {   /* the attempt is over, everyone agrees what happened */
    S.res = r; S.phase = 'show'; S.t = 0; if (!on()) return; const bp = run() === 'bump', p = bp ? (r === 'g' ? Math.max(1, S.got * 2) : S.got) : r === 'g' ? 1 : 0, good = S.gk ? r !== 'g' : p > 0;
    if (U.who.length < 2) { S.streak = good ? S.streak + 1 : U.free ? 0 : S.streak; if (good) S.made++; if (S.j && !U.free && !S.gk) S.j.k = Math.min(2.05, S.j.k + .075); S.long = Math.max(S.long, S.streak); S.goals[0] += p; } else { S.hist[S.turn].push(bp ? (p ? 'g' : 's') : r); S.goals[S.turn] += p; } S.n++; if (S.j && r === 's') { S.j.k = Math.min(2.05, S.j.k + .1); S.j.sv = 5; } bar();
    U.say(word(r, p, held), 1500, true); if (U.net && local(shooter()) && o.send) o.send({ k: 'res', r, held: !!held, n: S.n - 1 });
  }
  function next() {
    if (U.net && U.guest) return; if (U.who.length < 2) { if (!U.free && (tens() ? S.n >= TENS : S.res !== 'g')) return over(); setup(); bar(); return; }
    const w = decided(); if (w >= 0) { S.win = w; return over(); } S.turn = 1 - S.turn; setup(); bar(); U.say(`${shooter().you && U.net ? 'You' : shooter().name} to shoot`, 1000); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  /** what just happened, in a word or two */
  const word = (r, p, held) => { const m = run(), b = S.b || {}; if (m === 'bump' && S.got) return r === 'g' ? `In off ${S.got}: ${p}` : `${S.got} bumper${S.got > 1 ? 's' : ''}: ${p}`; if (m === 'jelly') return r === 'g' ? (b.wet ? 'Right through it' : 'Round it') : r === 's' ? 'Swallowed' : r === 'k' ? 'Slurped off your stick' : WORDS[r]; if (r === 'n') return 'A penguin took it'; if (r === 'm') return 'Swung and missed'; if (m === 'birds' && b.bird && r !== 'g') return 'Blocked by a penguin'; return r === 's' && held ? 'Glove save!' : WORDS[r]; };
  function over(heard) {
    S.phase = 'over'; const val = tens() ? S.goals[0] : S.long; if (U.who.length < 2 && val > S.best) { S.best = val; keep.set('shootout-best-' + bestKey(), S.best); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.win < 0 ? 'A draw' : won(S.win), 2600, true); else U.say(tens() ? `${val} ${run() === 'bump' ? 'points' : 'goals'}` : S.streak ? `${S.streak} in a row` : 'None in a row this time', 2000, true);
    setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  // ---- the skater: in from the blue line, strides on the beat, dekes, shoots
  const puckAt = s => { const h = [Math.sin(s.yaw), Math.cos(s.yaw)]; return [s.x + h[1] * s.pdx + h[0] * .55, s.y + h[1] * .55 - h[0] * s.pdx, PT]; };
  const strideP = () => { let p = T; while (p > .62) p /= 2; while (p < .3) p *= 2; return p; };
  function skate(dt) {
    if (S.pass || run() === 'time' && S.phase === 'carry') return feed(dt); const s = S.sk, c = S.cl, carry = S.phase === 'carry', far = on() && !!shooter().far;
    if (far && carry && S.far) { s.tx = S.far.x; s.y = mix(s.y, S.far.y, 1 - Math.exp(-dt * 12)); s.st = S.far.w > .02 ? 'wind' : 'carry'; s.w = S.far.w; }
    if (carry && !far) {
      if (shooter().cpu || !on()) cpuSkate(dt);
      if (S.phase !== 'carry') return; const v = c.sk * (run() === 'bump' ? .6 : 1) * (1 - .22 * Math.min(1, Math.abs(s.vx) / 4)) * (s.st === 'wind' ? .7 : 1) * Math.min(1, .45 + S.t * .9); s.v = mix(s.v, v, 1 - Math.exp(-dt * 3)); s.y += s.v * dt;
      if (s.st === 'wind') s.w = Math.min(1, s.w + dt / .45);
    } else if (!carry) { s.v *= Math.exp(-dt * (s.y > -4.5 ? 3.5 : S.t > .5 ? 1.8 : .5)); s.y += s.v * Math.cos(s.yaw) * dt; s.x += s.v * Math.sin(s.yaw) * dt; }
    if (s.y > S.g.y - .8 && Math.abs(s.x - S.g.x) < 1.4) { s.y = S.g.y - .8; s.v = Math.min(s.v, 1); }
    const ax = clamp((clamp(s.tx, -3.2, 3.2) - s.x) * 9 - s.vx * 3.2, -16, 16); s.vx = clamp(s.vx + ax * dt, -4.6, 4.6); if (carry || far) s.x += s.vx * dt; else s.vx *= Math.exp(-dt * 4);
    const glideT = s.st === 'wind' || s.y > -6.5 || !carry ? 1 : 0; s.glide = mix(s.glide, glideT, 1 - Math.exp(-dt * 5)); s.dip = mix(s.dip, s.st === 'wind' ? 1 : Math.min(1, Math.abs(s.vx) / 3), 1 - Math.exp(-dt * 6)); s.tilt = mix(s.tilt, clamp(s.vx * .06, -.25, .25), 1 - Math.exp(-dt * 6));
    const was = Math.floor(s.ph); s.ph += dt / strideP() * (1 - s.glide * .8); if (Math.floor(s.ph) !== was && s.glide < .5) { snd.noise(.03, 3600, .16, { type: 'bandpass', q: 1.4, to: 2200 }); }
    if (s.st === 'shot') s.sT += dt; if (!carry && S.t > .45 && s.v > 1.2) { s.stop = Math.min(1, s.stop + dt * 4); s.yaw = mix(s.yaw, s.stopDir * 1.35, 1 - Math.exp(-dt * 8)); if (s.stop < 1 || s.v > 2.5) for (let i = 0; i < 3; i++) spray.push({ p: [s.x + (R() - .5) * .3, s.y + .2, .03], v: [s.stopDir * (1.5 + R() * 2.5), .5 + R() * 2.5, .6 + R() * 1.6], t: 0 }); if (!s.stopped) { s.stopped = 1; snd.noise(.09, 3000, .45, { type: 'bandpass', q: .8, to: 1600 }); } }
    s.pdx = mix(s.pdx, s.st === 'wind' ? .45 : clamp(.3 + s.vx * .13, -.35, .62), 1 - Math.exp(-dt * 10)); if (carry || (far && carry)) s.pk = puckAt(s);
    if (carry && !far && local(shooter()) && U.net && o.send && time - S.sent > .09) { S.sent = time; o.send({ k: 'sk', x: +s.x.toFixed(3), y: +s.y.toFixed(3), w: +(s.st === 'wind' ? s.w : 0).toFixed(2), n: S.n }); }
    S.span = [Math.min(S.span[0], s.x), Math.max(S.span[1], s.x)]; if (carry && !far && s.y > (run() === 'bump' ? -7 : LAST)) { S.b = null; S.phase = 'done'; S.t = 0; s.stopDir = s.x > 0 ? -1 : 1; resolve('t'); }
  }
  /** a shot: from the puck on the blade toward a point of the goal line. s: { x, z, v, kind } */
  function shoot(s) {
    if (S.phase !== 'carry') return; if (S.pass && !(s = meet(s))) return; const k = S.sk; s.p0 = k.pk.slice(); s.p0[2] = Math.max(PT, s.p0[2]); if (U.net && local(shooter()) && o.send) o.send({ k: 'shot', s, n: S.n }); fire(s);
  }
  function fire(s) {
    const k = S.sk; S.camY = k.y; S.shot = s; S.b = launch(s); S.phase = 'fly'; S.t = 0; k.st = 'shot'; k.sT = 0; k.kind = s.kind; k.stopDir = k.x > .3 ? -1 : k.x < -.3 ? 1 : (R() < .5 ? -1 : 1); hinted++;
    if (s.kind === 'slap') { snd.tone(.22, 150, .09, { to: 70 }); snd.noise(.2, 1800, .08, { type: 'highpass' }); } else { snd.noise(.14, 900, .07, { type: 'bandpass' }); snd.tone(.08, 220, .06, { to: 120 }); }
    if (U.touch && navigator.vibrate && local(shooter()) && on()) navigator.vibrate(14); const ls = U.lesson(), [sa, sb] = SET[ls ? 0 : CHL.indexOf(S.cl)], wise = s.held && keeper().cpu, low = ls ? 0 : lows.filter(v => v === (s.z < .42)).length;   /* he doesn't learn your habits while you're being taught */ S.g.react = { up: wise ? 1 + sb * S.g.set : 1, t0: (wise ? (1 - sa * S.g.set) * (1 - [.05, .1, .13, .11][CHL.indexOf(S.cl)] * low) : 1) * (S.late || 1) * (run() === 'time' ? Math.max(.4, 1 - .06 * Math.max(0, S.hist[S.turn].length - 3)) : 1) * (ls && wise ? CHL[0] : S.cl).rd * lvOf(keeper()).gk * (local(keeper()) || keeper().far ? 1 : 1) * (.9 + R() * .25) };
  }
  // ---- the computer with the puck: a plan picked at the blue line, a shot at the side the goalie leaves open
  function cpuSkate(dt) {
    const s = S.sk, L = lvOf(on() ? shooter() : { cpu: 'normal' }); if (!S.plan) { const r = R(), side = R() < .5 ? -1 : 1; S.plan = r < .38 ? { kind: 'wrist', at: -8.5 + R() * 3, x: side * (.4 + R() * 1.6) } : r < .75 ? { kind: 'deke', at: -3.2 + R() * .5, side, x: side * 1.3 } : { kind: 'slap', at: -9.5 + R() * 2, x: side * (.5 + R() * 1.8) }; }
    const p = S.plan; if (S.j && p.kind === 'wrist' && s.y < -10) p.kind = 'slap'; if (run() === 'bump') { p.kind = 'slap'; p.at = Math.min(p.at, -8); } if (p.kind === 'deke') s.tx = s.y < -5.6 ? p.side * .35 : s.y < -4.4 ? p.side * 1.35 : -p.side * 1.2; else s.tx = p.x;
    if (S.birds) { s.tx = dodge(s, s.tx, L); if (s.y > p.at && s.y < -4.2 && !clearShot(s.pk)) return; }
    if (p.kind === 'slap' && s.y > p.at - 2.2 && s.st !== 'wind') { s.st = 'wind'; s.w = 0; }
    if (s.y > p.at && (p.kind !== 'slap' || s.w > .9)) shoot(cpuAim(p.kind, L));
  }
  function cpuAim(kind, L) {
    if (S.bumps) { let b = null; for (let i = 0; i < (L === LV.easy ? 1 : L === LV.hard ? 9 : 4); i++) { const c = { p0: S.sk.pk.slice(), x: (R() * 2 - 1) * 2.2, z: .03, v: 25 * S.cl.pace, kind: 'slap' }, v = tryBump(c); if (!b || v > b[0]) b = [v, c]; } return { ...b[1], x: b[1].x + gauss() * L.acc * .5 }; }
    const j = goalieAt(S.g, S.cl.sz), cs = S.j ? [[[S.g.x, S.g.y, jw() * .6], [S.g.x, S.g.y, jh() - jw() * .6], jw()]] : gcaps(j), P = S.sk.pk, gap = (x, z) => { let m = 9; for (const [a, b, r] of cs) { const q = [mix(a[0], b[0], .5), mix(a[2], b[2], .5)], d = Math.hypot(x - q[0], z - q[1]) - r; m = Math.min(m, d, Math.hypot(x - a[0], z - a[2]) - r, Math.hypot(x - b[0], z - b[2]) - r); } return m; };
    const C = [[-.74, .12], [.74, .12], [-.74, 1.0], [.74, 1.0], [0, .1], [-.5, .65], [.5, .65]].map(([x, z]) => { const k = (j.pel[1] - P[1]) / -P[1]; return [x, z, gap(P[0] + (x - P[0]) * k, P[2] + (z - P[2]) * k)]; }); C.sort((a, b) => b[2] - a[2]);
    const t = R() < L.plan ? C[0] : C[R() * C.length | 0], v = (kind === 'slap' ? 24 + R() * 3 : 17 + R() * 3) * S.cl.pace, e = L.acc * (kind === 'slap' ? 1.4 : 1);
    return { x: clamp(t[0] + gauss() * e, -1.6, 1.6), z: clamp(t[1] + gauss() * e * .8, .02, 1.7), v, kind };
  }
  // ---- the goalie: out to cut the angle, back as the skater comes; follows the puck, bites on dekes, pokes, and goes for the shot
  function guard(dt) {
    const g = S.g, c = S.cl, k = keeper(), sk = S.sk, L = lvOf(k), cpu = !!k.cpu || !on(), far = k.far && S.gfar, P = S.pass ? S.pass.p : sk.pk;
    const d = Math.max(.5, -P[1]); g.y = mix(g.y, -clamp(.35 + (d - 2) * .07, .35, 1.0), 1 - Math.exp(-dt * 3));
    if (S.phase === 'ready' || S.phase === 'carry') { if (cpu) cpuGoalie(dt); else if (far) { g.tx = S.gfar.x; if (S.gfar.bf && g.bfT < 1) { g.bfT = 1; g.bfHold = 1.1; } } }
    if (keys.gl || keys.gr) { g.tx = clamp(g.x + (keys.gr - keys.gl) * .9, -1.5, 1.5); keys.go = 1; } else if (keys.go) { keys.go = 0; g.tx = clamp(g.x + g.vx * .06, -1.5, 1.5); }
    g.set = Math.abs(sk.vx) < .9 && Math.abs(g.vx) < .8 ? Math.min(1, g.set + dt / .45) : Math.max(0, g.set - dt / .12); if (Math.abs(sk.vx) > 1.2) S.cut = Math.sign(sk.vx);   /* how square he is to you: straight in, he's ready for it */
    if (g.commit) { g.commit.t -= dt; g.tx = g.commit.x; if (g.commit.t <= 0) g.commit = null; }
    const gs = c.gs / (cpu ? L.gk : 1) * (g.bf > .5 ? .75 : 1) * (g.down > 0 ? .15 : 1), ax = clamp((g.tx - g.x) * 34 - g.vx * 10, -24, 24); g.vx = clamp(g.vx + ax * dt, -gs, gs); g.x = clamp(g.x + g.vx * dt, -1.6, 1.6);
    g.lean = mix(g.lean, clamp(g.vx / 3, -1, 1), 1 - Math.exp(-dt * 8)); if (g.bfHold > 0) { g.bfHold -= dt; if (g.bfHold <= 0) g.bfT = 0; }
    g.bf = g.bfT > g.bf ? Math.min(g.bfT, g.bf + dt / .15) : Math.max(g.bfT, g.bf - dt / .32); g.down -= dt;
    if (g.pokeT >= 0) {
      const t = g.pokeT += dt; g.poke = t < .16 ? t / .16 : t < .3 ? 1 : Math.max(0, 1 - (t - .3) / .3);
      if (t >= .16 && !g.checked) { g.checked = 1; const j = goalieAt(g, c.sz), q = S.sk.pk, hit = Math.hypot(j.blade[0] - q[0], j.blade[1] - q[1]) < .32; if (hit && S.phase === 'carry' && (local(shooter()) || shooter().cpu || !on())) poked(); else if (!hit) g.down = .6; }
      if (t > .6) { g.pokeT = -1; g.poke = 0; g.checked = 0; }
    }
    if (S.phase === 'fly' && S.b && !S.b.poked && !S.j && g.react && S.t >= g.react.t0) {
      const b = S.b, r = g.react; if (!r.T) {
        const yc = g.y - .3, tt = Math.max(0, (yc - b.p[1]) / Math.max(1, b.v[1])), e = .1 * (cpu ? L.gk : 1), x = b.p[0] + b.v[0] * tt + gauss() * e, z = Math.max(.05, b.p[2] + b.v[2] * tt - .5 * GR * tt * tt + gauss() * e);
        if (z < .42 && Math.abs(x - g.x) > .15) { g.bfT = 1; g.bfHold = .9; g.tx = g.x + clamp(x - g.x, -c.reach * r.up, c.reach * r.up) * .9; r.i = -1; }
        else { r.i = x > g.x ? 1 : 0; const j0 = goalieAt({ ...g, hand: null }, c.sz), h0 = j0.ha[r.i], dv = V.sub([x, yc, z], h0), l = Math.hypot(...dv); r.T = l > c.reach * r.up ? add(h0, dv, c.reach * r.up / l) : [x, yc, z]; g.tx = g.x + clamp(x - g.x, -.3, .3); }
        r.k = 0; r.T = r.T || [x, yc, z];
      }
      if (r.i >= 0) { r.k = Math.min(1, r.k + dt / .16); g.hand = [r.i, r.T, r.k]; }
    } else if (g.hand && S.phase !== 'fly') { const h = g.hand; h[2] -= dt * 2; if (h[2] <= 0) g.hand = null; }
    if (local(k) && on() && U.net && o.send && time - (S.gsent || 0) > .09 && ['ready', 'carry'].includes(S.phase)) { S.gsent = time; o.send({ k: 'gk', x: +g.tx.toFixed(3), bf: g.bfT > .5 ? 1 : 0, n: S.n }); }
  }
  function cpuGoalie(dt) {
    const g = S.g, c = S.cl, L = lvOf(keeper()), sk = S.sk, P = S.pass ? S.pass.p : sk.pk, ratio = g.y / Math.min(-.8, P[1]), dir = Math.abs(sk.vx) > 1.2 ? Math.sign(sk.vx) : 0;
    if (dir && dir !== g.lastDir) { g.read = R() < c.read / L.gk + .19 * mem.filter(v => v).length; g.lastDir = dir; }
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
    S.pass = null; const b = S.b; if (r === 'g') { goalT = 3.2; crowdT = 3; flash = Math.max(flash, .8); horn(); } else if (r === 's') { crowdT = Math.max(crowdT, .8); snd.noise(.1, 380, .4, { type: 'bandpass', to: 700 }); }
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
    trails = trails.filter(p => time - p[3] < 7); myKeys(dt); if (S.j) wobble(dt, m); if (S.birds) waddle(dt, m); if (S.bumps) for (const q of S.bumps) { q.lit = Math.max(0, q.lit - dt * 2.2); q.pop = Math.max(0, q.pop - dt * 5); }
    if (U.open() && on()) { gJ = goalieAt(S.g, S.cl.sz); return; } S.t += dt;
    if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { setup(); S.phase = 'carry'; S.t = 0; } }
    else if (S.phase === 'ready' && S.t > 1.0) { S.phase = 'carry'; S.t = 0; if (run() === 'time') deal(); hint(); }
    skate(dt); guard(dt); gJ = goalieAt(S.g, S.cl.sz);
    trailT -= dt; if (trailT <= 0 && S.sk.v > 1) { trailT = .045; const j = skaterAt(S.sk); for (let i = 0; i < 2; i++) if (j.an[i][2] < .17) trails.push([j.an[i][0], j.an[i][1], i, time]); if (trails.length > 300) trails.splice(0, trails.length - 300); }
    if (S.phase === 'fly' && S.b) {
      const b = S.b; let n = 0; while (b.t < S.t && !b.done && n++ < 200) { const was = [b.post, b.touched, b.net > 0, b.held]; step(b, b.poked || S.j ? null : () => gJ, more);
        if (b.post && !was[0]) { snd.tone(.14, 1046, .8, { type: 'triangle' }); snd.tone(.07, 1568, .6, { type: 'triangle' }); }
        if (b.touched && !was[1]) { const k = b.hitK; if (k === 'glove' || b.held) snd.noise(.16, 300, .14, { type: 'lowpass', to: 120 }); else snd.noise(.14, k === 'stick' ? 1400 : 520, .1, { type: k === 'stick' ? 'bandpass' : 'lowpass', to: 200 }); }
        if (b.net > 0 && !was[2]) snd.noise(.07, 2600, .3, { type: 'highpass', to: 1400 }); }
      if (b.done) resolve(b.taken ? 'n' : b.poked ? 'k' : outcome(b));
    }
    else if (S.phase === 'show' && S.t > (run() === 'time' ? 1.5 : 2.1)) { if (on()) next(); else { S.phase = 'free'; S.auto = .8 + R(); } }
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
  // ---- the players: bodies from people.js, dressed for the ice; the shapes above stand in until they're loaded
  const PP = Parlor.people ? Parlor.people(G, B, ['ice.bin']) : null, NAMES = ['Vance', 'Okoro', 'Lind', 'Marsh', 'Tanaka', 'Reyes', 'Dubois', 'Kaya', 'Novak', 'Bell', 'Moreau', 'Ade'], LOW = [['breezers', 'bottom'], ['hsock', 'sock'], ['skate', 'shoe'], ['holder', 'sole'], ['sblade', 'gear']], WHT = [.78, .78, .76];
  const VIS = () => PP.kit([['visor', 'gear']]), PADS = () => PP.kit([['gpad', 'pad']]), MITTS = () => PP.kit([['gblock', 'pad', -1], ['gcatch', 'pad', 1]]);
  function dress(side, goalie, n, w) {
    const t = sideT(side), f = PP.face(n * 5 + side * 3 + (goalie ? 2 : 0), 2), nm = w && w.you ? 'You' : w && !w.cpu && w.name && w.name !== 'Goalie' && w.name !== 'The shooter' ? w.name : NAMES[(n * 7 + side * 5 + (goalie ? 3 : 0)) % 12], a = lin(t[1]), b = lin(t[2]), dk = League.lum(t[1]) < .02, pants = dk ? b.map(v => v * .16 + .012) : a.map(v => v * .22 + .008);
    const sh = { ...League.shirt(t, { name: nm, num: goalie ? [31, 1, 35, 30][n % 4] : S.num || 17 }), style: 'plain', hem: t[2], big: true };
    const c = { ...f.c, shirt: a, trim: b, bottom: pants, sock: a, sband: 1, band2: b, shoe: [.02, .02, .024], sole: WHT, gear: [.7, .72, .75], glove: dk ? b.map(v => v * .8) : a.map(v => v * .75), hat: goalie ? WHT : a, cuff: goalie ? 9 : .43, arm: goalie ? [0, 0] : [.27, .35], pad: [...WHT, .45], decal: PP.shirt(sh) };
    return { c, kit: PP.kit([...f.kit, [goalie ? 'gsweater' : 'sweater', 'shirt'], ['hband', 'trim'], ...LOW, ...(goalie ? [['gmask', 'hat'], ['gcage', 'gear']] : [['hglove', 'glove'], ['hcuff', 'trim'], ['hhelmet', 'hat']])]) };
  }
  const big = (M, s) => { for (let i = 0; i < 11; i++) if (i % 4 !== 3) M[i] *= s; return M; }, sq = (v, z) => V.norm(V.sub(v, z.map(a => a * V.dot(v, z))));
  /** the two of them, posed: { kit, rig, c, … }, the goalie with his pads and gloves on frames of their own */
  function cast(sj, gj, jl, sh, ks, eyes) {
    const out = []; if (!jl) { const j = goalieBody(gj), b = j.b, z = j.sz, rig = PP.rig(j, { k: z, look: eyes, foot: b > .5 ? [V.norm([-1, .55, 0]), V.norm([1, .55, 0])] : [V.norm([-.75, -1, 0]), V.norm([.75, -1, 0])] }), pf = {}, hf = {};
      [0, 1].forEach(i => { const up = V.norm(V.sub(j.kn[i], j.an[i])), y = sq([(i ? 1 : -1) * .12, -1, .15], up); pf[14 + i] = big(PP.frame(add(j.an[i], y, mix(.055, .03, b) * z), V.cross(y, up), y, up), z); });
      const fr = (i, y0, k) => { const d = V.norm(V.sub(j.ha[i], j.el[i])), u = sq(add(V.sub(d, y0.map(v => v * V.dot(d, y0))), k), y0); return big(PP.frame(i ? j.ha[1] : add(j.ha[0], y0, .06 * z), V.cross(y0, u), y0, u), z); }, to = V.sub(eyes, j.ha[1]), y1 = V.norm(add([0, -1, .05], V.norm(to), to[1] < -.3 ? .35 : 0)); hf[8] = fr(0, [0, -1, 0], [-.1, 0, .8]); hf[9] = fr(1, y1, [.35, 0, .8]);
      out.push({ ...dress(ks, true, S.faces[ks], keeper()), rig, j, goalie: 1, pads: PP.prop(pf), mitts: PP.prop(hf) }); const o = out[0], tp = sideT(ks); o.gc = { ...o.c, trim: League.lum(tp[1]) > .5 ? lin(tp[2]) : o.c.shirt }; }
    const ax = V.norm(V.sub(sj.blade, sj.top)); out.push({ ...dress(sh, false, S.faces[sh] + 1, shooter()), rig: PP.rig(sj, { look: S.phase === 'show' ? S.res === 'g' ? add(sj.head, sj.h, 4) : add(add(sj.pel, sj.h, 2), [0, 0, -1], .7) : ['carry', 'ready', 'free'].includes(S.phase) && S.sk.y < -4 ? [S.g.x * .5, 0, .7] : eyes, grip: [ax, ax], bend: 0 }), j: sj }); return out;
  }
  function parts(x, low) { const r = [[x.kit, x.rig, x.c]]; if (x.goalie) r.push([PADS(), x.pads, x.gc], [MITTS(), x.mitts, x.gc]); return low ? r.map(([k, g, c]) => [k.low || k, g, c]) : r; }
  const sticks = x => { const j = x.j; if (!x.goalie) return stick(add(x.rig.hands[0].p, V.norm(V.sub(x.rig.hands[0].p, j.blade)), .09), j.blade, j.h, null, false); const d = V.norm(V.sub(j.ha[0], j.blade)); stick(add(j.ha[0], d, .34), j.blade, [0, -1, 0], null, true); };
  /** what the ice gives back: the same two upside down, laid down once as depth only so nothing shows through itself */
  function mirror(C3) { const own = G.VP, m = own.slice(), gl = G.gl; for (let i = 8; i < 12; i++) m[i] = -m[i]; G.VP = m; gl.depthFunc(gl.LEQUAL); for (const x of C3) for (const [k, r, c] of parts(x, true)) { PP.draw(k, r, c, { al: 0 }); PP.draw(k, r, c, { al: .13 }); } gl.depthFunc(gl.LESS); G.VP = own; }
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, gl = goalT > 0 && goalTex.ok, beacon = gl ? .55 + .45 * Math.abs(Math.sin(time * 6.5)) : 0;
    const gv = gl ? .1 + .05 * k + .15 * beacon * Math.min(1, goalT) : Math.min(.44, .24 + .13 * k + .05 * (m.bass || 0) + .22 * flash + .1 * Math.min(1, crowdT));   /* white ice burns out quickly */
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: gl ? goalTex : glow, glow: gv, lamp: .03 * k + .07 * flash, nearTex: near, near: 1, X: NEAR });
    { const k2 = S.phase === 'show' ? ease(clamp((S.t - .35) / .4, 0, 1)) : ['free', 'over'].includes(S.phase) && S.res && S.sk.st === 'shot' ? 1 : 0; S.sk.yay = S.res === 'g' ? k2 : 0; S.sk.sad = S.res && S.res !== 'g' ? k2 * .8 : 0; }
    const sj = skaterAt(S.sk), gj = gJ || goalieAt(S.g, S.cl.sz), b = S.b, bp = b ? b.p : S.pass ? S.pass.p : S.sk.pk, jl = !!S.j;
    for (let i = 1; i < trails.length; i++) { const p = trails[i]; let q = null; for (let k2 = i - 1; k2 >= Math.max(0, i - 3); k2--) if (trails[k2][2] === p[2]) { q = trails[k2]; break; } if (!q || p[3] - q[3] > .2) continue; const a = G.at(q[0], q[1], .001), c = G.at(p[0], p[1], .001), f = clamp(1 - (time - p[3]) / 7, 0, 1); G.line(a[0], a[1], c[0], c[1], .7, .7, [.82, .88, .95], .35 * f, 'line', 0); }
    const sh = sideOf(), ks = U.who.length < 2 ? (S.gk ? 0 : 1) : 1 - sh, C3 = PP && PP.ok ? cast(sj, gj, jl, sh, ks, bp) : null; if (C3) { G.flat(sj.pel[0], sj.pel[1], .002, .5, .36, [0, 0, 0], .16); if (!jl) G.flat(gj.pel[0], gj.pel[1], .002, .55 + .3 * gj.b, .36, [0, 0, 0], .16); } else G.flat(sj.pel[0], sj.pel[1] + .05, .002, .42, .3, [0, 0, 0], .3); if (jl) { G.flat(S.g.x, S.g.y + .06, .002, jw() * 1.35, .42 * S.j.k, [0, 0, 0], .4); G.flat(S.g.x + .1, S.g.y - .25, .002, jw() * 1.1, .4, JC, .22); } else if (!C3) G.flat(gj.pel[0], gj.pel[1] + .05, .002, .5 + .3 * gj.b, .32, [0, 0, 0], .3); oddShade();
    if (!(b && b.held)) G.flat(bp[0] + .01, bp[1] + .02, .002, PK * 1.3 * (1 + bp[2] * .4), PK * 1.1 * (1 + bp[2] * .4), [0, 0, 0], .55 / (1 + bp[2] * 2));
    for (const p of spray) { const q = G.at(...p.p), r = Math.max(.6, 2.2 * G.H / q[3] * .006); G.spot(q[0], q[1], r, r, [.92, .95, 1], .8 * clamp(1 - p.t / 1.4, 0, 1), 'disc', 0); }
    G.flush(); if (C3) { const th = C3.flatMap(x => parts(x).map(([kit, rig]) => ({ kit, rig, c: x.c }))); PP.shadow(th, [.16, -.3, .95], .002, .34, .05, 6); PP.shadow(th, [-.35, .3, .95], .002, .2, .05, 5); } drawNet();
    G.lights = [[.1, -.35, 1, -1, [1.5, 1.52, 1.6]], [-.6, -.5, .55, -1, [.55, .55, .6]], [.5, .4, .5, -1, [.35, .36, .4]], [0, -1, -.15, -1, [.3, .32, .36]]]; G.sky = [.2, .22, .27]; G.gnd = [.42, .45, .5]; G.solid();
    for (const s of [-1, 1]) G.draw(M.post, pose([s * PX, 0, 0], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(M.bar, pose([-PX, 0, BZ], qAxis(0, 1, 0, Math.PI / 2)), { al: 0, deep: true });
    if (C3) {
      mirror(C3); G.solid(); RF = true; AL = .1; C3.forEach(sticks); AL = .06; oddThings(); RF = false; AL = 1; C3.forEach(x => { for (const [k, r, c] of parts(x)) PP.draw(k, r, c, { lid: PP.blink(time, x.goalie ? 3 : 7), smile: !x.goalie && S.res === 'g' ? 1 : 0 }); }); G.solid(); C3.forEach(sticks); oddThings(); G.flush();
    } else {
      const kc = kit(ks, S.faces[ks]), sc = kit(sh, S.faces[sh] + 1); RF = true; AL = .03; if (!jl) goalieFig(gj, kc); skaterFig(sj, sc); AL = .06; oddThings(); RF = false; AL = 1; if (!jl) goalieFig(gj, kc); skaterFig(sj, sc); oddThings(); G.flush(); backNumber(sj, S.num || 17, sc.trim.map(v => Math.pow(v, 1 / 2.2)));
    }
    const pq = b ? qAxis(Math.cos(b.a), Math.sin(b.a), 0, b.tumble * Math.sin(b.t * 40) * .9) : [0, 0, 0, 1]; G.draw(M.puck, pose(bp, pq, 1.25), { shine: .5 }); if (jl) drawJelly(); if (C3) for (const x of C3) if (!x.goalie) PP.draw(VIS(), x.rig, { ...x.c, gear: [.5, .6, .7, .1] }, { al: .3, cull: 1 }); G.solid();
    G.flush(); netRing();
    if (aim && S.phase === 'carry' && S.sk.st === 'wind') { const p = G.at(aim.x, 0, aim.z); G.spot(p[0], p[1], 17, 17, [.02, .03, .05], .5, 'ring', 0); G.spot(p[0], p[1], 15, 15, [1, .82, .3], .95, 'ring', 0); G.spot(p[0], p[1], 3.5, 3.5, [1, .82, .3], .95, 'disc', 0); G.flush(); }
  }
  // ---- the odd modes. What a flying puck may run into, besides posts and goalie: true if that's all that happens to it this step
  const more = b => S.j ? jellyHit(b) : S.birds ? birdHit(b) : S.bumps ? bumpHit(b, S.bumps) : false, NOQ = [0, 0, 0, 1];
  /** a mesh whose points are worked out again for every picture */
  function soft(nv, col, ix) { const gl = G.gl, v = gl.createVertexArray(), a = new Float32Array(nv * 3), n = new Float32Array(nv * 3), B = [a, n, new Float32Array(col)].map((d, j) => { const b = gl.createBuffer(); if (!j) gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, j < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, j < 2 ? 3 : 4, gl.FLOAT, false, 0, 0); return b; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { v, n: ix.length, a, nn: n, ix, send() { gl.bindVertexArray(null); [a, n].forEach((d, j) => { gl.bindBuffer(gl.ARRAY_BUFFER, B[j]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }); } }; }
  // ---- the jelly: it stands where the goalie would and moves like him; the top lags behind, kicks and pucks set it shaking
  const JC = [.55, .05, .30], jq = () => ease(clamp(S.g.bf, 0, 1)), jw = () => Math.min(.88, .43 * S.j.k) * mix(1, 1.32, jq()) * (1 - S.j.sq * .3), jh = () => Math.min(1.2, .98 * S.j.k) * mix(1, .62, jq()) * (1 + S.j.sq), jd = () => .25 * S.j.k * mix(1, 1.15, jq()), DRAG = [35, 43, 48, 53];
  const tipX = z => S.j.top * Math.pow(clamp(z / jh(), 0, 1), 1.6);
  function wobble(dt, m) { const J = S.j, g = S.g; if (m.onKick) J.sv += 1.1 + R(); J.tv += (-(J.top) * 110 - J.tv * 5 - (g.vx - (J.was || 0)) / Math.max(dt, .004) * .10) * dt; J.was = g.vx; J.top = clamp(J.top + J.tv * dt, -.42, .42); J.sv += (-J.sq * 190 - J.sv * 6) * dt; J.sq = clamp(J.sq + J.sv * dt, -.3, .3); }
  function jellyHit(b) {
    const J = S.j, g = S.g; if (b.stuck) { const q = b.stuck; b.p = [g.x + q[0] + tipX(q[2]), g.y + q[1], Math.max(PT, q[2] * (1 + J.sq))]; if (b.t - b.saveAt > .9) b.done = true; return true; } if (b.goal || b.poked) return false;
    const p = b.p, h = jh(), x = p[0] - g.x - tipX(p[2]), y = p[1] - g.y, z = (p[2] - h / 2) / (h / 2); if (p[2] > h || (x / jw()) ** 4 + (y / jd()) ** 4 + z ** 4 > 1) return false; const s = Math.hypot(...b.v);
    if (!b.wet) { b.wet = 1; J.tv += b.v[0] * .25; J.sv += s * .22; b.tumble = 1; snd.noise(.2, 420, .3, { type: 'lowpass', to: 110 }); snd.tone(.12, 170, .3, { to: 70 }); }
    const f = Math.exp(-H * DRAG[CHL.indexOf(S.cl)]); for (let i = 0; i < 3; i++) b.v[i] *= f; b.v[2] += GR * H * .8; if (s < 1.6) { b.touched = true; b.saveAt = b.t; b.stuck = [x, y, p[2]]; b.v = [0, 0, 0]; J.sv += 3; return true; } return false;
  }
  const JU = 30, JV = 16; let JM = null; const jellyM = () => { const c = [], ix = []; for (let j = 0; j <= JV; j++) for (let i = 0; i <= JU; i++) { const v = j / JV, k = mix(.62, 1.25, v); c.push(.74 * k, .05 * k, .34 * k, .34); if (j < JV && i < JU) { const p = j * (JU + 1) + i; ix.push(p, p + 1, p + JU + 1, p + JU + 1, p + 1, p + JU + 2); } } return soft((JU + 1) * (JV + 1), c, ix); };
  function setJelly() {   /* a mold with soft corners and flutes; it leans, swells, ripples where the puck went in, and reaches out when it pokes */
    const M2 = JM || (JM = jellyM()), g = S.g, w = jw(), h = jh(), d = jd(), b = S.b, pk = ease(clamp(g.poke || 0, 0, 1)), to = g.pokeTo && pk > 0 ? V.norm([g.pokeTo[0] - g.x, g.pokeTo[1] - g.y, 0]) : null, far = to ? Math.min(g.pr, Math.hypot(g.pokeTo[0] - g.x, g.pokeTo[1] - g.y)) * pk : 0, hit = b && b.wet ? b.p : null; let q = 0;
    const sg = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e); for (let j = 0; j <= JV; j++) { const v = j / JV, a = mix(-Math.PI / 2, Math.PI / 2, v), cv2 = Math.pow(Math.max(0, Math.cos(a)), .42), z = h * (.5 + .5 * sg(Math.sin(a), .55)), wide = 1.1 - .2 * z / h; for (let i = 0; i <= JU; i++) { const t = i / JU * 6.2832, fl = 1 + .035 * Math.cos(t * 10) * (1 - z / h * .6) + .012 * Math.sin(time * 9 + t * 3 + v * 7); let x = sg(Math.cos(t), .8) * w * cv2 * wide * fl, y = sg(Math.sin(t), .8) * d * cv2 * wide * fl;
      if (to) { const l = Math.hypot(x, y) || 1, k = Math.max(0, (x * to[0] + y * to[1]) / l) ** 7 * Math.exp(-(((z - .16) / .2) ** 2)) * far; x += to[0] * k; y += to[1] * k; } let X = g.x + x + tipX(z), Y = g.y + y; if (hit) { const r = Math.hypot(X - hit[0], z - hit[2]), k = .05 * Math.exp(-r * r / .05) * Math.sin(time * 34); Y += k; } M2.a[q++] = X; M2.a[q++] = Y; M2.a[q++] = z + .004; } }
    const N = M2.nn; N.fill(0); const A = M2.a; for (let f = 0; f < M2.ix.length; f += 3) { const [p, r, s] = [M2.ix[f] * 3, M2.ix[f + 1] * 3, M2.ix[f + 2] * 3], u = [A[r] - A[p], A[r + 1] - A[p + 1], A[r + 2] - A[p + 2]], v = [A[s] - A[p], A[s + 1] - A[p + 1], A[s + 2] - A[p + 2]], k = V.cross(u, v); for (const e of [p, r, s]) { N[e] += k[0]; N[e + 1] += k[1]; N[e + 2] += k[2]; } }
    for (let j = 0; j <= JV; j++) { const a = j * (JU + 1) * 3, b2 = a + JU * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b2 + k] = N[a + k] + N[b2 + k]; } M2.send();
  }
  const eyeM = G.mesh(globe(3, (x, y, z) => -y > .86 && 1 ? [.012, .012, .015, .15] : [.86, .86, .84, .2])), berry = G.mesh(globe(2, [1, 1, 1, .25])), BER = [[-.2, .25, .3, [.55, .30, .02]], [.18, .1, .55, [.10, .35, .05]], [.05, -.2, .22, [.65, .10, .02]], [-.12, -.05, .72, [.45, .02, .06]]];
  function drawJelly() { const g = S.g, k = S.j.k, h = jh(), w = jw(), P = S.b ? S.b.p : S.sk.pk; for (const [x, y, z, c] of BER) D(berry, pose([g.x + x * w * 2 + tipX(z * h), g.y + y * jd(), z * h], NOQ, .055 * k), c, 1); D(JM, pose([0, 0, 0], NOQ), [1, 1, 1], .8, { al: .76, deep: true, emis: [.06, .004, .028] });
    for (const s of [-1, 1]) { const z = h * .74, o = [g.x + s * w * .36 + tipX(z), g.y - jd() * .98, z], d = V.sub(P, o); d[1] = Math.min(d[1], -.35 - Math.abs(d[0]) * .7); const a = Math.atan2(-d[0], -d[1]) * -1, e = Math.atan2(d[2], Math.hypot(d[0], d[1])); D(eyeM, pose(o, qMul(qAxis(0, 0, 1, -a), qAxis(1, 0, 0, clamp(-e, -.6, .9))), .092 * Math.sqrt(k)), [1, 1, 1], 1.3); } }
  // ---- one-timers: a puck from the corner, there on the beat. WIN: how far off the moment still hits it clean, in seconds
  const WIN = [.1, .075, .058, .046];
  function deal() { const sd = R() < .5 ? -1 : 1, soon = time + 1.75 + R() * .5, at2 = lastK > time - 2.5 ? lastK + T * Math.ceil((soon - lastK) / T) : soon; S.pass = { sd, at: at2, d: V.norm([sd, .5 + R() * .25, 0]), v: 6.2, p: [0, 0, 0], hand: S.sk.pk.slice() }; pass(); }
  const pass = () => { const q = S.pass, u = (q.at - time) * q.v; q.p = [q.hand[0] + q.d[0] * u, q.hand[1] + q.d[1] * u, PT]; };
  function feed(dt) {
    const s = S.sk, q = S.pass; s.v = 0; s.glide = 1; s.dip = mix(s.dip, s.st === 'wind' ? 1 : .4, 1 - Math.exp(-dt * 6)); s.tilt = 0; s.pdx = mix(s.pdx, s.st === 'wind' ? .45 : .3, 1 - Math.exp(-dt * 10)); s.pk = puckAt(s); if (s.st === 'shot') s.sT += dt; if (!q || S.phase !== 'carry') return; pass(); if (s.st === 'wind' && !U.holding()) s.w = Math.min(1, s.w + dt / .5);
    const w = shooter(); if (w.cpu) { const L = lvOf(w); if (q.off == null) q.off = gauss() * L.acc * .42; if (time > q.at - .7 && s.st !== 'wind') { s.st = 'wind'; s.w = 0; } if (time >= q.at + q.off) return shoot(cpuAim('slap', L)); } if (time > q.at + .45) whiff();
  }
  function whiff() { const q = S.pass; S.b = launch({ p0: q.p.slice(), x: q.p[0], z: PT, v: 5, kind: 'poke' }); S.b.v = [-q.d[0] * q.v, -q.d[1] * q.v, 0]; S.b.done = true; S.sk.st = 'shot'; S.sk.sT = 0; S.sk.kind = 'slap'; S.phase = 'done'; S.t = 0; drag = null; aim = null; snd.noise(.07, 900, .22, { to: 380 }); resolve('m'); }
  /** the stick meets the puck, or doesn't: the closer to the moment, the harder and truer */
  function meet(s) { const q = S.pass, off = Math.abs(time - q.at) / WIN[CHL.indexOf(S.cl)], w = shooter(); if (off > 2.3) { whiff(); return null; } S.sk.pk = [q.p[0], q.p[1], PT]; S.pass = null; const k = clamp(off - 1, 0, 1.3); S.g.set = 0; S.late = [.8, 1.15, 1.75, 2.4][CHL.indexOf(S.cl)] * (1 - .38 * clamp((off - .4) / .8, 0, 1)); if (k < .01 && local(w)) U.say('On the button', 500); return { ...s, v: mix(27, 16, k / 1.3) * S.cl.pace, x: s.x + gauss() * .32 * k, z: Math.max(.02, s.z + gauss() * .25 * k), kind: 'slap' }; }
  // ---- penguins on their bellies, three rows of them; they push off on every kick
  const LANES = [-9.4, -7.0, -4.7], BSP = [1.5, 2.0, 2.5, 2.9];
  function flock() { S.birds = LANES.flatMap((y, l) => Array.from({ length: 3 }, (_, i) => ({ y: y + (R() - .5) * .3, l, dir: l % 2 ? -1 : 1, x: (i - 1) * 4.4 + (R() - .5) * 1.2 + l, sp: .9 + R() * .2, push: 0, spin: 0, a: 0, s: R() * 9, vx: 0, vy: 0 }))); }
  function waddle(dt, m) {
    const v = BSP[CHL.indexOf(S.cl)], beat = m.onKick || time - lastK > 1.4 && Math.floor(time / T / 1.0) !== Math.floor((time - dt) / T / 1.0); for (const q of S.birds) { if (beat) q.push = 1; q.push = Math.max(0, q.push - dt / .5); q.x += q.dir * v * q.sp * (.55 + 1.1 * q.push) * dt + q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-dt * 1.6); q.vy *= Math.exp(-dt * 2.4); q.y = mix(q.y, LANES[q.l], 1 - Math.exp(-dt * .8)); q.a += q.spin * dt; q.spin *= Math.exp(-dt * 1.3); if (Math.abs(q.spin) < .4) q.a = mix(q.a, Math.round(q.a / 6.2832) * 6.2832, 1 - Math.exp(-dt * 4)); if (q.x * q.dir > 6.8) { q.x -= q.dir * 13.4; q.y = LANES[q.l] + (R() - .5) * .3; } }
    if (S.phase !== 'carry') return; const s = S.sk; for (const q of S.birds) if (Math.hypot(q.x - s.pk[0], q.y - s.pk[1]) < .34 || Math.hypot(q.x - s.x, (q.y - s.y) * .8) < .44) { const d = Math.sign(q.x - s.x) || 1; q.spin += 11 * d; q.vx += d * 2; poked(); S.b.v = [q.dir * (3 + R() * 2), -1 + R() * 2.4, .5]; S.b.taken = true; snd.tone(.12, 620, .16, { type: 'triangle', to: 380 }); snd.tone(.09, 540, .14, { type: 'triangle', to: 300, at: .13 }); break; }
  }
  function birdHit(b) { if (b.p[2] > .5 || b.goal) return false; for (const q of S.birds) { if (Math.abs(b.p[1] - q.y) > .5 || Math.abs(b.p[0] - q.x) > .6) continue; const c = Math.cos(q.a) * .17, d = Math.sin(q.a) * .17, s = Math.hypot(...b.v), n = knock(b, [q.x - c, q.y - d, .14], [q.x + c, q.y + d, .15], .14, .35); if (n) { q.spin += (R() < .5 ? -1 : 1) * (5 + s * .5); q.vx -= n[0] * s * .10; q.vy -= n[1] * s * .10; b.v[1] *= .6; b.bird = 1; b.tumble = 1; snd.noise(.14, 460, .14, { type: 'lowpass', to: 180 }); snd.tone(.1, 700, .14, { type: 'triangle', to: 420, at: .05 }); return false; } } return false; }
  /** the computer looks for a way between them; how far ahead it sees goes with its level */
  function dodge(s, want, L) { const v = BSP[CHL.indexOf(S.cl)]; let bst = want, bd = -9; for (let x = -2.8; x <= 2.81; x += .4) { let m = 3; for (const q of S.birds) { const t = (q.y - s.y) / Math.max(1.5, s.v); if (t < -.15 || t > (L === LV.easy ? .8 : 1.8)) continue; const at2 = q.x + q.dir * v * q.sp * t, me = mix(s.x, x, clamp(t * 1.6, .25, 1)); m = Math.min(m, Math.abs(at2 - me)); } const k = Math.min(1.1, m) * 3 - Math.abs(x - want) * .35; if (k > bd) { bd = k; bst = x; } } return bst; }
  const clearShot = P => S.birds.every(q => q.y < P[1] || Math.abs(q.x + q.dir * .4 - P[0] * q.y / Math.min(-.5, P[1])) > .5);
  const put = (m, p, q, s = [1, 1, 1]) => { const o = { a: [], n: [], c: m.c, i: m.i }; for (let k = 0; k < m.a.length; k += 3) { const a = qRot(q, [m.a[k] * s[0], m.a[k + 1] * s[1], m.a[k + 2] * s[2]]), n = V.norm(qRot(q, [m.n[k] / s[0], m.n[k + 1] / s[1], m.n[k + 2] / s[2]])); o.a.push(a[0] + p[0], a[1] + p[1], a[2] + p[2]); o.n.push(...n); } return o; };
  const PB = [.016, .018, .026, .78], PW = [.80, .80, .76, .8], PO = [.86, .34, .02, .4], bird = G.mesh(Parlor.join(put(globe(3, (x, y, z) => z < .12 - .35 * x * x + (y > .5 ? .1 : 0) && z < .35 ? PW : PB), [0, 0, .135], NOQ, [.155, .30, .135]), put(globe(3, (x, y, z) => Math.abs(x) > .42 && z < .45 && z > -.55 && y > -.1 ? PW : z < -.4 ? PW : PB), [0, .30, .20], NOQ, [.098, .105, .10]), put(lathe([[0, -.02, PO], [.034, 0, PO], [.024, .05, PO], [.008, .085, PO], [0, .09]], 12), [0, .385, .185], qAxis(1, 0, 0, -Math.PI / 2 - .12)), ...[-1, 1].flatMap(s => [put(globe(2, [.9, .9, .9, .5]), [s * .066, .355, .235], NOQ, [.021, .021, .021]), put(globe(2, [.01, .01, .01, .1]), [s * .072, .368, .238], NOQ, [.012, .012, .012]), put(globe(2, PO), [s * .075, -.31, .05], qAxis(0, 0, 1, s * .25), [.045, .085, .018])]), put(globe(2, PB), [0, -.31, .15], qAxis(1, 0, 0, .3), [.05, .07, .02])));
  const flip = G.mesh(put(globe(2, (x, y, z) => z < -.2 ? PW : PB), [.10, -.03, 0], qAxis(0, 0, 1, -.35), [.13, .05, .016]));
  // ---- bumpers standing on the ice: they give the puck back faster than they got it
  const BUMPS = [[0, -5.0], [-1.35, -3.5], [1.35, -3.5], [-2.7, -1.6], [2.7, -1.6]], BR = .33, BHI = .34, BCOL = [[.85, .10, .06], [.95, .55, .03], [.95, .55, .03], [.04, .35, .85], [.04, .35, .85]];
  function bumpHit(b, L, dry) { b.long = 4.6; if (b.goal || b.p[2] > BHI + PK) return false; if (b.p[1] < -13 && b.v[1] < 0) b.done = true; for (const q of L) { const dx = b.p[0] - q.x, dy = b.p[1] - q.y, l = Math.hypot(dx, dy); if (l > BR + PK) continue; const nx = dx / (l || 1), ny = dy / (l || 1), vn = b.v[0] * nx + b.v[1] * ny; b.p[0] = q.x + nx * (BR + PK); b.p[1] = q.y + ny * (BR + PK); if (vn >= 0) continue; b.v[0] -= 2 * vn * nx; b.v[1] -= 2 * vn * ny; b.v[2] = 0; const s = Math.hypot(b.v[0], b.v[1]), k = clamp(s * .92 + 2.5, 11, 24) / (s || 1); b.v[0] *= k; b.v[1] *= k; b.bumps = (b.bumps || 0) + 1; b.out = '';
      if (!dry) { S.got = b.bumps; q.lit = 1; q.pop = 1; b.tumble = .4; snd.tone(.14, 392 * Math.pow(2, Math.min(12, b.bumps * 2) / 12), .22, { type: 'triangle' }); snd.noise(.09, 1500, .05); if (local(shooter())) U.say(String(b.bumps), 400); } } return false; }
  function tryBump(c) { const b = launch(c); let n = 0; while (!b.done && n++ < 1100) step(b, null, x => bumpHit(x, S.bumps, true)); return (b.bumps || 0) * (b.goal ? 2 : 1) + (b.goal ? 1 : 0); }
  const bumpM = G.mesh(lathe([[.36, 0, [.02, .02, .025, .6]], [.36, .035, [.02, .02, .025, .6]], [.335, .05, [.70, .72, .76, .12]], [.31, .07, [.70, .72, .76, .12]], [.27, .1, [.82, .82, .80, .4]], [.27, .19, [.70, .72, .76, .12]], [.33, .215, [.70, .72, .76, .12]], [.34, .235, [.70, .72, .76, .12]], [.33, .255]], 36)), capM = G.mesh(lathe([[.335, .25, [1, 1, 1, .28]], [.32, .29, [1, 1, 1, .28]], [.26, .325, [1, 1, 1, .28]], [.21, .338, [.9, .9, .88, .3]], [.13, .35, [1, 1, 1, .28]], [0, .36]], 36));
  function oddShade() { if (S.j) setJelly(); if (S.birds) for (const q of S.birds) G.flat(q.x + .03, q.y - .02, .002, .36, .2, [0, 0, 0], .42, 'shade', 0, q.a); if (S.bumps) for (const q of S.bumps) { G.flat(q.x + .05, q.y - .02, .002, .5, .46, [0, 0, 0], .42); if (q.lit) G.flat(q.x, q.y, .003, .95, .85, BCOL[q.i], .4 * q.lit); } }
  function oddThings() {
    if (S.j && RF) D(JM, pose([0, 0, 0], NOQ), [1, 1, 1], .4, { al: .13 }); if (S.birds) for (const q of S.birds) { const hop = .03 * q.push * Math.abs(Math.sin(q.push * 3)), Q = qMul(qAxis(0, 0, 1, q.a + (q.dir > 0 ? -Math.PI / 2 : Math.PI / 2)), qAxis(1, 0, 0, .07 * Math.sin(time * 5 + q.s))), P = [q.x, q.y, hop + .004]; D(bird, pose(P, Q, 1.12), [1, 1, 1], .8); for (const s of [-1, 1]) { const f = -.25 + .9 * q.push, w = qMul(Q, qMul(qAxis(0, 0, 1, s < 0 ? Math.PI : 0), qMul(qAxis(0, 0, 1, s * -f * .8), qAxis(0, 1, 0, .25 - f * .3)))); D(flip, pose(add(P, qRot(Q, [s * .14, .06, .17])), w, 1.12), [1, 1, 1], .7); } }
    if (S.bumps) for (const q of S.bumps) { const c = BCOL[q.i], k = 1 + .10 * q.pop; D(bumpM, pose([q.x, q.y, 0], NOQ), [1, 1, 1], 1); D(capM, pose([q.x, q.y, -.045 * q.pop], NOQ, k), c, 1.1, { emis: c.map(v => v * (.10 + 1.3 * q.lit)) }); }
  }
  // ---- the lesson: skate, shoot, a corner, the cut-back, and a turn in goal
  const lesson = () => { if (U.run !== 'classic') { U.run = 'classic'; start(); } const shot = c => { c.n = c.n == null ? S.n : c.n; if (S.n < c.n) c.n = S.n; return S.n > c.n && S.phase === 'show'; }, again = c => { c.n = S.n; return false; }, wideOf = () => S.span[1] - S.span[0]; return [
    { say: { pc: 'He skates in by himself. Move the pointer left and right, or hold ← and →, and he goes there.', touch: 'He skates in by himself. Drag left and right to move him.' }, done: c => { c.m = Math.max(c.m || 0, wideOf()); return c.m > 1.3; } },
    { say: { pc: 'Now shoot: hold the mouse button, or Space, and let go in the gold. Get one on the net.', touch: 'Now shoot: flick up at the net. Get one on target.' }, done: c => shot(c) && ('gsp'.includes(S.res) || again(c)) },
    { say: { pc: 'The ring is where it goes. Point at a top corner, or push the ring there with the arrows while you hold Space. Put one up there.', touch: 'It goes where you flick. Put one in the top half of the net.' }, done: c => shot(c) && ('gs'.includes(S.res) && S.shot.z > .55 || again(c)) },
    { say: 'Now fool him. Swing wide to one side, then cut back. He goes with you, so shoot low at the side you came from.', done: c => shot(c) && (S.res === 'g' && wideOf() > 1.2 || again(c)) },
    { say: { pc: 'Now you’re in goal. Stay in line with the puck: move the mouse or hold ← →. Drop with a click or ↓. Stop one.', touch: 'Now you’re in goal. Slide to stay in line with the puck, tap to drop. Stop one.' }, done: c => { if (!c.in) { c.in = 1; swap(true); } return shot(c) && ('skp'.includes(S.res) || again(c)); } }]; };
  // ---- your hands: drag to deke, flick up to shoot, pull back for a slapshot; in goal slide, tap, swipe
  const cv = U.cv, now = () => performance.now() / 1000; let drag = null, gdrag = null, aim = null; const keys = { gl: 0, gr: 0 };
  const canShoot = () => on() && !U.open() && local(shooter()) && S.phase === 'carry', canKeep = () => on() && !U.open() && local(keeper()) && ['ready', 'carry'].includes(S.phase);
  const wx = (X, Y, y) => RM.hit(X, Y, [0, 1, 0], y)[0];
  cv.addEventListener('pointerdown', e => {
    if (e.button === 2 && canKeep()) return mind('w'); if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), sh = canShoot(), kp = canKeep(); if (!sh && !kp) return;
    const split = mix(G.at(S.g.x, S.g.y, 0)[1], G.at(S.sk.x, S.sk.y, 1.6)[1], .5), cap = () => { try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } };
    if (sh && !drag && (!kp || y > split)) { drag = { id: e.pointerId, x0: x, y0: y, tx0: S.sk.tx, w0: wx(x, y, S.sk.y), pts: [[x, y, now()]], wind: false }; cap(); }
    else if (kp && !gdrag) { gdrag = { id: e.pointerId, x0: x, y0: y, t0: now(), tx0: S.g.tx, w0: wx(x, y, S.g.y), pts: [[x, y, now()]], moved: 0 }; cap(); }
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = U.spot(e); if (e.pointerType === 'mouse' && U.hm && canKeep() && !canShoot()) { if (!S.g.commit) S.g.tx = clamp(wx(x, y, S.g.y), -1.5, 1.5); if (gdrag) gdrag.moved = Math.max(gdrag.moved, Math.hypot(x - gdrag.x0, y - gdrag.y0) - 40); return; }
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
    const k = keyOf(e); if (!HAND[k] || !canShoot() && !canKeep()) return false; if (!canShoot() && !e.repeat) mind(k); return true;
  }
  /** in goal: down, Space and Enter drop into the butterfly (or get up), up pokes */
  function mind(k) { if (!canKeep()) return; const g = S.g, z = HAND[k][2]; if (z > 0) poke(S.pass ? S.pass.p : S.sk.pk); else if (z < 0 || HAND[k].length < 2) { if (g.bfT > .5) { g.bfT = 0; g.bfHold = 0; } else { g.bfT = 1; g.bfHold = 1.2; } snd.noise(.04, 600, .1, { to: 300 }); } }
  /** left and right: the skater leans that way as long as you hold it; the goalie slides */
  function myKeys(dt) {
    const sh = canShoot(), kp = canKeep(), two = here(), s = S.sk; if (sh && !S.pass) { const [x, z] = way(two ? S.turn : null); if (!U.holding()) { if (x) { s.tx = clamp(s.x + x * 1.8, -3.2, 3.2); s.kd = 1; } else if (s.kd) { s.kd = 0; s.tx = s.x + s.vx * .1; } } }
    if (sh && U.holding()) { let x = 0, z = 0; for (const k of 'wasd') if (held.has(k)) { x += HAND[k][1]; z += HAND[k][2]; } if (x || z) push(x * dt * .8, z * dt * .8); }
    const [gx] = kp && !(sh && !two) ? way(two ? 1 - S.turn : null) : [0]; keys.gl = gx < 0 ? 1 : 0; keys.gr = gx > 0 ? 1 : 0;
  }
  // ---- the mouse, the trackpad and the keyboard: he skates where you point; hold, and let go in the gold to shoot at the ring in the net.
  // With the keys the ring starts in the middle and the arrows push it to a corner while you hold.
  const reach = () => run() === 'bump' ? 2.6 : 1.12, push = (x, z) => { S.ring = [clamp(S.ring[0] + x * 3.6, -Math.max(.76, reach() - .4), Math.max(.76, reach() - .4)), clamp(S.ring[1] + z * 3.6, .08, 1.08)]; };
  const zone = () => { if (S.pass) { const c = S.hp + (S.pass.at - time) / 1.5, w = WIN[CHL.indexOf(S.cl)] / 1.5; return c > .98 || c + w < 0 ? null : [Math.max(0, c - w), Math.min(1, c + w)]; } return GOLD[CHL.indexOf(S.cl)]; };
  function letFly(p) { const [v, e, kind] = swat(p, GOLD[CHL.indexOf(S.cl)]), late = p > GOLD[CHL.indexOf(S.cl)][1]; shoot({ x: clamp(S.ring[0] + gauss() * e, -3, 3), z: Math.max(.02, S.ring[1] + gauss() * e + (late ? e * .8 : 0)), v: v * S.cl.pace, kind, held: 1 }); mem = [...mem.slice(-3), S.ring[0] * (S.cut || 0) < 0]; lows = [...lows.slice(-3), S.ring[1] < .42]; }
  const HANDS = { can: canShoot, get rate() { return S.pass ? 1.5 : .85; }, get label() { return S.pass && !zone() ? 'Wait for the puck' : 'Hold'; }, zone, nudge: (x, y) => { if (U.holding()) push(x, y); },
    point: (X, Y) => { const h = RM.hit(X, Y, [0, 1, 0], 0); S.eye = 1; S.ring = [clamp(h[0], -reach(), reach()), clamp(h[2], .06, 1.4)]; if (!S.pass) S.sk.tx = clamp(wx(X, Y, S.sk.y), -3.2, 3.2); },
    begin: () => { if (held.has(' ') || held.has('Enter')) { S.eye = 0; S.ring = [0, .5]; const x = S.sk.x; S.sk.tx = Math.abs(x) > .7 ? -Math.sign(x) * .7 : x + S.sk.vx * .3; } S.sk.st = 'wind'; S.sk.w = 0; snd.noise(.03, 1500, .2, { to: 800 }); }, lift: p => { S.hp = p; if (U.holding()) S.sk.w = Math.min(1, p / .6); else if (S.phase === 'carry') { S.sk.st = 'carry'; S.sk.w = 0; } }, go: p => { S.hp = 0; letFly(p); } }; U.hold(HANDS);
  /** the ring in the net. Two here on the keys: it goes away while you hold, so the goalie can't read it */
  function netRing() {
    if (U.touch || !canShoot() || here() || !U.hm || !(S.eye || U.holding())) return; const [x, z] = S.ring, p = G.at(x, 0, z), hot = U.holding(), al = hot ? 1 : Math.abs(x) >= reach() - .01 ? 0 : .7; if (!al) return;
    G.spot(p[0], p[1], 15.5, 15.5, [.02, .03, .05], .5 * al, 'ring', 0); G.spot(p[0], p[1], 14, 14, hot ? [1, .82, .3] : [.12, .32, .62], al, 'ring', 0); G.spot(p[0], p[1], 3, 3, hot ? [1, .82, .3] : [.12, .32, .62], al, 'disc', 0); G.flush();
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
  const api = U.api({ T: { get S() { return S; }, CHL, G, HANDS, swap, letFly, zone, push, shoot, cpuAim, poke, goalieAt, skaterAt, get time() { return time; }, hear, set cam(v) { cam = v; } }, state, hear,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, 0); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); } });
  api.destroy = () => { offKeys(); U.gone(); }; return api;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Shootout;
