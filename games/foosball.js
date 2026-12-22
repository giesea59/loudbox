'use strict';
/* Foosball, table soccer, for the Games tab. games/foosball-<table>-base.jpg is the rendered table and its room (a corner bar, a neon
   club, a café terrace), -glow.jpg what lights up on the beat (the goal lamps and the room's lights), -lit0.jpg and -lit1.jpg the same with one goal's
   lamp full on, blended in when that goal is scored. The rods, the little painted men, the ball and the score beads are live.
   Four rods a side: goalie, defense, midfield, attack. Drag to slide your men (the rod nearest the ball kicks, or pick one with the
   buttons along your side), flick toward the goal or tap to kick; flick back to lift. First to five. Against the computer, two people
   on one phone or one keyboard, a friend at the party in real time, or shooting practice against a moving goalie. On the keys: slide,
   shoot, pass, lift. The odd games (MODES) are played here only: rods that change sides, an egg, more and more balls, a table at sea,
   honey on the boots.
   Needs games/parlor.js. x along the table, y across it, z up; meters, as in loudbox-2/games3d/foosball.py. */
const Foosball = (() => {
const { clamp, mix, pose, qMul, qAxis, qTurn, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, rr = (a, b) => a + R() * (b - a);
const CAM = { eye: [0, -.62, 2.2], at: [0, 0, 0], tx: .46, ty: .34 };
const L = .60, W = .34, RT = .06, RZ = .072, TOP = .125, GM = .125, GH = .065, BR = .017, HL = .067, FX = .010, FY = .013, BALLS = 10;
let WIN = 5;
const RX = [-.5, -.357, -.214, -.071, .071, .214, .357, .5], SIDE = [0, 0, 1, 0, 1, 0, 1, 1], KIND = ['g', 'd', 'a', 'm', 'm', 'a', 'd', 'g'];
const ROD = [[0, 1, 3, 5], [7, 6, 4, 2]], ROLE = ['Goalie', 'Defense', 'Midfield', 'Attack'], LET = ['G', 'D', 'M', 'A'];
const MEN = { g: [-.2, 0, .2], d: [-.12, .12], m: [-.24, -.12, 0, .12, .24], a: [-.19, 0, .19] }, TRAV = { g: .12, d: .20, m: .08, a: .13 };
/* the challenge, for everyone at the table: sp the ball's pace (kicks and top speed), g the goal mouth's half width (inserts narrow it),
   ai how much quicker and surer the computer is, pass: the computer passes from its midfield to its attack before it shoots */
const CHL = [{ sp: .8, g: .125, ai: .8, pass: 0, gk: .55 }, { sp: 1, g: .10, ai: 1, pass: 0, gk: .8 }, { sp: 1.15, g: .10, ai: 1.25, pass: 0, gk: 1.1 }, { sp: 1.3, g: .082, ai: 1.45, pass: 1, gk: 1.35 }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the computer: v how fast it slides a rod, err how far off it lines up, see how often it looks again, kick how hard it shoots */
const LV = { easy: { v: .62, err: .065, see: .4, kick: 32, aim: 0 }, normal: { v: 1.4, err: .03, see: .2, kick: 44, aim: .5 }, hard: { v: 2.4, err: .014, see: .1, kick: 54, aim: 1 }, auto: { v: 1.5, err: .025, see: .16, kick: 46, aim: .5 }, spar: { v: .8, err: .05, see: .3, kick: 36, aim: 0 } };
const MODES = [['match', 'First to five', 'The real thing'], ['turn', 'Turncoats', 'Hit one of their rods twice and it joins you', 'here'], ['egg', 'Egg', 'Every knock cracks it. Don’t let it break on your half', 'here'], ['rush', 'Rush hour', 'Another ball every few beats, up to four', 'here'], ['sea', 'Rough seas', 'The table rocks like a ship. The ball rolls downhill', 'here'], ['honey', 'Honey boots', 'The ball sticks to whoever gets it, for four beats', 'here']];
const GOAL = { turn: 6, egg: 5, rush: 12, sea: 5, honey: 4 }, CLOCK = 100;   /* what wins each odd game; Turncoats also has a clock, in seconds */
const HOW = { goal: 'Slide your rods until a man stands behind the ball, then kick it into the goal at the far end. The rod nearest the ball does the kicking; its men light up when the ball is in reach.',
  keys: [['↑ ↓', 'Slide your men. All your rods move at once'], ['W S', 'The same, for your left hand'], ['Space', 'Shoot. D, K and Enter do too'], ['Hold ↑ ↓', 'As you shoot: the ball goes for that corner of the goal'], ['X L', 'Pass to your next rod, which stops the ball for you'], ['Hold Z', 'Lift the men so the ball can go under. Shoot from there and it’s harder'], ['Q E', 'Pick the rod that kicks. 0 goes back to the nearest']],
  mouse: [['Move up and down', 'Your men go to the pointer'], ['Click', 'Shoot. Still moving, it goes for that corner'], ['Right click', 'Pass to your next rod'], ['Hold the right button', 'Lifts the men. Click then for a harder shot']],
  touch: [['Drag', 'Slides your men. Anywhere on the table will do', 'drag'], ['Flick at their goal', 'Shoot. At a slant, the ball goes at a slant', 'flick'], ['Tap', 'Also shoots. Slide with one thumb and tap with the other', 'tap'], ['Short, gentle flick', 'Pass to your next rod', 'flick'], ['Flick back', 'Lifts the men for a moment', 'pull'], ['G D M A', 'With the phone upright: pick the rod that kicks. Tap again to stop picking']],
  two: { keys: [['W S', 'Player 1, on the left: slide'], ['F G', 'Player 1: shoot, pass'], ['V', 'Player 1: hold to lift. Q and E pick a rod'], ['↑ ↓', 'Player 2, on the right: slide'], ['K L', 'Player 2: shoot, pass'], [',', 'Player 2: hold to lift. I and O pick a rod']],
    touch: [['Lay the phone flat', 'Each of you plays from your own end, on your own half', 'drag'], ['Flick at the other goal', 'Shoot, as when you play alone', 'flick']] },
  tips: ['A slow ball at a man’s feet comes along when you slide. Take it past the goalie, then shoot.', 'A shot has to get past two or three rods. Look for the gap, or pass up to your attack.', 'Defending, stand in front of your goal and let the goalie do the rest. A kick sends the ball back up the table.', 'If your own men are in the way of a pass, they lift by themselves.'] };
const THEMES = [
  { id: 'bar', name: 'Corner bar', short: 'Bar', what: 'a walnut table under the lamp at the end of the bar', L: [[0, 0, 1.15, .6, [4.2, 3.2, 2.2]], [-1.6, -1.6, 2.2, 1.5, [1.6, 1.1, .7]], [1.8, 1.4, 2, 1.5, [.5, .55, .75]]], sky: [.16, .12, .09], gnd: [.05, .03, .02], bead: [.55, .36, .16, .35] },
  { id: 'neon', name: 'Neon club', short: 'Neon', what: 'black gloss and neon on a dark dance floor', L: [[0, 0, 1.3, .6, [2.4, 2.5, 3.2]], [-1.5, -1.2, 1.6, .9, [.4, 1.6, 3.2]], [1.5, 1.2, 1.6, .9, [3.2, .5, 1.8]]], sky: [.08, .09, .16], gnd: [.03, .02, .05], bead: [.05, .05, .06, .15] },
  { id: 'cafe', name: 'Café terrace', short: 'Café', what: 'a sage green table out on the tiles under string lights', L: [[-1.2, 1, 1.6, -1, [1.9, 1.55, 1.15]], [0, 0, 1.6, 1.2, [1.6, 1.7, 2.0]], [0, -1, .4, .5, [.8, .6, .35]]], sky: [.34, .38, .46], gnd: [.16, .10, .07], bead: [.60, .42, .22, .35] }];
const THI = id => Math.max(0, THEMES.findIndex(t => t.id === id));
/* the teams: city names and their colors (jersey, shorts, socks, hair) */
const C = (r, g, b, ro = .45) => [r, g, b, ro];
const TEAMS = [['Lisbon', C(.60, .03, .05, .4), C(.90, .88, .84), C(.60, .03, .05), C(.05, .03, .02)], ['Oslo', C(.05, .17, .55, .4), C(.90, .88, .84), C(.05, .17, .55), C(.55, .38, .16)],
  ['Dublin', C(.04, .36, .13, .4), C(.92, .91, .88), C(.04, .36, .13), C(.32, .10, .03)], ['Kyoto', C(.05, .05, .06, .4), C(.80, .07, .09), C(.05, .05, .06), C(.03, .02, .02)],
  ['Accra', C(.92, .66, .04, .4), C(.04, .26, .10), C(.92, .66, .04), C(.03, .02, .02)], ['Lima', C(.90, .88, .84, .4), C(.08, .08, .10), C(.72, .04, .06), C(.06, .04, .03)]];
const MATCH = [[0, 1], [2, 3], [4, 5]];
const SKIN = [C(.72, .45, .30, .5), C(.45, .26, .15, .5), C(.80, .58, .42, .5)], SHOE = C(.03, .03, .035, .35), CHROME = C(.13, .135, .15, .14), GRIP = C(.05, .04, .035, .6), RUB = C(.02, .02, .022, .55);
// ---- shapes: a lathe turned to lie along y, squashed, moved
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
const squash = (m, s) => { for (let i = 0; i < m.a.length; i += 3) { for (let k = 0; k < 3; k++) { m.a[i + k] *= s[k]; m.n[i + k] /= s[k]; } const l = Math.hypot(m.n[i], m.n[i + 1], m.n[i + 2]) || 1; for (let k = 0; k < 3; k++) m.n[i + k] /= l; } return m; };
const alongY = (prof, seg = 20) => turnX(lathe(prof, seg), -Math.PI / 2);
/** the same mesh with its colors worked out from which way each point faces: chrome, painted as what it would reflect */
const paintN = (m, f) => { for (let i = 0, j = 0; i < m.n.length; i += 3, j += 4) { const c = f(m.n[i], m.n[i + 1], m.n[i + 2]); if (c) for (let k = 0; k < 4; k++) m.c[j + k] = c[k]; } return m; };
const BAND = [[0, .92, .90, .86], [.20, .60, .59, .57], [.42, .13, .13, .14], [.85, .045, .045, .05], [1.12, .30, .25, .19], [1.45, .10, .08, .07], [3.2, .03, .03, .03]];   /* round a chrome bar, from the top down: the lamp, the dark ceiling, the light off the table */
const chrome = (nx, ny, nz) => { if (Math.abs(ny) > .8) return null; const a = Math.abs(Math.atan2(nx + .12, nz)); let i = 0; while (i < BAND.length - 2 && a > BAND[i + 1][0]) i++; const p = BAND[i], q = BAND[i + 1], k = clamp((a - p[0]) / (q[0] - p[0]), 0, 1); return [mix(p[1], q[1], k) * .8, mix(p[2], q[2], k) * .8, mix(p[3], q[3], k) * .8, .45]; };
/** one little player, cast in one piece the way they are, facing +x, the rod through his chest at the origin; t: [jersey, shorts, socks, hair], k picks the skin */
function man(t, k) {
  const [J, S, K, H] = t, sk = SKIN[k % 3], tr = S.slice(0, 3).concat(.4), dk = J.slice(0, 3).map(v => v * .6).concat(.45), at = (m, s, o) => move(squash(m, s), o);
  const head = at(globe(3, (x, y, z) => z > .30 - .25 * Math.max(0, -x) || x < -.30 && z > -.45 ? H : sk, (x, y, z) => (z > .30 || x < -.30 && z > -.45 ? 1.07 : 1) + (x > .86 && Math.abs(z + .05) < .3 ? .06 : 0)), [.0125, .0120, .0135], [.0010, 0, .0385]), ears = [-1, 1].map(s => at(globe(1, sk), [.003, .0022, .0036], [.0005, s * .0122, .0375]));
  const torso = at(lathe([[0, -.024, J], [.0150, -.024, J], [.0162, -.014, J], [.0185, .004, J], [.0205, .0135, J], [.0190, .0190, J], [.0130, .0232, J], [.0068, .0250, tr], [.0062, .0272, sk], [.0052, .0300, sk], [0, .031]], 28), [.60, 1, 1], [0, 0, 0]);
  const num = at(lathe([[0, -.007, tr], [.0055, -.007, tr], [.0055, .007, tr], [0, .007]], 16), [.25, 1, 1], [-.0108, 0, .004]);
  const arms = [-1, 1].map(s => at(lathe([[0, -.0215, sk], [.0040, -.0205, sk], [.0046, -.0165, sk], [.0042, -.0080, sk], [.0048, -.0045, dk], [.0062, -.0040, J], [.0068, .0070, J], [.0060, .0145, J], [.0030, .0180, J], [0, .0185]], 14), [1, 1, 1], [.0012, s * .0212, -.0002]));
  const shorts = at(lathe([[0, -.0400, S], [.0155, -.0400, S], [.0168, -.0360, S], [.0160, -.0240, S], [.0150, -.0225, S], [0, -.0220]], 26), [.66, 1, 1], [0, 0, 0]);
  const legs = [-1, 1].map(s => at(lathe([[0, -.0610, K], [.0058, -.0610, K], [.0064, -.0540, K], [.0060, -.0500, tr], [.0060, -.0488, sk], [.0054, -.0470, sk], [.0062, -.0385, sk], [0, -.0380]], 14), [.95, 1, 1], [0, s * .0076, 0]));
  const sole = move(alongY([[0, -.0165, SHOE], [.0052, -.0165, SHOE], [.0066, -.0148, SHOE], [.0066, .0148, SHOE], [.0052, .0165, SHOE], [0, .0165]], 16), [.0066, 0, -.0604]), heel = move(alongY([[0, -.0160, SHOE], [.0058, -.0160, SHOE], [.0058, .0160, SHOE], [0, .0160]], 14), [-.0052, 0, -.0610]), bridge = crate(.0062, .0158, .0050, SHOE, [.0008, 0, -.0605]);
  return join(head, ...ears, torso, num, ...arms, shorts, ...legs, sole, heel, bridge);
}
/** an egg, standing on z; the cracks run over it in zigzags, more of them at each stage */
const eggM = st => { const wav = (a, k) => .16 * (Math.abs(((a * 1.9 + k) % 1 + 1) % 1 - .5) * 4 - 1), m = globe(4, (x, y, z) => { const a = Math.atan2(y, x), crack = st > 0 && Math.abs(z - .12 - wav(a, 0)) < .075 && a > -2 + st * .1 - (st > 2 ? 9 : 0) || st > 1 && Math.abs(a - .5 - wav(z * 1.3, .3)) < .10 && z < .55 || st > 2 && Math.abs(a + 1.9 - wav(z * 1.5, .6)) < .11 && z > -.6; const sp = Math.sin(x * 23 + y * 31) * Math.sin(z * 29 + x * 17); return crack ? C(.035, .018, .010, .8) : sp > .74 ? C(.30, .16, .08, .5) : C(.56, .35, .20, .40); }, (x, y, z) => 1 - .07 * z); return squash(m, [.0165, .0165, .0215]); };
/** an egg that has had it, on the felt: the white, the yolk, and the two halves of the shell */
function splat(seed) {
  const n = 34, a = [], nn = [], c = [], ix = [], W0 = C(.66, .65, .60, .14), out = i => .040 * (1 + .22 * Math.sin(i / n * 18.85 + seed) + .16 * Math.sin(i / n * 31.4 + seed * 2.3) + .08 * Math.sin(i / n * 50.3 + seed)), ring = [[0, .0022], [.62, .0020], [.90, .0016], [1, .0002]];
  ring.forEach(([k, z], r) => { for (let i = 0; i <= n; i++) { const t = (i % n) / n * 6.2832, q = out(i % n) * k; a.push(Math.cos(t) * q, Math.sin(t) * q, z); const e = r === 3 ? .8 : r === 2 ? .45 : 0; nn.push(Math.cos(t) * e, Math.sin(t) * e, Math.sqrt(1 - e * e)); c.push(...W0); } if (r) for (let i = 0; i < n; i++) { const p = (r - 1) * (n + 1) + i, q = r * (n + 1) + i; ix.push(p, q, p + 1, p + 1, q, q + 1); } });
  const half = (s, o, q) => { const J = i => .0035 * Math.abs((i * .37 * 8 % 2) - 1), g = 22, m = { a: [], n: [], c: [], i: [] }, col = C(.56, .35, .20, .45), inn = C(.70, .62, .52, .5); [1, .93].forEach((k, w) => { const b = m.a.length / 3; for (let r = 0; r <= 6; r++) for (let i = 0; i <= g; i++) { const u = i / g * 6.2832, e = r / 6 * 1.5708, x = Math.sin(e) * Math.cos(u), y = Math.sin(e) * Math.sin(u), z = -Math.cos(e); m.a.push(x * .0165 * k, y * .0165 * k, z * .0190 * k + .019 + (r === 6 ? J(i % g) : 0)); const f = w ? -1 : 1; m.n.push(x * f, y * f, z * f); m.c.push(...(w ? inn : col)); if (r < 6 && i < g) { const p = b + r * (g + 1) + i; m.i.push(p, p + 1, p + g + 1, p + 1, p + g + 2, p + g + 1); } } }); for (let i = 0; i < m.a.length; i += 3) for (const k of ['a', 'n']) { const v = Parlor.qRot(q, [m[k][i], m[k][i + 1], m[k][i + 2]]); for (let j = 0; j < 3; j++) m[k][i + j] = v[j] * (k === 'a' ? s : 1) + (k === 'a' ? o[j] : 0); } return m; };
  return join({ a, n: nn, c, i: ix }, move(squash(globe(3, C(.80, .30, .01, .16)), [.0145, .0140, .0085]), [.004, -.003, .0025]), half(1, [.047, .018, .003], qAxis(.5, .85, 0, 1.0)), half(.92, [-.040, -.030, .004], qAxis(-.7, .7, 0, 1.25)));
}

function create(o) {
  let S = null, TH = 'bar', TM = 0; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  TH = (v => THEMES.some(t => t.id === v) ? v : 'bar')(keep.get('foosball-table')); TM = clamp(+keep.get('foosball-teams') || 0, 0, MATCH.length - 1);
  const tof = t => MATCH[TM][U && U.guest ? 1 - t : t], city = i => TEAMS[tof(i)][0], won = t => t[0] === t[1] ? 'All square' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].cpu ? 'The computer' : U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const odd = () => !!U && U.on() && !!U.run && U.run !== 'match', md = () => odd() ? U.run : '';
  const U = table(o, { id: 'foosball', short: q => { WIN = q ? 3 : 5; }, name: 'Foosball', side: true, friend: true, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key, up: e => release(e.key.toLowerCase()), modes: MODES, how: HOW, lesson: () => lesson(), practice: 'Practice, no limit',
    challenge: 'Easy slows the ball and widens the goals; Hard speeds it up and sharpens the computer; Pro is fastest, with narrow goals, and the computer passes between its rods.',
    onChallenge: () => { if (S && !U.on()) S.cl = CHL[U.ch()]; bar(); }, onMod: () => U.menu(S && S.phase === 'over' ? 'again' : ''),
    get cpu() { return !U || U.mod === 'match' ? 'Against the computer, first to five:' : 'Against the computer:'; }, get solo() { return !U || U.mod === 'match' ? 'Shooting practice, ten balls at a moving goalie' : 'By yourself, until you’ve lost five'; }, get two() { return matchMedia('(pointer: coarse)').matches ? 'Two players on this phone, lying flat' : 'Two players here, one keyboard'; },
    get pad() { return U && U.mode === 'two' && !U.net ? { 12: 'w', 13: 's', 14: '', 15: '', 0: 'f', 1: 'g', 2: 'v', 3: 'f', 4: 'q', 5: 'e', 6: 'v', 7: 'f' } : { 14: U && U.up ? 'ArrowLeft' : '', 15: U && U.up ? 'ArrowRight' : '', 12: U && U.up ? '' : 'ArrowUp', 13: U && U.up ? '' : 'ArrowDown', 1: 'x', 2: 'z', 3: 'x', 4: 'q', 5: 'e', 6: 'z', 7: ' ' }; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: '', 15: '', 0: 'k', 1: 'l', 2: ',', 3: 'k', 4: 'i', 5: 'o', 6: ',', 7: 'k' },
    colors: { pt1: '#F6F1E7', pt2: '#C9BFA9', pbg: '16,14,10', pac: '#E9B949', pon: '#1A1204' },
    get extra() { if (U && U.guest) return ''; const t = THEMES[THI(TH)]; return `<p>Table: ${t.name}</p><div class="lv th">${THEMES.map(x => `<button type="button" data-do="th:${x.id}"${x.id === TH ? ' class="on"' : ''}>${x.short}</button>`).join('')}</div><p>Teams:</p><div class="lv tm">${MATCH.map((m, i) => `<button type="button" data-do="tm:${i}"${i === TM ? ' class="on"' : ''}><i style="--a:${hex(TEAMS[m[0]][1])};--b:${hex(TEAMS[m[0]][2])}"></i>${TEAMS[m[0]][0]}<br><i style="--a:${hex(TEAMS[m[1]][1])};--b:${hex(TEAMS[m[1]][2])}"></i>${TEAMS[m[1]][0]}</button>`).join('')}</div>`; },
    press(k) { let m = /^th:(\w+)$/.exec(k); if (m && THEMES.some(t => t.id === m[1])) { TH = m[1]; keep.set('foosball-table', TH); tex(TH); } m = /^tm:(\d)$/.exec(k); if (m && MATCH[+m[1]]) { TM = +m[1]; keep.set('foosball-teams', TM); meshes(); } U.menu(S && S.phase === 'over' ? 'again' : ''); },
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score, n = S.one ? S.count : t[0], best = `${n && n >= S.best ? '. Your best yet' : S.best ? `. Your best is ${S.best}` : ''}.`; return S.one ? `<p>${count1(n)}${best}</p>` : S.solo ? `<p>${n} of ${BALLS}${best}</p>` : t[0] === t[1] ? `<p>All square, ${t[0]} rods each.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  const st = document.createElement('style'); st.textContent = `.foosball .lv.tm{display:grid;grid-template-columns:repeat(3,1fr)}.foosball .lv.tm button{min-height:58px;font-size:13.5px;line-height:1.5;padding:4px 6px;border-radius:16px}.foosball .lv.tm button.on,.foosball .lv.th button.on{box-shadow:inset 0 0 0 2px var(--pac)}.foosball .lv.tm i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px;vertical-align:-1px;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%)}
.foosball.side .pl:nth-child(1){translate:0 -28px}.foosball.side .pl:nth-child(2){translate:0 52px}.foosball .rodb{position:absolute;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(var(--pbg),.72);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);font:700 13px/34px system-ui,sans-serif;color:var(--pt2);padding:0;text-align:center}.foosball .rodb.on{color:var(--pt1);box-shadow:inset 0 0 0 2px var(--pac)}.foosball .rodb.hand{background:var(--pac);color:var(--pon)}.foosball .rodb[hidden]{display:none}`; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', TX = {}, tex = id => TX[id] || (TX[id] = Object.fromEntries(['base', 'glow', 'lit0', 'lit1'].map(k => [k, G.texture(B + 'foosball-' + id + '-' + k + '.jpg')]))); tex(TH);
  // ---- the live things
  const ballC = (a, b) => G.mesh(globe(3, (x, y, z) => { const d = [[0, 0, 1], [0, 0, -1], [.89, 0, .45], [-.89, 0, -.45], [.28, .85, .45], [-.28, -.85, -.45], [-.72, .53, .45], [.72, -.53, -.45], [-.72, -.53, .45], [.72, .53, -.45], [.28, -.85, .45], [-.28, .85, -.45]].reduce((a, v) => Math.max(a, v[0] * x + v[1] * y + v[2] * z), 0); return d > .94 ? a : b; }));
  let barM = null, menM = null, beadM = null, mkey = -1; const inM = {}, ballM = [ballC(C(.05, .05, .06, .35), C(.86, .84, .78, .3)), ballC(C(.86, .84, .78, .3), C(.90, .42, .04, .3)), ballC(C(.10, .06, .02, .35), C(.93, .74, .08, .3)), ballC(C(.86, .84, .78, .3), C(.05, .34, .62, .3))], oddM = {}, OM = (k, f) => oddM[k] || (oddM[k] = G.mesh(f()));
  const confM = G.mesh(crate(.006, .0004, .004, [1, 1, 1, .5])), CONF = [[.95, .75, .2], [.92, .9, .85]];
  function meshes() {
    const tm = [0, 1].map(t => TEAMS[tof(t)].slice(1)), out = W + RT; barM = [{}, {}]; menM = [{}, {}]; mkey = TM + (U.guest ? 9 : 0);
    for (const t of [0, 1]) for (const k of ['g', 'd', 'm', 'a']) { const T = TRAV[k], e0 = -(out + .31), e1 = out + .07 + T, bw = W - T, pt = tm[t][0].slice(0, 3).concat(.35);
      barM[t][k] = G.mesh(join(paintN(alongY([[0, e0, CHROME], [.0075, e0, CHROME], [.0075, e1, CHROME], [.006, e1 + .002, CHROME], [0, e1 + .002]], 40), chrome),
        alongY([[0, e0 - .004, GRIP], [.0125, e0 - .004, GRIP], [.0160, e0 + .008, GRIP], ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => [[.0166, e0 + .014 + i * .014, GRIP], [.0166, e0 + .023 + i * .014, GRIP], [.0148, e0 + .0245 + i * .014, GRIP], [.0148, e0 + .0265 + i * .014, GRIP]]), [.0160, e0 + .113, GRIP], [.0150, e0 + .122, pt], [.0150, e0 + .136, pt], [.0118, e0 + .140, GRIP], [.0082, e0 + .148, GRIP], [0, e0 + .149]], 24),
        ...[-1, 1].map(s => alongY([[0, s * bw - .011, RUB], [.0078, s * bw - .011, RUB], [.0125, s * bw - .008, RUB], [.0125, s * bw - .004, RUB], [.0078, s * bw - .001, RUB], [0, s * bw - .001]], 16)), ...MEN[k].flatMap(y => [-1, 1].map(s => alongY([[0, y + s * .023 - .0015, RUB], [.0098, y + s * .023 - .0015, RUB], [.0098, y + s * .023 + .0015, RUB], [0, y + s * .023 + .0015]], 14)))));
      menM[t][k] = G.mesh(join(...MEN[k].map((y, j) => move(man(tm[t], j * 2 + t + k.charCodeAt(0)), [0, y, 0])))); }
    beadM = [0, 1].map(t => G.mesh(alongY([[0, -.012, tm[t][0]], [.005, -.012, tm[t][0]], [.0105, -.010, tm[t][0]], [.0135, -.005, tm[t][0]], [.014, 0, tm[t][0]], [.0135, .005, tm[t][0]], [.0105, .010, tm[t][0]], [.005, .012, tm[t][0]], [0, .012]], 18)));
  } meshes();
  const insM = g => inM[g] || (inM[g] = G.mesh(join(...[-1, 1].flatMap(s => [-1, 1].flatMap(t => [crate(.009, (GM - g) / 2, GH / 2, RUB, [s * (L + .006), t * (g + GM) / 2, GH / 2]), crate(.0095, (GM - g) / 2 + .0008, .003, CHROME, [s * (L + .006), t * (g + GM) / 2, GH + .003])])))));
  const hideM = G.mesh(join(...[-1, 1].flatMap(s => [crate(L + RT, RT / 2, (TOP + .07) / 2, [0, 0, 0, 1], [0, s * (W + RT / 2), (TOP - .07) / 2]), crate(.009, GM, (.09 - GH) / 2, [0, 0, 0, 1], [s * (L + .009), 0, (GH + .09) / 2]), ...[-1, 1].map(t => crate(RT / 2, (W + RT - GM) / 2, (TOP + .07) / 2, [0, 0, 0, 1], [s * (L + RT / 2), t * (GM + W + RT) / 2, (TOP - .07) / 2]))])));
  // ---- the game
  const TAU = Math.PI * 2, KS = 420, KD = 24, on = () => U && U.on(), CK = () => CHL[on() ? U.ch() : 1], bkey = () => 'foosball-best-' + (odd() ? U.run + '-' : '') + (on() ? U.challenge : 'normal'), best = () => +keep.get(bkey()) || 0;
  /* a rod belongs to t (it can change sides in Turncoats); mine(t): that player's rods, from their own goal forward */
  const mine = t => S.r.filter(r => r.t === t).sort((a, b) => (a.x - b.x) * (t ? -1 : 1)), dirOf = t => t ? -1 : 1, menY = r => MEN[r.k].map(y => y + r.s), les = () => on() && U.lesson() ? S.feed : '';
  const newBall = () => ({ x: 0, y: 0, vx: 0, vy: 0, z: BR, q: [0, 0, 0, 1], on: 0, pk: 0, sv: 0, ss: 0, by: -1, hp: 1, st: 0, hold: null, free: 0, gone: 0, look: 0, ax: 9, jam: 0 });
  const fresh = () => { const b = newBall(), so = U.mode === 'solo'; return { b, bs: [b], r: RX.map((x, i) => ({ i, x, t: SIDE[i], k: KIND[i], s: 0, ts: 0, vs: 0, vmax: 2, a: 0, w: 0, lift: 0, j: -1, cool: 0, loyal: 0, sv: 0, dj: -1, dt: 0, kb: null, wav: 0, wto: 0, err: 0, nt: 0, off: false, aim: 0, pass: 0, pw: 0, wt: 0, sl: 0, fl: 0, to: 0 })),
    score: md() === 'turn' ? [3, 3] : [0, 0], phase: 'idle', t: 0, sv: 0, cur: [0, 0], pick: [-1, -1], act: [3, 3], lit: [0, 0], kl: [0, 0], bead: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], conf: [], slow: 0, cl: CK(), ck: on() ? U.challenge : 'normal', solo: so && !odd(), one: so && odd(), n: 0, kicked: 0, best: best(), hits: 0, last: -1, by: -1, big: 0,
    lives: 5, count: 0, run: 0, top: 0, tries: 0, ps: null, feed: '', mess: [], clock: CLOCK, kn: 0, tilt: [0, 0], wave: 0, wv: 0, caught: 0, wt: -9, hard: 0, saves: 0, corner: 0 }; };
  S = fresh(); serve(R() < .5 ? 0 : 1, 1); let time = 0, beat = 0, dropT = 99, flash = 0, net = 0, inT = 0, far = null, own = 0;
  const human = t => on() && (U.net ? t === 0 : U.mode === 'two' || t === 0), comp = t => !on() ? LV.auto : U.mode === 'cpu' && t === 1 ? LV[U.level] : S.one && t === 1 ? LV.spar : null, name = i => U.who[i] ? U.who[i].name : i ? 'The other side' : 'You', two = () => U.mode === 'two' && !U.net;
  const chTag = () => S.ck === 'normal' ? '' : CHN[CHL.indexOf(S.cl)] || '';
  const count1 = n => ({ turn: n === 1 ? 'One rod turned' : `${n} rods turned`, egg: n === 1 ? 'One broke on their half' : `${n} broke on their half` })[md()] || (n === 1 ? 'One goal' : `${n} goals`);
  function bar() {
    if (!on()) return; const tag = chTag(), m = md(), dots = `${'●'.repeat(Math.max(0, S.lives))}${'○'.repeat(5 - Math.max(0, S.lives))}`, tg = (s, i = 0) => [s, i ? '' : tag].filter(Boolean).join(' · ');
    if (S.one) U.bar([{ name: U.modeName(), big: U.free ? S.run : S.count, small: tg(U.free ? `Longest run ${S.top}` : `${dots} · best ${Math.max(S.best, S.count)}`) }]);
    else if (S.solo && U.free) U.bar([{ name: les() === 'save' ? 'Saves' : 'Goals', big: les() === 'save' ? S.saves : S.score[0], small: tg(U.lesson() ? 'Lesson' : `of ${S.tries} · ${S.run} in a row, longest ${S.top}`) }]);
    else if (S.solo) U.bar([{ name: U.who[0].name, big: S.score[0], small: (S.phase === 'over' ? 'Done' : `Ball ${clamp(S.n, 1, BALLS)} of ${BALLS}`) + (S.best ? ` · best ${S.best}` : '') + (tag ? ' · ' + tag : '') }]);
    else U.bar([0, 1].map(i => ({ name: U.who[i].name, big: S.score[i], small: m ? tg(m === 'turn' ? (i ? 'rods of six' : S.clock > 0 ? `${Math.ceil(S.clock)} s left` : 'Next rod wins') : `First to ${GOAL[m]}`, i) : [city(i), i === 0 ? tag : U.who[i].cpu ? CHN[['easy', 'normal', 'hard'].indexOf(U.who[i].cpu)] : ''].filter(Boolean).join(' · ') })));
    const up = U.up; U.hint(S.hits > 8 || S.phase === 'over' || U.lesson() ? '' : m === 'turn' && !U.touch && !two() ? 'Shoot at their men: a rod hit twice joins you. Kick the ball back and yours stay loyal. ↑ ↓ slide, Space shoots, X passes.' : two() ? (U.touch ? (up ? 'Each of you drags on your own half to slide your men; flick toward the other goal or tap to shoot.' : 'Each of you drags on your own side; flick toward the other goal or tap to shoot.') : 'Player 1: W S slide, F shoots, G passes. Player 2: ↑ ↓ slide, K shoots, L passes.') : U.touch ? (up ? 'Drag left and right to slide your men. Flick up or tap to shoot, a gentle flick passes.' : 'Drag up and down to slide your men. Flick right or tap to shoot, a gentle flick passes.') : up ? '← → slide your men, Space shoots, X passes, hold Z to lift. Or the mouse: move, and click to shoot.' : '↑ ↓ slide your men, Space shoots, X passes, hold Z to lift. Or the mouse: move, and click to shoot.');
  }
  const OPEN = { turn: 'Take all six rods', egg: 'Handle with care', rush: 'First to 12', sea: 'Hold on tight', honey: 'Four beats, then it slips' };
  function start() { if (mkey !== TM) meshes(); S = fresh(); if (S.solo) { for (const r of S.r) r.off = !(r.i === 5 || r.i === 7 || r.i === 6 && U.ch() >= 2); S.n = 0; nextBall(); } else serve(R() < .5 ? 0 : 1, 1); U.layout(); bar(); rodBtns(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(S.solo ? (U.free ? 'Shoot past the goalie' : `${BALLS} balls`) : OPEN[md()] || `First to ${WIN}`, 1300); }
  function stop() { S = fresh(); held.clear(); down.clear(); far = null; if (mkey !== TM) meshes(); serve(0, 1); rodBtns(); }
  const state = () => ({ who: U.who.map(w => w.name), score: S.score.slice(), phase: S.phase === 'over' ? 'over' : 'play', th: TH, tm: TM });
  function load(m) { if (typeof m.th === 'string' && THEMES.some(t => t.id === m.th)) { TH = m.th; tex(TH); } if (MATCH[m.tm | 0]) TM = m.tm | 0; if (mkey !== TM + 9) meshes(); U.who = [U.who[1], U.who[0]]; const was = S.score.slice(); S.score = [(m.score || [])[1] | 0, (m.score || [])[0] | 0].map(v => clamp(v, 0, WIN)); S.cl = CHL[U.ch()]; S.ck = U.challenge; if (S.phase === 'idle') S.phase = 'play'; bar(); rodBtns();
    if (m.phase === 'over') { S.phase = 'over'; U.say(S.score[0] > S.score[1] ? 'You won' : `${U.who[1].name} won`, 3000, true); } else if (S.score[0] + S.score[1] > was[0] + was[1]) goalFx(S.score[0] > was[0] ? 0 : 1, true); }
  // the ball comes in through the hole in the side rail at midfield, on the side of the team that serves
  function serve(t, quick, b = S.b) { const s = t ? 1 : -1; Object.assign(b, { x: rr(-.012, .012), y: s * (W + RT / 2), vx: rr(-.12, .12) * (S.cl.sp || 1), vy: -s * rr(.45, .75), z: TOP, on: 1, pk: 0, q: [0, 0, 0, 1], sv: quick ? .2 : .001, ss: t, by: -1, hp: 1, st: 0, hold: null, gone: 0, slow: 0, jam: 0 }); if (b === S.b && md() !== 'rush' || S.phase === 'idle') { S.phase = 'serve'; S.t = 0; S.sv = t; S.last = -1; S.by = -1; S.ps = null; } snd.noise(.10, 380, .35, { type: 'lowpass', at: .05 }); }
  function dropIn(b, dt) { b.sv += dt; const s = b.ss ? 1 : -1, k = clamp(b.sv / .4, 0, 1); b.y = mix(s * (W + RT / 2), s * (W - BR - .003), k); b.z = TOP - (TOP - BR) * k * k; if (k >= 1) { b.sv = 0; b.z = BR; snd.noise(.10, 900, .05); if (S.phase === 'serve') { S.phase = 'play'; S.t = 0; } } }
  /* shooting practice: a ball at your attack. In the lesson, whatever the step needs, with only the rods it's about */
  const LROD = { line: [5], shoot: [5], aim: [5, 7], wind: [5], pass: [3, 5], save: [0, 1] };
  function nextBall() {
    const b = S.b, f = les(), q = { x: RX[5] + .036, y: 0, vx: 0, vy: 0, z: BR, on: 1, pk: 0, sv: 0, by: -1 }; S.n++; if (S.n > BALLS && !U.free) return over(); if (f) for (const r of S.r) r.off = !LROD[f].includes(r.i); S.ps = null; S.caught = S.hard = 0;
    if (f === 'save') { const v = rr(.9, 1.2), y = rr(-.2, .2), ty = rr(-1, 1) * S.cl.g * .75; Object.assign(q, { x: .12, y, vx: -v, vy: (ty - y) / (L + .12) * v }); } else if (f === 'pass') { q.x = RX[3] + .036; q.y = rr(-.07, .07); } else if (f) q.y = f === 'aim' ? rr(-.01, .01) : clamp(S.cur[0] > 0 ? rr(-.24, -.12) : rr(.12, .24), -.24, .24) * (f === 'line' ? 1 : .5);
    else Object.assign(q, { x: RX[5] + rr(.03, .05), y: rr(-.22, .22), vx: rr(-.03, .02), vy: rr(-.22, .22) * (S.cl.sp || 1) }); Object.assign(b, q); S.phase = 'play'; S.t = 0; S.kicked = 0; S.last = -1; bar();
  }
  function miss(why) { S.phase = 'miss'; S.t = 0; S.tries++; S.run = 0; bar(); if (why && (U.free || S.n < BALLS)) U.say(why, 700); }
  function over() {
    S.phase = 'over'; S.t = 0; const n = S.one ? S.count : S.score[0]; if ((S.solo || S.one) && n > S.best) { S.best = n; keep.set(bkey(), n); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    U.say(S.one ? count1(n) : S.solo ? `${n} of ${BALLS}` : won(S.score), 2600, true); setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 2200);
  }
  /** puts one of the rod's men where y is, if it can reach */
  function align(r, y) { const T = TRAV[r.k], h = MEN[r.k]; let bj = -1, bd = 9; h.forEach((m, j) => { const d = Math.abs(clamp(y - m, -T, T) + m - y) - (j === r.j ? .012 : 0); if (d < bd) { bd = d; bj = j; } }); r.j = bj; return clamp(y - h[bj], -T, T); }
  function kick(r, w, quiet) { if (r.off || r.cool > 0 || r.fl > 0) return; r.w = Math.max(r.w, w); r.cool = .16; r.lift = 0; const d = dirOf(r.t); for (const q of mine(r.t)) if ((q.x - r.x) * d > .01) q.lift = Math.max(q.lift, w > 30 ? .34 : .5); if (!quiet && w > 46) snd.noise(.05, 1400, .16, { to: 500 }); if (U.net && !U.guest) net = 0; }
  function liftR(r, t) { if (!r.off && r.cool <= .1) r.lift = Math.max(r.lift, t); }
  /** a player's shot. sl: the slant (across over along), or 2 and -2 for that corner of the goal; from lifted men it is a hard one; a pass
      goes softly to the player's next rod, whose men let it under and then stop it */
  function fire(r, w, sl = 0, pass) {
    if (r.off || r.fl > 0 || r.cool > 0) return; const wound = !pass && r.a < -.8; if (wound) w = Math.max(w * 1.3, 62); w = clamp(w, 14, 78); const g = !(r.cool > 0) && r.dt > 0 ? S.bs.find(b => Math.abs(b.x - r.x) < .06 && Math.abs(MEN[r.k][r.dj] + r.s - b.y) < .024) : null; kick(r, w); r.kb = g || null; r.sl = sl; r.hd = wound; r.pw = wound ? .1 : 0; r.wt = w; S.ps = null;
    if (pass) { const l = mine(r.t), q = l[l.indexOf(r) + 1]; if (q && !q.off) S.ps = { r: q, from: r, t: 0 }; } const b = S.bs.find(b => b.hold && b.hold.r === r); if (b) launch(b, r, w);
  }
  /** how far across a ball should go for each step along: toward a corner, or as it was flicked */
  const slope = (b, r) => Math.abs(r.sl) >= 2 ? clamp((Math.sign(r.sl) * (S.cl.g - BR - .013) - b.y) / Math.max(.1, Math.abs(dirOf(r.t) * L - b.x)), -.6, .6) : r.sl;
  function launch(b, r, w) { const v = w * .096 * S.cl.sp, d = dirOf(r.t); b.hold = null; b.free = .3; b.fr = r; b.vx = d * v; b.vy = slope(b, r) * v + (r.sl ? 0 : r.vs * .2); r.sl = 0; b.by = S.by = r.t; S.last = r.i; S.hits++; snd.noise(.22, 900, .10, { to: 300, q: 2 }); snd.tone(.2, 587, .06, { to: 280, type: 'triangle' }); }
  // ---- what the odd games add
  const says = i => i === 0 && (S.one || U.who[0].you) ? 'You score' : S.one ? 'They score' : `${U.who[i].cpu ? 'The computer' : U.who[i].name} scores`, half = i => S.one || U.mode === 'cpu' ? (i ? 'their half' : 'your half') : `${U.who[i].name}’s half`;
  function point(i, msg) { if (S.phase === 'over') return; if (S.one) { if (i === 0) { S.count++; S.run++; S.top = Math.max(S.top, S.run); } else { S.run = 0; if (!U.free) S.lives--; } } else if (md() !== 'turn') S.score[i]++; if (msg) U.say(msg, 1300, false); bar(); }
  const ended = () => odd() && (S.one ? S.lives <= 0 : S.score.some(v => v >= GOAL[md()]));
  /* Turncoats: a rod spins round and comes out in the other jersey */
  const KNAME = { d: 'defense', m: 'midfield', a: 'attack' }, held6 = t => S.r.filter(r => r.k !== 'g' && (r.fl > 0 ? r.to : r.t) === t).length;
  function flip(r, t, quiet) { if (r.fl > 0 || r.t === t) return; r.to = t; r.fl = .5; r.cool = .55; r.w = 0; snd.noise(.22, 700, .45, { to: 2200, q: 1.5 }); [0, 5, 9].forEach((n, k) => snd.tone(.10, (t ? 330 : 494) * Math.pow(2, n / 12), .10, { at: .08 + k * .09, type: 'triangle' })); if (!on() || quiet) return; if (!S.one) S.score = [held6(0), held6(1)]; point(t, `The ${KNAME[r.k]} rod joins ${t === 0 && (S.one || U.who[0].you) ? 'you' : S.one ? 'them' : U.who[t].cpu ? 'the computer' : U.who[t].name}`); }
  /* Egg: every knock costs it something, a hard one more */
  function crack(b, v, wall) { if (md() !== 'egg' || !b.on || b.pk || S.phase !== 'play') return; b.hp -= .016 * Math.pow(v, 1.25) * (wall ? .6 : 1); const st = clamp(Math.floor((1 - b.hp) * 4), 0, 3); if (st > b.st) { b.st = st; [0, .03, .05].forEach(at => snd.noise(.16, 3200, .02, { at, q: 3 })); } if (b.hp <= 0) broke(b); }
  function broke(b) { const i = b.x < 0 ? 1 : 0; S.mess.push({ x: b.x, y: b.y, a: R() * 6.28, m: S.mess.length % 3, t: 0 }); if (S.mess.length > 7) S.mess.shift(); b.on = 0; S.phase = 'goal'; S.t = 0; S.gi = i; S.lit[i ? 0 : 1] = .6; snd.noise(.4, 1800, .10, { to: 500, q: .8 }); snd.noise(.35, 420, .28, { to: 160, type: 'lowpass', at: .03 }); point(i, `It broke on ${half(i ? 0 : 1)}`); }
  /* Honey boots: whoever the ball reaches has it, for four beats */
  function stick(b, r, j, fy) { b.hold = { r, j, y: clamp(b.y - fy, -.010, .010), n: 4, go: rr(.5, 1.7), ph: R() * 6.28 }; b.vx = b.vy = 0; b.by = S.by = r.t; S.last = r.i; S.hits++; S.kl[r.t] = 1; r.lift = 0; snd.noise(.22, 500, .14, { to: 1100, q: 2.5 }); }
  function carry(b, h) { const H = b.hold, r = H.r, k = Math.min(1, h * 34), tx = r.x + dirOf(r.t) * (FX + BR + .003), ty = MEN[r.k][H.j] + r.s + H.y, px = b.x, py = b.y; if (r.fl > 0) { b.hold = null; return; } b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.q = qTurn(b.q, [-(b.y - py) / h / BR, (b.x - px) / h / BR, 0], h); }
  function onBeat() {
    S.kn++; const m = md(); if (S.phase !== 'play') return; if (m === 'egg') { S.b.hp -= .006; if (S.b.on && !S.b.pk && S.b.hp <= 0) broke(S.b); }
    if (m === 'rush' && S.kn % 8 === 0 && S.bs.length < 4) { const b = newBall(); b.look = S.bs.length; S.bs.push(b); serve(S.kn / 8 % 2, 0, b); U.say(['', '', 'Two balls', 'Three balls', 'Four balls'][S.bs.length], 900); }
    if (m === 'sea' && S.kn % 26 === 0) wave(); if (m === 'honey') for (const b of S.bs) if (b.hold) { snd.tone(.10, 330 + 60 * (4 - b.hold.n), .06, { type: 'triangle' }); if (--b.hold.n <= 0) { const r = b.hold.r, d = dirOf(r.t); b.hold = null; b.free = .6; b.fr = r; b.vx = -d * rr(.5, 1.1); b.vy = rr(-.5, .5); snd.noise(.2, 900, .16, { to: 300, q: 2 }); U.say('Too long. It slipped off', 900); } }
  }
  function wave() { if (md() !== 'sea' || S.wv > 0) return; S.wave = S.tilt[0] > 0 ? -1 : 1; S.wv = 2.8; U.say('Big wave', 900); snd.noise(.4, 300, 1.8, { to: 900, type: 'lowpass' }); }
  function sway(dt) { if (md() !== 'sea') { S.tilt[0] = S.tilt[1] = 0; return; } S.wv = Math.max(0, S.wv - dt); const t = time, x = S.wv > 0 ? S.wave * 1.9 : Math.sin(t * .92) * .85 + Math.sin(t * .53 + 1) * .4, y = Math.sin(t * .71 + 2) * .6, k = 1 - Math.exp(-dt * 2.6); S.tilt[0] = mix(S.tilt[0], x, k); S.tilt[1] = mix(S.tilt[1], y, k); }
  // ---- the physics, in small steps: rods first, then the ball against the men, the rails and the goals
  const hitFx = (x, y, k, t) => { S.kl[t] = Math.max(S.kl[t], .3 + .7 * k); };
  function rods(h) {
    for (const r of S.r) {
      if (r.fl > 0) { const was = r.fl; r.fl -= h; r.a += TAU * 4 * h; if (was > .25 && r.fl <= .25) { r.t = r.to; r.j = -1; r.sl = 0; S.pick[0] = S.pick[1] = -1; rodBtns(); } if (r.fl <= 0) { r.a = r.w = r.lift = 0; r.fl = r.wav = 0; r.loyal = 2.5; } continue; }
      const d = r.ts - r.s, st = clamp(d, -r.vmax * h, r.vmax * h); r.vs = st / h; r.s += st; r.sv = mix(r.sv, r.vs, 1 - Math.exp(-h * 70)); r.cool -= h; r.lift -= h; r.loyal -= h; r.wav -= h; if (r.cool < -.06) r.sl = 0;
      const rest = Math.round(r.a / TAU) * TAU + (r.off ? -1.5 : r.lift > 0 ? -1.45 : 0) + (r.lean || 0); if (r.pw > 0) { r.pw -= h; if (r.a - Math.round(r.a / TAU) * TAU < .2) r.w = Math.max(r.w, r.wt); else r.pw = 0; } r.w += (-KS * (r.a - rest) - KD * r.w) * h; r.a += r.w * h; }
  }
  /** a pass: the next rod's men come down behind the ball once it's in front of them, and it stops there */
  function trap(h) { const p = S.ps, b = S.b; if (!p) return; p.t += h; const q = p.r, d = dirOf(q.t), rel = (b.x - q.x) * d; if (p.t > 1.3 || b.pk || !b.on || rel > .12 || q.off) { S.ps = null; return; } if (rel < .020 || b.vx * d > 3.6 || !menY(q).some(y => Math.abs(y - b.y) < .055)) return;
    q.lift = Math.min(q.lift, 0); b.vx = (q.x + d * .034 - b.x) * 24; b.vy *= Math.exp(-h * 40); if (Math.abs(b.vx) < .12 && Math.abs(b.vy) < .06) { S.ps = null; S.caught++; S.kicked = 0; b.vx = b.vy = 0; b.by = q.t; snd.noise(.10, 600, .05); } }
  /* a slow ball at the feet of a person's man goes along when he slides, if not too fast: that's how you get it round the goalie */
  const person = t => on() && !comp(t) && !(S.solo && t === 1);
  function dribble(h, b) {
    for (const r of S.r) { if (!person(r.t) || r.off || r.fl > 0 || r.cool > 0 || r.lift > 0 || Math.abs(r.w) > 4) continue; const d = dirOf(r.t), rel = (b.x - r.x) * d; if (rel < .018 || rel > .056 || Math.abs(b.vx) > .8) continue; const j = MEN[r.k].findIndex(y => Math.abs(y + r.s - b.y) < .024); if (j < 0 || Math.abs(b.vy - r.sv) > 1.5 || Math.abs(r.sv) > 1.7) continue;
      r.dj = j; r.dt = .05; b.vx = mix(b.vx, (r.x + d * .031 - b.x) * 9, 1 - Math.exp(-h * 14)); b.vy = mix(b.vy, r.sv + (MEN[r.k][j] + r.s - b.y) * 22, 1 - Math.exp(-h * 70)); return; }
  }
  function ball(h, b) {
    const cl = S.cl, top = 6.5 * cl.sp, g = cl.g, m = md(); if (!b.on || b.sv) return; b.free -= h; if (b.hold) return carry(b, h); if (!b.pk) dribble(h, b); b.x += b.vx * h; b.y += b.vy * h;
    const sp = Math.hypot(b.vx, b.vy); if (sp > 1e-4) { const f = Math.max(0, sp - h * .09) / sp * Math.exp(-h * .32); b.vx *= f; b.vy *= f; } if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; }
    b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], h);
    if (m === 'sea' && !b.pk) { b.vx += S.tilt[0] * 1.05 * h; b.vy += S.tilt[1] * .75 * h; } if (m === 'egg' && !b.pk && sp > .15) { const c = Math.sin(time * 5 + b.x * 9) * .75 * h; b.vx -= b.vy * c; b.vy += b.vx * c; }   /* an egg doesn't roll straight */
    if (b.pk) { b.vx *= Math.exp(-h * 6); b.vy *= Math.exp(-h * 6); const s = Math.sign(b.x); if (Math.abs(b.x) > L + .108 - BR) { b.x = s * (L + .108 - BR); b.vx = 0; } b.y = clamp(b.y, -g + BR, g - BR); b.z = Math.max(-.039 + BR, b.z - h * (Math.abs(b.x) > L + .02 ? .5 : 0)); return; }
    // the sloped edges and corners push it back into play
    const ax = Math.abs(b.x), ay = Math.abs(b.y); if (ay > W - .028) b.vy -= Math.sign(b.y) * .55 * h; if (ax > L - .03 && ay > g + .012) b.vx -= Math.sign(b.x) * .55 * h; if (ax > L - .045 && ay > W - .045) { b.vx -= Math.sign(b.x) * 1.4 * h; b.vy -= Math.sign(b.y) * 1.4 * h; }
    if (ay > W - BR) { b.y = Math.sign(b.y) * (W - BR); if (b.vy * b.y > 0) { const k = Math.abs(b.vy); b.vy *= -.72; thud(k); crack(b, k, 1); } }
    if (ax > L - BR) { const s = Math.sign(b.x);
      if (ay < g) { if (ay > g - BR) { const py = Math.sign(b.y) * g, dx = b.x - s * L, dy = b.y - py, d = Math.hypot(dx, dy); if (d < BR && d > 1e-6 && ax < L + BR) { const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = s * L + nx * BR; b.y = py + ny * BR; if (v < 0) { b.vx -= 1.7 * v * nx; b.vy -= 1.7 * v * ny; thud(-v); crack(b, -v, 1); } } } if (b.on && Math.abs(b.x) > L + BR * .6) { b.pk = 1; scored(s > 0 ? 0 : 1, false, b); } }
      else { b.x = s * (L - BR); if (b.vx * s > 0) { const k = Math.abs(b.vx); b.vx *= -.7; thud(k); crack(b, k, 1); } } }
    for (const r of S.r) {
      if (r.fl > 0 || b.free > 0 && b.fr === r) continue; const c = Math.cos(r.a); if (c < .06 || RZ - HL * c > BR * 1.65) continue; const sn = Math.sin(r.a), dir = dirOf(r.t), d = Math.min((RZ - BR) / c, HL), fx = r.x + dir * d * sn;
      if (Math.abs(b.x - fx) > FX + BR + .003) continue; const vfx = dir * d * r.w * c, vfy = r.vs;
      for (let j = 0; j < MEN[r.k].length; j++) { const fy = MEN[r.k][j] + r.s, py = clamp(b.y, fy - FY, fy + FY), px = clamp(b.x, fx - FX, fx + FX); let ex = b.x - px, ey = b.y - py, dd = Math.hypot(ex, ey), nx, ny, pen; if (dd >= BR) continue;
        if (dd < 1e-6) { nx = Math.sign(b.x - fx) || Math.sign(vfx) || dir; ny = 0; pen = FX + BR - Math.abs(b.x - fx); } else { nx = ex / dd; ny = ey / dd; pen = BR - dd; }
        b.x += nx * pen; b.y += ny * pen; const rx = b.vx - vfx, ry = b.vy - vfy, v = rx * nx + ry * ny; if (v >= 0) continue; if (m === 'honey' && -v < 2.8 && Math.abs(r.w) < 14 && S.phase === 'play') { stick(b, r, j, fy); return; }
        const e = .5 + .15 * clamp(-v / 3, 0, 1); b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; const tx = -ny, ty = nx, vt = (b.vx - vfx) * tx + (b.vy - vfy) * ty; b.vx -= .22 * vt * tx; b.vy -= .22 * vt * ty; if (Math.abs(ny) > .9) b.vx += dir * .3 * Math.min(1, -v);   /* a boot is round: from the side the ball squirts out in front of it */
        if ((b.vx * dir) > .8 && beat > .5 && Math.abs(r.w) > 20) { b.vx *= 1.12; b.vy *= 1.12; }
        b.vx *= Math.abs(vfx) > .3 ? cl.sp : 1; if (r.sl && Math.abs(r.w) > 10 && b.vx * dir > .5) { b.vy = slope(b, r) * Math.abs(b.vx); if (Math.abs(r.sl) >= 2) S.corner++; r.sl = 0; } if (r.hd && Math.abs(r.w) > 26) { S.hard++; r.hd = false; } touch(r, clamp(-v / 3.5, 0, 1), b, -v); if (!b.on || r.fl > 0) return; }
    }
  }
  /* two balls that meet */
  function knock() { for (let i = 0; i < S.bs.length; i++) for (let j = 0; j < i; j++) { const a = S.bs[i], b = S.bs[j]; if (!a.on || !b.on || a.sv || b.sv || a.pk || b.pk) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d >= BR * 2 || d < 1e-6) continue; const nx = dx / d, ny = dy / d, p = BR - d / 2, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x += nx * p; a.y += ny * p; b.x -= nx * p; b.y -= ny * p; if (v < 0) { const e = -v * .95; a.vx += e * nx; a.vy += e * ny; b.vx -= e * nx; b.vy -= e * ny; if (-v > .4) snd.tone(clamp(-v * .05, .02, .16), 1046, .04, { to: 700, type: 'triangle' }); } } }
  function touch(r, k, b, v) {
    const was = b.by; S.last = r.i; S.by = b.by = r.t; S.hits++; if (S.hits === 9) bar(); if (S.solo && r.t === 0 && Math.abs(r.w) > 10) S.kicked = Math.max(S.kicked, .001); hitFx(0, 0, k, r.t); if (S.ps && r !== S.ps.from && r !== S.ps.r) S.ps = null;
    if (k > .03) { snd.noise(.32 * k + .05, 2300, .045, { q: 1.3 }); snd.tone(.22 * k + .02, [587, 659, 784, 880][r.i % 4], .06, { to: 300, type: 'triangle' }); }
    crack(b, v); if (md() === 'turn' && S.phase === 'play' && was >= 0 && was !== r.t && r.k !== 'g' && v > 1.15 && Math.abs(r.w) < 18) { if (!(r.loyal > 0) && !(r.fl > 0) && time - S.wt > 1.7) { S.wt = time; if (r.wav > 0 && r.wto === was) flip(r, was); else { r.wav = held6(r.t) > 2 ? 7 : 3.5; r.wto = was; r.loyal = .5; snd.tone(.10, 392, .10, { to: 520, type: 'triangle' }); if (on()) U.say(`The ${KNAME[r.k]} rod wavers`, 800); } } b.by = -1; }
  }
  function thud(k) { k = clamp(k / 3, 0, 1); if (k > .04) { snd.noise(.2 * k + .03, 700, .06, { q: 1 }); snd.tone(.12 * k, 196, .07, { type: 'triangle' }); } }
  // ---- goals, and the moment on a drop
  function scored(i, far, b = S.b) {
    if (U.guest) return; if (md() === 'rush') { b.gone = .9; goalFx(i, 0, says(i)); point(i); if (ended()) over(); return; } if (S.phase !== 'play') return; S.phase = 'goal'; S.t = 0; S.gi = i; if (!on()) { goalFx(i); return; }
    if (S.solo) { S.tries++; if (i === 0) { S.score[0]++; S.run++; S.top = Math.max(S.top, S.run); if (S.caught) S.passed = 1; } else S.run = 0; bar(); goalFx(i, 0, les() === 'save' ? 'It got past you' : null); return; }
    if (odd()) { if (md() === 'turn') { const q = S.r.filter(r => r.t !== i && r.k !== 'g' && !(r.fl > 0)).sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0]; goalFx(i, 0, ''); if (q) flip(q, i); } else { goalFx(i, 0, says(i)); point(i); } return; }
    S.score[i]++; goalFx(i); bar(); if (U.net && o.send) { o.send({ k: 'state', st: state() }); net = 0; }
  }
  function goalFx(i, far, msg) {
    const e = i ? 0 : 1, big = dropT < 3.2; S.lit[e] = 1; flash = big ? 1.6 : 1; S.gi = i; S.big = big; snd.noise(.45, 520, .32, { to: 140, type: 'lowpass' }); [0, .06, .11, .19].forEach((at, k) => snd.noise(.12 - k * .02, 1500 - k * 200, .04, { at: .12 + at, q: 2 }));
    [0, 4, 7, 12].forEach((n, k) => snd.tone(.13, (i ? 392 : 523) * Math.pow(2, n / 12), .22, { at: .30 + k * .07, type: 'triangle' })); if (on() && U.touch && navigator.vibrate) navigator.vibrate(big ? [40, 60, 40] : 40);
    if (big) { for (const r of S.r) if (r.t === i && !r.off) r.w += 70 + R() * 20; const gx = e ? L + .05 : -L - .05; for (let k = 0; k < 70; k++) { const a = R() * TAU, v = rr(.4, 1.5); S.conf.push({ p: [gx, rr(-.08, .08), .05], v: [-Math.sign(gx) * rr(.2, 1.4) + Math.cos(a) * .3, Math.sin(a) * v, rr(1.2, 2.6)], q: qAxis(R(), R(), R(), R() * 6), w: [rr(-14, 14), rr(-14, 14), rr(-14, 14)], c: k % 3 ? TEAMS[tof(i)][1].slice(0, 3) : CONF[k % 2], t: 0 }); } }
    if (!on() || msg === '') return; const n = U.who[i]; if (msg) U.say(msg + (big && i === 0 ? ', on the drop!' : ''), 1100, false); else if (S.solo) U.say(i === 0 ? (big ? 'Goal, on the drop!' : 'Goal!') : 'Own goal', 1100, i === 0);
    else if (S.score[i] < WIN) U.say((n.you ? 'Goal!' : n.cpu ? 'The computer scores' : `${n.name} scores`) + (big ? (n.you ? ' On the drop!' : ', on the drop') : ''), 1300, n.you || big);
  }
  // ---- the computer: lines a man up where the ball will come, shoots when it is in front of one, on Pro passes from midfield first
  function predict(r, b = S.b) { let y = b.y; if (Math.abs(b.vx) > .05 && (r.x - b.x) * b.vx > 0) { y = b.y + b.vy * Math.min((r.x - b.x) / b.vx, 1.2); const H = W - BR; for (let k = 0; k < 4 && Math.abs(y) > H; k++) y = Math.sign(y) * 2 * H - y; } return y; }
  /** with more than one ball about: the one this rod should mind */
  function near(r) { if (S.bs.length < 2) return S.b; let out = S.b, bs = 99; const d = dirOf(r.t); for (const b of S.bs) { if (!b.on || b.pk || b.sv) continue; const rel = (b.x - r.x) * d, v = (rel > -.03 ? rel : .4 - rel) - (b.vx * d < -.3 && rel > 0 ? .15 : 0); if (v < bs) { bs = v; out = b; } } return out; }
  /* with several balls about, the computer minds one at a time, the one nearest its goal, as a person has to */
  function mind(t) { if (S.bs.length < 2) return null; const d = dirOf(t); return S.bs.reduce((a, b) => !b.on || b.pk || b.sv ? a : !a || b.x * d + b.vx * d * .15 < a.x * d + a.vx * d * .15 ? b : a, null); }
  function think(t, cfg, dt) {
    const main = mind(t);
    const dir = dirOf(t), ai = on() ? S.cl.ai : 1, foe = S.r[t ? 0 : 7], g = S.cl.g;
    for (const r of mine(t)) { if (r.off || r.fl > 0) continue; r.vmax = cfg.v * ai * (S.bs.length > 1 ? .45 : 1); r.nt -= dt; if (r.nt <= 0) { r.nt = cfg.see / ai * rr(.7, 1.3); r.err = rr(-1, 1) * cfg.err / ai; r.pick = R(); }
      const b = near(r), live = b.on && !b.pk && !b.sv && S.phase === 'play', rel = (b.x - r.x) * dir, H = b.hold; let want = predict(r, main || b);
      if (H && H.r.t === t) { if (H.r !== r) continue;   /* it has the honey ball: slides about with it, then picks the corner the goalie has left */
        H.go -= dt * ai; r.vmax = cfg.v * ai * .8; const y = clamp(Math.sin(time * 2.1 + H.ph) * .16 * (1 - r.x * dir * .4), -.2, .2); r.ts = clamp(y - MEN[r.k][H.j], -TRAV[r.k], TRAV[r.k]); if ((H.go <= 0 || H.n <= 1) && r.cool <= 0) { const side = MEN.g.map(q => q + foe.s).reduce((a, q) => Math.abs(q) < Math.abs(a) ? q : a, 9) > 0 ? -1 : 1; fire(r, cfg.kick * rr(.9, 1.1), r.pick < .25 + cfg.aim * .6 ? side * 2 : rr(-.12, .12)); } continue; }
      if (r.x * dir < -.2 && rel > .2) want = mix(want, b.y * .6, .35); if (r.k === 'g') want = clamp(want, -g * 1.1, g * 1.1);
      if (live && !H && rel > -.014 && rel < .058 && Math.abs(b.vx) < 2.2) {
        const gy = foe.s, aimY = (r.pick < cfg.aim ? (gy > 0 ? -1 : 1) * g * .55 : rr(-.3, .3) * g), off = clamp((aimY - b.y) / Math.max(.15, Math.abs(dir * L - b.x)) * .02, -.012, .012) * (cfg.aim > 0 ? 1 : 0);
        const pass = on() && S.cl.pass && r.k === 'm' && r.pick < .65, tgt = b.y - (pass ? 0 : off); want = tgt;
        const mj = menY(r).reduce((a, y) => Math.abs(y - b.y) < Math.abs(a - b.y) ? y : a, 9);
        if (Math.abs(mj - tgt) < .006 + Math.abs(r.err) * .5 && r.cool <= 0 && Math.abs(r.w) < 8) { if (pass) { kick(r, 20, true); r.pick = 1; } else kick(r, cfg.kick * rr(.88, 1.1) * (r.k === 'a' ? 1.08 : r.k === 'g' ? .9 : 1)); }
      }
      r.ts = align(r, want + r.err); }
  }
  /* shooting practice: the goalie sweeps across its goal, on Hard and Pro it watches the ball as well */
  function keeper(dt) { const r = S.r[7], ch = U.ch(); if (r.off) return; if (les()) { r.vmax = .6; r.ts = 0; return; } if (ch >= 2) return think(1, ch === 3 ? LV.hard : LV.normal, dt); r.vmax = .5 + ch * .35; r.ts = clamp(Math.sin(time * (1.1 + ch * .6)) * .13 + (ch ? (S.b.y - r.s) * .35 : 0), -TRAV.g, TRAV.g); }
  /** the rod that kicks for a player: the one nearest the ball in front of it, unless they picked one */
  function active(t) {
    const l = mine(t); if (S.pick[t] >= 0) return S.act[t] = Math.min(S.pick[t], l.length - 1); const dir = dirOf(t); let out = Math.min(S.act[t], l.length - 1), bs = 9;
    l.forEach((r, k) => { if (r.off || r.fl > 0) return; for (const b of S.bs) { if (!b.on || b.pk) continue; if (b.hold && b.hold.r === r) { bs = -1; out = k; continue; } const rel = (b.x - r.x) * dir, v = (rel >= -.02 ? rel : .3 - rel * 2) - (k === S.act[t] ? .03 : 0); if (v < bs) { bs = v; out = k; } } }); return S.act[t] = out;
  }
  /** can the rod that kicks reach a ball right now: its men light up, that's the moment */
  const reach = r => S.phase === 'play' && S.bs.some(b => { if (!b.on || b.pk || b.sv) return false; if (b.hold) return b.hold.r === r; const rel = (b.x - r.x) * dirOf(r.t); return rel > -.012 && rel < .062 && menY(r).some(y => Math.abs(y - b.y) < .024); });
  // ---- each frame
  const keys = [0, 0], kv = [0, 0], lh = [0, 0], lt = [0, 0], r3 = v => Math.round(v * 1000) / 1000, wrap = a => a - Math.round(a / TAU) * TAU;
  function steer(t, dt) {
    if (keys[t]) { kv[t] = Math.min(1, kv[t] + dt * 5); S.cur[t] = clamp(S.cur[t] + keys[t] * (.35 + .95 * kv[t]) * dt, -W + .02, W - .02); } else kv[t] = 0; const k = active(t), l = mine(t); lt[t] -= dt; if (lh[t] && l[k]) { liftR(l[k], .06); if (U.guest && o.send && lt[t] <= 0) { lt[t] = .3; o.send({ k: 'kick', r: k, lift: 1 }); } }
    for (const r of l) { if (r.off || r.fl > 0) continue; r.vmax = 5; const H = S.bs.find(b => b.hold && b.hold.r === r); r.dt -= dt; const j = H ? H.hold.j : r.dt > 0 ? r.dj : -1; if (j >= 0) r.j = j; r.ts = r.kb && r.cool > .04 ? clamp(r.kb.y - MEN[r.k][r.dj], -TRAV[r.k], TRAV[r.k]) : j >= 0 ? clamp(S.cur[t] - MEN[r.k][j], -TRAV[r.k], TRAV[r.k]) : align(r, r.k === 'g' && (U.ch() === 0 || U.mode === 'cpu' && U.level === 'easy') && S.b.vx * dirOf(t) < -.3 ? mix(S.cur[t], predict(r, near(r)), .75) : S.cur[t]); }
  }
  function drillTick(dt) {   // shooting practice, one ball after another
    const f = les(), b = S.b, v = Math.hypot(b.vx, b.vy); if (S.kicked) S.kicked += dt; if (f === 'save') { if (S.last >= 0 && S.r[S.last].t === 0 && S.t > .15) { S.saves++; miss('Saved'); } else if (S.t > 5) miss(''); return; }
    const rel = b.x - (f === 'pass' && !S.caught ? RX[3] : RX[5]); S.lost = !S.kicked && v < .08 && (rel > .056 || rel < .002) ? (S.lost || 0) + dt : 0; if (S.lost > 1.5) { S.lost = 0; return miss(''); }   /* rolled where no man can get at it */
    const back = b.x < (f === 'pass' && !S.caught ? RX[3] : RX[5]) - .035 && b.vx <= .05; if (back || S.kicked > 2.8 || S.kicked > .9 && v < .04 && !S.caught || !S.kicked && S.t > (f ? 60 : 9)) miss(S.kicked && !back ? 'Saved' : S.kicked ? 'Blocked' : 'Too slow');
  }
  function tick(dt, mu) {
    time += dt; beat = mu.kick || 0; if (mu.onDrop) dropT = 0; dropT += dt; flash = Math.max(0, flash - dt * .7); S.lit = S.lit.map(v => Math.max(0, v - dt * .6)); S.kl = S.kl.map(v => Math.max(0, v - dt * 2));
    for (const c of S.conf) { c.t += dt; c.v[2] -= 3 * dt; const f = Math.exp(-dt * 2.4); c.v[0] *= f; c.v[1] *= f; for (let k = 0; k < 3; k++) c.p[k] += c.v[k] * dt; if (c.p[2] < .004) { c.p[2] = .004; c.v = [0, 0, 0]; c.w = [0, 0, 0]; } c.q = qTurn(c.q, c.w, dt); } if (S.conf.length) S.conf = S.conf.filter(c => c.t < 5);
    if (U.open() && on()) return; if (U.guest) return guest(dt); own += dt; if (mu.onKick || own > .56) { own = 0; if (odd()) onBeat(); } if (mu.onDrop) wave(); sway(dt); for (const m of S.mess) m.t += dt;
    for (const t of [0, 1]) { const c = comp(t); if (S.solo && t === 1) keeper(dt); else if (c) think(t, c, dt); else if (!(U.net && t === 1) && human(t)) steer(t, dt); }
    for (const b of S.bs) if (b.sv) dropIn(b, dt);
    if (S.phase === 'goal') { S.t += dt; if (S.t > (on() ? (odd() ? 1.7 : 2.1) : 1.3)) { if (S.solo) nextBall(); else if (on() && (odd() ? ended() : S.score[S.gi] >= WIN)) over(); else serve(1 - S.gi); } }
    else if (S.phase === 'miss') { S.t += dt; if (S.t > .8) nextBall(); }
    else if (S.phase === 'play') {
      S.t += dt; for (const b of S.bs) { if (b.gone > 0 && (b.gone -= dt) <= 0) { b.gone = 0; serve(R() < .5 ? 0 : 1, 0, b); continue; } if (b.sv || b.hold || !b.on || b.pk) { b.slow = 0; continue; } if (Math.abs(b.x - b.ax) > .045) { b.ax = b.x; b.jam = 0; } else b.jam += dt; b.slow = Math.hypot(b.vx, b.vy) < .03 ? (b.slow || 0) + dt : 0; if (!S.solo && (b.slow > 3.2 || b.jam > 9)) serve(b.x < 0 ? 0 : 1, 0, b); }
      if (S.solo) drillTick(dt); if (md() === 'turn') turnTick(dt); }
    const n = Math.ceil(dt / .002), h = dt / n; for (let i = 0; i < n; i++) { rods(h); if (S.phase !== 'idle') { trap(h); for (const b of S.bs) ball(h, b); if (S.bs.length > 1) knock(); } } const b = S.b;
    if (U.net && o.send && (net -= dt) <= 0) { net = 1 / 15; o.send({ k: 'f', b: [b.x, b.y, b.vx, b.vy, b.z, b.pk ? 1 : 0].map(r3), s: S.r.map(r => r3(r.s)), a: S.r.map(r => r3(wrap(r.a))), w: S.r.map(r => Math.round(r.w)), ph: ['play', 'serve', 'goal', 'over', 'miss'].indexOf(S.phase), h: S.hits }); }
  }
  function turnTick(dt) {
    if (S.r.some(r => r.fl > 0)) return; if (ended()) return over(); if (S.one) { if (held6(0) >= 6) { for (const r of S.r) if (SIDE[r.i] === 1) flip(r, 1, true); U.say('All six. Back they go', 1300); } return; }
    const was = Math.ceil(S.clock); S.clock -= dt; if (Math.ceil(S.clock) !== was && S.clock > -1) bar(); if (S.clock <= 0 && S.score[0] !== S.score[1]) over();
  }
  // ---- a friend's phone: its own rods are steered here, the ball and the other rods come from the host 15 times a second
  function guest(dt) {
    steer(0, dt); if (o.send && (inT -= dt) <= 0) { inT = .05; o.send({ k: 'in', s: mine(0).map(r => r3(-r.ts)) }); }
    const n = Math.ceil(dt / .004), h = dt / n; for (let i = 0; i < n; i++) rods(h); if (!far) return; far.age += dt; const b = S.b, e = 1 - Math.exp(-dt * 16), age = Math.min(far.age, .12);
    b.on = 1; b.pk = far.pk; b.vx = far.vx; b.vy = far.vy; b.z = mix(b.z, far.z, e); b.x = mix(b.x + b.vx * dt, far.x + far.vx * age, e); b.y = mix(b.y + b.vy * dt, clamp(far.y + far.vy * age, -W + BR, W - BR), e); b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], dt);
    for (const r of S.r) if (r.t === 1) { r.s = mix(r.s, far.s[r.i], e); const a = far.a[r.i] + far.w[r.i] * age * .5; r.a += wrap(a - r.a) * e; r.w = far.w[r.i]; }
    S.phase = far.ph === 3 ? 'over' : ['play', 'serve', 'goal', 'over', 'miss'][far.ph] || 'play';
  }
  function hear(m) {
    if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); return; } if (!U.net) return;
    if (U.guest && m.k === 'f' && Array.isArray(m.b) && Array.isArray(m.s) && m.s.length === 8) { const q = i => 7 - i, num = v => +v || 0; if (far && (m.h | 0) > far.h) { const k = clamp(Math.hypot(num(m.b[2]), num(m.b[3])) / 4, .1, 1); snd.noise(.3 * k + .05, 2300, .045, { q: 1.3 }); snd.tone(.2 * k, 659, .06, { to: 300, type: 'triangle' }); }
      far = { x: -num(m.b[0]), y: -num(m.b[1]), vx: -num(m.b[2]), vy: -num(m.b[3]), z: num(m.b[4]), pk: m.b[5] ? 1 : 0, s: RX.map((x, i) => -clamp(num(m.s[q(i)]), -.25, .25)), a: RX.map((x, i) => num((m.a || [])[q(i)])), w: RX.map((x, i) => clamp(num((m.w || [])[q(i)]), -200, 200)), ph: m.ph | 0, h: m.h | 0, age: 0 }; return; }
    if (!U.guest && m.k === 'in' && Array.isArray(m.s)) mine(1).forEach((r, k) => { r.ts = clamp(+m.s[k] || 0, -TRAV[r.k], TRAV[r.k]); r.vmax = 6; });
    if (!U.guest && m.k === 'kick') { const r = mine(1)[clamp(m.r | 0, 0, 3)]; if (!r) return; if (m.lift) liftR(r, .45); else fire(r, clamp(+m.w || 0, 10, 75), -clamp(+m.y || 0, -2, 2), !!m.p); }
  }
  // ---- the picture
  function look() {
    const I = U.ins, up = U.up, sd = U.side, t = I.t + (on() && !sd ? 70 : 6), b = I.b + (on() && up ? 62 : 6), l = I.l + (sd ? 92 : 4), r = I.r + (sd ? 92 : 4), aw = Math.max(80, G.W - l - r), ah = Math.max(80, G.H - t - b);
    let u0 = 9, u1 = -9, v0 = 9, v1 = -9; for (const x of [-L - .15, L + .15]) for (const y of [-W - RT - .01, W + RT + .01]) { const p = RM.pic(x, y, TOP); u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }
    const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, ax = l + aw / 2, ay = t + ah / 2; let s = up ? Math.min(aw / (v1 - v0), ah / (u1 - u0)) : Math.min(aw / (u1 - u0), ah / (v1 - v0)), cx, cy;
    for (let k = 0; k < 3; k++) { if (up) { cx = ax + vc * s; cy = ay + uc * s; s = Math.max(s, Math.max(cx, G.W - cx) / CAM.ty, Math.max(cy, G.H - cy) / CAM.tx); } else { cx = ax - uc * s; cy = ay + vc * s; s = Math.max(s, Math.max(cx, G.W - cx) / CAM.tx, Math.max(cy, G.H - cy) / CAM.ty); } }
    /* at sea the picture tips the way the ball rolls: turned a little for what is across the screen, moved for what is along it */
    const m = md() === 'sea', a = m ? (up ? S.tilt[1] * 1.3 : S.tilt[0]) * .025 : 0, dy = m ? (up ? -S.tilt[0] : -S.tilt[1]) * .012 * G.H : 0, dx = m ? Math.sin(time * .8) * 3 : 0; TILT = a; TC = [ax, ay]; if (m) s *= 1.02 + Math.abs(Math.sin(a)) * Math.max(G.W / G.H, G.H / G.W) + .024;
    RM.look(s * (1 + .003 * beat), cx + dx, cy + dy, up); if (!a) return; const c = Math.cos(a), sn = Math.sin(a), k = G.H / G.W, X = ax / G.W * 2 - 1, Y = 1 - ay / G.H * 2, A = RM.A, B = RM.B, u = c, v = sn * k, w = -sn / k, tx = X - u * X - v * Y, ty = Y - w * X - c * Y;
    RM.A = [u * A[0] + v * A[2], u * A[1] + v * A[3], w * A[0] + c * A[2], w * A[1] + c * A[3]]; RM.B = [u * B[0] + v * B[1] + tx, w * B[0] + c * B[1] + ty]; G.VP = Parlor.mul(new Float32Array([u, w, 0, 0, v, c, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1]), G.VP);
  }
  let TILT = 0, TC = [0, 0]; const untip = (x, y) => { if (!TILT) return [x, y]; const c = Math.cos(TILT), s = Math.sin(TILT), dx = x - TC[0], dy = y - TC[1]; return [TC[0] + dx * c + dy * s, TC[1] - dx * s + dy * c]; };
  const lamps = [[-(L + RT / 2), -.26, TOP + .05], [L + RT / 2, .26, TOP + .05]], QZ = qAxis(0, 0, 1, Math.PI), Q0 = [0, 0, 0, 1], I4 = pose([0, 0, 0], Q0), SH = [0, 0, 0];
  /* a trail behind a hard ball: short, on the felt */
  const honeyM = () => lathe([[0, 0, C(.36, .13, .004, .12)], [1.52, 0, C(.36, .13, .004, .12)], [1.48, .12, C(.44, .17, .005, .08)], [1.22, .30, C(.52, .22, .008, .06)], [.96, .62, C(.52, .22, .008, .06)], [.80, 1.05, C(.50, .20, .008, .06)], [.55, 1.45]], 30);
  function draw(mu) {
    if (!U.layout()) return; look(); const X = tex(TH), T = THEMES[THI(TH)], k = beat, g = .3 + .5 * k + .2 * (mu.bass || 0) + .4 * flash, m = md();
    G.begin(); G.plate(X.base, RM.A, RM.B, { glowTex: X.glow, glow: g, lamp: .025 * k + .04 * flash });
    for (let e = 0; e < 2; e++) { const a = clamp(S.lit[e] * 1.5, 0, 1) * (.75 + .25 * k), L2 = X['lit' + e]; if (a > .02 && L2.ok) G.plate(X.base, RM.A, RM.B, { glowTex: X.glow, glow: g, nearTex: L2, near: a, X: [0, 0, 1, 1] }); }
    // shadows on the felt: each rod, each man's feet, the ball
    for (const r of S.r) { const c = Math.cos(r.a), sn = Math.sin(r.a), dir = dirOf(r.t), lo = clamp(c, 0, 1); G.flat(r.x + .006, 0, 0, .0085, W - .004, SH, .16);
      for (const y of menY(r)) { const fx = r.x + dir * HL * sn * .9; G.flat(fx + .004, y, 0, .012 + .012 * (1 - lo), .016, SH, .16 + .22 * lo * lo); } }
    for (const b of S.bs) if (b.on && !b.pk) { const w = BR * (m === 'egg' ? 1.45 : 1.15); G.flat(b.x + .003, b.y - .003, 0, w, w, SH, clamp(.55 - (b.z - BR) * 4, .1, .55)); } G.flush();
    G.lights = T.L.map(l => { const w = l[3] < 0 ? Math.hypot(l[0], l[1], l[2]) : 1; return [l[0] / w, l[1] / w, l[2] / w, l[3], l[4].map(v => v * (1 + .2 * k))]; }); lamps.forEach((p, e) => { if (S.lit[e] > .02) G.lights.push([p[0], p[1], p[2], .02, [2.2, 1.3, .5].map(v => v * S.lit[e] * .25)]); });
    G.sky = T.sky; G.gnd = T.gnd; G.solid(); G.draw(hideM, I4, { al: 0, deep: true });

    for (const s of S.mess) { const q = .25 + .75 * Math.min(1, s.t * 7), z = 1 + Math.max(0, .35 - s.t) * Math.sin(s.t * 40) * .5; G.draw(OM('splat' + s.m, () => splat(s.m * 2.1 + 1)), pose([s.x, s.y, .0006], qAxis(0, 0, 1, s.a), q * z), { shine: 1.2 }); }
    for (const r of S.r) { const q0 = r.t ? QZ : Q0, hot = on() && human(r.t) && !r.off && !(r.fl > 0) && S.act[r.t] === hotK[r.i], ready_ = hot && reach(r), e = hot ? (ready_ ? [.17, .14, .08] : [.045, .040, .028]).map(v => v * (1 + k * .5)) : null; G.draw(barM[r.t][r.k], pose([r.x, r.s, RZ], q0), { shine: .8, emis: hot ? [.03, .026, .016] : null }); const wv = r.wav > 0 && !(r.fl > 0), jr = wv && Math.sin(time * 13) > .35 ? r.wto : r.t; G.draw(menM[jr][r.k], pose([r.x, r.s, RZ], qMul(q0, qAxis(0, 1, 0, -r.a + (wv ? .10 * Math.sin(time * 26) : 0)))), { emis: e, shine: 1 }); }
    if (S.cl.g < GM - .001) G.draw(insM(S.cl.g), I4);
    for (let t = 0; t < 2; t++) { const sc = t ? -1 : 1, x = (t ? 1 : -1) * (L + RT / 2), jc = TEAMS[tof(t)][1], n = S.one ? (t ? 0 : Math.min(5, S.count)) : m === 'rush' ? Math.floor(S.score[t] * 5 / GOAL.rush) : S.score[t];
      for (let j = 0; j < 5; j++) { const want = j < n ? .159 + j * .029 : .361 - (4 - j) * .029; S.bead[t][j] = S.bead[t][j] ? mix(S.bead[t][j], want, .18) : want; G.draw(beadM[t], pose([x, sc * S.bead[t][j], TOP + .016], Q0), { emis: jc.slice(0, 3).map(v => v * (TH === 'neon' ? .06 + .3 * k + .5 * S.kl[t] : .01 + .06 * k + .2 * S.kl[t])) }); } }
    for (const b of S.bs) if (b.on) {
      if (m === 'egg') { const v = Math.hypot(b.vx, b.vy); if (v > .05) { b.dir = Math.atan2(b.vy, b.vx); b.roll = (b.roll || 0) + v * lastDt / .0165; } b.wob = (b.wob || 0) + Math.min(v, 1.2) * lastDt * 9; const lie = qMul(qAxis(0, 0, 1, (b.dir || 0)), qMul(qAxis(1, 0, 0, Math.PI / 2 + .16 * Math.sin(b.wob)), qAxis(0, 0, 1, -(b.roll || 0)))); G.draw(OM('egg' + b.st, () => eggM(b.st)), pose([b.x, b.y, b.z + .0005], lie), { shine: 1 }); }
      else { G.draw(ballM[b.look % ballM.length], pose([b.x, b.y, b.z], b.q, BR), { shine: 1.1 }); if (m === 'honey' && !b.pk && !b.sv) { const n = b.hold ? b.hold.n / 4 : .55, w = 1 + .06 * Math.sin(time * 9) * (b.hold ? 1 : .3) + k * .05; G.draw(OM('honey', honeyM), pose([b.x, b.y, .0004], qAxis(0, 0, 1, time * .4), BR * (.62 + .5 * n) * w), { shine: 1.4, al: .86, deep: true }); } } }
    for (const c of S.conf) G.draw(confM, pose(c.p, c.q), { tint: c.c, al: clamp(5 - c.t, 0, 1) });
  }
  // ---- fingers, the mouse and keys: drag to slide your men, flick toward the far goal (or tap, or click) to kick, flick back to lift
  const cv = U.cv, held = new Map(), wpt = (x, y) => RM.hit(x, y, [0, 0, 1], RZ), now = () => performance.now();
  const sideOf = (x, y) => U.mode !== 'two' || U.net ? 0 : U.up ? (y > G.H / 2 ? 0 : 1) : (x < G.W / 2 ? 0 : 1);
  function doKick(t, w, sl = 0, pass) { if (S.phase === 'over' || S.phase === 'goal') return; const k = active(t), r = mine(t)[k]; if (!r || r.off) return; w = clamp(w, 14, 75); if (S.hits < 4) U.hint(''); if (U.guest && o.send) o.send({ k: 'kick', r: k, w: Math.round(w), y: r3(sl), p: pass ? 1 : 0 }); fire(r, w, sl, pass); }
  const shoot = t => doKick(t, 46, keys[t] * 2 || mv[t] * 2), pass = t => doKick(t, 24, keys[t] * .16, true), mv = [0, 0];
  function doLift(t) { const k = active(t), r = mine(t)[k]; if (!r) return; liftR(r, .45); if (U.guest && o.send) o.send({ k: 'kick', r: k, lift: 1 }); }
  /* a finger slides and flicks; a second one on the same side, while the first slides, shoots. The mouse needs no button to slide: the left one
     shoots, the right one passes with a click and lifts the men while it's held */
  let rt = 0, my = [];
  cv.addEventListener('contextmenu', e => { if (on()) e.preventDefault(); });
  cv.addEventListener('pointerdown', e => {
    if (!on() || U.open() || S.phase === 'over') return; snd.wake(); const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) { bar(); rodBtns(); } const [x, y] = U.spot(e), t = sideOf(x, y), p = wpt(x, y); if (!human(t)) return; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault();
    if (!U.touch) { const u = two() ? 0 : t; S.cur[u] = clamp(p[1], -W + .02, W - .02); if (e.button === 2) { rt = now(); clearTimeout(mv.l); mv.l = setTimeout(() => { if (rt && on()) lh[u] = 1; }, 150); } else if (!e.button) shoot(u); return; }
    if ([...held.values()].some(v => v.t === t && now() - v.t0 > 60)) { held.set(e.pointerId, { t, tap: 1, t0: 0 }); return doKick(t, 46); }
    held.set(e.pointerId, { t, x0: x, y0: y, t0: now(), px: p[0], py: p[1], hist: [[now(), p[0], p[1], S.cur[t]]], fired: 0, moved: 0 }); });
  cv.addEventListener('pointermove', e => {
    if (!on() || U.open()) return; const [x, y] = U.spot(e), p = wpt(x, y), h = held.get(e.pointerId), n = now();
    if (e.pointerType === 'mouse') { if (U.touch || !human(0)) return; const c = clamp(p[1], -W + .02, W - .02); my.push([n, c]); while (my.length > 2 && n - my[0][0] > 80) my.shift(); const v = (c - my[0][1]) / Math.max(.016, (n - my[0][0]) / 1000); mv[0] = Math.abs(v) > .35 ? Math.sign(v) : 0; clearTimeout(mv.t); mv.t = setTimeout(() => { mv[0] = 0; my = []; }, 90); S.cur[0] = c; if (e.button === 0 && e.buttons & 1) { rt = 1; shoot(0); } else if (rt && !(e.buttons & 2)) { rt = 0; lh[0] = LIFT.size ? 1 : 0; } return; }   /* a second button comes as a move */
    if (!h || h.tap) return; h.hist.push([n, p[0], p[1], S.cur[h.t]]); while (h.hist.length > 2 && n - h.hist[0][0] > 90) h.hist.shift(); h.moved = Math.max(h.moved, Math.hypot(x - h.x0, y - h.y0));
    const q = h.hist[0], dt = Math.max(.016, (n - q[0]) / 1000), v = (p[0] - q[1]) / dt, vy = (p[1] - q[2]) / dt, d = dirOf(h.t) * v; if (h.fired) { if (Math.abs(v) < .3) h.fired = 0; } else if (d > 1.1) { h.fired = 1; S.cur[h.t] = q[3]; const sl = vy / Math.abs(v); doKick(h.t, 24 + d * 9, Math.abs(sl) < .14 ? 0 : clamp(sl, -.55, .55)); } else if (d < -1.1) { h.fired = -1; S.cur[h.t] = q[3]; doLift(h.t); }
    if (!h.fired) S.cur[h.t] = clamp(S.cur[h.t] + (p[1] - h.py), -W + .02, W - .02); h.py = p[1]; });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => {
    if (e.pointerType === 'mouse') { if (e.button === 2 || k === 'pointercancel') { if (rt && now() - rt < 260 && on() && !U.open() && k === 'pointerup') pass(0); rt = 0; clearTimeout(mv.l); lh[0] = LIFT.size ? 1 : 0; } return; }
    const h = held.get(e.pointerId); held.delete(e.pointerId); if (!h || h.tap || k === 'pointercancel' || !on() || U.open() || h.fired) return; const [x, y] = U.spot(e), p = wpt(x, y), d = (p[0] - h.px) * dirOf(h.t), ms = now() - h.t0; if (h.moved < 12 && ms < 320) doKick(h.t, 40); else if (ms < 450 && d > .03 && d > Math.abs(p[1] - h.hist[0][2])) doKick(h.t, 24, 0, true); });
  /* keys go by the screen: the one toward the far goal shoots, the one back lifts while it's held, the two across slide. The letters near each hand
     do the rest. Two at one keyboard: W A S D with F G V, Q E for the first; the arrows with K L comma, I O for the second. Alone, all of it is yours. */
  const KEYS = { w: [0, -1, 0], s: [0, 1, 0], a: [-1, 0, 0], d: [1, 0, 0], arrowup: [0, -1, 1], arrowdown: [0, 1, 1], arrowleft: [-1, 0, 1], arrowright: [1, 0, 1] }, down = new Set(), LIFT = new Map();
  const BTN = { ' ': [0, 'shoot'], f: [0, 'shoot'], g: [0, 'pass'], x: [0, 'pass'], v: [0, 'lift'], z: [0, 'lift'], q: [0, -1], e: [0, 1], enter: [1, 'shoot'], k: [1, 'shoot'], l: [1, 'pass'], ',': [1, 'lift'], i: [1, -1], o: [1, 1] };
  const scr = (x, y) => { const a = G.at(0, 0, RZ), b = G.at(x, y, RZ), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const team = p => two() ? p : 0, lift = (k, t) => { LIFT.set(k, t); down.add(k); lh[t] = 1; doLift(t); };
  function key(e) {
    const k = e.key.toLowerCase(), q = KEYS[k], c = BTN[k]; if (S.phase === 'over') return !!(q || c);
    if (q) { const t = team(q[2]); if (!human(t)) return false; const f = scr(dirOf(t) * .1, 0), d = q[0] * f[0] + q[1] * f[1]; if (d > .7) { if (!e.repeat) shoot(t); } else if (d < -.7) { if (!e.repeat) lift(k, t); } else down.add(k); return true; }
    if (c) { const t = team(c[0]); if (!human(t)) return false; if (e.repeat) return true; if (c[1] === 'shoot') shoot(t); else if (c[1] === 'pass') pass(t); else if (c[1] === 'lift') lift(k, t); else { const n = mine(t).length; S.pick[t] = (active(t) + c[1] + n) % n; active(t); if (n > 1) snd.tone(.06, 880, .04, { type: 'triangle' }); } return true; }
    if (/^[0-4]$/.test(k)) { S.pick[0] = +k - 1; active(0); return true; } return false;
  }
  function release(k) { down.delete(k); if (LIFT.has(k)) { const t = LIFT.get(k); LIFT.delete(k); if (![...LIFT.values()].includes(t)) lh[t] = 0; } }
  const blur = () => { down.clear(); LIFT.clear(); lh[0] = lh[1] = 0; }; addEventListener('blur', blur);
  function keysNow() { keys[0] = keys[1] = 0; if (!down.size) return; const y = scr(0, .1); for (const k of down) { const q = KEYS[k]; if (!q) continue; const d = q[0] * y[0] + q[1] * y[1]; if (Math.abs(d) > .5) keys[team(q[2])] = Math.sign(d); } }
  // the rod buttons along each player's side of the table, by the handles
  const rb = document.createElement('div'); U.root.insertBefore(rb, U.$('.pb')); let rbs = []; const hotK = Array(8).fill(-1);
  function rodBtns() { rb.innerHTML = ''; rbs = []; if (!on() || S.solo) return; for (const t of [0, 1]) if (human(t)) mine(t).forEach((r, k) => { const e = document.createElement('button'); e.type = 'button'; e.className = 'rodb'; e.textContent = U.touch || two() ? r.k.toUpperCase() : k + 1; e.setAttribute('aria-label', `${ROLE['gdma'.indexOf(r.k)]} rod${two() ? (t ? ', player 2' : ', player 1') : ''}`); e.addEventListener('pointerdown', x => { x.stopPropagation(); x.preventDefault(); S.pick[t] = S.pick[t] === k ? -1 : k; active(t); snd.tone(.06, 880, .04, { type: 'triangle' }); }); rb.append(e); rbs.push({ e, r, t, k, x: -1, y: -1, c: '' }); }); }
  function place() { if (!rbs.length) return; const hide = U.open() || !on() || U.side; for (const b of rbs) { b.e.hidden = hide; if (hide) continue; const r = b.r, p = G.at(r.x, (b.t ? 1 : -1) * (W + RT + .06), TOP), x = clamp(p[0], 24 + U.ins.l, G.W - 24 - U.ins.r), y = clamp(p[1], 24 + U.ins.t, G.H - 24 - U.ins.b);
    if (Math.abs(x - b.x) > .5 || Math.abs(y - b.y) > .5) { b.x = x; b.y = y; b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } const c = (S.act[b.t] === b.k ? 'rodb on' : 'rodb') + (S.pick[b.t] === b.k ? ' hand' : ''); if (c !== b.c) { b.c = c; b.e.className = c; } } }
  /* the lesson: slide, shoot, aim, wind up, pass, defend */
  const setup = (c, f) => { if (c.on) return; c.on = 1; S.feed = f; S.passed = S.corner = S.saves = 0; c.s = S.score[0]; nextBall(); };
  const lesson = () => [
    { say: { pc: 'Slide your men: ↑ ↓ or W S or the mouse. Put one right behind the ball.', touch: 'Drag to slide your men. Put one right behind the ball.' }, done: c => { setup(c, 'line'); const r = S.r[5]; c.n = Math.abs(r.vs) < .3 && menY(r).some(y => Math.abs(y - S.b.y) < .014) ? (c.n || 0) + 1 : 0; return c.t > .5 && c.n > 12; } },
    { say: { pc: 'Line one up, then Space (or a click) shoots. Score one.', touch: 'Now shoot: flick toward the goal, or tap. Score one.' }, done: c => { setup(c, 'shoot'); return S.score[0] > c.s; } },
    { say: { pc: 'There’s a goalie now. Hold ↑ or ↓ and the ball goes along with your man; shoot while you hold it and it goes for that corner. Score two.', touch: 'There’s a goalie in the middle now. Drag sideways to take the ball round the goalie, or flick at a slant. Score two.' }, done: c => { setup(c, 'aim'); return S.score[0] > c.s + 1; } },
    { say: { pc: 'The hard shot: hold Z (or the right button) to lift your men, keep it held, and shoot. Score with it.', touch: 'The hard shot: flick back to lift your men, then flick at the goal while they’re up. Score with it.' }, done: c => { setup(c, 'wind'); if (S.hard) c.h = 1; if (S.phase === 'play' && !S.hard && S.t < .1) c.h = 0; return c.h && S.phase === 'goal' && S.gi === 0; } },
    { say: { pc: 'X (or a right click) passes. Pass up to your attack, which stops the ball, and score from there.', touch: 'A short, gentle flick passes. Pass up to your attack, which stops the ball, and score from there.' }, done: c => { setup(c, 'pass'); return !!S.passed; } },
    { say: 'Now defend. Keep a man between the ball and your goal. Stop three.', done: c => { setup(c, 'save'); return S.saves >= 3; } }];
  let lastDt = .016;
  const api = U.api({ T: { get S() { return S; }, kick, fire, think, align, serve, doKick, doLift, look, mine, flip, broke, wave, active, drop: () => { dropT = 0; } }, state, hear,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(); lastDt = dt; keysNow(); for (const t of [0, 1]) if (human(t)) hotOf(t); tick(dt, m); draw(m); place(); }, ready: () => tex(TH).base.ok && tex(TH).glow.ok,
    join(st, me) { U.seat(st, me); S = fresh(); far = null; serve(0, 1); S.b.on = 0; load(st); } });
  function hotOf(t) { mine(t).forEach((r, k) => { hotK[r.i] = k; }); }
  const gone = api.destroy; api.destroy = () => { removeEventListener('blur', blur); gone(); }; return api;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Foosball;
