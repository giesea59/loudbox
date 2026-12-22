'use strict';
/* Horseshoes, and a ring toss, at a county fair on a summer evening. games/horseshoes-base.jpg is the rendered pit with the fair
   behind it at dusk, horseshoes-glow.jpg its lights alone, horseshoes-near.jpg the pit close up; horseshoes-booth-base/glow.jpg
   the ring-toss booth and its crowd of bottles (loudbox-2/games3d/horseshoes.py). The shoes and rings are live: shoes tumble, clang
   off the stake, dig into the clay and wrap the stake for a ringer; rings bounce and rattle among the bottle necks and settle.
   Three odd modes use the pit: geese to ring round the neck, a floating shoe you steer through paper lanterns, and nine stakes to
   claim, three in a row. Horseshoes: a ringer 3, a shoe within a shoe's width 1, ringers cancel, first to 21. Ring toss: points by the bottle, ten rings.
   Against the computer, two people taking turns, a friend on their phone, or alone for a best. Needs games/parlor.js.
   x right, y away, z up; meters. The stake stands at the origin. */
const Horseshoes = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, qRot, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, GR = 9.81, H = 1 / 240;
const SH = .37, LEAN = .06, SR = .0127, PX = .46, PY = .92, BY = 1.32, RA = .062, BH = .0125, ST = .006, SHOES = 2, NEAR6 = .152;
let WIN = 21;
const PCAM = { eye: [0, -6.2, 1.9], at: [0, .2, .25], up: [0, 0, 1], tx: .52, ty: .36 }, BCAM = { eye: [0, -1.3, 2.0], at: [0, .42, .9], up: [0, 0, 1], tx: .64, ty: .72 };
let NEAR = [0.29191, 0.30253, 0.41617, 0.34924];
/* the challenge, for everyone throwing. Shoes: how far (D to the stake), how the clay takes a shoe (dig: how much of its speed a shoe
   keeps as it lands; fric), how lively a shoe is off the stake (e), and the wind. Rings: how far, how big the ring, how lively. */
const KS = [{ n: 'Easy', D: 6.1, ft: 20, dig: .10, fric: 8, e: .25, wind: 0, gust: 0, rd: 1.0, rr: .044, re: .22, rmax: 2 },
  { n: 'Normal', D: 9.1, ft: 30, dig: .12, fric: 7, e: .35, wind: 0, gust: 0, rd: 1.3, rr: .040, re: .30, rmax: 3 },
  { n: 'Hard', D: 10.7, ft: 35, dig: .14, fric: 6.5, e: .45, wind: .8, gust: 0, rd: 1.6, rr: .038, re: .38, rmax: 4 },
  { n: 'Pro', D: 12.2, ft: 40, dig: .16, fric: 6, e: .58, wind: 1.1, gust: 1, rd: 1.9, rr: .036, re: .46, rmax: 5 }];
let K = KS[1], STK = [[0, 0]];   /* STK: where the stakes stand; one, or nine for Three in a row */
const MODES = [['shoes', 'Horseshoes', 'Ringers are 3, the nearest shoe is 1. First to 21'], ['rings', 'Ring toss', 'Ten rings, a booth full of bottles. The blue ones are worth 50'], ['goose', 'Goose chase', 'Geese have wandered in. Get a hoop over a neck, small ones are worth more', 'here'], ['lamps', 'Lantern run', 'The shoe floats and you steer it: through the lanterns, then onto the stake', 'here'], ['three', 'Three in a row', 'Nine stakes. The nearest shoe owns one, and a ringer can’t be taken back']];
const HOW = { goal: 'Pitch shoes at the stake. A shoe around it is a ringer, 3 points; the nearest one within a shoe’s width is 1. First to 21.',
  keys: [['← → ↑ ↓', 'Pick the spot, the bottle or the stake'], ['Hold Space', 'Swing. Let go while the bar is in the gold'], ['A D', 'Step left or right']],
  mouse: [['Point', 'Pick the spot, the bottle or the stake'], ['Hold and let go', 'Swing, then let go when the bar is in the gold']],
  touch: [['Flick up', 'Throw. A harder flick goes farther', 'flick'], ['Slide sideways', 'Step left or right', 'drag'], ['Curve your flick', 'Turn the shoe flat, so it opens on the stake', 'curve']],
  tips: ['A shoe that lands a little short can still slide onto the stake.', 'Two ringers on the same stake, one each, cancel out.', 'In Lantern run, Space or a tap lets the shoe go. Then steer with the arrows, the mouse or your finger.', 'Geese stand still when they look around. That’s the time to throw.'] };
const LV = { easy: [.30, .030, .35], normal: [.14, .014, .2], hard: [.07, .006, .1], auto: [.10, .009, .15] }, gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.17) * 43758.5453; return s - Math.floor(s); };
const breeze = (seed, inn, n) => { const a = hash(seed, K.gust ? n * 7 + inn : inn); return K.wind * (a < .5 ? -1 : 1) * (.45 + 1.1 * Math.abs(a * 2 - 1)); };
function wind(seed, inn, n, t) { if (!K.wind) return 0; const b = hash(seed + 3, inn * 5 + n), base = breeze(seed, inn, n); return K.gust ? base * (1 + .55 * Math.sin(t * 2.3 + b * 6.28)) + .5 * Math.sin(t * 5.3 + b * 20) : base; }
const mph = w => Math.round(Math.abs(w) * 2.237);

/* ---------- the shoe: in its own frame the open end points along +x; the middle of its curve is the origin ---------- */
const PHI = 140 * Math.PI / 180, P0 = [-RA * Math.cos(PHI), RA * Math.sin(PHI)], P1 = [.095, .046];
function segD(q, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t); }
/** how far a point (shoe frame) is from the middle line of the iron */
function dLine(q) { const ang = Math.atan2(q[1], -q[0]), arc = Math.abs(ang) <= PHI ? Math.abs(Math.hypot(q[0], q[1]) - RA) : 9; return Math.min(arc, segD(q, P0, P1), segD(q, [P0[0], -P0[1]], [P1[0], -P1[1]])); }
/** is a point inside the U, between the arms and short of a line across the tips */
function inside(q) { if (Math.hypot(q[0], q[1]) < RA - BH) return true; if (q[0] < 0 || q[0] > P1[0]) return false; const k = clamp((q[0] - P0[0]) / (P1[0] - P0[0]), 0, 1); return Math.abs(q[1]) < mix(P0[1], P1[1], k) - BH; }
const local = (b, x, y) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.p[0], dy = y - b.p[1]; return [dx * c + dy * s, -dx * s + dy * c]; };
const nearSt = p => STK.length < 2 ? STK[0] : STK.reduce((a, s) => Math.hypot(p[0] - s[0], p[1] - s[1]) < Math.hypot(p[0] - a[0], p[1] - a[1]) ? s : a);
const stakeAt = (z, p) => { const s = nearSt(p); return [s[0], s[1] - LEAN * clamp(z, 0, SH) / SH]; };
const ringerOf = b => { const s = stakeAt(.02, b.p), q = local(b, s[0], s[1]); return inside(q) && dLine(q) > BH + SR * .6; };
const distOf = b => { const s = stakeAt(.02, b.p), q = local(b, s[0], s[1]); return inside(q) && dLine(q) > BH + SR * .6 ? 0 : Math.max(0, dLine(q) - BH - SR); };
const inPit = p => Math.abs(p[0]) < PX && Math.abs(p[1]) < PY;
/** one step of one shoe. ev(kind, strength) for sounds */
function stepShoe(b, ev) {
  if (b.ph === 'fly') {
    b.ft += H; b.v[0] += (wind(b.seed, b.inn, b.n, b.ft) - b.v[0]) * .3 * H; b.v[2] -= GR * H; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * H; b.yaw += b.w * H; b.tl += b.tw * H;
    if (b.p[1] > BY - .03 && b.v[1] > 0 && b.p[2] < .95) { b.p[1] = BY - .03; b.v[1] *= -.25; b.v[0] *= .5; ev('board', clamp(Math.abs(b.v[1]) * 2, .3, 1)); }
    if (b.p[2] < SH + ST && b.p[2] > -.01) {
      const s = stakeAt(b.p[2], b.p), q = local(b, s[0], s[1]), d = dLine(q);
      if (inside(q) && d > BH + SR * .6 && b.v[2] < 0 && !b.hit) { b.ph = 'ring'; b.v[0] *= .4; b.v[1] *= .4; ev('ringer', 1); return; }
      if (d < BH + SR && b.hits < 6) { const n = V.norm([b.p[0] - s[0], b.p[1] - s[1], 0]), vn = b.v[0] * n[0] + b.v[1] * n[1]; b.hits++; b.hit = true;
        if (vn < 0) { b.v[0] -= (1 + K.e) * vn * n[0]; b.v[1] -= (1 + K.e) * vn * n[1]; } b.v[0] += n[0] * .4 * K.e; b.v[1] += n[1] * .4 * K.e; { const t = [-n[1], n[0]], vt = b.v[0] * t[0] + b.v[1] * t[1], vr = b.v[0] * n[0] + b.v[1] * n[1], cap = .25 + 1.3 * K.e, k2 = Math.min(1, cap / (Math.hypot(vt * .3, vr) || 1)); b.v[0] = (t[0] * vt * .3 + n[0] * vr) * k2; b.v[1] = (t[1] * vt * .3 + n[1] * vr) * k2; } b.v[2] = Math.max(b.v[2] * -K.e * .6, b.v[2] * .5); b.w += (hash(b.seed + b.hits, b.n) - .5) * 14 * K.e; b.tw += (hash(b.n, b.seed + b.hits) - .5) * 9;
        for (let i = 0; i < 8 && dLine(local(b, s[0], s[1])) < BH + SR; i++) { b.p[0] += n[0] * .004; b.p[1] += n[1] * .004; } ev('clang', clamp(Math.abs(vn) / 4 + .3, .3, 1)); }
    }
    if (b.p[2] <= ST) { b.p[2] = ST; b.tl = 0; b.tw = 0; const dig = inPit(b.p) ? K.dig : .12; b.v = [b.v[0] * dig, b.v[1] * dig, 0]; b.w *= .3; b.ph = 'slide'; ev(inPit(b.p) ? 'clay' : 'grass', 1); }
    return;
  }
  if (b.ph === 'ring') {   /* around the stake: the shoe drops down it, its spin running out, kept clear of the pin */
    b.v[2] -= GR * H; b.p[2] = Math.max(ST, b.p[2] + b.v[2] * H); b.w *= Math.exp(-H * 4); b.yaw += b.w * H; const nx = b.p[0] + b.v[0] * H, ny = b.p[1] + b.v[1] * H, s = stakeAt(b.p[2], b.p), was = b.p.slice();
    b.p[0] = nx; b.p[1] = ny; if (dLine(local(b, s[0], s[1])) < BH + SR || !inside(local(b, s[0], s[1]))) { b.p[0] = was[0]; b.p[1] = was[1]; b.v[0] *= -.2; b.v[1] *= -.2; }
    b.v[0] *= Math.exp(-H * 6); b.v[1] *= Math.exp(-H * 6); if (b.p[2] <= ST) { b.p[2] = ST; b.ph = 'rest'; ev('settle', .8); } return;
  }
  if (b.ph === 'slide') {
    const sp = Math.hypot(b.v[0], b.v[1]); if (sp < .02) { b.ph = 'rest'; return; } const f = (inPit(b.p) ? K.fric : 9) * H, k = Math.max(0, sp - f) / sp; b.v[0] *= k; b.v[1] *= k; b.yaw += b.w * H; b.w *= Math.exp(-H * 5);
    const was = b.p.slice(); b.p[0] += b.v[0] * H; b.p[1] += b.v[1] * H; const s = stakeAt(.02, b.p), q = local(b, s[0], s[1]);
    if (inside(q) && dLine(q) > BH + SR * .6 && !b.hit) { if (!b.slipIn) { b.slipIn = true; ev('ringer', .7); } }
    else if (dLine(q) < BH + SR) { b.p[0] = was[0]; b.p[1] = was[1]; b.v = [0, 0, 0]; b.ph = 'rest'; ev('clang', .35); }
    if (b.p[1] > BY - .03) { b.p[1] = BY - .03; b.v[1] = 0; }
  }
}
const Z0 = .75, E0 = 33 * Math.PI / 180;
/** a shoe leaving the hand: x0 across, aim (radians to the right), L how far (meters, to where it comes down), turn (half turns) */
function toss(s, seed, inn, n, owner) {
  const L = clamp(s.L, 2, 17), c = Math.cos(E0), v = Math.sqrt(GR * L * L / (2 * c * c * Math.max(.2, Z0 + L * Math.tan(E0)))), vh = v * c, a = clamp(s.aim, -.25, .25), tf = Math.min(L, K.D) / vh, turn = clamp(s.turn, -3, 3);
  return { ph: 'fly', p: [clamp(s.x0, -.5, .5), -K.D, Z0], v: [vh * Math.sin(a), vh * Math.cos(a), v * Math.sin(E0)], yaw: -Math.PI / 2 + a + (hash(seed, n) - .5) * (s.flip ? 1.1 + .5 * K.e : .5), w: (s.flip ? 1 : turn) * Math.PI / tf, flip: !!s.flip, tf, tl: 0, tw: 1.5 + hash(seed + 1, n) * 2, ft: 0, seed, inn, n, owner, hits: 0, hit: false };
}
function predict(s, seed, inn, n) { const b = toss(s, seed, inn, n, 0); for (let i = 0; i < 2400 && b.ph !== 'rest'; i++) stepShoe(b, () => {}); return b; }
/** the toss that brings a shoe to rest at y = yt (on the stake's line), for the computer and the keys */
function solve(x0, xt, yt, turn, seed, inn, n) {
  const c = Math.cos(E0), tn = Math.tan(E0), zc = .12, Lof = d => { const v2 = GR * d * d / (2 * c * c * Math.max(.05, Z0 + d * tn - zc)), a = GR / (2 * c * c * v2); return (tn + Math.sqrt(tn * tn + 4 * a * Z0)) / (2 * a); };
  let aim = Math.atan2(xt - x0, yt + K.D), L = Lof(Math.hypot(xt - x0, yt + K.D));
  for (let k = 0; k < 4; k++) { const b = toss({ x0, aim, L, turn }, seed, inn, n, 0); for (let i = 0; i < 2400 && b.p[1] < yt && b.p[2] > 0; i++) { b.ft += H; b.v[0] += (wind(seed, inn, n, b.ft) - b.v[0]) * .3 * H; b.v[2] -= GR * H; for (let q = 0; q < 3; q++) b.p[q] += b.v[q] * H; } aim += clamp((xt - b.p[0]) / (K.D + 1), -.05, .05); }
  return { x0, aim, L, turn };
}

/* ---------- the ring toss: bottles in rows on stepped shelves (as horseshoes.py), the rings flat hoops of plastic ---------- */
const BOT = []; for (let r = 0; r < 6; r++) { const n = r % 2 ? 8 : 9; for (let c = 0; c < n; c++) { const sp = r === 5 && c === 4 || r === 3 && (c === 1 || c === 6); BOT.push({ r, c, x: (c - (n - 1) / 2) * .1, y: .12 + r * .095, z: .80 + r * .045, pts: sp ? 50 : r < 2 ? 5 : r < 4 ? 10 : 25, sp, wob: 0 }); } }
const NECK = .0145, BODY = .034, TOP = .27, SHOULD = .20, TR = .0055, RY0 = .12 - .0475, RY1 = .12 + 5 * .095 + .0475, CTOP = .95;
const restZ = rin => rin >= BODY ? .006 : rin <= .022 ? .215 : mix(.208, .165, (rin - .022) / (BODY - .022));
const shelfAt = y => { if (y < RY0 || y > RY1) return -1; const r = clamp(Math.round((y - .12) / .095), 0, 5); return .80 + r * .045; };
const RZ0 = 1.35, RE = 30 * Math.PI / 180;
function tossRing(s, seed, inn, n, owner) {
  const L = clamp(s.L, .6, 4), zt = 1.12, c = Math.cos(RE), v = Math.sqrt(GR * L * L / (2 * c * c * Math.max(.05, RZ0 + L * Math.tan(RE) - zt))), vh = v * c, a = clamp(s.aim, -.4, .4), flat = Math.abs(s.turn) > .5;
  return { ph: 'fly', p: [clamp(s.x0, -.5, .5), -K.rd - .42, RZ0], v: [vh * Math.sin(a), vh * Math.cos(a), v * Math.sin(RE)], tilt: (flat ? .08 : .3) + hash(seed, n) * (flat ? .1 : .3), tdir: hash(seed + 2, n) * 6.28, spin: flat ? 14 : 4, rot: 0, ft: 0, seed, inn, n, owner, bo: 0, b: -1, t: 0, pz: RZ0 };
}
function stepRing(g, ev) {
  if (g.ph === 'on') { g.t += H; const B = BOT[g.b], z1 = B.z + restZ(K.rr - TR); g.p[2] = Math.max(z1, g.p[2] - H * (.4 + g.t * 3)); g.p[0] = mix(g.p[0], B.x, .05); g.p[1] = mix(g.p[1], B.y, .05); g.tilt *= Math.exp(-H * 3); g.rot += g.spin * H; g.spin *= Math.exp(-H * 2); if (g.t > .9) { g.ph = 'rest'; g.p[0] = B.x; g.p[1] = B.y; } return; }
  if (g.ph !== 'fly') return;
  g.ft += H; g.pz = g.p[2]; g.v[0] += (wind(g.seed, g.inn, g.n, g.ft) * .5 - g.v[0]) * .2 * H; g.v[2] -= GR * H; for (let k = 0; k < 3; k++) g.p[k] += g.v[k] * H; g.rot += g.spin * H;
  const rr = K.rr, eff = rr * Math.cos(g.tilt) - NECK - TR * .3;
  if (g.v[2] < 0) for (let i = 0; i < BOT.length; i++) {
    const B = BOT[i], dx = g.p[0] - B.x, dy = g.p[1] - B.y; if (Math.abs(dx) > .09 || Math.abs(dy) > .09) continue; const d = Math.hypot(dx, dy), top = B.z + TOP, sh = B.z + SHOULD;
    if (g.pz > top && g.p[2] <= top) {
      if (d < eff) { g.ph = 'on'; g.b = i; g.t = 0; B.wob = 1; ev('ringed', B.pts); return; }
      if (d < rr + NECK + TR) { bounce(g, dx, dy, d, B); ev('clink', .6); return; }
    }
    if (g.pz > sh && g.p[2] <= sh && d < rr + BODY && d >= eff) {
      if (g.bo >= K.rmax || g.v[2] > -.9) { g.ph = 'rest'; g.p[2] = sh + .012; g.tilt = .35 + hash(g.seed, g.n + g.bo) * .3; g.tdir = Math.atan2(dy, dx); B.wob = .6; ev('rattle', .5); return; }
      bounce(g, dx, dy, d, B); ev('clink', .45); return;
    }
  }
  if (g.p[1] > .93) { g.p[1] = .93; g.v[1] *= -.3; ev('thud', .4); }
  if (Math.abs(g.p[0]) > 1.15) { g.p[0] = Math.sign(g.p[0]) * 1.15; g.v[0] *= -.3; }
  const fl = g.p[1] < -.12 && g.p[1] > -.42 ? CTOP : shelfAt(g.p[1]);
  if (g.p[2] < (fl < 0 ? .1 : fl + .006)) { g.ph = fl < 0 ? 'out' : 'rest'; g.p[2] = fl < 0 ? .03 : fl + .006; g.tilt = 0; ev(fl < 0 ? 'drop' : 'thud', .5); }
  if (g.ft > 5) g.ph = 'rest';
}
function bounce(g, dx, dy, d, B) {
  const n = d > 1e-4 ? [dx / d, dy / d] : [Math.cos(g.n), Math.sin(g.n)], kick = (.35 + .5 * hash(g.seed + g.bo, g.n)) * (K.re / .3);
  g.v[0] = g.v[0] * .35 + n[0] * kick; g.v[1] = g.v[1] * .35 + n[1] * kick; g.v[2] = Math.abs(g.v[2]) * K.re; g.tilt = clamp(g.tilt + (hash(g.n, g.seed + g.bo) - .3) * .5, 0, 1.2); g.spin += (hash(g.bo, g.n) - .5) * 10; g.bo++; B.wob = Math.max(B.wob, .8);
}
/* the bottle's outline, as horseshoes.py turns it: for the picture of what stands in front of a ring */
const PROF = [[0, 0], [.034, 0], [.034, .165], [.031, .19], [.022, .208], [.014, .222], [.012, .232], [.012, .258], [.0145, .262], [.0145, .27], [0, .27]];
const R0 = 1.35, RE0 = RE;

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => S && S.win >= 0 ? `${U.who[S.win].you ? 'You' : U.who[S.win].name} got three in a row` : t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'horseshoes', short: q => { WIN = q ? 7 : 21; }, name: 'Horseshoes', modes: MODES, how: HOW, practice: 'Practice, no limit', challenge: 'Easy pitches from 20 feet into soft clay, and the ring toss has big rings close up; Hard is 35 feet, a livelier stake and a breeze; Pro is the full 40 feet, gusts, and rings that bounce off everything.', onChallenge: () => bar(),
    looksTitle: 'Shoe paint', looks: [['Steel and brass', '#9AA1A8', '#C08E3A'], ['Forge black and gold', '#2B2A2C', '#D9A93A'], ['Barn red and navy', '#8E2A22', '#22355E'], ['Ribbon blue and gold', '#2C5FA8', '#D9A93A'], ['Green and white', '#2F6B3A', '#E8E2D2'], ['Copper and steel', '#A5603A', '#8C949C'], ['Orange and black', '#D06A1E', '#26221F'], ['Pink and teal', '#C9577E', '#2C8C87'], ['Chrome and red', '#C8CCD1', '#A82E2A']],
    motion: 'Lean the phone to step left or right, then swing it up underhand to pitch: harder goes farther. Twist as you swing to turn the shoe.', swing: s => swing(s),
    cpu: 'Against the computer:', solo: 'By yourself: ten shoes, or ten rings, for your best', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F6EBD8', pt2: '#CDB894', pbg: '18,14,12', pac: '#E8A23A', pon: '#1E1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (S.win >= 0) return `<p>${U.who[S.win].you ? 'You' : U.who[S.win].name} got three in a row.</p>`; if (odd() && U.who.length < 2) return `<p>${S.score[0]} points${S.score[0] >= S.best && S.score[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; if (U.who.length < 2) return S.done ? `<p>${S.tot} point${S.tot === 1 ? '' : 's'} from ten ${shoes() ? 'shoes' : 'rings'}${S.tot >= S.best ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : ''; const t = S.score; return `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  try { if (!localStorage.getItem('loudbox-horseshoes-mode') && keep.get('horseshoes-game') === 'rings') U.mod = 'rings'; } catch (e) { /* a private window. (The ring toss was once a switch of its own) */ }
  const md = () => U.on() ? U.run : U.mod === 'rings' ? 'rings' : 'shoes', odd = () => md() !== 'shoes' && md() !== 'rings', PER = () => ({ goose: 10, lamps: U.who.length > 1 ? 5 : 8, three: U.who.length > 1 ? 9 : 12 }[md()]);
  const st = document.createElement('style'); st.textContent = '.horseshoes .pl small{font-variant-numeric:tabular-nums}.horseshoes .say{--sy:27%}.horseshoes .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, B = o.base || 'games/', RP = room(G, PCAM), RB = room(G, BCAM), T = n => G.texture(B + 'horseshoes-' + n + '.jpg');
  const base = T('base'), glow = T('glow'), near = T('near'), bbase = T('booth-base'), bglow = T('booth-glow');
  let RM = RP, CAM = PCAM;
  /* a pitching shoe: a flat bar of iron bent round in a U, square calks under the toe and both heels. Swept along its middle line */
  function shoeMesh(c) {
    const a = [], n = [], cc = [], ix = [], L = [], hw = .0105, hh = .0058;
    for (let i = 0; i <= 8; i++) { const k = i / 8; L.push([mix(P1[0], P0[0], k), mix(-P1[1], -P0[1], k)]); }
    for (let i = 1; i <= 28; i++) { const t = -PHI + 2 * PHI * i / 28; L.push([-RA * Math.cos(t), RA * Math.sin(t)]); }
    for (let i = 1; i <= 8; i++) { const k = i / 8; L.push([mix(P0[0], P1[0], k), mix(P0[1], P1[1], k)]); }
    for (let r = 0; r < 3; r++) for (let i = 1, p = L[0]; i < L.length - 1; i++) { const q = L[i]; L[i] = [(p[0] + 2 * q[0] + L[i + 1][0]) / 4, (p[1] + 2 * q[1] + L[i + 1][1]) / 4]; p = q; }
    const tan = i => { const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    const face = (f, nor, dim = 1) => { for (let i = 0; i < L.length; i++) { const t = tan(i), m = [-t[1], t[0]], [u, v] = f(L[i], m), N = nor(m); const b = a.length / 3; a.push(...u, ...v); n.push(...N, ...N); const w = (.86 + .14 * hash(i, 3)) * dim; cc.push(c[0] * w, c[1] * w, c[2] * w, c[3], c[0] * w, c[1] * w, c[2] * w, c[3]); if (i) ix.push(b - 2, b, b - 1, b - 1, b, b + 1); } };
    // the top: both edges beveled, and the groove the nails sit in
    const B = hw * .42, bz = hh - .0034, at = (p, m, o, z) => [p[0] + m[0] * o, p[1] + m[1] * o, z], band = (o0, z0, o1, z1, s, dim) => face((p, m) => [at(p, m, o0, z0), at(p, m, o1, z1)], m => { const l = Math.hypot(s, 1); return [m[0] * s / l, m[1] * s / l, 1 / l]; }, dim);
    band(hw, bz, hw - B, hh, 1.15); band(hw - B, hh, hw * .22, hh, 0); band(hw * .22, hh, 0, hh - .0022, -1.6, .42); band(0, hh - .0022, -hw * .22, hh, 1.6, .42); band(-hw * .22, hh, -hw + B, hh, 0); band(-hw + B, hh, -hw, bz, -1.15);
    face((p, m) => [[p[0] - m[0] * hw, p[1] - m[1] * hw, -hh], [p[0] + m[0] * hw, p[1] + m[1] * hw, -hh]], () => [0, 0, -1]);
    face((p, m) => [[p[0] + m[0] * hw, p[1] + m[1] * hw, -hh], [p[0] + m[0] * hw, p[1] + m[1] * hw, bz]], m => [m[0], m[1], 0]);
    face((p, m) => [[p[0] - m[0] * hw, p[1] - m[1] * hw, bz], [p[0] - m[0] * hw, p[1] - m[1] * hw, -hh]], m => [-m[0], -m[1], 0]);
    const d = c.map((v, i) => i < 3 ? v * .7 : v), hole = c.map((v, i) => i < 3 ? v * .12 : .9), nails = [9, 12, 15, 18, 26, 29, 32, 35].map(i => crate(.0021, .0021, .0004, hole, [L[i][0], L[i][1], hh - .0006])), calk = (x, y) => crate(.007, .009, .004, d, [x, y, -hh - .003]);
    return join({ a, n, c: cc, i: ix }, ...nails, calk(-RA, 0), calk(P1[0] - .006, P1[1]), calk(P1[0] - .006, -P1[1]), crate(.0016, hw, hh, c, [P1[0], P1[1], 0]), crate(.0016, hw, hh, c, [P1[0], -P1[1], 0]));
  }
  /* a toss ring: a hoop of plastic, round in section */
  function ringMesh(c, rr) { const P = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI * 2; P.push([rr + TR * Math.cos(t), TR * Math.sin(t), c]); } return lathe(P, 40); }
  const STEEL = [.22, .22, .23, .35], LOOKC = () => { const L = U.looks(); return L ? [L[0], L[1]] : [[.03, .03, .035], [.45, .27, .07]]; };
  let shoeM = null, shoeK = '', ringM = null, ringK = '';
  function meshes() { const L = LOOKC(), k = JSON.stringify(L) + K.rr; if (k === shoeK) return; shoeK = k; shoeM = L.map(c => G.mesh(shoeMesh([...c.slice(0, 3), .45]))); ringM = [[.92, .18, .12, .35], [.98, .80, .16, .35], [.18, .45, .95, .35], [.95, .95, .92, .35]].map(c => G.mesh(ringMesh(c, K.rr))); }
  const clodM = G.mesh(crate(.007, .006, .005, [1, 1, 1, .9])), confM = G.mesh(crate(.02, .0008, .013, [1, 1, 1, .6])), CONF = [[.85, .12, .08], [.95, .72, .15], [.92, .88, .80], [.15, .55, .25], [.20, .40, .85], [.85, .35, .65]];
  /* what stands in front: the stake in the pit; the bottles and the counter in the booth */
  const stakeM = G.mesh(lathe([[SR, -.02, STEEL], [SR, SH, STEEL], [0, SH + .002]], 12)), bottleM = G.mesh(lathe(PROF.map(p => [p[0], p[1], STEEL]), 16)), counterM = G.mesh(crate(1.15, .15, .02, STEEL));
  const RT = 5, TOTAL = 10, shoes = () => S.game !== 'rings';
  let clods = [], time = 0, flash = 0, drag = null, waits = null, conf = [], lastDrop = -9, lastSink = -9, cy = null, acc = 0, hand = { x: 0, go: 1, gx: 0, f: 0, in: 0, was: false, g: 'shoes' }, kAim = null, moment = 0, mp = null, HZ = null, steer = null, KH = new Set();
  const on = () => U && U.on(), ckNow = () => on() ? U.challenge : 'normal', bestKey = (g, k) => 'horseshoes-best-' + (g === 'shoes' ? '' : g + '-') + k;
  const fresh = () => ({ game: md(), turn: 0, made: 0, run: 0, top: 0, win: -1, own: [], geese: [], lamps: [], sparks: [], gt: 0, first: 0, score: [0, 0], th: [0, 0], inn: 0, tn: 0, items: [], cur: null, phase: 'aim', t: 0, seed: (R() * 1e6) | 0, n: 0, done: false, best: +keep.get(bestKey(md(), ckNow())) || 0, ck: ckNow(), think: null, x0: 0, tot: 0, log: [] });
  const rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; STK = S.game === 'three' ? NINE : [[0, 0]]; const h = Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck)); if (S.game === 'goose') K = { ...K, D: 3.3, hr: [.185, .16, .14, .125][h], wind: 0, gust: 0 }; if (S.game === 'lamps') K = { ...K, D: 5.4, lr: [.21, .18, .155, .135][h], wind: 0, gust: 0 }; meshes(); }; S = fresh(); rules();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !S.cur && !me().cpu && !me().far && !U.open();
  /** a horseshoes inning by the rules: ringers cancel; then only the player with the nearest shoe scores, 3 a ringer and 1 a shoe within six inches, for each of theirs nearer than the other's nearest */
  function count(items) {
    const r = [0, 1].map(p => items.filter(b => b.owner === p && inPit(b.p) && ringerOf(b)).length), cancel = Math.min(r[0], r[1]), pts = [0, 0];
    const left = [0, 1].map(p => { let c = cancel; return items.filter(b => b.owner === p && inPit(b.p)).map(b => ({ d: distOf(b), ring: ringerOf(b) })).filter(x => !(x.ring && c-- > 0)).filter(x => x.ring || x.d <= NEAR6).sort((a, b) => a.d - b.d); });
    const near = left.map(l => l.length ? l[0].d : 9); if (near[0] === near[1]) return pts; const w = near[0] < near[1] ? 0 : 1;
    for (const x of left[w]) if (x.d < near[1 - w]) pts[w] += x.ring ? 3 : 1; return pts;
  }
  const soloShoes = items => items.reduce((t, b) => t + (!inPit(b.p) ? 0 : ringerOf(b) ? 3 : distOf(b) <= NEAR6 ? 1 : 0), 0);
  const ringPts = (items, p) => items.reduce((t, g) => t + (g.owner === p && g.b >= 0 && (g.ph === 'on' || g.ph === 'rest') ? BOT[g.b].pts : 0), 0);
  const live = p => shoes() ? (U.who.length > 1 ? count(S.items)[p] : soloShoes(S.items)) : ringPts(S.items, p);
  const windNow = () => K.wind ? breeze(S.seed, S.inn, S.n) : 0;
  function bar() {
    if (!U.on()) return; if (odd()) return oddBar(); const two = U.who.length > 1, w = windNow(), sh = shoes(), wt = K.wind && sh ? ` · ${K.gust ? 'gusting' : 'breeze'} ${w < 0 ? '←' : '→'} ${mph(K.gust ? Math.abs(w) * 1.3 + .4 : w)} mph` : '', tag = S.ck !== 'normal' ? ` · ${K.n}${sh ? ` · ${K.ft} ft` : ''}` : '', what = sh ? 'shoe' : 'ring';
    if (U.free) U.bar([{ name: U.who[0].name, big: S.made, small: (sh ? `${S.made} ringer${S.made === 1 ? '' : 's'} in ${S.n} shoe${S.n === 1 ? '' : 's'}` : `${S.made} on a bottle of ${S.n}`) + (S.top > 1 ? `, best run ${S.top}` : '') + tag + wt }]);
    else if (!two) U.bar([{ name: U.who[0].name, big: S.done ? S.tot : S.tot + live(0), small: `${Math.max(0, TOTAL - S.n)} ${what}${TOTAL - S.n === 1 ? '' : 's'} left${S.best ? ` · best ${S.best}` : ''}${tag}${wt}` }]);
    else U.bar(U.who.map((x, i) => ({ name: x.name, big: S.score[i], small: sh ? `${SHOES - S.th[i]} left · ${live(i)} now` + (i === 0 ? tag : '') + (i === S.turn ? wt : '') : `${i === S.turn ? `${RT - S.th[i]} rings left · ${live(i)} now` : `turn ${Math.min(2, Math.floor((S.tn + (i < S.turn ? 1 : 0)) / 2) + 1)} of 2`}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : sh ? (U.touch ? 'Slide to step, then flick up underhand: harder goes farther. Curve your flick to turn the shoe so it opens on the stake.' : U.hm ? 'Point at the stake. Hold the button or Space, and let go in the gold.' : 'Drag sideways to step, then flick up: faster goes farther, a curved flick turns the shoe.') : (U.touch ? 'Flick a ring at the bottles: harder goes farther back. Curve your flick to spin it flat.' : U.hm ? 'Point at a bottle. Hold the button or Space, and let go in the gold.' : 'Flick up at the bottles: faster goes farther back, a curve spins the ring flat.'));
  }
  const r3 = v => Math.round(v * 1e3) / 1e3;
  const pack = b => shoes() ? [b.owner, r3(b.p[0]), r3(b.p[1]), r3(b.p[2]), Math.round(b.yaw * 100) / 100] : [b.owner, r3(b.p[0]), r3(b.p[1]), r3(b.p[2]), b.b, Math.round(b.tilt * 100) / 100, Math.round(b.tdir * 100) / 100, b.ph === 'out' ? 1 : 0];
  const unpack = x => shoes() ? { owner: x[0] ? 1 : 0, ph: 'rest', p: [+x[1] || 0, +x[2] || 0, +x[3] || ST], v: [0, 0, 0], yaw: +x[4] || 0, w: 0, tl: 0, tw: 0 } : { owner: x[0] ? 1 : 0, ph: x[7] ? 'out' : 'rest', p: [+x[1] || 0, +x[2] || 0, +x[3] || 0], v: [0, 0, 0], b: x[4] >= 0 && x[4] < BOT.length ? x[4] | 0 : -1, tilt: +x[5] || 0, tdir: +x[6] || 0, rot: 0, spin: 0 };
  const state = () => ({ who: U.who.map(w => w.name), game: S.game, turn: S.turn, first: S.first, score: S.score.slice(), th: S.th.slice(), inn: S.inn, tn: S.tn, n: S.n, seed: S.seed, items: S.items.map(pack), over: S.phase === 'over', pause: S.phase === 'inn', win: S.win });
  function load(m) { S.game = m.game === 'rings' || m.game === 'three' ? m.game : 'shoes'; S.win = m.win >= 0 ? m.win | 0 : -1; S.turn = m.turn ? 1 : 0; S.first = m.first ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 999)); S.th = m.th.map(v => clamp(v | 0, 0, S.game === 'three' ? 9 : RT)); S.inn = m.inn | 0; S.tn = m.tn | 0; S.n = m.n | 0; S.seed = m.seed | 0; S.items = (m.items || []).slice(0, 18).map(unpack); S.cur = null; S.phase = m.over ? 'over' : m.pause ? 'inn' : 'aim'; S.t = 0; S.ck = U.challenge; rules(); if (S.game === 'three') claim(true); bar(); if (m.over) U.say(won(S.score), 2600, true); }
  function start() { S = fresh(); rules(); drag = null; waits = null; conf = []; clods = []; hand.x = 0; HZ = null; kAim = null; steer = null; oddStart(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); else if (odd()) U.say(U.modeName(), 1200); }
  function stop() { S = fresh(); rules(); drag = null; waits = null; conf = []; }
  /** a throw: { x0, aim, L, turn } */
  function throwIt(s, from) {
    if (S.phase !== 'aim' || S.cur) return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const owner = U.on() ? S.turn : S.n % 2, b = S.game === 'goose' ? hoop(s, owner) : S.game === 'lamps' ? launch(s, owner) : shoes() ? toss(s, S.seed, S.inn, S.n, owner) : tossRing(s, S.seed, S.inn, S.n, owner);
    S.cur = b; S.items.push(b); S.phase = 'fly'; S.t = 0; drag = null; hand.go = 0; hand.gx = hand.x; hand.f = owner; hand.g = S.game; hand.pw = 0; U.hint(''); snd.wake(); snd.noise(.08, 900, .18, { type: 'bandpass', to: 400, atk: .02 });
  }
  const clink = (v, at = 0) => { const f = 2600 + R() * 1400; snd.tone(.10 * v, f, .22, { type: 'triangle', at }); snd.tone(.05 * v, f * 1.51, .16, { type: 'sine', at }); };
  function ev(k, g) {
    if (k === 'clang' || k === 'ringer') { const v = .25 + .6 * g; snd.tone(.16 * v, 1320, .7, { type: 'triangle', to: 1300 }); snd.tone(.08 * v, 2110, .45, { type: 'sine', to: 2080 }); snd.tone(.05 * v, 3480, .25, { type: 'sine' }); snd.noise(.14 * v, 3000, .05, { type: 'highpass' }); }
    if (k === 'ringer') { snd.tone(.10, 660, .9, { type: 'triangle', to: 640, at: .08 }); snd.tone(.06, 990, .7, { type: 'sine', at: .12 }); lastSink = time; if (time - lastDrop < 1.6) party(); else if (U.on()) setTimeout(() => U.say('Ringer!', 900, true), 120); }
    else if (k === 'clay') snd.noise(.24 * g + .04, 220, .16, { type: 'lowpass', to: 70 });
    else if (k === 'grass') snd.noise(.10 * g + .03, 480, .1, { type: 'lowpass', to: 160 });
    else if (k === 'board') { snd.noise(.3 * g, 300, .12, { type: 'lowpass', to: 100 }); snd.tone(.1 * g, 140, .12, { to: 80 }); }
    else if (k === 'settle') snd.tone(.05, 1300, .3, { type: 'triangle', to: 1280 });
    else if (k === 'clink') clink(g);
    else if (k === 'rattle') { for (let i = 0; i < 4; i++) clink(g * (1 - i * .2), .05 + i * .07 + R() * .03); }
    else if (k === 'thud') snd.noise(.08 * g + .02, 400, .08, { type: 'lowpass', to: 150 });
    else if (k === 'drop') snd.noise(.10, 500, .12, { type: 'lowpass', to: 200 });
    else if (k === 'ringed') { clink(1); clink(.8, .09); snd.tone(.07, 520, .25, { type: 'triangle', at: .25 }); lastSink = time; if (time - lastDrop < 1.6) party(); else if (U.on()) setTimeout(() => U.say(g >= 50 ? `Blue bottle! +${g}` : `+${g}`, 900, g >= 25), 200); }
  }
  /** a ringer, or a bottle rung, right on a drop in the music: the fair goes up. Confetti, and the shoe or ring is drawn out in gold a moment */
  function party() { if (flash > 1.2) return; flash = 1.6; moment = 1; if (U.on()) U.say(shoes() ? 'Ringer on the drop!' : 'On the drop!', 1300, true); for (let j = 0; j < 4; j++) snd.tone(.10, 392 * Math.pow(2, [0, 4, 7, 12][j] / 12), .5, { at: .05 + j * .06, type: 'triangle' }); snd.noise(.14, 2400, .6, { type: 'highpass', atk: .08 });
    const c = S.items[S.items.length - 1], P = c ? c.p : [0, 0, .5], sh = shoes();
    if (sh) for (let i = 0; i < 46; i++) { const a = R() * 6.2832, v = .4 + R() * 1.3, k = .8 + R() * .4; clods.push({ p: [Math.cos(a) * .05, Math.sin(a) * .05 - .01, .01], v: [Math.cos(a) * v, Math.sin(a) * v, 1 + R() * 2.2], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 20, (R() - .5) * 20, 0], c: [.50 * k, .38 * k, .24 * k], s: .6 + R() * .9, t: 0, rest: 0 }); }
    for (let i = 0; i < 80; i++) { const a = R() * 6.2832, v = (.5 + R() * 1.6) * (sh ? 1 : .4); conf.push({ p: [P[0] + (R() - .5) * (sh ? .8 : .3), P[1] + (R() - .5) * .3, (sh ? 1.3 : P[2] + .5) + R() * .4], v: [Math.cos(a) * v, Math.sin(a) * v * .4, .4 + R() * (sh ? 1.2 : .6)], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 16, (R() - .5) * 16, (R() - .5) * 16], c: CONF[i % CONF.length], t: 0, f: R() * 6, s: sh ? 1 : .4 }); } }
  const moving = () => S.items.some(b => b.ph === 'fly' || b.ph === 'ring' || b.ph === 'on' || b.ph === 'slide');
  const tellBest = () => { if (S.tot > S.best) { S.best = S.tot; keep.set(bestKey(S.game, S.ck), S.best); } };
  function settled() {
    S.cur = null; S.phase = 'show'; S.t = 0; const auto = !U.on(), i = auto ? 0 : S.turn; S.n++; if (auto) return; S.th[i]++; const b = S.items[S.items.length - 1]; if (odd()) { oddSettled(b); bar(); return; } if (U.free) { if (shoes() ? inPit(b.p) && ringerOf(b) : b.b >= 0) { S.made++; S.top = Math.max(S.top, ++S.run); } else S.run = 0; } bar(); if (U.touch && navigator.vibrate && !me().cpu && !me().far && b && (shoes() ? ringerOf(b) : b.b >= 0)) navigator.vibrate([20, 40, 30]);
  }
  function tell() { if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); }
  function next() {
    const two = U.who.length > 1, sh = shoes(); if (!U.on()) { if (S.n >= (sh ? 4 : RT)) { S.items = []; S.n = 0; S.inn++; } S.phase = 'aim'; S.think = null; return; }
    if (S.phase === 'over') return;
    if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1000); return; } if (odd()) return oddNext();
    const end = sh ? (two ? S.th[0] >= SHOES && S.th[1] >= SHOES : S.th[0] >= SHOES) : S.th[S.turn] >= RT;
    if (end) { S.phase = 'inn'; S.t = 0;
      if (sh && two) { const c = count(S.items), w = c[0] ? 0 : c[1] ? 1 : -1; if (w >= 0) { S.score[w] += c[w]; S.first = w; } U.say(w >= 0 ? `${U.who[w].you ? 'You' : U.who[w].name} +${c[w]}` : 'No score', 1700, true); S.log.push(c); }
      else if (two) { const p = ringPts(S.items, S.turn); S.score[S.turn] += p; U.say(`${U.who[S.turn].you ? 'You' : U.who[S.turn].name}: ${p}`, 1500, true); }
      else U.say(`${live(0)} this ${sh ? 'inning' : 'round'}`, 1300);
      bar(); tell(); return; }
    if (two && sh) S.turn = S.th[S.first] < SHOES ? S.first : 1 - S.first; S.phase = 'aim'; S.think = null; S.x0 = 0; if (!me().cpu) hand.x = 0; bar(); tell();
    if (two && !U.net && sh && S.th[S.turn] === 0) U.say(me().cpu ? me().name : me().you ? 'Your turn' : me().name, 800);
  }
  function finish() { S.phase = 'over'; bar(); tell(); const two = U.who.length > 1; if (two) U.say(won(S.score), 2600, true); else { S.done = true; tellBest(); bar(); U.say(`${S.tot} from ten ${shoes() ? 'shoes' : 'rings'}`, 2400, true); } setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1600); }
  function round() {   // after the count: clear the pit or the booth, or the game is over
    const two = U.who.length > 1, t = S.score, sh = shoes(); if (!two) S.tot += live(0);
    S.items = []; S.th = [0, 0]; S.inn++; for (const B of BOT) B.wob = 0;
    if (sh && two && (t[0] >= WIN || t[1] >= WIN)) return finish();
    if (!sh && two && ++S.tn >= 4) return finish();
    if (!two && S.n >= TOTAL && !U.free) return finish();
    S.turn = sh ? S.first : two ? 1 - S.turn : 0; S.phase = 'aim'; S.think = null; S.x0 = 0; bar(); tell();
    if (two) U.say(sh ? `Inning ${S.inn + 1}` : me().you ? 'Your rings' : me().name, 900);
  }
  /** rings: how hard to toss so the ring comes down through the height of a bottle top (z) at a distance d */
  function solveRing(x0, B) {
    const y0 = -K.rd - .42, d = Math.hypot(B.x - x0, B.y - y0), zt = B.z + TOP + .01, c = Math.cos(RE), tn = Math.tan(RE), vOf = L => Math.sqrt(GR * L * L / (2 * c * c * Math.max(.05, RZ0 + L * tn - 1.12)));
    let lo = .6, hi = 4; for (let i = 0; i < 30; i++) { const L = (lo + hi) / 2, v = vOf(L), z = RZ0 + d * tn - GR * d * d / (2 * v * v * c * c); if (z < zt) lo = L; else hi = L; }
    return { x0, aim: Math.atan2(B.x - x0, B.y - y0), L: (lo + hi) / 2, turn: 1 };
  }
  function cpu(m, dt) {   // the computer picks its spot, works out the throw, then throws a little off it
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level] || LV.normal;
    if (odd()) return oddCpu(m, dt); if (S.think == null) { S.think = auto ? 1.3 + R() * 1.2 : .9 + R() * .7; S.x0 = clamp(gauss() * .06, -.2, .2);
      if (shoes()) S.plan = solve(S.x0, (R() - .5) * .02, -.02, (R() < .5 ? -1 : 1) * (1 + gauss() * .1), S.seed, S.inn, S.n);
      else { const lv = auto ? 1 : ['easy', 'normal', 'hard'].indexOf(U.level), pool = BOT.filter(B => lv >= 2 ? B.r >= 3 : lv === 1 ? B.r >= 1 && B.r <= 4 : B.r <= 2); S.plan = solveRing(S.x0, pool[(R() * pool.length) | 0]); } }
    S.think -= dt; hand.x = mix(hand.x, S.x0, 1 - Math.exp(-dt * 4)); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null; const p = S.plan, wk = K.wind ? 1 + .4 * K.gust : 1, sh = shoes();
    throwIt({ x0: p.x0, aim: p.aim + gauss() * e[1] * wk * (sh ? 1 : 2.2), L: p.L * (1 + gauss() * e[0] / (sh ? 10 : 9)), turn: sh ? p.turn + gauss() * e[2] : (auto || U.level !== 'easy' ? 1 : 0) });
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); moment = Math.max(0, moment - dt * .5); if (m.onDrop) { lastDrop = time; if (time - lastSink < .8) party(); }
    hand.go = Math.min(1, hand.go + dt * 5); const aim = S.phase === 'aim' && !S.cur; if (aim && !hand.was) hand.in = 1; hand.was = aim; hand.in = Math.max(0, hand.in - dt * 3.5);
    for (const B of BOT) B.wob = Math.max(0, B.wob - dt * 1.5);
    for (const f of conf) { f.t += dt; f.v[2] -= 3.0 * dt; const dr = Math.exp(-dt * 2.2); for (let k = 0; k < 3; k++) { f.v[k] *= dr; f.p[k] += f.v[k] * dt; } f.p[0] += Math.sin(f.t * 6 + f.f) * .12 * dt * f.s; const w = Math.hypot(...f.w), a = w * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / w, f.w[1] / w, f.w[2] / w, a), f.q); } conf = conf.filter(f => f.t < 5 && f.p[2] > .01);
    for (const f of clods) { f.t += dt; if (f.p[2] > .004 || f.v[2] > 0) { f.v[2] -= GR * dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; const w = Math.hypot(...f.w), a = w * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / w, f.w[1] / w, f.w[2] / w, a), f.q); } else { f.p[2] = .004; f.rest += dt; } } clods = clods.filter(f => f.rest < 1.2 && f.t < 4);
    if (!U.on() && S.game !== md()) stop(); if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (KH.size && mine()) hand.x = clamp(hand.x + ((KH.has('d') ? 1 : 0) - (KH.has('a') ? 1 : 0)) * dt * .5, -.38, .38); if (mp && mine() && S.game !== 'lamps') aimAt(mp[0], mp[1]); if (odd()) oddTick(dt, m);
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'fly' && (S.game === 'goose' || S.game === 'lamps')) oddFly(dt);
    else if (S.phase === 'fly') { const sh = shoes(); acc = Math.min(acc + dt, .1); while (acc >= H) { acc -= H; for (const b of S.items) sh ? stepShoe(b, ev) : stepRing(b, ev); }
      if (S.t > .5 && !moving() || S.t > 9) { for (const b of S.items) if (b.ph !== 'rest' && b.ph !== 'out') { if (sh) { b.ph = 'rest'; b.p[2] = ST; } else if (b.ph === 'on') { const B = BOT[b.b]; b.ph = 'rest'; b.p = [B.x, B.y, B.z + restZ(K.rr - TR)]; } else { b.ph = 'rest'; } b.v = [0, 0, 0]; } settled(); } }
    else if (S.phase === 'show' && S.t > .7) next();
    else if (S.phase === 'inn' && S.t > 2.2) { if (U.guest) S.phase = 'wait'; else round(); }
  }
  // ---- the picture
  function look(m, dt) {
    const sh = shoes(), I = U.ins, on = U.on(), W = G.W, Hh = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b, up = Hh > W * 1.08;
    const pF = sh ? RM.pic(0, -PY - .1, 0) : RM.pic(0, RY0, .8), pT = sh ? RM.pic(0, BY, .9) : RM.pic(0, RY1, 1.3), pS = sh ? RM.pic(PX + .1, 0, 0) : RM.pic(.5, .12, .8), bw = pS[0] * 2;
    let s = sh ? (up ? w * .42 / bw : Math.min(w * .24 / bw, h * .36 / (pT[1] - pF[1]))) : (up ? w * .9 / bw : Math.min(w * .5 / bw, h * .62 / (pT[1] - pF[1]))); if (!on) s *= .8;
    if (S.game === 'three') s *= up ? 1.5 : 1.7; s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); let want = t + h * (S.game === 'goose' ? (up ? .50 : .50) : S.game === 'lamps' ? .72 : S.game === 'three' ? .72 : sh ? (up ? .70 : .74) : (up ? .66 : .95)) + s * pF[1];
    const c = S.cur; if (sh && c && c.ph === 'fly' && c.p[1] > CAM.eye[1] + .6) { const q = RM.pic(...c.p); want = Math.max(want, t + h * .16 + s * q[1]); }
    cy = cy == null ? want : mix(cy, want, 1 - Math.exp(-(dt || .016) * 5)); const cx = I.l + w / 2; RM.look(s * (1 + .002 * (m.kick || 0)), clamp(cx, W - s * CAM.tx, s * CAM.tx), clamp(cy, Hh - s * CAM.ty, s * CAM.ty), 0);
  }
  const TILT = qAxis(1, 0, 0, Math.atan2(LEAN, SH)), GOLD = [1, .78, .32];
  const ringCol = b => ringM[(b.owner || 0) + 2 * ((b.n || 0) % 2)];
  function shoeQ(b) { const qy = qAxis(0, 0, 1, b.yaw || 0); if (b.ph === 'fly') return b.flip ? qMul(qy, qAxis(0, 1, 0, clamp(b.ft / b.tf, 0, 1) * Math.PI * 4)) : qMul(qy, qAxis(1, 0, 0, Math.sin(b.tl || 0) * .35)); if (b.ph === 'ring') return qMul(qy, qAxis(0, 1, 0, clamp(b.p[2] / SH, 0, 1) * .45)); return qy; }
  function ringQ(b) { const a = (b.tdir || 0) + Math.PI / 2; return qMul(qAxis(Math.cos(a), Math.sin(a), 0, b.tilt || 0), qAxis(0, 0, 1, b.rot || 0)); }
  function draw(m, dt) {
    if (!U.layout()) return; const sh = shoes(); if (sh !== (RM === RP)) { RM = sh ? RP : RB; CAM = sh ? PCAM : BCAM; cy = null; } meshes(); look(m, dt);
    const k = m.kick || 0, g = .32 + .5 * k + .22 * (m.bass || 0) + flash * .9; G.begin();
    if (sh) { G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .03 * k, nearTex: near, near: 1, X: NEAR });
      G.lights = [[0, 2.4, 2.7, .5, [1.6 * (1 + .25 * k), 1.05 * (1 + .2 * k), .55]], [-2.4, -1, 2.7, .5, [1.0, .66, .32]], [0, -6.5, 3.2, 1, [1.1, 1.0, .9]], [-.88, -.35, .33, -1, [2.1, 1.4, .82]], [-.4, -.3, .8, -1, [.16, .20, .30]]]; G.sky = [.17, .19, .27]; G.gnd = [.07, .09, .03]; }
    else { G.plate(bbase, RM.A, RM.B, { glowTex: bglow, glow: .18 + .3 * k + .12 * (m.bass || 0) + flash * .3, lamp: .02 * k });
      G.lights = [[0, .1, 2.2, .5, [1.9 * (1 + .2 * k), 1.5 * (1 + .15 * k), 1.0]], [0, -1.4, 2.4, .5, [1.3, 1.0, .7]], [-1.5, -2, 2, .3, [.35, .4, .55]], [.9, -.3, 1.5, .4, [1.0, .66, .34]], [-.9, -.3, 1.5, .4, [1.0, .66, .34]]]; G.sky = [.05, .04, .04]; G.gnd = [.06, .03, .02]; }
    for (const b of S.items) {   // shadows on the clay, the lane, the shelves
      if (S.game === 'goose') { hoopUnder(b); continue; } if (sh) { if (b.p[1] < CAM.eye[1] + .5) continue; const a = b.ph === 'fly' ? clamp(.45 - b.p[2] * .12, .06, .45) : .5; G.flat(b.p[0], b.p[1], .003, .1, .1, [0, 0, 0], a); }
      else if (b.ph !== 'out') { const z = b.p[1] < -.12 && b.p[1] > -.42 ? CTOP : shelfAt(b.p[1]); if (z > 0 && b.p[2] > z - .01) G.flat(b.p[0], b.p[1], z + .002, K.rr * 1.1, K.rr * 1.1, [0, 0, 0], clamp(.4 - (b.p[2] - z) * .4, .08, .4)); }
    }
    if (odd()) oddUnder(); if (kAim && mine() && S.game !== 'lamps' && S.game !== 'goose') { const P = sh ? [kAim[0], kAim[1], .004] : [BOT[kAim[2]].x, BOT[kAim[2]].y, BOT[kAim[2]].z + TOP + .004], q = G.at(...P), r = (sh ? .08 : K.rr) * RM.s / q[3]; G.spot(q[0], q[1], r + 1.5, r * (sh ? .5 : .45) + 1.5, [0, 0, 0], .5, 'ring', 0); G.spot(q[0], q[1], r, r * (sh ? .5 : .45), [1, .8, .45], .8, 'ring'); }
    if (!sh) for (const B of BOT) if (B.wob > .05) { const q = G.at(B.x - .006, B.y - .03, B.z + TOP - .03), r = .012 * RM.s / q[3]; G.line(q[0], q[1] - r * 2.5, q[0], q[1] + r * 2.5, r * .25, r * .25, [1, .95, .85], B.wob * .8, 'line'); }
    if (moment > 0 && !sh && S.items.length) { const b = S.items[S.items.length - 1]; if (b.b >= 0) { const B = BOT[b.b], q = G.at(B.x - .004, B.y - .03, B.z + TOP + .01), e = 1 - moment, r = (.03 + .05 * Math.sin(e * Math.PI)) * RM.s / q[3]; for (const [dx, dy, l] of [[1, 0, 1], [0, 1, 1.3], [.7, .7, .45], [.7, -.7, .45]]) G.line(q[0] - dx * r * l, q[1] - dy * r * l, q[0] + dx * r * l, q[1] + dy * r * l, r * .06, r * .06, [1, .93, .78], moment, 'line'); } }
    G.flush(); G.solid();
    if (sh) G.draw(stakeM, pose([0, 0, 0], TILT), { al: 0, deep: true }); else { for (const B of BOT) G.draw(bottleM, pose([B.x, B.y, B.z], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(counterM, pose([0, -.27, .93], [0, 0, 0, 1]), { al: 0, deep: true }); }
    if (odd()) oddDraw(m, dt);
    const last = S.items[S.items.length - 1]; if (S.game !== 'goose') for (const b of S.items) { const hot = b === last && moment > 0, o2 = { shine: sh ? .7 : .5, tint: hot ? GOLD.map(v => mix(1, v, moment)) : undefined, emis: hot ? GOLD.map(v => v * moment * .35) : undefined };
      if (sh) { if (b.p[1] < CAM.eye[1] + .5) continue; G.draw(shoeM[b.owner || 0], pose([b.p[0], b.p[1], (b.ph === 'rest' && inPit(b.p) ? b.p[2] - .002 : b.p[2]) + (b.up || 0)], b.fl ? floatQ(b) : shoeQ(b)), o2); }
      else if (b.ph !== 'out' && b.p[1] > CAM.eye[1] + .3) G.draw(ringCol(b), pose(b.p, ringQ(b)), o2); }
    for (const f of clods) { const l = Math.hypot(...f.q); G.draw(clodM, pose(f.p, f.q.map(x => x / l), f.s), { tint: f.c, shine: .05, al: clamp((1.2 - f.rest) * 3, 0, 1) }); }
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l), f.s), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    const aiming = S.phase === 'aim' && !S.cur && (mine() || U.on() && me().cpu || !U.on());
    if (aiming || hand.go < 1) {   // the next shoe or ring, in your hand at the foot of the screen; a throw sends it up and away
      const hs = aiming ? sh : hand.g !== 'rings', px = clamp(Math.min(G.W, G.H) * .22, 64, 112), fl = aiming ? 0 : ease(hand.go), gs = (aiming ? S.game : hand.g) === 'goose', d = (gs ? K.hr * 2.4 : hs ? .2 : K.rr * 2.6) * RM.s / px * (1 + fl * 2.5), X = G.W / 2 + (aiming ? hand.x : hand.gx) * G.W * .9, Y = G.H - U.ins.b - px * .55 + hand.in * px * 1.6 + (hand.pw || 0) * px * .3 - fl * G.H * .35 + (drag ? 6 : 0), r = RM.ray(X, Y), P = [0, 1, 2].map(i => CAM.eye[i] + r[i] * d), f = aiming ? (U.on() ? S.turn : S.n % 2) : hand.f;
      const q = qMul(qAxis(1, 0, 0, .95 + fl * 1.2), qAxis(0, 0, 1, (hs ? Math.PI / 2 : 0) + Math.sin(time * 1.3) * .08 + fl * 3)); if (gs) G.draw(hoopM(f), pose(P, q, K.hr), { shine: .5, al: clamp(1 - fl * 1.2, 0, 1) }); else G.draw(hs ? shoeM[f] : ringM[f + 2 * (S.n % 2)], pose(P, q), { shine: .6, al: clamp(1 - fl * 1.2, 0, 1) });
    }
    G.flush();
  }
  // ---- your hand: slide to step, flick up to throw; a straight flick flips the shoe end over end, a curved one turns it flat
  const y0 = () => S.game === 'goose' ? GY : shoes() ? -K.D : -K.rd - .42;
  const power = k => (shoes() ? K.D : K.rd + .78) * clamp(.556 + .16 * k, .3, 2.1);
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (S.game === 'lamps' && U.on() && !U.open() && !e.button) { U.touch = e.pointerType !== 'mouse'; snd.wake(); steerTo(e); if (mine()) throwIt({ x0: hand.x }); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); return; } if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; kAim = mp = null; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: hand.x, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (S.game === 'lamps' && U.on() && (e.pointerType === 'mouse' || steer)) { steerTo(e); return; }
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() && !U.hm ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(22, Math.abs(x - drag.x) * .8)) hand.x = clamp(drag.x0 + (x - drag.x) / (G.W * .9), -.38, .38); else if (drag.y - y > 22) drag.up = true;
  });
  cv.addEventListener('pointerup', e => { if (S.game === 'lamps' && e.pointerType !== 'mouse') steer = null;
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]); let lo = i; while (lo > 0 && now - P[lo - 1][2] < 400) lo--; if (P[lo][1] - E[1] < Math.max(30, G.H * .04)) return;
    const sh = shoes(), gs = S.game === 'goose', ty = gs ? -2.2 : sh ? 0 : .36, tz = gs ? .6 : sh ? 0 : 1.0, k = (P[j][1] - E[1]) / f * 1000 / G.H, Yb = G.at(0, ty, tz)[1], dxs = E[0] - P[j][0], dys = Math.max(1, P[j][1] - E[1]), Xc = clamp(E[0] + (E[1] - Yb) * dxs / dys, -G.W, 2 * G.W), x0 = hand.x, rp = RM.hit(Xc, Yb, [0, 1, 0], ty), aim = clamp(Math.atan2(rp[0] - x0, ty - y0()), -.4, .4);
    let mid = lo; while (mid < i && P[mid][1] > (P[lo][1] + E[1]) / 2) mid++; const a1 = Math.atan2(P[mid][0] - P[lo][0], P[lo][1] - P[mid][1]), a2 = Math.atan2(E[0] - P[mid][0], P[mid][1] - E[1]), bend = a2 - a1, curve = Math.abs(bend) > .12;
    throwIt({ x0, aim: aim + gauss() * .004, L: power(k) * (1 + gauss() * .008), turn: curve ? Math.sign(bend) * clamp(Math.abs(bend) / .3, .25, 2.5) : 1, flip: !curve });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  // ---- the mouse, the trackpad and the keyboard: pick a spot, a bottle, a stake or a place for the hoop, then hold and let go. The gold comes from throwing it and looking
  const GY = -5.6, GZ = 1.05, GE = 42 * Math.PI / 180, NINE = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) NINE.push([(c - 1) * .29, (r - 1) * .6]);
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const ckN = () => Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck)), barOf = () => { const w = [3.4, 4.2, 5.6, 7.2][ckN()]; return S.game === 'goose' ? [1.7, 3.1] : [K.D - w * .62, w]; }, turnOf = () => 1 - (hash(S.seed, S.n) - .5) * .5 / Math.PI * [1, 1, .8, .6][ckN()],   /* a steady hand: the half turn that brings the shoe in open */ segPx = (X, Y, a, b) => { const p = G.at(...a), q = G.at(...b), dx = q[0] - p[0], dy = q[1] - p[1], t = clamp(((X - p[0]) * dx + (Y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(X - p[0] - dx * t, Y - p[1] - dy * t); };
  function aimAt(X, Y) {
    mp = [X, Y]; const g = S.game; if (g === 'rings') { let b = 0, d = 1e9; BOT.forEach((B, i) => { const q = G.at(B.x, B.y, B.z + TOP - .02), e = Math.hypot(q[0] - X, q[1] - Y); if (e < d) { d = e; b = i; } }); kAim = [0, 0, b]; return; }
    if (g === 'three') { let b = 0, d = 1e9; NINE.forEach((s, i) => { const q = G.at(s[0], s[1], 0), e = segPx(X, Y, [s[0], s[1], 0], [s[0], s[1] - LEAN, SH]) + .3 * Math.hypot(q[0] - X, q[1] - Y); if (e < d) { d = e; b = i; } }); kAim = [NINE[b][0], NINE[b][1] - .05, b]; return; }
    if (g === 'goose') { let z = kAim ? kAim[2] : .66, d = 90; for (const q of S.geese) { const h = headOf(q), p = G.at(...h), e = Math.hypot(p[0] - X, p[1] - Y); if (e < d) { d = e; z = q.k.hz; } } const w = RM.hit(X, Y, [0, 0, 1], z); kAim = [clamp(w[0], -1.5, 1.5), clamp(w[1], GY + 2, -.9), z]; return; }
    const w = RM.hit(X, Y, [0, 0, 1], 0); kAim = segPx(X, Y, [0, 0, 0], [0, -LEAN, SH]) < 22 ? [0, -.05] : [clamp(w[0], -PX, PX), clamp(w[1], -PY - .8, BY - .1)];
  }
  function nudge(x, y) {
    mp = null; const g = S.game; if (g === 'rings' || g === 'three') { const L = g === 'rings' ? BOT.map(B => [B.x, B.r * .1]) : NINE.map(s => [s[0], s[1] * .5]); NG[0] += x; NG[1] += y; const st = g === 'rings' ? .035 : .09; if (Math.abs(NG[0]) < st && Math.abs(NG[1]) < st) return; const c = kAim ? kAim[2] : g === 'rings' ? 22 : 4, sx = Math.abs(NG[0]) > Math.abs(NG[1]) ? Math.sign(NG[0]) : 0, sy = sx ? 0 : Math.sign(NG[1]); NG = [0, 0]; let b = c, d = 1e9; L.forEach((p, i) => { const ax = p[0] - L[c][0], ay = p[1] - L[c][1], al = ax * sx + ay * sy, of = Math.abs(ax * sy) + Math.abs(ay * sx); if (i !== c && al > .02 && al + of * 3 < d) { d = al + of * 3; b = i; } }); kAim = g === 'rings' ? [0, 0, b] : [NINE[b][0], NINE[b][1] - .05, b]; return; }
    if (g === 'goose') { kAim = kAim || [0, -2, .66]; kAim = [clamp(kAim[0] + x * 1.6, -1.5, 1.5), clamp(kAim[1] + y * 1.8, GY + 2, -.9), kAim[2]]; const n = S.geese.map(q => [q, headOf(q)]).sort((a, b) => Math.hypot(a[1][0] - kAim[0], a[1][1] - kAim[1]) - Math.hypot(b[1][0] - kAim[0], b[1][1] - kAim[1]))[0]; if (n) kAim[2] = n[0].k.hz; return; }
    kAim = kAim || [0, -.05]; kAim = [clamp(kAim[0] + x * .6, -PX, PX), clamp(kAim[1] + y * 1.1, -PY - .8, BY - .1)];
  }
  let NG = [0, 0];
  /** where a ring thrown at nothing comes down through the height z */
  const ringFall = (s, z) => { const g = tossRing(s, S.seed, S.inn, S.n, 0); for (let i = 0; i < 900; i++) { g.ft += H; g.v[0] += (wind(S.seed, S.inn, S.n, g.ft) * .5 - g.v[0]) * .2 * H; g.v[2] -= GR * H; for (let k = 0; k < 3; k++) g.p[k] += g.v[k] * H; if (g.v[2] < 0 && g.p[2] <= z) break; } return g.p; };
  const ringTry = s => { const w = BOT.map(B => B.wob), g = tossRing(s, S.seed, S.inn, S.n, 0); for (let i = 0; i < 1500 && g.ph === 'fly'; i++) stepRing(g, () => {}); BOT.forEach((B, i) => { B.wob = w[i]; }); return g.ph === 'on' ? g.b : -1; };
  function plan() {
    const g = S.game, a = kAim || (g === 'rings' ? [0, 0, 22] : g === 'three' ? [0, -.05, 4] : g === 'goose' ? [0, -2, .66] : [0, -.05]), k = [a.map(v => v.toFixed(2)), hand.x.toFixed(2), S.n, S.inn, S.ck, g].join(); if (HZ && (HZ.k === k || time - HZ.at < .1)) return HZ;
    let q, ok, st = .03, b = barOf(), tn = turnOf(); if (g === 'rings') { const B = BOT[a[2]]; q = solveRing(hand.x, B); for (let i = 0; i < 4; i++) { const p = ringFall(q, B.z + TOP); q.aim += (B.x - p[0]) / (B.y - y0()); q.L += (B.y - p[1]) * .9; } b = [q.L - .3, .5]; st = .003; ok = L => ringTry({ x0: hand.x, aim: q.aim, L, turn: 1 }) === a[2]; }
    else if (g === 'goose') { q = { x0: hand.x, aim: Math.atan2(a[0] - hand.x, a[1] - GY), L: Math.hypot(a[0] - hand.x, a[1] - GY) }; ok = L => Math.abs(hoopAt(L, a[2]) - q.L) < K.hr - .055; const d = q.L; for (let i = 0; i < 4; i++) q.L += d - hoopAt(q.L, a[2]); const L1 = q.L; ok = L => Math.abs(hoopAt(L, a[2]) - d) < K.hr - .055; q.L = L1; }
    else { const s = nearSt([a[0], a[1]]), at = Math.hypot(a[0] - s[0], a[1] + .05 - s[1]) < .12; q = solve(hand.x, at ? s[0] : a[0], at ? s[1] - .05 : a[1], tn, S.seed, S.inn, S.n); ok = L => { const r = predict({ x0: hand.x, aim: q.aim, L, turn: tn }, S.seed, S.inn, S.n); return at ? ringerOf(r) && nearSt(r.p) === s : Math.hypot(r.p[0] - a[0], r.p[1] - a[1]) < .16; }; }
    let c = q.L; if (!ok(c)) for (let i = 1; i < 9; i++) { if (ok(q.L + i * st)) { c = q.L + i * st; break; } if (ok(q.L - i * st)) { c = q.L - i * st; break; } }
    let lo = c, hi = c; const good = ok(c); if (good) { for (let i = 0; i < 14 && ok(lo - st); i++) lo -= st; for (let i = 0; i < 14 && ok(hi + st); i++) hi += st; lo -= st * .4; hi += st * .4; } return HZ = { k, at: time, q, b, z: good ? [clamp((lo - b[0]) / b[1], 0, .97), clamp((hi - b[0]) / b[1], .03, 1)] : null };
  }
  U.hold({ can: () => mine() && !drag && S.game !== 'lamps', rate: 1.4, point: aimAt, nudge, zone: () => plan().z, lift: p => { hand.pw = p; }, label: 'Hold to swing',
    at: () => { const px = clamp(Math.min(G.W, G.H) * .22, 64, 112); return S.game === 'rings' ? [G.W / 2 + hand.x * G.W * .9 + px * 2.1, G.H - U.ins.b - px * .42] : [G.W / 2 + hand.x * G.W * .9, G.H - U.ins.b - px * 1.22 - 14]; },
    go: p => { const { q, b } = plan(), n = S.game === 'rings' ? .0015 : .008; throwIt({ x0: hand.x, aim: q.aim + gauss() * .002, L: b[0] + p * b[1] + gauss() * n, turn: S.game === 'rings' ? 1 : turnOf() }); } });
  const HOLD = { arrowleft: 'l', arrowright: 'r', arrowup: 'u', arrowdown: 'n', a: 'a', d: 'd', w: 'w', s: 's' };
  function key(e) {
    const k = e.key.toLowerCase(), c = HOLD[k], fly = S.game === 'lamps'; if (!U.on() || U.open() || !(mine() || fly)) return false;
    if (c && (fly || c === 'a' || c === 'd')) { steer = null; if (!e.repeat) { KH.add(c); const f = x => { if (x.type === 'keyup' && x.key.toLowerCase() !== k) return; KH.delete(c); removeEventListener('keyup', f, true); removeEventListener('blur', f); }; addEventListener('keyup', f, true); addEventListener('blur', f); } return true; }
    if (fly && (e.key === ' ' || e.key === 'Enter')) { if (!e.repeat && mine()) throwIt({ x0: hand.x }); return true; } return false;
  }
  const steerTo = e => { const [x, y] = U.spot(e); steer = [x, y - (e.pointerType === 'mouse' ? 0 : 80)]; };
  // ---- the odd modes: a throw each in turn, points add up. Three in a row can end early
  const near2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  function oddStart() { S.geese = []; S.lamps = []; S.sparks = []; S.gt = 0; if (S.game === 'goose') for (let i = 0; i < 4; i++) S.geese.push(goose(i, true)); if (S.game === 'lamps') lampsUp(); claim(true); }
  function oddBar() {
    const n = U.who.length, end = S.phase === 'over', tag = S.ck !== 'normal' ? ` · ${K.n}` : '', what = S.game === 'goose' ? 'hoop' : 'shoe'; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i] + (S.game === 'lamps' && S.cur && S.cur.owner === i ? S.cur.got : 0), small: end ? U.modeName() : U.free ? `${S.n} thrown${S.top > 1 ? `, best run ${S.top}` : ''}${tag}` : `${PER() - S.th[i]} ${what}${PER() - S.th[i] === 1 ? '' : 's'} left${n < 2 && S.best ? ` · best ${S.best}` : ''}${i ? '' : tag}`, on: n > 1 && i === S.turn && !end })));
    U.hint(S.phase !== 'aim' || S.n > 1 || me().cpu ? '' : me().far ? `${me().name} is throwing.` : { goose: U.hm && !U.touch ? 'Point at a head, hold, and let go in the gold. Throw ahead of one that’s walking.' : 'Flick a hoop over a neck. Throw ahead of one that’s walking.', lamps: U.touch ? 'Tap to let the shoe go, then steer it with your finger.' : 'Click or press Space to let the shoe go, then steer with the mouse or the arrows.', three: 'Land nearest to a stake to claim it. A ringer keeps it for good.' }[S.game]);
  }
  const streak = ok => { if (ok) S.top = Math.max(S.top, ++S.run); else S.run = 0; };
  function oddSettled(b) {
    if (S.game === 'three') { const was = S.own.map(o => o && o.p), n = b.owner; for (const c of S.items) if (c !== b && near2(c.p, b.p) < .12 && b.p[2] < .02) b.up = Math.max(b.up || 0, (c.up || 0) + .011); claim(); const i = S.own.findIndex((o, j) => o && o.p === n && was[j] !== n); if (!ringerOf(b)) U.say(i >= 0 ? (was[i] == null ? 'Claimed' : 'Taken') : !inPit(b.p) ? 'Out of the pit' : (o => !o ? 'Not close enough' : o.p === n ? 'Already yours' : o.d ? 'Theirs is nearer' : 'Kept by a ringer')(S.own[NINE.indexOf(nearSt(b.p))]), 900); streak(ringerOf(b)); S.score = U.who.length > 1 ? [0, 1].map(p => S.own.filter(o => o && o.p === p).length) : [S.own.reduce((t, o) => t + (o ? o.d ? 1 : 3 : 0), 0) + 5 * LINES.filter(l => l.every(j => S.own[j] && !S.own[j].d)).length, 0]; }
    else if (S.game === 'lamps') { const r = b.ph === 'rest' && ringerOf(b) && inPit(b.p), p = b.got === 4 && r ? 10 : b.got + (r ? 3 : inPit(b.p) && distOf(b) <= NEAR6 ? 1 : 0); S.score[b.owner] += p; streak(r); U.say(p === 10 ? 'The whole run. 10' : r ? `Ringer. ${p}` : p ? `${p}` : 'Nothing', 1200, true); }
    else streak(!!b.on);
  }
  function oddNext() {
    const n = U.who.length; if (S.game === 'three' && n > 1) { const l = LINES.find(l => S.own[l[0]] && l.every(i => S.own[i] && S.own[i].p === S.own[l[0]].p)); if (l) { S.win = S.own[l[0]].p; S.line = l; S.lt = time; return oddOver(); } }
    if (U.free && S.game === 'three' && S.items.length >= 12) { S.items = []; claim(true); } if (!U.free && S.th.slice(0, n).every(t => t >= PER())) return oddOver();
    if (n > 1) S.turn = 1 - S.turn; S.phase = 'aim'; S.think = null; S.x0 = 0; if (!me().cpu) hand.x = 0; if (S.game === 'lamps') { S.items = []; if (!S.turn || n < 2) lampsUp(); else for (const l of S.lamps) { l.got = 0; l.z = l.z0; l.al = 0; } } bar(); tell(); if (n > 1 && S.n < 3) U.say(me().you ? 'Your turn' : me().name, 800);
  }
  function oddOver() { S.phase = 'over'; const n = U.who.length; if (n < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bestKey(S.game, S.ck), S.best); } bar(); tell(); U.say(n > 1 ? won(S.score) : `${S.score[0]} points`, 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, S.win >= 0 ? 2600 : 1700); }
  /** who holds each stake: the nearest shoe within reach, and a ringer (the first one on) for good */
  function claim(quiet) { if (S.game !== 'three') return; const was = S.own; S.own = NINE.map((s, i) => { let o = null; for (const b of S.items) { if (b.ph !== 'rest' || !inPit(b.p) || nearSt(b.p) !== s) continue; const d = distOf(b); if (d <= NEAR6 && (!o || d < o.d)) o = { p: b.owner, d }; } if (o) { const w = was[i]; o.t = w && w.p === o.p ? w.t : quiet ? -9 : time; } return o; }); }
  // ---- geese. Each walks somewhere, stands and looks about, or grazes; a hoop on the neck and it runs home with it
  const KINDS = [{ pt: 1, s: 1, sp: .36, hz: .66, n: 'goose' }, { pt: 2, s: .9, sp: .55, hz: .60, n: 'gander', grey: 1 }, { pt: 3, s: .62, sp: .62, hz: .37, n: 'gosling', small: 1 }];
  const goose = (i, now) => { const k = KINDS[[0, 1, 0, 2, 0, 1, 2][i % 7]], sd = R() < .5 ? -1 : 1, g = { k, x: now ? -1.05 + .7 * i : sd * .4, y: now ? -2.2 + .8 * R() : 2.1, h: now ? R() * 6.28 : -sd * 1.57, st: 'stand', t: .5 + R() * 2, way: [], leg: R() * 6, nk: 0, nkT: 0, look: 0, flap: 0, nod: 0, ring: null, sp: 0, id: S.gt++ }; if (!now) { g.st = 'walk'; g.way = [[sd * 1.28, 1.6], [sd * 1.25, -1.0]]; } return g; };
  const headOf = g => { const s = g.k.s, l = mix(.24, .40, g.nk) * s, c = Math.cos(g.h), n = Math.sin(g.h); return [g.x + c * l, g.y + n * l, mix(g.k.hz, .10 * s, g.nk)]; };
  const honk = (g, v = 1) => { const f = g.k.small ? 1100 : g.k.grey ? 330 : 400; snd.tone(.07 * v, f, .13, { to: f * .82, type: 'sawtooth' }); snd.tone(.05 * v, f * 1.02, .16, { to: f * .7, type: 'square', at: .15 }); };
  function geeseTick(dt, m) {
    const ch = U.ch(); for (const g of S.geese) {
      g.t -= dt; g.flap = Math.max(0, g.flap - dt); g.nod = Math.max(0, g.nod - dt * 4); if (m.onKick) g.nod = 1; if (m.onDrop && !g.ring) { g.flap = 1.3; g.st = 'walk'; g.way = [[R() * 2.2 - 1.1, -1.3 - R() * 1.2]]; g.rush = 1.3; }
      g.rush = Math.max(0, (g.rush || 0) - dt); const w = g.way[0]; let v = 0; if (g.st === 'walk' && !w) { g.st = R() < .4 ? 'graze' : 'stand'; g.t = g.st === 'graze' ? 1.2 + R() * 1.4 : (1.5 + R() * 2.2) * (1 - .15 * ch); }
      if (w) { const a = Math.atan2(w[1] - g.y, w[0] - g.x), d = Math.atan2(Math.sin(a - g.h), Math.cos(a - g.h)); g.h += clamp(d, -dt * 4, dt * 4); v = g.k.sp * (g.ring ? 3.2 : g.rush ? 2.2 : 1 + .12 * ch) * (Math.abs(d) > 1 ? .25 : 1); if (Math.hypot(w[0] - g.x, w[1] - g.y) < .1) g.way.shift(); }
      else if (g.t < 0) { if (g.ring) g.gone = true; else { g.st = 'walk'; g.way = [[R() * 2.4 - 1.2, -2.7 + R() * 1.5]]; } }
      g.sp = mix(g.sp, v, 1 - Math.exp(-dt * 8)); g.x += Math.cos(g.h) * g.sp * dt; g.y += Math.sin(g.h) * g.sp * dt; g.leg += g.sp * dt / (.075 * g.k.s); g.nkT = g.st === 'graze' && !g.ring ? 1 : 0; g.nk = mix(g.nk, g.nkT, 1 - Math.exp(-dt * 6)); g.look = mix(g.look, g.st === 'stand' ? Math.sin(time * 1.1 + g.id * 2) * .8 : 0, 1 - Math.exp(-dt * 4));
      if (g.ring && g.y > 1.95 && Math.abs(g.x) < .7) g.gone = true; for (const q of S.geese) if (q !== g && !g.ring && !q.ring) { const dx = g.x - q.x, dy = g.y - q.y, d = Math.hypot(dx, dy) || 1, r = .42; if (d < r) { g.x += dx / d * (r - d) * dt * 4; g.y += dy / d * (r - d) * dt * 4; } } }
    S.geese = S.geese.filter(g => !g.gone); if (S.geese.filter(g => !g.ring).length < 4 && S.geese.length < 6) S.geese.push(goose((R() * 7) | 0));
  }
  const hoopV = L => { const c = Math.cos(GE); return Math.sqrt(GR * L * L / (2 * c * c * Math.max(.05, GZ - .66 + L * Math.tan(GE)))); };
  /** how far out a hoop thrown L comes down through the height z */
  const hoopAt = (L, z) => { const v = hoopV(L), s = v * Math.sin(GE); return v * Math.cos(GE) * (s + Math.sqrt(s * s + 2 * GR * (GZ - z))) / GR; };
  function hoop(s, owner) { const L = clamp(s.L, 1, 7), v = hoopV(L), a = clamp(s.aim, -.6, .6), c = Math.cos(GE) * v; return { ph: 'fly', p: [clamp(s.x0, -.5, .5), GY, GZ], v: [c * Math.sin(a), c * Math.cos(a), v * Math.sin(GE)], tilt: .16, tw: 3, rot: 0, owner, n: S.n, t: 0, nb: 0 }; }
  function hoopStep(b) {
    b.t += H; if (b.ph === 'neck') return; if (b.ph === 'lie') { b.tilt = Math.max(0, b.tilt - H * (.5 + b.tilt)); b.tw += H * (10 + 60 * (1 - b.tilt)); if (b.t > .8) b.ph = 'rest'; return; } if (b.ph !== 'fly') return;
    const z0 = b.p[2]; b.v[2] -= GR * H; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * H; b.rot += 7 * H; b.tw += 9 * H;
    if (b.v[2] < 0) for (const g of S.geese) { if (g.ring) continue; const h = headOf(g), d = Math.hypot(b.p[0] - h[0], b.p[1] - h[1]), s = g.k.s;
      if (g.nk < .4 && z0 > h[2] && b.p[2] <= h[2]) { if (d < K.hr - .035 * s - .01) { b.ph = 'neck'; b.on = g; b.t = 0; g.ring = b; g.st = 'walk'; const sd = g.x < 0 ? -1 : 1; g.way = [...(g.y < -1.05 ? [[sd * 1.25, -1.0]] : []), [sd * 1.28, 1.6], [0, 2.2]]; g.flap = 1.6; S.score[b.owner] += g.k.pt; honk(g, 1.4); snd.tone(.09, 660, .2, { type: 'triangle' }); snd.tone(.09, 880, .3, { type: 'triangle', at: .1 }); if (time - lastDrop < 1.6) { flash = 1.2; } if (U.on()) U.say(g.k.small ? 'A little one. 3' : g.k.grey ? 'The grey one. 2' : 'Got one. 1', 1000, true); bar(); return; } if (d < K.hr + .05) return bonk(b, g, h); }
      const bx = b.p[0] - g.x, by = b.p[1] - g.y, r = Math.hypot(bx, by); if (b.nb < 2 && b.p[2] < .46 * s && b.p[2] > .2 * s && r < .15 * s + K.hr * .6) return bonk(b, g, [g.x, g.y]); }
    if (b.p[2] < .014) { b.p[2] = .014; if (b.v[2] < -1.4 && b.nb < 4) { b.v[2] *= -.28; b.v[0] *= .5; b.v[1] *= .5; b.tilt = Math.min(.5, b.tilt + .15); b.nb++; snd.noise(.10, 500, .08, { type: 'lowpass', to: 200 }); } else { b.ph = 'lie'; b.t = 0; b.v = [0, 0, 0]; snd.noise(.05, 700, .1, { type: 'bandpass' }); } }
  }
  function bonk(b, g, h) { const dx = b.p[0] - h[0], dy = b.p[1] - h[1], l = Math.hypot(dx, dy) || 1; b.v = [dx / l * 1.1, dy / l * 1.1, 1]; b.nb++; b.tilt = .45; g.flap = .9; if (g.st !== 'walk') { g.st = 'walk'; g.way = [[clamp(g.x - dx / l * .8, -1.25, 1.25), clamp(g.y - dy / l * .6, -2.8, -1.15)]]; } honk(g); clink(.3); if (b.nb < 2 && U.on()) U.say('Honk', 700); }
  // ---- the lantern run: the shoe floats forward and you push it about. The stake tugs a little at the end
  function lampsUp() { let x = 0, z = 1; S.lamps = [-3.9, -2.95, -2.0, -1.0].map((y, i) => { x = clamp(x + (R() < .5 ? -1 : 1) * (.24 + R() * .3), -.75, .75); z = i === 3 ? .5 + R() * .3 : clamp(z + (R() - .5) * .8, .6, 1.45); return { x, y, z, z0: z, c: i % 3, got: 0, al: 0, p: R() * 6 }; }); }
  const launch = (s, owner) => ({ fl: true, ph: 'fly', p: [clamp(s.x0 || 0, -.4, .4), -5.4, .95], v: [0, 1.5 + .1 * U.ch(), .4], yaw: Math.PI / 2, w: 0, tl: 0, tw: 0, ft: 0, seed: S.seed, inn: 0, n: S.n, owner, hits: 0, hit: false, got: 0, i: 0, er: [gauss(), gauss()] });
  function floatStep(b) {
    b.ft += H; const y = b.p[1], A = 3.4, lv = Math.max(0, ['easy', 'normal', 'hard'].indexOf(U.level)); let T = null, ax, az;
    if (me().cpu) { const l = S.lamps[b.i], e = l ? [.17, .10, .05][lv] : [.09, .05, .022][lv]; T = l ? [l.x + b.er[0] * e, l.z + b.er[1] * e] : [b.er[0] * e, .2]; } else if (steer && y > CAM.eye[1] + .75) { const w = RM.hit(steer[0], steer[1], [0, 1, 0], y); T = [w[0], w[2]]; }
    if (T) { ax = clamp((T[0] - b.p[0]) * 16 - b.v[0] * 6.5, -A, A); az = clamp((T[1] - b.p[2]) * 16 - b.v[2] * 6.5, -A, A); }
    else { const k = c => KH.has(c) ? 1 : 0, kx = k('r') + k('d') - k('l') - k('a'), kz = k('u') + k('w') - k('n') - k('s'); ax = clamp(kx, -1, 1) * A - b.v[0] * (kx ? 1.7 : 2.6); az = clamp(kz, -1, 1) * A - b.v[2] * (kz ? 1.7 : 2.6) - .10; }
    if (y > -.6 && Math.abs(b.p[0]) < .2) ax += -b.p[0] * [55, 32, 16, 6][U.ch()] - b.v[0] * [6, 4, 2, 1][U.ch()];
    b.v[0] += ax * H; b.v[2] += az * H; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * H; b.p[0] = clamp(b.p[0], -1.5, 1.5); if (b.p[2] > 2) { b.p[2] = 2; b.v[2] = Math.min(0, b.v[2]); }
    const l = S.lamps[b.i]; if (l && b.p[1] >= l.y) { b.i++; b.er = [gauss(), gauss()]; if (Math.hypot(b.p[0] - l.x, b.p[2] - l.z) < K.lr) { l.got = time; b.got++; [392, 494, 587, 784].slice(0, b.got).forEach((f, i, a) => { if (i === a.length - 1) { snd.tone(.12, f, .5, { type: 'triangle' }); snd.tone(.05, f * 2, .35, { type: 'sine' }); } }); snd.noise(.07, 1800, .25, { type: 'highpass', atk: .04 }); for (let i = 0; i < 18; i++) S.sparks.push({ p: [l.x, l.y, l.z - .05], v: [(R() - .5) * 1.4, (R() - .3) * 1.2, R() * 1.4], t: 0, l: .5 + R() * .7 }); if (U.on()) U.say(['One', 'Two', 'Three', 'All four'][b.got - 1] || '', 600); bar(); } }
    if (b.p[2] <= ST) { b.fl = false; return; } if (b.p[1] > -.2 && b.p[2] < SH + ST) { const s = stakeAt(b.p[2], b.p), q = local(b, s[0], s[1]), d = dLine(q); if (inside(q) && d > BH + SR * .6) { b.fl = false; b.ph = 'ring'; b.v = [b.v[0] * .3, b.v[1] * .3, 0]; ev('ringer', 1); return; } if (d < BH + SR) { b.fl = false; b.hit = true; b.hits = 1; b.v = [b.p[0] * 6, -.5, .5]; b.w = (R() - .5) * 9; b.tw = 6; ev('clang', .8); return; } }
    if (b.p[1] > .22) { b.fl = false; b.tw = 2; }
  }
  const floatQ = b => qMul(qAxis(0, 1, 0, clamp(b.v[0] * .45, -.8, .8)), qMul(qAxis(1, 0, 0, .42 + clamp(b.v[2] * .25, -.35, .35)), qAxis(0, 0, 1, b.yaw)));
  function oddFly(dt) {
    acc = Math.min(acc + dt, .1); const g = S.game === 'goose', c = S.cur; while (acc >= H) { acc -= H; if (g) { for (const b of S.items) hoopStep(b); } else for (const b of S.items) b.fl ? floatStep(b) : stepShoe(b, ev); }
    if (g ? c.ph === 'rest' || c.ph === 'neck' && c.t > .6 : S.t > .5 && c.ph === 'rest' || S.t > 11) { if (!g && c.ph !== 'rest') { c.fl = false; c.ph = 'rest'; c.p[2] = ST; } settled(); }
  }
  function oddTick(dt, m) {
    if (S.game === 'goose') { geeseTick(dt, m); for (const b of S.items) if (b !== S.cur) b.old = (b.old || 0) + dt; S.items = S.items.filter(b => b === S.cur || (b.on ? !b.on.gone : b.old < 4)); }
    for (const l of S.lamps) { l.al = Math.min(1, l.al + dt * 2); if (l.got) l.z += dt * (.4 + 1.8 * (time - l.got)); } for (const s of S.sparks) { s.t += dt; s.v[2] -= 1.2 * dt; for (let k = 0; k < 3; k++) { s.v[k] *= Math.exp(-dt * 1.4); s.p[k] += s.v[k] * dt; } } S.sparks = S.sparks.filter(s => s.t < s.l);
  }
  /** the computer: a stake worth having, the next lantern, or a goose that's standing still */
  function pickStake() { const o = S.own, w = S.turn; let b = 4, v = -1; NINE.forEach((_, i) => { if (o[i] && (o[i].p === w || !o[i].d)) return; let s = R() * 2 + (i === 4 ? 1.5 : 0); for (const l of LINES) if (l.includes(i)) { const a = l.filter(j => o[j] && o[j].p === w).length, t = l.filter(j => o[j] && o[j].p !== w && j !== i).length, shut = l.some(j => o[j] && !o[j].d && o[j].p !== w); if (!shut) s += a === 2 ? 60 : a === 1 && !t ? 5 : 1; if (t === 2) s += 30; } if (s > v) { v = s; b = i; } }); return b; }
  function oddCpu(m, dt) {
    const lv = Math.max(0, ['easy', 'normal', 'hard'].indexOf(U.level)), e = LV[U.level] || LV.normal; if (S.think == null) { S.think = .8 + R() * .7; S.x0 = clamp(gauss() * .07, -.2, .2); if (S.game === 'three') { const s = NINE[pickStake()]; S.plan = solve(S.x0, s[0], s[1] - .05, 1, S.seed, S.inn, S.n); } }
    S.think -= dt; hand.x = mix(hand.x, S.x0, 1 - Math.exp(-dt * 4)); if (S.think > 0) return;
    if (S.game === 'three') { const p = S.plan; S.think = null; throwIt({ x0: p.x0, aim: p.aim + gauss() * e[1] * .7, L: p.L * (1 + gauss() * e[0] / 14), turn: 1 }); return; }
    if (S.game === 'lamps') { S.think = null; throwIt({ x0: S.x0 }); return; }
    const l = S.geese.filter(g => !g.ring && g.y < -.9 && g.nk < .2 && g.st !== 'graze'), still = l.filter(g => g.st === 'stand' && g.t > .8), p = still.length ? still : S.think < -1.6 ? l : []; if (!p.length) return; S.think = null; const g = p[(R() * p.length) | 0], h = headOf(g), T = Math.hypot(h[0] - S.x0, h[1] - GY) / (hoopV(3.4) * Math.cos(GE)), s = [.15, .085, .045][lv], x = h[0] + Math.cos(g.h) * g.sp * T + gauss() * s, y = h[1] + Math.sin(g.h) * g.sp * T + gauss() * s, d = Math.hypot(x - S.x0, y - GY); let L = d; for (let i = 0; i < 4; i++) L += d - hoopAt(L, g.k.hz); throwIt({ x0: S.x0, aim: Math.atan2(x - S.x0, y - GY), L });
  }
  // ---- how they look. skin: any surface, from its shape f(u, v) and its color c(u, v)
  const skin = (nu, nv, f, c) => { const o = { a: [], n: [], c: [], i: [] }, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = V.norm(V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))); o.a.push(...p); o.n.push(...n); o.c.push(...c(u, v, p)); if (i < nu && j < nv) { const b = j * (nu + 1) + i; o.i.push(b, b + 1, b + nu + 1, b + nu + 1, b + 1, b + nu + 2); } } return o; };
  const shift = (m, d, q) => { for (let i = 0; i < m.a.length; i += 3) { const p = q ? qRot(q, m.a.slice(i, i + 3)) : m.a.slice(i, i + 3), n = q ? qRot(q, m.n.slice(i, i + 3)) : m.n.slice(i, i + 3); for (let k = 0; k < 3; k++) { m.a[i + k] = p[k] + d[k]; m.n[i + k] = n[k]; } } return m; }, ell = (r, c, sub = 3) => { const m = globe(sub, c); for (let i = 0; i < m.a.length; i += 3) { const n = V.norm([m.n[i] / r[0], m.n[i + 1] / r[1], m.n[i + 2] / r[2]]); for (let k = 0; k < 3; k++) { m.a[i + k] *= r[k]; m.n[i + k] = n[k]; } } return m; };
  const HM = []; function hoopM(f) { if (HM[f]) return HM[f]; const A = [[.62, .07, .05, .45], [.05, .13, .42, .45]][f], B = [.72, .66, .52, .5]; return HM[f] = G.mesh(skin(96, 12, (u, v) => { const a = u * 6.2832, b = -v * 6.2832, r = 1 + .075 * Math.cos(b); return [Math.cos(a) * r, Math.sin(a) * r, .075 * Math.sin(b)]; }, u => (u * 12 | 0) % 2 ? A : B)); }
  let GO = null; function gooseM() {   /* a goose in its own frame: y ahead, its feet at the ground. The neck and the wings are apart, since they move */
    if (GO) return GO; const W = [.60, .57, .51], fe = (a, b, k = .16) => 1 - k * Math.pow(Math.abs(Math.sin(a * 9 + (Math.floor(b * 9) % 2) * 1.57)), 6) - k * .8 * Math.pow((b * 9) % 1, 5), OR = [.72, .27, .035, .4];
    const body = skin(36, 36, (u, v) => { const a = u * 6.2832, t = v, y = -.30 + .54 * t, r = .135 * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .62), zc = .33 + .075 * Math.pow(1 - t, 2.2) + .03 * t; return [Math.cos(a) * r * (.95 - .35 * Math.pow(1 - t, 4)), y, zc + Math.sin(a) * r * (Math.sin(a) < 0 ? 1.0 : .88) * (1 - .45 * Math.pow(1 - t, 3))]; }, (u, v, p) => { const k = fe(u * 6.28 * .5, v, .10) * (.80 + .20 * clamp((p[2] - .2) / .14, 0, 1)); return [W[0] * k, W[1] * k, W[2] * k, .9]; });
    const wing = skin(26, 26, (u, v) => { const a = u * 6.2832, t = v, l = -.36 * t + .05, h = .088 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t * .98 + .01, 0, 1), .62)), .7); return [.018 * Math.cos(a) * Math.sin(Math.PI * clamp(t, .02, .98)) + .012 * Math.sin(t * 3.1), l, -.055 + .035 * t + h * Math.sin(a)]; }, (u, v, p) => { const k = v > .35 ? fe(p[2] * 24, v * 1.2, .30) : fe(p[2] * 40, v * 2, .16); return [W[0] * k * .97, W[1] * k * .97, W[2] * k, .9]; });
    const leg = join(skin(8, 6, (u, v) => { const a = -u * 6.2832, r = .0085 + .006 * Math.pow(1 - v, 3); return [Math.cos(a) * r, Math.sin(a) * r - .012 * Math.sin(v * 3.1), -.195 * v]; }, () => OR), skin(10, 8, (u, v) => { const w = (u - .5) * 2, y = -.015 + .085 * v; return [w * .042 * v + .001, y - .012 * v * (1 - Math.pow(Math.abs(Math.cos(w * 3.14)), 2)), -.190 + .010 * (1 - v) + .003 * Math.cos(w * 6.28)]; }, (u, v) => { const k = .75 + .25 * Math.pow(Math.abs(Math.cos((u - .5) * 6.28)), 3); return [OR[0] * k, OR[1] * k, OR[2] * k, .5]; }));
    const head = ell([.036, .050, .037], (x, y, z) => { const k = .92 + .08 * z; return [W[0] * k, W[1] * k, W[2] * k, .85]; }), bill = join(skin(20, 12, (u, v) => { const a = u * 6.2832, k = 1 - v, w = .021 * Math.pow(k, .35) * (1 - .25 * v) + .001, h = .017 * Math.pow(k, .6) + .0015; return [Math.cos(a) * w, .034 + .066 * v, -.006 - .010 * v + Math.sin(a) * h]; }, (u, v) => v > .9 ? [.35, .12, .02, .4] : OR), ell([.010, .012, .009], () => OR, 2).a ? shift(ell([.012, .012, .009], () => OR, 2), [0, .043, .010]) : null);
    const eye = join(...[-1, 1].flatMap(s => [shift(ell([.0045, .0065, .0065], () => [.01, .01, .012, .08], 2), [s * .0315, .017, .010]), shift(ell([.0012, .0016, .0016], () => [1, 1, 1, .4], 1), [s * .0355, .0195, .0125])]));
    return GO = { body: G.mesh(body), wing: G.mesh(wing), leg: G.mesh(leg), head: G.mesh(head), bill: G.mesh(bill), eye: G.mesh(eye), neck: G.mesh(lathe([[1, -1, [...W, .9]], [1, 1]], 22)) };
  }
  const limb = (m, A, B, wa, o, over = 1.5) => { const d = V.sub(B, A), l = V.len(d) || 1e-4, n = d.map(v => v / l), a = V.norm(V.cross(Math.abs(n[2]) > .95 ? [0, 1, 0] : [0, 0, 1], n)), c = V.cross(n, a), h = l / 2 * over; G.draw(m, new Float32Array([a[0] * wa, a[1] * wa, a[2] * wa, 0, c[0] * wa, c[1] * wa, c[2] * wa, 0, n[0] * h, n[1] * h, n[2] * h, 0, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 1]), o); };
  const bez = (a, b, c, d, t) => [0, 1, 2].map(k => { const u = 1 - t; return u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]; });
  function drawGoose(g) {
    const M = gooseM(), s = g.k.s, sw = Math.sin(g.leg), go = clamp(g.sp * 3, 0, 1), Q = qMul(qAxis(0, 0, 1, g.h - Math.PI / 2), qAxis(0, 1, 0, .08 * sw * go)), P = [g.x, g.y, .006 + .010 * s * Math.abs(sw) * go], tint = g.k.grey ? [.50, .43, .36] : g.k.small ? [1.02, .86, .42] : [1, 1, 1], o = { shine: .12, tint }, to = p => { const r = qRot(Q, p.map(v => v * s)); return [P[0] + r[0], P[1] + r[1], P[2] + r[2]]; }, fl = clamp(g.flap * 2.5, 0, 1);
    G.draw(M.body, pose(P, Q, s), o); for (const e of [-1, 1]) { const a = fl * (.75 + .65 * Math.sin(time * 26)), m = pose(to([e * .105, .10, .40]), qMul(Q, qMul(qAxis(0, 1, 0, e * a * -1.15), qAxis(0, 0, 1, e * (.10 + .5 * fl)))), s * (g.k.small ? .7 : 1)); for (let i = 0; i < 3; i++) { m[i] *= -e; m[8 + i] *= 1 + 1.3 * fl; } G.draw(M.wing, m, o); const lg = Math.sin(g.leg + (e > 0 ? Math.PI : 0)) * .55 * go; G.draw(M.leg, pose(to([e * .052, -.01, .200 + .018 * Math.max(0, Math.cos(g.leg + (e > 0 ? Math.PI : 0))) * go]), qMul(Q, qAxis(1, 0, 0, lg)), s), { shine: .3 }); }
    const nk = g.nk, nd = g.nod * .03 * (1 - nk) + .02 * Math.abs(sw) * go, B = [0, .15, .40], Hd = [0, mix(.24, .40, nk) + nd, mix(g.k.hz / s, .10, nk) - nd * .4], c1 = [0, mix(.24, .30, nk), mix(.45, .42, nk)], c2 = [0, mix(.17, .40, nk) + nd, mix(g.k.hz / s - .13, .26, nk)], N = 14; let p = B; for (let i = 1; i <= N; i++) { const q = bez(B, c1, c2, Hd, i / N * .97); limb(M.neck, to(p), to(q), mix(.060, .029, Math.pow(i / N, .55)) * s, o, 1.35); p = q; }
    const hq = qMul(Q, qMul(qAxis(0, 0, 1, g.look * (1 - nk)), qAxis(1, 0, 0, -1.05 * nk - .08))), hp = to(Hd); G.draw(M.head, pose(hp, hq, s * (g.k.small ? 1.2 : 1)), o); G.draw(M.bill, pose(hp, hq, s * (g.k.small ? .9 : 1)), { shine: .4, tint: g.k.small ? [.7, .6, .8] : [1, 1, 1] }); G.draw(M.eye, pose(hp, hq, s * (g.k.small ? 1.2 : 1)), { shine: 1.4 });
    if (g.ring) { const b = g.ring, u = clamp(b.t / .3, 0, 1) || 0; b.dz = mix(b.dz == null ? 0 : b.dz, 1, .16); const c = bez(B, c1, c2, Hd, mix(.95, .30, b.dz)), w = .22 + .10 * Math.sin(time * 13) * clamp(g.sp, 0, 1); G.draw(hoopM(b.owner), pose(to(c), qMul(Q, qMul(qAxis(1, 0, 0, -.35 + w * Math.sin(time * 9)), qAxis(0, 0, 1, b.rot))), K.hr), { shine: .5 }); }
  }
  const hoopQ = b => qMul(qAxis(Math.cos(b.tw), Math.sin(b.tw), 0, b.tilt), qAxis(0, 0, 1, b.rot));
  function hoopUnder(b) { if (b.ph === 'neck' || b.p[1] < CAM.eye[1] + .9) return; const h = b.p[2], r = K.hr * (1.08 + h * .25); G.flat(b.p[0] + h * .5, b.p[1] + h * .2, .004, r, r, [0, 0, 0], clamp(.5 - h * .22, .08, .5), 'ring'); }
  let OM = null; function oddM() {
    if (OM) return OM; const rust = (u, v) => { const k = hash(Math.round(u * 14), Math.round(v * 60)), t = clamp((k - .45) * 3, 0, 1); return [mix(.085, .26, t), mix(.072, .13, t), mix(.065, .06, t), .5]; }, pale = [.9, .9, .9, .5];
    const lamp = [...Array(9)].map((_, i) => G.mesh(skin(28, 2, (u, v) => { const t = (i + v) / 9, a = u * 6.2832, r = (t < .62 ? mix(.070, .112, Math.sin(t / .62 * 1.5708)) : .112 * Math.sqrt(Math.max(.0004, 1 - Math.pow((t - .62) / .385, 2.6)))) * (1 - .045 * Math.pow(Math.abs(Math.sin(a * 3)), 7)); return [Math.cos(a) * r, Math.sin(a) * r, -.15 + .30 * t]; }, (u, v) => { const k = 1 - .45 * Math.pow(Math.abs(Math.sin(u * 6.2832 * 3)), 14), t = (i + v) / 9, c = .75 + .25 * Math.sin(t * 40 + Math.sin(u * 19) * 2); return [.17 * k * c, .085 * k * c, .040 * k * c, .95]; })));
    return OM = { lamp, rim: G.mesh(skin(28, 6, (u, v) => { const a = u * 6.2832, b = v * 6.2832, r = .070 + .0028 * Math.cos(b); return [Math.cos(a) * r, Math.sin(a) * r, -.15 + .0028 * Math.sin(b)]; }, () => [.20, .11, .05, .8])), wick: G.mesh(ell([.010, .010, .024], () => [1, .8, .4, .9], 2)), stake: G.mesh(join(skin(14, 24, (u, v) => { const a = u * 6.2832; return [Math.cos(a) * SR, Math.sin(a) * SR, (SH + .02) * v - .02]; }, rust), lathe([[SR, SH, [.16, .12, .10, .5]], [SR * .6, SH + .004, [.16, .12, .10, .5]], [0, SH + .005]], 14))),
      collar: G.mesh(lathe([[SR + .002, -.020, pale], [SR + .008, -.017, pale], [SR + .008, .017, pale], [SR + .002, .020]], 20)), flag: G.mesh(skin(16, 6, (u, v) => { const w = 1 - u; return [SR + .19 * u, .016 * Math.sin(u * 5.5) * u, (v - .5) * .105 * w]; }, (u, v) => { const k = .86 + .14 * Math.cos(u * 11); return [k, k, k, .85]; })), knob: G.mesh(ell([.021, .021, .021], () => [.70, .42, .10, .18], 3)), wall: G.mesh(join(crate(.95, .03, .46, [1, 1, 1, 1], [0, BY + .03, .49]), ...[-1, 1].map(s => crate(.05, .05, .5, [1, 1, 1, 1], [s * .9, BY + .1, .45])))), curb: G.mesh(join(...[-1, 1].map(s => crate(.05, PY + .1, .05, [1, 1, 1, 1], [s * (PX + .05), 0, .03])), ...[-1, 1].map(s => crate(PX, .05, .05, [1, 1, 1, 1], [0, s * (PY + .05), .03])))) }; return OM;
  }
  function oddUnder() {
    if (S.game === 'goose') { for (const g of S.geese) { if (g.y > BY) continue; const s = g.k.s, c = Math.cos(g.h), n = Math.sin(g.h); G.flat(g.x, g.y, .004, .24 * s, .15 * s, [0, 0, 0], .55, 'shade', 0, g.h); G.flat(g.x + .22 * s, g.y + .09 * s, .004, .30 * s, .15 * s, [0, 0, 0], .32, 'shade', 0, .4); G.flat(g.x + .46 * s + c * .2 * s, g.y + .18 * s + n * .2 * s, .004, .20 * s, .05 * s, [0, 0, 0], .26, 'shade', 0, .4); }
      if (kAim && mine()) { G.flat(kAim[0], kAim[1], .005, K.hr, K.hr, [0, 0, 0], .35, 'shade'); G.flat(kAim[0], kAim[1], kAim[2], K.hr * 1.08, K.hr * 1.08, [0, 0, 0], .5, 'ring'); G.flat(kAim[0], kAim[1], kAim[2], K.hr, K.hr, [1, .8, .45], .9, 'ring', 1); } }
    if (S.game === 'three') NINE.forEach((s, i) => { if (i !== 4) { G.flat(s[0], s[1], .004, .055, .045, [.03, .015, .005], .55, 'shade'); G.flat(s[0] + .17, s[1] + .05, .004, .19, .017, [0, 0, 0], .42, 'shade', 0, .38); } });
    for (const l of S.lamps) if (!l.got) G.flat(l.x, l.y, .004, .34, .34, [1, .45, .12], .10 * l.al, 'glow', 1); for (const s of S.sparks) { const q = G.at(...s.p), r = (.008 + .006 * Math.sin(s.t * 30)) * RM.s / q[3]; G.spot(q[0], q[1], r, r, [1, .62, .25], clamp(1 - s.t / s.l, 0, 1), 'disc', 1); }
  }
  function oddDraw(m) {
    const M = oddM(), I1 = [0, 0, 0, 1]; G.draw(M.wall, pose([0, 0, 0], I1), { al: 0, deep: true }); if (S.game === 'goose') { G.draw(M.curb, pose([0, 0, 0], I1), { al: 0, deep: true }); for (const g of S.geese) drawGoose(g); for (const b of S.items) if (b.ph !== 'neck' && b.p[1] > CAM.eye[1] + .75) G.draw(hoopM(b.owner), pose(b.p, hoopQ(b), K.hr), { shine: .5, al: clamp((4 - (b.old || 0)) * 2, 0, 1) }); }
    if (S.game === 'three') { const C = LOOKC(), T2 = TILT; NINE.forEach((s, i) => { G.draw(M.stake, pose([s[0], s[1], 0], T2), { shine: .5 }); const o = S.own[i]; if (!o) return; const e = time - (o.t || 0), pop = 1 + .7 * Math.exp(-4 * e) * Math.cos(e * 15), win = S.line && S.line.includes(i) ? Math.abs(Math.sin((time - S.lt) * 5 - S.line.indexOf(i) * .7)) : 0, z = SH - .045 + .22 * Math.pow(Math.max(0, 1 - e * 3.5), 2) + win * .05, P = [s[0], s[1] - LEAN * z / SH, z], t = C[o.p].slice(0, 3).map(v => v * 1.5 + .05); G.draw(M.collar, pose(P, T2, Math.max(.6, pop)), { tint: t, shine: .8 }); G.draw(M.flag, pose([P[0], P[1], P[2] - .005], qMul(T2, qAxis(0, 0, 1, .30 + .22 * Math.sin(time * 2.1 + i))), Math.max(.5, pop)), { tint: t, shine: .25 }); if (!o.d) G.draw(M.knob, pose([s[0], s[1] - LEAN, SH + .016], I1, clamp(e * 5, 0, 1)), { shine: 1.3 }); }); }
    for (const l of S.lamps) { if (l.z > 3.4 || l.y < CAM.eye[1] + .8) continue; const k = .72 + .20 * (m.kick || 0) + .06 * Math.sin(time * 9 + l.p) + (l.got ? .5 : 0), P = [l.x + .02 * Math.sin(time * .9 + l.p), l.y, l.z + .025 * Math.sin(time * 1.3 + l.p)], q = qMul(qAxis(0, 0, 1, l.p + time * (l.got ? 3 : .15)), qAxis(1, 0, 0, .06 * Math.sin(time * 1.1 + l.p))), c = [[1, .40, .10], [1, .27, .10], [1, .52, .20]][l.c], M4 = pose(P, q, K.lr / .16); M.lamp.forEach((b, i) => { const h = i / 8, g = k * (1.35 * Math.exp(-h * 2.1) + .20); G.draw(b, M4, { shine: .05, emis: [c[0] * g, c[1] * g * (1.25 - .75 * h), c[2] * g * (1.3 - 1.1 * h)], al: l.al < 1 ? l.al : undefined }); }); if (l.al < 1) continue; G.draw(M.rim, M4, { shine: .2, emis: [.22, .08, .02] }); }
  }
  // ---- motion: lean steps, an underhand swing pitches; a twist turns the shoe
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag) return; hand.x = mix(hand.x, clamp(M.tilt[0] / 18 * .35, -.38, .38), 1 - Math.exp(-dt * 8)); }
  function swing(s) { if (!mine() || drag) return; if (S.game === 'lamps') return throwIt({ x0: hand.x }); const k = 1 + 4.2 * s.power, tw = Math.abs(s.twist) > 20; throwIt({ x0: hand.x, aim: clamp(s.side * .06 - hand.x * .05, -.3, .3), L: power(k) * (1 + gauss() * .01), turn: tw ? clamp(s.twist / 60, -2.5, 2.5) : 1, flip: !tw }); }
  return U.api({ T: { get S() { return S; }, throwIt, solve, solveRing, predict, power: k => power(k), K: () => K, party, count, BOT, plan, get lines() { return LINES; } }, state, frame(dt, m) { if (!G.size()) return; mo(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok && bbase.ok && bglow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' && !S.cur || S.phase === 'over' || S.phase === 'inn' || S.phase === 'wait' || !m.st.th[0] && !m.st.th[1] && !m.st.inn) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { nearSt, ringerOf, distOf, stakes: s => { STK = s; }, create, stepShoe, stepRing, toss, tossRing, predict, solve, KS, BOT, setK: k => { K = KS[k]; } };
})();
if (typeof module !== 'undefined') module.exports = Horseshoes;
