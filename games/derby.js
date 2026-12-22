'use strict';
/* The home run derby, for the Games tab. Two rendered views of one ballpark at night (loudbox-2/games3d/derby.py):
   games/derby-bat-*.jpg, low behind the plate, where you bat; games/derby-field-*.jpg, high behind home, where a hit flies.
   Each has its lamps alone (-glow) and where the home colors go (-mask). The batter, the pitcher, the bat and the ball are live.
   The pitcher throws on the beat: every pitch reaches the plate on a beat of the song (the song's beat map when there is one, the
   kicks as they come otherwise). Tap the ball as it gets to the plate: when decides where it goes (early pulls it to left, late
   pushes it to right, too early or late is foul), where decides how it goes up (just under the ball lifts it, on it is a liner,
   over it beats it into the ground). Seven outs a round, two rounds; anything but a home run is an out, and so is a strike taken.
   A pitch thrown as the song drops is a bonus ball, gold: a home run off it counts two, and nothing off it is an out.
   Against the computer, two people on this phone, or a friend at the party; alone, for the most home runs. Needs games/parlor.js.
   x right (toward first base), y out to center field, z up; meters. Home plate is at the origin, the rubber at y = 18.44. */
const Derby = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qRot, qTurn, globe, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAMA = { eye: [0, -8.2, 4.2], at: [0, 18.44, .9], up: [0, 0, 1], tx: .62, ty: .56 }, CAMB = { eye: [0, -30, 23], at: [0, 50, 0], up: [0, 0, 1], tx: 1.0, ty: .66 };
const RUB = 18.44, MH = .25, DL = 99, DC = 122, WH = 3.0, RB = .0366, GR = 9.81, KD = .0052, SW = .14, OUTS = 7, FT = 3.281;
let ROUNDS = 2;
const wallD = phi => { const a = Math.min(1, Math.abs(phi) / 45); return DL + (DC - DL) * Math.pow(1 - a, .8) * (1 - .12 * a * (1 - a)); };
const ZONE = { x: .25, z0: .48, z1: 1.06 }, REL = [-.42, 17.05, 1.82], D0 = .035;
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const MODES = [['classic', 'Home runs', 'Anything but a home run is an out. Seven outs, two rounds'], ['house', 'Break the windows', 'Somebody put a row of houses in center field. Get their windows', 'here'], ['pool', 'Pool party', 'Drop it in a paddling pool. Not too hard, now', 'here'], ['fruit', 'Fruit stand', 'Swing at the fruit. Leave the bowling balls alone', 'here'], ['drum', 'Drum rally', 'A big drum sends it straight back. Keep it going', 'here']];
const HOW = { goal: 'Swing so the bat meets the ball as it reaches the plate. Pitches get there on the beat of the song.',
  keys: [['Space', 'Swing (Enter too)'], ['↑ ↓', 'Lift the swing for a higher hit, or flatten it (W S too)']],
  mouse: [['Point', 'Where the bat goes. Just under the ball lifts it'], ['Click', 'Swing, either button']],
  touch: [['Tap the ball', 'Swing as it gets to the plate. A little under it lifts it', 'tap']],
  two: { keys: [['Take turns', 'Same keys for both, a round each']], touch: [['Take turns', 'A round each', 'tap']] },
  tips: ['Too early pulls it left, too late sends it right. Way off is foul.', 'Outside the box is a ball. Let it go and it costs nothing.', 'A changeup looks the same but gets there later. Wait for the beat.', 'When the song drops you get a gold ball: a home run counts two, and it can’t be an out.'] };
/* how many a round: outs in the ordinary game, pitches or lives in the others */
const LEFT = { classic: [7, 'out', 'outs'], house: [6, 'pitch', 'pitches'], pool: [6, 'pitch', 'pitches'], fruit: [12, 'throw', 'throws'], drum: [3, 'ball', 'balls'] };
/* the row of houses, its front at y = HY: [middle, height to the eaves, brick]; and the pools: [x, y, radius, points] */
const HY = 84, HOUSES = [[-20.4, 10.6, [.30, .085, .055]], [-6.8, 12.4, [.50, .42, .30]], [6.8, 10.2, [.13, .20, .28]], [20.4, 11.8, [.46, .21, .07]]], HWD = 6.7, ROOF = 3.4, ROW = 27.1;
const POOLS = [[1, 72, 8.6, 1], [-35, 62, 7.4, 2], [33, 66, 7.2, 2], [-19, 95, 6.2, 3], [15, 46, 5.2, 3], [-13, 47, 4.8, 3], [43, 92, 5.6, 5]], PZ = .82;
/* the challenge, for everyone batting. sweet: how far from the right spot under the ball a tap still makes good contact (m), win: the
   timing window (s), help: how much of your miss up or down counts, mix: how often each pitch comes (fastball, changeup, curve, slider),
   sp: fastball speeds (m/s), loc: how far from the middle of the zone pitches go, balls: how often one misses the zone, carry: how far
   the ball flies for the same hit (the night air) */
const CHL = [{ sweet: .12, win: .1, help: .5, mix: [1, 0, 0, 0], sp: [29, 31], loc: .05, balls: 0, carry: 1.02 },
  { sweet: .12, win: .085, help: .75, mix: [.72, .28, 0, 0], sp: [30, 36], loc: .12, balls: .05, carry: 1 },
  { sweet: .10, win: .075, help: 1, mix: [.45, .25, .3, 0], sp: [31, 38], loc: .16, balls: .1, carry: 1 },
  { sweet: .08, win: .062, help: 1, mix: [.35, .2, .2, .25], sp: [33, 41], loc: .2, balls: .12, carry: .93 }];
/* the computer at the plate: how far off its timing is (s), how far off its aim (m), how often it chases a ball */
const LV = { easy: { et: .07, ed: .085, chase: .4 }, normal: { et: .052, ed: .062, chase: .25 }, hard: { et: .038, ed: .046, chase: .12 } };
/* the pitches: [name, speed against the fastball, break across (+ toward first base, away from a right-handed batter), break down] */
const KINDS = [['Fastball', 1, .02, -.04], ['Changeup', .8, -.12, .16], ['Curveball', .74, .24, .44], ['Slider', .86, .3, .14]];
/* sides: [name, main, second, lights]. City names, never a club's */
const TEAMS = [['House colors', '#1B3263', '#C8202E', '#F4C542'], ['New York, navy and gray', '#0C2340', '#8D98A3', '#C4CED3'], ['Boston, red and navy', '#BD3039', '#0C2340', '#F2E0B0'],
  ['Chicago, royal and red', '#0E3386', '#CC3433', '#F2F2F2'], ['Los Angeles, royal blue', '#005A9C', '#EF3E42', '#F2F2F2'], ['St. Louis, red', '#C41E3A', '#0C2340', '#FEDB00'],
  ['San Francisco, black and orange', '#27251F', '#FD5A1E', '#EFD19F'], ['Detroit, navy and orange', '#0C2340', '#FA4616', '#F2F2F2'], ['Pittsburgh, black and gold', '#27251F', '#FDB827', '#FDB827'],
  ['Houston, navy and orange', '#002D62', '#EB6E1F', '#F4911E'], ['Seattle, navy and teal', '#0C2C56', '#005C5C', '#C4CED4'], ['Toronto, blue', '#134A8E', '#1D2D5C', '#E8291C'],
  ['Atlanta, navy and red', '#13274F', '#CE1141', '#EAAA00'], ['Oakland, green and gold', '#003831', '#EFB21E', '#EFB21E'], ['San Diego, brown and gold', '#2F241D', '#FFC425', '#FFC425'],
  ['Milwaukee, navy and gold', '#12284B', '#FFC52F', '#FFC52F'], ['Baltimore, orange and black', '#DF4601', '#1A1A1A', '#F2F2F2'], ['Kansas City, royal and gold', '#004687', '#BD9B60', '#BD9B60'],
  ['Philadelphia, red and blue', '#E81828', '#002D72', '#F2F2F2'], ['Miami, black and blue', '#1A1A1A', '#00A3E0', '#EF3340'], ['Tampa, navy and sky', '#092C5C', '#8FBCE6', '#F5D130'],
  ['Cleveland, navy and red', '#00385D', '#E50022', '#F2F2F2'], ['Minneapolis, navy and red', '#002B5C', '#D31145', '#B9975B'], ['Cincinnati, red and black', '#C6011F', '#1A1A1A', '#F2F2F2'],
  ['Denver, purple and black', '#333366', '#1A1A1A', '#C4CED4'], ['Phoenix, red and sand', '#A71930', '#E3D4AD', '#E3D4AD'], ['Arlington, blue and red', '#003278', '#C0111F', '#F2F2F2'],
  ['Washington, red and navy', '#AB0003', '#14225A', '#F2F2F2'], ['Anaheim, red and navy', '#BA0021', '#003263', '#C4CED4'], ['Chicago, black and silver', '#27251F', '#C4CED4', '#C4CED4']];
const NC = TEAMS.length; if (typeof League !== 'undefined') TEAMS.push(...League.rows); const LG = nick => typeof League === 'undefined' ? 0 : NC + League.rows.findIndex(r => r.nick === nick);
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const gauss = () => (R() + R() + R() + R() - 2) * .87;
const at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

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
/** the joints from the pelvis, the axis up the spine, the left side (index 0 of each pair is the right) and the front */
function body(pel, A, L, F, hands, feet, knee, elb) {
  const neck = add(pel, A, .52), head = add(neck, A, .16), sh = [add(add(neck, A, -.05), L, -.19), add(add(neck, A, -.05), L, .19)], hip = [add(pel, L, -.1), add(pel, L, .1)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .29, .3, elb ? elb[i] : add(add(L.map(v => v * (i ? 1 : -1)), A, -.6), F, -.3))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44, .44, add(knee, L, i ? .25 : -.25)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}

/* ---- a pitch: { k kind, s speed, T [x, z] where it crosses the front of the plate, br [across, down] its break, tf time in the air }.
   From the hand to the plate along the line, gravity bowing it, the break coming late (as the square of the way gone) */
function pitchAt(p, t) {
  const u = t / p.tf, nb = [p.T[0] - p.br[0], 0, p.T[1] + p.br[1]], q = at(p.from || REL, nb, u);
  return [q[0] + p.br[0] * u * u, q[1], q[2] + .5 * GR * t * (p.tf - t) - p.br[1] * u * u];
}
function makePitch(cl, wantBall) {
  let r = R(), k = 0; for (; k < 3; k++) { if (r < cl.mix[k]) break; r -= cl.mix[k]; } const K = KINDS[k], s = mix(cl.sp[0], cl.sp[1], R()) * K[1];
  let x = gauss() * cl.loc, z = mix(ZONE.z0, ZONE.z1, .5) + gauss() * cl.loc * .9;
  if (wantBall) { const side = R() < .5 ? -1 : 1; if (R() < .6) x = side * (ZONE.x + .1 + R() * .2); else z = R() < .5 ? ZONE.z0 - .12 - R() * .2 : ZONE.z1 + .1 + R() * .2; }
  x = clamp(x, -.6, .6); z = clamp(z, .2, 1.45); if (cl.slow) return { k: 0, s, T: [x, z], br: [0, 0], tf: cl.slow * (.94 + R() * .12) }; const tf = Math.hypot(REL[1], REL[0] - x) / (s * .96);
  return { k, s, T: [x, z], br: [K[2] * (.8 + R() * .4), K[3] * (.8 + R() * .4)], tf };
}
const isBall = p => Math.abs(p.T[0]) > ZONE.x + RB || p.T[1] < ZONE.z0 - RB || p.T[1] > ZONE.z1 + RB;
/** what a swing does to a pitch: e how late the bat was (s), d how far under the ball it went (m) */
function hitOf(p, e, d, cl) {
  if (Math.abs(e) > cl.win * 2.3 || Math.abs(d - D0) > cl.sweet * 2.1) return { miss: true };
  const qt = clamp(1 - Math.pow(e / cl.win, 2), 0, 1), qd = clamp(1 - Math.pow((d - D0) / cl.sweet, 2), 0, 1);
  const v = 19 + 33 * qt * Math.sqrt(qd) + (p.s - 32) * .3, la = clamp((cl.mid || 28) + (d - D0) * (cl.ang || 330) + gauss() * 2.5 * (cl.calm || 1), -35, 82), phi = e / cl.win * 36 - p.T[0] * 70 + gauss() * 3 * (cl.calm || 1);
  return { v: +v.toFixed(2), la: +la.toFixed(2), phi: +phi.toFixed(2), q: +(qt * Math.sqrt(qd)).toFixed(3) };
}
/* ---- a hit in the air: drag and gravity, the wall, the seats past it, the grass. h: { v, la, phi }; carry: the night air */
function launch(h, carry, from) {
  const a = h.la * Math.PI / 180, f = h.phi * Math.PI / 180; return { p: from.slice(), v: [h.v * Math.cos(a) * Math.sin(f), h.v * Math.cos(a) * Math.cos(f), h.v * Math.sin(a)], k: KD / carry, t: 0, hr: false, wall: false, foul: false, ground: 0, done: false, rest: 0, top: 0, seats: false };
}
const HS = 1 / 240, FAST = 1.3;
function fly(b) {
  if (b.done) return; b.t += HS; const v = b.v, p = b.p, sp = Math.hypot(...v);
  if (!b.seats) { for (let i = 0; i < 3; i++) v[i] -= b.k * sp * v[i] * HS; v[2] -= GR * HS; } for (let i = 0; i < 3; i++) p[i] += v[i] * HS; b.top = Math.max(b.top, p[2]);
  const r = Math.hypot(p[0], p[1]), phi = Math.atan2(p[0], p[1]) * 180 / Math.PI, fair = Math.abs(phi) <= 45 && p[1] > 0;
  if (!b.ground && !b.hr && !b.wall && p[2] <= RB && !fair && r > 2) b.foul = true;
  if (fair && !b.seats) {
    const D = wallD(phi);
    if (!b.hr && r >= D && r - Math.hypot(v[0], v[1]) * HS < D) { if (p[2] > WH + RB) b.hr = true; else if (!b.ground || sp > 3) { const n = [p[0] / r, p[1] / r], vn = v[0] * n[0] + v[1] * n[1]; if (vn > 0) { v[0] -= 1.45 * vn * n[0]; v[1] -= 1.45 * vn * n[1]; p[0] = n[0] * (D - .05); p[1] = n[1] * (D - .05); b.wall = true; } } }
    if (b.hr && r > D + 1.6 && p[2] <= WH + .55 + (r - D - 2.2) * .59) { b.seats = true; b.land = p.slice(); v[0] *= .2; v[1] *= .2; v[2] = Math.abs(v[2]) * .15; }
  }
  if (b.seats) { b.rest += HS; if (b.rest > 1.2) b.done = true; return; }
  if (p[2] < RB) { p[2] = RB; if (!b.ground) { b.ground = 1; b.first = p.slice(); if (!fair && !b.hr) b.foul = true; } if (v[2] < 0) v[2] = v[2] < -1.2 ? -v[2] * .38 : 0; const f = Math.exp(-HS * (v[2] ? 3.2 : 1.6)); v[0] *= f; v[1] *= f; }
  b.rest = sp < .6 && p[2] <= RB + .01 ? b.rest + HS : 0; if (b.rest > .3 || b.t > 7) b.done = true;
}
/** how far a hit would have gone had nothing stopped it: [feet, where it lands] */
function carryOf(h, carry, from) { const b = launch(h, carry, from); for (let i = 0; i < 4000 && b.p[2] > 0; i++) { const v = b.v, sp = Math.hypot(...v); for (let j = 0; j < 3; j++) v[j] -= b.k * sp * v[j] * HS; v[2] -= GR * HS; for (let j = 0; j < 3; j++) b.p[j] += v[j] * HS; } return Math.round(Math.hypot(b.p[0], b.p[1]) * FT); }

/* ---- keyframes: [t, { name: [x, y, z] }], eased from one to the next; the ones named in dirs are directions, kept unit length */
function keyAt(K, t, dirs) {
  if (t <= K[0][0]) return K[0][1]; const n = K.length - 1; if (t >= K[n][0]) return K[n][1];
  let i = 0; while (K[i + 1][0] < t) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], u = ease((t - t0) / (t1 - t0)), o = {};
  for (const k in a) { const v = at(a[k], b[k], u); o[k] = dirs && dirs.includes(k) ? nrm(v) : v; } return o;
}
/* ---- the pitcher, a right-hander on the mound facing the plate: t from the moment he lets go (before it, t < 0) */
const M0 = MH + .06, PK = [
  [-1.45, { pel: [.05, 17.05, .2 + .86], A: [0, -.1, 1], r: [-.2, 16.6, 1.05], l: [.2, 16.6, 1.05], fr: [-.35, 16.95, .17], fl: [.25, 16.95, .17] }],
  [-1.05, { pel: [0, 18.55, MH + .93], A: [0, 0, 1], r: [-.06, 18.3, MH + 1.25], l: [.06, 18.3, MH + 1.25], fr: [-.12, 18.46, M0], fl: [.2, 18.62, M0] }],
  [-.62, { pel: [.02, 18.58, MH + .97], A: [0, .12, 1], r: [-.04, 18.36, MH + 1.32], l: [.08, 18.36, MH + 1.32], fr: [-.12, 18.46, M0], fl: [.06, 18.6, MH + .62] }],
  [-.2, { pel: [0, 18.02, MH + .8], A: [0, .08, 1], r: [-.66, 18.85, MH + 1.52], l: [.46, 17.5, MH + 1.32], fr: [-.12, 18.44, M0], fl: [.12, 17.2, .32] }],
  [0, { pel: [-.04, 17.52, MH + .7], A: [0, -.52, .86], r: REL, l: [.28, 17.4, 1.1], fr: [-.14, 18.25, MH + .16], fl: [.12, 16.95, .23] }],
  [.32, { pel: [.02, 17.28, .2 + .7], A: [.05, -.8, .6], r: [.38, 16.75, .78], l: [.34, 17.3, 1.0], fr: [-.2, 17.5, .48], fl: [.12, 16.95, .23] }],
  [.85, { pel: [.05, 17.05, .2 + .86], A: [0, -.1, 1], r: [-.2, 16.6, 1.05], l: [.2, 16.6, 1.05], fr: [-.35, 16.95, .17], fl: [.25, 16.95, .17] }]];
const PQ = [[-.66, PK[0][1]], ...PK.slice(3)];   /* quick, one after another: no wind-up */
function pitcherAt(t, idle, K = PK) {
  const k = keyAt(K, t, ['A']), F = [0, -1, 0], L = nrm(V.cross(k.A, F)), bob = idle ? .012 * Math.sin(idle) : 0;
  return body(add(k.pel, [0, 0, bob]), k.A, L, nrm(V.cross(L, k.A)), [k.r, k.l], [k.fr, k.fl], F);
}
/* ---- the batter, a right-hander in the box on the third base side. sw: the swing, { t0 when the bat starts, aim [x, z] where it
   meets the plate }; t: now; st: the stride, when the pitcher lets go. g: where the bottom hand holds the bat, b: the bat's way */
const BK = [[-SW - .03, { g: [-.70, -.34, 1.42], b: [.15, -.35, .92], F: [1, 0, 0], A: [-.08, -.06, 1] }],
  [-SW * .5, { g: [-.74, -.24, 1.22], b: [.08, -.92, .36], F: [1, .1, 0], A: [-.06, -.04, 1] }],
  [0, { g: [-.40, -.02, 1.0], b: [.97, .12, -.2], F: [1, .4, 0], A: [-.02, .02, 1] }],
  [.07, { g: [-.36, .22, 1.06], b: [.45, .86, .05], F: [.8, .7, 0], A: [-.02, .08, 1] }],
  [.2, { g: [-.62, .30, 1.36], b: [-.55, .55, .62], F: [.4, 1, 0], A: [-.04, .12, 1] }],
  [.45, { g: [-.92, .06, 1.52], b: [-.55, -.35, .76], F: [.3, 1, 0], A: [-.05, .12, 1] }]], BD = ['b', 'F', 'A'];
function batterAt(t, sw, st, idle) {
  let k = BK[0][1], c = 0;
  if (sw) { const ts = t - (sw.t0 + SW); k = keyAt(BK, ts, BD); if (ts > 1.1) { const back = ease(clamp((ts - 1.1) / .7, 0, 1)); k = keyAt([[0, BK[5][1]], [1, BK[0][1]]], back, BD); }
    c = Math.exp(-Math.pow(ts / .12, 2)); k = { ...k, g: add(k.g, [(sw.aim[0] - .12) * c, 0, (sw.aim[1] - .875) * c]) }; }
  else if (idle) { const w = Math.sin(idle * 1.3) * .05; k = { ...k, b: nrm(add(k.b, [w, 0, 0])) }; }
  /* the stride: the front foot comes up as the pitcher lets go and down again before the ball is there */
  const sr = st == null ? 1 : clamp((t - st + .15) / .32, 0, 1), lift = Math.sin(Math.PI * sr) * .1, swung = sw ? clamp((t - sw.t0) / (SW + .12), 0, 1) * (1 - clamp((t - sw.t0 - SW - 1.1) / .7, 0, 1)) : 0;
  const F = nrm(k.F), A = nrm(k.A), L = nrm(V.cross(A, F)), pel = [-.84, -.07 + .1 * sr + .04 * swung, .84 - .03 * sr - .03 * swung];
  const fl = [-.83, .28 + .12 * sr, .06 + lift], fr = [-.86 + .1 * swung, -.42 + .03 * swung, .06 + .07 * swung], g = k.g, top = add(g, k.b, .09);
  const j = body(pel, A, L, F, [top, g], [fr, fl], add(F, [0, 0, .2]));
  j.bat = { g: add(g, k.b, -.06), b: k.b }; return j;
}

const WORDS = { hr: 'Home run!', foul: 'Foul ball', gr: 'Grounder', fly: 'Fly out', ln: 'Lined out', wall: 'Off the wall', pop: 'Popped up', miss: 'Swing and a miss', strike: 'Strike', ball: 'Ball' };
function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = (i, hr) => `${U.who[i].you ? 'You win' : U.who[i].name + ' wins'}, ${hr[i]} to ${hr[1 - i]}`;
  const U = table(o, { id: 'derby', short: q => { LEFT.classic[0] = q ? 4 : 7; ROUNDS = q ? 1 : 2; }, name: 'Home run derby', modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), challenge: 'Easy throws straight with a big sweet spot; Hard mixes in curveballs and changeups, still on the beat; Pro throws everything, harder, with a smaller sweet spot and a ball that carries less',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looks: TEAMS, look0: String(LG('Goats')), league: true, menu: d => teamMenu(d),
    motion: 'Hold the phone like a bat and swing it as the pitch gets there. Tip the top of the phone back to lift the ball, forward to hit it on a line.', swing: m => mswing(m),
    cpu: 'A derby against the computer, two rounds each:', solo: 'By yourself, two rounds for your best', two: 'Two players here, taking rounds', friend: true,
    colors: { pt1: '#F3F1EA', pt2: '#B9B6AA', pbg: '10,14,24', pac: '#F4C542', pon: '#151005' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const n = U.who.length; if (n < 2 && run() !== 'classic') return `<p>${S.hr[0]} ${NAME()[S.hr[0] === 1 ? 0 : 1]}${S.hr[0] > S.best0 ? '. Your best yet' : `. Your best is ${S.best0}`}.</p>`; if (n < 2) return `<p>${S.hr[0]} home run${S.hr[0] === 1 ? '' : 's'}${S.hr[0] > S.best0 ? '. Your best yet' : S.best0 ? `. Your best is ${S.best0}` : ''}${S.long[0] ? `, the longest ${S.long[0]} feet` : ''}.</p>`; const w = S.hr[0] === S.hr[1] ? -1 : S.hr[0] > S.hr[1] ? 0 : 1; return `<p>${w < 0 ? `A tie, ${S.hr[0]} each` : won(w, S.hr)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.derby .pl small{font-variant-numeric:tabular-nums}.derby .say.xl{letter-spacing:.01em}@media (max-aspect-ratio:1/1){.derby .ht{bottom:calc(var(--ib,0px) + 68px);max-width:calc(100% - 28px)}}@media (min-aspect-ratio:1/1){.derby .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(320px,34%);text-align:left}}';
  U.root.append(st);
  const { G, snd } = U, RA = room(G, CAMA), RF = room(G, CAMB), B = o.base || 'games/', T = n => G.texture(B + 'derby-' + n + '.jpg');
  const TX = { bat: [T('bat-base'), T('bat-glow'), T('bat-mask')], field: [T('field-base'), T('field-glow'), T('field-mask')] };
  // ---- the two sides: yours, and the one that pitches (and bats second)
  let away = keep.get('derby-away') || String(LG('Moths')); if (!TEAMS[away]) away = '1'; League.art(B);
  const teamMenu = d => League.menu(d, U, TEAMS, [{ label: 'Your team', get: U.look.get, set: v => { U.look.set(v); bar(); }, own: true }, { label: 'The other side', get: () => away, set: v => { away = v; keep.set('derby-away', v); bar(); } }]);
  const sideT = i => i ? League.apart(League.pick(TEAMS, away), U.look.now()) : U.look.now(), emOf = i => { const t = sideT(i); return t.em == null ? '' : League.css(t.em); };
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.02, .02, .02], [.30, .20, .10]];
  const WHITE = [.80, .79, .74], GRAY = [.42, .43, .45];
  /** what a batter wears: side 0 the colors picked for the park, 1 the other side's; the pitcher wears the road grays */
  function kit(side, n) {
    const L = U.looks(), t = sideT(1), c = side ? [lin(t[1]), lin(t[2]), lin(t[3])] : L ? [L[0], L[1], L[2]] : [lin(TEAMS[0][1]), lin(TEAMS[0][2]), lin(TEAMS[0][3])];
    return { shirt: side ? GRAY : WHITE, sleeve: c[0], pants: side ? GRAY : WHITE, belt: c[0], socks: c[0], helmet: c[0], glove: c[1], skin: SKIN[n % 4], hair: HAIR[n % 4], shoe: [.03, .03, .03] };
  }
  const PKIT = { shirt: GRAY, sleeve: [.03, .05, .12], pants: GRAY, belt: [.03, .05, .12], socks: [.03, .05, .12], helmet: [.03, .05, .12], glove: [.28, .14, .06], skin: SKIN[2], hair: HAIR[1], shoe: [.03, .03, .03], cap: true };
  // ---- the live things
  const M = {
    torso: G.mesh(loft([[.13, .09, -.06], [.15, .1, .02], [.145, .095, .13], [.165, .105, .28], [.185, .112, .4], [.17, .1, .47], [.09, .07, .53], [.04, .04, .555]], 20)),
    pants: G.mesh(loft([[.09, .07, -.21], [.15, .11, -.15], [.165, .115, -.03], [.155, .105, .08], [.14, .095, .12]], 20)), belt: G.mesh(loft([[.158, .108, .06], [.16, .11, .1]], 20)),
    neck: G.mesh(limb(.1, .05, .048, 10)), head: G.mesh(blob(.098, .108, .118)), hair: G.mesh(blob(.104, .112, .1)),
    helmet: G.mesh(blob(.118, .13, .11)), brim: G.mesh(blob(.08, .05, .012)), flap: G.mesh(blob(.03, .06, .07)),
    ua: G.mesh(limb(.29, .056, .046)), fa: G.mesh(limb(.29, .045, .036)), hand: G.mesh(blob(.036, .026, .05)), mitt: G.mesh(blob(.075, .05, .12)),
    th: G.mesh(limb(.44, .082, .06)), shin: G.mesh(limb(.43, .058, .042)), shoe: G.mesh(blob(.048, .055, .13)),
    bat: G.mesh(loft([[.0, .0, -.004], [.021, .021, 0], [.021, .021, .012], [.013, .013, .03], [.0125, .0125, .3], [.017, .017, .45], [.029, .029, .6], [.033, .033, .7], [.033, .033, .83], [.026, .026, .855], [0, 0, .862]], 16))
  }, STUB = G.mesh(loft([[.0, .0, -.004], [.021, .021, 0], [.021, .021, .012], [.013, .013, .03], [.0125, .0125, .3], [.014, .010, .36], [.004, .009, .43], [0, 0, .44]], 16)), BARREL = G.mesh((() => { const m = loft([[0, 0, -.24], [.006, .012, -.22], [.017, .015, -.16], [.029, .029, .0], [.033, .033, .1], [.033, .033, .23], [.026, .026, .255], [0, 0, .262]], 16); m.c = m.c.map((v, i) => [.62, .44, .26, .9][i % 4]); return m; })());
  /* the ball: white leather, the red stitched seam that runs round it like two joined horseshoes */
  const SEAM = Array.from({ length: 240 }, (_, i) => { const t = i / 240 * Math.PI * 2, a = .62, b = .38, z = 2 * Math.sqrt(a * b) * Math.sin(2 * t); return nrm([a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), z]); });
  const ballM = G.mesh(globe(4, (x, y, z) => { let m = 9; for (const s of SEAM) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (d < m) m = d; } return m < .006 ? [.62, .06, .05, .4] : m < .014 ? [.86, .84, .78, .35] : [.94, .93, .88, .3]; }));
  // ---- the state of play
  let byMouse = false, time = 0, beat = .55, lastK = -9, off = null, map = null, flash = 0, hot = 0, roar = 0, tap = null, aimKey = 0, view = 'A', vz = { s: 0, cx: 0, cy: 0, z: 1, tp: [0, 0] }, trail = [];
  const on = () => U && U.on(), best = k => +keep.get('derby-best-' + k) || 0, run = () => on() ? U.run : 'classic', bestKey = () => (run() === 'classic' ? '' : run() + '-') + (on() ? U.challenge : 'normal');
  const NAME = () => ({ house: ['point', 'points'], pool: ['point', 'points'], fruit: ['point', 'points'], drum: ['hit', 'hits'] }[run()] || ['home run', 'home runs']);
  const fresh = () => ({ made: 0, streak: 0, longest: 0, log: null, force: '', bits: [], stains: [], panes: null, pools: null, drum: null, rally: 0, snap: 0, turn: 0, round: 0, outs: 0, hr: [0, 0], long: [0, 0], phase: 'free', t: 0, p: null, sw: null, b: null, h: null, res: '', n: 0, st: null, bonusNext: false, auto: 1.2, idle: 0,
    cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best0: best(bestKey()), faces: [R() * 4 | 0, R() * 4 | 0] });
  S = fresh();
  /* who bats: in a derby they take rounds; with nobody playing, the computer bats for show */
  const batter = () => U.who.length ? U.who[S.turn] : { cpu: 'normal', name: 'Batter' };
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? 0 : S.turn, lvOf = w => LV[w && w.cpu] || LV.normal;
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', L = LEFT[run()], left = L[0] - S.outs; if (U.free) return U.bar([{ name: U.who[0].name, big: S.hr[0], small: `${S.hr[0] === 1 ? NAME()[0][0].toUpperCase() + NAME()[0].slice(1) : NAME()[1][0].toUpperCase() + NAME()[1].slice(1)}, ${S.made} ${S.made === 1 ? 'pitch' : 'pitches'} · ` + (run() === 'classic' ? `longest ${S.long[0]} ft` : `best run ${S.longest}`), on: true }]), hint();
    U.bar(U.who.map((w, i) => ({ name: w.name, em: emOf(i), big: S.hr[i], small: i === S.turn && S.phase !== 'over' ? `Round ${S.round + 1} · ${left} ${L[left === 1 ? 1 : 2]} left${tag}` : (S.long[i] ? `Longest ${S.long[i]} ft` : U.who.length < 2 ? '' : `Round ${Math.min(ROUNDS, S.round + (i < S.turn ? 2 : 1))}`) + (i === 0 && i !== S.turn ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    hint();
  }
  function hint() {
    if (!on()) return; const me = local(batter()) && ['ready', 'wind', 'pitch'].includes(S.phase) && S.n < 3;
    if (!me) return U.hint(batter().far && S.phase === 'ready' ? `${batter().name} is up.` : '');
    const m = run(), a = m === 'fruit' ? 'Swing at the fruit, let the bowling balls go by. ' : m === 'drum' ? 'Hit it back at the drum, on the beat. ' : m === 'pool' ? (U.touch ? 'Tap over the ball to keep it short. ' : 'The chalk line is how far it goes. ') : m === 'house' ? (U.touch ? 'Tap right on the ball for a line drive. ' : 'The chalk line is how high it gets there. ') : 'Pitches land on the beat. ';
    U.hint(a + (U.touch ? 'Tap as the ball reaches the plate' + (m === 'classic' ? ': a little under it lifts it.' : '.') : byMouse ? 'Click as it reaches the plate. Point just under the ball to lift it, over it to keep it down.' : 'Press Space as it reaches the plate. ↑ ↓ lift or flatten the swing.'));
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, round: S.round, outs: S.outs, hr: S.hr.slice(), long: S.long.slice(), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = clamp(m.turn | 0, 0, Math.max(0, U.who.length - 1)); S.round = clamp(m.round | 0, 0, ROUNDS - 1); S.outs = clamp(m.outs | 0, 0, OUTS); S.hr = [0, 1].map(i => clamp(((m.hr || [])[i]) | 0, 0, 999)); S.long = [0, 1].map(i => clamp(((m.long || [])[i]) | 0, 0, 999));
    S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); ready(); bar();
  }
  function start() { S = fresh(); aimKey = { house: -.025, pool: -.0375 }[run()] || 0; if (run() === 'house') S.panes = panes(); if (run() === 'pool') S.pools = POOLS.map(([x, y, r, n], i) => ({ x, y, r, n, i, a: R() * 6, w: 0, hit: [0, 0], ht: 9, dv: 0 })); if (run() === 'drum') S.drum = { a: 0, v: 0, at: [0, 0] }; view = 'A'; trail = []; tap = null; ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${batter().you && U.net ? 'You' : batter().name} up first` : U.free ? 'As long as you like' : run() === 'classic' ? 'Play ball' : U.modeName(), 1100); }
  function stop() { S = fresh(); view = 'A'; trail = []; tap = null; }
  function ready() { if (S.sw) S.lastSw = S.sw; if (S.p) S.lastR = S.p.r; S.phase = 'ready'; S.t = 0; S.rally = 0; S.snap = 0; S.p = null; S.sw = null; S.b = null; S.h = null; S.res = ''; trail = []; }
  // ---- the beat: when the song's beats come, on this game's clock
  function nextBeat(need) {
    if (map && off != null) { const N = map.notes; let lo = 0, hi = N.length; const s = need + off; while (lo < hi) { const m = (lo + hi) >> 1; if (+N[m] < s) lo = m + 1; else hi = m; } if (lo < N.length && +N[lo] - s < 2.5) return +N[lo] - off; }
    if (lastK > time - 3) return lastK + beat * Math.ceil((need - lastK) / beat); return need;
  }
  /** the next pitch: the pitcher is set, then winds up so the ball gets there on a beat */
  function schedule(given) {
    const m = run(), odd = m !== 'classic', q = CHL.indexOf(S.cl), cl = m === 'fruit' ? { ...S.cl, mix: [1, 0, 0, 0], loc: .1, slow: [.86, .76, .66, .58][q] } : m === 'drum' ? { ...S.cl, loc: .06, slow: .8 } : odd ? { ...S.cl, loc: .07 } : S.force ? { ...S.cl, mix: [1, 0, 0, 0], loc: .05 } : S.cl;
    const p = given || makePitch(cl, S.force ? S.force === 'ball' : !odd && R() < cl.balls); p.bonus = given ? !!given.bonus : !odd && S.bonusNext; S.bonusNext = false; if (m === 'fruit' && !given) { const n = [.2, .27, .33, .4][q]; p.th = R() < n && S.last !== 'ball' ? 'ball' : FRUITS[R() * FRUITS.length | 0]; S.last = p.th; } if (m === 'drum') p.from = DRUM;
    p.A = given ? time + clamp(+given.lead || 1.6, .6, 4) : nextBeat(time + (m === 'fruit' ? .62 : m === 'drum' ? .3 : 1.5) + p.tf); p.r = p.A - p.tf; S.p = p; S.phase = 'wind'; S.t = 0; S.sw = null; S.n++;
    if (p.bonus && on()) U.say('Bonus ball', 1100, true);
    if (U.net && local(batter()) && o.send) o.send({ k: 'pitch', p: { k: p.k, s: p.s, T: p.T, br: p.br, tf: p.tf, bonus: p.bonus, lead: +(p.A - time).toFixed(3) }, n: S.n });
    const b = batter(); if (b.cpu || (!on() && !b.far)) cpuSwing();
  }
  function cpuSwing() {
    const L = lvOf(batter()), p = S.p, m = run(), sure = m === 'classic' ? 1 : m === 'drum' ? .62 + S.rally * .07 : 1; if (m === 'fruit' ? p.th === 'ball' && R() > L.chase * .7 : isBall(p) && R() > L.chase) return;
    let d = D0 + gauss() * L.ed * sure, e = gauss() * L.et * sure; if (S.panes || S.pools) { let b = -1; const n = L === LV.easy ? 5 : L === LV.hard ? 26 : 12; for (let i = 0; i < n; i++) { const e2 = (R() * 2 - 1) * S.cl.win * .9, d2 = D0 + (R() * 2 - 1.2) * .1, h = hitOf(p, e2, d2, hcl()); if (h.miss) continue; const s = tryHit(h, p); if (s > b) { b = s; d = d2 + gauss() * L.ed * .22; e = e2 + gauss() * L.et * .22; } } } S.cpu = { t0: p.A - SW + e, d, aim: [p.T[0], p.T[1] - d] };
  }
  /** a swing starting now: d how far under the ball it goes */
  function swing(d, far) {
    if (S.sw || !S.p || !['wind', 'pitch'].includes(S.phase)) return; const p = S.p, t0 = far && far.t0 != null ? far.t0 : time;
    if (t0 + SW > p.A + S.cl.win * 2.3 || run() === 'drum' && t0 + SW < p.r) return;
    S.sw = { t0, d, aim: [p.T[0], p.T[1] - d] }; snd.noise(.05, 1500, .16, { type: 'bandpass', to: 500 });
  }
  /** the pitch is at the plate: what the batter did with it. out: { h } a hit, { miss: true }, { take: true } */
  const hcl = () => S.panes || S.pools ? { ...S.cl, calm: .35, mid: 19, ang: 200 } : run() === 'fruit' ? { ...S.cl, sweet: S.cl.sweet * 1.25 } : S.cl;   /* the contact, by the mode: truer where you aim at things */
  function decide() {
    const p = S.p, sw = S.sw; let out;
    if (sw) { const h = hitOf(p, sw.t0 + SW - p.A, sw.d, hcl()); const e = +(sw.t0 + SW - p.A).toFixed(3); out = h.miss ? { miss: true, e, d: sw.d } : { h, e, d: sw.d }; } else out = { take: true };
    if (U.net && local(batter()) && o.send) o.send({ k: 'res', out, n: S.n }); apply(out);
  }
  function apply(out) {
    const p = S.p; if (!p || S.phase !== 'pitch') return; if (out.e != null && !S.sw) { S.sw = { t0: p.A + out.e - SW, d: out.d, aim: [p.T[0], p.T[1] - out.d] }; S.lastSw = null; }
    if (out.h && run() === 'fruit') return splat(out); if (out.h && run() === 'drum' && Math.abs(out.e) < S.cl.win * 1.5 / (1 + S.rally * .045) && Math.abs(out.d - D0) < S.cl.sweet * 1.7) return thump(out);
    if (out.h) {
      const h = { v: clamp(+out.h.v || 0, 0, 70), la: clamp(+out.h.la || 0, -40, 85), phi: clamp(+out.h.phi || 0, -120, 120) }; S.h = h; S.b = launch(h, S.cl.carry, [p.T[0], .12, p.T[1]]); S.ft = carryOf(h, S.cl.carry, [p.T[0], .12, p.T[1]]);
      S.e = out.e || 0; S.phase = 'hit'; S.t = 0; S.hitT = time; trail = []; snd.noise(.16, 2600, .07, { type: 'highpass' }); snd.tone(.2, 190, .12, { to: 90 }); if (U.touch && navigator.vibrate && local(batter()) && on()) navigator.vibrate(18); return;
    }
    S.e = out.e || 0; if (run() === 'fruit') return result(out.miss ? 'miss' : p.th === 'ball' ? 'left' : 'gone'); if (out.miss) return result('miss'); result(isBall(p) ? 'ball' : 'strike'); snd.noise(.12, 650, .07, { type: 'bandpass', to: 380 });
  }
  function landed() {
    const b = S.b, h = S.h; let r;
    if (run() !== 'classic') r = b.got || (b.foul || Math.abs(h.phi) > 45 ? 'foul' : 'none'); else if (b.hr) r = 'hr'; else if (b.foul || Math.abs(h.phi) > 45) r = 'foul'; else if (b.wall) r = 'wall'; else if (h.la < 9) r = 'gr'; else if (h.la > 52) r = 'pop'; else if (h.la < 21 && b.top < 9) r = 'ln'; else r = 'fly';
    result(r);
  }
  function result(r) {
    S.res = r; S.phase = 'show'; S.t = 0; const bonus = S.p && S.p.bonus, i = S.turn;
    if (r === 'hr') { roar = 2.6; flash = 1; snd.noise(.09, 900, 2.4, { type: 'bandpass', to: 1300, atk: .3 }); }
    if (!on()) return; const m = run(), tm = S.sw && ['foul', 'miss'].includes(r) && Math.abs(S.e) > S.cl.win * .5 ? S.e < 0 ? ', too early' : ', too late' : S.sw && r === 'miss' ? S.sw.d > D0 ? ', under it' : ', over it' : ''; S.log = { r, e: S.e, ft: S.ft, h: S.h, n: S.n }; S.made++;
    if (m !== 'classic') {   /* the odd modes: points for what it hit, and a pitch gone either way */
      const p = m === 'drum' ? 0 : r === 'left' || r === 'gone' ? 0 : S.b && S.b.pts || S.pts || 0; S.pts = 0; S.hr[i] = Math.max(0, S.hr[i] + p); S.streak = p > 0 || r === 'left' ? S.streak + 1 : 0; if (m === 'drum') S.longest = Math.max(S.longest, S.rally); else S.longest = Math.max(S.longest, S.streak); if (!U.free && !(r === 'ball' && m !== 'fruit')) S.outs++;
      U.say(m === 'drum' ? (S.rally ? `${S.rally} in a row` : WORDS[r] || 'Missed the drum') + tm : r === 'got' ? S.b.say : r === 'squash' ? S.says : (ODDW[r] || WORDS[r]) + tm, m === 'fruit' ? 650 : 1300, r !== 'squash' && p > 0); return bar();
    }
    S.streak = r === 'hr' ? S.streak + 1 : r === 'ball' ? S.streak : 0; S.longest = Math.max(S.longest, S.streak);
    if (r === 'hr') { S.hr[i] += bonus ? 2 : 1; S.long[i] = Math.max(S.long[i], S.ft || 0); U.say(`${bonus ? 'Two for one! ' : ''}Home run · ${S.ft} ft`, 2300, true); }
    else { if (!bonus && r !== 'ball' && !U.free) S.outs++; U.say(WORDS[r] + tm + (r === 'fly' || r === 'wall' || r === 'ln' ? (S.ft ? ` · ${S.ft} ft` : '') : '') + (bonus && r !== 'ball' ? ' · no out, bonus ball' : ''), 1300, r === 'miss' || r === 'strike'); }
    bar();
  }
  function next() {
    view = 'A'; trail = []; if (!on()) { ready(); S.phase = 'free'; S.auto = .8 + R(); return; }
    if (U.free || S.outs < LEFT[run()][0]) { ready(); return; } if (U.net && U.guest) { ready(); S.phase = 'wait'; return; }
    S.outs = 0; S.turn++; if (S.turn >= U.who.length) { S.turn = 0; S.round++; } if (S.round >= ROUNDS) { S.round = ROUNDS - 1; S.turn = U.who.length - 1; S.outs = LEFT[run()][0]; return over(); }
    ready(); bar(); const w = batter(); U.say(U.who.length > 1 ? `${w.you && U.net ? 'You' : w.name} up · round ${S.round + 1}` : `Round ${S.round + 1}`, 1300, true); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over(heard) {
    S.phase = 'over'; if (U.who.length < 2 && S.hr[0] > S.best0) { keep.set('derby-best-' + bestKey(), S.hr[0]); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.hr[0] === S.hr[1] ? 'A tie' : won(S.hr[0] > S.hr[1] ? 0 : 1, S.hr), 2600, true); else U.say(`${S.hr[0]} ${NAME()[S.hr[0] === 1 ? 0 : 1]}`, 2200, true);
    setTimeout(() => { if (on() && S.phase === 'over') U.menu('again'); }, 1800);
  }
  // ---- time
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.1); roar = Math.max(0, roar - dt); S.idle += dt;
    map = m.map && m.map.notes && m.map.notes.length && m.t != null && m.synced !== false ? m.map : null;
    if (map) { const o2 = +m.t - time; off = off == null || Math.abs(o2 - off) > .25 ? o2 : mix(off, o2, .05); const D = map.drops || []; for (const d of D) if (+d - off > time - dt && +d - off <= time) m.onDrop = true; } else off = null;
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beat = mix(beat, d, .3); lastK = time; }
    if (m.onDrop) { S.bonusNext = true; flash = Math.max(flash, .8); }
    hot = m.kick || 0; if (S.bits.length) tumble(dt); if (S.drum) shake(dt, m); if (S.pools) ripple(dt, m); if (U.open() && on()) return; S.t += dt; const p = S.p;
    if (S.phase === 'free' || S.phase === 'ready') { const far = U.net && batter().far; if (!far && S.t > (S.phase === 'free' ? S.auto : run() === 'fruit' ? .04 : .5)) schedule(); }
    else if (S.phase === 'wind' && time >= p.r) S.phase = 'pitch';
    if (S.phase === 'back' && time >= S.back.t + S.back.to) return boom();
    if (S.phase === 'pitch') {
      if (S.cpu && !S.sw && time >= S.cpu.t0) { S.sw = S.cpu; S.cpu = null; snd.noise(.05, 1500, .16, { type: 'bandpass', to: 500 }); }
      const far = U.net && batter().far; if (!far && time >= p.A + (S.sw ? 0 : U.motion && U.motion.on && local(batter()) ? .45 : .18)) { S.cpu = null; decide(); }
      else if (far && S.heard && time >= p.A) { const h = S.heard; S.heard = null; apply(h); }
    }
    if (S.b && (S.phase === 'hit' || S.phase === 'show')) {   /* the ball flies a little faster than life, so a derby keeps moving */
      const b = S.b, bt = (time - S.hitT) * FAST; let n = 0; while (b.t < bt && !b.done && n++ < 300) { const was = b.wall; fly(b); hook(b); if (b.wall && !was) snd.noise(.14, 300, .12, { type: 'lowpass', to: 120 }); }
      if (!b.done) { trail.push(b.p.slice()); if (trail.length > 160) trail.shift(); } const far = S.panes || S.pools; if (view === 'A' && bt > .32 && S.h.v > (far ? 18 : 28) && S.h.la > (far ? 2 : 10) && Math.abs(S.h.phi) < 60) view = 'B';
      if (S.phase === 'hit' && S.pools) { if (b.got || b.done || b.hr || b.rest > .1 || b.t > 6 || b.foul && b.t > 1) landed(); } else if (S.phase === 'hit' && (b.done || b.got || b.hr || b.wall || b.ground || (S.h.la < 9 && b.t > 1.1) || (b.foul && b.t > .6))) landed();
    }
    if (S.phase === 'show' && S.t > (run() === 'fruit' ? .3 : S.res === 'hr' || S.res === 'got' ? 2.1 : S.b ? 1.5 : 1.1)) next();
  }
  // ---- the odd modes. Things flying about: glass, water, bits of fruit, half a bat. g how hard they fall, r how high they lie
  const NOQ = [0, 0, 0, 1], ODDW = { left: 'Good eye', gone: 'Got away', get none() { return S.panes ? S.b && S.b.p[1] > HY ? 'Over the roof' : 'Short' : 'No pool there'; }, miss: 'Swing and a miss', strike: 'Let it go' };
  const DRUM = [0, 14.4, 2.0], FRUITS = ['melon', 'orange', 'tomato', 'pumpkin'], FR = { melon: .155, orange: .085, tomato: .095, pumpkin: .15, ball: .135 };
  function soft(nv, col, ix) { const gl = G.gl, v = gl.createVertexArray(), a = new Float32Array(nv * 3), n = new Float32Array(nv * 3), Bf = [a, n, new Float32Array(col)].map((d, j) => { const b = gl.createBuffer(); if (!j) gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, j < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, j < 2 ? 3 : 4, gl.FLOAT, false, 0, 0); return b; }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { v, n: ix.length, a, nn: n, ix, send() { gl.bindVertexArray(null); [a, n].forEach((d, j) => { gl.bindBuffer(gl.ARRAY_BUFFER, Bf[j]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }); } }; }
  const bit = (mesh, p, v, q = {}) => { S.bits.push({ mesh, p: p.slice(), v, q: qAxis(0, 0, 1, R() * 6), w: [gauss() * 9, gauss() * 9, gauss() * 9], s: 1, life: 4, g: GR, r: .02, t: 0, ...q }); if (S.bits.length > 260) S.bits.shift(); };
  function tumble(dt) { for (const b of S.bits) { b.t += dt; if (b.down) continue; b.v[2] -= b.g * dt; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; b.q = qTurn(b.q, b.w, dt); if (b.p[2] < b.r) { b.p[2] = b.r; if (b.wet) { b.t = 99; continue; } if (Math.abs(b.v[2]) > 1.2) { b.v[2] *= -.3; b.v[0] *= .5; b.v[1] *= .5; b.w = b.w.map(x => x * .5); } else { b.down = true; b.p[2] = b.r * .6; } } } S.bits = S.bits.filter(b => b.t < b.life); }
  const hook = (b, dry) => S.panes ? houseHit(b, dry) : S.pools ? poolHit(b, dry) : 0;
  /** what a hit would be worth, for the computer */
  function tryHit(h, p) { const b = launch(h, S.cl.carry, [p.T[0], .12, p.T[1]]); let n = 0; while (!b.done && !b.got && !b.hr && b.t < 6 && n++ < 1500) { fly(b); hook(b, true); } return b.pts || 0; }
  // ---- the houses
  const panes = () => HOUSES.flatMap(([x, h], i) => [...[2.3, 5.6, 8.75].flatMap((z, r) => [-4.2, 0, 4.2].map((c, j) => r || j !== 1 ? { x: x + c, z, w: 2.2, h: 2.4, n: 1, st: 0, k: R() < .68 ? 0 : 1 } : { x, z: 1.75, w: 2.2, h: 3.5, n: 1, door: 1, st: 0 })), { x, z: h + 1.35, w: 1.35, h: 1.45, n: 3, st: 0, k: 0, up: 1 }]);
  function houseHit(b, dry) {
    if (b.got) return; const p = b.p, v = b.v, y0 = p[1] - v[1] * HS; if (Math.abs(p[0]) > ROW + RB || p[1] < HY) return; const H = HOUSES[clamp((p[0] + ROW) / (HWD * 2 + .2) | 0, 0, 3)];
    if (y0 < HY) { const near = S.panes.filter(q => Math.abs(p[0] - q.x) < q.w / 2 + .7 && Math.abs(p[2] - q.z) < q.h / 2 + .4).sort((a, c) => (a.st - c.st) || Math.hypot(p[0] - a.x, p[2] - a.z) - Math.hypot(p[0] - c.x, p[2] - c.z)), q = near.find(e => !e.st || Math.abs(p[0] - e.x) < e.w / 2 && Math.abs(p[2] - e.z) < e.h / 2);
      if (q && !q.door) { b.got = 'got'; b.pts = q.st ? 0 : q.n; b.say = q.st ? 'Through the hole' : q.up ? 'The attic, 3' : 'Smash'; b.done = b.gone = true; if (!dry) smash(q, p, v); return; }
      if (q || p[2] < H[1]) { p[1] = HY - RB; v[1] *= -.34; v[0] *= .6; v[2] *= .5; b.got = 'got'; b.pts = q ? 1 : 0; b.say = q ? 'Knock knock, 1' : 'Off the bricks'; if (!dry) { snd.noise(.2, q ? 420 : 900, .14, { type: 'lowpass', to: 160 }); if (q) for (const t of [0, .16]) snd.tone(.2, 190, .09, { at: t, to: 120 }); } return; } }
    if (p[1] < HY + 9 && p[2] < H[1] + ROOF * (1 - Math.abs(p[1] - HY - 4.5) / 4.5) && p[2] > H[1] - 1) { const s = p[1] < HY + 4.5 ? -1 : 1, n = nrm([0, s * ROOF / 4.5, 1]), vn = V.dot(v, n); if (vn < 0) for (let i = 0; i < 3; i++) v[i] = (v[i] - 1.45 * vn * n[i]) * .7; b.got = 'got'; b.pts = 0; b.say = 'On the roof'; if (!dry) { snd.noise(.16, 700, .1, { to: 240 }); snd.noise(.1, 700, .1, { to: 240, at: .2 }); } }
  }
  function smash(q, p, v) {
    q.st = 1; const k = q.w / 2.2; for (let i = 0; i < 20; i++) { const x = (R() - .5) * q.w * .9, z = (R() - .5) * q.h * .9, d = Math.hypot(q.x + x - p[0], q.z + z - p[2]); bit(SH[i % 3], [q.x + x, HY - .15, q.z + z], [(q.x + x - p[0]) * 1.5 + gauss() * .8, -1.2 - R() * 3.2 / (.5 + d), gauss() * 1.4 + 1], { s: k * (.7 + R() * .7), life: 5 + R(), glass: 1, w: [gauss() * 8, gauss() * 8, gauss() * 8] }); }
    snd.noise(.24, 5200, .5, { type: 'highpass', to: 2800 }); for (let i = 0; i < 6; i++) snd.tone(.04, 2200 + R() * 3000, .14 + R() * .2, { at: .04 + R() * .45 }); roar = Math.max(roar, 1.3); flash = Math.max(flash, .4); if (S.panes.every(e => e.st || e.door)) setTimeout(() => { if (S.panes) S.panes = panes(); }, 1600);
  }
  const quads = () => { const m = { a: [], n: [], c: [], i: [] }; m.q = (a, b, c, d, col) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), k = m.a.length / 3; for (const e of [a, b, c, d]) { m.a.push(...e); m.n.push(...n); m.c.push(...col); } m.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }; return m; };
  const TRIM = [.74, .71, .63, .35], STONE = [.46, .44, .40, .25], DOORS = [[.05, .16, .10], [.36, .05, .04], [.60, .40, .08], [.05, .10, .22]];
  const rowMesh = () => { const P = [crate(ROW, 1.5, .05, [.42, .41, .39, .2], [0, HY - 1.5, .05])], m = quads(); HOUSES.forEach(([x, h, c], i) => {
    P.push(crate(HWD, 4.5, h / 2, [...c.map(v => v * .72 + .05), .15], [x, HY + 4.52, h / 2])); const g = 1.12, nz = Math.round(h / .52), cz = h / nz; for (let r = 0; r < nz; r++) for (let k = -1; k < 13; k++) { const a = Math.max(-HWD, -HWD + (k + (r & 1) * .5) * g + .035), b = Math.min(HWD, -HWD + (k + 1 + (r & 1) * .5) * g - .035); if (b - a < .1) continue; const s = .8 + R() * .36, z = r * cz; m.q([x + a, HY - .03, z + .03], [x + b, HY - .03, z + .03], [x + b, HY - .03, z + cz - .03], [x + a, HY - .03, z + cz - .03], [...c.map(v => v * s), .16]); }
    const RC = i % 2 ? [.13, .14, .17] : [.20, .10, .08]; for (let r = 0; r < 8; r++) for (let k = 0; k < 18; k++) { const y = HY - .55 + r * 5.05 / 8, z = h - .1 + r * (ROOF + .1) / 8, w = 2 * (HWD + .1) / 18, X = x - HWD - .1 + k * w, s = .75 + R() * .5, col = [...RC.map(v => v * s), .3]; m.q([X + .02, y, z + .09], [X + w - .02, y, z + .09], [X + w - .02, y + .66, z + .46], [X + .02, y + .66, z + .46], col); m.q([X + .02, y, z], [X + w - .02, y, z], [X + w - .02, y, z + .09], [X + .02, y, z + .09], col.map((v, j) => j < 3 ? v * .5 : v)); }
    m.q([x - HWD - .1, HY + 4.5, h + ROOF + .1], [x + HWD + .1, HY + 4.5, h + ROOF + .1], [x + HWD + .1, HY + 9.4, h], [x - HWD - .1, HY + 9.4, h], [...RC, .2]); for (const s of [-1, 1]) m.q([x + s * HWD, HY, h], [x + s * HWD, HY + 9, h], [x + s * HWD, HY + 4.5, h + ROOF], [x + s * HWD, HY + 4.5, h + ROOF], [...c.map(v => v * .8), .15]);
    P.push(crate(HWD, .3, .2, TRIM, [x, HY - .22, h - .12]), crate(HWD, .16, .1, TRIM, [x, HY - .1, h - .55]), crate(HWD, .1, .13, STONE, [x, HY - .08, 3.95]), crate(.8, .6, 1.5, [...c.map(v => v * .8), .15], [x + HWD - 1.7, HY + 4.6, h + ROOF + .9]), crate(.95, .75, .12, STONE, [x + HWD - 1.7, HY + 4.6, h + ROOF + 2.4])); for (const s of [-.35, .35]) P.push(crate(.18, .18, .3, [.42, .18, .10, .2], [x + HWD - 1.7 + s, HY + 4.6, h + ROOF + 2.8]));
    for (const q of panes().slice(i * 9, i * 9 + 9)) { if (q.x < x - HWD || q.x > x + HWD) continue; const w = q.w / 2, d = q.h / 2, f = .13; if (q.up) P.push(crate(w + .22, 1.2, d + .3, TRIM, [q.x, HY + 1.23, q.z - .05]), crate(w + .4, 1.35, .1, [...RC, .3], [q.x, HY + 1.2, q.z + d + .32]));
      P.push(crate(w + f, .1, f / 2, TRIM, [q.x, HY - .06, q.z + d + f / 2]), crate(f / 2, .1, d, TRIM, [q.x - w - f / 2, HY - .06, q.z]), crate(f / 2, .1, d, TRIM, [q.x + w + f / 2, HY - .06, q.z])); if (!q.up) P.push(crate(w + .3, .12, .14, STONE, [q.x, HY - .06, q.z + d + .32]));
      if (q.door) { const D = [...DOORS[i], .7]; P.push(crate(w - .05, .06, d - .3, D, [q.x, HY - .02, q.z - .3]), crate(w - .1, .05, .26, [1, .72, .32, .4], [q.x, HY - .03, q.z + d - .32])); for (const a of [-.52, .52]) for (const b2 of [-.95, .35]) P.push(crate(.36, .05, .5, [...DOORS[i].map(v => v * 1.6), .7], [q.x + a, HY - .07, q.z + b2])); P.push(crate(.09, .1, .09, [.85, .6, .2, 1], [q.x + .85, HY - .13, q.z - .35]), crate(1.7, .8, .14, STONE, [q.x, HY - .8, .22]), crate(2.1, 1.2, .08, STONE, [q.x, HY - 1.1, .1])); }
      else P.push(crate(w + .28, .22, .08, STONE, [q.x, HY - .16, q.z - d - .08])); if (!q.up && !q.door && (q.x + q.z * 3 | 0) % 3 === 0) { P.push(crate(w, .2, .18, [.30, .14, .07, .2], [q.x, HY - .36, q.z - d + .12])); for (let k = 0; k < 9; k++) { const g2 = globe(1, k % 3 ? [.10, .26, .06, .2] : [[.80, .10, .10, .3], [.90, .62, .10, .3], [.78, .22, .50, .3]][i % 3]), o = [q.x - w + .2 + k * (q.w - .4) / 8, HY - .4 - (k % 3 ? 0 : .12), q.z - d + .4 + (k % 2) * .1]; g2.a = g2.a.map((v, j) => v * .19 + o[j % 3]); P.push(g2); } } } });
    return G.mesh(join(m, ...P)); };
  /* a pane: curtains, a cross of wood, warm light or the evening sky; broken: the dark room and what is left in the frame */
  const paneMesh = dark => { const m = quads(), N = 12; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -1.1 + i * 2.2 / N, z = -1.2 + j * 2.4 / N, u = Math.abs(x + .09) / 1.1, cu = u > .62 - .25 * (z / 1.2) ** 2 * (z > 0 ? 1 : .2), f = cu ? .75 + .25 * Math.sin(x * 26) : 1, c = dark ? (cu ? [.10, .10, .12] : [.20 + .10 * (z + 1.2), .13 + .05 * (z + 1.2), .13]) : cu ? [.72 * f, .30 * f, .08 * f] : [1, .72 - .06 * u, .30]; m.q([x, 0, z], [x + 2.2 / N, 0, z], [x + 2.2 / N, 0, z + 2.4 / N], [x, 0, z + 2.4 / N], [...c, dark ? 1.2 : .7]); } return G.mesh(join(m, crate(.045, .05, 1.2, TRIM, [0, -.04, 0]), crate(1.1, .05, .045, TRIM, [0, -.04, .25]))); };
  const holeMesh = () => { const m = quads(), g = [.55, .66, .72, 1.5]; m.q([-1.1, 0, -1.2], [1.1, 0, -1.2], [1.1, 0, 1.2], [-1.1, 0, 1.2], [.012, .010, .012, .1]); const E = Array.from({ length: 26 }, (_, i) => { const t = i / 26 * 6.283, c = Math.cos(t), s = Math.sin(t), k = 1 / Math.max(Math.abs(c), Math.abs(s)); return [c * k * 1.1, s * k * 1.2]; }); for (let i = 0; i < 26; i++) { if (i % 5 === 3) continue; const a = E[i], b = E[(i + 1) % 26], k = .45 + .4 * ((i * 37 % 11) / 11), t = [(a[0] + b[0]) / 2 * k, (a[1] + b[1]) / 2 * k]; m.q([a[0], -.03, a[1]], [b[0], -.03, b[1]], [t[0], -.03, t[1]], [t[0], -.03, t[1]], g); m.q([t[0], -.03, t[1]], [b[0], -.03, b[1]], [a[0], -.03, a[1]], [a[0], -.03, a[1]], g); } return G.mesh(m); };
  const shard = (a, b, c) => { const m = quads(), k = [.70, .82, .88, 1.6]; m.q([a, 0, -.2], [b, .02, -.1], [c, 0, .32], [c, 0, .32], k); m.q([c, 0, .32], [b, .02, -.1], [a, 0, -.2], [a, 0, -.2], k); return G.mesh(m); }, SH = [shard(-.25, .22, .05), shard(-.14, .3, -.1), shard(-.3, .1, .12)];
  let ROWM = null, PANE = null, HOLE = null;
  function drawRow() { if (!ROWM) { ROWM = rowMesh(); PANE = [paneMesh(0), paneMesh(1)]; HOLE = holeMesh(); } const D = (m, p, s = 1, x) => G.draw(m, pose(p, NOQ, s), x || { shine: .5 }); D(ROWM, [0, 0, 0], 1, { shine: .03 }); for (const q of S.panes) if (!q.door) { const s = q.up ? .61 : 1; if (q.st) D(HOLE, [q.x, HY - .05, q.z], s, { shine: 1 }); else D(PANE[q.k], [q.x, HY - .05, q.z], s, q.k ? { shine: 1 } : { shine: .6, emis: [.42, .26, .09].map(v => v * (1 + .25 * hot)) }); } }
  // ---- the pools: a duck in one is a point. Water that ripples where the ball went in
  function poolHit(b, dry) {
    if (b.got) return; const p = b.p, v = b.v; if (p[2] > 1.4) return; for (const q of S.pools) { const x = p[0] - q.x, y = p[1] - q.y, d = Math.hypot(x, y); if (d > q.r + .25) continue;
      if (d < q.r && (p[2] < PZ - .1 || p[2] < PZ + .25 && v[2] <= 0)) { b.got = 'got'; b.pts = q.n; b.say = `Splash, ${q.n}`; b.done = true; if (!dry) { q.hit = [x, y]; q.ht = 0; q.w = 1; splash(q, p, v); p[2] = PZ - .05; b.float = q; } return; }
      if (p[2] < PZ) { const n = [x / (d || 1), y / (d || 1)], vn = v[0] * n[0] + v[1] * n[1]; if (vn < 0) { v[0] -= 1.5 * vn * n[0]; v[1] -= 1.5 * vn * n[1]; p[0] = q.x + n[0] * (q.r + .26); p[1] = q.y + n[1] * (q.r + .26); if (!dry) snd.noise(.12, 300, .12, { type: 'lowpass', to: 120 }); } } }
  }
  function splash(q, p, v) { const k = Math.min(1, Math.hypot(...v) / 28); for (let i = 0; i < 70; i++) { const a = R() * 6.283, o = R(), s = 1.2 + R() * 2.6; bit(DROP, [p[0] + Math.cos(a) * .4, p[1] + Math.sin(a) * .4, PZ], [Math.cos(a) * s + v[0] * .06, Math.sin(a) * s + v[1] * .06, (4 + 7 * o) * (.6 + .6 * k)], { s: .10 + .22 * R() * (1.2 - o * .6), wet: 1, life: 4, r: .05, tint: [.55, .86, .95], al: .8 }); }
    snd.noise(.26, 900, .5, { type: 'bandpass', to: 2400 }); snd.noise(.16, 2600, .7, { type: 'highpass', at: .12, to: 1200 }); snd.tone(.12, 210, .16, { to: 420, at: .05 }); roar = Math.max(roar, 1.2); for (const e of ['x']) q.dv = 3; }
  function ripple(dt, m) { for (const q of S.pools) { q.ht += dt; q.w *= Math.exp(-dt * .9); if (m.onKick) { q.dv += .8; } q.a += dt * (.12 + .5 * q.w); q.dv *= Math.exp(-dt * 2); } }
  const WR = 9, WS = 32, waterM = () => { const c = [], ix = []; for (let j = 0; j <= WR; j++) for (let i = 0; i <= WS; i++) { const t = i / WS * 6.283, u = j / WR, k = .82 + .2 * Math.sin(t * 5 + u * 9) * Math.sin(u * 13 - t * 3); c.push(.03 * k + .02, (.42 - .1 * u) * k, (.56 - .08 * u) * k, 1.1); if (j < WR && i < WS) { const p = j * (WS + 1) + i; ix.push(p, p + WS + 1, p + 1, p + 1, p + WS + 1, p + WS + 2); } } return soft((WR + 1) * (WS + 1), c, ix); };
  const hAt = (q, x, y) => { const d = Math.hypot(x - q.hit[0], y - q.hit[1]), f = q.ht * 4.2; return .012 * Math.sin(x * 2.1 + time * 2.2) * Math.sin(y * 1.8 - time * 1.7) + (d < f ? .24 * q.w * Math.sin((d - f) * 3.4) * Math.exp(-d * .16 - (f - d) * .22) : 0); };
  let POOLM = null; const PC = { 1: [.05, .22, .62], 2: [.80, .20, .12], 3: [.88, .52, .03], 5: [.62, .08, .36] }, PWH = [.80, .80, .77, .6];
  const poolMesh = (r, n) => { const c = [...PC[n], .6], h = PZ - .12; return G.mesh(lathe([[r + .22, 0, c], [r + .28, h * .32, PWH], [r + .28, h * .5, c], [r + .28, h * .82, c], [r + .24, h, PWH], [r + .33, h + .03, PWH], [r + .36, h + .12, PWH], [r + .27, h + .2, PWH], [r + .12, h + .19, PWH], [r + .06, h + .1, PWH], [r + .05, 0]], 56)); };
  const wear = (g, s, o, q) => { const a = [], n = []; for (let i = 0; i < g.a.length; i += 3) { const p = [g.a[i] * s[0], g.a[i + 1] * s[1], g.a[i + 2] * s[2]], m = nrm([g.n[i] / s[0], g.n[i + 1] / s[1], g.n[i + 2] / s[2]]), P = q ? qRot(q, p) : p; a.push(P[0] + o[0], P[1] + o[1], P[2] + o[2]); n.push(...(q ? qRot(q, m) : m)); } return { a, n, c: g.c, i: g.i }; };
  const YEL = [.92, .60, .03, .7], ORG = [.88, .26, .02, .6], duckM = G.mesh(join(wear(globe(3, YEL, (x, y, z) => 1 + (y < -.5 ? .16 * (-y - .5) * (z > 0 ? 2.4 : 0) : 0)), [.62, .85, .5], [0, 0, .3]), wear(globe(3, YEL), [.40, .42, .40], [0, .42, 1.02]), wear(globe(2, ORG), [.2, .26, .08], [0, .84, .98]), ...[-1, 1].flatMap(s => [wear(globe(2, [.02, .02, .02, 1.4]), [.06, .06, .08], [s * .2, .74, 1.14]), wear(globe(2, [.80, .47, .02, .6]), [.12, .46, .26], [s * .58, -.1, .42])])));
  const DROP = G.mesh(globe(1, [.9, .95, 1, 1.6]));
  function drawPools() {
    if (!POOLM) POOLM = POOLS.map(([, , r, n]) => ({ wall: poolMesh(r, n), water: waterM() })); for (const q of S.pools) { const M2 = POOLM[q.i], A = M2.water.a, N = M2.water.nn, h = PZ - .16; let k = 0; for (let j = 0; j <= WR; j++) for (let i = 0; i <= WS; i++) { const t = i / WS * 6.283, r = q.r * j / WR + (j === WR ? .12 : 0), x = Math.cos(t) * r, y = Math.sin(t) * r, e = .25, z = hAt(q, x, y); N[k] = -(hAt(q, x + e, y) - z) / e; N[k + 1] = -(hAt(q, x, y + e) - z) / e; N[k + 2] = 1; A[k++] = x; A[k++] = y; A[k++] = h + z; } M2.water.send();
      G.draw(M2.wall, pose([q.x, q.y, 0], NOQ), { shine: .7 }); G.draw(M2.water, pose([q.x, q.y, 0], NOQ), { shine: 1.8, al: .93, deep: true });
      for (let i = 0; i < q.n; i++) { const a = q.a + i * 6.283 / q.n, r = q.r * (q.n === 1 ? .35 : .56), x = Math.cos(a) * r, y = Math.sin(a) * r, z = hAt(q, x, y); G.draw(duckM, pose([q.x + x, q.y + y, h + z + .02 + .05 * Math.sin(time * 2.4 + i * 2)], qMul(qAxis(0, 0, 1, a + .3 * Math.sin(time * .8 + i)), qAxis(1, 0, 0, .07 * Math.sin(time * 2 + i) + .35 * q.w * Math.sin(q.ht * 7 + i))), .95), { shine: .9 }); } }
  }
  // ---- the fruit, and the bowling ball among it
  const nz = (x, y, z) => .5 + .5 * Math.sin(x * 21 + 3 * Math.sin(y * 17)) * Math.sin(z * 19 + 2 * Math.sin(x * 13)), ang = (x, y) => Math.atan2(y, x), GRN = [.05, .20, .03, .3], leafy = (n, r, z) => Array.from({ length: n }, (_, i) => wear(globe(1, GRN), [r, r * .32, r * .14], [Math.cos(i / n * 6.283) * r * .8, Math.sin(i / n * 6.283) * r * .8, z], qMul(qAxis(0, 0, 1, i / n * 6.283), qAxis(0, 1, 0, .25))));
  const FM = { melon: G.mesh(globe(4, (x, y, z) => { const s = Math.sin(ang(x, y) * 9 + 1.6 * Math.sin(z * 9 + ang(x, y) * 3)); return s > .05 ? [.025, .11, .025, .75] : [.20, .40, .10, .75]; }, (x, y, z) => 1 + .16 * z * z)), orange: G.mesh(join(globe(4, (x, y, z) => { const k = .92 + .14 * nz(x * 2, y * 2, z * 2); return [.92 * k, .32 * k, .02, .5]; }), wear(globe(1, GRN), [.12, .12, .06], [0, 0, .98]), wear(globe(2, GRN), [.32, .13, .03], [.24, .08, 1.05]))),
    tomato: G.mesh(join(globe(4, (x, y, z) => [.72 + .06 * z, .045, .025, .95], (x, y, z) => (1 - .20 * z * z) * (1 + .035 * Math.cos(ang(x, y) * 5) * (1 - z * z)) - .1 * Math.max(0, z - .8) * 4), ...leafy(5, .3, .74), wear(globe(1, GRN), [.05, .05, .14], [0, 0, .84]))), pumpkin: G.mesh(join(globe(4, (x, y, z) => { const k = .68 + .42 * Math.abs(Math.cos(ang(x, y) * 4.5)); return [.86 * k, .30 * k, .02, .45]; }, (x, y, z) => (1 - .24 * Math.abs(z) ** 3) * (.88 + .15 * Math.abs(Math.cos(ang(x, y) * 4.5)) * Math.sqrt(Math.max(0, 1 - z * z)))), wear(globe(2, [.16, .20, .05, .3]), [.10, .10, .26], [.03, 0, .88], qAxis(0, 1, 0, .25)))),
    ball: G.mesh(globe(5, (x, y, z) => { const h = Math.min(Math.hypot(x - .14, y + .08), Math.hypot(x + .14, y + .08), Math.hypot(x, y - .22)); if (z > 0 && h < .085) return [.002, .002, .003, 0]; const s = nz(x + y * .6, y - z * .4, z + x * .5); return [.02 + .05 * s * s, .022 + .03 * s * s, .05 + .14 * s * s, 2.2]; })) };
  const FLESH = { melon: [.80, .06, .07], orange: [.95, .42, .04], tomato: [.76, .09, .04], pumpkin: [.90, .48, .10] }, RIND = { melon: [.04, .16, .03], orange: [.90, .30, .02], tomato: [.66, .04, .02], pumpkin: [.82, .27, .02] };
  const CH = Object.fromEntries(FRUITS.map(f => [f, G.mesh(globe(2, (x, y, z) => z > .52 ? [...RIND[f], .8] : f === 'melon' && nz(x * 3, y * 3, z * 3) > .93 ? [.02, .01, .01, .6] : f === 'melon' && z > .3 ? [.80, .78, .60, .5] : [...FLESH[f].map(v => v * (.86 + .2 * nz(x, y, z))), .9], (x, y, z) => (z > .52 ? .62 / Math.max(.52, z) : 1) * (.8 + .25 * nz(x * .7, y * .7, z * .7))))]));
  function splat(out) {
    const p = S.p, f = p.th, at0 = [p.T[0], .12, p.T[1]], h = out.h; S.e = out.e || 0; if (f === 'ball') { S.pts = -2; S.says = 'That was a bowling ball'; S.snap = 1; bit(BARREL, add(at0, [-.1, .05, 0]), [3 + R() * 2, 5 + R() * 2, 3.6 + R()], { life: 6, r: .035, w: [gauss() * 9, 9, gauss() * 6] }); for (let i = 0; i < 12; i++) bit(CH.pumpkin, at0, [gauss() * 2.4, 1 + R() * 3, 1 + R() * 2.4], { s: .012 + R() * .014, tint: [.75, 1.1, 1.6], life: 2.5 }); snd.noise(.3, 1900, .06, { type: 'highpass' }); snd.tone(.22, 150, .3, { to: 60 }); snd.noise(.2, 700, .16, { type: 'bandpass', at: .03, to: 300 }); if (U.touch && navigator.vibrate && local(batter()) && on()) navigator.vibrate([30, 30, 60]); return result('squash'); }
    const good = h.q > .72, r = FR[f], dir = h.phi * Math.PI / 180; S.pts = good ? 2 : 1; S.says = (good ? { melon: 'Melon everywhere', orange: 'Fresh squeezed', tomato: 'Ketchup', pumpkin: 'Pumpkin pie' }[f] + ', 2' : 'Squashed, 1');
    for (let i = 0; i < 16; i++) { const d = nrm([gauss(), gauss(), gauss()]), s = 1.5 + R() * (good ? 5 : 3); bit(CH[f], add(at0, d, r * .6), [d[0] * 2.2 + Math.sin(dir) * s, d[1] * 2 + Math.cos(dir) * s * 1.2, d[2] * 2 + 1.4 + R() * 1.8], { s: r * (.2 + R() * .28), life: 5, r: r * .16 }); } for (let i = 0; i < 44; i++) { const s = R() * 6; bit(DROP, add(at0, [gauss(), gauss(), gauss()], r * .5), [gauss() * 2.6 + Math.sin(dir) * s, gauss() * 1.6 + Math.cos(dir) * s, gauss() * 2 + 1.4], { s: .006 + R() * .013, wet: 1, r: .02, tint: FLESH[f].map(v => v * 1.15), life: 2 }); }
    S.stains.push(...Array.from({ length: 6 }, () => ({ x: at0[0] + gauss() * .8 + Math.sin(dir) * 1.2, y: .6 + R() * 2.4, r: .05 + R() * .13, a: R() * 3, c: FLESH[f].map(v => v * .7) }))); if (S.stains.length > 60) S.stains.splice(0, 6); snd.noise(.32, 700, .16, { type: 'lowpass', to: 180 }); snd.noise(.16, 1800, .22, { type: 'bandpass', to: 500, at: .02 }); if (U.touch && navigator.vibrate && local(batter()) && on()) navigator.vibrate(20); result('squash');
  }
  // ---- the drum: it stands before the mound; the ball gets there, the skin gives, and it comes back on the beat, sooner every time
  function shake(dt, m) { const d = S.drum; if (m.onKick) d.v += 1.4; d.v += (-d.a * 900 - d.v * 7) * dt; d.a = clamp(d.a + d.v * dt, -.3, .3); d.ring = Math.max(0, (d.ring || 0) - dt * 1.6); }
  function serve(first) { const n = S.rally, tm = mix([.92, .84, .78, .7][CHL.indexOf(S.cl)], [.56, .46, .40, .35][CHL.indexOf(S.cl)], 1 - Math.exp(-n / 9)), p = makePitch({ ...S.cl, mix: [1, 0, 0, 0], loc: .05 + .008 * Math.min(12, n), slow: tm }, false); p.from = [S.drum.at[0] * .5, DRUM[1], DRUM[2] + S.drum.at[1] * .5]; let A = nextBeat(time + tm); if (A > time + tm * 1.45) A = time + tm; p.A = A; p.r = time; p.tf = A - time; S.p = p; S.phase = 'pitch'; S.t = 0; S.sw = null; S.cpu = null; if (batter().cpu || !on()) cpuSwing(); }
  function thump(out) { S.e = out.e || 0; S.lastSw = S.sw; S.back = { t: time, to: .36, a: [S.p.T[0], .12, S.p.T[1]], z: [clamp(out.h.phi * .025, -.9, .9), clamp((out.d - D0) * 7, -.8, .8)] }; S.phase = 'back'; S.t = 0; S.rally++; if (on()) { S.hr[S.turn]++; bar(); if (S.rally % 5 === 0) U.say(String(S.rally), 300); } snd.noise(.14, 2600, .06, { type: 'highpass' }); snd.tone(.16, 190, .1, { to: 90 }); if (U.touch && navigator.vibrate && local(batter()) && on()) navigator.vibrate(14); }
  function boom() { const d = S.drum, z = S.back.z, sc = [0, 2, 4, 7, 9]; d.at = z; d.v = -11; d.ring = 1; snd.tone(.5, 98, .5, { to: 52 }); snd.noise(.2, 260, .16, { type: 'lowpass', to: 90 }); snd.tone(.09, 196 * Math.pow(2, (sc[S.rally % 5] + 12 * Math.min(2, S.rally / 5 | 0)) / 12), .3, { type: 'triangle' }); S.back = null; serve(); }
  const DR = 1.62, SKN = 26, SKS = 80, skinM = () => { const c = [], ix = []; for (let j = 0; j <= SKN; j++) for (let i = 0; i <= SKS; i++) { const u = j / SKN, t = i / SKS * 6.283; if (j === 18 || j === 19 || j === 20 || j <= 6) c.push(.42, .03, .03, .35); else { const w = 1 - .10 * Math.sin(t * 3 + u * 5) * u; c.push(.62 * w, .57 * w, .45 * w, .3); } if (j < SKN && i < SKS) { const p = j * (SKS + 1) + i; ix.push(p, p + 1, p + SKS + 1, p + SKS + 1, p + 1, p + SKS + 2); } } return soft((SKN + 1) * (SKS + 1), c, ix); };
  const TUP = qAxis(1, 0, 0, Math.PI / 2), CHR = [.62, .64, .68, 2.2], WOOD = [.34, .17, .07, .4]; let SKIN2 = null, DRM = null;
  const drumMesh = () => { const RD = [.50, .035, .03, 1.1], shell = lathe([[DR, -.02, RD], [DR + .015, -.3, RD], [DR + .02, -.62, RD], [DR + .015, -.95, RD], [DR, -1.22]], 56), hoop = z => lathe([[DR + .02, z - .1, CHR], [DR + .1, z - .1, CHR], [DR + .12, z - .05, CHR], [DR + .1, z + .05, CHR], [DR + .02, z + .06, CHR], [DR - .03, z + .02]], 56), P = [shell, hoop(-.02), hoop(-1.2), lathe([[DR, -1.2, [.5, .47, .4, .3]], [0, -1.2]], 40)]; for (const m of [shell]) for (let i = 0; i < m.i.length; i += 3) [m.i[i], m.i[i + 1]] = [m.i[i + 1], m.i[i]];
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + .31, x = Math.cos(a) * (DR + .1), y = Math.sin(a) * (DR + .1); P.push(wear(lathe([[.018, -1.15, CHR], [.018, 0]], 8), [1, 1, 1], [x, y, 0]), wear(globe(2, CHR), [.05, .05, .16], [x, y, -.6])); } const D = join(...P); const q = TUP, o = wear(D, [1, 1, 1], [0, 0, 0], q); const L = []; for (const s of [-1, 1]) for (const y of [.15, 1.0]) { const a = [s * 1.75, y, 0], b = [s * .55, y, DRUM[2] - DR + .1 - .02], l = Math.hypot(b[0] - a[0], b[2] - a[2]), an = Math.atan2(b[0] - a[0], b[2] - a[2]); L.push(wear(crate(.08, .08, l / 2 + .1, WOOD), [1, 1, 1], [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2 - DRUM[2]], qAxis(0, 1, 0, an))); } for (const s of [-1, 1]) L.push(crate(.10, .75, .07, WOOD, [s * 1.7, .58, .07 - DRUM[2]]), wear(crate(.10, .6, .1, WOOD), [1, 1, 1], [s * 1.12, .58, .56 - DRUM[2]], qAxis(0, 1, 0, s * .7))); return G.mesh(join(o, ...L)); };
  function drawDrum() {
    if (!DRM) { DRM = drumMesh(); SKIN2 = skinM(); } const d = S.drum, A = SKIN2.a, N = SKIN2.nn, f = (x, z) => { const r = Math.hypot(x, z) / DR, e = Math.max(0, 1 - r * r), q = Math.hypot(x - d.at[0], z - d.at[1]); return -d.a * e * (1 + 1.4 * Math.exp(-q * q * 3)) + .02 * (d.ring || 0) * Math.sin(q * 14 - time * 60) * e; }; let k = 0; for (let j = 0; j <= SKN; j++) for (let i = 0; i <= SKS; i++) { const t = i / SKS * 6.283, r = DR * j / SKN, x = Math.cos(t) * r, z = Math.sin(t) * r, e = .1, y = f(x, z); N[k] = (f(x + e, z) - y) / e; N[k + 1] = -1; N[k + 2] = (f(x, z + e) - y) / e; A[k++] = x; A[k++] = y - .01; A[k++] = z; } SKIN2.send(); const L = U.looks(), dq = qAxis(0, 0, 1, -.42); G.draw(DRM, pose(DRUM, dq), { shine: .7 }); G.draw(SKIN2, pose(DRUM, dq), { shine: .3 });
  }
  function oddShade() { if (S.panes) { G.flat(0, HY + 2.5, .02, ROW + 4, 7, [0, 0, 0], .5); G.flat(0, HY - 1, .06, ROW, 1.3, [0, 0, 0], .32); } if (S.pools) for (const q of S.pools) G.flat(q.x + .4, q.y - .2, .02, q.r + 1.1, q.r + 1, [0, 0, 0], .5); if (S.drum) { G.flat(0, DRUM[1] + .6, .02, 2.3, 1.2, [0, 0, 0], .5); } for (const s of S.stains) G.flat(s.x, s.y, .012, s.r, s.r * .7, s.c, .7, 'disc', 0, s.a); for (const b of S.bits) if (b.p[2] < .8 && !b.wet) G.flat(b.p[0], b.p[1], .014, b.s * (b.glass ? .3 : 1.3), b.s * (b.glass ? .2 : 1.1), [0, 0, 0], .3 / (1 + b.p[2] * 4)); }
  function oddThings() { if (S.panes) drawRow(); if (S.pools) drawPools(); if (S.drum) drawDrum(); for (const b of S.bits) { const k = clamp((b.life - b.t) * 2, 0, 1); G.draw(b.mesh, pose(b.p, b.q, b.s * (b.glass ? 1 : k)), { shine: b.glass ? 2.6 : .9, tint: b.tint || [1, 1, 1], ...(b.glass || b.al ? { al: (b.al || .75) * k } : {}) }); } }
  // ---- the views: at the plate, the batter low on the screen and the outfield above; for a hit in the air, the whole park, following it
  const pFeet = RA.pic(-.9, -.45, 0), pStand = RA.pic(-34, 168, 27), pAct = RA.pic(-.3, 0, 1), pWall = RA.pic(0, 128, 8);
  /** the shared camera stops drawing 60 m out; the park is twice that */
  const deep = () => { const n = .6, f = 420, a = (f + n) / (f - n), v = G.VP; for (let i = 0; i < 4; i++) v[2 + 4 * i] = a * v[3 + 4 * i] - (i === 3 ? 2 * f * n / (f - n) : 0); };
  function look(dt) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, t = I.t + (on2 ? 66 : 4), b = I.b + (on2 ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b;
    if (view === 'A') {
      const c = CAMA, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), s = clamp(h / Math.abs(pStand[1] - pFeet[1]), s0, s0 * 1.5), top = [pStand, pWall].find(q => (q[1] - pFeet[1]) * s <= h);
      /* the batter's feet and the stands if they fit, else his feet and the wall; on a wide, low screen the wall at the top and his legs cut */
      let cy = top ? t + h / 2 + s * (pFeet[1] + top[1]) / 2 : t + s * pWall[1];
      cy = clamp(cy, Hh - s * c.ty, s * c.ty); const cx = clamp(I.l + w / 2 - s * pAct[0], W - s * c.tx, s * c.tx); RA.look(s, cx, cy, 0); deep(); return;
    }
    const c = CAMB, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), bp = S.b ? S.b.p : [0, 60, 0], tp = RF.pic(bp[0], bp[1], Math.max(0, bp[2] * .6)), z = 1 + .55 * clamp(Math.hypot(bp[0], bp[1]) / 110, 0, 1), k = 1 - Math.exp(-(dt || .016) * 3);
    if (!vz.s) { vz.tp = RF.pic(0, 30, 0); vz.z = 1; vz.s = 1; } vz.z = mix(vz.z, z, k); vz.tp = [mix(vz.tp[0], tp[0], k * 1.4), mix(vz.tp[1], tp[1], k * 1.4)];
    const s = s0 * vz.z, cx = clamp(I.l + w / 2 - s * vz.tp[0], W - s * c.tx, s * c.tx), cy = clamp(t + h / 2 + s * vz.tp[1], Hh - s * c.ty, s * c.ty); RF.look(s, cx, cy, 0); deep();
  }
  // ---- the picture
  /** the athletes of games/people.js: jerseys with the emblem, a name and a number, belts and stockings; the batter in a helmet and gloves, the pitcher in a cap */
  const PP = Parlor.people ? Parlor.people(G, B) : null, NAMES = ['Vance', 'Okoro', 'Lind', 'Marsh', 'Tanaka', 'Reyes', 'Dubois', 'Kaya', 'Novak', 'Bell', 'Moreau', 'Ade'];
  function dress(side, n, w, pitching) {
    const t = sideT(side), L = side ? null : U.looks(), c = L ? [L[0], L[1]] : [lin(t[1]), lin(t[2])], f = PP.face(n * 5 + side * 3 + (pitching ? 4 : 1), pitching ? 1 : 2), nm = w && w.you ? 'You' : w && !w.cpu && w.name ? w.name : NAMES[(n * 5 + side * 7 + (pitching ? 2 : 0)) % 12], dk = c[0][0] * .2 + c[0][1] * .7 + c[0][2] * .1 < .02 ? c[1] : c[0];
    return { kit: PP.kit([...f.kit, ['arms', 'skin'], ['teein', 'shirt'], ['neckband', 'trim'], ['knickers', 'bottom'], ['belt', 'dark'], ['buckle', 'gear'], ['stocking', 'sock'], ['shoe', 'shoe'], ['sole', 'sole'], ['laces', 'lace'], ['studs', 'dark'], ...(pitching ? [['cap', 'hat'], ['peak', 'hat'], ['knob', 'hat'], ['open', 'skin', 1], ['mitt', 'glove', -1]] : [['helmet', 'hat'], ['hpeak', 'hat'], ['gfist', 'glove']])]),
      c: { ...f.c, shirt: c[0], trim: c[1], bottom: side ? GRAY : WHITE, sock: dk, stripe: .012, band2: c[1], sband: .9, cuff: .165, hat: pitching ? dk : [...dk, .35], gear: [.5, .45, .3], shoe: [.03, .03, .034], glove: pitching ? [.30, .14, .055] : c[1], decal: PP.shirt(League.shirt(t, { name: nm, num: [24, 7, 42, 13, 9, 31, 55, 18][(n + side * 3 + (pitching ? 1 : 0)) % 8] })) } };
  }
  function cast3(pj, bj, side, bp) {
    const out = [];
    if (pj) out.push({ ...dress(1 - side, S.faces[1 - side], U.who.length > 1 ? U.who[1 - side] : null, true), rig: PP.rig(pj, { look: S.phase === 'hit' && S.b ? S.b.p : [0, .4, 1.1], palm: [null, [0, -1, 0]] }) });
    const b = bj.bat.b, rig = PP.rig(bj, { look: bp ? S.phase === 'hit' ? bp : [bp[0], Math.max(bp[1], .15), bp[2]] : [0, 18, 1.8], grip: [b, b], foot: [null, null] }), h = at(rig.hands[0].p, rig.hands[1].p, .5); out.push({ ...dress(side, S.faces[side], batter(), false), rig, bat: pose(add(h, b, -.115), frame(b, bj.L)) }); return out;
  }
  const C = (c, k = 1) => c.map(v => v * k);
  function figure(j, c, mitt) {
    const D = (m, p, q, col, sh = .5) => G.draw(m, pose(p, q), { tint: col, shine: sh }), fr = (a, b) => frame(V.sub(b, a), j.L), up = frame(j.A, j.L);
    D(M.torso, j.pel, up, c.shirt, .45); D(M.pants, j.pel, up, c.pants, .35); D(M.belt, j.pel, up, c.belt, .5); D(M.neck, add(j.neck, j.A, -.04), up, c.skin, .4); D(M.head, j.head, up, c.skin, .5);
    if (c.cap) { D(M.hair, add(add(j.head, j.F, -.02), j.A, .03), up, c.helmet, .3); D(M.brim, add(add(j.head, j.F, .1), j.A, .06), frame(add(j.A, j.F, .25), j.L), c.helmet, .3); }
    else { D(M.helmet, add(add(j.head, j.F, -.012), j.A, .03), up, c.helmet, 1.1); D(M.brim, add(add(j.head, j.F, .105), j.A, .05), frame(add(j.A, j.F, .2), j.L), c.helmet, 1.1); D(M.flap, add(add(j.head, j.L, -.1), j.A, -.02), up, c.helmet, 1.1); }
    for (let i = 0; i < 2; i++) {
      D(M.ua, j.sh[i], fr(j.sh[i], j.el[i]), c.shirt, .45); D(M.fa, j.el[i], fr(j.el[i], j.ha[i]), c.sleeve, .4);
      if (mitt && i === 1) D(M.mitt, j.ha[i], fr(j.el[i], j.ha[i]), c.glove, .5); else D(M.hand, j.ha[i], fr(j.el[i], j.ha[i]), mitt ? c.skin : c.glove, .5);
      D(M.th, j.hip[i], fr(j.hip[i], j.kn[i]), c.pants, .35); D(M.shin, j.kn[i], fr(j.kn[i], j.an[i]), c.socks, .35);
      const f = nrm(add(j.F, V.sub(j.an[i], j.kn[i]), .25)); D(M.shoe, add(add(j.an[i], f, .05), [0, 0, -.025]), frame(f, j.L), c.shoe, .8);
    }
  }
  let bq = [0, 0, 0, 1], lastDt = .016;
  function ballAt() {
    const p = S.p; if (S.phase === 'back') { const b = S.back, u = clamp((time - b.t) / b.to, 0, 1), q = at(b.a, [b.z[0], DRUM[1], DRUM[2] + b.z[1]], u); q[2] += .5 * GR * u * (1 - u) * b.to * b.to; return q; } if (S.b && S.b.float) { const q = S.b.float, r = Math.min(1, q.r / 9) * .5; return [q.x + q.hit[0], q.y + q.hit[1], PZ - .12 + hAt(q, ...q.hit)]; }
    if (S.b && S.b.gone || S.res === 'squash') return null; if (S.phase === 'hit' || (S.phase === 'show' && S.b)) return S.b.p;
    if (!p) return null; const t = time - p.r; if (t < 0) return null; const q = pitchAt(p, t); return q[1] < -1.3 ? null : q;
  }
  function draw(m) {
    if (!U.layout()) return; look(lastDt); const A = view === 'A', k = m.kick || 0, g = .3 + .3 * k + .2 * (m.bass || 0) + .8 * flash + .3 * Math.min(1, roar), tx = A ? TX.bat : TX.field, rm = A ? RA : RF;
    G.begin(); G.plate(tx[0], rm.A, rm.B, { maskTex: tx[2], team: U.looks(), glowTex: tx[1], glow: g, lamp: .03 * k + .1 * flash });
    const p = S.p, pt = p ? time - p.r : S.lastR != null ? time - S.lastR : -1.05, pj = pitcherAt(pt, S.idle, p && p.th ? PQ : PK), sw = S.sw || S.lastSw, bj = batterAt(time, sw, p ? p.r : null, S.idle);
    const bp = ballAt() || (p && pt < 0 ? pj.ha[0] : null), side = sideOf();
    const C3 = PP && PP.ok ? cast3(S.drum ? null : pj, bj, side, bp) : null, SL = [-.35, -.5, 1.0]; if (C3) { const q = C3[C3.length - 1]; for (const a of bj.an) G.flat(a[0], a[1] + .03, .02, .14, .15, [0, 0, 0], .4); G.flush(); PP.shadow([q, { m: S.snap ? STUB : M.bat, M: q.bat }], SL, .015, .42, .03, 6); PP.shadow([q], [.45, -.35, .9], .015, .2, .05, 5); if (!S.drum) PP.shadow([C3[0]], SL, MH + .012, .4, .03, 5); } else G.flat(bj.pel[0], bj.pel[1], .02, .42, .5, [0, 0, 0], .36); if (!S.drum && !C3) G.flat(pj.pel[0], pj.pel[1], MH + .01, .45, .5, [0, 0, 0], .34);
    oddShade(); const br = p && p.th ? FR[p.th] : RB; if (bp && bp[2] > br * 1.5) G.flat(bp[0], bp[1], .012, br * 2, br * 1.6, [0, 0, 0], .4 / (1 + bp[2] * .5));
    if (A && local(batter()) && on() && ['wind', 'pitch'].includes(S.phase)) { const c = [[-ZONE.x, ZONE.z0], [ZONE.x, ZONE.z0], [ZONE.x, ZONE.z1], [-ZONE.x, ZONE.z1]].map(q => G.at(q[0], 0, q[1])); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; G.line(a[0], a[1], b[0], b[1], 1.3, 1.3, [1, 1, .95], .2, 'line', 1); } }
    G.flush();
    G.lights = [[-.35, -.5, .8, -1, [1.45, 1.42, 1.35]], [.45, -.35, .75, -1, [1.0, 1.0, 1.02]], [0, .7, .7, -1, [.75, .78, .85]], [0, -1, .15, -1, [.22, .22, .25]]]; G.sky = [.10, .12, .17]; G.gnd = [.10, .07, .05]; G.solid();
    if (C3) { if (!S.drum) PP.draw(C3[0].kit, C3[0].rig, C3[0].c, { lid: PP.blink(time, 3) }); G.solid(); oddThings(); const q = C3[C3.length - 1]; PP.draw(q.kit, q.rig, q.c, { lid: PP.blink(time, 1) }); G.solid(); } else { if (!S.drum) figure(pj, PKIT, true); oddThings(); figure(bj, kit(side, S.faces[side])); }
    G.draw(S.snap ? STUB : M.bat, C3 ? C3[C3.length - 1].bat : pose(bj.bat.g, frame(bj.bat.b, bj.L)), { tint: [.62, .44, .26], shine: .9 });
    if (bp && p && p.th) { const w = 16 * lastDt; bq = nrm(qMul([Math.sin(w / 2) * .8, 0, Math.sin(w / 2) * .5, Math.cos(w / 2)], bq)); G.draw(FM[p.th], pose(bp, bq, FR[p.th] * 1.12), { shine: p.th === 'ball' ? 1.8 : .8 }); }
    else if (bp) {
      const q0 = G.at(...bp), q1 = G.at(bp[0], bp[1], bp[2] + RB), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1, (A ? 4.6 : 4.2) / pr);
      if (S.phase === 'pitch' || S.phase === 'hit') { const w = S.phase === 'hit' ? 40 : 30, a = w * lastDt; bq = nrm(qMul([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], bq)); }
      G.draw(ballM, pose(bp, bq, RB * sc * (S.pools && !A ? 1.25 : 1)), { shine: .8, tint: p && p.bonus ? [1.3, .95, .42] : [1, 1, 1] });
    }
    if (trail.length > 1) { const gold = p && p.bonus, n = trail.length; let a = G.at(...trail[0]); for (let i = 1; i < n; i++) { const c = G.at(...trail[i]); const al = (A ? .5 : .8) * i / n; G.line(a[0], a[1], c[0], c[1], A ? 2.2 : 3, A ? 2.2 : 3, gold ? [1, .85, .4] : [1, 1, .96], al, 'line', 1); a = c; } }
    marks(); if (tap) { const age = time - tap.t; if (age < .35) G.spot(tap.x, tap.y, 13, 13, [1, 1, .9], .8 * (1 - age / .35), 'ring', 1); else tap = null; }
    G.flush();
  }
  // ---- on a PC: a ring where the pitch will cross, a bar where the bat will go, and in the odd modes a chalk line for how far (or how high) that is
  let mark = null; const bow = () => byMouse ? S.p && ptr ? clamp(under(ptr[1]), D0 - .13, D0 + .13) : null : D0 + aimKey;
  function reach(d) { const k = Math.round(d * 160) + '|' + run() + S.ck; if (mark && mark.k === k) return mark; const qd = clamp(1 - Math.pow((d - D0) / S.cl.sweet, 2), 0, 1), h = { v: 19 + 33 * Math.sqrt(qd), la: clamp(hcl().mid + (d - D0) * hcl().ang, -35, 82), phi: 0 }, b = launch(h, S.cl.carry, [0, .12, .77]); let n = 0; while (n++ < 1400 && b.p[2] > RB * 1.1 && (!S.panes || b.p[1] < HY)) fly(b); return mark = { k, y: b.p[1], z: S.panes && b.p[1] >= HY ? b.p[2] : 0 }; }
  function marks() {
    if (U.touch || view !== 'A' || !on() || U.open() || !local(batter()) || !['ready', 'wind', 'pitch'].includes(S.phase) || S.sw) return; const p = S.p, q = CHL.indexOf(S.cl), d = bow(), u = p ? (time - p.r) / p.tf : -1;
    if ((S.panes || S.pools) && d != null && q < 3) { const m = reach(d); if (m.z) { for (let i = 0; i < 26; i++) { const x = -ROW + (i + .2) * ROW / 13, a = G.at(x, HY - .2, m.z), b = G.at(x + ROW / 13 * .6, HY - .2, m.z); G.line(a[0], a[1], b[0], b[1], 1.6, 1.6, [1, 1, .92], .8, 'line', 0); } } else if (m.y > 12) for (let i = 0; i < 40; i++) { const a = (-40 + i * 80 / 39) * Math.PI / 180, b = a + .018, r = Math.hypot(0, m.y), s = G.at(Math.sin(a) * r, Math.cos(a) * r, .04), e = G.at(Math.sin(b) * r, Math.cos(b) * r, .04); G.line(s[0], s[1], e[0], e[1], 1.7, 1.7, [1, 1, .94], .75, 'line', 0); } }
    if (p && !p.th && u > [0, .12, .38, 2][q] && u < 1) { const c = G.at(p.T[0], 0, p.T[1]), k = clamp((u - [0, .12, .38, 2][q]) * 6, 0, 1), r = 9 + 16 * (1 - u); G.spot(c[0], c[1], r + 1, r + 1, [.03, .03, .05], .45 * k, 'ring', 0); G.spot(c[0], c[1], r, r, [1, .95, .7], .95 * k, 'ring', 0); }
    if (!byMouse && !S.drum) { const z = (ZONE.z0 + ZONE.z1) / 2 - (d - D0) * 2.2; for (const s of [-1, 1]) { const a = G.at(s * (ZONE.x + .05), 0, z), b = G.at(s * (ZONE.x + .16), 0, z); G.line(a[0], a[1], b[0], b[1], 2.6, 2.6, [1, .82, .3], .95, 'line', 0); } }
    G.flush();
  }
  // ---- the lesson: when, which way, how high, what to leave alone, and then all of it
  const lesson = () => { if (U.run !== 'classic') { U.run = 'classic'; start(); } S.force = 'fast'; const did = c => { c.n = c.n == null ? S.made : c.n; if (S.made <= c.n) return null; c.n = S.made; return S.log; }, fair = l => l && l.h && !['foul', 'miss', 'strike', 'ball'].includes(l.r); return [
    { say: { pc: 'The ball gets to the plate right on the beat. Press Space, or click, as it gets there. Hit one, anywhere.', touch: 'The ball gets to the plate right on the beat. Tap it as it gets there. Hit one, anywhere.' }, done: c => { const l = did(c); return l && !['miss', 'strike', 'ball'].includes(l.r); } },
    { say: 'Swing too early and it goes left, too late and it goes right. Hit one between the white lines.', done: c => fair(did(c)) },
    { say: { pc: 'Now get it up. Point just under the ring, or press ↑ a few times, and hit one 250 feet.', touch: 'Now get it up. Tap a little under the ball and hit one 250 feet.' }, done: c => { const l = did(c); return fair(l) && l.ft >= 250; } },
    { say: 'If it’s going outside the box, leave it. The next one is: let it go by.', done: c => { S.force = 'ball'; const l = did(c); return l && l.r === 'ball'; } },
    { say: 'All together now: on the beat, a little under it. Hit one over the wall.', done: c => { S.force = 'fast'; const l = did(c), y = l && l.r === 'hr'; if (y) S.force = ''; return y; } }]; };
  // ---- your hands: tap the ball as it gets to the plate
  const cv = U.cv, canSwing = () => on() && !U.open() && local(batter()) && S.p && ['wind', 'pitch'].includes(S.phase) && !S.sw;
  function under(y) {   /* how far under the ball a tap at height y of the screen is, in meters, with the challenge's help */
    const p = S.p, ps = G.at(p.T[0], 0, p.T[1]), pz = G.at(p.T[0], 0, p.T[1] + .1), ppm = Math.max(20, ps[1] - pz[1]) / .1, raw = (y - ps[1]) / ppm;
    return clamp(D0 + (raw - D0) * S.cl.help, -.6, .6);
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button === 1) return; const was = U.touch, wm = byMouse; U.touch = e.pointerType !== 'mouse'; byMouse = !U.touch; if (was !== U.touch || wm !== byMouse) hint(); snd.wake(); if (!canSwing() || view !== 'A') return;
    const [x, y] = ptr = U.spot(e); tap = { x, y, t: time }; swing(under(y)); if (S.sw) S.lastSw = null; e.preventDefault();
  });
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; ptr = U.spot(e); if (!byMouse || U.touch) { byMouse = true; U.touch = false; hint(); } }); let ptr = null;
  function key(e) {
    if (!on() || !local(batter())) return false; const k = e.key.toLowerCase(), up = k === 'arrowup' || k === 'w', dn = k === 'arrowdown' || k === 's', go = k === ' ' || k === 'enter'; if (!up && !dn && !go) return false; if (byMouse || U.touch) { byMouse = U.touch = false; hint(); }
    if (up || dn) { aimKey = clamp(aimKey + (up ? 1 : -1) * (e.repeat ? .005 : .0125), -.1, .1); return true; }
    if (go) { if (e.repeat || !canSwing()) return true; swing(D0 + aimKey); if (S.sw) S.lastSw = null; return true; }
    return false;
  }
  function mswing(m) { if (!canSwing()) return; const d = D0 + clamp(-m.tilt[1] / 25, -1, 1) * .07; swing(d, { t0: time - .27 });   /* the phone tells of a swing as it ends, about a quarter second after it began */ if (S.sw) S.lastSw = null; }
  const num = (v, a, b) => clamp(+v || 0, a, b);
  return U.api({ T: { get S() { return S; }, G, tryHit, thump, under, get aim() { return aimKey; }, get CL() { return hcl(); }, CHL, swing, mswing, schedule, hitOf, pitchAt, batterAt, pitcherAt, carryOf, get time() { return time; }, get view() { return view; }, set view(v) { view = v; } }, state,
    frame(dt, m) { if (!G.size()) return; lastDt = clamp(dt || .016, .001, .05); if (!G.VP) look(lastDt); tick(dt, m); draw(m); if (view === 'A') vz.s = 0; }, ready: () => TX.bat[0].ok && TX.bat[1].ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
      else if (m.k === 'pitch' && m.p && batter().far && ['ready', 'wait', 'show', 'free'].includes(S.phase)) { const q = m.p; if (S.phase === 'show') next(); schedule({ k: clamp(q.k | 0, 0, 3), s: num(q.s, 15, 50), T: [num((q.T || [])[0], -.8, .8), num((q.T || [])[1], .1, 1.6)], br: [num((q.br || [])[0], -.6, .6), num((q.br || [])[1], -.6, .8)], tf: num(q.tf, .3, 1.3), bonus: !!q.bonus, lead: num(q.lead, .6, 4) }); }
      else if (m.k === 'res' && m.out && batter().far && S.p) { const q = m.out, out = q.h ? { h: { v: num(q.h.v, 0, 70), la: num(q.h.la, -40, 85), phi: num(q.h.phi, -120, 120) }, e: num(q.e, -1, 1), d: num(q.d, -.6, .6) } : q.miss ? { miss: true, e: num(q.e, -1, 1), d: num(q.d, -.6, .6) } : { take: true }; if (S.phase === 'pitch' && time >= S.p.A) apply(out); else S.heard = out; }
    } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Derby;
