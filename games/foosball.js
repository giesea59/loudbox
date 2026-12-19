'use strict';
/* Foosball, table soccer, for the Games tab. games/foosball-<table>-base.jpg is the rendered table and its room (a corner bar, a neon
   club, a café terrace), -glow.jpg what lights up on the beat (the goal lamps and the room's lights), -lit0.jpg and -lit1.jpg the same with one goal's
   lamp full on, blended in when that goal is scored. The rods, the little painted men, the ball and the score beads are live.
   Four rods a side: goalie, defense, midfield, attack. Drag to slide your men (the rod nearest the ball kicks, or pick one with the
   buttons along your side), flick toward the goal or tap to kick; flick back to lift. First to five. Against the computer, two people
   on one phone, a friend at the party in real time, or shooting practice against a moving goalie.
   Needs games/parlor.js. x along the table, y across it, z up; meters, as in loudbox-2/games3d/foosball.py. */
const Foosball = (() => {
const { clamp, mix, pose, qMul, qAxis, qTurn, lathe, globe, crate, join, table, room } = Parlor, R = Math.random, rr = (a, b) => a + R() * (b - a);
const CAM = { eye: [0, -.62, 2.2], at: [0, 0, 0], tx: .46, ty: .34 };
const L = .60, W = .34, RT = .06, RZ = .072, TOP = .125, GM = .125, GH = .065, BR = .017, HL = .067, FX = .010, FY = .013, WIN = 5, BALLS = 10;
const RX = [-.5, -.357, -.214, -.071, .071, .214, .357, .5], SIDE = [0, 0, 1, 0, 1, 0, 1, 1], KIND = ['g', 'd', 'a', 'm', 'm', 'a', 'd', 'g'];
const ROD = [[0, 1, 3, 5], [7, 6, 4, 2]], ROLE = ['Goalie', 'Defense', 'Midfield', 'Attack'], LET = ['G', 'D', 'M', 'A'];
const MEN = { g: [-.2, 0, .2], d: [-.12, .12], m: [-.24, -.12, 0, .12, .24], a: [-.19, 0, .19] }, TRAV = { g: .12, d: .20, m: .08, a: .13 };
/* the challenge, for everyone at the table: sp the ball's pace (kicks and top speed), g the goal mouth's half width (inserts narrow it),
   ai how much quicker and surer the computer is, pass: the computer passes from its midfield to its attack before it shoots */
const CHL = [{ sp: .8, g: .125, ai: .8, pass: 0, gk: .55 }, { sp: 1, g: .10, ai: 1, pass: 0, gk: .8 }, { sp: 1.15, g: .10, ai: 1.25, pass: 0, gk: 1.1 }, { sp: 1.3, g: .082, ai: 1.45, pass: 1, gk: 1.35 }];
const CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the computer: v how fast it slides a rod, err how far off it lines up, see how often it looks again, kick how hard it shoots */
const LV = { easy: { v: .8, err: .05, see: .32, kick: 34, aim: 0 }, normal: { v: 1.4, err: .03, see: .2, kick: 44, aim: .5 }, hard: { v: 2.4, err: .014, see: .1, kick: 54, aim: 1 }, auto: { v: 1.5, err: .025, see: .16, kick: 46, aim: .5 } };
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
/** one little player, facing +x, the rod through his chest at the origin; t: [jersey, shorts, socks, hair], k picks the skin */
function man(t, k) {
  const [J, S, K, H] = t, sk = SKIN[k % 3], dk = J.slice(0, 3).map(v => v * .55).concat(.5);
  const head = move(globe(2, (x, y, z) => z > .25 || x < -.35 && z > -.35 ? H : sk, (x, y, z) => 1 + (x > .5 && Math.abs(z) < .3 ? .04 : 0)), [0, 0, 0]); squash(head, [.0105, .0100, .0118]); move(head, [.0005, 0, .036]);
  const torso = squash(lathe([[0, -.024, J], [.0115, -.024, J], [.0135, -.012, J], [.0145, .006, J], [.0150, .017, J], [.0125, .022, J], [.0055, .0255, J], [.0045, .028, sk], [.0045, .030, sk], [0, .031]], 22), [.62, 1, 1]);
  const num = move(squash(lathe([[0, -.006, dk], [.0045, -.006, dk], [.0045, .006, dk], [0, .006]], 12), [.25, 1, 1]), [-.0083, 0, .003]);
  const arms = [-1, 1].map(s => move(squash(lathe([[0, -.017, sk], [.0040, -.016, sk], [.0043, -.009, J], [.0048, .010, J], [.0040, .018, J], [0, .021]], 10), [.8, 1, 1]), [.0005, s * .0165, -.001]));
  const shorts = squash(lathe([[0, -.037, S], [.0105, -.037, S], [.0125, -.030, S], [.0118, -.022, S], [0, -.021]], 20), [.66, 1, 1]);
  const legs = [-1, 1].map(s => move(squash(lathe([[0, -.060, K], [.0046, -.060, K], [.0046, -.050, K], [.0042, -.049, sk], [.0046, -.038, sk], [0, -.036]], 10), [.85, 1, 1]), [0, s * .0062, 0]));
  const foot = crate(.0098, .0128, .0052, SHOE, [.002, 0, -.0618]), toe = move(squash(globe(1, SHOE), [.006, .0125, .0048]), [.0105, 0, -.0622]);
  return join(head, torso, num, ...arms, shorts, ...legs, foot, toe);
}

function create(o) {
  let S = null, TH = 'bar', TM = 0; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  TH = (v => THEMES.some(t => t.id === v) ? v : 'bar')(keep.get('foosball-table')); TM = clamp(+keep.get('foosball-teams') || 0, 0, MATCH.length - 1);
  const tof = t => MATCH[TM][U && U.guest ? 1 - t : t], city = i => TEAMS[tof(i)][0], won = t => U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const U = table(o, { id: 'foosball', name: 'Foosball', side: true, friend: true, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    challenge: 'Easy slows the ball and widens the goals; Hard speeds it up and sharpens the computer; Pro is fastest, with narrow goals, and the computer passes between its rods.',
    onChallenge: () => { if (S && !U.on()) S.cl = CHL[U.ch()]; bar(); },
    cpu: 'Against the computer, first to five:', solo: 'Shooting practice, ten balls at a moving goalie', two: 'Two players on this phone, lying flat',
    colors: { pt1: '#F6F1E7', pt2: '#C9BFA9', pbg: '16,14,10', pac: '#E9B949', pon: '#1A1204' },
    get extra() { if (U && U.guest) return ''; const t = THEMES[THI(TH)]; return `<p>Table: ${t.name}</p><div class="lv th">${THEMES.map(x => `<button type="button" data-do="th:${x.id}"${x.id === TH ? ' class="on"' : ''}>${x.short}</button>`).join('')}</div><p>Teams:</p><div class="lv tm">${MATCH.map((m, i) => `<button type="button" data-do="tm:${i}"${i === TM ? ' class="on"' : ''}><i style="--a:${hex(TEAMS[m[0]][1])};--b:${hex(TEAMS[m[0]][2])}"></i>${TEAMS[m[0]][0]}<br><i style="--a:${hex(TEAMS[m[1]][1])};--b:${hex(TEAMS[m[1]][2])}"></i>${TEAMS[m[1]][0]}</button>`).join('')}</div>`; },
    press(k) { let m = /^th:(\w+)$/.exec(k); if (m && THEMES.some(t => t.id === m[1])) { TH = m[1]; keep.set('foosball-table', TH); tex(TH); } m = /^tm:(\d)$/.exec(k); if (m && MATCH[+m[1]]) { TM = +m[1]; keep.set('foosball-teams', TM); meshes(); } U.menu(S && S.phase === 'over' ? 'again' : ''); },
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return S.solo ? `<p>${t[0]} of ${BALLS}${t[0] >= S.best && t[0] ? '. Your best yet' : S.best ? `. Your best is ${S.best}` : ''}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(Math.pow(clamp(v, 0, 1), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
  const st = document.createElement('style'); st.textContent = `.foosball .lv.tm{display:grid;grid-template-columns:repeat(3,1fr)}.foosball .lv.tm button{min-height:58px;font-size:13.5px;line-height:1.5;padding:4px 6px;border-radius:16px}.foosball .lv.tm button.on,.foosball .lv.th button.on{box-shadow:inset 0 0 0 2px var(--pac)}.foosball .lv.tm i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:5px;vertical-align:-1px;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%)}
.foosball .rb{position:absolute;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(var(--pbg),.62);box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);font:700 13px/34px system-ui,sans-serif;color:var(--pt2);padding:0;text-align:center}.foosball .rb.on{color:var(--pt1);box-shadow:inset 0 0 0 2px var(--pac)}.foosball .rb.hand{background:var(--pac);color:var(--pon)}.foosball .rb[hidden]{display:none}`; U.root.append(st);
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', TX = {}, tex = id => TX[id] || (TX[id] = Object.fromEntries(['base', 'glow', 'lit0', 'lit1'].map(k => [k, G.texture(B + 'foosball-' + id + '-' + k + '.jpg')]))); tex(TH);
  // ---- the live things
  let rodM = null, beadM = null, mkey = -1; const inM = {}, ballM = G.mesh(globe(3, (x, y, z) => { const d = [[0, 0, 1], [0, 0, -1], [.89, 0, .45], [-.89, 0, -.45], [.28, .85, .45], [-.28, -.85, -.45], [-.72, .53, .45], [.72, -.53, -.45], [-.72, -.53, .45], [.72, .53, -.45], [.28, -.85, .45], [-.28, .85, -.45]].reduce((a, v) => Math.max(a, v[0] * x + v[1] * y + v[2] * z), 0); return d > .94 ? C(.05, .05, .06, .35) : C(.86, .84, .78, .3); }));
  const confM = G.mesh(crate(.006, .0004, .004, [1, 1, 1, .5])), CONF = [[.95, .75, .2], [.92, .9, .85]];
  function meshes() {
    const tm = [0, 1].map(t => TEAMS[tof(t)].slice(1)), out = W + RT; rodM = [0, 1].map(t => ({})); mkey = TM + (U.guest ? 9 : 0);
    for (const t of [0, 1]) for (const k of ['g', 'd', 'm', 'a']) { const T = TRAV[k], e0 = -(out + .31), e1 = out + .07 + T, bw = W - T;
      rodM[t][k] = G.mesh(join(alongY([[0, e0, CHROME], [.0075, e0, CHROME], [.0075, e1, CHROME], [.006, e1 + .002, CHROME], [0, e1 + .002]], 14),
        alongY([[0, e0 - .004, GRIP], [.013, e0 - .004, GRIP], [.0165, e0 + .014, GRIP], [.0158, e0 + .12, GRIP], [.012, e0 + .135, GRIP], [.0082, e0 + .145, GRIP], [0, e0 + .146]], 20),
        ...[-1, 1].map(s => alongY([[0, s * bw - .011, RUB], [.0078, s * bw - .011, RUB], [.0125, s * bw - .008, RUB], [.0125, s * bw - .004, RUB], [.0078, s * bw - .001, RUB], [0, s * bw - .001]], 16)),
        ...MEN[k].map((y, j) => move(man(tm[t], j * 2 + t + k.charCodeAt(0)), [0, y, 0])))); }
    beadM = [0, 1].map(t => G.mesh(alongY([[0, -.012, tm[t][0]], [.005, -.012, tm[t][0]], [.0105, -.010, tm[t][0]], [.0135, -.005, tm[t][0]], [.014, 0, tm[t][0]], [.0135, .005, tm[t][0]], [.0105, .010, tm[t][0]], [.005, .012, tm[t][0]], [0, .012]], 18)));
  } meshes();
  const insM = g => inM[g] || (inM[g] = G.mesh(join(...[-1, 1].flatMap(s => [-1, 1].flatMap(t => [crate(.009, (GM - g) / 2, GH / 2, RUB, [s * (L + .006), t * (g + GM) / 2, GH / 2]), crate(.0095, (GM - g) / 2 + .0008, .003, CHROME, [s * (L + .006), t * (g + GM) / 2, GH + .003])])))));
  const hideM = G.mesh(join(...[-1, 1].flatMap(s => [crate(L + RT, RT / 2, (TOP + .07) / 2, [0, 0, 0, 1], [0, s * (W + RT / 2), (TOP - .07) / 2]), crate(.009, GM, (.09 - GH) / 2, [0, 0, 0, 1], [s * (L + .009), 0, (GH + .09) / 2]), ...[-1, 1].map(t => crate(RT / 2, (W + RT - GM) / 2, (TOP + .07) / 2, [0, 0, 0, 1], [s * (L + RT / 2), t * (GM + W + RT) / 2, (TOP - .07) / 2]))])));
  // ---- the game
  const TAU = Math.PI * 2, KS = 420, KD = 24, on = () => U && U.on(), CK = () => CHL[on() ? U.ch() : 1], best = k => +keep.get('foosball-best-' + k) || 0;
  const rodsOf = t => ROD[t].map(i => S.r[i]), dirOf = t => t ? -1 : 1, menY = r => MEN[r.k].map(y => y + r.s);
  const fresh = () => ({ b: { x: 0, y: 0, vx: 0, vy: 0, z: BR, q: [0, 0, 0, 1], on: 0, pk: 0 }, r: RX.map((x, i) => ({ i, x, t: SIDE[i], k: KIND[i], s: 0, ts: 0, vs: 0, vmax: 2, a: 0, w: 0, lift: 0, j: -1, cool: 0, err: 0, nt: 0, off: false, aim: 0, pass: 0 })),
    score: [0, 0], phase: 'idle', t: 0, sv: 0, cur: [0, 0], pick: [-1, -1], act: [3, 3], lit: [0, 0], kl: [0, 0], bead: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], conf: [], slow: 0, cl: CK(), ck: on() ? U.challenge : 'normal', solo: U.mode === 'solo', n: 0, kicked: 0, best: best(on() ? U.challenge : 'normal'), hits: 0, last: -1, by: -1, big: 0 });
  S = fresh(); serve(R() < .5 ? 0 : 1, 1); let time = 0, beat = 0, dropT = 99, flash = 0, net = 0, inT = 0, far = null;
  const human = t => on() && (U.net ? t === 0 : U.mode === 'two' || t === 0), comp = t => !on() ? LV.auto : U.mode === 'cpu' && t === 1 ? LV[U.level] : null;
  const chTag = () => S.ck === 'normal' ? '' : CHN[CHL.indexOf(S.cl)] || '';
  function bar() {
    if (!on()) return; const tag = chTag();
    if (S.solo) U.bar([{ name: U.who[0].name, big: S.score[0], small: (S.phase === 'over' ? 'Done' : `Ball ${clamp(S.n, 1, BALLS)} of ${BALLS}`) + (S.best ? ` · best ${S.best}` : '') + (tag ? ' · ' + tag : '') }]);
    else U.bar([0, 1].map(i => ({ name: U.who[i].name, big: S.score[i], small: [city(i), i === 0 ? tag : U.who[i].cpu ? CHN[['easy', 'normal', 'hard'].indexOf(U.who[i].cpu)] : ''].filter(Boolean).join(' · ') })));
    const up = U.up, two = U.mode === 'two' && !U.net; U.hint(S.hits > 3 || S.phase === 'over' ? '' : two ? (up ? 'Each of you drags on your own half to slide your men; flick toward the other goal or tap to kick.' : 'Each of you drags on your own side; flick toward the other goal or tap to kick.') : U.touch ? (up ? 'Drag left and right to slide your men. Flick up or tap to kick, flick down to lift them.' : 'Drag up and down to slide your men. Flick right or tap to kick, flick left to lift them.') : 'Move the mouse to slide your men, click to kick. Or W and S to slide, D or space to kick, A to lift, Q and E to pick a rod.');
  }
  function start() { if (mkey !== TM) meshes(); S = fresh(); if (S.solo) { for (const r of S.r) r.off = !(r.i === 5 || r.i === 7 || r.i === 6 && U.ch() >= 2); S.n = 0; nextBall(); } else serve(R() < .5 ? 0 : 1, 1); U.layout(); bar(); rodBtns(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(S.solo ? `${BALLS} balls` : `First to ${WIN}`, 1200); }
  function stop() { S = fresh(); held.clear(); far = null; if (mkey !== TM) meshes(); serve(0, 1); rodBtns(); }
  const state = () => ({ who: U.who.map(w => w.name), score: S.score.slice(), phase: S.phase === 'over' ? 'over' : 'play', th: TH, tm: TM });
  function load(m) { if (typeof m.th === 'string' && THEMES.some(t => t.id === m.th)) { TH = m.th; tex(TH); } if (MATCH[m.tm | 0]) TM = m.tm | 0; if (mkey !== TM + 9) meshes(); U.who = [U.who[1], U.who[0]]; const was = S.score.slice(); S.score = [(m.score || [])[1] | 0, (m.score || [])[0] | 0].map(v => clamp(v, 0, WIN)); S.cl = CHL[U.ch()]; S.ck = U.challenge; if (S.phase === 'idle') S.phase = 'play'; bar(); rodBtns();
    if (m.phase === 'over') { S.phase = 'over'; U.say(S.score[0] > S.score[1] ? 'You won' : `${U.who[1].name} won`, 3000, true); } else if (S.score[0] + S.score[1] > was[0] + was[1]) goalFx(S.score[0] > was[0] ? 0 : 1, true); }
  // the ball comes in through the hole in the side rail at midfield, on the side of the team that serves
  function serve(t, quick) { const b = S.b, s = t ? 1 : -1; Object.assign(b, { x: rr(-.012, .012), y: s * (W + RT / 2), vx: rr(-.12, .12) * (S.cl.sp || 1), vy: -s * rr(.45, .75), z: TOP, on: 1, pk: 0, q: [0, 0, 0, 1] }); S.phase = 'serve'; S.t = quick ? .2 : 0; S.sv = t; S.slow = 0; S.last = -1; S.by = -1; snd.noise(.10, 380, .35, { type: 'lowpass', at: .05 }); }
  function nextBall() { const b = S.b; S.n++; if (S.n > BALLS) return over(); Object.assign(b, { x: RX[5] + rr(.03, .05), y: rr(-.22, .22), vx: rr(-.03, .02), vy: rr(-.22, .22) * (S.cl.sp || 1), z: BR, on: 1, pk: 0 }); S.phase = 'play'; S.t = 0; S.kicked = 0; S.last = -1; bar(); }
  function over() { S.phase = 'over'; S.t = 0; if (S.solo && S.score[0] > S.best) { S.best = S.score[0]; keep.set('foosball-best-' + S.ck, S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); if (!S.solo) U.say(won(S.score), 2600, true); else U.say(`${S.score[0]} of ${BALLS}`, 2200, true); setTimeout(() => { if (on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 2200); }
  /** puts one of the rod's men where y is, if it can reach */
  function align(r, y) { const T = TRAV[r.k], h = MEN[r.k]; let bj = -1, bd = 9; h.forEach((m, j) => { const d = Math.abs(clamp(y - m, -T, T) + m - y) - (j === r.j ? .012 : 0); if (d < bd) { bd = d; bj = j; } }); r.j = bj; return clamp(y - h[bj], -T, T); }
  function kick(r, w, quiet) { if (r.off || r.cool > 0) return; r.w = Math.max(r.w, w); r.cool = .16; r.lift = 0; const d = dirOf(r.t); for (const q of rodsOf(r.t)) if ((q.x - r.x) * d > .01) q.lift = Math.max(q.lift, w > 30 ? .34 : .5); if (!quiet && w > 46) snd.noise(.05, 1400, .16, { to: 500 }); if (U.net && !U.guest) net = 0; }
  function liftR(r, t) { if (!r.off) r.lift = Math.max(r.lift, t); }
  // ---- the physics, in small steps: rods first, then the ball against the men, the rails and the goals
  const hitFx = (x, y, k, t) => { S.kl[t] = Math.max(S.kl[t], .3 + .7 * k); };
  function rods(h) {
    for (const r of S.r) { const d = r.ts - r.s, st = clamp(d, -r.vmax * h, r.vmax * h); r.vs = st / h; r.s += st; r.cool -= h; r.lift -= h;
      const rest = Math.round(r.a / TAU) * TAU + (r.off ? -1.5 : r.lift > 0 ? -1.45 : 0) + (r.lean || 0); r.w += (-KS * (r.a - rest) - KD * r.w) * h; r.a += r.w * h; }
  }
  function ball(h) {
    const b = S.b, cl = S.cl, top = 6.5 * cl.sp, g = cl.g; if (!b.on) return; b.x += b.vx * h; b.y += b.vy * h;
    const sp = Math.hypot(b.vx, b.vy); if (sp > 1e-4) { const f = Math.max(0, sp - h * .09) / sp * Math.exp(-h * .32); b.vx *= f; b.vy *= f; } if (sp > top) { b.vx *= top / sp; b.vy *= top / sp; }
    b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], h);
    if (b.pk) { b.vx *= Math.exp(-h * 6); b.vy *= Math.exp(-h * 6); const s = Math.sign(b.x); if (Math.abs(b.x) > L + .108 - BR) { b.x = s * (L + .108 - BR); b.vx = 0; } b.y = clamp(b.y, -g + BR, g - BR); b.z = Math.max(-.039 + BR, b.z - h * (Math.abs(b.x) > L + .02 ? .5 : 0)); return; }
    // the sloped edges and corners push it back into play
    const ax = Math.abs(b.x), ay = Math.abs(b.y); if (ay > W - .028) b.vy -= Math.sign(b.y) * .55 * h; if (ax > L - .03 && ay > g + .012) b.vx -= Math.sign(b.x) * .55 * h; if (ax > L - .045 && ay > W - .045) { b.vx -= Math.sign(b.x) * 1.4 * h; b.vy -= Math.sign(b.y) * 1.4 * h; }
    if (ay > W - BR) { b.y = Math.sign(b.y) * (W - BR); if (b.vy * b.y > 0) { const k = Math.abs(b.vy); b.vy *= -.72; thud(k); } }
    if (ax > L - BR) { const s = Math.sign(b.x);
      if (ay < g) { if (ay > g - BR) { const py = Math.sign(b.y) * g, dx = b.x - s * L, dy = b.y - py, d = Math.hypot(dx, dy); if (d < BR && d > 1e-6 && ax < L + BR) { const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = s * L + nx * BR; b.y = py + ny * BR; if (v < 0) { b.vx -= 1.7 * v * nx; b.vy -= 1.7 * v * ny; thud(-v); } } } if (Math.abs(b.x) > L + BR * .6) { b.pk = 1; scored(s > 0 ? 0 : 1); } }
      else { b.x = s * (L - BR); if (b.vx * s > 0) { const k = Math.abs(b.vx); b.vx *= -.7; thud(k); } } }
    for (const r of S.r) {
      const c = Math.cos(r.a); if (c < .06 || RZ - HL * c > BR * 1.65) continue; const sn = Math.sin(r.a), dir = dirOf(r.t), d = Math.min((RZ - BR) / c, HL), fx = r.x + dir * d * sn;
      if (Math.abs(b.x - fx) > FX + BR + .003) continue; const vfx = dir * d * r.w * c, vfy = r.vs;
      for (const fy of menY(r)) { const py = clamp(b.y, fy - FY, fy + FY), px = clamp(b.x, fx - FX, fx + FX); let ex = b.x - px, ey = b.y - py, dd = Math.hypot(ex, ey), nx, ny, pen; if (dd >= BR) continue;
        if (dd < 1e-6) { nx = Math.sign(b.x - fx) || Math.sign(vfx) || dir; ny = 0; pen = FX + BR - Math.abs(b.x - fx); } else { nx = ex / dd; ny = ey / dd; pen = BR - dd; }
        b.x += nx * pen; b.y += ny * pen; const rx = b.vx - vfx, ry = b.vy - vfy, v = rx * nx + ry * ny; if (v >= 0) continue;
        const e = .5 + .15 * clamp(-v / 3, 0, 1); b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; const tx = -ny, ty = nx, vt = (b.vx - vfx) * tx + (b.vy - vfy) * ty; b.vx -= .22 * vt * tx; b.vy -= .22 * vt * ty;
        if ((b.vx * dir) > .8 && beat > .5 && Math.abs(r.w) > 20) { b.vx *= 1.12; b.vy *= 1.12; }
        b.vx *= Math.abs(vfx) > .3 ? cl.sp : 1; touch(r, clamp(-v / 3.5, 0, 1)); }
    }
  }
  function touch(r, k) { S.last = r.i; S.by = r.t; S.hits++; if (S.hits === 4) bar(); if (S.solo && r.t === 0 && Math.abs(r.w) > 10) S.kicked = Math.max(S.kicked, .001); hitFx(0, 0, k, r.t); if (k > .03) { snd.noise(.32 * k + .05, 2300, .045, { q: 1.3 }); snd.tone(.22 * k + .02, [587, 659, 784, 880][r.i % 4], .06, { to: 300, type: 'triangle' }); } }
  function thud(k) { k = clamp(k / 3, 0, 1); if (k > .04) { snd.noise(.2 * k + .03, 700, .06, { q: 1 }); snd.tone(.12 * k, 196, .07, { type: 'triangle' }); } }
  // ---- goals, and the moment on a drop
  function scored(i) {
    if (S.phase !== 'play' || U.guest) return; S.phase = 'goal'; S.t = 0; S.gi = i; if (!on()) { goalFx(i); return; }
    if (S.solo) { if (i === 0) S.score[0]++; bar(); goalFx(i); return; }
    S.score[i]++; goalFx(i); bar(); if (U.net && o.send) { o.send({ k: 'state', st: state() }); net = 0; }
  }
  function goalFx(i, far) {
    const e = i ? 0 : 1, big = dropT < 3.2; S.lit[e] = 1; flash = big ? 1.6 : 1; S.gi = i; S.big = big; snd.noise(.45, 520, .32, { to: 140, type: 'lowpass' }); [0, .06, .11, .19].forEach((at, k) => snd.noise(.12 - k * .02, 1500 - k * 200, .04, { at: .12 + at, q: 2 }));
    [0, 4, 7, 12].forEach((n, k) => snd.tone(.13, (i ? 392 : 523) * Math.pow(2, n / 12), .22, { at: .30 + k * .07, type: 'triangle' })); if (on() && U.touch && navigator.vibrate) navigator.vibrate(big ? [40, 60, 40] : 40);
    if (big) { for (const r of S.r) if (r.t === i && !r.off) r.w += 70 + R() * 20; const gx = e ? L + .05 : -L - .05; for (let k = 0; k < 70; k++) { const a = R() * TAU, v = rr(.4, 1.5); S.conf.push({ p: [gx, rr(-.08, .08), .05], v: [-Math.sign(gx) * rr(.2, 1.4) + Math.cos(a) * .3, Math.sin(a) * v, rr(1.2, 2.6)], q: qAxis(R(), R(), R(), R() * 6), w: [rr(-14, 14), rr(-14, 14), rr(-14, 14)], c: k % 3 ? TEAMS[tof(i)][1].slice(0, 3) : CONF[k % 2], t: 0 }); } }
    if (!on()) return; const n = U.who[i]; if (S.solo) U.say(i === 0 ? (big ? 'Goal, on the drop!' : 'Goal!') : 'Own goal', 1100, i === 0);
    else if (S.score[i] < WIN) U.say((n.you ? 'Goal!' : n.cpu ? 'The computer scores' : `${n.name} scores`) + (big ? ' On the drop!' : ''), 1300, n.you || big);
  }
  // ---- the computer: lines a man up where the ball will come, shoots when it is in front of one, on Pro passes from midfield first
  function predict(r) { const b = S.b; let y = b.y; if (Math.abs(b.vx) > .05 && (r.x - b.x) * b.vx > 0) { y = b.y + b.vy * Math.min((r.x - b.x) / b.vx, 1.2); const H = W - BR; for (let k = 0; k < 4 && Math.abs(y) > H; k++) y = Math.sign(y) * 2 * H - y; } return y; }
  function think(t, cfg, dt) {
    const b = S.b, dir = dirOf(t), ai = on() ? S.cl.ai : 1, mine = rodsOf(t), foe = rodsOf(1 - t), g = S.cl.g, live = b.on && !b.pk && S.phase === 'play';
    mine.forEach((r, role) => { if (r.off) return; r.vmax = cfg.v * ai; r.nt -= dt; if (r.nt <= 0) { r.nt = cfg.see / ai * rr(.7, 1.3); r.err = rr(-1, 1) * cfg.err / ai; r.pick = R(); }
      const rel = (b.x - r.x) * dir; let want = predict(r);
      if (role < 2 && rel > .2) want = mix(want, b.y * .6, .35); if (role === 0) want = clamp(want, -g * 1.1, g * 1.1);
      if (live && rel > -.014 && rel < .058 && Math.abs(b.vx) < 2.2) {
        const gy = foe[0].s, aimY = (r.pick < cfg.aim ? (gy > 0 ? -1 : 1) * g * .55 : rr(-.3, .3) * g), off = clamp((aimY - b.y) / Math.max(.15, Math.abs(dir * L - b.x)) * .02, -.012, .012) * (cfg.aim > 0 ? 1 : 0);
        const pass = on() && S.cl.pass && r.k === 'm' && r.pick < .65, tgt = b.y - (pass ? 0 : off); want = tgt;
        const mj = menY(r).reduce((a, y) => Math.abs(y - b.y) < Math.abs(a - b.y) ? y : a, 9);
        if (Math.abs(mj - tgt) < .006 + Math.abs(r.err) * .5 && r.cool <= 0 && Math.abs(r.w) < 8) { if (pass) { kick(r, 20, true); r.pick = 1; } else kick(r, cfg.kick * rr(.88, 1.1) * (r.k === 'a' ? 1.08 : r.k === 'g' ? .9 : 1)); }
      }
      r.ts = align(r, want + r.err); });
  }
  /* shooting practice: the goalie sweeps across its goal, on Hard and Pro it watches the ball as well */
  function keeper(dt) { const r = S.r[7], ch = U.ch(); if (ch >= 2) return think(1, ch === 3 ? LV.hard : LV.normal, dt); r.vmax = .5 + ch * .35; r.ts = clamp(Math.sin(time * (1.1 + ch * .6)) * .13 + (ch ? (S.b.y - r.s) * .35 : 0), -TRAV.g, TRAV.g); }
  /** the rod that kicks for a player: the one nearest the ball in front of it, unless they picked one */
  function active(t) { if (S.pick[t] >= 0) return S.act[t] = S.pick[t]; const b = S.b, dir = dirOf(t); let best = S.act[t], bs = 9; rodsOf(t).forEach((r, k) => { if (r.off) return; const rel = (b.x - r.x) * dir, v = (rel >= -.02 ? rel : .3 - rel * 2) - (k === S.act[t] ? .03 : 0); if (v < bs) { bs = v; best = k; } }); return S.act[t] = best; }
  // ---- each frame
  const keys = [0, 0], r3 = v => Math.round(v * 1000) / 1000, wrap = a => a - Math.round(a / TAU) * TAU;
  function steer(t, dt) { if (keys[t]) S.cur[t] = clamp(S.cur[t] + keys[t] * 1.1 * dt, -W + .02, W - .02); active(t); for (const r of rodsOf(t)) { if (r.off) continue; r.vmax = 5; r.ts = align(r, S.cur[t]); } }
  function tick(dt, mu) {
    time += dt; beat = mu.kick || 0; if (mu.onDrop) dropT = 0; dropT += dt; flash = Math.max(0, flash - dt * .7); S.lit = S.lit.map(v => Math.max(0, v - dt * .6)); S.kl = S.kl.map(v => Math.max(0, v - dt * 2));
    for (const c of S.conf) { c.t += dt; c.v[2] -= 3 * dt; const f = Math.exp(-dt * 2.4); c.v[0] *= f; c.v[1] *= f; for (let k = 0; k < 3; k++) c.p[k] += c.v[k] * dt; if (c.p[2] < .004) { c.p[2] = .004; c.v = [0, 0, 0]; c.w = [0, 0, 0]; } c.q = qTurn(c.q, c.w, dt); } if (S.conf.length) S.conf = S.conf.filter(c => c.t < 5);
    if (U.open() && on()) return; if (U.guest) return guest(dt);
    for (const t of [0, 1]) { const c = comp(t); if (S.solo && t === 1) keeper(dt); else if (c) think(t, c, dt); else if (!(U.net && t === 1) && human(t)) steer(t, dt); }
    const b = S.b;
    if (S.phase === 'serve') { S.t += dt; const s = S.sv ? 1 : -1, k = clamp(S.t / .4, 0, 1); b.y = mix(s * (W + RT / 2), s * (W - BR - .003), k); b.z = TOP - (TOP - BR) * k * k; if (k >= 1) { S.phase = 'play'; S.t = 0; b.z = BR; snd.noise(.10, 900, .05); } }
    else if (S.phase === 'goal') { S.t += dt; if (S.t > (on() ? 2.1 : 1.3)) { if (S.solo) nextBall(); else if (on() && S.score[S.gi] >= WIN) over(); else serve(1 - S.gi); } }
    else if (S.phase === 'miss') { S.t += dt; if (S.t > .8) nextBall(); }
    else if (S.phase === 'play') { S.t += dt; const v = Math.hypot(b.vx, b.vy); S.slow = v < .03 ? S.slow + dt : 0;
      if (S.solo) { if (S.kicked) S.kicked += dt; const back = b.x < RX[5] - .035 && b.vx <= .05; if (back || S.kicked > 2.8 || S.kicked > .9 && v < .04 || !S.kicked && S.t > 9) { S.phase = 'miss'; S.t = 0; if (S.n < BALLS) U.say(S.kicked && !back ? 'Saved' : S.kicked ? 'Blocked' : 'Too slow', 700); } }
      else if (S.slow > 3.2) serve(b.x < 0 ? 0 : 1); }
    const n = Math.ceil(dt / .002), h = dt / n; for (let i = 0; i < n; i++) { rods(h); if (S.phase !== 'serve' && S.phase !== 'idle') ball(h); }
    if (U.net && o.send && (net -= dt) <= 0) { net = 1 / 15; o.send({ k: 'f', b: [b.x, b.y, b.vx, b.vy, b.z, b.pk ? 1 : 0].map(r3), s: S.r.map(r => r3(r.s)), a: S.r.map(r => r3(wrap(r.a))), w: S.r.map(r => Math.round(r.w)), ph: ['play', 'serve', 'goal', 'over', 'miss'].indexOf(S.phase), h: S.hits }); }
  }
  // ---- a friend's phone: its own rods are steered here, the ball and the other rods come from the host 15 times a second
  function guest(dt) {
    steer(0, dt); if (o.send && (inT -= dt) <= 0) { inT = .05; o.send({ k: 'in', s: rodsOf(0).map(r => r3(-r.ts)) }); }
    const n = Math.ceil(dt / .004), h = dt / n; for (let i = 0; i < n; i++) rods(h); if (!far) return; far.age += dt; const b = S.b, e = 1 - Math.exp(-dt * 16), age = Math.min(far.age, .12);
    b.on = 1; b.pk = far.pk; b.vx = far.vx; b.vy = far.vy; b.z = mix(b.z, far.z, e); b.x = mix(b.x + b.vx * dt, far.x + far.vx * age, e); b.y = mix(b.y + b.vy * dt, clamp(far.y + far.vy * age, -W + BR, W - BR), e); b.q = qTurn(b.q, [-b.vy / BR, b.vx / BR, 0], dt);
    for (const r of S.r) if (r.t === 1) { r.s = mix(r.s, far.s[r.i], e); const a = far.a[r.i] + far.w[r.i] * age * .5; r.a += wrap(a - r.a) * e; r.w = far.w[r.i]; }
    S.phase = far.ph === 3 ? 'over' : ['play', 'serve', 'goal', 'over', 'miss'][far.ph] || 'play';
  }
  function hear(m) {
    if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); return; } if (!U.net) return;
    if (U.guest && m.k === 'f' && Array.isArray(m.b) && Array.isArray(m.s) && m.s.length === 8) { const q = i => 7 - i, num = v => +v || 0; if (far && (m.h | 0) > far.h) { const k = clamp(Math.hypot(num(m.b[2]), num(m.b[3])) / 4, .1, 1); snd.noise(.3 * k + .05, 2300, .045, { q: 1.3 }); snd.tone(.2 * k, 659, .06, { to: 300, type: 'triangle' }); }
      far = { x: -num(m.b[0]), y: -num(m.b[1]), vx: -num(m.b[2]), vy: -num(m.b[3]), z: num(m.b[4]), pk: m.b[5] ? 1 : 0, s: RX.map((x, i) => -clamp(num(m.s[q(i)]), -.25, .25)), a: RX.map((x, i) => num((m.a || [])[q(i)])), w: RX.map((x, i) => clamp(num((m.w || [])[q(i)]), -200, 200)), ph: m.ph | 0, h: m.h | 0, age: 0 }; return; }
    if (!U.guest && m.k === 'in' && Array.isArray(m.s)) rodsOf(1).forEach((r, k) => { r.ts = clamp(+m.s[k] || 0, -TRAV[r.k], TRAV[r.k]); r.vmax = 6; });
    if (!U.guest && m.k === 'kick') { const r = S.r[ROD[1][clamp(m.r | 0, 0, 3)]]; if (m.lift) liftR(r, .45); else kick(r, clamp(+m.w || 0, 10, 75)); }
  }
  // ---- the picture
  function look() {
    const I = U.ins, up = U.up, sd = U.side, t = I.t + (on() && !sd ? 70 : 6), b = I.b + (on() && up ? 62 : 6), l = I.l + (sd ? 92 : 4), r = I.r + (sd ? 92 : 4), aw = Math.max(80, G.W - l - r), ah = Math.max(80, G.H - t - b);
    let u0 = 9, u1 = -9, v0 = 9, v1 = -9; for (const x of [-L - .15, L + .15]) for (const y of [-W - RT - .01, W + RT + .01]) { const p = RM.pic(x, y, TOP); u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]); }
    const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, ax = l + aw / 2, ay = t + ah / 2; let s = up ? Math.min(aw / (v1 - v0), ah / (u1 - u0)) : Math.min(aw / (u1 - u0), ah / (v1 - v0)), cx, cy;
    for (let k = 0; k < 3; k++) { if (up) { cx = ax + vc * s; cy = ay + uc * s; s = Math.max(s, Math.max(cx, G.W - cx) / CAM.ty, Math.max(cy, G.H - cy) / CAM.tx); } else { cx = ax - uc * s; cy = ay + vc * s; s = Math.max(s, Math.max(cx, G.W - cx) / CAM.tx, Math.max(cy, G.H - cy) / CAM.ty); } }
    RM.look(s * (1 + .003 * beat), cx, cy, up);
  }
  const lamps = [[-(L + RT / 2), -.26, TOP + .05], [L + RT / 2, .26, TOP + .05]], QZ = qAxis(0, 0, 1, Math.PI), Q0 = [0, 0, 0, 1], I4 = pose([0, 0, 0], Q0), SH = [0, 0, 0];
  function draw(mu) {
    if (!U.layout()) return; look(); const X = tex(TH), T = THEMES[THI(TH)], k = beat, g = .3 + .5 * k + .2 * (mu.bass || 0) + .4 * flash, b = S.b;
    G.begin(); G.plate(X.base, RM.A, RM.B, { glowTex: X.glow, glow: g, lamp: .025 * k + .04 * flash });
    for (let e = 0; e < 2; e++) { const a = clamp(S.lit[e] * 1.5, 0, 1) * (.75 + .25 * k), L2 = X['lit' + e]; if (a > .02 && L2.ok) G.plate(X.base, RM.A, RM.B, { glowTex: X.glow, glow: g, nearTex: L2, near: a, X: [0, 0, 1, 1] }); }
    // shadows on the felt: each rod, each man's feet, the ball
    for (const r of S.r) { const c = Math.cos(r.a), sn = Math.sin(r.a), dir = dirOf(r.t), lo = clamp(c, 0, 1); G.flat(r.x + .006, 0, 0, .0085, W - .004, SH, .16);
      for (const y of menY(r)) { const fx = r.x + dir * HL * sn * .9; G.flat(fx + .004, y, 0, .012 + .012 * (1 - lo), .016, SH, .16 + .22 * lo * lo); } }
    if (b.on && !b.pk) G.flat(b.x + .003, b.y - .003, 0, BR * 1.15, BR * 1.15, SH, clamp(.55 - (b.z - BR) * 4, .1, .55)); G.flush();
    G.lights = T.L.map(l => { const w = l[3] < 0 ? Math.hypot(l[0], l[1], l[2]) : 1; return [l[0] / w, l[1] / w, l[2] / w, l[3], l[4].map(v => v * (1 + .2 * k))]; }); lamps.forEach((p, e) => { if (S.lit[e] > .02) G.lights.push([p[0], p[1], p[2], .02, [2.2, 1.3, .5].map(v => v * S.lit[e] * .25)]); });
    G.sky = T.sky; G.gnd = T.gnd; G.solid(); G.draw(hideM, I4, { al: 0, deep: true });

    for (const r of S.r) { const q = qMul(r.t ? QZ : Q0, qAxis(0, 1, 0, -r.a)), hot = on() && human(r.t) && !r.off && ROD[r.t][S.act[r.t]] === r.i; G.draw(rodM[r.t][r.k], pose([r.x, r.s, RZ], q), { emis: hot ? [.03, .028, .02].map(v => v * (1 + k)) : null, shine: 1 }); }
    if (S.cl.g < GM - .001) G.draw(insM(S.cl.g), I4);
    for (let t = 0; t < 2; t++) { const sc = t ? -1 : 1, x = (t ? 1 : -1) * (L + RT / 2), jc = TEAMS[tof(t)][1], n = S.score[t];
      for (let j = 0; j < 5; j++) { const want = j < n ? .159 + j * .029 : .361 - (4 - j) * .029; S.bead[t][j] = S.bead[t][j] ? mix(S.bead[t][j], want, .18) : want; G.draw(beadM[t], pose([x, sc * S.bead[t][j], TOP + .016], Q0), { emis: jc.slice(0, 3).map(v => v * (TH === 'neon' ? .06 + .3 * k + .5 * S.kl[t] : .01 + .06 * k + .2 * S.kl[t])) }); } }
    if (b.on) G.draw(ballM, pose([b.x, b.y, b.z], b.q, BR), { shine: 1.1 });
    for (const c of S.conf) G.draw(confM, pose(c.p, c.q), { tint: c.c, al: clamp(5 - c.t, 0, 1) });
  }
  // ---- fingers, the mouse and keys: drag to slide your men, flick toward the far goal (or tap, or click) to kick, flick back to lift
  const cv = U.cv, held = new Map(), wpt = (x, y) => RM.hit(x, y, [0, 0, 1], RZ), now = () => performance.now();
  const sideOf = (x, y) => U.mode !== 'two' || U.net ? 0 : U.up ? (y > G.H / 2 ? 0 : 1) : (x < G.W / 2 ? 0 : 1);
  function doKick(t, w) { if (S.phase === 'over' || S.phase === 'goal') return; const k = S.act[t], r = rodsOf(t)[k]; if (r.off) return; w = clamp(w, 14, 75); kick(r, w); if (U.guest && o.send) o.send({ k: 'kick', r: k, w: Math.round(w) }); if (S.hits < 4) U.hint(''); }
  function doLift(t) { const k = S.act[t], r = rodsOf(t)[k]; liftR(r, .45); if (U.guest && o.send) o.send({ k: 'kick', r: k, lift: 1 }); }
  cv.addEventListener('pointerdown', e => { if (!on() || U.open() || S.phase === 'over') return; snd.wake(); const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); const [x, y] = U.spot(e), t = sideOf(x, y), p = wpt(x, y); if (!human(t)) return;
    const h = { t, x0: x, y0: y, t0: now(), py: p[1], hist: [[now(), p[0]]], fired: 0, mouse: !U.touch, moved: 0 }; for (const [id, v] of held) if (v.t === t) held.delete(id); held.set(e.pointerId, h); if (h.mouse) S.cur[t] = clamp(p[1], -W + .02, W - .02); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!on() || U.open()) return; const [x, y] = U.spot(e), p = wpt(x, y), h = held.get(e.pointerId); if (!h) { if (e.pointerType === 'mouse' && human(0) && !U.touch) S.cur[0] = clamp(p[1], -W + .02, W - .02); return; }
    S.cur[h.t] = clamp(h.mouse ? p[1] : S.cur[h.t] + (p[1] - h.py), -W + .02, W - .02); h.py = p[1]; h.moved = Math.max(h.moved, Math.hypot(x - h.x0, y - h.y0)); const n = now(); h.hist.push([n, p[0]]); while (h.hist.length > 2 && n - h.hist[0][0] > 90) h.hist.shift();
    const v = (p[0] - h.hist[0][1]) / Math.max(.016, (n - h.hist[0][0]) / 1000), d = dirOf(h.t) * v; if (!h.fired && d > 1.1) { h.fired = 1; doKick(h.t, 24 + d * 9); } else if (!h.fired && d < -1.1) { h.fired = -1; doLift(h.t); } else if (Math.abs(v) < .3) h.fired = 0; });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { const h = held.get(e.pointerId); held.delete(e.pointerId); if (!h || k === 'pointercancel' || !on() || U.open()) return; if (!h.fired && h.moved < 12 && now() - h.t0 < 320) doKick(h.t, 36); });
  /* keys go by the screen: the one toward the far goal kicks, the one back lifts, the two across slide. WASD and space for the first
     player, the arrows and Enter for the second (or the first too, alone); Q and E (comma and period) pick a rod, 1 to 4 too, 0 auto */
  const KEYS = { w: [0, -1, 0], s: [0, 1, 0], a: [-1, 0, 0], d: [1, 0, 0], arrowup: [0, -1, 1], arrowdown: [0, 1, 1], arrowleft: [-1, 0, 1], arrowright: [1, 0, 1] }, down = new Set();
  const scr = (x, y) => { const a = G.at(0, 0, RZ), b = G.at(x, y, RZ), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const team = p => U.mode === 'two' && !U.net ? p : 0;
  function key(e) {
    const k = e.key.toLowerCase(), q = KEYS[k]; if (q) { const t = team(q[2]); if (!human(t)) return false; const f = scr(dirOf(t) * .1, 0), dt = q[0] * f[0] + q[1] * f[1]; if (dt > .7) { if (!e.repeat) doKick(t, 46); } else if (dt < -.7) { if (!e.repeat) doLift(t); } else down.add(k); return true; }
    if (k === ' ' || k === 'enter') { const t = team(k === ' ' ? 0 : 1); if (human(t) && !e.repeat) doKick(t, 46); return true; }
    const pk = { q: [0, -1], e: [0, 1], ',': [1, -1], '.': [1, 1] }[k]; if (pk) { const t = team(pk[0]); if (!human(t)) return false; S.pick[t] = (Math.max(0, S.act[t]) + pk[1] + 4) % 4; active(t); return true; }
    if (/^[0-4]$/.test(k)) { S.pick[0] = +k - 1; active(0); return true; } return false;
  }
  const up = e => down.delete(e.key.toLowerCase()); addEventListener('keyup', up); addEventListener('blur', () => down.clear());
  function keysNow() { keys[0] = keys[1] = 0; if (!down.size) return; const y = scr(0, .1); for (const k of down) { const q = KEYS[k]; if (!q) continue; const d = q[0] * y[0] + q[1] * y[1]; if (Math.abs(d) > .5) keys[team(q[2])] += Math.sign(d); } }
  // the rod buttons along each player's side of the table, by the handles
  const rb = document.createElement('div'); U.root.insertBefore(rb, U.$('.pb')); let rbs = [];
  function rodBtns() { rb.innerHTML = ''; rbs = []; if (!on() || S.solo) return; for (const t of [0, 1]) if (human(t)) for (let k = 0; k < 4; k++) { const e = document.createElement('button'); e.type = 'button'; e.className = 'rb'; e.textContent = LET[k]; e.setAttribute('aria-label', `${ROLE[k]} rod${U.mode === 'two' && !U.net ? (t ? ', player 2' : ', player 1') : ''}`); e.addEventListener('pointerdown', x => { x.stopPropagation(); x.preventDefault(); S.pick[t] = S.pick[t] === k ? -1 : k; active(t); snd.tone(.06, 880, .04, { type: 'triangle' }); }); rb.append(e); rbs.push({ e, t, k, x: -1, y: -1, c: '' }); } }
  function place() { if (!rbs.length) return; const hide = U.open() || !on(); for (const b of rbs) { b.e.hidden = hide; if (hide) continue; const r = rodsOf(b.t)[b.k], p = G.at(r.x, (b.t ? 1 : -1) * (W + RT + .06), TOP), x = clamp(p[0], 24 + U.ins.l, G.W - 24 - U.ins.r), y = clamp(p[1], 24 + U.ins.t, G.H - 24 - U.ins.b);
    if (Math.abs(x - b.x) > .5 || Math.abs(y - b.y) > .5) { b.x = x; b.y = y; b.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } const c = (S.act[b.t] === b.k ? 'rb on' : 'rb') + (S.pick[b.t] === b.k ? ' hand' : ''); if (c !== b.c) { b.c = c; b.e.className = c; } } }
  const api = U.api({ T: { get S() { return S; }, kick, think, align, serve, doKick, doLift, look, drop: () => { dropT = 0; } }, state, hear,
    frame(dt, m) { if (!G.size()) return; if (!G.VP) look(); keysNow(); tick(dt, m); draw(m); place(); }, ready: () => tex(TH).base.ok && tex(TH).glow.ok,
    join(st, me) { U.seat(st, me); S = fresh(); far = null; serve(0, 1); S.b.on = 0; load(st); } });
  const gone = api.destroy; api.destroy = () => { removeEventListener('keyup', up); gone(); }; return api;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Foosball;
