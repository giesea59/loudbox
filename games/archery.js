'use strict';
/* Archery on a meadow range at dusk, for the Games tab. games/archery-base.jpg is the rendered range (straw bosses at 20, 30 and 50 m,
   a running-target rail at 40, lantern rows down both sides), -glow.jpg its lanterns alone, -mask.jpg where the colors you pick go, and
   archery-near0..3.jpg sharp crops around each target for the sight's close view (loudbox-2/games3d/archery.py).
   Press and pull down to draw the bow; at full draw the sight is yours to slide, and letting go looses the arrow. The sight sways with
   your breath and settles on every kick of the song; hold too long and your arm starts to shake. Wind shows on the flag over the boss.
   Three ends of three arrows, a different distance each end: alone, against the computer, two people taking turns on this phone, or a
   friend at the party on theirs. Needs games/parlor.js. x right, y down the range, z up; meters. */
const Archery = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, 0, 1.55], at: [0, 30, 1.85], up: [0, 0, 1], tx: .3, ty: .2 };
const AS = 2.4, TILT = 12 * Math.PI / 180,   /* AS: arrows are drawn this much bigger than life, so they read from the line */
  ZC = 1.25, RB = .62, RF = .40, GR = 9.8, VMAX = 58, ENDS = 3, ARR = 3, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the targets: the three bosses on their stands, leaning back, and the board on the rail (it slides HALF either way of x) */
const TG = [{ x: -1.6, y: 20 }, { x: 1.05, y: 30 }, { x: -.5, y: 50 }, { x: 3.45, y: 40, rail: true }], HALF = 1.0, RAILP = 4.6;
const NEARX = [[.2164, .29394, .30028, .45002], [.45831, .37091, .20013, .30002], [.4233, .43252, .12005, .18001], [.53332, .40942, .22097, .22502]];
/* the challenge, for everyone shooting: how much the sight sways (radians), the wind (m/s, from the low to the high end), how much it
   gusts, and which target each end is at */
const CHL = [{ sway: .0007, wind: [0, 0], gust: 0, ends: [0, 0, 1], spread: .7 }, { sway: .0012, wind: [0, 2.2], gust: .15, ends: [0, 1, 2], spread: 1 }, { sway: .0015, wind: [1, 4.2], gust: .6, ends: [1, 2, 2], spread: 1.1 }, { sway: .0019, wind: [2, 5.2], gust: .6, ends: [1, 2, 3], spread: 1.2 }];
const LV = { easy: { e: .5, comp: .45, hold: [1.2, 2.6] }, normal: { e: .24, comp: .8, hold: [1.0, 2.2] }, hard: { e: .12, comp: .95, hold: [.9, 1.8] } };   /* the computer: its aim error (in face radii at 30 m), how well it reads the wind, how long it holds */
const FN = [0, -Math.cos(TILT), Math.sin(TILT)], FU = [0, Math.sin(TILT), Math.cos(TILT)];   /* a boss's face: its normal and its up */
const gauss = () => (R() + R() + R() + R() - 2) * .87, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const turnZ = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i], y = m[k][i + 1]; m[k][i] = x * c - y * s; m[k][i + 1] = x * s + y * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
/** the turn that takes +z to the unit vector d, then spins r about it */
const toward = (d, r = 0) => { const ax = [-d[1], d[0], 0], l = Math.hypot(ax[0], ax[1]), a = Math.acos(clamp(d[2], -1, 1)); const q = l < 1e-6 ? (d[2] > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0]) : [ax[0] / l * Math.sin(a / 2), ax[1] / l * Math.sin(a / 2), 0, Math.cos(a / 2)]; return qMul(q, qAxis(0, 0, 1, r)); };
const ringOf = r => r > RF ? 0 : clamp(10 - Math.floor(r / (RF / 10)), 1, 10);

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? (S.xs[0] === S.xs[1] ? 'A draw' : `${U.who[S.xs[0] > S.xs[1] ? 0 : 1].you ? 'You' : U.who[S.xs[0] > S.xs[1] ? 0 : 1].name} won on Xs`) : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'archery', challenge: 'Easy is calm with a steady sight and close targets; Hard brings gusting wind and the far boss; Pro adds a target running on the rail, and more sway.', onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) S.cl = CHL[U.ch()]; bar(); }, looksTitle: 'Bunting and lanterns', looks: [['Harvest', '#A8402A', '#E0B850', '#FFB060'], ['Meadow', '#2E6B3A', '#E8DCC0', '#FFD890'], ['Midsummer', '#3A5BA8', '#F2E4C8', '#FFE0A0'], ['Rose', '#B04A6A', '#F2D0C0', '#FFB0C8'], ['Lantern red', '#A82820', '#2A2622', '#FF7A40'], ['Moonlit', '#4A5A7A', '#C8CCD8', '#B8D8FF']],
    motion: 'Hold the phone up like a bow: tilt it to aim, keep a finger down to draw, and let go to loose.', name: 'Archery', cpu: 'Against the computer, three ends of three arrows:', solo: 'By yourself, nine arrows for your best', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#F6F0E4', pt2: '#CFC4AC', pbg: '14,16,24', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} of 90, ${S.xs[0] === 1 ? 'one X' : S.xs[0] ? S.xs[0] + ' Xs' : 'no Xs'}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.archery .pl small{font-variant-numeric:tabular-nums}.archery.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'archery-base.jpg'), glow = G.texture(B + 'archery-glow.jpg'), mask = G.texture(B + 'archery-mask.jpg'), nears = [0, 1, 2, 3].map(i => G.texture(B + 'archery-near' + i + '.jpg'));
  // ---- the live things: arrows (whole, and the part that sticks out of a boss), straw, the flags, the board on the rail
  const CARB = [.05, .05, .058, .32], STEEL = [.62, .62, .64, .25], NOCK = [.9, .86, .78, .4];
  const VANE = [[.95, .42, .06, .55], [.12, .55, .98, .55], [.25, .78, .30, .55]], COCK = [.95, .92, .85, .55];
  const vanes = (c, z0) => join(...[0, 1, 2].map(k => turnZ(crate(.0007, .0105, .034, k ? c : COCK, [0, .0045 + .0105, z0 + .034]), k * 2.0944)));
  const arrowM = c => G.mesh(join(lathe([[0, 0, NOCK], [.0042, .002, NOCK], [.0042, .016, CARB], [.0040, .70, STEEL], [.0036, .705, STEEL], [0, .725]], 14), lathe([[.0047, .14, c], [.0047, .175]], 14), vanes(c, .025)));
  const stubM = c => G.mesh(join(lathe([[0, 0, NOCK], [.0042, .002, NOCK], [.0042, .016, CARB], [.0040, .50, CARB], [0, .501]], 14), lathe([[.0047, .14, c], [.0047, .175]], 14), vanes(c, .025)));
  const AM = VANE.map(arrowM), SM = VANE.map(stubM), strawM = G.mesh(crate(.0012, .0012, .018, [.62, .48, .2, .8])), flagM = G.mesh(crate(1, 1, 1, [.95, .72, .12, .7]));
  const RING = [[.95, .70, .06], [.95, .70, .06], [.80, .07, .05], [.80, .07, .05], [.03, .38, .78], [.03, .38, .78], [.03, .03, .035], [.03, .03, .035], [.86, .84, .78], [.86, .84, .78]];
  const faceP = []; for (let i = 0; i < 10; i++) { const r0 = RF * i / 10, r1 = RF * (i + 1) / 10, c = [...RING[i], .7], ln = i >= 6 && i < 8 ? [.75, .74, .7, .7] : [.03, .03, .03, .7]; faceP.push([r0 + (i ? .0015 : 0), 0, c], [r1 - .0015, 0, ln]); } faceP.push([RF + .012, 0]);
  const WD = [.30, .18, .08, .6], WD2 = [.22, .13, .06, .6], IR = [.08, .08, .09, .4];
  const boardM = G.mesh(join(turnX(lathe([[0, 0, RING[0].concat(.7)], ...faceP.slice(1)], 72), Math.PI / 2), move(turnX(lathe([[0, 0, [.82, .8, .74, .7]], [RF + .03, 0]], 72), Math.PI / 2), [0, .003, 0]),
    crate(.52, .025, .52, WD, [0, .03, 0]), crate(.54, .03, .02, WD2, [0, .03, .53]), crate(.54, .03, .02, WD2, [0, .03, -.53]), crate(.02, .02, .36, WD2, [-.3, .05, -.89]), crate(.02, .02, .36, WD2, [.3, .05, -.89]),
    crate(.36, .2, .05, WD, [0, .05, -1.13]), ...[-1, 1].flatMap(s => [-1, 1].map(t => move(turnZ(turnX(lathe([[0, -.02, IR], [.045, -.02, IR], [.045, .02, IR], [0, .02]], 16), Math.PI / 2), Math.PI / 2), [s * .26, t * .22 + .05, -1.2])))));
  let time = 0, flash = 0, lastK = -9, T = .6, cf = 0, drag = null, bits = [], kd = null;
  const view = { s: 0, a: 0, b: 0, ok: false };
  const on = () => U && U.on(), best = k => +keep.get('archery-best-' + k) || 0;
  const fresh = () => ({ turn: 0, end: 0, n: [0, 0], score: [0, 0], xs: [0, 0], endPts: [0, 0], phase: 'free', t: 0, aim: [0, 0], aim0: [0, 0], draw: 0, full: false, held: 0, anch: null, stuck: [], fly: null, w0: 0, wph: R() * 6, auto: 2, rt: 0, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), cpu: null, demo: 0 });
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const tgi = () => S.phase === 'free' ? S.demo : S.cl.ends[Math.min(S.end, ENDS - 1)], tg = () => TG[tgi()];
  const railX = t => TG[3].x + HALF * Math.sin(t / RAILP * 6.2832);
  /** a target's face: its middle, its right and its up, now */
  const frame = i => { const g = TG[i]; return g.rail ? { c: [railX(S.rt), g.y - .006, ZC], r: [1, 0, 0], u: [0, 0, 1], n: [0, -1, 0] } : { c: [g.x, g.y, ZC], r: [1, 0, 0], u: FU, n: FN }; };
  const at = (i, u, v) => { const f = frame(i); return add(add(f.c, f.r, u), f.u, v); };
  const wind = () => S.w0 * (1 + S.cl.gust * (Math.sin(time * .7 + S.wph) * .6 + Math.sin(time * 1.9 + S.wph * 2) * .4));
  const windTxt = () => { const w = wind(); return Math.abs(w) < .3 ? 'calm' : `wind ${w > 0 ? '→' : '←'} ${Math.abs(w).toFixed(1)}`; };
  function bar() {
    if (!U.on()) return; const D = tg().y;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.xs[i]} X` : i === S.turn || U.who.length < 2 ? `End ${S.end + 1}/${ENDS} · ${D} m · ${windTxt()}` + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '') : S.n[i] >= ENDS * ARR ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase !== 'aim' || S.n[S.turn] > 1 || S.draw > .05 ? '' : me().far ? `${me().name} is shooting.` : me().cpu ? '' : U.motion.on && U.motion.can ? 'Tilt the phone to aim, keep a finger down to draw, and let go to loose.' : U.touch ? 'Press and pull down to draw. At full draw, slide to aim, and let go to loose. The sight settles on every beat.' : 'Hold the mouse button and pull down to draw, move to aim, and let go to loose. Space draws and the arrow keys aim, too.');
  }
  let barT = 0;
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, end: S.end, n: S.n.slice(), score: S.score.slice(), xs: S.xs.slice(), w0: S.w0, wph: S.wph, stuck: S.stuck.map(a => [a.i, +a.u.toFixed(4), +a.v.toFixed(4), a.k, a.who, a.off ? 1 : 0, +a.x.toFixed(3), +a.y.toFixed(3)]), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.end = clamp(m.end | 0, 0, ENDS - 1); S.n = (m.n || [0, 0]).map(v => clamp(v | 0, 0, ENDS * ARR)); S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 90)); S.xs = (m.xs || [0, 0]).map(v => clamp(v | 0, 0, 9)); S.w0 = clamp(+m.w0 || 0, -8, 8); S.wph = +m.wph || 0;
    S.stuck = (m.stuck || []).slice(0, 12).map(a => ({ i: clamp(a[0] | 0, 0, 3), u: clamp(+a[1] || 0, -3, 3), v: clamp(+a[2] || 0, -3, 3), k: clamp(a[3] | 0, 0, 2), who: a[4] ? 1 : 0, off: !!a[5], x: +a[6] || 0, y: +a[7] || 0, t: 9, d: [0, 1, 0] }));
    S.cl = CHL[U.ch()]; S.ck = U.challenge; S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; S.fly = null; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your arrow' : me().name, 900);
  }
  const newWind = () => { const w = S.cl.wind; S.w0 = (R() < .5 ? -1 : 1) * mix(w[0], w[1], R()); S.wph = R() * 6.2832; };
  function start() { S = fresh(); S.phase = 'ready'; newWind(); bits = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? U.who[0].name : `${tg().y} meters`, 1000); }
  function stop() { S = fresh(); drag = null; }
  // ---- the sight: where you aim, plus your sway; it settles on the kick and shakes when you hold too long
  const swayK = () => { const since = clamp((time - lastK) / Math.max(.3, T), 0, 1), hold = S.full && S.held > 4 ? 1 + Math.min(2.2, (S.held - 4) * .7) : 1; return S.cl.sway * (.55 + .45 * since) * (S.full ? 1 : 1.5) * hold * (U.motion.on && mine() ? 1.15 : 1); };
  const sway = () => { const t = time, k = swayK(), D = tg().y; let x = Math.sin(t * .83) + .6 * Math.sin(t * 2.1 + 1) + .3 * Math.sin(t * 4.7 + 2), y = Math.sin(t * .67 + 2) + .6 * Math.sin(t * 1.8) + .3 * Math.sin(t * 5.3 + 1); if (S.full && S.held > 4) { x += .5 * Math.sin(t * 23); y += .5 * Math.sin(t * 19 + 1); } return [x * k * D, y * k * D * .8]; };
  const sight = () => { const s = sway(); return [S.aim[0] + s[0], S.aim[1] + s[1]]; };
  /** a shot: from the sight where it was as you let go, the draw, the wind; where it lands on the face (u, v), or off it */
  function shoot(sg, draw, beat, err) {
    const i = tgi(), g = TG[i], D = g.y, v = VMAX * Math.sqrt(clamp(draw, .3, 1)), t = D / v, tf = D / VMAX, w = wind(), sp = D * .0005 * S.cl.spread * (beat ? .5 : 1) * (err || 1);
    let u = sg[0] + w * .085 * t + gauss() * sp, vv = sg[1] - 4.9 * (t * t - tf * tf) + gauss() * sp;
    if (g.rail) { const now = S.rt; u += railX(now) - railX(now + t * 1.2); }   /* the board moved on while the arrow flew */
    const r = Math.hypot(u, vv), off = g.rail ? Math.abs(u) > .52 || Math.abs(vv) > .52 : r > RB, k = off ? 0 : ringOf(r), x = !off && r < RF / 20;
    return { i, u, v: vv, t, pts: k, x, off, beat: !!beat };
  }
  function loose(beatOk = true) {
    if (S.phase !== 'aim' || S.draw < .3) { S.draw = 0; S.full = false; return false; }
    const beat = beatOk && time - lastK < .1, r = shoot(sight(), S.draw, beat); r.who = S.turn; if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); return true;
  }
  function fire(r, far) {
    const L = [.04, .9, 1.42]; S.phase = 'fly'; S.t = 0; S.draw = 0; S.full = false; S.held = 0; drag = null; S.cpu = null; U.hint('');
    S.fly = { r, L, T: r.t * 1.2, i: r.i, k: Math.min(2, r.who | 0), roll: R() * 6.3, end: null }; if (U.on()) S.n[S.turn]++;
    snd.wake(); snd.tone(.11, 120, .22, { to: 92, type: 'triangle', atk: .003 }); snd.noise(.07, 1400, .3, { to: 300, q: .7, atk: .01 }); snd.noise(.05, 3000, .03, { type: 'highpass' });
    if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(12);
  }
  function landed() {
    const F = S.fly, r = F.r, g = TG[r.i]; let hit;
    if (r.off) { const P = at(r.i, r.u, r.v), d = V.norm(V.sub(P, F.L)); hit = { i: r.i, u: r.u, v: r.v, k: F.k, who: r.who | 0, off: true, x: P[0] + d[0] * 3, y: g.y + 2.5 + R() * 4, t: 0, d }; snd.noise(.05, 600, .12, { type: 'lowpass', to: 200 }); }
    else { const P = at(r.i, r.u, r.v), d = V.norm(add(V.sub(P, F.L), [0, 0, -.03 * g.y])); hit = { i: r.i, u: r.u, v: r.v, k: F.k, who: r.who | 0, off: false, x: 0, y: 0, t: 0, d };
      snd.noise(.32, 240, .14, { type: 'lowpass', to: 70 }); snd.tone(.16, 95, .12, { to: 55 }); snd.noise(.06, 2600, .05, { type: 'highpass' });
      for (let j = 0; j < 9; j++) { const a = R() * 6.2832, s = .4 + R() * 1.2; bits.push({ p: add(P, frame(r.i).n, .01), v: [Math.cos(a) * s, -.4 - R() * .8, Math.sin(a) * s + .6], q: [R() - .5, R() - .5, R() - .5, 1], w: [(R() - .5) * 30, (R() - .5) * 30, (R() - .5) * 30], t: 0, i: r.i, rel: [r.u, r.v] }); }
      if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(r.pts >= 9 ? [18, 30, 18] : 16); }
    S.stuck.push(hit); S.fly = null; S.phase = 'show'; S.t = 0; if (!U.on()) return;
    S.score[S.turn] += r.pts; S.endPts[S.turn] += r.pts; if (r.x) S.xs[S.turn]++; bar();
    U.say(r.off ? 'Miss' : r.pts === 0 ? 'In the straw' : r.x ? 'X!' : String(r.pts), 1100, true); if (r.beat && !r.off) setTimeout(() => { if (U.on()) U.say('Steady on the beat', 900); }, 900);
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length, per = S.n.slice(0, n);
    if (per.every(v => v >= ENDS * ARR)) return over();
    const endDone = per.every(v => v >= (S.end + 1) * ARR);
    if (endDone) { S.phase = 'tally'; S.t = 0; U.say(n > 1 ? `End ${S.end + 1}: ${S.endPts[0]} – ${S.endPts[1]}` : `End ${S.end + 1}: ${S.endPts[0]}`, 1700, true); return; }
    let t = S.turn; if (S.n[t] >= (S.end + 1) * ARR) { do t = (t + 1) % n; while (S.n[t] >= (S.end + 1) * ARR); } S.turn = t; S.phase = 'ready'; S.t = 0; bar(); if (n > 1 && S.n[t] % ARR === 0) U.say(me().you && U.net ? 'Your end' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function nextEnd() { S.end++; S.endPts = [0, 0]; S.stuck = []; bits = []; S.turn = 0; newWind(); S.phase = 'ready'; S.t = 0; bar(); U.say(`${tg().y} meters${tg().rail ? ', moving' : ''}`, 1100); if (U.net && o.send) o.send({ k: 'state', st: state() }); }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('archery-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1700 : 600);
  }
  function aimStart() { S.aim = [(R() - .5) * RF * .5, -RF * (.35 + R() * .3)]; S.aim0 = S.aim.slice(); S.draw = 0; S.full = false; S.held = 0; S.phase = 'aim'; S.t = 0; S.cpu = null; bar(); }
  function cpuTick(dt) {
    const L = LV[U.level] || LV.normal, D = tg().y;
    if (!S.cpu) { const want = [gauss() * L.e * RF * D / 30, gauss() * L.e * RF * D / 30], v = VMAX, t = D / v, w = wind(); want[0] -= w * .085 * t * L.comp; if (tg().rail) want[0] += (railX(S.rt + 1.6 + t * 1.2) - TG[3].x) * L.comp; S.cpu = { t: 0, want, hold: mix(L.hold[0], L.hold[1], R()), tr: tg().rail ? 1.6 : 0 }; }
    const c = S.cpu; c.t += dt; S.draw = Math.min(1, S.draw + dt / .9); if (S.draw >= 1 && !S.full) { S.full = true; snd.noise(.04, 3200, .02, { type: 'highpass' }); }
    S.aim = [mix(S.aim[0], c.want[0], 1 - Math.exp(-dt * 3)), mix(S.aim[1], c.want[1], 1 - Math.exp(-dt * 3))];
    if (S.full && c.t > .9 + c.hold && (!c.tr || c.t > .9 + c.tr)) { const sg = sight(), calm = time - lastK < .12 || R() < dt * 2; if (calm || c.t > 5) { const r = shoot(tg().rail ? [S.aim[0], S.aim[1]] : sg, 1, time - lastK < .1, 1); r.who = S.turn; if (U.net && o.send) o.send({ k: 'hit', r }); fire(r); } }
  }
  function demo(dt) {   /* nobody is playing: an archer now and then, at the bosses */
    S.auto -= dt; if (S.auto > 0 || S.fly) return; S.auto = 2.5 + R() * 2.5; if (S.stuck.length >= 9) { S.stuck = []; bits = []; S.demo = (S.demo + 1) % 3; S.w0 = (R() - .5) * 2; }
    const save = S.aim; S.aim = [gauss() * RF * .3, gauss() * RF * .3]; const r = shoot(S.aim, 1, false, 1); r.who = S.stuck.length % 2 ? 1 : 0; S.aim = save; fire(r);
  }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.5); if (m.onKick) onKick(); S.rt += dt;
    for (const b of bits) { b.t += dt; b.v[2] -= 6 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; const l = Math.hypot(...b.w) * dt; if (l > 0) b.q = qMul(qAxis(b.w[0] / Math.hypot(...b.w), b.w[1] / Math.hypot(...b.w), b.w[2] / Math.hypot(...b.w), l), b.q); }
    bits = bits.filter(b => b.t < .9); for (const a of S.stuck) a.t += dt;
    if ((barT -= dt) <= 0 && U.on() && S.cl.gust) { barT = .5; bar(); }
    if (S.fly) { S.fly.t = (S.fly.t || 0) + dt; if (S.fly.t >= S.fly.T) landed(); }
    if (U.open() && U.on()) return; S.t += dt;
    if (S.phase === 'free') { demo(dt); return; }
    if (S.phase === 'ready' && S.t > (S.n[S.turn] % ARR === 0 ? 1.3 : .5)) aimStart();
    else if (S.phase === 'aim') {
      if (me().cpu) cpuTick(dt);
      else if (mine()) {
        if (kd && !drag) { if (kd.sp) S.draw = Math.min(1, S.draw + dt / .8); if (kd.l) S.aim[0] -= dt * .25 * RF * 2; if (kd.r) S.aim[0] += dt * .25 * RF * 2; if (kd.u) S.aim[1] += dt * .25 * RF * 2; if (kd.d) S.aim[1] -= dt * .25 * RF * 2; }
        if (drag && U.motion.on && U.motion.can) S.draw = Math.min(1, S.draw + dt / .7);
        if (U.motion.on && U.motion.can && drag) { const tl = U.motion.tilt; S.aim = [mix(S.aim[0], drag.base[0] + tl[0] / 18 * RF * 1.6, 1 - Math.exp(-dt * 8)), mix(S.aim[1], drag.base[1] - tl[1] / 18 * RF * 1.6, 1 - Math.exp(-dt * 8))]; }
        if (S.draw >= 1 && !S.full) { S.full = true; snd.noise(.05, 3400, .02, { type: 'highpass' }); snd.tone(.03, 1800, .03, { type: 'square' }); if (drag) drag.anch = drag.at.slice(); }
        if (S.full) S.held += dt; const lim = tg().rail ? 1.1 : .9; S.aim = [clamp(S.aim[0], -lim * 1.6, lim * 1.6), clamp(S.aim[1], -lim, lim)];
      }
    }
    else if (S.phase === 'show' && S.t > 1.3) { if (U.on()) next(); }
    else if (S.phase === 'tally' && S.t > 2.0) { if (U.net && U.guest) return; nextEnd(); }
  }
  // ---- the picture: the whole range, or the sight's close view of this end's target
  function look(dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 66 : 4), bot = I.b + 6, w = W - I.l - I.r, h = H - top - bot, s0 = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty));
    const close = on && S.phase !== 'over' && (S.phase !== 'tally' || S.t < 1.2), i = tgi(), g = TG[i];
    let p, s; if (close) { p = RM.pic(g.rail ? g.x : g.x, g.y, ZC + (g.rail ? .1 : .3)); s = Math.max(s0, (g.rail ? .12 : .19) * Math.min(w, h) / (RF / g.y)); } else { p = on ? RM.pic(0, 32, 1.4) : RM.pic(0, 30, 1.55 + .2 * Math.sin(time * .1)); s = s0 * (on ? 1 : 1.04); }
    if (!view.ok) { view.s = s; view.a = p[0]; view.b = p[1]; view.ok = true; }
    const k = 1 - Math.exp(-(dt || .016) * (close ? 2.6 : 1.8)); view.s = Math.exp(mix(Math.log(view.s), Math.log(s), k)); view.a = mix(view.a, p[0], k); view.b = mix(view.b, p[1], k);
    const S2 = view.s; let cx = I.l + w / 2 - view.a * S2, cy = top + h / 2 + view.b * S2; cx = clamp(cx, W - S2 * CAM.tx, S2 * CAM.tx); cy = clamp(cy, H - S2 * CAM.ty, S2 * CAM.ty); RM.look(S2, cx, cy, 0); cf = S2 / s0;
  }
  const M4 = (a, b, c, p) => new Float32Array([a[0], a[1], a[2], 0, b[0], b[1], b[2], 0, c[0], c[1], c[2], 0, p[0], p[1], p[2], 1]);
  function flag(i) {   /* the flag over a boss: a cloth that hangs by the pole when it is calm and streams out with the wind */
    const g = TG[i]; if (g.rail) return; const top = add(add([g.x, g.y, ZC], FU, RB + .02), [0, .05, .6]), w = wind(), sg = w < 0 ? -1 : 1, str = clamp(Math.abs(w) / 4, 0, 1), n = 7, len = .42 / n, ht = .24;
    let p = [top[0] + .012 * sg, top[1], top[2] - ht / 2], yaw = (1 - str) * 1.15, dz = 0;
    for (let k = 0; k < n; k++) {
      const f = (k + .5) / n; yaw += Math.sin(time * (4 + 3 * str) - k * .9) * (.10 + .22 * str) * f; dz = (1 - str) * .75 * f + .04;
      const a = V.norm([sg * Math.cos(yaw), Math.sin(yaw), -dz]), b = [0, 0, 1], c = V.norm(V.cross(a, b)), mid = add(p, a, len / 2), sh = .82 + .18 * Math.cos(yaw * 2.2 + k);
      G.draw(flagM, M4(a.map(x => x * len / 2 * 1.06), b.map(x => x * ht / 2 * (1 - f * .12 * (1 - str))), c.map(x => x * .002), mid), { shine: .25, tint: [sh, sh * .97, sh * .9] }); p = add(p, a, len);
    }
  }
  function arrow(a) {   /* an arrow in a target (or in the grass behind it), quivering for a moment after it lands */
    const q0 = toward(a.d, a.k * 2.1), wob = .05 * Math.sin(a.t * 46) * Math.exp(-a.t * 7), q = qMul(qAxis(1, 0, 0, wob), q0);
    if (a.off) { const d2 = V.norm(add(a.d, [0, 0, -.5])); G.draw(SM[a.k], pose(add([a.x, a.y, 0], d2, -.22 * AS), toward(d2, a.k), AS), { shine: .5 }); return; }
    const P = at(a.i, a.u, a.v); G.draw(SM[a.k], pose(add(P, a.d, -.5 * AS), q, AS), { shine: .5 });
  }
  function draw(m, dt) {
    if (!U.layout()) return; look(dt); const k = m.kick || 0, i = tgi(), close = cf > 1.6, g = .35 + .4 * k + .2 * (m.bass || 0) + .6 * flash;
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .02 * k, nearTex: nears[i], near: close && nears[i].ok && NEARX[i][2] < 1 ? 1 : 0, X: NEARX[i] });
    const tgt = TG[i]; G.lights = [[tgt.x - 2, tgt.y - 7, 4.2, 1, [70, 60, 46]], [-.85, -.45, .26, -1, [1.3, .85, .5]], [0, .4, 1, -1, [.26, .29, .40]], [-4, tgt.y - 3, 3.3, 1, [6 + 6 * k, 3.6 + 3.6 * k, 1.6 + 1.6 * k]], [4, tgt.y - 3, 3.3, 1, [6 + 6 * k, 3.6 + 3.6 * k, 1.6 + 1.6 * k]], [0, -.5, 2.6, 1, [1.6, 1.2, .8]]]; G.sky = [.18, .20, .30]; G.gnd = [.05, .08, .03];
    G.solid();
    for (let j = 0; j < 3; j++) flag(j);
    { const bx = railX(S.rt); G.draw(boardM, pose([bx, TG[3].y, ZC], [0, 0, 0, 1]), { shine: .4 }); }
    for (const a of S.stuck) arrow(a);
    for (const b of bits) { const P = b.i === 3 ? b.p : b.p; G.draw(strawM, pose(P, b.q.map(x => x / Math.hypot(...b.q))), { shine: .2, al: clamp((.9 - b.t) * 3, 0, 1) }); }
    if (S.fly) { const F = S.fly, u = clamp(F.t / F.T, 0, 1), r = F.r, E = r.off ? add(at(r.i, r.u, r.v), V.norm(V.sub(at(r.i, r.u, r.v), F.L)), 2) : at(r.i, r.u, r.v), arc = 4.9 * F.T * F.T / 4 / 1.44 * .55;   /* drawn lower than life, so it stays in the close view */
      const pos = t => add(add(F.L, V.sub(E, F.L), t), [0, 0, arc * 4 * t * (1 - t)]), P = pos(u), d = V.norm(V.sub(pos(Math.min(1, u + .01)), pos(Math.max(0, u - .01))));
      if (u > .02) G.draw(AM[F.k], pose(add(P, d, -.72 * AS), toward(d, F.roll + F.t * 9), AS), { shine: .6 }); }
    G.flush();
    if (U.on() && S.phase === 'aim' && !me().far && (mine() || me().cpu)) {   /* the sight: an aperture ring that closes as you draw, and its pin */
      const sg = sight(), P = at(i, sg[0], sg[1]), q = G.at(...P), rr = mix(54, 17, ease(S.draw)), c = S.full ? [1, .78, .32] : [.95, .92, .85], al = me().cpu ? .55 : .95;
      G.spot(q[0], q[1], rr + 2.5, rr + 2.5, [0, 0, 0], .35 * al, 'ring', 0); G.spot(q[0], q[1], rr, rr, c, al, 'ring', 0);
      G.spot(q[0], q[1], 3.4, 3.4, [0, 0, 0], .5 * al, 'disc', 0); G.spot(q[0], q[1], 2.4, 2.4, c, al, 'disc', 0);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) G.line(q[0] + dx * (rr + 5), q[1] + dy * (rr + 5), q[0] + dx * (rr + 13), q[1] + dy * (rr + 13), 1.1, 1.1, c, al * .8, 'line', 0);
      G.flush();
    }
  }
  // ---- your hand: press, pull down to draw, slide to aim, let go
  const cv = U.cv;
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const p = U.spot(e); drag = { id: e.pointerId, y0: p[1], at: p, anch: null, aim: S.aim.slice(), base: S.aim.slice() }; if (U.motion.on && U.motion.can) U.motion.center(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } snd.tone(.025, 70, .3, { to: 110, type: 'triangle' }); U.hint(''); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const p = U.spot(e); drag.at = p; if (U.motion.on && U.motion.can) return;
    if (!S.full) { S.draw = Math.max(S.draw, clamp((p[1] - drag.y0) / Math.max(90, G.H * .17), 0, 1)); if (S.draw >= 1 && !drag.anch) { drag.anch = p.slice(); drag.aim = S.aim.slice(); } return; }
    if (!drag.anch) { drag.anch = p.slice(); drag.aim = S.aim.slice(); } const D = tg().y, gain = D / Math.max(1, view.s) * .55; S.aim = [drag.aim[0] + (p[0] - drag.anch[0]) * gain, drag.aim[1] - (p[1] - drag.anch[1]) * gain]; });
  const let_go = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; if (e.type === 'pointerup' && mine()) { if (!loose()) { S.draw = 0; S.full = false; S.held = 0; U.say('Let down', 700); } } else { S.draw = 0; S.full = false; } };
  cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
  function key(e) {
    if (!mine()) return false; const K = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' }[e.key];
    if (K) { kd = kd || {}; kd[K] = true; const up = () => { if (kd) kd[K] = false; }; addEventListener('keyup', function f(x) { if (x.key === e.key) { up(); removeEventListener('keyup', f, true); } }, true); if (!kd.sp) { S.aim[0] += K === 'l' ? -.01 : K === 'r' ? .01 : 0; S.aim[1] += K === 'u' ? .01 : K === 'd' ? -.01 : 0; } return true; }
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) { kd = kd || {}; kd.sp = true; snd.wake(); U.hint(''); const k0 = e.key; addEventListener('keyup', function f(x) { if (x.key !== k0) return; removeEventListener('keyup', f, true); if (kd) kd.sp = false; if (mine() && !loose()) { S.draw = 0; S.full = false; } kd = null; }, true); } return true; }
    return false;
  }
  return U.api({ T: { get S() { return S; }, shoot, fire, loose, sight, get view() { return view; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'hit' && m.r && me().far && (S.phase === 'aim' || S.phase === 'ready')) { const r = m.r, i = clamp(r.i | 0, 0, 3); fire({ i, u: clamp(+r.u || 0, -4, 4), v: clamp(+r.v || 0, -4, 4), t: clamp(+r.t || .5, .2, 2), pts: clamp(r.pts | 0, 0, 10), x: !!r.x, off: !!r.off, beat: !!r.beat, who: S.turn }, true); } else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Archery;
