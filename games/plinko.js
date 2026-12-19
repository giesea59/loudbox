'use strict';
/* Peg Drop: a tall board of brass pegs on a game-show stage. games/plinko-base.jpg is the rendered stage, plinko-glow.jpg its lights
   alone, plinko-near.jpg the board close up and sharp, plinko-mask.jpg where the colors you pick go. The chips, the pegs that light
   when a chip strikes them and the numbers in the slot windows are live. Slide your chip along the rail at the top and let it go; it
   finds its own way down through the pegs into one of nine slots. Each peg rings a note of one key as it is struck. On the kick of the
   song a slot may light up and double what it is worth while it is lit; a drop in the song shakes the board. Five chips a round.
   Alone, against the computer, two people taking turns, two people racing (both chips at once, one from each end), or a friend on
   their phone. Needs games/parlor.js. x right, z up, the board's face is y = 0, the camera at -y; meters, as in
   loudbox-2/games3d/plinko.py. The chips move in the board's own plane (x, z). */
const Plinko = (() => {
const { clamp, mix, ease, pose, qMul, qAxis, lathe, globe, table, room } = Parlor, R = Math.random, H = Math.PI / 2;
const XW = .36, SP = .08, ROWS = 12, Z0 = 1.46, DZ = .068, ZF = .42, ZD = .60, ZR = 1.56, PR = .0095, CR = .026, YC = -.03, DR = .0045, WZ = .335, CHIPS = 5, STEP = 1 / 600;
const PEGS = []; for (let r = 0; r < ROWS; r++) for (let k = 0; k < (r % 2 ? 8 : 9); k++) PEGS.push([r % 2 ? -XW + SP + SP * k : -XW + SP / 2 + SP * k, Z0 - r * DZ, r]);
const DIVS = []; for (let k = 1; k < 9; k++) DIVS.push(-XW + SP * k); const SX = j => -XW + SP / 2 + SP * j;
const CAM = { eye: [0, -2.2, 1.12], at: [0, 0, 1.12], up: [0, 0, 1], tx: 1, ty: 1 }, NEAR = [.39091, .28864, .21818, .42727];
const VALS = [50, 10, 25, 5, 75, 5, 25, 10, 50], TRAPS = [50, -25, 25, 5, 75, 5, 25, -25, 50];
/* the challenge, for everyone at the board: how lively the pegs are (e), how much a strike scatters (jit), how often a kick lights a
   slot (mult), every how many beats the slot values slide along (shift, 0: they stay), and whether two slots take points (trap) */
const CHL = [{ e: .32, jit: .42, mult: .55, shift: 0, trap: 0 }, { e: .42, jit: .5, mult: .42, shift: 0, trap: 0 }, { e: .52, jit: .7, mult: .36, shift: 2, trap: 0 }, { e: .58, jit: .85, mult: .32, shift: 2, trap: 1 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const SCALE = [0, 2, 4, 7, 9], note = n => 392 * Math.pow(2, (Math.floor(n / 5) * 12 + SCALE[((n % 5) + 5) % 5]) / 12);   /* G major pentatonic: whatever is struck, nothing clashes */
const GZ = 8.5, rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** one small step of a falling chip: pegs, walls, dividers, the slot floor; ev(kind, i, speed) for the sounds and the lit pegs */
function move(c, h, L, ev) {
  c.vz -= GZ * h; c.vx += (c.nud || 0) * h; c.vx *= 1 - .08 * h; c.x += c.vx * h; c.z += c.vz * h; c.t += h; c.a += c.w * h;
  const hit = (px, pz, r, kind, i) => { const dx = c.x - px, dz = c.z - pz, rr = CR + r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) return; const d = Math.sqrt(d2) || 1e-6, nx = dx / d, nz = dz / d; c.x = px + nx * rr; c.z = pz + nz * rr; const vn = c.vx * nx + c.vz * nz; if (vn >= 0) return; const tx = -nz, tz = nx; let vt = (c.vx * tx + c.vz * tz) * .9; vt += (c.r() - .5) * L.jit * .5 * Math.min(1.2, -vn) + (Math.abs(vt) < .05 ? (c.r() < .5 ? -.06 : .06) : 0); const v2 = -vn * L.e; c.vx = nx * v2 + tx * vt; c.vz = nz * v2 + tz * vt; c.w = -vt / CR; ev(kind, i, -vn); };
  for (let i = 0; i < PEGS.length; i++) { const p = PEGS[i]; if (Math.abs(p[1] - c.z) < .05 && Math.abs(p[0] - c.x) < .05) hit(p[0], p[1], PR, 'peg', i); }
  if (c.z < ZD + CR + .01) for (let i = 0; i < DIVS.length; i++) { const x = DIVS[i]; if (Math.abs(x - c.x) < .04) hit(x, clamp(c.z, ZF, ZD), i >= 0 && c.z > ZD ? PR * .9 : DR, 'div', i); }
  if (c.x < -XW + CR) { c.x = -XW + CR; if (c.vx < 0) { ev('wall', 0, -c.vx); c.vx = -c.vx * L.e; } } else if (c.x > XW - CR) { c.x = XW - CR; if (c.vx > 0) { ev('wall', 0, c.vx); c.vx = -c.vx * L.e; } }
  if (c.z < ZF + CR) { c.z = ZF + CR; if (c.vz < 0) { if (c.vz < -.25) ev('floor', 0, -c.vz); c.vz = -c.vz * L.e * .4; c.vx *= .6; c.w *= .6; } }
  if (c.z < ZD - .02) { c.low = (c.low || 0) + h; if (c.z < ZF + CR + .003 && Math.abs(c.vz) < .12 && Math.abs(c.vx) < .12 || c.low > 1.6) return 'in'; }
  if (c.zk == null || c.z < c.zk - .012) { c.zk = c.z; c.st = 0; } else if (c.z > ZD && (c.st += h) > .3) { c.st = 0; c.zk = c.z; c.vx = (c.x > 0 ? -1 : 1) * (.45 + .2 * c.r()); c.vz = .35; }   /* wedged against the wall or balanced on a peg: a little shove, toward the middle */
  return '';
}
/** where a chip let go at x would come to rest, with this seed: for the computer's aim */
function trial(x, seed, L) { const c = { x, z: ZR, vx: 0, vz: 0, t: 0, a: 0, w: 0, r: rng(seed) }; for (let i = 0; i < 9000; i++) if (move(c, STEP, L, () => {}) === 'in') break; return clamp(Math.floor((c.x + XW) / SP), 0, 8); }

function create(o) {
  let S = null, wantRace = false; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'plinko', name: 'Peg drop', challenge: 'Easy pegs are gentle and the chip goes about where you aim it; Hard ones are livelier, and the slot values slide along on the beat; Pro also has two slots that take points away.', onChallenge: () => { if (S && S.phase !== 'play') S.cl = CHL[U.ch()]; bar(); },
    looksTitle: 'Board colors', looks: [['Studio', '#13235A', '#9E1B26', '#FFC45A'], ['Midnight', '#0C0F1E', '#C9A14A', '#FFE29A'], ['Cherry', '#5A0E1C', '#E8DCC4', '#FF8FA8'], ['Sea glass', '#0E4A4A', '#D9B45A', '#9AF5E8'], ['Plum', '#3A1438', '#E2A23A', '#FFB0E8'], ['Mint', '#1E5A44', '#F1E6CF', '#FFE07A'], ['Tangerine', '#A8441A', '#1E2340', '#FFD08A'], ['Ivory', '#D8CFB8', '#7A1E24', '#FFC45A']],
    motion: 'Tilt the phone to slide your chip along the rail, and to nudge it a little as it falls. Flick the phone forward to let it go.', swing: s => swing(s),
    cpu: 'Against the computer, five chips each:', solo: 'By yourself, five chips for your best total', two: 'Two players, taking turns here', friend: true,
    extra: '<button type="button" data-do="race">Two players racing<small>Both chips at once, one from each end of the rail</small></button>', press: k => { if (k === 'race') { wantRace = true; U.start('two'); wantRace = false; } },
    colors: { pt1: '#FFF3E2', pt2: '#D8C2A8', pbg: '14,14,34', pac: '#FFC45A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points from five chips${t[0] >= S.best && t[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.plinko .pl small{font-variant-numeric:tabular-nums}.plinko .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.plinko .mn [data-do=race] small{display:block;font-weight:400;opacity:.75}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'plinko-base.jpg'), glow = G.texture(B + 'plinko-glow.jpg'), mask = G.texture(B + 'plinko-mask.jpg'), near = G.texture(B + 'plinko-near.jpg');
  // ---- the chips, turned like poker chips: rings of lacquer and cream on the face, a cream band round the edge; and a peg's glass cap
  const CREAM = [.90, .84, .70, .3], chip = c => { const C = [...c, .25], D = c.map(v => v * .55).concat(.3); return lathe([[0, -.007, C], [CR * .62, -.007, CREAM], [CR * .8, -.007, C], [CR, -.007, C], [CR, -.004, CREAM], [CR, .004, C], [CR, .007, C], [CR * .8, .007, CREAM], [CR * .62, .007, D], [CR * .5, .0075, C], [0, .0078]], 36); };
  const chipM = [G.mesh(chip([.62, .07, .06])), G.mesh(chip([.05, .30, .55])), G.mesh(chip([.80, .55, .10]))], capM = G.mesh(globe(2, [1, .96, .86, .2])), BQ = qAxis(1, 0, 0, H);
  let time = 0, acc = 0, flash = 0, shake = 0, beat = 0, quiet = 0, sinceKick = 9, lit = PEGS.map(() => [0, 0]), ring = [], drag = new Map(), waits = null, gots = [];
  const fresh = () => ({ phase: 'free', turn: 0, score: [0, 0], n: [0, 0], last: [[], []], chips: [], hold: [null, null], after: [0, 0], shift: 0, mul: VALS.map(() => null), race: false, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), win: [-1, 0] }), on = () => U && U.on();
  const best = k => +keep.get('plinko-best-' + k) || 0; S = fresh();
  const me = () => U.who[S.turn] || {}, two = () => U.who.length > 1, local = i => !(U.who[i] || {}).cpu && !(U.who[i] || {}).far, mine = i => U.on() && S.phase === 'play' && !U.open() && S.hold[i] && local(i);
  const vals = () => S.cl.trap ? TRAPS : VALS, worth = j => vals()[((j - S.shift) % 9 + 9) % 9];
  function bar() {
    if (!U.on()) return; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.last[i].join(' ') || '') : (S.last[i].slice(-2).map(v => (v > 0 ? '+' : '') + v).join(' ') + (S.last[i].length ? '  ·  ' : '') + `${CHIPS - S.n[i]} left`) + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : ''), on: two() && !S.race && i === S.turn && S.phase !== 'over' })));
    const h = S.race ? 'Left half: Player 1. Right half: Player 2. Slide along the rail and let go to drop.' : me().far ? `${me().name} is dropping.` : me().cpu ? '' : U.touch ? 'Slide your chip along the rail at the top, then let go to drop it.' : 'Drag the chip along the rail and let go, or use ← → and Space.';
    U.hint(S.phase !== 'play' || S.n[0] + S.n[1] > (S.race ? 1 : 0) ? '' : h);
  }
  const newChip = (i, seed) => ({ who: i, ph: 'hold', x: S.race ? (i ? XW - CR - .01 : -XW + CR + .01) : (S.hold[i] ? S.hold[i].x : 0), hx: null, z: ZR, vx: 0, vz: 0, a: R() * 6, w: 0, t: 0, seed: seed || (R() * 2147483647 | 0), r: null, rim: 1, think: null, chime: 0 });
  function deal(i) { if (S.n[i] >= CHIPS) return; const c = newChip(i); c.x = S.race ? c.x : S.chips.length ? 0 : c.x; S.hold[i] = c; bar(); }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), n: S.n.slice(), last: S.last.map(l => l.slice(-5)), over: S.phase === 'over' });
  function load(m) { S.turn = m.turn ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 9999)); S.n = m.n.map(v => clamp(v | 0, 0, CHIPS)); S.last = (m.last || [[], []]).map(l => l.map(v => v | 0)); S.ck = U.challenge; S.cl = CHL[U.ch()]; S.hold = [null, null]; S.phase = m.over ? 'over' : 'play'; if (!m.over) deal(S.turn); bar(); if (m.over) U.say(won(S.score), 3000, true); }
  function start() { S = fresh(); S.race = wantRace && U.mode === 'two' && !U.net; S.phase = 'play'; waits = null; gots = []; drag.clear(); if (S.race) { deal(0); deal(1); } else deal(0); bar(); if (U.net && o.send && !U.guest) o.send({ k: 'state', st: state() }); U.say(S.race ? 'Race!' : U.mode === 'two' && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); drag.clear(); waits = null; }
  /** let a held chip go: i whose, x where; from: it came from the other phone */
  function drop(i, x, seed, from) {
    const c = S.hold[i]; if (!c && !from) return; const k = c || newChip(i); if (seed) k.seed = seed; k.x = clamp(x, -XW + CR, XW - CR); k.ph = 'fall'; k.vx = 0; k.vz = 0; k.t = 0; k.r = rng(k.seed); S.hold[i] = null; S.chips.push(k);
    if (!from && U.net && o.send) o.send({ k: 'drop', i, x: k.x, seed: k.seed }); snd.wake(); snd.noise(.10, 900, .05, { type: 'bandpass', q: 2 }); snd.tone(.05, 1180, .05, { type: 'triangle', to: 880 }); U.hint('');
  }
  function ev(c, kind, i, v) {   // a strike: a note of the key for a peg, a soft knock for wood and brass
    const g = clamp(v / 1.6, 0, 1); if (g < .05) return;
    if (kind === 'peg') { const p = PEGS[i]; lit[i] = [1, c.who]; if (time - c.chime > .045) { c.chime = time; const n = (ROWS - 1 - p[2]) + (Math.round((p[0] + XW) / SP) % 3 === 0 ? 2 : 0); snd.tone(.022 + .045 * g, note(n), .45, { type: 'sine' }); snd.tone(.008 + .012 * g, note(n) * 2, .22, { type: 'triangle' }); } }
    else if (time - c.chime > .03) { c.chime = time; snd.noise(.05 + .08 * g, kind === 'floor' ? 260 : 520, .06, { type: 'lowpass', to: 120 }); }
  }
  function landed(c) {
    const j = clamp(Math.floor((c.x + XW) / SP), 0, 8); c.ph = 'in'; c.t = 0; c.slot = j;
    if (!U.on()) { const v = worth(j); S.score[0] = Math.max(0, S.score[0] + v) % 10000; show(c, v, 1); return; }
    if (U.net && !local(c.who)) { const g = gots.findIndex(m => m.i === c.who); if (g >= 0) { const m = gots.splice(g, 1)[0]; score(c, m.pts, m.x || 1); } else c.wait = true; return; }
    const v = worth(j), m = v > 0 && S.mul[j] ? S.mul[j].k : 1, pts = v * m; if (U.net && o.send) o.send({ k: 'got', i: c.who, pts, x: m }); score(c, pts, m);
  }
  function score(c, pts, m) { const i = c.who; c.wait = false; S.score[i] = Math.max(0, S.score[i] + pts); S.n[i]++; S.last[i].push(pts); show(c, pts, m); S.after[i] = 1.2; if (U.touch && navigator.vibrate && local(i) && !(U.who[i] || {}).cpu) navigator.vibrate(pts >= 50 ? [18, 30, 24] : pts < 0 ? 40 : 14); bar(); }
  function show(c, pts, m) {
    S.win = [c.slot, 1]; c.pts = pts; const up = U.on();
    if (pts < 0) { snd.tone(.10, 330, .5, { type: 'sine', to: 160 }); snd.tone(.05, 247, .5, { type: 'triangle', to: 124 }); if (up) U.say(`${pts}`, 1100); return; }
    const n = pts >= 100 ? 5 : pts >= 50 ? 4 : pts >= 25 ? 3 : 2; for (let k = 0; k < n; k++) snd.tone(.07, note(5 + [0, 2, 4, 5, 7][k]), .4, { at: .04 + k * .07, type: 'triangle' });
    if (m > 1) { flash = 1; [9, 10, 12].forEach((q, k) => snd.tone(.045, note(q), .35, { at: .4 + k * .06, type: 'sine' })); } else flash = Math.max(flash, pts >= 50 ? .6 : .25);
    if (up) U.say(m > 1 ? `×${m}  +${pts}` : `+${pts}`, 1100, pts >= 50 || m > 1);
  }
  function next(i) {   // a chip is in: the next one, the other player, or the end
    if (!U.on()) { if (S.n[0]++ >= CHIPS * 3) { S.n[0] = 0; S.score[0] = 0; } return; }
    if (U.guest) { if (waits) { const w = waits; waits = null; const sw = S.turn !== (w.turn ? 1 : 0); load(w); if (sw && !w.over) U.say(me().you ? 'Your turn' : me().name, 1000); } return; }
    if (S.race) { deal(i); if (S.n[0] >= CHIPS && S.n[1] >= CHIPS && !S.chips.length) end(); return; }
    const done = two() ? S.n[0] >= CHIPS && S.n[1] >= CHIPS : S.n[0] >= CHIPS; if (done) return end();
    const was = S.turn; if (two()) S.turn = S.n[0] > S.n[1] ? 1 : S.n[1] > S.n[0] ? 0 : 0; deal(S.turn); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (two() && S.turn !== was) U.say(me().you && U.net ? 'Your turn' : me().name, 900);
  }
  function end() {
    S.phase = 'over'; S.hold = [null, null]; if (!two() && S.score[0] > S.best) { S.best = S.score[0]; keep.set('plinko-best-' + S.ck, S.best); } bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() });
    if (two()) U.say(won(S.score), 2600, true); else U.say(`${S.score[0]}`, 1600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, two() ? 1700 : 900);
  }
  // ---- the computer: picks where to let go, slides there, lets go on a beat
  function think(c, m, dt) {
    const auto = !U.on(), lv = auto ? 'normal' : U.level; if (c.think == null) { c.think = auto ? 1.2 + R() * 1.4 : .7 + R() * .6;
      if (lv === 'easy') c.aim = (R() * 2 - 1) * (XW - CR); else { let bx = 0, bv = -1e9; for (let k = 0; k < 13; k++) { const x = -XW + CR + (2 * (XW - CR)) * k / 12, v = worth(trial(x, lv === 'hard' && R() < .45 ? c.seed : (R() * 1e9 | 0), S.cl)); if (v > bv) { bv = v; bx = x; } } c.aim = clamp(bx + (R() - .5) * (lv === 'hard' ? .004 : .05), -XW + CR, XW - CR); } }
    c.think -= dt; c.x = mix(c.x, c.aim, 1 - Math.exp(-dt * 3.5)); if (c.think > 0 || c.think > -.8 && !m.onKick) return; drop(c.who, c.x);
  }
  // ---- the song: kicks light slots, a drop shakes the board
  function music(m, dt) {
    sinceKick += dt; quiet += dt; let kick = m.onKick && sinceKick > .28; if (kick) sinceKick = 0; if (!kick && sinceKick > 1.6 && quiet > .6) { kick = true; quiet = 0; } if (m.onKick) quiet = 0; else if (kick) quiet = 0;
    for (let j = 0; j < 9; j++) if (S.mul[j] && (S.mul[j].t -= dt) <= 0) S.mul[j] = null;
    if (kick) { beat++; if (R() < S.cl.mult) { const j = R() * 9 | 0; if (worth(j) > 0) S.mul[j] = { k: R() < .15 ? 3 : 2, t: .95 + R() * .4 }; } if (S.cl.shift && beat % S.cl.shift === 0 && S.phase === 'play') { S.shift = (S.shift + 1) % 9; const nm = S.mul.slice(); for (let j = 0; j < 9; j++) S.mul[(j + 1) % 9] = nm[j]; snd.tone(.02, note(10), .06, { type: 'triangle' }); } }
    if (m.onDrop) { shake = 1; for (const c of S.chips) if (c.ph === 'fall') { c.vx += (c.r() - .5) * .9; c.vz += .35; } PEGS.forEach((p, i) => { lit[i] = [Math.max(lit[i][0], .7 * (1 - (Z0 - p[1]) / (ROWS * DZ) * .5)), lit[i][1]]; }); snd.noise(.18, 140, .5, { type: 'lowpass', to: 60 }); }
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); shake = Math.max(0, shake - dt * 1.6); S.win[1] = Math.max(0, S.win[1] - dt * .6); for (const l of lit) l[0] = Math.max(0, l[0] - dt * 2.2); music(m, dt);
    if (U.open() && U.on()) return;
    for (let i = 0; i < 2; i++) { if (S.after[i] > 0 && (S.after[i] -= dt) <= 0) next(i); const c = S.hold[i]; if (!c) continue; if (!U.on() || (U.who[i] || {}).cpu) think(c, m, dt); else if (c.hx != null) c.x = mix(c.x, c.hx, 1 - Math.exp(-dt * 22)); c.rim = Math.max(0, c.rim - dt * 2); }
    if (!U.on() && !S.hold[0] && !S.chips.length && S.after[0] <= 0) deal(0);
    acc = Math.min(acc + dt, .1); while (acc >= STEP) { acc -= STEP; const F = S.chips.filter(c => c.ph === 'fall');
      for (const c of F) if (move(c, STEP, S.cl, (k, i, v) => ev(c, k, i, v)) === 'in') landed(c);
      if (F.length > 1) for (let a = 0; a < F.length; a++) for (let b = a + 1; b < F.length; b++) { const p = F[a], q = F[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 0 && d < CR * 2) { const nx = dx / d, nz = dz / d, o2 = (CR * 2 - d) / 2; p.x -= nx * o2; p.z -= nz * o2; q.x += nx * o2; q.z += nz * o2; const rv = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz; if (rv < 0) { const j = -rv * .8; p.vx -= nx * j; p.vz -= nz * j; q.vx += nx * j; q.vz += nz * j; if (time - p.chime > .05) { p.chime = time; snd.tone(.04, 1500, .06, { type: 'triangle', to: 1100 }); } } } } }
    for (const c of S.chips) if (c.ph === 'in' && !c.wait) { c.t += dt; c.vx = 0; } S.chips = S.chips.filter(c => !(c.ph === 'in' && c.t > 1.1));
    if (U.guest && waits && !S.chips.length && S.after[0] <= 0 && S.after[1] <= 0) next(0);
  }
  // ---- the picture
  const pA = RM.pic(-.48, 0, .24), pB = RM.pic(.48, 0, 2.02), pL = RM.pic(.48, 0, 1.66), pC = RM.pic(0, 0, 1.0);
  function look(m) {
    const I = U.ins, up = U.on(), W = G.W, Hh = G.H, t = I.t + (up ? 66 : 4), b = I.b + (up ? 6 : 4), w = W - I.l - I.r, h = Hh - t - b; let s, cy;
    if (up) { const T = w > h * 1.2 ? pL : pB; s = Math.min(h / (T[1] - pA[1]), w / (pB[0] - pA[0])) * .98;   /* on a low screen the crown may go under the scores: the slots and pegs matter more */ s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)); const over = Math.max(0, s * (T[1] - pA[1]) - h); cy = t + h / 2 + s * (pA[1] + T[1]) / 2 - over / 2; }
    else { s = Math.min(w / 1.1, h / 1.3); cy = t + h * (h > w ? .42 : .5) + s * pC[1]; }
    s = Math.max(s, W / (2 * CAM.tx), Hh / (2 * CAM.ty)) * (1 + .003 * (m.kick || 0)); const k = shake * shake, jx = k * 7 * Math.sin(time * 47), jy = k * 4 * Math.sin(time * 61 + 1);
    RM.look(s, clamp(I.l + w / 2, W - s * CAM.tx, s * CAM.tx) + jx, clamp(cy, Hh - s * CAM.ty, s * CAM.ty) + jy, 0);
  }
  const SEG = [[0, 1, 1, 1], [1, 1, 1, .5], [1, .5, 1, 0], [0, 0, 1, 0], [0, .5, 0, 0], [0, 1, 0, .5], [0, .5, 1, .5]], GLY = { 0: '1111110', 1: '0110000', 2: '1101101', 3: '1111001', 4: '0110011', 5: '1011011', 6: '1011111', 7: '1110000', 8: '1111111', 9: '1111011', '-': '0000001', ' ': '0000000' };
  /** a word of lamp segments in slot window j, the way the score windows of the other booths are lit */
  function word(j, s, col, on) {
    const n = s.length, wd = n > 2 ? .012 : .016, gap = n > 2 ? .019 : .024, hg = .05, x0 = SX(j) - ((n - 1) * gap + wd) / 2, z0 = WZ - hg / 2 - .004, wp = Math.max(.7, RM.s * .0036 / G.at(SX(j), YC, WZ)[3]);
    [...s].forEach((ch, k) => { const x = x0 + k * gap; if (ch === 'x') { for (const [a, b, c2, d] of [[0, .62, 1, 0], [0, 0, 1, .62]]) { const p = G.at(x + a * wd, -.006, z0 + b * hg), q = G.at(x + c2 * wd, -.006, z0 + d * hg); G.line(p[0], p[1], q[0], q[1], wp, wp, col, on, 'line', 1); } return; }
      const g = GLY[ch] || GLY[' ']; SEG.forEach((e, i) => { const p = G.at(x + e[0] * wd, -.006, z0 + e[1] * hg), q = G.at(x + e[2] * wd, -.006, z0 + e[3] * hg), l = g[i] === '1'; G.line(p[0], p[1], q[0], q[1], wp, wp, l ? col : col.map(v => v * .16), l ? on : .45, 'line', l ? 1 : 0); }); });
  }
  function bezel(j, col, a) { const x0 = SX(j) - .036, x1 = SX(j) + .036, z0 = WZ - .055, z1 = WZ + .055, P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], wp = Math.max(1, RM.s * .0042 / G.at(SX(j), YC, WZ)[3]); for (let k = 0; k < 4; k++) { const p = G.at(P[k][0], -.009, P[k][1]), q = G.at(P[(k + 1) % 4][0], -.009, P[(k + 1) % 4][1]); G.line(p[0], p[1], q[0], q[1], wp, wp, col, a, 'line', 1); } }
  const chipOf = i => U.mode === 'cpu' && i === 1 ? 2 : !U.on() ? 2 : i ? 1 : 0;
  function drawChip(c) {
    const fade = c.ph === 'in' ? clamp(1 - (c.t - .7) / .4, 0, 1) : 1; if (fade <= 0) return; const z = c.ph === 'in' ? c.z - .02 * ease(clamp((c.t - .7) / .4, 0, 1)) : c.z;
    const q = G.at(c.x + .006, 0, z - .012), r = RM.s * CR * 1.08 / q[3]; G.spot(q[0], q[1], r, r, [0, 0, 0], .42 * fade, 'shade', 0); G.flush(); G.solid();
    G.draw(chipM[chipOf(c.who)], pose([c.x, YC, z], qMul(qAxis(0, 1, 0, c.a), BQ)), { shine: 1.1, al: fade < 1 ? fade : undefined });
  }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, g = .30 + .35 * k + .2 * (m.bass || 0) + .6 * flash + .5 * shake;
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .04 * k, nearTex: near, near: 1, X: NEAR });
    G.lights = [[0, -2.6, 3.1, 2, [4.8, 4.2, 3.5]], [0, -1.6, 1.0, 1.6, [1.6, 1.5, 1.35]], [-1.6, -.6, 2.6, 1, [1.4, .95, .6]], [1.6, -.6, 2.6, 1, [.8, .9, 1.3]], [0, -.3, .9, .5, [.9 * (1 + k), .7 * (1 + k), .45]]]; G.sky = [.22, .19, .2]; G.gnd = [.08, .06, .08];
    G.solid(); const TINT = [[1, .45, .16], [.30, .70, 1], [1, .78, .25]];
    PEGS.forEach((p, i) => { const l = lit[i][0]; if (l < .02) return; const c = TINT[chipOf(lit[i][1])], e = ease(l); G.draw(capM, pose([p[0], -.040, p[1]], [0, 0, 0, 1], .0096), { tint: c.map(v => mix(1, v, e)), emis: c.map(v => v * v * 1.1 * e), shine: .5 }); });
    for (const c of S.chips) drawChip(c); for (let i = 0; i < 2; i++) if (S.hold[i]) drawChip(S.hold[i]);
    for (let i = 0; i < 2; i++) { const c = S.hold[i]; if (!c || !mine(i)) continue; const q = G.at(c.x, YC, ZR), r = CR * RM.s / q[3] * (1.35 + .08 * Math.sin(time * 4)); G.spot(q[0], q[1], r, r, [1, .84, .5], .5, 'ring'); }
    const on = .85 + .15 * k, blink = Math.floor(time * 3.2) % 2;
    for (let j = 0; j < 9; j++) { const v = worth(j), mu = S.mul[j], hot = S.win[0] === j ? S.win[1] : 0;
      if (mu && blink) word(j, 'x' + mu.k, [1, .86, .42], on); else word(j, String(v), v < 0 ? [1, .16, .07] : mu ? [1, .86, .42] : [1, .52, .14], on);
      if (mu) bezel(j, [1, .80, .38], .55 + .35 * blink); if (hot > .02) bezel(j, [1, .9, .6], hot); }
    G.flush();
  }
  // ---- your hand: slide along the rail, let go to drop. Racing: the left half of the screen is Player 1's, the right Player 2's
  const cv = U.cv, railX = (x, y) => RM.hit(x, y, [0, 1, 0], YC)[0], lim = i => S.race ? (i ? [CR + .012, XW - CR] : [-XW + CR, -CR - .012]) : [-XW + CR, XW - CR];
  const whose = x => S.race ? (x < G.W / 2 ? 0 : 1) : S.turn;
  cv.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = U.spot(e), i = whose(x); if (!mine(i)) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); drag.set(e.pointerId, i); const c = S.hold[i], L = lim(i); c.hx = clamp(railX(x, y), L[0], L[1]); c.rim = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { const i = drag.get(e.pointerId); if (i == null) { if (e.pointerType === 'mouse') cv.style.cursor = mine(whose(U.spot(e)[0])) ? 'grab' : ''; return; } const c = S.hold[i]; if (!c || !mine(i)) return; const [x, y] = U.spot(e), L = lim(i), n = clamp(railX(x, y), L[0], L[1]); if (Math.abs(n - c.x) > .002) { if (Math.floor(n / .04) !== Math.floor(c.x / .04)) snd.tone(.012, 2400, .02, { type: 'triangle' }); } c.hx = n; });
  cv.addEventListener('pointerup', e => { const i = drag.get(e.pointerId); if (i == null) return; drag.delete(e.pointerId); const c = S.hold[i]; if (!c || !mine(i)) return; const [x, y] = U.spot(e), L = lim(i); c.x = clamp(railX(x, y), L[0], L[1]); c.hx = null; drop(i, c.x); });
  cv.addEventListener('pointercancel', e => { drag.delete(e.pointerId); });
  function key(e) {
    const k = e.key.toLowerCase(), P = S.race ? { a: [0, -1], d: [0, 1], s: [0, 0], w: [0, 0], arrowleft: [1, -1], arrowright: [1, 1], arrowdown: [1, 0], enter: [1, 0] } : { arrowleft: [S.turn, -1], arrowright: [S.turn, 1], a: [S.turn, -1], d: [S.turn, 1], ' ': [S.turn, 0], enter: [S.turn, 0], arrowdown: [S.turn, 0], s: [S.turn, 0] }, p = P[k];
    if (!p || !mine(p[0])) return false; const c = S.hold[p[0]], L = lim(p[0]); if (p[1]) { c.hx = clamp((c.hx == null ? c.x : c.hx) + p[1] * .02, L[0], L[1]); c.rim = 0; } else if (!e.repeat) { c.hx = null; drop(p[0], c.x); } return true;
  }
  // ---- motion: tilt slides the chip and leans on it a little as it falls; a flick lets it go
  function mo() { const M = U.motion; for (const c of S.chips) c.nud = 0; if (!M.on || !U.on() || S.race) return; const t = clamp(M.tilt[0] / 22, -1, 1), i = S.turn, h = S.hold[i]; if (h && mine(i) && !drag.size) h.hx = t * (XW - CR); for (const c of S.chips) if (c.ph === 'fall' && local(c.who)) c.nud = t * .55; }
  function swing() { const i = S.turn; if (S.race || !mine(i) || drag.size) return; const c = S.hold[i]; c.hx = null; drop(i, c.x); }
  return U.api({ T: { get S() { return S; }, drop, trial: (x, s) => trial(x, s, S.cl), worth }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); },
    hear(m) { if (m.k === 'drop' && U.who[m.i] && U.who[m.i].far) drop(m.i, +m.x || 0, m.seed | 0 || 1, true);
      else if (m.k === 'got' && U.who[m.i] && U.who[m.i].far) { const pts = clamp(m.pts | 0, -100, 300), c = S.chips.find(x => x.wait && x.who === m.i); if (c) score(c, pts, clamp(m.x | 0, 1, 3)); else gots.push({ i: m.i, pts, x: clamp(m.x | 0, 1, 3) }); }
      else if (m.k === 'state' && U.guest && m.st) { const busy = S.chips.length || S.after[0] > 0 || S.after[1] > 0; if (!busy || m.st.over && !S.chips.some(c => c.ph === 'fall')) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, move, trial, PEGS };
})();
if (typeof module !== 'undefined') module.exports = Plinko;
