'use strict';
/* Ping pong for the "Night Owls" set: a table tennis club in a basement, late at night. games/pingpong-base.jpg is the rendered room,
   pingpong-glow.jpg its sign and lamps alone; the ball and both paddles are live. Against the computer to eleven (by two clear, the
   serve changing every two points); two here (one PC with the picture split, or the phone flat between you); or alone against a ball
   machine. When nobody plays, two computers rally by themselves.
   A finger is the paddle: it goes where the finger goes, a swipe hits, a still paddle blocks. With keys or a mouse the paddle goes to
   the ball by itself: a ring closes on the ball, you press as it shuts, and hold a direction (or point) to say where it should land.
   The odd modes (cups, a net that grows, more and more balls, a ball that calls the shot, one that only moves on the beat) have their
   own small set of rules: see "odd".
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/pingpong.py. */
const Pingpong = (() => {
const { clamp, mix, ease, V, mul, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const TOP = .76, L = 2.74, W2 = .7625, NY = L / 2, NH = .1525, PX = W2 + .1525, BR = .02, GR = 9.81, KD = .11, KM = .0042, E = .88, MU = .25;
const CAM = { eye: [0, -1.3, 2.25], at: [0, 1.5, .5], up: [0, 0, 1], tx: 1.0, ty: 1.0 };
const PY = [-.22, L + .22], BALLS = 30, SHOW = 2.0;   // where each player stands; the ball is drawn a little larger than it is, to be seen
const LV = { easy: { run: 2.2, react: .22, err: .12, pow: [.12, .45], miss: .3, reach: .22, smash: .1, chop: .14, side: .06, spin: .6 }, normal: { run: 2.9, react: .15, err: .07, pow: [.28, .72], miss: .18, reach: .25, smash: .5, chop: .2, side: .16, spin: .85 },
  hard: { run: 3.8, react: .08, err: .035, pow: [.45, .95], miss: .1, reach: .29, smash: .85, chop: .24, side: .26, spin: 1.1 }, auto: { run: 3.2, react: .12, err: .06, pow: [.3, .8], miss: .16, reach: .3, smash: .55, chop: .22, side: .2, spin: .9 },
  spar: { run: 6, react: .02, err: .06, pow: [.15, .5], miss: 0, reach: .8, smash: .12, chop: .2, side: .15, spin: .7 } };   // spar: who you play alone in the odd modes, and they hardly ever miss. smash: how often a high ball gets put away; chop, side: how often a stroke is one
/* the challenge, for both players: easy, normal, hard, pro. For keys and the mouse also the swing's window (win, seconds), how fast the
   paddle goes to the ball (glide), how far a shot strays (err), and whether it blocks by itself when you don't press (block) */
const CHL = [{ pace: .86, spin: .72, reach: 1.2, win: .30, glide: 6, err: .6, block: true }, { pace: 1, spin: 1, reach: 1, win: .22, glide: 4.6, err: 1 }, { pace: 1.12, spin: 1.25, reach: 1, win: .165, glide: 3.6, err: 1.2 }, { pace: 1.2, spin: 1.45, reach: .78, win: .125, glide: 3.0, err: 1.4 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let TO = 11; const MODES = [['eleven', 'To eleven', 'The real thing, by two clear'], ['cups', 'Cup smash', 'Six cups on each side. Knock theirs over first', 'here'], ['net', 'Rising net', 'Every hit makes the net taller', 'here'], ['more', 'Popcorn', 'Every fourth hit drops in another ball', 'here'], ['color', 'Color code', 'The ball’s color says which shot to play', 'here'], ['stop', 'Stop motion', 'The ball only moves on the beat', 'here']];
const GOAL = { cups: 6, net: 7, more: 11, color: 7, stop: 7 };
const HOW = { goal: 'Send the ball back so it bounces on their half and they can’t reach it. A ring closes on the ball as it comes to you: hit as the two rings meet.',
  keys: [['← → ↑ ↓', 'Aim, held as you hit: left, right, long, short. The paddle goes to the ball by itself'], ['A D W S', 'The same, for your left hand'], ['Space', 'Drive, and serve. A high ball gets smashed'], ['X J', 'Loop: heavy topspin, dips in and kicks on'], ['Z K', 'Chop: backspin, low and slow'], ['C L', 'Curve: sidespin, bends the way you aim'], ['V I', 'Drop shot, just over the net'], ['Q', 'In practice: serves or rallies']],
  mouse: [['Point at their half', 'Where your shot will land. The paddle goes to the ball by itself'], ['Click', 'Drive, as the ring closes. Also serves'], ['Right click', 'Chop'], ['Point close to the net', 'A click there is a drop shot']],
  touch: [['Slide your finger', 'The paddle follows. Held still, it blocks', 'drag'], ['Swipe up', 'Drive, and serve. Sideways aims it; hard on a high ball is a smash', 'flick'], ['Swipe down', 'Chop: backspin, low and slow', 'pull'], ['Curve the swipe', 'Sidespin', 'curve']],
  two: { keys: [['A D W S', 'Player 1, on the left: aim'], ['F G', 'Player 1: drive (and serve), loop'], ['V R T', 'Player 1: chop, curve, drop shot'], ['← → ↑ ↓', 'Player 2, on the right: aim'], ['K L', 'Player 2: drive (and serve), loop'], [', I O', 'Player 2: chop, curve, drop shot']], touch: [['Lay the phone flat', 'Each of you has the half nearest to you, and swipes toward the other', 'flick'], ['Or on its side', 'The picture splits: player 1 has the left half, player 2 the right']] },
  tips: ['Wait for the ring. Early is the usual mistake.', 'A chopped ball sinks into the net if you drive it badly timed. Loop it, or chop it back.', 'A high ball is a gift: drive it and it turns into a smash.', 'On Easy the paddle blocks by itself if you forget to hit.'] };
const KEYS1 = { ' ': 'drive', enter: 'drive', x: 'top', j: 'top', z: 'chop', k: 'chop', c: 'side', l: 'side', v: 'drop', i: 'drop' }, KEYS2 = [{ f: 'drive', ' ': 'drive', g: 'top', v: 'chop', r: 'side', t: 'drop' }, { k: 'drive', enter: 'drive', l: 'top', ',': 'chop', i: 'side', o: 'drop' }];
/* the shots of "color code": the ball's color, and what answers it on a phone, alone at the keys, and for two */
const CODE = [['drive', [1, .36, .05], 'Swipe up', 'Space', 'F · K'], ['chop', [.07, .30, 1], 'Swipe down', 'Z', 'V · ,'], ['side', [.10, .74, .12], 'Curve it', 'C', 'R · I']], isCode = (kind, c) => kind === CODE[c][0] || !c && (kind === 'smash' || kind === 'top');
const CUPS = [[-.5, .42], [0, .42], [.5, .42], [-.5, 1.04], [0, 1.04], [.5, 1.04]], CH = .128, CR = .05;   /* the cups: x, and how far past the net; their height, and the radius of the rim */
const TINT = [[1, .46, .08], [.95, .93, .86], [.25, .62, 1], [.45, .9, .3]];   /* one color for each ball when there are several */
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
/* ---- the ball in the air: gravity, the air holding it back, and spin bending it (w in radians a second) */
function fly(b, h) {
  const v = b.v, s = Math.hypot(v[0], v[1], v[2]), c = V.cross(b.w, v);
  for (let i = 0; i < 3; i++) v[i] += (-KD * s * v[i] + KM * c[i]) * h;
  v[2] -= GR * h; for (let i = 0; i < 3; i++) b.p[i] += v[i] * h;
  const d = Math.exp(-h * .3); for (let i = 0; i < 3; i++) b.w[i] *= d;
}
/** off the table: it comes up a little slower, and the spin grips: topspin kicks it on, backspin holds it back */
function bounce(b) {
  const v = b.v, w = b.w, vz = Math.max(0, -v[2]); v[2] = vz * E;
  const cx = v[0] - BR * w[1], cy = v[1] + BR * w[0], sl = Math.hypot(cx, cy); if (sl < 1e-4) return;
  const J = Math.min(.4 * sl, MU * (1 + E) * vz), jx = -J * cx / sl, jy = -J * cy / sl; v[0] += jx; v[1] += jy; w[0] += 1.5 * jy / BR; w[1] -= 1.5 * jx / BR;
  if (w[2]) { v[0] -= Math.sign(v[1]) * w[2] * .0015 * Math.min(vz, 3); w[2] *= .7; }   // sidespin: its axis is never quite upright, so it kicks off the table the way it curved
}
/** one small step of a ball over a net nh high; what it met on the way: 'table', 'net', 'tape', 'floor' or '' */
function step(b, h, nh = NH) {
  const y0 = b.p[1], z0 = b.p[2]; fly(b, h); const p = b.p, v = b.v;
  if ((y0 - NY) * (p[1] - NY) < 0 && Math.abs(p[0]) < PX) {
    const t = (NY - y0) / (p[1] - y0), z = z0 + (p[2] - z0) * t;
    if (z < TOP + nh - BR * .3 && z > TOP - BR) { p[1] = NY - Math.sign(v[1]) * BR * 1.1; v[1] *= -.12; v[0] *= .5; v[2] *= .35; return 'net'; }
    if (z < TOP + nh + BR && z > TOP) { v[1] *= .55; v[2] = Math.abs(v[2]) * .45 + .45; return 'tape'; }
  }
  if (p[2] - BR <= TOP && z0 - BR > TOP - .002 && v[2] < 0 && Math.abs(p[0]) <= W2 + BR * .4 && p[1] >= -BR * .4 && p[1] <= L + BR * .4) { p[2] = TOP + BR; bounce(b); return 'table'; }
  if (p[2] <= BR) { p[2] = BR; if (v[2] < 0) { v[2] *= -.55; v[0] *= .8; v[1] *= .8; for (let i = 0; i < 3; i++) b.w[i] *= .5; } return Math.abs(v[2]) > .25 ? 'floor' : ''; }
  if (Math.abs(p[0]) > 2.4) { p[0] = Math.sign(p[0]) * 2.4; v[0] *= -.3; } if (p[1] < -1.6 || p[1] > 4.4) { p[1] = clamp(p[1], -1.6, 4.4); v[1] *= -.3; }
  return '';
}
/** where a ball hit by side (0 near, 1 far) first comes down: u is how far along the table it got, from the hitter's own end */
function land(p0, v0, w0, side, n = 1, nh = NH) {
  const b = { p: p0.slice(), v: v0.slice(), w: w0.slice() }, h = 1 / 240; let k = 0;
  for (let i = 0; i < 900; i++) { const e = step(b, h, nh); const u = side ? L - b.p[1] : b.p[1];
    if (e === 'net') return { u: NY - .03, x: b.p[0], net: true };
    if (e === 'table' && ++k >= n) return { u, x: b.p[0], b };
    if (e === 'floor' || b.p[2] < TOP - .05 && (b.p[1] < -.05 || b.p[1] > L + .05 || Math.abs(b.p[0]) > W2 + .05)) return { u: u < NY ? Math.min(u, NY - .04) : Math.max(u, L + .05), x: b.p[0], out: true }; }
  return { u: 99, x: b.p[0], out: true };
}
/** the throw that takes the ball from p, with spin w and a speed along the table, down on the point (tx, along tu) */
function solve(p, w, hs, tu, tx, side, n = 1, nh = NH) {
  let ax = tx, best = null;
  for (let it = 0; it < 3; it++) {
    const ty = side ? L - tu : tu, dx = ax - p[0], dy = ty - p[1], dl = Math.hypot(dx, dy) || 1, vx = dx / dl * hs, vy = dy / dl * hs; let lo = -8, hi = 8;
    for (let k = 0; k < 20; k++) { const vz = (lo + hi) / 2, q = land(p, [vx, vy, vz], w, side, n, nh); if (q.u < tu) lo = vz; else hi = vz; }
    const v = [vx, vy, (lo + hi) / 2], r = land(p, v, w, side, n, nh); best = { v, r }; if (r.net || r.out) break; ax += (tx - r.x) * .9;
  }
  return best;
}
const spinFor = (p, tx, ty, top, sw) => { const dx = tx - p[0], dy = ty - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * top, dx / l * top, sw]; };
/** how much topspin (above 0) or backspin (below) a ball carries along the way it travels */
const topOf = b => { const l = Math.hypot(b.v[0], b.v[1]) || 1; return (b.w[1] * b.v[0] - b.w[0] * b.v[1]) / l; };
/** the strokes, each with its name and the color of the streak it leaves */
const SHOT = { drive: ['Drive', [1, .4, .1]], top: ['Loop', [1, .22, .12]], drop: ['Drop shot', [.9, .86, .8]], smash: ['Smash', [1, .84, .42]], chop: ['Chop', [.3, .58, 1]], side: ['Curve', [.5, .92, .36]], block: ['Block', [.9, .86, .8]], lob: ['Pop-up', [.9, .86, .8]], serve: ['', [1, .55, .2]] };
const css = c => `rgb(${c.map(x => Math.round(x * 255)).join(',')})`, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const FLIP = new Float32Array([-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, L, 0, 1]);   /* player 2 sees the table from the other end */
/** past the top of its bounce, or on its way past the end of the table: the last good moment to hit it */
const isLate = (p, v, s) => v[2] < 0 && p[2] < TOP + .45 || (s ? p[1] > L + .12 : p[1] < -.12);
/* ---- the paddle: five plies of wood cut to an egg with shoulders, a sheet of sponge and one of rubber on each side, a flared handle */
function paddle() {
  const RED = [.60, .028, .026, .42], BLK = [.020, .020, .023, .5], SP = [.72, .52, .16, .8], SPB = [.05, .05, .055, .8], PLY = [[.50, .31, .15, .5], [.66, .46, .26, .5], [.42, .25, .12, .5]], out = { a: [], n: [], c: [], i: [] };
  const vert = (p, n, c) => { out.a.push(...p); out.n.push(...n); out.c.push(...c); return out.a.length / 3 - 1; }, egg = (k, cut) => { const o = [], T = cut ? 2.22 : 2.18; for (let i = 0; i <= 44; i++) { const t = mix(-T, T, i / 44); o.push([Math.sin(t) * .0765 * k, Math.cos(t) * .0800 * k]); } return o; };
  const wood = egg(1, false); { const [x, z] = wood[44], bez = u => { const a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u; return [a * x + b * .026 + c * .0135, a * z - b * .068 - c * .094]; }; for (let i = 1; i <= 8; i++) wood.push(bez(i / 8)); for (let i = 8; i >= 1; i--) { const q = bez(i / 8); wood.push([-q[0], q[1]]); } }
  const slab = (ol, y0, y1, side, f0, f1) => { const N = ol.length, nor = i => { const p = ol[(i + N - 1) % N], q = ol[(i + 1) % N], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d) || 1; return [-d[1] / l, 0, d[0] / l]; };
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = ol[i], b = ol[j], n0 = nor(i), n1 = nor(j), v = [vert([a[0], y0, a[1]], n0, side), vert([b[0], y0, b[1]], n1, side), vert([a[0], y1, a[1]], n0, side), vert([b[0], y1, b[1]], n1, side)]; out.i.push(v[0], v[1], v[2], v[2], v[1], v[3]); }
    for (const [y, c, s] of [[y0, f0, -1], [y1, f1, 1]]) if (c) { const m = vert([0, y, 0], [0, s, 0], c); let was = vert([ol[0][0], y, ol[0][1]], [0, s, 0], c), first = was; for (let i = 1; i < N; i++) { const v = vert([ol[i][0], y, ol[i][1]], [0, s, 0], c); out.i.push(m, was, v); was = v; } out.i.push(m, was, first); } };
  slab(wood, -.0033, -.0014, PLY[0], PLY[1]); slab(wood, -.0014, .0014, PLY[1]); slab(wood, .0014, .0033, PLY[0], null, PLY[1]); const rub = egg(.985, true); slab(rub, -.0052, -.0033, SP); slab(rub, -.0070, -.0052, RED, RED); slab(rub, .0033, .0052, SPB); slab(rub, .0052, .0070, BLK, null, BLK);
  const ring = [[-.070, .0128, .0068], [-.076, .0132, .0106], [-.100, .0126, .0112], [-.135, .0124, .0114], [-.165, .0142, .0118], [-.186, .0166, .0124], [-.190, .0158, .0116]], K = 28, b0 = out.a.length / 3, col = (t, z) => { const c = Math.abs(Math.cos(t)); return c > .93 ? PLY[2] : c > .80 ? [.60, .06, .04, .4] : c > .72 ? [.80, .72, .55, .45] : z > -.074 ? PLY[1] : [.55, .36, .18, .42]; };
  for (const [z, rx, ry] of ring) for (let k = 0; k < K; k++) { const t = (k + .5) / K * 6.28319, C = Math.cos(t), Sn = Math.sin(t), q = (v, e) => Math.sign(v) * Math.abs(v) ** e; vert([q(C, .62) * rx, q(Sn, .62) * ry, z], nrm([C / rx, Sn / ry, 0]), col(t, z)); }
  for (let r = 0; r < ring.length - 1; r++) for (let k = 0; k < K; k++) { const p = b0 + r * K + k, q = b0 + r * K + (k + 1) % K; out.i.push(p, q, p + K, p + K, q, q + K); } const e = vert([0, 0, -.191], [0, 0, -1], PLY[2]), l = b0 + (ring.length - 1) * K; for (let k = 0; k < K; k++) { const v = [0, 1].map(d => { const j = l + (k + d) % K; return vert(out.a.slice(j * 3, j * 3 + 3), [0, 0, -1], PLY[2]); }); out.i.push(e, v[0], v[1]); }
  return out;
}
function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const U = table(o, { id: 'pingpong', short: q => { TO = q ? 5 : 11; }, name: 'Ping pong', cpu: 'Against the computer:', solo: 'By yourself', practice: 'Practice, no limit', get two() { return matchMedia('(pointer: coarse)').matches ? 'Two players on this phone' : 'Two players here, side by side'; }, friend: false, side: true, modes: MODES, how: HOW, lesson: () => lesson(),
    get pad() { return U && two() ? { 12: 'w', 13: 's', 14: 'a', 15: 'd', 0: 'f', 1: 'g', 2: 'v', 3: 'r', 4: 't', 5: 't', 6: 'v', 7: 'g' } : { 1: 'x', 2: 'z', 3: 'c', 4: 'v', 5: 'v', 6: 'z', 7: 'x' }; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'k', 1: 'l', 2: ',', 3: 'i', 4: 'o', 5: 'o', 6: ',', 7: 'l' },
    motion: 'Lean the phone to move your paddle and swing it through the ball: a plain swing is a drive, a hard one on a high ball smashes, tip the screen back to chop, roll your wrist for sidespin.', swing: s => swing(s), challenge: 'harder sends every ball faster and with heavier spin, and gives your swing a smaller window. Easy slows it all down and blocks for you when you forget to hit.',
    colors: { pt1: '#FFF1E8', pt2: '#C9B7B0', pbg: '24,10,9', pac: '#FF6A3D', pon: '#200600' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (solo() && odd()) return `<p>${md() === 'cups' ? 'Cups down' : 'Balls back over the net'}: ${S.count}${S.count >= S.best && S.count ? ', your best yet' : `. Your best is ${S.best}`}.</p>`; if (solo()) return `<p>You returned ${S.score[0]} of ${BALLS}${S.score[0] >= S.best && S.score[0] ? ', your best yet' : `. Your best is ${S.best}`}.</p>`; const t = S.score, w = t[0] > t[1] ? 0 : 1; return `<p>${who(w).you ? 'You' : who(w).cpu ? 'The computer' : who(w).name} won, ${t[w]} to ${t[1 - w]}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.pingpong .pl small{font-variant-numeric:tabular-nums}.pingpong.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.pingpong .shot{position:absolute;left:0;top:0;translate:-50% -100%;padding:4px 11px 4px 9px;border-radius:14px;background:rgba(var(--pbg),.84);color:var(--pt1);font-size:14px;font-weight:650;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .3s;display:flex;align-items:center;gap:6px}.pingpong .shot i{width:8px;height:8px;border-radius:50%}.pingpong .shot.on{opacity:1;transition:opacity .08s}.pingpong .shot.far{font-size:12px;padding:3px 9px 3px 7px}.pingpong .shot.ok{background:var(--pac);color:var(--pon)}.pingpong .shot.ok i{display:none}'
    + '.pingpong.sp .pb{left:10px;translate:none;width:calc(100% - 20px)}.pingpong.sp .pl{flex:0 0 calc(50% - 214px)}.pingpong.sp .pl+.pl{margin-left:206px}.pingpong .dv{position:absolute;left:50%;top:0;bottom:0;width:4px;translate:-50% 0;background:rgb(var(--pbg));pointer-events:none}.pingpong .srv{position:absolute;right:calc(var(--ir,0px) + 10px);bottom:calc(var(--ib,0px) + 12px);min-height:44px;padding:0 17px;border-radius:22px;background:rgba(var(--pbg),.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600}'
    + '.pingpong .lg{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 16px);display:flex;gap:16px;padding:9px 16px;border-radius:18px;background:rgba(var(--pbg),.8);font-size:14px;white-space:nowrap;pointer-events:none}.pingpong .lg[hidden]{display:none}.pingpong .lg span{display:flex;align-items:center;gap:7px}.pingpong .lg i{width:13px;height:13px;border-radius:50%}.pingpong .lg b{font-weight:700}.pingpong.up .lg{bottom:auto;top:calc(var(--it,0px) + 72px);gap:12px}.pingpong.side .pl:nth-child(1){translate:0 -52px}.pingpong.side .pl:nth-child(2){translate:0 52px}.pingpong.side .lg{left:auto;right:calc(var(--ir,0px) + 104px);translate:none;bottom:8px;font-size:12.5px;padding:7px 12px;gap:10px}'; U.root.append(st);
  const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; e.hidden = true; U.root.insertBefore(e, U.$('.mn')); return e; }, dv = el('div', 'dv'), _dv = U.root.insertBefore(dv, U.$('.pb')), lg = el('div', 'lg'), srvB = el('button', 'srv'); srvB.type = 'button';
  srvB.addEventListener('pointerdown', e => e.stopPropagation()); srvB.addEventListener('click', e => { e.stopPropagation(); drill(S.drill === 'serve' ? '' : 'serve'); srvB.blur(); });
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'pingpong-base.jpg'), glow = G.texture(B + 'pingpong-glow.jpg');
  // ---- the things drawn live: an orange ball, two paddles with red and black rubber on a wooden blade
  const ballM = G.mesh(globe(3, (x, y, z) => Math.abs(x) < .15 || x > .93 ? [.62, .2, .03, .55] : [.98, .44, .07, .55])),   // a seam and a printed mark, to see it turn
    RED = [.62, .035, .03, .5], BLK = [.018, .018, .02, .55], WOOD = [.55, .34, .17, .45], HAND = [.42, .25, .12, .5];
  const ballW = G.mesh(globe(3, (x, y, z) => Math.abs(x) < .15 || x > .93 ? [.34, .34, .34, .5] : [1, 1, 1, .5]));   // the same ball in white, to be painted
  const batM = G.mesh(paddle()), tableM = G.mesh(crate(W2, NY, .014, [0, 0, 0, 1], [0, NY, TOP - .014]));
  const netM = G.mesh(crate(PX, .004, NH / 2, [0, 0, 0, 1], [0, NY, TOP + NH / 2])), I4 = pose([0, 0, 0], [0, 0, 0, 1]);
  let time = 0, flash = 0, kick = 0, arm = [null, null], trail = [], bq = [0, 0, 0, 1];
  const tags = [0, 1].map(s => { const e = document.createElement('div'); e.className = 'shot' + (s ? ' far' : ''); e.innerHTML = '<i></i><span></span>'; U.root.insertBefore(e, U.$('.mn')); return { e, t: 0 }; });
  /** a word for a moment by a player's paddle: the stroke's name, and how well it was timed (cues puts it there, picture by picture) */
  function label(s, text, col, ok) {
    if (!U.on()) return; const T = tags[s], P = S.P[s]; T.e.querySelector('i').style.cssText = col ? 'background:' + css(col) : 'display:none'; T.e.querySelector('span').textContent = text; T.e.classList.toggle('ok', !!ok); T.p = [P.x, P.y, Math.max(P.z, TOP + .1)]; T.t = T.max = s && !split() ? .75 : .9; T.e.classList.add('on');
  }
  /** a stroke's name by the paddle that played it; from keys or a mouse, how well it was timed as well */
  function tag(s, kind, w) { const n = SHOT[kind]; if (!n || !n[0] && !w) return; const t = n[0] || 'Serve'; label(s, w ? w + ' ' + t.toLowerCase() : t, n[1], w === 'Perfect'); }
  /** turn the ball so its seam runs through the spin's axis: then the seam is seen to roll */
  function seam(w) { const l = Math.hypot(...w); if (l < 1) return; let n = V.cross(w, [0, 0, 1]); const k = Math.hypot(...n); n = k < 1e-3 ? [1, 0, 0] : n.map(x => x / k); const ax = V.cross([1, 0, 0], n), al = Math.hypot(...ax); bq = al < 1e-4 ? (n[0] > 0 ? [0, 0, 0, 1] : qAxis(0, 0, 1, Math.PI)) : qAxis(ax[0] / al, ax[1] / al, ax[2] / al, Math.atan2(al, n[0])); }
  /** the sound of the paddle: a light wooden tock, crisper on a smash, brushed on a chop */
  function tock(kind, pw) {
    snd.wake(); const g = .05 + .09 * pw;
    if (kind === 'chop') { snd.noise(.06 + .04 * pw, 1500, .07, { type: 'lowpass' }); snd.tone(g * .7, 700, .03, { to: 520 }); }
    else if (kind === 'smash') { snd.tone(.15, 1050, .03, { to: 760 }); snd.noise(.12, 3400, .03, { q: 1.1 }); }
    else if (kind === 'block') snd.tone(.06, 880, .028, { to: 700 });
    else { snd.tone(g, 940 + 90 * pw, .032, { to: 700 }); snd.noise(.03 + .06 * pw, 2600 + 900 * pw, .025, { q: 1 }); if (kind === 'side' || kind === 'drive') snd.noise(.025 + .03 * pw, 5200, .05, { q: .8 }); }
  }
  const pad = s => ({ x: 0, z: TOP + .2, y: PY[s], yo: 0, tx: 0, tz: TOP + .2, sw: 0, wait: 0, aim: null, roll: 0, vx: 0, sx: 0, su: .55, ms: null, um: false, km: !U.touch, late: 0, cue: null });   /* sx, su: where the next shot is aimed; ms: where the mouse points; km: played with keys or a mouse; cue: when to hit */
  const fresh = () => ({ phase: 'serve', t: 0, bt: 0, server: 0, first: 0, score: [0, 0], fed: 0, ball: { p: [0, PY[0] + .1, TOP + .2], v: [0, 0, 0], w: [0, 0, 0] }, by: 0, expect: '', serve: false, rally: 0, P: [pad(0), pad(1)], best: bestGet(), why: '', n: 0,
    drill: '', feed: '', run: 0, top: 0, lives: 3, count: 0, cnt: { srv: 0, tries: 0, ret: 0, left: 0, right: 0, mid: 0, lift: 0, kinds: {} }, B: [], hitN: 0, nh: NH, nt: NH, beatN: 0, bt0: 9, cups: [], setup: 0 });
  const odd = () => U.on() && !!U.run && U.run !== 'eleven', md = () => odd() ? U.run : '', solo = () => U.mode === 'solo', two = () => U.mode === 'two', split = () => two() && (!U.up || !U.touch && G.W > 700), mach = s => s === 1 && solo() && !odd();
  const LSN = { ...CHL[0], pace: .76, spin: .6, win: .34 }, CK = () => U.on() ? U.lesson() ? LSN : CHL[U.ch()] || CHL[1] : CHL[1],   /* the rally that plays by itself between games stays at Normal */ bestK = () => 'pingpong-best-' + (odd() ? U.run + '-' : '') + U.challenge, chTag = (s = '', i = 0) => { const c = i || U.challenge === 'normal' ? '' : CHN[U.ch()]; return s && c ? s + ' · ' + c : s || c; };
  function bestGet() { const v = keep.get(bestK()); return +(v !== null ? v : U.challenge === 'normal' && !odd() ? keep.get('pingpong-best') : 0) || 0; }   /* the old single best counts as Normal's */
  S = fresh();
  const who = s => U.who[s] || { name: s ? 'Far' : 'Near' }, human = s => U.on() && !U.open() && (s === 0 || two()), lvOf = s => !U.on() ? LV.auto : solo() ? LV.spar : s === 1 ? LV[U.level] || LV.normal : LV.auto;
  function bar() {
    srvB.hidden = !(solo() && U.free && !odd() && !U.lesson()); srvB.textContent = S.drill === 'serve' ? 'Practice rallies' : 'Practice serves'; legend(); if (!U.on()) return; const over = S.phase === 'over', lives = `${'●'.repeat(Math.max(0, S.lives))}${'○'.repeat(3 - Math.max(0, S.lives))}`;
    if (odd()) U.bar(solo() ? [{ name: U.modeName(), big: U.free ? S.run : S.count, small: chTag(U.free ? `Longest ${S.top}` : `Best ${Math.max(S.best, S.count)} · ${lives}`) }] : [0, 1].map(i => ({ name: who(i).name, big: S.score[i], small: chTag(over ? '' : md() === 'cups' ? 'Six to knock over' : `First to ${GOAL[md()]}`, i), on: over && S.score[i] > S.score[1 - i] })));
    else if (solo() && S.drill === 'serve') U.bar([{ name: 'Serves in', big: S.cnt.srv, small: chTag(`${S.cnt.tries} hit`) }]);
    else if (solo() && U.free) U.bar([{ name: 'Returned', big: S.score[0], small: chTag(`of ${S.fed} · ${S.run} in a row, longest ${S.top}`) }]);
    else if (solo()) U.bar([{ name: 'You', big: S.score[0], small: chTag(over ? `of ${BALLS}` : `Ball ${Math.min(S.fed, BALLS)} of ${BALLS}`) }]);
    else U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: chTag(over ? '' : S.server === i ? 'Serving' : '', i), on: S.server === i && !over })));
    hint();
  }
  /** which color asks for which shot */
  function legend() { const on = md() === 'color' && S.phase !== 'over' && !U.open(); if (on) { const k = U.touch ? 2 : two() ? 4 : 3, h = CODE.map(c => `<span><i style="background:${css(c[1].map(v => Math.pow(v, 1 / 2.2)))}"></i><b>${c[k]}</b></span>`).join(''); if (lg.innerHTML !== h) lg.innerHTML = h; } lg.hidden = !on; }
  function hint() {
    if (!U.on() || U.lesson() || md() === 'color' || S.phase === 'over') return U.hint(''); const sv = S.phase === 'serve' && !solo() && human(S.server) || S.drill === 'serve', s = S.server, early = odd() ? S.score[0] + S.score[1] < 3 && S.count < 4 : S.n < 5; if (!early && !(sv && S.n < 9)) return U.hint('');
    if (U.side) return U.hint(U.touch ? sv ? 'Swipe up to serve' : 'Your finger is the paddle. Swipe to hit' : sv ? 'Space to serve' : 'Space as the ring closes. Arrows aim');
    if (split() && !U.touch) return U.hint(sv ? `${who(s).name}: ${s ? 'K' : 'F'} serves. Hold a direction to aim it.` : 'Player 1: F hits, W A S D aim. Player 2: K hits, the arrows aim. Hit as the ring closes.');
    U.hint(U.touch ? (sv ? 'Swipe up to serve. Sideways aims it.' : 'Your finger is the paddle. As the ring closes on the ball, swipe up through it; sideways aims it.') : sv ? (U.hm ? 'Space (or a click) serves. Hold ← or → to aim it.' : 'Flick the mouse up to serve, or press Space.') : U.hm ? 'Space as the ring closes on the ball. The arrows aim as you hit. Or point at their half and click.' : 'The paddle follows the mouse. Flick up through the ball to hit it. Space works too.');
  }
  function start() {
    S = fresh(); arm = [null, null]; trail = []; if (odd()) return oddStart(); S.server = S.first = solo() ? 1 : R() < .5 ? 0 : 1; S.phase = 'serve'; S.t = 0; place(); bar(); if (!solo()) U.say(who(S.server).you ? 'Your serve' : `${who(S.server).cpu ? 'The computer' : who(S.server).name} serves`, 1200);
  }
  function stop() { for (const T of tags) { T.t = 0; T.e.classList.remove('on'); } const b = S.ball; S = fresh(); S.ball = b; S.phase = 'dead'; S.t = .6; arm = [null, null]; }
  // ---- the rules: who hit last, where it has come down since, whose point it is
  function point(w, why) {
    if (S.phase !== 'rally' && S.phase !== 'toss') return; S.phase = 'dead'; S.t = 0; S.n++; arm = [null, null]; const live = U.on();
    if (solo()) {
      if (w === 0) { const p = S.ball.p, k = S.shot && S.shot.kind; if (S.drill === 'serve') S.cnt.srv++; else { S.score[0]++; S.run++; S.top = Math.max(S.top, S.run); S.cnt.ret++; if (S.kindIn === 'chop') S.cnt.lift++; S.cnt[p[0] < -.12 ? 'left' : p[0] > .12 ? 'right' : 'mid']++; S.cnt.kinds[k] = (S.cnt.kinds[k] || 0) + 1; } flash = .8; snd.tone(.035, 880, .1); } else { S.run = 0; if (why) U.say(why, 900); }
      bar(); return;
    }
    if (!live) { S.server = 1 - S.server; return; }
    S.score[w]++; flash = w === 0 || two() ? 1 : .4; if (why) U.say(why, 1000); if (w === 0 || two()) { snd.tone(.045, 660, .1); snd.tone(.035, 990, .14, { at: .08 }); } else snd.tone(.035, 330, .16, { to: 280 });
    const [a, b] = S.score, t = a + b; S.server = (S.first + (a >= TO - 1 && b >= TO - 1 ? t : Math.floor(t / 2))) % 2;
    if (Math.max(a, b) >= TO && Math.abs(a - b) >= 2) { S.phase = 'over'; U.say(`${who(w).you ? 'You win' : who(w).cpu ? 'The computer wins' : who(w).name + ' wins'}`, 2400, true); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 1800); }
    else if (a >= TO - 1 && b >= TO - 1 && a === b) U.say('Deuce', 900); bar();
  }
  function event(e) {
    const b = S.ball, p = b.p, sp = Math.hypot(...b.v), g = clamp(sp / 9, .15, 1);
    if (e === 'table') { snd.tone(.16 * g, 1180 + R() * 90, .055, { to: 950 }); snd.noise(.07 * g, 3800, .025, { q: .9 }); }
    else if (e === 'net' || e === 'tape') { snd.noise(.14 * g, e === 'net' ? 420 : 900, .09, { type: 'lowpass' }); }
    else if (e === 'floor') snd.tone(.07 * g, 760, .05, { to: 620 });
    if (S.phase !== 'rally') return; const side = p[1] < NY ? 0 : 1, by = S.by, other = 1 - by;
    if (e === 'table') {
      if (S.expect === 'own') { if (side === by) S.expect = 'opp'; else point(other, human(by) ? 'The serve has to bounce on your side first' : ''); }
      else if (S.expect === 'opp') { if (side !== by) { S.expect = 'hit'; if (solo() && by === 0) point(0); } else point(other, S.netted ? 'Net' : human(by) ? 'Into your own side' : ''); }
      else if (S.expect === 'hit') point(by, human(other) ? 'Two bounces' : '');
    } else if (e === 'floor') { if (S.expect === 'hit' || S.expect === 'gone') point(by, human(other) && !solo() ? 'Missed it' : solo() ? 'Missed' : ''); else point(other, human(by) ? (S.netted ? 'Net' : 'Out') : ''); }
    else if (e === 'net') S.netted = true;
  }
  // ---- a stroke: the ball leaves the paddle for a point on the other side
  function hit(s, sh) {
    sh.kind = sh.kind || 'drive'; S.shot = sh; const b = S.ball, p = b.p, ty = s ? L - sh.tu : sh.tu; const ck = CK(); let hs = sh.hs * ck.pace, w = spinFor(p, sh.tx, ty, sh.top * ck.spin, (sh.sw || 0) * ck.spin), r = null;
    for (let k = 0; k < 6; k++) { r = solve(p, w, hs, sh.tu, sh.tx, s, 1); if (!(r.r.net || r.r.out) || sh.raw || hs < 3.6) break; hs *= .86; w = w.map(x => x * .9); }   // too flat to clear the net: a slower, rounder stroke
    b.v = r.v.slice(); b.w = w; S.by = s; S.expect = sh.serve ? 'own' : 'opp'; S.netted = false; S.rally++; S.phase = 'rally'; S.t = 0;
    const P = S.P[s]; P.sw = 1; P.kind = sh.kind; P.dir = Math.sign(sh.sw || 0); P.x = mix(P.x, p[0], .7); P.z = p[2]; const pw = clamp((hs - 3) / 10, .1, 1); tock(sh.kind, pw); seam(w); trail = []; tag(s, sh.kind, sh.w);
    if (U.touch && navigator.vibrate && human(s)) navigator.vibrate(sh.kind === 'smash' ? 30 : pw > .6 ? 20 : 12);
    const O = S.P[1 - s]; O.wait = lvOf(1 - s).react; O.aim = null; if (S.rally === 3 || S.rally === 1) bar();
  }
  /** a serve: up from the hand and down on your own side first. The best of a few tries lands where it was meant to on the other side */
  function serve(s, tx, tu, back) {
    const b = S.ball, p = b.p; let best = null; p[2] = Math.max(p[2], TOP + .28);
    for (const u1 of [.2, .3, .45, .6]) for (const hs of [3.2, 4.0, 4.8, 5.6, 6.4, 7.2]) {
      const x1 = mix(p[0], tx, .35), w = spinFor(p, tx, s ? L - tu : tu, back ? -(50 + hs * 8) : 6 + hs * 2, 0), r = solve(p, w, hs, u1, x1, s, 1); if (r.r.out || r.r.net) continue;
      const q = land(p, r.v, w, s, 2); if (q.out || q.net || q.u <= NY + .05 || q.u > L - .02 || Math.abs(q.x) > W2 - .02) continue; const c = Math.abs(q.u - tu) + .6 * Math.abs(q.x - tx); if (!best || c < best.c) best = { c, v: r.v, w };
    }
    if (!best) { const w = [0, 0, 0]; best = { v: solve(p, w, 3.4, .55, p[0], s, 1).v, w }; }
    b.v = best.v.slice(); b.w = best.w; S.by = s; S.expect = 'own'; S.netted = false; S.rally = 1; S.phase = 'rally'; S.t = 0; S.P[s].sw = 1; S.P[s].kind = back ? 'chop' : 'drive'; S.P[s].dir = 0; S.shot = { kind: back ? 'chop' : 'serve' }; trail = []; seam(best.w); tock(back ? 'chop' : 'drive', .3); if (back) tag(s, 'chop');
    S.P[1 - s].wait = lvOf(1 - s).react; bar();
  }
  function feed() {   // the ball machine: a ball over to your side, faster and with more spin as it goes (in a lesson: always the same kind)
    const les = U.lesson(), k = les ? 0 : U.free ? Math.min(.85, S.run / 24) : S.fed / BALLS, b = S.ball; if (!S.fed++ && !les) U.say('Here they come', 1200); b.p = [(R() - .5) * .5, L + .28, TOP + .32]; b.v = [0, 0, 0]; const f = S.feed, kind = f === 'chop' ? 'chop' : les ? 'drive' : R() < .15 + .5 * k ? (R() < .55 ? 'chop' : 'side') : 'drive', tx = (R() - .5) * (les ? .6 : 1.1 * (.5 + k)), tu = f === 'high' ? 2.1 : les ? 2.0 + R() * .2 : mix(1.75, 2.55, R()), hs = f === 'high' ? 3.6 / CK().pace : les ? 4.4 : (kind === 'chop' ? mix(3.8, 6, k) : mix(4.2, 9.5, k)) + R(),
      w = spinFor(b.p, tx, L - tu, f === 'high' ? 5 : kind === 'chop' ? -(les ? 130 : mix(70, 150, k)) : les ? 45 : mix(40, 160, k * R()), kind === 'side' ? (R() < .5 ? -1 : 1) * mix(70, 140, k) : 0);
    const ck = CK(), r = solve(b.p, w.map(x => x * ck.spin), hs * ck.pace, tu, tx, 1); b.v = r.v.slice(); b.w = w.map(x => x * ck.spin); seam(b.w); trail = []; S.by = 1; S.expect = 'opp'; S.netted = false; S.phase = 'rally'; S.rally = 0; S.t = 0; snd.wake(); snd.noise(.06, 700, .05, { type: 'lowpass' }); snd.tone(.05, 140, .06, { to: 90 }); S.shot = { kind }; S.kindIn = kind; bar();
  }
  // ---- the players: where a returned ball will be when it is time to meet it
  /** after the bounce on s's side: past the top of the bounce, or on the way past the end. bounced: it has come down there already */
  function meet(s, ball = S.ball, bounced = S.expect === 'hit', nh = NH) {
    const b = { p: ball.p.slice(), v: ball.v.slice(), w: ball.w.slice() }; let t = 0;
    for (let i = 0; i < 600; i++) { const e = step(b, 1 / 120, nh); t += 1 / 120; if (e === 'table') { if ((b.p[1] < NY ? 0 : 1) === s) bounced = true; else if (bounced) break; }
      if (e === 'floor' || e === 'net') break; if (bounced && isLate(b.p, b.v, s)) return { x: b.p[0], y: b.p[1], z: b.p[2], t }; }
    return null;
  }
  const coming = s => S.phase === 'rally' && S.by !== s && (S.expect === 'opp' || S.expect === 'hit' || S.expect === 'own');
  function ai(s, dt) {
    const P = S.P[s], lv = lvOf(s); P.wait -= dt; const on = coming(s);
    if (on && P.wait <= 0 && !P.aim) P.aim = meet(s) || { x: S.ball.p[0] * .5, z: TOP + .25 };
    if (!on) P.aim = null; const tx = P.aim ? P.aim.x : S.phase === 'serve' && S.server === s ? P.x : P.x * .97;
    P.x += clamp(tx - P.x, -lv.run * dt, lv.run * dt); P.tz = P.aim ? P.aim.z : TOP + .2;
  }
  const aiHit = s => { const sh = aiShot(s, S.ball); if (sh) hit(s, sh); return !!sh; };
  function aiShot(s, b) {
    const lv = lvOf(s), P = S.P[s], O = S.P[1 - s], sp = Math.hypot(...b.v), spin = Math.hypot(...b.w);
    const hard = clamp((sp - 5) / 9 + spin / 450 + Math.abs(b.p[0] - P.x) / (lv.reach * 2), 0, 1);
    const far = Math.abs(b.p[0] - P.x) / (lv.reach * CK().reach); if (far > 1.6) return false; const lunge = far > 1;
    let p = mix(lv.pow[0], lv.pow[1], R()) + (U.on() ? 0 : .35 * kick); const high = b.p[2] > TOP + .3 && sp < 8, inTop = topOf(b);
    let kind = high && !lunge && R() < lv.smash ? 'smash' : R() < lv.chop + (inTop < -60 ? .2 : 0) ? 'chop' : !lunge && R() < lv.side ? 'side' : lunge || p < .22 ? 'block' : 'drive';
    let tx = clamp(-O.x * .35 + gauss() * .3, -W2 + .16, W2 - .16) + gauss() * lv.err * (1 + hard) * 1.3, tu = mix(NY + .45, L - .3, R()) + gauss() * lv.err * (1 + hard), top = 25 + 115 * p, raw = false;
    if (lunge) p = Math.min(p, .3); if (R() < lv.miss * (.25 + hard) + (lunge ? .35 * (far - 1) / .6 : 0)) { raw = true; const k = R(); if (k < .4) { tu = NY + .04; top = -20; } else if (k < .75) tu = L + .22 + R() * .2; else tx = Math.sign(R() - .5) * (W2 + .15 + R() * .15); }
    let hs = 4.4 + 8.6 * clamp(p, 0, 1), sw = gauss() * 12 * p;
    if (kind === 'smash') { hs = 12 + 2.5 * R(); top = 30; tu = mix(L - .5, L - .22, R()) + gauss() * lv.err; tx = clamp(-Math.sign(O.x || gauss()) * (.35 + .3 * R()), -W2 + .12, W2 - .12) + gauss() * lv.err; }
    else if (kind === 'chop') { hs = 3.8 + 2.2 * p; top = -(80 + 70 * R()) * lv.spin; if (!raw) tu = mix(NY + .7, L - .25, R()); }
    else if (kind === 'side') { top = (40 + 60 * p) * lv.spin; sw = (R() < .5 ? -1 : 1) * (70 + 70 * R()) * lv.spin; }
    else if (kind === 'block') { hs = Math.min(hs, 6); top = 12; }
    if ((kind === 'block' || kind === 'chop') && inTop > 110 && R() < .45 / lv.spin) { kind = 'lob'; hs = 3 + R() * .5; top = 15; tu = mix(L - .7, L - .35, R()); }   // a heavy loop it could not hold down pops up: put it away
    else top = (50 + 130 * p) * lv.spin;
    return { tx, tu, hs, top, sw, raw, kind };
  }
  // ---- a finger: the paddle goes where it is; a swipe through the ball hits it, a still paddle blocks it back
  /** a: the stroke they armed, or null for a block; b: the ball; s: whose. Null when it's out of reach */
  function yours(a, b, s) {
    const P = S.P[s], rd = s ? -1 : 1, reach = (U.touch ? .3 : .26) * CK().reach, off = (b.p[0] - P.x) * rd / reach; if (Math.abs(off) > 1) return null;
    const inTop = topOf(b), high = b.p[2] > TOP + .27; let kind = a ? a.kind || 'drive' : 'block', p = a ? a.p : .18, tx = a ? a.aim : b.p[0] * rd * .45 + gauss() * .12, top, sw = 0, hs, tu, raw = false;
    if (kind === 'drive' && p >= hardAt() && high) kind = 'smash';
    tx += off * .32; p *= 1 - .3 * off * off;
    if (kind === 'smash') { hs = 12 + 3 * clamp(p - .8, 0, .5); top = 30; tu = L - .32; tx *= 1.25; }
    else if (kind === 'chop') { hs = 3.8 + 2.6 * Math.min(1, p); top = -(90 + 80 * Math.min(1, p)); tu = NY + .6 + .6 * Math.min(1, p); }
    else if (kind === 'side') { hs = 4.6 + 7 * Math.min(1, p); top = 50 + 60 * Math.min(1, p); sw = Math.sign(a.curve) * clamp(60 + 9 * Math.abs(a.curve), 60, 150); tu = NY + .45 + .85 * Math.min(1, p); }
    else if (kind === 'block') { hs = 4.6; top = 12; tu = NY + .63;   // a still paddle gives the spin back: a heavy chop drops short, a heavy loop flies long
      if (inTop < -70) { tu -= .25 + (-inTop - 70) / 300; raw = R() < (-inTop - 70) / 160; } else if (inTop > 110) { tu += .25 + (inTop - 110) / 260; raw = R() < (inTop - 110) / 200; } }
    else { hs = 4.2 + 8.8 * Math.min(1, p) + (p > 1 ? 3 * (p - 1) : 0); top = 70 + 120 * Math.min(1, p); tu = NY + .45 + .9 * Math.min(1, p); raw = p > 1.02; }
    return { tx: rd * clamp(tx, -1.4, 1.4), tu, hs, top, sw, raw, kind };
  }
  const hardAt = () => U.lesson() ? .3 : .8;   /* how hard a swipe has to be to smash */
  function serveYou(a, s) {
    const rd = s ? -1 : 1; S.cnt.tries++; if (a.k) { const [ax, tu] = spotOf(s, a.kind === 'chop' ? 'drop' : a.kind); return serve(s, rd * ax, a.kind === 'chop' ? NY + .7 : tu, a.kind === 'chop' || a.kind === 'drop'); }
    const tx = rd * clamp(a.aim, -.65, .65), tu = a.kind !== 'chop' && a.p > .55 ? L - .25 : NY + .55 + Math.min(1, a.p) * .9; serve(s, tx, tu, a.kind === 'chop');
  }
  // ---- keys and a mouse: the paddle goes to the ball by itself; when you press decides how well it's hit, what you hold or point at decides where
  /** the keys held, as that player sees the table: [right, forward] */
  function dirOf(s) { const k = two() ? keys[s] : { l: keys[0].l || keys[1].l, r: keys[0].r || keys[1].r, u: keys[0].u || keys[1].u, d: keys[0].d || keys[1].d }; if (s && !two() || !(k.l || k.r || k.u || k.d)) return null; const f = s && !split() ? -1 : 1; return [(k.r - k.l) * f, (k.u - k.d) * f]; }
  function aimTick(s, dt) {
    const P = S.P[s], k = dirOf(s); let x = 0, u = .55; if (k) { P.um = false; x = k[0] * .82; u = k[1] > 0 ? 1 : k[1] < 0 ? 0 : .55; } else if (P.um && P.ms) { x = clamp(P.ms[0] / (W2 - .1), -.97, .97); u = P.ms[1] > .05 ? clamp((P.ms[1] - .34) / (NY - .5), 0, 1) : .55; }
    const e = 1 - Math.exp(-dt * 20); P.sx = mix(P.sx, x, e); P.su = mix(P.su, u, e);
  }
  /** where a player's next shot will land, in their own view: x, and how far along the table from their end */
  function spotOf(s, kind) {
    const P = S.P[s], x = P.sx * (W2 - .1), u = NY + (kind === 'drop' ? .27 : mix(.34, NY - .16, P.su)); if (md() !== 'cups') return [x, u]; const rd = s ? -1 : 1; let best = null, bd = .42;
    for (const c of S.cups) { if (!c.up || c.s === s) continue; const cx = c.x * rd, cu = s ? L - c.y : c.y, d = Math.hypot(cx - x, (cu - u) * .7); if (d < bd) { bd = d; best = [cx, cu]; } } return best || [x, u];   /* near a cup, the shot is for the cup */
  }
  /** the stroke for a key or a click. tq: how well it was timed, 0…1 */
  function keyShot(s, a, b, tq, w) {
    const P = S.P[s], ck = CK(), rd = s ? -1 : 1, inTop = topOf(b), sp = Math.hypot(...b.v); let kind = a.kind, raw = false, hs, top, sw = 0, [ax, tu] = spotOf(s, kind); if (kind === 'drive' && b.p[2] > TOP + .29 && tq > .42 && sp < 8.5) kind = 'smash';
    if (kind === 'smash') { hs = 12 + 2.5 * tq; top = 30; tu = Math.max(tu, L - .5); } else if (kind === 'top') { hs = 6.2 + 1.4 * tq; top = 190; } else if (kind === 'chop') { hs = 4.3 + .8 * tq; top = -(100 + 50 * tq); } else if (kind === 'side') { hs = 6 + 1.4 * tq; top = 60; sw = (Math.abs(ax) > .08 ? Math.sign(ax) : 1) * -115; }
    else if (kind === 'drop') { hs = 3.1; top = -35; } else if (kind === 'block') { hs = 4.6; top = 12; tu = NY + .63; ax = b.p[0] * rd * .45; } else { hs = 6.6 + 2.6 * tq * mix(.8, 1.1, P.su); top = 105; }
    if (md() === 'cups' && kind !== 'smash') hs = Math.min(hs, 6.2); if (inTop < -70 && (kind === 'drive' || kind === 'side') && tq < .6 && R() < .7) { raw = true; tu = NY - .05; top = 0; }   // backspin pulls a badly timed drive down into the net
    const long = Math.min(2, S.rally * (md() === 'stop' ? .13 : .07)), far = clamp(Math.abs(b.p[0] - P.x) / .2, 0, 1);   /* a long rally gets quicker and harder to keep up; so does a ball you only just get to */
    hs *= 1 + Math.min(.3, S.rally * .012); const e = ck.err * (.022 + .16 * (1 - tq)) * (1 + clamp(sp / 14, 0, .8) + long + far * .6); return { tx: rd * (ax + gauss() * e * .8), tu: tu + gauss() * e * (kind === 'drop' ? .5 : 1), hs, top, sw, raw, kind, w, k: 1 };
  }
  /** a stroke waits for the ball to be at its best. mt: where and when that is; go(shot) plays it, gone() lets the ball by */
  function keyPlay(s, dt, b, mt, go, gone) {
    const P = S.P[s], ck = CK(), a = arm[s], T0 = .05, whiff = t => { arm[s] = null; P.sw = 1; P.kind = a.kind; label(s, t); }; if (!mt) { P.late = 0; if (a && S.bt - a.bt > ck.win) arm[s] = null; return; } P.late = mt.t > .018 ? 0 : P.late + dt;
    if (a) { const age = S.bt - a.bt; if (P.late > 0) { const er = P.late - age + T0, tq = clamp(1 - Math.abs(er) / ck.win, 0, 1), w = tq > .72 ? 'Perfect' : tq > .42 ? 'Good' : er < 0 ? 'Early' : 'Late'; if (Math.abs(b.p[0] - P.x) > .26 * ck.reach) { whiff('Out of reach'); return gone(); } arm[s] = null; P.w = w; return go(keyShot(s, a, b, tq, w)); } if (age > ck.win) whiff('Too early'); return; }
    if (ck.block && P.late > .09 && Math.abs(b.p[0] - P.x) < .3) go(keyShot(s, { kind: 'block' }, b, .5)); else if (P.late > ck.win * .75) gone();
  }
  /** a player's paddle: under a finger, or on its way to the ball by itself; between shots ← and → slide it over */
  function hands(s, dt, mt) {
    const P = S.P[s], k = dirOf(s), rd = s ? -1 : 1; P.cue = mt; if (!P.km) { P.x += (P.tx - P.x) * (1 - Math.exp(-dt * 16)); return; }
    const v = CK().glide * (mt ? 1 : .4), x = mt ? mt.x : k && k[0] ? P.x + rd * k[0] : P.x * .5; P.vx = mix(P.vx, clamp((x - P.x) * 16, -v, v), 1 - Math.exp(-dt * 24)); P.x = clamp(P.x + P.vx * dt, -1.15, 1.15); P.tx = P.x;
  }
  // ---- the game going on
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); kick = m.kick || 0; S.t += dt; if (!document.hasFocus()) for (const k of keys) k.l = k.r = k.u = k.d = 0; if (U.open()) { for (const T of tags) if (T.t > 0) { T.t = 0; T.e.classList.remove('on'); } lg.hidden = true; } if (U.open() && U.on()) return;
    for (const s of [0, 1]) if (human(s)) aimTick(s, dt); if (U.motion && U.motion.on && human(0)) { S.P[0].km = false; S.P[0].tx = clamp(U.motion.tilt[0] / 18, -1.2, 1.2) * .85; } if (odd()) return oddTick(dt, m); S.bt += dt;
    for (const s of [0, 1]) {
      const P = S.P[s]; P.sw = Math.max(0, P.sw - dt * 3.2); P.yo *= Math.exp(-dt * 7);
      if (human(s)) { hands(s, dt, coming(s) ? meet(s) : null); P.tz = S.expect === 'hit' && S.by !== s ? clamp(S.ball.p[2], TOP + .05, TOP + .6) : TOP + .22; } else if (!mach(s)) ai(s, dt); P.z += (P.tz - P.z) * (1 - Math.exp(-dt * 9)); P.roll = mix(P.roll, clamp((S.ball.p[0] - P.x) * (s ? -3 : 3), -.8, .8), 1 - Math.exp(-dt * 6));
    }
    const b = S.ball;
    if (S.phase === 'serve') {
      const s = S.server, P = S.P[s], yours = human(s) && !mach(s); b.p = [clamp(P.x, -.55, .55) + (s ? -.1 : .1), PY[s] + (s ? -.08 : .08), TOP + .17 + .02 * Math.sin(time * 3)]; b.v = [0, 0, 0]; b.w = [0, 0, 0];
      if (solo() && !S.drill) { if (S.t > (S.fed ? 1.6 : 1.2)) { if (S.fed >= BALLS && !U.free) return over(); feed(); } }
      else if (!yours && S.t > (U.on() ? 1.1 : 1.5)) { S.phase = 'toss'; S.t = 0; b.v = [0, 0, 2.3]; }
      else if (yours && arm[s] && S.bt - arm[s].bt < .3) { const a = arm[s]; arm[s] = null; serveYou(a, s); }
    } else if (S.phase === 'toss') {
      const n = Math.ceil(dt * 240); for (let k = 0; k < n; k++) { b.v[2] -= GR * dt / n; b.p[2] += b.v[2] * dt / n; } if (b.v[2] < 0 && b.p[2] < TOP + .3) { const s = S.server; const lv = lvOf(s); serve(s, clamp(gauss() * .35, -.6, .6), R() < .7 ? mix(NY + .5, L - .3, R()) : L - .2, R() < lv.chop * 1.4); }
    } else if (S.phase === 'rally' || S.phase === 'dead') {
      const q = 1 - S.by; if (S.phase === 'rally' && human(q) && !mach(q) && S.P[q].km && S.expect !== 'gone') { const P = S.P[q]; keyPlay(q, dt, b, coming(q) ? P.cue : null, sh => hit(q, sh), () => { S.expect = 'gone'; }); }
      const n = Math.max(2, Math.ceil(dt * 480)), h = dt / n;
      for (let k = 0; k < n; k++) {
        const e = step(b, h); if (e) event(e); if (S.phase !== 'rally') { if (S.phase === 'dead') continue; else break; }
        if (S.expect !== 'hit') continue; const s = 1 - S.by, P = S.P[s]; if (mach(s)) continue; const late = isLate(b.p, b.v, s);
        if (human(s)) { if (!P.km && touchPlay(s, b, late, sh => hit(s, sh)) === false) S.expect = 'gone'; }   // out of reach: it goes past them
        else if (late && !aiHit(s)) S.expect = 'gone';
      }
      if (S.expect === 'gone' && (b.p[2] < .1 || Math.abs(b.p[1] - NY) > 2.4)) point(S.by, human(1 - S.by) && !solo() ? 'Missed it' : solo() ? 'Missed' : '');
      if (S.phase === 'rally' && S.t > 6) point(1 - S.by, '');
      if (S.phase === 'dead' && S.t > (S.drill === 'serve' ? .8 : U.on() ? 1.1 : 1.4)) { if (solo()) next(); else { S.phase = 'serve'; S.t = 0; place(); bar(); if (U.on() && human(S.server)) U.say(who(S.server).you ? 'Your serve' : `${who(S.server).name} serves`, 800); } }
    }
    trail.push([b.p[0], b.p[1], b.p[2]]); if (trail.length > 10) trail.shift();
    const wl = Math.hypot(...b.w); if (wl > 1 && S.phase !== 'serve') { bq = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, Math.min(wl * .075, 12) * dt), bq); const n = Math.hypot(...bq); bq = bq.map(x => x / n); }   // the seam turns the way the ball spins, slowed down to be seen
  }
  /** a finger's ball, one small step at a time: a swipe hits it as soon as it's there, else the paddle blocks it at the last moment. False: it got by */
  function touchPlay(s, b, late, go) {
    const P = S.P[s], a = arm[s], ready = (s ? L - b.p[1] : b.p[1]) < .95 && (s ? b.v[1] > 0 : b.v[1] < 0) && b.p[2] > TOP; if (!ready) return true; if (a && a.kind === 'drive' && a.p >= hardAt() && b.v[2] > 0 && b.p[2] < TOP + .28 && b.p[2] + b.v[2] ** 2 / (2 * GR) > TOP + .3) { a.bt = Math.max(a.bt, S.bt - .2); return true; }   /* a hard swipe waits for a high ball to come up, and smashes it */
    if (a && S.bt - a.bt < .26 && Math.abs(b.p[0] - P.x) < (U.touch ? .3 : .26) * CK().reach) { arm[s] = null; const sh = yours(a, b, s); if (sh) { go(sh); return true; } }
    if (!late) return true; const sh = yours(null, b, s); if (sh) go(sh); return !!sh;
  }
  /** on with practice: '' the machine feeds you, 'serve' you serve and serve */
  function next() { if (S.drill === 'serve') { S.server = 0; S.phase = 'serve'; S.t = 0; S.expect = ''; trail = []; bar(); return; } if (S.fed >= BALLS && !U.free) return over(); feed(); }
  function drill(k) { S.drill = k; S.feed = ''; S.cnt.srv = S.cnt.tries = 0; arm = [null, null]; S.expect = ''; next(); bar(); }
  function place() { for (const s of [0, 1]) { const P = S.P[s]; P.aim = null; if (!human(s)) P.x = mix(P.x, (R() - .5) * .3, .5); } }
  function over() { S.phase = 'over'; if (solo() && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bestK(), S.best); } bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 600); }
  /* ---- odd: the odd modes. No serves: a ball drops in from the lamp for one side to play, and S.B holds every ball, each with its own story:
     by: who hit it last (it's the other one's to play), n: whether it has come down on their side, wait: until it drops in, live: still played for */
  const newBall = (i, to, wait) => ({ i, to, wait, off: 0, live: false, p: [0, -9, -9], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], by: 1 - to, n: 0, net: false, toss: true, hits: 0, kind: '', col: 0, tr: [], late: [0, 0], gone: false, mt: null });
  const SAY = { cups: 'Knock their cups over', net: 'Mind the net', more: 'It starts with one ball', color: 'Watch the color', stop: 'Wait for the beat' };
  function oddStart() { S.phase = 'odd'; S.t = 0; S.B = [newBall(0, solo() ? 0 : R() < .5 ? 0 : 1, 1.1)]; S.ball = S.B[0]; if (md() === 'cups') setCups(); bar(); U.say(SAY[md()], 1500); }
  const setCups = () => { S.cups = []; for (const s of solo() ? [1] : [0, 1]) CUPS.forEach(([x, u], i) => S.cups.push({ s, i, x, y: s ? NY + u : NY - u, up: true, t: 0, z: TOP, in: time + i * .06, p: null, v: null, q: null, w: null })); };
  function throwIn(b) {
    const f = b.to ? 1 : -1; b.p = [(R() < .5 ? -1 : 1) * .25, b.to ? L - .5 : .5, TOP + .72]; b.v = [0, f * .85, 0]; b.w = [0, 0, 0]; b.by = 1 - b.to; b.n = 0; b.toss = true; b.net = false; b.live = true; b.gone = false; b.wait = 0; b.hits = 0; b.col = R() * 3 | 0; b.tr = []; b.late = [0, 0]; b.kind = ''; S.P[b.to].wait = .1; S.rally = 0; if (md() === 'net') S.nt = NH; snd.noise(.05, 900, .07, { type: 'lowpass' });
  }
  /** s hits ball b */
  function strike(s, b, sh) {
    const m = md(), ck = CK(), ty = s ? L - sh.tu : sh.tu, kind = sh.kind; b.hits++; S.hitN++; if (m === 'color' && !isCode(kind, b.col)) { S.shot = sh; stroked(s, b, sh, 4); return oddPoint(b, 1 - s, kind === 'block' ? `It wanted a ${SHOT[CODE[b.col][0]][0].toLowerCase()}` : `Not a ${SHOT[kind][0].toLowerCase()}`); }
    if (m === 'net') S.nt = Math.min(.74, NH + .042 * b.hits); if (m === 'cups' && !sh.k && human(s)) { const rd = s ? -1 : 1; for (const c of S.cups) if (c.up && c.s !== s && Math.hypot(c.x - sh.tx, c.y - ty) < .3) { sh.tx = c.x + gauss() * .03; sh.tu = (s ? L - c.y : c.y) + gauss() * .03; break; } }   /* a swipe near a cup is for the cup */
    let hs = sh.hs * ck.pace * (1 + Math.min(.3, b.hits * .012)) * (m === 'more' ? solo() ? .64 : .74 : 1), w = spinFor(b.p, sh.tx, ty, sh.top * ck.spin, (sh.sw || 0) * ck.spin), r = null; if (m === 'more') sh.tu = Math.max(sh.tu, NY + .5);
    for (let k = 0; k < 9; k++) { r = solve(b.p, w, hs, sh.tu, sh.tx, s, 1, S.nt); if (!(r.r.net || r.r.out) || sh.raw || hs < 1.7) break; hs *= .84; w = w.map(x => x * .88); }
    b.v = r.v.slice(); b.w = w; b.by = s; b.n = 0; b.net = false; b.toss = false; b.kind = kind; b.tr = []; b.late = [0, 0]; b.mt = null; b.gone = false; b.col = R() * 3 | 0; S.rally = b.hits; stroked(s, b, sh, hs); const O = S.P[1 - s]; O.wait = lvOf(1 - s).react;
    if (m === 'more' && S.hitN % (solo() ? 9 : 4) === 0 && S.B.filter(q => q.live || q.wait > 0).length < (solo() ? 3 : 4)) { const used = S.B.map(q => q.i), i = [0, 1, 2, 3].find(i => !used.includes(i)); if (i != null) { S.B.push(newBall(i, solo() ? 0 : 1 - s, .25)); U.say(['', 'Two balls', 'Three', 'Four'][S.B.filter(q => q.live || q.wait > 0).length - 1] || '', 700); } }
    if (m === 'net') { snd.tone(.03, 300 + 40 * Math.min(b.hits, 14), .07, { type: 'triangle', to: 360 + 40 * Math.min(b.hits, 14) }); }
  }
  /** the stroke itself, seen and heard */
  function stroked(s, b, sh, hs) { const P = S.P[s], p = b.p; P.sw = 1; P.kind = sh.kind; P.dir = Math.sign(sh.sw || 0); P.x = mix(P.x, p[0], .7); P.z = p[2]; tock(sh.kind, clamp((hs - 3) / 10, .1, 1)); tag(s, sh.kind, sh.w); if (U.touch && navigator.vibrate && human(s)) navigator.vibrate(14); }
  function counted(n = 1) { S.count += n; S.run += n; S.top = Math.max(S.top, S.run); snd.tone(.03, 620 + 30 * Math.min(S.run, 14), .09); bar(); }
  function oddEvent(b, e) {
    const p = b.p, g = clamp(Math.hypot(...b.v) / 9, .15, 1), side = p[1] < NY ? 0 : 1, to = 1 - b.by; if (e === 'table') { snd.tone(.16 * g, 1180 + R() * 90, .055, { to: 950 }); snd.noise(.07 * g, 3800, .025, { q: .9 }); } else if (e === 'net' || e === 'tape') snd.noise(.14 * g, e === 'net' ? 420 : 900, .09, { type: 'lowpass' }); else if (e === 'floor') snd.tone(.07 * g, 760, .05, { to: 620 });
    if (!b.live) return; if (e === 'net') { b.net = true; return; }
    if (e === 'table') { if (side === b.by) return oddPoint(b, to, b.net ? 'Net' : 'Short'); if (b.n === 0) { b.n = 1; if (solo() && b.by === 0 && !b.toss && md() !== 'cups') counted(); return; } return oddPoint(b, b.by, human(to) ? 'Two bounces' : ''); }
    if (e === 'floor') oddPoint(b, b.n ? b.by : to, b.n ? (human(to) ? 'Missed' : '') : b.net ? 'Net' : 'Out');
  }
  /** a ball is over: w won it. In "cup smash" only cups score, and winning a rally means the next ball is yours to aim */
  function oddPoint(b, w, why, cup) {
    if (!b.live || S.phase !== 'odd') return; const m = md(); b.live = false; b.off = m === 'more' ? .7 : 1.25; S.n++; b.to = solo() ? 0 : m === 'cups' ? (cup ? 1 - w : w) : S.n % 2; if (m !== 'more') arm = [null, null];
    if (m === 'more' && S.B.some(q => q !== b && (q.live || q.wait > 0))) b.dead = true;
    if (solo()) { if (w === 0) { if (cup) counted(); if (why && cup) U.say(why, 900); return bar(); } if (!U.free) S.lives--; S.run = 0; U.say(why || 'Missed', 1100); snd.tone(.04, 330, .16, { to: 280 }); bar(); if (S.lives <= 0) oddOver(); return; }
    if (m === 'cups' && !cup) { if (why) U.say(`${why}. ${who(w).you ? 'Free shot for you' : `Free shot for ${who(w).name.replace('Computer', 'the computer')}`}`, 1100); return bar(); }
    S.score[w]++; flash = Math.max(flash, .8); if (w === 0 || two()) { snd.tone(.045, 660, .1); snd.tone(.035, 990, .14, { at: .08 }); } else snd.tone(.035, 330, .16, { to: 280 }); bar(); if (S.score[w] >= GOAL[m]) return oddOver(w); U.say(cup ? why : `${why ? why + '. ' : ''}${who(w).you ? 'Your point' : `${who(w).name.replace('Computer', 'The computer')} scores`}`, 1100);
  }
  function oddOver(w) {
    S.phase = 'over'; S.t = 0; for (const b of S.B) b.live = false; if (solo()) { if (S.count > S.best) { S.best = S.count; keep.set(bestK(), S.best); } } else U.say(who(w).you ? 'You win' : `${who(w).name.replace('Computer', 'The computer')} wins`, 2200, true); bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 2000);
  }
  /** a cup in the ball's way goes over; the ball has done its work */
  function cupHit(b) {
    const s = 1 - b.by, p = b.p; for (const c of S.cups) {
      if (!c.up || c.s !== s || b.toss || time < c.in + .3) continue; const dx = p[0] - c.x, dy = p[1] - c.y, r = CR + BR * 1.5; if (dx * dx + dy * dy > r * r || p[2] > TOP + CH + BR) continue; const sp = Math.hypot(b.v[0], b.v[1]) || 1, ux = b.v[0] / sp, uy = b.v[1] / sp, k = clamp(sp * .16, .5, 1.5);
      c.up = false; c.t = 0; c.p = [c.x, c.y, TOP]; c.v = [ux * k, uy * k, .5 + .4 * R()]; c.ax = [-uy, ux, 0]; c.an = 0; c.aw = 7 + 4 * R(); b.v = [b.v[0] * -.15 + dx * 6, b.v[1] * -.15 + dy * 6, 1.5]; b.w = b.w.map(x => x * .2); snd.noise(.2, 700, .09, { q: .8 }); snd.tone(.12, 260, .1, { to: 150 }); snd.noise(.06, 2400, .05, { at: .12 });
      oddPoint(b, b.by, U.on() && human(b.by) ? 'Cup down' : 'They got a cup', true); if (S.phase === 'odd' && solo() && S.cups.every(q => !q.up)) S.setup = 1.1; return; }
  }
  /** a cup on its way over: it tips about its foot, lands on its side, rolls a little and drops off the edge if it gets there */
  function cupTick(c, dt) {
    if (c.up) return; c.t += dt; const on = Math.abs(c.p[0]) < W2 + .02 && c.p[1] > -.02 && c.p[1] < L + .02; c.v[2] -= GR * dt; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; const rest = c.an > 1.2 ? CR * .9 : .002;
    if (on && c.p[2] < TOP + rest && c.p[2] > TOP - .06) { if (c.v[2] < -.5) snd.tone(.05, 300 + 80 * R(), .06, { to: 200 }); c.p[2] = TOP + rest; c.v[2] = Math.abs(c.v[2]) > .5 ? Math.abs(c.v[2]) * .32 : 0; const f = Math.exp(-dt * 2.6); c.v[0] *= f; c.v[1] *= f; } if (c.p[2] < CR) { c.p[2] = CR; c.v = [c.v[0] * .96, c.v[1] * .96, Math.abs(c.v[2]) * .25]; } c.an = Math.min(Math.PI / 2, c.an + c.aw * dt); c.roll = (c.roll || 0) + Math.hypot(c.v[0], c.v[1]) / CR * dt * (c.an >= 1.5 ? 1 : 0);
  }
  /** a beat of the song, or one of our own when nothing is playing */
  function beatOf(dt, m) { S.beatN -= dt; if (m.onKick && S.beatN < .42) { S.beatN = 1.35; S.own = false; return true; } if (S.beatN <= 0) { S.beatN = .56; S.own = true; return true; } return false; }
  function oddTick(real, m) {
    const m0 = md(), beat = beatOf(real, m); if (S.own && m.onKick) S.beatN = 1.35; if (beat) S.bt0 = 0; else S.bt0 += real; let dt = real; if (m0 === 'stop' && S.phase === 'odd') { dt = Math.min(.045, real * (.035 + 4.3 * Math.exp(-S.bt0 / .085))); if (beat) snd.tone(.035, 1900, .02, { type: 'square' }); }
    S.bt += dt; S.nh = mix(S.nh, S.nt, 1 - Math.exp(-real * 9)); for (const c of S.cups) cupTick(c, real); if (S.setup > 0 && (S.setup -= real) <= 0) { setCups(); U.say('Six more', 900); }
    for (const b of S.B) {
      if (S.phase === 'odd') { if (b.wait > 0) { b.wait -= real; if (b.wait <= 0) throwIn(b); continue; } if (!b.live && b.off > 0) { b.off -= real; if (b.off <= 0) { if (b.dead) b.rid = true; else { if (!solo() && m0 !== 'cups' && m0 !== 'more') b.to = S.n % 2; throwIn(b); } } } }
      if (b.p[2] < -5) continue; const s = 1 - b.by, P = S.P[s]; b.mt = b.live && !b.gone ? meet(s, b, b.n > 0, S.nt) : null; if (b.mt && human(s) && P.km) { P.late = b.late[s]; const a = arm[s]; if (b === due(s)) keyPlay(s, dt, b, b.mt, sh => strike(s, b, sh), () => { b.gone = true; }); else if (b.mt.t <= .018) { P.late += dt; if (P.late > CK().win * .75) b.gone = true; } b.late[s] = P.late; }
      const n = Math.max(1, Math.ceil(dt * 480)), h = dt / n; for (let k = 0; k < n; k++) { const e = step(b, h, S.nt); if (e) oddEvent(b, e); if (!b.live) continue; if (m0 === 'cups') { cupHit(b); if (!b.live) continue; } if (!b.n || b.gone) continue; const s = 1 - b.by, late = isLate(b.p, b.v, s);
        if (human(s)) { if (!S.P[s].km && touchPlay(s, b, late, sh => strike(s, b, sh)) === false) b.gone = true; } else if (late) { const sh = oddShot(s, b); if (sh) strike(s, b, sh); else b.gone = true; } }
      if (Math.hypot(...b.v) > 2.4) b.tr.push(b.p.slice()); if (b.tr.length > 10 || Math.hypot(...b.v) <= 2.4 && b.tr.length) b.tr.shift(); const wl = Math.hypot(...b.w); if (wl > 1) { b.q = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, Math.min(wl * .075, 12) * dt), b.q); const l = Math.hypot(...b.q); b.q = b.q.map(x => x / l); }
    }
    S.B = S.B.filter(b => !b.rid); if (!S.B.length) S.B.push(newBall(0, solo() ? 0 : S.n % 2, .3));
    for (const s of [0, 1]) {
      const P = S.P[s], b = due(s), mt = b && b.mt; P.sw = Math.max(0, P.sw - real * 3.2); P.yo *= Math.exp(-real * 7); P.wait -= dt; if (human(s)) hands(s, real, mt); else { const lv = lvOf(s), tx = mt && P.wait <= 0 ? mt.x : P.x * .97; P.x += clamp(tx - P.x, -lv.run * real, lv.run * real); P.cue = null; }
      P.tz = mt ? (mt.t < .25 && b.n ? clamp(b.p[2], TOP + .05, TOP + .7) : clamp(mt.z, TOP + .05, TOP + .7)) : TOP + .22; P.z += (P.tz - P.z) * (1 - Math.exp(-real * 9)); P.roll = mix(P.roll, clamp(((b || S.ball).p[0] - P.x) * (s ? -3 : 3), -.8, .8), 1 - Math.exp(-real * 6)); if (P.cue && b) P.cue.b = b;
    }
    S.ball = S.B.find(b => b.live) || S.B[0];
  }
  /** the ball s has to see to first */
  const due = s => { let q = null; for (const b of S.B) if (b.live && !b.gone && b.by !== s && b.mt && (!q || b.mt.t < q.mt.t)) q = b; return q; };
  /** the computer's shot in an odd mode: at a cup, or what the color asks for (mostly), and a little wilder the longer it goes on */
  function oddShot(s, b) {
    const sh = aiShot(s, b), lv = lvOf(s), m = md(); if (!sh || m === 'more' && !solo() && R() < lv.miss * .55 * (S.B.filter(q => q.live).length - 1)) return null; const e = solo() ? 0 : lv.err * (.10 + b.hits * (m === 'stop' ? .09 : .05)); sh.tx += gauss() * e; sh.tu += gauss() * e;
    if (m === 'cups') { const C = S.cups.filter(c => c.up && c.s !== s); if (C.length) { const c = C[R() * C.length | 0], k = lv.err * 1.25 + .035; sh.tx = c.x + gauss() * k; sh.tu = (s ? L - c.y : c.y) + gauss() * k; sh.hs = 5 + R(); sh.top = 80; sh.sw = 0; sh.kind = 'drive'; sh.raw = false; } else { sh.hs = 5; sh.kind = 'drive'; } }
    if (m === 'color') { const wrong = !solo() && R() < lv.miss * .28 + b.hits * .008, c = wrong ? (b.col + 1 + (R() * 2 | 0)) % 3 : b.col; sh.kind = CODE[c][0]; sh.raw = sh.raw && R() < .4; if (c === 1) { sh.hs = 4.2 + R(); sh.top = -110; sh.sw = 0; } else if (c === 2) { sh.hs = 6; sh.top = 60; sh.sw = (R() < .5 ? -1 : 1) * 100; } else { sh.hs = Math.min(sh.hs, 9); sh.top = 100; sh.sw = 0; } }
    if (solo()) { sh.raw = false; sh.tx = clamp(sh.tx, -.55, .55); sh.tu = clamp(sh.tu, NY + .5, L - .3); sh.hs = Math.min(sh.hs, 5.4 + S.count * .07); if (sh.kind === 'smash') sh.kind = 'drive'; } return sh;
  }
  // ---- the picture. On a split screen each half has its own eye; the far player's is the same table turned round
  const pA = RM.pic(0, -.42, TOP - .12), pB = RM.pic(0, L + .45, TOP + .62), pE = RM.pic(W2, 0, TOP), cams = [0, 1].map(() => ({ pan: 0, lk: null }));
  function look(m, dt = .016, v = 0) {
    const C = cams[v], sp = split(), I = U.ins, il = v ? 0 : I.l, ir = sp && !v ? 0 : I.r, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 8 : 4), w = W - il - ir, h = H - t - b; let s, cy;
    const bw = pE[0] * 2 * 1.06, bh = pB[1] - pA[1];
    if (on) { s = Math.max(Math.min(h / bh, w / bw), W / (2 * CAM.tx), H / (2 * CAM.ty)); const over = Math.max(0, s * bh - h); cy = t + h / 2 + s * (pA[1] + pB[1]) / 2 - over * .35; }
    else { s = Math.min(w / (bw * 1.15), h / (bh * 1.3)); cy = t + h * .52 + s * (pA[1] + pB[1]) / 2; }
    const more = U.touch || !on ? 0 : Math.max(0, s * pE[0] * 1.34 - w / 2); C.pan = mix(C.pan, clamp(S.P[v].x * (v ? -1 : 1) * 1.5, -1, 1) * more, 1 - Math.exp(-dt * 5));   /* a table wider than its half of the glass slides with the paddle */
    s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0)); RM.look(s, clamp(il + w / 2 - C.pan, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0); C.lk = { s: RM.s, cx: RM.cx, cy: RM.cy, turn: 0 }; if (v) { G.VP = mul(G.VP, FLIP); G.eye = [-CAM.eye[0], L - CAM.eye[1], CAM.eye[2]]; }
  }
  // ---- the odd things: paper cups with a rolled rim, netting that climbs, a ring of chalk
  const CUPO = [.72, .10, .035, .55], CUPW = [.86, .82, .74, .6], CUPI = [.70, .66, .58, .7];
  const cupM = G.mesh(lathe([[0, .004, CUPI], [.0335, .004, CUPO], [.0372, .040, CUPW], [.0405, .066, CUPO], [CR - .002, CH - .006, CUPW], [CR + .0025, CH - .004, CUPW], [CR + .0025, CH, CUPW], [CR - .0005, CH, CUPI], [.0350, .010, CUPI], [0, .010]], 36));
  const ROW = .042, NC = [.016, .019, .030, .8], rowM = G.mesh(join(crate(PX, .0012, .0016, NC, [0, 0, .0016]), ...Array.from({ length: 45 }, (_, i) => crate(.0016, .0012, ROW / 2, NC, [(i - 22) * PX / 22, 0, ROW / 2])))), filmM = G.mesh(crate(PX, .0006, .5, [.02, .024, .04, .9], [0, 0, .5])), tapeM = G.mesh(crate(PX + .004, .0032, .0085, [.80, .80, .77, .7])), postM = G.mesh(join(crate(.0085, .0085, .5, [.03, .032, .038, .35], [0, 0, .5]))), capM = G.mesh(crate(.0125, .0125, .009, [.10, .105, .12, .3]));
  const RINGM = G.mesh(lathe([[.84, 0, [1, 1, 1, 1]], [1, 0]], 48)), DOTM = G.mesh(lathe([[0, 0, [1, 1, 1, 1]], [1, 0]], 24));
  const at0 = (x, y, z, q = [0, 0, 0, 1], s = 1) => pose([x, y, z], q, s), tall = (M, k) => { for (let i = 8; i < 11; i++) M[i] *= k; return M; };
  /** the net, higher than it was: rows of netting under a white tape, between posts that climb with it */
  function tallNet(al) {
    const h = S.nh; if (h < NH + .004) return; for (const x of [-PX, PX]) { G.draw(postM, tall(at0(x, NY, TOP), h + .006), { shine: .7 }); G.draw(capM, at0(x, NY, TOP + h + .006), { shine: .7 }); } G.draw(tapeM, at0(0, NY, TOP + h - .0085), { shine: .3 }); if (h > NH + .03) G.draw(tapeM, at0(0, NY - .0005, TOP + NH - .0085), { tint: [.10, .11, .15], shine: .1 });
    for (let z = h - .017; z > NH - .001; z -= ROW) { const d = Math.min(ROW, z - NH + .002); G.draw(rowM, tall(at0(0, NY, TOP + z - d), d / ROW), { shine: .2 }); } G.draw(filmM, tall(at0(0, NY, TOP + NH - .01), h - NH), { al: al * .30, shine: 0 });
  }
  function drawCups() {
    for (const c of S.cups) { const a = clamp((time - c.in) * 5, 0, 1); if (a <= 0) continue; if (c.up) { const pop = 1 + .22 * Math.sin(a * Math.PI) * (1 - a); G.draw(cupM, tall(at0(c.x, c.y, TOP + (1 - ease(a)) * .3), pop), { shine: .5 }); continue; }
      if (c.t > 3.4) continue; const tip = qAxis(c.ax[0], c.ax[1], 0, c.an), q = qMul(tip, qAxis(0, 0, 1, (c.roll || 0))); G.draw(cupM, pose(c.p, q, 1), { shine: .5, al: clamp((3.4 - c.t) * 2.5, 0, 1) }); }
  }
  function drawBat(s) {
    // each stroke moves the paddle its own way: up and over for topspin, down and under for a chop, across for sidespin, long and flat for a smash
    const P = S.P[s], sw = P.sw, f = sw > 0 ? Math.sin(Math.min(1, 1 - sw) * Math.PI) : 0, k = P.kind || 'drive', d = s ? -1 : 1, wind = P.cue && P.cue.t < .3 && !sw ? 1 - P.cue.t / .3 : 0; let fy = .18 * f, fz = 0, fx = 0, pitch = -.25 - .6 * sw, roll = P.roll;
    if (k === 'drive') { fz = .16 * f; pitch = -.3 - .9 * sw; } else if (k === 'top') { fy = .12 * f; fz = .27 * f; pitch = -.5 - 1.0 * sw; } else if (k === 'smash') { fy = .3 * f; fz = -.06 * f; pitch = -.45 - .6 * sw; } else if (k === 'chop') { fy = .1 * f; fz = -.14 * f; pitch = -.25 + 1.15 * sw; }
    else if (k === 'side') { fx = -.16 * f * (P.dir || 1) * d; fz = .05 * f; roll += .75 * sw * (P.dir || 1); } else if (k === 'block') { fy = .05 * f; pitch = -.15; } else if (k === 'drop') { fy = .07 * f; fz = -.03 * f; pitch = -.1 + .5 * sw; }
    fy -= .07 * wind; fz -= .05 * wind; const q = qMul(qAxis(0, 0, 1, s ? Math.PI : 0), qMul(qAxis(0, 1, 0, roll), qAxis(1, 0, 0, pitch)));
    G.draw(batM, pose([P.x + fx, P.y + d * fy, P.z + fz], q, 1.25), { shine: .6 });
  }
  /** a ball, and behind it a streak in the color of the stroke that sent it: stronger the more it spins */
  function drawBall(b, q, M, tint, tr, sk, on) {
    G.draw(M, pose(b.p, q, BR * SHOW), { shine: .45, tint }); const sp = Math.hypot(...b.v), c = (SHOT[sk] || SHOT.serve)[1], spun = clamp(Math.hypot(...b.w) / 140, 0, 1); if (!(sp > 2.5 && sk !== 'block' && tr.length > 2 && on)) return; const al = (sk === 'smash' ? .5 : .26 + .26 * spun) * clamp((sp - 2.5) / 5, .45, 1);
    for (let i = 1; i < tr.length; i++) { const a = G.at(...tr[i - 1]), e = G.at(...tr[i]), wpx = Math.max(.8, RM.s * BR * SHOW * .75 / e[3]); G.line(a[0], a[1], e[0], e[1], wpx * i / tr.length * .9, wpx * (i + 1) / tr.length * .9, tint && tint !== WHITE ? tint.map(v => Math.min(1, v * 1.2 + .1)) : c, al * i / tr.length, 'line', 0, e[2]); } G.flush(true); G.solid();
  }
  const WHITE = [1, 1, 1];
  function draw(m, dt) {
    if (!U.layout()) return; const sp = split(); dv.hidden = !sp; U.root.classList.toggle('sp', sp && G.W > 820 && !U.side); U.root.style.setProperty('--sy', U.up ? '58%' : '62%'); G.begin(); for (const T of tags) if (T.t > 0 && (T.t -= dt) <= 0) T.e.classList.remove('on');
    for (const v of sp ? [0, 1] : [0]) { if (sp) G.pane(v * .5, .5); look(m, dt, v); scene(m, v, sp); } if (sp) G.pane();
  }
  function scene(m, v, sp) {
    const k = m.kick || 0, g = .25 + .4 * k + .2 * (m.bass || 0) + .6 * flash, od = odd(), balls = od ? S.B.filter(b => b.p[2] > -5) : [S.ball]; G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .03 * k });
    G.lights = [[0, .7, 2.38, .35, [2.6, 2.25, 1.75]], [0, 2.04, 2.38, .35, [2.6, 2.25, 1.75]], [0, 2.5, 3.1, 1.5, [.5, .55, .7]], [0, 5.0, 2.5, 1.2, [1.4, .35, .14]], [0, -2.6, 2.4, 2, [1.2, 1.05, .9]]]; if (v) for (const l of G.lights) { l[0] *= -1; l[1] = L - l[1]; } G.sky = [.16, .15, .17]; G.gnd = [.20, .06, .04];
    for (const b of balls) { const over = Math.abs(b.p[0]) < W2 && b.p[1] > 0 && b.p[1] < L && b.p[2] > TOP - .01, zg = over ? TOP + .001 : .001, u = clamp(1 - (b.p[2] - zg) / 1.4, 0, 1); G.flat(b.p[0], b.p[1], zg, BR * SHOW * (1.3 + 1.5 * (1 - u)), BR * SHOW * (1.2 + 1.4 * (1 - u)), [0, 0, 0], .55 * u * u); }
    for (const s of [0, 1]) { if (mach(s)) continue; const P = S.P[s]; G.flat(P.x, P.y + (s ? .05 : -.05), .001, .12, .06, [0, 0, 0], .35); }
    for (const c of S.cups) { const a = c.up ? clamp((time - c.in) * 5, 0, 1) : clamp((3.4 - c.t) * 2.5, 0, 1); if (a <= 0) continue; const [x, y, z] = c.up ? [c.x, c.y, TOP] : [c.p[0] + Math.sin(c.an) * CH * .5 * -c.ax[1] * -1, c.p[1] - Math.sin(c.an) * CH * .5 * c.ax[0], c.p[2]], on = z > TOP - .05; G.flat(x, y, on ? TOP + .001 : .001, .095, .085, [0, 0, 0], .42 * a); G.flat(x, y, on ? TOP + .001 : .001, .052, .048, [0, 0, 0], .45 * a); }
    if (od && S.nh > NH + .02) G.flat(0, NY + .05, TOP + .001, W2, .05 + .16 * (S.nh - NH), [0, 0, 0], .26, 'line'); G.flush();
    G.solid(); G.draw(tableM, I4, { al: 0, deep: true }); G.draw(netM, I4, { al: 0, deep: true }); marks(v, sp); if (S.cups.length) drawCups();
    if (od) for (const b of balls) { const c = md() === 'color' ? CODE[b.col][1] : md() === 'more' ? TINT[b.i] : null; drawBall(b, b.q, c ? ballW : ballM, c || WHITE, b.tr, b.kind || 'serve', true); } else drawBall(S.ball, bq, ballM, WHITE, trail, (S.shot && S.shot.kind) || 'serve', S.phase === 'rally');
    for (const s of [0, 1]) { if (mach(s)) { G.draw(machM, I4, { shine: .8 }); G.draw(hopM, I4, { shine: 1, al: .32 }); } else drawBat(s); }
    if (od) tallNet(1); G.flush(); cues(v, sp);
  }
  /** chalk on the table for whoever plays from this end with keys or a mouse: where their next shot will land */
  function marks(v, sp) {
    for (const s of [0, 1]) {
      if (!human(s) || mach(s) || sp && s !== v || !S.P[s].km || U.touch) continue; const P = S.P[s], sv = S.phase === 'serve' && S.server === s && (!solo() || S.drill), c = P.cue; if (!sv && !(c && c.t < .9)) continue;
      const [x, u] = spotOf(s, arm[s] ? arm[s].kind : 'drive'), a = sv ? .85 : .85 * clamp((.9 - c.t) * 6, 0, 1), y = s ? L - u : u, W = { tint: [.92, .92, .88], shine: 0, al: a }; G.draw(RINGM, at0(s ? -x : x, y, TOP + .004, [0, 0, 0, 1], .085), W); G.draw(DOTM, at0(s ? -x : x, y, TOP + .004, [0, 0, 0, 1], .016), W);
    }
  }
  const hoop = (x, y, r, w, c, al) => { const n = 36; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1.25) / n * 6.2832; G.line(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, w, w, c, al, 'line', 0); } };
  /** the closing ring: it shuts on the ball at the moment to swing, and turns gold while a swing would be a good one */
  function cues(v, sp) {
    for (const s of [0, 1]) {
      const T = tags[s]; if (T.t > 0 && (!sp || s === v)) { const q = G.at(...T.p), near = !s || sp, up = (near ? 30 : 16) * (1 - (T.t / T.max) ** 2), lift = RM.s * (near ? .16 : .2) / Math.max(.5, q[3]); T.e.classList.toggle('far', !near); T.e.style.transform = `translate(${(clamp(q[0], 64, G.W - 64) + (sp ? v * G.W : 0)).toFixed(1)}px,${(q[1] - lift - up).toFixed(1)}px)`; }
      const P = S.P[s], c = P.cue; if (!human(s) || sp && s !== v || !c || arm[s] && P.km || !(S.phase === 'rally' || S.phase === 'odd')) continue; const t = c.t - .05, b = c.b || S.ball; if (t > .75 || P.km && P.late > .08) continue;
      const q = G.at(...b.p), r0 = Math.max(13, RM.s * BR * SHOW / q[3] + 6), now = t < CK().win * .28, r = r0 + 54 * clamp(t / .6, 0, 1), a = clamp((.75 - t) * 6, 0, 1), C = now ? [1, .76, .16] : [1, 1, .95]; for (const [R0, w] of now ? [[r0, 1]] : [[r0, .8], [r, 1]]) { hoop(q[0], q[1], R0, now ? 4.4 : 3, [0, 0, 0], .4 * a * w); hoop(q[0], q[1], R0, now ? 3.2 : 1.9, C, .96 * a * w); }
    }
    G.flush();
  }
  // the ball machine for practice: a green enamel drum on a tripod, a clear hopper full of balls, and a rubber nozzle pointing at you
  const MB = L + .36, HOP = [.8, .82, .78, .18], ENA = [.045, .105, .075, .28], TRIM = [.58, .60, .60, .22], DK = [.022, .023, .026, .5], shift = (m, x, y, z) => { for (let i = 0; i < m.a.length; i += 3) { m.a[i] += x; m.a[i + 1] += y; m.a[i + 2] += z; } return m; };
  const turned = (m, q) => { for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const [x, y, z] = [m[k][i], m[k][i + 1], m[k][i + 2]], [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); m[k][i] = x + w * tx + b * tz - c * ty; m[k][i + 1] = y + w * ty + c * tx - a * tz; m[k][i + 2] = z + w * tz + a * ty - b * tx; } return m; };
  const machM = G.mesh((() => {
    const parts = [shift(lathe([[0, -.095, DK], [.105, -.095, TRIM], [.122, -.086, ENA], [.128, -.07, ENA], [.128, .052, TRIM], [.131, .056, TRIM], [.131, .068, ENA], [.120, .082, DK], [.05, .092, DK], [0, .092]], 40), 0, MB, TOP + .20)], tube = lathe([[.026, 0, DK], [.030, .11, TRIM], [.036, .112, TRIM], [.036, .134, DK], [.026, .134, [.004, .004, .004, .9]], [.022, .05]], 28);
    parts.push(shift(turned(tube, qAxis(1, 0, 0, Math.PI / 2 - .12)), 0, MB - .10, TOP + .21), shift(lathe([[.019, 0, [.75, .12, .05, .3]], [.019, .006, [.75, .12, .05, .3]], [0, .008]], 20), 0, 0, 0)); parts.pop();
    for (const a of [-2.2, .05, 2.3]) { const leg = lathe([[.009, 0, DK], [.011, .80, DK], [.011, .82]], 10); parts.push(shift(turned(leg, qAxis(Math.cos(a), Math.sin(a), 0, -.28)), Math.sin(a) * .235, MB - Math.cos(a) * .235, .012)); } parts.push(shift(lathe([[.03, 0, DK], [.034, .05, TRIM], [.05, .06, DK], [0, .062]], 24), 0, MB, TOP + .045));
    for (let i = 0; i < 30; i++) { const a = i * 2.4, k = Math.floor(i / 10), r = (.022 + .064 * Math.sqrt((i % 10) / 10)) * (.82 + .1 * k); parts.push(shift(globe(1, i % 7 ? [.95, .42, .07, .5] : [.88, .86, .80, .5], () => .021), Math.cos(a) * r, MB + Math.sin(a) * r, TOP + .312 + k * .031 + (i % 3) * .006)); } return join(...parts); })()),
    hopM = G.mesh(shift(lathe([[.05, 0, HOP], [.112, .06, HOP], [.118, .15, HOP], [.122, .152, HOP], [.122, .158]], 32), 0, MB, TOP + .292));
  // ---- your hand. A finger carries the paddle, and a quick stroke arms a hit for the ball that comes; with two on one phone each has a half
  const cv = U.cv, keys = [0, 1].map(() => ({ l: 0, r: 0, u: 0, d: 0 })), fingers = new Map(), sideAt = (x, y) => !two() ? 0 : split() ? (x > G.W / 2 ? 1 : 0) : y < G.H / 2 ? 1 : 0;
  /** where a point of the glass meets a plane, in the view of the player who touched it */
  function meets(X, Y, s, n, d) { const v = split() ? s : 0, c = cams[v]; if (c.lk) Object.assign(RM, c.lk); const q = RM.hit(X - v * G.W / 2, Y, n, d); return q && isFinite(q[0]) ? q : null; }
  function follow(X, Y, s) { const flat = s && !split(), q = meets(X, Y, s, [0, 1, 0], flat ? PY[1] - .3 : PY[0] + .3); if (q) S.P[s].tx = clamp(q[0] * .92, -1.2, 1.2) * (s && !flat ? -1 : 1); S.P[s].km = false; }
  function stroke(track, s) {   // what the last tenth of a second of the finger says
    const now = performance.now(), flip = s && !split() ? -1 : 1, px = S.P[s].x * (s ? -1 : 1); while (track.length > 2 && now - track[0][2] > 140) track.shift(); if (track.length < 2) return null; const a = track[0], e = track[track.length - 1], dt = Math.max(16, e[2] - a[2]) / 1000, H = G.H;
    const up = (a[1] - e[1]) / H / dt * flip, side = (e[0] - a[0]) / H / dt * flip, m = track[track.length >> 1], c = ((m[0] - a[0]) * (e[1] - m[1]) - (m[1] - a[1]) * (e[0] - m[0])) / (H * H) * 900;
    if (up > 1.1) return { bt: S.bt, kind: Math.abs(c) > 5 ? 'side' : 'drive', p: clamp((up - 1.1) / 3.2, 0, 1.25), aim: clamp(Math.atan2(side, up) * 1.5, -1.1, 1.1) + px * .3, curve: clamp(c, -16, 16) };
    if (up < -1.6) return { bt: S.bt, kind: 'chop', p: clamp((-up - 1.6) / 3, .1, 1), aim: clamp(side * .25, -.6, .6) + px * .3 };
    return null;
  }
  /* the mouse points where the shot should land, and a click plays it. Flicks are for fingers, and for a mouse whose owner asked for them */
  const clicks = e => e.pointerType === 'mouse' && U.hm, point_ = e => { const [x, y] = U.spot(e), s = sideAt(x, y); if (!human(s)) return -1; const q = meets(x, y, s, [0, 0, 1], TOP), P = S.P[s]; if (q) { P.ms = s && !split() ? [-q[0], NY - q[1]] : [q[0], q[1] - NY]; P.um = true; } P.km = true; return s; };
  const press1 = (s, kind) => { snd.wake(); S.P[s].km = true; arm[s] = { bt: S.bt, k: 1, kind }; };
  cv.addEventListener('contextmenu', e => { if (U.on()) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (!U.on() || U.open() || e.button === 1 || e.button && !clicks(e)) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); e.preventDefault(); if (clicks(e)) { const s = point_(e); if (s < 0) return; const u = S.P[s].ms ? S.P[s].ms[1] : 9; press1(s, e.button === 2 ? 'chop' : u > -.02 && u < .3 && S.phase !== 'serve' && md() !== 'cups' ? 'drop' : 'drive'); return; }
    const [x, y] = U.spot(e), s = sideAt(x, y); if (!human(s)) return; fingers.set(e.pointerId, { s, t: [[x, y, performance.now()]] }); follow(x, y, s); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ }
  });
  cv.addEventListener('pointermove', e => {
    if (!U.on() || U.open()) return; if (clicks(e)) { if (e.movementX || e.movementY || !e.isTrusted) point_(e); return; } let f = fingers.get(e.pointerId); if (!f) { if (e.pointerType !== 'mouse') return; fingers.set(e.pointerId, f = { s: 0, t: [] }); }
    const [x, y] = U.spot(e); f.t.push([x, y, performance.now()]); if (f.t.length > 40) f.t.shift(); follow(x, y, f.s); const s = stroke(f.t, f.s); if (s) arm[f.s] = s; });
  const lift = e => { const f = fingers.get(e.pointerId); if (!f) return; if (e.pointerType !== 'mouse') fingers.delete(e.pointerId); if (!U.on() || e.type !== 'pointerup') return; const [x, y] = U.spot(e); f.t.push([x, y, performance.now()]); const s = stroke(f.t, f.s); if (s) arm[f.s] = s; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  function key(e) {
    if (!U.on() || U.open()) return false; const q = e.key.toLowerCase(), d = { arrowleft: '1l', arrowright: '1r', arrowup: '1u', arrowdown: '1d', a: '0l', d: '0r', w: '0u', s: '0d' }[q]; if (U.touch) { U.touch = false; bar(); }
    if (d) { const K = keys[d[0]], n = d[1]; S.P[two() ? +d[0] : 0].km = true; if (!K[n]) { K[n] = 1; const up = ev => { if (ev.key.toLowerCase() !== q) return; K[n] = 0; removeEventListener('keyup', up, true); }; addEventListener('keyup', up, true); } return true; }
    if (q === 'q' && !srvB.hidden) { if (!e.repeat) srvB.click(); return true; }
    for (const s of two() ? [0, 1] : [0]) { const k = (two() ? KEYS2[s] : KEYS1)[q]; if (!k) continue; if (!e.repeat && human(s)) press1(s, k); return true; } return false;
  }
  // ---- motion: lean to move, swing to hit
  function swing(s) {   // the screen is the paddle's face: tipped back it chops, a roll of the wrist through the swing puts sidespin on, a hard swing on a high ball smashes
    if (!U.on() || U.open()) return; const tw = s.twist || 0, back = s.tilt ? s.tilt[1] : 0, aim = clamp(s.side * .5 + (s.tilt ? s.tilt[0] / 40 : 0), -1, 1), a = { bt: S.bt, aim }; S.P[0].km = false;
    arm[0] = Math.abs(tw) > 25 ? { ...a, kind: 'side', p: .15 + .85 * s.power, curve: clamp(tw / 5, -16, 16) } : back < -15 ? { ...a, kind: 'chop', p: .2 + .8 * s.power } : { ...a, kind: 'drive', p: .1 + 1.0 * s.power };
  }
  /* ---- the lesson: serve, time it, aim it, spin, what to do about a chop, and the smash */
  const lesson = () => { const was = (c, k) => { c.n = c.n || {}; const now = k.split('.').reduce((a, q) => a[q] || 0, S.cnt); if (c.n[k] == null) c.n[k] = now; return now - c.n[k]; }; return [
    { say: { pc: 'Your serve. Press Space (or click). It has to bounce on your side, then on theirs. ← and → aim it.', touch: 'Your serve. Swipe up. It has to bounce on your side, then on theirs.' }, done: c => { if (S.drill !== 'serve') drill('serve'); return was(c, 'srv') > 0; } },
    { say: { pc: 'Now the machine. A ring closes on each ball: press Space as it shuts and turns gold. Send three back.', touch: 'Now the machine. Your finger is the paddle: put it in the ball’s way and swipe up through it. Send three back.' }, done: c => { if (S.drill) drill(''); return was(c, 'ret') >= 3; } },
    { say: { pc: 'Aim: hold ← or → as you hit, and watch the chalk ring on the far half. Put one on each side.', touch: 'Aim: swipe up and a little to one side. Put one on each side.' }, done: c => { const l = was(c, 'left'), r = was(c, 'right'); return l > 0 && r > 0; } },
    { say: { pc: 'Spin. X is a loop: it dips in and kicks on. Z is a chop: low, slow, and hard to lift. Land one of each.', touch: 'Spin. Swipe down for a chop: low, slow, and hard to lift. Curve a swipe up for sidespin. Land one of each.' }, done: c => { const a = was(c, 'kinds.chop'), t = was(c, 'kinds.top'), d = was(c, 'kinds.side'); return a > 0 && (t > 0 || d > 0); } },
    { say: { pc: 'Now chops, at you. Their backspin pulls a sloppy drive into the net. Loop two back with X.', touch: 'Now chops, at you. Their backspin pulls a still paddle’s ball into the net. Swipe up to lift two back.' }, done: c => { S.feed = 'chop'; const n = was(c, 'lift') >= 2; if (n) S.feed = ''; return n; } },
    { say: { pc: 'High balls. Press Space as the ring closes and it turns into a smash. Land one.', touch: 'High balls. Swipe up hard and it turns into a smash. Land one.' }, done: c => { S.feed = 'high'; const n = was(c, 'kinds.smash') > 0; if (n) S.feed = ''; return n; } }]; };
  return U.api({ T: { get S() { return S; }, swing, hit, strike, serve, solve, land, meet, drill, cams, arm1: (s, a) => { arm[s] = { bt: S.bt, ...a }; }, get arm() { return arm; } }, state: () => null, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok });
}
return { create, solve, land, step };
})();
if (typeof window !== 'undefined') window.Pingpong = Pingpong;
if (typeof module !== 'undefined') module.exports = Pingpong;
