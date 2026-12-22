'use strict';
/* Tennis at night under the lights, for the Games tab. games/tennis-<surface>-base.jpg is the rendered court (hard, grass or clay),
   -glow.jpg its lamps and their light alone. Both players, the ball, its shadow and the marks it leaves are live.
   You run to the ball by yourself (drag to move), and swipe to hit: the way you swipe aims, how fast is the pace, a curve puts topspin
   or slice on, a short slow swipe up drops it short and a long slow one lobs. Tap to toss your serve and swipe as it tops out.
   A short set: first to four games, a tiebreak at three all. Against the computer, two on one phone (the phone flat between you),
   a friend at the party on theirs, or alone against a ball machine for your longest rally.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/tennis.py. */
const Tennis = (() => {
const { clamp, mix, ease, V, pose, qMul, qAxis, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const L = 23.77, NY = L / 2, DW = 5.485, SW = 4.115, SV = 6.40, NH = .914, NP = 1.07, PX = 6.4, BR = .033, GR = 9.81, SHOW = 2.3;
const CAM = { eye: [0, -6.5, 6.0], at: [0, 11, 0], up: [0, 0, 1], tx: .9, ty: 1.55 };
/* the surfaces: how high the ball comes up (e), how much the court grips it (mu), how its marks look and last */
const SURF = { hard: { name: 'Hard court', pace0: 1, e: .76, mu: .55, mark: [.02, .03, .07], keep: 1.6 }, grass: { name: 'Grass', pace0: 1.04, e: .66, mu: .32, mark: [.10, .12, .05], keep: 1.2 }, clay: { name: 'Clay', pace0: .94, e: .80, mu: .78, mark: [.17, .05, .02], keep: 40 } };
/* the challenge, for both players: pace of every ball, how much you are run to the ball (auto), the swing's window (win, seconds),
   how far you can reach, and how far a shot strays */
const CHL = [{ pace: .84, auto: 1, win: .55, reach: 1.35, err: .5 }, { pace: 1, auto: .8, win: .36, reach: 1.15, err: 1 }, { pace: 1.12, auto: .5, win: .27, reach: 1.0, err: 1.3 }, { pace: 1.2, auto: 0, win: .19, reach: .92, err: 1.6 }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the computer: how fast it runs, how long it takes to read a ball, how far its shots stray, how often it misses, how well it picks a shot */
const LV = { easy: { run: 5.2, react: .32, err: 1.3, miss: .16, wit: .2 }, normal: { run: 6.2, react: .22, err: .8, miss: .09, wit: .5 }, hard: { run: 7.0, react: .14, err: .5, miss: .05, wit: .8 }, auto: { run: 6.6, react: .2, err: .6, miss: .07, wit: .6 } };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const netZ = x => NH + (NP - NH) * Math.min(1, (x / PX) ** 2);
const KD = .0105, KM = .00055;   /* the air: drag on a fuzzy ball, and the spin bending it */
function fly(b, h) {
  const v = b.v, s = Math.hypot(v[0], v[1], v[2]), c = V.cross(b.w, v);
  for (let i = 0; i < 3; i++) v[i] += (-KD * s * v[i] + KM * c[i]) * h;
  v[2] -= GR * h; for (let i = 0; i < 3; i++) b.p[i] += v[i] * h; const d = Math.exp(-h * .15); for (let i = 0; i < 3; i++) b.w[i] *= d;
}
/** off the court: it comes up slower, and the spin grips: topspin kicks it on and up, slice skids it low */
function bounce(b, sf) {
  const v = b.v, w = b.w, vz = Math.max(0, -v[2]); v[2] = vz * sf.e;
  const cx = v[0] - BR * w[1], cy = v[1] + BR * w[0], sl = Math.hypot(cx, cy); if (sl < 1e-4) return;
  const J = Math.min(.4 * sl, sf.mu * (1 + sf.e) * vz * .5), jx = -J * cx / sl, jy = -J * cy / sl; v[0] += jx; v[1] += jy; w[0] += 1.5 * jy / BR * .4; w[1] -= 1.5 * jx / BR * .4;
  const top = (w[1] * v[0] - w[0] * v[1]) / (Math.hypot(v[0], v[1]) || 1); v[2] *= 1 + clamp(top / 900, -.25, .25);   /* topspin kicks up, slice stays down */
}
/** one small step of a ball; what it met: 'court', 'net', 'tape' or '' */
function step(b, h, sf) {
  const y0 = b.p[1], z0 = b.p[2]; fly(b, h); const p = b.p, v = b.v;
  if ((y0 - NY) * (p[1] - NY) < 0 && Math.abs(p[0]) < PX) {
    const t = (NY - y0) / (p[1] - y0), z = z0 + (p[2] - z0) * t, top = netZ(p[0]);
    if (z < top - BR * .4) { p[1] = NY - Math.sign(v[1]) * BR * 1.1; v[1] *= -.1; v[0] *= .4; v[2] *= .3; return 'net'; }
    if (z < top + BR) { v[1] *= .45; v[0] *= .7; v[2] = Math.abs(v[2]) * .3 + .6; return 'tape'; }
  }
  if (p[2] <= BR && v[2] < 0) { p[2] = BR; const was = Math.hypot(v[0], v[1]); bounce(b, sf); return Math.abs(v[2]) > .4 || was > 2 ? 'court' : ''; }
  if (p[2] < BR) p[2] = BR; if (Math.abs(p[0]) > 8.9) { p[0] = Math.sign(p[0]) * 8.9; v[0] *= -.3; } if (p[1] < -6.5 || p[1] > L + 6.3) { p[1] = clamp(p[1], -6.5, L + 6.3); v[1] *= -.3; }
  return '';
}
/** where a ball first comes down (or meets the net) */
function land(p0, v0, w0, sf) {
  const b = { p: p0.slice(), v: v0.slice(), w: w0.slice() }, h = 1 / 120; let t = 0;
  for (let i = 0; i < 1200; i++) { const e = step(b, h, sf); t += h; if (e === 'net' || e === 'tape') return { x: b.p[0], y: b.p[1], net: true, t }; if (e === 'court' || b.p[2] <= BR + 1e-4 && b.v[2] >= 0) return { x: b.p[0], y: b.p[1], t, b }; }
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
const flipP = p => [-p[0], L - p[1], p[2]], flipV = v => [-v[0], -v[1], v[2]], flipW = w => [-w[0], -w[1], w[2]];   /* a friend sees the court from the other end */

function create(o) {
  let S = null, surf = 'hard'; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  surf = SURF[keep.get('tennis-surf')] ? keep.get('tennis-surf') : 'hard';
  const surfMenu = () => `<p>Court</p><div class="lv sf">${Object.keys(SURF).map(k => `<button type="button" data-do="surf:${k}"${k === surf ? ' class="on"' : ''}>${SURF[k].name}</button>`).join('')}</div>`;
  const U = table(o, { id: 'tennis', name: 'Tennis', cpu: 'A short set against the computer, first to four games:', solo: 'By yourself, against the ball machine', two: 'Two players on this phone, laid flat between you', friend: true, side: true,
    challenge: 'Easy slows the ball, runs you to it and gives your swing a wide window; Hard is faster with less help; Pro leaves the running to you, with tight timing and a smarter computer.',
    looksTitle: 'Your colors', looks: LOOKS, get extra() { return U && U.guest ? '' : surfMenu(); }, press: (k, b) => press(k, b),
    colors: { pt1: '#F2F4EA', pt2: '#B5BFA8', pbg: '10,16,22', pac: '#D7F04A', pon: '#141A02' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (solo()) return `<p>Your longest rally: ${S.top}${S.top >= S.best && S.top ? ', your best yet' : `. Your best is ${S.best}`}.</p>`; const g = S.games, w = g[0] > g[1] ? 0 : 1; return `<p>${who(w).you ? 'You won' : who(w).name + ' won'} the set, ${g[w]} games to ${g[1 - w]}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.tennis .pl small{font-variant-numeric:tabular-nums}.tennis.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}.tennis .lv.sf button.on{background:var(--pt2);color:#111;font-weight:700}.tennis .mn>div>p:first-of-type{line-height:1.35}'; U.root.append(st);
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
  const fill = G.mesh(globe(1, [.80, .92, .12, .9]));
  // ---- the state of play. Sides are local: 0 is the near end (you), 1 the far end
  let time = 0, flash = 0, swell = 0, lastK = -9, beatT = .5, arm = [null, null], trail = [], bq = [0, 0, 0, 1], sendT = 0, lastDt = .016;
  const pl = s => ({ x: s ? 0 : 0, y: s ? L + 1 : -1, tx: 0, ty: s ? L + 1 : -1, vx: 0, vy: 0, ph: 0, sw: 1, kind: 'drive', fore: 1, prep: 0, aim: null, wait: 0, drag: -9, srv: -1, hit: null, dPrev: 9 });
  const fresh = () => ({ phase: 'idle', t: 0, server: 0, first: 0, pts: [0, 0], games: [0, 0], tb: false, faults: 0, n: 0, ball: { p: [0, -1, 1], v: [0, 0, 0], w: [0, 0, 0] }, by: 0, expect: '', bounces: 0, netted: false, let: false, rally: 0, P: [pl(0), pl(1)], marks: S ? S.marks : [],
    streak: 0, top: 0, lives: 3, best: bestGet(), wait: null, faces: [R() * 4 | 0, R() * 4 | 0], heard: null });
  const CK = () => CHL[U.on() ? U.ch() : 1], bestK = () => 'tennis-best-' + U.challenge, sf = () => SURF[surf];
  function bestGet() { return +keep.get(bestK()) || 0; }
  const solo = () => U.mode === 'solo', two = () => U.mode === 'two' && !U.net;
  const wi = s => U.guest ? 1 - s : s, who = s => U.who[wi(s)] || { name: s ? 'Far' : 'Near' }, mach = s => s === 1 && solo();
  const human = s => U.on() && !U.open() && (s === 0 || two()), far = s => U.net && s === 1, cpu = s => !U.on() || s === 1 && U.mode === 'cpu';
  const lvOf = s => U.on() && U.mode !== 'auto' ? LV[U.level] || LV.normal : LV.auto;
  S = fresh();
  const call = (a, b) => S.tb ? String(a) : a >= 3 && b >= 3 ? (a === b ? '40' : a > b ? 'Ad' : '40') : CALL[Math.min(a, 3)];
  const chTag = (s, i) => { const c = i || U.challenge === 'normal' ? '' : CHN[U.ch()]; return s && c ? s + ' · ' + c : s || c; };
  function bar() {
    if (!U.on()) return;
    if (solo()) U.bar([{ name: 'Rally', big: S.streak, small: chTag(`Best ${Math.max(S.best, S.top)} · ${'●'.repeat(S.lives)}${'○'.repeat(3 - S.lives)}`) }]);
    else U.bar([0, 1].map(i => { const s = U.guest ? 1 - i : i; return { name: U.who[i].name, big: S.games[s], small: chTag(S.phase === 'over' ? '' : (S.tb ? 'Tiebreak ' : '') + call(S.pts[s], S.pts[1 - s]) + (S.server === s ? ' · serving' : ''), i), on: S.server === s && S.phase !== 'over' }; }));
    hint();
  }
  function hint() {
    if (!U.on()) return U.hint(''); const sv = (S.phase === 'serve' || S.phase === 'toss') && human(S.server) && !solo();
    if (S.rally > 3 && !sv || S.phase === 'over') return U.hint('');
    if (U.side) return U.hint(sv ? (U.touch ? 'Tap to toss, swipe up at the top' : 'Click to toss, flick up at the top') : U.touch ? 'Swipe to hit, drag to move' : 'Flick to hit; arrows move, Space hits');
    U.hint(sv ? (U.touch ? 'Tap to toss the ball, then swipe up as it tops out. Sideways aims it.' : 'Click to toss, then flick the mouse up as it tops out (or Space twice).') : U.touch ? 'Swipe to hit: the way you swipe aims, faster is harder, curve it for topspin (right) or slice (left). Slow and short drops it; slow and long lobs. Drag to move.' : 'Flick the mouse to hit. Keys: the arrows move you, Space hits (hold Left or Right to aim), X topspin, Z slice, C lob, V drop shot.');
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
    S = fresh(); S.marks = []; arm = [null, null]; trail = []; T(surf);
    if (solo()) { S.phase = 'dead'; S.t = .2; bar(); U.say('Here they come', 1200); return; }
    S.server = S.first = U.net ? 0 : R() < .5 ? 0 : 1; placeServe(); bar(); send({ k: 'state', st: state() });
    U.say(S.server === 0 ? (U.who.length > 1 && two() ? who(0).name + ' serves' : 'Your serve') : who(1).name + ' serves', 1300);
  }
  function stop() { const b = S.ball; S = fresh(); S.ball = b; S.server = R() < .5 ? 0 : 1; placeServe(); arm = [null, null]; }
  const send = m => { if (U.net && o.send) o.send(m); };
  /* ---- the score: points, games, a tiebreak at three all, first to four takes the set */
  function point(w, why) {
    if (S.phase !== 'rally' && S.phase !== 'toss' && S.phase !== 'serve') return; S.phase = 'dead'; S.t = 0; S.n++; arm = [null, null]; const live = U.on();
    if (!live) { S.pts[w]++; if (S.pts[w] >= 4) { S.pts = [0, 0]; S.server = 1 - S.server; } return; }
    if (solo()) { if (w === 0) return; S.lives--; S.streak = 0; if (why) U.say(why, 1000); snd.tone(.04, 330, .16, { to: 280 }); bar(); return; }
    const mine = w === 0 && !two() || two(); flash = 1; cheer(mine ? .7 : .35); if (why) U.say(why, 1100);
    S.pts[w]++; const [a, b] = S.pts, l = 1 - w; let game = false;
    if (S.tb) { if (S.pts[w] >= 7 && S.pts[w] - S.pts[l] >= 2) game = true; else if ((a + b) % 2 === 1) S.server = 1 - S.server; }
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
    if (S.phase !== 'rally') return; if (U.net && S.by === 0 && !heard) { if (!S.wait) S.wait = { fault: true, why, t: 0 }; return; }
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
      if (ok) { S.expect = 'hit'; S.bounces = 1; return; } return fault(S.netted || side === by ? 'Net' : 'Fault');
    }
    if (S.expect === 'in') {
      if (side === other && inX && inY) { S.expect = 'hit'; S.bounces = 1; if (solo() && by === 0) { S.streak++; S.top = Math.max(S.top, S.streak); S.expect = 'done'; S.t = 0; snd.tone(.035, 660 + 40 * Math.min(S.streak, 12), .1); bar(); } return; }
      return solo() ? point(1, S.netted ? 'Net' : 'Out') : judge(other, S.netted ? 'Net' : side === by ? 'Short' : 'Out');
    }
    if (S.expect === 'hit' && side === other) { if (solo()) return point(1, 'Missed'); judge(by, S.rally === 1 && S.shot === 'serve' ? 'Ace!' : ''); }
  }
  /** a stroke from s: { tx, ty, hs, top, kind, raw }, all in this phone's own view of the court */
  function hit(s, sh) {
    const b = S.ball, p = b.p.slice(), ck = CK(); let hs = sh.hs * ck.pace * sf().pace0, w = spinFor(p, sh.tx, sh.ty, sh.top), r = null;
    for (let k = 0; k < 8; k++) { r = solve(p, w, hs, sh.tx, sh.ty, sf()); if (!r.r.net || sh.raw || hs < 9) break; hs *= .9; } if (r.r.net) r.v[2] = Math.min(r.v[2], hs * .35);
    launch(s, p, r.v, w, sh.kind, !!sh.serve); if (s === 0 && U.net) send({ k: 'hit', p: p.map(v => +v.toFixed(3)), v: r.v.map(v => +v.toFixed(3)), w: w.map(v => +v.toFixed(1)), kind: sh.kind, serve: !!sh.serve, n: S.n });
  }
  function launch(s, p, v, w, kind, serve) {
    const b = S.ball; b.p = p.slice(); b.v = v.slice(); b.w = w.slice(); S.by = s; S.expect = serve ? 'serve' : 'in'; S.bounces = 0; S.netted = false; S.let = false; S.rally++; S.phase = 'rally'; S.t = 0; S.shot = serve ? 'serve' : kind; trail = [];
    const P = S.P[s], sp = Math.hypot(...v), pw = clamp(sp / 45, .1, 1); P.sw = 0; P.kind = serve ? 'serve' : kind; P.fore = kind === 'smash' || serve ? 1 : ((p[0] - P.x) * (s ? -1 : 1) >= 0 ? 1 : -1); P.prep = 0; P.hit = null;
    snd.wake(); snd.tone(.12 + .08 * pw, 520 + 120 * pw, .045, { to: 360 }); snd.noise(.14 + .1 * pw, 1500 + 900 * pw, .04, { q: 1.3 }); if (kind === 'slice' || kind === 'drop') snd.noise(.05, 3000, .08, { q: .8 });
    if (U.on() && human(s) && U.touch && navigator.vibrate) navigator.vibrate(kind === 'smash' || serve ? 24 : 14);
    const O = S.P[1 - s]; O.wait = lvOf(1 - s).react; O.aim = null; if (S.rally <= 2) bar();
  }
  /* ---- the serve: a toss, then the swing as it tops out. a: { p pace 0…1.2, aim -1…1, curve, q how well it was timed 0…1 } */
  function toss(s) { if (S.phase !== 'serve' || S.server !== s) return; const P = S.P[s]; S.phase = 'toss'; S.t = 0; P.srv = 0; S.ball.p = [P.x + (s ? -.28 : .28) * .6, P.y + (s ? -.35 : .35), 1.7]; S.ball.v = [0, 0, 5.4]; S.ball.w = [0, 0, 0]; snd.noise(.03, 900, .05, { type: 'lowpass' }); }
  function serveHit(s, a) {
    if (S.phase !== 'toss') return; const ck = CK(), sg = boxSign(s), far = s ? -1 : 1, lv = lvOf(s), beat = onBeat(); let q = clamp(a.q, 0, 1), err = (human(s) ? ck.err : lv.err) * (.22 + .9 * (1 - q)) + Math.max(0, a.p - 1) * 1.4;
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
  function aiHit(s) {
    const b = S.ball, P = S.P[s], O = S.P[1 - s], lv = lvOf(s), d = Math.hypot(b.p[0] - P.x, b.p[1] - P.y), reach = 1.55 * (U.on() && s === 1 ? 1 : 1.1); if (d > reach * 1.25 || b.p[2] > 3.3) return false;
    const wit = U.on() && U.ch() === 3 && s === 1 ? Math.max(lv.wit, .85) : lv.wit, sp = Math.hypot(...b.v), hard = clamp(sp / 40 + Math.max(0, d - reach * .6) / reach + Math.abs(topOf(b)) / 500, 0, 1.4), net = Math.abs(P.y - NY), oNet = Math.abs(O.y - NY);
    let kind = 'drive', hs = 21 + 13 * R() * (.6 + .4 * wit), top = 110 + 120 * R(), u = 7.6 + 2.6 * R(), tx = R() < wit ? -Math.sign(O.x || gauss()) * mix(1.6, 3.6, R()) : (R() * 2 - 1) * 3;
    if (b.p[2] > 2.1 && net < 8) { kind = 'smash'; hs = 30 + 4 * R(); top = 20; u = 8 + 2 * R(); }
    else if (oNet < 5 && R() < .1 + .35 * wit) { kind = 'lob'; hs = 10.5 + R(); top = 60; u = 10 + .6 * R(); }
    else if (oNet > 12.5 && net < 8.5 && R() < .25 * wit) { kind = 'drop'; hs = 7.5 + R(); top = -140; u = 2.2 + .6 * R(); }
    else if (R() < .22) { kind = 'slice'; hs = 17 + 6 * R(); top = -(70 + 50 * R()); u = 8.4 + 2 * R(); }
    else if (S.expect === 'in') { kind = 'volley'; hs = 16 + 8 * R(); top = 20; u = 7 + 3 * R(); }
    tx = clamp(tx, -SW + .4, SW - .4); const e = lv.err * (.35 + .6 * hard) * .6; tx += gauss() * e; u += gauss() * e; let raw = false;
    if (R() < lv.miss * (.3 + .7 * hard)) { raw = true; const k = R(); if (k < .35) { u = .3; top = 0; } else if (k < .7) u = 12.6 + R() * 1.5; else tx = Math.sign(R() - .5) * (SW + .4 + R()); }
    hit(s, { tx: clamp(tx, -7, 7), ty: across(s, clamp(u, .2, 15)), hs, top, kind, raw }); return true;
  }
  /** how far the ball is from where your racket meets it best, and how far you can reach */
  function reachOf(s) { const b = S.ball, P = S.P[s], rd = s ? -1 : 1, fore = (b.p[0] - P.x) * rd >= 0 ? 1 : -1; return { d: Math.hypot(b.p[0] - P.x - rd * fore * .72, b.p[1] - P.y - rd * .25), r: 1.25 * CK().reach }; }
  /* ---- you: a: { kind drive | lob | drop, p pace, aim (radians off straight), curve, at }; how well you met it counts too */
  function yours(s, a) {
    const b = S.ball, P = S.P[s], rd = s ? -1 : 1, { d, r: reach } = reachOf(s), ck = CK(), age = (performance.now() - a.at) / 1000;
    if (d > reach || b.p[2] > 3.2) return false; const q = .5 * clamp(1 - d / reach, 0, 1) + .5 * clamp(1 - Math.abs(age - .12) / ck.win, 0, 1);
    let kind = a.kind, p = a.p, hs, top, u, c = a.curve || 0; const volley = S.expect === 'in';
    if (kind === 'drive' && b.p[2] > 2.1) kind = 'smash';
    if (kind === 'smash') { hs = 30 + 5 * Math.min(1, p); top = 20; u = 8.6; }
    else if (kind === 'lob') { hs = 10 + 2.5 * q; top = 60; u = 10.3; }
    else if (kind === 'drop') { hs = 7.6; top = -140; u = 2.3; }
    else { hs = 14 + 19 * Math.min(p, 1.2); u = 7 + 3.8 * Math.min(p, 1) + Math.max(0, p - 1) * 6; top = 70 + 60 * Math.min(1, p);
      if (c > 3) { kind = 'top'; top = clamp(120 + c * 14, 120, 330); } else if (c < -3) { kind = 'slice'; top = -clamp(60 + -c * 9, 60, 200); hs *= .82; u = Math.min(u, 9.5); }
      if (volley) { kind = 'volley'; hs *= .8; top = 15; u = Math.min(u, 9); } }
    const e = ck.err * (.38 + 1.0 * (1 - q)) * (kind === 'smash' ? .6 : 1); let ax = Math.tan(clamp(a.aim, -.9, .9)) * 10 + (P.x * rd) * .25 + gauss() * e * .7; u += gauss() * e * .55;
    hit(s, { tx: clamp(rd * ax, -7, 7), ty: across(s, clamp(u, .3, 15)), hs, top, kind, raw: q < .25 || p > 1 }); if (q > .85 && U.on() && kind !== 'drop' && kind !== 'lob') snd.tone(.03, 1320, .08, { at: .02 }); return true;
  }
  /* ---- the ball machine, for a rally by yourself: faster, wider and with more spin as your rally grows */
  function feed() {
    const k = Math.min(1.5, S.streak / 18), b = S.ball; b.p = [(R() - .5) * .4, L + .45, 1.0]; b.v = [0, 0, 0]; b.w = [0, 0, 0]; S.expect = ''; const sl = R() < .1 + .25 * k;
    hit(1, { tx: (R() * 2 - 1) * Math.min(3.8, 3.4 * (.45 + .55 * k)), ty: across(1, mix(6.5, 10.3, R())), hs: mix(15, 27, k) + R() * 2, top: sl ? -(60 + 60 * k) : 60 + 140 * k * R(), kind: sl ? 'slice' : 'drive' });
    S.rally = 0; snd.noise(.07, 500, .08, { type: 'lowpass' }); snd.tone(.06, 110, .08, { to: 70 });
  }
  function over() { S.phase = 'over'; if (S.top > S.best) { S.best = S.top; keep.set(bestK(), S.best); } bar(); setTimeout(() => { if (U.on() && S.phase === 'over') U.menu('again'); }, 700); }
  /* ---- the game going on */
  function tick(dt, m) {
    if (S.phase === 'idle' && !U.on()) stop(); time += dt; flash = Math.max(0, flash - dt * 1.2); swell = Math.max(0, swell - dt * .35);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) beatT = mix(beatT, d, .3); lastK = time; }
    if (m.onDrop) { swell = 1; flash = Math.max(flash, .6); cheer(1.3); }
    if (U.open() && U.on()) return; S.t += dt; const ck = CK(), b = S.ball;
    if (U.net && (sendT -= dt) <= 0) { sendT = .1; send({ k: 'pos', x: +S.P[0].x.toFixed(2), y: +S.P[0].y.toFixed(2) }); }
    if (S.wait && (S.wait.t += dt) > 2.4) { const w = S.wait; S.wait = null; if (w.fault) fault(w.why, true); else point(w.w, w.why); }
    const coming = s => S.phase === 'rally' && S.by !== s && ['in', 'hit', 'serve'].includes(S.expect);
    for (const s of [0, 1]) {
      const P = S.P[s]; P.sw = Math.min(1, P.sw + dt / .6); if (P.srv >= .55) P.srv = Math.min(1, P.srv + dt / .9); if (mach(s)) continue;
      if (coming(s)) { const tc = Math.abs(b.p[1] - P.y) / Math.max(4, Math.abs(b.v[1])); P.prep = mix(P.prep, clamp(1.4 - tc * 1.6, 0, 1), 1 - Math.exp(-dt * 10)); } else P.prep = Math.max(0, P.prep - dt * 3);
      if (far(s)) { if (P.rx != null) { const ox = P.x, oy = P.y, k = 1 - Math.exp(-dt * 10); P.x = mix(P.x, P.rx, k); P.y = mix(P.y, P.ry, k); P.ph += Math.hypot(P.x - ox, P.y - oy) * 2.6; } continue; }
      if ((S.phase === 'serve' || S.phase === 'toss') && S.server === s) continue;
      if (cpu(s)) { ai(s, dt); continue; }
      let tx = P.x, ty = P.y, sp = 7.2;
      if (keysOf(s)) { const k = keysOf(s); P.dx = clamp(P.x + k[0] * 2, -8, 8); P.dy = P.y + k[1] * 2; P.drag = time; }
      if (time - P.drag < .7) { tx = P.dx; ty = P.dy; }
      else if (ck.auto > 0) { if (coming(s)) { if (!P.aim && S.t > .12) { const mm = meet(s), rd = s ? -1 : 1; P.aim = mm ? { x: mm.x - rd * .72 * ((mm.x - P.x) * rd >= -.2 ? 1 : -1), y: mm.y - rd * .3 } : null; } if (P.aim) { tx = P.aim.x; ty = P.aim.y; } }
        else if (S.phase === 'rally' && S.by === s) { tx = P.x * .5; ty = s ? L + 1.2 : -1.2; } sp *= ck.auto; }
      if (!coming(s)) P.aim = null; run(P, s, tx, ty, sp, dt);
    }
    if (S.phase === 'serve') { const s = S.server, P = S.P[s]; b.p = [P.x + (s ? -.25 : .25), P.y + (s ? -.2 : .2), .12 + .8 * Math.abs(Math.sin(time * 3.2))]; b.v = [0, 0, 0]; if (cpu(s) && S.t > (U.on() ? 1.3 : 1.6)) toss(s); }
    else if (S.phase === 'toss') { b.v[2] -= GR * dt; b.p[2] += b.v[2] * dt; S.P[S.server].srv = Math.min(.5, S.t / .55 * .5); const s = S.server;
      if (cpu(s) && b.v[2] <= .25) serveCpu(s); else if (!far(s) && b.v[2] < 0 && b.p[2] < 1.7) { S.phase = 'serve'; S.t = .4; S.P[s].srv = -1; if (U.on()) U.say('Toss it again', 800); } }
    else if (S.phase === 'rally' || S.phase === 'dead' || S.phase === 'over') ballRun(dt);
    if (S.phase === 'dead' && S.t > (S.again ? 1.0 : 1.7)) { if (solo()) { if (S.lives <= 0) return over(); feed(); } else if (!U.guest || S.again || S.t > 3) { S.again = false; placeServe(); bar(); if (U.net && !U.guest) send({ k: 'state', st: state() }); } }
    else if (solo() && S.phase === 'rally' && S.expect === 'done' && S.t > 1.0) feed();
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
      if (human(s)) { const a = arm[s]; if (!a) { P.dPrev = 9; continue; } const age = performance.now() - a.at, d = reachOf(s).d; if (age > CK().win * 1000) { arm[s] = null; P.sw = 0; P.kind = a.kind; P.fore = 1; continue; } if (d < reachOf(s).r && d > P.dPrev + 1e-4 && yours(s, a)) arm[s] = null; P.dPrev = d; }
      else if (cpu(s)) { const at = s ? b.p[1] >= P.y - .25 : b.p[1] <= P.y + .25; if (at && b.p[2] < 3.3) { if (!aiHit(s)) P.hit = 'miss'; } }
    }
  }
  // ---- your hands: drag to move, swipe to hit, tap to toss. With two on one phone, each has a half of the screen
  const cv = U.cv, fingers = new Map(), keys = { l: 0, r: 0, u: 0, d: 0 };
  const keysOf = s => s === 0 && (keys.l || keys.r || keys.u || keys.d) ? [keys.r - keys.l, keys.u - keys.d] : null;
  const sideAt = y => two() && y < G.H / 2 ? 1 : 0;
  function ground(X, Y) { const q = RM.hit(X, Y, [0, 0, 1], 0); return q && isFinite(q[0]) ? q : null; }
  function gesture(f, end) {   /* what the finger has said: a fast flick hits; on letting go, a slow swipe up drops (short) or lobs (long) */
    const now = performance.now(), t = f.t, H = G.H, flip = f.s ? -1 : 1; while (t.length > 2 && now - t[0][2] > 150) t.shift(); if (t.length < 2) return null;
    const a = t[0], e = t[t.length - 1], dt = Math.max(16, e[2] - a[2]) / 1000, up = (a[1] - e[1]) / H / dt * flip, side = (e[0] - a[0]) / H / dt * flip, mid = t[t.length >> 1];
    const c = ((mid[0] - a[0]) * (e[1] - mid[1]) - (mid[1] - a[1]) * (e[0] - mid[0])) / (H * H) * 900;
    if (up > 2.0) return { at: now, kind: 'drive', p: clamp((up - 2.0) / 3.4, 0, 1.3), aim: Math.atan2(side, up), curve: clamp(c, -16, 16), up };
    if (!end) return null; const s0 = f.t0, tot = (s0[1] - e[1]) / H * flip, dur = Math.max(.05, (e[2] - s0[2]) / 1000), aim = Math.atan2((e[0] - s0[0]) * flip, Math.max(1, (s0[1] - e[1]) * flip));
    if (tot > .04 && tot / dur > .25) return { at: now, kind: tot < .14 ? 'drop' : 'lob', p: .5, aim, curve: 0 };
    return null;
  }
  function armed(s, a) {
    if (!a) return; if ((S.phase === 'toss') && S.server === s && human(s)) { const terr = Math.abs(S.ball.v[2]) / GR, q = clamp(1 - terr / (CK().win * 1.6), 0, 1); serveHit(s, { p: a.kind === 'drive' ? a.p : .35, aim: clamp(a.aim / .6, -1, 1), curve: a.curve, q }); return; }
    arm[s] = a;
  }
  cv.addEventListener('pointerdown', e => {
    if (!U.on() || U.open() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) hint(); snd.wake(); const [x, y] = U.spot(e), s = sideAt(y), now = performance.now();
    if (!human(s)) return; fingers.set(e.pointerId, { s, t: [[x, y, now]], t0: [x, y, now], hit: false, moved: 0 });
    try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f || !U.on()) return; const [x, y] = U.spot(e), now = performance.now(); f.moved = Math.max(f.moved, Math.hypot(x - f.t0[0], y - f.t0[1])); f.t.push([x, y, now]); if (f.t.length > 40) f.t.shift();
    if (f.hit) return; const g = gesture(f, false); if (g) { f.hit = true; armed(f.s, g); return; }
    const P = S.P[f.s], q = f.moved > 14 && (S.phase !== 'serve' && S.phase !== 'toss' || S.server !== f.s) ? ground(x, y) : null; if (q) { P.dx = q[0]; P.dy = q[1]; P.drag = time; }
  });
  const lift = e => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (!U.on() || e.type !== 'pointerup') return; const [x, y] = U.spot(e); f.t.push([x, y, performance.now()]);
    if (!f.hit) { const g = gesture(f, true); if (g) armed(f.s, g); else if (f.moved < 14 && S.phase === 'serve' && S.server === f.s) toss(f.s); } };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  function key(e) {
    if (!U.on() || U.open()) return false; const d = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' }[e.key];
    if (d) { keys[d] = 1; const up = ev => { if (ev.key !== e.key) return; keys[d] = 0; removeEventListener('keyup', up, true); }; addEventListener('keyup', up, true); return true; }
    const k = { ' ': 'drive', Enter: 'drive', x: 'top', z: 'slice', c: 'lob', v: 'drop' }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return false; if (e.repeat) return true;
    if (S.phase === 'serve' && S.server === 0) { toss(0); return true; }
    const aim = (keys.r - keys.l) * .32; armed(0, { at: performance.now(), kind: k === 'top' || k === 'slice' ? 'drive' : k, p: k === 'drive' ? .75 : .6, aim, curve: k === 'top' ? 9 : k === 'slice' ? -9 : 0 }); return true;
  }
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
      left = f < 0 && (sw || P.prep > .2) ? add(hand, dir, -.09) : P.prep > .3 ? add(add(add(C, F, .3), Lf, .32), A, -.2) : add(add(C, F, .34), A, -.32);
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
  // ---- the picture: the whole court from behind your baseline; on a narrow screen it slides with the play
  const pA = RM.pic(0, -2.6, 0), pB = RM.pic(0, L + 2.6, 2.3), pE = RM.pic(SW + .9, 0, 0); let pan = 0, fy = .3;
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 62 : 4), bt = I.b + (on ? 8 : 4), w = W - I.l - I.r, h = H - t - bt, bh = pB[1] - pA[1];
    let s = Math.min(h / bh, w / (pE[0] * 2)); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .003 * (m.kick || 0));
    const want = S.phase === 'rally' ? RM.pic(mix(S.P[0].x, S.ball.p[0], .4), Math.max(0, S.ball.p[1] * .3), 0)[0] : RM.pic(S.P[0].x * .6, 0, 0)[0]; pan = mix(pan, want, 1 - Math.exp(-(dt || .016) * 2.5));
    const cx = clamp(I.l + w / 2 - s * pan * clamp(1 - w / (s * pE[0] * 2), 0, 1), W - s * CAM.tx, s * CAM.tx), gy = S.phase === 'rally' ? clamp(S.ball.p[1] / L, 0, 1) : S.server ? .9 : .1, ov = s * bh - h; fy = mix(fy, gy, 1 - Math.exp(-(dt || .016) * 1.6));
    const cy = clamp(s * bh < h * .8 ? H - bt - Math.min(90, h * .1) + s * pA[1] : t + h / 2 + s * (pA[1] + pB[1]) / 2 + (ov > 0 ? ov * (fy - .45) * 1.1 : 0), H - s * CAM.ty, s * CAM.ty); RM.look(s, cx, cy, 0);
  }
  function draw(m, dt) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', U.up ? '46%' : '40%'); look(m, dt); const k = m.kick || 0, tx = T(surf), g = .15 + .28 * k + .15 * (m.bass || 0) + .45 * flash + .4 * swell;
    G.begin(); G.plate(tx[0], RM.A, RM.B, { glowTex: tx[1], glow: g, lamp: .025 * k + .05 * swell });
    const sfc = sf(); for (const q of S.marks) { const a = (time - q.t) / sfc.keep; if (a >= 1) continue; G.flat(q.x, q.y, .002, .03 + .03 * q.l, (.07 + .08 * q.l) * (surf === 'clay' ? 1.5 : 1), sfc.mark, (surf === 'clay' ? .8 : .35) * (1 - a * a), 'shade', 0, -q.a); }
    const b = S.ball, hz = Math.max(0, b.p[2] - BR), u = clamp(1 - hz / 6, 0, 1); G.flat(b.p[0] + hz * .05, b.p[1] - hz * .08, .003, BR * (2.2 + 2.5 * (1 - u)), BR * (1.8 + 2 * (1 - u)), [0, 0, 0], .5 * u * u);
    for (const s of [0, 1]) { if (mach(s)) continue; const P = S.P[s]; G.flat(P.x, P.y + .12, .003, .38, .55, [0, 0, 0], .32); }
    G.flush();
    G.lights = [[-.4, -.35, .85, -1, [1.35, 1.28, 1.15]], [.45, .5, .75, -1, [.85, .84, .82]], [0, 0, 1, -1, [.22, .24, .3]]]; G.sky = [.10, .12, .2]; G.gnd = [.06, .07, .06];
    G.solid(); for (const s of [1, 0]) { if (mach(s)) G.draw(machM, pose([0, L + .8, 0], [0, 0, 0, 1]), { shine: .5 }); else figure(poseOf(s), kit(s)); }
    const q0 = G.at(...b.p), q1 = G.at(b.p[0], b.p[1], b.p[2] + BR), pr = Math.max(.01, Math.abs(q0[1] - q1[1])), sc = Math.max(1.4, 3.6 / pr); G.draw(ballM, pose(b.p, bq, BR * sc), { shine: .25 });
    const sp = Math.hypot(...b.v); if (sp > 14 && S.phase === 'rally' && trail.length > 2) { for (let i = 1; i < trail.length; i++) { const a = G.at(...trail[i - 1]), c = G.at(...trail[i]), wpx = Math.max(.8, pr * sc * .7); G.line(a[0], a[1], c[0], c[1], wpx * i / trail.length, wpx * (i + 1) / trail.length, [.92, 1, .55], .22 * i / trail.length * clamp((sp - 14) / 16, .3, 1), 'line', 0, c[2]); } G.flush(true); }
    G.flush();
  }
  return U.api({ T: { get S() { return S; }, hit, yours, aiHit, serveHit, toss, meet, solve, land, armed, feed, poseOf, set surf(v) { surf = v; T(v); }, get arm() { return arm; } }, state, hear, join: joined,
    frame(dt, m) { if (!G.size()) return; lastDt = dt; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); }, ready: () => T(surf)[0].ok && T(surf)[1].ok });
}
return { create, solve, land, step, SURF };
})();
if (typeof window !== 'undefined') window.Tennis = Tennis;
if (typeof module !== 'undefined') module.exports = Tennis;
