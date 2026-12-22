'use strict';
/* Cornhole on a backyard lawn at night, under festoon lights. games/cornhole-base.jpg is the rendered yard with its board,
   cornhole-glow.jpg its lights alone, cornhole-near.jpg the board close up, cornhole-mask.jpg where the board's paint goes.
   The bags are live: they fly, flop onto the board, slide, push each other and drop through the hole. Four bags a player a round,
   three for the hole, one on the board, the difference scores, first to 21. Against the computer, two people taking turns, a friend
   on their phone, or alone: 21 in as few bags as you can. Needs games/parlor.js. x right, y away, z up; meters, as in
   loudbox-2/games3d/cornhole.py. On the board a bag lives in the board's own frame: u across (= x), s up the slope from its middle. */
const Cornhole = (() => {
const { clamp, mix, ease, V, pose, qMul, qTurn, qAxis, crate, table, room } = Parlor, R = Math.random, GR = 9.81, H = 1 / 240;
const BW = .305, BL = .61, HF = .10, HB = .31, TH = Math.asin((HB - HF) / (2 * BL)), CT = Math.cos(TH), STH = Math.sin(TH), O = [0, 0, (HF + HB) / 2], DV = [0, CT, STH], NB = [0, -STH, CT];
const HV = .38, HR = .0762, BAG = .075, PAIR = .132, FRONT = O[1] - BL * CT, BACK = O[1] + BL * CT, Z0 = .95, BAGS = 4, WIN = 21;
const CAM = { eye: [0, -9, 3], at: [0, 0, .9], up: [0, 0, 1], tx: .34, ty: .34 }, NEAR = [0.3079, 0.23809, 0.38421, 0.50366], QB = qAxis(1, 0, 0, TH);
/* the challenge, for everyone throwing: how far (D, to the front of the board), how the board grips a bag (mu, kap: how much of its
   speed a bag keeps as it lands), how wide the hole takes a bag, and the wind (a breeze that holds for a round, or gusts) */
const KS = [{ n: 'Easy', D: 5.5, ft: 18, mu: .46, kap: .28, hole: 1.25, wind: 0, gust: 0 }, { n: 'Normal', D: 6.4, ft: 21, mu: .36, kap: .32, hole: 1, wind: 0, gust: 0 },
  { n: 'Hard', D: 7.3, ft: 24, mu: .28, kap: .36, hole: .95, wind: 1.0, gust: 0 }, { n: 'Pro', D: 8.23, ft: 27, mu: .23, kap: .38, hole: .88, wind: 1.3, gust: 1 }];
let K = KS[1];
const LV = { easy: [.42, .030], normal: [.20, .014], hard: [.13, .010], auto: [.16, .012] }, gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.17) * 43758.5453; return s - Math.floor(s); };
const onB = (u, s, w) => [u, O[1] + s * CT - w * STH, O[2] + s * STH + w * CT], toB = p => { const d = V.sub(p, O); return [d[0], V.dot(d, DV), V.dot(d, NB)]; };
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
  if (b.ph === 'board') {
    const sp = Math.hypot(b.vu, b.vs); if (b.rest && sp === 0) return;
    if (sp > .012) { const f = K.mu * GR * CT, au = -f * b.vu / sp, as = -f * b.vs / sp - GR * STH, nu = b.vu + au * H, ns = b.vs + as * H; if (nu * b.vu + ns * b.vs <= 0 && Math.hypot(nu, ns) < .4) { b.vu = 0; b.vs = 0; } else { b.vu = nu; b.vs = ns; } b.vu += b.spin * .0016 * b.vs; b.spin *= Math.exp(-H * 3); b.yaw += b.spin * H; }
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
  if (Math.abs(b.p[0]) < BW + BAG && b.p[1] > FRONT - BAG && b.p[1] < BACK + BAG) { const dx = BW + BAG - Math.abs(b.p[0]), dyf = b.p[1] - (FRONT - BAG), dyb = BACK + BAG - b.p[1], m = Math.min(dx, dyf, dyb); if (m === dx) b.p[0] = Math.sign(b.p[0] || 1) * (BW + BAG); else if (m === dyf) b.p[1] = FRONT - BAG; else b.p[1] = BACK + BAG; }
}
function land(b, c, ev) {
  const vn = V.dot(b.v, NB), vs = V.dot(b.v, DV), flat = Math.abs(b.spin) > 4, kap = K.kap * (flat ? 1 : .82 + .3 * b.flop);
  b.ph = 'board'; b.u = c[0]; b.s = c[1]; b.vu = b.v[0] * kap + (flat ? 0 : (b.flop - .5) * .5); b.vs = vs * kap; b.rest = false; b.slid = 0; b.tum = 0; ev('board', clamp(-vn / 6, .2, 1));
  if (Math.hypot(b.u, b.s - HV) < HR * K.hole * .62) { b.ph = 'drop'; b.t = 0; b.du = b.u; b.ds = b.s; b.swish = true; ev('swish', 1); }
}
/** the bags on the board shove each other: equal weights, a soft knock */
function knock(L, ev) {
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.ph !== 'board' || b.ph !== 'board') continue; const du = b.u - a.u, ds = b.s - a.s, d = Math.hypot(du, ds); if (d >= PAIR || d < 1e-6) continue;
    const nu = du / d, ns = ds / d, push = (PAIR - d) / 2; a.u -= nu * push; a.s -= ns * push; b.u += nu * push; b.s += ns * push; const vr = (b.vu - a.vu) * nu + (b.vs - a.vs) * ns;
    if (vr < 0) { const j2 = -(1 + .3) * vr / 2; a.vu -= j2 * nu; a.vs -= j2 * ns; b.vu += j2 * nu; b.vs += j2 * ns; a.rest = b.rest = false; if (-vr > .25) ev('knock', clamp(-vr / 2, .2, 1)); }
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
  for (let k = 0; k < 3; k++) { lo = 1.5; hi = 13; for (let i = 0; i < 18; i++) { L = (lo + hi) / 2; const r = predict({ x0, aim, L, spin }, seed, inn, n); if (r.ph === 'in') break; const sv = r.ph === 'ground' ? (r.b.p[1] > O[1] ? BL + 1 : -BL - 1) : r.s; if (sv < st) lo = L; else hi = L; } const r = predict({ x0, aim, L, spin }, seed, inn, n), uu = r.ph === 'in' ? ut : r.ph === 'board' ? r.u : r.b.p[0]; aim += clamp((ut - uu) / (Math.abs(O[1] - wy0()) + 1), -.05, .05); }
  return { x0, aim, L, spin };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'cornhole', name: 'Cornhole', challenge: 'Easy is a sticky board, a forgiving hole and an 18-foot toss; Hard is slicker, farther and breezy; Pro is slick, gusty and the full 27 feet.', onChallenge: () => bar(),
    looksTitle: 'Board paint', looks: [['Natural pine', '#C9A06A', '#2B2622'], ['Charcoal', '#2A2B30', '#D8B35E'], ['Sage', '#7D8F6B', '#F0E5CB'], ['Sand', '#D9C49C', '#2F4F40'], ['Plum', '#4B2C42', '#E9C87C'], ['Slate', '#4C5664', '#F1E7D3'], ['Mint', '#9DC6B1', '#3C302A'], ['Cream', '#E8DFC8', '#A9412F']],
    motion: 'Lean the phone to step left or right, then swing it up underhand to toss: harder goes farther. Twist as you swing to spin the bag.', swing: s => swing(s),
    cpu: 'Against the computer, first to 21:', solo: 'By yourself: 21 points in as few bags as you can', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F4ECDD', pt2: '#C9BA9C', pbg: '15,18,22', pac: '#F2A63C', pon: '#1E1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (U.who.length < 2) return S.done ? `<p>21 points in ${S.used} bags${S.used <= S.best ? ', your best yet' : `. Your best is ${S.best} bags`}.</p>` : ''; const t = S.score; return `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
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
    quad([-BW, -BL, -.11], [BW, -BL, -.11], [-BW, -BL, 0], [BW, -BL, 0]); for (const x of [-BW, BW]) quad([x, -BL, -.11], [x, BL, -.33], [x, -BL, 0], [x, BL, 0]); return { a, n, c, i: ix }; })());
  let time = 0, flash = 0, drag = null, waits = null, conf = [], lastDrop = -9, lastSink = -9, cy = null, acc = 0, hand = { x: 0, go: 1, gx: 0, f: 0, in: 0, was: false }, kAim = null;
  const fresh = () => ({ turn: 0, first: 0, score: [0, 0], th: [0, 0], inn: 0, bags: [], cur: null, phase: 'aim', t: 0, seed: (R() * 1e6) | 0, n: 0, used: 0, done: false, best: best(on() ? U.challenge : 'normal'), ck: on() ? U.challenge : 'normal', think: null, x0: 0, tot: 0, log: [] }), on = () => U && U.on();
  const best = k => +keep.get('cornhole-best-' + k) || 0, rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; }; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !S.cur && !me().cpu && !me().far && !U.open();
  const live = p => S.bags.reduce((t, b) => t + (b.owner !== p ? 0 : b.ph === 'in' || b.ph === 'drop' ? 3 : b.ph === 'board' ? 1 : 0), 0);
  const windNow = () => K.wind ? breeze(S.seed, S.inn, S.n) : 0;
  function bar() {
    if (!U.on()) return; const two = U.who.length > 1, w = windNow(), wt = K.wind ? ` · ${K.gust ? 'gusting' : 'breeze'} ${w < 0 ? '←' : '→'} ${mph(K.gust ? Math.abs(w) * 1.3 + .4 : w)} mph` : '', tag = S.ck !== 'normal' ? ` · ${K.n} · ${K.ft} ft` : '';
    if (!two) U.bar([{ name: U.who[0].name, big: S.done ? S.tot : S.tot + live(0), small: `${S.n} bag${S.n === 1 ? "" : "s"}${S.best ? ` · best ${S.best}` : ''}${tag}${wt}` }]);
    else U.bar(U.who.map((x, i) => ({ name: x.name, big: S.score[i], small: `${BAGS - S.th[i]} bag${BAGS - S.th[i] === 1 ? "" : "s"} left · ${live(i)} now` + (i === 0 ? tag : '') + (i === S.turn ? wt : ''), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : U.touch ? 'Slide to step left or right, then flick up toward the board: harder goes farther. Curve your flick to spin the bag flat.' : 'Drag sideways to step, then flick up toward the board: faster goes farther. Arrow keys and Space work too.');
  }
  const pack = b => [b.owner, Math.round(b.u * 1e4) / 1e4, Math.round(b.s * 1e4) / 1e4, b.ph === 'board' ? 1 : b.ph === 'in' || b.ph === 'drop' ? 2 : 3, Math.round((b.yaw || 0) * 100) / 100, b.ph === 'ground' ? Math.round(b.p[0] * 1e3) / 1e3 : 0, b.ph === 'ground' ? Math.round(b.p[1] * 1e3) / 1e3 : 0];
  const unpack = x => { const b = { owner: x[0] ? 1 : 0, u: +x[1] || 0, s: +x[2] || 0, yaw: +x[4] || 0, vu: 0, vs: 0, spin: 0, rest: true, ph: ['board', 'board', 'in', 'ground'][x[3] | 0] || 'board', p: [+x[5] || 0, +x[6] || 0, .015], v: [0, 0, 0] }; return b; };
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, first: S.first, score: S.score.slice(), th: S.th.slice(), inn: S.inn, n: S.n, seed: S.seed, bags: S.bags.map(pack), over: S.phase === 'over', pause: S.phase === 'inn' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.first = m.first ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 99)); S.th = m.th.map(v => clamp(v | 0, 0, BAGS)); S.inn = m.inn | 0; S.n = m.n | 0; S.seed = m.seed | 0; S.bags = (m.bags || []).slice(0, 8).map(unpack); S.cur = null; S.phase = m.over ? 'over' : m.pause ? 'inn' : 'aim'; S.t = 0; S.ck = U.challenge; rules(); bar(); if (m.over) U.say(won(S.score), 3000, true); }
  function start() { S = fresh(); rules(); drag = null; waits = null; conf = []; hand.x = 0; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); }
  function stop() { S = fresh(); rules(); drag = null; waits = null; conf = []; }
  /** a toss: { x0, aim, L, spin } */
  function throwIt(s, from) {
    if (S.phase !== 'aim' || S.cur) return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const owner = U.on() ? S.turn : S.n % 2, b = toss(s, S.seed, S.inn, S.n, owner);
    S.cur = b; S.bags.push(b); S.phase = 'fly'; S.t = 0; drag = null; hand.go = 0; hand.gx = hand.x; hand.f = owner; kAim = null; U.hint(''); snd.wake(); snd.noise(.10, 700, .22, { type: 'bandpass', to: 300, atk: .03 }); if (U.on() && Math.abs(b.spin) > 4 && !me().cpu && !me().far) U.say('Spin', 600);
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
    S.th[i]++; const two = U.who.length > 1;
    if (!two) { S.used = S.n; if (S.tot + live(0) >= WIN && !S.done) { S.done = true; S.phase = 'over'; S.tot += live(0); if (!S.best || S.used < S.best) { S.best = S.used; keep.set('cornhole-best-' + S.ck, S.best); } bar(); U.say(`21 in ${S.used} bags`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1400); } }
    bar(); if (U.touch && navigator.vibrate && !me().cpu && !me().far) { const b = S.bags[S.bags.length - 1]; if (b && (b.ph === 'in' || b.ph === 'drop')) navigator.vibrate([20, 40, 30]); }
  }
  function next() {
    const two = U.who.length > 1; if (!U.on()) { if (S.n >= 8) { S.bags = []; S.n = 0; S.inn++; } S.phase = 'aim'; S.think = null; return; }
    if (S.phase === 'over') return;
    if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1000); return; }
    const end = two ? S.th[0] >= BAGS && S.th[1] >= BAGS : S.th[0] >= BAGS;
    if (end) { S.phase = 'inn'; S.t = 0; const a = live(0), b = two ? live(1) : 0;
      if (two) { const d = a - b, w = d > 0 ? 0 : 1; if (d) { S.score[w] += Math.abs(d); S.first = w; } U.say(d ? `${U.who[w].you ? 'You' : U.who[w].name} +${Math.abs(d)}` : `${a} to ${b}, a wash`, 1700, true); S.log.push([a, b]); }
      else U.say(`${a} this round`, 1300);
      bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); return; }
    if (two) S.turn = S.th[0] + S.th[1] === 0 ? S.first : 1 - S.turn; S.phase = 'aim'; S.think = null; S.x0 = 0; if (!me().cpu) hand.x = 0; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); if (two && !U.net) U.say(me().cpu ? me().name : me().you ? 'Your turn' : me().name, 800);
  }
  function round() {   // after the round's count: clear the board, or the game is won
    const two = U.who.length > 1, t = S.score; if (two && (t[0] >= WIN || t[1] >= WIN) && t[0] !== t[1]) { S.phase = 'over'; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); U.say(won(t), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700); return; }
    if (!two) S.tot += live(0); S.bags = []; S.th = [0, 0]; S.inn++; S.turn = S.first; S.phase = 'aim'; S.think = null; S.x0 = 0; bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); if (two) U.say(`Round ${S.inn + 1}`, 900);
  }
  function cpu(m, dt) {   // the computer picks where its bag should stop, works out the toss, then throws a little off it
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level] || LV.normal; if (S.think == null) { S.think = auto ? 1.3 + R() * 1.2 : .9 + R() * .7; const block = S.bags.some(b => b.ph === 'board' && Math.abs(b.u) < .1 && b.s > HV - .32 && b.s < HV - .05), ux = block && R() < .6 ? (R() < .5 ? -1 : 1) * (.09 + R() * .03) : (R() - .5) * .02; S.x0 = clamp(gauss() * .08, -.25, .25); S.plan = solve(S.x0, ux, HV, 9 * (R() < .5 ? -1 : 1), S.seed, S.inn, S.n); }
    S.think -= dt; hand.x = mix(hand.x, S.x0, 1 - Math.exp(-dt * 4)); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null; const p = S.plan, wk = K.wind ? 1 + .4 * K.gust : 1;
    throwIt({ x0: p.x0, aim: p.aim + gauss() * e[1] * wk, L: p.L * (1 + gauss() * e[0] / 7), spin: auto || U.level !== 'easy' || R() < .6 ? p.spin : 0 });
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); if (m.onDrop) { lastDrop = time; if (time - lastSink < .8) party(); }
    hand.go = Math.min(1, hand.go + dt * 5); const aim = S.phase === 'aim' && !S.cur; if (aim && !hand.was) hand.in = 1; hand.was = aim; hand.in = Math.max(0, hand.in - dt * 3.5); for (const f of conf) { f.t += dt; f.v[2] -= 3.0 * dt; const dr = Math.exp(-dt * 2.2); for (let k = 0; k < 3; k++) { f.v[k] *= dr; f.p[k] += f.v[k] * dt; } f.p[0] += Math.sin(f.t * 6 + f.f) * .12 * dt; const w = Math.hypot(...f.w), a = w * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / w, f.w[1] / w, f.w[2] / w, a), f.q); } conf = conf.filter(f => f.t < 5 && f.p[2] > .01);
    if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt;
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'fly') { acc = Math.min(acc + dt, .1); while (acc >= H) { acc -= H; for (const b of S.bags) step(b, ev); knock(S.bags, ev); } if (S.t > .5 && !moving() || S.t > 9) { for (const b of S.bags) if (b.ph === 'drop') b.ph = 'in'; else if (b.ph === 'fly') { b.ph = 'ground'; b.p[2] = .015; b.v = [0, 0, 0]; out(b); } else if (b.ph === 'board') { b.vu = b.vs = 0; b.rest = true; } settled(); } }
    else if (S.phase === 'show' && S.t > .7) next();
    else if (S.phase === 'inn' && S.t > 2.2) { if (U.guest) S.phase = 'wait'; else round(); }
  }
  // ---- the picture
  const pF = RM.pic(...onB(0, -BL, -.12)), pT = RM.pic(...onB(0, BL, .12)), pS = RM.pic(BW, O[1], O[2]), pAir = RM.pic(0, -3.2, 2.75);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, Hh = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = Hh - t - b, up = Hh > W * 1.08, bw = pS[0] * 2;
    let s = up ? w * .38 / bw : Math.min(w * .2 / bw, h * .42 / (pT[1] - pF[1])); if (!on) s *= .75;
    s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); let want = t + h * (up ? .80 : .76) + s * pF[1];
    const c = S.cur; if (c && c.ph === 'fly' && !c.off) { const q = RM.pic(...c.p); if (q[1] > pF[1]) want = Math.max(want, t + h * .16 + s * q[1]); }
    cy = cy == null ? want : mix(cy, want, 1 - Math.exp(-(dt || .016) * 5)); const cx = I.l + w / 2; RM.look(s * (1 + .002 * (m.kick || 0)), clamp(cx, W - s * CAM.tx, s * CAM.tx), clamp(cy, Hh - s * CAM.ty, s * CAM.ty), 0);
  }
  const fabOf = b => b.owner || 0;
  function drawBag(b) {
    const f = fabOf(b), qy = qAxis(0, 0, 1, b.yaw || 0);
    if (b.ph === 'fly') { const q = qMul(qAxis(1, 0, 0, b.tum), qy); G.draw(bagF[f], pose(b.p, q), { shine: .35 }); return; }
    if (b.ph === 'board') { const d = Math.hypot(b.u, b.s - HV), lip = d < HR + BAG * .7 && d > HR * K.hole * .5 ? clamp((HR + BAG * .7 - d) / BAG, 0, 1) * .45 : 0, tilt = lip ? qAxis(-(b.s - HV) / (d || 1), b.u / (d || 1), 0, lip) : [0, 0, 0, 1]; G.draw(bagR[f], pose(onB(b.u, b.s, .005 - lip * .02), qMul(QB, qMul(tilt, qy))), { shine: .35 }); return; }
    if (b.ph === 'drop') { const k = clamp(b.t / .12, 0, 1), sink = ease(clamp(b.t / .42, 0, 1)); G.draw(bagF[f], pose(onB(mix(b.du, 0, k), mix(b.ds, HV, k), .005 - .26 * sink), qMul(QB, qMul(qAxis(1, 0, 0, sink * 1.2), qy))), { shine: .35 }); return; }
    if (b.ph === 'ground') G.draw(bagR[f], pose([b.p[0], b.p[1], .006], qy), { shine: .3 });
  }
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, g = .32 + .5 * k + .22 * (m.bass || 0) + flash * .9; G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .03 * k, nearTex: near, near: 1, X: NEAR });
    G.lights = [[0, .6, 2.45, .5, [1.7 * (1 + .25 * k), 1.15 * (1 + .2 * k), .6]], [0, 3.9, 2.35, .5, [1.4, .9, .45]], [0, -6.5, 3.2, 1, [1.5, 1.3, 1.1]], [-.75, -.59, .29, -1, [1.7, 1.1, .62]], [-.45, .55, .7, -1, [.14, .17, .25]], [-3.6, -.6, .4, .3, [1.0, .38, .1]]]; G.sky = [.13, .15, .21]; G.gnd = [.06, .08, .03];
    for (const b of S.bags) {   // shadows: on the board under a bag in the air or on it, on the grass otherwise
      if (b.ph === 'fly') { const c = toB(b.p); if (Math.abs(c[0]) < BW && Math.abs(c[1]) < BL && c[2] > 0) { const q = G.at(...onB(c[0], c[1], 0)), r = BAG * RM.s * 1.2 / q[3], a = clamp(.55 - c[2] * .25, .1, .55); G.spot(q[0], q[1], r, r * .55, [0, 0, 0], a, 'shade', 0); } else if (b.p[2] < 4) { const a = clamp(.5 - b.p[2] * .15, .08, .5); G.flat(b.p[0], b.p[1], .004, BAG * 1.4, BAG * 1.4, [0, 0, 0], a); } }
      else if (b.ph === 'board') { const q = G.at(...onB(b.u, b.s - .01, 0)), r = BAG * RM.s * 1.25 / q[3]; G.spot(q[0], q[1], r, r * .62, [0, 0, 0], .5, 'shade', 0); }
      else if (b.ph === 'ground') G.flat(b.p[0], b.p[1], .004, BAG * 1.35, BAG * 1.35, [0, 0, 0], .5);
    }
    if (kAim && mine()) { const q = G.at(...onB(kAim[0], kAim[1], .002)), r = BAG * RM.s * .9 / q[3]; G.spot(q[0], q[1], r, r * .5, [1, .8, .45], .7, 'ring'); }
    G.flush(); G.solid(); G.draw(boardM, pose(O, QB), { al: 0, deep: true });
    for (const b of S.bags) drawBag(b);
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l)), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    const aiming = S.phase === 'aim' && !S.cur && (mine() || U.on() && me().cpu || !U.on());
    if (aiming || hand.go < 1) {   // the next bag, in your hand at the foot of the screen; a toss flings it up and away
      const px = clamp(Math.min(G.W, G.H) * .22, 64, 112), fl = aiming ? 0 : ease(hand.go), d = BAG * 2 * RM.s / px * (1 + fl * 2.5), X = G.W / 2 + (aiming ? hand.x : hand.gx) * G.W * .9, Y = G.H - U.ins.b - px * .55 + hand.in * px * 1.6 - fl * G.H * .35 + (drag ? 6 : 0), r = RM.ray(X, Y), P = [0, 1, 2].map(i => CAM.eye[i] + r[i] * d), f = aiming ? (U.on() ? S.turn : S.n % 2) : hand.f;
      G.draw(bagF[f], pose(P, qMul(qAxis(1, 0, 0, .55 + fl * 1.6), qAxis(0, 0, 1, Math.sin(time * 1.3) * .08 + fl * 3))), { shine: .35, al: clamp(1 - fl * 1.2, 0, 1) });
    }
    G.flush();
  }
  // ---- your hand: slide to step, flick up to toss
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: hand.x, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 80) P.shift();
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
  function key(e) { if (!mine()) return false; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { if (!kAim) kAim = [0, HV]; if (e.shiftKey) hand.x = clamp(hand.x + d[0] * .03, -.38, .38); else kAim = [clamp(kAim[0] + d[0] * .02, -BW, BW), clamp(kAim[1] + d[1] * .03, -BL - .6, BL + .4)]; return true; } if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) { const a = kAim || [0, HV - .3], s = solve(hand.x, a[0], a[1], 9, S.seed, S.inn, S.n); throwIt({ x0: hand.x, aim: s.aim + gauss() * .008, L: s.L * (1 + gauss() * .02), spin: 9 }); } return true; } return false; }
  // ---- motion: lean steps, an underhand swing tosses
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag) return; hand.x = mix(hand.x, clamp(M.tilt[0] / 18 * .35, -.38, .38), 1 - Math.exp(-dt * 8)); }
  function swing(s) { if (!mine() || drag) return; const k = 1 + 4.2 * s.power; throwIt({ x0: hand.x, aim: clamp(s.side * .06 - hand.x * .05, -.3, .3), L: power(k) * (1 + gauss() * .01), spin: Math.abs(s.twist) > 20 ? clamp(s.twist / 6, -14, 14) : 0 }); }
  return U.api({ T: { get S() { return S; }, throwIt, solve, predict, power: k => power(k), K: () => K, party }, state, frame(dt, m) { if (!G.size()) return; mo(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) throwIt(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' && !S.cur || S.phase === 'over' || S.phase === 'inn' || S.phase === 'wait' || !m.st.th[0] && !m.st.th[1] && !m.st.inn) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, step, toss, predict, solve, KS, setK: k => { K = KS[k]; } };
})();
if (typeof module !== 'undefined') module.exports = Cornhole;
