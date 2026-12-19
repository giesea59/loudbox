'use strict';
/* The arcade hoop shot for the "Buzzer Beater" set. games/hoops-base.jpg is the rendered row of cabinets, hoops-glow.jpg their lights
   alone; the balls, the rim and the net are live. Forty seconds a round, two points a basket and three in the last ten, and a ball that
   leaves your hand before the buzzer still counts. Alone, against the computer at the next cabinet, two people taking turns, or a
   friend on their phone. Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/hoops.py. */
const Hoops = (() => {
const { clamp, mix, V, pose, qTurn, lathe, globe, crate, table, room } = Parlor, R = Math.random;
const BR = .095, RY = 2.30, RZ = 2.05, RR = .215, RT = .010, BB = 2.585, Y0 = .46, Z0 = .86, SL = .2, YB = 2.62, WX = .60, GR = 9.81, ROUND = 40, HOT = 10, APEX = .52;
const CAM = { eye: [0, -.55, 1.62], at: [0, 2.2, 1.33], up: [0, 0, 1], tx: 1.0, ty: .80 }, NR = V.norm([0, -SL, 1]), zr = y => Z0 + SL * (y - Y0);
const LV = { easy: { e: .15, make: .36, gap: 1.6 }, normal: { e: .095, make: .52, gap: 1.3 }, hard: { e: .055, make: .70, gap: 1.05 }, auto: { e: .085 } };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/* the net: rings of knots under the rim, each row turned half a knot, so that the strings cross in diamonds */
const ROWS = [[RR - .004, 0], [.19, -.085], [.168, -.17], [.152, -.25], [.142, -.31]], KN = 12;
/** the velocity that takes a ball from p over the top of its arc and down through the point t */
function aimAt(p, t) { const top = Math.max(RZ + APEX, p[2] + .25), vz = Math.sqrt(2 * GR * (top - p[2])), T = (vz + Math.sqrt(Math.max(0, vz * vz - 2 * GR * (t[2] - p[2])))) / GR; return [(t[0] - p[0]) / T, (t[1] - p[1]) / T, vz]; }

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'hoops', menu: d => teams(d), press: (k, b) => press(k, b), motion: "Swing the phone up to shoot: harder flies farther. Lean it left or right to aim.", swing: s => swing(s), name: 'Hoop shot', cpu: 'Against the computer at the next hoop, forty seconds:', solo: 'By yourself, for your best score', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FFF3E6', pt2: '#C9B9A8', pbg: '10,13,30', pac: '#FF7A1A', pon: '#1C0A00' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.hoops .pl small{font-variant-numeric:tabular-nums}.hoops.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.hoops .tm{margin-top:4px}.hoops .tm p{margin:8px 0 6px;font-weight:600}.hoops .tm .sw{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:min(240px,32vh);overflow:auto;padding:2px}.hoops .tm .sw button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left;border-radius:20px}.hoops .tm i{width:20px;height:20px;border-radius:50%;flex:none;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.hoops .tm .sw button.on{box-shadow:inset 0 0 0 2px var(--pac)}.hoops .tm label{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px}.hoops .tm input[type=color]{width:40px;height:32px;border:0;padding:0;background:none}.hoops .tm .lt{width:5.5em;height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-weight:700;text-transform:uppercase;padding:0 10px}.hoops .tm .fp{justify-content:center;min-height:40px;border-radius:20px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600;cursor:pointer;margin-top:10px}.hoops .tm .fp input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'hoops-base.jpg'), glow = G.texture(B + 'hoops-glow.jpg'), mask = G.texture(B + 'hoops-mask.jpg');
  const OR = [.80, .27, .055, .62], SEAM = [.02, .012, .008, .7], ballM = G.mesh(globe(5, (x, y, z) => { const d = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.abs(z) - .70)), k = clamp((d - .018) / .022, 0, 1); return [0, 1, 2, 3].map(i => mix(SEAM[i], OR[i], k)); }));
  const RIMC = [.78, .16, .02, .30], rimM = G.mesh(lathe(Array.from({ length: 17 }, (_, i) => { const a = Math.PI * 1.5 - i / 16 * Math.PI * 2; return [RR + RT * Math.cos(a), RT * Math.sin(a), RIMC]; }), 64)), padM = G.mesh(crate(WX + .04, .035, .06, [0, 0, 0, 1], [0, .44, Z0 + .05])), I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  const knots = ROWS.map(([r, z], j) => Array.from({ length: KN }, (_, i) => { const a = (i + j * .5) / KN * 6.2832; return { h: [Math.cos(a) * r, RY + Math.sin(a) * r, RZ + z], o: [0, 0, 0], v: [0, 0, 0] }; }));
  let time = 0, flash = 0, drag = null, waits = null, keyAim = null, fx = [];
  const ball = (x, i) => ({ i, p: [x, Y0 + BR + .02, zr(Y0 + BR) + BR], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], fly: false, made: false, net: false, who: 0, t0: 0, idle: 0, last: 0 });
  const fresh = () => ({ turn: 0, score: [0, 0], made: [0, 0], shots: [0, 0], phase: 'free', t: 0, left: ROUND, balls: [-.27, -.09, .09, .27].map(ball), best: +keep.get('hoops-best') || 0, cpu: null, think: 1.5 }); S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'play' && !me().cpu && !me().far && !U.open(), hot = () => S.phase === 'play' && S.left <= HOT, along = () => U.mode === 'cpu';
  const clock = () => { const t = Math.ceil(S.left); return t >= 60 ? '1:00' : '0:' + String(t).padStart(2, '0'); };
  function bar() {
    if (!U.on()) return; const rows = U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: along() ? `${S.made[i]} of ${S.shots[i]}` : S.phase === 'over' ? `${S.made[i]} baskets` : i === S.turn && (S.phase === 'play' || S.phase === 'ready') ? clock() + (U.who.length < 2 && S.best ? ` · best ${S.best}` : '') : i < S.turn ? 'Done' : 'Next', on: U.who.length > 1 && !along() && i === S.turn && S.phase !== 'over' }));
    U.bar(rows); U.hint(S.phase !== 'play' || S.made[S.turn] > 1 ? '' : me().far ? `${me().name} is shooting.` : me().cpu ? '' : U.touch ? 'Flick a ball up at the hoop. Harder flies farther.' : 'Flick a ball up at the hoop with the mouse. Harder flies farther.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), made: S.made.slice(), shots: S.shots.slice(), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 999)); S.made = (m.made || [0, 0]).map(v => v | 0); S.shots = (m.shots || [0, 0]).map(v => v | 0); S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; S.left = ROUND; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your turn' : me().name, 1100); }
  function start() { S = fresh(); S.phase = 'ready'; fx = []; drag = null; waits = null; keyAim = null; if (along()) S.cpu = { t: 2.2 }; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.mode === 'two' && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { const b = S.balls; S = fresh(); S.balls = b; drag = null; waits = null; keyAim = null; }
  // ---- a shot: which ball, and where it is meant to come down
  const ready = () => S.balls.filter(b => !b.fly && b.p[1] < Y0 + BR + .12 && V.len(b.v) < .5).sort((a, b) => Math.abs(a.p[0]) - Math.abs(b.p[0]));
  function shoot(s, from) {
    const b = S.balls[s.i]; if (!b || b.fly && !from) return; if (!from && U.net && o.send) o.send({ k: 'shot', s }); b.p = [clamp(b.p[0], -WX + BR, WX - BR), Math.max(b.p[1], Y0 + BR + .01), Math.max(b.p[2], zr(b.p[1]) + BR + .02)];
    b.v = aimAt(b.p, [clamp(s.x, -.6, .6), clamp(s.y, 1.2, 2.62), RZ + .01]); b.w = [-9 - R() * 4, 0, (R() - .5) * 3]; b.fly = true; b.made = false; b.net = false; b.who = S.turn; b.t0 = time; b.idle = 0; b.last = S.phase === 'play' && S.left > 0;
    if (U.on() && (S.phase === 'play' || from)) S.shots[S.turn]++; snd.wake(); snd.noise(.10, 600, .18, { to: 1800, q: 1.1, atk: .03 }); if (U.touch && navigator.vibrate && !from && !me().cpu) navigator.vibrate(12); bar();
  }
  function made(b) {
    b.made = true; const i = b.who, play = U.on() && (S.phase === 'play' || S.phase === 'buzz' && b.last); snd.noise(.22, 3600, .30, { to: 1400, q: .6, type: 'highpass' }); snd.noise(.10, 900, .18, { atk: .03 }); flash = 1;
    if (!U.on()) { S.score[0] = (S.score[0] + 2) % 100; return; } if (!play || me().far) return; const pts = S.phase === 'buzz' || S.left > HOT ? 2 : 3; S.score[i] += pts; S.made[i]++; if (S.phase === 'buzz') U.say('Buzzer beater!', 1800, true);
    if (U.net && o.send && !me().far) o.send({ k: 'score', n: S.score[i], m: S.made[i], i }); if (U.touch && navigator.vibrate && !me().cpu) navigator.vibrate(30); bar();
  }
  // ---- the balls: the ramp brings them back to you, the rim and the board send them where they like
  function clang(k, hi) { if (k < .25) return; const g = clamp(k / 4, 0, 1); if (hi) { snd.tone(.22 * g + .03, 980 + R() * 120, .22, { type: 'triangle', to: 900 }); snd.tone(.10 * g, 2550, .12, { type: 'sine' }); snd.noise(.12 * g, 3000, .05); } else { snd.noise(.30 * g + .03, 240, .12, { type: 'lowpass', to: 90 }); snd.tone(.22 * g, 140, .10, { to: 80 }); } }
  function step(b, h) {
    const p = b.p, v = b.v, z0 = p[2]; v[2] -= GR * h; for (let i = 0; i < 3; i++) p[i] += v[i] * h;
    const d = (p[1] - Y0) * NR[1] + (p[2] - Z0) * NR[2]; if (d < BR) { for (let i = 0; i < 3; i++) p[i] += NR[i] * (BR - d); const vn = V.dot(v, NR); if (vn < 0) { for (let i = 0; i < 3; i++) v[i] -= 1.55 * vn * NR[i]; if (vn < -.8) clang(-vn, false); } const f = Math.exp(-h * .9); v[0] *= f; v[1] *= f; b.w = V.cross(NR, v).map(x => x / BR); b.fly = b.fly && (V.len(v) > .6 || p[1] > Y0 + .4); }
    if (p[1] - BR < Y0 + .01 && p[2] < Z0 + .2) { p[1] = Y0 + .01 + BR; if (v[1] < 0) { if (v[1] < -.8) clang(-v[1] * .7, false); v[1] *= -.25; } }
    if (p[1] < Y0 + BR + .1) { v[0] -= p[0] * .9 * h; if (!b.fly) { const top = zr(p[1]) + BR * 1.03; if (p[2] > top) { p[2] = top; if (v[2] > 0) v[2] = 0; } } }   // the front is lowest in the middle, and one ball does not climb on another
    if (Math.abs(p[0]) > WX - BR) { p[0] = Math.sign(p[0]) * (WX - BR); if (Math.sign(v[0]) === Math.sign(p[0])) v[0] *= -.4; }
    if (p[1] > YB - BR) { p[1] = YB - BR; if (v[1] > 0) v[1] *= -.4; }
    if (p[1] > BB - BR && Math.abs(p[0]) < .46 + BR * .5 && p[2] > 1.92 - BR * .6 && p[2] < 2.58 + BR * .6 && v[1] > 0) { p[1] = BB - BR; clang(v[1] * 1.2, false); v[1] *= -.58; v[0] *= .85; v[2] *= .85; }
    const qx = p[0], qy = p[1] - RY, qz = p[2] - RZ, rho = Math.hypot(qx, qy) || 1e-6, cx = qx / rho * RR, cy = qy / rho * RR, dx = qx - cx, dy = qy - cy, L = Math.hypot(dx, dy, qz);
    if (L < BR + RT) { const n = [dx / L, dy / L, qz / L], vn = V.dot(v, n); for (let i = 0; i < 3; i++) p[i] += n[i] * (BR + RT - L); if (vn < 0) { for (let i = 0; i < 3; i++) v[i] -= 1.55 * vn * n[i]; for (let i = 0; i < 3; i++) v[i] *= .93; clang(-vn, true); b.rim = (b.rim || 0) + 1; } }
    if (z0 >= RZ && p[2] < RZ && rho < RR - BR * .12 && v[2] < 0) { b.net = true; if (!b.made) made(b); }
    if (b.net) { if (p[2] < RZ - .36) b.net = false; else { const k = clamp((RZ - p[2]) / .30, 0, 1), ra = mix(RR - .012, .142, k) - BR * .52; if (rho > ra && ra > 0) { p[0] = qx / rho * ra; p[1] = RY + qy / rho * ra; const vr = (v[0] * qx + v[1] * qy) / rho; if (vr > 0) { v[0] -= vr * qx / rho * 1.3; v[1] -= vr * qy / rho * 1.3; } } const f = Math.exp(-h * 2.4); v[0] *= f; v[1] *= f; v[2] *= Math.exp(-h * 1.6); } }
    b.q = qTurn(b.q, b.w, h);
  }
  function knock(h) { const B = S.balls; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], c = B[j], d = V.sub(c.p, a.p), l = V.len(d); if (l >= 2 * BR || l < 1e-6) continue; const n = d.map(x => x / l), s = (2 * BR - l) / 2; for (let k = 0; k < 3; k++) { a.p[k] -= n[k] * s; c.p[k] += n[k] * s; } const vn = V.dot(V.sub(c.v, a.v), n); if (vn < 0) { for (let k = 0; k < 3; k++) { a.v[k] += n[k] * vn * .8; c.v[k] -= n[k] * vn * .8; } if (vn < -1) clang(-vn * .5, false); } } }
  function netMove(dt) {   // the knots give way to a ball and swing back
    for (let j = 1; j < ROWS.length; j++) for (const k of knots[j]) {
      const P = [k.h[0] + k.o[0], k.h[1] + k.o[1], k.h[2] + k.o[2]]; for (const b of S.balls) { const d = V.sub(P, b.p), l = V.len(d), r = BR + .008; if (l < r && l > 1e-5) { for (let i = 0; i < 3; i++) { k.o[i] += d[i] / l * (r - l); k.v[i] = mix(k.v[i], b.v[i], .5); } } }
      for (let i = 0; i < 3; i++) { k.v[i] += (-140 * k.o[i] - 5 * k.v[i]) * dt; k.o[i] = clamp(k.o[i] + k.v[i] * dt, -.12, .12); } k.o[2] = Math.min(k.o[2], .03 + j * .01);
    }
  }
  // ---- the round
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.6); for (const f of fx) { f.t += dt; } fx = fx.filter(f => f.t < .8); if (U.open() && U.on() && S.phase !== 'buzz') { drag = null; return; }
    const n = Math.max(2, Math.ceil(dt * 360)), h = dt / n; for (let k = 0; k < n; k++) { for (const b of S.balls) step(b, h); knock(h); } netMove(dt);
    for (const b of S.balls) { b.idle = V.len(b.v) < .05 && b.p[1] > Y0 + .4 ? b.idle + dt : 0; if (b.idle > 4) { b.v = [(R() - .5) * .4, -.6, .5]; b.idle = 0; } }
    S.t += dt; const play = U.on();
    if (S.phase === 'ready' && S.t > 1.1) { S.phase = 'play'; S.t = 0; S.left = ROUND; U.say('Go!', 700, true); snd.tone(.14, 880, .25, { type: 'triangle' }); bar(); }
    else if (S.phase === 'play') { const was = S.left; S.left = Math.max(0, S.left - dt); if (Math.ceil(was) !== Math.ceil(S.left)) { bar(); if (S.left <= 5 && S.left > 0) snd.tone(.07, 1320, .06, { type: 'square' }); } if (was > HOT && S.left <= HOT) { U.say('Three points a basket', 1500); flash = 1; } if (S.left <= 0) { S.phase = 'buzz'; S.t = 0; snd.tone(.20, 175, .9, { type: 'sawtooth', atk: .01 }); snd.tone(.14, 233, .9, { type: 'sawtooth', atk: .01 }); U.say('Time!', 1100, true); drag = null; keyAim = null; bar(); } }
    else if (S.phase === 'buzz' && S.t > 2.2) after();
    if (play && along() && S.cpu && (S.phase === 'play' || S.phase === 'buzz' && S.t < .2)) { const L = LV[U.level] || LV.normal; S.cpu.t -= dt; if (S.cpu.t < 0 && S.phase === 'play') { S.cpu.t = L.gap * (.75 + R() * .5); S.shots[1]++; if (R() < L.make * (S.left <= HOT ? .92 : 1)) { const pts = S.left > HOT ? 2 : 3; setTimeout(() => { if (!U.on()) return; S.score[1] += pts; S.made[1]++; snd.noise(.05, 3000, .22, { to: 1300, q: .6, type: 'highpass' }); bar(); }, 700); } bar(); } }
    if (!play || me().cpu) cpu(dt, m);
  }
  function cpu(dt, m) {   // the computer at your own hoop: when nobody plays, and when it takes its turn
    if (U.on() && S.phase !== 'play') return; S.think -= dt; const r = ready(); if (S.think > 0 || !r.length || S.think > -.8 && !m.onKick) return; const L = U.on() ? LV[U.level] || LV.normal : LV.auto; S.think = U.on() ? .9 + R() * .7 : 1.6 + R() * 2.2; const b = r[0]; shoot({ i: b.i, x: gauss() * L.e * .8, y: RY + gauss() * L.e });
  }
  function after() {   // the end of a round: the next player, or the end of the game
    if (U.net && U.guest) return; for (const b of S.balls) b.last = false; const two = U.who.length > 1 && !along();
    if (two && S.turn === 0) { S.turn = 1; S.phase = 'ready'; S.t = 0; S.left = ROUND; bar(); U.say(me().you ? 'Your turn' : me().name, 1100); if (U.net && o.send) o.send({ k: 'state', st: state() }); return; }
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('hoops-best', S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1600 : 400);
  }
  // ---- the picture
  const pA = RM.pic(0, Y0 + BR, Z0 + .02), pB = RM.pic(0, YB, 3.12), pH = RM.pic(0, RY, RZ + .2);
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (on) { s = Math.max(Math.min(h / (pB[1] - pA[1]), w / .62) * .97, W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * (pB[1] - pA[1]) - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 - over * .15; }   // too little room: the bottom of the ramp gives way first
    else { s = Math.min(w / .50, h / .78); cy = t + h * (h > w ? .30 : .36) + s * pH[1]; }
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0)); RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  const SEG = [[0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 1, 0], [0, 0, 1, 0], [0, .5, 0, 0], [0, 1, 0, .5], [0, .5, 1, .5]], DIG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  function digits(s, x0, on) {   // the score window over the board, in red segments
    const z0 = 2.748, hgt = .104, wd = .048, gap = .072; [...s].forEach((c, k) => { const lit = DIG[c] || '0000000', x = x0 + k * gap; SEG.forEach((g, i) => { const a = G.at(x + g[0] * wd, YB - .045, z0 + g[1] * hgt), e = G.at(x + g[2] * wd, YB - .045, z0 + g[3] * hgt), wpx = Math.max(1, RM.s * .0062 / a[3]), lt = lit[i] === '1'; G.line(a[0], a[1], e[0], e[1], wpx, wpx, lt ? [1, .20, .07] : [.20, .03, .015], lt ? on : .5, 'line', lt ? 1 : 0); }); }); }
  function draw(m) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', U.up ? '62%' : '70%'); look(m); const k = m.kick || 0, g = .22 + .35 * k + .25 * (m.bass || 0) + .9 * flash + (hot() ? .25 + .25 * Math.sin(time * 9) : 0);
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .04 * k, maskTex: mask, team: colors(), emblemTex: badge(), emblems: EMB });
    G.lights = [[0, 1.9, 2.62, .35, [2.4, 2.2, 1.9]], [0, -2.8, 2.4, 2.5, [7, 6, 5]], [0, .8, 3.5, .8, [3.4, 3.0, 2.5]], [-1.4, 1.5, 1.4, 1, [.4, .9, 2.0]], [1.4, 1.5, 1.4, 1, [2.0, .4, 1.0]]]; G.sky = [.20, .18, .22]; G.gnd = [.16, .09, .04];
    // shadows on the ramp, then the balls, the rim, and what stands in front of them
    for (const b of S.balls) { const zg = zr(b.p[1]), u = clamp(1 - (b.p[2] - zg - BR) / 1.2, 0, 1); if (b.p[1] < YB && b.p[1] > Y0) G.flat(b.p[0], b.p[1] + .02, zg + .002, BR * (1.1 + .6 * (1 - u)), BR * (1.0 + .5 * (1 - u)), [0, 0, 0], .55 * u * u); } G.flush(); G.solid();
    G.draw(padM, I4, { al: 0, deep: true }); G.draw(rimM, pose([0, RY, RZ], [0, 0, 0, 1]), { shine: 1.2 }); for (const b of S.balls) G.draw(ballM, pose(b.p, b.q, BR), { shine: .5 });
    // the net, string by string, behind and in front of the balls as it should be
    const pt = (j, i) => { const n = knots[j][(i % KN + KN) % KN]; return G.at(n.h[0] + n.o[0], n.h[1] + n.o[1], n.h[2] + n.o[2]); }, wpx = q => Math.max(.7, RM.s * .0021 / q[3]);
    for (let j = 0; j < ROWS.length - 1; j++) for (let i = 0; i < KN; i++) for (const d of [0, 1]) { const a = pt(j, i), e = pt(j + 1, i - d), z = (a[2] + e[2]) / 2; G.line(a[0], a[1], e[0], e[1], wpx(a), wpx(e), [.86, .84, .80], .9, 'line', 0, z); }
    G.flush(true);
    const lit = .85 + .15 * k; digits(clock().replace(':', '').slice(-2).padStart(2, '0'), -.262, U.on() && S.phase !== 'free' ? lit : .0); digits(String(Math.min(999, S.score[U.on() ? S.turn : 0])).padStart(3, ' '), .082, lit);
    if (keyAim && mine()) { const r = ready()[0]; if (r) { const q = G.at(r.p[0], r.p[1], r.p[2] + BR * 1.6), L = 30 + 60 * keyAim.p, a = keyAim.a; G.line(q[0], q[1], q[0] + Math.sin(a) * L, q[1] - Math.cos(a) * L, 2.5, 1, [1, .75, .4], .9, 'line', 0); } }
    G.flush();
  }
  // ---- your hand: a flick from anywhere throws the ball nearest the middle
  const cv = U.cv; cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } const [x, y] = U.spot(e); drag.pts.push([x, y, performance.now()]); if (drag.pts.length > 60) drag.pts.shift(); });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let lo = i; while (lo > 0 && now - P[lo - 1][2] < 260) lo--; const s0 = P[lo], rise = s0[1] - E[1], ms = Math.max(16, E[2] - s0[2]); if (rise < Math.max(30, G.H * .04)) return;
    const r = ready()[0]; if (!r) return U.say('Wait for a ball', 700); let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]), vx = (E[0] - P[j][0]) / f * 1000, vy = (E[1] - P[j][1]) / f * 1000;   // where the finger was going: the ball goes there
    const hit = RM.hit(E[0] + vx * .10, E[1] + vy * .10, [0, 1, 0], RY), A = U.touch ? .72 : .8; shoot({ i: r.i, x: hit[0] * A, y: RY + clamp(hit[2] - RZ - .05, -1.2, 1.2) * .85 * A });
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  function key(e) {   // arrows aim, space held longer throws harder
    if (!mine()) return false; if (!keyAim) keyAim = { a: 0, p: 0, at: 0 }; const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { keyAim.a = clamp(keyAim.a + d * .03, -.4, .4); return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat && !keyAim.at) { keyAim.at = performance.now(); const up = ev => { if (ev.key !== e.key) return; removeEventListener('keyup', up, true); const r = ready()[0]; keyAim.p = 0; const p = clamp((performance.now() - keyAim.at) / 900, 0, 1.3); keyAim.at = 0; if (r && mine()) shoot({ i: r.i, x: Math.tan(keyAim.a) * 1.5, y: RY + (p - .58) * 1.1 }); }; addEventListener('keyup', up, true); } return true; } return false;
  }
  const charge = () => { if (keyAim && keyAim.at) keyAim.p = clamp((performance.now() - keyAim.at) / 900, 0, 1.3); };
  // ---- motion: a swing up shoots the ball nearest the middle
  function swing(s) { if (!mine()) return; const r = ready()[0]; if (!r) return U.say('Wait for a ball', 700); shoot({ i: r.i, x: clamp(s.tilt[0] / 22, -1, 1) * .42 + s.side * .08, y: RY + (s.power - .5) * 1.1 }); }
  // ---- team colors: the cabinet is painted in them, from the mask the room was rendered with
  const TEAMS = [["House colors","#1D2540","#E0782B","#7A6CFF",""],["Atlanta","#E03A3E","#C1D32F","#E03A3E","ATL"],["Boston","#007A33","#BA9653","#22D46A","BOS"],["Brooklyn","#111111","#E8E8E8","#FFFFFF","BKN"],["Charlotte","#1D1160","#00788C","#00C8E0","CHA"],["Chicago","#CE1141","#151515","#FF2A4A","CHI"],["Cleveland","#860038","#FDBB30","#FDBB30","CLE"],["Dallas","#00538C","#B8C4CA","#2E8FFF","DAL"],["Denver","#0E2240","#FEC524","#FEC524","DEN"],["Detroit","#C8102E","#1D42BA","#3A6BFF","DET"],["Golden State","#1D428A","#FFC72C","#FFC72C","GS"],["Houston","#CE1141","#C4CED3","#FF2A4A","HOU"],["Indiana","#002D62","#FDBB30","#FDBB30","IND"],["Los Angeles, purple and gold","#552583","#FDB927","#B05CFF","LA"],["Los Angeles, red and blue","#C8102E","#1D428A","#3A6BFF","LA"],["Memphis","#12173F","#5D76A9","#7FA4FF","MEM"],["Miami","#98002E","#111111","#FF2E88","MIA"],["Milwaukee","#00471B","#EEE1C6","#2BD46A","MIL"],["Minnesota","#0C2340","#78BE20","#78E020","MIN"],["New Orleans","#0C2340","#85714D","#C8102E","NO"],["New York","#006BB6","#F58426","#F58426","NY"],["Oklahoma City","#007AC1","#EF3B24","#2EB0FF","OKC"],["Orlando","#0077C0","#C4CED4","#2EA0FF","ORL"],["Philadelphia","#006BB6","#ED174C","#ED174C","PHI"],["Phoenix","#1D1160","#E56020","#FF7A2E","PHX"],["Portland","#151515","#E03A3E","#FF3A3E","POR"],["Sacramento","#5A2D81","#63727A","#A060FF","SAC"],["San Antonio","#151515","#C4CED4","#FFFFFF","SA"],["Toronto","#151515","#CE1141","#FF2A4A","TOR"],["Utah","#151515","#F9A01B","#F9A01B","UTA"],["Washington","#002B5C","#E31837","#E31837","WAS"]];
  const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), lit = h => { const c = lin(h), m = Math.max(...c, .001); return c.map(v => v / m); }, hex = h => /^#[0-9a-f]{6}$/i.test(h);
  let team = keep.get('hoops-team') || '0', painted = null; const pick = () => { if (team.includes(',')) { const [a, b] = team.split(','); if (hex(a) && hex(b)) return ['Your own', a, b, b]; } return TEAMS[+team] || TEAMS[0]; };
  const EMB = new Float32Array([0.0389,0.43809,0.03634,0.046,0.26945,0.43809,0.03634,0.046,0.5,0.43809,0.03634,0.046,0.73055,0.43809,0.03634,0.046,0.9611,0.43809,0.03634,0.046]);
  let words = keep.get('hoops-letters'), ownPic = keep.get('hoops-badge'), badgeT = null, badgeK = '';
  function badge() {   // the emblem on the medallion: drawn once, again when the team, the letters or the picture change
    const t = pick(), k = t.join() + '|' + words + '|' + (ownPic ? ownPic.length : 0); if (badgeT && badgeK === k) return badgeT; badgeK = k;
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), a = t[1], b = t[2], R = 256, pic = ownPic && new Image();
    const ring = () => { x.lineWidth = 16; x.strokeStyle = b; x.beginPath(); x.arc(R, R, 226, 0, 7); x.stroke(); x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(R, R, 214, 0, 7); x.stroke(); };
    const draw = () => { x.clearRect(0, 0, 512, 512); x.save(); x.beginPath(); x.arc(R, R, R, 0, 7); x.clip(); x.fillStyle = a; x.fillRect(0, 0, 512, 512);
      if (pic && pic.complete && pic.naturalWidth) { const s = Math.max(512 / pic.naturalWidth, 512 / pic.naturalHeight); x.drawImage(pic, R - pic.naturalWidth * s / 2, R - pic.naturalHeight * s / 2, pic.naturalWidth * s, pic.naturalHeight * s); }
      else { x.save(); x.globalAlpha = .26; x.strokeStyle = b; x.lineWidth = 9; x.beginPath(); x.arc(R, R, 150, 0, 7); x.stroke(); x.beginPath(); x.moveTo(R - 150, R); x.lineTo(R + 150, R); x.moveTo(R, R - 150); x.lineTo(R, R + 150); x.stroke(); x.beginPath(); x.arc(R - 215, R, 150, -.78, .78); x.stroke(); x.beginPath(); x.arc(R + 215, R, 150, Math.PI - .78, Math.PI + .78); x.stroke(); x.restore();
        const w = (words != null ? words : t[4] || '').toUpperCase().slice(0, 3); if (w) { let f = 230; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; const m = x.measureText(w).width; if (m > 330) { f *= 330 / m; x.font = `900 ${f}px Impact, 'Arial Black', 'Roboto Condensed', sans-serif`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const dk = lin(b).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0) < .05; x.lineWidth = dk ? 10 : 14; x.strokeStyle = dk ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.42)'; x.strokeText(w, R, R + f * .05); x.fillStyle = b; x.fillText(w, R, R + f * .05); }
        else { x.fillStyle = b; x.beginPath(); x.arc(R, R, 96, 0, 7); x.fill(); x.strokeStyle = a; x.lineWidth = 8; x.beginPath(); x.arc(R, R, 96, 0, 7); x.moveTo(R - 96, R); x.lineTo(R + 96, R); x.moveTo(R, R - 96); x.lineTo(R, R + 96); x.stroke(); x.beginPath(); x.arc(R - 140, R, 96, -.8, .8); x.stroke(); x.beginPath(); x.arc(R + 140, R, 96, Math.PI - .8, Math.PI + .8); x.stroke(); } }
      const sh = x.createRadialGradient(R * .78, R * .62, 30, R, R, R); sh.addColorStop(0, 'rgba(255,255,255,.12)'); sh.addColorStop(.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.30)'); x.fillStyle = sh; x.fillRect(0, 0, 512, 512); x.restore(); ring(); };
    if (pic) { pic.onload = () => { draw(); badgeT = G.texture(c.toDataURL()); }; pic.src = ownPic; } draw(); return badgeT = G.texture(c.toDataURL());
  }
  const colors = () => painted || (painted = (t => [lin(t[1]), lin(t[2]), lit(t[3])])(pick()));
  function teams(d) { const t = pick(), own = team.includes(',') ? team.split(',') : ['#C8102E', '#FFFFFF']; d.querySelector('h2').insertAdjacentHTML('afterend', ''); const el = document.createElement('div'); el.className = 'tm'; el.innerHTML = `<p>Your team's colors</p><div class="sw">${TEAMS.map((x, i) => `<button type="button" data-do="team:${i}"${String(i) === team ? ' class="on"' : ''} style="--a:${x[1]};--b:${x[2]}"><i></i>${x[0]}</button>`).join('')}</div><label>Your own: <input type="color" value="${own[0]}" aria-label="First color"><input type="color" value="${own[1]}" aria-label="Second color"></label><p>On the medallion</p><label>Letters: <input type="text" class="lt" maxlength="3" autocomplete="off" spellcheck="false" placeholder="${t[4] || 'ABC'}" value="${words != null ? words.replace(/[^A-Za-z0-9]/g, '') : ''}"></label><label class="fp" role="button" tabindex="0"><span>${ownPic ? 'Use a different picture' : 'Use a picture of your own'}</span><input type="file" accept="image/*"></label>${ownPic ? '<button type="button" data-do="team:nopic">Take the picture off</button>' : ''}`; const snd0 = d.querySelector('[data-do=sound]'); d.insertBefore(el, snd0 || null);
    const [a, b] = el.querySelectorAll('input[type=color]'); el.querySelector('.lt').addEventListener('input', e => { const v = e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 3); words = v || null; if (v) keep.set('hoops-letters', v); else try { localStorage.removeItem('loudbox-hoops-letters'); } catch (x) { /* private */ } }); el.querySelector('input[type=file]').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (!f) return; const im = new Image(), u = URL.createObjectURL(f); im.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 384 / Math.max(im.naturalWidth, im.naturalHeight)); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ownPic = c.toDataURL('image/png'); if (ownPic.length > 400000) ownPic = c.toDataURL('image/jpeg', .85); keep.set('hoops-badge', ownPic); el.querySelector('.fp span').textContent = 'Use a different picture'; }; im.onerror = () => U.say('That picture can’t be opened', 1600); im.src = u; }); for (const x of [a, b]) x.addEventListener('input', () => { team = a.value + ',' + b.value; painted = null; keep.set('hoops-team', team); el.querySelectorAll('.on').forEach(e => e.classList.remove('on')); }); }
  function press(k, b) { if (k === 'team:nopic') { ownPic = null; try { localStorage.removeItem('loudbox-hoops-badge'); } catch (x) { /* private */ } b.remove(); return; } if (!k.startsWith('team:')) return; team = k.slice(5); painted = null; keep.set('hoops-team', team); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); }
  return U.api({ T: { get S() { return S; }, shoot, aimAt, ready }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); charge(); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(m, i) { const b = S.balls; S = fresh(); S.balls = b; U.seat(m, i); load(m); },
    hear(m) { if (m.k === 'shot' && m.s && me().far) shoot(m.s, true); else if (m.k === 'score' && me().far && (m.i | 0) === S.turn) { S.score[S.turn] = clamp(m.n | 0, 0, 999); S.made[S.turn] = m.m | 0; bar(); } else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create, aimAt };
})();
if (typeof module !== 'undefined') module.exports = Hoops;
