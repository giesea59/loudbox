'use strict';
/* Roll-ball on the boardwalk, for the "Boardwalk" set. games/skee-base.jpg is the rendered row of lanes, skee-glow.jpg their lights
   alone, skee-near.jpg the rings close up, for when the view follows the ball. The ball is live: it rolls up the lane, jumps the hump
   and finds its own way round the rings into a hole. Nine balls a game, three at a time. Alone, against the computer, two people
   taking turns, or a friend on their phone. Needs games/parlor.js. x right, y away, z up; meters, as in loudbox-2/games3d/skee.py.
   On the rings the ball lives in the board's own frame: u across (= x), v up the slope. */
const Skee = (() => {
const { clamp, mix, ease, V, pose, qTurn, qAxis, lathe, globe, table, room } = Parlor, R = Math.random, GR = 9.81;
const LZ = .78, LS = .13, LEND = 2.40, HUMP = .13, HUP = .063, BR = .028, O = [0, 3.0, 1.45], TH = 55 * Math.PI / 180, CT = Math.cos(TH), STH = Math.sin(TH), DV = [0, CT, STH], NB = [0, -STH, CT], UW = .38, VT = .548, Y0 = .14, BALLS = 9;
const WALLS = [.07, .15, .23, .31], CUPS = [[-.30, .40], [.30, .40]], HOLES = [[0, 0, .055, 50], [0, -.11, .045, 40], [0, -.19, .045, 30], [0, -.27, .045, 20], [0, -.37, .05, 10], [-.30, .385, .045, 100], [.30, .385, .045, 100]];
const SEGS = [[-.38, -.30, -.06, -.425], [-.06, -.425, .06, -.425], [.06, -.425, .38, -.30]];
const CAM = { eye: [0, -.85, 2.05], at: [0, 2.8, 1.15], up: [0, 0, 1], tx: .9, ty: .9 }, NEAR = [.43252, .3639, .13496, .15369], QB = qAxis(1, 0, 0, TH);
const LV = { easy: .055, normal: .032, hard: .018, auto: .03 }, gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/* the challenge, for everyone on the lanes: how wide a hole catches (r), how slow a ball must be to drop (spd), how lively the rings are (e), and how hard the lane leans (lean) */
const KS = [{ r: 1.15, spd: 2.6, e: 1.35, lean: 0 }, { r: 1, spd: 2.2, e: 1.42, lean: 0 }, { r: .88, spd: 1.9, e: 1.5, lean: .4 }, { r: .78, spd: 1.7, e: 1.55, lean: .75 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let K = KS[1];
const leanOf = (i, n) => { if (!K.lean) return 0; const s = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453, f = (s - Math.floor(s)) * 2 - 1; return K.lean * Math.sign(f || 1) * (.55 + .45 * Math.abs(f)); };   /* the same lean on both phones, ball by ball */
const zl = y => LZ + LS * y, onB = (u, v, w) => [u, O[1] + v * CT - w * STH, O[2] + v * STH + w * CT];
const humpZ = t => zl(LEND) - .012 + .075 * (1 - Math.cos(clamp(t, 0, 1) * Math.PI / 2)) + .012;
/** one small step of a ball: returns what happened ('', 'launch', 'land', 'back', or a hole) */
function move(b, h, ev) {
  if (b.ph === 'lane') {
    b.vy -= (GR * LS * .71 + .10 * Math.sign(b.vy)) * h; if (b.lean) b.vx += b.lean * h; b.x += b.vx * h; b.y += b.vy * h; if (Math.abs(b.x) > .30 - BR) { b.x = Math.sign(b.x) * (.30 - BR); b.vx *= -.45; ev('wall', Math.abs(b.vx)); }
    if (b.y > LEND) { const t = (b.y - LEND) / HUMP; b.vy -= GR * .9 * HUP / HUMP * h; if (t >= 1) { const s = Math.max(0, b.vy); if (s < .45) { b.vy = -.2; b.y = LEND + HUMP - .001; } else { b.ph = 'fly'; b.p = [b.x, LEND + HUMP, humpZ(1) + BR]; b.v = [b.vx, s * .72, s * .70]; return 'launch'; } } }
    if (b.y < Y0 - .02 && b.vy < 0) { b.vy = 0; b.vx = 0; return 'back'; } return '';
  }
  if (b.ph === 'fly') {
    b.v[2] -= GR * h; for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * h; const d = [b.p[0] - O[0], b.p[1] - O[1], b.p[2] - O[2]], w = V.dot(d, NB), v = V.dot(d, DV);
    if (Math.abs(b.p[0]) > UW - BR) { b.p[0] = Math.sign(b.p[0]) * (UW - BR); b.v[0] *= -.4; } if (v > VT - BR) { const k = V.dot(b.v, DV); if (k > 0) for (let i = 0; i < 3; i++) b.v[i] -= 1.4 * k * DV[i]; ev('wood', k); }
    if (w <= BR && V.dot(b.v, NB) < 0) { b.ph = 'board'; b.u = b.p[0]; b.v2 = Math.max(v, -.40); b.vu = b.v[0] * .6; b.vv = V.dot(b.v, DV) * .3; b.pu = b.u; b.pv = b.v2; return 'land'; } return '';
  }
  if (b.ph === 'board') {
    b.vv -= GR * STH * .71 * h; const f = Math.exp(-h * .5); b.vu *= f; b.vv *= f; b.pu = b.u; b.pv = b.v2; b.u += b.vu * h; b.v2 += b.vv * h;
    const ring = (cu, cv, r) => { const du = b.u - cu, dv = b.v2 - cv, d = Math.hypot(du, dv) || 1e-6, g = BR + .006; if (Math.abs(d - r) >= g) return; const was = Math.hypot(b.pu - cu, b.pv - cv), side = (Math.abs(was - r) > .001 ? was : d) > r ? 1 : -1, nu = du / d, nv = dv / d; b.u = cu + nu * (r + side * g); b.v2 = cv + nv * (r + side * g); const vr = b.vu * nu + b.vv * nv; if (vr * side < 0) { b.vu -= K.e * vr * nu; b.vv -= K.e * vr * nv; ev('ring', Math.abs(vr)); } };
    for (const r of WALLS) ring(0, 0, r); for (const [cu, cv] of CUPS) ring(cu, cv, .06);
    if (Math.abs(b.u) > UW - BR) { b.u = Math.sign(b.u) * (UW - BR); b.vu *= -.4; ev('wood', Math.abs(b.vu)); } if (b.v2 > VT - BR) { b.v2 = VT - BR; if (b.vv > 0) b.vv *= -.4; }
    for (const [a0, a1, c0, c1] of SEGS) { const ex = c0 - a0, ey = c1 - a1, l2 = ex * ex + ey * ey, t = clamp(((b.u - a0) * ex + (b.v2 - a1) * ey) / l2, 0, 1), qx = b.u - a0 - ex * t, qy = b.v2 - a1 - ey * t, d = Math.hypot(qx, qy) || 1e-6; if (d < BR + .008) { const nu = qx / d, nv = qy / d; b.u += nu * (BR + .008 - d); b.v2 += nv * (BR + .008 - d); const vr = b.vu * nu + b.vv * nv; if (vr < 0) { b.vu -= 1.35 * vr * nu; b.vv -= 1.35 * vr * nv; ev('ring', -vr); } } }
    for (const [cu, cv, r, pts] of HOLES) { const du = cu - b.u, dv = cv - b.v2, d = Math.hypot(du, dv), rr = r * K.r; if (d < rr) { b.vu += du * 60 * h; b.vv += dv * 60 * h; if (d < rr - BR * .45 && Math.hypot(b.vu, b.vv) < K.spd) { b.ph = 'drop'; b.hole = [cu, cv]; b.pts = pts; b.t = 0; return 'drop'; } } }
    return '';
  }
  return '';
}
/** where a ball rolled at speed v0 from x0 with sideways speed vx lands on the board, and when: for aiming */
function trial(x0, vx, v0, lean) { const b = { ph: 'lane', x: x0, y: Y0, vx, vy: v0, lean }; let t = 0; for (let i = 0; i < 3000; i++) { const e = move(b, 1 / 400, () => {}); t += 1 / 400; if (e === 'land') return { u: b.u, v: b.v2, t }; if (e === 'back' || i === 2999) return null; } return null; }
function solve(x0, ut, vt, lean) { let lo = 2.2, hi = 11, best = null; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, r = trial(x0, 0, m, lean); if (!r || r.v < vt) lo = m; else hi = m; best = m; } const r = trial(x0, 0, best, lean) || { t: 1.2, u: x0 }; return { v0: best, vx: clamp((ut - (lean ? r.u : x0)) / r.t, -.7, .7) }; }

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'skee', challenge: 'Easy holes catch more balls; Hard holes are tighter and the lane leans; Pro tighter still, with livelier rings and a stronger lean.', onChallenge: () => bar(), looksTitle: "Board color", looks: [["Boardwalk","#0E1B3A","#0E1B3A"],["Plum","#3A1430","#3A1430"],["Sea glass","#0E4A4A","#0E4A4A"],["Pier black","#141414","#141414"],["Lagoon","#0F3A5A","#0F3A5A"],["Forest","#123A24","#123A24"],["Crimson","#5A0E14","#5A0E14"],["Slate","#3A4250","#3A4250"]], motion: "Tilt the phone to move the ball, then swing it forward to roll. A soft swing finds the low rings, a hard one the top cups.", swing: s => swing(s), name: 'Alley roll', cpu: 'Against the computer, nine balls each:', solo: 'By yourself, nine balls for your best score', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FFF1E0', pt2: '#D7BC9A', pbg: '24,13,8', pac: '#F2B54A', pon: '#241302' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.skee .pl small{font-variant-numeric:tabular-nums}.skee .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'skee-base.jpg'), glow = G.texture(B + 'skee-glow.jpg'), mask = G.texture(B + 'skee-mask.jpg'), near = G.texture(B + 'skee-near.jpg');
  const ballM = G.mesh(globe(3, (x, y, z) => { const k = .5 + .5 * Math.sin(x * 9 + 3 * Math.sin(y * 7 + z * 5)); return [mix(.52, .72, k), mix(.36, .52, k), mix(.20, .30, k), .14]; })), I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  // what stands in front of the ball on the rings: the walls of the rings, and the board itself round the holes
  const band = r => lathe([[r - .006, 0, [0, 0, 0, 1]], [r - .006, .06, [0, 0, 0, 1]], [r + .006, .06, [0, 0, 0, 1]], [r + .006, 0]], 64), ringsM = WALLS.map(r => G.mesh(band(r))), cupM = G.mesh(band(.06));
  const boardM = G.mesh((() => { const a = [], n = [], c = [], ix = [], N = 64, du = .80 / N, dv = 1.0 / N; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = -.40 + (i + .5) * du, v = -.44 + (j + .5) * dv; if (HOLES.some(([hu, hv, r]) => Math.hypot(u - hu, v - hv) < r)) continue; const b = a.length / 3; for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { a.push(-.40 + (i + p) * du, -.44 + (j + q) * dv, 0); n.push(0, 0, 1); c.push(0, 0, 0, 1); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return { a, n, c, i: ix }; })());
  let time = 0, zoom = 0, flash = 0, drag = null, waits = null, rumble = 0;
  const ball0 = x => ({ ph: 'wait', x: x || 0, y: Y0, vx: 0, vy: 0, q: [0, 0, 0, 1], t: 0, in: 1 });
  const fresh = () => ({ turn: 0, score: [0, 0], n: [0, 0], log: [[], []], b: ball0(0), phase: 'aim', t: 0, best: best(on() ? U.challenge : 'normal'), ck: on() ? U.challenge : 'normal', think: null }), on = () => U && U.on();
  const best = k => +keep.get('skee-best-' + k) || (k === 'normal' ? +keep.get('skee-best') || 0 : 0), rules = () => { K = KS[Math.max(0, ['easy', 'normal', 'hard', 'pro'].indexOf(S.ck))]; }; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && S.b.ph === 'wait' && !me().cpu && !me().far && !U.open();
  function bar() {
    if (!U.on()) return; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: (S.log[i].slice(-3).join('  ') || (S.n[i] < BALLS ? `${BALLS - S.n[i]} balls` : '')) + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[KS.indexOf(K)] : ''), on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n[S.turn] > 1 ? '' : me().far ? `${me().name} is rolling.` : me().cpu ? '' : U.touch ? 'Slide to place the ball, then flick it up the lane. A soft flick finds the low rings, a hard one the top cups.' : 'Drag the ball sideways to place it, then flick it up the lane. Soft for the low rings, hard for the top cups.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), n: S.n.slice(), log: S.log.map(l => l.slice(-9)), over: S.phase === 'over' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 900)); S.n = m.n.map(v => clamp(v | 0, 0, BALLS)); S.log = (m.log || [[], []]).map(l => l.map(v => v | 0)); S.phase = m.over ? 'over' : 'aim'; S.ck = U.challenge; rules(); S.b = ball0(0); bar(); if (m.over) U.say(won(S.score), 3000, true); }
  function start() { S = fresh(); rules(); drag = null; waits = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (U.mode === 'two' && !U.net) U.say(U.who[0].name, 1200); }
  function stop() { S = fresh(); rules(); drag = null; waits = null; }
  /** a roll: x0 = where from, vx = sideways, v0 = how hard */
  function roll(s, from) { if (S.phase !== 'aim' || S.b.ph !== 'wait') return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); const b = S.b; b.x = clamp(s.x0, -.30 + BR, .30 - BR); b.vx = clamp(s.vx, -.7, .7); b.vy = clamp(s.v0, 1, 11); b.lean = U.on() ? leanOf(S.turn, S.n[S.turn]) : 0; b.ph = 'lane'; b.in = 0; S.phase = 'roll'; S.t = 0; drag = null; U.hint(''); snd.wake(); snd.noise(.25, 180, .25, { type: 'lowpass', to: 70 }); }
  function ev(k, s) { const g = clamp(s / 3, 0, 1); if (g < .03) return; if (k === 'ring') { snd.tone(.16 * g + .02, 1150 + R() * 300, .10, { type: 'triangle', to: 900 }); snd.noise(.05 * g, 3200, .03); } else { snd.noise(.22 * g + .02, 300, .08, { type: 'lowpass', to: 110 }); } }
  function scored(pts) {
    const i = S.turn, auto = !U.on(); S.phase = 'show'; S.t = 0; flash = pts >= 50 ? 1 : .4; const k = pts >= 100 ? 5 : pts >= 50 ? 4 : pts >= 30 ? 2 : 1; for (let j = 0; j < k; j++) snd.tone(.10, 523 * Math.pow(2, [0, 4, 7, 12, 16][j] / 12), .25, { at: .08 + j * .07, type: 'triangle' }); snd.noise(.3, 260, .12, { type: 'lowpass', to: 90 });
    if (auto) { S.score[0] = (S.score[0] + pts) % 1000; return; } S.score[i] += pts; S.n[i]++; S.log[i].push(pts); if (U.touch && navigator.vibrate && !me().cpu && !me().far) navigator.vibrate(pts >= 50 ? [20, 40, 30] : 18); U.say(pts ? (pts >= 100 ? '100!' : String(pts)) : 'No score', 1100, pts >= 50); bar();
  }
  function next() {   // the ball comes back; after three, the other player
    S.b = ball0(S.b.x); const two = U.who.length > 1, i = S.turn; if (!U.on()) { if (S.n[0]++ >= BALLS - 1) { S.n[0] = 0; S.score[0] = 0; } S.phase = 'aim'; S.think = null; return; }
    if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1100); return; }
    const done = two ? S.n[0] >= BALLS && S.n[1] >= BALLS : S.n[0] >= BALLS;
    if (done) { S.phase = 'over'; if (!two && S.score[0] > S.best) { S.best = S.score[0]; keep.set('skee-best-' + S.ck, S.best); } bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); if (two) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, two ? 1600 : 500); return; }
    const sw = two && S.n[i] % 3 === 0 && S.n[i] > 0 && S.n[1 - i] < BALLS; if (sw) S.turn = 1 - i; S.phase = 'aim'; S.think = null; if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() }); bar(); if (sw) U.say(me().you ? 'Your turn' : me().name, 1100);
  }
  function cpu(m, dt) {   // the computer picks a ring, then rolls a little off it
    const auto = !U.on(), e = auto ? LV.auto : LV[U.level]; if (S.think == null) { S.think = auto ? 1.4 + R() * 1.2 : .9 + R() * .7; const r = R(), pick = auto || U.level !== 'hard' ? (r < .25 ? HOLES[5 + (R() * 2 | 0)] : r < .7 ? HOLES[0] : HOLES[1]) : (r < .45 ? HOLES[5 + (R() * 2 | 0)] : HOLES[0]); S.aim = [pick[0] + gauss() * e, pick[1] + .05 + gauss() * e * 1.2]; S.x0 = clamp(S.aim[0] * .4 + gauss() * .05, -.25, .25); }
    S.think -= dt; const b = S.b; b.x = mix(b.x, S.x0, 1 - Math.exp(-dt * 4)); if (S.think > 0 || S.think > -.7 && !m.onKick) return; S.think = null; const ln = U.on() ? leanOf(S.turn, S.n[S.turn]) : 0, s = solve(b.x, S.aim[0], S.aim[1], ln ? ln * (1 + gauss() * e * 4) : 0); roll({ x0: b.x, vx: s.vx, v0: s.v0 });
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.5); if (U.open() && U.on() && S.phase === 'aim') return; S.t += dt; const b = S.b; b.in = Math.max(0, b.in - dt * 2.2);
    if (S.phase === 'aim' && (!U.on() || me().cpu)) cpu(m, dt);
    if (S.phase === 'roll') { const n = Math.max(2, Math.ceil(dt * 480)), h = dt / n; for (let k = 0; k < n; k++) { const e = move(b, h, ev); if (e === 'launch') { snd.noise(.3, 500, .08, { type: 'lowpass', to: 200 }); snd.tone(.12, 210, .07, { to: 130 }); } else if (e === 'land') { snd.noise(.28, 240, .1, { type: 'lowpass', to: 90 }); } else if (e === 'back') { b.ph = 'back'; S.t = 0; if (U.on()) U.say('Too soft', 900); } else if (e === 'drop') break; }
      if (b.ph === 'lane' && (rumble -= dt) < 0) { rumble = .08; snd.noise(.10 * clamp(Math.abs(b.vy) / 4, .2, 1), 160, .15, { type: 'lowpass', atk: .04 }); }
      b.q = qTurn(b.q, b.ph === 'lane' ? [-b.vy / BR, b.vx / BR, 0] : b.ph === 'board' ? [-b.vv / BR, b.vu / BR, 0] : [-8, 0, 0], dt);
      if (b.ph === 'drop') { b.t += dt; if (b.t > .3) scored(b.pts); } else if (b.ph === 'back' && S.t > .5) { S.phase = 'show'; S.t = 0; scored(0); } else if (S.t > 9) { S.phase = 'show'; S.t = 0; scored(0); } }
    else if (S.phase === 'show' && S.t > 1.1) next();
    const want = S.phase === 'roll' && (b.ph === 'fly' || b.ph === 'board' || b.ph === 'drop' || b.ph === 'lane' && b.y > 1.4) || S.phase === 'show' && S.t < .8 && b.ph !== 'back' ? 1 : 0; zoom += (want - zoom) * (1 - Math.exp(-dt * (want ? 3.4 : 2.6)));
  }
  // ---- the picture
  const pA = RM.pic(0, Y0 - .06, zl(Y0)), pB = RM.pic(0, 3.5, 2.66), pC = RM.pic(0, 3.0, 1.5), pN = [RM.pic(-.40, ...onB(-.40, -.45, 0).slice(1)), RM.pic(.40, ...onB(.40, .58, .14).slice(1))];
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (on) { s = Math.max(Math.min(h / (pB[1] - pA[1]), w / .44) * .97, W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * (pB[1] - pA[1]) - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 - over * .3; }
    else { s = Math.min(w / .40, h / .62); cy = t + h * (h > w ? .30 : .38) + s * pC[1]; }
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)); const nw = pN[1][0] - pN[0][0], nh = pN[1][1] - pN[0][1], s1 = Math.max(s, Math.min(w / nw, h / nh) * .96), z = zoom * (on ? 1 : .7), s2 = Math.exp(mix(Math.log(s), Math.log(s1), z)), k = s1 > s ? (s2 - s) / (s1 - s) : 0;
    const cx = I.l + w / 2, ty = t + h / 2 + s2 * (pN[0][1] + pN[1][1]) / 2; RM.look(s2 * (1 + .003 * (m.kick || 0)), clamp(cx, W - s2 * CAM.tx, s2 * CAM.tx), clamp(mix(cy, ty, k), H - s2 * CAM.ty, s2 * CAM.ty), 0); return z;
  }
  const SEG = [[0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 1, 0], [0, 0, 1, 0], [0, .5, 0, 0], [0, 1, 0, .5], [0, .5, 1, .5]], DIG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  function digits(s, x0, on) { const z0 = 2.176, hgt = .088, wd = .036, gap = .058; [...s].forEach((c, k) => { const lit = DIG[c] || '0000000', x = x0 + k * gap; SEG.forEach((g, i) => { const a = G.at(x + g[0] * wd, 3.461, z0 + g[1] * hgt), e = G.at(x + g[2] * wd, 3.461, z0 + g[3] * hgt), wp = Math.max(.8, RM.s * .005 / a[3]), lt = lit[i] === '1'; G.line(a[0], a[1], e[0], e[1], wp, wp, lt ? [1, .20, .07] : [.20, .03, .015], lt ? on : .5, 'line', lt ? 1 : 0); }); }); }
  const pos = b => b.ph === 'board' ? onB(b.u, b.v2, BR) : b.ph === 'drop' ? onB(mix(b.u, b.hole[0], clamp(b.t / .12, 0, 1)), mix(b.v2, b.hole[1], clamp(b.t / .12, 0, 1)), BR - .09 * ease(clamp(b.t / .3, 0, 1))) : b.ph === 'fly' ? b.p : b.y > LEND ? [b.x, b.y, humpZ((b.y - LEND) / HUMP) + BR] : [b.x, b.y, zl(b.y) + BR];
  function draw(m) {
    if (!U.layout()) return; const z = look(m), k = m.kick || 0, g = .25 + .38 * k + .25 * (m.bass || 0) + .8 * flash; G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .04 * k, nearTex: near, near: clamp(z * 2.4 - .25, 0, 1), X: NEAR });
    G.lights = [[0, 2.55, 2.7, .4, [2.6, 2.4, 2.1]], [0, 1.0, 2.3, .4, [1.4, 1.2, .95]], [0, -2.5, 2.2, 2.5, [5, 4.2, 3.4]], [0, 1.6, 3.15, 1, [2.2, 1.9, 1.6]], [0, 3.34, 2.43, .3, [.7 * (1 + k), .35, .5]]]; G.sky = [.24, .19, .15]; G.gnd = [.20, .12, .06];
    const b = S.b, P = pos(b), e = S.phase === 'aim' ? b.in : 0, P2 = [P[0] + (b.ph === 'wait' ? .25 * e * e : 0), P[1], P[2]], show = !(b.ph === 'drop' && b.t > .3);
    if (show && (b.ph === 'lane' || b.ph === 'wait')) G.flat(P2[0], P2[1] + .01, zl(P2[1]) + .001, BR * 1.3, BR * 1.2, [0, 0, 0], .5); else if (show && b.ph === 'board') { const q = G.at(...onB(b.u, b.v2 - .012, 0)); G.spot(q[0], q[1], RM.s * BR * 1.1 / q[3], RM.s * BR * .7 / q[3], [0, 0, 0], .45, 'shade', 0); } G.flush(); G.solid();
    G.draw(boardM, pose(O, QB), { al: 0, deep: true }); for (const r of ringsM) G.draw(r, pose(O, QB), { al: 0, deep: true }); for (const [u, v] of CUPS) G.draw(cupM, pose(onB(u, v, 0), QB), { al: 0, deep: true });
    if (show) G.draw(ballM, pose(P2, b.q, BR), { shine: 1.2 });
    if (mine() && !drag && b.in <= 0) { const q = G.at(P2[0], P2[1], zl(P2[1]) + .002), r = BR * RM.s / q[3] * (1.6 + .12 * Math.sin(time * 3)); G.spot(q[0], q[1], r, r * .6, [1, .82, .5], .55, 'ring'); }
    const ln = U.on() && (S.phase === 'aim' || S.phase === 'roll' && b.ph === 'lane') ? leanOf(S.turn, S.n[S.turn]) : 0;
    if (ln) { const n = Math.abs(ln) > .5 ? 3 : 2, d = Math.sign(ln), c = [1, .82, .5]; for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * .085 * d, y = .8, a = G.at(x - .03 * d, y + .05, zl(y + .05) + .002), m0 = G.at(x + .03 * d, y, zl(y) + .002), e2 = G.at(x - .03 * d, y - .05, zl(y - .05) + .002), wp = Math.max(1.5, RM.s * .009 / m0[3]); G.line(a[0], a[1], m0[0], m0[1], wp, wp, c, .85, 'line', 0); G.line(m0[0], m0[1], e2[0], e2[1], wp, wp, c, .85, 'line', 0); } }   /* chevrons on the lane: which way it leans, and how hard */
    const i = U.on() ? S.turn : 0, lit = .85 + .15 * k; digits(String(Math.min(999, S.score[i])).padStart(3, ' '), -.146, lit); digits(String(U.on() ? Math.max(0, BALLS - S.n[i]) : Math.max(0, BALLS - S.n[0])), .132, lit); G.flush();
  }
  // ---- your hand: slide to place, flick toward a ring
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, x, y, x0: S.b.x, pts: [[x, y, performance.now()]] }; S.b.in = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } if (!mine()) { drag = null; return; } const [x, y] = U.spot(e), P = drag.pts; P.push([x, y, performance.now()]); if (P.length > 60) P.shift();
    if (!drag.up && Math.abs(y - drag.y) < Math.max(24, Math.abs(x - drag.x) * .8)) { const Yp = G.at(0, Y0, zl(Y0) + BR)[1], d = RM.hit(x, Yp, [0, 0, 1], zl(Y0) + BR)[0] - RM.hit(drag.x, Yp, [0, 0, 1], zl(Y0) + BR)[0], b = S.b, n = clamp(drag.x0 + d, -.27, .27); b.q = qTurn(b.q, [0, (n - b.x) / BR, 0], 1); b.x = n; } else if (drag.y - y > 24) drag.up = true;
  });
  cv.addEventListener('pointerup', e => {   // the ball goes where the finger was going: a point on the rings
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]); let lo = i; while (lo > 0 && now - P[lo - 1][2] < 400) lo--; if (P[lo][1] - E[1] < Math.max(30, G.H * .04)) return;
    const tx = E[0] + (E[0] - P[j][0]) / f * 100, ty = E[1] + (E[1] - P[j][1]) / f * 100, ray = RM.ray(tx, ty), d = V.sub(CAM.eye, O), t = -V.dot(d, NB) / (V.dot(ray, NB) || 1e-6), hp = [0, 1, 2].map(k => CAM.eye[k] + ray[k] * t), ut = clamp(hp[0], -.36, .36), vt = clamp(V.dot(V.sub(hp, O), DV), -.40, .54);
    const k = (P[j][1] - E[1]) / f * 1000 / G.H, v0 = power(k), r = trial(S.b.x, 0, v0), vx = clamp((ut - S.b.x) / (r ? r.t : .6), -.7, .7);   // k: screens a second, upward
    roll({ x0: S.b.x, vx: vx + gauss() * .01, v0: v0 * (1 + gauss() * .01) });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  /** how hard: a slow flick barely clears the hump, a fast one reaches the hundreds */
  const power = k => clamp(k < 3 ? 2.8 + .8 * (k - .5) : 4.8 + 2.2 * (k - 3), 2.3, 11);
  let kAim = [0, 0]; function key(e) { if (!mine()) return false; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { if (e.shiftKey) { S.b.x = clamp(S.b.x + d[0] * .02, -.27, .27); } else { kAim = [clamp(kAim[0] + d[0] * .02, -.36, .36), clamp(kAim[1] + d[1] * .02, -.40, .54)]; U.say(`Aiming at ${Math.round(kAim[0] * 100)}, ${Math.round(kAim[1] * 100)}`, 600); } return true; } if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) { const s = solve(S.b.x, kAim[0], kAim[1]); roll({ x0: S.b.x, vx: s.vx, v0: s.v0 }); } return true; } return false; }
  // ---- motion: tilt places the ball, a swing rolls it
  function mo(dt) { const M = U.motion; if (!M.on || !mine() || drag) return; const b = S.b, n = clamp(M.tilt[0] / 18 * .27, -.27, .27), x = b.x; b.x = mix(x, n, 1 - Math.exp(-dt * 8)); b.q = qTurn(b.q, [0, (b.x - x) / BR, 0], 1); b.in = 0; }
  function swing(s) { if (!mine() || drag) return; const p = s.power, v0 = p < .75 ? 2.7 + 2.8 * p : 4.8 + 17 * (p - .75); roll({ x0: S.b.x, vx: clamp(s.side * .45, -.7, .7), v0: v0 * (1 + gauss() * .01) }); }
  return U.api({ T: { get S() { return S; }, roll, solve, trial, power: k => power(k) }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(dt); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); }, hear(m) { if (m.k === 'shot' && m.s && me().far) roll(m.s, true); else if (m.k === 'state' && U.guest && m.st) { if (S.phase === 'aim' || S.phase === 'over' || !m.st.n[0] && !m.st.n[1]) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, move, trial, solve };
})();
if (typeof module !== 'undefined') module.exports = Skee;
