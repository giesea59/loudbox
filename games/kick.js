'use strict';
/* Field goal for the "Under the Lights" set: a stadium at night, three seconds on the clock. games/kick-base.jpg is the rendered stadium,
   kick-glow.jpg its lamps and ribbon boards alone, kick-near.jpg the goal end sharper; the ball, the line of scrimmage and the flags on
   the uprights are live. Flick up from the ball to kick: the flick gives strength and direction, a curve in it hooks the ball.
   By yourself (each make moves you back five yards, three misses and you are out), kick for kick against the computer, or two players
   passing the phone. When nobody plays, a kicker practises by himself. Needs games/parlor.js. x right, y downfield toward the posts,
   z up; meters, as in loudbox-2/games3d/kick.py: the uprights stand on y = 0. */
const Kick = (() => {
const F = .5, { clamp, mix, V, pose, qMul, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const YD = .9144, BAR = 3.05, POST = 2.82, UP = 10, RB = .09, GR = 9.81, KD = .009, EL = 37 * Math.PI / 180, HASH = 2.82, FW = 53.333 * YD / 2;
const CAM = { eye: [0, -62, 4.6], at: [0, 0, -2], up: [0, 0, 1], tx: .78, ty: .5 }, NEAR = [.34, .12, .32, .40];
const SEGS = [[[-POST, 0, BAR], [-POST, 0, BAR + UP], .055, 'left'], [[POST, 0, BAR], [POST, 0, BAR + UP], .055, 'right'], [[-POST, 0, BAR], [POST, 0, BAR], .07, 'bar'],
  [[0, 0, BAR], [0, .45, BAR - .12], .095, 'neck'], [[0, .45, BAR - .12], [0, 1.9, BAR - .6], .095, 'neck'], [[0, 1.9, BAR - .6], [0, 1.9, 0], .42, 'pad']];
const ROUNDS = [25, 32, 38, 44, 50], LONG = 55, MPH = .44704;
const LV = { easy: { aim: .055, pow: .13, hook: .6, think: 1.4 }, normal: { aim: .034, pow: .085, hook: .35, think: 1.1 }, hard: { aim: .019, pow: .05, hook: .2, think: .9 }, auto: { aim: .022, pow: .06, hook: .3, think: 2.2 } };
const CHL = [{ wind: 0, min: 0, gust: 0, D: -5 }, { wind: 17, min: 0, gust: 0, D: 0 }, { wind: 23, min: 4, gust: .3, D: 0 }, { wind: 28, min: 8, gust: .5, D: 5 }];   /* the challenge: easy, normal, hard, pro. wind: the strongest in mph; gust: how much it rises and falls while the ball is up; D: yards added to every kick */
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const speedOf = p => 13 + 20 * p;
/* ---- the ball in the air: gravity, the air holding it back (it moves through air that is itself moving: the wind), and the hook,
   a push to one side from a ball struck off its middle, that fades as the ball slows */
function fly(b, h, wind) {
  const v = b.v, rx = v[0] - wind[0], ry = v[1] - wind[1], rz = v[2], s = Math.hypot(rx, ry, rz), hs = Math.hypot(v[0], v[1]) || 1, k = b.hook * clamp(hs / 25, 0, 1.2);
  v[0] += (-KD * s * rx + k * v[1] / hs) * h; v[1] += (-KD * s * ry - k * v[0] / hs) * h; v[2] += (-KD * s * rz - GR) * h;
  for (let i = 0; i < 3; i++) b.p[i] += v[i] * h;
}
/** the ball against a pipe from a to c, r thick: it bounces off, and says which pipe */
function knock(b, a, c, r) {
  const ab = V.sub(c, a), t = clamp(V.dot(V.sub(b.p, a), ab) / V.dot(ab, ab), 0, 1), q = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t], d = V.sub(b.p, q), l = Math.hypot(...d);
  if (l >= r + RB || l < 1e-6) return false; const n = d.map(x => x / l), vn = V.dot(b.v, n); if (vn >= 0) return false;
  for (let i = 0; i < 3; i++) { b.v[i] -= 1.5 * vn * n[i]; b.p[i] = q[i] + n[i] * (r + RB); } b.v = b.v.map(x => x * .8); b.spin *= -.6; return true;
}
/** one small step; what happened: '' or { k: 'post'|'bar'|'neck'|'pad'|'plane'|'ground', x, z } */
function step(b, h, wind) {
  const y0 = b.p[1], x0 = b.p[0], z0 = b.p[2]; fly(b, h, wind); b.t += h;
  if (y0 < 0 && b.p[1] >= 0) { const f = -y0 / (b.p[1] - y0); return { k: 'plane', x: x0 + (b.p[0] - x0) * f, z: z0 + (b.p[2] - z0) * f }; }
  if (Math.abs(b.p[1]) < 2.4 && Math.abs(b.p[0]) < POST + .6) for (const [a, c, r, k] of SEGS) if (knock(b, a, c, r)) return { k: k === 'left' || k === 'right' ? 'post' : k, side: k, s: Math.hypot(...b.v) };
  if (b.p[2] < RB && b.v[2] < 0) { b.p[2] = RB; const hard = -b.v[2]; b.v[2] = hard * .45; b.v[0] *= .7; b.v[1] *= .7; b.spin *= .5; return hard > 1.2 ? { k: 'ground', s: hard } : ''; }
  return '';
}
/** where a kick from p with speed s, aim a (radians, right of straight downfield) and hook k crosses the goal line: { x, z } or null when it comes down first */
function cross(p, s, a, k, wind) {
  const b = { p: p.slice(), v: [s * Math.cos(EL) * Math.sin(a), s * Math.cos(EL) * Math.cos(a), s * Math.sin(EL)], hook: k, spin: 0, t: 0 }, h = 1 / 120;
  for (let i = 0; i < 900; i++) { const y0 = b.p[1], x0 = b.p[0], z0 = b.p[2]; fly(b, h, wind); if (y0 < 0 && b.p[1] >= 0) { const f = -y0 / (b.p[1] - y0); return { x: x0 + (b.p[0] - x0) * f, z: z0 + (b.p[2] - z0) * f }; } if (b.p[2] < 0) return null; }
  return null;
}
/** the kick a good kicker would make from p in this wind: aimed to split the uprights, with the strength to clear the bar by a few meters */
function solve(p, wind, k = 0) {
  let a = Math.atan2(-p[0], -p[1]), pw = 1;
  for (let it = 0; it < 3; it++) {
    let lo = .05, hi = 1.2; for (let j = 0; j < 16; j++) { const m = (lo + hi) / 2, c = cross(p, speedOf(m), a, k, wind); if (c && c.z > BAR + 3.5) hi = m; else lo = m; } pw = Math.min(1.2, hi + .04);
    const c = cross(p, speedOf(pw), a, k, wind); if (!c) break; a -= Math.atan2(c.x, -p[1]) * .95;
  }
  return { a, p: pw };
}

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const U = table(o, { id: 'kick', name: 'Field goal', menu: d => teams(d), press: (k, b) => press(k, b), cpu: 'Kick for kick against the computer, five rounds:', solo: 'By yourself: back five yards for every make', two: 'Two players, passing the phone', friend: false,
    motion: 'Hold the phone out in front of you and swing it up through the ball to kick: harder goes farther. Lean it left or right before the swing to aim; twist through the swing to hook it.', swing: s => swing(s), challenge: 'harder brings stronger wind that gusts while the ball is in the air, and Pro kicks from five yards farther back. Easy is calm and five yards closer.',
    colors: { pt1: '#F4F1E8', pt2: '#AEB6C8', pbg: '6,10,24', pac: '#F2B51C', pon: '#171000' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (solo()) return `<p>You made ${S.made}${S.long ? `, the longest from ${S.long} yards` : ''}. ${S.made >= S.best && S.made ? 'Your best yet.' : `Your best is ${S.best}.`}</p>`; const t = S.score, n = U.who.map(w => w.name); return `<p>${t[0] === t[1] ? 'Even' : `${t[0] > t[1] ? n[0] : n[1]} won`}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.kick .pl small{font-variant-numeric:tabular-nums}.kick .kw[hidden]{display:none}.kick .kw{position:absolute;right:12px;top:calc(var(--it,0px) + 76px);display:flex;align-items:center;gap:7px;padding:5px 11px 5px 8px;border-radius:16px;background:rgba(6,10,24,.62);font-weight:600;font-size:14px;pointer-events:none;font-variant-numeric:tabular-nums}.kick .kw b{display:inline-block;width:18px;text-align:center;color:#F2B51C;font-size:17px;line-height:1}.kick .kp{position:absolute;left:50%;bottom:calc(var(--ib,0px) + 96px);width:160px;height:8px;margin-left:-80px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden;pointer-events:none}.kick .kp i{display:block;height:100%;width:0;background:linear-gradient(90deg,#F2B51C 0 83%,#FF5A2A 83%)}';
  U.root.append(st); const kw = document.createElement('div'); kw.className = 'kw'; kw.innerHTML = '<b>↑</b><span></span>'; U.root.append(kw); const kp = document.createElement('div'); kp.className = 'kp'; kp.hidden = true; kp.innerHTML = '<i></i>'; U.root.append(kp);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'kick-base.jpg'), glow = G.texture(B + 'kick-glow.jpg'), near = G.texture(B + 'kick-near.jpg'), mask = G.texture(B + 'kick-mask.jpg');
  st.textContent += ".kick .tm{margin-top:4px}.kick .tm p{margin:8px 0 6px;font-weight:600}.kick .tm .sw{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(240px,32vh);overflow:auto;padding:2px}.kick .tm .sw button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left;border-radius:20px}.kick .tm i{width:20px;height:20px;border-radius:50%;flex:none;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.kick .tm .sw button.on{box-shadow:inset 0 0 0 2px var(--pac)}.kick .tm label{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px}.kick .tm input[type=color]{width:40px;height:32px;border:0;padding:0;background:none}.kick .tm .lt{width:11em;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-weight:700;text-transform:uppercase;padding:0 10px}.kick .tm .fp{justify-content:center;min-height:40px;border-radius:20px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600;cursor:pointer;margin-top:10px;position:relative;text-align:center}.kick .tm .fp input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}";
  let time = 0, flash = 0, keys = { l: 0, r: 0, hl: 0, hr: 0 }, charge = null, track = [], trail = [], view = null;
  const fresh = () => ({ phase: 'ready', t: 0, D: 20, hx: 0, wind: [0, 0], mph: 0, turn: 0, round: 0, sudden: false, score: [0, 0], made: 0, miss: 0, kicks: 0, long: 0, best: bestGet(), ball: null, res: null, by: 0, aimK: 0, hookK: 0, think: 0 });
  const solo = () => U.mode === 'solo', duel = () => U.mode === 'cpu' || U.mode === 'two', you = () => U.on() && !U.open() && (solo() || U.mode === 'two' || U.mode === 'cpu' && S.turn === 0);
  const CK = () => U.on() && CHL[U.ch()] || CHL[1], bestK = () => 'kick-best-' + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : U.challenge[0].toUpperCase() + U.challenge.slice(1); return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' ? keep.get('kick-best') : 0) || 0; }   /* the old single best counts as Normal's */
  const gusty = () => { const g = CK().gust, w = S.wind; if (!g) return w; const f = 1 + g * Math.sin(S.ball.t * 2.6 + S.gph) * Math.sin(S.ball.t * 1.1 + S.gph * 2); return [w[0] * f, w[1] * f]; };   /* the wind rising and falling under the ball in flight */
  S = fresh();
  function winds() { const c = CK(), m = Math.round(c.min + R() * R() * (c.wind - c.min)), a = R() * 6.2832; S.gph = R() * 6.2832; S.mph = m; S.wind = [Math.sin(a) * m * MPH, Math.cos(a) * m * MPH]; }
  function place() {   // the ball on the block, D yards from the uprights, on a hash or in the middle
    const P = [-HASH, 0, HASH]; if (!(duel() && S.turn === 1)) { S.hx = solo() ? (S.kicks < 2 ? 0 : P[Math.floor(R() * 3)]) : U.on() ? P[Math.floor(R() * 3)] : (R() - .5) * 2 * HASH; if (!(duel() && S.turn === 1)) winds(); }
    S.ball = { p: [S.hx, -S.D * YD, .2], v: [0, 0, 0], hook: 0, spin: 0, ang: 0, t: 0, out: false }; S.res = null; S.phase = 'ready'; S.t = 0; S.aimK = 0; S.hookK = 0; trail = []; charge = null; kp.hidden = true;
    S.think = (U.on() ? (LV[U.level] || LV.normal) : LV.auto).think * (.8 + .4 * R()); wind(); bar();
  }
  function wind() { const a = Math.atan2(S.wind[0], S.wind[1]) * 180 / Math.PI; kw.querySelector('b').style.transform = `rotate(${a.toFixed(0)}deg)`; kw.querySelector('b').style.opacity = S.mph ? 1 : .3; kw.querySelector('span').textContent = S.mph ? `${S.mph} mph` : 'Calm'; }
  function bar() {
    if (!U.on()) return;
    if (solo()) U.bar([{ name: 'You', big: S.made, small: chTag(S.phase === 'over' ? `Longest ${S.long || '–'} yd` : `From ${S.D} yd · ${'●'.repeat(S.miss)}${'○'.repeat(3 - S.miss)}`) }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: chTag(S.phase === 'over' ? '' : i === S.turn ? `Kicking from ${S.D}` : '', i), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'ready' || !you() || S.kicks > 1 ? '' : U.touch ? 'Flick up from the ball to kick: faster goes farther. Curve the flick to hook it.' : 'Drag up through the ball and let go: faster goes farther, a curve hooks it. Or aim with the arrows and hold Space.');
  }
  function start(mode) {
    S = fresh(); S.turn = 0; S.D = (solo() ? 20 : ROUNDS[0]) + CK().D; place();
    U.say(solo() ? `From ${S.D} yards` : mode === 'two' ? `${U.who[0].name}, from ${S.D}` : `Your kick, from ${S.D}`, 1300);
  }
  function stop() { S = fresh(); S.D = 25 + Math.round(R() * 6) * 5; place(); }
  // ---- a kick: strength p (1 is a full swing, more is overswung and wilder), aim a in radians from straight at the middle, hook k
  function boot(p, a, k, who) {
    if (S.phase !== 'ready') return; const b = S.ball, base = Math.atan2(-b.p[0], -b.p[1]), wild = p > 1 ? gauss() * (p - 1) * .12 : 0, s = speedOf(clamp(p, .05, 1.2)), A = base + a + wild;
    b.v = [s * Math.cos(EL) * Math.sin(A), s * Math.cos(EL) * Math.cos(A), s * Math.sin(EL)]; b.hook = clamp(k, -2.2, 2.2); b.spin = -(11 + 4 * p); b.t = 0; S.phase = 'fly'; S.t = 0; S.by = who; S.res = null; S.hit = '';
    const pw = clamp(p, 0, 1); snd.wake(); snd.tone(.28 * pw + .12, 120, .14, { to: 55 }); snd.noise(.2 * pw + .08, 700, .06, { type: 'lowpass' }); snd.noise(.06, 2400, .03, { q: 2 });
    if (who === 0 && U.touch && navigator.vibrate && you()) navigator.vibrate(18); U.hint(''); kp.hidden = true;
  }
  function cpuKick() {   // the computer, or the kicker practising: the right kick for this wind, give or take how good it is
    const L = U.on() ? LV[U.level] || LV.normal : LV.auto, b = S.ball, k = gauss() * L.hook, sv = solve(b.p, S.wind, k), base = Math.atan2(-b.p[0], -b.p[1]);
    boot(clamp(sv.p + gauss() * L.pow + (U.on() ? 0 : .03), .1, 1.15), sv.a - base + gauss() * L.aim, k, 1);
  }
  /** the ball has crossed the goal line, come down short, or stopped: the call */
  function call(good, why) {
    if (S.res) return; S.res = { good, why }; S.t = 0; flash = good ? 1 : 0; const live = U.on(), y = S.ball.p, near = good && S.hit === 'post';
    if (good) { snd.noise(.16, 900, 2.2, { type: 'bandpass', q: .5, atk: .25 }); snd.noise(.10, 2400, 1.6, { q: .6, atk: .3, at: .1 }); snd.tone(.07, 523, .35, { type: 'triangle', at: .05 }); snd.tone(.07, 784, .5, { type: 'triangle', at: .2 }); }
    else { snd.noise(.12, 380, 1.3, { type: 'lowpass', atk: .2 }); snd.tone(.05, 300, .5, { type: 'triangle', to: 190, at: .1 }); }
    if (!live) return; U.say(good ? (near ? 'Off the post and in' : 'It’s good') : why, 1500, good);
  }
  function judge(e) {
    if (e.k === 'plane' && !S.res) { const good = e.z > BAR && Math.abs(e.x) < POST; call(good, good ? '' : Math.abs(e.x) >= POST ? (e.x < 0 ? 'Wide left' : 'Wide right') : 'Short'); return; }
    if (e.k === 'post' || e.k === 'bar' || e.k === 'neck' || e.k === 'pad') { S.hit = e.k === 'post' ? 'post' : S.hit || e.k; snd.tone(clamp(e.s / 30, .05, .3), e.k === 'pad' ? 140 : 940, e.k === 'pad' ? .12 : .55, { type: 'triangle', to: e.k === 'pad' ? 90 : 900 }); if (e.k !== 'pad') snd.tone(clamp(e.s / 50, .03, .15), 1410, .4); return; }
    if (e.k === 'ground') { snd.tone(clamp(e.s / 30, .03, .14), 95, .1, { to: 70 }); snd.noise(clamp(e.s / 40, .02, .1), 500, .08, { type: 'lowpass' }); if (!S.res && S.ball.p[1] < 0) call(false, S.hit === 'post' ? 'Off the upright' : S.hit === 'bar' ? 'Off the crossbar' : 'Short'); }
  }
  function next() {   // after the call: the score, then the next kick or the end
    const good = S.res && S.res.good; S.kicks++;
    if (!U.on()) { S.D = 25 + Math.round(R() * 6) * 5; return place(); }
    if (solo()) { if (good) { S.made++; S.long = Math.max(S.long, S.D); S.D = Math.min(LONG + CK().D, S.D + 5); } else S.miss++; if (S.miss >= 3) return over(); place(); if (good) U.say(`From ${S.D}`, 900); return; }
    if (good) S.score[S.turn]++;
    const r = S.round, left = t => S.sudden ? (S.turn === 0 && t === 1 ? 1 : 0) : Math.max(0, ROUNDS.length - r - 1) + (S.turn === 0 && t === 1 ? 1 : 0), [a, b] = S.score;
    if (!S.sudden && (a + left(0) < b || b + left(1) < a)) return over();
    if (S.turn === 0) { S.turn = 1; place(); U.say(U.mode === 'two' ? `${U.who[1].name}, from ${S.D}` : `The computer, from ${S.D}`, 1100); return; }
    S.turn = 0; S.round++; if (S.sudden && a !== b) return over();
    if (S.round >= ROUNDS.length) { if (a !== b) return over(); S.sudden = true; S.D = Math.min(LONG + CK().D, (S.D || 50) + 3); U.say(`Tied: sudden death from ${S.D}`, 1500); place(); return; }
    S.D = ROUNDS[S.round] + CK().D; place(); U.say(U.mode === 'two' ? `${U.who[0].name}, from ${S.D}` : `Your kick, from ${S.D}`, 1100);
  }
  function over() {
    S.phase = 'over'; if (solo() && S.made > S.best) { S.best = S.made; keep.set(bestK(), S.best); }
    if (duel()) { const [a, b] = S.score; U.say(a === b ? 'Even' : U.mode === 'two' ? `${U.who[a > b ? 0 : 1].name} wins` : a > b ? 'You win' : 'The computer wins', 2200, true); }
    else U.say(`${S.made} made`, 1800, true);
    bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1700);
  }
  // ---- the game going on
  function tick(dt, m) {
    const kwOn = U.on(); if (kw.hidden === kwOn) kw.hidden = !kwOn;
    time += dt; flash = Math.max(0, flash - dt * .9); S.t += dt; if (U.open() && U.on()) return; const b = S.ball;
    if (S.phase === 'ready') {
      if (charge) { charge.p = Math.min(1.2, charge.p + dt / 1.05); kp.firstChild.style.width = (charge.p / 1.2 * 100).toFixed(1) + '%'; }
      if (keys.l || keys.r) S.aimK = clamp(S.aimK + (keys.r - keys.l) * .09 * dt, -.25, .25);
      if (!you()) { S.think -= dt; if (S.think < 0 && (U.on() || m.onKick || S.think < -1.2)) cpuKick(); }
    } else if (S.phase === 'fly') {
      const n = Math.max(2, Math.ceil(dt * 360)), h = dt / n;
      for (let i = 0; i < n && !b.out; i++) {
        const e = step(b, h, gusty()); if (e) judge(e);
        if (b.p[1] > 7 && b.p[2] < 1.6 + Math.max(0, b.p[1] - 7.3) / .85 * .42 + .4) { b.out = true; b.v = [0, 0, 0]; }   // into the crowd behind the goal: somebody keeps it
        if (Math.abs(b.p[0]) > FW + 6) { b.out = true; b.v = [0, 0, 0]; }
      }
      b.ang += b.spin * dt; trail.push(b.p.slice()); if (trail.length > 9) trail.shift();
      const slow = Math.hypot(...b.v) < .6 && b.p[2] < RB + .02; if (!S.res && (b.out || slow || S.t > 7)) call(false, b.p[1] < 0 ? 'Short' : 'No good');
      if (S.res && (S.t > (U.on() ? 1.9 : 1.4) || b.out && S.t > 1.2)) { S.phase = 'done'; S.t = 0; }
    } else if (S.phase === 'done') { if (S.t > .25) next(); }
  }
  // ---- the picture: framed so the ball and the whole goal are on the screen, closer for a short kick
  function look(m, dt = 1) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 6), bo = I.b + (on ? 40 : 8), w = W - I.l - I.r, h = H - t - bo, b = S.ball || { p: [0, -40, .2] };
    const pa = RM.pic(b.p[0], -S.D * YD - 1.5, 0), pt = RM.pic(0, 0, BAR + UP + (U.up ? 3 : 1)), pl = RM.pic(-POST - 3.5, 0, BAR), pr = RM.pic(POST + 3.5, 0, BAR);
    const x0 = Math.min(pa[0] - .03, pl[0]), x1 = Math.max(pa[0] + .03, pr[0]), y0 = pa[1], y1 = pt[1], fill = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty));
    let s = clamp(Math.min(w / (x1 - x0), h / (y1 - y0)), fill, Math.max(fill, 2300)); s *= 1 + .004 * (m.kick || 0);
    const cy = Math.min(Math.max(t + s * y1, t + h * (U.up ? .8 : .78) + s * y0), t + h + s * y0), tg = [s, I.l + w / 2 - s * (x0 + x1) / 2, cy], k = view ? 1 - Math.exp(-dt * 2.5) : 1; view = view ? view.map((v, i) => mix(v, tg[i], k)) : tg;
    const S2 = view[0]; RM.look(S2, clamp(view[1], W - S2 * CAM.tx, S2 * CAM.tx), clamp(view[2], H - S2 * CAM.ty, S2 * CAM.ty), 0); return S2 / fill;
  }
  const BR = .086, BL = .14, LEATHER = [.36, .15, .055, .5], WHITE = [.95, .94, .9, .3], prof = [];
  for (let i = 0; i <= 14; i++) { const z = -BL + 2 * BL * i / 14, r = BR * Math.pow(Math.max(0, 1 - (z / BL) ** 2), .72); prof.push(i < 14 ? [r, z, LEATHER] : [r, z]); }
  const ballM = G.mesh(join(lathe(prof, 22), crate(.006, .013, .05, WHITE, [BR * .93, 0, 0]), ...[-3, -1, 1, 3].map(j => crate(.004, .022, .003, WHITE, [BR * .92, 0, j * .011])))), blockM = G.mesh(crate(.07, .06, .03, [.02, .02, .025, .3], [0, 0, .03]));
  const HID = [0, 0, 0, 1], wallM = G.mesh(join(crate(.07, .07, UP / 2, HID, [-POST, 0, BAR + UP / 2]), crate(.07, .07, UP / 2, HID, [POST, 0, BAR + UP / 2]), crate(POST, .08, .08, HID, [0, 0, BAR]), crate(.1, .9, .1, HID, [0, 1, BAR - .3]), crate(.42, .42, 1.02, HID, [0, 1.9, 1.02]), crate(FW + 10, .25, .75, HID, [0, 7, .75]))), I4 = pose(CAM.eye.map(v => v * (1 - F)), [0, 0, 0, 1], F);
  const at = p => CAM.eye.map((e, i) => e + (p[i] - e) * F);   // the room sees only 60 m: the live things are drawn halfway to the eye and half the size, which looks the same
  function flags(k) {   // a streamer on top of each upright, blowing the way the wind goes; limp when it is calm
    const w = S.wind, sp = Math.hypot(w[0], w[1]), d = sp > .05 ? [w[0] / sp, w[1] / sp] : [.3, .95], L = 1.3 + .14 * Math.min(sp, 8), droop = 1.1 / (1 + sp * .6);
    for (const x of [-POST, POST]) { let a = G.at(x, 0, BAR + UP - .05); for (let i = 1; i <= 6; i++) { const f = i / 6, fl = Math.sin(time * (5 + sp) + i * 1.3 + x) * .06 * (1 + sp * .25) * f, c = G.at(x + d[0] * L * f - d[1] * fl, d[1] * L * f + d[0] * fl, BAR + UP - .05 - droop * f * f), wp = Math.max(1.4, RM.s * .16 / c[3]);
      G.line(a[0], a[1], c[0], c[1], wp * (1 - .35 * (f - 1 / 6)), wp * (1 - .35 * f), i & 1 ? [1, .42, .1] : [.95, .9, .8], .95, 'line', 0); a = c; } }
  }
  function draw(m, dt) {
    if (!U.layout()) return; const z = look(m, dt), k = m.kick || 0, g = .3 + .35 * k + .2 * (m.bass || 0) + .8 * flash, b = S.ball;
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .025 * k, nearTex: near, near: clamp(z * 1.6 - .6, 0, 1), X: NEAR, maskTex: mask, team: colors(), emblemTex: band(), emblems: EMB });
    G.lights = [[-.45, .55, .7, -1, [1.15, 1.08, .98]], [.45, .55, .7, -1, [1.15, 1.08, .98]], [-.5, -.6, .6, -1, [.55, .55, .55]], [.5, -.6, .6, -1, [.55, .55, .55]], [0, .2, 1, -1, [.35, .35, .32]]]; G.sky = [.10, .11, .16]; G.gnd = [.03, .09, .03];
    // the line of scrimmage across the field, seven yards in front of the ball
    const yl = -(S.D - 7) * YD, A1 = G.at(-FW, yl, .02), A2 = G.at(FW, yl, .02); G.line(A1[0], A1[1], A2[0], A2[1], Math.max(1, RM.s * .12 / A1[3]), Math.max(1, RM.s * .12 / A2[3]), [.35, .62, 1], .55, 'line', 0);
    const px = RM.s * BL * 2 / Math.max(.1, G.at(...b.p)[3]), big = Math.max(1, (U.up ? 13 : 12) / Math.max(.5, px)), zg = .01, u = clamp(1 - b.p[2] / 25, 0, 1);
    G.flat(b.p[0], b.p[1], zg, BR * big * (1.4 + 1.6 * (1 - u)), BR * big * (1.2 + 1.3 * (1 - u)), [0, 0, 0], .5 * u * u);
    if (S.phase === 'ready') G.flat(b.p[0], b.p[1] - .35, zg, .25, .18, [0, 0, 0], .25);
    G.flush(); G.solid(); G.draw(wallM, I4, { al: 0, deep: true });
    if (S.phase === 'ready') { G.draw(blockM, pose(at([b.p[0], b.p[1], 0]), [0, 0, 0, 1], big * F), { shine: .2 }); }
    const hs = Math.hypot(b.v[0], b.v[1]), ax = hs > .5 ? [b.v[1] / hs, -b.v[0] / hs, 0] : [1, 0, 0], q = qMul(qAxis(ax[0], ax[1], ax[2], b.ang), qAxis(1, 0, 0, -.18));
    G.draw(ballM, pose(at(b.p), q, big * F), { shine: .35 });
    if (S.phase === 'fly' && trail.length > 2) { for (let i = 1; i < trail.length; i++) { const a = G.at(...trail[i - 1]), c = G.at(...trail[i]), wp = Math.max(1.2, RM.s * BR * big * .6 / c[3]); G.line(a[0], a[1], c[0], c[1], wp * i / trail.length, wp * (i + 1) / trail.length, [1, .95, .85], .3 * i / trail.length, 'line', 0); } }
    flags(k);
    if (S.phase === 'ready' && you()) aimGuide(b);
    if (track.length > 1 && S.phase === 'ready') for (let i = 1; i < track.length; i++) G.line(track[i - 1][0], track[i - 1][1], track[i][0], track[i][1], 2.5, 2.5, [1, 1, 1], .35 * i / track.length, 'line', 0);
    G.flush(true); G.flush();
  }
  function aimGuide(b) {   // only for the keys: where the arrows point, a short dotted line on the grass
    if (!(S.aimK || keys.l || keys.r || charge)) return; const a = Math.atan2(-b.p[0], -b.p[1]) + S.aimK;
    for (let i = 1; i < 9; i++) { const d0 = 1.5 + i * 2.2, c0 = G.at(b.p[0] + Math.sin(a) * d0, b.p[1] + Math.cos(a) * d0, .03), c1 = G.at(b.p[0] + Math.sin(a) * (d0 + 1), b.p[1] + Math.cos(a) * (d0 + 1), .03); G.line(c0[0], c0[1], c1[0], c1[1], 1.6, 1.4, [1, .85, .3], .5 * (1 - i / 10), 'line', 0); }
  }
  // ---- your foot: a flick up the screen. Its speed at the end is the strength, its direction the aim, the way it bows the hook
  const cv = U.cv;
  function flick() {
    const H = G.H, a = track[0], e = track[track.length - 1], now = e[2]; let j = track.length - 1; while (j > 0 && now - track[j - 1][2] < 130) j--; j = Math.max(0, j - 1);
    const f = track[j], dt = Math.max(16, now - f[2]) / 1000, up = (f[1] - e[1]) / H / dt, dx = e[0] - a[0], dy = a[1] - e[1], L = Math.hypot(dx, dy);
    if (dy < H * .05 || up < .5 || dy < Math.abs(dx) * .6) return null;
    let bow = 0; for (const q of track) { const s = ((q[0] - a[0]) * dy + (q[1] - a[1]) * dx) / L; if (Math.abs(s) > Math.abs(bow)) bow = s; } bow /= L;   // + : the flick bowed out to the right
    return { p: clamp((up - .6) / 3.4, .03, 1.25), a: Math.atan2(dx, dy) * .3 + bow * .12, k: clamp(-bow * 6, -2.2, 2.2) };
  }
  cv.addEventListener('pointerdown', e => { if (!U.on() || U.open() || e.button || !you() || S.phase !== 'ready') return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); track = [[x, y, performance.now()]]; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!track.length) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); if (track.length > 90) track.splice(1, 1); });
  const lift = e => { if (!track.length) return; const [x, y] = U.spot(e); track.push([x, y, performance.now()]); const f = you() && S.phase === 'ready' ? flick() : null; track = []; if (f) boot(f.p, f.a, f.k, 0); };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', () => { track = []; });
  function key(e) {
    if (!U.on() || U.open()) return false; const d = { ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
    if (d) { keys[d] = 1; U.touch = false; const up = ev => { if (ev.key !== e.key) return; keys[d] = 0; removeEventListener('keyup', up, true); }; addEventListener('keyup', up, true); return true; }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
      if (e.repeat || charge || !you() || S.phase !== 'ready') return true; snd.wake(); charge = { p: 0 }; kp.hidden = false; const k0 = e.key;
      const up = ev => { if (ev.key !== k0) return; removeEventListener('keyup', up, true); const c = charge; charge = null; kp.hidden = true; if (c && you() && S.phase === 'ready') boot(Math.max(.05, c.p), S.aimK, 0, 0); };
      addEventListener('keyup', up, true); return true;
    }
    return false;
  }
  // ---- motion: the phone is the foot. How hard the swing, where it leaned just before, and how it turned through the ball
  function swing(s) {
    if (!you() || S.phase !== 'ready') return; const t = s.early || s.tilt || [0, 0];
    boot(clamp(.12 + .95 * s.power, .05, 1.2), clamp(t[0] / 16 * .1 + (s.side || 0) * .03, -.2, .2), clamp((s.twist || 0) / 25, -1.6, 1.6), 0);
  }
  stop();
  // ---- the home team: its colors on the seats, the home shirts, the end zone, the walls and the band between the decks (kick-mask.jpg says
  // where: red the main color, green the second, blue the ribbon boards), its name painted on the band, its badges beside it
  const TEAMS = [["House colors","#2A4B7C","#FFCF48","#FFB65C","",""],["Arizona","#97233F","#F2F2F2","#FF4A5A","ARI"],["Atlanta","#A71930","#151515","#FF3A4A","ATL"],["Baltimore","#241773","#9E7C0C","#8A5CFF","BAL"],["Buffalo","#00338D","#C60C30","#2E7BFF","BUF"],["Carolina","#0085CA","#101820","#2EB0FF","CAR"],["Chicago","#0B162A","#C83803","#FF6A2E","CHI"],["Cincinnati","#FB4F14","#151515","#FF7A2E","CIN"],["Cleveland","#311D00","#FF3C00","#FF6A2E","CLE"],["Dallas","#041E42","#869397","#6AA8FF","DAL"],["Denver","#FB4F14","#002244","#FF7A2E","DEN"],["Detroit","#0076B6","#B0B7BC","#3AB0FF","DET"],["Green Bay","#203731","#FFB612","#FFC72C","GB"],["Houston","#03202F","#A71930","#FF3A4A","HOU"],["Indianapolis","#002C5F","#F2F2F2","#3A8CFF","IND"],["Jacksonville","#006778","#D7A22A","#2ED6E0","JAX"],["Kansas City","#E31837","#FFB81C","#FF3A4A","KC"],["Las Vegas","#151515","#A5ACAF","#E8E8E8","LV"],["Los Angeles, blue and gold","#003594","#FFD100","#3A7BFF","LA"],["Los Angeles, powder blue","#0080C6","#FFC20E","#3AB8FF","LA"],["Miami","#008E97","#FC4C02","#2EE0E8","MIA"],["Minnesota","#4F2683","#FFC62F","#A060FF","MIN"],["New England","#002244","#C60C30","#3A7BFF","NE"],["New Orleans","#101820","#D3BC8D","#E8C880","NO"],["New York, blue and red","#0B2265","#A71930","#3A6BFF","NY"],["New York, green and white","#125740","#F2F2F2","#2BD46A","NY"],["Philadelphia","#004C54","#A5ACAF","#2ED6C0","PHI"],["Pittsburgh","#101820","#FFB612","#FFC72C","PIT"],["San Francisco","#AA0000","#B3995D","#FF3A3A","SF"],["Seattle","#002244","#69BE28","#78E020","SEA"],["Tampa Bay","#D50A0A","#34302B","#FF3A3A","TB"],["Tennessee","#0C2340","#4B92DB","#4BB2FF","TEN"],["Washington","#5A1414","#FFB612","#FFC72C","WAS"]];
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), lit = h => { const c = lin(h), m = Math.max(...c, .001); return c.map(v => v / m); }, hex = h => /^#[0-9a-f]{6}$/i.test(h);
  const luma = h => lin(h).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), srgb = c => '#' + c.map(v => Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  let team = keep.get('kick-team') || '0', painted = null; const pick = () => { if (team.includes(',')) { const [a, b] = team.split(','); if (hex(a) && hex(b)) return ['Your own', a, b, b, '', '']; } return TEAMS[+team] || TEAMS[0]; };
  const colors = () => painted || (painted = (t => [lin(t[1]), lin(t[2]), lit(t[3])])(pick()));
  const word = t => t[0].startsWith('House') || t[0] === 'Your own' ? '' : t[0].replace(/,.*$/, '').toUpperCase();
  // where the band is in the picture (kick.py prints it): its corners clockwise from the top left, and the two uprights that stand in front of it
  const BAND = [[.24518, .28721], [.75482, .28721], [.75419, .31066], [.24581, .31066]], BANDW = 68.77, BANDH = 2, UPR = [[.47076, .41878, .47025, .25373], [.52924, .41878, .52975, .25373]];
  const EC = [.5, (BAND[0][1] + BAND[2][1]) / 2], ER = [(BAND[1][0] - BAND[0][0]) / 2 * 1.5, (BAND[2][1] - BAND[0][1]) / 2 * 1.5];
  const EMB = new Float32Array([EC[0], EC[1], ER[0], ER[1], -9, -9, .01, .01, -9, -9, .01, .01, -9, -9, .01, .01, -9, -9, .01, .01]);
  const onBand = (() => {   // from the picture back onto the band, 0..1 across and down: the band is flat, so this is a projective map, from its corners
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = BAND, a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3, dd = a1 * b2 - a2 * b1, g = (a3 * b2 - a2 * b3) / dd, h = (a1 * b3 - a3 * b1) / dd;
    const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
    const m = [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
    return (u, v) => { const w = m[6] * u + m[7] * v + m[8]; return [(m[0] * u + m[1] * v + m[2]) / w, (m[3] * u + m[4] * v + m[5]) / w]; };
  })();
  let words = keep.get('kick-letters'), ownPic = keep.get('kick-badge'), bandT = null, bandNext = null, bandK = '', picIm = null;
  const PXM = 40, DW = Math.round(BANDW * PXM), DH = BANDH * PXM, TW = 2048, TH = 128, GAP = .0008;
  // the band is lit less than it is bright in the picture (the plate shades what is painted on it by the picture's light): painted a little brighter
  const bright = h => { const c = lin(h).map(v => v * 1.45), m = Math.max(1, ...c); return srgb(c.map(v => v / m)); };
  function badgeAt(x, cx, cy, r, t) {   // a round badge: the team's letters on its second color, ringed; or your own picture; or a football
    const a = bright(t[1]), b = bright(t[2]); x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = b; x.fill(); x.clip();
    if (picIm && picIm.complete && picIm.naturalWidth) { const s = Math.max(2 * r / picIm.naturalWidth, 2 * r / picIm.naturalHeight); x.filter = 'brightness(1.3)'; x.drawImage(picIm, cx - picIm.naturalWidth * s / 2, cy - picIm.naturalHeight * s / 2, picIm.naturalWidth * s, picIm.naturalHeight * s); x.filter = 'none'; }
    else if (t[4]) { let f = r * .9; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; const mw = x.measureText(t[4]).width; if (mw > r * 1.2) { f *= r * 1.2 / mw; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = a; x.fillText(t[4], cx, cy + f * .05); }
    else { const L = r * .7, W = r * .42; x.translate(cx, cy); x.rotate(-.55); x.fillStyle = a; x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(0, -W * 1.55, L, 0); x.quadraticCurveTo(0, W * 1.55, -L, 0); x.fill(); x.clip();   /* a football: pointed ends, two stripes, the laces */
      x.strokeStyle = b; x.lineWidth = r * .08; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * L * .56, -W); x.lineTo(s * L * .56, W); x.stroke(); } x.lineWidth = r * .055; x.beginPath(); x.moveTo(-L * .3, -W * .05); x.lineTo(L * .3, -W * .05); for (let i = -2; i <= 2; i++) { x.moveTo(i * L * .13, -W * .3); x.lineTo(i * L * .13, W * .2); } x.stroke(); }
    x.restore(); x.lineWidth = r * .13; x.strokeStyle = a; x.beginPath(); x.arc(cx, cy, r * .93, 0, 7); x.stroke(); x.lineWidth = r * .05; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
  }
  function design() {   // the band laid flat: the name in the middle, across the uprights (they stand in front of it), badges either side
    const t = pick(), c = document.createElement('canvas'); c.width = DW; c.height = DH; const x = c.getContext('2d'), X = m => DW / 2 + m * PXM, Y = DH / 2, w = (words != null ? words : word(t)).toUpperCase();
    let half = 0;
    if (w) { let f = 1.3 * PXM; const font = () => `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; x.font = font(); const mw = x.measureText(w).width; if (mw > 22 * PXM) { f *= 22 * PXM / mw; x.font = font(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const la = luma(t[1]), lb = luma(t[2]); x.lineWidth = .12 * PXM; x.strokeStyle = la < .2 && lb < .2 ? 'rgba(255,255,255,.85)' : la > .45 && lb > .45 ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.35)';
      x.strokeText(w, X(0), Y + f * .05); x.fillStyle = bright(t[2]); x.fillText(w, X(0), Y + f * .05); half = x.measureText(w).width / 2 / PXM; }
    for (const m of w ? [half + 2.4, 27] : [0, 13, 27]) for (const s of m ? [-1, 1] : [1]) badgeAt(x, X(m * s), Y, .82 * PXM, t);
    return c;
  }
  function bake() {   // the band as the kicker sees it: every pixel of the emblem's box in the picture, looked up on the band laid flat
    const src = design().getContext('2d').getImageData(0, 0, DW, DH).data, c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'), im = x.createImageData(TW, TH), o = im.data, bg = lin(pick()[1]).map(v => Math.round(Math.pow(v, 1 / 2.2) * 255));
    const up = UPR.map(([u0, v0, u1, v1]) => v => u0 + (u1 - u0) * (v - v0) / (v1 - v0));
    for (let j = 0; j < TH; j++) { const v = EC[1] + ((j + .5) / TH * 2 - 1) * ER[1], u0 = up[0](v), u1 = up[1](v);
      for (let i = 0; i < TW; i++) { const p = (j * TW + i) * 4; o[p] = bg[0]; o[p + 1] = bg[1]; o[p + 2] = bg[2]; const u = EC[0] + ((i + .5) / TW * 2 - 1) * ER[0];
        if (Math.abs(u - u0) < GAP || Math.abs(u - u1) < GAP) continue;
        const [s, t] = onBand(u, v); if (s < 0 || s > 1 || t < 0 || t > 1) continue;
        const fx = s * DW - .5, fy = t * DH - .5, ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy; let r = 0, g = 0, b = 0, al = 0;
        for (const [dx, dy, w] of [[0, 0, (1 - ax) * (1 - ay)], [1, 0, ax * (1 - ay)], [0, 1, (1 - ax) * ay], [1, 1, ax * ay]]) { const q = (clamp(iy + dy, 0, DH - 1) * DW + clamp(ix + dx, 0, DW - 1)) * 4, aw = src[q + 3] * w; r += src[q] * aw; g += src[q + 1] * aw; b += src[q + 2] * aw; al += aw; }
        if (al > 0) { o[p] = r / al; o[p + 1] = g / al; o[p + 2] = b / al; o[p + 3] = al; } } }
    x.putImageData(im, 0, 0); return c.toDataURL('image/png');
  }
  function band() {   // the emblem: made again when the team, the name or the picture change; the old one stays up until the new one is loaded
    if (bandNext && bandNext.ok) { if (bandT) G.gl.deleteTexture(bandT.t); bandT = bandNext; bandNext = null; }
    if (ownPic && (!picIm || picIm.src !== ownPic)) { picIm = new Image(); picIm.onload = () => { bandK = ''; }; picIm.src = ownPic; } else if (!ownPic) picIm = null;
    const t = pick(), k = t.join() + '|' + words + '|' + (ownPic ? ownPic.length : 0) + '|' + !!(picIm && picIm.complete); if (bandK === k) return bandT || bandNext; bandK = k;
    if (bandNext) G.gl.deleteTexture(bandNext.t); bandNext = G.texture(bake()); return bandT || bandNext;
  }
  function teams(d) { const t = pick(), own = team.includes(',') ? team.split(',') : ['#0B2265', '#FFB612']; const el = document.createElement('div'); el.className = 'tm'; el.innerHTML = `<p>Home team colors</p><div class="sw">${TEAMS.map((x, i) => `<button type="button" data-do="team:${i}"${String(i) === team ? ' class="on"' : ''} style="--a:${x[1]};--b:${x[2]}"><i></i>${x[0]}</button>`).join('')}</div><label>Your own: <input type="color" value="${own[0]}" aria-label="First color"><input type="color" value="${own[1]}" aria-label="Second color"></label><p>On the band between the decks</p><label>Name: <input type="text" class="lt" maxlength="14" autocomplete="off" spellcheck="false" placeholder="${word(t) || 'Type a name'}" value="${words != null ? words.replace(/[^A-Za-z0-9 .&'-]/g, '') : ''}"></label><label class="fp" role="button" tabindex="0"><span>${ownPic ? 'Use a different picture' : 'Put a picture of your own on the badges'}</span><input type="file" accept="image/*"></label>${ownPic ? '<button type="button" data-do="team:nopic">Take the picture off</button>' : ''}`; const snd0 = d.querySelector('[data-do=sound]'); d.insertBefore(el, snd0 || null);
    const [a, b] = el.querySelectorAll('input[type=color]'); el.querySelector('.lt').addEventListener('input', e => { const v = e.target.value.replace(/[^A-Za-z0-9 .&'-]/g, '').slice(0, 14); words = v.trim() ? v : null; if (words) keep.set('kick-letters', v); else try { localStorage.removeItem('loudbox-kick-letters'); } catch (x) { /* a private window */ } });
    el.querySelector('input[type=file]').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ownPic = c.toDataURL('image/png'); if (ownPic.length > 300000) ownPic = c.toDataURL('image/jpeg', .85); keep.set('kick-badge', ownPic); el.querySelector('.fp span').textContent = 'Use a different picture'; }; im.onerror = () => U.say('That picture can’t be opened', 1600); im.src = u; });
    for (const x of [a, b]) x.addEventListener('input', () => { team = a.value + ',' + b.value; painted = null; keep.set('kick-team', team); el.querySelectorAll('.on').forEach(e => e.classList.remove('on')); }); }
  function press(k, b) { if (k === 'team:nopic') { ownPic = null; picIm = null; try { localStorage.removeItem('loudbox-kick-badge'); } catch (x) { /* a private window */ } b.remove(); return; } if (!k.startsWith('team:')) return; team = k.slice(5); painted = null; keep.set('kick-team', team); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
  return U.api({ T: { get S() { return S; }, boot, band, design, pick, solve, cross, cpuKick, swing, place, get track() { return track; } }, state: () => null,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok });
}
return { create, solve, cross, step };
})();
if (typeof window !== 'undefined') window.Kick = Kick;
if (typeof module !== 'undefined') module.exports = Kick;
