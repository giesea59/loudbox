'use strict';
/* The high striker at the night fair, for the Games tab. games/striker-base.jpg is the rendered fair, -glow.jpg its bulbs alone,
   -lit.jpg the tower with every lamp window on (blended in up to the height the puck reached), -mask.jpg where the colors you pick go.
   Hold to lift the mallet, slide to line it up over the target on the pad, let go when the needle of the dial swings into the red: it
   peaks on the kick of the song. The puck flies up the rods, the windows light as it passes, and the bell rings if it gets to the top.
   Five swings each: alone, against the computer, two people taking turns on this phone, or a friend at the party on theirs.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/striker.py. */
const Striker = (() => {
const { clamp, mix, ease, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -3.9, 1.75], at: [0, .15, 2.2], up: [0, 0, 1], tx: 1.0, ty: .74 }, NEAR = [.39893, .02749, .20214, .92335];
const PY = -.27, ZP = .46, PX = .40, FY = .10, DZ = .50, ZW0 = 1.02, RH = .28, ROWS = 10, ZT = 3.95, TOP = 4.06;
const PR = .05, PZ0 = ZW0 - .056 + PR, PZT = ZT - PR, GR = 9.8, SW = 5, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone at the striker: the target's radius (spot), kicks to one sweep of the needle (nb), how much short of the
   red still counts as full strength (slack), how far it drifts (drift) or jumps on the off-beat (jump), and gain: on Pro only a perfect
   hit, dead in the middle at the top of the swing, gets to the bell */
const CHL = [{ spot: .15, nb: 4, slack: .12, drift: 0, jump: 0, gain: 1.03, aim: .3 }, { spot: .11, nb: 2, slack: .06, drift: 0, jump: 0, gain: 1.03, aim: .8 }, { spot: .08, nb: 2, slack: .03, drift: 1, jump: 0, gain: 1.03, aim: 1 }, { spot: .065, nb: 2, slack: 0, drift: 0, jump: 1, gain: 1, aim: 1 }];
const LV = { easy: { ax: .12, t: .21 }, normal: { ax: .065, t: .12 }, hard: { ax: .036, t: .065 } };   /* the computer's aim and timing, give or take */
const WORD = k => k < .2 ? 'A tap' : k < .4 ? 'Warming up' : k < .6 ? 'Not bad' : k < .8 ? 'Strong' : k < .95 ? 'Mighty' : 'So close!';
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const turnY = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i], z = m[k][i + 2]; m[k][i] = x * c + z * s; m[k][i + 2] = -x * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
const gauss = () => (R() + R() + R() + R() - 2) * .87;
/** where the top of the puck gets to for a strength k (1: just touches the bell), and the score that height shows on the windows */
const ztop = k => ZW0 - .03 + k * (ZT - ZW0 + .03), score = k => clamp(Math.round((ztop(k) - ZW0) / (ROWS * RH) * 100), 0, 100);

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'striker', challenge: 'Easy has a big target and a slow needle; Hard shrinks the target and sets it drifting; Pro moves it on the off-beat, and only a perfect hit rings the bell.', onChallenge: () => { if (S && S.phase === 'free') S.cl = CHL[U.ch()]; bar(); }, looksTitle: 'Tower colors', looks: [['Fairground', '#8E1E14', '#1E5A2C', '#FFB547'], ['Midnight', '#1E2E5E', '#8E2A1C', '#FFD27A'], ['Circus gold', '#B8861E', '#7A1E1E', '#FFE07A'], ['Seaside', '#1F6E7A', '#C9C2B0', '#9FE8FF'], ['Plum', '#5B2A5E', '#C9A14A', '#FF9BD0'], ['Ivory', '#C9C2B0', '#8E1E14', '#FFD08A'], ['Coal', '#1C1A18', '#B8402A', '#FF8A4A']],
    motion: 'Swing the phone down hard to bring the mallet down: harder hits harder. Lean it left or right to aim.', swing: s => swing(s), name: 'High striker', cpu: 'Against the computer, five swings each:', solo: 'By yourself, five swings for your best', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#FFF4E6', pt2: '#DCC0A4', pbg: '24,10,14', pac: '#F2A93B', pon: '#241002' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points, the bell rang ${S.bells[0] === 1 ? 'once' : S.bells[0] + ' times'}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.striker .pl small{font-variant-numeric:tabular-nums}.striker.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'striker-base.jpg'), glow = G.texture(B + 'striker-glow.jpg'), mask = G.texture(B + 'striker-mask.jpg'), lit = G.texture(B + 'striker-lit.jpg');
  // ---- the live things, made of the painter's shapes
  const RED = [.62, .06, .04, .30], BRS = [.78, .55, .22, .25], IRN = [.05, .05, .055, .45], CRM = [.86, .80, .66, .5], WD = [.46, .28, .13, .5], WD2 = [.36, .21, .10, .45], RB = [.04, .035, .03, .7];
  const puckM = G.mesh(join(turnX(lathe([[0, -.021, RED], [.044, -.021, RED], [.05, -.015, BRS], [.05, .015, BRS], [.044, .021, RED], [0, .021]], 40), Math.PI / 2), turnX(lathe([[0, -.026, BRS], [.014, -.026, BRS], [.014, .026, BRS], [0, .026]], 20), Math.PI / 2)));
  const malM = G.mesh(join(turnY(lathe([[0, -.135, WD], [.07, -.135, WD], [.077, -.125, IRN], [.077, -.112, IRN], [.078, -.10, WD], [.08, -.045, WD], [.08, -.04, RED], [.08, .04, RED], [.08, .045, WD], [.078, .10, WD], [.077, .112, IRN], [.077, .125, IRN], [.07, .135, WD], [0, .135]], 36), Math.PI / 2), move(turnX(lathe([[.017, 0, WD2], [.015, .78, WD2], [.02, .79, RB], [.02, .92, RB], [0, .925]], 16), Math.PI / 2), [0, -.07, 0])));
  const needleM = G.mesh(join(crate(.0042, .0015, .118, [.04, .035, .03, .4], [0, 0, .088]), crate(.0048, .0017, .03, [.85, .08, .04, .35], [0, 0, .19]), crate(.007, .0016, .025, [.04, .035, .03, .4], [0, 0, -.045]))), capM = G.mesh(globe(2, BRS));
  const confM = G.mesh(crate(.024, .0008, .015, [1, 1, 1, .6])), CONF = [[.85, .12, .08], [.95, .72, .15], [.92, .88, .80], [.15, .55, .25], [.20, .40, .85], [.85, .35, .65]];
  const tgtC = {}, tgtM = r => tgtC[r] || (tgtC[r] = G.mesh(lathe([[0, .003, RED], [r * .4, .003, CRM], [r * .7, .003, RED], [r * .97, .003, BRS], [r, .0015, BRS], [r, 0]], 48)));
  let time = 0, flash = 0, shake = 0, drag = null, conf = [], T = .6, lastK = -9, kc = 0, cf = 0;
  const mal = { p: [0, PY - .62, ZP - .02], b: .25, from: null, to: null };
  const fresh = () => ({ turn: 0, score: [0, 0], sw: [0, 0], bells: [0, 0], phase: 'free', t: 0, ph: S ? S.ph : 0, mx: 0, tx: 0, tx0: 0, tx1: 0, tj: 1, hold: false, lit: 0, puck: { z: PZ0, v: 0, top: PZ0 }, res: null, cpu: null, auto: 1.5, best: best(on() ? U.challenge : 'normal'), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal' }), on = () => U && U.on();
  const best = k => +keep.get('striker-best-' + k) || 0; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), along = () => U.mode === 'cpu';
  /* the needle: one sweep every nb kicks, at the top of its swing on the kick */
  const cyc = () => { let c = T * S.cl.nb; while (c < .7) c *= 2; return c; }, needle = () => (1 + Math.cos(S.ph * 6.2832)) / 2;
  const kickNear = () => Math.min(time - lastK, Math.abs(lastK + T - time));
  function bar() {
    if (!U.on()) return; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.bells[i] ? `${S.bells[i]} ${S.bells[i] > 1 ? 'bells' : 'bell'}` : 'No bell') : U.who.length < 2 || i === S.turn ? `Swing ${Math.min(SW, S.sw[i] + (S.phase === 'ready' || S.phase === 'aim' ? 1 : 0))} of ${SW}` + (U.who.length < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '') : S.sw[i] >= SW ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.sw[S.turn] > 1 ? '' : me().far ? `${me().name} is swinging.` : me().cpu ? '' : U.touch ? 'Hold to lift the mallet, slide to put it over the target, and let go when the needle swings into the red.' : 'Hold the mouse button, slide to put the mallet over the target, and let go when the needle swings into the red. Arrow keys and space work too.');
  }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), sw: S.sw.slice(), bells: S.bells.slice(), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 9999)); S.sw = (m.sw || [0, 0]).map(v => clamp(v | 0, 0, SW)); S.bells = (m.bells || [0, 0]).map(v => clamp(v | 0, 0, SW)); S.phase = m.phase === 'over' ? 'over' : 'ready'; S.cl = CHL[U.ch()]; S.ck = U.challenge; S.t = 0; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your swing' : me().name, 1000); }
  function start() { S = fresh(); S.phase = 'ready'; conf = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); drag = null; }
  // ---- a swing: the player lets go (hit), everyone sees the same blow (strike)
  function hit(power) {
    if (S.phase !== 'aim') return; const L = S.cl, v = power == null ? needle() : power, dx = Math.abs(S.mx - S.tx), sp = L.spot;
    const acc = dx <= sp * .4 ? 1 : dx <= sp ? 1 - .45 * (dx - sp * .4) / (sp * .6) : Math.max(.3, .55 - (dx - sp) * 1.2), k = clamp(v + L.slack, 0, 1) * acc * L.gain;
    const bell = k >= 1, beat = kickNear() < .07 && k > .3, pts = (bell ? 125 : score(k)) + (beat ? 10 : 0), r = { x: S.mx, tx: S.tx, k: Math.min(k, 1.12), pts, bell, beat };
    if (U.net && o.send) o.send({ k: 'hit', r }); strike(r);
  }
  function strike(r, far) {
    S.res = r; S.mx = r.x; if (far) S.tx = r.tx; S.phase = 'swing'; S.t = 0; S.hold = false; drag = null; S.cpu = null; mal.from = { p: mal.p.slice(), b: mal.b }; if (U.on()) S.sw[S.turn]++; snd.wake();
    snd.noise(.10, 500, .12, { to: 1400, q: .8, atk: .04 }); U.hint('');
  }
  function launch() {   // the mallet meets the pad
    const r = S.res, zmax = r.bell ? PZT + .25 + (r.k - 1) * 2 : ztop(r.k) - PR; S.puck = { z: PZ0, v: Math.sqrt(2 * GR * Math.max(0, zmax - PZ0)), top: PZ0 }; S.phase = 'fly'; S.t = 0; shake = Math.max(shake, .25 + .35 * Math.min(1, r.k)); S.lit = 0;
    snd.noise(.34, 260, .16, { type: 'lowpass', to: 90 }); snd.tone(.22, 120, .16, { to: 60 }); snd.noise(.10, 2400, .05, { type: 'highpass' }); const up = Math.sqrt(2 * Math.max(.01, zmax - PZ0) / GR); snd.tone(.05, 260, up, { to: 260 + 900 * Math.min(1, r.k), type: 'triangle', atk: .02 });
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(r.k > .9 ? [24, 20, 24] : 18);
  }
  function ring() {   // the bell!
    flash = 1; shake = 1; S.lit = ROWS + 2; [[1318, .22, 2.4], [2636, .09, 1.6], [3162, .07, 1.2], [3954, .05, .9], [659, .08, 2.0]].forEach(([f, v, l]) => snd.tone(v, f, l, { type: 'sine', atk: .003 })); snd.noise(.12, 5200, .08, { type: 'highpass' });
    for (let i = 0; i < 70; i++) { const a = R() * 6.2832, u = .6 + R() * 1.6; conf.push({ p: [(R() - .5) * .7, FY - .12 - R() * .2, TOP + .05 + R() * .3], v: [Math.cos(a) * u * 1.3, -.6 - R() * 1.4, .2 + R() * 1.0], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 18, (R() - .5) * 18, (R() - .5) * 18], c: CONF[i % CONF.length], t: 0, f: R() * 6 }); }
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate([30, 40, 30, 40, 60]);
  }
  function shown() {   // the puck is back down: the score
    const r = S.res; S.phase = 'show'; S.t = 0; if (!U.on()) return; S.score[S.turn] += r.pts; if (r.bell) S.bells[S.turn]++; bar();
    U.say(r.bell ? `Ding! +${r.pts}` : `${WORD(r.k)} · ${r.pts}`, 1500, true); if (r.beat) setTimeout(() => { if (U.on()) U.say('On the beat +10', 900); }, 1000);
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length; if (S.sw.slice(0, n).every(v => v >= SW)) return over();
    let t = S.turn; do t = (t + 1) % n; while (S.sw[t] >= SW); S.turn = t; S.phase = 'ready'; S.t = 0; bar(); if (n > 1) U.say(me().you && U.net ? 'Your swing' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('striker-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1600 : 500);
  }
  function aimStart() {   // a new swing: where the target sits
    const L = S.cl, span = PX - L.spot - .02; S.tx0 = S.tx = (R() * 2 - 1) * span * L.aim; S.tx1 = S.tx; S.tj = 1; S.phase = 'aim'; S.t = 0; S.cpu = null; bar();
  }
  function onKick() {
    const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; kc++; const nb = cyc() / T, q = Math.round(S.ph * nb) / nb; S.ph += (q - S.ph) * .5;
    if (S.cl.jump && S.phase === 'aim' && Math.round(S.ph * nb) % Math.round(nb) !== 0) { const span = PX - S.cl.spot - .02; S.tx0 = S.tx; let n; do n = (R() * 2 - 1) * span; while (Math.abs(n - S.tx) < S.cl.spot * 1.5); S.tx1 = n; S.tj = 0; }
  }
  function cpuTick(dt) {
    if (!S.cpu) { const L = LV[U.level] || LV.normal; S.cpu = { t: 0, ax: gauss() * L.ax, e: gauss() * L.t, think: .8 + R() * .6, when: null }; }
    const c = S.cpu; c.t += dt; S.hold = c.t > .25; S.mx = mix(S.mx, clamp(S.tx + c.ax, -PX + .03, PX - .03), 1 - Math.exp(-dt * 5));
    if (c.t > c.think && c.when == null) { let tn = (1 - (S.ph % 1)) * cyc(); if (tn + c.e < .25) tn += cyc(); c.when = time + tn + c.e; }
    if (c.when != null && time >= c.when) hit();
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); shake = Math.max(0, shake - dt * 2.6);
    for (const f of conf) { f.t += dt; f.v[2] -= 3.2 * dt; const dr = Math.exp(-dt * 2.2); for (let k = 0; k < 3; k++) { f.v[k] *= dr; f.p[k] += f.v[k] * dt; } f.p[0] += Math.sin(f.t * 6 + f.f) * .12 * dt; const a = Math.hypot(...f.w) * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / Math.hypot(...f.w), f.w[1] / Math.hypot(...f.w), f.w[2] / Math.hypot(...f.w), a), f.q); }
    conf = conf.filter(f => f.t < 5 && f.p[2] > .01);
    if (m.onKick) onKick(); S.ph += dt / cyc(); if (time - lastK > 2.5) { T = mix(T, .6, dt); }
    if (U.open() && U.on()) return; S.t += dt;
    if (S.cl.drift && S.phase === 'aim') S.tx = Math.sin(time * 1.25) * (PX - S.cl.spot - .03) * .95; else if (S.tj < 1) { S.tj = Math.min(1, S.tj + dt / .16); S.tx = mix(S.tx0, S.tx1, ease(S.tj)); }
    if (U.motion && U.motion.on && mine()) S.mx = clamp(mix(S.mx, U.motion.tilt[0] / 20 * PX, 1 - Math.exp(-dt * 8)), -PX + .03, PX - .03);
    if (S.phase === 'ready' && S.t > 1) aimStart();
    else if (S.phase === 'aim' && me().cpu) cpuTick(dt);
    else if (S.phase === 'swing' && S.t > .085) launch();
    else if (S.phase === 'show' && S.t > 1.7) { if (U.on()) next(); else { S.phase = 'free'; S.auto = 1.5 + R() * 2; } }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto < 1.2) { S.hold = true; S.mx = mix(S.mx, S.tx, 1 - Math.exp(-dt * 4)); } if (S.auto <= 0) { S.phase = 'aim'; const k = .3 + R() * .62 + (R() < .12 ? .2 : 0); strike({ x: S.mx, tx: S.tx, k, pts: 0, bell: k >= 1, beat: false }); } if (S.auto > 1.2 && S.auto < 1.3) S.tx = (R() * 2 - 1) * .2; }
    if (S.phase === 'fly' || S.puck.v) { const P = S.puck; for (let i = 0; i < 4; i++) { const h = dt / 4; P.v -= GR * h; P.z += P.v * h; if (P.z >= PZT && P.v > 0) { P.z = PZT; P.v = -P.v * .3; if (S.res && S.res.bell) ring(); } if (P.z <= PZ0 && P.v < 0) { P.z = PZ0; if (P.v < -1.2) { P.v = -P.v * .16; snd.noise(.14, 320, .08, { type: 'lowpass', to: 120 }); snd.tone(.08, 220, .06, { to: 140 }); } else { P.v = 0; if (S.phase === 'fly') shown(); } } } P.top = Math.max(P.top, P.z);
      const n = Math.min(ROWS, Math.max(0, Math.floor((P.z + PR - ZW0 - .04) / RH) + 1)); if (n > S.lit && S.lit <= ROWS) { for (let j = Math.floor(S.lit) + 1; j <= n; j++) snd.tone(.035, 700 + j * 110, .06, { type: 'triangle', at: (j - S.lit - 1) * .01 }); S.lit = n; } }
    if (S.phase === 'show' && S.t > .9 || S.phase === 'aim' || S.phase === 'ready' || S.phase === 'over') S.lit = Math.max(0, S.lit - dt * (S.lit > ROWS ? 4 : 13));
    // the mallet: resting low, lifted with the needle while you hold it, down on the pad in a blink, then back up
    const v = needle(), rest = { p: [S.mx, PY - .62, ZP - .02], b: .25 }, up = { p: [S.mx, PY - .58 - .06 * v, ZP + .06 + .08 * v], b: .35 + .35 * v };   /* held back toward you, below the pad, so the dial and the target stay in sight */
    if (S.phase === 'swing') { const u = clamp(S.t / .085, 0, 1) ** 2, F = mal.from; for (let k = 0; k < 3; k++) mal.p[k] = mix(F.p[k], [S.mx, PY + .01, ZP + .082][k], u); mal.b = mix(F.b, -.12, u); }
    else if (S.phase === 'fly' && S.t < .25) { /* the mallet stays where it struck */ }
    else { const w = S.hold && (S.phase === 'aim' || S.phase === 'free') ? up : rest, f = 1 - Math.exp(-dt * (S.hold ? 14 : 6)); for (let k = 0; k < 3; k++) mal.p[k] = mix(mal.p[k], w.p[k], f); mal.b = mix(mal.b, w.b, f); }
  }
  // ---- the picture
  const pTop = RM.pic(0, FY, TOP + .62), pBot = RM.pic(0, -.52, 0);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = H - t - b, span = pTop[1] - pBot[1];
    const s = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty), h / span) * (1 + .004 * (m.kick || 0) + .012 * shake * shake), cyTop = t + s * pTop[1], cyLow = H - b + s * pBot[1];
    const P = S.puck, want = S.phase === 'over' ? 0 : P.v || S.phase === 'fly' ? clamp((P.z - 1.3) / (PZT - 1.5), 0, 1) : S.lit > ROWS ? 1 : on ? 0 : .45; cf = mix(cf, want, 1 - Math.exp(-(dt || .016) * (want > cf ? 7 : 2.5)));
    let cy = span * s <= h ? cyTop + (h - span * s) / 2 : mix(cyLow, cyTop, cf); cy = clamp(cy, H - s * CAM.ty, s * CAM.ty);
    const j = 4 * shake * shake, cx = clamp(I.l + w / 2 + Math.sin(time * 71) * j, W - s * CAM.tx, s * CAM.tx); cy = clamp(cy + Math.cos(time * 57) * j, H - s * CAM.ty, s * CAM.ty); RM.look(s, cx, cy, 0);
  }
  /* the windows light up to where the puck got: the lit picture is laid over the rendered one below that line (a full row at a time,
     the row it is draining from fading), so the light the panes throw on the tower is Cycles' own */
  function band(o2, z0, z1, a) {
    const gl = G.gl, k = gl.drawingBufferHeight / G.H, y0 = z0 == null ? G.H : G.at(0, FY, z0)[1], y1 = z1 == null ? 0 : G.at(0, FY, z1)[1], lo = Math.round((G.H - Math.min(G.H, y0)) * k), hi = Math.round((G.H - Math.max(0, y1)) * k);
    if (hi <= lo || a <= .01) return; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, lo, gl.drawingBufferWidth, hi - lo); G.plate(base, RM.A, RM.B, Object.assign({}, o2, { nearTex: lit, near: a, X: NEAR })); gl.disable(gl.SCISSOR_TEST);
  }
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, g = .25 + .35 * k + .22 * (m.bass || 0) + .9 * flash, o2 = { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .03 * k + .08 * flash };
    G.begin(); G.plate(base, RM.A, RM.B, o2);
    if (lit.ok && S.lit > .01) { const n = Math.floor(S.lit), f = S.lit - n; if (S.lit >= ROWS + 1) band(o2, null, null, Math.min(1, S.lit - ROWS - 1 + .2)); else { if (n) band(o2, null, ZW0 + n * RH, 1); if (n < ROWS && f > .02) band(o2, ZW0 + n * RH, ZW0 + (n + 1) * RH, f); } }
    G.lights = [[0, -2.4, 5.4, 2, [17, 15, 12.5]], [-2.2, -1.6, 2.4, 1, [3.2, 2.1, 1.2]], [2.4, -1.2, 2.0, 1, [1.3, 1.6, 2.3]], [0, -1.4, 3.6, 1, [4, 3.4, 2.8]], [0, FY - .3, ZW0 + RH * S.lit / 2, 1, S.lit > .5 ? [.7 * Math.min(1, S.lit / 4), .6 * Math.min(1, S.lit / 4), .3 * Math.min(1, S.lit / 4)] : [0, 0, 0]]]; G.sky = [.16, .17, .26]; G.gnd = [.10, .07, .05];
    const hm = mal.p[2] - ZP; G.flat(mal.p[0], PY + .01, ZP + .001, .085 + hm * .12, .05 + hm * .06, [0, 0, 0], clamp(.5 - hm * .7, 0, .5)); G.flush(); G.solid();
    G.draw(tgtM(S.cl.spot), pose([S.tx, PY, ZP], [0, 0, 0, 1]), { shine: .5 });
    G.draw(puckM, pose([0, FY - .02, S.puck.z], [0, 0, 0, 1]), { shine: 1.1 });
    const th = (168 - 156 * needle()) * Math.PI / 180; G.draw(needleM, pose([0, FY - .028, DZ], qAxis(0, 1, 0, Math.PI / 2 - th)), { shine: .6 }); G.draw(capM, pose([0, FY - .036, DZ], [0, 0, 0, 1], .016), { shine: 1.2 });
    G.draw(malM, pose(mal.p, qAxis(1, 0, 0, mal.b)), { shine: .6 });
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l)), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    G.flush();
  }
  // ---- your hand: hold, slide, let go
  const cv = U.cv, padAt = () => [G.at(-PX, PY, ZP), G.at(PX, PY, ZP)];
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e), [a, b] = padAt();
    if (y > a[1] - 110 && y < a[1] + 70 && x > a[0] - 24 && x < b[0] + 24) S.mx = clamp(mix(-PX, PX, (x - a[0]) / (b[0] - a[0])), -PX + .03, PX - .03);   /* a touch on the pad puts the mallet there */
    drag = { id: e.pointerId, x, mx: S.mx }; S.hold = true; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } const [x] = U.spot(e), [a, b] = padAt(); S.mx = clamp(drag.mx + (x - drag.x) / Math.max(120, (b[0] - a[0]) * 1.4) * 2 * PX, -PX + .03, PX - .03); });
  const let_go = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; S.hold = false; if (e.type === 'pointerup' && mine()) hit(); };
  cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
  function key(e) { if (!mine()) return false; const d = e.key === 'ArrowLeft' || e.key === 'a' ? -1 : e.key === 'ArrowRight' || e.key === 'd' ? 1 : 0; if (d) { S.mx = clamp(S.mx + d * .02, -PX + .03, PX - .03); S.hold = true; return true; } if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) { S.hold = false; hit(); } return true; } return false; }
  // ---- motion: a hard swing down is the blow, its strength the strength
  function swing(s) { if (!mine()) return; S.mx = clamp(s.tilt[0] / 20 * PX, -PX + .03, PX - .03); hit(clamp(s.power * 1.1, 0, 1)); }
  return U.api({ T: { get S() { return S; }, hit, strike, needle, get mal() { return mal; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'hit' && m.r && me().far && (S.phase === 'aim' || S.phase === 'ready')) { const r = m.r, k = clamp(+r.k || 0, 0, 1.12); strike({ x: clamp(+r.x || 0, -PX, PX), tx: clamp(+r.tx || 0, -PX, PX), k, pts: clamp(r.pts | 0, 0, 135), bell: !!r.bell && k >= 1, beat: !!r.beat }, true); } else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Striker;
