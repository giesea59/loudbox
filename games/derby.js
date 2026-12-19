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
const { clamp, mix, ease, V, pose, qMul, qAxis, globe, table, room } = Parlor, R = Math.random;
const CAMA = { eye: [0, -8.2, 4.2], at: [0, 18.44, .9], up: [0, 0, 1], tx: .62, ty: .56 }, CAMB = { eye: [0, -30, 23], at: [0, 50, 0], up: [0, 0, 1], tx: 1.0, ty: .66 };
const RUB = 18.44, MH = .25, DL = 99, DC = 122, WH = 3.0, RB = .0366, GR = 9.81, KD = .0052, SW = .14, OUTS = 7, ROUNDS = 2, FT = 3.281;
const wallD = phi => { const a = Math.min(1, Math.abs(phi) / 45); return DL + (DC - DL) * Math.pow(1 - a, .8) * (1 - .12 * a * (1 - a)); };
const ZONE = { x: .25, z0: .48, z1: 1.06 }, REL = [-.42, 17.05, 1.82], D0 = .035;
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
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
  const u = t / p.tf, nb = [p.T[0] - p.br[0], 0, p.T[1] + p.br[1]], q = at(REL, nb, u);
  return [q[0] + p.br[0] * u * u, q[1], q[2] + .5 * GR * t * (p.tf - t) - p.br[1] * u * u];
}
function makePitch(cl, wantBall) {
  let r = R(), k = 0; for (; k < 3; k++) { if (r < cl.mix[k]) break; r -= cl.mix[k]; } const K = KINDS[k], s = mix(cl.sp[0], cl.sp[1], R()) * K[1];
  let x = gauss() * cl.loc, z = mix(ZONE.z0, ZONE.z1, .5) + gauss() * cl.loc * .9;
  if (wantBall) { const side = R() < .5 ? -1 : 1; if (R() < .6) x = side * (ZONE.x + .1 + R() * .2); else z = R() < .5 ? ZONE.z0 - .12 - R() * .2 : ZONE.z1 + .1 + R() * .2; }
  x = clamp(x, -.6, .6); z = clamp(z, .2, 1.45); const tf = Math.hypot(REL[1], REL[0] - x) / (s * .96);
  return { k, s, T: [x, z], br: [K[2] * (.8 + R() * .4), K[3] * (.8 + R() * .4)], tf };
}
const isBall = p => Math.abs(p.T[0]) > ZONE.x + RB || p.T[1] < ZONE.z0 - RB || p.T[1] > ZONE.z1 + RB;
/** what a swing does to a pitch: e how late the bat was (s), d how far under the ball it went (m) */
function hitOf(p, e, d, cl) {
  if (Math.abs(e) > cl.win * 2.3 || Math.abs(d - D0) > cl.sweet * 2.1) return { miss: true };
  const qt = clamp(1 - Math.pow(e / cl.win, 2), 0, 1), qd = clamp(1 - Math.pow((d - D0) / cl.sweet, 2), 0, 1);
  const v = 19 + 33 * qt * Math.sqrt(qd) + (p.s - 32) * .3, la = clamp(28 + (d - D0) * 330 + gauss() * 2.5, -35, 82), phi = e / cl.win * 36 - p.T[0] * 70 + gauss() * 3;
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
function pitcherAt(t, idle) {
  const k = keyAt(PK, t, ['A']), F = [0, -1, 0], L = nrm(V.cross(k.A, F)), bob = idle ? .012 * Math.sin(idle) : 0;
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
  const U = table(o, { id: 'derby', name: 'Home run derby', challenge: 'Easy throws straight with a big sweet spot; Hard mixes in curveballs and changeups, still on the beat; Pro throws everything, harder, with a smaller sweet spot and a ball that carries less',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = CHL[U.ch()]; S.ck = U.challenge; } bar(); }, looksTitle: 'Your colors', looks: TEAMS, menu: d => awayMenu(d), press: (k, b) => press(k, b),
    motion: 'Hold the phone like a bat and swing it as the pitch gets there. Tip the top of the phone back to lift the ball, forward to hit it on a line.', swing: m => mswing(m),
    cpu: 'A derby against the computer, two rounds each:', solo: 'By yourself: how many home runs in two rounds?', two: 'Two players on this phone, taking rounds', friend: true,
    colors: { pt1: '#F3F1EA', pt2: '#B9B6AA', pbg: '10,14,24', pac: '#F4C542', pon: '#151005' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const n = U.who.length; if (n < 2) return `<p>${S.hr[0]} home run${S.hr[0] === 1 ? '' : 's'}${S.hr[0] > S.best0 ? '. Your best yet' : S.best0 ? `. Your best is ${S.best0}` : ''}${S.long[0] ? `, the longest ${S.long[0]} feet` : ''}.</p>`; const w = S.hr[0] === S.hr[1] ? -1 : S.hr[0] > S.hr[1] ? 0 : 1; return `<p>${w < 0 ? `A tie, ${S.hr[0]} each` : won(w, S.hr)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.derby .pl small{font-variant-numeric:tabular-nums}.derby .say.xl{letter-spacing:.01em}@media (min-aspect-ratio:1/1){.derby .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:min(320px,34%);text-align:left}}';
  U.root.append(st);
  const { G, snd } = U, RA = room(G, CAMA), RF = room(G, CAMB), B = o.base || 'games/', T = n => G.texture(B + 'derby-' + n + '.jpg');
  const TX = { bat: [T('bat-base'), T('bat-glow'), T('bat-mask')], field: [T('field-base'), T('field-glow'), T('field-mask')] };
  // ---- the other side's colors, for a second batter
  let away = +(keep.get('derby-away') || 1); if (!TEAMS[away]) away = 1;
  function awayMenu(d) { const el = document.createElement('div'); el.className = 'lk'; el.innerHTML = `<p>The other side's colors</p><div class="sw">${TEAMS.map((x, i) => `<button type="button" data-do="away:${i}"${i === away ? ' class="on"' : ''} style="--a:${x[1]};--b:${x[2]}"><i></i>${x[0]}</button>`).join('')}</div>`; d.insertBefore(el, d.querySelector('[data-do=sound]')); }
  function press(k, b) { if (!k.startsWith('away:')) return; away = clamp(+k.slice(5) | 0, 0, TEAMS.length - 1); keep.set('derby-away', away); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
  const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.02, .02, .02], [.30, .20, .10]];
  const WHITE = [.80, .79, .74], GRAY = [.42, .43, .45];
  /** what a batter wears: side 0 the colors picked for the park, 1 the other side's; the pitcher wears the road grays */
  function kit(side, n) {
    const L = U.looks(), t = TEAMS[away], c = side ? [lin(t[1]), lin(t[2]), lin(t[3])] : L ? [L[0], L[1], L[2]] : [lin(TEAMS[0][1]), lin(TEAMS[0][2]), lin(TEAMS[0][3])];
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
  };
  /* the ball: white leather, the red stitched seam that runs round it like two joined horseshoes */
  const SEAM = Array.from({ length: 240 }, (_, i) => { const t = i / 240 * Math.PI * 2, a = .62, b = .38, z = 2 * Math.sqrt(a * b) * Math.sin(2 * t); return nrm([a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), z]); });
  const ballM = G.mesh(globe(4, (x, y, z) => { let m = 9; for (const s of SEAM) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (d < m) m = d; } return m < .006 ? [.62, .06, .05, .4] : m < .014 ? [.86, .84, .78, .35] : [.94, .93, .88, .3]; }));
  // ---- the state of play
  let time = 0, beat = .55, lastK = -9, off = null, map = null, flash = 0, roar = 0, tap = null, aimKey = 0, view = 'A', vz = { s: 0, cx: 0, cy: 0, z: 1, tp: [0, 0] }, trail = [];
  const on = () => U && U.on(), best = k => +keep.get('derby-best-' + k) || 0;
  const fresh = () => ({ turn: 0, round: 0, outs: 0, hr: [0, 0], long: [0, 0], phase: 'free', t: 0, p: null, sw: null, b: null, h: null, res: '', n: 0, st: null, bonusNext: false, auto: 1.2, idle: 0,
    cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best0: best(on() ? U.challenge : 'normal'), faces: [R() * 4 | 0, R() * 4 | 0] });
  S = fresh();
  /* who bats: in a derby they take rounds; with nobody playing, the computer bats for show */
  const batter = () => U.who.length ? U.who[S.turn] : { cpu: 'normal', name: 'Batter' };
  const local = w => w && !w.cpu && !w.far, sideOf = () => U.who.length < 2 ? 0 : S.turn, lvOf = w => LV[w && w.cpu] || LV.normal;
  function bar() {
    if (!on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', left = OUTS - S.outs;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: S.hr[i], small: i === S.turn && S.phase !== 'over' ? `Round ${S.round + 1} · ${left} out${left === 1 ? '' : 's'} left${tag}` : (S.long[i] ? `Longest ${S.long[i]} ft` : U.who.length < 2 ? '' : `Round ${Math.min(ROUNDS, S.round + (i < S.turn ? 2 : 1))}`) + (i === 0 && i !== S.turn ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    hint();
  }
  function hint() {
    if (!on()) return; const me = local(batter()) && ['ready', 'wind', 'pitch'].includes(S.phase) && S.n < 3;
    if (!me) return U.hint(batter().far && S.phase === 'ready' ? `${batter().name} is up.` : '');
    U.hint(U.touch ? 'Pitches land on the beat. Tap as the ball reaches the plate: a little under it lifts it.' : 'Pitches land on the beat. Press space as the ball reaches the plate; the arrows lift or flatten the swing.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, round: S.round, outs: S.outs, hr: S.hr.slice(), long: S.long.slice(), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = clamp(m.turn | 0, 0, Math.max(0, U.who.length - 1)); S.round = clamp(m.round | 0, 0, ROUNDS - 1); S.outs = clamp(m.outs | 0, 0, OUTS); S.hr = [0, 1].map(i => clamp(((m.hr || [])[i]) | 0, 0, 999)); S.long = [0, 1].map(i => clamp(((m.long || [])[i]) | 0, 0, 999));
    S.cl = CHL[U.ch()]; S.ck = U.challenge; if (m.phase === 'over') return over(true); ready(); bar();
  }
  function start() { S = fresh(); view = 'A'; trail = []; tap = null; ready(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 ? `${batter().you && U.net ? 'You' : batter().name} up first` : 'Play ball', 1100); }
  function stop() { S = fresh(); view = 'A'; trail = []; tap = null; }
  function ready() { if (S.sw) S.lastSw = S.sw; if (S.p) S.lastR = S.p.r; S.phase = 'ready'; S.t = 0; S.p = null; S.sw = null; S.b = null; S.h = null; S.res = ''; trail = []; }
  // ---- the beat: when the song's beats come, on this game's clock
  function nextBeat(need) {
    if (map && off != null) { const N = map.notes; let lo = 0, hi = N.length; const s = need + off; while (lo < hi) { const m = (lo + hi) >> 1; if (+N[m] < s) lo = m + 1; else hi = m; } if (lo < N.length && +N[lo] - s < 2.5) return +N[lo] - off; }
    if (lastK > time - 3) return lastK + beat * Math.ceil((need - lastK) / beat); return need;
  }
  /** the next pitch: the pitcher is set, then winds up so the ball gets there on a beat */
  function schedule(given) {
    const cl = S.cl, p = given || makePitch(cl, R() < cl.balls); p.bonus = given ? !!given.bonus : S.bonusNext; S.bonusNext = false;
    p.A = given ? time + clamp(+given.lead || 1.6, .6, 4) : nextBeat(time + .45 + 1.05 + p.tf); p.r = p.A - p.tf; S.p = p; S.phase = 'wind'; S.t = 0; S.sw = null; S.n++;
    if (p.bonus && on()) U.say('Bonus ball', 1100, true);
    if (U.net && local(batter()) && o.send) o.send({ k: 'pitch', p: { k: p.k, s: p.s, T: p.T, br: p.br, tf: p.tf, bonus: p.bonus, lead: +(p.A - time).toFixed(3) }, n: S.n });
    const b = batter(); if (b.cpu || (!on() && !b.far)) cpuSwing();
  }
  function cpuSwing() {
    const L = lvOf(batter()), p = S.p; if (isBall(p) && R() > L.chase) return;
    const d = D0 + gauss() * L.ed, e = gauss() * L.et; S.cpu = { t0: p.A - SW + e, d, aim: [p.T[0], p.T[1] - d] };
  }
  /** a swing starting now: d how far under the ball it goes */
  function swing(d, far) {
    if (S.sw || !S.p || !['wind', 'pitch'].includes(S.phase)) return; const p = S.p, t0 = far && far.t0 != null ? far.t0 : time;
    if (t0 + SW > p.A + S.cl.win * 2.3) return;
    S.sw = { t0, d, aim: [p.T[0], p.T[1] - d] }; snd.noise(.05, 1500, .16, { type: 'bandpass', to: 500 });
  }
  /** the pitch is at the plate: what the batter did with it. out: { h } a hit, { miss: true }, { take: true } */
  function decide() {
    const p = S.p, sw = S.sw; let out;
    if (sw) { const h = hitOf(p, sw.t0 + SW - p.A, sw.d, S.cl); const e = +(sw.t0 + SW - p.A).toFixed(3); out = h.miss ? { miss: true, e, d: sw.d } : { h, e, d: sw.d }; } else out = { take: true };
    if (U.net && local(batter()) && o.send) o.send({ k: 'res', out, n: S.n }); apply(out);
  }
  function apply(out) {
    const p = S.p; if (!p || S.phase !== 'pitch') return; if (out.e != null && !S.sw) { S.sw = { t0: p.A + out.e - SW, d: out.d, aim: [p.T[0], p.T[1] - out.d] }; S.lastSw = null; }
    if (out.h) {
      const h = { v: clamp(+out.h.v || 0, 0, 70), la: clamp(+out.h.la || 0, -40, 85), phi: clamp(+out.h.phi || 0, -120, 120) }; S.h = h; S.b = launch(h, S.cl.carry, [p.T[0], .12, p.T[1]]); S.ft = carryOf(h, S.cl.carry, [p.T[0], .12, p.T[1]]);
      S.phase = 'hit'; S.t = 0; S.hitT = time; trail = []; snd.noise(.16, 2600, .07, { type: 'highpass' }); snd.tone(.2, 190, .12, { to: 90 }); if (U.touch && navigator.vibrate && local(batter()) && on()) navigator.vibrate(18); return;
    }
    if (out.miss) return result('miss'); result(isBall(p) ? 'ball' : 'strike'); snd.noise(.12, 650, .07, { type: 'bandpass', to: 380 });
  }
  function landed() {
    const b = S.b, h = S.h; let r;
    if (b.hr) r = 'hr'; else if (b.foul || Math.abs(h.phi) > 45) r = 'foul'; else if (b.wall) r = 'wall'; else if (h.la < 9) r = 'gr'; else if (h.la > 52) r = 'pop'; else if (h.la < 21 && b.top < 9) r = 'ln'; else r = 'fly';
    result(r);
  }
  function result(r) {
    S.res = r; S.phase = 'show'; S.t = 0; const bonus = S.p && S.p.bonus, i = S.turn;
    if (r === 'hr') { roar = 2.6; flash = 1; snd.noise(.09, 900, 2.4, { type: 'bandpass', to: 1300, atk: .3 }); }
    if (!on()) return;
    if (r === 'hr') { S.hr[i] += bonus ? 2 : 1; S.long[i] = Math.max(S.long[i], S.ft || 0); U.say(`${bonus ? 'Two for one! ' : ''}Home run · ${S.ft} ft`, 2300, true); }
    else { if (!bonus && r !== 'ball') S.outs++; U.say(WORDS[r] + (r === 'fly' || r === 'wall' || r === 'ln' ? (S.ft ? ` · ${S.ft} ft` : '') : '') + (bonus && r !== 'ball' ? ' · no out, bonus ball' : ''), 1300, r === 'miss' || r === 'strike'); }
    bar();
  }
  function next() {
    view = 'A'; trail = []; if (!on()) { ready(); S.phase = 'free'; S.auto = .8 + R(); return; }
    if (S.outs < OUTS) { ready(); return; } if (U.net && U.guest) { ready(); S.phase = 'wait'; return; }
    S.outs = 0; S.turn++; if (S.turn >= U.who.length) { S.turn = 0; S.round++; } if (S.round >= ROUNDS) { S.round = ROUNDS - 1; S.turn = U.who.length - 1; S.outs = OUTS; return over(); }
    ready(); bar(); const w = batter(); U.say(U.who.length > 1 ? `${w.you && U.net ? 'You' : w.name} up · round ${S.round + 1}` : `Round ${S.round + 1}`, 1300, true); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over(heard) {
    S.phase = 'over'; if (U.who.length < 2 && S.hr[0] > S.best0) { keep.set('derby-best-' + S.ck, S.hr[0]); } bar(); if (U.net && !U.guest && !heard && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(S.hr[0] === S.hr[1] ? 'A tie' : won(S.hr[0] > S.hr[1] ? 0 : 1, S.hr), 2600, true); else U.say(`${S.hr[0]} home run${S.hr[0] === 1 ? '' : 's'}`, 2200, true);
    setTimeout(() => { if (on() && S.phase === 'over') U.menu('again'); }, 1800);
  }
  // ---- time
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.1); roar = Math.max(0, roar - dt); S.idle += dt;
    map = m.map && m.map.notes && m.map.notes.length && m.t != null && m.synced !== false ? m.map : null;
    if (map) { const o2 = +m.t - time; off = off == null || Math.abs(o2 - off) > .25 ? o2 : mix(off, o2, .05); const D = map.drops || []; for (const d of D) if (+d - off > time - dt && +d - off <= time) m.onDrop = true; } else off = null;
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beat = mix(beat, d, .3); lastK = time; }
    if (m.onDrop) { S.bonusNext = true; flash = Math.max(flash, .8); }
    if (U.open() && on()) return; S.t += dt; const p = S.p;
    if (S.phase === 'free' || S.phase === 'ready') { const far = U.net && batter().far; if (!far && S.t > (S.phase === 'free' ? S.auto : .5)) schedule(); }
    else if (S.phase === 'wind' && time >= p.r) S.phase = 'pitch';
    if (S.phase === 'pitch') {
      if (S.cpu && !S.sw && time >= S.cpu.t0) { S.sw = S.cpu; S.cpu = null; snd.noise(.05, 1500, .16, { type: 'bandpass', to: 500 }); }
      const far = U.net && batter().far; if (!far && time >= p.A + (S.sw ? 0 : U.motion && U.motion.on && local(batter()) ? .45 : .18)) { S.cpu = null; decide(); }
      else if (far && S.heard && time >= p.A) { const h = S.heard; S.heard = null; apply(h); }
    }
    if (S.b && (S.phase === 'hit' || S.phase === 'show')) {   /* the ball flies a little faster than life, so a derby keeps moving */
      const b = S.b, bt = (time - S.hitT) * FAST; let n = 0; while (b.t < bt && !b.done && n++ < 300) { const was = b.wall; fly(b); if (b.wall && !was) snd.noise(.14, 300, .12, { type: 'lowpass', to: 120 }); }
      if (!b.done) { trail.push(b.p.slice()); if (trail.length > 160) trail.shift(); } if (view === 'A' && bt > .32 && S.h.v > 28 && S.h.la > 10 && Math.abs(S.h.phi) < 60) view = 'B';
      if (S.phase === 'hit' && (b.done || b.hr || b.wall || b.ground || (S.h.la < 9 && b.t > 1.1) || (b.foul && b.t > .6))) landed();
    }
    if (S.phase === 'show' && S.t > (S.res === 'hr' ? 2.1 : S.b ? 1.5 : 1.1)) next();
  }
  // ---- the views: at the plate, the batter low on the screen and the outfield above; for a hit in the air, the whole park, following it
  const pFeet = RA.pic(-.9, -.45, 0), pStand = RA.pic(-34, 168, 27), pAct = RA.pic(-.3, 0, 1), pWall = RA.pic(0, 128, 8);
  function look(dt) {
    const I = U.ins, on2 = on(), W = G.W, Hh = G.H, t = I.t + (on2 ? 66 : 4), b = I.b + (on2 ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b;
    if (view === 'A') {
      const c = CAMA, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), s = clamp(h / Math.abs(pStand[1] - pFeet[1]), s0, s0 * 1.5), top = [pStand, pWall].find(q => (q[1] - pFeet[1]) * s <= h);
      /* the batter's feet and the stands if they fit, else his feet and the wall; on a wide, low screen the wall at the top and his legs cut */
      let cy = top ? t + h / 2 + s * (pFeet[1] + top[1]) / 2 : t + s * pWall[1];
      cy = clamp(cy, Hh - s * c.ty, s * c.ty); const cx = clamp(I.l + w / 2 - s * pAct[0], W - s * c.tx, s * c.tx); RA.look(s, cx, cy, 0); return;
    }
    const c = CAMB, s0 = Math.max(W / (2 * c.tx), Hh / (2 * c.ty)), bp = S.b ? S.b.p : [0, 60, 0], tp = RF.pic(bp[0], bp[1], Math.max(0, bp[2] * .6)), z = 1 + .55 * clamp(Math.hypot(bp[0], bp[1]) / 110, 0, 1), k = 1 - Math.exp(-(dt || .016) * 3);
    if (!vz.s) { vz.tp = RF.pic(0, 30, 0); vz.z = 1; vz.s = 1; } vz.z = mix(vz.z, z, k); vz.tp = [mix(vz.tp[0], tp[0], k * 1.4), mix(vz.tp[1], tp[1], k * 1.4)];
    const s = s0 * vz.z, cx = clamp(I.l + w / 2 - s * vz.tp[0], W - s * c.tx, s * c.tx), cy = clamp(t + h / 2 + s * vz.tp[1], Hh - s * c.ty, s * c.ty); RF.look(s, cx, cy, 0);
  }
  // ---- the picture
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
    const p = S.p; if (S.phase === 'hit' || (S.phase === 'show' && S.b)) return S.b.p;
    if (!p) return null; const t = time - p.r; if (t < 0) return null; const q = pitchAt(p, t); return q[1] < -1.3 ? null : q;
  }
  function draw(m) {
    if (!U.layout()) return; look(lastDt); const A = view === 'A', k = m.kick || 0, g = .3 + .3 * k + .2 * (m.bass || 0) + .8 * flash + .3 * Math.min(1, roar), tx = A ? TX.bat : TX.field, rm = A ? RA : RF;
    G.begin(); G.plate(tx[0], rm.A, rm.B, { maskTex: tx[2], team: U.looks(), glowTex: tx[1], glow: g, lamp: .03 * k + .1 * flash });
    const p = S.p, pt = p ? time - p.r : S.lastR != null ? time - S.lastR : -1.05, pj = pitcherAt(pt, S.idle), sw = S.sw || S.lastSw, bj = batterAt(time, sw, p ? p.r : null, S.idle);
    const bp = ballAt() || (p && pt < 0 ? pj.ha[0] : null), side = sideOf();
    G.flat(bj.pel[0], bj.pel[1], .02, .42, .5, [0, 0, 0], .36); G.flat(pj.pel[0], pj.pel[1], MH + .01, .45, .5, [0, 0, 0], .34);
    if (bp && bp[2] > RB * 2) G.flat(bp[0], bp[1], .012, RB * 2.2, RB * 2.2, [0, 0, 0], .4 / (1 + bp[2] * .5));
    if (A && local(batter()) && on() && ['wind', 'pitch'].includes(S.phase)) { const c = [[-ZONE.x, ZONE.z0], [ZONE.x, ZONE.z0], [ZONE.x, ZONE.z1], [-ZONE.x, ZONE.z1]].map(q => G.at(q[0], 0, q[1])); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; G.line(a[0], a[1], b[0], b[1], 1.3, 1.3, [1, 1, .95], .2, 'line', 1); } }
    G.flush();
    G.lights = [[-.35, -.5, .8, -1, [1.45, 1.42, 1.35]], [.45, -.35, .75, -1, [1.0, 1.0, 1.02]], [0, .7, .7, -1, [.75, .78, .85]], [0, -1, .15, -1, [.22, .22, .25]]]; G.sky = [.10, .12, .17]; G.gnd = [.10, .07, .05]; G.solid();
    figure(pj, PKIT, true); figure(bj, kit(side, S.faces[side]));
    G.draw(M.bat, pose(bj.bat.g, frame(bj.bat.b, bj.L)), { tint: [.62, .44, .26], shine: .9 });
    if (bp) {
      const q0 = G.at(...bp), q1 = G.at(bp[0], bp[1], bp[2] + RB), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1, (A ? 4.6 : 4.2) / pr);
      if (S.phase === 'pitch' || S.phase === 'hit') { const w = S.phase === 'hit' ? 40 : 30, a = w * lastDt; bq = nrm(qMul([Math.sin(a / 2), 0, 0, Math.cos(a / 2)], bq)); }
      G.draw(ballM, pose(bp, bq, RB * sc), { shine: .8, tint: p && p.bonus ? [1.3, .95, .42] : [1, 1, 1] });
    }
    if (trail.length > 1) { const gold = p && p.bonus, n = trail.length; let a = G.at(...trail[0]); for (let i = 1; i < n; i++) { const c = G.at(...trail[i]); const al = (A ? .5 : .8) * i / n; G.line(a[0], a[1], c[0], c[1], A ? 2.2 : 3, A ? 2.2 : 3, gold ? [1, .85, .4] : [1, 1, .96], al, 'line', 1); a = c; } }
    if (tap) { const age = time - tap.t; if (age < .35) G.spot(tap.x, tap.y, 13, 13, [1, 1, .9], .8 * (1 - age / .35), 'ring', 1); else tap = null; }
    G.flush();
  }
  // ---- your hands: tap the ball as it gets to the plate
  const cv = U.cv, canSwing = () => on() && !U.open() && local(batter()) && S.p && ['wind', 'pitch'].includes(S.phase) && !S.sw;
  function under(y) {   /* how far under the ball a tap at height y of the screen is, in meters, with the challenge's help */
    const p = S.p, ps = G.at(p.T[0], 0, p.T[1]), pz = G.at(p.T[0], 0, p.T[1] + .1), ppm = Math.max(20, ps[1] - pz[1]) / .1, raw = (y - ps[1]) / ppm;
    return clamp(D0 + (raw - D0) * S.cl.help, -.6, .6);
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); if (!canSwing() || view !== 'A') return;
    const [x, y] = U.spot(e); tap = { x, y, t: time }; swing(under(y)); if (S.sw) S.lastSw = null; e.preventDefault();
  });
  function key(e) {
    if (!canSwing()) return false;
    if (e.key === 'ArrowUp' || e.key === 'w') { aimKey = clamp(aimKey + .025, -.1, .1); U.say(aimKey > 0 ? 'Swinging up' : aimKey < 0 ? 'Swinging down' : 'A level swing', 700); return true; }
    if (e.key === 'ArrowDown' || e.key === 's') { aimKey = clamp(aimKey - .025, -.1, .1); U.say(aimKey > 0 ? 'Swinging up' : aimKey < 0 ? 'Swinging down' : 'A level swing', 700); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (e.repeat) return true; swing(D0 + aimKey); if (S.sw) S.lastSw = null; return true; }
    return false;
  }
  function mswing(m) { if (!canSwing()) return; const d = D0 + clamp(-m.tilt[1] / 25, -1, 1) * .07; swing(d, { t0: time - .27 });   /* the phone tells of a swing as it ends, about a quarter second after it began */ if (S.sw) S.lastSw = null; }
  const num = (v, a, b) => clamp(+v || 0, a, b);
  return U.api({ T: { get S() { return S; }, swing, mswing, schedule, hitOf, pitchAt, batterAt, pitcherAt, carryOf, get time() { return time; }, get view() { return view; }, set view(v) { view = v; } }, state,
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
