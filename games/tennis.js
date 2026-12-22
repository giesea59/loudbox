'use strict';
/* Tennis at night under the lights, for the Games tab. games/tennis-<surface>-base.jpg is the rendered court (hard, grass or clay),
   -glow.jpg its lamps and their light alone. Both players, the ball, its shadow and the marks it leaves are live.
   A ring closes on the ball as it comes: hit as it shuts. On a phone you swipe: the way you swipe aims, how fast is the pace, a curve
   puts topspin or slice on, a short slow swipe up drops it short and a long slow one lobs; tap to toss a serve, swipe as it tops out;
   drag to move. With a mouse you point where the ball should land and click. With keys the arrows (or W A S D) move you, and aim as
   you hit: Space, X, Z, C and V are the five shots. The chalk ring on the far court is where your shot will go.
   A short set: first to four games, a tiebreak at three all. Against the computer; two on one phone (the phone flat between you) or
   one PC (the picture split, each behind their own player); a friend at the party on theirs; or alone against a ball machine.
   The odd modes (a bomb, a beach ball, a court that shrinks, two balls, lights out) have their own small set of rules: see "odd".
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/tennis.py. */
const Tennis = (() => {
const { clamp, mix, ease, V, mul, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const L = 23.77, NY = L / 2, DW = 5.485, SW = 4.115, SV = 6.40, NH = .914, NP = 1.07, PX = 6.4, BR = .033, GR = 9.81, SHOW = 2.3;
const CAM = { eye: [0, -6.5, 6.0], at: [0, 11, 0], up: [0, 0, 1], tx: .9, ty: 1.55 };
/* the surfaces: how high the ball comes up (e), how much the court grips it (mu), how its marks look and last */
const SURF = { hard: { name: 'Hard court', pace0: 1, e: .76, mu: .55, mark: [.02, .03, .07], keep: 1.6 }, grass: { name: 'Grass', pace0: 1.04, e: .66, mu: .32, mark: [.10, .12, .05], keep: 1.2 }, clay: { name: 'Clay', pace0: .94, e: .80, mu: .78, mark: [.17, .05, .02], keep: 40 } };
/* the challenge, for both players: pace of every ball, how much you are run to the ball (auto), the swing's window (win, seconds),
   how far you can reach, how far a shot strays, and how long before the hit your keys stop running you and aim instead (plant) */
const CHL = [{ pace: .84, auto: 1, win: .55, reach: 1.35, err: .5, plant: .8 }, { pace: 1, auto: .8, win: .36, reach: 1.15, err: 1, plant: .5 }, { pace: 1.12, auto: .5, win: .27, reach: 1.0, err: 1.3, plant: .36 }, { pace: 1.2, auto: 0, win: .19, reach: .92, err: 1.6, plant: .28 }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the computer: how fast it runs, how long it takes to read a ball, how far its shots stray, how often it misses, how well it picks a shot */
const LV = { easy: { run: 5.2, react: .32, err: 1.3, miss: .16, wit: .2 }, normal: { run: 6.2, react: .22, err: .8, miss: .09, wit: .5 }, hard: { run: 7.0, react: .14, err: .5, miss: .05, wit: .8 }, spar: { run: 8.6, react: .06, err: .4, miss: 0, wit: .15 }, auto: { run: 6.6, react: .2, err: .6, miss: .07, wit: .6 } };
let SHORT = false; const MODES = [['set', 'A short set', 'Serves and all, first to four games'], ['bomb', 'Hot potato', 'A bomb, ticking on the beat. No lines. Don’t be the one who has it', 'here'], ['beach', 'Beach ball', 'Huge and slow. It must never touch your side', 'here'], ['shrink', 'Shrinking court', 'Win a point and their half gets smaller', 'here'], ['twin', 'Double trouble', 'Two balls, both at once', 'here'], ['dark', 'Lights out', 'The lights only come on with the kick', 'here']];
const GOAL = { bomb: 5, beach: 7, shrink: 6, twin: 9, dark: 7 };
const HOW = { goal: 'Hit the ball back over the net before it bounces twice. A ring closes on the ball as it comes to you: hit as the two rings meet.',
  keys: [['← → ↑ ↓', 'Move. Held as you hit, they aim: left, right, long, short'], ['A D W S', 'The same, for your left hand'], ['Space', 'Drive. When you serve: once to toss the ball, once to hit it'], ['X J', 'Topspin: dips in, then kicks up'], ['Z K', 'Slice: slower, stays low'], ['C L', 'Lob, high over someone at the net'], ['V I', 'Drop shot, just over the net'], ['Q', 'In practice: serves or rallies']],
  mouse: [['Point at the far court', 'Where your shot will land. You run by yourself'], ['Click', 'Hit, as the ring closes. When you serve: once to toss, once to hit'], ['Point close to the net', 'A click there is a drop shot'], ['Right click', 'Lob']],
  touch: [['Swipe up', 'Hit, as the ring closes. The way you swipe is where it goes, and faster is harder', 'flick'], ['Curve the swipe', 'Right for topspin, left for slice', 'curve'], ['Slow swipe', 'Short is a drop shot, long is a lob', 'flick'], ['Drag', 'Move', 'drag'], ['Tap', 'Toss the ball to serve. Swipe up as it tops out', 'tap']],
  two: { keys: [['A D W S', 'Player 1, on the left: move and aim'], ['F G', 'Player 1: drive (and serve), topspin'], ['V R T', 'Player 1: slice, lob, drop shot'], ['← → ↑ ↓', 'Player 2, on the right: move and aim'], ['K L', 'Player 2: drive (and serve), topspin'], [', I O', 'Player 2: slice, lob, drop shot']], touch: [['Lay the phone flat', 'Each of you has the half nearest to you, and swipes toward the other', 'flick'], ['Or on its side', 'The picture splits: player 1 has the left half, player 2 the right']] },
  tips: ['The chalk ring on the far court shows where your shot will land. Hold a direction and it moves.', 'Wait for the ring. Early is the usual mistake.', 'Topspin stays in when you go for the corners. A drop shot is for when they stand far back.', 'On Easy and Normal you run to the ball by yourself. On Pro the running is yours.'] };
const KEYS1 = { ' ': 'drive', enter: 'drive', x: 'top', j: 'top', z: 'slice', k: 'slice', c: 'lob', l: 'lob', v: 'drop', i: 'drop' }, KEYS2 = [{ f: 'drive', ' ': 'drive', g: 'top', v: 'slice', r: 'lob', t: 'drop' }, { k: 'drive', enter: 'drive', l: 'top', ',': 'slice', i: 'lob', o: 'drop' }];
/* the balls of the odd modes: a beach ball of nearly nothing, in thin air; an iron bomb that comes back off the boards set up round the court */
const BEACH = { e: .72, mu: .2, r: .40, g: 2.9, kd: .05, wall: .5, pace0: 1 }, BOMB = { e: .70, mu: .5, r: .23, wall: .8, pace0: .8, bx: 6.0, by: 2.55 };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const netZ = x => NH + (NP - NH) * Math.min(1, (x / PX) ** 2);
const KD = .0105, KM = .00055;   /* the air: drag on a fuzzy ball, and the spin bending it. A surface (sf) may bring its own ball: r its size, g, kd, wall */
function fly(b, h, sf) {
  const v = b.v, s = Math.hypot(v[0], v[1], v[2]), c = V.cross(b.w, v), kd = sf.kd || KD, km = sf.kd ? 0 : KM;
  for (let i = 0; i < 3; i++) v[i] += (-kd * s * v[i] + km * c[i]) * h;
  v[2] -= (sf.g || GR) * h; for (let i = 0; i < 3; i++) b.p[i] += v[i] * h; const d = Math.exp(-h * .15); for (let i = 0; i < 3; i++) b.w[i] *= d;
}
/** off the court: it comes up slower, and the spin grips: topspin kicks it on and up, slice skids it low */
function bounce(b, sf) {
  const v = b.v, w = b.w, vz = Math.max(0, -v[2]), r = sf.r || BR; v[2] = vz * sf.e;
  const cx = v[0] - r * w[1], cy = v[1] + r * w[0], sl = Math.hypot(cx, cy); if (sl < 1e-4) return;
  const J = Math.min(.4 * sl, sf.mu * (1 + sf.e) * vz * .5), jx = -J * cx / sl, jy = -J * cy / sl; v[0] += jx; v[1] += jy; w[0] += 1.5 * jy / r * .4; w[1] -= 1.5 * jx / r * .4;
  const top = (w[1] * v[0] - w[0] * v[1]) / (Math.hypot(v[0], v[1]) || 1); v[2] *= 1 + clamp(top / 900, -.25, .25);   /* topspin kicks up, slice stays down */
}
/** one small step of a ball; what it met: 'court', 'net', 'tape' or '' */
function step(b, h, sf) {
  const y0 = b.p[1], z0 = b.p[2], r = sf.r || BR, wall = sf.wall || .3, X = sf.bx || 8.9, Y = sf.by || 6.4; fly(b, h, sf); const p = b.p, v = b.v;
  if ((y0 - NY) * (p[1] - NY) < 0 && Math.abs(p[0]) < PX) {
    const t = (NY - y0) / (p[1] - y0), z = z0 + (p[2] - z0) * t, top = netZ(p[0]);
    if (z < top + (sf.r ? r * .5 : -BR * .4)) { p[1] = NY - Math.sign(v[1]) * r * 1.1; v[1] *= sf.r ? -.35 : -.1; v[0] *= .4; v[2] *= .3; return 'net'; }
    if (z < top + BR) { v[1] *= .45; v[0] *= .7; v[2] = Math.abs(v[2]) * .3 + .6; return 'tape'; }
  }
  if (p[2] <= r && v[2] < 0) { p[2] = r; const was = Math.hypot(v[0], v[1]); bounce(b, sf); return Math.abs(v[2]) > .4 || was > 2 ? 'court' : ''; }
  if (p[2] < r) p[2] = r; if (Math.abs(p[0]) > X) { p[0] = Math.sign(p[0]) * X; v[0] *= -wall; } if (p[1] < -Y || p[1] > L + Y) { p[1] = clamp(p[1], -Y, L + Y); v[1] *= -wall; }
  return '';
}
/** where a ball first comes down (or meets the net) */
function land(p0, v0, w0, sf) {
  const b = { p: p0.slice(), v: v0.slice(), w: w0.slice() }, h = 1 / 120; let t = 0;
  for (let i = 0; i < 1200; i++) { const e = step(b, h, sf); t += h; if (e === 'net' || e === 'tape') return { x: b.p[0], y: b.p[1], net: true, t }; if (e === 'court' || b.p[2] <= (sf.r || BR) + 1e-4 && b.v[2] >= 0) return { x: b.p[0], y: b.p[1], t, b }; }
  return { x: b.p[0], y: b.p[1], t: 9, far: true };
}
/** the swing that sends a ball from p, spinning w, along the court at speed hs, down on (tx, ty) */
function solve(p, w, hs, tx, ty, sf) {
  let ax = tx, best = null;
  for (let it = 0; it < 3; it++) {
    const dx = ax - p[0], dy = ty - p[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, vx = ux * hs, vy = uy * hs, want = Math.hypot(tx - p[0], ty - p[1]); let lo = -14, hi = Math.max(6, hs * 1.3);
    for (let k = 0; k < 18; k++) { const vz = (lo + hi) / 2, q = land(p, [vx, vy, vz], w, sf), u = (q.x - p[0]) * ux + (q.y - p[1]) * uy; if (q.net || u < want) lo = vz; else hi = vz; }
    const v = [vx, vy, (lo + hi) / 2], r = land(p, v, w, sf); best = { v, r }; if (!r.net && Math.hypot(r.x - tx, r.y - ty) > 1.5) r.net = true; if (r.net) break; ax += (tx - r.x) * .9;
  }
  return best;
}
/** spin along the way a ball goes: top above 0 is topspin, below is slice (radians a second) */
const spinFor = (p, tx, ty, top) => { const dx = tx - p[0], dy = ty - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l * top, dx / l * top, 0]; };
const topOf = b => { const l = Math.hypot(b.v[0], b.v[1]) || 1; return (b.w[1] * b.v[0] - b.w[0] * b.v[1]) / l; };
/* ---- the players' bodies, as in games/derby.js: lofts of rings, two-bone arms and legs */
function loft(rings, seg = 16) {
  const a = [], c = [], i = []; for (const [rx, ry, z] of rings) for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2; a.push(Math.cos(t) * rx, Math.sin(t) * ry, z); c.push(1, 1, 1, .6); }
  const w = seg + 1; for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) { const p = r * w + k; i.push(p, p + 1, p + w, p + w, p + 1, p + w + 1); }
  const n = new Array(a.length).fill(0); for (let f = 0; f < i.length; f += 3) { const [p, q, s] = [i[f], i[f + 1], i[f + 2]], P = j => [a[j * 3], a[j * 3 + 1], a[j * 3 + 2]], k = V.cross(V.sub(P(q), P(p)), V.sub(P(s), P(p))); for (const j of [p, q, s]) for (let d = 0; d < 3; d++) n[j * 3 + d] += k[d]; }
  for (let r = 0; r < rings.length; r++) { const p0 = r * w, p1 = r * w + seg; for (let d = 0; d < 3; d++) { const m = n[p0 * 3 + d] + n[p1 * 3 + d]; n[p0 * 3 + d] = n[p1 * 3 + d] = m; } }
  for (let j = 0; j < n.length; j += 3) { const l = Math.hypot(n[j], n[j + 1], n[j + 2]) || 1; n[j] /= l; n[j + 1] /= l; n[j + 2] /= l; }
  return { a, n, c, i };
}
const limb = (len, r0, r1, seg = 12) => loft([[0, 0, -r0 * .9], [r0 * .6, r0 * .6, -r0 * .75], [r0, r0, -r0 * .2], [r0, r0, len * .25], [mix(r0, r1, .6), mix(r0, r1, .6), len * .7], [r1, r1, len], [r1 * .6, r1 * .6, len + r1 * .6], [0, 0, len + r1 * .9]], seg);
const blob = (rx, ry, rz, seg = 14) => loft(Array.from({ length: 11 }, (_, k) => { const t = k / 10 * Math.PI; return [Math.sin(t) * rx + 1e-4, Math.sin(t) * ry + 1e-4, -Math.cos(t) * rz]; }), seg);
/** a rotation that turns z onto d, with x as near to side as it can be */
function frame(d, side) {
  const z = V.norm(d); let x = V.sub(side, z.map(v => v * V.dot(side, z))); if (Math.hypot(...x) < 1e-4) x = Math.abs(z[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; x = V.norm(V.sub(x, z.map(v => v * V.dot(x, z)))); const y = V.cross(z, x);
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], tr = m[0] + m[4] + m[8]; let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = [(m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s, s / 4]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; }
  else if (m[4] > m[8]) { const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; }
  else { const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4, (m[3] - m[1]) / s]; }
  return q;
}
function ik(a, t, l1, l2, pole) {
  let d = V.sub(t, a), D = Math.hypot(...d); const mx = (l1 + l2) * .999; if (D > mx) { d = d.map(v => v / D * mx); D = mx; } D = Math.max(D, Math.abs(l1 - l2) + .01);
  const u = V.norm(d), x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); let p = V.sub(pole, u.map(v => v * V.dot(pole, u))); if (Math.hypot(...p) < 1e-5) p = [0, 0, 1]; p = V.norm(p);
  return [add(add(a, u, x), p, h), add(a, u, D)];
}
/** the joints from the pelvis, the spine's axis A, the left side Lf (index 0 of each pair is the right) and the front F */
function body(pel, A, Lf, F, hands, feet, knee) {
  const neck = add(pel, A, .52), head = add(neck, A, .16), sh = [add(add(neck, A, -.05), Lf, -.19), add(add(neck, A, -.05), Lf, .19)], hip = [add(pel, Lf, -.1), add(pel, Lf, .1)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .29, .3, add(add(Lf.map(v => v * (i ? 1 : -1)), A, -.6), F, -.3))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44, .44, add(knee, Lf, i ? .25 : -.25)));
  return { pel, A, L: Lf, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}
const LOOKS = [['Night white', '#E9E6DF', '#1D2C4F', '#FFD27A'], ['Court blue', '#2B5FA8', '#F0EEE8', '#9FD8FF'], ['Clay red', '#B3431F', '#F0EEE8', '#FFB07A'], ['Lawn green', '#1F6B3A', '#EDEBE3', '#B8F59A'],
  ['Sunshine', '#E8B21E', '#1B1B1F', '#FFE07A'], ['Plum', '#5B2A6E', '#E9E6DF', '#FF9BD0'], ['Black', '#1A1A1E', '#D9D6CE', '#FF6A3D']];
const lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const SKIN = [[.62, .40, .28], [.42, .26, .16], [.78, .58, .44], [.26, .15, .09]], HAIR = [[.05, .03, .02], [.16, .09, .04], [.30, .20, .10], [.02, .02, .02]];
const WORD = { drive: 'Drive', top: 'Topspin', slice: 'Slice', lob: 'Lob', drop: 'Drop shot', smash: 'Smash', volley: 'Volley', serve: '' };
const CALL = ['Love', '15', '30', '40'];
const flipP = p => [-p[0], L - p[1], p[2]], flipV = v => [-v[0], -v[1], v[2]], flipW = w => [-w[0], -w[1], w[2]], FLIP = new Float32Array([-1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, L, 0, 1]);   /* a friend sees the court from the other end, and so does player 2 on a split screen */

function create(o) {
  let S = null, surf = 'hard'; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  surf = SURF[keep.get('tennis-surf')] ? keep.get('tennis-surf') : 'hard';
  const surfMenu = () => `<p>Court</p><div class="lv sf">${Object.keys(SURF).map(k => `<button type="button" data-do="surf:${k}"${k === surf ? ' class="on"' : ''}>${SURF[k].name}</button>`).join('')}</div>`;
  const U = table(o, { id: 'tennis', short: q => { SHORT = q; }, name: 'Tennis', cpu: 'Against the computer:', solo: 'By yourself, until you’ve missed three', practice: 'Practice, no limit', get two() { return matchMedia('(pointer: coarse)').matches ? 'Two players on this phone' : 'Two players here, side by side'; }, friend: true, side: true, modes: MODES, how: HOW, lesson: () => lesson(),
    get pad() { return U && two() ? { 12: 'w', 13: 's', 14: 'a', 15: 'd', 0: 'f', 1: 'g', 2: 'v', 3: 'r', 4: 't', 5: 't', 6: 'v', 7: 'g' } : { 1: 'x', 2: 'z', 3: 'c', 4: 'v', 5: 'v', 6: 'z', 7: 'x' }; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'k', 1: 'l', 2: ',', 3: 'i', 4: 'o', 5: 'o', 6: ',', 7: 'l' },
    challenge: 'Easy slows the ball, runs you to it and gives your swing a wide window; Hard is faster with less help; Pro leaves the running to you, with tight timing and a smarter computer.',
    looksTitle: 'Your colors', looks: LOOKS, get extra() { return U && U.guest ? '' : surfMenu(); }, press: (k, b) => press(k, b),
    colors: { pt1: '#F2F4EA', pt2: '#B5BFA8', pbg: '10,16,22', pac: '#D7F04A', pon: '#141A02' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (odd()) { const g = S.score, w = g[0] > g[1] ? 0 : 1; return solo() ? `<p>${S.count} back over the net${S.count >= S.best && S.count ? ', your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${who(w).you ? 'You won' : who(w).name + ' won'}, ${g[w]} to ${g[1 - w]}.</p>`; } if (solo()) return `<p>Your longest rally: ${S.top}${S.top >= S.best && S.top ? ', your best yet' : `. Your best is ${S.best}`}.</p>`; const g = S.games, w = g[0] > g[1] ? 0 : 1; return `<p>${who(w).you ? 'You won' : who(w).name + ' won'} the set, ${g[w]} games to ${g[1 - w]}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.tennis .pl small{font-variant-numeric:tabular-nums}.tennis.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.tennis .lv.sf button.on{background:var(--pt2);color:#111;font-weight:700}.tennis .mn>div>p:first-of-type{line-height:1.35}'
    + '.tennis .tg{position:absolute;left:0;top:0;translate:-50% -100%;padding:3px 10px;border-radius:12px;background:rgba(var(--pbg),.7);font-size:14px;font-weight:700;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s}.tennis .tg.on{opacity:1;transition:none}.tennis .tg.ok{background:var(--pac);color:var(--pon)}'
    + '.tennis.sp .pb{left:10px;translate:none;width:calc(100% - 20px)}.tennis.sp .pl{flex:0 0 calc(50% - 214px)}.tennis.sp .pl+.pl{margin-left:206px}.tennis .dv{position:absolute;left:50%;top:0;bottom:0;width:4px;translate:-50% 0;background:rgb(var(--pbg));pointer-events:none}.tennis .srv{position:absolute;right:calc(var(--ir,0px) + 10px);bottom:calc(var(--ib,0px) + 12px);min-height:44px;padding:0 17px;border-radius:22px;background:rgba(var(--pbg),.8);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);font-weight:600}'; U.root.append(st);
  const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; e.hidden = true; U.root.insertBefore(e, U.$('.mn')); return e; }, dv = el('div', 'dv'), _dv = U.root.insertBefore(dv, U.$('.pb')), tags = [0, 1].map(() => { const e = el('div', 'tg'); e.hidden = false; return { e, t: 0 }; }), srvB = el('button', 'srv'); srvB.type = 'button';
  srvB.addEventListener('pointerdown', e => e.stopPropagation()); srvB.addEventListener('click', e => { e.stopPropagation(); drill(S.drill === 'serve' ? '' : 'serve'); srvB.blur(); });
  /** a word over a player's head: how well they timed it */
  const tag = (s, t, ok) => { const g = tags[s]; g.e.textContent = t; g.e.classList.toggle('ok', !!ok); g.e.classList.add('on'); g.t = .75; };
  function press(k, b) { if (!k.startsWith('surf:') || !SURF[k.slice(5)]) return; surf = k.slice(5); keep.set('tennis-surf', surf); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); S.marks = []; }
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', tex = {}, T = s => tex[s] || (tex[s] = [G.texture(B + 'tennis-' + s + '-base.jpg'), G.texture(B + 'tennis-' + s + '-glow.jpg')]);
  T(surf);
  // ---- the live things: the bodies, the racket, a felt ball with its white seam
  const M = {
    torso: G.mesh(loft([[.13, .09, -.06], [.15, .1, .02], [.145, .095, .13], [.16, .1, .28], [.18, .108, .4], [.165, .098, .47], [.09, .07, .53], [.04, .04, .555]], 18)),
    shorts: G.mesh(loft([[.15, .105, -.27], [.165, .115, -.15], [.165, .115, -.03], [.155, .105, .06], [.142, .096, .1]], 18)),
    neck: G.mesh(limb(.1, .05, .048, 10)), head: G.mesh(blob(.096, .106, .116)), hair: G.mesh(blob(.1, .11, .1)), visor: G.mesh(blob(.075, .055, .01)), band: G.mesh(loft([[.1, .108, -.02], [.1, .108, .02]], 16)),
    ua: G.mesh(limb(.29, .052, .044)), fa: G.mesh(limb(.29, .043, .034)), hand: G.mesh(blob(.034, .026, .048)), sleeve: G.mesh(limb(.12, .066, .06)),
    th: G.mesh(limb(.44, .078, .058)), leg: G.mesh(limb(.2, .088, .082)), shin: G.mesh(limb(.43, .055, .04)), sock: G.mesh(limb(.09, .044, .042)), shoe: G.mesh(blob(.05, .056, .135))
  };
  const FR = [.08, .08, .09, .3], STR = [.85, .86, .80, .7], GRIP = [.05, .05, .055, .8];
  const head = lathe([[0, -.002, STR], [.112, -.002, FR], [.112, -.011, FR], [.126, -.011, FR], [.126, .011, FR], [.112, .011, STR], [.112, .002, STR], [0, .002]], 32);
  for (let i = 0; i < head.a.length; i += 3) { head.a[i] *= .8; [head.a[i + 1], head.a[i + 2]] = [head.a[i + 2], head.a[i + 1] + .45]; [head.n[i + 1], head.n[i + 2]] = [head.n[i + 2], head.n[i + 1]]; }
  const racketM = G.mesh(join(head, limb(.2, .017, .015, 8), crate(.008, .006, .07, FR, [-.025, 0, .29]), crate(.008, .006, .07, FR, [.025, 0, .29])));
  const SEAM = Array.from({ length: 200 }, (_, i) => { const t = i / 200 * Math.PI * 2, a = .62, b = .38; return nrm([a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), 2 * Math.sqrt(a * b) * Math.sin(2 * t)]); });
  const ballM = G.mesh(globe(3, (x, y, z) => { let m = 9; for (const s of SEAM) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (d < m) m = d; } return m < .008 ? [.9, .9, .84, .8] : [.80, .92, .12, .9]; }));
  const machM = G.mesh(join(crate(.32, .28, .3, [.05, .12, .08, .4], [0, 0, .42]), crate(.07, .14, .07, [.06, .06, .07, .3], [0, -.36, .58]), crate(.3, .26, .02, [.02, .02, .025, .6], [0, 0, .1]), ...[[-.25, -.2], [.25, -.2], [-.25, .2], [.25, .2]].map(([x, y]) => crate(.03, .03, .05, [.03, .03, .03, .5], [x, y, .05])), lathe([[.12, .72, [.7, .72, .68, .2]], [.3, 1.05, [.7, .72, .68, .2]], [.3, 1.06]], 20)));
  const GORE = [[.86, .10, .08], [.93, .92, .88], [.98, .70, .05], [.93, .92, .88], [.06, .36, .72], [.93, .92, .88]], beachM = G.mesh((() => { const o = { a: [], n: [], c: [], i: [] }, put = (a, z, c) => { const r = Math.sqrt(1 - z * z), p = [Math.cos(a) * r, Math.sin(a) * r, z]; o.a.push(...p); o.n.push(...p); o.c.push(...c, .22); };   /* six gores sewn together, and a round patch at each end */
    const patch = (a0, a1, t0, t1, c, m, n) => { const b = o.a.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) put(mix(a0, a1, i / m), Math.sin(mix(t0, t1, j / n)), c); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const p = b + j * (m + 1) + i; o.i.push(p, p + 1, p + m + 1, p + m + 1, p + 1, p + m + 2); } };
    GORE.forEach((c, k) => { const a = k * Math.PI / 3; patch(a + .012, a + Math.PI / 3 - .012, -1.28, 1.28, c, 8, 22); patch(a - .012, a + .012, -1.28, 1.28, c.map(v => v * .55), 1, 22); }); for (const s of [-1, 1]) patch(0, 6.2832, s * 1.28, s * 1.5707, GORE[1], 24, 3); return o; })());
  const bombM = G.mesh(join(globe(4, [.010, .011, .016, .16]), lathe([[.30, .93, [.10, .10, .11, .3]], [.30, 1.10, [.55, .38, .12, .25]], [.27, 1.14, [.55, .38, .12, .25]], [.16, 1.14, [.02, .02, .02, .8]], [0, 1.12]], 24))), shardM = G.mesh(crate(.05, .035, .02, [.03, .03, .035, .4]));
  /* the boards round the court for the bomb: painted panels between posts, a pale cap along the top */
  const board = n => join(...Array.from({ length: n }, (_, i) => { const x = (i + .5) * 2 - n, c = i % 2 ? [.035, .16, .11, .45] : [.05, .21, .14, .45]; return join(crate(.985, .03, .23, c, [x, 0, .25]), crate(.02, .045, .25, [.02, .03, .03, .5], [x + 1, 0, .25]), crate(1, .05, .022, [.72, .72, .66, .5], [x, 0, .5])); })), sideM = G.mesh(board(14)), endM = G.mesh(board(6)), RX = 6.05 + .22, RY = 2.6 + .22, BOARDS = [[RX, NY, 1], [-RX, NY, 1], [0, L + RY, 0], [0, -RY, 0]];
  const cord = G.mesh(limb(1, .085, .085, 8)), slab = G.mesh({ a: [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], c: Array(4).fill([1, 1, 1, 1]).flat(), i: [0, 1, 2, 2, 1, 3] });
  // ---- the state of play. Sides are local: 0 is the near end (you), 1 the far end
  let time = 0, flash = 0, swell = 0, lastK = -9, beatT = .5, arm = [null, null], trail = [], bq = [0, 0, 0, 1], sendT = 0, lastDt = .016, shake = 0, booms = [];
  const pl = s => ({ x: s ? 0 : 0, y: s ? L + 1 : -1, tx: 0, ty: s ? L + 1 : -1, vx: 0, vy: 0, ph: 0, sw: 1, kind: 'drive', fore: 1, prep: 0, aim: null, wait: 0, drag: -9, srv: -1, hit: null, dPrev: 9, sx: 0, su: .62, ms: null, mt: -9, cue: null });   /* sx, su: where their next shot is aimed; ms: where the mouse points; cue: when to hit */
  const fresh = () => ({ phase: 'idle', t: 0, server: 0, first: 0, pts: [0, 0], games: [0, 0], tb: false, faults: 0, n: 0, ball: { p: [0, -1, 1], v: [0, 0, 0], w: [0, 0, 0] }, by: 0, expect: '', bounces: 0, netted: false, let: false, rally: 0, P: [pl(0), pl(1)], marks: S ? S.marks : [],
    streak: 0, top: 0, lives: 3, best: bestGet(), wait: null, faces: [R() * 4 | 0, R() * 4 | 0], heard: null, drill: '', cnt: { toss: 0, srv: 0, tries: 0, ret: 0, left: 0, right: 0, balls: 0, kinds: {} }, spot: null,
    score: [0, 0], lost: [0, 0], kv: [1, 1], count: 0, B: [], beat: 0, beatN: 0, lit: 1, next: 0 });
  const odd = () => U.on() && !!U.run && U.run !== 'set' && !U.net, md = () => odd() ? U.run : '', split = () => two() && (!U.up || !U.touch && G.W > 700), LSN = { ...CHL[0], pace: .78 };
  const CK = () => U.on() && U.lesson() ? LSN : CHL[U.on() ? U.ch() : 1], bestK = () => 'tennis-best-' + (odd() ? U.run + '-' : '') + U.challenge, sf = () => SURF[surf];
  function bestGet() { return +keep.get(bestK()) || 0; }
  const solo = () => U.mode === 'solo', two = () => U.mode === 'two' && !U.net;
  const wi = s => U.guest ? 1 - s : s, who = s => U.who[wi(s)] || { name: s ? 'Far' : 'Near' }, mach = s => s === 1 && solo() && !odd();
  const human = s => U.on() && !U.open() && (s === 0 || two()), far = s => U.net && s === 1, cpu = s => !U.on() || s === 1 && (U.mode === 'cpu' || solo() && odd());
  const lvOf = s => U.on() && solo() ? LV.spar : U.on() && U.mode !== 'auto' ? LV[U.level] || LV.normal : LV.auto;
  S = fresh();
  const call = (a, b) => S.tb ? String(a) : a >= 3 && b >= 3 ? (a === b ? '40' : a > b ? 'Ad' : '40') : CALL[Math.min(a, 3)];
  const chTag = (s, i) => { const c = i || U.challenge === 'normal' ? '' : CHN[U.ch()]; return s && c ? s + ' · ' + c : s || c; };
  function bar() {
    srvB.hidden = !(solo() && U.free && !odd() && !U.lesson()); srvB.textContent = S.drill === 'serve' ? 'Practice rallies' : 'Practice serves'; if (!U.on()) return; const lives = () => `${'●'.repeat(S.lives)}${'○'.repeat(3 - S.lives)}`;
    if (odd()) U.bar(solo() ? [{ name: U.modeName(), big: U.free ? S.streak : S.count, small: chTag(U.free ? `Longest ${S.top}` : `Best ${Math.max(S.best, S.count)} · ${lives()}`) }] : [0, 1].map(i => ({ name: who(i).name, big: S.score[i], small: chTag(S.phase === 'over' ? '' : `First to ${GOAL[md()]}`, i), on: S.phase === 'over' && S.score[i] > S.score[1 - i] })));
    else if (solo() && S.drill === 'serve') U.bar([{ name: 'Serves in', big: S.cnt.srv, small: chTag(`${S.cnt.tries} hit`) }]);
    else if (solo()) U.bar([{ name: 'Rally', big: S.streak, small: chTag(U.free ? `Longest ${S.top} · ${S.cnt.ret} of ${S.cnt.balls} back` : `Best ${Math.max(S.best, S.top)} · ${lives()}`) }]);
    else U.bar([0, 1].map(i => { const s = U.guest ? 1 - i : i; return { name: U.who[i].name, big: SHORT && S.phase !== 'over' ? S.pts[s] : S.games[s], small: chTag(S.phase === 'over' ? '' : (S.tb ? 'Tiebreak ' : '') + call(S.pts[s], S.pts[1 - s]) + (S.server === s ? ' · serving' : ''), i), on: S.server === s && S.phase !== 'over' }; }));
    hint();
  }
  function hint() {
    if (!U.on() || U.lesson()) return U.hint(''); const sv = (S.phase === 'serve' || S.phase === 'toss') && human(S.server), sp = split(), early = odd() ? S.score[0] + S.score[1] < 3 && S.count < 5 : solo() ? S.cnt.ret < 5 : S.n < 5;
    if (!early || S.phase === 'over') return U.hint('');
    if (U.side) return U.hint(sv ? (U.touch ? 'Tap to toss, swipe up as the ring closes' : 'Space to toss, and again as the ring closes') : U.touch ? 'Swipe as the ring closes. Drag to move' : 'Space as the ring closes. Arrows move and aim');
    if (sp && !U.touch) return U.hint(sv ? `${who(S.server).name}: ${S.server ? 'K' : 'F'} tosses the ball. Press it again as the ring closes.` : 'Player 1: W A S D to move, F to hit. Player 2: the arrows, and K. Hit as the ring closes.');
    U.hint(sv ? (U.touch ? 'Tap to toss the ball. Swipe up as the ring closes; sideways aims it.' : 'Space (or a click) tosses the ball. Press again as the ring closes. Hold ← or → to aim.') : U.touch ? 'Swipe as the ring closes on the ball. The way you swipe is where it goes.' : 'Space as the ring closes on the ball. The arrows move you, and aim as you hit. Or point and click.');
  }
  /* who serves to which box: the server stands right of the middle on even points (deuce), left on odd (ad) */
  const deuce = () => (S.tb ? S.pts[0] + S.pts[1] : S.pts[0] + S.pts[1]) % 2 === 0;
  const boxSign = s => (deuce() ? 1 : -1) * (s ? 1 : -1);   /* the side of the court (x) the serve must land on */
  function placeServe() {
    const s = S.server, r = 1 - s, d = deuce() ? 1 : -1; for (const P of S.P) { P.aim = null; P.hit = null; P.srv = -1; P.sw = 1; P.prep = 0; }
    const A = S.P[s], Bp = S.P[r]; A.x = A.tx = (s ? -1 : 1) * d * .9; A.y = A.ty = s ? L + .35 : -.35; Bp.x = Bp.tx = boxSign(s) * 2.8; Bp.y = Bp.ty = r ? L + 1.2 : -1.2;
    S.ball = { p: [A.x - (s ? -.25 : .25), A.y, .9], v: [0, 0, 0], w: [0, 0, 0] }; S.phase = 'serve'; S.t = 0; S.expect = ''; S.rally = 0; S.let = false; S.netted = false; trail = [];
  }
  function start() {
    S = fresh(); S.marks = []; arm = [null, null]; trail = []; booms = []; T(surf); if (odd()) return oddStart();
    if (solo()) { S.phase = 'dead'; S.t = .2; bar(); return; }
    S.server = S.first = U.net ? 0 : R() < .5 ? 0 : 1; if (SHORT) S.tb = true; placeServe(); bar(); send({ k: 'state', st: state() });
    U.say(S.server === 0 ? (U.who.length > 1 && two() ? who(0).name + ' serves' : 'Your serve') : who(1).name + ' serves', 1300);
  }
  function stop() { const b = S.ball; S = fresh(); booms = []; S.ball = b; S.server = R() < .5 ? 0 : 1; placeServe(); arm = [null, null]; }
  const send = m => { if (U.net && o.send) o.send(m); };
  /* ---- the score: points, games, a tiebreak at three all, first to four takes the set */
  function point(w, why) {
    if (S.phase !== 'rally' && S.phase !== 'toss' && S.phase !== 'serve') return; S.phase = 'dead'; S.t = 0; S.n++; arm = [null, null]; const live = U.on();
    if (!live) { S.pts[w]++; if (S.pts[w] >= 4) { S.pts = [0, 0]; S.server = 1 - S.server; } return; }
    if (solo()) { if (w === 0) return; if (!U.free) S.lives--; S.streak = 0; if (why) U.say(why, 1000); snd.tone(.04, 330, .16, { to: 280 }); bar(); return; }
    const mine = w === 0 && !two() || two(); flash = 1; cheer(mine ? .7 : .35); if (why) U.say(why, 1100);
    S.pts[w]++; const [a, b] = S.pts, l = 1 - w; let game = false;
    if (S.tb) { if (S.pts[w] >= (SHORT ? 5 : 7) && S.pts[w] - S.pts[l] >= 2) game = true; else if ((a + b) % 2 === 1) S.server = 1 - S.server; }
    else if (S.pts[w] >= 4 && S.pts[w] - S.pts[l] >= 2) game = true;
    if (game) {
      S.games[w]++; const g = S.games, tbWas = S.tb; S.pts = [0, 0]; S.faults = 0;
      if (tbWas || g[w] >= 4 && g[w] - g[l] >= 2) { S.phase = 'over'; S.t = 0; U.say(who(w).you ? 'Game, set. You win!' : `Game, set: ${who(w).name}`, 2600, true); cheer(1.2); bar(); send({ k: 'state', st: state() }); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 2200); return; }
      if (tbWas) S.tb = false; S.tb = g[0] === 3 && g[1] === 3; S.server = S.tb ? 1 - S.first : (S.first + g[0] + g[1]) % 2; if (S.tb) S.first = S.server;
      setTimeout(() => { if (U.on() && S.phase === 'dead') U.say(S.tb ? 'Tiebreak' : `Game ${who(w).you ? 'you' : who(w).name} · ${g[0]}–${g[1]}`, 1300); }, 900);
    } else setTimeout(() => { if (!U.on() || S.phase !== 'dead') return; const s = S.server, x = S.pts[s], y = S.pts[1 - s]; U.say(S.tb ? `${x}–${y}` : x >= 3 && y >= 3 ? (x === y ? 'Deuce' : `Advantage ${who(x > y ? s : 1 - s).you ? 'you' : who(x > y ? s : 1 - s).name}`) : `${CALL[x]}–${CALL[y]}`, 1000); }, 1000);
    S.faults = 0; bar(); if (U.net && !U.guest) send({ k: 'state', st: state() });
  }
  /** the receiver of a shot judges it; with a friend, their word is the one both phones keep */
  function judge(w, why) {
    if (!U.net) return point(w, why); const rcv = 1 - S.by;
    if (rcv === 0 || S.phase === 'serve') { send({ k: 'pt', w: 1 - w, n: S.n, why: why || '' }); point(w, why); }
    else if (!S.wait) S.wait = { w, why, t: 0 };
  }
  function fault(why, heard) {
    if (S.phase !== 'rally') return; if (solo()) { S.phase = 'dead'; S.t = .3; S.again = true; U.say(why || 'Fault', 900); bar(); return; } if (U.net && S.by === 0 && !heard) { if (!S.wait) S.wait = { fault: true, why, t: 0 }; return; }
    S.faults++; S.wait = null; if (S.faults >= 2) { S.faults = 0; return heard ? point(1 - S.server, 'Double fault') : judge(1 - S.server, 'Double fault'); }
    if (U.net && !heard) send({ k: 'fault', n: S.n, why }); S.phase = 'dead'; S.t = .3; S.n++; S.again = true; if (U.on()) { U.say(why || 'Fault', 900); snd.tone(.03, 440, .1, { to: 400 }); }
  }
  function cheer(k) { snd.wake(); for (let i = 0; i < 4; i++) snd.noise(.035 * k, 1800 + i * 500, 1.1 + .3 * k, { q: .5, atk: .12 + i * .05, at: i * .04 }); }
  /* ---- what the ball meets, and what the rules make of it */
  function event(e) {
    const b = S.ball, p = b.p, sp = Math.hypot(...b.v), g = clamp(sp / 25, .2, 1);
    if (e === 'court') { snd.noise(.10 * g, surf === 'clay' ? 500 : surf === 'grass' ? 650 : 900, .05, { type: 'lowpass' }); snd.tone(.05 * g, surf === 'hard' ? 210 : 160, .05, { to: 120 }); S.marks.push({ x: p[0], y: p[1], a: Math.atan2(b.v[0], b.v[1]), l: clamp(sp / 30, .3, 1), t: time }); if (S.marks.length > 40) S.marks.shift(); }
    else if (e === 'net' || e === 'tape') snd.noise(.10 * g, e === 'net' ? 300 : 700, .12, { type: 'lowpass' });
    if (S.phase !== 'rally' || S.wait) return; const side = p[1] < NY ? 0 : 1, by = S.by, other = 1 - by;
    if (e === 'tape') { if (S.expect === 'serve') S.let = true; return; } if (e === 'net') { S.netted = true; return; } if (e !== 'court') return;
    const inX = Math.abs(p[0]) <= SW + BR, inY = other ? p[1] <= L + BR : p[1] >= -BR;
    if (S.expect === 'serve') {
      const sg = boxSign(by), ok = side === other && p[0] * sg >= -BR && p[0] * sg <= SW + BR && Math.abs(p[1] - NY) <= SV + BR;
      if (ok && S.let) { S.phase = 'dead'; S.t = .3; S.n++; S.again = true; if (U.on()) U.say('Let: serve again', 900); return; }
      if (ok && solo()) { S.cnt.srv++; S.expect = 'done'; S.t = 0; U.say('In', 800); snd.tone(.05, 880, .14, { type: 'triangle' }); bar(); return; }
      if (ok) { S.expect = 'hit'; S.bounces = 1; return; } return fault(S.netted || side === by ? 'Net' : 'Fault');
    }
    if (S.expect === 'in') {
      if (side === other && inX && inY) { S.expect = 'hit'; S.bounces = 1; if (solo() && by === 0) { S.streak++; S.top = Math.max(S.top, S.streak); S.cnt.ret++; S.cnt[p[0] < -.5 ? 'left' : p[0] > .5 ? 'right' : 'mid']++; S.cnt.kinds[S.shot] = (S.cnt.kinds[S.shot] || 0) + 1; S.expect = 'done'; S.t = 0; snd.tone(.035, 660 + 40 * Math.min(S.streak, 12), .1); bar(); } return; }
      return solo() ? point(1, S.netted ? 'Net' : 'Out') : judge(other, S.netted ? 'Net' : side === by ? 'Short' : 'Out');
    }
    if (S.expect === 'hit' && side === other) { if (solo()) return point(1, 'Missed'); judge(by, S.rally === 1 && S.shot === 'serve' ? 'Ace!' : ''); }
  }
  /** a lob or a drop shot can't go slower than it takes to get there from deep in the court */
  const soft = (sh, p, hs) => sh.kind === 'lob' || sh.kind === 'drop' ? Math.max(hs, Math.hypot(sh.tx - p[0], sh.ty - p[1]) / (sh.kind === 'lob' ? 2.1 : 1.7)) : hs;
  /** a stroke from s: { tx, ty, hs, top, kind, raw }, all in this phone's own view of the court */
  function hit(s, sh) {
    const b = S.ball, p = b.p.slice(), ck = CK(); let hs = soft(sh, p, sh.hs * ck.pace * sf().pace0), w = spinFor(p, sh.tx, sh.ty, sh.top), r = null;
    for (let k = 0; k < 8; k++) { r = solve(p, w, hs, sh.tx, sh.ty, sf()); if (!r.r.net || sh.raw || hs < 9) break; hs *= .9; } if (r.r.net) r.v[2] = Math.min(r.v[2], hs * .35);
    launch(s, p, r.v, w, sh.kind, !!sh.serve); if (s === 0 && U.net) send({ k: 'hit', p: p.map(v => +v.toFixed(3)), v: r.v.map(v => +v.toFixed(3)), w: w.map(v => +v.toFixed(1)), kind: sh.kind, serve: !!sh.serve, n: S.n });
  }
  function launch(s, p, v, w, kind, serve) {
    const b = S.ball; b.p = p.slice(); b.v = v.slice(); b.w = w.slice(); S.by = s; S.expect = serve ? 'serve' : 'in'; S.bounces = 0; S.netted = false; S.let = false; S.rally++; S.phase = 'rally'; S.t = 0; S.shot = serve ? 'serve' : kind; trail = []; swing(s, p, v, kind, serve);
    const O = S.P[1 - s]; O.wait = lvOf(1 - s).react; O.aim = null; if (S.rally <= 2) bar();
  }
  /** the stroke itself, seen and heard */
  function swing(s, p, v, kind, serve) {
    const P = S.P[s], sp = Math.hypot(...v), pw = clamp(sp / 45, .1, 1); P.sw = 0; P.kind = serve ? 'serve' : kind; P.fore = kind === 'smash' || serve ? 1 : ((p[0] - P.x) * (s ? -1 : 1) >= 0 ? 1 : -1); P.prep = 0; P.hit = null;
    snd.wake(); snd.tone(.12 + .08 * pw, 520 + 120 * pw, .045, { to: 360 }); snd.noise(.14 + .1 * pw, 1500 + 900 * pw, .04, { q: 1.3 }); if (kind === 'slice' || kind === 'drop') snd.noise(.05, 3000, .08, { q: .8 });
    if (U.on() && human(s) && U.touch && navigator.vibrate) navigator.vibrate(kind === 'smash' || serve ? 24 : 14);
  }
  /* ---- the serve: a toss, then the swing as it tops out. a: { p pace 0…1.2, aim -1…1, curve, q how well it was timed 0…1 } */
  function toss(s) { if (S.phase !== 'serve' || S.server !== s) return; const P = S.P[s]; S.phase = 'toss'; if (s === 0) S.cnt.toss++; arm[s] = null; S.t = 0; P.srv = 0; S.ball.p = [P.x + (s ? -.28 : .28) * .6, P.y + (s ? -.35 : .35), 1.7]; S.ball.v = [0, 0, 5.4]; S.ball.w = [0, 0, 0]; snd.noise(.03, 900, .05, { type: 'lowpass' }); }
  function serveHit(s, a) {
    if (S.phase !== 'toss') return; if (solo()) { S.cnt.tries++; bar(); } const ck = CK(), sg = boxSign(s), far = s ? -1 : 1, lv = lvOf(s), beat = onBeat(); let q = clamp(a.q, 0, 1), err = (human(s) ? ck.err : lv.err) * (.22 + .9 * (1 - q)) + Math.max(0, a.p - 1) * 1.4;
    const tx = clamp(sg * SW / 2 + a.aim * far * SW * .6, -SW - 1, SW + 1) + gauss() * err * .55, ty = NY + far * (SV - .75 - .5 * (1 - Math.min(1, a.p))) + gauss() * err * .5;
    let hs = mix(22, 40, Math.min(1.15, a.p)), top = clamp(30 + (a.curve || 0) * 10, -60, 220); if (beat && human(s)) { hs *= 1.06; U.say('On the beat', 700); }
    S.P[s].srv = .55; S.shot = 'serve'; hit(s, { tx, ty, hs, top, kind: 'serve', serve: true, raw: q < .3 });
  }
  function serveCpu(s) {
    const lv = lvOf(s), second = S.faults > 0, wit = U.on() && U.ch() === 3 ? Math.max(lv.wit, .8) : lv.wit;
    serveHit(s, { p: second ? .3 + .25 * R() : .6 + .4 * R() * (.6 + wit * .5), aim: (R() * 2 - 1) * (second ? .4 : .9), curve: second ? 10 + R() * 6 : R() * 6, q: 1 - R() * (second ? .25 : .5) * (1.2 - wit) });
  }
  const onBeat = () => { const d = time - lastK; return Math.min(d, Math.abs(beatT - d)) < .085; };
  /* ---- where a player should meet the ball coming to them: after it bounces on their side, coming down to waist height, or as it
     passes where they stand. A ball yet to bounce (not a serve) can be met before it lands: a volley */
  function meet(s) {
    const b = { p: S.ball.p.slice(), v: S.ball.v.slice(), w: S.ball.w.slice() }, P = S.P[s], h = 1 / 60; let bounced = S.expect === 'hit', t = 0, best = null;
    for (let i = 0; i < 300; i++) { const e = step(b, h, sf()); t += h; const mySide = s ? b.p[1] > NY : b.p[1] < NY; if (e === 'net') return null;
      if (e === 'court') { if (!mySide) return null; if (bounced) break; bounced = true; continue; }
      if (!mySide) continue; const deep = s ? b.p[1] > L + .5 : b.p[1] < -.5, volley = !bounced && S.expect === 'in' && b.p[2] < 1.8 && b.p[2] > .5 && Math.abs(b.p[1] - NY) < 4 && Math.abs(P.y - NY) < 5;
      if (volley || bounced && (b.v[2] < 0 && b.p[2] < 1.15 || deep)) { best = { x: b.p[0], y: b.p[1], z: b.p[2], t }; break; } }
    return best;
  }
  /* ---- the computer: reads the ball, runs, and picks a shot */
  function ai(s, dt) {
    const P = S.P[s], lv = lvOf(s); P.wait -= dt; const coming = S.phase === 'rally' && S.by !== s && (S.expect === 'in' || S.expect === 'hit' || S.expect === 'serve');
    if (coming && P.wait <= 0 && !P.aim) { const m = meet(s); P.aim = m ? { x: m.x - (s ? -1 : 1) * .7 * (m.x * (s ? -1 : 1) > P.x * (s ? -1 : 1) - .2 ? 1 : -1), y: m.y + (s ? .35 : -.35), t: m.t } : { x: S.ball.p[0], y: P.y, t: 1 }; }
    if (!coming) P.aim = null; let tx, ty; if (P.aim) { tx = P.aim.x; ty = P.aim.y; } else if (S.phase === 'rally' && S.by === s) { tx = S.ball.p[0] * .25; ty = s ? L + 1.2 : -1.2; } else { tx = P.tx; ty = P.ty; }
    run(P, s, tx, ty, lv.run * (U.on() ? CK().pace * .5 + .5 : 1), dt);
  }
  /** move toward (tx, ty) no faster than sp, staying on your own side */
  function run(P, s, tx, ty, sp, dt) {
    tx = clamp(tx, -8, 8); ty = s ? clamp(ty, NY + 1.2, L + 5.5) : clamp(ty, -5.5, NY - 1.2); const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy), want = d < .05 ? 0 : Math.min(sp, d * 6), k = 1 - Math.exp(-dt * 9);
    P.vx = mix(P.vx, d ? dx / d * want : 0, k); P.vy = mix(P.vy, d ? dy / d * want : 0, k); P.x += P.vx * dt; P.y += P.vy * dt; P.ph += Math.hypot(P.vx, P.vy) * dt * 2.6;
  }
  const across = (s, u) => s ? NY - u : NY + u;   /* a point u meters past the net on the other side */
  const aiHit = s => { const sh = aiShot(s, S.ball, S.expect === 'in'); if (sh) hit(s, sh); return !!sh; };
  function aiShot(s, b, vol) {
    const P = S.P[s], O = S.P[1 - s], lv = lvOf(s), d = Math.hypot(b.p[0] - P.x, b.p[1] - P.y), reach = 1.55 * (U.on() && s === 1 ? 1 : 1.1); if (d > reach * 1.25 || b.p[2] > 3.3 + (b.r > .3 ? .5 : 0)) return null;
    const wit = U.on() && U.ch() === 3 && s === 1 ? Math.max(lv.wit, .85) : lv.wit, sp = Math.hypot(...b.v), hard = clamp(sp / 40 + Math.max(0, d - reach * .6) / reach + Math.abs(topOf(b)) / 500, 0, 1.4), net = Math.abs(P.y - NY), oNet = Math.abs(O.y - NY);
    let kind = 'drive', hs = 21 + 13 * R() * (.6 + .4 * wit), top = 110 + 120 * R(), u = 7.6 + 2.6 * R(), tx = R() < wit ? -Math.sign(O.x || gauss()) * mix(1.6, 3.6, R()) : (R() * 2 - 1) * 3;
    if (b.p[2] > 2.1 && net < 8) { kind = 'smash'; hs = 30 + 4 * R(); top = 20; u = 8 + 2 * R(); }
    else if (oNet < 5 && R() < .1 + .35 * wit) { kind = 'lob'; hs = 10.5 + R(); top = 60; u = 10 + .6 * R(); }
    else if (oNet > 12.5 && net < 8.5 && R() < .25 * wit) { kind = 'drop'; hs = 7.5 + R(); top = -140; u = 2.2 + .6 * R(); }
    else if (R() < .22) { kind = 'slice'; hs = 17 + 6 * R(); top = -(70 + 50 * R()); u = 8.4 + 2 * R(); }
    else if (vol) { kind = 'volley'; hs = 16 + 8 * R(); top = 20; u = 7 + 3 * R(); }
    const k = S.kv[1 - s]; if (k < 1) { tx *= k; u = Math.max(1.6, u * k * .92); }   /* a court that has shrunk */
    tx = clamp(tx, -SW + .4, SW - .4); const e = lv.err * (.35 + .6 * hard) * .6; tx += gauss() * e; u += gauss() * e; let raw = false;
    if (R() < lv.miss * (.3 + .7 * hard)) { raw = true; const k = R(); if (k < .35) { u = .3; top = 0; } else if (k < .7) u = 12.6 + R() * 1.5; else tx = Math.sign(R() - .5) * (SW + .4 + R()); }
    return { tx: clamp(tx, -7, 7), ty: across(s, clamp(u, .2, 15)), hs, top, kind, raw };
  }
  /** how far the ball is from where your racket meets it best, and how far you can reach */
  function reachOf(s, b = S.ball) { const P = S.P[s], rd = s ? -1 : 1, fore = (b.p[0] - P.x) * rd >= 0 ? 1 : -1; return { d: Math.hypot(b.p[0] - P.x - rd * fore * .72, b.p[1] - P.y - rd * .25), r: 1.25 * CK().reach + (b.r || 0) }; }
  /** where a player's next shot is aimed with keys or a mouse, in their own view: x, and how far past the net */
  const spotOf = (s, kind) => { const P = S.P[s], k = S.kv[1 - s], D = NY * k; return [P.sx * (md() === 'beach' ? DW : SW) * k, kind === 'drop' ? 2.3 * Math.min(1, k * 1.3) : kind === 'lob' ? D - 1.6 * k : mix(.35, .9, P.su) * D]; };
  const timing = tq => tq > .72 ? 2 : tq > .42 ? 1 : 0, judged = (s, tq, early) => { if (U.on() && human(s)) tag(s, timing(tq) === 2 ? 'Perfect' : timing(tq) ? 'Good' : early ? 'Early' : 'Late', timing(tq) === 2); };
  /* ---- you: a: { kind drive | lob | drop, p pace, aim (radians off straight), curve, at; k: keys or mouse, aimed at spotOf }; how well you met it counts too */
  function yours(s, a) { const r = shotOf(s, a, S.ball, S.expect === 'in'); if (!r) return false; hit(s, r.sh); if (r.q > .85 && U.on() && r.sh.kind !== 'drop' && r.sh.kind !== 'lob') snd.tone(.03, 1320, .08, { at: .02 }); return true; }
  function shotOf(s, a, b, volley) {
    const P = S.P[s], rd = s ? -1 : 1, { d, r: reach } = reachOf(s, b), ck = CK(), age = (performance.now() - a.at) / 1000, k = S.kv[1 - s];
    if (d > reach || b.p[2] > 3.2 + (b.r || 0)) return null; const tq = clamp(1 - Math.abs(age - .12) / ck.win, 0, 1), q = .5 * clamp(1 - d / reach, 0, 1) + .5 * tq; judged(s, tq, age > .12);
    let kind = a.kind, p = a.p, hs, top, u, c = a.curve || 0;
    if (kind === 'drive' && b.p[2] > 2.1 && !(a.k && c)) kind = 'smash';
    if (kind === 'smash') { hs = 30 + 5 * Math.min(1, p); top = 20; u = 8.6; }
    else if (kind === 'lob') { hs = 10 + 2.5 * q; top = 60; u = 10.3; }
    else if (kind === 'drop') { hs = 7.6; top = -140; u = 2.3; }
    else { hs = 14 + 19 * Math.min(p, 1.2); u = 7 + 3.8 * Math.min(p, 1) + Math.max(0, p - 1) * 6; top = 70 + 60 * Math.min(1, p);
      if (c > 3) { kind = 'top'; top = clamp(120 + c * 14, 120, 330); } else if (c < -3) { kind = 'slice'; top = -clamp(60 + -c * 9, 60, 200); hs *= .82; u = Math.min(u, 9.5); }
      if (volley) { kind = 'volley'; hs *= .8; top = 15; u = Math.min(u, 9); } }
    const e = ck.err * (.38 + 1.0 * (1 - q)) * (kind === 'smash' ? .6 : 1); let ax;
    if (a.k) { const sp = spotOf(s, a.kind); ax = sp[0]; u = sp[1]; hs *= mix(.84, 1.04, P.su) * (timing(tq) === 2 ? 1.12 : 1); } else { ax = Math.tan(clamp(a.aim, -.9, .9)) * 10 + (P.x * rd) * .25; if (k < 1) { ax *= k; u = Math.max(1.6, u * k * .92); } }
    ax += gauss() * e * .7; u += gauss() * e * .55;
    return { q, sh: { tx: clamp(rd * ax, -7, 7), ty: across(s, clamp(u, .3, 15)), hs, top, kind, raw: q < .25 || p > 1 } };
  }
  /* ---- the ball machine, for a rally by yourself: faster, wider and with more spin as your rally grows */
  const next = () => { S.again = false; S.t = 0; if (S.drill === 'serve') { S.sn = (S.sn || 0) + 1; S.pts = [S.sn, 0]; S.server = 0; placeServe(); bar(); } else if (S.drill === 'still') { S.phase = 'still'; S.ball = { p: [0, L + .45, 1], v: [0, 0, 0], w: [0, 0, 0] }; S.expect = ''; } else feed(); };
  /** practice: '' the machine feeds you, 'serve' you serve and serve, 'still' nothing comes (the lesson's running) */
  function drill(k) { S.drill = k; S.spot = null; S.cnt.tries = S.cnt.srv = 0; arm = [null, null]; next(); bar(); }
  function feed() {
    if (!S.cnt.balls++ && !U.lesson()) U.say('Here they come', 1200); const k = U.lesson() ? 0 : Math.min(1.5, S.streak / 18), b = S.ball; b.p = [(R() - .5) * .4, L + .45, 1.0]; b.v = [0, 0, 0]; b.w = [0, 0, 0]; S.expect = ''; const sl = R() < .1 + .25 * k;
    hit(1, { tx: (R() * 2 - 1) * Math.min(3.8, 3.4 * (.45 + .55 * k)), ty: across(1, U.lesson() ? 5 + R() : mix(6.5, 10.3, R())), hs: U.lesson() ? 20 : mix(15, 27, k) + R() * 2, top: U.lesson() ? 40 : sl ? -(60 + 60 * k) : 60 + 140 * k * R(), kind: sl ? 'slice' : 'drive' });
    S.rally = 0; snd.noise(.07, 500, .08, { type: 'lowpass' }); snd.tone(.06, 110, .08, { to: 70 });
  }
  function over() { S.phase = 'over'; if (S.top > S.best) { S.best = S.top; keep.set(bestK(), S.best); } bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 700); }
  /* ---- a player at the keys or the mouse: where they run, where they aim, and when to hit */
  /** seconds until the ball is where they'd meet it best, and whether they can reach it from where they'll be. That is what the closing ring shows */
  function cueOf(s, b0, en, down) {
    const P = S.P[s], rd = s ? -1 : 1, b = { p: b0.p.slice(), v: b0.v.slice(), w: b0.w.slice() }, h = 1 / 60, far = reachOf(s, b0).r, A = P.aim, go = A && time - P.drag > .3 ? 7.2 * autoOf(P) * h : 0, big = b0.r || 0, bomb = md() === 'bomb'; let x = P.x, y = P.y, was = 9, best = null, bd = 99;
    for (let i = 1; i < 170; i++) {
      const e = step(b, h, en), my = s ? b.p[1] > NY + .3 : b.p[1] < NY - .3; if (go) { const dx = A.x - x, dy = A.y - y, d = Math.hypot(dx, dy); if (d > .03) { const k = Math.min(1, go / d); x += dx * k; y += dy * k; } }
      if (e === 'net' && !bomb) return best; if (e === 'court' && !bomb) { if (!my || down || big) break; down = true; } if (!my) { if (best && !bomb) break; continue; }
      const f = (b.p[0] - x) * rd >= 0 ? 1 : -1, d = Math.hypot(b.p[0] - x - rd * f * .72, b.p[1] - y - rd * .25), high = b.p[2] > 3.2 + big;
      if (!high && d < bd) { bd = d; best = { t: i * h, in: d < far }; } if (!high && d < far && (d > was || bomb && d < .75)) return { t: (i - 1) * h, in: true }; was = high ? 9 : d;
    }
    return best;
  }
  const autoOf = P => Math.max(CK().auto, P.um ? .75 : 0), planted = s => { const P = S.P[s], a = arm[s]; return !!(a && a.k) || !!(P.cue && P.cue.in && P.cue.t < CK().plant); };
  /** the keys held, as that player sees the court: [right, forward] */
  function dirOf(s) { const k = two() ? keys[s] : { l: keys[0].l || keys[1].l, r: keys[0].r || keys[1].r, u: keys[0].u || keys[1].u, d: keys[0].d || keys[1].d }; if (s && !two() || !(k.l || k.r || k.u || k.d)) return null; const f = s && !split() ? -1 : 1; return [(k.r - k.l) * f, (k.u - k.d) * f]; }
  function aimTick(s, dt) {
    const P = S.P[s], k = dirOf(s); let x = 0, u = .62; if (k) { P.um = false; x = k[0] * .84; u = k[1] > 0 ? 1 : k[1] < 0 ? 0 : .62; }
    else if (P.um && P.ms) { const q = S.kv[1 - s], sv = S.phase === 'serve' || S.phase === 'toss'; if (sv) { const c = boxSign(s) * (s ? -1 : 1) * SW / 2; x = clamp((P.ms[0] - c) / (SW * .6), -.84, .84); u = clamp((P.ms[1] - 2) / (SV - 2.8), 0, 1); } else { x = clamp(P.ms[0] / ((md() === 'beach' ? DW : SW) * q), -.95, .95); u = P.ms[1] > .3 ? clamp((P.ms[1] / (NY * q) - .35) / .55, -.5, 1) : .62; } }
    const e = 1 - Math.exp(-dt * 18); P.sx = mix(P.sx, x, e); P.su = mix(P.su, u, e);
  }
  /** their running: the keys, a finger's drag, or by themselves to where the ball will be (home when it isn't theirs) */
  function hands(s, dt, home) {
    const P = S.P[s], rd = s ? -1 : 1, k = dirOf(s), a = autoOf(P); let tx = P.x, ty = P.y, sp = 7.2;
    if (planted(s)) { if (P.kd) { P.kd = false; P.drag = -9; } } else if (k) { P.dx = clamp(P.x + rd * k[0] * 2, -8, 8); P.dy = P.y + rd * k[1] * 2; P.drag = time; P.kd = true; } else if (P.kd) { P.kd = false; P.dx = P.x + P.vx * .1; P.dy = P.y + P.vy * .1; P.drag = time - .45; }
    if (time - P.drag < .7) { tx = P.dx; ty = P.dy; } else if (a > 0 && home && S.drill !== 'still') { tx = home.x; ty = home.y; sp *= a; } run(P, s, tx, ty, sp, dt);
  }
  /* ---- the game going on */
  function tick(dt, m) {
    if (S.phase === 'idle' && !U.on()) stop(); time += dt; flash = Math.max(0, flash - dt * 1.2); swell = Math.max(0, swell - dt * .35);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beatT = mix(beatT, d, .3); lastK = time; }
    if (m.onDrop) { swell = 1; flash = Math.max(flash, .6); cheer(1.3); }
    shake = Math.max(0, shake - dt * 1.6); for (const b of booms) b.t += dt; booms = booms.filter(b => b.t < 2.6); if (!document.hasFocus()) for (const k of keys) k.l = k.r = k.u = k.d = 0;
    if (U.open() && U.on()) return; S.t += dt; const ck = CK(), b = S.ball; for (const s of [0, 1]) if (human(s)) aimTick(s, dt); if (odd()) return oddTick(dt, m);
    if (U.net && (sendT -= dt) <= 0) { sendT = .1; send({ k: 'pos', x: +S.P[0].x.toFixed(2), y: +S.P[0].y.toFixed(2) }); }
    if (S.wait && (S.wait.t += dt) > 2.4) { const w = S.wait; S.wait = null; if (w.fault) fault(w.why, true); else point(w.w, w.why); }
    const coming = s => S.phase === 'rally' && S.by !== s && ['in', 'hit', 'serve'].includes(S.expect);
    for (const s of [0, 1]) {
      const P = S.P[s]; P.sw = Math.min(1, P.sw + dt / .6); if (P.srv >= .55) P.srv = Math.min(1, P.srv + dt / .9); if (mach(s)) continue;
      if (coming(s)) { const tc = Math.abs(b.p[1] - P.y) / Math.max(4, Math.abs(b.v[1])); P.prep = mix(P.prep, clamp(1.4 - tc * 1.6, 0, 1), 1 - Math.exp(-dt * 10)); } else P.prep = Math.max(0, P.prep - dt * 3);
      if (far(s)) { if (P.rx != null) { const ox = P.x, oy = P.y, k = 1 - Math.exp(-dt * 10); P.x = mix(P.x, P.rx, k); P.y = mix(P.y, P.ry, k); P.ph += Math.hypot(P.x - ox, P.y - oy) * 2.6; } continue; }
      if ((S.phase === 'serve' || S.phase === 'toss') && S.server === s) continue;
      if (cpu(s)) { ai(s, dt); continue; }
      if (coming(s)) { if (!P.aim && S.t > .12) { const mm = meet(s), rd = s ? -1 : 1; P.aim = mm ? { x: mm.x - rd * .72 * ((mm.x - P.x) * rd >= -.2 ? 1 : -1), y: mm.y - rd * .3 } : null; } } else P.aim = null;
      P.cue = coming(s) ? cueOf(s, b, sf(), S.expect === 'hit') : null; hands(s, dt, P.aim || (S.phase === 'rally' && S.by === s ? { x: P.x * .5, y: s ? L + 1.2 : -1.2 } : null));
    }
    if (S.phase === 'serve') { const s = S.server, P = S.P[s]; b.p = [P.x + (s ? -.25 : .25), P.y + (s ? -.2 : .2), .12 + .8 * Math.abs(Math.sin(time * 3.2))]; b.v = [0, 0, 0]; if (cpu(s) && S.t > (U.on() ? 1.3 : 1.6)) toss(s); }
    else if (S.phase === 'toss') { b.v[2] -= GR * dt; b.p[2] += b.v[2] * dt; S.P[S.server].srv = Math.min(.5, S.t / .55 * .5); const s = S.server;
      if (cpu(s) && b.v[2] <= .25) serveCpu(s); else if (!far(s) && b.v[2] < 0 && b.p[2] < 1.7) { S.phase = 'serve'; S.t = .4; S.P[s].srv = -1; if (U.on()) U.say('Toss it again', 800); } }
    else if (S.phase === 'rally' || S.phase === 'dead' || S.phase === 'over') ballRun(dt);
    if (S.phase === 'dead' && S.t > (S.again ? 1.0 : 1.7)) { if (solo()) { if (S.lives <= 0) return over(); next(); } else if (!U.guest || S.again || S.t > 3) { S.again = false; placeServe(); bar(); if (U.net && !U.guest) send({ k: 'state', st: state() }); } }
    else if (solo() && S.phase === 'rally' && S.expect === 'done' && S.t > 1.0) next();
    if (S.phase === 'rally' && S.t > 9 && !S.wait) { if (solo()) point(1, ''); else judge(S.expect === 'hit' ? S.by : 1 - S.by, ''); }
    trail.push(b.p.slice()); if (trail.length > 9) trail.shift();
    const wl = Math.hypot(...b.w); if (wl > 1) { bq = qMul(qAxis(b.w[0] / wl, b.w[1] / wl, b.w[2] / wl, Math.min(wl * .05, 14) * dt), bq); const n = Math.hypot(...bq); bq = bq.map(x => x / n); }
  }
  function ballRun(dt) {
    const b = S.ball, n = Math.max(2, Math.ceil(dt * 480)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const e = step(b, h, sf()); if (e) event(e); if (S.phase !== 'rally' || S.wait) continue;
      const s = 1 - S.by, P = S.P[s]; if (mach(s) || far(s)) continue; if (!(S.expect === 'hit' || S.expect === 'in')) continue;
      const mine = s ? b.p[1] > NY + .3 : b.p[1] < NY - .3; if (!mine || P.hit) continue;
      if (human(s)) { const a = arm[s]; if (!a) { P.dPrev = 9; continue; } const age = performance.now() - a.at, d = reachOf(s).d; if (age > CK().win * 1000) { arm[s] = null; P.sw = 0; P.kind = a.kind; P.fore = 1; if (human(s)) tag(s, 'Too early'); continue; } if (d < reachOf(s).r && d > P.dPrev + 1e-4 && yours(s, a)) arm[s] = null; P.dPrev = d; }
      else if (cpu(s)) { const at = s ? b.p[1] >= P.y - .25 : b.p[1] <= P.y + .25; if (at && b.p[2] < 3.3) { if (!aiHit(s)) P.hit = 'miss'; } }
    }
  }
  /* ---- odd: the odd modes. No serves: the ball is thrown in from the side, and S.B holds every ball in play, each with its own story:
     by: who hit it last (it's the other one's to play), n: its bounces since, wait: until it is thrown in, live: still being played for */
  const env = () => md() === 'beach' ? BEACH : md() === 'bomb' ? BOMB : sf(), nearer = s => s ? 1 : -1, newBall = (i, to, wait) => ({ i, to, wait, live: false, p: [0, -9, -9], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], by: 1 - to, n: 0, net: false, toss: true, cool: 0, dP: [9, 9], mt: [null, null], at: -9, off: 0, fuse: 9, max: 9, r: env().r || 0, tr: [], sq: null, thrown: 0 });
  function oddStart() { S.phase = 'odd'; S.t = 0; S.B = [newBall(0, solo() ? 0 : R() < .5 ? 0 : 1, 1.3)]; if (md() === 'twin') S.B.push(newBall(1, solo() ? 0 : 1 - S.B[0].to, solo() ? 2.4 : 1.3)); S.ball = S.B[0]; for (const s of [0, 1]) { const P = S.P[s]; P.y = s ? L - 1.5 : 1.5; P.ty = P.y; } bar(); U.say({ bomb: 'Get rid of it', beach: 'Keep it up', shrink: 'Their half shrinks as you score', twin: 'Two at a time', dark: 'Listen for the kick' }[md()], 1500); }
  /** thrown in from beside the net to the one it's for */
  function throwIn(b) {
    const sd = b.to ? 1 : -1, x = R() < .5 ? -1 : 1, en = env(), be = md() === 'beach', k = S.kv[b.to]; b.p = [x * (be ? 6.5 : md() === 'bomb' ? 5.9 : 7.4), NY + sd * .6, be ? 1.6 : 1.3]; const r = solve(b.p, [0, 0, 0], be ? 5 : 8.5, -x * R() * 1.6 * k, NY + sd * (be ? 5.5 : 6.6 * k), en); b.v = r.v; b.w = [0, 0, 0]; b.by = 1 - b.to; b.n = 0; b.toss = true; b.net = false; b.live = true; b.wait = 0; b.at = -9; b.dP = [9, 9]; b.thrown = time; b.tr = []; b.hits = 0; b.max = b.fuse = 9 + (R() * 12 | 0); S.ball = b; for (const P of S.P) P.wait = .15; snd.noise(.05, 700, .1, { type: 'lowpass' });
  }
  const inside = (p, s, more = 0) => { const k = S.kv[s], r = (env().r || BR) + more; return Math.abs(p[0]) <= (md() === 'beach' ? DW : SW) * k + r && Math.abs(p[1] - NY) <= NY * k + r; };
  /** whose ball it is: may s play it now? The bomb is anybody's on whose side it lies */
  const playable = (s, b) => b.live && b.cool <= 0 && (md() === 'bomb' || b.by !== s);
  /** where and when s should meet this ball, as they'd run to it; null: leave it (it's going out, or it isn't coming) */
  function meetOdd(s, b) {
    const q = { p: b.p.slice(), v: b.v.slice(), w: b.w.slice() }, h = 1 / 60, en = env(), m = md(), P = S.P[s], own = b.by === s && !b.crossed && !b.toss; let n = b.n, last = null; const at = (t, v) => ({ x: q.p[0], y: q.p[1], z: q.p[2], t, vol: !!v });
    for (let i = 1; i < 330; i++) {
      const e = step(q, h, en), t = i * h, my = s ? q.p[1] > NY : q.p[1] < NY;
      if (m === 'bomb') { if (!my) { if (own) return null; if (last) break; continue; } if (q.p[2] > 1.7) continue; last = at(t); if (Math.max(0, Math.hypot(q.p[0] - P.x, q.p[1] - P.y) - .7) / 6.2 < t) return last; continue; }
      if (e === 'net') return null; if (e === 'court') { if (!my) return null; if (m === 'beach') return last; if (n === 0 && !b.toss && !inside(q.p, s, .12)) return null; if (++n > 1) return last; continue; }
      if (!my) continue; if (m === 'beach') { if (q.v[2] < 0 && q.p[2] < 2.7) { last = at(t, 1); if (q.p[2] < 1.9) return last; } continue; }
      const deep = Math.abs(q.p[1] - NY) > NY + .5, vol = n === 0 && !b.toss && q.p[2] < 1.8 && q.p[2] > .5 && Math.abs(q.p[1] - NY) < 4 && Math.abs(P.y - NY) < 5; if (vol || n && (q.v[2] < 0 && q.p[2] < 1.15 || deep)) return at(t, vol);
    }
    return last;
  }
  const mine = s => { let b = null; for (const q of S.B) if (playable(s, q) && q.mt[s] && (!b || q.mt[s].t - (time - q.at) < b.mt[s].t - (time - b.at))) b = q; return b; };
  /** s hits ball b */
  function strike(s, b, sh) {
    const en = env(), m = md(), be = m === 'beach', p = b.p.slice(), ck = CK(), w = be ? [R() * 4 - 2, R() * 4 - 2, R() * 6 - 3] : spinFor(p, sh.tx, sh.ty, m === 'bomb' ? 0 : sh.top); if (be) p[2] = Math.max(p[2], .5); if (m === 'bomb') p[2] = Math.max(p[2], .35);
    let hs = be ? ({ smash: 11, lob: 4.6, drop: 3.8, slice: 6.5 }[sh.kind] || 7.6) * (.6 + .4 * ck.pace) : sh.hs * ck.pace * en.pace0 * (solo() && s ? Math.min(1.1, .74 + S.count * .008) : 1) * (1 + Math.min(.4, b.hits * .016)), r; if (!be) hs = soft(sh, p, hs); b.hits++; if (be && sh.kind === 'drive') hs *= p[2] > 1.7 ? 1.12 : 1;
    for (let k = 0; k < 10; k++) { r = solve(p, w, hs, sh.tx, sh.ty, en); if (!r.r.net || sh.raw || hs < (be ? 2.5 : 8)) break; hs *= .88; } if (r.r.net && !sh.raw) r.v[2] = Math.max(r.v[2], hs * .6);
    if (solo() && s && !b.toss && !b.n && m !== 'bomb') counted(); b.p = p; b.v = r.v; b.w = w; b.by = s; b.n = 0; b.net = false; b.toss = false; b.cool = .3; b.dP = [9, 9]; b.at = -9; b.tr = []; b.kind = sh.kind; b.crossed = false; b.sq = { n: nrm(r.v), a: be ? .3 : m === 'bomb' ? 0 : .25, t: 0 }; S.rally++; swing(s, p, r.v, sh.kind, false); if (be) { snd.tone(.2, 150, .16, { to: 90 }); snd.noise(.08, 500, .1, { type: 'lowpass' }); } if (m === 'bomb') snd.tone(.1, 420, .22, { type: 'triangle', to: 400 }); const O = S.P[1 - s]; O.wait = lvOf(1 - s).react + (m === 'dark' ? .08 : 0);
  }
  function counted() { S.count++; S.streak++; S.top = Math.max(S.top, S.streak); snd.tone(.03, 620 + 30 * Math.min(S.streak, 14), .09); if (md() === 'shrink') S.lost[1] = Math.min(11, S.lost[1] + 1); bar(); }
  function oddEvent(b, e) {
    const p = b.p, sp = Math.hypot(...b.v), g = clamp(sp / 25, .2, 1), m = md(), big = m === 'beach', side = p[1] < NY ? 0 : 1, to = 1 - b.by;
    if (e === 'court') { if (big) { snd.tone(.12 * g + .04, 120, .16, { to: 70 }); snd.noise(.06, 380, .1, { type: 'lowpass' }); b.sq = { n: [0, 0, 1], a: clamp(sp / 16, .1, .4), t: 0 }; } else { snd.noise(.10 * g, m === 'bomb' ? 320 : 800, .06, { type: 'lowpass' }); snd.tone((m === 'bomb' ? .12 : .05) * g, m === 'bomb' ? 96 : 190, .08, { to: 70 }); S.marks.push({ x: p[0], y: p[1], a: Math.atan2(b.v[0], b.v[1]), l: clamp(sp / 30, .3, 1), t: time }); if (S.marks.length > 40) S.marks.shift(); } } else if (e === 'net' || e === 'tape') snd.noise(.10 * g, 300, .14, { type: 'lowpass' });
    if (!b.live || m === 'bomb') return; if (e === 'net') { b.net = true; return; } if (e !== 'court') return;
    if (side === b.by) return oddPoint(b, to, b.net ? 'In the net' : 'Short');
    if (b.n === 0) { if (!b.toss && !inside(p, side)) return oddPoint(b, to, 'Out'); if (big) return oddPoint(b, b.by, 'Down'); b.n = 1; if (solo() && b.by === 0) counted(); return; }
    oddPoint(b, b.by, solo() && b.by === 0 ? '' : 'Missed');
  }
  function oddPoint(b, w, why) {
    if (!b.live) return; b.live = false; b.off = md() === 'twin' ? 1.0 : 1.7; S.n++; if (md() !== 'twin') { S.rally = 0; arm = [null, null]; } b.to = solo() ? 0 : md() === 'twin' ? 1 - b.to : S.n % 2;
    if (solo()) { if (w === 0) { if (md() === 'bomb') { S.count += 3; U.say('It went off over there. 3 more', 1300); } else if (md() === 'beach') { counted(); U.say('It touched their side', 1100); } bar(); return; } if (!U.free) S.lives--; S.streak = 0; S.lost[1] = Math.max(0, S.lost[1] - 3); U.say(why || 'Missed', 1200); snd.tone(.04, 330, .16, { to: 280 }); bar(); if (S.lives <= 0) oddOver(); return; }
    S.score[w]++; S.lost[1 - w]++; flash = Math.max(flash, .8); cheer(.5); bar(); U.say(`${why ? why + '. ' : ''}${who(w).you ? 'Your point' : `${who(w).name} scores`}`, 1300); if (S.score[w] >= GOAL[md()]) oddOver(w);
  }
  function oddOver(w) {
    S.phase = 'over'; S.t = 0; for (const b of S.B) if (b.live) b.live = false; if (solo()) { if (S.count > S.best) { S.best = S.count; keep.set(bestK(), S.best); } } else { cheer(1.2); setTimeout(() => { if (U.on() && S.phase === 'over') U.say(who(w).you ? 'You win' : `${who(w).name} wins`, 1700, true); }, 700); } bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 2700);
  }
  function blow(b) {
    const side = b.p[1] < NY ? 0 : 1, at = b.p.slice(); booms.push({ p: at, t: 0, s: Array.from({ length: 64 }, (_, i) => { const u = R(); return [R() * 6.283, Math.pow(R(), .6), u, .7 + .7 * R(), R() < .35 ? 1 : 0, i / 64]; }).sort((a, b) => a[2] - b[2]), c: Array.from({ length: 9 }, () => ({ a: R() * 6.28, v: 3 + R() * 6, u: 3 + R() * 6, s: .6 + R() })) }); S.marks.push({ x: at[0], y: at[1], a: R() * 3, l: 1, t: time, boom: 1 }); flash = 1; shake = 1; b.p = [0, -9, -9]; b.v = [0, 0, 0];
    snd.noise(.8, 160, 1.1, { type: 'lowpass', to: 40 }); snd.noise(.35, 1400, .25, { to: 300 }); snd.tone(.5, 90, .5, { to: 28 }); if (U.touch && navigator.vibrate) navigator.vibrate([60, 30, 90]); oddPoint(b, 1 - side, 'Boom');
  }
  /** a beat of the song, or one of our own when nothing is playing */
  function beatOf(dt, m) { S.beatN -= dt; if (m.onKick && S.beatN < .42) { S.beatN = 1.35; S.own = false; return true; } if (S.beatN <= 0) { S.beatN = .56; S.own = true; return true; } return false; }
  function oddTick(dt, m) {
    const en = env(), md0 = md(), beat = beatOf(dt, m); if (S.own && m.onKick) S.beatN = 1.35; S.lit = Math.max(S.lit * Math.exp(-dt * 7), beat || md0 !== 'dark' || S.phase === 'over' || S.t < 1.3 ? 1.9 : 0); for (const s of [0, 1]) S.kv[s] = mix(S.kv[s], md0 === 'shrink' ? Math.max(.34, 1 - (solo() ? .055 : .12) * S.lost[s]) : 1, 1 - Math.exp(-dt * 2.6));
    for (const b of S.B) {
      if (S.phase !== 'over') { if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) throwIn(b); continue; } if (!b.live && b.off > 0) { b.off -= dt; if (b.off <= 0) { throwIn(b); continue; } } } b.cool = Math.max(0, b.cool - dt); if (b.sq) b.sq.t += dt;
      if (md0 === 'bomb' && b.live && beat && S.phase === 'odd') { b.fuse--; b.tick = time; const l = b.fuse / b.max; snd.tone(.07, l < .3 ? 1500 : 1050, .04, { type: 'square' }); if (b.fuse < 4) snd.tone(.07, 1500, .04, { type: 'square', at: .14 }); if (b.fuse <= 0) { blow(b); continue; } }
      if (md0 === 'beach' && b.live && m.onKick && b.p[2] > 1) { b.v[2] += .5; b.sq = { n: [0, 0, 1], a: -.16, t: 0 }; }
      if (b.live && time - b.at > .12) { b.at = time; b.mt = [0, 1].map(s => md0 === 'bomb' || b.by !== s ? meetOdd(s, b) : null); }
      const n = Math.max(2, Math.ceil(dt * 300)), h = dt / n; for (let k = 0; k < n && b.p[2] > -5; k++) { const was = b.by, e = step(b, h, en); if (e) oddEvent(b, e); if (md0 === 'bomb' && b.live && !b.crossed && !b.toss && (b.p[1] < NY ? 0 : 1) !== b.by) { b.crossed = true; if (solo() && b.by === 0) counted(); } if (S.phase === 'odd') for (const s of [0, 1]) contact(s, b); if (b.by !== was) break; }
      if (Math.hypot(...b.v) > 6) { b.tr.push(b.p.slice()); } if (b.tr.length > 9 || Math.hypot(...b.v) <= 6 && b.tr.length) b.tr.shift(); const wl = Math.hypot(...b.w), roll = b.p[2] < (b.r || BR) + .02 ? [-b.v[1] / (b.r || .06), b.v[0] / (b.r || .06), 0] : b.w, rl = Math.hypot(...roll) || wl; if (rl > .2) { b.q = qMul(qAxis(roll[0] / rl, roll[1] / rl, roll[2] / rl, Math.min(rl * (b.r ? 1 : .05), 14) * dt), b.q); const l = Math.hypot(...b.q); b.q = b.q.map(x => x / l); }
    }
    for (const s of [0, 1]) {
      const P = S.P[s], b = S.phase === 'odd' ? mine(s) : null, mt = b && b.mt[s], rd = s ? -1 : 1, k = S.kv[s]; P.sw = Math.min(1, P.sw + dt / .6); P.wait -= dt; const left = mt ? Math.max(0, mt.t - (time - b.at)) : 9; P.prep = mix(P.prep, mt ? clamp(1.4 - left * 1.6, 0, 1) : 0, 1 - Math.exp(-dt * 8));
      const home = { x: 0, y: NY - rd * (md0 === 'beach' ? 6 : md0 === 'bomb' ? 7 : NY * k + 1.1) }, side = mt ? ((mt.x - P.x) * rd >= -.2 ? 1 : -1) : 1, go = mt ? { x: mt.x - rd * .7 * side, y: mt.y - rd * (md0 === 'beach' ? .15 : .3) } : home; P.aim = mt ? go : null;
      if (cpu(s)) { if (P.wait <= 0) run(P, s, go.x, go.y, lvOf(s).run * (CK().pace * .5 + .5), dt); else run(P, s, P.x, P.y, 1, dt); P.cue = null; } else { P.cue = mt ? cueOf(s, b, en, b.n > 0) : null; if (P.cue) P.cue.b = b; hands(s, dt, go); }
    }
    S.ball = S.B.find(b => b.live) || S.B[0];
  }
  /** has s's racket got it? Their swing waits for the ball to be at its nearest; the computer just needs to be there */
  function contact(s, b) {
    if (!playable(s, b) || !(s ? b.p[1] > NY + .3 : b.p[1] < NY - .3)) { b.dP[s] = 9; return; } const P = S.P[s], bomb = md() === 'bomb', { d, r } = reachOf(s, b), vol = !b.n && !b.toss, past = d > b.dP[s] + 1e-5; b.dP[s] = d;
    if (human(s)) { const a = arm[s]; if (!a) return; const age = (performance.now() - a.at) / 1000; if (age > CK().win) { arm[s] = null; P.sw = 0; P.kind = a.kind; P.fore = 1; tag(s, 'Too early'); return; } if (d < r && (past || bomb && age > .12)) { const q = shotOf(s, a, b, vol && md() !== 'beach'); if (q) { arm[s] = null; strike(s, b, q.sh); } } }
    else if (cpu(s) && b.mt[s] && P.sw > .45 && (b.n || b.toss && bomb || b.mt[s].vol || bomb) && d < r + .3 && (past || bomb && d < .9) && (md() !== 'beach' || b.p[2] < 2.9)) { const sh = aiShot(s, b, vol && md() !== 'beach'); if (sh) { const e = solo() ? 0 : b.hits * .025 + (md() === 'dark' ? .35 : 0); sh.tx += gauss() * e; sh.ty += gauss() * e;   /* a long rally tires them, and nobody aims well in the dark */ strike(s, b, sh); } }
  }
  // ---- your hands: drag to move, swipe to hit, tap to toss. With two on one phone, each has a half of the screen
  const cv = U.cv, fingers = new Map(), keys = [0, 1].map(() => ({ l: 0, r: 0, u: 0, d: 0 })), cams = [0, 1].map(() => ({ pan: 0, fy: .3, lk: null }));
  const sideAt = (x, y) => !two() ? 0 : split() ? (x > G.W / 2 ? 1 : 0) : y < G.H / 2 ? 1 : 0;
  /** where a point of the glass is on the court. On a split screen each half has its own eye */
  function ground(X, Y, s) { const v = split() ? s : 0, c = cams[v]; if (c.lk) Object.assign(RM, c.lk); const q = RM.hit(X - v * G.W / 2, Y, [0, 0, 1], 0); return !q || !isFinite(q[0]) ? null : v ? flipP(q) : q; }
  function gesture(f, end) {   /* what the finger has said: a fast flick hits; on letting go, a slow swipe up drops (short) or lobs (long) */
    const now = performance.now(), t = f.t, H = G.H, flip = f.s && !split() ? -1 : 1; while (t.length > 2 && now - t[0][2] > 150) t.shift(); if (t.length < 2) return null;
    const a = t[0], e = t[t.length - 1], dt = Math.max(16, e[2] - a[2]) / 1000, up = (a[1] - e[1]) / H / dt * flip, side = (e[0] - a[0]) / H / dt * flip, mid = t[t.length >> 1];
    const c = ((mid[0] - a[0]) * (e[1] - mid[1]) - (mid[1] - a[1]) * (e[0] - mid[0])) / (H * H) * 900;
    if (up > 2.0) return { at: now, kind: 'drive', p: clamp((up - 2.0) / 3.4, 0, 1.3), aim: Math.atan2(side, up), curve: clamp(c, -16, 16), up };
    if (!end) return null; const s0 = f.t0, tot = (s0[1] - e[1]) / H * flip, dur = Math.max(.05, (e[2] - s0[2]) / 1000), aim = Math.atan2((e[0] - s0[0]) * flip, Math.max(1, (s0[1] - e[1]) * flip));
    if (tot > .04 && tot / dur > .25) return { at: now, kind: tot < .14 ? 'drop' : 'lob', p: .5, aim, curve: 0 };
    return null;
  }
  function armed(s, a) {
    if (!a) return; if ((S.phase === 'toss') && S.server === s && human(s) && !odd()) { const terr = Math.abs(S.ball.v[2]) / GR, q = clamp(1 - terr / (CK().win * 1.6), 0, 1), P = S.P[s]; judged(s, q, S.ball.v[2] > 0);
      if (a.k) { serveHit(s, { p: (a.kind === 'drive' ? .5 : .3) + .5 * P.su, aim: P.sx * .8, curve: a.kind === 'top' ? 11 : a.kind === 'slice' ? -7 : 2, q }); return; } serveHit(s, { p: a.kind === 'drive' ? a.p : .35, aim: clamp(a.aim / .6, -1, 1), curve: a.curve, q }); return; }
    arm[s] = a;
  }
  cv.addEventListener('pointerdown', e => {
    if (!U.on() || U.open() || e.button === 1 || e.button && !clicks(e)) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), s = sideAt(x, y), now = performance.now();
    if (!human(s)) return; if (clicks(e)) { point_(e); e.preventDefault(); const P = S.P[s], u = P.ms ? P.ms[1] : 9; press1(s, e.button === 2 ? 'lob' : u > 0 && u < 3.3 * S.kv[1 - s] && S.phase !== 'toss' ? 'drop' : 'drive'); return; } fingers.set(e.pointerId, { s, t: [[x, y, now]], t0: [x, y, now], hit: false, moved: 0 });
    try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault();
  });
  /* the mouse points where the shot should land; a click hits (or tosses). Flicks are for fingers, and for a mouse whose owner asked for them */
  const clicks = e => e.pointerType === 'mouse' && U.hm, point_ = e => { const [x, y] = U.spot(e), s = sideAt(x, y); if (!human(s)) return; const q = ground(x, y, s), P = S.P[s]; if (!q) return; P.ms = s ? [-q[0], NY - q[1]] : [q[0], q[1] - NY]; P.um = true; };
  const press1 = (s, kind) => { if (S.phase === 'serve' && S.server === s && !odd()) { toss(s); return; } armed(s, { at: performance.now(), k: 1, kind: kind === 'top' || kind === 'slice' ? 'drive' : kind, p: kind === 'drive' ? .75 : .6, aim: 0, curve: kind === 'top' ? 9 : kind === 'slice' ? -9 : 0 }); };
  cv.addEventListener('contextmenu', e => { if (U.on()) e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    if (U.on() && !U.open() && clicks(e)) { if (e.movementX || e.movementY || !e.isTrusted) point_(e); return; } const f = fingers.get(e.pointerId); if (!f || !U.on()) return; const [x, y] = U.spot(e), now = performance.now(); f.moved = Math.max(f.moved, Math.hypot(x - f.t0[0], y - f.t0[1])); f.t.push([x, y, now]); if (f.t.length > 40) f.t.shift();
    if (f.hit) return; const g = gesture(f, false); if (g) { f.hit = true; armed(f.s, g); return; }
    const P = S.P[f.s], q = f.moved > 14 && (S.phase !== 'serve' && S.phase !== 'toss' || S.server !== f.s) ? ground(x, y, f.s) : null; if (q) { P.dx = q[0]; P.dy = q[1]; P.drag = time; }
  });
  const lift = e => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (!U.on() || e.type !== 'pointerup') return; const [x, y] = U.spot(e); f.t.push([x, y, performance.now()]);
    if (!f.hit) { const g = gesture(f, true); if (g) armed(f.s, g); else if (f.moved < 14 && S.phase === 'serve' && S.server === f.s) toss(f.s); } };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  function key(e) {
    if (!U.on() || U.open()) return false; const q = e.key.toLowerCase(), d = { arrowleft: '1l', arrowright: '1r', arrowup: '1u', arrowdown: '1d', a: '0l', d: '0r', w: '0u', s: '0d' }[q]; if (U.touch) { U.touch = false; hint(); }
    if (d) { const K = keys[d[0]], n = d[1]; if (!K[n]) { K[n] = 1; const up = ev => { if (ev.key.toLowerCase() !== q) return; K[n] = 0; removeEventListener('keyup', up, true); }; addEventListener('keyup', up, true); } return true; }
    if (q === 'q' && !srvB.hidden) { if (!e.repeat) srvB.click(); return true; }
    for (const s of two() ? [0, 1] : [0]) { const k = (two() ? KEYS2[s] : KEYS1)[q]; if (!k) continue; if (!e.repeat && human(s)) press1(s, k); return true; } return false;
  }
  /* ---- the lesson: serve, run, time it, aim it, and two shots worth having */
  const lesson = () => { const was = (c, k) => { c.n = c.n || {}; if (c.n[k] == null) c.n[k] = k.split('.').reduce((a, q) => a[q] || 0, S.cnt); return k.split('.').reduce((a, q) => a[q] || 0, S.cnt) - c.n[k]; }; return [
    { say: { pc: 'Your serve. Press Space (or click) to toss the ball up.', touch: 'Your serve. Tap to toss the ball up.' }, done: c => { if (S.drill !== 'serve') drill('serve'); return was(c, 'toss') > 0; } },
    { say: { pc: 'Toss, then press Space again as the big ring closes on the ball. ← and → aim. Land one in the box.', touch: 'Toss, then swipe up as the big ring closes on the ball. Land one in the box.' }, done: c => was(c, 'srv') > 0 },
    { say: { pc: 'Run with the arrows or W A S D. Get to the ring on the court, three times.', touch: 'Drag to run. Get to the ring on the court, three times.' }, done: c => { if (S.drill !== 'still') { drill('still'); c.k = 0; } const P = S.P[0], at = [[-2.6, -.6], [2.8, .8], [0, 4.5]]; S.spot = at[c.k]; if (S.spot && Math.hypot(P.x - S.spot[0], P.y - S.spot[1]) < .7) { c.k++; snd.tone(.06, 660 + 110 * c.k, .1, { type: 'triangle' }); } if (c.k < 3) return false; S.spot = null; return true; } },
    { say: { pc: 'Now the machine. A ring closes on each ball: press Space as it shuts and turns gold. Send three back.', touch: 'Now the machine. A ring closes on each ball: swipe up as it shuts and turns gold. Send three back.' }, done: c => { if (S.drill) drill(''); return was(c, 'ret') >= 3; } },
    { say: { pc: 'Aim: hold ← or → as you hit, and watch the chalk ring over there. Put one on each side.', touch: 'Aim: the way you swipe is the way it goes. Put one on each side.' }, done: c => { const l = was(c, 'left'), r = was(c, 'right'); return l > 0 && r > 0; } },
    { say: { pc: 'Two more shots. X is topspin, which dips in and kicks up; V is a drop shot, just over the net. Land one of each.', touch: 'Two more shots. Curve the swipe to the right for topspin. A short, slow swipe is a drop shot. Land one of each.' }, done: c => { const t = was(c, 'kinds.top'), d = was(c, 'kinds.drop'); return t > 0 && d > 0; } }]; };
  /* ---- a friend on their phone: each phone plays its own end, and sends what its player did; the court is turned round between them */
  const state = () => ({ who: U.who.map(w => w.name), pts: S.pts.slice(), games: S.games.slice(), server: S.server, first: S.first, tb: S.tb, faults: S.faults, phase: S.phase === 'over' ? 'over' : 'serve', surf, n: S.n });
  const sw2 = a => [a[1], a[0]];
  function load(m) {
    if (SURF[m.surf]) { surf = m.surf; T(surf); } S.pts = sw2((m.pts || [0, 0]).map(v => clamp(v | 0, 0, 99))); S.games = sw2((m.games || [0, 0]).map(v => clamp(v | 0, 0, 9))); S.server = m.server ? 0 : 1; S.first = m.first ? 0 : 1; S.tb = !!m.tb; S.faults = clamp(m.faults | 0, 0, 1); S.n = m.n | 0; S.wait = null;
    if (m.phase === 'over') { S.phase = 'over'; const w = S.games[0] > S.games[1] ? 0 : 1; U.say(w === 0 ? 'Game, set. You win!' : `Game, set: ${who(w).name}`, 2600, true); } else if (S.phase !== 'rally' && S.phase !== 'toss' && (S.phase !== 'dead' || S.t > 1.2)) placeServe(); bar();
  }
  const num = (v, a, b) => clamp(+v || 0, a, b), vec = (a, lo, hi) => [0, 1, 2].map(i => num((a || [])[i], lo, hi));
  function hear(m) {
    if (!m || !U.on()) return;
    if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); }
    else if (m.k === 'pos') { const P = S.P[1]; P.rx = -num(m.x, -9, 9); P.ry = L - num(m.y, -7, 30); }
    else if (m.k === 'hit' && (S.phase === 'serve' || S.phase === 'toss' || S.phase === 'rally' || S.phase === 'dead' && S.again)) { if (m.serve && S.phase === 'dead') { S.again = false; placeServe(); } const p = flipP(vec(m.p, -30, 40)), v = flipV(vec(m.v, -80, 80)), w = flipW(vec(m.w, -600, 600)); S.P[1].srv = m.serve ? .55 : -1; launch(1, p, v, w, WORD[m.kind] != null ? m.kind : 'drive', !!m.serve); }
    else if (m.k === 'pt' && (m.n | 0) === S.n) { S.wait = null; point(m.w ? 1 : 0, String(m.why || '').slice(0, 24)); }
    else if (m.k === 'fault' && (m.n | 0) === S.n) fault(String(m.why || 'Fault').slice(0, 24), true);
  }
  function joined(m, i) { U.seat(m, i); S = fresh(); S.marks = []; load(m); }
  /* ---- the players' bodies: a ready crouch, running strides, the swing turning the shoulders; the serve's toss and reach */
  const rotz = (F, a) => [F[0] * Math.cos(a) - F[1] * Math.sin(a), F[0] * Math.sin(a) + F[1] * Math.cos(a), 0];
  function poseOf(s) {
    const P = S.P[s], F0 = [0, s ? -1 : 1, 0], spd = Math.hypot(P.vx, P.vy), run = clamp(spd / 6, 0, 1), f = P.fore || 1, kind = P.kind, sw = P.sw < 1, over = (kind === 'serve' || kind === 'smash') && sw || P.srv >= 0 && P.srv < .55;
    const phi = over ? 0 : sw ? f * mix(.25, -.8, ease(P.sw)) : f * .95 * P.prep, F = rotz(F0, -phi), lean = .06 + .14 * run + .08 * P.prep;
    const A = nrm([P.vx * .015 + F[0] * lean, P.vy * .015 + F[1] * lean, 1]), Lf = nrm(V.cross(A, F)), r = Lf.map(v => -v), crouch = .03 + .07 * Math.max(P.prep, run * .6);
    const pel = [P.x, P.y, .95 - crouch + .025 * Math.abs(Math.sin(P.ph)) * run], u = spd > .3 ? [P.vx / spd, P.vy / spd, 0] : F0, L0 = nrm(V.cross([0, 0, 1], F0)), st = .14 + .06 * P.prep;
    const feet = [0, 1].map(i => { const sg = i ? 1 : -1, ph = Math.sin(P.ph + (i ? Math.PI : 0)); const q = add(add([P.x, P.y, .055], L0, sg * st), u, ph * .3 * run); q[2] += Math.max(0, Math.cos(P.ph + (i ? Math.PI : 0))) * .13 * run; return q; });
    const C = add(pel, A, .4), sv = f > 0 ? r : Lf; let hand, left, dir, T;
    if (over) {
      if (P.srv >= 0 && P.srv < .55 && !(sw && kind === 'smash')) { const k = clamp(P.srv / .5, 0, 1); hand = add(add(add(C, r, .28), F, -.18), A, mix(.0, .42, k)); left = add(add(add(C, F, .3), Lf, .08), A, mix(-.1, .95, k)); dir = nrm(add(add(A, F, -mix(.2, 1.2, k)), r, .2)); T = F; }
      else { const k = ease(kind === 'serve' ? clamp((P.srv - .55) / .45, 0, 1) : P.sw); hand = add(add(add(C, A, mix(.88, -.3, k)), F, mix(.32, .28, k)), r, mix(.12, -.32, k)); left = add(add(add(C, F, .25), Lf, .3), A, -.25); dir = nrm(add(add(A, F, mix(.35, 1.4, k)), A, -mix(0, 2.0, k))); T = F; }
    } else {
      const th = sw ? mix(.55, kind === 'slice' || kind === 'volley' || kind === 'drop' ? 1.7 : 2.7, ease(P.sw)) : mix(1.3, -1.45, ease(P.prep)), rad = add(sv.map(v => v * Math.cos(th)), F, Math.sin(th));
      const up = kind === 'slice' || kind === 'drop' ? (sw ? mix(.0, -.25, P.sw) : .12 * P.prep) : kind === 'lob' ? (sw ? mix(-.2, .45, P.sw) : -.2 * P.prep) : sw ? mix(-.22, .32, P.sw) : -.25 * P.prep;
      hand = add(add(C, rad, .52), A, -.12 + up); T = nrm(add(sv.map(v => -v * Math.sin(th)), F, Math.cos(th)));
      dir = sw || P.prep > .05 ? nrm(add(rad, A, .35 + up)) : nrm(add(add(F, A, .9), sv, .2));
      left = f < 0 && (sw || P.prep > .2) ? add(hand, dir, .085) : P.prep > .3 ? add(add(add(C, F, .3), Lf, .32), A, -.2) : add(add(C, F, .34), A, -.32);
    }
    const j = body(pel, A, Lf, F, [hand, left], feet, add(F, [0, 0, .2])); j.racket = { p: hand, q: frame(dir, V.cross(T, dir)) }; return j;
  }
  /** what each player wears: you, the colors you picked; the other end, a darker kit; the computer at rest wears both */
  function kit(s) {
    const L = U.looks(), sk = SKIN[S.faces[s] % 4], hr = HAIR[S.faces[s] % 4];
    if (s === 0) return { shirt: L ? L[0] : lin('#E9E6DF'), shorts: L ? L[1] : lin('#1D2C4F'), skin: sk, hair: hr, band: L ? L[2].map(v => v * .7) : [.9, .7, .3], shoe: [.82, .82, .80], sock: [.85, .85, .83] };
    return { shirt: lin('#8E2A22'), shorts: lin('#E6E3DA'), skin: sk, hair: hr, band: [.85, .85, .82], shoe: [.82, .82, .80], sock: [.85, .85, .83] };
  }
  function figure(j, c) {
    const D = (m, p, q, col, sh = .45) => G.draw(m, pose(p, q), { tint: col, shine: sh }), fr = (a, b) => frame(V.sub(b, a), j.L), up = frame(j.A, j.L);
    D(M.torso, j.pel, up, c.shirt, .35); D(M.shorts, j.pel, up, c.shorts, .3); D(M.neck, add(j.neck, j.A, -.04), up, c.skin, .4); D(M.head, j.head, up, c.skin, .45);
    D(M.hair, add(add(j.head, j.F, -.025), j.A, .028), up, c.hair, .3); D(M.band, add(j.head, j.A, .04), up, c.band, .3);
    for (let i = 0; i < 2; i++) {
      const ua = fr(j.sh[i], j.el[i]); D(M.sleeve, j.sh[i], ua, c.shirt, .35); D(M.ua, j.sh[i], ua, c.skin, .4); D(M.fa, j.el[i], fr(j.el[i], j.ha[i]), c.skin, .4); D(M.hand, j.ha[i], fr(j.el[i], j.ha[i]), c.skin, .45);
      const th = fr(j.hip[i], j.kn[i]); D(M.th, j.hip[i], th, c.skin, .4); D(M.leg, add(j.hip[i], j.A, -.04), th, c.shorts, .3); D(M.shin, j.kn[i], fr(j.kn[i], j.an[i]), c.skin, .4); D(M.sock, add(j.an[i], V.sub(j.kn[i], j.an[i]), .2), fr(j.kn[i], j.an[i]), c.sock, .3);
      const f = nrm(add([j.F[0], j.F[1], 0], V.sub(j.an[i], j.kn[i]), .15)); D(M.shoe, add(add(j.an[i], f, .05), [0, 0, -.03]), frame(f, j.L), c.shoe, .7);
    }
    G.draw(racketM, pose(j.racket.p, j.racket.q), { shine: .8 });
  }
  /** the athletes of games/people.js, once they are here: a shirt with the player's name, a headband, eyes on the ball, a hand round the racket */
  const PP = Parlor.people ? Parlor.people(G, B) : null, hex = a => '#' + a.map(v => Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  function dress(s, two, far) {
    const c0 = kit(s), f = PP.face(S.faces[s] * 5 + s * 3 + 1), w = U.who[s] || {}, name = U.on() ? w.you ? 'You' : w.name : s ? 'Visitor' : 'Home', lum = c0.shirt[0] * .3 + c0.shirt[1] * .6 + c0.shirt[2] * .1;
    const pieces = [...f.kit, ['arms', 'skin'], ['tee', 'shirt'], ['neckband', 'trim'], ['shorts', 'bottom'], ['legs', 'skin'], ['ankle', 'sock'], ['shoe', 'shoe'], ['sole', 'sole'], ['laces', 'lace'], ['band', 'trim'], ['fist', 'skin', 1], [two ? 'fist' : 'open', 'skin', -1]];
    return { kit: PP.kit(pieces, far), c: { ...f.c, shirt: c0.shirt, bottom: c0.shorts, trim: c0.band, band2: c0.band, sock: c0.sock, shoe: c0.shoe, cuff: .165, stripe: .012, sband: .9, decal: PP.shirt({ name, style: s ? 'chest' : 'sash', a: hex(s ? c0.shorts : c0.band), b: hex(c0.band), ink: lum > .25 ? '#14182a' : '#ffffff' }) } };
  }
  const cast = [null, null]; function pose3(s, v) {
    const P = S.P[s], j = poseOf(s), two = P.fore < 0 && (P.sw < 1 || P.prep > .2) && !(P.srv >= 0 && P.srv < .55), w = dress(s, two, s !== v), b = S.ball.p, ds = Math.hypot(b[0] - P.x, b[1] - P.y), R = j.racket, d = Parlor.qRot(R.q, [0, 0, 1]);
    const rig = PP.rig(j, { look: ds > .4 && b[2] > -1 ? [b[0], b[1], Math.max(b[2], .3)] : [0, s ? 0 : L, 1.2], grip: [d, two ? d : null], palm: [null, two ? null : V.norm(add(j.F, j.L, -.5))], toes: Math.min(.5, Math.hypot(P.vx, P.vy) * .05) }); return cast[s] = { ...w, rig, M: pose(rig.hands[0].p, R.q) };
  }
  // ---- the picture: the whole court from behind your baseline; on a narrow screen it slides with the play
  const pA = RM.pic(0, -2.6, 0), pB = RM.pic(0, L + 2.6, 2.3), pE = RM.pic(SW + .9, 0, 0); 
  /** the eye behind player v's baseline. On a split screen each half has one; the far player's is the same court turned round */
  function look(m, dt, v = 0) {
    const C = cams[v], sp = split(), I = U.ins, il = v ? 0 : I.l, ir = sp && !v ? 0 : I.r, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 62 : 4), bt = I.b + (on ? 8 : 4), w = W - il - ir, h = H - t - bt, bh = pB[1] - pA[1], P = S.P[v], sx = v ? -1 : 1, bx = S.ball.p[0] * sx, by = v ? L - S.ball.p[1] : S.ball.p[1], live = (S.phase === 'rally' || S.phase === 'odd') && by > -8 && by < L + 8;
    const eg = pE[0] * (md() === 'bomb' ? 1.28 : 1); let s = Math.min(h / bh, w / (eg * 2)); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .003 * (m.kick || 0));
    const want = live ? RM.pic(mix(P.x * sx, bx, .4), Math.max(0, by * .3), 0)[0] : RM.pic(P.x * sx * .6, 0, 0)[0]; C.pan = mix(C.pan, want, 1 - Math.exp(-(dt || .016) * 2.5));
    const cx = clamp(il + w / 2 - s * C.pan * clamp(1 - w / (s * eg * 2), 0, 1), W - s * CAM.tx, s * CAM.tx), gy = live ? clamp(by / L, 0, 1) : S.server !== v ? .9 : .1, ov = s * bh - h, q = shake * shake * 9, rim = Math.min(70, W * .13), mx = cx + s * RM.pic(P.x * sx, v ? L - P.y : P.y, .8)[0], over = mx > W - ir - rim ? mx - W + ir + rim : mx < il + rim ? mx - il - rim : 0; C.ex = mix(C.ex || 0, over, 1 - Math.exp(-(dt || .016) * 7)); C.fy = mix(C.fy, gy, 1 - Math.exp(-(dt || .016) * 1.6));
    const cy = clamp(s * bh < h * .8 ? H - bt - Math.min(90, h * .1) + s * pA[1] : t + h / 2 + s * (pA[1] + pB[1]) / 2 + (ov > 0 ? ov * (C.fy - .45) * 1.1 : 0), H - s * CAM.ty, s * CAM.ty); RM.look(s, clamp(cx - C.ex + q * Math.sin(time * 61), W - s * CAM.tx, s * CAM.tx), clamp(cy + q * Math.sin(time * 47 + 1), H - s * CAM.ty, s * CAM.ty), 0); C.lk = { s: RM.s, cx: RM.cx, cy: RM.cy, turn: 0 }; if (v) { G.VP = mul(G.VP, FLIP); G.eye = flipP(CAM.eye); }
  }
  const squash = (M, n, a) => { for (let c = 0; c < 3; c++) { const d = M[c * 4] * n[0] + M[c * 4 + 1] * n[1] + M[c * 4 + 2] * n[2]; for (let r = 0; r < 3; r++) M[c * 4 + r] = M[c * 4 + r] * (1 + a / 2) - n[r] * d * a * 1.5; } return M; };
  /** one player, on either side of the net, seen from either end */
  const drawPlayer = (s, v) => { if (!PP || !PP.ok) return figure(poseOf(s), kit(s)); const a = cast[s] || pose3(s, v); PP.draw(a.kit, a.rig, a.c, { lid: PP.blink(time, s) }); G.solid(); G.draw(racketM, a.M, { shine: .8 }); };
  function draw(m, dt) {
    if (!U.layout()) return; const sp = split(); dv.hidden = !sp; U.root.classList.toggle('sp', sp && G.W > 820 && !U.side); U.root.style.setProperty('--sy', U.up ? '46%' : '40%'); G.begin(); for (const g of tags) if ((g.t -= dt) <= 0) g.e.classList.remove('on');
    for (const v of sp ? [0, 1] : [0]) { if (sp) G.pane(v * .5, .5); look(m, dt, v); scene(m, dt, v, sp); } if (sp) G.pane();
  }
  function scene(m, dt, v, sp) {
    const k = m.kick || 0, tx = T(surf), g = Math.min(.55, .15 + .28 * k + .15 * (m.bass || 0) + .45 * flash + .4 * swell), dark = md() === 'dark', lit = dark ? .022 + .978 * Math.min(1, S.lit) : 1, od = odd() ? S.B : null;
    G.plate(tx[0], RM.A, RM.B, { glowTex: tx[1], glow: dark ? .42 * Math.min(1, S.lit) : g, lamp: .025 * k + .05 * swell, dim: lit });
    const sfc = sf(); if (od && md() === 'shrink') { G.lights = []; G.sky = G.gnd = [1, 1, 1]; G.solid(); for (const s of [0, 1]) if (S.kv[s] < .995) closed(s); }
    for (const q of S.marks) { if (q.boom) { for (let i = 0; i < 5; i++) G.flat(q.x + .3 * Math.sin(i * 2.4 + q.a), q.y + .34 * Math.cos(i * 2.1 + q.a), .002, .75 - .07 * i, .7 - .05 * i, [.012, .010, .010], .30, 'shade', 0, i); continue; } const a = (time - q.t) / sfc.keep; if (a >= 1) continue; G.flat(q.x, q.y, .002, .03 + .03 * q.l, (.07 + .08 * q.l) * (surf === 'clay' ? 1.5 : 1), sfc.mark, (surf === 'clay' ? .8 : .35) * (1 - a * a), 'shade', 0, -q.a); }
    const b = S.ball; for (const b of od || [S.ball]) { if (b.p[2] < -5) continue; const r = b.r || BR, hz = Math.max(0, b.p[2] - r), u = clamp(1 - hz / 6, 0, 1), f = b.r ? .55 : 1; G.flat(b.p[0] + hz * .05, b.p[1] - hz * .08, .003, r * f * (2.2 + 2.5 * (1 - u)), r * f * (1.8 + 2 * (1 - u)), [0, 0, 0], (b.r > .3 ? .42 : .5) * (b.r ? .35 + .65 * u : u * u)); }
    for (const s of [0, 1]) { if (mach(s)) continue; const P = S.P[s]; if (PP && PP.ok) { G.flat(P.x, P.y + .03, .003, .30, .24, [0, 0, 0], .34); continue; } G.flat(P.x, P.y + .12, .003, .38, .55, [0, 0, 0], .32); }
    if (od && md() === 'bomb') { for (const x of [-RX, RX]) G.flat(x, NY, .002, .34, NY + RY + .3, [0, 0, 0], .5, 'line', 0); for (const y of [-RY, L + RY]) G.flat(0, y, .002, RX, .3, [0, 0, 0], .45, 'line', 0); } G.flush();
    G.lights = [[-.4, -.35, .85, -1, [1.35, 1.28, 1.15]], [.45, .5, .75, -1, [.85, .84, .82]], [0, 0, 1, -1, [.22, .24, .3]]]; G.sky = [.10, .12, .2]; G.gnd = [.06, .07, .06]; if (v) for (const l of G.lights) { l[0] *= -1; l[1] *= -1; }
    if (lit < 1) { G.lights.forEach(l => { l[4] = l[4].map(c => c * lit); }); G.sky = G.sky.map(c => c * lit); G.gnd = G.gnd.map(c => c * lit); } for (const b of booms) if (b.t < .3) G.lights.push([b.p[0], b.p[1], b.p[2] + .6, 1.5, [60, 34, 12].map(c => c * (1 - b.t / .3))]);
    if (PP && PP.ok) { const all = []; for (const s of [0, 1]) if (!mach(s)) { const a = pose3(s, v); all.push({ kit: a.kit, rig: a.rig, c: a.c }, { m: racketM, M: a.M }); } PP.shadow(all, G.lights[0].slice(0, 3), .004, .42 * Math.min(1, lit), .03, 5); }
    G.solid(); marks(v, sp, lit); for (const s of v ? [0, 1] : [1, 0]) { if (mach(s)) G.draw(machM, pose([0, L + .8, 0], [0, 0, 0, 1]), { shine: .5 }); else drawPlayer(s, v); }
    if (od && md() === 'bomb') for (const [x, y, t] of BOARDS) { const M = pose([x, y, 0], qAxis(0, 0, 1, t ? Math.PI / 2 : 0)); if (t) for (const k of [0, 1, 2]) M[k] *= (NY + RY) / 14; else for (const k of [0, 1, 2]) M[k] *= RX / 6; G.draw(t ? sideM : endM, M, { shine: .6 }); }
    if (od) oddBalls(od, lit); if (od) return cues(v, sp, lit); const q0 = G.at(...b.p), q1 = G.at(b.p[0], b.p[1], b.p[2] + BR), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1.4, 3.6 / pr); G.draw(ballM, pose(b.p, bq, BR * sc), { shine: .25 });
    const spd = Math.hypot(...b.v); if (spd > 14 && S.phase === 'rally' && trail.length > 2) { for (let i = 1; i < trail.length; i++) { const a = G.at(...trail[i - 1]), c = G.at(...trail[i]), wpx = Math.max(.8, pr * sc * .7); G.line(a[0], a[1], c[0], c[1], wpx * i / trail.length, wpx * (i + 1) / trail.length, [.92, 1, .55], .22 * i / trail.length * clamp((spd - 14) / 16, .3, 1), 'line', 0, c[2]); } G.flush(true); }
    G.flush(); cues(v, sp, 1);
  }
  const RINGM = G.mesh(lathe([[.83, 0, [1, 1, 1, 1]], [1, 0]], 48)), DOTM = G.mesh(lathe([[0, 0, [1, 1, 1, 1]], [1, 0]], 24));
  /** chalk on the court for whoever plays from this end: where their shot will land, and where to stand for the ball that's coming */
  function marks(v, sp, al) {
    for (const s of [0, 1]) {
      if (!human(s) || sp && s !== v) continue; const P = S.P[s], sv = (S.phase === 'serve' || S.phase === 'toss') && S.server === s && !odd(), W = { tint: [.9 * al, .9 * al, .84 * al], shine: 0 }, ring = (x, y, r, a, k = 1) => { G.draw(RINGM, pose([x, y, .012], [0, 0, 0, 1], r), { ...W, al: a * .96 }); if (k) G.draw(DOTM, pose([x, y, .012], [0, 0, 0, 1], r * .2), { ...W, al: a * .96 }); };
      if (S.spot && s === 0) { ring(S.spot[0], S.spot[1], .62 + .05 * Math.sin(time * 5), .95, 0); ring(S.spot[0], S.spot[1], .4, .5); } if (U.touch) continue; const c = P.cue, go = c && c.t < 1.5;
      if (sv) { const sg = boxSign(s), f = s ? -1 : 1; ring(sg * SW / 2 + P.sx * .8 * f * SW * .6, NY + f * (SV - .75 - .5 * (.5 - .5 * P.su)), .6, .9); } else if (go) { const q = spotOf(s, arm[s] && arm[s].kind === 'lob' ? 'lob' : arm[s] && arm[s].kind === 'drop' ? 'drop' : 'drive'); ring(q[0] * (s ? -1 : 1), across(s, q[1]), .72, .9 * clamp((1.5 - c.t) * 4, 0, 1)); }
      if (P.aim && Math.hypot(P.aim.x - P.x, P.aim.y - P.y) > .7 && (S.phase === 'rally' || S.phase === 'odd')) ring(P.aim.x, P.aim.y, .45, .5, 0);
    }
  }
  const hoop = (x, y, r, w, c, al) => { const n = 36; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1.25) / n * 6.2832; G.line(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r, w, w, c, al, 'line', 0); } };
  /** the closing ring: it shuts on the ball at the moment to swing, and turns gold while a swing would be a good one */
  function cues(v, sp, al) {
    for (const s of [0, 1]) {
      if (!human(s) || sp && s !== v) { if (!human(s)) tags[s].e.classList.remove('on'); continue; } const P = S.P[s], g = tags[s], tossed = S.phase === 'toss' && S.server === s && !odd(), c = P.cue, win = CK().win * (tossed ? 1.6 : 1); let t = null, b = S.ball, good = true;
      if (tossed) t = S.ball.v[2] / GR; else if (c && !arm[s] && (S.phase === 'rally' || S.phase === 'odd')) { t = c.t - .12; b = c.b || S.ball; good = c.in; }
      if (t != null && t > -.25 && t < 1.15) { const q = G.at(...b.p), px = Math.abs(q[1] - G.at(b.p[0], b.p[1], b.p[2] + (b.r || BR))[1]), r0 = Math.max(13, px * 1.3 + 6), now = Math.abs(t) < win * .28 && good, r = r0 + 58 * clamp(t / .85, 0, 1), a = al * (good ? 1 : .4) * clamp((1.15 - t) * 4, 0, 1), C = now ? [1, .76, .16] : [1, 1, .95];
        for (const [R0, w] of now ? [[r0, 1]] : [[r0, .8], [r, 1]]) { hoop(q[0], q[1], R0, now ? 4.4 : 3, [0, 0, 0], .4 * a * w); hoop(q[0], q[1], R0, now ? 3.2 : 1.9, C, .96 * a * w); } }
      if (g.t > 0) { const h = G.at(P.x, P.y, 2.35); g.e.style.transform = `translate(${(clamp(h[0], 46, G.W - 46) + (sp ? v * G.W : 0)).toFixed(1)}px,${h[1].toFixed(1)}px)`; }
    }
    G.flush();
  }
  /** the part of a half that has closed: dark, with new lines painted at its edge */
  function closed(s) {
    const k = S.kv[s], f = s ? 1 : -1, W = SW * k, D = NY * k, box = (x0, x1, u0, u1, col, al, z) => { const M = new Float32Array(16); M[0] = (x1 - x0) / 2; M[5] = Math.abs(u1 - u0) / 2; M[10] = 1; M[12] = (x0 + x1) / 2; M[13] = NY + f * (u0 + u1) / 2; M[14] = z; M[15] = 1; G.draw(slab, M, { tint: col, al, shine: 0 }); }, K = [0, 0, 0];
    for (const [a, b, c, d] of [[-DW, -W, 0, NY], [W, DW, 0, NY], [-W, W, D, NY]]) if (b - a > .01 && d - c > .01) box(a, b, c, d, K, .52, .004); const w = .035; for (const q of [[-W - w, -W + w, 0, D], [W - w, W + w, 0, D], [-W - w, W + w, D - w, D + w * 1.6]]) box(...q, [.82, .82, .78], .999, .006);
  }
  function oddBalls(B, lit) {
    const m = md(), up = [0, 0, 1];
    for (const b of B) {
      if (b.p[2] < -5) continue; const q0 = G.at(...b.p), pr = Math.max(.01, Math.abs(q0[1] - G.at(b.p[0], b.p[1], b.p[2] + BR)[1])), wob = b.sq && b.sq.t < 1.2 ? b.sq.a * Math.exp(-b.sq.t * 6) * Math.cos(b.sq.t * 24) : 0;
      if (m === 'beach') { G.draw(beachM, squash(pose(b.p, b.q, b.r), b.sq ? b.sq.n : up, wob), { shine: 1 }); continue; }
      if (m === 'bomb') { fuseBomb(b); continue; }
      const sc = Math.max(1.5, 3.8 / pr) * (m === 'twin' ? 1.25 : 1), tint = m === 'twin' && b.i ? [1.25, .42, .12] : [1, 1, 1]; G.draw(ballM, squash(pose(b.p, b.q, BR * sc), b.sq ? b.sq.n : up, wob), { shine: .25, tint, emis: lit < 1 ? [.05, .06, .008] : [0, 0, 0] });
      const n = b.tr.length; if (n > 2) for (let i = 1; i < n; i++) { const a = G.at(...b.tr[i - 1]), c = G.at(...b.tr[i]), w = Math.max(.8, pr * sc * .7); G.line(a[0], a[1], c[0], c[1], w * i / n, w * (i + 1) / n, m === 'twin' && b.i ? [1, .6, .25] : [.92, 1, .55], .24 * i / n * lit, 'line', 0, c[2]); }
    }
    G.flush(true); if (booms.length) { G.solid(); for (const b of booms) shards(b); for (const b of booms) blast(b); G.flush(true); }
  }
  /** the bomb: iron, a brass collar, and a cord that burns down as its beats run out */
  function fuseBomb(b) {
    const r = b.r, l = b.live ? b.fuse / b.max : 1, tk = b.tick ? Math.exp(-(time - b.tick) * 7) : 0, hot = clamp((.45 - l) * 2.2, 0, 1), M = pose(b.p, b.q, r * (1 + .09 * tk * (1 + hot))); G.draw(bombM, M, { shine: 1.5, emis: [hot * (.05 + .55 * tk), hot * hot * .10 * tk, 0] });
    const at = u => { const a = u * 1.9, x = .75 * Math.sin(a) * u, z = 1.12 + 1.5 * u - .5 * u * u, p = [x, .2 * Math.sin(u * 5), z]; return [0, 1, 2].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]); }, end = .12 + .88 * l, N = 7; let p = at(0);
    for (let i = 1; i <= N; i++) { const q = at(end * i / N), d = V.sub(q, p), n = Math.hypot(...d) || .001, f = frame(d, [1, 0, 0]), S0 = pose(p, f, r); for (let k = 0; k < 3; k++) S0[8 + k] *= n / r; G.draw(cord, S0, { tint: i === N ? [.10, .06, .04] : [.62, .50, .32], shine: .2 }); p = q; }
    const h = G.at(...p), px = Math.abs(h[1] - G.at(p[0], p[1], p[2] + .1)[1]); if (b.live) { for (let i = 0; i < 12; i++) { const a = R() * 6.283, len = px * (.7 + 1.3 * R()) * (1 + .5 * tk), i0 = i % 3 ? .35 : .1; G.line(h[0] + Math.cos(a) * len * i0, h[1] + Math.sin(a) * len * i0, h[0] + Math.cos(a) * len, h[1] + Math.sin(a) * len + len * .12, Math.max(1.1, px * .09), .5, i % 3 ? [1, .55, .10] : [1, .85, .35], .95, 'line', 0, h[2] - .0002); } G.spot(h[0], h[1], px * .34, px * .34, [1, .62, .15], 1, 'disc', 0, h[2] - .0003); G.spot(h[0], h[1], px * .2, px * .2, [1, .96, .8], 1, 'disc', 0, h[2] - .0004); G.flush(true); G.solid(); }
  }
  /** the bang: a ball of fire that rolls up into smoke, soft puffs one over another, lit from above; and bits of iron skipping over the court */
  function blast(b) {
    const t = b.t, grow = 1 - Math.exp(-t * 6), g0 = Math.max(.2, b.p[2]); for (const [a, s, u, k, hot, lag] of b.s) {
      const q = 1.75 * s * grow * (1 - .35 * u), swirl = a + t * (.5 - u) * 1.4, P = G.at(b.p[0] + Math.cos(swirl) * q, b.p[1] + Math.sin(swirl) * q, g0 + .1 + u * (1.0 + .5 * k) * grow * 1.3 + t * (.25 + .75 * u) * .8), H = G.at(b.p[0], b.p[1], g0 + 1), m1 = Math.abs(G.at(b.p[0], b.p[1], g0)[1] - H[1]), r = m1 * k * (.24 + .30 * grow + .14 * t); if (P[3] < .3) continue;
      const fire = clamp(1.15 - t * (hot ? 2.2 : 3.6) - lag * .25, 0, 1), sh = .10 + .20 * u + .05 * k, c = [mix(sh, 1, fire), mix(sh * .97, .34 + .5 * fire * fire, fire), mix(sh * .95, .05 + .45 * fire ** 4, fire)], al = (fire > .05 ? .75 : .42) * clamp(1.25 - t * .52 - lag * .15, 0, 1); G.spot(P[0], P[1], r, r * .92, c, al, 'shade', 0, P[2]); G.spot(P[0] - r * .18, P[1] - r * .26, r * .6, r * .5, c.map(v => Math.min(1, v * 1.45 + .03)), al * .5, 'shade', 0, P[2]);
    }
  }
  function shards(b) {
    const t = b.t; for (const c of b.c) { const f = 2 * c.u / 9.8, T = Math.min(t, f + .5), hop = t < f ? c.u * t - 4.9 * t * t : Math.max(0, 1.6 * (T - f) - 4.9 * (T - f) ** 2), d = Math.min(t, f) * c.v + Math.max(0, T - f) * c.v * .4; G.draw(shardM, pose([b.p[0] + Math.cos(c.a) * d, b.p[1] + Math.sin(c.a) * d, .03 + Math.max(0, hop)], qAxis(.6, .5, .6, t < f + .5 ? t * 14 : c.a), c.s * 1.6), { shine: 1, al: clamp((2.6 - t) * 3, 0, 1) }); }
  }
  return U.api({ T: { get S() { return S; }, drill, strike, blow, throwIn, mine, cams, keys, hit, yours, aiHit, serveHit, toss, meet, solve, land, armed, feed, poseOf, set surf(v) { surf = v; T(v); }, get arm() { return arm; } }, state, hear, join: joined,
    frame(dt, m) { if (!G.size()) return; lastDt = dt; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); }, ready: () => T(surf)[0].ok && T(surf)[1].ok });
}
return { create, solve, land, step, SURF };
})();
if (typeof window !== 'undefined') window.Tennis = Tennis;
if (typeof module !== 'undefined') module.exports = Tennis;
