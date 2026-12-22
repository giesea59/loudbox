'use strict';
/* Cornhole on a backyard lawn at night, under festoon lights. games/cornhole-base.jpg is the rendered yard with its board,
   cornhole-glow.jpg its lights alone, cornhole-near.jpg the board close up, cornhole-mask.jpg where the board's paint goes.
   The bags are live: they fly, flop onto the board, slide, push each other and drop through the hole. Four bags a player a round,
   three for the hole, one on the board, the difference scores, first to 21. Against the computer, two people taking turns, a friend
   on their phone, or alone: 21 in as few bags as you can. Needs games/parlor.js. x right, y away, z up; meters, as in
   loudbox-2/games3d/cornhole.py. Four odd modes play on the same board: a gopher in the hole, a second board balanced on a log, a
   board that kicks its bags uphill on the beat, and giant bags that shove. On the board a bag lives in the board's own frame: u across (= x), s up the slope from its middle. */
const Cornhole = (() => {
const { clamp, mix, ease, V, pose, qMul, qTurn, qAxis, qRot, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, GR = 9.81, H = 1 / 240;
const BW = .305, BL = .61, HF = .10, HB = .31, TH = Math.asin((HB - HF) / (2 * BL)), CT = Math.cos(TH), STH = Math.sin(TH), O = [0, 0, (HF + HB) / 2], DV = [0, CT, STH], NB = [0, -STH, CT];
const HV = .38, HR = .0762, BAG = .075, PAIR = .132, FRONT = O[1] - BL * CT, BACK = O[1] + BL * CT, Z0 = .95, BAGS = 4;
let WIN = 21;
const CAM = { eye: [0, -9, 3], at: [0, 0, .9], up: [0, 0, 1], tx: .34, ty: .34 }, NEAR = [0.3079, 0.23809, 0.38421, 0.50366], QB = qAxis(1, 0, 0, TH);
/* the challenge, for everyone throwing: how far (D, to the front of the board), how the board grips a bag (mu, kap: how much of its
   speed a bag keeps as it lands), how wide the hole takes a bag, and the wind (a breeze that holds for a round, or gusts) */
const KS = [{ n: 'Easy', D: 5.5, ft: 18, mu: .46, kap: .28, hole: 1.25, wind: 0, gust: 0 }, { n: 'Normal', D: 6.4, ft: 21, mu: .36, kap: .32, hole: 1, wind: 0, gust: 0 },
  { n: 'Hard', D: 7.3, ft: 24, mu: .28, kap: .36, hole: .95, wind: 1.0, gust: 0 }, { n: 'Pro', D: 8.23, ft: 27, mu: .23, kap: .38, hole: .88, wind: 1.3, gust: 1 }];
let K = KS[1], BS = 1;   /* BS: how big the bags are (giant ones in Big bags) */
const BD = { lift: 0, roll: 0 };   /* the board you throw at: how far it's raised off the painted one, and how far it leans (+ is right side down) */
const MODES = [['classic', 'Cornhole', 'Three in the hole, one on the board, the difference counts. First to 21'], ['gopher', 'Gopher', 'He lives in the hole and steals bags off the board. Bonk him for 4', 'here'], ['tip', 'Balancing act', 'The board sits on a log. Too much on one side and it all slides off', 'here'], ['hop', 'Jumping board', 'It kicks on the beat, and every bag hops uphill. Some hop right in', 'here'], ['big', 'Big bags', 'Too big for the hole. They stay all game, so shove theirs off']];
const HOW = { goal: 'Toss bags at the board. A bag in the hole is 3 points, a bag still on the board is 1. Only the difference in a round counts, and 21 wins.',
  keys: [['← → ↑ ↓', 'Pick the spot where the bag should stop'], ['Hold Space', 'Swing your arm. Let go while the bar is in the gold'], ['A D', 'Step left or right']],
  mouse: [['Point', 'Pick the spot where the bag should stop'], ['Hold and let go', 'Swing, then toss when the bar is in the gold']],
  touch: [['Flick up', 'Toss. A harder flick goes farther', 'flick'], ['Slide sideways', 'Step left or right', 'drag'], ['Curve your flick', 'Spin the bag, so it lands flat and slides', 'curve']],
  tips: ['Bags slide up the board. The gold already counts on that.', 'A bag short of the hole is a good blocker, and your next one can push it in.', 'On Hard and Pro there’s wind. The gold takes it into account; a flick has to allow for it.'] };
const LV = { easy: [.42, .030], normal: [.20, .014], hard: [.13, .010], auto: [.16, .012] }, gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.17) * 43758.5453; return s - Math.floor(s); };
const onB = (u, s, w) => { const c = Math.cos(BD.roll), n = Math.sin(BD.roll), W = w * c - u * n + BD.lift; return [u * c + w * n, O[1] + s * CT - W * STH, O[2] + s * STH + W * CT]; };
const toB = p => { const d = V.sub(p, O), c = Math.cos(BD.roll), n = Math.sin(BD.roll), W = V.dot(d, NB) - BD.lift; return [d[0] * c - W * n, V.dot(d, DV), d[0] * n + W * c]; };
const wy0 = () => FRONT - K.D;
/** the wind across the lane at time t of a bag's flight, in m/s (+ to the right): the same on every phone for the same bag */
const breeze = (seed, inn, n) => { const a = hash(seed, K.gust ? n * 7 + inn : inn); return K.wind * (a < .5 ? -1 : 1) * (.45 + 1.1 * Math.abs(a * 2 - 1)); };
function wind(seed, inn, n, t) { if (!K.wind) return 0; const b = hash(seed + 3, inn * 5 + n), base = breeze(seed, inn, n); return K.gust ? base * (1 + .55 * Math.sin(t * 2.3 + b * 6.28)) + .6 * Math.sin(t * 5.3 + b * 20) : base; }
const mph = w => Math.round(Math.abs(w) * 2.237);

/** one step of one bag. ev(kind, strength) for sounds */
function step(b, ev) {
  if (b.ph === 'fly') {
    b.ft += H; const w = wind(b.seed, b.inn, b.n, b.ft); b.v[0] += (w - b.v[0]) * .45 * H; b.v[2] -= GR * H; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * H;
    b.yaw += b.spin * H; b.tum += b.tw * H;
    if (!b.off) { const c = toB(b.p); if (c[2] <= .014 && Math.abs(c[0]) <= BW && Math.abs(c[1]) <= BL && V.dot(b.v, NB) < 0) return land(b, c, ev); if (c[2] < .014 && c[2] > -.12 && Math.abs(c[0]) < BW + .04 && Math.abs(c[1]) < BL + .04) { b.off = true; b.v = [b.v[0] * .2, -Math.abs(b.v[1]) * .15, Math.min(b.v[2], 0)]; ev('edge', .6); } }
    if (b.p[2] <= .015) { b.ph = 'ground'; b.p[2] = .015; b.v = [b.v[0] * .25, b.v[1] * .25, 0]; ev('grass', clamp(Math.abs(b.v[1]) + .5, 0, 1)); out(b); }
    return;
  }
  if (b.ph === 'board' && b.vw != null) {   // hopping: in the air above the board for a moment
    b.vw -= GR * H; b.w += b.vw * H; b.u += b.vu * H; b.s += b.vs * H; b.yaw += b.spin * H; if (b.w <= 0) { b.w = 0; b.vw = null; ev('board', .15); }
    if (Math.abs(b.u) > BW + .02 || Math.abs(b.s) > BL + .02) { b.p = onB(b.u, b.s, .01 + b.w); b.ph = 'fly'; b.off = true; b.v = [b.vu, b.vs * CT, b.vs * STH + (b.vw || 0)]; b.vw = null; b.w = 0; } return;
  }
  if (b.ph === 'steal') { b.t += H; if (b.t > .5) b.ph = 'gone'; return; }
  if (b.ph === 'board') {
    const sp = Math.hypot(b.vu, b.vs); if (b.rest && sp === 0) return;
    if (sp > .012) { const f = K.mu * GR * CT, au = -f * b.vu / sp + GR * Math.sin(BD.roll), as = -f * b.vs / sp - GR * STH, nu = b.vu + au * H, ns = b.vs + as * H; if (nu * b.vu + ns * b.vs <= 0 && Math.hypot(nu, ns) < .4) { b.vu = 0; b.vs = 0; } else { b.vu = nu; b.vs = ns; } b.vu += b.spin * .0016 * b.vs; b.spin *= Math.exp(-H * 3); b.yaw += b.spin * H; }
    else if (BD.roll && Math.hypot(STH, Math.sin(BD.roll)) > K.mu * CT) { b.vu += GR * Math.sin(BD.roll) * H * 4; b.vs -= GR * STH * H * 4; }   /* the board leans too far for it to stay */
    else { b.vu = 0; b.vs = 0; b.rest = true; return; }
    b.rest = false; b.u += b.vu * H; b.s += b.vs * H; b.slid += sp * H;
    const d = Math.hypot(b.u, b.s - HV), rh = HR * K.hole; if (d < rh * .55 || d < rh && sp < 2.4) { b.ph = 'drop'; b.t = 0; b.du = b.u; b.ds = b.s; ev('hole', 1); return; }
    if (Math.abs(b.u) > BW + .02 || Math.abs(b.s) > BL + .02) { b.ph = 'fly'; b.off = true; b.p = onB(b.u, b.s, .01); b.v = [b.vu, b.vs * CT, b.vs * STH]; ev('edge', .3); }
    return;
  }
  if (b.ph === 'drop') { b.t += H; if (b.t > .42) b.ph = 'in'; return; }
  if (b.ph === 'ground') { const f = Math.exp(-H * 9); b.v[0] *= f; b.v[1] *= f; b.p[0] += b.v[0] * H; b.p[1] += b.v[1] * H; out(b); }
}
function out(b) {   // a bag on the grass is never under the board
  const g = BAG * BS; if (Math.abs(b.p[0]) < BW + g && b.p[1] > FRONT - g && b.p[1] < BACK + g) { const dx = BW + g - Math.abs(b.p[0]), dyf = b.p[1] - (FRONT - g), dyb = BACK + g - b.p[1], m = Math.min(dx, dyf, dyb); if (m === dx) b.p[0] = Math.sign(b.p[0] || 1) * (BW + g); else if (m === dyf) b.p[1] = FRONT - g; else b.p[1] = BACK + g; }
}
function land(b, c, ev) {
  const vn = V.dot(b.v, NB), vs = V.dot(b.v, DV), flat = Math.abs(b.spin) > 4, kap = K.kap * (flat ? 1 : .82 + .3 * b.flop);
  b.ph = 'board'; b.u = c[0]; b.s = c[1]; b.vu = b.v[0] * kap + (flat ? 0 : (b.flop - .5) * .5); b.vs = vs * kap; b.rest = false; b.slid = 0; b.tum = 0; ev('board', clamp(-vn / 6, .2, 1));
  if (Math.hypot(b.u, b.s - HV) < HR * K.hole * .62) { b.ph = 'drop'; b.t = 0; b.du = b.u; b.ds = b.s; b.swish = true; ev('swish', 1); }
}
/** the bags on the board shove each other: equal weights, a soft knock */
function knock(L, ev) {
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.ph !== 'board' || b.ph !== 'board') continue; const du = b.u - a.u, ds = b.s - a.s, d = Math.hypot(du, ds); if (d >= PAIR * BS || d < 1e-6) continue;
    const nu = du / d, ns = ds / d, push = (PAIR * BS - d) / 2; a.u -= nu * push; a.s -= ns * push; b.u += nu * push; b.s += ns * push; const vr = (b.vu - a.vu) * nu + (b.vs - a.vs) * ns;
    if (vr < 0) { const j2 = -(1 + (BS > 1 ? .55 : .3)) * vr / 2; a.vu -= j2 * nu; a.vs -= j2 * ns; b.vu += j2 * nu; b.vs += j2 * ns; a.rest = b.rest = false; if (-vr > .25) ev('knock', clamp(-vr / 2, .2, 1)); }
  }
}
/** a new bag leaving the hand: x0 across, aim (radians to the right), L how far (meters, to where it comes down at board height), spin */
function toss(s, seed, inn, n, owner) {
  const E = 40 * Math.PI / 180, L = clamp(s.L, 1.5, 13), ce = Math.cos(E), v = Math.sqrt(GR * L * L / (2 * ce * ce * Math.max(.2, Z0 - .3 + L * Math.tan(E)))), vh = v * ce, a = clamp(s.aim, -.3, .3);
  return { ph: 'fly', p: [clamp(s.x0, -.4, .4), wy0(), Z0], v: [vh * Math.sin(a), vh * Math.cos(a), v * Math.sin(E)], spin: clamp(s.spin, -16, 16), yaw: hash(seed, n) * 3, tum: 0, tw: Math.abs(s.spin) > 4 ? 0 : 2.5 + 3 * hash(seed + 1, n), flop: hash(seed + 2, n * 3 + inn), ft: 0, seed, inn, n, owner, off: false };
}
/** where a toss comes to rest on an empty board: for the computer, and for aiming with keys */
function predict(s, seed, inn, n) { const b = toss(s, seed, inn, n, 0); for (let i = 0; i < 2400; i++) { step(b, () => {}); if (b.ph === 'in' || b.ph === 'drop') return { u: 0, s: HV, ph: 'in', b }; if (b.ph === 'ground' && Math.hypot(b.v[0], b.v[1]) < .01 || b.ph === 'board' && b.rest) break; } const c = b.ph === 'ground' ? toB(b.p) : [b.u, b.s]; return { u: c[0], s: c[1], ph: b.ph, b }; }
function solve(x0, ut, st, spin, seed, inn, n) {   // the aim and length that bring a bag to rest at (ut, st) on the board
  let aim = Math.atan2(ut - x0, O[1] + st * CT - wy0()), lo = 1.5, hi = 13, L = 7;
  for (let k = 0; k < 3; k++) { lo = 1.5; hi = 13; for (let i = 0; i < 18; i++) { L = (lo + hi) / 2; const r = predict({ x0, aim, L, spin }, seed, inn, n); if (r.ph === 'in' && st === HV) break; const sv = r.ph === 'ground' ? (r.b.p[1] > O[1] ? BL + 1 : -BL - 1) : r.s; if (sv < st) lo = L; else hi = L; } const r = predict({ x0, aim, L, spin }, seed, inn, n), uu = r.ph === 'in' ? ut : r.ph === 'board' ? r.u : r.b.p[0]; aim += clamp((ut - uu) / (Math.abs(O[1] - wy0()) + 1), -.05, .05); }
  return { x0, aim, L, spin };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'cornhole', short: q => { WIN = q ? 7 : 21; }, name: 'Cornhole', modes: MODES, how: HOW, practice: 'Practice, no limit', challenge: 'Easy is a sticky board, a forgiving hole and an 18-foot toss; Hard is slicker, farther and breezy; Pro is slick, gusty and the full 27 feet.', onChallenge: () => bar(),
    looksTitle: 'Board paint', looks: [['Natural pine', '#C9A06A', '#2B2622'], ['Charcoal', '#2A2B30', '#D8B35E'], ['Sage', '#7D8F6B', '#F0E5CB'], ['Sand', '#D9C49C', '#2F4F40'], ['Plum', '#4B2C42', '#E9C87C'], ['Slate', '#4C5664', '#F1E7D3'], ['Mint', '#9DC6B1', '#3C302A'], ['Cream', '#E8DFC8', '#A9412F']],
    motion: 'Lean the phone to step left or right, then swing it up underhand to toss: harder goes farther. Twist as you swing to spin the bag.', swing: s => swing(s),
    cpu: 'Against the computer, first to 21:', solo: 'By yourself: 21 points in as few bags as you can', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F4ECDD', pt2: '#C9BA9C', pbg: '15,18,22', pac: '#F2A63C', pon: '#1E1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2 && odd()) return `<p>${S.score[0]} points${S.score[0] >= S.best && S.score[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`; if (U.who.length < 2) return S.done ? `<p>21 points in ${S.used} bags${S.used <= S.best ? ', your best yet' : `. Your best is ${S.best} bags`}.</p>` : ''; const t = S.score; return `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.cornhole .pl small{font-variant-numeric:tabular-nums}.cornhole .say{--sy:27%}.cornhole .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'cornhole-base.jpg'), glow = G.texture(B + 'cornhole-glow.jpg'), mask = G.texture(B + 'cornhole-mask.jpg'), near = G.texture(B + 'cornhole-near.jpg');
  /* a bag: duck canvas round a pillow of corn, a stitched seam all round; puffed up in the air, slumped on the board */
  const FAB = [[.36, .03, .02], [.026, .07, .26], [.36, .24, .05], [.05, .19, .09]];
  function pillow(c, top, bot, spread, droop) {
    const a = [], n = [], cc = [], ix = [], N = 16, P = [];
    for (const side of [1, -1]) { const b0 = a.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const s = i / N * 2 - 1, t = j / N * 2 - 1, e = Math.pow(Math.max(0, (1 - s ** 6) * (1 - t ** 6)), .45), x = s * BAG * spread * (1 - .08 * (1 - t * t)), y = t * BAG * spread * (1 - .08 * (1 - s * s)), lump = 1 + .08 * Math.sin(s * 5.1 + t * 3.7) * e, z = (side > 0 ? top * e * lump : -bot * e) - droop * (s * s * t * t), seam = e < .3 ? .5 + .5 * e / .3 : 1, wv = .9 + .1 * hash(i * 3 + (side > 0 ? 0 : 50), j); a.push(x, y, z); cc.push(c[0] * seam * wv, c[1] * seam * wv, c[2] * seam * wv, .9); P.push([x, y, z]); }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = b0 + i * (N + 1) + j, q = p + N + 1; if (side > 0) ix.push(p, q, p + 1, p + 1, q, q + 1); else ix.push(p, p + 1, q, p + 1, q + 1, q); } }
    const nn = P.map(() => [0, 0, 0]); for (let k = 0; k < ix.length; k += 3) { const [i, j, l] = [ix[k], ix[k + 1], ix[k + 2]], f = V.cross(V.sub(P[j], P[i]), V.sub(P[l], P[i])); for (const m of [i, j, l]) for (let d = 0; d < 3; d++) nn[m][d] += f[d]; } for (const v of nn) n.push(...V.norm(v));
    return { a, n, c: cc, i: ix };
  }
  const bagF = FAB.map(c => G.mesh(pillow(c, .027, .024, 1, 0))), bagR = FAB.map(c => G.mesh(pillow(c, .022, .002, 1.05, .006)));
  const confM = G.mesh(crate(.02, .0008, .013, [1, 1, 1, .6])), CONF = [[.85, .12, .08], [.95, .72, .15], [.92, .88, .80], [.15, .55, .25], [.20, .40, .85], [.85, .35, .65]];
  /* what stands in front of a bag going down the hole, or behind the board: its top with the hole cut, its front and sides */
  const boardM = G.mesh((() => { const a = [], n = [], c = [], ix = [], N = 48, du = 2 * BW / N, ds = 2 * BL / N, quad = (p0, p1, p2, p3) => { const b = a.length / 3; for (const p of [p0, p1, p2, p3]) { a.push(...p); n.push(0, 0, 1); c.push(0, 0, 0, 1); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = -BW + (i + .5) * du, s = -BL + (j + .5) * ds; if (Math.hypot(u, s - HV) < HR) continue; quad([-BW + i * du, -BL + j * ds, 0], [-BW + (i + 1) * du, -BL + j * ds, 0], [-BW + i * du, -BL + (j + 1) * ds, 0], [-BW + (i + 1) * du, -BL + (j + 1) * ds, 0]); }
    quad([-BW, -BL, -.11], [BW, -BL, -.11], [-BW, -BL, 0], [BW, -BL, 0]); quad([-BW, BL, -.33], [BW, BL, -.33], [-BW, BL, 0], [BW, BL, 0]); for (const x of [-BW, BW]) quad([x, -BL, -.11], [x, BL, -.33], [x, -BL, 0], [x, BL, 0]); return { a, n, c, i: ix }; })());
  let time = 0, flash = 0, drag = null, waits = null, conf = [], lastDrop = -9, lastSink = -9, cy = null, acc = 0, hand = { x: 0, go: 1, gx: 0, f: 0, in: 0, was: false }, kAim = null, mp = null, HZ = null, KH = new Set();
  const fresh = () => ({ turn: 0, first: 0, score: [0, 0], th: [0, 0], inn: 0, bags: [], cur: null, phase: 'aim', t: 0, seed: (R() * 1e6) | 0, n: 0, used: 0, done: false, made: 0, run: 0, top: 0, bon: [0, 0], best: best(on() ? U.challenge : 'normal'), ck: on() ? U.challenge : 'normal', think: null, x0: 0, tot: 0, log: [] }), on = () => U && U.on(), md = () => on() ? U.run : 'classic', odd = () => md() !== 'classic', per = () => md() === 'big' ? 6 : BAGS, ROUNDS = () => md() === 'big' ? 1 : 3;
  const best = k => +keep.get('cornhole-best-' + (odd() ? md() + '-' : '') + k) || 0, rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; const m = md(), h = odd() ? U.ch() : 0; BD.lift = m === 'tip' ? .157 : 0; BD.roll = 0; BS = m === 'big' ? 1.85 : 1; if (m === 'tip') K = { ...K, mu: .27 - .012 * h }; if (m === 'big') K = { ...K, mu: .31 - .012 * h, kap: .34, hole: 0 }; if (m === 'hop') K = { ...K, mu: .4, hole: K.hole * 1.12 }; }; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !S.cur && !me().cpu && !me().far && !U.open();
  const live = p => S.bags.reduce((t, b) => t + (b.owner !== p ? 0 : b.ph === 'in' || b.ph === 'drop' ? 3 : b.ph === 'board' ? 1 : 0), 0);
  const windNow = () => K.wind ? breeze(S.seed, S.inn, S.n) : 0;
  function bar() {
    if (!U.on()) return; if (odd()) return oddBar(); if (U.free) { U.bar([{ name: U.who[0].name, big: S.made, small: `${S.made} of ${S.n} in the hole${S.top > 1 ? `, best run ${S.top}` : ''} · ${live(0)} up now` + (S.ck !== 'normal' ? ` · ${K.n}` : '') }]); hint(); return; } const two = U.who.length > 1, w = windNow(), wt = K.wind ? ` · ${K.gust ? 'gusting' : 'breeze'} ${w < 0 ? '←' : '→'} ${mph(K.gust ? Math.abs(w) * 1.3 + .4 : w)} mph` : '', tag = S.ck !== 'normal' ? ` · ${K.n} · ${K.ft} ft` : '';
    if (!two) U.bar([{ name: U.who[0].name, big: S.done ? S.tot : S.tot + live(0), small: `${S.n} bag${S.n === 1 ? "" : "s"}${S.best ? ` · best ${S.best}` : ''}${tag}${wt}` }]);
    else U.bar(U.who.map((x, i) => ({ name: x.name, big: S.score[i], small: `${BAGS - S.th[i]} bag${BAGS - S.th[i] === 1 ? "" : "s"} left · ${live(i)} now` + (i === 0 ? tag : '') + (i === S.turn ? wt : ''), on: i === S.turn && S.phase !== 'over' })));
    hint();
  }
  function hint() {
    U.hint(S.phase !== 'aim' || S.n > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : U.touch ? 'Slide to step left or right, then flick up toward the board: harder goes farther. Curve your flick to spin the bag flat.' : U.hm ? 'Point at the spot you want. Hold the button or Space, and let go in the gold.' : 'Drag sideways to step, then flick up toward the board: faster goes farther.');
  }
  const pack = b => [b.owner, Math.round(b.u * 1e4) / 1e4, Math.round(b.s * 1e4) / 1e4, b.ph === 'board' ? 1 : b.ph === 'in' || b.ph === 'drop' ? 2 : 3, Math.round((b.yaw || 0) * 100) / 100, b.ph === 'ground' ? Math.round(b.p[0] * 1e3) / 1e3 : 0, b.ph === 'ground' ? Math.round(b.p[1] * 1e3) / 1e3 : 0];
  const unpack = x => { const b = { owner: x[0] ? 1 : 0, u: +x[1] || 0, s: +x[2] || 0, yaw: +x[4] || 0, vu: 0, vs: 0, spin: 0, rest: true, ph: ['board', 'board', 'in', 'ground'][x[3] | 0] || 'board', p: [+x[5] || 0, +x[6] || 0, .015], v: [0, 0, 0] }; return b; };
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, first: S.first, score: S.score.slice(), th: S.th.slice(), inn: S.inn, n: S.n, seed: S.seed, bags: S.bags.map(pack), over: S.phase === 'over', pause: S.phase === 'inn' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.first = m.first ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 99)); S.th = m.th.map(v => clamp(v | 0, 0, per())); S.inn = m.inn | 0; S.n = m.n | 0; S.seed = m.seed | 0; S.bags = (m.bags || []).slice(0, per() * 2).map(unpack); S.cur = null; S.phase = m.over ? 'over' : m.pause ? 'inn' : 'aim'; S.t = 0; S.ck = U.challenge; rules(); bar(); if (m.over) U.say(won(S.score), 3000, true); }
  function start() { S = fresh(); rules(); drag = null; waits = null; conf = []; hand.x = 0; HZ = null; kAim = null; oddStart(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); else if (odd()) U.say(U.modeName(), 1200); }
  function stop() { S = fresh(); rules(); drag = null; waits = null; conf = []; }
  /** a toss: { x0, aim, L, spin } */
  function throwIt(s, from) {
    if (S.phase !== 'aim' || S.cur) return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const owner = U.on() ? S.turn : S.n % 2, b = toss(s, S.seed, S.inn, S.n, owner);
    S.cur = b; S.bags.push(b); S.phase = 'fly'; S.t = 0; drag = null; hand.go = 0; hand.gx = hand.x; hand.f = owner; hand.pw = 0; U.hint(''); snd.wake(); snd.noise(.10, 700, .22, { type: 'bandpass', to: 300, atk: .03 }); if (U.on() && Math.abs(b.spin) > 4 && !me().cpu && !me().far) U.say('Spin', 600);
  }
  function ev(k, g) {
    if (k === 'board') { snd.noise(.34 * g + .05, 260, .12, { type: 'lowpass', to: 90 }); snd.tone(.12 * g, 120, .12, { to: 70 }); }
    else if (k === 'grass') snd.noise(.10 * g + .02, 500, .09, { type: 'lowpass', to: 200 });
    else if (k === 'knock') snd.noise(.16 * g, 420, .07, { type: 'lowpass', to: 150 });
    else if (k === 'edge') snd.noise(.2 * g, 900, .05, { type: 'lowpass', to: 300 });
    else if (k === 'hole' || k === 'swish') { snd.noise(.22, 180, .32, { type: 'lowpass', to: 60, atk: .04, at: .12 }); snd.tone(.16, 98, .3, { to: 60, at: .14 }); lastSink = time; if (time - lastDrop < 1.6) party(); if (k === 'swish' && U.on()) setTimeout(() => U.say('Swish!', 900, true), 150); }
  }
  function party() { if (flash > 1.2) return; flash = 1.6; if (U.on()) U.say('On the drop!', 1300, true); for (let j = 0; j < 4; j++) snd.tone(.10, 392 * Math.pow(2, [0, 4, 7, 12][j] / 12), .5, { at: .05 + j * .06, type: 'triangle' }); snd.noise(.16, 2400, .6, { type: 'highpass', atk: .08 });
    for (let i = 0; i < 80; i++) { const a = R() * 6.2832, v = .5 + R() * 1.6; conf.push({ p: [(R() - .5) * .8, (R() - .5) * .6, 1.7 + R() * .5], v: [Math.cos(a) * v, Math.sin(a) * v * .6 - .2, .4 + R() * 1.2], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 16, (R() - .5) * 16, (R() - .5) * 16], c: CONF[i % CONF.length], t: 0, f: R() * 6 }); } }
  const moving = () => S.bags.some(b => b.ph === 'fly' || b.ph === 'drop' || b.ph === 'board' && !b.rest || b.ph === 'ground' && Math.hypot(b.v[0], b.v[1]) > .02);
  function settled() {   // the bag has stopped: count, then the next bag, round or game
    S.cur = null; S.phase = 'show'; S.t = 0; const auto = !U.on(), i = auto ? 0 : S.turn; S.n++;
    if (auto) return;
    S.th[i]++; const two = U.who.length > 1; if (odd()) { bar(); return; } if (U.free) { const b = S.bags[S.bags.length - 1]; if (b && b.ph === 'in') { S.made++; S.top = Math.max(S.top, ++S.run); } else S.run = 0; }
    if (!two && !U.free) { S.used = S.n; if (S.tot + live(0) >= WIN && !S.done) { S.done = true; S.phase = 'over'; S.tot += live(0); if (!S.best || S.used < S.best) { S.best = S.used; keep.set('cornhole-best-' + S.ck, S.best); } bar(); U.say(`21 in ${S.used} bags`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1400); } }
    bar(); if (U.touch && navigator.vibrate && !me().cpu && !me().far) { const b = S.bags[S.bags.length - 1]; if (b && (b.ph === 'in' || b.ph === 'drop')) navigator.vibrate([20, 40, 30]); }
  }
  function next() {
    const two = U.who.length > 1; if (!U.on()) { if (S.n >= 8) { S.bags = []; S.n = 0; S.inn++; } S.phase = 'aim'; S.think = null; return; }
    if (S.phase === 'over') return;
    if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1000); return; }
    const end = two ? S.th[0] >= per() && S.th[1] >= per() : S.th[0] >= per(); if (end && odd()) return oddEnd();
    if (end) { S.phase = 'inn'; S.t = 0; const a = live(0), b = two ? live(1) : 0;
      if (two) { const d = a - b, w = d > 0 ? 0 : 1; if (d) { S.score[w] += Math.abs(d); S.first = w; } U.say(d ? `${U.who[w].you ? 'You' : U.who[w].name} +${Math.abs(d)}` : `${a} to ${b}, a wash`, 1700, true); S.log.push([a, b]); }
      else U.say(`${a} this round`, 1300);
      bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); return; }
    if (two) S.turn = S.th[0] + S.th[1] === 0 ? S.first : 1 - S.turn; S.phase = 'aim'; S.think = null; S.x0 = 0; if (!me().cpu) hand.x = 0; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); if (two && !U.net) U.say(me().cpu ? me().name : me().you ? 'Your turn' : me().name, 800);
  }
  function round() {   // after the round's count: clear the board, or the game is won
    if (odd()) return oddRound();
    const two = U.who.length > 1, t = S.score; if (two && (t[0] >= WIN || t[1] >= WIN) && t[0] !== t[1]) { S.phase = 'over'; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); U.say(won(t), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700); return; }
    if (!two) S.tot += live(0); S.bags = []; S.th = [0, 0]; S.inn++; S.turn = S.first; S.phase = 'aim'; S.think = null; S.x0 = 0; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); if (two) U.say(`Round ${S.inn + 1}`, 900);
  }
  function cpu(m, dt) {   // the computer picks where its bag should stop, works out the toss, then throws a little off it
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level] || LV.normal; if (S.think == null) { S.think = auto ? 1.3 + R() * 1.2 : .9 + R() * .7; const block = S.bags.some(b => b.ph === 'board' && Math.abs(b.u) < .1 && b.s > HV - .32 && b.s < HV - .05), ux = block && R() < .6 ? (R() < .5 ? -1 : 1) * (.09 + R() * .03) : (R() - .5) * .02; S.x0 = clamp(gauss() * .08, -.25, .25); if (odd()) { S.plan = oddPlan(); return; } S.plan = solve(S.x0, ux, HV, 9 * (R() < .5 ? -1 : 1), S.seed, S.inn, S.n); }
    S.think -= dt; hand.x = mix(hand.x, S.x0, 1 - Math.exp(-dt * 4)); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null; const p = S.plan, wk = K.wind ? 1 + .4 * K.gust : 1;
    throwIt({ x0: p.x0, aim: p.aim + gauss() * e[1] * wk, L: p.L * (1 + gauss() * e[0] / 7), spin: auto || U.level !== 'easy' || R() < .6 ? p.spin : 0 });
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); if (m.onDrop) { lastDrop = time; if (time - lastSink < .8) party(); }
    if (KH.size && mine()) hand.x = clamp(hand.x + ((KH.has('d') ? 1 : 0) - (KH.has('a') ? 1 : 0)) * dt * .5, -.38, .38); if (mp && mine()) aimAt(mp[0], mp[1]);
    hand.go = Math.min(1, hand.go + dt * 5); const aim = S.phase === 'aim' && !S.cur; if (aim && !hand.was) hand.in = 1; hand.was = aim; hand.in = Math.max(0, hand.in - dt * 3.5); for (const f of conf) { f.t += dt; f.v[2] -= 3.0 * dt; const dr = Math.exp(-dt * 2.2); for (let k = 0; k < 3; k++) { f.v[k] *= dr; f.p[k] += f.v[k] * dt; } f.p[0] += Math.sin(f.t * 6 + f.f) * .12 * dt; const w = Math.hypot(...f.w), a = w * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / w, f.w[1] / w, f.w[2] / w, a), f.q); } conf = conf.filter(f => f.t < 5 && f.p[2] > .01);
    if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'fly' || odd() && S.phase !== 'over' && S.phase !== 'inn') { acc = Math.min(acc + dt, .1); while (acc >= H) { acc -= H; for (const b of S.bags) step(b, ev); knock(S.bags, ev); if (odd()) oddStep(); } if (odd()) oddTick(dt, m); }
    if (S.phase === 'fly' && odd()) { const c = S.cur; if (S.t > .5 && c && c.ph !== 'fly' && c.ph !== 'drop' && (c.rest || c.ph !== 'board' || S.t > 2.2) || S.t > 5) { if (c && c.ph === 'drop') c.ph = 'in'; settled(); } }
    else if (S.phase === 'fly') { if (S.t > .5 && !moving() || S.t > 9) { for (const b of S.bags) if (b.ph === 'drop') b.ph = 'in'; else if (b.ph === 'fly') { b.ph = 'ground'; b.p[2] = .015; b.v = [0, 0, 0]; out(b); } else if (b.ph === 'board') { b.vu = b.vs = 0; b.rest = true; } settled(); } }
    else if (S.phase === 'show' && S.t > .7) next();
    else if (S.phase === 'inn' && S.t > 2.2) { if (U.guest) S.phase = 'wait'; else round(); }
  }
  // ---- the picture
  const pF = RM.pic(...onB(0, -BL, -.12)), pT = RM.pic(...onB(0, BL, .12)), pS = RM.pic(BW, O[1], O[2]), pAir = RM.pic(0, -3.2, 2.75);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, Hh = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b, up = Hh > W * 1.08, bw = pS[0] * 2;
    let s = up ? w * .38 / bw : Math.min(w * .2 / bw, h * .42 / (pT[1] - pF[1])); if (!on) s *= .75;
    if (odd()) s *= 1.12; s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); let want = t + h * (up ? .80 : .76) + s * pF[1];
    const c = S.cur; if (c && c.ph === 'fly' && !c.off) { const q = RM.pic(...c.p); if (q[1] > pF[1]) want = Math.max(want, t + h * .16 + s * q[1]); }
    cy = cy == null ? want : mix(cy, want, 1 - Math.exp(-(dt || .016) * 5)); const cx = I.l + w / 2; RM.look(s * (1 + .002 * (m.kick || 0)), clamp(cx, W - s * CAM.tx, s * CAM.tx), clamp(cy, Hh - s * CAM.ty, s * CAM.ty), 0);
  }
  const fabOf = b => b.owner || 0;
  function drawBag(b) {
    const f = fabOf(b), qy = qAxis(0, 0, 1, b.yaw || 0), QR = BD.roll ? qMul(QB, qAxis(0, 1, 0, BD.roll)) : QB; if (b.ph === 'gone') return;
    if (b.ph === 'fly') { const q = qMul(qAxis(1, 0, 0, b.tum), qy); G.draw(bagF[f], pose(b.p, q, BS), { shine: .35 }); return; }
    if (b.ph === 'board') { if (b.w > 0) { G.draw(bagF[f], pose(onB(b.u, b.s, .02 + b.w), qMul(QR, qMul(qAxis(1, 0, 0, b.w * 3), qy))), { shine: .35 }); return; } const d = Math.hypot(b.u, b.s - HV), lip = d < HR + BAG * .7 && d > HR * K.hole * .5 ? clamp((HR + BAG * .7 - d) / BAG, 0, 1) * .45 : 0, tilt = lip ? qAxis(-(b.s - HV) / (d || 1), b.u / (d || 1), 0, lip) : [0, 0, 0, 1]; const over = clamp((Math.max(Math.abs(b.u) - BW, Math.abs(b.s) - BL) + BAG * BS) / (BAG * BS), 0, 1) * (BS > 1 ? .10 : 0); G.draw(bagR[f], pose(onB(b.u, b.s, .005 - lip * .02), qMul(QR, qMul(over ? qMul(tilt, Math.abs(b.u) - BW > Math.abs(b.s) - BL ? qAxis(0, 1, 0, Math.sign(b.u) * over) : qAxis(1, 0, 0, -Math.sign(b.s) * over)) : tilt, qy)), BS), { shine: .35 }); return; }
    if (b.ph === 'drop' || b.ph === 'steal') { const k = clamp(b.t / .12, 0, 1), sink = ease(clamp(b.t / .42, 0, 1)); G.draw(bagF[f], pose(onB(mix(b.du, 0, k), mix(b.ds, HV, k), .005 - (BD.lift ? .13 : .26) * sink), qMul(QR, qMul(qAxis(1, 0, 0, sink * 1.2), qy))), { shine: .35 }); return; }
    if (b.ph === 'ground') G.draw(bagR[f], pose([b.p[0], b.p[1], .006], qy, BS), { shine: .3 });
  }
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, g = .32 + .5 * k + .22 * (m.bass || 0) + flash * .9; G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .03 * k, nearTex: near, near: 1, X: S.thump ? [NEAR[0], NEAR[1] - S.thump * .0035, NEAR[2], NEAR[3]] : NEAR });
    G.lights = [[0, .6, 2.45, .5, [1.7 * (1 + .25 * k), 1.15 * (1 + .2 * k), .6]], [0, 3.9, 2.35, .5, [1.4, .9, .45]], [0, -6.5, 3.2, 1, [1.5, 1.3, 1.1]], [-.75, -.59, .29, -1, [1.7, 1.1, .62]], [-.45, .55, .7, -1, [.14, .17, .25]], [-3.6, -.6, .4, .3, [1.0, .38, .1]]]; G.sky = [.13, .15, .21]; G.gnd = [.06, .08, .03]; const SZ = BAG * BS; if (md() === 'tip') { tipUnder(); G.flush(); G.solid(); tipDraw(); }
    for (const b of S.bags) {   // shadows: on the board under a bag in the air or on it, on the grass otherwise
      if (b.ph === 'fly') { const c = toB(b.p); if (Math.abs(c[0]) < BW && Math.abs(c[1]) < BL && c[2] > 0) { const q = G.at(...onB(c[0], c[1], 0)), r = SZ * RM.s * 1.2 / q[3], a = clamp(.55 - c[2] * .25, .1, .55); G.spot(q[0], q[1], r, r * .55, [0, 0, 0], a, 'shade', 0); } else if (b.p[2] < 4 && (b.p[1] < 0 || Math.abs(b.p[0]) > BW + SZ * .6 || b.p[1] > BACK + 1)) { const a = clamp(.5 - b.p[2] * .15, .08, .5); G.flat(b.p[0], b.p[1], .004, SZ * 1.4, SZ * 1.4, [0, 0, 0], a); } }
      else if (b.ph === 'board') { const q = G.at(...onB(b.u, b.s - .01, 0)), r = SZ * RM.s * (1.25 + (b.w || 0) * 3) / q[3]; G.spot(q[0], q[1], r, r * .62, [0, 0, 0], .5 - (b.w || 0) * 3, 'shade', 0); }
      else if (b.ph === 'ground' && (b.p[1] < 0 || Math.abs(b.p[0]) > BW + SZ * .6 || b.p[1] > BACK + 1)) G.flat(b.p[0], b.p[1], .004, SZ * 1.35, SZ * 1.35, [0, 0, 0], .5);
    }
    if (md() === 'gopher') goUnder(); if (kAim && mine()) { const q = G.at(...onB(kAim[0], kAim[1], .002)), r = SZ * RM.s * .9 / q[3]; G.spot(q[0], q[1], r + 1.5, r * .5 + 1.5, [0, 0, 0], .45, 'ring', 0); G.spot(q[0], q[1], r, r * .5, [1, .8, .45], .7, 'ring'); }
    G.flush(); G.solid(); if (md() !== 'tip') G.draw(boardM, pose(O, QB), { al: 0, deep: true }); if (md() === 'gopher') goDraw();
    for (const b of S.bags) drawBag(b);
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l)), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    const aiming = S.phase === 'aim' && !S.cur && (mine() || U.on() && me().cpu || !U.on());
    if (aiming || hand.go < 1) {   // the next bag, in your hand at the foot of the screen; a toss flings it up and away
      const px = clamp(Math.min(G.W, G.H) * .22, 64, 112), fl = aiming ? 0 : ease(hand.go), d = SZ * 2 * RM.s / px / (BS > 1 ? 1.35 : 1) * (1 + fl * 2.5), X = G.W / 2 + (aiming ? hand.x : hand.gx) * G.W * .9, Y = G.H - U.ins.b - px * .55 + hand.in * px * 1.6 + (hand.pw || 0) * px * .3 - fl * G.H * .35 + (drag ? 6 : 0), r = RM.ray(X, Y), P = [0, 1, 2].map(i => CAM.eye[i] + r[i] * d), f = aiming ? (U.on() ? S.turn : S.n % 2) : hand.f;
      G.draw(bagF[f], pose(P, qMul(qAxis(1, 0, 0, .55 + fl * 1.6), qAxis(0, 0, 1, Math.sin(time * 1.3) * .08 + fl * 3)), BS), { shine: .35, al: clamp(1 - fl * 1.2, 0, 1) });
    }
    G.flush();
  }
  // ---- your hand: slide to step, flick up to toss
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; kAim = mp = null; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: hand.x, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() && !U.hm ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(22, Math.abs(x - drag.x) * .8)) hand.x = clamp(drag.x0 + (x - drag.x) / (G.W * .9), -.38, .38); else if (drag.y - y > 22) drag.up = true;
  });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]); let lo = i; while (lo > 0 && now - P[lo - 1][2] < 400) lo--; if (P[lo][1] - E[1] < Math.max(30, G.H * .04)) return;
    const k = (P[j][1] - E[1]) / f * 1000 / G.H, Yb = G.at(...O)[1], dxs = E[0] - P[j][0], dys = Math.max(1, P[j][1] - E[1]), Xc = clamp(E[0] + (E[1] - Yb) * dxs / dys, -G.W, 2 * G.W), x0 = hand.x, rp = RM.hit(Xc, Yb, [0, 1, 0], O[1]), aim = clamp(Math.atan2(rp[0] - x0, O[1] - wy0()), -.3, .3);
    let mid = lo; while (mid < i && P[mid][1] > (P[lo][1] + E[1]) / 2) mid++; const a1 = Math.atan2(P[mid][0] - P[lo][0], P[lo][1] - P[mid][1]), a2 = Math.atan2(E[0] - P[mid][0], P[mid][1] - E[1]), bend = a2 - a1, spin = Math.abs(bend) > .22 ? clamp(bend * 22, -14, 14) : 0;
    throwIt({ x0, aim: aim + gauss() * .004, L: power(k) * (1 + gauss() * .008), spin });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  /** how far a flick sends a bag: k in screens a second, upward */
  const power = k => (K.D + .2) * clamp(.556 + .16 * k, .3, 2.1);
  // ---- the mouse, the trackpad and the keyboard: pick a spot, hold, let go. The gold is every throw that ends there, worked out by throwing them
  const L0 = () => K.D - 1.4, LW = 3.3, aimAt = (X, Y) => { const w = RM.hit(X, Y, NB, V.dot(NB, O) + BD.lift), c = toB(w); kAim = [clamp(c[0], -BW + .04, BW - .04), clamp(c[1], -BL + .06, BL - .06)]; mp = [X, Y]; };
  function plan() {
    const a = kAim || [0, K.hole ? HV : .2], k = [a[0].toFixed(2), a[1].toFixed(2), hand.x.toFixed(2), BD.roll.toFixed(2), S.n, S.inn, S.ck].join(); if (HZ && (HZ.k === k || time - HZ.at < .12)) return HZ;
    const hole = K.hole > 0 && Math.hypot(a[0], a[1] - HV) < .14, q = solve(hand.x, hole ? 0 : a[0], hole ? HV : a[1], 9, S.seed, S.inn, S.n), tol = [.10, .08, .06, .05][['easy', 'normal', 'hard', 'pro'].indexOf(S.ck)] || .08, ok = L => { const r = predict({ x0: hand.x, aim: q.aim, L, spin: 9 }, S.seed, S.inn, S.n); return hole ? r.ph === 'in' : r.ph === 'board' && Math.abs(r.s - a[1]) < tol; };
    const edge = d => { let g = 0, b = .45; for (let i = 0; i < 6; i++) { const m = (g + b) / 2; if (ok(q.L + d * m)) g = m; else b = m; } return (q.L + d * g - L0()) / LW; }; return HZ = { k, at: time, q, z: ok(q.L) ? [clamp(edge(-1), 0, .97), clamp(edge(1), .03, 1)] : null };
  }
  U.hold({ can: () => mine() && !drag, rate: 1.4, point: aimAt, nudge: (x, y) => { mp = null; kAim = kAim || [0, HV]; kAim = [clamp(kAim[0] + x * .5, -BW + .04, BW - .04), clamp(kAim[1] + y * .8, -BL + .06, BL - .06)]; }, zone: () => plan().z, lift: p => { hand.pw = p; },
    at: () => { const px = clamp(Math.min(G.W, G.H) * .22, 64, 112); return [G.W / 2 + hand.x * G.W * .9, G.H - U.ins.b - px * 1.22 - 14]; }, label: 'Hold to swing',
    go: p => { const q = plan().q; throwIt({ x0: hand.x, aim: q.aim + gauss() * .003, L: L0() + p * LW + gauss() * .015, spin: 9 }); } });
  function key(e) { const k = e.key.toLowerCase(); if (!mine()) return false; if (k === 'a' || k === 'd') { if (!e.repeat) { KH.add(k); addEventListener('keyup', function f(x) { if (x.key.toLowerCase() !== k) return; KH.delete(k); removeEventListener('keyup', f, true); }, true); } return true; } return false; }
  // ---- the odd modes. Each round is four bags a player and what's up at the end counts; Big bags is one long round.
  const count = p => { if (md() !== 'big') return live(p) + S.bon[p]; const l = S.bags.filter(b => b.ph === 'board'), k = l.reduce((m, b) => { const d = Math.hypot(b.u, b.s - HV); return d < .17 && (!m || d < m[1]) ? [b, d] : m; }, null); return l.filter(b => b.owner === p).length + (k && k[0].owner === p ? 2 : 0); };
  function oddBar() {
    const n = U.who.length, tag = S.ck !== 'normal' ? ` · ${K.n}` : '', done = S.phase === 'over' || S.phase === 'inn'; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i] + (done ? 0 : count(i)), small: S.phase === 'over' ? U.modeName() : U.free ? `${S.n} bags tossed` : (md() === 'big' ? '' : `Round ${Math.min(S.inn + 1, 3)}/3 · `) + `${per() - S.th[i]} bag${per() - S.th[i] === 1 ? '' : 's'} left${i ? '' : tag}`, on: n > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n > 1 || me().cpu ? '' : me().far ? `${me().name} is throwing.` : { gopher: 'Hit him while he’s up: 4 points, and he stays away for a while.', tip: 'Keep it level. Bags on the low side slide off.', hop: 'Land one below the hole and let the beat do the rest.', big: 'Every bag left on the board is 1. The one covering the hole is 3.' }[md()] + (U.touch ? ' Flick up to toss.' : ''));
  }
  function oddStart() { S.go = { ph: 'down', t: 0, z: 0, wait: 3, nap: 0, look: 0 }; S.rv = 0; S.hopT = 0; S.kickT = 0; S.thump = 0; BD.roll = 0; }
  function oddEnd() {
    const n = U.who.length, c = [0, 1].map(count); S.phase = 'inn'; S.t = 0; for (let i = 0; i < n; i++) S.score[i] += c[i]; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() });
    if (md() === 'big') { S.t = 1; return; } U.say(n > 1 ? `${c[0]} and ${c[1]} this round` : `${c[0]} this round`, 1600, true);
  }
  function oddRound() {
    const n = U.who.length; S.inn++; S.bon = [0, 0]; if (!U.free && S.inn >= ROUNDS()) { S.phase = 'over'; S.inn--; if (n < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('cornhole-best-' + md() + '-' + S.ck, S.best); } bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); U.say(n > 1 ? won(S.score) : `${S.score[0]} points`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700); return; }
    S.bags = []; S.th = [0, 0]; S.first = S.inn % n; S.turn = S.first; S.phase = 'aim'; S.think = null; S.x0 = 0; S.rv = 0; BD.roll = 0; S.go.ph = 'down'; S.go.wait = 2.5; bar(); U.say(`Round ${S.inn + 1}`, 900);
  }
  /** the computer: at the hole; at the light side; short of the hole; or into your bags */
  function oddPlan() {
    const m = md(), mo = S.bags.reduce((t, b) => t + (b.ph === 'board' ? b.u : 0), 0); let u = (R() - .5) * .02, s = HV, more = 0; if (m === 'tip') { u = Math.abs(mo) > .04 ? clamp(-mo, -.17, .17) : u; s = Math.abs(mo) > .04 ? .05 + R() * .2 : HV; } else if (m === 'hop') s = -.12 + R() * .3;
    else if (m === 'big') { const t = S.bags.filter(b => b.ph === 'board' && b.owner !== S.turn).sort((a, b) => Math.hypot(a.u, a.s - HV) - Math.hypot(b.u, b.s - HV))[0]; if (t && R() < .65) { u = clamp(t.u * .9, -.25, .25); s = Math.min(.5, t.s + .05); more = .25; } else { s = .15 + R() * .2; u = (R() - .5) * .3; } }
    const p = solve(S.x0, u, s, 9, S.seed, S.inn, S.n); p.L += more; return p;
  }
  /** 240 times a second: the leaning board, and the gopher as something solid */
  function oddStep() {
    const m = md(); if (m === 'tip') { let t = 0; for (const b of S.bags) if (b.ph === 'board') { t += b.u; if (!b.hit) { b.hit = 1; S.rv += b.u * 1.5; } } S.rv += (15.5 * t * Math.cos(BD.roll) - 26 * BD.roll - 2.6 * S.rv) * H; BD.roll += S.rv * H; if (Math.abs(BD.roll) > .31) { BD.roll = Math.sign(BD.roll) * .31; if (Math.abs(S.rv) > .25) ev('board', clamp(Math.abs(S.rv) * .5, .2, 1)); S.rv *= -.28; } if (Math.abs(BD.roll) > .02) for (const b of S.bags) if (b.ph === 'board' && b.rest) b.rest = false; return; }
    const g = S.go; if (m !== 'gopher' || g.z < .45 || g.ph === 'bonk') return;
    for (const b of S.bags) { let c = null; if (b.ph === 'fly' && !b.off) { c = toB(b.p); if (c[2] > .24 * g.z || Math.hypot(c[0], c[1] - HV) > .155) continue; } else if (b.ph === 'board') { if (Math.hypot(b.u, b.s - HV) > .125 || Math.hypot(b.vu, b.vs) < .15) continue; } else continue;
      if (b.ph === 'fly') { b.ph = 'board'; b.u = clamp(c[0] * 1.2 + (R() - .5) * .1, -.28, .28); b.s = c[1] - .10; b.w = Math.max(.02, c[2]); b.vw = 1; b.vu = (R() - .5) * .9; b.vs = -.75; b.rest = false; b.tum = 0; } else { b.vs = -Math.abs(b.vs) * .4 - .2; b.vu = (R() - .5) * .5; }
      g.ph = 'bonk'; g.t = 0; g.nap = 2; S.bon[b.owner] += 4; snd.noise(.4, 200, .16, { type: 'lowpass', to: 70 }); snd.tone(.16, 700, .3, { to: 240, type: 'triangle' }); snd.tone(.08, 1300, .35, { to: 1900, at: .1 }); U.say('Bonk. 4', 1100, true); bar(); if (U.touch && navigator.vibrate) navigator.vibrate(25); return; }
  }
  function oddTick(dt, m) {
    const c = md(); S.thump = Math.max(0, (S.thump || 0) - dt * 9);
    if (c === 'hop') { S.hopT += dt; S.kickT = m.onKick ? 0 : S.kickT + dt; if (S.hopT > .8 && (m.onKick || S.kickT > 1.5 && S.hopT > 1.15)) { S.hopT = 0; S.thump = 1; snd.tone(.2, 74, .2, { to: 44 }); let n = 0; for (const b of S.bags) if (b.ph === 'board' && !(b === S.cur && !b.rest)) { b.vw = .8 + R() * .35; b.w = .001; b.vs = .30 + R() * .24; b.vu = -b.u * (.4 + R() * .8) + (R() - .5) * .16; b.rest = false; n++; } if (n) flash = Math.max(flash, .25); bar(); } }
    if (c !== 'gopher') return; const g = S.go; g.t += dt; g.look = mix(g.look, g.ph === 'grab' && g.b ? clamp(Math.atan2(g.b.u, HV - g.b.s), -1.5, 1.5) : Math.sin(g.t * 2.3) * .7, 1 - Math.exp(-dt * 8));
    if (g.ph === 'down') { g.z = Math.max(0, g.z - dt * 5); g.wait -= dt; if (g.wait < 0 && !S.bags.some(b => b.ph === 'drop' || b.ph === 'steal' || b.ph === 'fly')) { if (g.nap > 0 && S.phase === 'aim') { g.nap--; g.wait = 2.5; return; } g.ph = 'up'; g.t = 0; snd.noise(.12, 700, .15, { to: 1500 }); snd.tone(.05, 620, .1, { to: 900, type: 'triangle', at: .1 }); } }
    else if (g.ph === 'up') { g.z = Math.min(1, g.z + dt * 4.5); if (g.t > [2.8, 2.3, 1.9, 1.6][U.ch()]) { const l = S.bags.filter(b => b.ph === 'board' && b.rest !== false).map(b => [b, Math.hypot(b.u, b.s - HV)]).sort((a, b) => a[1] - b[1])[0]; if (l && l[1] < .62) { g.ph = 'grab'; g.t = 0; g.b = l[0]; g.f = [l[0].u, l[0].s]; } else { g.ph = 'down'; g.wait = 1.8 + R() * 2.4; } } }
    else if (g.ph === 'grab') { const b = g.b, u = clamp((g.t - .25) / .75, 0, 1), k = u * u; if (!b || b.ph !== 'board') { g.ph = 'down'; g.wait = 2; g.b = null; return; } b.vu = b.vs = 0; b.rest = true; b.u = g.f[0] * (1 - k); b.s = mix(g.f[1], HV - .05, k); b.yaw += dt * 2 * k; if (u >= 1) { b.ph = 'steal'; b.t = 0; b.du = b.u; b.ds = b.s; g.ph = 'down'; g.b = null; g.wait = 3 + R() * 3; snd.noise(.2, 300, .2, { type: 'lowpass', to: 90 }); snd.tone(.07, 500, .22, { to: 300, type: 'triangle' }); U.say(U.who.length > 1 ? `He took one of ${U.who[b.owner].you ? 'yours' : U.who[b.owner].name + '’s'}` : 'He took one', 1100); bar(); } }
    else if (g.ph === 'bonk') { g.z = g.t < .5 ? 1 : Math.max(0, 1 - (g.t - .5) * 3); if (g.t > .95) { g.ph = 'down'; g.wait = 5; } }
  }
  // ---- how they look. skin: any surface, from its shape f(u, v) and its color c(u, v)
  const skin = (nu, nv, f, c) => { const o = { a: [], n: [], c: [], i: [] }, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = V.norm(V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))); o.a.push(...p); o.n.push(...n); o.c.push(...c(u, v, p)); if (i < nu && j < nv) { const b = j * (nu + 1) + i; o.i.push(b, b + 1, b + nu + 1, b + nu + 1, b + 1, b + nu + 2); } } return o; };
  const shift = (m, d, q) => { for (let i = 0; i < m.a.length; i += 3) { const p = q ? qRot(q, m.a.slice(i, i + 3)) : m.a.slice(i, i + 3), n = q ? qRot(q, m.n.slice(i, i + 3)) : m.n.slice(i, i + 3); for (let k = 0; k < 3; k++) { m.a[i + k] = p[k] + d[k]; m.n[i + k] = n[k]; } } return m; }, ell = (r, c) => { const m = globe(3, c); for (let i = 0; i < m.a.length; i += 3) { const n = V.norm([m.n[i] / r[0], m.n[i + 1] / r[1], m.n[i + 2] / r[2]]); for (let k = 0; k < 3; k++) { m.a[i + k] *= r[k]; m.n[i + k] = n[k]; } } return m; };
  let GOM = null, TBM = null; function gopherM() {   /* the gopher, from the hole up: z = 0 is the board */
    if (GOM) return GOM; const FUR = (x, y, z) => { const k = .82 + .36 * hash(Math.round(x * 400), Math.round(z * 300 + y * 90)), b = y < -.02 && Math.abs(x) < .034 && z < .075; return b ? [.50 * k, .34 * k, .18 * k, .95] : [.235 * k, .125 * k, .055 * k, .95]; }, INK = [.012, .01, .01, .08];
    const prof = v => { const z = -.24 + v * .43; return [z, z < .06 ? .063 : z < .10 ? mix(.063, .058, (z - .06) / .04) : .062 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, z - .122) / .068, 2)))]; }, pale = (x, y, z) => { const k = .85 + .3 * hash(Math.round(x * 30), Math.round(z * 30)); return [.55 * k, .39 * k, .22 * k, .9]; };
    const body = skin(40, 40, (u, v) => { const [z, r] = prof(v), a = u * 6.2832; return [Math.cos(a) * r * 1.02, Math.sin(a) * r * .95, z]; }, (u, v, p) => FUR(...p)), pair = f => [-1, 1].map(f);
    GOM = { body: G.mesh(join(body, ...pair(s => shift(ell([.030, .026, .021], pale), [s * .017, -.056, .108])), shift(ell([.0105, .009, .0075], () => [.10, .035, .03, .25]), [0, -.083, .120]), ...pair(s => shift(crate(.0052, .0022, .0095, [.90, .85, .70, .3]), [s * .0058, -.080, .088])), ...pair(s => shift(ell([.017, .008, .017], (x, y) => y < -.3 ? [.42, .22, .16, .9] : [.20, .105, .05, .95]), [s * .047, -.002, .172])))),
      eye: G.mesh(join(...pair(s => shift(ell([.0115, .009, .0135], () => INK), [s * .029, -.052, .143])), ...pair(s => shift(ell([.0032, .002, .0036], () => [1, 1, 1, .3]), [s * .029 - .003, -.0605, .148])))), x: G.mesh(join(...pair(s => join(...pair(t => shift(crate(.0125, .0022, .0028, INK), [s * .029, -.0585, .143], qAxis(0, 1, 0, t * .8))))))),
      arm: G.mesh(globe(3, (x, y, z) => FUR(x * .05, 0, z * .07))), paw: G.mesh(join(ell([.017, .024, .013], (x, y, z) => FUR(x * .05, 0, z * .05)), ...[-1, 0, 1].map(i => shift(crate(.0022, .006, .0022, [.72, .64, .5, .4]), [i * .008, -.026, -.003])))) }; return GOM;
  }
  function goUnder() { const g = S.go; if (!g || g.z < .05) return; const q = G.at(...onB(.035, HV - .05, 0)), r = .11 * RM.s / q[3]; G.spot(q[0], q[1], r * 1.2, r * .55, [0, 0, 0], .55 * g.z, 'shade', 0); }
  function goDraw() {
    const g = S.go; if (!g || g.z <= 0) return; const M = gopherM(), bk = g.ph === 'bonk', e = ease(g.z), sq = bk ? 1 - .35 * Math.exp(-g.t * 5) * Math.cos(g.t * 26) : 1 + .02 * Math.sin(time * 5), P = onB(bk ? .008 * Math.sin(g.t * 30) : 0, HV, -.24 * (1 - e)), yaw = bk ? .5 * Math.sin(g.t * 14) : g.look, lean = g.ph === 'grab' ? .30 * Math.sin(Math.min(1, g.t) * Math.PI) : 0, m = pose(P, qMul(qAxis(1, 0, 0, TH * .4 + lean), qAxis(0, 0, 1, yaw))); for (let i = 0; i < 11; i++) m[i] *= i > 7 ? sq * 1.16 : 1.22;
    G.draw(M.body, m, { shine: .3 }); G.draw(bk ? M.x : M.eye, m, { shine: 1.4 }); if (e < .6) return; for (const s of [-1, 1]) { const gr = g.ph === 'grab' && g.b && g.b.ph === 'board' && s === 1 ? [g.b.u * .55, HV + (g.b.s - HV) * .55] : [s * .052, HV - .078]; G.draw(M.paw, pose(onB(gr[0], gr[1], .014 + (bk ? .05 : 0)), qMul(QB, qAxis(0, 0, 1, g.ph === 'grab' && s === 1 ? g.look : s * .2)), 1.15), { shine: .3 });
      const A = onB(s * .045, HV - .03, .075), B = onB(gr[0], gr[1] + .01, .02), d = V.sub(B, A), l = V.len(d), n = d.map(v => v / l), a = V.norm(V.cross([0, 0, 1], n)), c = V.cross(n, a), w = .017, h = l / 2 + .01; G.draw(M.arm, new Float32Array([a[0] * w, a[1] * w, a[2] * w, 0, c[0] * w, c[1] * w, c[2] * w, 0, n[0] * h, n[1] * h, n[2] * h, 0, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, 1]), { shine: .25 }); }
  }
  /* the balancing act: a board of its own (your paint on it), rocking on a log that lies along the old one */
  function tipM() {
    if (TBM) return TBM; const gr = (x, y) => { const k = .86 + .10 * Math.sin(x * 60 + 2.5 * Math.sin(y * 3.1)) * Math.sin(x * 23 + y * 1.7) + .06 * hash(Math.round(x * 300), Math.round(y * 14)); return [k, k * .985, k * .96, .55]; }, Q = .115, side = a => { const c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)); return [c * k * Q, HV + s * k * Q]; };
    const flat = (x0, x1, y0, y1, nx, ny) => skin(nx, ny, (u, v) => [mix(x0, x1, u), mix(y0, y1, v), 0], (u, v, p) => gr(p[0], p[1])), top = join(flat(-BW, BW, -BL, HV - Q, 44, 60), flat(-BW, BW, HV + Q, BL, 44, 10), flat(-BW, -Q, HV - Q, HV + Q, 14, 16), flat(Q, BW, HV - Q, HV + Q, 14, 16), skin(96, 5, (u, v) => { const a = u * 6.2832, p = side(a); return [mix(Math.cos(a) * HR, p[0], v), mix(HV + Math.sin(a) * HR, p[1], v), 0]; }, (u, v, p) => gr(p[0], p[1])));
    const E = [.62, .60, .56, .7], T = .022, edge = join(shift(crate(BW, .001, T / 2, E), [0, -BL, -T / 2]), ...[-1, 1].map(s => shift(crate(.001, BL, T / 2, E), [s * BW, 0, -T / 2])), shift(crate(BW, BL, .0005, [.2, .18, .15, .9]), [0, 0, -T]), skin(48, 2, (u, v) => { const a = -u * 6.2832; return [Math.cos(a) * HR, HV + Math.sin(a) * HR, -T * v]; }, () => [.45, .42, .38, .8]));
    /* the paint: a double line round the edge, rings round the hole, and an arrow pointing both ways */
    const PT = () => [1, 1, 1, .5], ln = (x0, x1, y0, y1) => skin(2, 2, (u, v) => [mix(x0, x1, u), mix(y0, y1, v), .0012], PT), box = (d, w) => [ln(-BW + d, BW - d, -BL + d, -BL + d + w), ln(-BW + d, BW - d, BL - d - w, BL - d), ln(-BW + d, -BW + d + w, -BL + d, BL - d), ln(BW - d - w, BW - d, -BL + d, BL - d)], ring = (r, w) => skin(64, 1, (u, v) => { const a = u * 6.2832, k = r + w * v; return [Math.cos(a) * k, HV + Math.sin(a) * k, .0012]; }, PT), tri = s => skin(1, 8, (u, v) => [s * (.10 + .10 * v), -.14 + (u - .5) * .15 * (1 - v), .0012], PT);
    const bark = (u, v) => { const k = .7 + .5 * hash(Math.round(u * 40), Math.round(v * 26)); return [.17 * k, .10 * k, .055 * k, .95]; }, RINGS = i => i % 2 ? [.62, .42, .22, .8] : [.46, .29, .14, .8];
    TBM = { top: G.mesh(join(top, edge)), paint: G.mesh(join(...box(.018, .010), ...box(.036, .003), ring(HR + .008, .010), ring(HR + .026, .003), tri(1), tri(-1), ln(-.09, .09, -.146, -.134))), log: G.mesh(join(skin(40, 40, (u, v) => { const a = u * 6.2832, r = .062 * (1 + .03 * Math.sin(a * 7 + v * 5) + .02 * Math.sin(a * 13 - v * 9)); return [Math.cos(a) * r, Math.sin(a) * r, -BL - .05 + v * 1.24]; }, bark), ...[...Array(5)].map((_, i) => shift(lathe([[.0124 * i, 0, RINGS(i)], [.0124 * (i + 1), 0]], 36), [0, 0, -BL - .0505])))) }; return TBM;
  }
  const level = f => { const l = BD.lift, r = BD.roll; BD.lift = BD.roll = 0; const v = f(); BD.lift = l; BD.roll = r; return v; };
  function tipUnder() { G.quad(level(() => [[-BW, -BL], [BW, -BL], [-BW, BL], [BW, BL]].map(([u, s]) => G.at(...onB(u * 1.02, s + .02, .001)))), [0, 0, 0], .62, 'line', 0); }
  function tipDraw() { const T = tipM(), L = U.looks(), Q = qMul(QB, qAxis(0, 1, 0, BD.roll)); G.draw(T.log, pose(level(() => onB(0, 0, .064)), qMul(QB, qMul(qAxis(1, 0, 0, -Math.PI / 2), qAxis(0, 0, 1, BD.roll * 2)))), { shine: .2 }); G.draw(T.top, pose(onB(0, 0, 0), Q), { tint: L[0].map(v => v * .95 + .02), shine: .5 }); G.draw(T.paint, pose(onB(0, 0, 0), Q), { tint: L[1], shine: .4 }); }
  // ---- motion: lean steps, an underhand swing tosses
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag) return; hand.x = mix(hand.x, clamp(M.tilt[0] / 18 * .35, -.38, .38), 1 - Math.exp(-dt * 8)); }
  function swing(s) { if (!mine() || drag) return; const k = 1 + 4.2 * s.power; throwIt({ x0: hand.x, aim: clamp(s.side * .06 - hand.x * .05, -.3, .3), L: power(k) * (1 + gauss() * .01), spin: Math.abs(s.twist) > 20 ? clamp(s.twist / 6, -14, 14) : 0 }); }
  return U.api({ T: { get S() { return S; }, throwIt, solve, predict, power: k => power(k), K: () => K, party, get board() { return BD; }, get gopher() { return S.go; }, plan }, state, frame(dt, m) { if (!G.size()) return; mo(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' && !S.cur || S.phase === 'over' || S.phase === 'inn' || S.phase === 'wait' || !m.st.th[0] && !m.st.th[1] && !m.st.inn) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, step, toss, predict, solve, KS, setK: k => { K = KS[k]; } };
})();
if (typeof module !== 'undefined') module.exports = Cornhole;
