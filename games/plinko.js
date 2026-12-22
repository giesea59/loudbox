'use strict';
/* Peg Drop: a tall board of brass pegs on a game-show stage. games/plinko-base.jpg is the rendered stage, plinko-glow.jpg its lights
   alone, plinko-near.jpg the board close up and sharp, plinko-mask.jpg where the colors you pick go. The chips, the pegs that light
   when a chip strikes them and the numbers in the slot windows are live. Slide your chip along the rail at the top and let it go; it
   finds its own way down through the pegs into one of nine slots. Each peg rings a note of one key as it is struck. On the kick of the
   song a slot may light up and double what it is worth while it is lit; a drop in the song shakes the board. Five chips a round.
   Alone, against the computer, two people taking turns, two people racing (both chips at once, one from each end), or a friend on
   their phone. Four odd modes on the same board: a chip in every slot, chips that fall up, pegs that keep your color, and a pail to
   catch the gold in. Needs games/parlor.js. x right, z up, the board's face is y = 0, the camera at -y; meters, as in
   loudbox-2/games3d/plinko.py. The chips move in the board's own plane (x, z). */
const Plinko = (() => {
const { clamp, mix, ease, pose, qMul, qAxis, lathe, globe, crate, join, table, room, V } = Parlor, R = Math.random, H = Math.PI / 2;
const XW = .36, SP = .08, ROWS = 12, Z0 = 1.46, DZ = .068, ZF = .42, ZD = .60, ZR = 1.56, PR = .0095, CR = .026, YC = -.03, DR = .0045, WZ = .335, STEP = 1 / 600;
let CHIPS = 5;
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
  c.vz -= GZ * (c.g || 1) * h; c.vx += (c.nud || 0) * h; c.vx *= 1 - .08 * h; c.x += c.vx * h; c.z += c.vz * h; c.t += h; c.a += c.w * h;
  const hit = (px, pz, r, kind, i) => { const dx = c.x - px, dz = c.z - pz, rr = CR + r, d2 = dx * dx + dz * dz; if (d2 >= rr * rr) return; const d = Math.sqrt(d2) || 1e-6, nx = dx / d, nz = dz / d; c.x = px + nx * rr; c.z = pz + nz * rr; const vn = c.vx * nx + c.vz * nz; if (vn >= 0) return; const tx = -nz, tz = nx; let vt = (c.vx * tx + c.vz * tz) * .9; vt += (c.r() - .5) * L.jit * .5 * Math.min(1.2, -vn) + (Math.abs(vt) < .05 ? (c.r() < .5 ? -.06 : .06) : 0); const v2 = -vn * L.e; c.vx = nx * v2 + tx * vt; c.vz = nz * v2 + tz * vt; c.w = -vt / CR; ev(kind, i, -vn); };
  for (let i = 0; i < PEGS.length; i++) { const p = PEGS[i]; if (Math.abs(p[1] - c.z) < .05 && Math.abs(p[0] - c.x) < .05) hit(p[0], p[1], PR, 'peg', i); }
  if (c.z < ZD + CR + .01) for (let i = 0; i < DIVS.length; i++) { const x = DIVS[i]; if (Math.abs(x - c.x) < .04) hit(x, clamp(c.z, ZF, ZD), i >= 0 && c.z > ZD ? PR * .9 : DR, 'div', i); }
  if (c.x < -XW + CR) { c.x = -XW + CR; if (c.vx < 0) { ev('wall', 0, -c.vx); c.vx = -c.vx * L.e; } } else if (c.x > XW - CR) { c.x = XW - CR; if (c.vx > 0) { ev('wall', 0, c.vx); c.vx = -c.vx * L.e; } }
  if (c.z < ZF + CR) { c.z = ZF + CR; if (c.vz < 0) { if (c.vz < -.25) ev('floor', 0, -c.vz); c.vz = -c.vz * L.e * .4; c.vx *= .6; c.w *= .6; } }
  if (c.g != null) { if (c.z > ZR) { c.z = ZR; if (c.vz > 0) c.vz *= -.3; } if (c.g < 0) { if (c.zu == null || c.z > c.zu + .012 || c.z > ZR - .004) { c.zu = c.z; c.su = 0; } else if ((c.su += h) > .16) { c.su = 0; c.zu = c.z - .02; c.vx = (Math.abs(c.nud || 0) > .1 ? Math.sign(c.nud) : c.r() < .5 ? -1 : 1) * (.35 + .2 * c.r()); c.vz = -.22; } c.zk = c.z; c.st = 0; } else c.zu = null; }   /* falling up: the rail is the ceiling */
  if (c.z < ZD - .02) { c.low = (c.low || 0) + h; if (c.z < ZF + CR + .003 && Math.abs(c.vz) < .12 && Math.abs(c.vx) < .12 || c.low > 1.6) return 'in'; }
  if (c.zk == null || c.z < c.zk - .012) { c.zk = c.z; c.st = 0; } else if (c.z > ZD && (c.st += h) > .3) { c.st = 0; c.zk = c.z; c.vx = (c.x > 0 ? -1 : 1) * (.45 + .2 * c.r()); c.vz = .35; }   /* wedged against the wall or balanced on a peg: a little shove, toward the middle */
  return '';
}
/** where a chip let go at x would come to rest, with this seed: for the computer's aim */
function trial(x, seed, L) { const c = { x, z: ZR, vx: 0, vz: 0, t: 0, a: 0, w: 0, r: rng(seed) }; for (let i = 0; i < 9000; i++) if (move(c, STEP, L, () => {}) === 'in') break; return clamp(Math.floor((c.x + XW) / SP), 0, 8); }

const MODES = [['plinko', 'Peg drop', 'Five chips, nine slots. Some slots double on the beat'], ['race', 'All nine slots', 'Everyone drops at once. First with a chip in every slot', 'here'], ['up', 'Fall up', 'Hold, and the chip falls up. Get the stars before it lands', 'here'], ['paint', 'Paint the pegs', 'Every peg you touch turns your color. The most pegs wins'], ['catch', 'Catch the gold', 'Slide a pail along under the pegs. Mind the iron', 'here']];
const HOW = { goal: 'Pick a place on the rail and let your chip go. It bounces down through the pegs into a slot. The most points from five chips wins.',
  keys: [['← → or A D', 'Slide the chip, or your pail'], ['Space or ↓', 'Drop it'], ['Space', 'Hold to fall up, in Fall up. The arrows lean it']],
  mouse: [['Move', 'The chip, or your pail, follows'], ['Click', 'Drop it'], ['Hold', 'In Fall up: up, and toward the mouse']],
  touch: [['Slide', 'Move your chip along the rail, or your pail', 'drag'], ['Let go', 'Drop it', 'tap'], ['Hold', 'In Fall up: up, and toward your finger', 'hold']],
  two: { keys: [['A D', 'Player 1 slides, when both play at once'], ['S', 'Player 1 drops'], ['← →', 'Player 2 slides'], ['↓', 'Player 2 drops']], touch: [['Left half', 'Player 1, when both play at once', 'drag'], ['Right half', 'Player 2', 'drag']] },
  tips: ['A slot that lights up doubles while it is lit. The chip takes about three seconds to get down.', 'A chip wanders two or three slots on its way down. The middle of the rail has the best chance of the 75, the ends of a 50.', 'On Hard and Pro the numbers slide along. Aim for where 75 will be, not where it is.', 'In All nine slots you can have three chips on the way at once.'] };
function create(o) {
  let S = null, wantRace = false; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'plinko', short: q => { CHIPS = q ? 3 : 5; }, name: 'Peg drop', modes: MODES, how: HOW, practice: 'Practice, no limit', pad: { 12: 'w', 13: 's', 14: 'a', 15: 'd' }, pad2: { 0: 'ArrowDown', 1: 'ArrowDown', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' }, up: e => { const k = e.key.toLowerCase(); held.delete(k); if (S && S.upk === k) { S.upk = ''; S.up = false; } }, challenge: 'Easy pegs are gentle and the chip goes about where you aim it; Hard ones are livelier, and the slot values slide along on the beat; Pro also has two slots that take points away.', onChallenge: () => { if (S && S.phase !== 'play') S.cl = CHL[U.ch()]; bar(); },
    looksTitle: 'Board colors', looks: [['Studio', '#13235A', '#9E1B26', '#FFC45A'], ['Midnight', '#0C0F1E', '#C9A14A', '#FFE29A'], ['Cherry', '#5A0E1C', '#E8DCC4', '#FF8FA8'], ['Sea glass', '#0E4A4A', '#D9B45A', '#9AF5E8'], ['Plum', '#3A1438', '#E2A23A', '#FFB0E8'], ['Mint', '#1E5A44', '#F1E6CF', '#FFE07A'], ['Tangerine', '#A8441A', '#1E2340', '#FFD08A'], ['Ivory', '#D8CFB8', '#7A1E24', '#FFC45A']],
    motion: 'Tilt the phone to slide your chip along the rail, and to nudge it a little as it falls. Flick the phone forward to let it go.', swing: s => swing(s),
    cpu: 'Against the computer:', solo: 'By yourself, for your best', two: 'Two players here', friend: true,
    extra: '<button type="button" data-do="race">Two players racing<small>Peg drop with both chips at once, one from each end</small></button>', press: k => { if (k === 'race') { const m = U.mod; U.mod = 'plinko'; wantRace = true; U.start('two'); wantRace = false; U.mod = m; } },
    colors: { pt1: '#FFF3E2', pt2: '#D8C2A8', pbg: '14,14,34', pac: '#FFC45A', pon: '#1A1206' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (odd() && U.who.length < 2) return oddNote(); const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points from five chips${S.rec ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.plinko .pl small{font-variant-numeric:tabular-nums}.plinko .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.plinko .mn [data-do=race] small{display:block;font-weight:400;opacity:.75}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'plinko-base.jpg'), glow = G.texture(B + 'plinko-glow.jpg'), mask = G.texture(B + 'plinko-mask.jpg'), near = G.texture(B + 'plinko-near.jpg');
  const skin = (nu, nv, f, c) => { const o = { a: [], n: [], c: [], i: [] }, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = V.norm(V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, v + e), f(u, v - e)))); o.a.push(...p); o.n.push(...n); o.c.push(...c(u, v, p)); if (i < nu && j < nv) { const b = j * (nu + 1) + i; o.i.push(b, b + 1, b + nu + 1, b + nu + 1, b + 1, b + nu + 2); } } return o; };
  /* a poker chip: a rolled rim, eight cream inlays let into it, a groove, and a star struck in the middle; and a peg's glass cap */
  const CREAM = [.52, .46, .34, .28], sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, starR = (x, y) => { const a = Math.atan2(x, y), k = Math.PI / 5, q = Math.abs(((a % (2 * k)) + 3 * k) % (2 * k) - k), r = Math.hypot(x, y); return r * (Math.cos(q) + .62 * Math.sin(q) * 1.9) ; };
  const chip = c => { const C = [...c, .16], D = c.map(v => v * .5).concat(.24), L = c.map(v => Math.min(1, v * 1.5 + .02)).concat(.14), hi = (r, a) => .0062 + .0016 * sm(.70, .78, r) * (1 - sm(.93, 1, r) * 2.2) - .0011 * sm(.60, .63, r) * (1 - sm(.66, .69, r)) - .0010 * (1 - sm(.50, .55, r)) + .0016 * (1 - sm(.36, .42, starR(Math.sin(a) * r, Math.cos(a) * r)));
    const inl = a => { const q = ((a / 6.2832 * 8) % 1 + 1) % 1; return Math.abs(q - .5) < .17; };
    return join(skin(112, 30, (u, v) => { const a = u * 6.2832, r = Math.max(.001, v); return [Math.sin(a) * r * CR, Math.cos(a) * r * CR, hi(r, a)]; }, (u, v) => { const a = u * 6.2832; return v > .69 ? inl(a) ? CREAM : C : v > .60 ? D : v > .56 ? CREAM : starR(Math.sin(a) * v, Math.cos(a) * v) < .40 ? CREAM : L; }), skin(112, 2, (u, v) => { const a = u * 6.2832; return [Math.sin(a) * CR, Math.cos(a) * CR, .0045 - .0115 * v]; }, u => inl(u * 6.2832) ? CREAM : C)); };
  const chipM = [[.36, .022, .020], [.018, .125, .33], [.42, .235, .022]].map(c => G.mesh(chip(c)));
  const capM = G.mesh(globe(2, [1, .96, .86, .2])), BQ = qAxis(1, 0, 0, H);
  // ---- for the odd modes: a cut brass star, an iron weight, a pail on a rod for each player
  const shift = (m, x, y, z) => { for (let i = 0; i < m.a.length; i += 3) { m.a[i] += x; m.a[i + 1] += y; m.a[i + 2] += z; } return m; };
  const starM = (() => { const o = { a: [], n: [], c: [], i: [] }, P = [...Array(10)].map((_, k) => { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .0088 : .0205; return [Math.cos(a) * r, Math.sin(a) * r]; }), tri = (a, b, c, col) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), q = o.a.length / 3; for (const p of [a, b, c]) { o.a.push(...p); o.n.push(...n); o.c.push(...col, .14); } o.i.push(q, q + 1, q + 2); };
    for (let k = 0; k < 10; k++) { const p = P[k], q = P[(k + 1) % 10], c = k % 2 ? [.62, .37, .05] : [.50, .28, .03]; tri([0, -.0085, 0], [p[0], -.0015, p[1]], [q[0], -.0015, q[1]], c); tri([p[0], -.0015, p[1]], [p[0], .003, p[1]], [q[0], -.0015, q[1]], [.34, .19, .03]); tri([q[0], -.0015, q[1]], [p[0], .003, p[1]], [q[0], .003, q[1]], [.34, .19, .03]); } return G.mesh(o); })();
  const IRON = [.024, .026, .031, .26], ironM = G.mesh(join(shift(skin(26, 16, (u, v) => { const a = u * 6.2832, b = (v - .5) * 3.1416, r = Math.max(1e-4, Math.cos(b)) * .0225; return [Math.cos(a) * r, Math.sin(a) * r, Math.max(-.0185, Math.sin(b) * .0225)]; }, () => IRON), 0, 0, -.004), skin(22, 8, (u, v) => { const a = mix(-.35, Math.PI + .35, u), b = v * 6.2832, r = .0125 + .0040 * Math.cos(b); return [Math.cos(a) * r, .0040 * Math.sin(b), .0185 + Math.sin(a) * r * .95]; }, () => IRON)));
  const LAC = [[.27, .016, .014], [.014, .095, .26], [.30, .165, .014]], HP = [.33, .20, .05, .12], pail = c => { const C = [...c, .22], I = c.map(v => v * .35).concat(.6); return join(lathe([[0, 0, C], [.030, 0, C], [.0315, .003, HP], [.0325, .009, HP], [.0318, .010, C], [.0372, .037, C], [.0384, .038, HP], [.0392, .044, HP], [.0384, .045, C], [.0400, .0515, C], [.0412, .053, HP], [.0406, .056, HP], [.0388, .055, HP], [.0382, .050, I], [.0300, .006, I], [0, .005, I]], 40), crate(.006, .016, .0035, HP, [0, 0, -.003])); }, pailM = LAC.map(c => G.mesh(pail(c)));
  const rodM = G.mesh(join(skin(10, 14, (u, v) => { const b = v * 6.2832; return [(u * 2 - 1) * (XW - .004), Math.cos(b) * .0040, Math.sin(b) * .0040]; }, () => [.24, .15, .04, .14]), ...[-1, 1].map(s => crate(.006, .012, .010, HP, [s * (XW - .006), .006, 0]))));
  const held = new Set(); let fx = [], time = 0, acc = 0, flash = 0, shake = 0, beat = 0, quiet = 0, sinceKick = 9, lit = PEGS.map(() => [0, 0]), ring = [], drag = new Map(), waits = null, gots = [];
  const md = () => on() ? U.run : 'plinko', odd = () => md() !== 'plinko', nC = () => U.free || md() === 'race' ? 1e9 : md() === 'up' ? 3 : CHIPS, both = () => S.race || md() === 'catch', sep = () => both() && U.mode === 'two';   /* sep: two people at once, each with their own keys and their own half */
  const fresh = () => ({ own: PEGS.map(() => 0), pop: PEGS.map(() => 0), fill: [Array(9).fill(0), Array(9).fill(0)], star: [], tank: 0, up: false, upk: '', upP: null, upN: 0, got: 0, tried: 0, miss: 0, long: 0, el: 0, kq: 0, wave: null, took: 0, cup: [], rt: 0, pour: 0, left: 45, rd: [.4, .4], cpT: 0, hum: 0, rec: false, phase: 'free', turn: 0, score: [0, 0], n: [0, 0], last: [[], []], chips: [], hold: [null, null], after: [0, 0], shift: 0, mul: VALS.map(() => null), race: false, cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: best(on() ? U.challenge : 'normal'), win: [-1, 0] }), on = () => U && U.on();
  const bk = k => 'plinko-best-' + (odd() ? md() + '-' : '') + k, best = k => +keep.get(bk(k)) || 0; S = fresh();
  const me = () => U.who[S.turn] || {}, two = () => U.who.length > 1, local = i => !(U.who[i] || {}).cpu && !(U.who[i] || {}).far, mine = i => U.on() && S.phase === 'play' && !U.open() && S.hold[i] && local(i);
  const vals = () => S.cl.trap ? TRAPS : VALS, worth = j => vals()[((j - S.shift) % 9 + 9) % 9];
  function bar() {
    if (!U.on()) return; if (odd()) return oddBar(); if (U.free) { const l = S.last[0]; U.bar([{ name: U.who[0].name, big: S.score[0], small: `${S.n[0]} ${S.n[0] === 1 ? 'chip' : 'chips'}${l.length ? ` · ${Math.round(S.score[0] / S.n[0])} a chip · best ${S.long}` : ''}` }]); return hint(); } U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? (S.last[i].join(' ') || '') : (S.last[i].slice(-2).map(v => (v > 0 ? '+' : '') + v).join(' ') + (S.last[i].length ? '  ·  ' : '') + `${CHIPS - S.n[i]} left`) + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : ''), on: two() && !S.race && i === S.turn && S.phase !== 'over' })));
    hint();
  }
  function hint() {
    const h = S.race ? (U.touch ? 'Left half: Player 1. Right half: Player 2. Slide along the rail and let go to drop.' : 'Player 1: A, D, and S to drop. Player 2: the arrows, down to drop.') : me().far ? `${me().name} is dropping.` : me().cpu ? '' : U.touch ? 'Slide your chip along the rail at the top, then let go to drop it.' : 'Move the chip along the rail and click to drop it, or use the arrows and Space.';
    U.hint(S.phase !== 'play' || S.n[0] + S.n[1] > (S.race ? 1 : 0) ? '' : h);
  }
  const newChip = (i, seed) => ({ who: i, ph: 'hold', x: S.race && odd() ? S.lx && S.lx[i] != null ? S.lx[i] : i ? .12 : U.who.length < 2 ? 0 : -.12 : S.race ? (i ? XW - CR - .01 : -XW + CR + .01) : (S.hold[i] ? S.hold[i].x : 0), hx: null, z: ZR, vx: 0, vz: 0, a: R() * 6, w: 0, t: 0, seed: seed || (R() * 2147483647 | 0), r: null, rim: 1, think: null, chime: 0 });
  function deal(i) { if (S.n[i] >= nC()) return; if (md() === 'up') stars(); const c = newChip(i); c.x = S.race ? c.x : S.chips.length ? 0 : c.x; S.hold[i] = c; bar(); }
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), n: S.n.slice(), last: S.last.map(l => l.slice(-5)), ...(md() === 'paint' ? { own: S.own.join('') } : {}), over: S.phase === 'over' });
  function load(m) { if (typeof m.own === 'string') S.own = PEGS.map((p, i) => clamp(m.own[i] | 0, 0, 2)); S.wave = null; S.took = 0; S.turn = m.turn ? 1 : 0; S.score = m.score.map(v => clamp(v | 0, 0, 9999)); S.n = m.n.map(v => clamp(v | 0, 0, CHIPS)); S.last = (m.last || [[], []]).map(l => l.map(v => v | 0)); S.ck = U.challenge; S.cl = CHL[U.ch()]; S.hold = [null, null]; S.phase = m.over ? 'over' : 'play'; if (!m.over) deal(S.turn); bar(); if (m.over) U.say(won(S.score), 3000, true); }
  function start() { S = fresh(); S.race = wantRace && U.mode === 'two' && !U.net; S.phase = 'play'; waits = null; gots = []; fx = []; held.clear(); drag.clear(); if (odd()) oddStart(); else if (S.race) { deal(0); deal(1); } else deal(0); bar(); if (U.net && o.send && !U.guest) o.send({ k: 'state', st: state() }); U.say(odd() ? U.modeName() : S.race ? 'Race!' : U.mode === 'two' && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); fx = []; held.clear(); drag.clear(); waits = null; }
  /** let a held chip go: i whose, x where; from: it came from the other phone */
  function drop(i, x, seed, from) {
    const c = S.hold[i]; if (!c && !from) return; const k = c || newChip(i); if (seed) k.seed = seed; k.x = clamp(x, -XW + CR, XW - CR); k.ph = 'fall'; k.vx = 0; k.vz = 0; k.t = 0; k.r = rng(k.seed); (S.lx = S.lx || [])[i] = k.x; S.hold[i] = null; S.chips.push(k);
    if (!from && U.net && o.send) o.send({ k: 'drop', i, x: k.x, seed: k.seed }); snd.wake(); snd.noise(.10, 900, .05, { type: 'bandpass', q: 2 }); snd.tone(.05, 1180, .05, { type: 'triangle', to: 880 }); if (md() === 'up') bar(); else if (!odd()) U.hint('');
  }
  function ev(c, kind, i, v) {   // a strike: a note of the key for a peg, a soft knock for wood and brass
    const g = clamp(v / 1.6, 0, 1); if (g < .05) return;
    if (kind === 'peg') { const p = PEGS[i]; lit[i] = [1, c.who]; if (md() === 'paint' && c.who < 2 && own(i, c.who)) { S.took++; bar(); } if (time - c.chime > .045) { c.chime = time; const n = (ROWS - 1 - p[2]) + (Math.round((p[0] + XW) / SP) % 3 === 0 ? 2 : 0); snd.tone(.022 + .045 * g, note(n), .45, { type: 'sine' }); snd.tone(.008 + .012 * g, note(n) * 2, .22, { type: 'triangle' }); } }
    else if (time - c.chime > .03) { c.chime = time; snd.noise(.05 + .08 * g, kind === 'floor' ? 260 : 520, .06, { type: 'lowpass', to: 120 }); }
  }
  function landed(c) {
    const j = clamp(Math.floor((c.x + XW) / SP), 0, 8); c.ph = 'in'; c.t = 0; c.slot = j; if (odd()) { if (md() === 'catch' && c.kind !== 'iron') { S.miss++; if (U.who.length < 2 && S.cup[0]) S.cup[0].run = 0; if (U.free) bar(); } return oddLanded(c, j); }
    if (!U.on()) { const v = worth(j); S.score[0] = Math.max(0, S.score[0] + v) % 10000; show(c, v, 1); return; }
    if (U.net && !local(c.who)) { const g = gots.findIndex(m => m.i === c.who); if (g >= 0) { const m = gots.splice(g, 1)[0]; score(c, m.pts, m.x || 1); } else c.wait = true; return; }
    const v = worth(j), m = v > 0 && S.mul[j] ? S.mul[j].k : 1, pts = v * m; if (U.net && o.send) o.send({ k: 'got', i: c.who, pts, x: m }); score(c, pts, m);
  }
  function score(c, pts, m) { const i = c.who; c.wait = false; S.score[i] = Math.max(0, S.score[i] + pts); S.n[i]++; S.last[i].push(pts); if (!odd()) S.long = Math.max(S.long, pts); show(c, pts, m); S.after[i] = 1.2; if (U.touch && navigator.vibrate && local(i) && !(U.who[i] || {}).cpu) navigator.vibrate(pts >= 50 ? [18, 30, 24] : pts < 0 ? 40 : 14); bar(); }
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
    if (S.race) { deal(i); if (S.n[0] >= CHIPS && S.n[1] >= CHIPS && !S.chips.length) end(); return; } const CHIPS_ = nC();
    const done = two() ? S.n[0] >= CHIPS_ && S.n[1] >= CHIPS_ : S.n[0] >= CHIPS_; if (done) return end();
    const was = S.turn; if (two()) S.turn = S.n[0] > S.n[1] ? 1 : S.n[1] > S.n[0] ? 0 : 0; deal(S.turn); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (two() && S.turn !== was) U.say(me().you && U.net ? 'Your turn' : me().name, 900);
  }
  function end() {
    S.phase = 'over'; S.up = false; S.hold = [null, null]; const quick = md() === 'race' && !two(); if (quick) S.score[0] = Math.max(1, Math.round(S.el)); if (!two() && (quick ? !S.best || S.score[0] < S.best : S.score[0] > S.best)) { S.best = S.score[0]; S.rec = true; keep.set(bk(S.ck), S.best); } bar(); if (U.net && !U.guest && o.send) o.send({ k: 'state', st: state() });
    if (two()) U.say(won(S.score), 2600, true); else U.say(quick ? clockS(S.score[0]) : `${S.score[0]}`, 1600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, two() ? 1700 : 900);
  }
  // ---- the computer: picks where to let go, slides there, lets go on a beat
  function think(c, m, dt) {
    const auto = !U.on(), lv = auto ? 'normal' : U.level; if (c.think == null) { c.think = auto ? 1.2 + R() * 1.4 : .7 + R() * .6;
      if (lv === 'easy') c.aim = (R() * 2 - 1) * (XW - CR); else { let bx = 0, bv = -1e9; for (let k = 0; k < 13; k++) { const x = -XW + CR + (2 * (XW - CR)) * k / 12, sd = lv === 'hard' && R() < .45 ? c.seed : (R() * 1e9 | 0), v = odd() ? oddWorth(x, sd, c.who) + R() * .01 : worth(trial(x, sd, S.cl)); if (v > bv) { bv = v; bx = x; } } c.aim = clamp(bx + (R() - .5) * (lv === 'hard' ? .004 : .05), -XW + CR, XW - CR); } }
    c.think -= dt; c.x = mix(c.x, c.aim, 1 - Math.exp(-dt * 3.5)); if (c.think > 0 || c.think > -.8 && !m.onKick) return; drop(c.who, c.x);
  }
  // ---- the odd modes. race: a chip in every slot, both players at once. up: hold and the chip falls up, after the stars. paint: a peg you touch is yours. catch: a pail each, and chips raining down on the beat
  const lvl = () => Math.max(0, ['easy', 'normal', 'hard'].indexOf(U.level)), clockS = v => `${Math.floor(v / 60)}:${String(Math.ceil(v) % 60).padStart(2, '0')}`, tagP = i => i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', hue = i => [[1, .30, .14], [.28, .62, 1], [1, .78, .25]][chipOf(i)];
  const count = i => S.own.reduce((n, v) => n + (v === i + 1 ? 1 : 0), 0), col = j => PEGS.map((p, i) => i).filter(i => Math.abs(PEGS[i][0] - SX(j)) < .01), tankOf = c => [3.8, 3.2, 2.6, 2.1][c], flying = i => S.chips.filter(c => c.ph === 'fall' && c.who === i).length, CZ = .607, CTOP = CZ + .055, CW = .037;
  const rainT = () => S.left < 12 && !U.free ? .5 : 1;
  function oddBar() {
    const m = md(), end = S.phase === 'over', n = U.who.length; U.bar(U.who.map((w, i) => { const now = i === S.turn, left = U.free ? '' : `${nC() - S.n[i]} left`; let small = '';
      if (m === 'race') small = end ? (n < 2 ? 'Seconds' : 'Slots filled') : `${S.n[i]} ${S.n[i] === 1 ? 'chip' : 'chips'}${n < 2 ? ` · ${clockS(S.el)}${S.best && !U.free ? ` · best ${clockS(S.best)}` : ''}` : ' · all nine wins'}`;
      if (m === 'up') small = end ? 'Fall up' : U.free ? `${S.got} of ${S.tried} stars${S.long ? ` · most with one chip ${S.long}` : ''}` : now ? `${left}${S.best && n < 2 ? ` · best ${S.best}` : ''}` : S.n[i] >= nC() ? 'Done' : 'Next';
      if (m === 'paint') small = end ? 'Pegs' : `${left || S.n[i] + ' chips'}${n < 2 ? ` · of ${PEGS.length} pegs${S.best && !U.free ? ` · best ${S.best}` : ''}` : ''}`;
      if (m === 'catch') small = end ? 'Catch the gold' : U.free ? `${S.got} caught, ${S.miss} missed · longest run ${S.long}` : `${clockS(S.left)}${S.best && n < 2 ? ` · best ${S.best}` : ''}`;
      return { name: w.name, big: S.score[i], small: small + (end ? '' : tagP(i)), on: n > 1 && !both() && now && !end }; }));
    const T = U.touch, s2 = sep(); U.hint(S.phase !== 'play' || S.el > 9 || !both() && !local(S.turn) ? '' : { race: s2 ? (T ? 'Start on your own half of the screen. Slide, and let go to drop.' : 'Left: A, D, and S to drop. Right: the arrows, down to drop.') : `${T ? 'Slide and let go' : 'Move and click, or arrows and Space'}. Every slot needs a chip, and you needn’t wait for the last one.`,
      up: S.hold[S.turn] ? `${T ? 'Slide and let go' : 'Move and click, or arrows and Space'} to drop.` : `${T ? 'Hold beside the chip and it falls up, toward your finger' : 'Hold the button and it falls up, toward the mouse. Or hold Space, with the arrows'}. The ring is how much is left.`, paint: `${T ? 'Slide and let go' : 'Move and click, or arrows and Space'}. The windows say how many pegs you’d win by landing there.`,
      catch: s2 ? (T ? 'One finger each. Slide your pail under the gold.' : 'Left: A and D. Right: the arrows. Get under the gold.') : `${T ? 'Slide' : 'Move the mouse, or hold the arrows,'} to get your pail under the gold. Mind the iron.` }[m]);
  }
  function oddStart() { const m = md(); if (m === 'race') { S.race = true; U.who.forEach((w, i) => deal(i)); } if (m === 'catch') { S.cup = U.who.map((w, i) => ({ x: U.who.length < 2 ? 0 : i ? .17 : -.17, v: 0, hx: null, sq: 0, sv: 0, lean: 0, stun: 0, run: 0 })); S.rt = .5; } if (m === 'paint' || m === 'up') deal(0); }
  function stars() { S.star = []; S.tank = tankOf(U.ch()); S.upN = 0; S.up = false; const used = new Set(); let g = 0; while (S.star.length < 8 && g++ < 300) { const r = 1 + (R() * 10 | 0), k = R() * (r % 2 ? 7 : 8) | 0, x = (r % 2 ? -XW + SP * 1.5 : -XW + SP) + SP * k, id = r + ':' + k; if (used.has(id) || [...used].some(u => { const [a, b] = u.split(':').map(Number); return Math.abs(a - r) < 2 && Math.abs(b - k) < 2; })) continue; used.add(id); S.star.push({ x, z: Z0 - r * DZ, a: R() * 6, t: 0, got: 0 }); } S.tried += S.star.length; }
  /** a chip has come to rest in slot j */
  function oddLanded(c, j) {
    const m = md(), i = c.who; if (m === 'catch') return;
    if (m === 'race') { S.n[i]++; if (S.fill[i][j]) { bar(); return; } S.fill[i][j] = 1; S.score[i]++; S.win = [j, 1]; for (let k = 0; k < 3; k++) snd.tone(.06, note(3 + S.score[i] + k * 2), .3, { at: k * .06, type: 'triangle' }); if (!U.who[i].cpu && U.touch && navigator.vibrate) navigator.vibrate(12); bar();
      if (S.score[i] === 8) U.say(U.who.length < 2 || U.who[i].you ? 'One to go' : `${U.who[i].name}: one to go`, 900); if (S.score[i] >= 9) { flash = 1; if (U.free) { S.fill[0].fill(0); S.score[0] = 0; U.say(`All nine, ${Math.round(S.el)} seconds`, 1500, true); S.el = 0; S.n[0] = 0; bar(); } else { S.hold = [null, null]; end(); } } return; }
    if (m === 'up') { const v = worth(j); S.up = false; S.long = Math.max(S.long, S.upN); score(c, v, 1); if (S.upN) U.say(`${S.upN === S.star.length ? 'Every star' : `${S.upN} ${S.upN === 1 ? 'star' : 'stars'}`}, and ${v} for the slot`, 1300); return; }
    c.wait = false; S.n[i]++; S.win = [j, 1]; const l = col(j).filter(p => S.own[p] !== i + 1).sort((a, b) => PEGS[a][1] - PEGS[b][1]); S.wave = { i, l, t: 0, n: l.length }; S.after[i] = 1.2 + l.length * .07; const g = S.took; S.took = 0; U.say(`${g + l.length} ${g + l.length === 1 ? 'peg' : 'pegs'}`, 1100); bar();
  }
  function own(p, i) { if (S.own[p] === i + 1) return false; S.own[p] = i + 1; for (let k = 0; k < 2; k++) S.score[k] = U.who[k] ? count(k) : 0; S.pop[p] = 1; return true; }
  /** the pegs kick: a chip near one is thrown off it, a little upward */
  function bump(c) { let b = -1, bd = .085; PEGS.forEach((p, i) => { const d = Math.hypot(p[0] - c.x, p[1] - c.z); if (d < bd) { bd = d; b = i; } }); if (b < 0) return; const nx = (c.x - PEGS[b][0]) / bd, nz = (c.z - PEGS[b][1]) / bd; c.vx += nx * .55; c.vz = Math.max(c.vz, -.3) * .5 + .62 + nz * .25; S.pop[b] = 1; }
  function paintTick(dt, m) {
    for (let i = 0; i < S.pop.length; i++) S.pop[i] = Math.max(0, S.pop[i] - dt * 4.5); if (S.wave) { S.wave.t += dt; while (S.wave && S.wave.t > .07) { S.wave.t -= .07; const p = S.wave.l.shift(); if (p == null) { S.wave = null; bar(); break; } own(p, S.wave.i); lit[p] = [1, S.wave.i]; snd.tone(.045, note(ROWS - PEGS[p][2] + 2), .3, { type: 'triangle' }); bar(); } }
    if (!U.net && (m.onKick || S.kq > 1.1)) { S.kq = 0; let any = false; for (const c of S.chips) if (c.ph === 'fall' && c.t > .25) { bump(c); any = true; } if (any) { for (let i = 0; i < S.pop.length; i++) S.pop[i] = Math.max(S.pop[i], .55); snd.tone(.05, 98, .16, { to: 60 }); } } else S.kq += dt;
    if (U.free && count(0) >= PEGS.length) { S.own.fill(0); S.score[0] = 0; U.say('Every peg on the board', 1600, true); flash = 1; bar(); }
  }
  function upTick(dt, m) {
    const c = S.chips.find(c => c.ph === 'fall'), i = S.turn; for (const s of S.star) { s.t += dt; if (s.got) s.got += dt; } if (!c) { S.up = false; return; }
    if (U.who[i].cpu) { S.cpT -= dt; if (S.cpT <= 0) { S.cpT = [.34, .20, .11][lvl()] * (.7 + .6 * R()); let b = null, bd = 9; for (const s of S.star) if (!s.got) { const d = Math.hypot((s.x - c.x) * 1.7, s.z - c.z + (s.z > c.z ? 0 : .02)); if (d < bd) { bd = d; b = s; } } S.aimx = b ? b.x : null; S.up = !!(S.tank > 0 && b && b.z > c.z + .005 && bd < [.24, .32, .45][lvl()] && R() > [.45, .2, .05][lvl()]); } }
    if (m.onDrop && S.tank < tankOf(U.ch())) { S.tank = tankOf(U.ch()); U.say('Full again', 800); }
    if (S.up && S.tank > 0) { S.tank -= dt; c.g = -1; const d = U.who[i].cpu ? S.aimx == null ? 0 : S.aimx - c.x : dirOf(i) ? dirOf(i) : S.upP != null && S.upx != null ? S.upx - c.x : 0; c.nud = clamp(d * 14, -2.4, 2.4);   /* and it leans to the side you point or press */  if (S.tank <= 0) { S.tank = 0; S.up = false; snd.tone(.07, 300, .25, { to: 150 }); } else if ((S.hum -= dt) <= 0) { S.hum = .09; snd.tone(.022, 260 + 380 * (1 - S.tank / tankOf(U.ch())), .10, { type: 'triangle', to: 420 }); } } else { c.g = 1; c.nud = 0; }
    for (const s of S.star) if (!s.got && Math.hypot(s.x - c.x, s.z - c.z) < CR + .017) { s.got = .001; S.upN++; S.got++; const all = S.upN === S.star.length, p = all ? 60 : 10; S.score[i] += p; burst(s.x, s.z, [1, .80, .35]); [0, 2, 4].forEach((k, q) => snd.tone(.05, note(6 + S.upN + k), .3, { at: q * .05, type: 'triangle' })); if (U.touch && navigator.vibrate && local(i)) navigator.vibrate(10); if (all) { flash = 1; U.say('Every star, 50 more', 1200, true); } bar(); }
  }
  const burst = (x, z, c) => { fx.push({ x, z, c, t: 0, a: R() * 6 }); };
  function catchTick(dt, m) {
    if (!U.free) { const w = Math.ceil(S.left); S.left = Math.max(0, S.left - dt); if (w !== Math.ceil(S.left)) bar(); if (S.left <= 0) { snd.tone(.10, 294, .6, { type: 'sine', to: 147 }); return end(); } }
    S.rt -= dt; if (S.rt <= 0 && S.chips.length < 14 && (m.onKick || S.rt < -.22)) { S.rt = [.62, .50, .42, .36][U.ch()] * rainT(); spawn(); } if (m.onDrop) S.pour = 7; if (S.pour > 0 && (S.pt = (S.pt || 0) - dt) <= 0) { S.pt = .09; S.pour--; spawn('gold'); }   /* a drop in the song: a handful at once */
    S.cup.forEach((p, i) => {
      p.stun = Math.max(0, p.stun - dt); const L = [-XW + .043, XW - .043], x0 = p.x; if (U.who[i].cpu) { aimCup(p, i); } else { const d = dirOf(i); if (d) { p.hx = null; p.kt = (p.kt || 0) + dt; p.v = mix(p.v, d * Math.min(1.15, .55 + p.kt * 2.2), 1 - Math.exp(-dt * 26)); } else { p.kt = 0; if (p.hx == null) p.v *= Math.exp(-dt * 22); } }
      if (p.hx != null) p.v = clamp((p.hx - p.x) * 18, -(p.max || 2.2), p.max || 2.2); if (p.stun > 0) p.v *= .12; p.x = clamp(p.x + p.v * dt, L[0], L[1]); if (p.x === L[0] || p.x === L[1]) p.v = 0; const w = clamp((p.x - x0) / Math.max(dt, .004) * .16, -.22, .22); p.lean = mix(p.lean, w, 1 - Math.exp(-dt * 14)); p.sv -= (p.sq * 520 + p.sv * 15) * Math.min(dt, .02); p.sq += p.sv * Math.min(dt, .02); });
    if (S.cup[1]) { const [a, b] = S.cup, g = .084 - (b.x - a.x); if (g > 0) { a.x -= g / 2; b.x += g / 2; a.x = Math.max(a.x, -XW + .043); b.x = Math.min(Math.max(b.x, a.x + .084), XW - .043); a.x = Math.min(a.x, b.x - .084); if (Math.abs(a.v - b.v) > .25 && time - (S.clk || 0) > .3) { S.clk = time; snd.tone(.05, 1250, .08, { type: 'triangle', to: 900 }); } } }
  }
  function spawn(kind) { const k = kind || (R() < .055 ? 'star' : R() < [.12, .17, .22, .27][U.ch()] ? 'iron' : 'gold'), c = { ...newChip(2), kind: k, x: (R() * 2 - 1) * (XW - CR - .01), z: ZR, ph: 'fall', vx: (R() - .5) * .3 }; c.r = rng(c.seed); S.chips.push(c); }
  function aimCup(p, i) {   // the computer's pail: under whatever is nearest down and worth having, out from under the iron
    p.max = [.34, .52, .80][lvl()]; const o2 = S.cup[1 - i], ok = x => !o2 || (i ? x > o2.x + .06 : x < o2.x - .06); let b = null, bs = 9; for (const c of S.chips) if (c.ph === 'fall' && c.cup == null && c.kind !== 'iron' && c.z < [.82, .95, 1.15][lvl()] && ok(c.x)) { const s = c.z + Math.abs(c.x - p.x) * .9 - (c.kind === 'star' ? .25 : 0); if (s < bs) { bs = s; b = c; } } if (b) p.hx = b.x + Math.sin(time * 3 + b.seed) * [.03, .016, .006][lvl()]; for (const c of S.chips) if (c.kind === 'iron' && c.ph === 'fall' && c.cup == null && c.z < [.70, .76, .84][lvl()] && c.z > CTOP && Math.abs(c.x - p.x) < .07) p.hx = p.x + (c.x > p.x ? -.12 : .12);
  }
  /** a falling thing and the pails, every small step: in over the rim, or knocked off the outside of it */
  function pails(c) {
    if (c.cup != null) { const p = S.cup[c.cup]; c.x = mix(c.x, clamp(c.x, p.x - .010, p.x + .010), .03) + p.v * STEP; if (c.z < CZ + CR + .008) caught(c, c.cup); return; } S.cup.forEach((p, i) => { const d = c.x - p.x; if (c.z < CTOP + .012 && c.z > CZ && Math.abs(d) < CW + CR) { if (Math.abs(d) < CW && c.vz < 0) { c.cup = i; c.vx *= .3; } else { c.vx = Math.sign(d) * Math.max(.28, Math.abs(c.vx)); c.x = p.x + Math.sign(d) * (CW + CR); } } });
  }
  function caught(c, i) {
    const p = S.cup[i], mine2 = local(i); c.ph = 'gone'; const v = c.kind === 'star' ? 50 : c.kind === 'iron' ? -20 : 10; S.score[i] = Math.max(0, S.score[i] + v); p.sv = c.kind === 'iron' ? -2.6 : -1.3; if (c.kind === 'iron') { p.stun = .7; p.run = 0; shake = Math.max(shake, .35); snd.noise(.2, 240, .16, { type: 'lowpass', to: 90 }); snd.tone(.12, 160, .3, { to: 80 }); if (mine2) U.say('Iron. 20 lost', 800); if (mine2 && U.touch && navigator.vibrate) navigator.vibrate(50); S.miss++; }
    else { p.run++; S.got++; S.long = Math.max(S.long, p.run); burst(c.x, CTOP + .01, c.kind === 'star' ? [1, .92, .6] : hue(i)); const n = 5 + Math.min(9, p.run); snd.tone(.06, note(n), .3, { type: 'triangle' }); snd.tone(.04, note(n + 2), .3, { at: .05, type: 'triangle' }); if (c.kind === 'star') { flash = .7; U.say(mine2 ? 'The star. 50 more' : `${U.who[i].name} has the star`, 900); } if (mine2 && U.touch && navigator.vibrate) navigator.vibrate(8); } bar();
  }
  function oddTick(dt, m) {
    const M = md(); if (S.phase !== 'play') return; const w = Math.ceil(S.el); S.el += dt; if (M === 'race') { if (w !== Math.ceil(S.el) && U.who.length < 2 || w === 9 && S.el > 9) bar(); S.rd = S.rd.map((t, i) => { if (!U.who[i] || S.hold[i]) return .4; t -= dt; if (t <= 0 && flying(i) < 3) deal(i); return t; }); } else if (w === 9 && S.el > 9) bar(); if (M === 'up') upTick(dt, m); else if (M === 'paint') paintTick(dt, m); else if (M === 'catch') catchTick(dt, m);
  }
  /** how good it would be to let go at x: for the computer */
  function oddWorth(x, seed, i) { const m = md(), h = []; const c = { x, z: ZR, vx: 0, vz: 0, t: 0, a: 0, w: 0, r: rng(seed) }; for (let k = 0; k < 9000; k++) if (move(c, STEP, S.cl, (q, p) => { if (q === 'peg') h.push(p); }) === 'in') break; const j = clamp(Math.floor((c.x + XW) / SP), 0, 8); if (m === 'race') return S.fill[i][j] ? 0 : 1; if (m === 'paint') return new Set([...h, ...col(j)].filter(p => S.own[p] !== i + 1)).size; return -Math.min(...S.star.map(s => Math.abs(s.x - x))); }
  const oddNote = () => `<p>${{ race: `All nine in ${clockS(S.score[0])}, ${S.n[0]} chips`, up: `${S.score[0]} points, ${S.got} of ${S.tried} stars`, paint: `${S.score[0]} of the ${PEGS.length} pegs`, catch: `${S.score[0]} points, ${S.long} in a row at best` }[md()]}${S.rec ? '. Your best yet' : `. Your best is ${md() === 'race' ? clockS(S.best) : S.best}`}.</p>`;
  // ---- drawn
  function oddCaps(k) { PEGS.forEach((p, i) => { const o2 = S.own[i]; if (!o2) return; const c = hue(o2 - 1), l = Math.max(.42 + .16 * k, lit[i][0]), q = S.pop[i]; G.draw(capM, pose([p[0], -.040 - .010 * q, p[1]], [0, 0, 0, 1], .0104 * (1 + .35 * q)), { tint: c, emis: c.map(v => v * v * 1.25 * l), shine: .5 }); }); }
  function oddDraw() {
    const m = md(); if (m === 'up') for (const s of S.star) { const e = s.got ? clamp(s.got / .3, 0, 1) : 0; if (e >= 1) continue; const q = G.at(s.x + .005, 0, s.z - .010), r = RM.s * .017 / q[3]; if (!s.got) { G.spot(q[0], q[1], r, r, [0, 0, 0], .34, 'shade', 0); G.flush(); G.solid(); } G.draw(starM, pose([s.x, -.030 - .05 * e, s.z + .03 * e], qMul(qAxis(0, 0, 1, .55 * Math.sin(time * 1.7 + s.a) + e * 7), qAxis(0, 1, 0, .16 * Math.sin(time * 1.1 + s.a * 2))), Math.min(1, s.t * 4) * (1 - e) * 1.05), { shine: 1.4 }); }
    if (m === 'catch') { G.flush(); G.solid(); G.draw(rodM, pose([0, -.052, CZ - .006], [0, 0, 0, 1]), { shine: 1 }); }
  }
  /** the pails go in front of what is falling */
  function oddFront() { if (md() !== 'catch') return; S.cup.forEach((p, i) => { const q = G.at(p.x + .008, 0, CZ + .018), r = RM.s * .045 / q[3]; G.spot(q[0], q[1], r, r * .8, [0, 0, 0], .45, 'shade', 0); }); G.flush(); G.solid(); S.cup.forEach((p, i) => { const A = pose([p.x, -.050, CZ], qAxis(0, 1, 0, p.lean)), s = 1 + p.sq * 5, w = 1 / Math.sqrt(Math.max(.5, s)); for (let k = 0; k < 3; k++) { A[k] *= w; A[4 + k] *= .8; A[8 + k] *= s; } G.draw(pailM[chipOf(i)], A, { shine: 1.1, tint: p.stun > 0 ? [.55, .55, .6] : [1, 1, 1] }); }); }
  function oddOver() {
    if (md() === 'up') { const c = S.chips.find(c => c.ph === 'fall'); if (c) { const q = G.at(c.x, YC - .01, c.z), r = CR * RM.s / q[3] * 1.42, f = S.tank / tankOf(U.ch()), n = Math.ceil(22 * f), w = Math.max(1.2, r * .13), C = f < .25 ? [1, .25, .10] : [1, .80, .38]; for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + k / 22 * 6.2832, b = -Math.PI / 2 + Math.min(f, (k + 1.15) / 22) * 6.2832; G.line(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r, q[0] + Math.cos(b) * r, q[1] + Math.sin(b) * r, w, w, C, S.up ? 1 : .6, 'line', 1); }
      if (S.up && S.tank > 0) for (let k = 0; k < 5; k++) { const u = (time * 3.4 + k * .37) % 1, x = q[0] + (k - 2) * r * .30, y = q[1] + r * (1.1 + u * 1.5), l = r * (.7 - .4 * u); G.line(x, y, x, y + l, w * .8, w * .15, C, .75 * (1 - u), 'line', 1); } } }
    for (const f of fx) { const q = G.at(f.x, -.05, f.z), u = f.t / .4, r = RM.s * .045 / q[3], w = Math.max(1, RM.s * .0035 / q[3]) * (1 - u); for (let k = 0; k < 9; k++) { const a = f.a + k / 9 * 6.2832, e = 1 - (1 - u) * (1 - u), r1 = r * (.45 + .75 * e), r0 = r1 - r * .42 * (1 - u); G.line(q[0] + Math.cos(a) * r0, q[1] + Math.sin(a) * r0, q[0] + Math.cos(a) * r1, q[1] + Math.sin(a) * r1, w * .5, w, f.c, 1 - u, 'line', 1); } }
  }
  /** what the slot windows say in an odd mode */
  function oddWords(on) {
    const m = md(), D = [.35, .20, .08]; if (m === 'catch') { for (let j = 0; j < 9; j++) word(j, j === 4 ? String(U.free ? S.got : Math.ceil(S.left)) : j === 1 ? String(S.score[0]) : j === 7 && S.cup[1] ? String(S.score[1]) : ' ', j === 1 ? hue(0) : j === 7 ? hue(1) : [1, .52, .14], on); return; }
    if (m === 'paint') { const i = S.turn; for (let j = 0; j < 9; j++) { const n = col(j).filter(p => S.own[p] !== i + 1).length; word(j, String(n), n ? hue(i) : D, n ? on : .5); } return; }
    if (U.who.length < 2) { for (let j = 0; j < 9; j++) word(j, String(j + 1), S.fill[0][j] ? [1, .80, .30] : D, S.fill[0][j] ? on : .35); return; }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 2; i++) { const f = S.fill[i][j], c = hue(i), x = SX(j) + (i ? .013 : -.013), p = G.at(x, -.006, WZ - .026), q = G.at(x, -.006, WZ + .026), w = Math.max(2, RM.s * .0125 / p[3]); G.line(p[0], p[1], q[0], q[1], w, w, f ? c : c.map(v => v * .14), f ? on : .6, 'line', f ? 1 : 0); }
  }
  // ---- the song: kicks light slots, a drop shakes the board
  function music(m, dt) {
    sinceKick += dt; quiet += dt; let kick = m.onKick && sinceKick > .28; if (kick) sinceKick = 0; if (!kick && sinceKick > 1.6 && quiet > .6) { kick = true; quiet = 0; } if (m.onKick) quiet = 0; else if (kick) quiet = 0;
    for (let j = 0; j < 9; j++) if (S.mul[j] && (S.mul[j].t -= dt) <= 0) S.mul[j] = null;
    if (kick && (!odd() || md() === 'up')) { beat++; if (R() < S.cl.mult && !odd()) { const j = R() * 9 | 0; if (worth(j) > 0) S.mul[j] = { k: R() < .15 ? 3 : 2, t: .95 + R() * .4 }; } if (S.cl.shift && beat % S.cl.shift === 0 && S.phase === 'play') { S.shift = (S.shift + 1) % 9; const nm = S.mul.slice(); for (let j = 0; j < 9; j++) S.mul[(j + 1) % 9] = nm[j]; snd.tone(.02, note(10), .06, { type: 'triangle' }); } }
    if (m.onDrop) { shake = 1; for (const c of S.chips) if (c.ph === 'fall') { c.vx += (c.r() - .5) * .9; c.vz += .35; } PEGS.forEach((p, i) => { lit[i] = [Math.max(lit[i][0], .7 * (1 - (Z0 - p[1]) / (ROWS * DZ) * .5)), lit[i][1]]; }); snd.noise(.18, 140, .5, { type: 'lowpass', to: 60 }); }
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); shake = Math.max(0, shake - dt * 1.6); S.win[1] = Math.max(0, S.win[1] - dt * .6); for (const l of lit) l[0] = Math.max(0, l[0] - dt * 2.2); music(m, dt);
    if (U.open() && U.on()) return; for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < .4); if (odd()) oddTick(dt, m);
    for (let i = 0; i < 2; i++) { if (S.after[i] > 0 && (S.after[i] -= dt) <= 0) next(i); const c = S.hold[i]; if (!c) continue; if (!U.on() || (U.who[i] || {}).cpu) think(c, m, dt); else { const d = mine(i) ? dirOf(i) : 0; if (d) { const L = lim(i), x0 = c.x; c.hx = null; c.kt = (c.kt || 0) + dt; c.rim = 0; c.x = clamp(c.x + d * dt * Math.min(.62, .14 + c.kt * 1.1), L[0], L[1]); if (Math.floor(x0 / .04) !== Math.floor(c.x / .04)) snd.tone(.012, 2400, .02, { type: 'triangle' }); } else { c.kt = 0; if (c.hx != null) c.x = mix(c.x, c.hx, 1 - Math.exp(-dt * 22)); } } c.rim = Math.max(0, c.rim - dt * 2); }
    if (!U.on() && !S.hold[0] && !S.chips.length && S.after[0] <= 0) deal(0);
    acc = Math.min(acc + dt, .1); while (acc >= STEP) { acc -= STEP; const F = S.chips.filter(c => c.ph === 'fall');
      if (odd()) { const M = md(); if (M === 'catch') F.forEach(pails); else if (M === 'paint' && U.net) for (const c of F) if ((c.kb = (c.kb || 0) + STEP) > .55) { c.kb = 0; bump(c); } }   /* with a friend the pegs kick on the chip's own clock, so both screens agree */
      for (const c of F) if (c.ph === 'fall' && move(c, STEP, S.cl, (k, i, v) => ev(c, k, i, v)) === 'in') landed(c);
      if (F.length > 1) for (let a = 0; a < F.length; a++) for (let b = a + 1; b < F.length; b++) { const p = F[a], q = F[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > 0 && d < CR * 2) { const nx = dx / d, nz = dz / d, o2 = (CR * 2 - d) / 2; p.x -= nx * o2; p.z -= nz * o2; q.x += nx * o2; q.z += nz * o2; const rv = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz; if (rv < 0) { const j = -rv * .8; p.vx -= nx * j; p.vz -= nz * j; q.vx += nx * j; q.vz += nz * j; if (time - p.chime > .05) { p.chime = time; snd.tone(.04, 1500, .06, { type: 'triangle', to: 1100 }); } } } } }
    for (const c of S.chips) if (c.ph === 'in' && !c.wait) { c.t += dt; c.vx = 0; } S.chips = S.chips.filter(c => c.ph !== 'gone' && !(c.ph === 'in' && c.t > (c.kind ? .75 : 1.1)));
    if (U.guest && waits && !S.chips.length && S.after[0] <= 0 && S.after[1] <= 0) next(0);
  }
  // ---- the picture
  const pA = RM.pic(-.48, 0, .24), pB = RM.pic(.48, 0, 2.02), pL = RM.pic(.48, 0, 1.66), pC = RM.pic(0, 0, 1.0);
  function look(m) {
    const I = U.ins, up = U.on(), W = G.W, Hh = G.H, t = I.t + (up ? 66 : 4), b = I.b + (up ? U.up ? 58 : 6 : 4)   /* clear of the buttons on a phone */, w = W - I.l - I.r, h = Hh - t - b; let s, cy;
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
  const chipOf = i => i > 1 || U.mode === 'cpu' && i === 1 ? 2 : !U.on() ? 2 : i ? 1 : 0;
  function drawChip(c) {
    const fade = c.ph === 'in' ? clamp(1 - (c.t - .7) / .4, 0, 1) : 1; if (fade <= 0) return; const z = c.ph === 'in' ? c.z - .02 * ease(clamp((c.t - .7) / .4, 0, 1)) : c.z;
    const q = G.at(c.x + .006, 0, z - .012), r = RM.s * CR * 1.08 / q[3]; G.spot(q[0], q[1], r, r, [0, 0, 0], .42 * fade, 'shade', 0); G.flush(); G.solid();
    const s = c.kind ? Math.min(1, .2 + c.t * 7 + (c.ph === 'in' ? 1 : 0)) : 1; if (c.kind === 'star' || c.kind === 'iron') return G.draw(c.kind === 'star' ? starM : ironM, pose([c.x, YC, z], qAxis(0, 1, 0, c.a * (c.kind === 'star' ? .5 : 1)), s * (c.kind === 'star' ? 1.45 : 1)), { shine: 1.2, al: fade < 1 ? fade : undefined });
    G.draw(chipM[chipOf(c.who)], pose([c.x, YC, z], qMul(qAxis(0, 1, 0, c.a), BQ), s), { shine: 1.1, al: fade < 1 ? fade : undefined });
  }
  function draw(m) {
    if (!U.layout()) return; look(m); const k = m.kick || 0, g = .30 + .35 * k + .2 * (m.bass || 0) + .6 * flash + .5 * shake;
    G.begin(); G.plate(base, RM.A, RM.B, { maskTex: mask, team: U.looks(), glowTex: glow, glow: g, lamp: .04 * k, nearTex: near, near: 1, X: NEAR });
    G.lights = [[0, -2.6, 3.1, 2, [4.8, 4.2, 3.5]], [0, -1.6, 1.0, 1.6, [1.6, 1.5, 1.35]], [-1.6, -.6, 2.6, 1, [1.4, .95, .6]], [1.6, -.6, 2.6, 1, [.8, .9, 1.3]], [0, -.3, .9, .5, [.9 * (1 + k), .7 * (1 + k), .45]]]; G.sky = [.22, .19, .2]; G.gnd = [.08, .06, .08];
    G.solid(); const TINT = [[1, .45, .16], [.30, .70, 1], [1, .78, .25]];
    if (md() === 'paint') oddCaps(k); PEGS.forEach((p, i) => { const l = lit[i][0]; if (l < .02 || S.own[i]) return; const c = TINT[chipOf(lit[i][1])], e = ease(l); G.draw(capM, pose([p[0], -.040, p[1]], [0, 0, 0, 1], .0096), { tint: c.map(v => mix(1, v, e)), emis: c.map(v => v * v * 1.1 * e), shine: .5 }); });
    oddDraw(); for (const c of S.chips) drawChip(c); for (let i = 0; i < 2; i++) if (S.hold[i]) drawChip(S.hold[i]); oddFront();
    for (let i = 0; i < 2; i++) { const c = S.hold[i]; if (!c || !mine(i)) continue; const q = G.at(c.x, YC, ZR), r = CR * RM.s / q[3] * (1.35 + .08 * Math.sin(time * 4)); G.spot(q[0], q[1], r, r, [1, .84, .5], .5, 'ring'); }
    const on = .85 + .15 * k, blink = Math.floor(time * 3.2) % 2;
    oddOver(); if (odd() && md() !== 'up') { oddWords(on); const w = S.win; if (w[1] > .02) bezel(w[0], [1, .9, .6], w[1]); } else for (let j = 0; j < 9; j++) { const v = worth(j), mu = S.mul[j], hot = S.win[0] === j ? S.win[1] : 0;
      if (mu && blink) word(j, 'x' + mu.k, [1, .86, .42], on); else word(j, String(v), v < 0 ? [1, .16, .07] : mu ? [1, .86, .42] : [1, .52, .14], on);
      if (mu) bezel(j, [1, .80, .38], .55 + .35 * blink); if (hot > .02) bezel(j, [1, .9, .6], hot); }
    G.flush();
  }
  // ---- your hand: slide along the rail, let go to drop. Racing: the left half of the screen is Player 1's, the right Player 2's
  const cv = U.cv, railX = (x, y) => RM.hit(x, y, [0, 1, 0], YC)[0], lim = i => S.race && !odd() ? (i ? [CR + .012, XW - CR] : [-XW + CR, -CR - .012]) : [-XW + CR, XW - CR];
  const whose = x => sep() ? (x < G.W / 2 ? 0 : 1) : both() ? 0 : S.turn, cupTo = (i, x, y) => { const p = S.cup[i]; if (p && local(i)) p.hx = clamp(railX(x, y), -XW + .04, XW - .04); }, rising = () => md() === 'up' && S.phase === 'play' && local(S.turn) && !U.open() && !S.hold[S.turn] && S.chips.some(c => c.ph === 'fall');
  /** which way player i's keys are pushing. On their own they have every key; two at once have a side of the keyboard each */
  const dirOf = i => { const L = held.has('a'), Rr = held.has('d'), l = held.has('arrowleft'), r = held.has('arrowright'), s = sep(); return (s ? (i ? r : Rr) : r || Rr) - (s ? (i ? l : L) : l || L); };
  cv.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = U.spot(e), i = whose(x); if (S.phase === 'play' && !U.open() && (md() === 'catch' || rising())) { const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); if (md() === 'catch') { drag.set(e.pointerId, i); cupTo(i, x, y); } else { S.up = true; S.upP = e.pointerId; S.upx = railX(x, y); bar(); } try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); return; } if (!mine(i)) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); drag.set(e.pointerId, i); const c = S.hold[i], L = lim(i); c.hx = clamp(railX(x, y), L[0], L[1]); c.rim = 0; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { let i = drag.get(e.pointerId); if (e.pointerId === S.upP) { S.upx = railX(...U.spot(e)); return; } if (S.phase === 'play' && md() === 'catch' && (i != null || e.pointerType === 'mouse' && !sep())) return cupTo(i || 0, ...U.spot(e)); if (i == null) { if (e.pointerType !== 'mouse') return; i = whose(U.spot(e)[0]); cv.style.cursor = mine(i) ? 'grab' : ''; if (sep() || !mine(i)) return; }   /* the mouse needn't be held: the chip goes along with it */ const c = S.hold[i]; if (!c || !mine(i)) return; const [x, y] = U.spot(e), L = lim(i), n = clamp(railX(x, y), L[0], L[1]); if (Math.abs(n - c.x) > .002) { if (Math.floor(n / .04) !== Math.floor(c.x / .04)) snd.tone(.012, 2400, .02, { type: 'triangle' }); } c.hx = n; });
  const settle = e => { if (e.pointerId === S.upP) { S.upP = null; S.up = false; } };
  cv.addEventListener('pointerup', e => { settle(e); const i = drag.get(e.pointerId); if (i == null) return; drag.delete(e.pointerId); const c = S.hold[i]; if (!c || !mine(i)) return; const [x, y] = U.spot(e), L = lim(i); c.x = clamp(railX(x, y), L[0], L[1]); c.hx = null; drop(i, c.x); });
  cv.addEventListener('pointercancel', e => { settle(e); drag.delete(e.pointerId); });
  function key(e) {
    const k = e.key.toLowerCase(), q = ['a', 'd', 's', 'w', ' '].indexOf(k), r = ['arrowleft', 'arrowright', 'arrowdown', 'arrowup', 'enter'].indexOf(k), n = Math.max(q, r); if (n < 0 || S.phase !== 'play' || U.open()) return false; const i = sep() ? (q < 0 ? 1 : 0) : both() ? 0 : S.turn;
    if (n < 2) { held.add(k); return true; } if (e.repeat) return true; if (mine(i)) { const c = S.hold[i]; if (c.hx != null) c.x = c.hx; c.hx = null; drop(i, c.x); } else if (rising()) { S.up = true; S.upk = k; bar(); } return true;
  }
  // ---- motion: tilt slides the chip and leans on it a little as it falls; a flick lets it go
  function mo() { const M = U.motion; if (md() !== 'up') for (const c of S.chips) c.nud = 0; if (!M.on || !U.on() || S.race && sep()) return; const t = clamp(M.tilt[0] / 22, -1, 1), i = S.turn; if (md() === 'catch') { if (!sep() && S.cup[0] && !drag.size) S.cup[0].hx = t * (XW - .04); return; } const h = S.hold[i]; if (h && mine(i) && !drag.size) h.hx = t * (XW - CR); for (const c of S.chips) if (c.ph === 'fall' && local(c.who)) c.nud = t * .55; }
  function swing() { const i = S.turn; if (S.race && sep() || !mine(i) || drag.size) return; const c = S.hold[i]; c.hx = null; drop(i, c.x); }
  return U.api({ T: { get S() { return S; }, drop, trial: (x, s) => trial(x, s, S.cl), worth, count }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m); mo(); tick(dt, m); draw(m); }, ready: () => base.ok && glow.ok,
    join(st, i) { U.seat(st, i); S = fresh(); load(st); },
    hear(m) { if (m.k === 'drop' && U.who[m.i] && U.who[m.i].far) drop(m.i, +m.x || 0, m.seed | 0 || 1, true);
      else if (m.k === 'got' && U.who[m.i] && U.who[m.i].far) { const pts = clamp(m.pts | 0, -100, 300), c = S.chips.find(x => x.wait && x.who === m.i); if (c) score(c, pts, clamp(m.x | 0, 1, 3)); else gots.push({ i: m.i, pts, x: clamp(m.x | 0, 1, 3) }); }
      else if (m.k === 'state' && U.guest && m.st) { const busy = S.chips.length || S.after[0] > 0 || S.after[1] > 0; if (!busy || m.st.over && !S.chips.some(c => c.ph === 'fall')) { waits = null; U.seat(m.st, 1); load(m.st); } else waits = m.st; } } });
}
return { create, move, trial, PEGS };
})();
if (typeof module !== 'undefined') module.exports = Plinko;
