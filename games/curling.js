'use strict';
/* Curling at the club rink, for the Games tab. games/curling-base.jpg is the rendered rink seen from high behind the hack, -glow.jpg its
   lamps alone (they breathe with the music), -near.jpg the far house sharper, -mask.jpg where the ring colors you pick go.
   Pull back and let go to throw: how far back is the weight, the way you pull the line, the button at the side the way it curls. Then
   rub the ice ahead of the stone to sweep it: a swept stone runs farther and straighter. Four ends of four stones each: against the
   computer, two people on this phone, a friend at the party on theirs, or alone (land stones in the house for points).
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/curling.py. */
const Curling = (() => {
const { clamp, mix, ease, pose, qAxis, lathe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -10, 24], at: [0, 11, 0], up: [0, 0, 1], tx: .25, ty: .43 }, NEAR = [.37528, .19331, .24943, .10235];
const XS = 2.3, YH1 = 16, YT = 22.4, YB = 24.23, RING = [1.83, 1.22, .61, .15], SR = .145, Y0 = -.6;
const A0 = .55, CK = .2, SWK = .15, E = .88, ENDS = 4, PER = 4, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge, for everyone on the ice: f the ice's drag (lower runs farther), c how much a stone curls, see (Easy shows where it will
   stop), tire (sweeping wears you out), vary (the ice changes from end to end), swp how much sweeping does */
const CHL = [{ f: 1, c: .5, see: 1, tire: 0, vary: 0, swp: 1.25 }, { f: 1, c: 1, see: 0, tire: 0, vary: 0, swp: 1 }, { f: .86, c: 1.35, see: 0, tire: 0, vary: 0, swp: 1 }, { f: .86, c: 1.35, see: 0, tire: 1, vary: 1, swp: 1 }];
const LV = { easy: { v: .045, x: .32, sw: .55, take: .35 }, normal: { v: .022, x: .16, sw: .85, take: .7 }, hard: { v: .011, x: .075, sw: 1, take: .9 } };   /* the computer: weight and line, give or take; how well it sweeps; how often it knocks you out */
const HAND = [[.72, .07, .05, .3], [.92, .68, .08, .3]];   /* the handles: red, yellow */
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
const gauss = () => (R() + R() + R() + R() - 2) * .87;
/** the weight, 0…1 on the pull, to the speed the stone leaves the hand: most of the pull is the soft weights a draw wants */
const speed = w => w <= .75 ? mix(3.6, 5.6, w / .75) : mix(5.6, 7.6, (w - .75) / .25), weightOf = v => v <= 5.6 ? clamp((v - 3.6) / 2 * .75, 0, .75) : clamp(.75 + (v - 5.6) / 2 * .25, .75, 1);
/** one step of the ice for the stones that move: drag, the curl (more as it slows), sweeping, knocks between stones. hit(a, b, v) hears the knocks */
function step(st, dt, ice, hit) {
  for (const s of st) {
    if (!s.mv) continue; const v = Math.hypot(s.vx, s.vy), sw = s.sw || 0; if (v < .003) { s.mv = false; s.vx = s.vy = 0; continue; }
    const ux = s.vx / v, uy = s.vy / v, nv = v - A0 * ice.f * (1 - SWK * sw) * dt; if (nv <= 0) { s.mv = false; s.vx = s.vy = 0; continue; }
    const ac = s.s * CK * ice.c * (1 - .55 * sw) / (v + .3), wx = ux + uy * ac * dt / nv, wy = uy - ux * ac * dt / nv, wl = Math.hypot(wx, wy);
    s.vx = wx / wl * nv; s.vy = wy / wl * nv; s.x += s.vx * dt; s.y += s.vy * dt; s.a += (s.s || .15) * (.8 + .3 * v) * dt;
  }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = st[i], b = st[j]; if (a.out || b.out || !a.mv && !b.mv) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * SR || d < 1e-6) continue;
    const nx = dx / d, ny = dy / d, vr = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, o = (2 * SR - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (vr <= 0) continue;
    const j2 = (1 + E) / 2 * vr; a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny; a.mv = b.mv = true; a.hit = b.hit = true; a.s *= .4; b.s = 0; if (hit) hit(a, b, vr);
  }
  for (const s of st) if (!s.out && (Math.abs(s.x) > XS - SR || s.y > YB + SR)) { s.out = 1; s.mv = Math.abs(s.x) <= XS - SR; if (!s.mv) { s.vx = s.vy = 0; } }
}
/** a stone alone from the hand: where it stops, and where it is as it crosses y = at (for aiming at a stone) */
function alone(v, xt, s, ice, at) {
  const l = Math.hypot(xt, YT - Y0), st = [{ x: 0, y: Y0, vx: v * xt / l, vy: v * (YT - Y0) / l, s, a: 0, mv: true }], dt = 1 / 60; let cross = null, n = 0, path = [];
  while (st[0].mv && n++ < 2400) { const p = st[0]; step(st, dt, ice); if (at != null && cross == null && p.y >= at) cross = p.x; if (n % 6 === 0) path.push([p.x, p.y]); if (p.out) break; }
  return { x: st[0].x, y: st[0].y, cross, path, out: !!st[0].out };
}
const ringPts = d => d < RING[3] + SR ? 5 : d < RING[2] + SR ? 3 : d < RING[1] + SR ? 2 : d < RING[0] + SR ? 1 : 0;

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'curling', name: 'Curling', challenge: 'Easy curls gently and shows where the stone will stop; Hard is keener ice that curls more; Pro changes the ice every end, and sweeping wears you out.', onChallenge: () => { if (S && (S.phase === 'free' || S.phase === 'over')) { S.cl = CHL[U.ch()]; S.ice = iceFor(S.cl, 0); } bar(); },
    looksTitle: 'Ring colors', looks: [['Classic', '#1F4FA8', '#B81F24', '#FF6A3D'], ['Evergreen', '#1E6B3A', '#C9A14A', '#FFB070'], ['Crimson', '#9E1B22', '#22345E', '#FF5A5A'], ['Gold rush', '#B8861E', '#1E3A6E', '#FFD27A'], ['Teal', '#1F7A7A', '#E07A2A', '#7AF0FF'], ['Plum', '#5B2A5E', '#D9A441', '#FF9BD0'], ['Slate', '#3A4250', '#C8442A', '#9FD0FF']],
    cpu: 'Against the computer, four ends:', solo: 'Draw practice: land stones in the house for points', two: 'Two players, taking turns here', friend: true, colors: { pt1: '#F2F6FA', pt2: '#B8C6D6', pbg: '12,18,28', pac: '#E8B04A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points from ${ENDS * PER} stones${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = `.curling .pl small{font-variant-numeric:tabular-nums}.curling.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.curling:not(.up) .ht{max-width:calc(100% - 350px)}.curling.low .ht{left:calc(var(--il,0px) + 12px);translate:none;max-width:calc(100% - 200px)}.curling.low .cw{bottom:calc(var(--ib,0px) + 94px)}
.curling .cw{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 70px);padding:7px 16px;border-radius:20px;background:rgba(var(--pbg),.86);color:var(--pt1);font-size:15px;font-weight:650;pointer-events:none;white-space:nowrap}
.curling .cu{position:absolute;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 12px);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border-radius:24px;border:0;background:rgba(var(--pbg),.86);color:var(--pt1);font:inherit;font-size:15px;font-weight:650}
.curling .cu svg{width:24px;height:24px}.curling .cu[data-s="-1"] svg{scale:-1 1}`; U.root.append(st);
  const cw = document.createElement('div'), cu = document.createElement('button'); cw.className = 'cw'; cw.hidden = true; cu.className = 'cu'; cu.type = 'button'; cu.hidden = true; cu.setAttribute('aria-label', 'Which way the stone curls');
  U.root.append(cw, cu);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'curling-base.jpg'), glow = G.texture(B + 'curling-glow.jpg'), mask = G.texture(B + 'curling-mask.jpg'), near = G.texture(B + 'curling-near.jpg');
  // ---- the stones and the brooms, made of the painter's shapes
  const GR = [.30, .30, .32, .3], BAND = [.5, .5, .5, .6], CUP = [.17, .17, .19, .25];
  const stoneM = G.mesh(lathe([[0, 0, GR], [.07, 0, GR], [.115, .006, GR], [.135, .02, GR], [.143, .042, BAND], [.145, .057, BAND], [.143, .072, GR], [.135, .094, GR], [.115, .108, CUP], [.07, .114, CUP], [0, .114]], 44));
  const handM = HAND.map(c => G.mesh(join(crate(.021, .072, .015, c, [0, .02, .136]), crate(.017, .02, .026, c, [0, -.046, .124]), crate(.012, .012, .02, [.7, .7, .72, .15], [0, 0, .118]), lathe([[0, .114, [.7, .7, .72, .15]], [.03, .114, [.7, .7, .72, .15]], [.03, .118], [0, .118]], 16))));
  const PADC = [.10, .10, .12, .85];
  const broomM = c => G.mesh(join(crate(.15, .045, .018, PADC, [0, 0, .018]), crate(.13, .032, .022, c, [0, 0, .056]), move(turnX(lathe([[.013, 0, [.08, .08, .09, .3]], [.013, 1.25, [.08, .08, .09, .3]], [.016, 1.26, c], [.016, 1.4, c], [0, 1.41]], 12), .62), [0, 0, .07])));
  const broomMs = HAND.map(c => broomM([c[0] * .9, c[1] * .9, c[2] * .9, .4]));
  let warp = 1, tview = null, time = 0, flash = 0, T = .6, lastK = -9, drag = null, specks = [], marks = [], cam = null, rumble = 0, brushT = 0, sendT = 0, hint0 = true;
  const hand = { on: false, x: 0, y: 0, px: 0, py: 0, path: 0, raw: 0, keys: 0 };
  function iceFor(cl, end) { if (!cl.vary) return { f: cl.f, c: cl.c, word: '' }; const r = Math.abs(Math.sin(end * 12.9898 + (S ? S.seed : 1) * 78.233)) * 43758.5 % 1, r2 = Math.abs(Math.sin(end * 39.346 + (S ? S.seed : 1) * 11.135)) * 24634.6 % 1, f = cl.f * mix(.86, 1.16, r), c = cl.c * mix(.8, 1.35, r2); return { f, c, word: f < cl.f * .95 ? (c > cl.c * 1.1 ? 'keen and swingy' : 'keen') : f > cl.f * 1.06 ? 'frosty and slow' : c > cl.c * 1.12 ? 'swingy' : 'steady' }; }
  const fresh = () => { const cl = CHL[on() ? U.ch() : 1], s = { phase: 'free', t: 0, end: 0, hammer: 1, thrown: [0, 0], score: [0, 0], ends: [], stones: [], cur: null, turn: 0, aim: { w: 0, xt: 0, s: 1 }, spin: [1, -1], stam: 1, cl, ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), seed: Math.floor(R() * 1e6), auto: 1, wait: 0, plan: null, msg: '' }; S = s; s.ice = iceFor(cl, 0); return s; }, on = () => U && U.on();
  const best = k => +keep.get('curling-best-' + k) || 0; fresh();
  const solo = () => U.who.length < 2, me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open();
  const canSweep = () => U.on() && S.phase === 'run' && S.cur && !S.cur.out && S.cur.mv && !U.open() && !(U.who[S.cur.team] || {}).cpu && !(U.who[S.cur.team] || {}).far;
  const first = () => 1 - S.hammer, nextUp = () => { if (solo()) return 0; const k = S.thrown[0] + S.thrown[1]; return k % 2 === 0 ? first() : S.hammer; }, endDone = () => solo() ? S.thrown[0] >= PER : S.thrown[0] >= PER && S.thrown[1] >= PER;
  function bar() {
    if (!U.on()) return; const tag = S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] + (S.ice.word ? `, ice ${S.ice.word}` : '') : '';
    if (solo()) U.bar([{ name: U.who[0].name, big: S.score[0], small: S.phase === 'over' ? 'Done' : `End ${Math.min(S.end + 1, ENDS)} of ${ENDS} · stone ${Math.min(PER, S.thrown[0] + 1)} of ${PER}` + (S.best ? ` · best ${S.best}` : '') + tag, on: false }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.ends.length ? `${S.ends.filter(e => e[0] === i).length} ends won` : '') : `${i === S.turn ? `End ${S.end + 1}${S.end + 1 > ENDS ? ' (extra)' : ` of ${ENDS}`} · ` : ''}${PER - S.thrown[i]} left${S.hammer === i ? ' · hammer' : ''}` + (i === 0 ? tag : ''), on: i === S.turn && S.phase !== 'over' })));
    U.hint(S.phase === 'aim' && mine() && hint0 ? (U.touch ? 'Pull back anywhere and let go to throw: farther back is harder, sideways sets the line. The button sets the curl. Then rub the ice ahead of the stone to sweep it.' : 'Drag back and let go to throw, or use the arrow keys and space; C turns the curl. Then rub the ice ahead of the stone, or hold S, to sweep it.') : S.phase === 'aim' && me().far ? `${me().name} is throwing.` : '');
    cu.hidden = !(S.phase === 'aim' && mine()); cu.dataset.s = S.aim.s; cu.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 20c0-8 3-13 10-14"/><path d="M13 3.5 17.3 6l-2.6 4"/></svg>Curls ${S.aim.s > 0 ? 'right' : 'left'}`;
  }
  // ---- the match: ends, turns, the score
  const pack = () => S.stones.filter(s => !s.gone).map(s => [Math.round(s.x * 1000) / 1000, Math.round(s.y * 1000) / 1000, s.team, s.out ? 1 : 0]);
  const unpack = a => (Array.isArray(a) ? a : []).slice(0, 2 * PER).map(r => ({ x: clamp(+r[0] || 0, -3, 3), y: clamp(+r[1] || 0, -1, 27), team: r[2] ? 1 : 0, out: r[3] ? 1 : 0, vx: 0, vy: 0, s: 0, a: R() * 6, mv: false, sw: 0, al: r[3] ? 0 : 1 })).filter(s => !s.out);
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), end: S.end, hammer: S.hammer, ends: S.ends.slice(-12), stones: pack(), ice: [S.ice.f, S.ice.c, S.ice.word], seed: S.seed, msg: S.msg, ch: U.challenge, phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) {
    S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99)); S.thrown = (m.thrown || [0, 0]).map(v => clamp(v | 0, 0, PER)); S.end = clamp(m.end | 0, 0, 20); S.hammer = m.hammer ? 1 : 0; S.ends = Array.isArray(m.ends) ? m.ends.slice(-12) : [];
    S.stones = unpack(m.stones); S.cur = null; S.seed = m.seed | 0; S.cl = CHL[U.ch()]; S.ck = U.challenge; const ic = Array.isArray(m.ice) ? m.ice : []; S.ice = { f: clamp(+ic[0] || S.cl.f, .5, 1.5), c: clamp(+ic[1] || S.cl.c, .2, 2), word: String(ic[2] || '').replace(/[<>&]/g, '').slice(0, 24) };
    S.phase = m.phase === 'over' ? 'over' : 'ready'; S.t = 0; bar(); const msg = String(m.msg || '').replace(/[<>&]/g, '').slice(0, 60);
    if (S.phase === 'over') U.say(won(S.score), 3000, true); else if (msg) U.say(msg, 1900, true); else U.say(me().you ? 'Your stone' : me().name, 1000);
  }
  function newEnd() { S.stones = []; S.thrown = [0, 0]; S.cur = null; S.ice = iceFor(S.cl, S.end); S.turn = nextUp(); marks = []; }
  function start() { fresh(); newEnd(); S.phase = 'ready'; S.t = 0; specks = []; drag = null; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? `${U.who[nextUp()].name} first` : 'Ready', 1100); }
  function stop() { fresh(); drag = null; cw.hidden = true; cu.hidden = true; }
  function aimStart() { S.phase = 'aim'; S.t = 0; S.aim = { w: 0, xt: 0, s: S.spin[S.turn] }; S.plan = null; S.stam = 1; hand.on = false; bar(); if (me().cpu) plan(); }
  /* a throw: weight, the line (where it points at the tee line) and the curl; everyone sees the same throw */
  function letGo(t) {
    if (S.phase !== 'aim') return; const r = { v: clamp(+t.v || 0, 3, 8), xt: clamp(+t.xt || 0, -2.6, 2.6), s: t.s < 0 ? -1 : 1 }; if (U.net && o.send && !me().far) o.send({ k: 'throw', r }); go(r);
  }
  function go(r) {
    const l = Math.hypot(r.xt, YT - Y0), s = { x: 0, y: Y0, vx: r.v * r.xt / l, vy: r.v * (YT - Y0) / l, s: r.s, a: R() * 6, mv: true, team: S.turn, sw: 0, al: 1, hit: false, mine: true };
    S.stones.push(s); S.cur = s; S.farSw = 0; S.cpuT = 0; S.spin[S.turn] = r.s; S.phase = 'run'; S.t = 0; S.wait = 0; S.gotRest = false; S.thrown[S.turn]++; drag = null; cw.hidden = true; cu.hidden = true; hint0 = false; U.hint(''); bar(); snd.wake();
    snd.noise(.10, 300, .35, { type: 'lowpass', to: 140, atk: .05 });
  }
  function rest() {   /* everything has stopped */
    S.phase = 'settle'; S.t = 0; for (const s of S.stones) if (s === S.cur && !s.hit && s.y < YH1 && !s.out) { s.out = 1; if (U.on()) U.say('Hogged: it didn’t reach the far line', 1500); }
    if (U.on() && U.net && S.cur && !(U.who[S.cur.team] || {}).far && U.guest && o.send) o.send({ k: 'rest', st: pack() });
  }
  function next() {
    if (U.net && U.guest) return; if (endDone()) return endScore(); S.turn = nextUp(); S.phase = 'ready'; S.t = 0; S.msg = ''; bar(); if (!solo() && !U.net) U.say(me().name, 800); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function endScore() {
    const ins = S.stones.filter(s => !s.out).map(s => ({ s, d: Math.hypot(s.x, s.y - YT) })).filter(q => q.d < RING[0] + SR).sort((a, b) => a.d - b.d); let msg;
    if (solo()) { const p = ins.reduce((n, q) => n + ringPts(q.d), 0); S.score[0] += p; S.ends.push([0, p]); msg = p ? `End ${S.end + 1}: ${p} ${p === 1 ? 'point' : 'points'}` : `End ${S.end + 1}: nothing in the house`; }
    else if (!ins.length) { S.ends.push([-1, 0]); msg = 'A blank end'; }
    else { const t = ins[0].s.team; let n = 0; for (const q of ins) { if (q.s.team !== t) break; n++; } S.score[t] += n; S.ends.push([t, n]); S.hammer = 1 - t; msg = `${U.who[t].you ? 'You score' : U.who[t].name + ' scores'} ${n}`; }
    S.phase = 'endshow'; S.t = 0; S.msg = msg; bar(); U.say(msg, 2000, true); snd.tone(.06, 660, .5, { type: 'triangle' }); snd.tone(.05, 990, .6, { type: 'triangle', at: .12 });
  }
  function endNext() {
    if (U.net && U.guest) return; S.end++; const tie = !solo() && S.score[0] === S.score[1];
    if (S.end >= ENDS && !(tie && S.end < ENDS + 3)) return over(); newEnd(); S.phase = 'ready'; S.t = 0; if (S.end >= ENDS) S.msg = 'An extra end'; bar(); if (S.end >= ENDS) U.say('An extra end', 1500, true); if (U.net && o.send) o.send({ k: 'state', st: state() }); S.msg = '';
  }
  function over() {
    S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set('curling-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (!solo()) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, solo() ? 600 : 1800);
  }
  // ---- the computer: a draw to the button, or knock out the stone that is sitting
  function plan(free) {
    const L = LV[free ? 'normal' : U.level] || LV.normal, ice = S.ice, opp = S.stones.filter(s => !s.out && s.team !== S.turn).map(s => ({ s, d: Math.hypot(s.x, s.y - YT) })).sort((a, b) => a.d - b.d);
    const own = S.stones.filter(s => !s.out && s.team === S.turn).map(s => Math.hypot(s.x, s.y - YT)).sort((a, b) => a - b), sitting = opp.length && opp[0].d < RING[0] && (!own.length || opp[0].d < own[0]);
    let p; if (sitting && R() < L.take) {   /* a takeout: hit it full, with some weight */
      const tg = opp[0].s, v = 6.4 + R() * .5, sp = tg.x > 0 ? -1 : 1; let xt = tg.x * (YT - Y0) / (tg.y - Y0);
      for (let i = 0; i < 6; i++) { const a = alone(v, xt, sp, ice, tg.y); if (a.cross == null) break; xt += (tg.x - a.cross) * (YT - Y0) / (tg.y - Y0); }
      p = { v, xt, s: sp, ty: 99, tx: tg.x };
    } else {   /* a draw: to the button, or beside a stone that's there */
      const tx = opp.length && opp[0].d < .5 ? clamp(opp[0].s.x + (R() < .5 ? -1 : 1) * .45, -1, 1) : (R() - .5) * .3, ty = YT + (R() - .5) * .3, sp = tx > .1 ? 1 : tx < -.1 ? -1 : (R() < .5 ? 1 : -1);
      let v = Math.sqrt(2 * A0 * ice.f * (ty - Y0)), xt = tx - sp * .8;
      for (let i = 0; i < 8; i++) { const a = alone(v, xt, sp, ice); v *= Math.sqrt(Math.max(.3, (ty - Y0) / Math.max(.5, a.y - Y0))); xt += tx - a.x; }
      v *= .985; p = { v, xt, s: sp, ty, tx };   /* thrown a touch light: the sweepers bring it in */
    }
    p.v *= 1 + gauss() * L.v; p.xt += gauss() * L.x; p.sk = L.sw; p.t = .9 + R() * .8; S.plan = p; S.aim = { w: weightOf(p.v), xt: p.xt, s: p.s };
  }
  function cpuSweep(dt) {   /* the computer sweeps when its stone looks light, or is falling off the line */
    const p = S.plan, s = S.cur; if (!p || !s || !s.mv || s.out || p.ty > 90) return 0; S.cpuT = (S.cpuT || 0) - dt; if (S.cpuT > 0) return S.cpuSw || 0; S.cpuT = .25;
    const c = [{ x: s.x, y: s.y, vx: s.vx, vy: s.vy, s: s.s, a: 0, mv: true }]; let n = 0; while (c[0].mv && n++ < 1200 && !c[0].out) step(c, 1 / 30, S.ice);
    const short = p.ty - c[0].y, wide = Math.abs(c[0].x - p.tx) > .35 && Math.sign(c[0].x - p.tx) === Math.sign(s.s); S.cpuSw = clamp((short > .1 ? .35 + short * .6 : 0) + (wide ? .5 : 0), 0, 1) * p.sk; return S.cpuSw;
  }
  function onKick() { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
  // ---- sweeping: how hard the hand is rubbing the ice ahead of the stone
  function sweeping(dt) {
    const s = S.cur; if (!s) return 0; let want = 0;
    if (S.phase === 'run' && s.mv && !s.out) {
      const who = U.who[s.team] || {};
      if (!U.on()) want = S.plan ? cpuSweepFree(dt) : 0; else if (who.cpu) want = cpuSweep(dt); else if (who.far) want = S.farSw || 0;
      else { hand.raw = mix(hand.raw, clamp(hand.path / Math.max(dt, .001) / 1500, 0, 1.2), 1 - Math.exp(-dt * 10)); hand.path = 0; want = hand.keys ? .8 : hand.on ? clamp(hand.raw, 0, 1) : 0; }
    }
    if (S.cl.tire && U.on() && !(U.who[s.team] || {}).cpu) { S.stam = clamp(S.stam - want * dt * .2 + (want < .1 ? dt * .05 : 0), 0, 1); want *= .35 + .65 * S.stam; }
    s.sw = mix(s.sw || 0, want * (S.cl.swp || 1), 1 - Math.exp(-dt * (want > (s.sw || 0) ? 12 : 4)));
    if (U.on() && U.net && o.send && !(U.who[s.team] || {}).far && !(U.who[s.team] || {}).cpu) { sendT -= dt; const v = Math.round(s.sw * 20) / 20; if (sendT <= 0 && (v !== S.swSent || sendT < -.6)) { sendT = .12; S.swSent = v; o.send({ k: 'sw', v }); } }
    return s.sw;
  }
  function cpuSweepFree(dt) { return cpuSweep(dt); }
  /* where the broom is: under your finger on the ice, kept just ahead of the stone; the computer's scrubs on its own */
  function broomAt(s) {
    if (hand.on && canSweep()) { const p = RM.hit(hand.x, hand.y, [0, 0, 1], 0); return [clamp(p[0], s.x - .5, s.x + .5), clamp(p[1], s.y + .3, s.y + 1.6)]; }
    return [s.x + Math.sin(time * 16) * .14 * s.sw, s.y + .55 + Math.sin(time * 3.1) * .1];
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.2); if (m.onKick) onKick(); if (m.onDrop) flash = 1;
    for (const p of specks) { p.t += dt; const d = Math.exp(-dt * 5); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; } specks = specks.filter(p => p.t < 2.5); marks = marks.filter(k => time - k.t < 9);
    for (const s of S.stones) if (s.out) { s.al = Math.max(0, (s.al == null ? 1 : s.al) - dt * 1.6); if (s.al <= 0) s.gone = true; }
    S.stones = S.stones.filter(s => !s.gone || s === S.cur);
    if (U.open() && U.on()) return; S.t += dt;
    if (S.phase === 'ready' && S.t > 1.1) aimStart();
    else if (S.phase === 'aim') { const auto = me().cpu || !U.on(); if (auto && S.plan && S.t > S.plan.t + .8) letGo(S.plan); else if (auto && S.plan) { const k = clamp((S.t - .3) / S.plan.t, 0, 1); S.aim.w = S.plan ? weightOf(S.plan.v) * ease(k) : 0; } }
    else if (S.phase === 'run') {
      const sw = sweeping(dt), s = S.cur, n = 4; for (let i = 0; i < n; i++) step(S.stones, dt / n, S.ice, knock);
      if (sw > .15 && s && s.mv) { brushT -= dt; if (brushT <= 0) { brushT = .09; snd.noise(.025 + .05 * sw, 2600 + 900 * R(), .07, { type: 'bandpass', q: 1.2 }); const b = broomAt(s); marks.push({ x: b[0], y: b[1], t: time, a: sw }); for (let i = 0; i < 2 + sw * 3; i++) specks.push({ x: b[0] + (R() - .5) * .3, y: b[1] + (R() - .5) * .08, vx: (R() - .5) * 1.6, vy: (R() - .3) * .6, t: 0, r: .006 + R() * .01 }); } }
      const mv = S.stones.some(q => q.mv && !q.gone); rumble -= dt; if (rumble <= 0 && s && s.mv) { rumble = .16; const v = Math.hypot(s.vx, s.vy); snd.noise(.012 + .02 * v / 6, 110, .2, { type: 'lowpass', to: 70 }); }
      if (!mv) { S.wait += dt; if (S.wait > .35) rest(); } else S.wait = 0;
      if (S.t > 40) { for (const q of S.stones) q.mv = false; rest(); }
    }
    else if (S.phase === 'settle') { const far = U.on() && S.cur && (U.who[S.cur.team] || {}).far && !U.guest && !S.gotRest; if (S.t > 1.3 && !(far && S.t < 5)) { if (U.on()) next(); else freeNext(); } }
    else if (S.phase === 'endshow' && S.t > 2.8) { if (U.on()) endNext(); else freeNext(); }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { S.phase = 'aim'; S.t = 0; plan(true); } }
  }
  function freeNext() {   /* behind the menu, the rink plays itself */
    if (S.stones.length >= 8 || S.thrown[0] + S.thrown[1] >= 8) { S.stones = []; S.thrown = [0, 0]; marks = []; }
    S.turn = (S.thrown[0] + S.thrown[1]) % 2; S.phase = 'free'; S.auto = .8;
  }
  function knock(a, b, v) { const k = clamp(v / 4, .1, 1); snd.tone(.06 + .18 * k, 1500 + 500 * R(), .06, { type: 'triangle', atk: .001 }); snd.noise(.05 + .12 * k, 3600, .05, { type: 'highpass' }); snd.tone(.05 * k, 240, .12, { to: 160 }); if (k > .4) flash = Math.max(flash, .25 * k); for (let i = 0; i < 6 * k; i++) specks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (R() - .5) * 2.5, vy: (R() - .5) * 2.5, t: 0, r: .005 + R() * .008 }); }
  // ---- the view: the whole sheet while you aim (upright), down the ice with the stone, over the house when it stops
  const pic = (y, z = 0) => RM.pic(0, y, z);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, top = I.t + (on ? 70 : 6), bot = I.b + (on ? 14 : 6), h = H - top - bot, up = H > W * 1.05, sMin = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty)) * 1.002;
    const sNear = up ? W * 1.04 / .19 : Math.max(sMin, h / .26), sHouse = up ? W * .94 / .094 : Math.max(sMin, h / .1), s0 = S.cur || S.stones[S.stones.length - 1];
    let s, fy, wy; const ph = S.phase;
    if ((ph === 'aim' || ph === 'ready' || ph === 'free') && up) { const a = pic(Y0 - .9), b = pic(YB + 2.3, .5); s = Math.max(sMin, h / (b[1] - a[1])); fy = top + h / 2; wy = (a[1] + b[1]) / 2; }
    else if (ph === 'aim' || ph === 'ready' || ph === 'free') { s = sNear; fy = top + h * .84; wy = pic(Y0)[1]; }
    else if (ph === 'run' && s0 && s0.mv) { const k = ease(clamp((s0.y - 2) / (YT - 4), 0, 1)); s = mix(sNear, sHouse, k); const p = pic(Math.min(s0.y, YT + .4)); wy = p[1]; fy = top + h * mix(.66, .5, k); }
    else { s = sHouse; wy = pic(YT + .25)[1]; fy = top + h / 2; }
    if (tview) { s = tview.s * (up ? W : H); wy = pic(tview.y, tview.z || 0)[1]; fy = top + h * (tview.f || .5); }
    const want = { s, cx: W / 2, cy: fy + s * wy }; if (!cam) cam = want;
    const r = 1 - Math.exp(-(dt || .016) * (ph === 'run' ? 6 : 3.2)); cam = { s: mix(cam.s, want.s, r), cx: mix(cam.cx, want.cx, r), cy: mix(cam.cy, want.cy, r) };
    if (ph === 'run' && s0 && s0.mv) { cam.cy = mix(cam.cy, fy + cam.s * pic(Math.min(s0.y, YT + .4))[1], 1 - Math.exp(-(dt || .016) * 14)); }
    const sc = Math.max(sMin, cam.s), cx = clamp(cam.cx, W - sc * CAM.tx, sc * CAM.tx), cy = clamp(cam.cy, H - sc * CAM.ty, sc * CAM.ty); RM.look(sc * (1 + .003 * (m.kick || 0)), cx, cy, 0);
  }
  // ---- the picture
  const lin = c => c.map(v => Math.pow(v, 1 / 2.2));
  function draw(m, dt) {
    if (!U.layout()) return; look(m, dt); const k = m.kick || 0, team = U.looks();
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team, glowTex: glow, glow: .1 + .22 * k + .08 * (m.bass || 0) + .4 * flash, lamp: .02 * k + .06 * flash, nearTex: near, near: 1, X: NEAR });
    // on the ice: the swept streaks, the shadows, the line you aim (and on Easy, where it will stop), the skip's broom
    for (const q of marks) { const a = clamp(1 - (time - q.t) / 9, 0, 1) * .22 * q.a; G.flat(q.x, q.y, .0004, .16, .045, [.03, .05, .09], a, 'shade'); }
    for (const p of specks) G.flat(p.x, p.y, .001, p.r, p.r, [.93, .96, 1], .85 * clamp(1 - p.t / 2.5, 0, 1), 'disc', 0);
    const aiming = S.phase === 'aim', A = S.aim, l = Math.hypot(A.xt, YT - Y0);
    if (aiming && (mine() || drag)) {
      const ux = A.xt / l, uy = (YT - Y0) / l, len = A.w > .02 ? 4 + 18 * clamp(A.w / .55, 0, 1) : 2.5;
      const an = Math.atan2(uy, ux); for (let d = .6; d < len; d += .7) G.flat(ux * d, Y0 + uy * d, .0005, .16, .028, [.08, .14, .32], .75 * (1 - d / (len + 3)), 'disc', 0, an);
      if (S.cl.see && A.w > .05) { const a = alone(speed(A.w), A.xt, A.s, S.ice); for (const p of a.path) if (p[1] > Y0 + 3) G.flat(p[0], p[1], .0005, .026, .026, [.12, .4, .85], .6, 'disc', 0); if (!a.out) G.flat(a.x, a.y, .0006, SR * 1.1, SR * 1.1, [.12, .4, .85], .9, 'ring', 0); }
    }
    const waiting = (S.phase === 'aim' || S.phase === 'ready' || S.phase === 'free') && (U.on() ? S.thrown[S.turn] < PER : true), all = waiting ? S.stones.concat([{ x: 0, y: Y0 - .25 * (1 - clamp(S.aim.w * 3, 0, 1)) + (drag ? -.12 * S.aim.w : 0), team: S.turn, a: Math.PI / 2 + Math.atan2(S.aim.xt, YT - Y0) * 4, al: 1 }]) : S.stones;
    for (const s of all) G.flat(s.x + .02, s.y + .015, .0005, .2, .2, [0, 0, 0], .42 * (s.al == null ? 1 : s.al), 'shade');
    G.flush();
    G.lights = [[.25, -.45, .86, -1, [1.35, 1.25, 1.12]], [-.5, .6, .62, -1, [.3, .33, .42]], [0, YT - .6, 5.5, 1, [6 * (.3 + .5 * k), 5 * (.3 + .5 * k), 4 * (.3 + .5 * k)]], [0, YW() + 1, 2.5, 4, [8, 4.5, 2.2]], [0, 4, 6, 6, [3, 2.8, 2.6]]]; G.sky = [.2, .18, .16]; G.gnd = [.36, .39, .44];
    G.solid();
    for (const s of all) {   /* the stone, its reflection in the ice, and its handle turning as it goes */
      const al = s.al == null ? 1 : s.al, q = qAxis(0, 0, 1, s.a), M = pose([s.x, s.y, 0], q), Mr = pose([s.x, s.y, 0], q); for (const i of [8, 9, 10]) Mr[i] = -Mr[i];
      G.draw(stoneM, Mr, { rock: .5, seed: (s.team * 7 + 1.3), shine: .4, al: .1 * al }); G.draw(handM[s.team], Mr, { shine: .4, al: .09 * al });
      G.draw(stoneM, M, { rock: .5, seed: (s.team * 7 + 1.3), shine: .9, al }); G.draw(handM[s.team], M, { shine: 1, al });
    }
    if (S.phase === 'run' && S.cur && S.cur.mv && (S.cur.sw > .05 || hand.on && canSweep())) { const b = broomAt(S.cur), wob = Math.sin(time * 22) * .06 * (S.cur.sw || 0); G.draw(broomMs[S.cur.team], pose([b[0] + wob, b[1], 0], qAxis(0, 0, 1, Math.sin(time * 9) * .12)), { shine: .4 }); }
    if (aiming) { const t = S.turn; G.draw(broomMs[1 - t] || broomMs[0], pose([A.xt, YT, 0], qAxis(0, 0, 1, Math.PI + .25)), { shine: .4 }); }
    G.flush();
    if (U.on() && !(G.H > G.W * 1.05) && S.phase !== 'endshow' && S.phase !== 'settle' && !(S.phase === 'run' && S.cur && S.cur.y > YH1 - 2)) houseMap(team);
    if (S.cl.tire && S.phase === 'run' && canSweep()) { const x = G.W - U.ins.r - 26, y0 = G.H - U.ins.b - 40, hgt = 90; G.line(x, y0, x, y0 - hgt, 4, 4, [.2, .25, .32], .7, 'line', 0); G.line(x, y0, x, y0 - hgt * S.stam, 4, 4, S.stam > .3 ? [.55, .85, 1] : [1, .45, .3], .95, 'line', 0); G.flush(); }
  }
  const YW = () => 27.5;
  /* sideways the house is off the top of the screen while you aim: a little drawing of it, with the stones in it */
  function houseMap(team) {
    const r0 = 46, x = G.W - U.ins.r - r0 - 14, y = U.ins.t + 80 + r0, sc = r0 / RING[0], c = team ? [lin(team[0]), [.9, .92, .95], lin(team[1]), [.9, .92, .95]] : [[.15, .3, .7], [.9, .92, .95], [.7, .1, .1], [.9, .92, .95]];
    G.spot(x, y, r0 + 5, r0 + 5, [.05, .07, .1], .7, 'disc', 0); RING.forEach((r, i) => G.spot(x, y, r * sc, r * sc, c[i], .95, 'disc', 0));
    for (const s of S.stones) { if (s.out || s.y < YT - 3) continue; const sx = x + s.x * sc, sy = y - (s.y - YT) * sc; if (Math.hypot(sx - x, sy - y) > r0 + 10) continue; G.spot(sx, sy, SR * sc * 1.3, SR * sc * 1.3, [.25, .25, .27], 1, 'disc', 0); G.spot(sx, sy, SR * sc * .7, SR * sc * .7, HAND[s.team].slice(0, 3), 1, 'disc', 0); }
    G.flush();
  }
  // ---- your hand: pull back and let go; then rub the ice
  const cv = U.cv, PULL = () => Math.min(G.H * .36, 300);
  function aimFrom(x, y) { const dx = x - drag.x, dy = y - drag.y, pull = Math.max(0, dy); S.aim.w = clamp(pull / PULL(), 0, 1); S.aim.xt = clamp(-dx / Math.max(pull, 70) * 3.2, -2.5, 2.5); weightWord(); }
  function weightWord() { const v = speed(S.aim.w), d = v * v / (2 * A0 * S.cl.f) + Y0; cw.hidden = !(mine() && S.aim.w > .02); cw.textContent = S.aim.w < .03 ? '' : d < YH1 ? 'Too light: it won’t reach the far line' : d < YT - RING[0] - SR ? 'Guard weight' : d < YB + SR ? 'Draw weight' : v < 6 ? 'Firm: through the house' : 'Takeout weight'; }
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e);
    if (mine()) { drag = { id: e.pointerId, x, y }; S.aim.w = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); return; }
    if (canSweep()) { hand.on = true; hand.id = e.pointerId; hand.x = hand.px = x; hand.y = hand.py = y; hand.path = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); }
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = U.spot(e); if (drag && e.pointerId === drag.id) { aimFrom(x, y); return; }
    if (hand.on && e.pointerId === hand.id) { const p = RM.hit(x, y, [0, 0, 1], 0), s = S.cur, ahead = s && p[1] > s.y - .4 && p[1] < s.y + 4 && Math.abs(p[0] - s.x) < 1.2; if (ahead) hand.path += Math.hypot(x - hand.px, y - hand.py); hand.px = hand.x = x; hand.py = hand.y = y; }
  });
  const up = e => {
    if (drag && e.pointerId === drag.id) { const [x, y] = U.spot(e); aimFrom(x, y); drag = null; if (e.type === 'pointerup' && mine() && S.aim.w > .04) letGo({ v: speed(S.aim.w), xt: S.aim.xt, s: S.aim.s }); else { S.aim.w = 0; cw.hidden = true; } return; }
    if (hand.on && e.pointerId === hand.id) hand.on = false;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cu.addEventListener('click', e => { e.stopPropagation(); if (!mine()) return; S.aim.s = -S.aim.s; S.spin[S.turn] = S.aim.s; snd.tone(.04, 520, .05, { type: 'triangle' }); bar(); });
  function key(e) {
    if (mine()) { const k = e.key; if (k === 'ArrowLeft' || k === 'ArrowRight') { S.aim.xt = clamp(S.aim.xt + (k === 'ArrowLeft' ? -.06 : .06), -2.5, 2.5); return true; } if (k === 'ArrowUp' || k === 'ArrowDown') { S.aim.w = clamp(S.aim.w + (k === 'ArrowUp' ? .01 : -.01), 0, 1); weightWord(); return true; } if (k === 'c' || k === 'C') { cu.click(); return true; } if ((k === ' ' || k === 'Enter') && !e.repeat) { if (S.aim.w > .04) letGo({ v: speed(S.aim.w), xt: S.aim.xt, s: S.aim.s }); return true; } return false; }
    if (canSweep() && (e.key === 's' || e.key === 'S' || e.key === ' ')) { hand.keys = 1; clearTimeout(hand.kt); hand.kt = setTimeout(() => { hand.keys = 0; }, 160); return true; }
    return false;
  }
  function hear(m) {
      if (m.k === 'throw' && m.r && me().far && S.phase === 'aim') { const r = m.r; go({ v: clamp(+r.v || 0, 3, 8), xt: clamp(+r.xt || 0, -2.6, 2.6), s: r.s < 0 ? -1 : 1 }); }
      else if (m.k === 'throw' && m.r && me().far && S.phase === 'ready') { aimStart(); hear(m); }
      else if (m.k === 'sw' && S.cur && (U.who[S.cur.team] || {}).far) S.farSw = clamp(+m.v || 0, 0, 1.3);
      else if (m.k === 'rest' && !U.guest && S.cur && (U.who[S.cur.team] || {}).far && (S.phase === 'run' || S.phase === 'settle')) { S.stones = unpack(m.st); S.cur = null; S.gotRest = true; if (S.phase === 'run') { S.phase = 'settle'; S.t = 0; } }
      else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
  }
  return U.api({ T: { get S() { return S; }, letGo, alone, speed, step, hear, get hand() { return hand; }, get cam() { return cam; }, set warp(v) { warp = clamp(v | 0, 1, 40); }, set view(v) { tview = v; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); for (let i = 0; i < warp; i++) tick(dt, i ? {} : m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); fresh(); load(m); }, hear });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Curling;
