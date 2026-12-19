'use strict';
/* The tin-duck gallery for the "Midway" set. games/gallery-base.jpg is the rendered booth, gallery-glow.jpg its lights alone; the
   targets on their three rails, the cork gun and the corks are live. The rails run on, faster as the round goes on, and the targets
   hop on the beat of the song. Ducks 10, bullseyes 20, the gold star 50. Forty seconds a round. Alone, against the computer at the
   next booth, or two people taking turns. Needs games/parlor.js. x right, y away from you, z up; meters, as in
   loudbox-2/games3d/gallery.py. */
const Gallery = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const ROWS = [[2.05, 1.80, .27, 5], [1.90, 1.46, -.35, 6], [1.75, 1.12, .44, 5]], YW = 2.22, TOP = .073, END = .86, LOOP = 2.1, ROUND = 40, COOL = .28, LOAD = 6, CORK = 6;
const CAM = { eye: [0, -.6, 1.48], at: [0, 1.9, 1.40], up: [0, 0, 1], tx: .85, ty: .85 }, PIV = [.07, .30, 1.07];
/* the challenge, for everyone at the booth: how fast the rails run (sp), how big the targets are (sz), how much wind there is on a cork (wind); cpu scales the computer next door */
const CHL = [{ sp: .8, sz: 1.12, wind: 0, cpu: 1.1 }, { sp: 1, sz: 1, wind: 0, cpu: 1 }, { sp: 1.25, sz: .88, wind: 0, cpu: .88 }, { sp: 1.45, sz: .78, wind: .16, cpu: .78 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const LV = { easy: .40, normal: .58, hard: .76 }, PTS = { duck: 10, bull: 20, star: 50 }, HB = { duck: [0, .085, .078, .07], bull: [0, .12, .056, .056], star: [0, .11, .046, .046] };
/** a flat shape cut from tin, standing in x-z, th thick toward +y: one convex outline */
function slab(P, th, c, y0 = 0) { const a = [], n = [], col = [], ix = [], q = (x, y, z, nx, ny, nz) => { a.push(x, y, z); n.push(nx, ny, nz); col.push(...c); }; const N = P.length;
  for (const s of [0, 1]) { const b = a.length / 3, y = y0 + (s ? th : 0); for (const [x, z] of P) q(x, y, z, 0, s ? 1 : -1, 0); for (let i = 1; i < N - 1; i++) s ? ix.push(b, b + i + 1, b + i) : ix.push(b, b + i, b + i + 1); }
  for (let i = 0; i < N; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % N], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l, nz = -(x1 - x0) / l, b = a.length / 3; q(x0, y0, z0, nx, 0, nz); q(x1, y0, z1, nx, 0, nz); q(x0, y0 + th, z0, nx, 0, nz); q(x1, y0 + th, z1, nx, 0, nz); ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  return { a, n, c: col, i: ix }; }
const ell = (cx, cz, rx, rz, k = 24, a0 = 0, a1 = 6.2832) => { const P = []; for (let i = 0; i < k; i++) { const t = a0 + (a1 - a0) * i / (k - (a1 - a0 > 6.28 ? 0 : 1)); P.push([cx + Math.cos(t) * rx, cz + Math.sin(t) * rz]); } return P; };
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'gallery', challenge: 'Easy has bigger targets on slower rails; Hard runs them faster and smaller; Pro faster and smaller still, with wind on the corks.', onChallenge: () => bar(), looksTitle: "Booth colors", looks: [["Midway","#1A2842","#6E0A12"],["Sunset","#4A1E3A","#C8901E"],["Forest","#0E2E1E","#8A1A1A"],["Sky","#2A5A8A","#E8E0D0"],["Plum","#2A1440","#C8A040"],["Ink","#101014","#8A0E14"],["Teal","#0E3A40","#E07A2A"]], motion: "Tilt the phone to aim the gun, tap anywhere to shoot.", swing: s => swing(s), name: 'Tin ducks', cpu: 'Against the computer at the next booth:', solo: 'By yourself, for your best score', two: 'Two players, taking turns here', colors: { pt1: '#FFF3E4', pt2: '#D9BFA6', pbg: '26,10,12', pac: '#E8B04A', pon: '#22100A' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score, sh = S.shots[0], ac = sh ? Math.round(S.hits[0] / sh * 100) : 0; return U.who.length < 2 ? `<p>${t[0]} points, ${S.hits[0]} of ${sh} corks on target (${ac}%)${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.gallery .pl small{font-variant-numeric:tabular-nums}.gallery.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'gallery-base.jpg'), glow = G.texture(B + 'gallery-glow.jpg'), mask = G.texture(B + 'gallery-mask.jpg');
  // ---- the targets, cut from painted tin on a little iron foot
  const FOOT = [.10, .10, .11, .35], foot = () => crate(.012, .006, .025, FOOT, [0, .004, .022]);
  const duck = (c, b) => { const C = [...c, .3], K = [...b, .3], E = [.02, .02, .02, .3], W = [.95, .93, .88, .35]; return G.mesh(join(foot(), slab(ell(0, .075, .085, .048), .006, C), slab([[-.085, .085], [-.12, .13], [-.10, .075]], .006, C), slab(ell(.052, .145, .036, .034), .006, C), slab([[.082, .158], [.126, .142], [.084, .128]], .008, K, -.001), slab(ell(.020, .080, .045, .022, 16, -.3, 2.6), .008, W, -.001), slab(ell(.062, .152, .008, .008, 10), .009, E, -.0015))); };
  const DUCKS = [duck([.86, .68, .10], [.90, .40, .06]), duck([.85, .84, .80], [.90, .45, .08]), duck([.20, .42, .52], [.92, .55, .12])];
  const bullM = G.mesh(join(foot(), crate(.006, .004, .03, FOOT, [0, .002, .06]), ...[[.065, [.90, .88, .82]], [.050, [.72, .07, .05]], [.035, [.90, .88, .82]], [.020, [.72, .07, .05]]].map(([r, c], i) => slab(ell(0, .12, r, r, 28), .006 + i * .0012, [...c, .35], -i * .0006))));
  const starP = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, r = i % 2 ? .024 : .058; starP.push([Math.sin(a) * r, .11 + Math.cos(a) * r]); }
  const starM = G.mesh(join(foot(), crate(.005, .004, .03, FOOT, [0, .002, .05]), ...[0, 2, 4, 6, 8].map(i => slab([[0, .11], starP[i], starP[(i + 1) % 10], starP[(i + 9) % 10]].map(p => p), .008, [.95, .72, .16, .18]))));
  // ---- the cork gun: a steel barrel on a wooden stock, held at the counter
  const ST = [.16, .16, .17, .3], WD = [.38, .19, .08, .45], BR2 = [.78, .56, .22, .25];
  const gunM = G.mesh(join(turnX(lathe([[0, -.02, ST], [.012, -.02, ST], [.012, .36, ST], [.015, .37, BR2], [.015, .39, BR2], [.0105, .395, ST], [0, .395]], 18), -Math.PI / 2), crate(.016, .11, .022, WD, [0, -.02, -.012]), move(turnX(crate(.016, .07, .03, WD), .32), [0, -.17, -.05]), crate(.004, .012, .018, ST, [0, -.03, -.04]), crate(.012, .06, .006, BR2, [0, .12, -.032])));
  const CK = [.70, .52, .32, .8], corkM = G.mesh(turnX(lathe([[0, 0, CK], [.0075, 0, CK], [.009, .018, CK], [0, .018]], 12), -Math.PI / 2));
  let time = 0, flash = 0, fx = [], hop = [0, 0, 0], aim = [0, 1.9, 1.5], aimTo = aim.slice(), kick = 0, cool = 0, quiet = 0, I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  const row = r => { const n = ROWS[r][3], L = []; for (let i = 0; i < n; i++) L.push({ u: i / n * LOOP, kind: r === 1 && i % 3 === 1 ? 'bull' : 'duck', c: (i + r) % 3, down: 0, hit: false, t: 0 }); return { t: L, off: 0 }; };
  const fresh = () => ({ turn: 0, score: [0, 0], hits: [0, 0], shots: [0, 0], streak: [0, 0], phase: 'free', t: 0, left: ROUND, load: LOAD, reload: 0, rows: [0, 1, 2].map(row), best: best(on() ? U.challenge : 'normal'), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', cpuT: 1 }), on = () => U && U.on();
  const best = k => +keep.get('gallery-best-' + k) || (k === 'normal' ? +keep.get('gallery-best') || 0 : 0); S = fresh();
  const wind = () => S.phase === 'play' && S.cl.wind ? S.cl.wind * (Math.sin(S.t * .31 + 1) * .7 + Math.sin(S.t * .83) * .3) : 0, gust = () => { const w = wind(); return Math.abs(w) < .025 ? '' : '  ·  wind ' + (w < 0 ? '←' : '→').repeat(Math.abs(w) > .09 ? 2 : 1); };   /* the wind drifts slowly, and the bar shows which way */
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'play' && !me().cpu && !U.open(), along = () => U.mode === 'cpu', times = i => 1 + Math.min(2, Math.floor(S.streak[i] / 5));
  const clock = () => '0:' + String(Math.ceil(S.left)).padStart(2, '0'), pace = () => S.phase === 'play' ? mix(1, 1.85, clamp(1 - S.left / ROUND, 0, 1)) * S.cl.sp : .8;
  /** where a target is: its x on the rail, and how far it is folded down at the ends of the rail (0 up, 1 flat) */
  const place = (r, g) => { const u = ((g.u + S.rows[r].off) % LOOP + LOOP) % LOOP, x = u - LOOP / 2, e = clamp((Math.abs(x) - END) / .07, 0, 1); return { x, fold: Math.max(e, g.down) }; };
  function bar() {
    if (!U.on()) return; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.hits[i]} of ${S.shots[i]} corks` : along() || i === S.turn ? `${clock()}${U.who.length < 2 && S.ck !== 'normal' ? '  ·  ' + CHN[CHL.indexOf(S.cl)] : ''}  ·  ${i === S.turn && !me().cpu ? (S.reload > 0 ? 'reloading' : '●'.repeat(S.load) + '○'.repeat(LOAD - S.load)) : ''}${times(i) > 1 ? `  ·  ${times(i)}×` : ''}${i === S.turn ? gust() : ''}` : i < S.turn ? 'Done' : 'Next', on: U.who.length > 1 && !along() && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'play' || S.shots[S.turn] > 2 ? '' : U.touch ? 'Tap where a target will be: the cork takes a moment to get there. Six corks, then a reload.' : 'Click where a target will be: the cork takes a moment to get there. Six corks, then a reload.');
  }
  function start() { S = fresh(); S.phase = 'ready'; fx = []; bar(); U.say(U.mode === 'two' ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); }
  /** what a ray from the eye through the screen point meets first: a standing target, or the back wall */
  function seek(dir) { const E = CAM.eye; for (let r = 2; r >= 0; r--) { const ry = ROWS[r][0] - .03, t = (ry - E[1]) / dir[1]; if (t <= 0) continue; const px = E[0] + dir[0] * t, pz = E[2] + dir[2] * t, k = U.touch ? 1.0 : .92;
      for (const g of S.rows[r].t) { const p = place(r, g); if (p.fold > .3 || g.hit) continue; const H = HB[g.kind], z = S.cl.sz, lx = px - p.x - H[0], lz = pz - (ROWS[r][1] - TOP + hop[r] * .02) - H[1] * z; if ((lx / (H[2] * k * z)) ** 2 + (lz / (H[3] * k * z)) ** 2 < 1) return { r, g, p: [px, ry, pz] }; } }
    const t = (YW - .01 - E[1]) / dir[1]; return { p: [E[0] + dir[0] * t, YW - .01, E[2] + dir[2] * t] }; }
  const dirTo = p => V.norm(V.sub(p, CAM.eye)), muzzle = () => { const d = V.norm(V.sub(aim, PIV)); return [PIV[0] + d[0] * .32, PIV[1] + d[1] * .32, PIV[2] + d[2] * .32]; };
  function shoot(dir, from) {   // pop: the cork flies along the line of sight, from the muzzle
    if (cool > 0 && !from || !from && U.on() && S.load <= 0) return; cool = COOL; const h = seek(dir); aimTo = h.p.slice(); aim = h.p.slice(); kick = 1; const m = muzzle(); snd.wake(); snd.noise(.32, 2200, .05, { type: 'highpass' }); snd.tone(.14, 420, .05, { to: 160, type: 'triangle' });
    const w = wind() * .38 / 2.4, wd = w ? V.norm([dir[0] + w, dir[1], dir[2]]) : dir, hb = w ? seek(wd).p : h.p; fx.push({ cork: true, a: m, b: hb, t: 0, life: V.len(V.sub(hb, m)) / CORK, dir: wd, from }); for (let k = 0; k < 4; k++) fx.push({ puff: true, p: m.slice(), v: [(R() - .5) * .12, .15 + R() * .1, (R() - .5) * .1 + .05], t: 0, life: .3 + R() * .2 });
    const play = U.on() && S.phase === 'play' && !from; if (play) { S.shots[S.turn]++; if (--S.load <= 0) { S.reload = 1.3; U.say('Reloading', 900); } bar(); }
  }
  function land(f) {   // the cork arrives
    const h = seek(f.dir), play = U.on() && S.phase === 'play' && !f.from; f.b = h.p;   // where it is now: the targets moved while the cork flew fx.push({ fall: true, p: f.b.slice(), v: [(R() - .5) * .3, -.4 - R() * .3, .25 + R() * .3], t: 0, life: 1.4, q: R() * 6, w: (R() - .5) * 30 });
    if (!h.g) { if (play) { S.streak[S.turn] = 0; bar(); } snd.noise(.12, 500, .05, { type: 'lowpass', to: 200 }); fx.push({ mark: true, p: [f.b[0], YW - .012, f.b[2]], t: 0, life: 2.2 }); return; }
    const g = h.g; g.t = 0; g.fell = true; g.hit = true; flash = g.kind === 'star' ? 1 : .45; snd.tone(.20, g.kind === 'bull' ? 2350 : 1780 + R() * 200, .35, { type: 'triangle', to: 1650 }); snd.tone(.09, 3150, .22); snd.noise(.10, 4200, .03); if (g.kind === 'star') [0, 4, 7, 12, 16].forEach((q, k) => snd.tone(.08, 784 * Math.pow(2, q / 12), .22, { at: .05 + k * .05, type: 'triangle' }));
    for (let k = 0; k < 5; k++) fx.push({ chip: true, p: f.b.slice(), v: [(R() - .5) * .6, -.2 - R() * .3, .2 + R() * .5], t: 0, life: .45 + R() * .2, c: g.kind === 'star' ? [1, .8, .25] : g.kind === 'bull' ? [.8, .1, .06] : [.9, .7, .15] });
    if (play) { S.streak[S.turn]++; const pts = PTS[g.kind] * times(S.turn); S.score[S.turn] += pts; S.hits[S.turn]++; if (S.streak[S.turn] === 5 || S.streak[S.turn] === 10) U.say(`${times(S.turn)}× streak`, 900); else if (g.kind === 'star') U.say(`Gold star, ${pts}`, 900, true); if (U.touch && navigator.vibrate) navigator.vibrate(g.kind === 'star' ? [20, 30, 20] : 14); bar(); }
    else if (!U.on()) S.score[0] = (S.score[0] + PTS[g.kind]) % 10000;
  }
  function cpu(dt) {   // the computer at the next booth, or the one showing how it is done
    S.cpuT -= dt; if (S.cpuT > 0) return; const auto = !U.on(), lv = auto ? .6 : LV[U.level] || .58; S.cpuT = (auto ? 1.1 + R() * 1.1 : .55 + R() * .5) / (auto ? 1 : .7 + lv * .5);
    if (U.on() && along() && S.phase === 'play') { const r = R(); if (r < lv * S.cl.cpu) { S.streak[1]++; S.score[1] += (R() < .2 ? 20 : 10) * times(1); S.hits[1]++; } else S.streak[1] = 0; S.shots[1]++; return; }
    const pick = []; S.rows.forEach((w, r) => w.t.forEach(g => { const p = place(r, g); if (!g.hit && p.fold === 0 && Math.abs(p.x) < .7) pick.push([r, g, p]); })); if (!pick.length) return; const [r, g, p] = pick[R() * pick.length | 0], H = HB[g.kind], miss = R() > lv ? .12 : 0;
    const v = ROWS[r][2] * pace(), lead = v * (2.4 / CORK + .28), T = [p.x + lead + (R() - .5) * miss * 2, ROWS[r][0] - .03, ROWS[r][1] - TOP + H[1] * S.cl.sz + (R() - .5) * miss]; aimTo = T; S.pend = { d: dirTo(T), t: .28 };
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 2.2); kick = Math.max(0, kick - dt * 6); cool -= dt; if (S.reload > 0 && (S.reload -= dt) <= 0) { S.load = LOAD; snd.tone(.10, 1900, .04, { type: 'square' }); snd.noise(.12, 1500, .05); bar(); } for (let r = 0; r < 3; r++) hop[r] *= Math.exp(-dt * 9);
    for (const f of fx) { f.t += dt; if (f.puff || f.chip) { f.v[2] -= (f.chip ? 3 : -.2) * dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; } if (f.fall) { f.v[2] -= 9.8 * dt; for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt; f.q += f.w * dt; const fl = f.p[1] > 1.6 ? .88 : f.p[1] > .2 ? .30 : 1.0; if (f.p[2] < fl) { f.p[2] = fl; f.v[2] *= -.35; f.v[0] *= .6; f.v[1] *= .6; f.w *= .5; } } }
    for (const f of fx) if (f.cork && f.t >= f.life && !f.done) { f.done = true; land(f); } fx = fx.filter(f => f.t < f.life || f.cork && !f.done);
    if (U.open() && U.on()) return; S.t += dt; quiet += dt; const P = pace();
    if (m.onKick && quiet > .2) { quiet = 0; const r = R() * 3 | 0; hop[r] = 1; if (R() < .4) hop[(r + 1) % 3] = .7; }
    S.rows.forEach((w, r) => { w.off += ROWS[r][2] * P * dt; for (const g of w.t) { const p = place(r, g); if (g.fell) { g.t += dt; g.down = Math.min(1, g.down + dt * 7); }
      if (Math.abs(p.x) > END + .07 && g.hit) { g.hit = false; g.fell = false; g.down = 0; if (r === 0) g.kind = R() < .22 ? 'star' : 'duck'; } else if (Math.abs(p.x) > END + .07 && r === 0 && g.kind === 'star' && R() < dt * .5) g.kind = 'duck'; } });
    if (S.phase === 'ready' && S.t > 1.1) { S.phase = 'play'; S.t = 0; S.left = ROUND; U.say('Go!', 700, true); bar(); }
    else if (S.phase === 'play') { const was = S.left; S.left = Math.max(0, S.left - dt); if (Math.ceil(was) !== Math.ceil(S.left)) bar(); if (S.left <= 0) { S.phase = 'done'; S.t = 0; snd.tone(.18, 175, .8, { type: 'sawtooth' }); snd.tone(.12, 233, .8, { type: 'sawtooth' }); U.say('Time!', 1100, true); } }
    else if (S.phase === 'done' && S.t > 1.8) after();
    if (!U.on() || S.phase === 'play' && (me().cpu || along())) cpu(dt); if (S.pend) { S.pend.t -= dt; if (S.pend.t <= 0) { const d = S.pend.d; S.pend = null; shoot(d, true); } }
    const f = 1 - Math.exp(-dt * 14); for (let k = 0; k < 3; k++) aim[k] = mix(aim[k], aimTo[k], f);
  }
  function after() {
    const two = U.who.length > 1 && !along(); S.rows = [0, 1, 2].map(row);
    if (two && S.turn === 0) { S.turn = 1; S.phase = 'ready'; S.t = 0; S.left = ROUND; bar(); U.say(me().name, 1100); return; }
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('gallery-best-' + S.ck, S.best); } bar(); if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, U.who.length > 1 ? 1600 : 400);
  }
  // ---- the picture
  const pA = RM.pic(0, .45, 1.04), pB = RM.pic(0, 2.05, 2.47), pC = RM.pic(0, 1.9, 1.45);
  function look(m) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (on) { s = Math.max(Math.min(h / (pB[1] - pA[1]), w / .56) * .97, W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * (pB[1] - pA[1]) - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 + over * .38; }
    else { s = Math.min(w / .62, h / .78); cy = t + h * (h > w ? .36 : .44) + s * pC[1]; }
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0)); RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  const SEG = [[0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 1, 0], [0, 0, 1, 0], [0, .5, 0, 0], [0, 1, 0, .5], [0, .5, 1, .5]], DIG = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011'];
  function digits(s, x0, gap, on) { const z0 = 2.137, hgt = .076, wd = .034; [...s].forEach((c, k) => { const lit = DIG[c] || '0000000', x = x0 + k * gap; SEG.forEach((g, i) => { const a = G.at(x + g[0] * wd, 2.045, z0 + g[1] * hgt), e = G.at(x + g[2] * wd, 2.045, z0 + g[3] * hgt), wp = Math.max(1, RM.s * .0052 / a[3]), lt = lit[i] === '1'; G.line(a[0], a[1], e[0], e[1], wp, wp, lt ? [1, .20, .07] : [.20, .03, .015], lt ? on : .5, 'line', lt ? 1 : 0); }); }); }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, gl = .25 + .40 * k + .25 * (m.bass || 0) + .8 * flash;
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), teamGain: 2.4, glowTex: glow, glow: gl, lamp: .04 * k });
    G.lights = [[-.7, .9, 2.62, .6, [1.9, 1.6, 1.25]], [0, .9, 2.62, .6, [2.1, 1.8, 1.4]], [.7, .9, 2.62, .6, [1.9, 1.6, 1.25]], [0, -2.0, 2.2, 2.5, [4.2, 3.4, 2.6]], [0, 1.6, 2.24, .5, [.9 * (1 + k), .5 * (1 + k), .2]]]; G.sky = [.20, .17, .22]; G.gnd = [.16, .08, .05];
    for (const f of fx) if (f.mark) { const q = G.at(...f.p), u = f.t / f.life, r = Math.max(1, RM.s * .007 / q[3]); G.spot(q[0], q[1], r, r, [.02, .015, .01], .6 * (1 - u * u), 'disc', 0); }
    S.rows.forEach((w, r) => w.t.forEach(g => { const p = place(r, g); if (p.fold >= 1) return; const q = G.at(p.x, ROWS[r][0] - .02, ROWS[r][1] - TOP + .001); G.spot(q[0], q[1] - 2, RM.s * .05 / q[3], RM.s * .008 / q[3], [0, 0, 0], .35 * (1 - p.fold), 'disc', 0); })); G.flush(); G.solid();
    S.rows.forEach((w, r) => w.t.forEach(g => { const p = place(r, g); if (p.fold >= 1) return; const z = ROWS[r][1] - TOP + hop[r] * .022 * (1 - p.fold), a = -ease(p.fold) * 1.5, wob = g.fell ? Math.sin(g.t * 40) * Math.exp(-g.t * 9) * .25 : 0;
      const M = pose([p.x, ROWS[r][0] - .03, z], qMul(qAxis(1, 0, 0, a + wob), qAxis(0, 0, 1, ROWS[r][2] < 0 && g.kind === 'duck' ? Math.PI : 0)), S.cl.sz); G.draw(g.kind === 'duck' ? DUCKS[g.c] : g.kind === 'bull' ? bullM : starM, M, { shine: g.kind === 'star' ? 1.6 : .8, emis: g.kind === 'star' ? [.25 + .2 * k, .17, .02] : null }); }));
    for (const f of fx) if (f.cork && f.t < f.life) { const u = clamp(f.t / f.life, 0, 1), d = V.norm(V.sub(f.b, f.a)); G.draw(corkM, pose([0, 1, 2].map(i => mix(f.a[i], f.b[i], u)), qMul(qAxis(0, 0, 1, -Math.atan2(d[0], d[1])), qAxis(1, 0, 0, Math.asin(d[2]))), 1.4), { shine: .2 }); }
    for (const f of fx) if (f.fall) G.draw(corkM, pose(f.p, qAxis(.3, .5, .8, f.q), 1.4), { shine: .2 });
    const d = V.norm(V.sub(aim, PIV)), yaw = -Math.atan2(d[0], d[1]), pit = Math.asin(clamp(d[2], -1, 1)) + kick * .06, back = kick * .025, at = [PIV[0] - d[0] * back, PIV[1] - d[1] * back, PIV[2] - d[2] * back];
    G.draw(gunM, pose(at, qMul(qAxis(0, 0, 1, yaw), qAxis(1, 0, 0, pit)), .8), { shine: .9 });
    for (const f of fx) if (f.puff || f.chip) { const q = G.at(...f.p), u = f.t / f.life, r = Math.max(1.2, RM.s * (f.chip ? .005 : .014 * (1 + u)) / q[3]); G.spot(q[0], q[1], r, r, f.chip ? f.c : [.75, .70, .62], (f.chip ? .9 : .35) * (1 - u), 'disc', 0); }
    if (mine() && (!U.touch || U.motion.on)) { const q = G.at(...aimTo), r = Math.max(6, RM.s * .02 / q[3]); G.spot(q[0], q[1], r, r, [1, .9, .7], .45, 'ring'); }
    const lit = .85 + .15 * k; digits(clock().slice(-2), -.205, .068, U.on() && S.phase !== 'free' ? lit : 0); digits(String(Math.min(9999, S.score[U.on() ? S.turn : 0])).padStart(4, ' '), .030, .054, lit); G.flush();
  }
  // ---- your hand: a tap is a shot; with a mouse, the gun follows the pointer
  const cv = U.cv;
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); const [x, y] = U.spot(e); shoot(U.motion.on ? dirTo(aimTo) : RM.ray(x, y)); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; cv.style.cursor = mine() ? 'crosshair' : ''; if (!mine()) return; const [x, y] = U.spot(e); aimTo = seek(RM.ray(x, y)).p; });
  function key(e) { if (!mine()) return false; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { aimTo = [clamp(aimTo[0] + d[0] * .05, -.9, .9), aimTo[1], clamp(aimTo[2] + d[1] * .05, .95, 2.0)]; return true; } if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) shoot(dirTo(aimTo)); return true; } return false; }
  // ---- motion: the gun goes where the phone points; a tap anywhere shoots
  function mo() { const M = U.motion; if (!M.on || !mine()) return; aimTo = [clamp(M.tilt[0] / 20 * .85, -.9, .9), 1.9, clamp(1.47 - M.tilt[1] / 16 * .5, .95, 2.05)]; }
  function swing() {}
  return U.api({ T: { get S() { return S; }, shoot, seek, place, dirTo, aim: () => aim }, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Gallery;
