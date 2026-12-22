'use strict';
/* Boxing in an old gym at night, for the Games tab. games/boxing-<station>-base.jpg is the rendered gym seen from each of its three
   stations, -glow.jpg what lights up on the beat (the bulbs, the red neon, the machine's lamps). Pick one in the menu:
   Sparring: someone from games/sparring.js in front of you, throwing on the beat. Get out of the way, then hit what they leave open.
   Speed bag: tap left and right on the song's beats (its beat map when it has one, else the kicks), keep the bag rolling and the
     rhythm meter up. The bag swings on its swivel and rebounds off the board for real.
   Heavy bag: calls come in on the beat (jab, cross, hooks, uppercut); tap or swipe each as it lands. The bag swings and puffs dust.
   Punch machine: one big punch, a hard swipe up (or a swing of the phone), on the kick for a bonus, read off the dial.
   Rounds in turns: alone, against the computer, two people on this phone, or a friend at the party on theirs.
   Needs games/parlor.js, people.js and sparring.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/boxing.py. */
const Boxing = (() => {
const { clamp, mix, pose, qMul, qAxis, qRot, lathe, globe, crate, join, table, room, V } = Parlor, R = Math.random;
const EYES = { speed: [[-3.3, .1, 1.56], [-3.3, 1.15, 1.72]], heavy: [[0, -1.35, 1.5], [0, .7, 1.18]], machine: [[3.5, -.2, 1.6], [3.5, 1.3, 1.78]] }; EYES.fight = EYES.heavy;
const CAM = k => ({ eye: EYES[k][0], at: EYES[k][1], up: [0, 0, 1], tx: 1.0, ty: .9 });
const SB = [-3.3, 1.12, 1.844], HP = [0, .7, 3.42], DC = [3.5, 1.158, 2.10], HN = [3.5, 1.12, 1.66];
const FOCUS = { fight: [0, -.2, 1.42], speed: [-3.3, 1.12, 1.70], heavy: [0, .7, 1.12], machine: [3.5, 1.17, 1.80] };
const KINDS = ['fight', 'speed', 'heavy', 'machine'], KN = { fight: 'Sparring', speed: 'Speed bag', heavy: 'Heavy bag', machine: 'Punch machine' }, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
/* the challenge: timing windows (perfect, great, good; seconds), how long a call shows before it lands (lead), the least time between
   two speed-bag taps (sg) and two heavy-bag calls (hg), whether the hand and the side must match (strict), off-beats (off), doubles
   (dbl), notes to a round (n, hn), and for the machine its gain and how near the kick a punch must land for the bonus (bw) */
const CHL = [
  { win: [.075, .13, .2], lead: 1.6, sg: .6, hg: 1.0, strict: 0, off: 0, dbl: 0, gain: 1.08, bw: .15, n: 16, hn: 10 },
  { win: [.05, .095, .15], lead: 1.3, sg: .27, hg: .62, strict: 1, off: 0, dbl: 0, gain: 1, bw: .1, n: 24, hn: 12 },
  { win: [.04, .075, .12], lead: 1.1, sg: .2, hg: .46, strict: 1, off: 0, dbl: 1, gain: 1, bw: .075, n: 28, hn: 14 },
  { win: [.03, .055, .09], lead: .95, sg: .13, hg: .34, strict: 1, off: 1, dbl: 1, gain: .95, bw: .05, n: 32, hn: 16 }];
const LV = { easy: { miss: .16, e: .07, p: .56 }, normal: { miss: .07, e: .045, p: .73 }, hard: { miss: .025, e: .024, p: .87 } };   /* the computer: how often it misses, its timing, its punch */
const MODES = [['fight', 'Sparring', 'Three of them, one after another. They throw on the beat'], ['speed', 'Speed bag', 'Left, right, on the beat. Keep it rolling'], ['heavy', 'Heavy bag', 'Jabs, hooks and uppercuts as they are called'], ['machine', 'Punch machine', 'One big punch, harder on the kick'], ['dark', 'Lights out', 'Sparring, but the gym only lights up on the kick'], ['echo', 'Say it back', 'The bag shows a combination. Throw it from memory. It grows', 'here']];
const KIND = { fight: 'fight', dark: 'fight', speed: 'speed', heavy: 'heavy', echo: 'heavy', machine: 'machine' }, SAY = { jab: 660, cross: 880, lh: 523, rh: 784, up: 1047 };
let LEN = 45, SHORT = false;
const FIVE = [['D F', 'Left hook, jab'], ['J K', 'Cross, right hook'], ['Space', 'Uppercut']], FIVET = [['Tap left or right', 'Jab or cross', 'tap'], ['Swipe across', 'A hook, the way you swipe', 'drag'], ['Swipe up', 'Uppercut', 'flick']];
const HOW = {
  fight: { goal: 'Watch the shoulders. A glove pulls back, and the punch lands on the beat. Get out of its way, then hit them while they are off balance.',
    keys: [['← →', 'Slip left or right (or A D)'], ['↓', 'Duck, and hold it to hit the body (or S)'], ['F J', 'Left and right punch'], ['Space', 'The big uppercut, when you have a star']],
    mouse: [['Left and right button', 'Left and right punch, at the head or the body, wherever you point']],
    touch: [['Tap left or right', 'Punch. High for the head, low for the body', 'tap'], ['Swipe left or right', 'Slip that way', 'drag'], ['Swipe down', 'Duck', 'pull'], ['Swipe up', 'The big uppercut, when you have a star', 'flick']],
    tips: ['A straight punch: slip either way, or duck.', 'A hook, elbow out wide: duck, or slip away from it.', 'An uppercut, glove down low: slip. Never duck.', 'Get out of the way at the last moment for a star.', 'Hit where the gloves are not: gloves up, go for the body.'] },
  speed: { goal: 'Hit the bag left and right as each ring closes on its glove, and keep the bag rolling.', keys: [['F J', 'Left and right (or the arrows)']], mouse: [['Left and right button', 'Left and right hand']], touch: [['Tap left or right', 'That hand', 'tap']], tips: ['The rings close on the beat of the song.', 'The bar at the top is your rhythm. If it runs out, so does the round.'] },
  heavy: { goal: 'Each call lands on the beat. Throw that punch as its ring closes.', keys: [...FIVE, ['← → ↑', 'Jab, cross, uppercut, if you like the arrows better']], mouse: [['Left and right button', 'Jab and cross. The hooks need the keyboard']], touch: FIVET, tips: ['Keep four fingers on D F J K and a thumb on Space.', 'On Easy the kind of punch is enough; from Normal on it has to be the right one.'] },
  machine: { goal: 'One punch, as hard as you can. On the kick it hits harder.', keys: [['Hold Space', 'Wind up. Let go in the gold']], mouse: [['Hold and let go', 'Wind up. Let go in the gold']], touch: [['Swipe up, hard', 'Punch the pad', 'flick']], tips: ['Let go right on a kick in the song for a bonus.'] },
  echo: { goal: 'Watch the bag, then throw the same punches in the same order. Each time you get it, it grows by one.', keys: FIVE, touch: FIVET, tips: ['Each punch has its own note. Listening helps.', 'Three mistakes and it is over.'] } }; HOW.dark = { ...HOW.fight, goal: 'The gym only lights up on the kick. In between you have your ears: a high sound is a straight punch, a lower one a hook, the lowest an uppercut.' };
const JUDGE = ['Perfect', 'Great', 'Good'], PTS = [100, 70, 40], PUNCH = { jab: 'Jab', cross: 'Cross', lh: 'L hook', rh: 'R hook', up: 'Uppercut' };
const gauss = () => (R() + R() + R() + R() - 2) * .87;
const turnX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1], z = m[k][i + 2]; m[k][i + 1] = y * c - z * s; m[k][i + 2] = y * s + z * c; } return m; };
const turnZ = (m, a) => { const c = Math.cos(a), s = Math.sin(a); for (const k of ['a', 'n']) for (let i = 0; i < m[k].length; i += 3) { const x = m[k][i], y = m[k][i + 1]; m[k][i] = x * c - y * s; m[k][i + 1] = x * s + y * c; } return m; };
const sc = (m, k) => { for (let i = 0; i < m.a.length; i++) m.a[i] *= k; return m; };
const move = (m, o) => { for (let i = 0; i < m.a.length; i += 3) for (let k = 0; k < 3; k++) m.a[i + k] += o[k]; return m; };
const ell = (a, b, c, f) => (x, y, z) => { const r = 1 / Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2); return f ? r * f(x, y, z) : r; };
const rbox = (a, b, c) => (x, y, z) => 1 / Math.pow((x / a) ** 4 + (y / b) ** 4 + (z / c) ** 4, .25);
/** a matrix: place p, the axes of the frame B ([right, away, up] in the world) turned by q in that frame, sizes s along them */
const frameM = (p, B, q, s) => { const M = new Float32Array(16); for (let c = 0; c < 3; c++) { const a = qRot(q, [+(c === 0), +(c === 1), +(c === 2)]); for (let k = 0; k < 3; k++) M[c * 4 + k] = (a[0] * B[0][k] + a[1] * B[1][k] + a[2] * B[2][k]) * s[c]; } M[12] = p[0]; M[13] = p[1]; M[14] = p[2]; M[15] = 1; return M; };
const scaled = (M, sx, sy, sz) => { for (let i = 0; i < 3; i++) { M[i] *= sx; M[4 + i] *= sy; M[8 + i] *= sz; } return M; };
const W = [1, 1, 1, .5], CUFF = [.86, .84, .78, .55], STEEL = [.6, .6, .62, .25], IRON = [.06, .06, .065, .45], BRASS = [.78, .55, .22, .25], DARK = [.03, .028, .026, .5];
/* the right glove (the left one is drawn mirrored): the fist knuckles-forward along y, the thumb tucked in on the inside, the cuff */
function gloveParts() {
  const fist = move(globe(3, (x, y, z) => { const v = .62 + .38 * clamp(z * 1.6 + .75, 0, 1); return [v, v, v, .5]; }, ell(.061, .077, .057, (x, y, z) => (1 + .1 * Math.max(0, y) * (1 - .4 * Math.max(0, -z)) - .14 * Math.max(0, -y) * x * x) * (1 - .06 * Math.max(0, z) * Math.max(0, -y)))), [0, .045, .004]);
  const thumb = move(turnZ(turnX(globe(2, [.8, .8, .8, .5], ell(.022, .05, .025)), .15), -.2), [-.047, .05, -.012]);
  const cuff = move(turnX(lathe([[0, 0, W], [.043, 0, W], [.046, .012, W], [.047, .08, W], [.05, .1], [0, .1]], 28), -Math.PI / 2), [0, -.11, -.004]);
  const band = move(turnX(lathe([[.0475, 0, CUFF], [.0485, .004, CUFF], [.0485, .018, CUFF], [.0475, .022], [0, .022]], 28), -Math.PI / 2), [0, -.08, -.004]);
  const pip = []; for (let i = 0; i < 22; i++) { const P = j => { const f = (-150 + 300 * j / 22) * Math.PI / 180, c = Math.cos(f); return [.0595 * Math.sin(f) * (1 + .03 * c), .04 + .074 * c * (1 + .09 * Math.max(0, c)), -.012 - .01 * Math.max(0, c)]; }; pip.push(seg(P(i), P(i + 1), .0032, CUFF)); }
  return { leather: join(fist, thumb, cuff), cuff: join(band, ...pip), band: null };
}
/* the speed bag, hanging from its swivel (the top at 0), a teardrop; the heavy bag from its hook, the body and the dark straps and chain */
const speedParts = () => ({ body: lathe([[0, -.30, W], [.04, -.29, W], [.07, -.26, W], [.085, -.22, W], [.088, -.18, W], [.075, -.13, W], [.046, -.07, W], [.022, -.03, W], [.014, -.008], [0, 0]], 36), trim: join(lathe([[.0898, -.184, DARK], [.0898, -.176], [0, -.176]], 36), lathe([[.011, -.022, STEEL], [.011, 0], [0, 0]], 12), lathe([[.016, -.03, DARK], [.016, -.02], [0, -.02]], 16)) });
function heavyParts() {
  const z0 = -2.87, z1 = -1.70, r = .18, body = lathe([[0, z0, W], [.15, z0, W], [.178, z0 + .03, W], [.18, z0 + .08, W], [.18, z1 - .06, W], [.176, z1 - .025, W], [.15, z1], [0, z1]], 40);
  const tr = [lathe([[.184, z0 + .05, DARK], [.184, z0 + .085], [0, z0 + .085]], 40), lathe([[.184, z1 - .085, DARK], [.184, z1 - .05], [0, z1 - .05]], 40)];
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4, x = Math.cos(a) * r * .75, y = Math.sin(a) * r * .75; tr.push(seg([x, y, z1], [0, 0, z1 + .32], .006, IRON)); tr.push(move(crate(.0015, .0015, (z1 - z0) / 2 - .09, DARK), [Math.cos(a + .78) * (r + .002), Math.sin(a + .78) * (r + .002), (z0 + z1) / 2])); }
  tr.push(seg([0, 0, z1 + .32], [0, 0, -.02], .008, STEEL), move(sc(globe(1, IRON), .022), [0, 0, z1 + .32]));
  return { body, trim: join(...tr) };
}
/** a thin rod from a to b */
function seg(a, b, w, c) { const d = V.sub(b, a), l = V.len(d), m = crate(w, w, l / 2, c), z = V.norm(d), x = V.norm(Math.abs(z[2]) > .9 ? V.cross([1, 0, 0], z) : V.cross(z, [0, 0, 1])), y = V.cross(z, x), o = { a: [], n: m.n.slice(), c: m.c, i: m.i }; for (let i = 0; i < m.a.length; i += 3) { const p = [m.a[i], m.a[i + 1], m.a[i + 2] + l / 2], n = [m.n[i], m.n[i + 1], m.n[i + 2]]; for (let k = 0; k < 3; k++) { o.a.push(a[k] + x[k] * p[0] + y[k] * p[1] + z[k] * p[2]); o.n[i + k] = x[k] * n[0] + y[k] * n[1] + z[k] * n[2]; } } return o; }

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const modeOf = () => U && (on() ? U.run : U.mod) || 'fight';
  const did = (c, v) => { if (c.a == null) c.a = v(); return v() - c.a; }, LES = {
    fight: () => [{ say: { pc: 'Press ← or → to slip a punch to the side.', touch: 'Swipe left or right to slip a punch to the side.' }, done: () => FP.d === 'l' || FP.d === 'r' }, { say: { pc: 'Press ↓ to duck. Hold it to stay low.', touch: 'Swipe down to duck. Keep your finger there to stay low.' }, done: () => FP.d === 'd' },
      { say: { pc: 'F is your left hand, J your right. The mouse buttons do the same. Land three.', touch: 'Tap the left or right side to punch, high for the head, low for the body. Land three.' }, done: c => did(c, () => S.landed || 0) >= 3 },
      { say: { pc: 'Watch for a glove pulling back. The punch lands on the beat. Get out of the way of one.', touch: 'Watch for a glove pulling back. The punch lands on the beat. Swipe out of the way of one.' }, done: c => did(c, () => S.dodged || 0) >= 1 },
      { say: 'After a miss they sway with their gloves down. That is your moment. Get out of the way again, then land four.', done: c => { if (did(c, () => S.dodged || 0) >= 1 && c.b == null) c.b = S.landed || 0; return c.b != null && (S.landed || 0) - c.b >= 4; } },
      { say: { pc: 'Wait until the last moment to get away and you earn a star. Get one, then press Space for the big uppercut.', touch: 'Wait until the last moment to get away and you earn a star. Get one, then swipe up for the big uppercut.' }, done: () => gl[1].big && gl[1].t < .3 }],
    speed: () => [{ say: { pc: 'F is your left hand, J your right. Press each one as its ring closes on the glove. Eight good ones.', touch: 'Tap the left or right side as its ring closes on the glove. Eight good ones.' }, done: () => S.R.n[0] + S.R.n[1] + S.R.n[2] >= 8 }, { say: 'Now ten in a row.', done: () => S.R.combo >= 10 }],
    heavy: () => [{ say: { pc: 'F is a jab, J a cross. D is a left hook, K a right hook, Space the uppercut. Try each one.', touch: 'Tap for a jab or a cross, swipe across for a hook, up for the uppercut. Try a few.' }, done: c => { c.s = c.s || new Set(); for (const g of gl) if (g.t < .3) c.s.add(g.p); return c.s.size >= (U.touch ? 3 : 5); } }, { say: 'Now wait for the call, and throw it as the ring closes. Six of them.', done: c => did(c, () => S.R.n[0] + S.R.n[1] + S.R.n[2]) >= 6 }],
    machine: () => [{ say: { pc: 'Hold Space or the mouse button. Let go in the gold.', touch: 'Swipe up, hard, to punch the pad.' }, done: () => S.phase === 'swing' }, { say: 'Again, and this time let it land right on the kick of the song.', done: () => S.phase === 'swing' && S.res.beat }],
    echo: () => [{ say: 'Watch the bag, then throw the same punch.', done: () => S.ec && (S.ec.best || 0) >= 1 }, { say: 'It grows by one each time. Get to three.', done: () => S.ec && (S.ec.best || 0) >= 3 }] }, lesson = () => LES[U.run === 'echo' ? 'echo' : KIND[U.run] || 'fight']();
  const U = table(o, { id: 'boxing', short: q => { SHORT = q; LEN = q ? 35 : 45; }, name: 'Boxing gym', modes: MODES, get how() { return HOW[modeOf()] || HOW.fight; }, practice: 'Practice, no limit', lesson, lessonAny: true, onMod: k => { if (!keep.get('boxing-how-' + k)) { keep.set('boxing-how-' + k, 1); try { localStorage.removeItem('loudbox-how-boxing'); } catch (e) { /* a private window */ } } if (!on()) setKind(KIND[k]); }, challenge: 'Easy has wide timing and slower calls, and either hand will do; Hard tightens it and adds doubles; Pro is tighter still and puts punches on the off-beats.', onChallenge: () => { if (S && !U.on()) S.cl = CHL[1]; },
    looksTitle: 'Gloves and bag', looks: [['Classic red', '#9E1A14', '#5A2412', '#FFB060'], ['Gold', '#C08A1E', '#26262C', '#FFD27A'], ['Royal', '#1E3A8E', '#8E1E14', '#9FD0FF'], ['Black', '#1C1C1E', '#6E1A14', '#FF8A4A'], ['Ivory', '#D8D2C4', '#1E3A6E', '#FFF0D0'], ['Green', '#1E6E3A', '#3A2A1A', '#9FFFB0'], ['Pink', '#C8467A', '#26262C', '#FF9BD0']],
    motion: 'Punch with the phone in your hand: a hard jab forward. Left or right, as it moves.', swing: s => swing(s), cpu: 'Against the computer, rounds in turns:', solo: 'By yourself, for your best', two: 'Two players, taking turns here', friend: true,
    colors: { pt1: '#F6EFE4', pt2: '#CDB9A0', pbg: '22,14,12', pac: '#E2483A', pon: '#1A0604' }, start, stop, up: e => { if (['s', 'S', 'ArrowDown'].includes(e.key)) FP.held = false; }, over: () => S && S.phase === 'over', back: () => { bar(); hud(); }, key,
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} ${S.kind === 'machine' ? 'pounds, your hardest' : 'points'}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.boxing.up .sp{bottom:calc(var(--ib,0px) + 78px)}.boxing.duel .ht{bottom:calc(var(--ib,0px) + 60px)}.boxing .pl small{font-variant-numeric:tabular-nums}.boxing.up .ht{bottom:auto;top:calc(var(--it,0px) + 118px);max-width:calc(100% - 40px)}.bx{position:absolute;left:50%;translate:-50% 0;top:calc(var(--it,0px) + 70px);display:grid;justify-items:center;gap:5px;pointer-events:none;font-variant-numeric:tabular-nums}.bx .m{width:min(240px,52vw);height:9px;border-radius:5px;background:rgba(var(--pbg),.75);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16);overflow:hidden}.bx .m i{display:block;height:100%;width:50%;border-radius:5px;background:linear-gradient(90deg,#8E2A1C,#E2483A 55%,#FFC870);transition:width .12s}.bx .w{display:flex;gap:10px;align-items:baseline;padding:3px 12px;border-radius:14px;background:rgba(var(--pbg),.6);font-weight:650;font-size:15px}.bx .w:empty{display:none}.bx .w b{font-size:19px;letter-spacing:.02em}.bx .w em{font-style:normal;color:#FFC870}.bx.machine .m,.bx.echo .m{display:none}.bx.fight .m{width:min(300px,58vw);height:12px;border-radius:6px}.bx.fight .m i{background:linear-gradient(90deg,#8E2A1C,#E2483A);transition:width .2s}.sp{position:absolute;left:50%;translate:-50% 0;bottom:calc(var(--ib,0px) + 14px);display:flex;gap:12px;align-items:center;padding:8px 14px;border-radius:15px;background:rgba(var(--pbg),.72);pointer-events:none;font:650 14px/1.1 system-ui,sans-serif;color:#F6EFE4}.sp[hidden]{display:none}.sp .y{width:min(180px,34vw);height:10px;border-radius:5px;background:rgba(0,0,0,.5);overflow:hidden}.sp .y i{display:block;height:100%;background:linear-gradient(90deg,#3E8A52,#8FD08A);transition:width .2s}.sp u{width:19px;height:19px;background:rgba(255,255,255,.16);clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);display:block}.sp u.on{background:#FFC64A}.bx-c{position:absolute;translate:-50% -50%;padding:2px 9px;border-radius:11px;background:rgba(var(--pbg),.8);font:700 13px/1.2 system-ui,sans-serif;color:#F6EFE4;white-space:nowrap;pointer-events:none;letter-spacing:.03em}';
  U.root.append(st); const hudEl = document.createElement('div'); hudEl.className = 'bx'; hudEl.innerHTML = '<div class="m"><i></i></div><div class="w"></div>'; hudEl.hidden = true; U.root.insertBefore(hudEl, U.$('.say'));
  const spEl = document.createElement('div'); spEl.className = 'sp'; spEl.hidden = true; spEl.innerHTML = '<span>You</span><div class="y"><i></i></div><u></u><u></u><u></u>'; U.root.insertBefore(spEl, hudEl);
  const callEls = [0, 1, 2, 3, 4].map(() => { const e = document.createElement('div'); e.className = 'bx-c'; e.hidden = true; U.root.insertBefore(e, hudEl); return e; });
  const { G, snd } = U, B = o.base || 'games/', RMS = {}, TX = {};
  const rm = k => RMS[k] || (RMS[k] = room(G, CAM(k))), tex = k => TX[k] || (TX[k] = { base: G.texture(B + 'boxing-' + (k === 'fight' ? 'heavy' : k) + '-base.jpg'), glow: G.texture(B + 'boxing-' + (k === 'fight' ? 'heavy' : k) + '-glow.jpg') });
  const on = () => U && U.on(), best = (k, c) => +keep.get(`boxing-best-${k}-${c}`) || 0;
  let kind0 = KIND[U.mod] || 'fight';
  const stats = () => ({ pts: 0, combo: 0, max: 0, n: [0, 0, 0, 0], rhythm: .5, x2: 0, lost: false });
  const fresh = () => ({ kind: on() ? KIND[U.run] : S ? S.kind : kind0, ec: null, foe: 0, phase: 'free', t: 0, turn: 0, score: [0, 0], rd: [0, 0], last: [null, null], notes: [], made: 0, N: Infinity, R: stats(), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal', best: 0, pw: null, cpu: null, auto: 2 });
  S = fresh(); S.best = best(S.kind, 'normal');
  const me = () => U.who[S.turn] || {}, mine = () => on() && !me().cpu && !me().far && !U.open(), md = () => on() ? U.run : S.kind, rounds = () => U.free ? 1e9 : md() === 'echo' ? 1 : S.kind === 'machine' ? 3 : U.who.length > 1 ? SHORT ? 1 : 2 : 3;
  const ROUNDW = k => k === 'machine' ? 'Punch' : 'Round';
  function bar() {
    if (!on()) return; const n = rounds(), w = U.who.length;
    U.bar(U.who.map((x, i) => ({ name: x.name, big: S.score[i] + (i === S.turn && S.phase === 'play' && S.kind !== 'machine' ? S.R.pts : 0), on: w > 1 && i === S.turn && S.phase !== 'over',
      small: S.phase === 'over' ? (S.kind === 'machine' ? 'Hardest punch' : 'Final') : w < 2 || i === S.turn ? (U.free ? 'Practice' : md() === 'echo' ? 'Say it back' : `${ROUNDW(S.kind)} ${Math.min(n, S.rd[i] + (S.phase === 'show' ? 0 : 1))} of ${n}`) + (w < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(S.cl)] : '') : S.rd[i] >= n ? 'Done' : 'Next' })));
    U.hint(S.phase !== 'play' && S.phase !== 'aim' || S.rd[S.turn] > 0 || S.ec ? '' : me().far ? `${me().name} is boxing.` : me().cpu ? '' : hintText());
  }
  const hintText = () => S.kind === 'fight' ? (U.touch ? 'Swipe left, right or down to get out of the way. Then tap to hit back.' : '← → to slip, ↓ to duck, then F and J to hit back.') : S.kind === 'speed' ? (U.touch ? 'Tap the left or right side as each ring closes on its glove.' : 'F and J, or the mouse buttons, as each ring closes on its glove.') : S.kind === 'heavy' ? (U.touch ? 'Tap left for a jab, right for a cross; swipe across for a hook, up for an uppercut, as each call lands.' : 'D F J K and Space, as each call lands.') : U.touch ? 'Swipe up hard to punch the pad. On the kick it hits harder.' : 'Hold the button or Space, and let go in the gold. On the kick it hits harder.';
  let hudTxt = ''; function hud() { const show = on() && !U.open() && S.kind !== 'machine' && (S.phase === 'play' || S.phase === 'ready' || S.phase === 'show'); hudEl.hidden = !show; hudEl.classList.toggle('machine', S.kind === 'machine'); hudEl.classList.toggle('fight', S.kind === 'fight'); hudEl.classList.toggle('echo', !!S.ec); const fi = show && S.kind === 'fight'; spEl.hidden = !fi || !!me().far; U.root.classList.toggle('duel', !spEl.hidden); if (!show) return; const r = S.R; hudEl.firstChild.firstChild.style.width = Math.round((fi ? clamp(ring.O.hp, 0, 1) : r.rhythm) * 100) + '%'; if (fi) { spEl.children[1].firstChild.style.width = Math.round(FP.hp * 100) + '%'; for (let i = 0; i < 3; i++) spEl.children[2 + i].classList.toggle('on', FP.star > i); if (spEl.firstChild.textContent !== (me().you ? 'You' : me().name)) spEl.firstChild.textContent = me().you ? 'You' : me().name; } const j = S.jw && time - S.jw.at < .6 ? S.jw : null, t = (j ? `<b style="color:${!j.good && j.bad || j.w === 'Miss' ? '#E2867A' : j.w === 'Perfect' ? '#FFD27A' : '#F6EFE4'}">${j.w}</b>` : '') + (fi && ring.man ? `<span>${ring.man.name}${S.phase === 'play' && !U.free ? ` · ${Math.max(0, Math.ceil(LEN - S.t))}` : ''}</span>` : S.ec ? `<span>${S.ec.st === 'show' ? 'Watch' : `${S.ec.i} of ${S.ec.seq.length}`}</span><span>${3 - S.ec.miss} left</span>` : '') + (r.combo > 2 ? `<span>${r.combo} ${fi ? 'in a row' : 'combo'}</span>` : '') + (time < r.x2 ? ' <em>x2</em>' : ''); if (t !== hudTxt) { hudTxt = t; hudEl.lastChild.innerHTML = t; bar(); } }
  // ---- the beat: the song's beat map when it has one (m.map, m.t), else the kicks as they come, else a steady 120 to the minute
  let time = 0, flash = 0, shake = 0, lastK = -9, T = .5, tm = null; const clk = { src: '', t: 0, ft: 0, map: null, ch: null, K: [], A: 0, P: .5, ok: false, last: -9 };
  const chartOf = m => m._boxing || (m._boxing = { T: Float64Array.from(m.notes, Number), L: m.nlane ? Uint8Array.from(m.nlane) : null, J: m.njump ? Uint8Array.from(m.njump, Number) : null });
  function song(m, dt) {
    const map = m.map && m.map.notes && m.map.notes.length && m.t != null && m.synced !== false ? m.map : null;
    if (map) { const t = +m.t; if (clk.src !== 'map' || map !== clk.map || t < clk.t - .12 || t > clk.t + .8) { clk.src = 'map'; clk.map = map; clk.ch = chartOf(map); jumped(t); } clk.t = t; return; }
    if (clk.src !== 'live') { clk.src = 'live'; clk.ft = clk.t; clk.K = []; clk.ok = false; }
    clk.ft += dt; clk.t = clk.ft; if (!m.onKick) { if (clk.ok && clk.t - clk.last > Math.max(2.6, clk.P * 5)) clk.ok = false; return; }
    const t = clk.t, v = clk; v.K.push(t); if (v.K.length > 14) v.K.shift(); v.last = t; const d = []; for (let i = 1; i < v.K.length; i++) { let x = v.K[i] - v.K[i - 1]; while (x > 1.05) x /= 2; if (x >= .26) d.push(x); }
    if (d.length >= 2) { d.sort((a, b) => a - b); const med = d[d.length >> 1]; v.P = v.ok ? v.P + (med - v.P) * .25 : med; }
    if (!v.ok && d.length >= 2) { v.ok = true; v.A = t; } else if (v.ok) { const k = Math.round((t - v.A) / v.P), e = t - (v.A + k * v.P); if (Math.abs(e) < v.P * .3) v.A += e * .3; }
  }
  function jumped(t) { const was = S.notes.length; S.notes = S.notes.filter(n => n.done); S.made -= was - S.notes.length; S.lastT = t; }   /* a new song, or a jump in this one: the calls not yet played go */
  const per = () => clk.src === 'map' ? (clk.map.bpm ? 60 / clk.map.bpm : .5) : clk.ok ? clk.P : .5;
  /** the first beat after x */
  function beatAfter(x) {
    if (clk.src === 'map') { const a = clk.ch.T; let lo = 0, hi = a.length; while (lo < hi) { const md = (lo + hi) >> 1; if (a[md] <= x) lo = md + 1; else hi = md; } return lo < a.length ? [a[lo], lo] : [x + per(), -1]; }
    const A = clk.ok ? clk.A : 0, P = per(); return [A + (Math.floor((x - A) / P + 1e-6) + 1) * P, -1];
  }
  const COMBOS = [['jab', 'cross'], ['jab', 'jab', 'cross'], ['jab', 'cross', 'lh'], ['cross', 'lh', 'cross'], ['jab', 'up', 'cross'], ['lh', 'rh'], ['jab', 'cross', 'lh', 'rh'], ['up', 'lh', 'cross'], ['jab', 'cross', 'up']];
  const HAND = { jab: 0, cross: 1, lh: 0, rh: 1, up: 1 }, fam = p => p === 'up' ? 'u' : p[1] === 'h' ? 'h' : 's';
  /** the calls of a round, a few at a time, as the song gets to them */
  function feed(now) {
    const L = S.cl, lead = L.lead, gap = S.kind === 'speed' ? L.sg : L.hg; let lt = S.lastT;
    while (S.made < S.N && lt < now + lead + .05) {
      let [t, j] = beatAfter(Math.max(lt + gap - .03, S.from));
      const P = clk.src === 'map' ? Math.max(.25, t - lt) : per();
      if (L.off && S.made && t - lt >= gap * 2 && R() < .4) t = lt + (t - lt) / 2;   /* Pro: one on the off-beat */
      const n = { t, done: 0, q: -1 };
      if (S.kind === 'speed') { const ln = clk.src === 'map' && clk.ch.L && j >= 0 ? clk.ch.L[j] : (S.made * 7) % 11; n.h = L.strict && S.cl !== CHL[1] ? ln & 1 : S.made % 2; }
      else { if (!S.combo || !S.combo.length) S.combo = COMBOS[Math.floor(R() * COMBOS.length)].slice(); n.p = S.combo.shift(); n.h = HAND[n.p]; }
      S.notes.push(n); S.made++; lt = t;
      if (L.dbl && S.made < S.N && S.kind === 'heavy' && (n.p === 'jab' || n.p === 'cross') && R() < .3) { const t2 = t + Math.max(.2, Math.min(.3, P / 2)); S.notes.push({ t: t2, done: 0, q: -1, p: n.p, h: n.h, dbl: 1 }); S.made++; lt = t2; }   /* doubles */
    }
    S.lastT = lt;
  }
  const tin = () => clk.t + (performance.now() - (S.frameAt || performance.now())) / 1000 * (clk.src === 'map' ? 1 : 1);
  // ---- the things that move: the gloves, the speed bag, the heavy bag, the machine's pad and needle, the dust
  const gl = [{ t: 9, p: 'speed', k: 0, hit: true }, { t: 9, p: 'speed', k: 0, hit: true }], sb = { a: 0, va: 0, b: 0, vb: 0 }, hb = { a: 0, va: 0, b: 0, vb: 0, tw: 0, vt: 0, z: 0, vz: 0, wob: 0 }, pad = { a: 0, va: 0 }, ndl = { v: 0, to: 0, hold: 0, vel: 0 }; let dust = [];
  const DUR = { speed: .16, jab: .26, cross: .28, lh: .32, rh: .32, up: .3, machine: .34 }, REACH = { speed: .5, jab: .3, cross: .3, lh: .38, rh: .38, up: .36, machine: .3 };
  const SPOT = { jab: [-.07, -.172, -2.15], cross: [.07, -.172, -2.15], lh: [-.15, -.1, -2.2], rh: [.15, -.1, -2.2], up: [0, -.172, -2.48] };
  const hbQ = () => qMul(qAxis(0, 1, 0, -hb.b), qMul(qAxis(1, 0, 0, hb.a), qAxis(0, 0, 1, hb.tw))), sbQ = () => qMul(qAxis(0, 1, 0, -sb.b), qAxis(1, 0, 0, sb.a));
  const onBag = p => { const r = qRot(hbQ(), SPOT[p]); return [HP[0] + r[0], HP[1] + r[1], HP[2] + r[2] + hb.z]; };
  const sbFront = () => { const r = qRot(sbQ(), [0, -.08, -.19]); return [SB[0] + r[0], SB[1] + r[1], SB[2] + r[2]]; };
  /** a punch: the glove goes out, and what it meets takes the blow when it gets there. k: how clean (1 perfect … .5 stray) */
  function punch(h, p, k) { const g = gl[h]; if (g.t < DUR[g.p] * .45 && g.p !== 'speed') return; Object.assign(g, { t: 0, p, k, hit: false }); snd.noise(.02 + .02 * k, 2400, .09, { to: 900, q: .8 }); }
  function contact(h) {
    const g = gl[h], k = g.k, p = g.p; g.hit = true; if (S.kind === 'fight') return landed(h); shake = Math.max(shake, S.kind === 'speed' ? .12 : .25 + .4 * k);
    if (p === 'speed') { sb.va = 13 + 4 * k + .15 * Math.abs(sb.va); sb.vb += (h ? -1 : 1) * (.8 + R() * .6); snd.noise(.09 + .05 * k, 1150, .05, { q: 1.2 }); snd.tone(.05 * k, 190, .05, { to: 120 }); }
    else if (p === 'machine') { pad.va = 5 + 9 * k; snd.tone(.24, 92, .22, { to: 52 }); snd.noise(.18, 380, .15, { type: 'lowpass', to: 140 }); puff(padFront(), 7, 1); }
    else {
      const at = onBag(p); if (p === 'jab' || p === 'cross') { hb.va += .32 * k; hb.vb += (h ? -1 : 1) * .05; hb.vt += (h ? 1 : -1) * .4; } else if (p === 'lh' || p === 'rh') { const s = p === 'lh' ? 1 : -1; hb.vb += s * .3 * k; hb.vt -= s * 2.4 * k; } else { hb.va += .16 * k; hb.vz += .5 * k; }
      hb.wob = 1; snd.tone(.2 * k, 96, .2, { to: 56 }); snd.noise(.15 * k, 420, .14, { type: 'lowpass', to: 150 }); snd.noise(.022, 5200, .2, { type: 'highpass', at: .03 }); puff(at, 8 + Math.round(10 * k), k);
    }
    if (U.touch && navigator.vibrate && mine()) navigator.vibrate(p === 'machine' ? 30 : p === 'speed' ? 6 : 14);
  }
  /* the dust: little clouds of the bag's old chalk, lit by the gym's lamps like everything else in it */
  function puff(at, n, k) { for (let i = 0; i < n && dust.length < 48; i++) { const a = R() * 6.28, u = .1 + R() * .35 * k; dust.push({ p: at.map(v => v + (R() - .5) * .05), v: [Math.cos(a) * u, -.15 - R() * .3 * k, Math.sin(a) * u * .6 + .06], r0: .006 + R() * .01, r1: .025 + R() * .035 * (.5 + k), t: 0, life: .6 + R() * .7, c: .62 + R() * .2 }); } }
  const padFront = () => { const c = Math.cos(pad.a), s = Math.sin(pad.a); return [HN[0], HN[1] - .06 * c + .24 * s, HN[2] - .24 * c - .06 * s]; };
  // ---- sparring: you (FP) in front of the one in games/sparring.js, and what each of you lands
  const FP = { x: 0, d: '', dt: 9, held: false, y: 0, hp: 1, star: 0, up: 0, n: 0, fell: 0 }, wrd = (w, good, bad) => { S.jw = { w, at: time, good, bad }; hudTxt = ''; };
  const pay = (n, c = 1) => { if (me().far) return; const r = S.R; if (c) { r.combo++; r.max = Math.max(r.max, r.combo); } r.pts += Math.round(n * (1 + Math.min(r.combo, 20) / 20) * (time < r.x2 ? 2 : 1)); };
  function duck(d) { if (FP.hp <= 0) { rise(); return true; } if (FP.d && FP.dt < .5 || S.phase !== 'play') return false; FP.d = d; FP.dt = 0; snd.noise(.045, 900, .14, { to: 300, q: .7 }); if (U.net && o.send && mine()) o.send({ k: 'mv', d }); return true; }
  const rise = () => { if (FP.hp > 0 || FP.fell < .6) return; FP.up++; shake = .15; if (FP.up >= 8) { FP.hp = .5; FP.up = 0; wrd('Back up', true); } };
  /** throw at them: h your hand, high the head, big the uppercut a star buys */
  function fist(h, high = true, big = false) { if (S.phase !== 'play') return; if (FP.hp <= 0) return rise(); if (FP.d && FP.dt < .3 && FP.d !== 'd') return; const g = gl[h]; if (g.t < DUR[g.p] * .7) return; if (big) { if (!FP.star) { wrd('No star yet', false); return; } FP.star--; } g.t = 9; punch(h, big ? 'up' : h ? 'cross' : 'jab', big ? 1 : .8); g.high = high; g.big = big; g.to = ring.at(high); if (U.net && o.send && mine()) o.send({ k: 'fist', h, high, big }); }
  const ring = Sparring.make(G, snd, { now: () => clk.t, beat: x => beatAfter(x)[0], per: () => per(), ch: () => CHL.indexOf(S.cl), bot: () => bot(), level: () => ({ easy: .5, normal: .72, hard: .9 })[on() ? U.level : ''] || .8, P: FP, move: duck, punch: fist, loud: () => md() === 'dark' ? 2.6 : 1, word: wrd,
    dodged(p, mv) { if (p) { if (FP.star < 3) FP.star++; pay(15); snd.tone(.05, 1318, .3, { type: 'triangle' }); } wrd(p ? 'Slick. A star' : 'Missed you', true); S.dodged = (S.dodged || 0) + 1; },
    hurt(d, mv) { const soft = mv.k === 's' && !FP.d && gl[0].t > .3 && gl[1].t > .3, k = d / 100 * [.7, 1, 1.15, 1.35][CHL.indexOf(S.cl)] * (soft ? .45 : 1); if (FP.hp > 0 && !me().far) FP.hp = Math.max(0, FP.hp - k); S.R.combo = 0; if (!soft && FP.star) FP.star--; shake = soft ? .5 : 1.25; FP.kx = mv.e * (soft ? .3 : 1); snd.tone(soft ? .14 : .24, soft ? 150 : 84, .22, { to: 46 }); snd.noise(soft ? .12 : .2, 500, .14, { type: 'lowpass', to: 150 }); if (navigator.vibrate && U.touch && mine()) navigator.vibrate(soft ? 25 : 70); wrd(soft ? 'Blocked' : 'Ouch', false, !soft); if (FP.hp <= 0) { FP.up = 0; FP.fell = 0; FP.n = 0; U.say(bot() ? 'Down!' : U.touch ? 'Down! Tap to get up' : 'Down! Hit any key to get up', 1800, true); } },
    down(ko, n) { pay(150, 0); flash = 1; shake = .8; crowd(ko ? .16 : .11); U.say(ko ? 'Knockout!' : 'Down!', 1300, true); }, count(c, ko) { if (!ko || c > 2) { if (on()) U.say(String(c), 480, true); snd.tone(.05, 740, .07, { type: 'triangle' }); } },
    over() { if (S.phase !== 'play') return; if (U.free || !on() || me().far) { S.foe++; ring.face(S.foe); FP.hp = 1; if (on()) U.say(ring.man.name, 1200, true); return; } const left = Math.max(0, Math.round(LEN - S.t)); S.R.pts += 200 + left * 5; done(S.R.pts); } });
  const crowd = v => { snd.noise(v, 900, 1.4, { type: 'bandpass', q: .6, to: 1300, atk: .12 }); snd.noise(v * .6, 2400, 1.1, { type: 'bandpass', q: .8, atk: .2 }); };
  function landed(h) {   /* your glove got there */
    const g = gl[h], big = g.big, r = ring.struck(h, g.high, big), at = ring.at(g.high); if (r === 'air') return; shake = Math.max(shake, big ? 1 : r === 'block' ? .12 : .3);
    if (r === 'block') { wrd('Blocked', false); S.R.combo = 0; return; } snd.tone(big ? .26 : .17, g.high ? 118 : 84, big ? .3 : .16, { to: 48 }); snd.noise(big ? .24 : .13, g.high ? 1100 : 420, .09, { type: 'lowpass', to: 200 }); sweat(at, big ? 26 : r === 'open' ? 12 : 6, h);
    const P2 = { open: 20, land: 10, graze: 5, taunt: 25, big: 60 }[r]; pay(P2); if (r === 'taunt' && FP.star < 3) FP.star++; wrd(big ? 'Uppercut!' : r === 'open' ? 'Clean' : r === 'taunt' ? 'Serves them right' : r === 'graze' ? 'Too soon' : g.high ? 'Head' : 'Body', r !== 'graze'); S.landed = (S.landed || 0) + 1;
  }
  const sweat = (at, n, h) => { for (let i = 0; i < n && dust.length < 60; i++) { const a = R() * 6.28, u = .5 + R() * 1.3; dust.push({ wet: 1, p: at.map(v => v + (R() - .5) * .10), v: [Math.cos(a) * u + (h ? -.9 : .9), -.3 - R() * .8, Math.sin(a) * u * .8 + .8], r0: .0035 + R() * .005, r1: .003, t: 0, life: .45 + R() * .4, c: 1 }); } };
  function fight(dt, m) {
    const was = FP.d; FP.dt += dt; if (FP.d && FP.dt > (FP.d === 'd' && FP.held && FP.dt < 1.1 ? 9 : .44)) FP.d = ''; FP.x = mix(FP.x, FP.d === 'l' ? -1 : FP.d === 'r' ? 1 : 0, 1 - Math.exp(-dt * (FP.d ? 26 : 11))); FP.y = mix(FP.y, FP.hp <= 0 ? 1.5 : FP.d === 'd' ? 1 : 0, 1 - Math.exp(-dt * (FP.d ? 24 : 9))); FP.kx = (FP.kx || 0) * Math.exp(-dt * 7);
    const P = per(); ring.tick(dt, (clk.t - (clk.ok ? clk.A : 0)) / P); if (S.phase !== 'play') return;
    if (FP.hp <= 0) { FP.fell += dt; if (bot() && R() < dt * 5) rise(); else if (!bot()) FP.up = Math.max(0, FP.up - dt * 1.2); const c = Math.floor((FP.fell - .9) / .7) + 1; if (FP.fell > .9 && c > FP.n) { FP.n = c; if (on()) U.say(String(c), 520, true); snd.tone(.05, 620, .07, { type: 'triangle' }); if (c >= 10) { if (U.free || !on() || me().far) { FP.hp = 1; } else done(S.R.pts); return; } } }
    if (on() && !U.free && S.t > LEN && ring.O.st !== 'down' && !me().far) { [0, .22, .44].forEach(t => { snd.tone(.09, 1318.5, 1, { type: 'sine', at: t }); snd.tone(.05, 1975, .7, { type: 'sine', at: t }); }); done(S.R.pts + Math.round(FP.hp * 100)); }
  }
  // ---- say it back: the bag shows a combination, you throw it from memory
  const ALLP = ['jab', 'cross', 'lh', 'rh', 'up'], note = (p, v = .10) => { snd.tone(v, SAY[p], .22, { type: 'triangle' }); snd.tone(v * .4, SAY[p] * 2, .14, { type: 'sine' }); };
  const grow = () => { const e = S.ec; e.seq.push(ALLP[R() * 5 | 0]); e.st = 'show'; e.i = 0; e.at = beatAfter(clk.t + .7)[0]; e.f = null; hudTxt = ''; };
  function echo(dt) {
    const e = S.ec, now = clk.t; if (e.f && (e.f.t += dt) > .42) e.f = null; if (Math.abs(e.at - now) > 4) e.at = now + .4;
    if (e.st === 'show') { if (now >= e.at) { if (e.i >= e.seq.length) { e.st = 'do'; e.i = 0; e.wait = 0; U.say(bot() ? me().name || '' : 'Your turn', 700); hudTxt = ''; return; } const p = e.seq[e.i++]; e.f = { p, t: 0 }; note(p); e.at = beatAfter(Math.max(now, e.at) + Math.max(.34, .62 - e.seq.length * .02) - .03)[0]; } }
    else if (e.st === 'do') { e.wait += dt; if (bot()) { if (e.wait > .42) { const L = ({ easy: .88, normal: .94, hard: .975 }[on() ? U.level : ''] || .95) - e.seq.length * .005; said(R() < L ? e.seq[e.i] : ALLP[R() * 5 | 0]); } } else if (e.wait > 4) said(''); }
    else if (e.st === 'gap' && (e.wait += dt) > .9) { if (e.miss >= 3 && !U.free) return done(S.R.pts); if (e.again) { e.again = false; e.st = 'show'; e.i = 0; e.at = beatAfter(clk.t + .3)[0]; } else grow(); }
  }
  function said(p) {
    const e = S.ec; if (e.st !== 'do') return; e.wait = 0; if (p) { note(p, .07); punch(HAND[p], p, .9); } if (p === e.seq[e.i]) { e.i++; hudTxt = ''; S.R.combo++; S.R.max = Math.max(S.R.max, S.R.combo); S.R.pts += 5; if (e.i >= e.seq.length) { S.R.pts += e.seq.length * 10; e.st = 'gap'; e.best = Math.max(e.best || 0, e.seq.length); U.say(`${e.seq.length} in order`, 800, true); } return; }
    e.miss++; S.R.combo = 0; e.st = 'gap'; e.again = true; wrd('Miss', false, true); snd.tone(.08, 130, .3, { to: 80 }); U.say(p ? `It was a ${PUNCH[e.seq[e.i]].toLowerCase()}` : 'Too slow', 900);
  }
  // ---- the player's calls met (or not)
  const lvl = () => on() ? LV[U.level] || LV.normal : { miss: .02, e: .02, p: .8 }, bot = () => !on() || !!me().cpu;
  function judgeWord(w, good) { S.jw = { w, at: time, good }; hudTxt = ''; }
  function hitNote(n, q, h) {
    const r = S.R; n.done = 1; n.q = q; r.combo++; r.max = Math.max(r.max, r.combo); r.n[q]++; r.pts += Math.round(PTS[q] * (1 + Math.min(r.combo, 20) / 20) * (time < r.x2 ? 2 : 1)); r.rhythm = Math.min(1, r.rhythm + [.07, .04, .015][q]);
    judgeWord(JUDGE[q], q < 2); punch(h, n.p || 'speed', [1, .85, .68][q]); if (r.combo % 10 === 0) snd.tone(.03, 1046.5, .3, { type: 'triangle' });
    if (U.net && o.send && mine()) o.send({ k: 'hit', h, p: n.p || 'speed', q });
  }
  function missed(n) { const r = S.R; n.done = 2; r.combo = 0; r.n[3]++; r.rhythm = Math.max(0, r.rhythm - [.08, .11, .13, .16][CHL.indexOf(S.cl)]); judgeWord('Miss', false); if (!bot()) snd.tone(.02, 130, .14, { to: 92 }); if (S.kind === 'speed' && r.rhythm <= 0 && on()) { r.lost = true; S.N = S.made; for (const x of S.notes) if (!x.done) x.done = 2; } }
  /** the player's hand: h (0 left, 1 right) on the speed bag; p, a punch, at the heavy bag; at: when, in song time */
  function input(h, p, at) {
    if (S.ec) { if (mine() && S.phase === 'play' && S.ec.st === 'do') said(p); return; }
    if (!mine() || S.phase !== 'play') { if (mine() && S.phase !== 'show') punch(h, p || 'speed', .5); return; }
    const L = S.cl, w = L.win, like = (n) => S.kind === 'speed' ? !L.strict || n.h === h : L.strict ? n.p === p : fam(n.p) === fam(p);
    let b = null, bd = 9; for (const n of S.notes) { if (n.done) continue; const d = Math.abs(at - n.t); if (d <= w[2] && d < bd && like(n)) { b = n; bd = d; } }
    if (b) return hitNote(b, bd < w[0] ? 0 : bd < w[1] ? 1 : 2, h);
    punch(h, p || 'speed', .5); S.R.rhythm = Math.max(0, S.R.rhythm - (L.strict ? .05 : .025)); if (L.strict && S.kind === 'heavy') S.R.combo = 0;
  }
  function judge(now) {
    const w = S.cl.win, L = lvl(); if (me().far) return;
    for (const n of S.notes) { if (n.done) continue; if (bot()) { if (n.e == null) n.e = gauss() * L.e; if (n.t + n.e <= now) { if (R() < L.miss) missed(n); else { const d = Math.abs(n.e); hitNote(n, d < w[0] ? 0 : d < w[1] ? 1 : 2, n.h); } } } else if (n.t < now - w[2]) missed(n); }
    if (S.notes.length > 40) S.notes = S.notes.filter(n => !n.done || n.t > now - 1);
  }
  // ---- rounds, in turns
  const state = () => ({ who: U.who.map(w => w.name), md: U.run, turn: S.turn, score: S.score.slice(), rd: S.rd.slice(), kind: S.kind, phase: S.phase === 'over' ? 'over' : 'ready' });
  function load(m) { setKind(KIND[U.run] || 'speed', true); S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99999)); S.rd = (m.rd || [0, 0]).map(v => clamp(v | 0, 0, 9)); S.cl = CHL[U.ch()]; S.ck = U.challenge; bar(); if (m.phase === 'over') { S.phase = 'over'; bar(); U.say(won(S.score), 3000, true); } else round(); }
  function start() { S = fresh(); S.best = best(U.run, S.ck); dust = []; bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); round(); }
  function stop() { S = fresh(); S.best = best(S.kind, 'normal'); callEls.forEach(e => { e.hidden = true; }); hud(); }
  function round() {
    S.phase = 'ready'; S.t = 0; S.R = stats(); S.notes = []; S.made = 0; S.combo = null; S.jw = null; S.N = !on() ? Infinity : S.kind === 'speed' ? S.cl.n : S.cl.hn; S.from = clk.t + .5; S.lastT = clk.t; S.pw = null; S.cpu = null; ndl.hold = 0; if (U.free || !on()) S.N = Infinity;
    S.ec = md() === 'echo' ? { seq: [], st: 'gap', i: 0, miss: 0, wait: 0, at: clk.t } : null; if (S.kind === 'fight') { ring.face(!on() ? R() * 3 | 0 : U.free ? S.foe : S.rd[S.turn]); Object.assign(FP, { x: 0, y: 0, d: '', dt: 9, hp: 1, star: 0, up: 0 }); if (S.ec) S.ec.seq = []; }
    if (on()) { const n = rounds(), w = me(); U.say((U.who.length > 1 ? (w.you && U.net ? 'You' : w.name) + ' · ' : '') + (S.kind === 'machine' ? (U.free ? 'As many as you like' : `Punch ${S.rd[S.turn] + 1}`) : S.kind === 'fight' ? ring.man.name : S.ec ? 'Watch the bag' : U.free ? 'Practice' : `Round ${S.rd[S.turn] + 1} of ${n}`), 1300, true); snd.tone(.05, 1318.5, 1.1, { type: 'sine' }); snd.tone(.03, 659.3, 1.2, { type: 'sine', at: .01 }); }
    bar(); hud();
  }
  function done(pts, far) {   /* the round is over: its points; the machine keeps your hardest punch */
    if (!on()) { S.phase = 'free'; S.t = 0; return; } S.phase = 'show'; S.t = 0; const i = S.turn; S.last[i] = pts; S.score[i] = S.kind === 'machine' ? Math.max(S.score[i], pts) : S.score[i] + pts; S.rd[i]++;
    if (U.net && o.send && !far && mine()) o.send({ k: 'done', pts }); bar(); hud();
    if (S.kind === 'machine') return; if (S.kind === 'fight') { U.say(far ? `${me().name}: ${pts}` : FP.hp <= 0 ? `Out for the count · ${pts}` : `${pts} points` + (ring.O.ko ? ' · knockout' : ring.O.downs ? ` · ${ring.O.downs} down` : ''), 2000, true); return; } if (S.ec) { U.say(far ? `${me().name}: ${pts}` : `${pts} points · ${S.ec.best || 0} in order`, 2000, true); return; } const r = S.R, tot = r.n[0] + r.n[1] + r.n[2] + r.n[3], acc = tot ? Math.round((r.n[0] + r.n[1] * .8 + r.n[2] * .5) / tot * 100) : 0;
    U.say(far ? `${me().name}: ${pts}` : r.lost ? `Lost the rhythm · ${pts}` : `${pts} points · ${acc}% · best combo ${r.max}`, 1700, true);
  }
  function next() {
    if (U.guest) return; const n = U.who.length, N = rounds(); if (U.free) { round(); return; } if (S.rd.slice(0, n).every(v => v >= N)) return over();
    let t = S.turn; do t = (t + 1) % n; while (S.rd[t] >= N); S.turn = t; if (U.net && o.send) o.send({ k: 'state', st: state() }); round();
  }
  function over() {
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set(`boxing-best-${md()}-${S.ck}`, S.best); } bar(); hud(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    U.say(U.who.length > 1 ? won(S.score) : `${S.score[0]}${S.kind === 'machine' ? ' pounds' : ' points'}`, 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, 1700);
  }
  function setKind(k) { if (!KINDS.includes(k)) return; if (S.kind !== k) { S.kind = k; S.notes = []; S.made = 0; dust = []; gl.forEach(g => { g.t = 9; g.hit = true; }); } if (!on()) { S.best = best(k, 'normal'); round(); } }
  // ---- the machine: one punch, its strength from the swipe (or the phone's swing), more on the kick
  const kickNear = () => Math.min(time - lastK, Math.abs(lastK + T - time));
  function hitMachine(power) {
    if (S.phase !== 'aim' || (!mine() && on() && !bot())) return; const L = S.cl, beat = kickNear() < L.bw, v = clamp(power, 0, 1.08);
    const pts = clamp(Math.round(v * 880 * L.gain * (beat ? 1.12 : 1) + (R() - .5) * 14), 20, 999); strikeM({ pts, beat });
    if (U.net && o.send && mine()) o.send({ k: 'punch', pts, beat });
  }
  function strikeM(r) { S.res = r; S.phase = 'swing'; S.t = 0; S.pw = null; punch(1, 'machine', clamp(r.pts / 900, .35, 1)); ndl.to = r.pts / 1000; ndl.hold = 0; U.hint(''); }
  ring.load(B);
  // ---- each moment
  function physics(dt) {
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      sb.va += (-52 * Math.sin(sb.a) - .7 * sb.va) * h; sb.vb += (-52 * Math.sin(sb.b) - 1.4 * sb.vb) * h; sb.a += sb.va * h; sb.b += sb.vb * h;   /* the speed bag on its swivel */
      if (Math.abs(sb.a) > 1.22) { const v = Math.abs(sb.va); sb.a = Math.sign(sb.a) * 1.22; sb.va = -sb.va * .66; if (v > 2.5 && S.kind === 'speed') snd.noise(Math.min(.09, v * .006), sb.a > 0 ? 620 : 760, .035, { q: 1.4 }); }   /* off the board, back and front */
      if (Math.abs(sb.b) > .6) { sb.b = Math.sign(sb.b) * .6; sb.vb *= -.5; }
      hb.va += (-3.9 * Math.sin(hb.a) - .45 * hb.va) * h; hb.vb += (-3.9 * Math.sin(hb.b) - .45 * hb.vb) * h; hb.vt += (-5 * hb.tw - 1.1 * hb.vt) * h; hb.vz += (-140 * hb.z - 9 * hb.vz) * h; hb.a += hb.va * h; hb.b += hb.vb * h; hb.tw += hb.vt * h; hb.z += hb.vz * h;
      pad.va += (-20 * Math.sin(pad.a) - 2.2 * pad.va) * h; pad.a += pad.va * h; if (pad.a > 1.3) { pad.a = 1.3; pad.va *= -.3; } if (pad.a < 0) { pad.a = 0; if (pad.va < -1.5) snd.noise(.05, 300, .06, { type: 'lowpass' }); pad.va *= -.2; }
    }
    hb.wob *= Math.exp(-dt * 8);
    for (let i = 0; i < 2; i++) { const g = gl[i]; g.t += dt; if (!g.hit && g.t >= DUR[g.p] * .36) contact(i); }
    for (const d of dust) { d.t += dt; if (d.wet) d.v[2] -= 7 * dt; const f = Math.exp(-dt * (d.wet ? .8 : 3.2)); for (let k = 0; k < 3; k++) { d.v[k] *= f; d.p[k] += d.v[k] * dt; } if (!d.wet) d.v[2] += .06 * dt; } dust = dust.filter(d => d.t < d.life);
    const nv = ndl.v; ndl.vel = ndl.vel + ((ndl.to - ndl.v) * 70 - ndl.vel * 10) * dt; ndl.v = clamp(ndl.v + ndl.vel * dt, 0, 1.0);
    if (S.kind === 'machine' && Math.floor(nv * 20) !== Math.floor(ndl.v * 20) && ndl.vel > 0) snd.tone(.018, 900 + ndl.v * 900, .03, { type: 'triangle' });
  }
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.5); shake = Math.max(0, shake - dt * 3);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; }
    if (m.onDrop) { flash = 1; if (on() && S.phase === 'play' && mine()) { S.R.x2 = time + 6; U.say('The crowd is up: double points', 1300); } }
    physics(dt); if (U.open() && on()) return; S.t += dt; const now = clk.t;
    if (S.phase === 'free') round();
    else if (S.phase === 'ready' && S.t > (on() ? 1.1 : .2)) { S.phase = S.kind === 'machine' ? 'aim' : 'play'; S.t = 0; S.from = clk.t + S.cl.lead * .85; S.lastT = clk.t; S.auto = 1.5 + R() * 2.5; bar(); hud(); }
    else if (S.phase === 'play' && S.kind === 'fight') { /* below */ }
    else if (S.phase === 'play' && S.ec) echo(dt);
    else if (S.phase === 'play' && !me().far) { feed(now); judge(now); if (S.made >= S.N && S.notes.every(n => n.done) && now > S.lastT + .45) done(S.R.pts + Math.round(S.R.rhythm * 150)); }
    else if (S.phase === 'aim') {
      ndl.to = 0; if (bot()) { if (!S.cpu) S.cpu = { t: 0, think: on() ? 1 + R() * .8 : S.auto }; S.cpu.t += dt; if (S.cpu.t > S.cpu.think && (m.onKick && R() < (on() ? .9 : .6) || S.cpu.t > S.cpu.think + 1.6)) { const L = lvl(); if (on()) hitMachine(L.p + gauss() * .09); else strikeM({ pts: clamp(Math.round((.45 + R() * .5) * 900), 100, 999), beat: false }); } }
      
    }
    else if (S.phase === 'swing') { if (S.t > .55 && !S.rang && S.res.pts >= 900 && ndl.v > .88) { S.rang = 1; flash = 1; [[1318.5, .16, 2], [2637, .06, 1.4], [659.3, .06, 1.8]].forEach(([f, v, l]) => snd.tone(v, f, l, { atk: .003 })); } if (S.t > 1.7) { S.rang = 0; const r = S.res; if (on()) { done(r.pts, me().far); U.say(`${r.pts} pounds` + (r.beat ? ' · on the kick' : ''), 1700, true); } else { S.phase = 'show'; S.t = 0; } } }
    else if (S.phase === 'show' && S.t > (S.kind === 'machine' ? 1.6 : 1.9)) { if (on()) next(); else round(); }
    if (S.kind === 'fight') fight(dt, m);
    if (S.kind === 'machine' && (S.phase === 'show' && S.t > .9 || S.phase === 'ready')) ndl.to = 0;
  }
  // ---- the picture
  const GP = gloveParts(), gLeather = G.mesh(GP.leather), gCuff = G.mesh(GP.cuff), SP = speedParts(), sBody = G.mesh(SP.body), sTrim = G.mesh(SP.trim), HPm = heavyParts(), hBody = G.mesh(HPm.body), hTrim = G.mesh(HPm.trim);
  const RED = [.55, .06, .04, .32], CRM = [.86, .82, .72, .5];
  const padM = G.mesh(join(move(globe(3, RED, rbox(.13, .05, .10)), [0, -.06, -.24]), move(turnX(lathe([[0, 0, CRM], [.05, 0, RED], [.07, 0, CRM], [.072, .002], [0, .002]], 32), Math.PI / 2), [0, -.111, -.24]), seg([-.08, 0, 0], [-.08, -.03, -.15], .007, STEEL), seg([.08, 0, 0], [.08, -.03, -.15], .007, STEEL), seg([-.1, 0, 0], [.1, 0, 0], .012, STEEL)));
  const needleM = G.mesh(join(crate(.004, .0014, .1, [.05, .04, .035, .4], [0, 0, .08]), crate(.0045, .0016, .03, [.85, .08, .04, .35], [0, 0, .19]), crate(.007, .0016, .03, [.05, .04, .035, .4], [0, 0, -.03]))), capM = G.mesh(globe(2, BRASS));
  let gz = 0, RM = null, B3 = null, gs = 100, gk = 1, rest = [[0, 0, 0], [0, 0, 0]];
  function look(m) {
    const k = S.kind, I = U.ins, W = G.W, H = G.H; RM = rm(k); const c = RM.cam, s = Math.max(W / (2 * c.tx), H / (2 * c.ty)) * (1 + .01 * shake * shake + .003 * (m.kick || 0)), top = I.t + (on() ? 66 : 8);
    const f = RM.pic(...FOCUS[k]), yF = top + (H - top - I.b) * (U.up ? .36 : .56); let cx = W / 2 - s * f[0], cy = yF + s * f[1]; const j = 3 * shake * shake;
    if (k === 'fight') { cx += (FP.x * -.05 + (FP.kx || 0) * -.03) * W; cy += FP.y * .06 * H; } cx = clamp(cx + Math.sin(time * 71) * j, W - s * c.tx, s * c.tx); cy = clamp(cy + Math.cos(time * 57) * j, H - s * c.ty, s * c.ty); RM.look(s, cx, cy, 0);
    const fw = V.norm(V.sub(c.at, c.eye)), rt = V.norm(V.cross(fw, [0, 0, 1])), up = V.cross(rt, fw); B3 = [rt, fw, up];
    gs = Math.min(W, H) * (U.up ? .27 : .23) * (k === 'fight' ? .74 : 1) * (gz || 1); gk = clamp(gs * .42 / (s * .116), .4, 1.4); const D = .42, gy = H - I.b - gs * (U.up ? .62 : .42), gx = U.up ? Math.max(gs * .85, Math.min(W * .2, gs * 1.2)) : k === 'fight' ? Math.min(W * .34, gs * 2.35) : Math.min(W * .3, gs * 2.2);
    for (let h = 0; h < 2; h++) { const r = RM.ray(W / 2 + (h ? gx : -gx), gy); rest[h] = [0, 1, 2].map(i => c.eye[i] + r[i] * D); }
  }
  /** where a glove is and how it is turned: at rest in its guard, or on its way to what it punches */
  function glovePose(h) {
    const g = gl[h], sd = h ? 1 : -1, d = DUR[g.p], u = g.t / d, e = u >= 1 ? 0 : u < .36 ? Math.sin(u / .36 * Math.PI / 2) : u < .46 ? 1 : 1 - (u - .46) / .54 * ((u - .46) / .54) * (3 - 2 * (u - .46) / .54);
    const [rt, fw, up] = B3, bob = Math.sin(time * 2.3 + h * 1.7) * .006 + (S.pw && h ? -.05 * S.pw.v : 0); let p = rest[h].map((v, i) => v + up[i] * bob + fw[i] * (S.pw && h ? -.04 * S.pw.v : 0));
    let q = qMul(qAxis(0, 0, 1, -sd * .22), qMul(qAxis(0, 1, 0, sd * .35), qAxis(1, 0, 0, .32)));
    if (e > 0) {
      const tg = g.p === 'speed' ? [SB[0] + sd * .03, SB[1] - .09, SB[2] - .2] : g.p === 'machine' ? [HN[0], HN[1] - .1, HN[2] - .24] : g.to || (g.to = onBag(g.p)), dir = V.norm(V.sub(tg, p)), reach = g.p === 'speed' ? .1 : .13, far = Math.min(V.len(V.sub(tg, p)) - reach * gk, g.p === 'speed' ? 9 : .6), end = p.map((v, i) => v + dir[i] * far);
      const arc = g.p === 'lh' || g.p === 'rh' ? rt.map(v => v * sd * .2 * Math.sin(Math.PI * e)) : g.p === 'up' ? up.map(v => -v * .16 * Math.sin(Math.PI * e)) : g.p === 'speed' ? up.map(v => -v * .05 * Math.sin(Math.PI * e)) : up.map(v => v * .02 * Math.sin(Math.PI * e));
      p = p.map((v, i) => mix(v, end[i], e) + arc[i]);
      const tw = g.p === 'jab' || g.p === 'cross' || g.p === 'machine' ? qMul(qAxis(0, 1, 0, sd * 1.1 * e), qAxis(1, 0, 0, -.38 * e)) : g.p === 'lh' || g.p === 'rh' ? qMul(qAxis(0, 0, 1, -sd * .9 * e), qAxis(0, 1, 0, sd * 1.3 * e)) : g.p === 'up' ? qMul(qAxis(1, 0, 0, .7 * e), qAxis(0, 1, 0, sd * .2 * e)) : qAxis(1, 0, 0, .3 * e);
      q = qMul(q, tw);
    } else g.to = null;
    if (h === 0) q = [q[0], -q[1], -q[2], q[3]];   /* the left glove: the right one in the mirror */
    const big = gk * (1 + (S.kind === 'fight' ? .8 * e : 0)); return frameM(p, B3, q, [(h ? 1 : -1) * big, big, big]);
  }
  const LIGHTS = {
    fight: [[.9, 0, 2.7, .4, [2.3, 1.8, 1.25]], [1.2, 4.4, 2.6, 2, [4, 3.2, 2.4]], [-.5, -1.5, 2.2, .3, [.75, .64, .52]], [-1.6, 1.4, 1.9, .5, [.5, .62, 1.15]], [1.9, 1.0, 1.7, .5, [.9, .35, .18]]],
    speed: [[-3.3, .62, 2.6, .4, [2.6, 2.0, 1.4]], [-3.0, -.1, 2.1, .25, [.55, .46, .36]], [-4.6, .7, 2.2, 1, [.35, .45, .8]], [.3, -.4, .8, -1, [.12, .11, .1]]],
    heavy: [[.9, 0, 2.7, .4, [2.6, 2.0, 1.4]], [1.2, 4.4, 2.6, 2, [4, 3.2, 2.4]], [.3, -1.2, 2.1, .25, [.55, .46, .36]], [0, 7, 2.4, 3, [.6, .75, 1.3]]],
    machine: [[3.1, .55, 2.6, .4, [2.6, 2.0, 1.4]], [3.5, .95, 2.15, .3, [.7, .4, .15]], [3.7, -.6, 2.1, .25, [.55, .46, .36]], [5, .2, 2, 1.5, [.3, .4, .7]]] };
  let lum = 1; const tint = (a, k) => a.map(v => v * k);
  function draw(m) {
    if (!U.layout()) return; look(m); const k = S.kind, tx = tex(k), kk = m.kick || 0, night = md() === 'dark', lk = U.looks() || [[.5, .03, .02], [.25, .04, .02], [1, .6, .3]];
    lum = night ? clamp(Math.max(1.15 * Math.exp(-(time - lastK) * 2.6), flash, .05 + .12 * (m.bass || 0)), .05, 1) : 1; G.begin(); G.plate(tx.base, RM.A, RM.B, { glowTex: tx.glow, glow: .18 + .5 * kk + .2 * (m.bass || 0) + .8 * flash, lamp: .025 * kk + .06 * flash, dim: lum });
    G.lights = (LIGHTS[k] || LIGHTS.fight).map(l => [l[0], l[1], l[2], l[3], tint(l[4], (1 + .25 * kk + .4 * flash) * lum)]); G.sky = tint([.11, .10, .11], mix(.35, 1, lum)); G.gnd = tint([.06, .045, .035], mix(.35, 1, lum));
    if (k === 'heavy') { const b = qRot(hbQ(), [0, 0, -2.3]); G.flat(HP[0] + b[0], HP[1] + b[1], .012, .3, .3, [0, 0, 0], .45); }
    G.flush(); G.solid();
    if (k === 'fight') { ring.draw({ light: [.9, .1, 2.9, 1] }); G.solid(); }
    else if (k === 'speed') { const M = pose(SB, sbQ()); G.draw(sBody, M, { tint: lk[1], shine: .8 }); G.draw(sTrim, M, { shine: .7 }); }
    else if (k === 'heavy') { const w = hb.wob * Math.sin(time * 38) * .035, M = scaled(pose([HP[0], HP[1], HP[2] + hb.z], hbQ()), 1 + w, 1 + w, 1 - w * .5); G.draw(hBody, M, { tint: lk[1], shine: .7 }); G.draw(hTrim, M, { shine: .6 }); }
    else { G.draw(padM, pose(HN, qAxis(1, 0, 0, pad.a)), { shine: .8 }); const th = (-135 + 270 * ndl.v) * Math.PI / 180; G.draw(needleM, pose([DC[0], DC[1] - .006, DC[2]], qAxis(0, 1, 0, th)), { shine: .6 }); G.draw(capM, pose([DC[0], DC[1] - .01, DC[2]], [0, 0, 0, 1], .016), { shine: 1.2 }); }
    for (const d of dust) { const u = d.t / d.life, r = mix(d.r0, d.r1, Math.sqrt(u)), q = G.at(...d.p); if (q[3] <= .05) continue; const px = r * RM.s / q[3], lit = clamp((d.p[2] - .4) / 1.6, .35, 1) * d.c * (1 + .3 * kk); G.spot(q[0], q[1], px, px, d.wet ? [.95 * lum, .93 * lum, .90 * lum] : [.80 * lit, .72 * lit, .60 * lit], (d.wet ? .8 : .5) * (1 - u) * (d.wet ? 1 : 1 - u) * Math.min(1, d.t * 14), d.wet ? 'disc' : 'shade', 0); }
    G.flush(); G.clearDepth(); G.solid(); for (let h = 0; h < 2; h++) { const M = glovePose(h); G.draw(gLeather, M, { tint: lk[0], shine: .55 }); G.draw(gCuff, M, { shine: .5 }); }
    cues(); G.flush();
  }
  /* what is coming: rings that close on the glove to tap with (speed bag), or on the spot of the bag to hit, with its name (heavy bag) */
  function cues() {
    let used = 0; const show = on() && !U.open() && S.phase === 'play' && !me().far && !me().cpu, now = tin(), L = S.cl;
    if (show && S.kind === 'speed') for (const n of S.notes) { if (n.done) continue; const u = (n.t - now) / L.lead; if (u > 1 || u < -.2) continue; const g = G.at(...rest[n.h]), r = gs * .42 * (1 + 1.6 * Math.max(0, u)), a = clamp((1 - u) * 1.6, 0, 1) * (u < 0 ? 1 + u * 5 : 1), c = (L.strict ? n.h : 0) ? [1, .78, .5] : [1, .92, .8]; G.spot(g[0], g[1], r + 1.5, r + 1.5, [0, 0, 0], a * .5, 'ring', 0); G.spot(g[0], g[1], r, r, c, a, 'ring', 0); G.spot(g[0], g[1], r - 2, r - 2, c, a * .6, 'ring', 0); }
    const mark = (n, u, a) => {
      const g = G.at(...onBag(n.p)), r0 = gs * .16, r = r0 * (1 + 2.2 * Math.max(0, u)), c = n.p === 'up' ? [1, .55, .42] : n.p[1] === 'h' ? [1, .8, .4] : [1, .93, .82];
      G.spot(g[0], g[1], r + 1.5, r + 1.5, [0, 0, 0], a * .5, 'ring', 0); G.spot(g[0], g[1], r, r, c, a, 'ring', 0); G.spot(g[0], g[1], r0 * .3, r0 * .3, c, a * .9, 'disc', 0);
      const ar = (x0, y0, x1, y1) => { G.line(x0, y0, x1, y1, 2, 2, c, a, 'line', 0); const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l; for (const s of [-1, 1]) G.line(x1, y1, x1 - ux * 9 + uy * 7 * s, y1 - uy * 9 - ux * 7 * s, 2, 2, c, a, 'line', 0); };
      if (n.p === 'lh') ar(g[0] - r0 * 2.2, g[1], g[0] - r0 * .6, g[1]); else if (n.p === 'rh') ar(g[0] + r0 * 2.2, g[1], g[0] + r0 * .6, g[1]); else if (n.p === 'up') ar(g[0], g[1] + r0 * 2.2, g[0], g[1] + r0 * .6);
      if (used < callEls.length && u > -.05 && !callEls.slice(0, used).some(x => x.dataset.p === n.p)) { const e = callEls[used++]; e.hidden = false; e.dataset.p = n.p; e.textContent = PUNCH[n.p]; e.style.left = g[0] + 'px'; e.style.top = (g[1] - r - 14) + 'px'; e.style.opacity = a.toFixed(2); }
    };
    if (show && S.kind === 'heavy' && !S.ec) for (const n of S.notes) { if (n.done) continue; const u = (n.t - now) / L.lead; if (u > 1 || u < -.2) continue; mark(n, u, clamp((1 - u) * 1.6, 0, 1) * (u < 0 ? 1 + u * 5 : 1)); }
    if (S.ec && S.ec.f && on() && !U.open()) { const t = S.ec.f.t; mark(S.ec.f, .25 * Math.max(0, 1 - t * 8), Math.min(1, t * 12) * clamp((.42 - t) * 8, 0, 1)); }
    for (let i = used; i < callEls.length; i++) if (!callEls[i].hidden) callEls[i].hidden = true;
  }
  // ---- your hands: taps and swipes, the mouse, keys, or the phone itself
  const cv = U.cv, ptr = new Map();
  const isHigh = y => { const a = G.at(...ring.at(true)), b = G.at(...ring.at(false)); return y < mix(a[1], b[1], .55); };
  U.hold({ can: () => S.kind === 'machine' && mine() && S.phase === 'aim', rate: .8, zone: () => [.8, .94], label: 'Hold to wind up', lift: v => { S.pw = v > .02 ? { v } : null; }, go: v => { S.pw = null; hitMachine(1.03 - Math.max(0, Math.abs(v - .87) - .02) * 1.3); } });
  cv.addEventListener('pointerdown', e => {
    if (!mine() || e.button && !(e.button === 2 && e.pointerType === 'mouse')) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e), side = e.pointerType === 'mouse' ? (e.button === 2 ? 1 : 0) : x < G.W / 2 ? 0 : 1, at = tin();
    if (e.pointerType === 'mouse' && S.kind !== 'machine') { e.preventDefault(); if (S.kind === 'fight') fist(side, isHigh(y)); else input(side, S.kind === 'speed' ? null : side ? 'cross' : 'jab', at); return; }
    if (S.kind === 'speed') input(side, null, at); else ptr.set(e.pointerId, { x, y, at, side, swiped: false, pts: [[x, y, performance.now()]] });
    try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    const P = ptr.get(e.pointerId); if (!P || P.swiped) return; const [x, y] = U.spot(e), dx = x - P.x, dy = y - P.y, now = performance.now(); P.pts.push([x, y, now]); while (P.pts.length > 2 && now - P.pts[0][2] > 110) P.pts.shift();
    if (S.kind === 'fight' && Math.hypot(dx, dy) > 24) { P.swiped = true; if (Math.abs(dx) > Math.abs(dy) * .8) duck(dx < 0 ? 'l' : 'r'); else if (dy > 0) { FP.held = P.duck = true; duck('d'); } else fist(1, true, true); }
    else if (S.kind === 'heavy' && Math.hypot(dx, dy) > 26) { P.swiped = true; const p = -dy > Math.abs(dx) * 1.1 ? 'up' : dx > 0 ? 'lh' : 'rh'; input(p === 'up' ? P.side : HAND[p], p, tin() - .03); }
    else if (S.kind === 'machine' && -dy > Math.min(G.W, G.H) * .3) { P.swiped = true; machineSwipe(P); }
  });
  function machineSwipe(P) { const a = P.pts[0], b = P.pts[P.pts.length - 1], dt = Math.max(.016, (b[2] - a[2]) / 1000), v = (a[1] - b[1]) / dt / Math.min(G.W, G.H); if (v < .6) { U.say('Swipe up, hard', 900); return; } if (S.phase === 'aim') hitMachine(clamp((v - 1.2) / 6.2, 0, 1.08)); else punch(1, 'machine', .4); }
  const lift = e => { const P = ptr.get(e.pointerId); if (!P) return; ptr.delete(e.pointerId); if (P.duck) FP.held = false; if (e.type !== 'pointerup' || P.swiped || !mine()) return; if (S.kind === 'fight') fist(P.side, isHigh(P.y)); else if (S.kind === 'heavy') input(P.side, P.side ? 'cross' : 'jab', P.at); else if (S.kind === 'machine') { const [x, y] = U.spot(e); P.pts.push([x, y, performance.now()]); if (P.y - y > 30) machineSwipe(P); } };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  function key(e) {
    if (!mine()) return false; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, at = tin(); if (e.repeat) return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k);
    if (S.kind === 'fight') { const d = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowDown: 'd', s: 'd' }[k]; if (d) { if (d === 'd') FP.held = true; duck(d); return true; } if (k === 'f' || k === 'j') { fist(k === 'j' ? 1 : 0, FP.d !== 'd'); return true; } if (k === ' ' || k === 'ArrowUp' || k === 'w') { fist(1, true, true); return true; } return false; }
    if (S.kind === 'speed') { const h = ['f', 'a', 'ArrowLeft', 's'].includes(k) ? 0 : ['j', 'l', 'ArrowRight', 'k'].includes(k) ? 1 : -1; if (h < 0) return false; input(h, null, at); return true; }
    if (S.kind === 'heavy') { const p = { ArrowLeft: 'jab', f: 'jab', ArrowRight: 'cross', j: 'cross', d: 'lh', a: 'lh', k: 'rh', l: 'rh', ArrowUp: 'up', w: 'up', ' ': 'up' }[k]; if (!p) return false; input(HAND[p], p, at); return true; }
    return k === ' ';
  }
  function swing(s) {
    if (!mine()) return; const h = s.side < 0 ? 0 : 1, at = tin() - .05;
    if (S.kind === 'machine') { if (S.phase === 'aim') hitMachine(clamp(s.power * 1.15, 0, 1.08)); return; }
    if (S.kind === 'fight') return fist(h, !(s.tilt && s.tilt[1] > 18), s.tilt && s.tilt[1] < -18 && FP.star > 0); if (S.kind === 'speed') return input(h, null, at); const p = Math.abs(s.twist) > 25 ? (s.twist > 0 ? 'lh' : 'rh') : s.tilt && s.tilt[1] < -18 ? 'up' : h ? 'cross' : 'jab'; input(HAND[p], p, at);
  }
  return U.api({ T: { get S() { return S; }, input, hitMachine, get gl() { return gl; }, get hb() { return hb; }, get sb() { return sb; }, get ndl() { return ndl; }, get clk() { return clk; }, get FP() { return FP; }, get ring() { return ring; }, fist, duck, setKind, fake: v => { tm = v; }, set gz(v) { gz = v; } }, state,
    frame(dt, m) { if (!G.size()) return; if (tm) { tm.t = (tm.t || 0) + dt; m = Object.assign({}, m, { map: tm.map, t: tm.t }); } song(m, dt); S.frameAt = performance.now(); tick(dt, m); draw(m); hud(); },
    ready: () => { const t = tex(S.kind); return t.base.ok && t.glow.ok && (S.kind !== 'fight' || ring.ok); },
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); return; } if (!me().far) return;
      if (m.k === 'hit' && (m.p in DUR)) punch(m.h ? 1 : 0, m.p, [1, .85, .68][clamp(m.q | 0, 0, 2)]);
      else if (m.k === 'fist') fist(m.h ? 1 : 0, !!m.high, !!m.big && ((FP.star = Math.max(1, FP.star)), true)); else if (m.k === 'mv' && ['l', 'r', 'd'].includes(m.d)) duck(m.d);
      else if (m.k === 'done' && (S.phase === 'play' || S.phase === 'ready')) done(clamp(m.pts | 0, 0, 99999), true);
      else if (m.k === 'punch' && (S.phase === 'aim' || S.phase === 'ready')) strikeM({ pts: clamp(m.pts | 0, 0, 999), beat: !!m.beat });
    } });
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Boxing;
