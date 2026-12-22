'use strict';
/* The high striker at the night fair, for the Games tab. games/striker-base.jpg is the rendered fair, -glow.jpg its bulbs alone,
   -lit.jpg the tower with every lamp window on (blended in up to the height the puck reached), -mask.jpg where the colors you pick go.
   Hold to lift the mallet, slide to line it up over the target on the pad, let go when the needle of the dial swings into the red: it
   peaks on the kick of the song. The puck flies up the rods, the windows light as it passes, and the bell rings if it gets to the top.
   Five swings each: alone, against the computer, two people taking turns on this phone, or a friend at the party on theirs.
   Four odd modes on the same tower: stop the puck at a number, keep a melon in the air, pump a rocket, and pull the puck two ways at once.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/striker.py. */
const Striker = (() => {
const { clamp, mix, ease, pose, qMul, qAxis, lathe, globe, crate, join, table, room, V } = Parlor, R = Math.random;
const CAM = { eye: [0, -3.9, 1.75], at: [0, .15, 2.2], up: [0, 0, 1], tx: 1.0, ty: .74 }, NEAR = [.39893, .02749, .20214, .92335];
const PY = -.27, ZP = .46, PX = .40, FY = .10, DZ = .50, ZW0 = 1.02, RH = .28, ROWS = 10, ZT = 3.95, TOP = 4.06;
const PR = .05, PZ0 = ZW0 - .056 + PR, PZT = ZT - PR, GR = 9.8, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let SW = 5;
/* the challenge, for everyone at the striker: the target's radius (spot), kicks to one sweep of the needle (nb), how much short of the
   red still counts as full strength (slack), how far it drifts (drift) or jumps on the off-beat (jump), and gain: on Pro only a perfect
   hit, dead in the middle at the top of the swing, gets to the bell */
const CHL = [{ spot: .15, nb: 4, slack: .12, drift: 0, jump: 0, gain: 1.03, aim: .3 }, { spot: .11, nb: 2, slack: .06, drift: 0, jump: 0, gain: 1.03, aim: .8 }, { spot: .08, nb: 2, slack: .03, drift: 1, jump: 0, gain: 1.03, aim: 1 }, { spot: .065, nb: 2, slack: .012, drift: 0, jump: 1, gain: 1, aim: 1 }];
const LV = { easy: { ax: .12, t: .21 }, normal: { ax: .065, t: .12 }, hard: { ax: .036, t: .065 } };   /* the computer's aim and timing, give or take */
const MODES = [['striker', 'High striker', 'Five swings to ring the bell'], ['number', 'Stop at the number', 'One window is lit. Send the puck just that high'], ['melon', 'Melon bounce', 'Keep a watermelon in the air, a little higher every time', 'here'], ['rocket', 'Rocket pump', 'Left, right, left, right, as fast as you can, then up it goes', 'here'], ['tug', 'Tug of war', 'One mallet lifts the puck, the other pulls it down', 'here']];
const HOW = { goal: 'Bring the mallet down on the target with the needle in the gold, and the puck rings the bell. Five swings each.',
  keys: [['← → or A D', 'Line the mallet up over the target'], ['Space', 'Hold to lift the mallet, let go in the gold'], ['Space', 'In Melon bounce and Tug of war: one press, one blow'], ['A D in turn', 'Pump, in Rocket pump']],
  mouse: [['Move', 'Line the mallet up over the target'], ['Hold, let go', 'Lift the mallet, bring it down in the gold'], ['Click', 'In Melon bounce and Tug of war: one click, one blow'], ['Left, right button', 'In turn, to pump the rocket']],
  touch: [['Hold and slide', 'Lift the mallet and line it up', 'drag'], ['Let go', 'Bring it down when the needle is in the gold', 'hold'], ['Tap', 'One blow, in Melon bounce and Tug of war. Left and right in turn for the rocket', 'tap']],
  two: { keys: [['A S D', 'The red mallet, in Tug of war'], ['← ↓ →', 'The blue mallet, in Tug of war']], touch: [['Left half', 'The red mallet, in Tug of war', 'tap'], ['Right half', 'The blue mallet, in Tug of war', 'tap']] },
  tips: ['The needle reaches the top right on the kick of the song, so listen for it.', 'Off the middle of the target you lose power, however good the timing. No gold on the bar means you aren’t lined up yet.', 'A bell is worth 125. Hitting on the beat adds 10.', 'In Tug of war one full blow beats three quick weak ones.'] };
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
  const U = table(o, { id: 'striker', short: q => { SW = q ? 3 : 5; }, modes: MODES, how: HOW, practice: 'Practice, no limit', pad: { 12: 'w', 13: 's', 14: 'a', 15: 'd' }, pad2: { 0: 'ArrowDown', 1: 'ArrowRight', 2: 'ArrowLeft', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' }, up: e => { held.delete(low(e)); }, challenge: 'Easy has a big target and a slow needle; Hard shrinks the target and sets it drifting; Pro moves it on the off-beat, and only a perfect hit rings the bell.', onChallenge: () => { if (S && S.phase === 'free') S.cl = CHL[U.ch()]; bar(); }, looksTitle: 'Tower colors', looks: [['Fairground', '#8E1E14', '#1E5A2C', '#FFB547'], ['Midnight', '#1E2E5E', '#8E2A1C', '#FFD27A'], ['Circus gold', '#B8861E', '#7A1E1E', '#FFE07A'], ['Seaside', '#1F6E7A', '#C9C2B0', '#9FE8FF'], ['Plum', '#5B2A5E', '#C9A14A', '#FF9BD0'], ['Ivory', '#C9C2B0', '#8E1E14', '#FFD08A'], ['Coal', '#1C1A18', '#B8402A', '#FF8A4A']],
    motion: 'Swing the phone down hard to bring the mallet down: harder hits harder. Lean it left or right to aim.', swing: s => swing(s), name: 'High striker', cpu: 'Against the computer:', solo: 'By yourself, for your best', two: 'Two players here', friend: true, colors: { pt1: '#FFF4E6', pt2: '#DCC0A4', pbg: '24,10,14', pac: '#F2A93B', pon: '#241002' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return ''; if (odd() && U.who.length < 2) return oddNote(); const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points, the bell rang ${S.bells[0] === 1 ? 'once' : S.bells[0] + ' times'}${S.rec ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.striker .pl small{font-variant-numeric:tabular-nums}.striker.up .ht{bottom:auto;top:calc(var(--it,0px) + 72px);max-width:calc(100% - 40px)}'; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', base = G.texture(B + 'striker-base.jpg'), glow = G.texture(B + 'striker-glow.jpg'), mask = G.texture(B + 'striker-mask.jpg'), lit = G.texture(B + 'striker-lit.jpg');
  // ---- the live things, made of the painter's shapes
  const RED = [.46, .035, .025, .30], BRS = [.78, .55, .22, .25], IRN = [.05, .05, .055, .45], CRM = [.66, .60, .47, .5], WD = [.27, .135, .048, .45], WD2 = [.21, .10, .036, .42], RB = [.04, .035, .03, .7];
  const puckM = G.mesh(join(turnX(lathe([[0, -.021, RED], [.044, -.021, RED], [.05, -.015, BRS], [.05, .015, BRS], [.044, .021, RED], [0, .021]], 40), Math.PI / 2), turnX(lathe([[0, -.026, BRS], [.014, -.026, BRS], [.014, .026, BRS], [0, .026]], 20), Math.PI / 2)));
  // ---- for the odd modes: a melon and what's left of it, a firework, a second mallet
  const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233 + 4.17) * 43758.5453; return s - Math.floor(s); }, soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const skin = (nu, nv, f, c) => { const o = { a: [], n: [], c: [], i: [] }, e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = V.norm(V.cross(V.sub(f(u + e, v), f(u - e, v)), V.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))))); o.a.push(...p); o.n.push(...n); o.c.push(...c(u, v, p)); if (i < nu && j < nv) { const b = j * (nu + 1) + i; o.i.push(b, b + 1, b + nu + 1, b + nu + 1, b + 1, b + nu + 2); } } return o; };
  const blob = (sub, col, r, o) => { const g = globe(sub, col); for (let i = 0; i < g.a.length; i += 3) { const n = V.norm([g.a[i] / r[0], g.a[i + 1] / r[1], g.a[i + 2] / r[2]]); for (let k = 0; k < 3; k++) { g.n[i + k] = n[k]; g.a[i + k] = g.a[i + k] * r[k] + o[k]; } } return g; };
  const tube = (A, B, r, c) => { const d = V.sub(B, A), l = V.len(d), z = V.norm(d), x = V.norm(V.cross(Math.abs(z[2]) > .9 ? [1, 0, 0] : [0, 0, 1], z)), y = V.cross(z, x), m = lathe([[r, 0, c], [r, l]], 8); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const [p, q, s] = m[k].slice(i, i + 3); for (let j = 0; j < 3; j++) m[k][i + j] = x[j] * p + y[j] * q + z[j] * s + (k === 'a' ? A[j] : 0); } return m; };
  const DK = [.012, .075, .018], LT = [.13, .27, .055], FL = [.52, .035, .04], WH = [.42, .48, .30], MR = .145, rind = (a, h) => { const s = Math.sin(a * 9 + .9 * Math.sin(h * 34 + Math.sin(a * 9) * 1.4) + .45 * Math.sin(h * 83 + a * 5)); return mix3(DK, LT, soft(-.10, .42, s) * (.85 + .3 * hash(Math.round(a * 30), Math.round(h * 160)))); };
  const melonM = G.mesh(join(skin(120, 44, (u, v) => { const a = u * 6.2832, b = (v - .5) * 3.1416, r = Math.pow(Math.cos(b), .92) * MR * .93; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * MR]; }, (u, v, p) => { const k = Math.abs(v - .5) * 2, c = mix3(rind(u * 6.2832, p[2]), [.22, .26, .06], soft(.90, .99, k)); return [...c, .22]; }), tube([0, 0, MR * .98], [.010, .004, MR + .022], .0055, [.10, .09, .03, .8]), tube([.010, .004, MR + .020], [.030, .006, MR + .028], .0042, [.10, .09, .03, .8])));
  /* the cracks: red wet lines over the side you see, one more each time it is dropped */
  const crackM = [0, 1, 2].map(n => { const L = [], at = (a, z) => { const b = Math.asin(clamp(z / MR, -1, 1)), r = Math.pow(Math.cos(b), .92) * MR * .93 + .0012; return [Math.cos(a) * r, Math.sin(a) * r, z]; }; let a = [-1.9, -1.1, -1.5][n], z = [.06, .03, -.02][n]; for (let i = 0; i < 9; i++) { const a2 = a + (i % 2 ? .20 : -.13) + (hash(i, n) - .5) * .12, z2 = z - .014 - .008 * hash(n, i); const p = at(a, z), q = at(a2, z2); L.push(tube(p, q, .0042 * (1 - i / 12), [FL[0] * .8, .02, .025, .15])); if (i === 3 || i === 5) L.push(tube(q, at(a2 + (i === 3 ? .22 : -.2), z2 + .012), .0028, [FL[0] * .8, .02, .025, .15])); a = a2; z = z2; } return G.mesh(join(...L)); });
  const chunk = s => G.mesh(join(skin(30, 12, (u, v) => { const a = u * 6.2832, b = v * 1.45, r = Math.sin(b) * .078 * (1 + .16 * Math.sin(a * 3 + s) + .08 * Math.sin(a * 7 + s * 2)); return [Math.cos(a) * r, Math.sin(a) * r * .62, -.052 * Math.cos(b)]; }, (u, v, p) => [...rind(p[0] * 9 + s, p[1]), .25]), skin(30, 12, (u, v) => { const a = u * 6.2832, r = v * .0775 * (1 + .16 * Math.sin(a * 3 + s) + .08 * Math.sin(a * 7 + s * 2)); return [Math.cos(a) * r, Math.sin(a) * r * .62, -.006 + .016 * (1 - v * v) + .003 * Math.sin(a * 5 + v * 9)]; }, (u, v) => [...mix3(mix3(FL, [.60, .10, .09], hash(Math.round(u * 30), Math.round(v * 12)) * .6), WH, soft(.80, .92, v)), .18]), ...[0, 1, 2, 3, 4].map(i => blob(1, [.015, .010, .008, .15], [.0042, .0028, .0022], [Math.cos(i * 1.3 + s) * (.018 + .022 * hash(i, s)), Math.sin(i * 1.3 + s) * (.012 + .012 * hash(s, i)), .010])))), CHUNK = [0, 2.1, 4.4].map(chunk);
  const spin = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i], y = m[k][i + 1]; m[k][i] = x * c - y * s; m[k][i + 1] = x * s + y * c; } return m; };
  const PR1 = [.42, .030, .028], PR2 = [.52, .47, .37], GLD = [.55, .34, .05, .18], NVY = [.03, .06, .20, .35];
  const rocketM = G.mesh(join(skin(72, 40, (u, v) => { const a = u * 6.2832; return [Math.cos(a) * .052, Math.sin(a) * .052, -.17 + .34 * v]; }, (u, v) => { const s = ((u * 3 + v * 2.6) % 1 + 1) % 1; return [...mix3(PR1, PR2, soft(.46, .50, s) * (1 - soft(.96, 1, s))), .38]; }), lathe([[0, -.176, GLD], [.045, -.176, GLD], [.056, -.166, GLD], [.056, -.146, GLD], [.052, -.144]], 40), lathe([[.052, .150, GLD], [.057, .152, GLD], [.057, .172, GLD], [.054, .174]], 40),
    lathe([[.070, .172, NVY], [.069, .178, NVY], [.050, .225, NVY], [.028, .278, NVY], [.006, .318, NVY], [0, .32]], 40), blob(2, GLD, [.011, .011, .011], [0, 0, .324]), ...[0, 1, 2].map(i => spin(skin(8, 8, (u, v) => [.05 + .058 * v * (1 - .1 * u), (u - .5) * .007 * (1 - v * .6), -.17 + .13 * (1 - v) * u * 2 * .6 - .035 * v + .02], () => NVY), i * 2.0944 - 1.5708 + 1.0472)), tube([.040, .050, .10], [.040, .050, -.35], .0075, [.36, .23, .10, .6]), tube([0, 0, -.17], [.018, -.012, -.205], .0035, [.30, .28, .22, .8]), tube([.018, -.012, -.205], [-.004, -.020, -.238], .0035, [.30, .28, .22, .8])));
  const flameM = G.mesh(skin(28, 22, (u, v) => { const a = u * 6.2832, r = .034 * Math.pow(Math.sin(Math.min(1, v * 1.02 + .12) * 3.1), .8) * (1 + .12 * Math.sin(a * 5)) + 1e-4; return [Math.cos(a) * r, Math.sin(a) * r, -.34 * v]; }, (u, v) => [.5, .20 * (1 - v), .02, .9]));
  const MBL = [.035, .10, .42, .3], mallet = C => G.mesh(join(turnY(lathe([[0, -.135, WD], [.07, -.135, WD], [.077, -.125, IRN], [.077, -.112, IRN], [.078, -.10, WD], [.08, -.045, WD], [.08, -.04, C], [.08, .04, C], [.08, .045, WD], [.078, .10, WD], [.077, .112, IRN], [.077, .125, IRN], [.07, .135, WD], [0, .135]], 36), Math.PI / 2), move(turnX(lathe([[.017, 0, WD2], [.015, .78, WD2], [.02, .79, RB], [.02, .92, RB], [0, .925]], 16), Math.PI / 2), [0, -.07, 0]))), malM = mallet([.44, .035, .025, .3]), malB = mallet(MBL);
  /* what the puck carries in the odd modes: an iron arm with a tin dish for the melon, or a ring clamp for the rocket */
  const TIN = [.17, .175, .19, .22], BRD = [.36, .23, .07, .3], armM = l => [crate(.012, l / 2, .010, IRN, [0, -l / 2 - .02, -.004]), crate(.020, .006, .020, IRN, [0, -.026, 0])], dishM = G.mesh(join(...armM(.12), move(lathe([[0, -.006, IRN], [.045, -.004, TIN], [.085, .010, TIN], [.108, .030, TIN], [.112, .034, BRD], [.108, .036, BRD], [.080, .016, TIN], [.045, .003, TIN], [0, .002]], 44), [0, -.18, .012])));
  const clampM = G.mesh(join(...armM(.10), skin(40, 10, (u, v) => { const a = u * 6.2832, b = v * 6.2832, r = .060 + .0075 * Math.cos(b); return [Math.cos(a) * r, -.14 + Math.sin(a) * r, .012 + .016 * Math.sin(b)]; }, () => IRN), blob(2, BRS, [.010, .010, .010], [.066, -.14, .012])));
  const arcM = {}, arc = (a, b) => { const k = Math.round(a * 200) * 1000 + Math.round(b * 200); return arcM[k] || (arcM[k] = G.mesh(skin(28, 2, (u, v) => { const t = mix(a, b, u), r = .150 + .052 * v; return [Math.cos(t) * r, -.0012 * Math.sin(v * 3.1416), Math.sin(t) * r]; }, (u, v) => [.62, .36, .02, .22]))); };
  const BLU = [.05, .13, .46, .3], tgtB = G.mesh(lathe([[0, .003, BLU], [.045, .003, CRM], [.078, .003, BLU], [.107, .003, BRS], [.11, .0015, BRS], [.11, 0]], 48));
  const needleM = G.mesh(join(crate(.0042, .0015, .118, [.04, .035, .03, .4], [0, 0, .088]), crate(.0048, .0017, .03, [.85, .08, .04, .35], [0, 0, .19]), crate(.007, .0016, .025, [.04, .035, .03, .4], [0, 0, -.045]))), capM = G.mesh(globe(2, BRS));
  const confM = G.mesh(crate(.024, .0008, .015, [1, 1, 1, .6])), CONF = [[.85, .12, .08], [.95, .72, .15], [.92, .88, .80], [.15, .55, .25], [.20, .40, .85], [.85, .35, .65]];
  const tgtC = {}, tgtM = r => tgtC[r] || (tgtC[r] = G.mesh(lathe([[0, .003, RED], [r * .4, .003, CRM], [r * .7, .003, RED], [r * .97, .003, BRS], [r, .0015, BRS], [r, 0]], 48)));
  let time = 0, flash = 0, shake = 0, drag = null, conf = [], T = .6, lastK = -9, kc = 0, cf = 0, bits = [], sparks = []; const held = new Set(), low = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const mal = { p: [0, PY - .62, ZP - .02], b: .25, from: null, to: null }, mal2 = { p: [.20, PY - .62, ZP - .02], b: .25, from: null };
  const md = () => on() ? U.run : 'striker', odd = () => md() !== 'striker', acts = () => odd() && md() !== 'number';
  const fresh = () => ({ num: 0, run: 0, long: 0, left: 45, mel: null, roc: null, tug: null, cool: [0, 0], busyM: 0, cp: null, cpT: 0, oh: 0, kz: 0, kv: 0, rec: false, pt: 0, turn: 0, score: [0, 0], sw: [0, 0], bells: [0, 0], phase: 'free', t: 0, ph: S ? S.ph : 0, mx: 0, tx: 0, tx0: 0, tx1: 0, tj: 1, hold: false, lit: 0, puck: { z: PZ0, v: 0, top: PZ0 }, res: null, cpu: null, auto: 1.5, best: best(on() ? U.challenge : 'normal'), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal' }), on = () => U && U.on();
  const bk = k => 'striker-best-' + (odd() ? md() + '-' : '') + k, best = k => +keep.get(bk(k)) || 0; S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), along = () => U.mode === 'cpu';
  /* the needle: one sweep every nb kicks, at the top of its swing on the kick */
  const cyc = () => { const n = md() === 'number', lo = n ? [3.3, 2.7, 2.2, 1.8][U.ch()] : .7; let c = T * S.cl.nb; while (c < lo) c *= 2; return c; }, wave = p => md() === 'number' ? p : (1 - Math.cos(p * Math.PI)) / 2, needle = () => S.lp != null ? wave(S.lp) : wave(Math.abs(1 - 2 * (S.ph % 1 + 1) % 2));
  /** how much of a blow is left this far off the middle of the target; and the part of the dial that does what you want of it, for a blow dead on: [from, to] of the needle */
  const accOf = dx => { const sp = S.cl.spot; return dx <= sp * .4 ? 1 : dx <= sp ? 1 - .45 * (dx - sp * .4) / (sp * .6) : Math.max(.3, .55 - (dx - sp) * 1.2); }, kAt = r => ((r * RH + .03) / (ZT - ZW0 + .03));
  const gold = (acc = 1) => { const L = S.cl; if (md() === 'number') { const a = kAt(S.num) / acc, b = (S.num >= 9 ? 1 : kAt(S.num + 1)) / acc; return a > .98 ? null : [a, Math.min(1, b)]; } const a = 1 / acc / L.gain - L.slack; return a > .999 ? null : [a, 1]; }, unwave = v => md() === 'number' ? v : Math.acos(clamp(1 - 2 * v, -1, 1)) / Math.PI;
  const kickNear = () => Math.min(time - lastK, Math.abs(lastK + T - time));
  function bar() {
    if (!U.on()) return; if (acts()) return oddBar(); if (U.free) { const n = md() === 'number'; U.bar([{ name: U.who[0].name, big: S.score[0], small: `${n ? `Window ${S.num + 1}0 · ` : ''}${S.bells[0]} ${n ? 'on the number' : S.bells[0] === 1 ? 'bell' : 'bells'} in ${S.sw[0]} ${S.sw[0] === 1 ? 'swing' : 'swings'}${S.long > 1 ? ` · longest run ${S.long}` : ''}` }]); return hint(); }
    const num = md() === 'number'; U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: num && S.phase === 'over' ? `${S.bells[i]} on the number` : S.phase === 'over' ? (S.bells[i] ? `${S.bells[i]} ${S.bells[i] > 1 ? 'bells' : 'bell'}` : 'No bell') : U.who.length < 2 || i === S.turn ? (num ? `Window ${S.num + 1}0 · ` : 'Swing ') + `${Math.min(SW, S.sw[i] + (S.phase === 'ready' || S.phase === 'aim' ? 1 : 0))} of ${SW}` + (U.who.length < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '') : S.sw[i] >= SW ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' })));
    hint();
  }
  function hint() {
    const g = md() === 'number' ? `gold, for the window marked ${S.num + 1}0` : 'gold'; U.hint(S.phase !== 'aim' || S.sw[S.turn] > 1 ? '' : me().far ? `${me().name} is swinging.` : me().cpu ? '' : U.touch ? `Hold to lift the mallet, slide to put it over the target, and let go when the needle is in the ${g}.` : U.hm ? `Put the mallet over the target, hold the button or Space, and let go in the ${g}.` : `Hold the button, slide the mallet over the target, and let go when the needle is in the ${g}.`);
  }
  const state = () => ({ num: S.num, who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), sw: S.sw.slice(), bells: S.bells.slice(), phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) { S.num = clamp(m.num | 0, 0, 9); S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 9999)); S.sw = (m.sw || [0, 0]).map(v => clamp(v | 0, 0, SW)); S.bells = (m.bells || [0, 0]).map(v => clamp(v | 0, 0, SW)); S.phase = m.phase === 'over' ? 'over' : 'ready'; S.cl = CHL[U.ch()]; S.ck = U.challenge; S.t = 0; bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your swing' : me().name, 1000); }
  function start() { S = fresh(); S.phase = 'ready'; conf = []; bits = []; sparks = []; drag = null; held.clear(); mal.sw = mal2.sw = null; if (md() === 'number') pickNum(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(odd() ? U.modeName() : U.who.length > 1 && !U.net ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); drag = null; bits = []; sparks = []; held.clear(); }
  // ---- a swing: the player lets go (hit), everyone sees the same blow (strike)
  function hit(power) {
    if (S.phase !== 'aim') return; const L = S.cl, v = power == null ? needle() : power, acc = accOf(Math.abs(S.mx - S.tx)); S.lp = null; if (md() === 'number') return land(v * acc);
    const k = clamp(v + L.slack, 0, 1) * acc * L.gain;
    const bell = k >= 1, beat = kickNear() < .07 && k > .3, pts = (bell ? 125 : score(k)) + (beat ? 10 : 0), r = { x: S.mx, tx: S.tx, k: Math.min(k, 1.12), pts, bell, beat };
    if (U.net && o.send) o.send({ k: 'hit', r }); strike(r);
  }
  /** Stop at the number: the window the puck gets to against the one that is lit */
  function land(k) { const w = rowOf(k), off = Math.abs(w - S.num), r = { x: S.mx, tx: S.tx, k: Math.min(k, .985), pts: [100, 40, 15][off] || 0, bell: false, beat: false }; if (U.net && o.send) o.send({ k: 'hit', r }); strike(r); }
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
    const r = S.res, num = md() === 'number', w = num ? rowOf(r.k) : 0, good = num ? w === S.num : r.bell; S.phase = 'show'; S.t = 0; if (!U.on()) return; S.score[S.turn] += r.pts; if (good) S.bells[S.turn]++; S.run = good ? S.run + 1 : 0; S.long = Math.max(S.long, S.run); bar();
    if (num) { const d = w - S.num; if (good) { flash = Math.max(flash, .45); [784, 1047, 1319].forEach((f, i) => snd.tone(.10, f, .5, { type: 'triangle', at: i * .07 })); } return U.say(good ? `Right on ${S.num + 1}0. +100` : `${Math.abs(d) === 1 ? 'One window' : Math.abs(d) + ' windows'} ${d > 0 ? 'too high' : 'short'}${r.pts ? ` · ${r.pts}` : ''}`, 1500, true); }
    U.say(r.bell ? `Ding! +${r.pts}` : `${WORD(r.k)} · ${r.pts}`, 1500, true); if (r.beat) setTimeout(() => { if (U.on()) U.say('On the beat +10', 900); }, 1000);
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length; if (!U.free && S.sw.slice(0, n).every(v => v >= SW)) return over();
    let t = S.turn; do t = (t + 1) % n; while (!U.free && S.sw[t] >= SW); S.turn = t; if (md() === 'number' && t === 0) pickNum();   /* both go at the same window */ S.phase = 'ready'; S.t = 0; bar(); if (n > 1) U.say(me().you && U.net ? 'Your swing' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; S.rec = true; keep.set(bk(S.ck), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1600 : 500);
  }
  function aimStart() {   // a new swing: where the target sits
    if (acts()) return oddBegin(); const L = S.cl, span = PX - L.spot - .02; S.tx0 = S.tx = (R() * 2 - 1) * span * L.aim; S.tx1 = S.tx; S.tj = 1; S.phase = 'aim'; S.t = 0; S.cpu = null; bar();
  }
  function onKick() {
    const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; kc++; const nb = cyc() / T, q = Math.round(S.ph * nb) / nb; S.ph += (q - S.ph) * .5;
    if (S.cl.jump && S.phase === 'aim' && Math.round(S.ph * nb) % Math.round(nb) !== 0) { const span = PX - S.cl.spot - .02; S.tx0 = S.tx; let n; do n = (R() * 2 - 1) * span; while (Math.abs(n - S.tx) < S.cl.spot * 1.5); S.tx1 = n; S.tj = 0; }
  }
  // ---- the odd modes. number: land the puck in the lit window (played with the ordinary swings). melon: strike again just as it lands. rocket: left, right, left, right, then up it goes. tug: both mallets at once, one lifting the puck, one pulling it down
  const lvl = () => Math.max(0, ['easy', 'normal', 'hard'].indexOf(U.level)), solo = () => U.who.length < 2, clockS = v => `${Math.floor(v / 60)}:${String(Math.ceil(v) % 60).padStart(2, '0')}`, tagS = i => i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '', SX = .20;
  const rowOf = k => k >= 1 ? 9 : clamp(Math.floor((ztop(k) - ZW0) / RH), -1, 9), pickNum = () => { let n; do n = 1 + (R() * 9 | 0); while (n === S.num); S.num = n; };
  function oddBar() {
    const m = md(), end = S.phase === 'over', n = U.who.length; U.bar(U.who.map((w, i) => { const now = i === S.turn; let small = end ? { melon: 'Melon bounce', rocket: 'Meters, two rockets', tug: n > 1 ? 'Rounds won' : 'Seconds' }[m] : m === 'melon' ? (n > 1 ? `First to 5${now ? ' · next to strike' : ''}${tagS(i)}` : `${U.free ? `${S.run} in a row · longest ${S.long}` : clockS(S.left)}${tagS(i)}`) : m === 'rocket' ? (now ? `${U.free ? `Rocket ${S.sw[0] + 1}${S.long ? ` · highest ${S.long} m` : ''}` : `Rocket ${Math.min(2, S.sw[i] + 1)} of 2`}${S.best && n < 2 && !U.free ? ` · best ${S.best}` : ''}${tagS(i)}` : S.sw[i] >= 2 ? 'Done' : 'Next') : (n > 1 ? `${i ? 'Pulls it down' : 'Lifts it up'} · best of 3${tagS(i)}` : `Don’t let it sink${U.free ? S.long ? ` · longest ${S.long} s` : '' : S.best ? ` · best ${S.best}` : ''}${tagS(i)}`);
      return { name: w.name, big: S.score[i], small, on: n > 1 && m !== 'tug' && now && !end }; }));
    U.hint(S.phase !== 'odd' || S.oh > 5 || me().cpu && m !== 'tug' ? '' : { melon: `${U.touch ? 'Tap' : 'Click, or press Space,'} just as the melon lands. The better the timing, the higher it flies.`, rocket: U.touch ? 'Tap left, right, left, right. On the beat pumps harder.' : 'A, D, A, D, or the two mouse buttons in turn. On the beat pumps harder.', tug: n > 1 && U.mode === 'two' ? (U.touch ? 'Left half and right half, one each. Strike when the needle is in the red.' : 'Left: A, S, D or Space. Right: the arrows or Enter. Strike when the needle is in the red.') : `${U.touch ? 'Tap' : 'Click or press Space'} when the needle is in the red. A weak blow slips and loses ground.` }[m]);
  }
  function oddBegin() {   // the turn is ready: go
    const m = md(), c = U.ch(); S.phase = 'odd'; S.t = 0; if (m === 'melon') { if (!S.mel) S.left = 45; serve(); } if (m === 'rocket') { S.roc = { p: 0, side: 0, st: 'pump', t: 0, z: 0, v: 0, n: 0, len: [12, 10, 9, 8][c] }; U.say('Pump!', 700, true); } if (m === 'tug') { S.tug = { u: .5, v: 0, t: 0 }; S.cool = [0, 0]; U.say('Go!', 700, true); } bar();
  }
  // a mallet comes down at x, and `then` runs as it meets the pad
  function blow(i, x, then, quick) { const M = i ? mal2 : mal; M.x = x; M.sw = 0; M.len = quick ? .05 : .085; M.from = { p: M.p.slice(), b: M.b }; M.then = then; snd.wake(); snd.noise(.07, 500, .10, { to: 1400, q: .8, atk: .03 }); }
  const thump = (v = 1) => { snd.noise(.34 * v, 260, .16, { type: 'lowpass', to: 90 }); snd.tone(.22 * v, 120, .16, { to: 60 }); shake = Math.max(shake, .22 * v); }, buzz = v => { if (U.touch && navigator.vibrate) navigator.vibrate(v); };
  function act(side, p) {   // a press: which half of the pad, whose mallet
    const m = md(); if (S.phase !== 'odd' || U.open()) return; if (m === 'melon') { if (!me().cpu) hitMelon(); } else if (m === 'rocket') { if (!me().cpu) pump(side); } else tugHit(p);
  }
  // ---- melon
  const MZ = ZW0 + MR + .01, MG = 5.6, winOf = c => { const k = Math.max(.6, 1 - .035 * S.run); return [[.085, .18, .28], [.065, .14, .25], [.05, .11, .21], [.04, .09, .18]][c].map(v => v * k); }, topOf = n => ZW0 + (n + .5) * RH;
  function serve() { S.mel = { z: MZ, v: 0, n: 1, st: 'rest', t: 0, q: 0, w: 0, crk: S.mel && S.mel.crk < 3 && !S.mel.fresh ? S.mel.crk : 0, sq: 0, late: 0 }; S.busyM = 0; S.cp = null; }
  const landIn = M => { const g = MG, d = M.z - MZ; return (M.v + Math.sqrt(Math.max(0, M.v * M.v + 2 * g * d))) / g; };
  function hitMelon() { if (S.busyM > 0) return; S.busyM = .24; S.oh++; blow(0, 0, () => { const M = S.mel, w = winOf(U.ch()); thump(.8); if (!M || M.st === 'gone') return; if (M.st === 'rest') return fly(2, 0); const e = M.st === 'land' ? M.late : landIn(M) * (M.v > 0 ? 9 : 1); if (e > w[2]) { U.say('Too early', 600); S.busyM = .34; return; } fly(M.n + (e <= w[0] ? 2 : e <= w[1] ? 1 : -1), e <= w[0] ? 2 : e <= w[1] ? 1 : 0); }); }
  function fly(n, good) {
    const M = S.mel, was = S.turn; n = Math.max(1, n); S.kv = 1.7; M.st = 'fly'; M.n = n; M.late = 0; M.sq = .9; M.w = (R() < .5 ? -1 : 1) * (1.2 + R() * 2.4); const top = n >= 10 ? ZT - MR + .30 : topOf(n); M.v = Math.sqrt(2 * MG * Math.max(.12, top - M.z)); snd.tone(.07, 220, .5, { to: 260 + 70 * n, type: 'triangle', atk: .02 }); buzz(16); S.run++; S.long = Math.max(S.long, S.run);
    if (solo()) { S.score[0] += Math.min(10, n); } if (n >= 10) U.say('Going all the way', 800); else if (M.go) U.say(good > 1 ? 'Perfect' : good ? 'Good' : 'Weak', 500); M.go = true; if (!solo()) S.turn = 1 - was; S.cp = null; bar();
  }
  function splat(z, big) {   // it bursts: rind, flesh, juice
    snd.noise(.45, 700, .28, { type: 'lowpass', to: 160 }); snd.noise(.22, 2600, .12, { type: 'bandpass', to: 900 }); shake = Math.max(shake, .7); const N = big ? 17 : 11; for (let i = 0; i < N; i++) { const a = R() * 6.2832, u = .5 + R() * (big ? 2.2 : 1.3); bits.push({ m: i % 3, p: [(R() - .5) * .14, FY - .2, z + (R() - .5) * .12], v: [Math.cos(a) * u, -.4 - R() * 1.3, Math.abs(Math.sin(a)) * u * .9 + .3], q: R() * 6, w: (R() - .5) * 16, ax: V.norm([R() - .5, R() - .5, R() - .5]), s: .6 + R() * .7, t: 0 }); }
    for (let i = 0; i < 46; i++) { const a = R() * 6.2832, u = .4 + R() * 2.4; bits.push({ juice: true, p: [(R() - .5) * .1, FY - .2, z], v: [Math.cos(a) * u, -.3 - R() * 1.4, Math.sin(a) * u + .5], t: 0, s: .5 + R() }); }
  }
  function melonTick(dt) {
    const M = S.mel; S.busyM -= dt; M.t += dt; M.sq *= Math.exp(-dt * 9); if (solo() && !U.free && M.go !== undefined) { const w0 = Math.ceil(S.left); S.left = Math.max(0, S.left - dt); if (w0 !== Math.ceil(S.left)) bar(); if (S.left <= 0) { U.say('Time!', 1000, true); S.phase = 'odone'; S.t = 0; return; } }
    if (M.st === 'fly') { M.v -= MG * dt; M.z += M.v * dt; M.q += M.w * dt; S.lit = clamp((M.z - MR - ZW0) / RH + 1, S.lit - dt * 6, 10); if (M.z > ZT - MR && M.n >= 10) { M.st = 'gone'; M.t = 0; ring(); splat(ZT - .1, true); const p = solo() ? 0 : 1 - S.turn; S.score[p] += solo() ? 20 : 2; if (S.score[p] >= 5 && !solo()) return finish(); U.say(solo() ? 'On the bell. 20 more' : `${U.who[p].you ? 'You' : U.who[p].name} rang it. 2 points`, 1400); bar(); } else if (M.z <= MZ && M.v < 0) { M.z = MZ; S.kv = -1.1; M.st = 'land'; M.late = 0; M.sq = Math.min(1, -M.v * .16); snd.noise(.16, 200, .10, { type: 'lowpass', to: 80 }); } }
    else if (M.st === 'land') { M.late += dt; if (M.late > winOf(U.ch())[1] + .05 && mal.sw == null) dropped(); }
    else if (M.st === 'gone') { S.lit = Math.max(0, S.lit - dt * 8); if (M.t > 1.5) serve(); }
    if (S.phase === 'odd' && me().cpu && S.mel.st !== 'gone') { if (!S.cp) S.cp = { e: gauss() * [.26, .19, .13][lvl()] * (1 + .10 * Math.min(8, S.run)), w: .7 + R() * .5 }; const N = S.mel; if (N.st === 'rest' ? N.t > S.cp.w : N.st === 'fly' && N.v < 0 && landIn(N) <= .085 + S.cp.e || N.st === 'land' && N.late >= -.085 - S.cp.e) { if (mal.sw == null && S.busyM <= 0) hitMelon(); } }
  }
  function dropped() {
    const M = S.mel; M.crk++; M.st = 'gone'; M.t = .5; S.run = 0; snd.noise(.24, 420, .16, { type: 'lowpass', to: 150 }); snd.tone(.10, 240, .12, { to: 120 }); if (!solo()) { const w = 1 - S.turn; S.score[w]++; if (S.score[w] >= 5) return finish(); U.say(`${me().you ? 'You' : me().name} missed`, 1100); } else U.say(M.crk > 2 ? 'It broke' : 'Dropped', 900);
    if (M.crk > 2) { splat(MZ, false); M.fresh = true; M.t = 0; } else M.hold = true; bar();
  }
  // ---- rocket
  function pump(side, late) {
    const r = S.roc; if (!r || r.st !== 'pump' || S.busyM > 0) return; S.busyM = .045; S.oh++; const ok = side === r.side, beat = kickNear() < .075; blow(0, side ? SX : -SX, () => { thump(.45); if (r.st !== 'pump') return; if (!ok) { r.p = Math.max(0, r.p - .05); snd.noise(.16, 3000, .25, { type: 'highpass' }); if (!me().cpu) U.say('Wrong side', 450); return; } r.p += .036 * (beat ? 1.6 : 1); r.n++; r.wob = 1; S.kv = .55; if (beat && !me().cpu && r.n % 3 === 0) U.say('On the beat', 400); snd.tone(.06, 180 + 420 * Math.min(1.6, r.p), .07, { type: 'square', to: 220 + 440 * Math.min(1.6, r.p) }); buzz(8); }, true); if (ok) r.side = 1 - side;
  }
  /* where a rocket is on its way: up off the tower, then over into the open sky beside it, as far as the picture is wide */
  const wayR = (r, u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u, y = FY - .16, x = b * 0 + c * r.x1, z = a * RZ + b * (r.z1 + .15) + c * r.z1, dx = 2 * u * r.x1, dz = 2 * (1 - u) * (r.z1 + .15 - RZ) + 2 * u * -.15; return { p: [x, y - .35 * c, z], a: Math.atan2(dx, Math.max(.05, dz)) }; };
  const RZ = ZW0 + .11, metres = p => Math.round(82 * Math.pow(p, .82));
  function rocketTick(dt) {
    const r = S.roc; S.busyM -= dt; r.t += dt; r.wob = (r.wob || 0) * Math.exp(-dt * 14);
    if (r.st === 'pump') { r.p = Math.max(0, r.p - dt * .035); S.lit = mix(S.lit, Math.min(10, r.p / 1.5 * 10), 1 - Math.exp(-dt * 12)); if (me().cpu) { S.cpT = (S.cpT || .5) - dt; if (S.cpT <= 0) { S.cpT = 1 / [3.3, 4.5, 5.8][lvl()] * (.75 + .5 * R()); pump(R() < .05 ? 1 - r.side : r.side); } } if (r.t >= r.len) { r.st = 'fuse'; r.t = 0; snd.noise(.16, 3600, .55, { type: 'highpass' }); U.say('Stand back', 700); } }
    else if (r.st === 'fuse') { if (r.t > .6) { r.st = 'go'; r.t = 0; r.v = .3; S.kv = -1.6; const half = (G.W / 2 - 20) / Math.max(1, (G.at(1, FY, 3.4)[0] - G.at(0, FY, 3.4)[0])); r.u = 0; r.x1 = (R() < .5 ? -1 : 1) * Math.min(1.75, half * .52); r.z1 = 2.75 + .85 * Math.min(1, r.p / 1.2); snd.noise(.40, 900, 1.1, { type: 'bandpass', to: 2600 }); snd.tone(.07, 300, 1.0, { type: 'sawtooth', to: 1300 }); shake = .5; } }
    else if (r.st === 'go') { r.v += dt * (1.0 + 1.6 * r.p); r.u = Math.min(1, r.u + r.v * dt); const w = wayR(r, r.u), s = Math.sin(w.a), c2 = Math.cos(w.a); for (let i = 0; i < 3; i++) sparks.push({ p: [w.p[0] - s * .2 + (R() - .5) * .04, w.p[1] + (R() - .5) * .04, w.p[2] - c2 * .2], v: [(R() - .5) * .5 - s * 1.6, (R() - .5) * .5, (-1.2 - R() * 1.4) * c2], c: [1, .55 + R() * .3, .15], t: 0, life: .35 + R() * .4, g: 2 }); if (r.u >= 1) burst(r); }
    else if (r.t > 2.1) { S.sw[S.turn]++; S.roc = null; S.lit = 0; if (!U.free && S.sw.slice(0, U.who.length).every(v => v >= 2)) return finish(); if (!U.free) { S.turn = (S.turn + 1) % U.who.length; if (S.sw[S.turn] >= 2) S.turn = 1 - S.turn; } S.phase = 'ready'; S.t = .2; if (!solo()) U.say(me().you ? 'Your rocket' : me().name, 800); bar(); }
  }
  const FIRE = [[[1, .30, .18], [1, .80, .35]], [[.35, .60, 1], [.85, .92, 1]], [[1, .75, .25], [1, .95, .7]], [[.40, 1, .50], [.9, 1, .6]], [[1, .40, .80], [1, .8, .95]]];
  function burst(r) {
    const h = metres(r.p), big = clamp(r.p / 1.5, .25, 1.25), C = FIRE[R() * FIRE.length | 0], n = Math.round(60 + 130 * big), W = wayR(r, 1).p; r.st = 'burst'; r.t = 0; S.score[S.turn] += h; S.long = Math.max(S.long, h); flash = Math.min(1, .5 + big * .5); r.at = W; shake = .8; snd.noise(.5, 180, .5, { type: 'lowpass', to: 60 }); snd.noise(.16, 5200, .9, { type: 'highpass', atk: .15 });
    const ringy = R() < .4; for (let i = 0; i < n; i++) { const a = R() * 6.2832, c = R() * 2 - 1, s = Math.sqrt(1 - c * c), k = (ringy && i % 3 === 0 ? 1.15 : .55 + .45 * Math.pow(R(), .4)) * (1.0 + 1.25 * big); sparks.push({ p: W.slice(), v: [Math.cos(a) * s * k, -.3 + Math.sin(a) * s * k * .5, c * k], c: C[i % 4 ? 0 : 1], t: 0, life: 1.1 + R() * 1.2, g: .8, dr: 1.5, tw: R() < .3, w: 1.5 }); }
    if (S.lit > 9.5) ring(); U.say(`${h} meters`, 1500, true); buzz([20, 30, 50]); bar();
  }
  // ---- tug
  function tugHit(p) {
    if (S.cool[p] > 0) return; S.cool[p] = .42; S.oh++; const v = Math.abs(1 - 2 * (S.ph % 1 + 1) % 2), g = S.tug; blow(p, p ? SX : -SX, () => { const f = (v - .62) * 2.1 * (solo() ? 1 : 1 + Math.max(0, g.t - 10) * .08); thump(.4 + .5 * v); g.v += (p ? -1 : 1) * f * (solo() ? .62 : 1); if (v > .88) { snd.tone(.10, p ? 330 : 520, .16, { type: 'triangle', to: p ? 200 : 780 }); if (!U.who[p].cpu) U.say('Full strength', 420); } else if (v < .62 && !U.who[p].cpu) U.say('It slipped', 500); buzz(v > .8 ? 20 : 10); });
  }
  function tugTick(dt) {
    const g = S.tug; g.t += dt; for (let i = 0; i < 2; i++) S.cool[i] -= dt; if (g.end) { g.end -= dt; if (g.end <= 0) { if (solo()) { if (!U.free) return finish(); } else if (Math.max(...S.score) >= 2) return finish(); S.phase = 'ready'; S.t = .3; S.tug = null; } return; }
    if (solo()) { g.v -= dt * (U.free ? .30 : .17 + .009 * g.t) * [.8, 1, 1.15, 1.3][U.ch()]; const s = Math.floor(g.t) + (g.b || 0); if (s !== S.score[0]) { S.score[0] = s; if (g.u > 0) S.long = Math.max(S.long, s); bar(); } } g.v *= Math.exp(-dt * 3.4); g.u += g.v * dt * 1.15; S.lit = clamp(g.u * 10, 0, 10); S.puck.z = mix(PZ0, PZT, clamp(g.u, 0, 1)); S.puck.v = 0;
    if (U.who[1] && U.who[1].cpu) { const L = LV[U.level] || LV.normal; if (S.cp == null) { let tn = (1 - (S.ph % 1)) * cyc() + gauss() * L.t * 1.15; if (tn < .1) tn += cyc(); S.cp = tn; } S.cp -= dt; if (S.cp <= 0) { tugHit(1); S.cp = null; S.cp = (1 - ((S.ph + .3) % 1) + .3) * cyc() + gauss() * L.t * 1.15; } }
    if (g.u >= 1) { ring(); if (solo()) { g.b = (g.b || 0) + 5; g.u = .5; g.v = 0; U.say('The bell. 5 more', 900); } else won1(0); } else if (g.u <= 0) { snd.tone(.25, 110, .7, { to: 55 }); snd.noise(.4, 200, .3, { type: 'lowpass', to: 70 }); shake = 1; if (solo()) { g.end = .9; U.say(U.free ? 'It sank. Again' : `${S.score[0]} seconds`, 1200, true); } else won1(1); }
  }
  function won1(p) { S.score[p]++; S.tug.end = 1.6; U.say(`${U.who[p].you ? 'You take' : U.who[p].name + ' takes'} that one`, 1300); bar(); }
  function finish() { S.phase = 'odone'; S.t = .4; bar(); }
  function oddTick(dt) { const m = md(); if (m === 'melon') melonTick(dt); else if (m === 'rocket') { if (S.roc) rocketTick(dt); } else tugTick(dt); }
  /** the two mallets while an odd mode runs */
  function malTick(dt) {
    const two = md() === 'tug', side = md() === 'rocket' && S.roc ? (S.roc.side ? SX : -SX) : 0; [mal, mal2].forEach((M, i) => { if (i && !two) return; const hx = two ? (i ? SX : -SX) : side, v = two ? needle() : .6; if (M.sw != null) { M.sw += dt; const u = clamp(M.sw / M.len, 0, 1) ** 2; for (let k = 0; k < 3; k++) M.p[k] = mix(M.from.p[k], [M.x, PY + .01, ZP + .082][k], u); M.b = mix(M.from.b, -.12, u); if (u >= 1 && M.then) { const f = M.then; M.then = null; f(); } if (M.sw > M.len + (md() === 'rocket' ? .02 : .10)) M.sw = null; } else { const w = [hx, PY - .60 - .05 * v, ZP + .05 + .08 * v], f = 1 - Math.exp(-dt * (md() === 'rocket' ? 30 : 14)); for (let k = 0; k < 3; k++) M.p[k] = mix(M.p[k], w[k], f); M.b = mix(M.b, .35 + .3 * v, f); } });
  }
  function bitsTick(dt) {
    for (const b of bits) { b.t += dt; b.v[2] -= 7.5 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; if (b.juice) continue; b.q += b.w * dt; const on = Math.abs(b.p[0]) < .62 && b.p[1] > -.62, fl = on ? ZP + .03 : .04; if (b.p[2] < fl && b.v[2] < 0) { b.p[2] = fl; if (b.v[2] < -.8) snd.noise(.05, 500, .05, { type: 'lowpass', to: 200 }); b.v[2] *= -.24; b.v[0] *= .6; b.v[1] *= .6; b.w *= .4; } } bits = bits.filter(b => b.juice ? b.t < .7 && b.p[2] > .05 : b.t < 4.2);
    for (const s of sparks) { s.t += dt; s.v[2] -= s.g * dt; const d = Math.exp(-dt * (s.dr || .6)); for (let k = 0; k < 3; k++) { s.v[k] *= d; s.p[k] += s.v[k] * dt; } } sparks = sparks.filter(s => s.t < s.life);
  }
  const oddNote = () => `<p>${{ number: `${S.score[0]} points, ${S.bells[0]} on the number`, melon: `${S.score[0]} points`, rocket: `${S.score[0]} meters with two rockets`, tug: `${S.score[0]} seconds` }[md()]}${S.rec ? '. Your best yet' : `. Your best is ${S.best}`}.</p>`;
  // ---- the odd things drawn
  function oddUnder() {
    const m = md(); for (const b of bits) if (!b.juice && b.t < 4) { const on = Math.abs(b.p[0]) < .62 && b.p[1] > -.62, fl = on ? ZP + .002 : .004; G.flat(b.p[0], b.p[1], fl, .07 * b.s, .05 * b.s, [0, 0, 0], clamp(.5 - (b.p[2] - fl) * .5, 0, .5)); }
    if (m === 'tug') { const h = mal2.p[2] - ZP; G.flat(mal2.p[0], PY + .01, ZP + .001, .085 + h * .12, .05 + h * .06, [0, 0, 0], clamp(.5 - h * .7, 0, .5)); }
  }
  function oddDraw() {
    const m = md(), M = S.mel; if (m === 'melon' && M && (M.st !== 'gone' || M.hold)) { const s = 1 - .28 * clamp(M.sq, 0, 1) * (M.st === 'fly' ? -.55 : 1), Q = qMul(qAxis(0, 1, 0, Math.sin(M.q) * .5), qAxis(0, 0, 1, M.q * .7)), A = pose([0, FY - .20, M.z - (M.st === 'land' ? MR * (1 - s) : 0) + (M.st === 'fly' ? 0 : S.kz)], Q), k = 1 / Math.sqrt(s); for (let c = 0; c < 3; c++) { A[c * 4] *= k; A[c * 4 + 1] *= k; A[c * 4 + 2] *= s; } G.draw(melonM, A, { shine: .9 }); for (let i = 0; i < Math.min(3, M.crk); i++) G.draw(crackM[i], A, { shine: 1 }); }
    const r = S.roc; if (m === 'rocket' && r && r.st !== 'burst') { const j = r.st === 'pump' ? (r.wob * .012 + Math.max(0, r.p - .5) * .004) : r.st === 'fuse' ? .008 : 0, g = r.st === 'go' ? wayR(r, r.u) : null, P = g ? g.p : [Math.sin(time * 83) * j, FY - .16, RZ + Math.cos(time * 71) * j * .5 + S.kz], q = qAxis(0, 1, 0, g ? g.a : Math.sin(time * 61) * j * 2); const A = pose(P, q); const s = 1 + .06 * (r.wob || 0); A[8] *= s; A[9] *= s; A[10] *= s; G.draw(rocketM, A, { shine: .8, tint: r.p > 1.2 ? [1 + .25 * Math.sin(time * 20), 1, 1] : [1, 1, 1] }); if (r.st === 'go') { for (const [k, e] of [[1, [.9, .32, .04]], [.6, [1.2, .85, .40]]]) { const F = pose([P[0] - Math.sin(g.a) * .17, P[1], P[2] - Math.cos(g.a) * .17], qMul(q, qAxis(0, 0, 1, time * 9)), k * (.9 + .25 * Math.sin(time * 47))); G.draw(flameM, F, { emis: e, shine: 0 }); } } else if (r.st === 'fuse') sparks.push({ p: [P[0] - .004, P[1] - .02, P[2] - .238], v: [(R() - .5) * .9, -.3 - R() * .4, (R() - .3) * .9], c: [1, .8, .4], t: 0, life: .12 + R() * .16, g: 2 }); }
    for (const b of bits) if (!b.juice) G.draw(CHUNK[b.m], pose(b.p, qAxis(...b.ax, b.q), b.s * (b.t > 3.8 ? 1 - (b.t - 3.8) / .4 : 1)), { shine: .8 });
  }
  function oddOver() {
    for (const b of bits) if (b.juice) { const a = G.at(...b.p), l = G.at(b.p[0] - b.v[0] * .03, b.p[1] - b.v[1] * .03, b.p[2] - b.v[2] * .03), w = Math.max(1, RM.s * .010 * b.s / a[3]); G.line(l[0], l[1], a[0], a[1], w * .4, w, [.46, .03, .035], .85 * (1 - b.t / .7), 'line', 0); G.spot(a[0] - w * .2, a[1] - w * .2, w * .35, w * .35, [1, .6, .55], .6 * (1 - b.t / .7), 'disc', 0); }
    for (const s of sparks) { const u = s.t / s.life, a = G.at(...s.p), l = G.at(s.p[0] - s.v[0] * .07, s.p[1] - s.v[1] * .07, s.p[2] - s.v[2] * .07), al = (1 - u * u) * (s.tw && u > .45 ? .4 + .6 * Math.abs(Math.sin(s.t * 38)) : 1), w = Math.max(.9, RM.s * .0055 / a[3]) * (1 - u * .5) * (s.w || 1); G.line(l[0], l[1], a[0], a[1], w * .2, w, s.c, al * .8); G.spot(a[0], a[1], w * 1.1, w * 1.1, [1, .97, .9], al * .9, 'disc'); }
  }
  function cpuTick(dt) {
    if (!S.cpu) { const L = LV[U.level] || LV.normal; S.cpu = { t: 0, ax: gauss() * L.ax, e: gauss() * L.t, think: .8 + R() * .6, when: null }; if (md() === 'number') { const g = gold() || [.5, .5]; S.cpu.ph = (g[0] + g[1]) / 4; } }
    const c = S.cpu; c.t += dt; S.hold = c.t > .25; S.mx = mix(S.mx, clamp(S.tx + c.ax, -PX + .03, PX - .03), 1 - Math.exp(-dt * 5));
    if (c.t > c.think && c.when == null) { let tn = (md() === 'number' ? (c.ph + .5 - S.ph % 1 + 2) % 1 : 1 - (S.ph % 1)) * cyc(); if (tn + c.e < .25) tn += cyc(); c.when = time + tn + c.e; }
    if (c.when != null && time >= c.when) hit();
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.4); shake = Math.max(0, shake - dt * 2.6);
    for (const f of conf) { f.t += dt; f.v[2] -= 3.2 * dt; const dr = Math.exp(-dt * 2.2); for (let k = 0; k < 3; k++) { f.v[k] *= dr; f.p[k] += f.v[k] * dt; } f.p[0] += Math.sin(f.t * 6 + f.f) * .12 * dt; const a = Math.hypot(...f.w) * dt; if (a > 0) f.q = qMul(qAxis(f.w[0] / Math.hypot(...f.w), f.w[1] / Math.hypot(...f.w), f.w[2] / Math.hypot(...f.w), a), f.q); }
    conf = conf.filter(f => f.t < 5 && f.p[2] > .01);
    if (m.onKick) onKick(); S.ph += dt / cyc(); if (time - lastK > 2.5) { T = mix(T, .6, dt); }
    if (U.open() && U.on()) return; S.t += dt; S.jo = (S.jo || 0) * Math.exp(-dt * 14); bitsTick(dt); if (mine() && held.size) { S.keyT = (S.keyT || 0) + dt; const d = (held.has('d') ? 1 : 0) - (held.has('a') ? 1 : 0); S.mx = clamp(S.mx + d * dt * Math.min(.55, .16 + S.keyT * .8), -PX + .03, PX - .03); } else S.keyT = 0;
    S.kv -= (S.kz * 420 + S.kv * 16) * Math.min(dt, .02); S.kz = Math.max(-.02, S.kz + S.kv * Math.min(dt, .02));
    if (S.cl.drift && S.phase === 'aim') S.tx = Math.sin(time * 1.25) * (PX - S.cl.spot - .03) * .95; else if (S.tj < 1) { S.tj = Math.min(1, S.tj + dt / .16); S.tx = mix(S.tx0, S.tx1, ease(S.tj)); }
    if (U.motion && U.motion.on && mine()) S.mx = clamp(mix(S.mx, U.motion.tilt[0] / 20 * PX, 1 - Math.exp(-dt * 8)), -PX + .03, PX - .03);
    if (S.phase === 'ready' && S.t > 1) aimStart();
    else if (S.phase === 'odd') oddTick(dt);
    else if (S.phase === 'odone' && S.t > 1.3) over();
    else if (S.phase === 'aim' && me().cpu) cpuTick(dt);
    else if (S.phase === 'swing' && S.t > .085) launch();
    else if (S.phase === 'show' && S.t > 1.7) { if (U.on()) next(); else { S.phase = 'free'; S.auto = 1.5 + R() * 2; } }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto < 1.2) { S.hold = true; S.mx = mix(S.mx, S.tx, 1 - Math.exp(-dt * 4)); } if (S.auto <= 0) { S.phase = 'aim'; const k = .3 + R() * .62 + (R() < .12 ? .2 : 0); strike({ x: S.mx, tx: S.tx, k, pts: 0, bell: k >= 1, beat: false }); } if (S.auto > 1.2 && S.auto < 1.3) S.tx = (R() * 2 - 1) * .2; }
    if (S.phase === 'fly' || S.puck.v) { const P = S.puck; for (let i = 0; i < 4; i++) { const h = dt / 4; P.v -= GR * h; P.z += P.v * h; if (P.z >= PZT && P.v > 0) { P.z = PZT; P.v = -P.v * .3; if (S.res && S.res.bell) ring(); } if (P.z <= PZ0 && P.v < 0) { P.z = PZ0; if (P.v < -1.2) { P.v = -P.v * .16; snd.noise(.14, 320, .08, { type: 'lowpass', to: 120 }); snd.tone(.08, 220, .06, { to: 140 }); } else { P.v = 0; if (S.phase === 'fly') shown(); } } } P.top = Math.max(P.top, P.z);
      const n = Math.min(ROWS, Math.max(0, Math.floor((P.z + PR - ZW0 - .04) / RH) + 1)); if (n > S.lit && S.lit <= ROWS) { for (let j = Math.floor(S.lit) + 1; j <= n; j++) snd.tone(.035, 700 + j * 110, .06, { type: 'triangle', at: (j - S.lit - 1) * .01 }); S.lit = n; } }
    if (S.phase === 'show' && S.t > .9 || S.phase === 'aim' || S.phase === 'ready' || S.phase === 'over') S.lit = Math.max(0, S.lit - dt * (S.lit > ROWS ? 4 : 13));
    // the mallet: resting low, lifted with the needle while you hold it, down on the pad in a blink, then back up
    const v = needle(), rest = { p: [S.mx, PY - .62, ZP - .02], b: .25 }, up = { p: [S.mx, PY - .58 - .06 * v, ZP + .06 + .08 * v], b: .35 + .35 * v };   /* held back toward you, below the pad, so the dial and the target stay in sight */
    if (acts()) malTick(dt); else if (S.phase === 'swing') { const u = clamp(S.t / .085, 0, 1) ** 2, F = mal.from; for (let k = 0; k < 3; k++) mal.p[k] = mix(F.p[k], [S.mx, PY + .01, ZP + .082][k], u); mal.b = mix(F.b, -.12, u); }
    else if (S.phase === 'fly' && S.t < .25) { /* the mallet stays where it struck */ }
    else { const w = S.hold && (S.phase === 'aim' || S.phase === 'free') ? up : rest, f = 1 - Math.exp(-dt * (S.hold ? 14 : 6)); for (let k = 0; k < 3; k++) mal.p[k] = mix(mal.p[k], w.p[k], f); mal.b = mix(mal.b, w.b, f); }
  }
  // ---- the picture
  const pTop = RM.pic(0, FY, TOP + .62), pBot = RM.pic(0, -.52, 0);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = H - t - b, span = pTop[1] - pBot[1];
    const s = Math.max(W / (2 * CAM.tx), H / (2 * CAM.ty), h / span) * (1 + .004 * (m.kick || 0) + .012 * shake * shake), cyTop = t + s * pTop[1], cyLow = H - b + s * pBot[1];
    const P = S.puck, M = S.mel, want = acts() ? (S.phase === 'over' ? 0 : clamp(((md() === 'melon' ? (M && M.st !== 'gone' ? Math.max(M.z, M.v > 0 ? M.z + M.v * .2 : 0) - .4 : M && M.fresh ? 0 : M ? ZT : 0) : md() === 'rocket' ? (S.roc && (S.roc.st === 'go' || S.roc.st === 'burst') ? ZT + 1 : 0) : P.z + (P.z - 2.4) * .3) - 1.5) / (PZT - 1.7), 0, 1)) : S.phase === 'over' ? 0 : P.v || S.phase === 'fly' ? clamp((P.z - 1.3) / (PZT - 1.5), 0, 1) : S.lit > ROWS ? 1 : on ? 0 : .45; cf = mix(cf, want, 1 - Math.exp(-(dt || .016) * (want > cf ? 7 : 2.5)));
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
    if (lit.ok && md() === 'number' && S.phase !== 'over') { const a = S.phase === 'show' && S.res && rowOf(S.res.k) === S.num ? 1 : .8 + .13 * Math.sin(time * 5) + .07 * k; band(o2, ZW0 + S.num * RH, ZW0 + (S.num + 1) * RH, a); const z = S.phase === 'show' ? ztop(S.res.k) : S.phase === 'fly' ? S.puck.z + PR : 0, n = Math.min(9, Math.floor((z - ZW0) / RH)); if (n >= 0 && n !== S.num) band(o2, ZW0 + n * RH, ZW0 + (n + 1) * RH, S.phase === 'show' ? clamp(1.5 - S.t, 0, 1) * .8 : .8); }
    else if (lit.ok && S.lit > .01) { const n = Math.floor(S.lit), f = S.lit - n; if (S.lit >= ROWS + 1) band(o2, null, null, Math.min(1, S.lit - ROWS - 1 + .2)); else { if (n) band(o2, null, ZW0 + n * RH, 1); if (n < ROWS && f > .02) band(o2, ZW0 + n * RH, ZW0 + (n + 1) * RH, f); } }
    G.lights = [[0, -2.4, 5.4, 2, [17, 15, 12.5]], [-2.2, -1.6, 2.4, 1, [3.2, 2.1, 1.2]], [2.4, -1.2, 2.0, 1, [1.3, 1.6, 2.3]], [0, -1.4, 3.6, 1, [4, 3.4, 2.8]], [0, FY - .3, ZW0 + RH * S.lit / 2, 1, S.lit > .5 ? [.7 * Math.min(1, S.lit / 4), .6 * Math.min(1, S.lit / 4), .3 * Math.min(1, S.lit / 4)] : [0, 0, 0]]]; G.sky = [.16, .17, .26]; G.gnd = [.10, .07, .05];
    const hm = mal.p[2] - ZP; G.flat(mal.p[0], PY + .01, ZP + .001, .085 + hm * .12, .05 + hm * .06, [0, 0, 0], clamp(.5 - hm * .7, 0, .5)); const od = acts(), two = md() === 'tug' || md() === 'rocket'; oddUnder(); G.flush(); G.solid();
    if (two) { const nx = S.roc && S.phase === 'odd' && S.roc.st === 'pump' ? S.roc.side : -1, up = i => nx === i ? 1.35 : nx < 0 ? 1 : .62; G.draw(tgtM(.11), pose([-SX, PY, ZP], [0, 0, 0, 1]), { shine: .5, tint: [up(0), up(0), up(0)] }); G.draw(tgtB, pose([SX, PY, ZP], [0, 0, 0, 1]), { shine: .5, tint: [up(1), up(1), up(1)] }); } else G.draw(tgtM(S.cl.spot), pose([od ? 0 : S.tx, PY, ZP], [0, 0, 0, 1]), { shine: .5 });
    const pz = S.puck.z + (od ? S.kz : 0); G.draw(puckM, pose([0, FY - .02, pz], [0, 0, 0, 1]), { shine: 1.1 }); if (md() === 'melon') G.draw(dishM, pose([0, FY - .02, pz], [0, 0, 0, 1]), { shine: 1 }); if (md() === 'rocket') G.draw(clampM, pose([0, FY - .02, pz], [0, 0, 0, 1]), { shine: 1 });
    if (U.on() && !od && (S.phase === 'aim' || S.phase === 'ready')) { const g = gold(); if (g) G.draw(arc((168 - 156 * g[1]) * Math.PI / 180, (168 - 156 * g[0]) * Math.PI / 180), pose([0, FY - .024, DZ], [0, 0, 0, 1]), { shine: .7 }); }
    const th = (168 - 156 * clamp(needle() + (S.jo || 0), 0, 1)) * Math.PI / 180; G.draw(needleM, pose([0, FY - .028, DZ], qAxis(0, 1, 0, Math.PI / 2 - th)), { shine: .6 }); G.draw(capM, pose([0, FY - .036, DZ], [0, 0, 0, 1], .016), { shine: 1.2 });
    G.draw(malM, pose(mal.p, qAxis(1, 0, 0, mal.b)), { shine: .6 }); if (md() === 'tug') G.draw(malB, pose(mal2.p, qAxis(1, 0, 0, mal2.b)), { shine: .6 }); oddDraw();
    for (const f of conf) { const l = Math.hypot(...f.q); G.draw(confM, pose(f.p, f.q.map(x => x / l)), { tint: f.c, shine: .3, al: clamp((5 - f.t) * 2, 0, 1) }); }
    oddOver(); G.flush();
  }
  // ---- your hand: hold, slide, let go
  const cv = U.cv, padAt = () => [G.at(-PX, PY, ZP), G.at(PX, PY, ZP)];
  const press = (e, side) => { const x = U.spot(e)[0], h = x > G.W / 2 ? 1 : 0; act(side == null ? h : side, U.mode === 'two' ? h : 0); };
  cv.addEventListener('mousedown', e => { if (S.phase !== 'odd') return; U.touch = false; press(e, md() === 'rocket' && e.button === 2 ? 1 : md() === 'rocket' && !e.button ? 0 : null); });   /* the mouse in the odd modes: pointerdown doesn't see the second button while the first is down */
  cv.addEventListener('pointerdown', e => { if (S.phase === 'odd') { if (e.pointerType !== 'mouse') { U.touch = true; press(e); e.preventDefault(); } return; } if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e), [a, b] = padAt();
    if (y > a[1] - 110 && y < a[1] + 70 && x > a[0] - 24 && x < b[0] + 24) S.mx = clamp(mix(-PX, PX, (x - a[0]) / (b[0] - a[0])), -PX + .03, PX - .03);   /* a touch on the pad puts the mallet there */
    drag = { id: e.pointerId, x, mx: S.mx }; S.hold = true; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } const [x] = U.spot(e), [a, b] = padAt(); S.mx = clamp(drag.mx + (x - drag.x) / Math.max(120, (b[0] - a[0]) * 1.4) * 2 * PX, -PX + .03, PX - .03); });
  const let_go = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; S.hold = false; if (e.type === 'pointerup' && mine()) hit(); };
  cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
  /* the mouse and the keys: the same bar as every other game. The needle climbs with the bar and gets to the top right on a kick */
  U.hold({ can: mine, get rate() { return S.rise || cyc() / 2; }, label: 'Hold to lift the mallet', at: () => { const a = G.at(.62, -.6, .16); return a[0] + 300 < G.W ? [a[0] + 156, G.at(.5, PY, ZP)[1] + 22] : null; },   /* beside the box, so the mallet stays in sight */
    point: X => { const [a, b] = padAt(); S.mx = clamp(mix(-PX, PX, (X - a[0]) / (b[0] - a[0])), -PX + .03, PX - .03); }, nudge: x => { S.mx = clamp(S.mx + x * .6, -PX + .03, PX - .03); },
    zone: () => { const g = gold(accOf(Math.abs(S.mx - S.tx))); return g && [unwave(g[0]), unwave(g[1])]; }, begin: () => { let c = cyc() / 2; const up = 1 - S.ph % 1; let n = up * cyc(); while (n < c * .8) n += T; while (n > c * 1.5 && n - T >= c * .8) n -= T; S.jo = needle(); S.rise = n; S.lp = 0; S.hold = true; }, lift: p => { if (S.lp != null && p < S.lp) S.rise = cyc() / 2; S.lp = p || null; S.hold = p > 0; }, go: p => { S.lp = p; S.hold = false; hit(); S.ph = Math.floor(S.ph) + .5 + p / 2; } });
  const K1 = ['a', 's', 'd', 'w', ' '], K2 = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'Enter'];
  function key(e) {
    const k = low(e); if (S.phase === 'odd') { const a = K1.includes(k), b = K2.includes(k); if (!a && !b) return false; if (e.repeat) return true; const m = md(); if (m === 'rocket') { const s = k === 'a' || k === 'ArrowLeft' ? 0 : k === 'd' || k === 'ArrowRight' ? 1 : -1; if (s >= 0) act(s, 0); } else act(0, m === 'tug' && U.mode === 'two' && b ? 1 : 0); return true; }
    if (mine() && (k === 'a' || k === 'd')) { held.add(k); return true; } return false;
  }
  // ---- motion: a hard swing down is the blow, its strength the strength
  function swing(s) { if (S.phase === 'odd') return act(S.roc ? S.roc.side : 0, 0); if (!mine()) return; S.mx = clamp(s.tilt[0] / 20 * PX, -PX + .03, PX - .03); hit(clamp(s.power * 1.1, 0, 1)); }
  return U.api({ T: { get S() { return S; }, act, gold, cyc, metres, landIn, rowOf, hit, strike, needle, get mal() { return mal; } }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); }, ready: () => base.ok && glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'hit' && m.r && me().far && (S.phase === 'aim' || S.phase === 'ready')) { const r = m.r, k = clamp(+r.k || 0, 0, 1.12); strike({ x: clamp(+r.x || 0, -PX, PX), tx: clamp(+r.tx || 0, -PX, PX), k, pts: clamp(r.pts | 0, 0, 135), bell: !!r.bell && k >= 1, beat: !!r.beat }, true); } else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Striker;
