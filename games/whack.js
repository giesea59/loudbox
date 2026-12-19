'use strict';
/* The gopher booth for the "Gopher Gulch" set. games/whack-base.jpg is the rendered booth, whack-glow.jpg its lights alone; the gophers
   and the mallet are live. The gophers come up on the beat of the song, faster as the round goes on. Gold ones count three times;
   the ones in hard hats you leave alone. Forty-five seconds a round. Alone, against the computer at the next booth, or two people
   taking turns. Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/whack.py. */
const Whack = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const ZB = .90, HX = [-.28, 0, .28], HY = [.27, .55, .83], HR = .095, Y1 = 1.08, ROUND = 45, DEEP = .27;
const CAM = { eye: [0, -.45, 1.75], at: [0, .62, .96], up: [0, 0, 1], tx: 1.0, ty: 1.0 }, HOLES = []; for (const y of HY) for (const x of HX) HOLES.push([x, y]);
const LV = { easy: .45, normal: .62, hard: .80 };
/* the challenge, for everyone at the booth: how long a gopher stays up (dur), how many wear hard hats (hat), how often they come (gap, two), how many peek and duck first (peek); cpu scales the computer next door */
const CHL = [{ dur: 1.3, hat: .08, gap: .9, two: .2, peek: 0, cpu: 1.1 }, { dur: 1, hat: .14, gap: .75, two: .35, peek: 0, cpu: 1 }, { dur: .8, hat: .22, gap: .62, two: .5, peek: .14, cpu: .88 }, { dur: .66, hat: .28, gap: .52, two: .6, peek: .28, cpu: .78 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'], PK = .55;
/** a ball of the painter's, stretched and moved: s the three radii, o the middle */
const blob = (sub, c, s, o) => { const g = globe(sub, c); for (let i = 0; i < g.a.length; i += 3) for (let k = 0; k < 3; k++) { g.a[i + k] = g.a[i + k] * s[k] + o[k]; g.n[i + k] /= s[k]; } for (let i = 0; i < g.n.length; i += 3) { const l = Math.hypot(g.n[i], g.n[i + 1], g.n[i + 2]) || 1; g.n[i] /= l; g.n[i + 1] /= l; g.n[i + 2] /= l; } return g; };
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const turnY = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i], z = m[k][i + 2]; m[k][i] = x * c + z * s; m[k][i + 2] = -x * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'whack', challenge: 'Easy gophers stay up longer; Hard ones are quicker, with more hard hats and some that peek and duck before they come up; Pro, quicker still.', onChallenge: () => bar(), looksTitle: "Barn colors", looks: [["Gopher Gulch","#8E2A1C","#2F6B2A","#FFB547"],["Blue barn","#24466E","#C9A14A","#FFD27A"],["Sunflower","#C8901E","#3C6B2E","#FFE07A"],["Pine","#24452E","#8E5A2A","#FFC06A"],["Plum","#5B2A5E","#4E8A3A","#FF9BD0"],["Whitewash","#C9C2B0","#2F6B2A","#FFD08A"],["Barn black","#1C1A18","#B8402A","#FF8A4A"]], name: 'Whack a gopher', cpu: 'Against the computer at the next booth:', solo: 'By yourself, for your best score', two: 'Two players, taking turns here', colors: { pt1: '#FFF4E6', pt2: '#DCC0A4', pbg: '30,12,8', pac: '#F2A93B', pon: '#241002' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points, ${S.hits[0]} gophers${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.whack .pl small{font-variant-numeric:tabular-nums}.whack.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'whack-base.jpg'), glow = G.texture(B + 'whack-glow.jpg'), mask = G.texture(B + 'whack-mask.jpg');
  // ---- the gophers, made of the painter's shapes: a furry body, a pale snout, black eyes, two teeth
  const gopher = (fur, extra) => { const F = [...fur, .85], C = [.80, .70, .56, .8], N = [.70, .28, .32, .4], E = [.008, .008, .01, .06], T = [.86, .84, .78, .3];
    const body = lathe([[0, -.27, F], [.062, -.27, F], [.067, -.12, F], [.070, -.01, F], [.067, .06, F], [.057, .11, F], [.038, .145, F], [0, .155]], 28); const parts = [body, blob(2, C, [.042, .030, .034], [0, -.052, .070]), blob(2, N, [.014, .011, .011], [0, -.084, .088]), blob(2, E, [.012, .010, .013], [-.027, -.055, .112]), blob(2, E, [.012, .010, .013], [.027, -.055, .112]), crate(.0075, .003, .011, T, [-.0082, -.080, .048]), crate(.0075, .003, .011, T, [.0082, -.080, .048]), blob(2, F, [.021, .008, .019], [-.05, -.008, .132]), blob(2, F, [.021, .008, .019], [.05, -.008, .132])]; if (extra) parts.push(...extra); return G.mesh(join(...parts)); };
  const HAT = [.88, .62, .04, .22], hat = [lathe([[0, .118, HAT], [.080, .118, HAT], [.080, .126, HAT], [.060, .128, HAT], [.064, .16, HAT], [.052, .19, HAT], [.028, .205, HAT], [0, .208]], 28), crate(.006, .055, .012, HAT, [0, 0, .205])];
  const gM = { n: gopher([.42, .25, .12]), gold: gopher([.86, .60, .14]), hat: gopher([.42, .25, .12], hat) };
  const RED = [.62, .05, .03, .25], BLK = [.02, .02, .022, .5], WD = [.42, .25, .11, .45], malM = G.mesh(join(lathe([[0, -.085, BLK], [.046, -.085, BLK], [.050, -.075, BLK], [.050, -.062, RED], [.050, .062, RED], [.050, .075, BLK], [.046, .085, BLK], [0, .085]], 32), move(turnX(lathe([[.013, 0, WD], [.012, .40, WD], [.016, .41, BLK], [.016, .44, BLK], [0, .445]], 14), Math.PI / 2 + .0), [0, -.03, 0])));
  const starP = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, r = i % 2 ? .010 : .024; starP.push([Math.sin(a) * r, Math.cos(a) * r]); } const SY = [1, .82, .2, .3], starM = G.mesh((() => { const a = [], n = [], c = [], ix = []; for (const s of [-1, 1]) { const b = a.length / 3; a.push(0, s * .004, 0); n.push(0, s, 0); c.push(...SY); for (const [x, z] of starP) { a.push(x, s * .004, z); n.push(0, s, 0); c.push(...SY); } for (let i = 0; i < 10; i++) ix.push(b, b + 1 + i, b + 1 + (i + 1) % 10); } return { a, n, c, i: ix }; })());
  // ---- what hides a gopher in its hole: the board with nine holes, and the wall of each hole
  const occ = (() => { const a = [], n = [], c = [], ix = [], K = 32, q = (x, y, z) => { a.push(x, y, z); n.push(0, 0, 1); c.push(0, 0, 0, 1); }; for (const [hx, hy] of HOLES) { const b = a.length / 3; for (let k = 0; k <= K; k++) { const t = k / K * 6.2832, dx = Math.cos(t), dy = Math.sin(t), m = .14 / Math.max(Math.abs(dx), Math.abs(dy)); q(hx + dx * HR, hy + dy * HR, ZB); q(hx + dx * m, hy + dy * m, ZB); if (k < K) ix.push(b + 2 * k, b + 2 * k + 1, b + 2 * k + 2, b + 2 * k + 2, b + 2 * k + 1, b + 2 * k + 3); } }
    const rect = (x0, y0, x1, y1) => { const b = a.length / 3; q(x0, y0, ZB); q(x1, y0, ZB); q(x0, y1, ZB); q(x1, y1, ZB); ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }; rect(-.9, -.3, -.42, 1.4); rect(.42, -.3, .9, 1.4); rect(-.42, -.3, .42, .13); rect(-.42, .97, .42, 1.4);
    for (const [hx, hy] of HOLES) { const b = a.length / 3; for (let k = 0; k <= K; k++) { const t = k / K * 6.2832; q(hx + Math.cos(t) * HR, hy + Math.sin(t) * HR, ZB + .012); q(hx + Math.cos(t) * HR, hy + Math.sin(t) * HR, ZB - .32); if (k < K) ix.push(b + 2 * k, b + 2 * k + 1, b + 2 * k + 2, b + 2 * k + 2, b + 2 * k + 1, b + 2 * k + 3); } } return G.mesh({ a, n, c, i: ix }); })(), I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  let time = 0, flash = 0, fx = [], quiet = 0, mal = { p: [.42, .30, ZB + .32], to: null, t: 0, hole: -1, a: .7 };
  const hole = () => ({ st: 'down', t: 0, h: 0, kind: 'n', dur: 1 });
  const fresh = () => ({ turn: 0, score: [0, 0], hits: [0, 0], streak: [0, 0], phase: 'free', t: 0, left: ROUND, holes: HOLES.map(hole), best: best(on() ? U.challenge : 'normal'), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', demo: 0 }), on = () => U && U.on();
  const best = k => +keep.get('whack-best-' + k) || (k === 'normal' ? +keep.get('whack-best') || 0 : 0); S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'play' && !me().cpu && !U.open(), along = () => U.mode === 'cpu', times = i => 1 + Math.min(2, Math.floor(S.streak[i] / 5));
  const clock = () => '0:' + String(Math.ceil(S.left)).padStart(2, '0');
  function bar() {
    if (!U.on()) return; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.hits[i]} gophers` : along() || i === S.turn ? (times(i) > 1 ? `${clock()}  ·  ${times(i)}× streak` : clock() + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '')) : i < S.turn ? 'Done' : 'Next', on: U.who.length > 1 && !along() && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'play' || S.hits[S.turn] > 2 ? '' : U.touch ? 'Tap the gophers as they come up. Leave the ones in hard hats.' : 'Click the gophers as they come up, or use 7 8 9 / 4 5 6 / 1 2 3. Leave the ones in hard hats.');
  }
  function start() { S = fresh(); S.phase = 'ready'; fx = []; bar(); U.say(U.mode === 'two' ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); }
  // ---- up they come, on the beat
  function pop() {
    const free = S.holes.map((h, i) => h.st === 'down' && h.t > .25 ? i : -1).filter(i => i >= 0); if (!free.length) return; const i = free[R() * free.length | 0], h = S.holes[i], k = S.phase === 'play' ? clamp(1 - S.left / ROUND, 0, 1) : .3, r = R();
    h.st = 'up'; h.t = 0; const L = S.cl; h.kind = r < .07 ? 'gold' : r < .07 + L.hat && (S.phase !== 'play' || S.left < ROUND - 5) ? 'hat' : 'n'; h.dur = mix(1.05, .62, k) * (h.kind === 'gold' ? .72 : 1) * L.dur; h.peek = S.phase === 'play' && R() < L.peek; h.hit = false; snd.tone(.05, 620, .07, { to: 940, type: 'triangle' }); if (h.kind === 'gold') snd.tone(.04, 1660, .12, { type: 'sine' });
    if (U.on() && along() && S.phase === 'play' && h.kind !== 'hat') { const p = (LV[U.level] || LV.normal) * L.cpu; if (R() < p * (h.kind === 'gold' ? .7 : 1)) { S.streak[1]++; S.score[1] += (h.kind === 'gold' ? 30 : 10) * times(1); S.hits[1]++; } else S.streak[1] = 0; }
    h.cpu = !U.on() || me().cpu ? .22 + R() * .35 + (U.on() ? 0 : .1) + (h.peek ? PK : 0) : null;
  }
  function whack(i, from) {   // the mallet comes down on hole i
    const [x, y] = HOLES[i], h = S.holes[i], up = h.st === 'up' && h.h > .35 && !(h.peek && h.t < PK);   /* a gopher that only peeks is not up yet */ mal.to = [x, y - .01, ZB + (up ? .155 + DEEP * (h.h - 1) + .088 : .099)]; mal.t = 0; mal.hole = i; mal.from = mal.p.slice(); snd.wake();
    if (!up) { snd.noise(.22, 220, .10, { type: 'lowpass', to: 80 }); snd.tone(.12, 160, .07, { to: 90 }); if (U.on() && S.phase === 'play') { S.streak[S.turn] = 0; bar(); } for (let k = 0; k < 6; k++) fx.push({ dust: true, p: [x + (R() - .5) * .08, y - .02 + (R() - .5) * .06, ZB + .01], v: [(R() - .5) * .3, (R() - .5) * .2, .3 + R() * .3], t: 0, life: .35 + R() * .2 }); return; }
    h.st = 'hit'; h.t = 0; h.hit = true; flash = h.kind === 'gold' ? 1 : .5; const play = U.on() && S.phase === 'play' && !from;
    if (h.kind === 'hat') { snd.tone(.22, 1480, .30, { type: 'triangle', to: 1400 }); snd.tone(.10, 2210, .25); snd.noise(.10, 3500, .06); if (play) { S.streak[S.turn] = 0; U.say('Not the hard hats!', 900); } }
    else { snd.noise(.30, 300, .09, { type: 'lowpass', to: 120 }); snd.tone(.16, 1300, .14, { to: 520, type: 'triangle' }); if (h.kind === 'gold') [0, 4, 7, 12].forEach((q, k) => snd.tone(.08, 880 * Math.pow(2, q / 12), .2, { at: .05 + k * .05, type: 'triangle' })); for (let k = 0; k < 3; k++) fx.push({ star: true, i, a: k / 3 * 6.2832, t: 0, life: .7 });
      if (play) { S.streak[S.turn]++; const pts = (h.kind === 'gold' ? 30 : 10) * times(S.turn); S.score[S.turn] += pts; S.hits[S.turn]++; if (S.streak[S.turn] === 5 || S.streak[S.turn] === 10) U.say(`${times(S.turn)}× streak`, 900); if (U.touch && navigator.vibrate) navigator.vibrate(h.kind === 'gold' ? [20, 30, 20] : 16); } }
    if (play) bar();
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 2.2); for (const f of fx) { f.t += dt; if (f.dust) { f.v[2] -= 2 * dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; } } fx = fx.filter(f => f.t < f.life); if (U.open() && U.on()) return;
    S.t += dt; quiet += dt; const live = S.phase === 'play' || S.phase === 'free';
    if (S.phase === 'ready' && S.t > 1.1) { S.phase = 'play'; S.t = 0; S.left = ROUND; U.say('Go!', 700, true); bar(); }
    else if (S.phase === 'play') { const was = S.left; S.left = Math.max(0, S.left - dt); if (Math.ceil(was) !== Math.ceil(S.left)) bar(); if (S.left <= 0) { S.phase = 'done'; S.t = 0; snd.tone(.18, 175, .8, { type: 'sawtooth' }); snd.tone(.12, 233, .8, { type: 'sawtooth' }); U.say('Time!', 1100, true); } }
    else if (S.phase === 'done' && S.t > 1.8) after();
    if (live && (m.onKick && quiet > .22 * S.cl.gap / .75 || quiet > (S.phase === 'free' ? 1.4 : S.cl.gap))) { quiet = 0; pop(); if (S.phase === 'play' && S.left < ROUND * (S.cl.peek ? .9 : .6) && R() < S.cl.two) pop(); if (S.phase === 'free' && R() < .5) quiet = -.6; }
    for (let i = 0; i < S.holes.length; i++) { const h = S.holes[i]; h.t += dt;
      if (h.st === 'up') { const o0 = h.peek ? PK : 0, tt = h.t - o0; h.h = tt < 0 ? (h.t < .1 ? .42 * ease(h.t / .1) : h.t < .3 ? .42 : .42 * (1 - ease(clamp((h.t - .3) / .12, 0, 1)))) : tt < .1 ? ease(tt / .1) : tt < .1 + h.dur ? 1 : 1 - ease(clamp((tt - .1 - h.dur) / .14, 0, 1)); if (h.cpu != null && h.t > h.cpu) { h.cpu = null; if (h.kind !== 'hat' && R() < (U.on() ? LV[U.level] || .6 : .55)) whack(i, true); } if (h.t > .24 + h.dur + o0) { h.st = 'down'; h.t = 0; h.h = 0; if (U.on() && S.phase === 'play' && h.kind !== 'hat' && !me().cpu) { S.streak[S.turn] = 0; bar(); } } }
      else if (h.st === 'hit') { h.h = h.t < .3 ? 1 - ease(h.t / .3) * .2 : .8 - ease(clamp((h.t - .3) / .2, 0, 1)) * .8; if (h.t > .5) { h.st = 'down'; h.t = 0; h.h = 0; } } else h.h = 0; }
    if (mal.to) { mal.t += dt; const u = clamp(mal.t / .06, 0, 1); for (let k = 0; k < 3; k++) mal.p[k] = mix(mal.from[k], mal.to[k], u * u); mal.a = mix(.75, .12, u * u); if (mal.t > .16) { mal.rest = [mal.to[0], mal.to[1] - .06, ZB + .30]; mal.to = null; mal.t = 0; } }
    else if (mal.rest) { const f = 1 - Math.exp(-dt * 9); for (let k = 0; k < 3; k++) mal.p[k] = mix(mal.p[k], mal.rest[k], f); mal.a = mix(mal.a, .75, f); }
  }
  function after() {
    const two = U.who.length > 1 && !along(); S.holes = HOLES.map(hole);
    if (two && S.turn === 0) { S.turn = 1; S.phase = 'ready'; S.t = 0; S.left = ROUND; bar(); U.say(me().name, 1100); return; }
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('whack-best-' + S.ck, S.best); } bar(); if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, U.who.length > 1 ? 1600 : 400);
  }
  // ---- the picture
  const pA = RM.pic(0, .02, ZB - .04), pB = RM.pic(0, Y1, 1.50), pC = RM.pic(0, .55, ZB);
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (on) { s = Math.max(Math.min(h / (pB[1] - pA[1]), w / 1.0) * .97, W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * (pB[1] - pA[1]) - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 - over * .2; }
    else { s = Math.min(w / .95, h / 1.1); cy = t + h * (h > w ? .32 : .42) + s * pC[1]; }
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0)); RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  const SEG = [[0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 1, 0], [0, 0, 1, 0], [0, .5, 0, 0], [0, 1, 0, .5], [0, .5, 1, .5]], DIG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  function digits(s, x0, gap, on) { const z0 = 1.352, hgt = .096, wd = .042; [...s].forEach((c, k) => { const lit = DIG[c] || '0000000', x = x0 + k * gap; SEG.forEach((g, i) => { const a = G.at(x + g[0] * wd, Y1 - .032, z0 + g[1] * hgt), e = G.at(x + g[2] * wd, Y1 - .032, z0 + g[3] * hgt), wp = Math.max(1, RM.s * .0058 / a[3]), lt = lit[i] === '1'; G.line(a[0], a[1], e[0], e[1], wp, wp, lt ? [1, .20, .07] : [.20, .03, .015], lt ? on : .5, 'line', lt ? 1 : 0); }); }); }
  function draw(m) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', U.up ? '30%' : '26%'); look(m); const k = m.kick || 0, g = .25 + .40 * k + .25 * (m.bass || 0) + .8 * flash;
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .04 * k });
    G.lights = [[0, .45, 2.35, .5, [2.6, 2.3, 1.8]], [0, -1.6, 2.4, 1.6, [4.6, 4.0, 3.2]], [-1.3, -.6, 1.8, 1, [1.4, .9, .5]], [1.3, -.6, 1.8, 1, [.7, .85, 1.2]], [0, -.05, 2.05, .4, [.8 * (1 + k), .6 * (1 + k), .35 * (1 + k)]]]; G.sky = [.28, .22, .18]; G.gnd = [.10, .14, .05];
    const hm = mal.p[2] - ZB; G.flat(mal.p[0], mal.p[1] + .02, ZB + .001, .10 + hm * .15, .05 + hm * .08, [0, 0, 0], clamp(.55 - hm * .9, 0, .55)); G.flush(); G.solid();
    G.draw(occ, I4, { al: 0, deep: true });
    S.holes.forEach((h, i) => { if (h.h <= .001) return; const [x, y] = HOLES[i], sq = h.st === 'hit' && h.t < .3 ? 1 - .35 * Math.exp(-h.t * 14) : 1, M = pose([x, y, ZB - DEEP + h.h * DEEP], [0, 0, 0, 1]); if (sq !== 1) { M[0] *= 1 + (1 - sq) * .6; M[5] *= 1 + (1 - sq) * .6; M[10] *= sq; } G.draw(gM[h.kind], M, { shine: h.kind === 'gold' ? 1.6 : .5 }); });
    for (const f of fx) if (f.star) { const [x, y] = HOLES[f.i], u = f.t / f.life, a = f.a + f.t * 7, r = .065 + .02 * u; G.draw(starM, pose([x + Math.cos(a) * r, y + Math.sin(a) * r * .7, ZB + .17 + .04 * Math.sin(u * 3)], qAxis(0, 0, 1, f.t * 9 + f.a), 1 - u * .6), { emis: [.35, .25, .02], shine: .4 }); }
    G.draw(malM, pose(mal.p, qMul(qAxis(1, 0, 0, -mal.a), qAxis(0, 0, 1, .12))), { shine: .7 });
    for (const f of fx) if (f.dust) { const q = G.at(...f.p), u = f.t / f.life, r = Math.max(1.5, RM.s * .012 / q[3] * (1 + u)); G.spot(q[0], q[1], r, r, [.36, .26, .14], .7 * (1 - u), 'disc', 0); }
    const lit = .85 + .15 * k; digits(clock().slice(-2), -.193, .072, U.on() && S.phase !== 'free' ? lit : 0); digits(String(Math.min(9999, S.score[U.on() ? S.turn : 0])).padStart(4, ' '), .016, .060, lit); G.flush();
  }
  // ---- your hand: a tap is a blow
  const cv = U.cv, near = (x, y) => { let best = -1, bd = 1e9; HOLES.forEach(([hx, hy], i) => { const q = G.at(hx, hy, ZB + .06), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } }); const q = G.at(HOLES[best][0], HOLES[best][1], ZB), r = HR * RM.s / q[3]; return bd < Math.max(40, r * 1.7) ? best : -1; };
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e), i = near(x, y); if (i >= 0) whack(i); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'pointer' : ''; });
  const KEYS = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, z: 0, x: 1, c: 2, a: 3, s: 4, d: 5, q: 6, w: 7, e: 8 };
  function key(e) { if (!mine()) return false; const i = KEYS[e.key.toLowerCase()]; if (i == null) return false; if (!e.repeat) whack(i); return true; }
  return U.api({ T: { get S() { return S; }, whack, pop }, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Whack;
