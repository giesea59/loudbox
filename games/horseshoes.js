'use strict';
/* Horseshoes, and a ring toss, at a county fair on a summer evening. games/horseshoes-base.jpg is the rendered pit with the fair
   behind it at dusk, horseshoes-glow.jpg its lights alone, horseshoes-near.jpg the pit close up; horseshoes-booth-base/glow.jpg
   the ring-toss booth and its crowd of bottles (loudbox-2/games3d/horseshoes.py). The shoes and rings are live: shoes tumble, clang
   off the stake, dig into the clay and wrap the stake for a ringer; rings bounce and rattle among the bottle necks and settle.
   Horseshoes: a ringer 3, a shoe within a shoe's width 1, ringers cancel, first to 21. Ring toss: points by the bottle, ten rings.
   Against the computer, two people taking turns, a friend on their phone, or alone for a best. Needs games/parlor.js.
   x right, y away, z up; meters. The stake stands at the origin. */
const Horseshoes = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random, GR = 9.81, H = 1 / 240;
const SH = .37, LEAN = .06, SR = .0127, PX = .46, PY = .92, BY = 1.32, RA = .062, BH = .0125, ST = .006, WIN = 21, SHOES = 2, NEAR6 = .152;
const PCAM = { eye: [0, -6.2, 1.9], at: [0, .2, .25], up: [0, 0, 1], tx: .52, ty: .36 }, BCAM = { eye: [0, -1.3, 2.0], at: [0, .42, .9], up: [0, 0, 1], tx: .64, ty: .72 };
let NEAR = [0.29191, 0.30253, 0.41617, 0.34924];
/* the challenge, for everyone throwing. Shoes: how far (D to the stake), how the clay takes a shoe (dig: how much of its speed a shoe
   keeps as it lands; fric), how lively a shoe is off the stake (e), and the wind. Rings: how far, how big the ring, how lively. */
const KS = [{ n: 'Easy', D: 6.1, ft: 20, dig: .10, fric: 8, e: .25, wind: 0, gust: 0, rd: 1.0, rr: .044, re: .22, rmax: 2 },
  { n: 'Normal', D: 9.1, ft: 30, dig: .12, fric: 7, e: .35, wind: 0, gust: 0, rd: 1.3, rr: .040, re: .30, rmax: 3 },
  { n: 'Hard', D: 10.7, ft: 35, dig: .14, fric: 6.5, e: .45, wind: .8, gust: 0, rd: 1.6, rr: .038, re: .38, rmax: 4 },
  { n: 'Pro', D: 12.2, ft: 40, dig: .16, fric: 6, e: .58, wind: 1.1, gust: 1, rd: 1.9, rr: .036, re: .46, rmax: 5 }];
let K = KS[1];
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
const stakeAt = z => [0, -LEAN * clamp(z, 0, SH) / SH];
const ringerOf = b => { const s = stakeAt(.02), q = local(b, s[0], s[1]); return inside(q) && dLine(q) > BH + SR * .6; };
const distOf = b => { const s = stakeAt(.02), q = local(b, s[0], s[1]); return inside(q) && dLine(q) > BH + SR * .6 ? 0 : Math.max(0, dLine(q) - BH - SR); };
const inPit = p => Math.abs(p[0]) < PX && Math.abs(p[1]) < PY;
/** one step of one shoe. ev(kind, strength) for sounds */
function stepShoe(b, ev) {
  if (b.ph === 'fly') {
    b.ft += H; b.v[0] += (wind(b.seed, b.inn, b.n, b.ft) - b.v[0]) * .3 * H; b.v[2] -= GR * H; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * H; b.yaw += b.w * H; b.tl += b.tw * H;
    if (b.p[1] > BY - .03 && b.v[1] > 0 && b.p[2] < .95) { b.p[1] = BY - .03; b.v[1] *= -.25; b.v[0] *= .5; ev('board', clamp(Math.abs(b.v[1]) * 2, .3, 1)); }
    if (b.p[2] < SH + ST && b.p[2] > -.01) {
      const s = stakeAt(b.p[2]), q = local(b, s[0], s[1]), d = dLine(q);
      if (inside(q) && d > BH + SR * .6 && b.v[2] < 0 && !b.hit) { b.ph = 'ring'; b.v[0] *= .4; b.v[1] *= .4; ev('ringer', 1); return; }
      if (d < BH + SR && b.hits < 6) { const n = V.norm([b.p[0] - s[0], b.p[1] - s[1], 0]), vn = b.v[0] * n[0] + b.v[1] * n[1]; b.hits++; b.hit = true;
        if (vn < 0) { b.v[0] -= (1 + K.e) * vn * n[0]; b.v[1] -= (1 + K.e) * vn * n[1]; } b.v[0] += n[0] * .4 * K.e; b.v[1] += n[1] * .4 * K.e; { const t = [-n[1], n[0]], vt = b.v[0] * t[0] + b.v[1] * t[1], vr = b.v[0] * n[0] + b.v[1] * n[1], cap = .25 + 1.3 * K.e, k2 = Math.min(1, cap / (Math.hypot(vt * .3, vr) || 1)); b.v[0] = (t[0] * vt * .3 + n[0] * vr) * k2; b.v[1] = (t[1] * vt * .3 + n[1] * vr) * k2; } b.v[2] = Math.max(b.v[2] * -K.e * .6, b.v[2] * .5); b.w += (hash(b.seed + b.hits, b.n) - .5) * 14 * K.e; b.tw += (hash(b.n, b.seed + b.hits) - .5) * 9;
        for (let i = 0; i < 8 && dLine(local(b, s[0], s[1])) < BH + SR; i++) { b.p[0] += n[0] * .004; b.p[1] += n[1] * .004; } ev('clang', clamp(Math.abs(vn) / 4 + .3, .3, 1)); }
    }
    if (b.p[2] <= ST) { b.p[2] = ST; b.tl = 0; b.tw = 0; const dig = inPit(b.p) ? K.dig : .12; b.v = [b.v[0] * dig, b.v[1] * dig, 0]; b.w *= .3; b.ph = 'slide'; ev(inPit(b.p) ? 'clay' : 'grass', 1); }
    return;
  }
  if (b.ph === 'ring') {   /* around the stake: the shoe drops down it, its spin running out, kept clear of the pin */
    b.v[2] -= GR * H; b.p[2] = Math.max(ST, b.p[2] + b.v[2] * H); b.w *= Math.exp(-H * 4); b.yaw += b.w * H; const nx = b.p[0] + b.v[0] * H, ny = b.p[1] + b.v[1] * H, s = stakeAt(b.p[2]), was = b.p.slice();
    b.p[0] = nx; b.p[1] = ny; if (dLine(local(b, s[0], s[1])) < BH + SR || !inside(local(b, s[0], s[1]))) { b.p[0] = was[0]; b.p[1] = was[1]; b.v[0] *= -.2; b.v[1] *= -.2; }
    b.v[0] *= Math.exp(-H * 6); b.v[1] *= Math.exp(-H * 6); if (b.p[2] <= ST) { b.p[2] = ST; b.ph = 'rest'; ev('settle', .8); } return;
  }
  if (b.ph === 'slide') {
    const sp = Math.hypot(b.v[0], b.v[1]); if (sp < .02) { b.ph = 'rest'; return; } const f = (inPit(b.p) ? K.fric : 9) * H, k = Math.max(0, sp - f) / sp; b.v[0] *= k; b.v[1] *= k; b.yaw += b.w * H; b.w *= Math.exp(-H * 5);
    const was = b.p.slice(); b.p[0] += b.v[0] * H; b.p[1] += b.v[1] * H; const s = stakeAt(.02), q = local(b, s[0], s[1]);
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
  let game = keep.get('horseshoes-game') === 'rings' ? 'rings' : 'shoes';
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'horseshoes', name: 'Horseshoes', challenge: 'Easy pitches from 20 feet into soft clay, and the ring toss has big rings close up; Hard is 35 feet, a livelier stake and a breeze; Pro is the full 40 feet, gusts, and rings that bounce off everything.', onChallenge: () => bar(),
    looksTitle: 'Shoe paint', looks: [['Steel and brass', '#9AA1A8', '#C08E3A'], ['Forge black and gold', '#2B2A2C', '#D9A93A'], ['Barn red and navy', '#8E2A22', '#22355E'], ['Ribbon blue and gold', '#2C5FA8', '#D9A93A'], ['Green and white', '#2F6B3A', '#E8E2D2'], ['Copper and steel', '#A5603A', '#8C949C'], ['Orange and black', '#D06A1E', '#26221F'], ['Pink and teal', '#C9577E', '#2C8C87'], ['Chrome and red', '#C8CCD1', '#A82E2A']],
    motion: 'Lean the phone to step left or right, then swing it up underhand to pitch: harder goes farther. Twist as you swing to turn the shoe.', swing: s => swing(s),
    cpu: 'Against the computer:', solo: 'By yourself: ten shoes, or ten rings, for your best', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F6EBD8', pt2: '#CDB894', pbg: '18,14,12', pac: '#E8A23A', pon: '#1E1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    press: k => { if (k === 'game:shoes' || k === 'game:rings') { const g = k.slice(5); if (g !== game) { game = g; keep.set('horseshoes-game', g); if (U.on()) start(); else stop(); } menuMark(); return true; } return false; },
    menu: d => { if (U.guest) return; const el = document.createElement('div'); el.className = 'hsg'; el.innerHTML = `<p>Game: horseshoes in the pit, or the ring toss at the booth</p><div class="lv ch"><button type="button" data-do="game:shoes">Horseshoes</button><button type="button" data-do="game:rings">Ring toss</button></div>`; const g = d.querySelector('.lv.ch'), at = g && g.previousElementSibling && g.previousElementSibling.tagName === 'P' ? g.previousElementSibling : g; if (at) at.before(el); else d.append(el); menuMark(); },
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) return S.done ? `<p>${S.tot} point${S.tot === 1 ? '' : 's'} from ten ${game === 'rings' ? 'rings' : 'shoes'}${S.tot >= S.best ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : ''; const t = S.score; return `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  function menuMark() { for (const b of U.root.querySelectorAll('.hsg button')) b.classList.toggle('on', b.dataset.do === 'game:' + game); }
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
  let clods = [], time = 0, flash = 0, drag = null, waits = null, conf = [], lastDrop = -9, lastSink = -9, cy = null, acc = 0, hand = { x: 0, go: 1, gx: 0, f: 0, in: 0, was: false, g: 'shoes' }, kAim = null, moment = 0;
  const on = () => U && U.on(), ckNow = () => on() ? U.challenge : 'normal', bestKey = (g, k) => 'horseshoes-best-' + (g === 'rings' ? 'rings-' : '') + k;
  const fresh = () => ({ game, turn: 0, first: 0, score: [0, 0], th: [0, 0], inn: 0, tn: 0, items: [], cur: null, phase: 'aim', t: 0, seed: (R() * 1e6) | 0, n: 0, done: false, best: +keep.get(bestKey(game, ckNow())) || 0, ck: ckNow(), think: null, x0: 0, tot: 0, log: [] });
  const rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; meshes(); }; S = fresh(); rules();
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
    if (!U.on()) return; const two = U.who.length > 1, w = windNow(), sh = shoes(), wt = K.wind && sh ? ` · ${K.gust ? 'gusting' : 'breeze'} ${w < 0 ? '←' : '→'} ${mph(K.gust ? Math.abs(w) * 1.3 + .4 : w)} mph` : '', tag = S.ck !== 'normal' ? ` · ${K.n}${sh ? ` · ${K.ft} ft` : ''}` : '', what = sh ? 'shoe' : 'ring';
    if (!two) U.bar([{ name: U.who[0].name, big: S.done ? S.tot : S.tot + live(0), small: `${Math.max(0, TOTAL - S.n)} ${what}${TOTAL - S.n === 1 ? '' : 's'} left${S.best ? ` · best ${S.best}` : ''}${tag}${wt}` }]);
    else U.bar(U.who.map((x, i) => ({ name: x.name, big: S.score[i], small: sh ? `${SHOES - S.th[i]} left · ${live(i)} now` + (i === 0 ? tag : '') + (i === S.turn ? wt : '') : `${i === S.turn ? `${RT - S.th[i]} rings left · ${live(i)} now` : `turn ${Math.min(2, Math.floor((S.tn + (i < S.turn ? 1 : 0)) / 2) + 1)} of 2`}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : sh ? (U.touch ? 'Slide to step, then flick up underhand: harder goes farther. Curve your flick to turn the shoe so it opens on the stake.' : 'Drag sideways to step, then flick up: faster goes farther, a curved flick turns the shoe. Arrow keys and Space work too.') : (U.touch ? 'Flick a ring at the bottles: harder goes farther back. Curve your flick to spin it flat.' : 'Flick up at the bottles: faster goes farther back, a curve spins the ring flat. Arrow keys pick a bottle, Space tosses.'));
  }
  const r3 = v => Math.round(v * 1e3) / 1e3;
  const pack = b => shoes() ? [b.owner, r3(b.p[0]), r3(b.p[1]), r3(b.p[2]), Math.round(b.yaw * 100) / 100] : [b.owner, r3(b.p[0]), r3(b.p[1]), r3(b.p[2]), b.b, Math.round(b.tilt * 100) / 100, Math.round(b.tdir * 100) / 100, b.ph === 'out' ? 1 : 0];
  const unpack = x => shoes() ? { owner: x[0] ? 1 : 0, ph: 'rest', p: [+x[1] || 0, +x[2] || 0, +x[3] || ST], v: [0, 0, 0], yaw: +x[4] || 0, w: 0, tl: 0, tw: 0 } : { owner: x[0] ? 1 : 0, ph: x[7] ? 'out' : 'rest', p: [+x[1] || 0, +x[2] || 0, +x[3] || 0], v: [0, 0, 0], b: x[4] >= 0 && x[4] < BOT.length ? x[4] | 0 : -1, tilt: +x[5] || 0, tdir: +x[6] || 0, rot: 0, spin: 0 };
  const state = () => ({ who: U.who.map(w => w.name), game: S.game, turn: S.turn, first: S.first, score: S.score.slice(), th: S.th.slice(), inn: S.inn, tn: S.tn, n: S.n, seed: S.seed, items: S.items.map(pack), over: S.phase === 'over', pause: S.phase === 'inn' });
  function load(m) { S.game = m.game === 'rings' ? 'rings' : 'shoes'; S.turn = m.turn ? 1 : 0; S.first = m.first ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 999)); S.th = m.th.map(v => clamp(v | 0, 0, RT)); S.inn = m.inn | 0; S.tn = m.tn | 0; S.n = m.n | 0; S.seed = m.seed | 0; S.items = (m.items || []).slice(0, 12).map(unpack); S.cur = null; S.phase = m.over ? 'over' : m.pause ? 'inn' : 'aim'; S.t = 0; S.ck = U.challenge; rules(); bar(); if (m.over) U.say(won(S.score), 2600, true); }
  function start() { S = fresh(); rules(); drag = null; waits = null; conf = []; clods = []; hand.x = 0; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); }
  function stop() { S = fresh(); rules(); drag = null; waits = null; conf = []; }
  /** a throw: { x0, aim, L, turn } */
  function throwIt(s, from) {
    if (S.phase !== 'aim' || S.cur) return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const owner = U.on() ? S.turn : S.n % 2, b = shoes() ? toss(s, S.seed, S.inn, S.n, owner) : tossRing(s, S.seed, S.inn, S.n, owner);
    S.cur = b; S.items.push(b); S.phase = 'fly'; S.t = 0; drag = null; hand.go = 0; hand.gx = hand.x; hand.f = owner; hand.g = S.game; kAim = null; U.hint(''); snd.wake(); snd.noise(.08, 900, .18, { type: 'bandpass', to: 400, atk: .02 });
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
    S.cur = null; S.phase = 'show'; S.t = 0; const auto = !U.on(), i = auto ? 0 : S.turn; S.n++; if (auto) return; S.th[i]++; bar();
    const b = S.items[S.items.length - 1]; if (U.touch && navigator.vibrate && !me().cpu && !me().far && b && (shoes() ? ringerOf(b) : b.b >= 0)) navigator.vibrate([20, 40, 30]);
  }
  function tell() { if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); }
  function next() {
    const two = U.who.length > 1, sh = shoes(); if (!U.on()) { if (S.n >= (sh ? 4 : RT)) { S.items = []; S.n = 0; S.inn++; } S.phase = 'aim'; S.think = null; return; }
    if (S.phase === 'over') return;
    if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1000); return; }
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
    if (!two && S.n >= TOTAL) return finish();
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
    if (S.think == null) { S.think = auto ? 1.3 + R() * 1.2 : .9 + R() * .7; S.x0 = clamp(gauss() * .06, -.2, .2);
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
    if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'fly') { const sh = shoes(); acc = Math.min(acc + dt, .1); while (acc >= H) { acc -= H; for (const b of S.items) sh ? stepShoe(b, ev) : stepRing(b, ev); }
      if (S.t > .5 && !moving() || S.t > 9) { for (const b of S.items) if (b.ph !== 'rest' && b.ph !== 'out') { if (sh) { b.ph = 'rest'; b.p[2] = ST; } else if (b.ph === 'on') { const B = BOT[b.b]; b.ph = 'rest'; b.p = [B.x, B.y, B.z + restZ(K.rr - TR)]; } else { b.ph = 'rest'; } b.v = [0, 0, 0]; } settled(); } }
    else if (S.phase === 'show' && S.t > .7) next();
    else if (S.phase === 'inn' && S.t > 2.2) { if (U.guest) S.phase = 'wait'; else round(); }
  }
  // ---- the picture
  function look(m, dt) {
    const sh = shoes(), I = U.ins, on = U.on(), W = G.W, Hh = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b, up = Hh > W * 1.08;
    const pF = sh ? RM.pic(0, -PY - .1, 0) : RM.pic(0, RY0, .8), pT = sh ? RM.pic(0, BY, .9) : RM.pic(0, RY1, 1.3), pS = sh ? RM.pic(PX + .1, 0, 0) : RM.pic(.5, .12, .8), bw = pS[0] * 2;
    let s = sh ? (up ? w * .42 / bw : Math.min(w * .24 / bw, h * .36 / (pT[1] - pF[1]))) : (up ? w * .9 / bw : Math.min(w * .5 / bw, h * .62 / (pT[1] - pF[1]))); if (!on) s *= .8;
    s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); let want = t + h * (sh ? (up ? .70 : .74) : (up ? .66 : .95)) + s * pF[1];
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
      if (sh) { if (b.p[1] < CAM.eye[1] + .5) continue; const a = b.ph === 'fly' ? clamp(.45 - b.p[2] * .12, .06, .45) : .5; G.flat(b.p[0], b.p[1], .003, .1, .1, [0, 0, 0], a); }
      else if (b.ph !== 'out') { const z = b.p[1] < -.12 && b.p[1] > -.42 ? CTOP : shelfAt(b.p[1]); if (z > 0 && b.p[2] > z - .01) G.flat(b.p[0], b.p[1], z + .002, K.rr * 1.1, K.rr * 1.1, [0, 0, 0], clamp(.4 - (b.p[2] - z) * .4, .08, .4)); }
    }
    if (kAim && mine()) { const P = sh ? [kAim[0], kAim[1], .004] : [BOT[kAim[2]].x, BOT[kAim[2]].y, BOT[kAim[2]].z + TOP + .004], q = G.at(...P), r = (sh ? .08 : K.rr) * RM.s / q[3]; G.spot(q[0], q[1], r, r * (sh ? .5 : .45), [1, .8, .45], .7, 'ring'); }
    if (!sh) for (const B of BOT) if (B.wob > .05) { const q = G.at(B.x - .006, B.y - .03, B.z + TOP - .03), r = .012 * RM.s / q[3]; G.line(q[0], q[1] - r * 2.5, q[0], q[1] + r * 2.5, r * .25, r * .25, [1, .95, .85], B.wob * .8, 'line'); }
    if (moment > 0 && !sh && S.items.length) { const b = S.items[S.items.length - 1]; if (b.b >= 0) { const B = BOT[b.b], q = G.at(B.x - .004, B.y - .03, B.z + TOP + .01), e = 1 - moment, r = (.03 + .05 * Math.sin(e * Math.PI)) * RM.s / q[3]; for (const [dx, dy, l] of [[1, 0, 1], [0, 1, 1.3], [.7, .7, .45], [.7, -.7, .45]]) G.line(q[0] - dx * r * l, q[1] - dy * r * l, q[0] + dx * r * l, q[1] + dy * r * l, r * .06, r * .06, [1, .93, .78], moment, 'line'); } }
    G.flush(); G.solid();
    if (sh) G.draw(stakeM, pose([0, 0, 0], TILT), { al: 0, deep: true }); else { for (const B of BOT) G.draw(bottleM, pose([B.x, B.y, B.z], [0, 0, 0, 1]), { al: 0, deep: true }); G.draw(counterM, pose([0, -.27, .93], [0, 0, 0, 1]), { al: 0, deep: true }); }
    const last = S.items[S.items.length - 1];
    for (const b of S.items) { const hot = b === last && moment > 0, o2 = { shine: sh ? .7 : .5, tint: hot ? GOLD.map(v => mix(1, v, moment)) : undefined, emis: hot ? GOLD.map(v => v * moment * .35) : undefined };
      if (sh) { if (b.p[1] < CAM.eye[1] + .5) continue; G.draw(shoeM[b.owner || 0], pose([b.p[0], b.p[1], b.ph === 'rest' && inPit(b.p) ? b.p[2] - .002 : b.p[2]], shoeQ(b)), o2); }
      else if (b.ph !== 'out' && b.p[1] > CAM.eye[1] + .3) G.draw(ringCol(b), pose(b.p, ringQ(b)), o2); }
    for (const f of clods) { const l = Math.hypot(...f.q); G.draw(clodM, pose(f.p, f.q.map(x => x / l), f.s), { tint: f.c, shine: .05, al: clamp((1.2 - f.rest) * 3, 0, 1) }); }
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l), f.s), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    const aiming = S.phase === 'aim' && !S.cur && (mine() || U.on() && me().cpu || !U.on());
    if (aiming || hand.go < 1) {   // the next shoe or ring, in your hand at the foot of the screen; a throw sends it up and away
      const hs = aiming ? sh : hand.g !== 'rings', px = clamp(Math.min(G.W, G.H) * .22, 64, 112), fl = aiming ? 0 : ease(hand.go), d = (hs ? .2 : K.rr * 2.6) * RM.s / px * (1 + fl * 2.5), X = G.W / 2 + (aiming ? hand.x : hand.gx) * G.W * .9, Y = G.H - U.ins.b - px * .55 + hand.in * px * 1.6 - fl * G.H * .35 + (drag ? 6 : 0), r = RM.ray(X, Y), P = [0, 1, 2].map(i => CAM.eye[i] + r[i] * d), f = aiming ? (U.on() ? S.turn : S.n % 2) : hand.f;
      const q = qMul(qAxis(1, 0, 0, .95 + fl * 1.2), qAxis(0, 0, 1, (hs ? Math.PI / 2 : 0) + Math.sin(time * 1.3) * .08 + fl * 3)); G.draw(hs ? shoeM[f] : ringM[f + 2 * (S.n % 2)], pose(P, q), { shine: .6, al: clamp(1 - fl * 1.2, 0, 1) });
    }
    G.flush();
  }
  // ---- your hand: slide to step, flick up to throw; a straight flick flips the shoe end over end, a curved one turns it flat
  const y0 = () => shoes() ? -K.D : -K.rd - .42;
  const power = k => (shoes() ? K.D : K.rd + .78) * clamp(.556 + .16 * k, .3, 2.1);
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: hand.x, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(22, Math.abs(x - drag.x) * .8)) hand.x = clamp(drag.x0 + (x - drag.x) / (G.W * .9), -.38, .38); else if (drag.y - y > 22) drag.up = true;
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]); let lo = i; while (lo > 0 && now - P[lo - 1][2] < 400) lo--; if (P[lo][1] - E[1] < Math.max(30, G.H * .04)) return;
    const sh = shoes(), ty = sh ? 0 : .36, tz = sh ? 0 : 1.0, k = (P[j][1] - E[1]) / f * 1000 / G.H, Yb = G.at(0, ty, tz)[1], dxs = E[0] - P[j][0], dys = Math.max(1, P[j][1] - E[1]), Xc = clamp(E[0] + (E[1] - Yb) * dxs / dys, -G.W, 2 * G.W), x0 = hand.x, rp = RM.hit(Xc, Yb, [0, 1, 0], ty), aim = clamp(Math.atan2(rp[0] - x0, ty - y0()), -.4, .4);
    let mid = lo; while (mid < i && P[mid][1] > (P[lo][1] + E[1]) / 2) mid++; const a1 = Math.atan2(P[mid][0] - P[lo][0], P[lo][1] - P[mid][1]), a2 = Math.atan2(E[0] - P[mid][0], P[mid][1] - E[1]), bend = a2 - a1, curve = Math.abs(bend) > .12;
    throwIt({ x0, aim: aim + gauss() * .004, L: power(k) * (1 + gauss() * .008), turn: curve ? Math.sign(bend) * clamp(Math.abs(bend) / .3, .25, 2.5) : 1, flip: !curve });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  function key(e) {
    if (!mine()) return false; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], sh = shoes();
    if (d) { if (e.shiftKey) { hand.x = clamp(hand.x + d[0] * .03, -.38, .38); return true; }
      if (sh) { if (!kAim) kAim = [0, -.05]; kAim = [clamp(kAim[0] + d[0] * .02, -PX, PX), clamp(kAim[1] + d[1] * .03, -PY - 1, BY)]; }
      else { if (!kAim) kAim = [0, 0, BOT.findIndex(B => B.r === 2 && B.c === 4)]; const B = BOT[kAim[2]], r = clamp(B.r + d[1], 0, 5), row = BOT.filter(X => X.r === r), near = row.reduce((a, X) => Math.abs(X.x - B.x - d[0] * .1) < Math.abs(a.x - B.x - d[0] * .1) ? X : a, row[0]); kAim[2] = BOT.indexOf(near); }
      return true; }
    if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) { if (sh) { const a = kAim || [0, -.05], s = solve(hand.x, a[0], a[1], 1, S.seed, S.inn, S.n); throwIt({ x0: hand.x, aim: s.aim + gauss() * .006, L: s.L * (1 + gauss() * .015), turn: 1 + gauss() * .12 }); } else { const s = solveRing(hand.x, BOT[kAim ? kAim[2] : 22]); throwIt({ x0: hand.x, aim: s.aim + gauss() * .01, L: s.L * (1 + gauss() * .015), turn: 1 }); } } return true; }
    return false;
  }
  // ---- motion: lean steps, an underhand swing pitches; a twist turns the shoe
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag) return; hand.x = mix(hand.x, clamp(M.tilt[0] / 18 * .35, -.38, .38), 1 - Math.exp(-dt * 8)); }
  function swing(s) { if (!mine() || drag) return; const k = 1 + 4.2 * s.power, tw = Math.abs(s.twist) > 20; throwIt({ x0: hand.x, aim: clamp(s.side * .06 - hand.x * .05, -.3, .3), L: power(k) * (1 + gauss() * .01), turn: tw ? clamp(s.twist / 60, -2.5, 2.5) : 1, flip: !tw }); }
  return U.api({ T: { get S() { return S; }, throwIt, solve, solveRing, predict, power: k => power(k), K: () => K, party, count, game: g => U.root && (game = g, S.game = g, stop()), BOT }, state, frame(dt, m) { if (!G.size()) return; mo(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok && bbase.ok && bglow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' && !S.cur || S.phase === 'over' || S.phase === 'inn' || S.phase === 'wait' || !m.st.th[0] && !m.st.th[1] && !m.st.inn) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, stepShoe, stepRing, toss, tossRing, predict, solve, KS, BOT, setK: k => { K = KS[k]; } };
})();
if (typeof module !== 'undefined') module.exports = Horseshoes;
